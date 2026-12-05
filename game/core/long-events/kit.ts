import { rareDefinition } from '../../rare-events';
import { LONG_SCRIPT } from '../../long-events/script';
import { rareDistance as gap, rarePlayer, rareRecord, rareStage } from '../../rare-types';
import type {
  LongChapter, LongMeta, RareCastView, RareDefinition, RareHooks, RarePropView, RareRecord, RareRun, RareState, RareTarget,
} from '../../rare-types';
import { createActor, walkTo } from '../actors';
import { clearFootSegment } from '../foot-navigation';
import { vehicleExitPositions, pointVehicleContact } from '../vehicle-footprint';
import { senseTraffic } from '../traffic-perception';
import type { GameState, NpcState, Vec2, VehicleState, WorldDefinition } from '../types';

/** Everything a long-event handler needs for one decision or frame. */
export interface LongCtx {
  s: GameState; run: RareRun; w: WorldDefinition; h: RareHooks;
  def: RareDefinition; meta: LongMeta; record: RareRecord; chapter: LongChapter;
}
export function longCtx(s: GameState, run: RareRun, w: WorldDefinition, h: RareHooks): LongCtx {
  const def = rareDefinition(run.id)!, meta = def.long!;
  run.long ??= { notes: [], played: [] };
  return { s, run, w, h, def, meta, record: rareRecord(s.rare, run.id), chapter: meta.chapters[Math.min(2, run.episode)] };
}

export const offset = (p: Vec2, x = 0, z = 0): Vec2 => ({ x: p.x + x, z: p.z + z });
export const at = (c: { run: RareRun }, x = 0, z = 0): Vec2 => offset(c.run.origin, x, z);
export const slotId = (id: string, slot: string): string => `rare-${id.toLowerCase()}-${slot}`;
export const clamp = (value: number, min = 0, max = 1): number => Math.min(max, Math.max(min, value));
export const stopped = (car: VehicleState | undefined): car is VehicleState => !!car && car.health > 0 && Math.abs(car.speed) < .7;
export const playerCar = (s: GameState): VehicleState | undefined => s.vehicles.find(car => car.id === s.player.vehicleId);

// ── Fates ─────────────────────────────────────────────────────────────────────
/** A named adult's fate is a durable fact: a dead contact is never respawned or renamed. */
export const fate = (c: { run: RareRun; record?: RareRecord }, slot: string): string =>
  c.run.text[`fate.${slot}`] ?? c.record?.text[`fate.${slot}`] ?? '';
export const dead = (c: { run: RareRun; record?: RareRecord }, slot: string): boolean => fate(c, slot) === 'dead';

// ── Cast and transport ───────────────────────────────────────────────────────
export function person(c: LongCtx, slot: string, p: Vec2, heading = Math.PI): NpcState | undefined {
  if (dead(c, slot)) return undefined;
  const id = slotId(c.run.id, slot);
  let actor = c.s.peds.find(item => item.id === id);
  if (!actor) {
    actor = createActor(id, 'incident-local', p, heading); actor.health = 100;
    c.s.peds.push(actor);
  }
  if (!c.run.actors.includes(id)) c.run.actors.push(id);
  return actor;
}
export const who = (c: { s: GameState; run: RareRun }, slot: string): NpcState | undefined =>
  c.s.peds.find(actor => actor.id === slotId(c.run.id, slot));
export const alive = (c: LongCtx, slot: string): boolean => {
  const actor = who(c, slot);
  return actor ? actor.health > 0 : !dead(c, slot);
};
export function car(c: LongCtx, slot: string, model: string, p: Vec2, heading = 0): VehicleState | undefined {
  const id = c.run.text[`car.${slot}`] ?? slotId(c.run.id, slot);
  let found = c.s.vehicles.find(item => item.id === id);
  if (!found && c.run.flags[`lost.${slot}`]) return undefined;
  if (!found) for (const [dx, dz] of [[0, 0], [3.5, 0], [-3.5, 0], [0, 4.5], [0, -4.5], [7, 0], [-7, 0]]) {
    found = c.h.spawnVehicle(id, model, offset(p, dx, dz), heading);
    if (found) break;
  }
  if (found) {
    c.run.text[`car.${slot}`] = found.id;
    if (!c.run.vehicles.includes(found.id)) c.run.vehicles.push(found.id);
  }
  return found;
}
export const vehicle = (c: { s: GameState; run: RareRun }, slot: string): VehicleState | undefined =>
  c.s.vehicles.find(item => item.id === (c.run.text[`car.${slot}`] ?? slotId(c.run.id, slot)));

