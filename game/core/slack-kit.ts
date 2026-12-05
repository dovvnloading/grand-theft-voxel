import { SLACK, SLACK_PLACES, type SlackPlace } from '../slack';
import { SLACK_ACTOR_PREFIX, SLACK_CAR_PREFIX, type SlackBench, type SlackLedger, type SlackPropKind, type SlackState } from '../slack-types';
import { createActor, walkTo } from './actors';
import { applyPlayerDamage } from './combat';
import { fight, setFightingStyle } from './night-combat';
import type { GameEvent, GameState, NpcState, Vec2, VehicleState, WorldDefinition } from './types';

/* The toolkit Slack Water's jobs are written with: places, cast, props, lines and the small
 * amount of scripted behaviour (walking a route, armed men, a wounded passenger) they share. */

export interface SlackHooks {
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
  capture(): void;
  canCapture(): boolean;
  reportCrime(tier: number, at: Vec2): void;
  spawnVehicle(id: string, modelId: string, at: Vec2, heading: number): VehicleState | undefined;
  clear(p: Vec2, radius: number): boolean;
  world: WorldDefinition;
  /** Main-story chapter in progress: 1 to 36, or 99 in free roam. */
  chapter(): number;
  kianOnCall(): boolean;
  venueEntrance(id: string): Vec2 | undefined;
}
export interface Ctx { s: GameState; h: SlackHooks; j: SlackState; L: SlackLedger; dt: number }
export type Text = string | ((c: Ctx) => string);

export interface Beat {
  id: string;
  /** A quiet point the job resumes from. */
  save?: boolean;
  /** The crew is lying low: the player is free and the job does not block other work. */
  free?: boolean;
  title: Text; detail: Text; label?: Text;
  /** Street position of the marker and the use point; room coordinates when `room` is set. */
  at?: (c: Ctx) => Vec2 | null;
  room?: string;
  radius?: number;
  /** Use from the driver's seat too. */
  seated?: boolean;
  prompt?: string | ((c: Ctx) => string | null);
  enter?(c: Ctx): void;
  step?(c: Ctx): void;
  use?(c: Ctx): void;
  /** An instrument closed with this result. */
  bench?(c: Ctx, result: string, bench: SlackBench): void;
  /** The player answered a choice with USE ('e') or COMMAND ('q'). */
  pick?(c: Ctx, key: 'e' | 'q'): void;
}

export const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const spread = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
export const headingTo = (from: Vec2, to: Vec2) => Math.atan2(to.x - from.x, -(to.z - from.z));

const resolved = new Map<string, Vec2>();
/** A named place, moved onto the nearest clear ground the first time it is asked for. */
export function P(c: Ctx, name: SlackPlace): Vec2 {
  const known = resolved.get(name); if (known) return known;
  const base = SLACK_PLACES[name];
  let found: Vec2 = base;
  search: for (let ring = 0; ring <= 14; ring += 2) {
    for (let i = 0; i < (ring ? 8 : 1); i++) {
      const angle = i * Math.PI / 4, p = { x: base.x + Math.sin(angle) * ring, z: base.z + Math.cos(angle) * ring };
      if (c.h.clear(p, 1)) { found = p; break search; }
    }
  }
  resolved.set(name, found);
  return found;
}
/** A clear point a few steps from another, for people standing together. */
export function beside(c: Ctx, p: Vec2, dx: number, dz: number): Vec2 {
  const at = { x: p.x + dx, z: p.z + dz };
  return c.h.clear(at, .6) ? at : { x: p.x + dx * .4, z: p.z + dz * .4 };
}

export const playerCar = (s: GameState) => s.vehicles.find(v => v.id === s.player.vehicleId);
export const here = (s: GameState): Vec2 => playerCar(s) ?? s.player;
export const near = (c: Ctx, p: Vec2, r: number) => distance(here(c.s), p) < r;
export const onFoot = (c: Ctx) => !c.s.player.vehicleId;

