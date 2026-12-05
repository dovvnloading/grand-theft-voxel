import { clearFootSegment } from './foot-navigation';
import { streetLineOfSight } from './street-senses';
import type { CrowdPedestrian } from './crowd';
import type { SamaritanScene, StolenRide } from './samaritan';
import type { GameEvent, GameState, NpcState, Vec2, WorldDefinition } from './types';
import type { Protagonist } from '../rare-types';
import { activeProtagonist } from '../protagonists';

export const DEEDS = ['mugging', 'carjacking', 'hurt', 'threatened', 'foiled', 'witnessed'] as const;
export type Deed = typeof DEEDS[number];
export const VISITS = ['together', 'away', 'returned', 'rolled'] as const;
export interface PersonalMemory {
  deed: Deed;
  rescue?: 'mugging' | 'carjacking';
  visit: typeof VISITS[number];
  after: number;
  repaid: boolean;
  /** The lead this person remembers (#90). Records saved before Kian was playable have none and mean Mara. */
  lead?: Protagonist;
}
/** Who a personal memory belongs to. City-wide reputation is shared; personal recognition is not. */
export const memoryLead = (m: PersonalMemory): Protagonist => m.lead ?? 'mara';
const LEAD_NAMES: Record<Protagonist, string> = { mara: 'Mara', kian: 'Kian' };
export interface StreetHistory {
  rng: number;
  nextScene: number;
  people: Record<string, PersonalMemory>;
  /** A death retires the identity immediately, even if the body is still on screen. */
  lives: Record<string, number>;
}
export type StreetEmit = (type: GameEvent['type'], key: string, extra?: Partial<GameEvent>) => void;
type Walker = (p: CrowdPedestrian, dx: number, dz: number) => boolean;
export interface StreetState {
  history: StreetHistory;
  revision: number;
  nextLook: number;
  announceAfter: number;
  witnessAfter: number;
  residents?: { cast: CrowdPedestrian[]; byId: Map<string,CrowdPedestrian> };
  scene?: SamaritanScene;
  ride?: StolenRide;
  aid?: { helper: CrowdPedestrian; enemy?: NpcState; expires: number; settled: number };
}
export function newStreet(seed: number, history?: StreetHistory): StreetState {
  return { history: history ?? { rng: (seed ^ 0x5a4e19) >>> 0, nextScene: 32, people: {}, lives: {} },
    revision: 0, nextLook: 0, announceAfter: 0, witnessAfter: 0 };
}
export function streetRoll(h: StreetHistory): number {
  h.rng = (Math.imul(h.rng, 1664525) + 1013904223) >>> 0;
  return h.rng / 4294967296;
}
const firstNames = ['Alma','Ben','Cleo','Dev','Elena','Frankie','Gail','Hollis','Ida','Jules','Kitty','Leon','Min','Nell','Otis','Paz','Rae','Sol','Tess','Val','Wes','Yasmin','Jo','Cal'];
const surnames = ['Bell','Costa','Doyle','Ellis','Flynn','Green','Hsu','Ibarra','Kerr','Lowe','Mills','Neri','Oh','Price','Reed','Soto','Tran','Vega','West','Yuen','Cole','Dunn','Park','Shaw','Voss','Wong','Young','Ruiz','Ward'];
export function residentName(p: CrowdPedestrian): string {
  if (!p.generation && p.id === 'county-etta') return 'Etta';
  if (!p.generation && p.id === 'county-ada') return 'Ada';
  const suffix = p.id.match(/\d+$/);
  const n = suffix ? Number(suffix[0]) : Array.from(p.id).reduce((hash,c)=>(Math.imul(hash,31)+c.charCodeAt(0))>>>0,0);
  const i = n + p.generation * 113, group = Math.floor(i/(firstNames.length*surnames.length));
  const initial = group ? String.fromCharCode(65 + (group-1)%26) + '. ' : '';
  return firstNames[i % firstNames.length] + ' ' + initial + surnames[(Math.floor(i / firstNames.length) + i * 5) % surnames.length];
}
export const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
/** Whether this person can see and identify whichever lead is active; remember() records which one. */
export function identifiesLead(s: GameState, p: Vec2 & {heading:number}, w: WorldDefinition, range: number) {
  const d = gap(p,s.player);
  return d <= range && (d < 3.2 || (s.player.x-p.x)*Math.sin(p.heading) - (s.player.z-p.z)*Math.cos(p.heading) > -.15*d) &&
    streetLineOfSight(s,p,s.player,w);
}
export const rescued = (m?: PersonalMemory) => m?.deed === 'mugging' || m?.deed === 'carjacking';
export function remember(s: GameState, id: string, deed: Deed, generation = 0) {
  const old = s.street.history.people[id], lead = activeProtagonist(s), same = !!old && memoryLead(old) === lead;
  if (deed === 'witnessed' && old || same && (old?.deed === deed || deed === 'threatened' && old?.deed === 'hurt')) return;
  // A different lead's encounter replaces the memory instead of being credited to the first lead.
  const rescue = deed === 'mugging' || deed === 'carjacking' ? deed : same ? old?.rescue : undefined;
  if (generation > 0) s.street.history.lives[id] = generation;
  s.street.history.people[id] = { deed, rescue, visit: 'together', after: s.time + 45, repaid: false, lead };
  s.street.revision++;
}
export function retireResident(s: GameState, p: CrowdPedestrian) {
  if (!s.street.history.people[p.id] && !s.street.history.lives[p.id]) return;
  delete s.street.history.people[p.id];
  s.street.history.lives[p.id] = p.generation + 1;
  s.street.revision++;
}
export function restoreResidents(s: GameState) {
  for (const p of s.crowd) p.generation = s.street.history.lives[p.id] ?? 0;
}
export function face(p: CrowdPedestrian, at: Vec2) {
  p.heading = Math.atan2(at.x - p.x, p.z - at.z);
  p.mode = 'idle'; p.idleTimer = .2; p.moving = false;
}
export function stepToward(p: CrowdPedestrian, at: Vec2, speed: number, stop: number, dt: number, walk: Walker) {
  const dx = at.x - p.x, dz = at.z - p.z, d = Math.hypot(dx, dz);
  if (d <= stop) { face(p, at); return true; }
  const step = Math.min(d - stop, speed * dt);
  p.mode = 'walk';
  return walk(p, dx / d * step, dz / d * step);
}
export function shyAway(p: CrowdPedestrian, from: Vec2) {
  p.activity = undefined; p.glance = undefined; p.alarm = undefined;
  p.panicFrom = { x: from.x, z: from.z }; p.panicTimer = 4; p.mode = 'panic';
}
export function streetNotice(emit: StreetEmit, key: string, p: CrowdPedestrian, text: string) {
  emit('companion', key, { ref: p.id, speaker: residentName(p), text, x: p.x, z: p.z });
}
function recognize(s: GameState, p: CrowdPedestrian, m: PersonalMemory, emit: StreetEmit) {
  m.visit = 'returned'; s.street.revision++;
  const friendly = rescued(m), name = residentName(p), who = LEAD_NAMES[memoryLead(m)];
  if (friendly) {
    p.glance = { at: {x:s.player.x, z:s.player.z}, until: s.time + 1.8, wave: true, keepsake:m.rescue };
  } else shyAway(p, s.player);
  if (s.time < s.street.announceAfter) return;
  s.street.announceAfter = s.time + 10;
  const text = m.deed === 'mugging' ? name + ' taps the pocket where they keep their pay envelope and waves.'
    : m.deed === 'carjacking' ? name + ' lifts their car keys in greeting.'
    : m.rescue ? name + ' remembers who helped them, and who hurt them. They give ' + who + ' room.'
    : m.deed === 'foiled' ? name + ' recognizes ' + who + ' and backs away.'
    : m.deed === 'witnessed' ? name + ' saw the trouble last time and gives ' + who + ' room.'
    : name + ' recognizes ' + who + ' and backs off.';
  streetNotice(emit, 'neighbor_recognizes', p, text);
}
function activeThreat(s: GameState, p: CrowdPedestrian, w: WorldDefinition) {
  return s.peds.find(enemy => enemy.health > 0 && (enemy.mode === 'chase' || enemy.mode === 'windup') &&
    enemy.attention?.subject === 'player' && gap(enemy, s.player) < 7 && gap(enemy,p) < 13 && streetLineOfSight(s,p,enemy,w));
}
export const AID_CHANCE = .12;
/** One roll per eligible reunion. Waiting in place, reloading, and walking through a doorway cannot reroll it. */
export function rememberNeighbors(s: GameState, w: WorldDefinition, emit: StreetEmit) {
  if (s.time < s.street.nextLook) return;
  s.street.nextLook = s.time + .5;
  const history = s.street.history;
  const records = Object.entries(history.people);
  if (!records.length) return;
  let residents = s.street.residents;
  if (!residents || residents.cast !== s.crowd || residents.byId.size !== s.crowd.length)
    s.street.residents = residents = {cast:s.crowd,byId:new Map(s.crowd.map(p=>[p.id,p]))};
  for (const [id,m] of records) {
    const p = residents.byId.get(id);
    if (!p) {
      const actor = s.peds.find(a=>a.id===id);
      if (m.visit !== 'away' && (!actor || gap(s.player,actor)>34)) { m.visit='away'; s.street.revision++; }
      continue;
    }
    if (p.health <= 0) continue;
    const d = gap(s.player, p);
    if (d > 34) {
      if (m.visit !== 'away') { m.visit = 'away'; s.street.revision++; }
      continue;
    }
    if (m.visit === 'rolled' || m.visit === 'together' || s.player.vehicleId || s.recoveryTimer || s.player.health <= 0 || d > 13 || p.mode === 'downed' ||
      p.mode === 'panic' || p.encounter?.covered || p.encounter?.fighting || s.street.scene?.victim === p ||
      s.street.scene?.offender === p || memoryLead(m) !== activeProtagonist(s) || !identifiesLead(s,p,w,13)) continue;
    if (m.visit === 'away') recognize(s, p, m, emit);
    if (m.visit !== 'returned' || !rescued(m) || m.repaid || s.time < m.after || s.street.aid ||
      !clearFootSegment(p, s.player, w)) continue;
    const enemy = activeThreat(s,p,w);
    if (!enemy && s.player.health > 55) continue;
    m.visit = 'rolled'; m.after = s.time + 120; s.street.revision++;
    if (streetRoll(history) >= AID_CHANCE) continue;
    p.activity = undefined; p.glance = undefined;
    s.street.aid = { helper: p, enemy, expires: s.time + 8, settled: 0 };
  }
}
/** Called only after the ordinary enemy sight test succeeds. A familiar face shortens the alarm on a later encounter. */
export function recognizedOpponent(s: GameState, actor: NpcState) {
  const m = s.street.history.people[actor.id];
  if (m?.deed !== 'hurt' || s.player.vehicleId || memoryLead(m) !== activeProtagonist(s)) return false;
  if (m.visit === 'away') { m.visit = 'returned'; s.street.revision++; }
  return m.visit === 'returned';
}
export function stepFavor(s: GameState, dt: number, w: WorldDefinition, emit: StreetEmit, walk: Walker) {
  const aid = s.street.aid;
  if (!aid) return;
  const p = aid.helper, m = s.street.history.people[p.id], enemy = aid.enemy;
  const cancel = () => { p.streetPose = undefined; s.street.aid = undefined; };
  if (!m || !rescued(m) || m.repaid || memoryLead(m) !== activeProtagonist(s) || p.health <= 0 || p.mode === 'downed' || p.mode === 'panic' ||
    s.player.vehicleId || s.recoveryTimer || s.player.health <= 0 || s.time > aid.expires || gap(p, s.player) > 16 ||
    !streetLineOfSight(s, p, s.player, w) || !clearFootSegment(p, s.player, w)) { cancel(); return; }
  if (enemy && (!s.peds.includes(enemy) || enemy.health <= 0 || enemy.attention?.subject !== 'player' ||
    !['chase','windup'].includes(enemy.mode) || gap(enemy,s.player) > 8 || !streetLineOfSight(s,p,enemy,w))) { cancel(); return; }
  if (!enemy && s.player.health > 55) { cancel(); return; }
  const stop = enemy ? 5 : 1.45;
  if (gap(p, s.player) > stop + .06) {
    p.streetPose = undefined;
    stepToward(p, s.player, 3.45, stop, dt, walk); return;
  }
  face(p, enemy ?? s.player); p.streetPose = enemy ? 'beckon' : 'kneel';
  aid.settled += dt;
  if (aid.settled < (enemy ? .28 : .85)) return;
  m.repaid = true; s.street.revision++;
  const keepsake = m.deed === 'carjacking' ? 'car keys' : 'pay envelope';
  let text: string;
  if (enemy) {
    enemy.mode = 'stunned'; enemy.stunTimer = Math.max(enemy.stunTimer, 2.4);
    enemy.actionTimer = 0; enemy.attackCooldown = Math.max(enemy.attackCooldown, 2.5);
    enemy.heading = Math.atan2(p.x - enemy.x, enemy.z - p.z);
    text = residentName(p) + ' remembers the ' + keepsake + ' and gets your attacker to turn around.';
    shyAway(p, enemy);
  } else {
    const health = Math.min(24, 100 - s.player.health);
    s.player.health += health;
    text = residentName(p) + ' remembers the ' + keepsake + ' and dresses your wound. +' + health + ' health.';
  }
  cancel();
  streetNotice(emit, 'neighbor_repaid', p, text);
}