// ── Positions ────────────────────────────────────────────────────────────────
export const near = (c: { s: GameState }, p: Vec2, r = 3.5): boolean => gap(rarePlayer(c.s), p) <= r;
export const onFoot = (c: { s: GameState }): boolean => !c.s.player.vehicleId;
/** The player's vehicle is stopped inside the bay. */
export function parkedAt(c: LongCtx, p: Vec2, r = 6, slot?: string): boolean {
  const ride = playerCar(c.s);
  if (!ride || slot && ride.id !== vehicle(c, slot)?.id) return false;
  return stopped(ride) && gap(ride, p) <= r;
}

// ── Stages ───────────────────────────────────────────────────────────────────
export const stageName = (c: LongCtx): string => c.chapter.stages[c.run.stage] ?? '';
export const stageIs = (c: LongCtx, ...names: string[]): boolean => names.includes(stageName(c));
export function goto(c: LongCtx, name: string, cue?: string): void {
  const index = c.chapter.stages.indexOf(name);
  if (index < 0) return;
  rareStage(c.run, index, c.h);
  if (cue) say(c, cue);
}

// ── Cues and notes ───────────────────────────────────────────────────────────
/** Emits one authored cue. Its text and speakers live in the shared script; presentation never decides progress. */
export function say(c: LongCtx, cue: string, options: { repeat?: boolean; urgent?: boolean } = {}): boolean {
  const lines = LONG_SCRIPT[cue];
  if (!lines?.length) return false;
  const played = c.run.long!.played;
  if (!options.repeat && played.includes(cue)) return false;
  if (!played.includes(cue)) { played.push(cue); if (played.length > 72) played.splice(0, played.length - 72); }
  c.h.emit('dialogue', 'rare_line', { ref: c.run.id, cue, speaker: lines[0].speaker, text: lines[0].text,
    value: options.urgent ? 1 : 0, x: c.run.origin.x, z: c.run.origin.z });
  return true;
}
/** Essential facts enter the durable recap the moment they commit, independent of audio. */
export function note(c: LongCtx, raw: string): void {
  // A saved note holds at most 300 characters.
  const notes = c.run.long!.notes, text = raw.length > 300 ? `${raw.slice(0, 299)}…` : raw;
  if (notes.includes(text)) return;
  notes.push(text);
  if (notes.length > 8) notes.splice(0, notes.length - 8);
}
export function notice(c: LongCtx, text: string): void {
  c.h.emit('mission', 'rare_notice', { ref: c.run.id, text });
}

// ── Transactions ─────────────────────────────────────────────────────────────
interface Pending { id: string; rare: RareState; cash: number; ledger: number; checkpoint: GameState['checkpoint'] }
const pending = new WeakMap<GameState, Pending>();
/**
 * A consequential choice is prepared against a detached copy, committed, and then persisted.
 * If storage refuses the checkpoint, the caller restores the copy, so a choice never appears
 * saved when it was not. Returns false when no valid checkpoint can be captured yet.
 */
export function decide(c: LongCtx, key: string, apply: () => void): boolean {
  if (c.h.canCapture && !c.h.canCapture()) {
    notice(c, 'Settle the current trip or recovery first. This decision is still open.');
    return false;
  }
  pending.set(c.s, { id: `${c.run.id}.${c.run.episode}.${key}`, rare: structuredClone(c.s.rare), cash: c.s.player.cash,
    ledger: c.s.rewardLedger.length, checkpoint: c.s.checkpoint });
  c.run.text[`decision.${key}`] = String(c.run.episode);
  c.h.emit('mission', 'rare_commit', { ref: c.run.id, text: key });
  apply();
  c.h.capture();
  return true;
}
export function revertLongTransaction(s: GameState): boolean {
  const tx = pending.get(s);
  if (!tx) return false;
  pending.delete(s);
  s.rare = tx.rare; s.player.cash = tx.cash; s.rewardLedger.length = tx.ledger; s.checkpoint = tx.checkpoint;
  return true;
}
export const acknowledgeLongTransaction = (s: GameState): void => { pending.delete(s); };