export function say(c: Ctx, scene: string): void { c.h.emit('mission', 'sw_say', { ref: scene }); }
export function sayOnce(c: Ctx, scene: string): boolean {
  if (c.j.lines[scene]) return false;
  c.j.lines[scene] = true; say(c, scene);
  return true;
}
export function note(c: Ctx, text: string, title = 'SLACK WATER'): void { c.h.emit('mission', 'sw_note', { text, ref: title }); }
export function sound(c: Ctx, cue: string, at?: Vec2): void { c.h.emit('mission', 'sw_fx', { ref: cue, x: at?.x, z: at?.z }); }
export function go(c: Ctx, id: string): void {
  const j = c.j;
  j.now = id; j.entered = false; j.beatTime = 0; j.bench = null; j.meter = null; j.choice = null; j.vars = {};
}
export const mark = (c: Ctx, fact: string) => { if (!c.j.marks.includes(fact)) c.j.marks.push(fact); };
export const has = (c: Ctx, fact: string) => c.j.marks.includes(fact);
/** The job went loud. Recorded when it is finished. */
export function loud(c: Ctx, tier = 0, at?: Vec2): void { mark(c, 'loud'); if (tier) c.h.reportCrime(tier, at ?? here(c.s)); }
export function open(c: Ctx, bench: SlackBench): void { c.j.bench = bench; c.j.choice = null; }
/** Put a choice to the player. It takes no answer for a moment, so a press meant for something else cannot make it. */
export function ask(c: Ctx, e: string, q: string): void { c.j.choice = { e, q }; c.j.vars.askedAt = c.j.beatTime; }
export const ASK_SETTLE = 1.4;
export const answerable = (j: SlackState) => !!j.choice && j.beatTime - (j.vars.askedAt ?? 0) >= ASK_SETTLE;
export function meter(c: Ctx, label: string, value: number, tone: 'paper' | 'rose' | 'red' | 'green' = 'paper', text?: string): void {
  c.j.meter = { label, value: clamp(value), tone, note: text };
}

export type CastKind = 'npc' | 'gun' | 'fist' | 'sentry';
export const castId = (kind: CastKind, name: string) => `${SLACK_ACTOR_PREFIX}${kind}-${name}`;
export function find(c: Ctx, kind: CastKind, name: string): NpcState | undefined {
  const id = castId(kind, name);
  return c.s.peds.find(ped => ped.id === id);
}
/** Put someone on the street. Asking twice returns the same person. */
export function cast(c: Ctx, kind: CastKind, name: string, at: Vec2, facing?: Vec2, hp = 70): NpcState {
  const existing = find(c, kind, name); if (existing) return existing;
  const a = createActor(castId(kind, name), kind === 'npc' ? 'incident-local' : 'incident-hostile', at, facing ? headingTo(at, facing) : Math.PI);
  a.health = hp; a.attackCooldown = 1.2 + spread(c.s.peds.length) * .8;
  if (kind !== 'npc') setFightingStyle(a, hp > 80 ? 'bruiser' : 'quick');
  if (kind === 'gun' || kind === 'fist') { a.mode = 'chase'; a.awareness = 1; }
  c.s.peds.push(a);
  return a;
}
export function dismiss(c: Ctx, kind: CastKind, name: string): void {
  const id = castId(kind, name);
  c.s.peds = c.s.peds.filter(ped => ped.id !== id);
}
/** Turn a watcher into a fighter where he stands. */
export function rouse(c: Ctx, name: string, as: 'fist' | 'gun' = 'fist'): void {
  const a = find(c, 'sentry', name); if (!a) return;
  a.id = castId(as, name); a.mode = 'chase'; a.awareness = 1;
}
export function clearCast(s: GameState): void {
  s.peds = s.peds.filter(ped => !ped.id.startsWith(SLACK_ACTOR_PREFIX));
  s.combat.statuses = s.combat.statuses.filter(status => !status.targetId.startsWith(SLACK_ACTOR_PREFIX));
}
export const down = (a?: NpcState) => !a || a.health <= 0 || a.mode === 'downed';
export function hostiles(c: Ctx): NpcState[] {
  return c.s.peds.filter(ped => ped.id.startsWith(SLACK_ACTOR_PREFIX + 'gun-') || ped.id.startsWith(SLACK_ACTOR_PREFIX + 'fist-'));
}
export const standing = (c: Ctx) => hostiles(c).filter(a => !down(a)).length;
export function walk(c: Ctx, a: NpcState, to: Vec2, speed = 1.6): boolean {
  if (distance(a, to) < .9) { a.moving = false; return true; }
  walkTo(a, to, speed, c.dt, c.s, c.h.world, .5);
  return false;
}