// ── Settlement ───────────────────────────────────────────────────────────────
/** Settles the current chapter with an interim result and books the next appointment. */
export function chapterEnd(c: LongCtx, summary: string, payout = 0): void {
  c.run.text.outcomeKey = `c${c.run.episode + 1}`;
  c.h.finish(summary, payout, true);
}
/**
 * Settles the final chapter with a principal ending, or any chapter with a terminal closure.
 * A summary built from the run's own facts replaces the authored default when the ending has variants.
 */
export function conclude(c: LongCtx, key: string, payout?: number, summary?: string): void {
  const outcome = c.meta.outcomes[key];
  if (!outcome) return;
  c.run.text.outcomeKey = key;
  c.h.finish(summary ?? outcome.summary, payout ?? outcome.payout, false);
}

// ── Escort and passengers ────────────────────────────────────────────────────
const riding = (actor: NpcState | undefined): boolean => !!actor && actor.mode === 'riding';
export { riding };
/** Walks a willing adult beside the player, and seats them only when the player's car is stopped beside them. */
export function escort(c: LongCtx, actor: NpcState | undefined, dt: number, seats = 4): 'walking' | 'riding' | 'waiting' {
  if (!actor || actor.health <= 0) return 'waiting';
  const ride = playerCar(c.s);
  if (riding(actor)) {
    if (!ride || actor.vehicleId !== ride.id) {
      const holder = c.s.vehicles.find(v => v.id === actor.vehicleId);
      if (holder && stopped(holder)) alight(c, actor, holder);
      return 'waiting';
    }
    return 'riding';
  }
  if (ride) {
    const aboard = c.s.peds.filter(p => p.mode === 'riding' && p.vehicleId === ride.id).length;
    if (stopped(ride) && gap(actor, ride) < 5.5 && aboard < seats) {
      actor.mode = 'riding'; actor.vehicleId = ride.id; actor.moving = false;
      return 'riding';
    }
    walkTo(actor, ride, 2.2, dt, c.s, c.w, 1.6);
    return 'walking';
  }
  if (gap(actor, c.s.player) > 2.2) { walkTo(actor, c.s.player, gap(actor, c.s.player) > 9 ? 3.4 : 1.9, dt, c.s, c.w, 1.8); return 'walking'; }
  actor.moving = false; return 'waiting';
}
/** Steps a passenger out on a clear, car-free spot beside the vehicle. */
export function alight(c: { s: GameState; w: WorldDefinition }, actor: NpcState, holder?: VehicleState): boolean {
  const ride = holder ?? c.s.vehicles.find(v => v.id === actor.vehicleId);
  if (!ride) { actor.mode = 'waiting'; actor.vehicleId = null; return true; }
  const exit = vehicleExitPositions(ride, 3, 4).find(p => clearFootSegment(ride, p, c.w, .35)
    && c.s.vehicles.every(v => !pointVehicleContact(p, .6, v)) && gap(p, c.s.player) > 1.1
    && c.s.peds.every(other => other === actor || other.health <= 0 || other.mode === 'riding' || gap(p, other) > 1.1));
  if (!exit) return false;
  Object.assign(actor, exit, { mode: 'waiting', vehicleId: null, moving: false, path: [], pathIndex: 0,
    previous: { ...exit, heading: actor.heading } });
  return true;
}
/** Walks an event driver to their own car and seats them at the wheel once it is standing still. */
export function board(c: LongCtx, actor: NpcState | undefined, ride: VehicleState | undefined, dt: number, pace = 1.8): boolean {
  if (!actor || !ride || actor.health <= 0) return false;
  if (riding(actor)) return actor.vehicleId === ride.id;
  // The door on the side they are already standing: nobody walks round through the traffic lane.
  const rx = Math.cos(ride.heading), rz = Math.sin(ride.heading);
  const side = (actor.x - ride.x) * rx + (actor.z - ride.z) * rz >= 0 ? 1 : -1;
  const door = { x: ride.x + rx * 1.9 * side, z: ride.z + rz * 1.9 * side };
  if (gap(actor, ride) > 3.2 && !walk(c, actor, door, dt, pace, .6)) return false;
  if (!stopped(ride) || c.s.player.vehicleId === ride.id) return false;
  actor.mode = 'riding'; actor.vehicleId = ride.id; actor.moving = false;
  return true;
}