export function prop(c: Ctx, id: string, kind: SlackPropKind, at: Vec2, extra: { heading?: number; tone?: number; live?: boolean } = {}): void {
  const existing = c.j.props.find(item => item.id === id);
  if (existing) Object.assign(existing, { kind, x: at.x, z: at.z, ...extra });
  else c.j.props.push({ id, kind, x: at.x, z: at.z, ...extra });
}
export function unprop(c: Ctx, id: string): void { c.j.props = c.j.props.filter(item => item.id !== id); }

/** A car that belongs to the job. Asking twice returns the same car. */
export function car(c: Ctx, name: string, model: string, at: Vec2, heading: number, label: string, color?: number): VehicleState | undefined {
  const id = SLACK_CAR_PREFIX + name;
  let found = c.s.vehicles.find(v => v.id === id);
  if (!found) {
    found = c.h.spawnVehicle(id, model, at, heading);
    if (!found) return undefined;
    found.role = 'parked'; found.driver = null; found.name = label; found.health = 100;
    if (color !== undefined) found.color = color;
  }
  if (!c.j.cars.includes(id)) c.j.cars.push(id);
  return found;
}
export const jobCar = (c: Ctx, name: string) => c.s.vehicles.find(v => v.id === SLACK_CAR_PREFIX + name);
export const driving = (c: Ctx, name: string) => c.s.player.vehicleId === SLACK_CAR_PREFIX + name;

/** One armed man: closes to pistol range, then fires on a slow, uneven rhythm. */
function shoot(c: Ctx, a: NpcState): void {
  const s = c.s, gap = distance(a, s.player);
  if (gap > 14) walkTo(a, s.player, 3.4, c.dt, s, c.h.world, 11);
  a.heading = headingTo(a, s.player);
  if (gap > 30 || a.attackCooldown > 0) return;
  a.attackCooldown = 1.7 + spread(s.tick + a.x * 7) * 1.1;
  const dx = (s.player.x - a.x) / Math.max(.01, gap), dz = (s.player.z - a.z) / Math.max(.01, gap);
  const exposed = s.foot.dodgeTimer <= 0 && s.player.damageCooldown <= 0;
  const chance = (s.player.vehicleId ? .22 : .4) * (s.player.sprinting ? .6 : 1) * (s.foot.cover ? .35 : 1);
  const hit = exposed && spread(s.tick * 3 + a.z) < chance;
  const end = hit ? s.player : { x: s.player.x + (spread(s.tick) - .5) * 2.6, z: s.player.z + (spread(s.tick + 9) - .5) * 2.6 };
  c.h.emit('combat', 'sw_shot', { x: a.x, z: a.z, ref: a.id, shot: {
    weapon: 'sidearm', instigatorId: a.id, fromX: a.x + dx * .6, fromZ: a.z + dz * .6, toX: end.x, toZ: end.z, hitKind: hit ? 'flesh' : 'concrete' } });
  if (!hit) return;
  const dealt = applyPlayerDamage(s, s.player.vehicleId ? 5 : 9);
  s.player.damageCooldown = .6;
  c.h.emit('combat', 'damage_impact', { x: s.player.x, z: s.player.z, value: dealt, impact: {
    source: 'firearm', targetKind: 'player', targetId: 'player', instigatorId: a.id, directionX: dx, directionZ: dz,
    damage: dealt, fatal: s.player.health <= 0, strength: .4 } });
}
/** Everyone the job has put on the street acts once a frame. */
export function stepCast(c: Ctx): void {
  for (const a of c.s.peds) {
    if (!a.id.startsWith(SLACK_ACTOR_PREFIX) || a.health <= 0 || a.stunTimer > 0 || a.mode === 'downed') continue;
    a.attackCooldown = Math.max(0, a.attackCooldown - (a.id.startsWith(SLACK_ACTOR_PREFIX + 'gun-') ? c.dt : 0));
    if (a.id.startsWith(SLACK_ACTOR_PREFIX + 'gun-')) shoot(c, a);
    else if (a.id.startsWith(SLACK_ACTOR_PREFIX + 'fist-')) fight(c.s, a, [], c.dt, c.h.world, c.h.emit);
  }
}

/** How a watcher sees the player: 0 unseen, 1 made. Crouching halves his reach; a car hides nothing. */
export function watched(c: Ctx, a: NpcState, reach = 15, key = 'seen'): number {
  const s = c.s, gap = distance(a, here(s));
  const toward = headingTo(a, here(s)), off = Math.abs(Math.atan2(Math.sin(toward - a.heading), Math.cos(toward - a.heading)));
  const range = reach * (s.foot.sneaking && !s.player.vehicleId ? .5 : 1) * (s.player.sprinting ? 1.3 : 1);
  const seen = gap < 2.2 || gap < range && off < 1.05;
  const v = c.j.vars;
  v[key] = clamp((v[key] ?? 0) + (seen ? (1.5 - gap / range) * .9 : -.35) * c.dt);
  return v[key];
}

/** A wounded passenger. Time bleeds them a little; hard stops and hits bleed them a lot. Returns blood left, 0 to 1. */
export function bleed(c: Ctx, base: number): number {
  const v = c.j.vars, ride = playerCar(c.s);
  const speed = ride ? Math.hypot(ride.vx, ride.vz) : 0, jolt = Math.abs(speed - (v.lastSpeed ?? speed)) / Math.max(c.dt, 1 / 120);
  v.lastSpeed = speed;
  v.blood = clamp((v.blood ?? 1) - (base + (jolt > 16 ? Math.min(.5, (jolt - 16) * .012) : 0)) * c.dt);
  if (jolt > 60) v.jolts = (v.jolts ?? 0) + 1;
  return v.blood;
}

/** A blown attempt: back to the last quiet point with the ledger as it stood there. */
export function retry(c: Ctx, text: string): void {
  const j = c.j;
  Object.assign(j.ledger, structuredClone(j.undo));
  clearCast(c.s); j.props = []; j.lines = {};
  j.marks = [...j.kept];
  note(c, text, 'BLOWN');
  go(c, j.beat);
}
/** The split. Pays, writes the job into the ledger and sends the crew to ground. */
export function finish(c: Ctx, take: number, scene: string): void {
  const j = c.j, s = c.s, n = j.done + 1;
  if (has(c, 'loud') && !c.L.loud.includes(n)) c.L.loud.push(n);
  const paid = Math.max(0, Math.min(take, 10_000_000 - Math.floor(s.player.cash)));
  s.player.cash += paid; c.L.take += take;
  clearCast(s);
  Object.assign(j, { done: n, phase: 'cool', readyAt: s.time + SLACK.cool, beat: '', now: '', marks: [], bench: null, meter: null,
    choice: null, props: [], vars: {}, lines: {}, owed: true });
  say(c, scene);
  c.h.emit('mission', 'sw_done', { value: paid, ref: String(n), text: SLACK.jobs[n - 1].title });
}