const lane = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export type DriveState = 'driving' | 'held' | 'arrived';
/**
 * A story driver at the wheel of an event car. It follows an authored street path at a calm pace with the
 * perception ambient traffic uses (people, cars, junctions), never turns on the spot, and comes to a gentle
 * stop at the end, settling onto `heading` when given. The story sets velocity each tick; contact still
 * resolves physically. Progress lives in run values under `drive.<key>`, so a reload resumes the same leg.
 */
export function drive(c: LongCtx, ride: VehicleState, path: readonly Vec2[], key: string, dt: number,
  options: { pace?: number; heading?: number; park?: boolean } = {}): DriveState {
  const field = `drive.${key}`, fx = Math.sin(ride.heading), fz = -Math.cos(ride.heading);
  // Physics drags an unattended car a little every tick. Plan from the speed the driver asked for, unless
  // contact has really slowed the car, so the authored pace is the pace actually driven.
  const measured = Math.max(0, ride.vx * fx + ride.vz * fz), commanded = c.run.values[`${field}.v`];
  const speed = commanded !== undefined && measured > commanded - 1.2 ? commanded : measured;
  const halt = (): void => { ride.vx = 0; ride.vz = 0; ride.speed = 0; ride.brakeLight = true; c.run.values[`${field}.v`] = 0; };
  if (ride.health <= 0 || ride.damage?.burning || !path.length) { halt(); return 'held'; }
  let i = Math.min(c.run.values[field] ?? 0, path.length - 1);
  while (i < path.length - 1 && gap(ride, path[i]) < Math.max(2.6, speed * .85)) i++;
  c.run.values[field] = i;
  let remaining = gap(ride, path[i]);
  for (let k = i; k < path.length - 1; k++) remaining += gap(path[k], path[k + 1]);
  if (i === path.length - 1 && remaining < .4) {
    halt();
    if (options.heading !== undefined && Math.abs(lane(options.heading - ride.heading)) < .35) ride.heading = options.heading;
    return 'arrived';
  }
  const aim = path[i], bend = lane(Math.atan2(aim.x - ride.x, ride.z - aim.z) - ride.heading);
  let desired = (options.pace ?? 6.5) * Math.max(.3, 1 - Math.abs(bend) * .6);
  desired = Math.min(desired, Math.max(.45, Math.sqrt(2 * 1.6 * Math.max(0, remaining - .3))));
  // Pulling into a row of parked cars, a driver closes up to a car length's courtesy rather than a moving gap.
  const parking = !!options.park && remaining < 14;
  const hazard = senseTraffic(c.s, ride, c.w, { desiredSpeed: desired, headway: parking ? .8 : 1.5, minGap: parking ? .9 : 2.4, comfortableBrake: 2.8, reactionTime: .45, intent: aim });
  desired = hazard.emergency ? 0 : Math.min(desired, hazard.speedLimit);
  const next = desired > speed ? Math.min(desired, speed + 1.9 * dt) : Math.max(desired, speed - 5.5 * dt);
  // A car turns only while it rolls: about a 4.5 m turning circle at walking pace.
  const yaw = next * .23 * dt;
  ride.heading = lane(ride.heading + Math.max(-yaw, Math.min(yaw, bend)));
  ride.vx = Math.sin(ride.heading) * next; ride.vz = -Math.cos(ride.heading) * next; ride.speed = next;
  c.run.values[`${field}.v`] = Math.round(next * 1000) / 1000;
  ride.brakeLight = next < speed - .02 || next < .1;
  return next < .25 && desired < .25 ? 'held' : 'driving';
}
export function walk(c: LongCtx, actor: NpcState | undefined, p: Vec2, dt: number, speed = 1.7, stop = .5): boolean {
  if (!actor || actor.health <= 0 || riding(actor)) return false;
  walkTo(actor, p, speed, dt, c.s, c.w, stop);
  return gap(actor, p) <= stop + .15;
}
export function face(actor: NpcState | undefined, p: Vec2): void {
  if (actor && !actor.moving) actor.heading = Math.atan2(p.x - actor.x, actor.z - p.z);
}

// ── Harm ─────────────────────────────────────────────────────────────────────
/**
 * Records new injuries and deaths among named adults once. Returns the slots that changed this frame.
 * Handlers decide what each fate means; there is no blanket failure for a casualty.
 */
export function harm(c: LongCtx, slots: readonly string[]): { hurt: string[]; killed: string[] } {
  const hurt: string[] = [], killed: string[] = [];
  for (const slot of slots) {
    const actor = who(c, slot);
    if (!actor) continue;
    const before = c.run.values[`hp.${slot}`] ?? 100;
    if (actor.health <= 0 && fate(c, slot) !== 'dead') {
      c.run.text[`fate.${slot}`] = 'dead'; killed.push(slot);
    } else if (actor.health > 0 && actor.health < before - 4) {
      if (!fate(c, slot)) c.run.text[`fate.${slot}`] = 'hurt';
      hurt.push(slot);
    }
    c.run.values[`hp.${slot}`] = actor.health;
  }
  return { hurt, killed };
}
/** An aimed weapon or live fire near the scene counts as threatening conduct; a holstered one does not. */
export function threatening(c: LongCtx, radius = 40): boolean {
  if (c.s.player.vehicleId !== null || gap(c.s.player, c.run.origin) > radius) return false;
  return c.s.arsenal.equipped !== 'unarmed' && (c.s.arsenal.aiming || c.s.arsenal.flights.length > 0)
    || c.s.combat.projectiles.length > 0;
}

/**
 * Physical wear on an event object: a ramming vehicle, rounds striking beside it, or fire around it.
 * Returns the remaining condition (0–100). The condition is a saved fact, so it never resets on reload.
 */
export function wear(c: LongCtx, key: string, p: Vec2, dt: number): number {
  const field = `cond.${key}`;
  let condition = c.run.values[field] ?? 100;
  if (condition <= 0) return 0;
  const cooldown = c.run.values[`hit.${key}`] ?? 0;
  if (cooldown > 0) c.run.values[`hit.${key}`] = Math.max(0, cooldown - dt);
  else if (c.s.vehicles.some(v => gap(v, p) < 2.1 && Math.abs(v.speed) > 4)) { condition -= 35; c.run.values[`hit.${key}`] = 1; }
  else if (c.s.combat.projectiles.some(shot => gap(shot, p) < 1.3)) { condition -= 9; c.run.values[`hit.${key}`] = .25; }
  if (c.s.combat.hazards.some(fire => fire.kind === 'fire' && gap(fire, p) < fire.radius + .8)) condition -= 22 * dt;
  c.run.values[field] = Math.max(0, condition);
  return c.run.values[field];
}

// ── Presentation ─────────────────────────────────────────────────────────────
export function cast(c: { def: RareDefinition; meta: LongMeta; s: GameState; run: RareRun | null; record?: RareRecord },
  slot: string, p: Vec2, extra: Partial<RareCastView> = {}): RareCastView | undefined {
  const role = c.meta.cast[slot];
  if (!role) return undefined;
  const id = slotId(c.def.id, slot), actor = c.s.peds.find(item => item.id === id);
  if (c.run?.text[`fate.${slot}`] === 'dead' || c.record?.text[`fate.${slot}`] === 'dead') return undefined;
  return { id, name: role.name, color: role.color, wardrobe: role.wardrobe, x: p.x, z: p.z, ...extra,
    ...(actor ? { x: actor.x, z: actor.z, heading: actor.heading, pose: actor.health <= 0 ? 'down' as const : extra.pose } : {}) };
}
export const prop = (id: string, kind: string, label: string, p: Vec2, extra: Partial<RarePropView> = {}): RarePropView =>
  ({ id, kind, label, status: 'idle', x: p.x, z: p.z, ...extra });
export const target = (id: string, label: string, p: Vec2, radius = 3.2, inVehicle = false): RareTarget =>
  ({ id, label, x: p.x, z: p.z, radius, inVehicle });
export { gap, rarePlayer };
