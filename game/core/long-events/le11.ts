import { registerLong, type LongPolicy, type LongScene, type LongViewCtx } from './registry';
import {
  alight, board, car, cast, chapterEnd, conclude, dead, decide, drive, face, gap, goto, note, notice, person,
  playerCar, prop, rarePlayer, riding, say, slotId, stageName, target, vehicle, walk, who, type LongCtx,
} from './kit';
import { pointVehicleContact } from '../vehicle-footprint';
import type { RareCastView, RareDirectorHooks, RarePropView, RareRecord, RareTarget } from '../../rare-types';
import type { GameState, Vec2, VehicleState, WorldDefinition } from '../types';

/**
 * LE11 — All Clear. Sabine Trask runs an outdoor evacuation drill along the east service apron of the Grand
 * Palace. Edgar Kest uses the cleared, orderly lanes to take workers' tools against invented booking costs.
 * Mara clears the route and runs the drill, steps in (or does not) when his van loads, and certifies only
 * what is true. Interior evacuation is never simulated: everyone starts at an exterior door.
 * Facts: layout (court|lane), loc.<barrier|kit|trunk> (path|carried|line|rack), carry, permCases, laneMarked,
 * tagged, tagsRead, lit, bag (turn|fetch|got|done), stopped, restarted, bagLive, leg.<slot>, arrived.<slot>,
 * arrivals, tick.<slot>, signed1, back, in.<slot>; case.<kit|machine|lamp|house|basic> (rack|door|van|carried|bay|
 * offsite|destroyed|surrendered|released|station|stand), tag.<case>, inspect.<case>, id.<case>, proof.<case>,
 * perm.<nev|lidia>, pressure, window, standstill (ownership|dispatch), dispatch (called|walking|arrived|late),
 * depart (closing|driving|gone), plan (public|release|collect), name.<nev|lidia|ruben> (yes|no), settled,
 * card (endorse|misleading|withhold), sabineSign (beside|refused|none), completeness, codaVariant, danger.
 */
const ID = 'LE11';
const NORTH = 0, SOUTH = Math.PI, EAST = Math.PI / 2, WEST = -Math.PI / 2;
type Memory = { text: Record<string, string>; flags: Record<string, boolean>; values: Record<string, number> };
type Pose = Vec2 & { h: number };
type Layout = 'court' | 'lane';
type Walker = 'tamar' | 'lidia' | 'ruben' | 'nev';
type CaseId = 'kit' | 'machine';
type Plan = 'public' | 'release' | 'collect';
const P = (x: number, z: number): Vec2 => ({ x, z });

const CAST = ['sabine', 'nev', 'edgar', 'tamar', 'ruben', 'lidia', 'ilse'] as const;
const WALKERS: readonly Walker[] = ['tamar', 'lidia', 'ruben', 'nev'];
const PERSONAL: readonly CaseId[] = ['kit', 'machine'];
const OWNER: Record<CaseId, 'nev' | 'lidia'> = { kit: 'nev', machine: 'lidia' };
const FIRST: Record<string, string> = { sabine: 'Sabine', nev: 'Nev', edgar: 'Edgar', tamar: 'Tamar', ruben: 'Ruben', lidia: 'Lidia', ilse: 'Ilse', mara: 'Mara' };
const KEY: Record<Plan, string> = { public: 'public_reopening', release: 'negotiated_release', collect: 'collection_contract' };
const EFFECT: Record<Plan, string> = { public: 'LE11:holding-bay', release: 'LE11:tool-inspection', collect: 'LE11:paid-reservation' };
const WINDOW = 90, DISPATCH = 12, READ = 2.5;
const LABEL: Record<string, string> = {
  barrier: 'the council barrier', kit: "Nev's grey case", trunk: "Nev's cable trunk", machine: "Lidia's tall case",
  lamp: "Edgar's follow spot", house: 'the house dimmer case', basic: "the promoter's basic kit",
};
const CASE_NAME: Record<CaseId, string> = { kit: "Nev's grey case", machine: "Lidia's machine" };

// ── The east service apron, the back court and the front corner ─────────────
// The Palace's east wall stands at x 306, its back wall at z -626 and its front at z -588; the road runs at x 313+.
const WALL_X = 308.6;
const DOOR: Record<'stage' | 'wardrobe' | 'dock' | 'box', Pose> = {
  stage: { x: 306.12, z: -594.3, h: EAST }, wardrobe: { x: 306.12, z: -606.5, h: EAST },
  dock: { x: 300.5, z: -626.12, h: NORTH }, box: { x: 301.5, z: -587.88, h: SOUTH },
};
const START: Record<Walker, Vec2> = { tamar: P(301.5, -586.75), lidia: P(307.35, -606.5), ruben: P(300.5, -627.4), nev: P(307.15, -594.6) };
const BOARD: Record<Layout, Pose> = { lane: { x: 312.6, z: -592.2, h: WEST }, court: { x: 291.6, z: -631.7, h: SOUTH } };
const SPOT: Record<Layout, Record<Walker | 'sabine', Vec2>> = {
  lane: { tamar: P(311.0, -590.7), lidia: P(311.0, -592.2), ruben: P(309.8, -591.45), nev: P(311.0, -593.7), sabine: P(312.45, -594.45) },
  court: { tamar: P(290.2, -630.3), lidia: P(291.6, -630.3), ruben: P(293.0, -630.3), nev: P(290.9, -629.0), sabine: P(294.1, -631.5) },
};
const ROUTE: Record<Layout, Record<Walker, readonly Vec2[]>> = {
  lane: {
    tamar: [P(307.9, -587.0), P(309.8, -589.3), SPOT.lane.tamar],
    lidia: [P(WALL_X, -605.6), P(WALL_X, -596.0), P(310.0, -593.3), SPOT.lane.lidia],
    ruben: [P(304.2, -627.5), P(307.8, -627.4), P(WALL_X, -625.6), P(WALL_X, -596.4), P(309.3, -593.0), SPOT.lane.ruben],
    nev: [P(309.5, -594.4), SPOT.lane.nev],
  },
  court: {
    tamar: [P(307.9, -587.0), P(WALL_X, -589.6), P(WALL_X, -626.3), P(306.0, -631.5), P(296.0, -631.5), SPOT.court.tamar],
    lidia: [P(WALL_X, -607.2), P(WALL_X, -626.3), P(306.0, -631.5), P(296.0, -631.5), SPOT.court.lidia],
    ruben: [P(297.6, -627.5), P(295.0, -629.3), SPOT.court.ruben],
    nev: [P(WALL_X, -595.6), P(WALL_X, -626.3), P(306.0, -631.5), P(296.0, -631.5), SPOT.court.nev],
  },
};
const EDGAR_CARD: Record<Layout, Vec2> = { lane: P(311.4, -595.6), court: P(295.5, -630.6) };
/** Sabine starts where the invitation found her, shows Mara the kerb board, then walks up the wall to the obstruction. */
const SABINE_START = P(309.4, -595.6), SABINE_VIEW = P(WALL_X, -598.2);
const SABINE_WALK: readonly Vec2[] = [P(311.0, -593.0), P(WALL_X, -595.3), SABINE_VIEW];
/** The middle of the apron, front corner to back court: real danger anywhere near it calls the drill off. */
const SITE = P(306.5, -609);
const BARRIER_PATH: Pose = { x: 310.3, z: -600.9, h: NORTH }, BARRIER_LINE: Pose = { x: 312.55, z: -620.4, h: EAST };
const CASE_PATH: Record<'kit' | 'trunk', Pose> = { kit: { x: 307.55, z: -600.35, h: EAST }, trunk: { x: 308.75, z: -600.55, h: .3 } };
const RACK: Pose = { x: 306.92, z: -611.6, h: EAST };
const ON_RACK: Record<'kit' | 'trunk' | 'house', { p: Vec2; y: number }> = {
  kit: { p: P(306.95, -612.05), y: .52 }, trunk: { p: P(306.95, -611.15), y: .06 }, house: { p: P(306.95, -611.15), y: 1.02 },
};
const MACHINE_DOOR: Pose = { x: 306.95, z: -608.6, h: EAST };
// The bay sits where the obstruction stood: the lamp post at (310.8, -608) leaves no room for a van's tail further north.
const VAN_BAY: Pose = { x: 311.4, z: -600.6, h: SOUTH }, VAN_DOCK: Pose = { x: 300.7, z: -628.95, h: EAST };
const HELD_BAY: Pose = { x: 310.9, z: -623.8, h: NORTH };
const IN_BAY: Record<string, Vec2> = { kit: P(310.35, -623.6), machine: P(311.45, -623.9) };
const ELEC: Pose = { x: 306.85, z: -598.8, h: EAST }, WARD: Pose = { x: 306.85, z: -609.0, h: EAST }, STAND: Pose = { x: 312.75, z: -613.4, h: WEST };
const NEV_BENCH = P(307.6, -598.8);
const EDGAR_KERB = P(312.4, -613.8), EDGAR_TAG: readonly Vec2[] = [P(307.6, -612.0), P(307.6, -608.6)];
const PHONE = P(307.4, -593.4), EXIT_CHECK = P(308.4, -589.0);
const ILSE_PATH: readonly Vec2[] = [P(288.5, -629.0), P(306.2, -629.0), P(WALL_X + .2, -625.8), P(309.5, -611.2)];
/** Out of the bay onto the southbound lane before the kerb board; in from the north, clear of the lamp post. */
const VAN_OUT: readonly Vec2[] = [P(312.6, -597.4), P(314.8, -594.6), P(316.5, -590.0), P(316.5, -566.0), P(316.5, -548.0), P(316.5, -525.0)];
const VAN_IN: readonly Vec2[] = [P(316.6, -614.0), P(314.0, -606.4), P(312.0, -603.0), P(VAN_BAY.x, VAN_BAY.z)];
const VAN_ARRIVE: Pose = { x: 316.6, z: -655, h: SOUTH };
const OFFSITE_Z = -558;
/** The chosen route, painted on the paving between the first and second visits. */
const ARROWS: Record<Layout, readonly Pose[]> = {
  lane: [{ x: WALL_X, z: -621, h: SOUTH }, { x: WALL_X, z: -613.5, h: SOUTH }, { x: WALL_X, z: -604.5, h: SOUTH }, { x: 309.3, z: -595.2, h: 2.66 }],
  court: [{ x: WALL_X, z: -597, h: NORTH }, { x: WALL_X, z: -606, h: NORTH }, { x: WALL_X, z: -615, h: NORTH }, { x: WALL_X, z: -623, h: NORTH },
    { x: 303, z: -631.5, h: WEST }, { x: 298.5, z: -631.5, h: WEST }],
};
const VAN_MODEL = 'union-panel', VAN_COLOR = 0x3b3340;
/** Ch2 idle places, all clear of the wall path and the van's tail. */
const IDLE2: Record<string, Vec2> = { sabine: P(307.25, -596.9), nev: P(307.3, -602.8), edgar: P(312.95, -604.4), lidia: P(307.3, -605.2), ruben: P(307.4, -609.6), ilse: P(310.0, -606.2) };
/** Where the people who do not work inside clear to in real danger: separate spots on the front pavement. */
const CLEAR_TO: Record<string, Vec2> = { sabine: P(309.5, -584.0), edgar: P(310.8, -580.5), ilse: P(307.8, -581.0) };
/** After a departure Edgar parks round the corner and walks back in: from the cross street, down the east pavement. */
const EDGAR_BACK: readonly Vec2[] = [P(309.5, -569.5), P(309.5, -584.0), P(308.4, -589.0), P(309.6, -596.0), IDLE2.edgar];

// ── Memory helpers ──────────────────────────────────────────────────────────
const layout = (m: Memory): Layout => m.text.layout === 'court' ? 'court' : 'lane';
const plan = (m: Memory): Plan | '' => (m.text.plan ?? '') as Plan | '';
const where = (m: Memory, key: string): string => m.text[`loc.${key}`] ?? '';
const custody = (m: Memory, id: string): string => m.text[`case.${id}`] ?? '';
const carrying = (m: Memory): string => m.text.carry ?? '';
const list = (names: readonly string[]): string => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
const fwd = (h: number): Vec2 => P(Math.sin(h), -Math.cos(h));
/** Where Mara stands to reach a van's open loading area, and where a case rests on its tail. */
function tailOf(v: { x: number; z: number; heading: number }, d = 3.75, side = 0): Vec2 {
  const f = fwd(v.heading), rx = Math.cos(v.heading), rz = Math.sin(v.heading);
  return P(v.x - f.x * d + rx * side, v.z - f.z * d + rz * side);
}
const TAIL_SIDE: Record<string, number> = { kit: .7, machine: .05, lamp: -.65, basic: .7, house: -.1 };
/** Cases waiting to be loaded stand on the paving just behind the back doors (the van is 5.05 m long). */
const TAIL_D = 2.95;
/** The paving behind the loading bay, where cases wait to be loaded and where returned ones are set down. */
const bayTail = (side: number, d = TAIL_D): Vec2 => tailOf({ x: VAN_BAY.x, z: VAN_BAY.z, heading: VAN_BAY.h }, d, side);
const present = (c: { s: GameState; run: LongCtx['run'] }, slot: string): boolean => {
  const actor = who(c, slot);
  return !!actor && actor.health > 0 && !c.run.flags[`in.${slot}`];
};
const van = (c: { s: GameState; run: LongCtx['run'] }): VehicleState | undefined => vehicle(c, 'van');
const atStation = (m: Memory): CaseId[] => PERSONAL.filter(id => custody(m, id) === 'station');
const completeness = (m: Memory): 'complete' | 'partial' | 'none' => (['none', 'partial', 'complete'] as const)[atStation(m).length];

// ── Routes and blockage ─────────────────────────────────────────────────────
/** Points every 0.4 m along a route, starting from where somebody stands now, out to a reach. */
function samples(from: Vec2, route: readonly Vec2[], start = 0, reach = Infinity): Vec2[] {
  const out: Vec2[] = [];
  let a = from, left = reach;
  for (let i = start; i < route.length && left > 0; i++) {
    const b = route[i], d = gap(a, b), n = Math.max(1, Math.ceil(d / .4));
    for (let k = 1; k <= n && (k * d) / n <= left; k++) out.push(P(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n));
    left -= d; a = b;
  }
  return out;
}
/**
 * Where a walker stands on their authored route: the nearest point of the leg they are on. A shove from a passer-by
 * moves the body, not the route, so a parked van beside the line never reads as standing on it.
 */
function onRoute(actor: Vec2, from: Vec2, route: readonly Vec2[], leg: number): Vec2 {
  const a = leg > 0 ? route[leg - 1] ?? from : from, b = route[leg] ?? route[route.length - 1] ?? from;
  const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz;
  const t = d2 < 1e-6 ? 0 : Math.max(0, Math.min(1, ((actor.x - a.x) * dx + (actor.z - a.z) * dz) / d2));
  return P(a.x + dx * t, a.z + dz * t);
}
/** Any vehicle, including Mara's own, standing on these points. A wreck blocks as well as a running car. */
function vehicleOn(c: { s: GameState }, points: readonly Vec2[], radius = .55): VehicleState | undefined {
  return c.s.vehicles.find(v => points.some(p => pointVehicleContact(p, radius, v)));
}
/** The whole drill route, door to board, for everybody: what a clearance certificate depends on. */
function routeBlocked(c: LongCtx): VehicleState | undefined {
  const lay = layout(c.run);
  for (const slot of WALKERS) { const hit = vehicleOn(c, samples(START[slot], ROUTE[lay][slot])); if (hit) return hit; }
  return undefined;
}

// ── Carrying ────────────────────────────────────────────────────────────────
function lift(c: LongCtx, key: string, from: string): void {
  if (carrying(c.run)) return;
  c.run.text.carry = key; c.run.text[`from.${key}`] = from;
  if (key === 'barrier' || key === 'trunk' || (key === 'kit' && c.run.episode === 0)) c.run.text[`loc.${key}`] = 'carried';
  else c.run.text[`case.${key}`] = 'carried';
}
function put(c: LongCtx): string {
  const key = carrying(c.run);
  c.run.text.carry = '';
  return key;
}
/** Whatever Mara is holding goes back where she picked it up; a case taken from a van that has left goes to the bay. */
function drop(c: LongCtx): void {
  const m = c.run, key = carrying(m);
  if (!key) return;
  const from = m.text[`from.${key}`] ?? '';
  if (key === 'barrier' || key === 'trunk' || (key === 'kit' && m.episode === 0)) m.text[`loc.${key}`] = from || 'path';
  else m.text[`case.${key}`] = from === 'van' && (m.text.depart === 'gone' || !van(c)) ? 'bay' : from === 'released' ? 'released' : from || 'bay';
  m.text.carry = '';
}

// ── Walking ─────────────────────────────────────────────────────────────────
/** Walks somebody along an authored route one waypoint at a time. Progress is saved, so a reload resumes the leg. */
function follow(c: LongCtx, slot: string, route: readonly Vec2[], key: string, dt: number, speed = 1.45): boolean {
  const actor = who(c, slot);
  if (!actor || actor.health <= 0 || riding(actor)) return false;
  let leg = c.run.values[key] ?? 0;
  if (leg >= route.length) { actor.moving = false; return true; }
  if (walk(c, actor, route[leg], dt, speed, leg === route.length - 1 ? .2 : .45)) c.run.values[key] = ++leg;
  return leg >= route.length;
}
function park(c: LongCtx, slot: string, p: Vec2, look: Vec2, dt: number, speed = 1.4): boolean {
  const actor = who(c, slot);
  if (!actor || actor.health <= 0 || riding(actor)) return false;
  const there = walk(c, actor, p, dt, speed, .3);
  if (there) face(actor, look);
  return there;
}
function hold(c: LongCtx, slot: string, look?: Vec2): void {
  const actor = who(c, slot);
  if (!actor || riding(actor)) return;
  actor.moving = false;
  if (look) face(actor, look);
}
/** A worker who is finished goes back in through their own door. They are not deleted in view: they reach the door. */
function goIn(c: LongCtx, slot: Walker, dt: number, route?: readonly Vec2[]): boolean {
  const m = c.run, actor = who(c, slot);
  if (m.flags[`in.${slot}`]) return true;
  if (!actor || actor.health <= 0) return true;
  const back = route ? [...route].reverse().slice(1).concat(START[slot]) : [START[slot]];
  if (!follow(c, slot, back, `back.${slot}`, dt, 1.4)) return false;
  m.flags[`in.${slot}`] = true; delete m.values[`back.${slot}`];
  c.s.peds = c.s.peds.filter(item => item !== actor);
  m.actors = m.actors.filter(id => id !== actor.id);
  return true;
}

// ── Setup ───────────────────────────────────────────────────────────────────
function placeVan(c: LongCtx, pose: Pose): VehicleState | undefined {
  const ride = car(c, 'van', VAN_MODEL, pose, pose.h);
  if (ride && !c.run.flags.vanDressed) { ride.color = VAN_COLOR; c.run.flags.vanDressed = true; }
  return ride;
}
/** Moves a parked, empty van to a pose while Mara is well away from it. Returns false when it could not. */
function relocate(c: LongCtx, ride: VehicleState, pose: Pose): boolean {
  if (gap(ride, pose) <= 1.2) return true;
  if (c.s.player.vehicleId === ride.id || c.s.peds.some(p => p.vehicleId === ride.id) || gap(ride, rarePlayer(c.s)) < 25) return false;
  Object.assign(ride, { x: pose.x, z: pose.z, heading: pose.h, vx: 0, vz: 0, speed: 0, previous: { x: pose.x, z: pose.z, heading: pose.h } });
  return true;
}
/** Mara is sitting in Edgar's van: he arrives in another one, carrying exactly what was agreed. */
function replaceVan(c: LongCtx): void {
  const n = (c.run.values.vans ?? 1) + 1;
  c.run.values.vans = n; c.run.text['car.van'] = `${slotId(ID, 'van')}-${n}`; delete c.run.flags.vanDressed;
}
/** Overnight, a wreck in the lane is towed: a new visit never finds Edgar's bay or his route blocked by one. */
function towWreck(c: LongCtx): void {
  const id = c.run.text['car.wreck'], wreck = id ? c.s.vehicles.find(v => v.id === id) : undefined;
  if (!wreck || wreck.health > 0 || c.s.player.vehicleId === wreck.id) return;
  c.s.vehicles = c.s.vehicles.filter(v => v !== wreck);
  c.run.vehicles = c.run.vehicles.filter(v => v !== wreck.id);
}
function setup(c: LongCtx, fresh: boolean): boolean {
  const m = c.run, ep = m.episode, stage = stageName(c);
  if (!fresh) drop(c);
  if (fresh && ep > 0) towWreck(c);
  if (fresh) {
    for (const slot of CAST) {
      delete m.flags[`in.${slot}`]; delete m.flags[`arrived.${slot}`]; delete m.flags[`tick.${slot}`];
      delete m.values[`leg.${slot}`]; delete m.values[`back.${slot}`];
    }
    // A new visit: yesterday's figures do not linger where they stood. Everyone is placed fresh below.
    if (ep > 0) for (const slot of CAST) { const stale = who(c, slot); if (stale && !riding(stale)) c.s.peds = c.s.peds.filter(item => item !== stale); }
    delete m.flags.lit; delete m.text.arrivals; delete m.flags.vanDressed; m.text.carry = '';
  }
  if (ep === 0) {
    if (fresh) {
      Object.assign(m.text, { 'loc.barrier': 'path', 'loc.kit': 'path', 'loc.trunk': 'path', 'case.machine': 'door' });
      note(c, 'Sabine Trask is running an outside evacuation drill at the Grand Palace stage door. Nothing is on fire.');
    }
    if (!placeVan(c, VAN_DOCK)) return false;
    person(c, 'sabine', stage === 'walk' ? SABINE_START : SABINE_VIEW, NORTH);
    person(c, 'nev', START.nev, EAST);
    person(c, 'edgar', EDGAR_KERB, WEST);
    for (const slot of ['tamar', 'lidia', 'ruben'] as const) if (!m.flags[`in.${slot}`]) person(c, slot, START[slot], slot === 'tamar' ? SOUTH : slot === 'ruben' ? NORTH : EAST);
  } else if (ep === 1) {
    if (fresh) {
      // Edgar loaded the two tagged cases and his own lamp from where the drill left them.
      Object.assign(m.text, { 'case.kit': 'van', 'case.machine': 'van', 'case.lamp': 'van', 'loc.kit': 'van' });
      delete m.text.depart; delete m.text.standstill; delete m.text.dispatch;
      delete m.flags.offsite; delete m.flags.loaded; delete m.values.loadAt; delete m.values['drive.out']; delete m.values['drive.out.v']; delete m.flags['lost.van'];
      delete m.flags.edgarWalk; delete m.values.edgarAway;
      note(c, "Edgar's van is parked in the lane Mara cleared, back doors open. Two tagged cases and a lamp are on the tail.");
    }
    let parked = van(c);
    if (fresh) delete m.flags.wrecked;
    // A wreck from an earlier visit stays a wreck: he comes in another van.
    if (fresh && parked && parked.health <= 0) { replaceVan(c); parked = undefined; }
    // Edgar loads where the drill left the lane clear; a van somebody else is sitting in cannot be his loading bay.
    const loading = m.text.depart !== 'driving' && m.text.depart !== 'gone';
    if (loading && parked && parked.health > 0 && !relocate(c, parked, VAN_BAY)) return false;
    const ride = parked ?? (m.text.depart === 'gone' ? undefined : placeVan(c, VAN_BAY));
    if (!ride && m.text.depart !== 'gone') return false;
    if (ride) { ride.color = VAN_COLOR; ride.workLights = true; }
    for (const slot of ['sabine', 'nev', 'lidia', 'ruben'] as const) person(c, slot, IDLE2[slot], WEST);
    if (m.text.depart !== 'gone' && !m.flags['in.edgar']) person(c, 'edgar', IDLE2.edgar, SOUTH);
    // Back on foot after a departure: a missing Edgar is staged at his bay, a walking one carries on walking.
    else if (m.text.depart === 'gone' && m.flags['lost.van'] && !m.flags['in.edgar'] && !who(c, 'edgar')) { person(c, 'edgar', IDLE2.edgar, SOUTH); delete m.flags.edgarWalk; }
    if (m.text.dispatch === 'walking' || m.text.dispatch === 'arrived') person(c, 'ilse', m.text.dispatch === 'arrived' ? IDLE2.ilse : ILSE_PATH[0], EAST);
  } else {
    if (fresh) {
      releaseCases(m);
      delete m.text.depart; m.flags.vanIn = false; delete m.values['drive.in']; delete m.values['drive.in.v']; delete m.flags['lost.van'];
      note(c, releaseNote(m));
    }
    if (!m.flags.vanIn) {
      let old = van(c);
      if (fresh) delete m.flags.wrecked;
      if (fresh && old && (old.health <= 0 || !relocate(c, old, VAN_ARRIVE))) { replaceVan(c); old = undefined; }
      const ride = old ?? placeVan(c, VAN_ARRIVE);
      if (!ride) return false;
      const edgar = person(c, 'edgar', VAN_ARRIVE, SOUTH);
      if (edgar && !riding(edgar)) { edgar.mode = 'riding'; edgar.vehicleId = ride.id; edgar.moving = false; }
    } else {
      if (!van(c) && !placeVan(c, VAN_BAY)) return false;
      person(c, 'edgar', IDLE2.edgar, SOUTH);
    }
    person(c, 'sabine', stage === 'return' ? P(309.2, -600.6) : SPOT[layout(m)].sabine, stage === 'return' ? NORTH : WEST);
    person(c, 'nev', NEV_BENCH, WEST);
    for (const slot of ['tamar', 'lidia', 'ruben'] as const) person(c, slot, START[slot], slot === 'tamar' ? SOUTH : slot === 'ruben' ? NORTH : EAST);
  }
  return true;
}
/**
 * What Edgar brings back to the last appointment: only surviving cases covered by the agreed release.
 * Public: what was shown to be theirs. Release: Nev's case; the machine is surrendered. Collection: nothing.
 */
function releaseCases(m: Memory): void {
  const p = plan(m);
  for (const id of PERSONAL) {
    const at = custody(m, id);
    // Carried or handed back last time: the workers kept it in the held bay between visits.
    if (at === 'carried' || at === 'handed') m.text[`case.${id}`] = 'bay';
    if (at !== 'offsite' && at !== 'van') continue;
    const released = p === 'public' ? !!m.flags[`proof.${id}`] : p === 'release' ? id === 'kit' : false;
    m.text[`case.${id}`] = released ? 'released' : p === 'release' && id === 'machine' ? 'surrendered' : 'offsite';
  }
  if (custody(m, 'lamp') !== 'destroyed') m.text['case.lamp'] = p === 'public' ? 'released' : 'offsite';
  if (p === 'release') m.text['case.house'] = 'rack';
  if (p === 'collect') m.text['case.basic'] = 'released';
}
function releaseNote(m: Memory): string {
  const back = PERSONAL.filter(id => custody(m, id) === 'released').map(id => CASE_NAME[id]);
  const safe = PERSONAL.filter(id => custody(m, id) === 'bay').map(id => CASE_NAME[id]);
  return [back.length ? `Edgar is bringing back ${list(back)}.` : 'Edgar is bringing nothing of theirs back.',
    safe.length ? `${list(safe)} ${safe.length > 1 ? 'are' : 'is'} in the held bay.` : ''].filter(Boolean).join(' ');
}

/** Free roam: Edgar's van stands where the next appointment needs it, moved only while Mara is well away. */
const seeded = new WeakMap<GameState, number>();
function world(s: GameState, _w: WorldDefinition, h: RareDirectorHooks, record: RareRecord | undefined): void {
  if (s.protagonists.active !== 'mara' || s.rare.active || record?.completed || record?.long?.suspended) return;
  const ep = record?.episode ?? 0, id = record?.text['car.van'] ?? slotId(ID, 'van');
  const found = s.vehicles.find(v => v.id === id), me = rarePlayer(s);
  const wreck = record?.text['car.wreck'] ? s.vehicles.find(v => v.id === record.text['car.wreck']) : undefined;
  if (wreck && wreck.health <= 0 && s.player.vehicleId !== wreck.id && gap(wreck, me) > 60) s.vehicles = s.vehicles.filter(v => v !== wreck);
  // A van that drove off at the end of a visit leaves the city with Edgar once nobody is watching.
  if (ep === 2 && found && s.player.vehicleId !== found.id && gap(found, me) > 60) {
    s.vehicles = s.vehicles.filter(v => v !== found);
    s.peds = s.peds.filter(p => p.vehicleId !== found.id);
    return;
  }
  if (ep === 2) {
    // After a departure Edgar came back on foot to talk; once nobody is watching he has walked back to where he parked.
    const edgar = s.peds.find(p => p.id === slotId(ID, 'edgar'));
    if (edgar && edgar.mode !== 'riding' && gap(edgar, me) > 40) s.peds = s.peds.filter(p => p !== edgar);
    return;
  }
  const pose = ep === 0 ? VAN_DOCK : VAN_BAY, d = gap(me, pose);
  if (d < 60 || d > 145 || s.time - (seeded.get(s) ?? -10) < 5) return;
  seeded.set(s, s.time);
  if (found) {
    const busy = s.player.vehicleId === found.id || s.peds.some(p => p.vehicleId === found.id) || gap(found, me) < 60;
    if (!busy && found.health > 0 && gap(found, pose) > 1.2) Object.assign(found, { x: pose.x, z: pose.z, heading: pose.h, vx: 0, vz: 0, speed: 0, previous: { x: pose.x, z: pose.z, heading: pose.h } });
    return;
  }
  if (ep === 0 && !record?.known && s.rare.cooldown > 0) return;
  const spawned = h.spawnVehicle(id, VAN_MODEL, pose, pose.h);
  if (spawned && gap(spawned, pose) > .05) s.vehicles = s.vehicles.filter(v => v !== spawned);
  else if (spawned) spawned.color = VAN_COLOR;
}

// ── Harm, danger and loss ───────────────────────────────────────────────────
function whereabouts(m: Memory): string {
  const words: Record<string, string> = {
    rack: 'on the rack', door: 'by the wardrobe door', path: 'in the path', van: "in Edgar's van", carried: 'in Mara\'s hands',
    bay: 'in the held bay', offsite: 'gone with Edgar', destroyed: 'destroyed', surrendered: 'kept by Edgar against repayment',
    released: "on Edgar's tail", station: 'back on its bench', handed: 'handed back on the paving',
  };
  return PERSONAL.map(id => `${CASE_NAME[id]}: ${words[custody(m, id) || (id === 'kit' ? where(m, 'kit') : 'door')] ?? 'unknown'}.`).join(' ');
}
function harmGate(c: LongCtx): boolean {
  const m = c.run, victim = CAST.find(slot => dead(c, slot));
  if (!victim) return false;
  drop(c);
  if (victim !== 'sabine' && present(c, 'sabine')) say(c, 'le11.end.doors_shut');
  conclude(c, 'doors_shut', 0, `${c.meta.cast[victim]?.name ?? 'Someone'} was killed at the Grand Palace. The drill is off and no card was signed. ${whereabouts(m)}`);
  return true;
}
/** Real danger, not a drill: shots or fire near the court, or somebody hurt. It cancels the drill outright. */
function dangerGate(c: LongCtx, dt: number): boolean {
  const m = c.run, near = (p: Vec2): boolean => gap(p, SITE) < 32;
  if (!m.flags.danger) {
    const hurt = CAST.some(slot => (who(c, slot)?.health ?? 100) < 96);
    const fire = c.s.combat.hazards.some(h => h.kind === 'fire' && near(h)) || c.s.combat.projectiles.some(near);
    if (!hurt && !fire) return false;
    m.flags.danger = true; m.values.dangerTime = 0;
    drop(c);
    if (present(c, 'nev')) say(c, 'le11.shared.danger', { urgent: true });
    note(c, 'Real trouble at the Grand Palace. The drill was cancelled and everybody cleared away from the court.');
  }
  m.values.dangerTime = (m.values.dangerTime ?? 0) + dt;
  // Everybody clears: the crew in by their own doors, the rest out to the front pavement. Nothing gets certified.
  let clear = true;
  for (const slot of CAST) {
    const actor = who(c, slot);
    if (!actor || actor.health <= 0 || riding(actor)) continue;
    const out = CLEAR_TO[slot];
    if (out) { if (!walk(c, actor, out, dt, 2.6, .8)) clear = false; continue; }
    if (!goIn(c, slot as Walker, dt)) clear = false;
  }
  if (clear && m.values.dangerTime > 2 || m.values.dangerTime > 12) conclude(c, 'drill_called_off', 0, `Real trouble at the Grand Palace in chapter ${m.episode + 1}. The drill was cancelled and nothing was certified. ${whereabouts(m)}`);
  return true;
}
/**
 * Edgar's van can be wrecked. What he had already loaded burns with it; cases still on the paving are untouched.
 * Nothing leaves in a wreck: a substitute collects what survived between visits, and only that.
 */
function upkeep(c: LongCtx): void {
  const m = c.run, ride = van(c);
  if (!ride || ride.health > 0 || m.flags.wrecked) return;
  m.flags.wrecked = true; m.text['car.wreck'] = ride.id;
  const lost: string[] = [];
  for (const id of ['kit', 'machine', 'lamp', 'house', 'basic']) {
    const at = custody(m, id);
    const aboard = at === 'van' && (m.episode !== 1 || !!m.flags.loaded) || at === 'released' && m.episode === 2 && !m.flags.vanIn;
    if (aboard) { m.text[`case.${id}`] = 'destroyed'; if (id === 'kit' || id === 'machine') lost.push(CASE_NAME[id]); }
  }
  if (present(c, 'edgar')) say(c, 'le11.shared.vehicle-loss', { urgent: true });
  note(c, `Edgar's van was wrecked${lost.length ? `, and ${list(lost)} with it` : ''}. Nothing leaves in it; a substitute will carry only what survived.`);
  if (m.episode === 1) m.text.depart = 'gone';
}

// ── Step ────────────────────────────────────────────────────────────────────
function freeze(c: LongCtx): void {
  const me = rarePlayer(c.s);
  for (const slot of CAST) { const actor = who(c, slot); if (actor && actor.health > 0 && !riding(actor)) { actor.moving = false; face(actor, me); } }
}
function step(c: LongCtx, _input: unknown, dt: number): void {
  if (harmGate(c)) return;
  if (dangerGate(c, dt)) return;
  upkeep(c);
  const ep = c.run.episode, ride = van(c);
  // A drawn weapon stops everybody where they are; the departure clock is not active play while it is out.
  if (c.run.flags.threat || c.s.wanted.phase !== 'clear') { freeze(c); return; }
  // The van is Edgar's. While Mara sits in it nobody loads, talks terms or walks a route, and no clock runs.
  if (ep > 0 && ride && ride.health > 0 && c.s.player.vehicleId === ride.id && !(ep === 1 && c.run.flags.settled)) {
    freeze(c);
    if (present(c, 'edgar') && c.s.time - (c.run.values.myVanAt ?? -99) > 14) { c.run.values.myVanAt = c.s.time; say(c, 'le11.v2.my-van', { repeat: true }); }
    return;
  }
  if (ep === 0) stepOne(c, dt); else if (ep === 1) stepTwo(c, dt); else stepThree(c, dt);
}

// ── Chapter 1: everybody accounted for ──────────────────────────────────────
function stepOne(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), lay = layout(m), me = rarePlayer(c.s);
  if (stage === 'walk') {
    m.progress = .04;
    if (!m.flags.walkSaid) { m.flags.walkSaid = true; say(c, 'le11.v1.walk'); }
    const sabine = who(c, 'sabine');
    const leg = m.values['leg.sabine'] ?? 0;
    if (sabine && leg < SABINE_WALK.length && gap(sabine, me) > 9) {
      sabine.moving = false; face(sabine, me);
      if (!m.flags.waitSaid) { m.flags.waitSaid = true; say(c, 'le11.v1.walk-wait'); }
    } else if (follow(c, 'sabine', SABINE_WALK, 'leg.sabine', dt, 1.25) && gap(me, SABINE_VIEW) < 6) {
      face(sabine, CASE_PATH.trunk);
      say(c, 'le11.v1.obstruction');
      goto(c, 'layout', 'le11.v1.choose');
    }
    idleOne(c, dt);
    return;
  }
  if (stage === 'layout') { m.progress = .1; park(c, 'sabine', SABINE_VIEW, CASE_PATH.trunk, dt); idleOne(c, dt); return; }
  if (stage === 'clear') {
    const done = ['barrier', 'kit', 'trunk'].filter(k => where(m, k) === 'line' || where(m, k) === 'rack').length;
    m.progress = .14 + done * .05;
    park(c, 'sabine', SABINE_VIEW, CASE_PATH.trunk, dt);
    edgarTags(c, dt);
    idleOne(c, dt);
    if (done === 3 && !carrying(m)) { say(c, 'le11.v1.ready'); note(c, `The route is clear: the barrier is on its painted line and Nev's cases are on the rack. Layout: ${lay === 'court' ? 'the back court board' : 'the kerb board by the stage door'}.`); goto(c, 'drill'); }
    return;
  }
  if (stage === 'drill' || stage === 'count') {
    m.progress = stage === 'drill' ? .32 + WALKERS.filter(s => m.flags[`arrived.${s}`]).length * .08 : .68 + WALKERS.filter(s => m.flags[`tick.${s}`]).length * .04;
    edgarTags(c, dt);
    if (!m.flags.edgarBusy) park(c, 'edgar', EDGAR_KERB, BOARD[lay], dt);
    park(c, 'sabine', SPOT[lay].sabine, BOARD[lay], dt);
    if (m.flags.lit) drillWalk(c, dt, lay);
    else { for (const slot of WALKERS) hold(c, slot); idleOne(c, dt, true); }
    if (stage === 'drill' && WALKERS.every(slot => m.flags[`arrived.${slot}`] || !present(c, slot))) goto(c, 'count');
    return;
  }
  if (stage === 'card') { m.progress = .86; cardOne(c, dt, lay); }
}
/** Before the lamp: everyone at their own place. */
function idleOne(c: LongCtx, dt: number, drillReady = false): void {
  const m = c.run;
  park(c, 'nev', START.nev, P(312, -594), dt);
  if (!m.flags.edgarBusy) park(c, 'edgar', EDGAR_KERB, P(308, -606), dt);
  for (const slot of ['tamar', 'lidia', 'ruben'] as const) if (!m.flags[`in.${slot}`]) park(c, slot, START[slot], drillReady ? BOARD[layout(m)] : rarePlayer(c.s), dt);
}
/** Edgar marks his "cleared equipment" lane, then ties a tag to Nev's grey case and to Lidia's tall case. */
function edgarTags(c: LongCtx, dt: number): void {
  const m = c.run, edgar = who(c, 'edgar');
  if (!edgar || edgar.health <= 0 || m.flags.tagged || !m.flags.edgarCame) return;
  m.flags.edgarBusy = true;
  if (!m.flags.laneMarked) {
    // He tapes his lane once the council barrier is out of it.
    if (where(m, 'barrier') === 'path' || where(m, 'barrier') === 'carried') { edgar.moving = false; return; }
    if (walk(c, edgar, P(VAN_BAY.x + 1.2, VAN_BAY.z), dt, 1.4, .4)) { m.flags.laneMarked = true; m.values.listAt = 0; say(c, 'le11.v1.lane'); }
    return;
  }
  m.values.listAt = (m.values.listAt ?? 0) + dt;
  if (!m.flags.listSaid && m.values.listAt > 3) { m.flags.listSaid = true; say(c, 'le11.v1.list'); }
  if (where(m, 'kit') !== 'rack' || !m.flags.listSaid) { edgar.moving = false; return; }
  const leg = m.values['leg.edgar'] ?? 0;
  if (leg < EDGAR_TAG.length) { if (walk(c, edgar, EDGAR_TAG[leg], dt, 1.4, .35)) m.values['leg.edgar'] = leg + 1; return; }
  m.flags.tagged = true; m.flags.edgarBusy = false; delete m.values['leg.edgar'];
  note(c, "Edgar tied tags to Nev's grey case and Lidia's tall case: HOUSE EQUIPMENT, cleared for removal against booking costs.");
}
function drillWalk(c: LongCtx, dt: number, lay: Layout): void {
  const m = c.run;
  m.values.drillTime = (m.values.drillTime ?? 0) + dt;
  tamarStep(c, dt, lay);
  if (m.flags.stopped) {
    // A safe pause: everybody stands where they are, and nothing they already did is undone.
    for (const slot of ['lidia', 'ruben', 'nev'] as const) if (!m.flags[`arrived.${slot}`]) hold(c, slot, BOARD[lay]);
    settleArrived(c, lay, dt);
    return;
  }
  walkerStep(c, 'ruben', dt, lay);
  walkerStep(c, 'lidia', dt, lay);
  if (!m.flags.nevGo) {
    if (!m.flags.sweepSaid) { m.flags.sweepSaid = true; say(c, 'le11.v1.sweep'); }
    // Nev is last out: he goes once everybody else has left their door.
    const out = (['tamar', 'lidia', 'ruben'] as const).every(slot => !present(c, slot) || m.flags[`arrived.${slot}`]
      || gap(who(c, slot)!, START[slot]) > 3 && (slot !== 'tamar' || m.text.bag === 'done'));
    if (out) m.flags.nevGo = true;
    else hold(c, 'nev', START.lidia);
  }
  if (m.flags.nevGo) walkerStep(c, 'nev', dt, lay);
  settleArrived(c, lay, dt);
}
function settleArrived(c: LongCtx, lay: Layout, dt: number): void {
  for (const slot of WALKERS) if (c.run.flags[`arrived.${slot}`]) park(c, slot, SPOT[lay][slot], BOARD[lay], dt);
}
/** Tamar goes back for her bag. A stop lets her fetch it safely and restart from her own door. */
function tamarStep(c: LongCtx, dt: number, lay: Layout): void {
  const m = c.run, actor = who(c, 'tamar');
  if (!actor || actor.health <= 0 || m.flags['arrived.tamar']) return;
  const bag = m.text.bag ?? '';
  if (!bag) {
    if ((m.values.drillTime ?? 0) > 3.5) { m.text.bag = 'turn'; say(c, 'le11.v1.bag'); return; }
    walkerStep(c, 'tamar', dt, lay);
    return;
  }
  if (bag === 'turn' || bag === 'fetch') {
    m.text.bag = 'fetch';
    if (walk(c, actor, START.tamar, dt, 1.5, .3)) { m.text.bag = 'got'; m.values.bagTime = 0; actor.moving = false; }
    return;
  }
  if (bag === 'got') {
    actor.moving = false;
    m.values.bagTime = (m.values.bagTime ?? 0) + dt;
    if (m.values.bagTime < 2.5) return;
    if (!m.flags.bagBack) { m.flags.bagBack = true; say(c, 'le11.v1.bag-back'); }
    if (m.flags.stopped) return;
    if (!m.flags.restarted) { m.flags.bagLive = true; say(c, 'le11.v1.bag-live'); note(c, 'Tamar went back in for her bag while the lamp was on. Nobody stopped the drill.'); }
    m.text.bag = 'done'; m.values['leg.tamar'] = 0;
    return;
  }
  walkerStep(c, 'tamar', dt, lay);
}
function walkerStep(c: LongCtx, slot: Walker, dt: number, lay: Layout): void {
  const m = c.run, actor = who(c, slot);
  if (!actor || actor.health <= 0 || m.flags[`arrived.${slot}`]) return;
  const route = ROUTE[lay][slot], leg = m.values[`leg.${slot}`] ?? 0;
  const blocker = vehicleOn(c, samples(onRoute(actor, START[slot], route, leg), route, leg, 3.2));
  if (blocker) {
    actor.moving = false; face(actor, blocker);
    m.values[`held.${slot}`] = (m.values[`held.${slot}`] ?? 0) + dt;
    if (slot === 'ruben' && !m.flags.blockedSaid) { m.flags.blockedSaid = true; say(c, 'le11.v1.blocked'); if (blocker.id === van(c)?.id) say(c, 'le11.v1.edgar-van'); note(c, "Ruben couldn't get off the dock steps: Edgar's van was parked across them."); }
    else if (slot !== 'ruben' && (m.values[`held.${slot}`] ?? 0) > 2 && !m.flags.carSaid) { m.flags.carSaid = true; say(c, 'le11.v1.path-car'); }
    return;
  }
  if (m.values[`held.${slot}`]) {
    delete m.values[`held.${slot}`];
    if (slot === 'ruben' && m.flags.blockedSaid && !m.flags.wayClear) { m.flags.wayClear = true; say(c, 'le11.v1.way-clear'); note(c, "The van was moved off the dock steps, and Ruben walked out."); }
  }
  if (follow(c, slot, route, `leg.${slot}`, dt, 1.45)) {
    m.flags[`arrived.${slot}`] = true;
    m.text.arrivals = [...(m.text.arrivals ? m.text.arrivals.split(',') : []), slot].join(',');
    face(actor, BOARD[lay]);
  }
}
/** Sabine ticks only people standing at the board. A voice from a doorway is not a person at the board. */
function tick(c: LongCtx, final: boolean): void {
  const m = c.run, lay = layout(m), order = (m.text.arrivals ?? '').split(',').filter(Boolean) as Walker[];
  const next = order.find(slot => !m.flags[`tick.${slot}`] && present(c, slot) && gap(who(c, slot)!, SPOT[lay][slot]) < 1.3);
  if (!next) { say(c, 'le11.v1.not-here', { repeat: true }); return; }
  m.flags[`tick.${next}`] = true;
  // The last walkthrough is a formality the second time: Sabine says it once, then ticks in silence until she closes it.
  say(c, final ? 'le11.v3.exit' : `le11.v1.exit-${next}`);
  if (!WALKERS.every(slot => m.flags[`tick.${slot}`] || !present(c, slot))) return;
  if (final) { say(c, 'le11.v3.walked'); note(c, `The final walkthrough: ${list(WALKERS.filter(s => m.flags[`tick.${s}`]).map(s => FIRST[s]))} walked the route and stood at the board. The path was clear.`); goto(c, 'card'); return; }
  say(c, 'le11.v1.counted');
  note(c, `Headcount: four people, four names at the board. ${m.flags.restarted ? 'Mara stopped the drill once so Tamar could fetch her bag safely.' : m.flags.bagLive ? 'Tamar went back in for her bag mid-drill.' : ''}`.trim());
  goto(c, 'card');
}
function cardOne(c: LongCtx, dt: number, lay: Layout): void {
  const m = c.run, edgar = who(c, 'edgar'), sabine = who(c, 'sabine');
  park(c, 'sabine', SPOT[lay].sabine, BOARD[lay], dt);
  if (!m.flags.backSaid) settleArrived(c, lay, dt);
  if (!m.flags.signed1) {
    if (!edgar || edgar.health <= 0 || walk(c, edgar, EDGAR_CARD[lay], dt, 1.5, .35)) {
      if (edgar && sabine) face(edgar, sabine);
      m.flags.signed1 = true; m.values.cardTime = 0;
      say(c, 'le11.v1.card');
      note(c, 'Sabine signed the general completion card: "Building cleared, equipment accounted for." Edgar countersigned.');
    }
    return;
  }
  m.values.cardTime = (m.values.cardTime ?? 0) + dt;
  if (!m.flags.backSaid && m.values.cardTime > 4) { m.flags.backSaid = true; say(c, 'le11.v1.back'); }
  if (!m.flags.backSaid) return;
  // Everybody chooses to go back to work, by the way they came.
  const inside = WALKERS.map(slot => goIn(c, slot, dt, ROUTE[lay][slot])).every(Boolean);
  if (edgar && edgar.health > 0) park(c, 'edgar', EDGAR_KERB, P(308, -606), dt);
  if (inside) chapterEnd(c, summaryOne(m));
}

// ── Chapter 2: an empty room is useful ──────────────────────────────────────
const windowLive = (m: Memory): boolean => !!m.flags.pressure && !m.text.standstill && !m.text.depart;
/** Mara past the edge of the court mid-window. A few metres of give on the way back keep the prompt from flickering. */
function beyond(c: LongCtx): boolean {
  const m = c.run, far = gap(rarePlayer(c.s), m.origin);
  if (far > c.def.radius) m.flags.edge = true;
  else if (far < c.def.radius - 4) delete m.flags.edge;
  return !!m.flags.edge;
}
function stepTwo(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), me = rarePlayer(c.s), ride = van(c);
  const edgar = who(c, 'edgar');
  // Nobody stands in the exit path; everybody keeps to their own place unless a beat moves them.
  for (const slot of ['sabine', 'nev', 'lidia', 'ruben'] as const) if (!m.flags[`busy.${slot}`]) park(c, slot, IDLE2[slot], ride ?? VAN_BAY, dt);
  ilseStep(c, dt);
  if (m.flags.wrecked && (stage === 'van' || stage === 'offer')) { goto(c, 'held'); return; }
  if (stage === 'van') {
    m.progress = .06 + ['tag.kit', 'tag.machine', 'tag.lamp', 'identified', 'exitChecked'].filter(k => m.flags[k]).length * .03;
    if (edgar && !m.flags.edgarSaid && gap(me, edgar) < 8) { m.flags.edgarSaid = true; say(c, 'le11.v2.edgar'); }
    if (edgar) park(c, 'edgar', IDLE2.edgar, ride ?? VAN_BAY, dt);
    if (['tag.kit', 'tag.machine', 'tag.lamp', 'identified', 'exitChecked'].every(k => m.flags[k])) goto(c, 'offer', 'le11.v2.offer');
    return;
  }
  if (stage === 'offer') { m.progress = .24; if (edgar) park(c, 'edgar', IDLE2.edgar, ride ?? VAN_BAY, dt); return; }
  if (stage === 'window') {
    m.progress = .3 + (1 - (m.values.window ?? WINDOW) / WINDOW) * .3;
    windowStep(c, dt);
    return;
  }
  if (stage === 'held' || stage === 'terms' || stage === 'names') {
    m.progress = stage === 'held' ? .64 : stage === 'terms' ? .74 : .84;
    if (m.text.depart && m.text.depart !== 'gone') { departStep(c, dt); if (m.text.depart !== 'gone') return; }
    if (edgar && !m.text.depart) park(c, 'edgar', IDLE2.edgar, ride ?? VAN_BAY, dt);
    if (m.text.depart === 'gone' && !m.flags.settled) edgarReturns(c, dt);
    if (!m.flags.settled) dispatchTick(c, dt);
    if (stage === 'held' && !m.flags.heldSaid) {
      m.flags.heldSaid = true; m.values.heldAt = 0;
      if (m.flags.wrecked) return;
      const gone = PERSONAL.filter(id => custody(m, id) === 'offsite');
      say(c, m.text.standstill ? 'le11.v2.held-standstill' : gone.length ? 'le11.v2.gone' : 'le11.v2.gone-none');
    }
    if (stage === 'held') {
      m.values.heldAt = (m.values.heldAt ?? 0) + dt;
      if (!m.flags.retaliateSaid && m.values.heldAt > 3.5 && present(c, 'ruben') && present(c, 'nev')) { m.flags.retaliateSaid = true; say(c, 'le11.v2.retaliate'); note(c, "Ruben offered to pull the fuse on Edgar's rig before Thursday. Nev refused: nobody breaks a show to make a point."); }
    }
    if (stage === 'names' && m.flags.settled) {
      if (ride && m.text.depart !== 'gone') { if (!m.text.depart) m.text.depart = 'closing'; departStep(c, dt); if (m.text.depart !== 'gone') return; }
      chapterEnd(c, summaryTwo(m));
    }
  }
}
/** The bounded window: ninety active seconds, readable beats excepted. At zero Edgar shuts the doors and drives. */
function windowStep(c: LongCtx, dt: number): void {
  const m = c.run, edgar = who(c, 'edgar'), ride = van(c);
  if (m.text.standstill) { goto(c, 'held'); return; }
  if (m.text.depart) {
    dispatchTick(c, dt);
    departStep(c, dt);
    if (m.text.depart === 'gone') { if (!m.flags.wrecked) note(c, departedNote(m)); goto(c, 'held'); }
    return;
  }
  const edge = beyond(c);
  // He loads only at his bay: while Mara has moved the van away, Edgar waits and so does the clock.
  if (!ride || gap(ride, VAN_BAY) > 1.5) { if (edgar) park(c, 'edgar', IDLE2.edgar, VAN_BAY, dt); return; }
  // Past the edge of the court the clock holds until Mara chooses: walk back, pause the chapter, or let the van go.
  if (edge) { if (edgar) park(c, 'edgar', IDLE2.edgar, ride, dt, 1.3); return; }
  // A required read pauses the clock; so do menus, which never step the game at all.
  if ((m.values.read ?? 0) > 0) m.values.read = Math.max(0, (m.values.read ?? 0) - dt);
  else {
    const before = m.values.window ?? WINDOW;
    const after = m.values.window = Math.max(0, before - dt);
    for (const mark of [60, 30, 10]) if (before > mark && after <= mark) say(c, `le11.v2.seizure-${mark}`, { urgent: true });
    dispatchTick(c, dt);
  }
  // Edgar keeps loading at his tail, and heads for his doors at the end.
  if (edgar && ride) {
    const late = (m.values.window ?? WINDOW) <= 10;
    park(c, 'edgar', late ? bayTail(-1.3, 3.2) : IDLE2.edgar, ride, dt, 1.3);
  }
  if ((m.values.window ?? WINDOW) <= 0) { say(c, 'le11.v2.depart'); m.text.depart = 'closing'; }
}
/** Doors shut: Edgar walks to his door, drives the authored route, queues if anything is in the way. */
function departStep(c: LongCtx, dt: number): void {
  const m = c.run, ride = van(c), edgar = who(c, 'edgar');
  if (m.text.depart === 'gone') return;
  if (!ride || ride.health <= 0) { m.text.depart = 'gone'; return; }
  if (m.text.depart === 'closing') {
    if (c.s.player.vehicleId === ride.id) { if (edgar) { edgar.moving = false; face(edgar, ride); } if (!m.flags.myVanSaid) { m.flags.myVanSaid = true; say(c, 'le11.v2.my-van'); } return; }
    // A van Mara moved out of its bay is not loaded until it is back: Edgar waits beside his cases.
    if (gap(ride, VAN_BAY) > 1.5) { if (edgar) { edgar.moving = false; face(edgar, ride); } return; }
    if (!edgar || edgar.health <= 0) return;
    if (!m.flags.loaded) {
      if (walk(c, edgar, bayTail(0, 3.45), dt, 1.5, .3)) {
        face(edgar, ride);
        m.values.loadAt = (m.values.loadAt ?? 0) + dt;
        if (m.values.loadAt > 1.4) { m.flags.loaded = true; ride.workLights = false; }
      }
      return;
    }
    if (board(c, edgar, ride, dt, 1.6)) m.text.depart = 'driving';
    return;
  }
  const state = drive(c, ride, VAN_OUT, 'out', dt, { pace: 6.5 });
  if (ride.z > OFFSITE_Z && !m.flags.offsite) {
    m.flags.offsite = true;
    for (const id of ['kit', 'machine', 'lamp']) if (custody(m, id) === 'van') m.text[`case.${id}`] = 'offsite';
  }
  if (m.flags.offsite && (state === 'arrived' || gap(ride, rarePlayer(c.s)) > 45)) offsite(c, ride);
}
function offsite(c: LongCtx, ride: VehicleState): void {
  const m = c.run;
  for (const id of ['kit', 'machine', 'lamp']) if (custody(m, id) === 'van') m.text[`case.${id}`] = 'offsite';
  m.flags.offsite = true; m.text.depart = 'gone';
  // Out of sight up the road: the van and its driver leave the city for now.
  if (gap(ride, rarePlayer(c.s)) > 35 && c.s.player.vehicleId !== ride.id) {
    const riders = new Set(c.s.peds.filter(p => p.vehicleId === ride.id).map(p => p.id));
    c.s.vehicles = c.s.vehicles.filter(v => v !== ride);
    c.s.peds = c.s.peds.filter(p => !riders.has(p.id));
    m.vehicles = m.vehicles.filter(id => id !== ride.id);
    m.actors = m.actors.filter(id => !riders.has(id));
    m.flags['in.edgar'] = true; m.flags['lost.van'] = true;
  }
}
/** The van has left with whatever was still in it; Edgar comes back on foot to talk terms, as the brief has him do. */
function edgarReturns(c: LongCtx, dt: number): void {
  const m = c.run, ride = van(c);
  if (m.flags.wrecked || dead(c, 'edgar')) return;
  // A van that pulled up where Mara could still see it leaves once she cannot.
  if (!m.flags['lost.van'] && ride && ride.health > 0) { offsite(c, ride); if (!m.flags['lost.van']) return; }
  if (m.flags['in.edgar']) {
    m.values.edgarAway = (m.values.edgarAway ?? 0) + dt;
    if (m.values.edgarAway < 4) return;
    delete m.flags['in.edgar']; delete m.values.edgarAway;
    if (!person(c, 'edgar', EDGAR_BACK[0], SOUTH)) return;
    m.flags.edgarWalk = true; m.values['leg.edgar'] = 0;
  }
  if (m.flags.edgarWalk) { if (follow(c, 'edgar', EDGAR_BACK, 'leg.edgar', dt, 1.45)) { m.flags.edgarWalk = false; delete m.values['leg.edgar']; } return; }
  park(c, 'edgar', IDLE2.edgar, VAN_BAY, dt);
}
/** Terms wait for Edgar while he is still driving off or walking back from where he parked; they open as he comes up the last stretch. */
function edgarAway(c: LongCtx): boolean {
  const m = c.run;
  return m.text.depart === 'gone' && !m.flags.settled && !m.flags.wrecked && !dead(c, 'edgar')
    && (!!m.flags['in.edgar'] || !m.flags['lost.van'] && !!van(c) || !!m.flags.edgarWalk && (m.values['leg.edgar'] ?? 0) < EDGAR_BACK.length - 1);
}
function departedNote(m: Memory): string {
  const gone = PERSONAL.filter(id => custody(m, id) === 'offsite').map(id => CASE_NAME[id]);
  const safe = PERSONAL.filter(id => custody(m, id) === 'bay' || custody(m, id) === 'carried').map(id => CASE_NAME[id]);
  return [`Edgar's van left at the deadline${gone.length ? ` with ${list(gone)}` : ' with only his own lamp'}.`, safe.length ? `${list(safe)}: in the held bay.` : ''].filter(Boolean).join(' ');
}
/**
 * The dispatch delay: twelve active seconds. While the departure clock runs it pauses with it; once the van is
 * closing, driving or gone it simply counts down, and she walks in late if it comes to that.
 */
function dispatchTick(c: LongCtx, dt: number): void {
  const m = c.run;
  if (m.text.dispatch !== 'called') return;
  m.values.dispatch = Math.max(0, (m.values.dispatch ?? DISPATCH) - dt);
  if (m.values.dispatch <= 0) { m.text.dispatch = 'walking'; person(c, 'ilse', ILSE_PATH[0], EAST); }
}
/** The constable walks in from the back street after the dispatch delay. She can hold the van; she cannot decide ownership. */
function ilseStep(c: LongCtx, dt: number): void {
  const m = c.run;
  if (m.text.dispatch === 'walking') {
    if (follow(c, 'ilse', ILSE_PATH, 'leg.ilse', dt, 2.0)) {
      const moving = m.text.depart === 'driving' || m.text.depart === 'gone';
      m.text.dispatch = moving ? 'late' : 'arrived';
      if (moving) { say(c, 'le11.v2.claim-late'); note(c, "The constable arrived after the van had gone. She took the plate and everybody's names."); }
      else {
        say(c, 'le11.v2.claim-arrival');
        if (!m.text.standstill) {
          decide(c, 'standstill', () => { m.text.standstill = 'dispatch'; m.text.depart = ''; delete m.values['drive.out']; });
          note(c, `A constable held the van with ${Math.ceil(m.values.window ?? 0)} seconds left. She held it; she did not decide whose anything was.`);
        }
      }
    }
    return;
  }
  if (m.text.dispatch === 'arrived' || m.text.dispatch === 'late') {
    if (m.flags.settled) { follow(c, 'ilse', [...ILSE_PATH].reverse(), 'leg.ilseOut', dt, 1.8); return; }
    park(c, 'ilse', IDLE2.ilse, van(c) ?? VAN_BAY, dt);
  }
}

// ── Chapter 3: what the sign means now ──────────────────────────────────────
function stepThree(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), lay = layout(m), ride = van(c), edgar = who(c, 'edgar');
  if (!m.flags.recapSaid) { m.flags.recapSaid = true; for (const slot of ['tamar', 'lidia', 'ruben'] as const) hold(c, slot); }
  if (stage === 'return') {
    m.progress = .06;
    if (!m.flags.vanIn) {
      if (ride && ride.health <= 0 && edgar && riding(edgar)) { if (alight(c, edgar, ride)) { m.flags.vanIn = true; vanLines(c); } }
      else if (ride && edgar && riding(edgar)) {
        if (drive(c, ride, VAN_IN, 'in', dt, { pace: 5, heading: VAN_BAY.h, park: true }) === 'arrived') {
          if (alight(c, edgar, ride)) { m.flags.vanIn = true; ride.workLights = true; vanLines(c); }
        }
      } else { m.flags.vanIn = true; vanLines(c); }
      idleThree(c, dt, lay);
      return;
    }
    idleThree(c, dt, lay);
    if (edgar) park(c, 'edgar', IDLE2.edgar, ride ?? VAN_BAY, dt);
    const waiting = PERSONAL.filter(id => custody(m, id) === 'released' || custody(m, id) === 'bay' || custody(m, id) === 'carried');
    if (!waiting.length && !carrying(m)) { say(c, `le11.v3.cue-${completeness(m)}`); note(c, homeNote(m)); goto(c, 'stations'); }
    return;
  }
  idleThree(c, dt, lay);
  // Edgar waits by his stand or his van until it is time to bring the card; from then on he walks it to the board.
  if (edgar && (stage === 'stations' || stage === 'route')) park(c, 'edgar', m.text.plan === 'public' && custody(m, 'lamp') === 'stand' ? P(312.5, -611.6) : IDLE2.edgar, ride ?? VAN_BAY, dt);
  if (stage === 'stations') {
    m.progress = .3;
    const p = plan(m);
    const done = p === 'public' ? custody(m, 'lamp') === 'stand' && !!m.flags.boardFixed
      : p === 'release' ? custody(m, 'house') === 'van' && !!m.flags.smallKit
        : !!m.flags.confirmed && custody(m, 'basic') === 'station';
    if (done && !carrying(m)) goto(c, 'route');
    return;
  }
  if (stage === 'route') {
    m.progress = .48 + WALKERS.filter(s => m.flags[`tick.${s}`]).length * .05;
    park(c, 'sabine', SPOT[lay].sabine, BOARD[lay], dt);
    if (!m.flags.lit) return;
    for (const slot of WALKERS) {
      if (m.flags[`arrived.${slot}`]) { park(c, slot, SPOT[lay][slot], BOARD[lay], dt); continue; }
      const route = [START[slot], ...ROUTE[lay][slot]], actor = who(c, slot);
      if (!actor || actor.health <= 0) continue;
      const leg = m.values[`leg.${slot}`] ?? 0, blocker = vehicleOn(c, samples(onRoute(actor, START[slot], route, leg), route, leg, 3.2));
      if (blocker) {
        actor.moving = false; face(actor, blocker);
        if (c.s.time - (m.values.blockedAt ?? -99) > 8) { m.values.blockedAt = c.s.time; say(c, 'le11.v3.blocked', { repeat: true }); }
        continue;
      }
      if (follow(c, slot, route, `leg.${slot}`, dt, 1.45)) {
        m.flags[`arrived.${slot}`] = true;
        m.text.arrivals = [...(m.text.arrivals ? m.text.arrivals.split(',') : []), slot].join(',');
      }
    }
    return;
  }
  if (stage === 'card') {
    m.progress = .76;
    park(c, 'sabine', SPOT[lay].sabine, BOARD[lay], dt);
    for (const slot of WALKERS) if (m.flags[`arrived.${slot}`] && !m.flags[`in.${slot}`]) park(c, slot, SPOT[lay][slot], BOARD[lay], dt);
    if (!m.flags.edgarCard) {
      if (!edgar || edgar.health <= 0 || walk(c, edgar, EDGAR_CARD[lay], dt, 1.5, .35)) {
        m.flags.edgarCard = true; if (edgar) face(edgar, rarePlayer(c.s));
        say(c, 'le11.v3.card'); say(c, plan(m) === 'collect' ? 'le11.v3.choice-collect' : 'le11.v3.choice');
      }
    }
    if (m.flags.edgarCard && routeBlocked(c) && c.s.time - (m.values.blockedAt ?? -99) > 8) { m.values.blockedAt = c.s.time; say(c, 'le11.v3.blocked', { repeat: true }); }
    return;
  }
  if (stage === 'name') {
    m.progress = .86;
    m.values.nameAt = (m.values.nameAt ?? 0) + dt;
    if (m.values.nameAt > 2.5) {
      const cue = m.text.card === 'endorse' ? 'le11.v3.clear' : m.text.card === 'misleading' ? 'le11.v3.no-name' : 'le11.v3.no-card';
      m.text.sabineSign = m.text.card === 'endorse' ? 'beside' : m.text.card === 'misleading' ? 'refused' : 'none';
      if (present(c, 'sabine')) say(c, cue);
      goto(c, 'lamp');
    }
    return;
  }
  if (stage === 'lamp') {
    m.progress = .94;
    // Workers drift back to their doors; Nev waits at his bench for the lamp.
    for (const slot of ['tamar', 'lidia', 'ruben'] as const) goIn(c, slot, dt, ROUTE[lay][slot]);
    if (!m.flags.lampOn) { park(c, 'nev', NEV_BENCH, ELEC, dt); return; }
    m.values.lampAt = (m.values.lampAt ?? 0) + dt;
    if (m.text.station === 'empty') goIn(c, 'nev', dt); else park(c, 'nev', NEV_BENCH, ELEC, dt);
    if (m.values.lampAt > 3.5) finish(c);
  }
}
function vanLines(c: LongCtx): void {
  const m = c.run, back = PERSONAL.filter(id => custody(m, id) === 'released');
  say(c, back.length === 2 ? 'le11.v3.van-both' : back[0] === 'kit' ? 'le11.v3.van-kit' : back[0] === 'machine' ? 'le11.v3.van-machine' : 'le11.v3.van-none');
  if (custody(m, 'machine') === 'surrendered') say(c, 'le11.v3.surrendered');
  if (plan(m) === 'public' && PERSONAL.some(id => custody(m, id) === 'offsite')) say(c, 'le11.v3.disputed');
}
function homeNote(m: Memory): string {
  const home = atStation(m).map(id => CASE_NAME[id]);
  const missing = PERSONAL.filter(id => custody(m, id) !== 'station').map(id => `${CASE_NAME[id]} (${custody(m, id) === 'surrendered' ? 'surrendered against repayment' : custody(m, id) === 'destroyed' ? 'destroyed' : 'still with Edgar'})`);
  return [home.length ? `Home on the benches: ${list(home)}.` : 'Nothing of theirs came home.', missing.length ? `Missing: ${list(missing)}.` : ''].filter(Boolean).join(' ');
}
function idleThree(c: LongCtx, dt: number, lay: Layout): void {
  const m = c.run, stage = stageName(c);
  if (stage === 'route' || stage === 'card' || stage === 'name' || stage === 'lamp') return;
  park(c, 'sabine', stage === 'return' ? P(309.2, -600.6) : SPOT[lay].sabine, stage === 'return' ? VAN_BAY : BOARD[lay], dt);
  park(c, 'nev', NEV_BENCH, ELEC, dt);
  for (const slot of ['tamar', 'lidia', 'ruben'] as const) if (!m.flags[`in.${slot}`]) park(c, slot, START[slot], VAN_BAY, dt);
}
function finish(c: LongCtx): void {
  const m = c.run, p = plan(m) as Plan;
  if (!p) return;
  const level = completeness(m);
  m.text.completeness = level; m.text.codaVariant = level;
  if (present(c, p === 'release' ? 'nev' : p === 'collect' ? 'edgar' : 'sabine')) say(c, `le11.end.${KEY[p]}.${level}`);
  const effects = c.record.long?.effects;
  if (effects && !effects.includes(EFFECT[p])) effects.push(EFFECT[p]);
  conclude(c, KEY[p], undefined, summaryThree(m));
}

// ── Interactions ────────────────────────────────────────────────────────────
function use(c: LongCtx, id: string): void {
  const m = c.run, ep = m.episode, stage = stageName(c);
  if (id === 'calm') { m.flags.threat = false; notice(c, 'Everyone waits until the weapon is away.'); return; }
  if (m.flags.threat || m.flags.danger || c.s.wanted.phase !== 'clear') return;
  if (ep === 0) useOne(c, id, stage); else if (ep === 1) useTwo(c, id, stage); else useThree(c, id, stage);
}
function useOne(c: LongCtx, id: string, stage: string): void {
  const m = c.run;
  if (stage === 'layout' && (id === 'layout-court' || id === 'layout-lane')) {
    const choice: Layout = id === 'layout-court' ? 'court' : 'lane';
    decide(c, 'layout', () => { m.text.layout = choice; });
    say(c, `le11.v1.${id}`);
    note(c, choice === 'court' ? 'Assembly at the back court board: a longer walk, and nobody crosses the loading lane.' : 'Assembly at the kerb board by the stage door: quicker out, across the loading lane.');
    goto(c, 'clear');
    return;
  }
  if (stage === 'clear') {
    if (!m.flags.edgarCame && (id === 'lift-barrier' || id === 'lift-kit' || id === 'lift-trunk')) m.flags.edgarCame = true;
    if (id === 'lift-barrier') { lift(c, 'barrier', 'path'); return; }
    if (id === 'ask-cases') { m.flags.permCases = true; say(c, 'le11.v1.case'); return; }
    if (id === 'lift-kit' || id === 'lift-trunk') { lift(c, id.slice(5), 'path'); return; }
    if (id === 'put-line' && carrying(m) === 'barrier') { put(c); m.text['loc.barrier'] = 'line'; say(c, 'le11.v1.barrier'); return; }
    if (id === 'put-rack' && (carrying(m) === 'kit' || carrying(m) === 'trunk')) { const key = put(c); m.text[`loc.${key}`] = 'rack'; return; }
    if (id === 'tags') { readTags(c); return; }
  }
  if (id === 'tags') { readTags(c); return; }
  if ((stage === 'drill' || stage === 'count')) {
    if (id === 'light' && !m.flags.lit) { m.flags.lit = true; m.values.drillTime = 0; say(c, 'le11.v1.drill'); note(c, 'The drill lamp went on, steady. Nobody ran.'); return; }
    if (id === 'stop' && !m.flags.stopped) { m.flags.stopped = true; say(c, 'le11.v1.stop'); note(c, 'Mara stopped the drill so Tamar could fetch her bag and walk it back.'); return; }
    if (id === 'restart' && m.flags.stopped) { m.flags.stopped = false; m.flags.restarted = true; say(c, 'le11.v1.restart'); return; }
    if (id === 'tick') { tick(c, false); return; }
    if (id === 'ask-van') { say(c, 'le11.v1.edgar-van', { repeat: true }); return; }
  }
  if (stage === 'card' && id === 'card-read') { say(c, 'le11.v1.card-read'); m.flags.cardRead = true; }
}
function readTags(c: LongCtx): void {
  const m = c.run;
  if (!m.flags.tagged) return;
  say(c, 'le11.v1.tags'); say(c, 'le11.v1.tags-mara');
  if (!m.flags.tagsRead) { m.flags.tagsRead = true; note(c, 'Mara read the tags before the drill: "house equipment" on a worker\'s case. Nev said the grey case is his and the tall one is Lidia\'s.'); }
}
const READS: Record<string, string> = { 'tag-kit': 'tag.kit', 'tag-machine': 'tag.machine', 'tag-lamp': 'tag.lamp' };
function useTwo(c: LongCtx, id: string, stage: string): void {
  const m = c.run;
  if (stage === 'van') {
    if (READS[id]) { m.flags[READS[id]] = true; say(c, `le11.v2.${id}`); return; }
    if (id === 'identify' && !m.flags.identified) {
      m.flags.identified = true; m.flags['id.kit'] = true;
      say(c, 'le11.v2.identify'); say(c, 'le11.v2.admit');
      note(c, "Nev identified the cases before anyone opened them: red tape and a twice-rebuilt meter in his; Lidia's initials in green thread in hers. The lamp is Edgar's.");
      return;
    }
    if (id === 'exit') { m.flags.exitChecked = true; say(c, 'le11.v2.exit-clear'); return; }
  }
  if (stage === 'offer') {
    if (id === 'intervene') {
      decide(c, 'pressure', () => { m.flags.pressure = true; m.values.window = WINDOW; });
      note(c, 'Mara stepped in. Edgar shuts his van doors in ninety active seconds; whatever is still in it leaves with him.');
      goto(c, 'window');
      return;
    }
    if (id === 'let-go') {
      decide(c, 'pressure', () => { m.flags.pressure = false; m.text.depart = 'closing'; });
      say(c, 'le11.v2.let-go');
      note(c, 'Mara let the van go without stepping in.');
      goto(c, 'window');
      return;
    }
  }
  // Past the edge of the court mid-window: the explicit choice to let the shipment leave and carry on.
  if (id === 'let-go-now' && stage === 'window' && windowLive(m) && m.flags.edge) {
    const left = Math.ceil(m.values.window ?? 0);
    if (!decide(c, 'let-go', () => { m.text.depart = 'closing'; delete m.flags.edge; })) return;
    note(c, `Mara let the van go from the edge of the court with ${left} seconds left on the clock.`);
    return;
  }
  // During the window, and after a standstill while the van is still here.
  const open = stage === 'window' && windowLive(m) || (stage === 'held' || stage === 'terms' || stage === 'names') && (!!m.text.standstill && !m.text.depart || !!m.flags.wrecked) && !m.flags.settled;
  if (open) {
    if (id === 'ask-stop') { say(c, 'le11.v2.ask-stop', { repeat: true }); return; }
    if (id === 'inspect-kit' || id === 'inspect-machine' || id === 'inspect-lamp') {
      m.flags[`inspect.${id.slice(8)}`] = true; m.values.read = READ;
      say(c, `le11.v2.${id}`);
      return;
    }
    if (id === 'id-lidia' && !m.flags['id.machine']) { m.flags['id.machine'] = true; m.values.read = READ; say(c, 'le11.v2.id-lidia'); return; }
    if (id === 'show-kit' || id === 'show-machine') {
      const key = id.slice(5) as CaseId, first = !m.text.standstill;
      if (!m.flags[`inspect.${key}`] || !m.flags[`id.${key}`] || m.flags[`proof.${key}`] || custody(m, key) !== 'van') return;
      decide(c, first ? 'standstill' : `proof-${key}`, () => {
        m.flags[`proof.${key}`] = true;
        if (first) m.text.standstill = 'ownership';
      });
      say(c, first ? 'le11.v2.claim-proof' : 'le11.v2.claim-proof-more');
      note(c, first ? `Mara showed Edgar that ${CASE_NAME[key]} was described before it was seen. He agreed a standstill with ${Math.ceil(m.values.window ?? 0)} seconds left.`
        : `Ownership of ${CASE_NAME[key]} was shown to Edgar as well.`);
      return;
    }
    if (id === 'dispatch' && stage === 'window' && !m.text.dispatch) {
      m.text.dispatch = 'called'; m.values.dispatch = DISPATCH; m.values.read = READ;
      say(c, 'le11.v2.claim-dispatch'); say(c, 'le11.v2.dispatch-notice');
      note(c, `Mara called it in from the stage door phone with ${Math.ceil(m.values.window ?? 0)} seconds left.`);
      return;
    }
    if (id === 'perm-nev' || id === 'perm-lidia') {
      const slot = id.slice(5);
      if (!m.flags[`perm.${slot}`]) { m.flags[`perm.${slot}`] = true; say(c, `le11.v2.permission-${slot}`); note(c, `${FIRST[slot]} gave Mara permission to take their case from the van.`); }
      return;
    }
    if (id === 'take-lamp') { say(c, 'le11.v2.lamp', { repeat: true }); return; }
    if ((id === 'take-kit' || id === 'take-machine') && !carrying(m)) {
      const key = id.slice(5) as CaseId;
      if (custody(m, key) === 'van' && m.flags[`perm.${OWNER[key]}`]) lift(c, key, 'van');
      return;
    }
  }
  if (id === 'bay' && (carrying(m) === 'kit' || carrying(m) === 'machine')) {
    const key = put(c) as CaseId;
    decide(c, `held-${key}`, () => { m.text[`case.${key}`] = 'bay'; });
    say(c, key === 'kit' ? 'le11.v2.minimum-kit' : 'le11.v2.minimum-machine');
    note(c, `${CASE_NAME[key]} is in the held bay, with its owner's permission.`);
    return;
  }
  if (stage === 'held' && id === 'terms' && !carrying(m) && !edgarAway(c)) {
    goto(c, 'terms');
    say(c, 'le11.v2.terms-sabine'); if (present(c, 'lidia') || present(c, 'ruben')) say(c, 'le11.v2.terms-workers'); if (present(c, 'edgar')) say(c, 'le11.v2.terms-edgar');
    return;
  }
  if (stage === 'terms' && (id === 'plan-public' || id === 'plan-release' || id === 'plan-collect') && !carrying(m)) {
    const choice = id.slice(5) as Plan;
    decide(c, 'plan', () => { m.text.plan = choice; });
    say(c, `le11.v2.${id}`);
    note(c, choice === 'public' ? 'Arrangement: a public correction. Edgar returns what was shown to be theirs.'
      : choice === 'release' ? "Arrangement: a quiet release. Nev's case comes back; anything of Lidia's Edgar still holds stays with his stock against a repayment."
        : "Arrangement: Mara takes Edgar's collection fee and finishes his loading.");
    goto(c, 'names');
    return;
  }
  if (stage === 'names') {
    if (id.startsWith('name-')) {
      const slot = id.slice(5);
      if (m.text[`name.${slot}`]) return;
      say(c, 'le11.v2.ask-name', { repeat: true }); say(c, `le11.v2.name-${slot}`);
      m.text[`name.${slot}`] = slot === 'nev' ? 'yes' : 'no';
      return;
    }
    if (id === 'settle' && !carrying(m)) {
      // Under a standstill nothing has left: what the arrangement returns is set down here and now, the rest goes with Edgar.
      const handed = m.text.depart ? [] : PERSONAL.filter(key => custody(m, key) === 'van'
        && (plan(m) === 'public' ? !!m.flags[`proof.${key}`] : plan(m) === 'release' ? key === 'kit' : false));
      decide(c, 'settle', () => { m.flags.settled = true; for (const key of handed) m.text[`case.${key}`] = 'handed'; });
      if (handed.length) note(c, `Edgar set ${list(handed.map(key => CASE_NAME[key]))} down on the paving for ${handed.length > 1 ? 'their owners' : 'its owner'}, as agreed.`);
      say(c, 'le11.v2.settle');
      const named = ['nev', 'lidia', 'ruben'].filter(s => m.text[`name.${s}`] === 'yes').map(s => FIRST[s]);
      note(c, `Names that may be used publicly: ${named.length ? list(named) : 'nobody'}. ${['lidia', 'ruben'].filter(s => m.text[`name.${s}`] === 'no').map(s => FIRST[s]).join(' and ')} asked to be left off.`.trim());
    }
  }
}
function useThree(c: LongCtx, id: string, stage: string): void {
  const m = c.run, p = plan(m);
  if (stage === 'return' && m.flags.vanIn) {
    if (id.startsWith('take-') && !carrying(m)) {
      const key = id.slice(5) as CaseId, at = custody(m, key);
      if (at === 'released' || at === 'bay') lift(c, key, at);
      return;
    }
    if ((id === 'home-kit' || id === 'home-machine') && carrying(m) === id.slice(5)) {
      const key = put(c) as CaseId;
      m.text[`case.${key}`] = 'station';
      say(c, key === 'kit' ? 'le11.v3.retrieved' : 'le11.v3.retrieved-machine');
      return;
    }
  }
  if (stage === 'stations') {
    if (p === 'public') {
      if (id === 'take-lamp' && custody(m, 'lamp') === 'released' && !carrying(m)) { lift(c, 'lamp', 'released'); return; }
      if (id === 'stand-lamp' && carrying(m) === 'lamp') { put(c); m.text['case.lamp'] = 'stand'; say(c, 'le11.v3.separate'); return; }
      if (id === 'board' && !m.flags.boardFixed) {
        decide(c, 'board', () => { m.flags.boardFixed = true; });
        say(c, 'le11.v3.board');
        const named = ['nev', 'lidia', 'ruben'].filter(s => m.text[`name.${s}`] === 'yes').map(s => FIRST[s]);
        note(c, `The board was corrected in public: the tags were wrong. Named with consent: ${named.length ? list(named) : 'nobody'}.`);
        return;
      }
    }
    if (p === 'release') {
      if (id === 'take-house' && custody(m, 'house') === 'rack' && !carrying(m)) { lift(c, 'house', 'rack'); return; }
      if (id === 'load-house' && carrying(m) === 'house') { put(c); decide(c, 'load', () => { m.text['case.house'] = 'van'; }); say(c, 'le11.v3.load'); return; }
      if (id === 'small-kit' && !m.flags.smallKit) { m.flags.smallKit = true; say(c, 'le11.v3.small-kit'); return; }
    }
    if (p === 'collect') {
      if (id === 'confirm' && !m.flags.confirmed) {
        decide(c, 'confirm', () => { m.flags.confirmed = true; });
        say(c, 'le11.v3.confirm');
        note(c, 'Mara confirmed the collection knowingly. Nobody claimed the workers had agreed to it.');
        return;
      }
      if (id === 'take-basic' && m.flags.confirmed && custody(m, 'basic') === 'released' && !carrying(m)) { lift(c, 'basic', 'released'); return; }
      if (id === 'bench-basic' && carrying(m) === 'basic') { put(c); m.text['case.basic'] = 'station'; say(c, 'le11.v3.basic-kit'); return; }
    }
  }
  if (stage === 'route') {
    if (id === 'light' && !m.flags.lit) { m.flags.lit = true; say(c, 'le11.v3.route'); return; }
    if (id === 'tick') { tick(c, true); return; }
  }
  if (stage === 'card' && m.flags.edgarCard && (id === 'endorse' || id === 'misleading' || id === 'withhold')) {
    if (routeBlocked(c)) { say(c, 'le11.v3.blocked', { repeat: true }); return; }
    decide(c, 'card', () => { m.text.card = id; });
    say(c, `le11.v3.${id}`);
    note(c, id === 'endorse' ? 'Mara signed the corrected card: path clear, missing property listed.' : id === 'misleading' ? "Mara signed Edgar's card as written, knowing what it claimed." : 'Mara signed neither card. The path was clear either way.');
    m.values.nameAt = 0;
    goto(c, 'name');
    return;
  }
  if (stage === 'lamp' && id === 'lamp' && !m.flags.lampOn) {
    m.flags.lampOn = true; m.values.lampAt = 0;
    m.text.station = custody(m, 'kit') === 'station' ? 'return' : 'empty';
    say(c, 'le11.v3.lamp-on');
    say(c, m.text.station === 'return' ? 'le11.v3.station-return' : 'le11.v3.station-empty');
  }
}

// ── Leaving ─────────────────────────────────────────────────────────────────
function policy(c: LongCtx): LongPolicy {
  const m = c.run, ep = m.episode, stage = stageName(c);
  if (m.flags.danger) return 'withdraw';
  if (m.text.depart === 'closing' || m.text.depart === 'driving') return 'atomic';
  if (ep === 2 && stage === 'return' && !m.flags.vanIn) return 'atomic';
  // Moving participants first reach safety: a pause waits until nobody is mid-route, unless they are held up.
  const walking = (slot: Walker): boolean => !m.flags[`arrived.${slot}`] && !!m.flags.lit && !m.values[`held.${slot}`] && (m.values[`leg.${slot}`] ?? 0) > 0;
  if (ep === 0 && (stage === 'drill' || stage === 'count') && !m.flags.stopped && WALKERS.some(walking)) return 'atomic';
  if (ep === 2 && stage === 'route' && WALKERS.some(walking)) return 'atomic';
  return 'suspend';
}
function warning(c: LongCtx): string {
  const m = c.run;
  if (m.episode === 1 && windowLive(m)) return `Pausing keeps the ${Math.ceil(m.values.window ?? 0)} seconds that are left. Leaving the story ends the drill: the cases stay wherever they are, and nobody fetches them back for you.`;
  return 'The drill stops where it stands. Nothing gets counted that did not happen, and every case stays exactly where it is.';
}
function withdraw(c: LongCtx): void {
  const m = c.run;
  drop(c);
  if (present(c, 'sabine')) say(c, 'le11.end.drill_called_off');
  conclude(c, 'drill_called_off', 0, `Mara left during chapter ${m.episode + 1}. The drill stopped where it stood and nobody signed for what had not happened. ${whereabouts(m)}`);
}

// ── Summaries ───────────────────────────────────────────────────────────────
// Each summary also becomes a recap line, so it stays well inside the 300 characters a saved line holds.
function summaryOne(m: Memory): string {
  return [
    `Drill run to the ${layout(m) === 'court' ? 'back court board' : 'kerb board by the stage door'}; four people counted at the board.`,
    m.flags.restarted ? 'Stopped once for Tamar\'s bag, then restarted.' : m.flags.bagLive ? 'Tamar went back for her bag mid-drill.' : '',
    m.flags.wayClear ? "Edgar's van moved off the dock steps." : '',
    `Edgar tagged Nev's and Lidia's cases "house equipment"${m.flags.tagsRead ? '; Mara read the tags' : ''}. Sabine signed the card.`,
  ].filter(Boolean).join(' ');
}
function summaryTwo(m: Memory): string {
  const p = plan(m), named = ['nev', 'lidia', 'ruben'].filter(s => m.text[`name.${s}`] === 'yes').map(s => FIRST[s]);
  const safe = PERSONAL.filter(id => custody(m, id) === 'bay' || custody(m, id) === 'handed').map(id => CASE_NAME[id]);
  const gone = PERSONAL.filter(id => custody(m, id) === 'offsite').map(id => CASE_NAME[id]);
  return [
    m.text.standstill ? `Standstill by ${m.text.standstill === 'ownership' ? 'shown ownership' : 'a constable'}.` : m.flags.wrecked ? "Edgar's van was wrecked before it could leave."
      : m.flags.pressure ? 'The van left at the deadline.' : 'Mara let the van go.',
    safe.length ? `Safe: ${list(safe)}.` : '', gone.length ? `With Edgar: ${list(gone)}.` : '',
    `Plan: ${p === 'public' ? 'public correction' : p === 'release' ? 'quiet release' : 'collection for a fee'}.`,
    `Named: ${named.length ? list(named) : 'nobody'}.`,
  ].filter(Boolean).join(' ');
}
function summaryThree(m: Memory): string {
  const p = plan(m), home = atStation(m).map(id => CASE_NAME[id]);
  const missing = PERSONAL.filter(id => custody(m, id) !== 'station').map(id => CASE_NAME[id]);
  const card = m.text.card === 'endorse' ? 'Mara endorsed the corrected card' : m.text.card === 'misleading' ? "Mara signed Edgar's card as written" : 'Mara signed neither card';
  const sabine = m.text.sabineSign === 'beside' ? 'Sabine signed beside her' : m.text.sabineSign === 'refused' ? 'Sabine refused to sign beside it' : 'Sabine signed nothing';
  return [
    p === 'public' ? 'Corrected in public.' : p === 'release' ? 'Released quietly, repaid against what stayed.' : 'Collected for a fee.',
    home.length ? `Came home: ${list(home)}.` : 'Nothing of theirs came home.', missing.length ? `Missing: ${list(missing)}.` : '',
    `${card}; ${sabine}. Path clear.`, m.text.station === 'empty' ? "Nev's bench stands empty." : '',
  ].filter(Boolean).join(' ');
}

// ── Presentation ────────────────────────────────────────────────────────────
function boardVariant(m: Memory, ep: number, ending: string): string {
  const ticks = WALKERS.filter(s => m.flags[`tick.${s}`]).length;
  if (ending === 'public_reopening') return '|4|corrected';
  if (ending === 'collection_contract') return '|4|clean';
  if (ending === 'drill_called_off') return `|${ticks}|half`;
  if (ending) return '|4|';
  const lit = m.flags.lit ? 'lit' : '';
  if (ep === 1) return '|4|signed';
  if (ep === 2) return `${lit}|${ticks}|${m.flags.boardFixed ? 'corrected' : 'signed'}`;
  return `${lit}|${ticks}|${m.flags.signed1 ? 'signed' : ''}`;
}
function dressing(v: LongViewCtx, m: Memory, ending: string): RarePropView[] {
  const out: RarePropView[] = [], ep = v.episode, started = !!v.run || v.paused || (v.record?.episode ?? 0) > 0 || !!ending;
  const stage = v.run ? v.chapter.stages[v.run.stage] ?? '' : '';
  out.push(prop('door-stage', 'stage-door', ending === 'doors_shut' ? 'Stage door · NO DRILLS UNTIL FURTHER NOTICE' : 'Stage door · a wall phone beside it', DOOR.stage, { heading: DOOR.stage.h, variant: ending === 'doors_shut' ? 'stage|notice' : 'stage' }));
  out.push(prop('door-wardrobe', 'stage-door', 'Wardrobe door', DOOR.wardrobe, { heading: DOOR.wardrobe.h, variant: 'wardrobe' }));
  out.push(prop('door-dock', 'stage-door', 'Dock steps', DOOR.dock, { heading: DOOR.dock.h, variant: 'dock' }));
  out.push(prop('door-box', 'stage-door', 'Box office side door', DOOR.box, { heading: DOOR.box.h, variant: 'box' }));
  if (ending === 'doors_shut') return out;
  const lay = layout(m), chosen = !!m.text.layout;
  // The boards: both while the layout is open, then only the one in use.
  if (ep === 0 && !ending && (!chosen || stage === 'layout')) {
    out.push(prop('board-lane', 'drill-board', 'The kerb board by the stage door · quicker, across the loading lane', BOARD.lane, { heading: BOARD.lane.h, variant: '|0|' }));
    out.push(prop('board-court', 'drill-board', 'The back court board · longer, along the wall', BOARD.court, { heading: BOARD.court.h, variant: '|0|' }));
  } else if (chosen) {
    const fixed = ending === 'public_reopening' || m.flags.boardFixed;
    out.push(prop('board', 'drill-board', fixed ? 'The assembly board · corrected in public' : ending === 'collection_contract' ? "The assembly board · Edgar's ALL CLEAR card" : 'The assembly board · four names and a steady lamp', BOARD[lay], { heading: BOARD[lay].h, variant: boardVariant(m, ep, ending) }));
  }
  if (chosen && (ep >= 1 || ending)) ARROWS[lay].forEach((a, i) => out.push(prop(`arrow-${i}`, 'route-paint', 'Painted drill route · keep clear', a, { heading: a.h })));
  if (!started) {
    // Discovery: the obstruction as it stands, with a small DRILL lamp sitting on Nev's trunk.
    out.push(prop('barrier', 'barrier', 'The council barrier · on the wrong side of its mark', BARRIER_PATH, { heading: BARRIER_PATH.h }));
    out.push(prop('trunk', 'tool-case', "Nev's cable trunk, in the path", CASE_PATH.trunk, { heading: CASE_PATH.trunk.h, variant: 'trunk' }));
    out.push(prop('signal', 'tool-case', 'A tabletop lamp reading DRILL', CASE_PATH.trunk, { heading: CASE_PATH.trunk.h, y: .42, variant: 'signal' }));
    out.push(prop('kit', 'tool-case', "Nev's grey case, in the path", CASE_PATH.kit, { heading: CASE_PATH.kit.h, variant: 'kit' }));
    return out;
  }
  // The barrier and its painted line at the kerb.
  const barrier = ep === 0 && !ending ? where(m, 'barrier') : 'line';
  if (barrier === 'path') out.push(prop('barrier', 'barrier', 'The council barrier · on the wrong side of its mark', BARRIER_PATH, { heading: BARRIER_PATH.h }));
  if (barrier !== 'line') out.push(prop('mark', 'pitch-line', "The barrier's painted line at the kerb", BARRIER_LINE, { heading: NORTH }));
  else out.push(prop('barrier', 'barrier', 'The council barrier · on its painted line', BARRIER_LINE, { heading: BARRIER_LINE.h }));
  // Ch1 cases and the rack.
  out.push(prop('rack', 'case-rack', 'The equipment rack', RACK, { heading: RACK.h }));
  if (ep === 0 && !ending || ending === 'drill_called_off' && (v.record?.episode ?? 0) === 0) {
    for (const key of ['kit', 'trunk'] as const) {
      const at = where(m, key), tag = key === 'kit' && m.flags.tagged ? '|tag' : '';
      if (at === 'path') out.push(prop(key, 'tool-case', `${LABEL[key][0].toUpperCase()}${LABEL[key].slice(1)}, in the path`, CASE_PATH[key], { heading: CASE_PATH[key].h, variant: `${key}${tag}` }));
      else if (at === 'rack') out.push(prop(key, 'tool-case', `${LABEL[key][0].toUpperCase()}${LABEL[key].slice(1)}, on the rack${tag ? ' · tagged HOUSE EQUIPMENT' : ''}`, ON_RACK[key].p, { heading: RACK.h, y: ON_RACK[key].y, variant: `${key}${tag}` }));
    }
    out.push(prop('machine', 'tool-case', `Lidia's tall case${m.flags.tagged ? ' · tagged HOUSE EQUIPMENT' : ''}`, MACHINE_DOOR, { heading: MACHINE_DOOR.h, variant: m.flags.tagged ? 'machine|tag' : 'machine' }));
  } else if (ep >= 1 || ending) out.push(prop('trunk', 'tool-case', "Nev's cable trunk, on the rack", ON_RACK.trunk.p, { heading: RACK.h, y: ON_RACK.trunk.y, variant: 'trunk' }));
  // Edgar's "cleared equipment" lane: tape while it is in use, clean loading marks after a collection.
  const lane = ending === 'collection_contract' ? 'clean' : !ending && (ep === 1 || ep === 0 && m.flags.laneMarked || ep === 2 && plan(m) !== 'public') ? '' : null;
  if (lane !== null) out.push(prop('lane', 'equipment-lane', lane === 'clean' ? "Edgar's clean white loading marks" : 'CLEARED EQUIPMENT · taped by Edgar', VAN_BAY, { heading: VAN_BAY.h, variant: lane }));
  // The held bay, from the second visit on, and the stations at the last.
  if (ep >= 1 || ending === 'public_reopening' || ending === 'collection_contract') out.push(prop('held', 'held-bay', ending === 'public_reopening' ? 'The safe equipment-holding bay · one use, yours' : 'The held bay', HELD_BAY, { heading: HELD_BAY.h, variant: 'tools' }));
  if (ep === 2 || (ending && ending !== 'drill_called_off')) out.push(...stations(m, ending));
  return out;
}
function stations(m: Memory, ending: string): RarePropView[] {
  const out: RarePropView[] = [], p = plan(m) || (ending === 'public_reopening' ? 'public' : ending === 'negotiated_release' ? 'release' : ending === 'collection_contract' ? 'collect' : '');
  const kit = custody(m, 'kit') === 'station', machine = custody(m, 'machine') === 'station', lit = m.flags.lampOn ? '|lit' : '|';
  const loan = custody(m, 'basic') === 'station';
  const elec = kit ? (p === 'release' && m.flags.smallKit ? 'reduced' : 'full') : loan ? 'basic' : 'empty';
  out.push(prop('elec', 'station', elec === 'full' ? (loan ? "Nev's electrics bench · his own kit, and a KEST TOURING loan kit" : "Nev's electrics bench · his own kit") : elec === 'reduced' ? "Nev's electrics bench · a smaller kit, labelled HOUSE and KEST TOURING" : elec === 'basic' ? 'The electrics bench · KEST TOURING basic kit, on loan' : "Nev's electrics bench · outlines where his tools hung", ELEC, { heading: ELEC.h, variant: `electrics|${elec}${p === 'release' ? '-labels' : ''}${lit}|${loan && kit ? 'loan' : ''}` }));
  const ward = machine ? 'machine' : p === 'release' && custody(m, 'machine') === 'surrendered' ? 'borrowed' : 'empty';
  out.push(prop('ward', 'station', ward === 'machine' ? "Lidia's wardrobe station · her machine, green thread inside the lid" : ward === 'borrowed' ? "Lidia's wardrobe station · a borrowed machine" : "Lidia's wardrobe station · an empty table", WARD, { heading: WARD.h, variant: `wardrobe|${ward}|` }));
  if (!ending) out.push(prop('stand', 'station', "Edgar's stand · KEST TOURING", STAND, { heading: STAND.h, variant: `promoter|${custody(m, 'lamp') === 'stand' ? 'lamp' : 'bare'}|` }));
  return out;
}
/** Cases resting on a van's tail, or in the held bay, or in transit at the stations. */
function looseCases(v: LongViewCtx, m: Memory): RarePropView[] {
  const out: RarePropView[] = [], ep = v.episode;
  if (ep === 0) return out;
  const names: Record<string, string> = { kit: "Nev's grey case · red tape on the handle", machine: "Lidia's tall case · a sewing machine", lamp: 'FOLLOW SPOT 2 · KEST TOURING', house: 'House dimmer case', basic: 'KEST TOURING basic kit · on loan' };
  for (const key of ['kit', 'machine', 'lamp', 'house', 'basic']) {
    const at = custody(m, key), tag = (key === 'kit' || key === 'machine') && ep === 1 ? '|tag' : '';
    const onTail = at === 'van' && ep === 1 && !m.flags.loaded || at === 'released' && !!m.flags.vanIn || at === 'handed';
    if (onTail) out.push(prop(`case-${key}`, 'tool-case', at === 'handed' ? `${names[key]} · set down for its owner` : names[key], bayTail(TAIL_SIDE[key]), { heading: VAN_BAY.h + Math.PI, variant: at === 'handed' ? key : `${key}${tag}` }));
    else if (at === 'bay' && IN_BAY[key]) out.push(prop(`case-${key}`, 'tool-case', `${names[key]} · in the held bay`, IN_BAY[key], { heading: HELD_BAY.h, y: .14, variant: `${key}${tag}` }));
    else if (at === 'rack' && key === 'house') out.push(prop('case-house', 'tool-case', `${names.house} · on the rack`, ON_RACK.house.p, { heading: RACK.h, y: ON_RACK.house.y, variant: 'house' }));
    else if (at === 'station' && key === 'kit') out.push(prop('case-kit', 'tool-case', `${names.kit} · home on his bench`, offsetP(ELEC, .05, -.45), { heading: EAST, y: .97, variant: 'kit' }));
  }
  return out;
}
const offsetP = (p: Vec2, x: number, z: number): Vec2 => P(p.x + x, p.z + z);

function scene(v: LongViewCtx): LongScene {
  const run = v.run, record = v.record;
  const memory: Memory = run ?? (v.paused ? record?.long?.suspended : null) ?? record ?? { text: {}, flags: {}, values: {} };
  const props: RarePropView[] = [], actors: RareCastView[] = [], targets: RareTarget[] = [];
  const completed = !run && !!record?.completed, ending = completed ? record?.long?.terminal || record?.long?.ending || '' : '';
  const started = !!run || v.paused || (record?.episode ?? 0) > 0 || completed;
  const stay = (slot: string, p: Vec2, extra: Partial<RareCastView> = {}): void => { const view = cast(v, slot, p, extra); if (view) actors.push(view); };
  props.push(...dressing(v, memory, ending));
  if (!started) {
    stay('sabine', P(309.4, -595.6), { heading: WEST });
    stay('nev', START.nev, { heading: EAST });
    stay('edgar', P(311.2, -597.4), { heading: WEST });
    return { phase: v.chapter.invitation, progress: 0, props, actors, targets };
  }
  if (!run) {
    if (completed) {
      if (ending === 'public_reopening') { stay('sabine', P(308.2, -593.4), { heading: EAST }); if (custody(memory, 'kit') === 'station') stay('nev', NEV_BENCH, { heading: WEST, pose: 'working' }); }
      else if (ending === 'negotiated_release' && memory.text.station !== 'empty') stay('nev', NEV_BENCH, { heading: WEST, pose: 'working' });
    } else stay('sabine', P(309.4, -595.6), { heading: WEST });
    return { phase: completed ? v.meta.outcomes[ending]?.title ?? v.def.title : v.paused ? 'Paused' : v.chapter.invitation,
      progress: completed ? 1 : (record?.episode ?? 0) / 3, props, actors, targets };
  }
  const c = { ...v, run } as unknown as LongCtx, m = run, stage = v.chapter.stages[run.stage] ?? '', ep = v.episode, lay = layout(m);
  const ride = van(c), mine = playerCar(v.s), held = carrying(m);
  props.push(...looseCases(v, m));
  for (const slot of CAST) {
    const actor = who(c, slot);
    if (!actor || riding(actor)) continue;
    const view = cast(v, slot, actor, slot === 'nev' && ep === 2 && gap(actor, NEV_BENCH) < .6 && !actor.moving ? { pose: 'working' } : {});
    if (view) actors.push(view);
  }
  const T = (id: string, label: string, p: Vec2, r = 1.4, inVehicle = false): void => { targets.push(target(id, label, p, r, inVehicle)); };
  if (m.flags.danger) return { phase: 'Real trouble. The drill is off and everyone is clearing the court.', progress: m.progress, props, actors, targets };
  if (m.flags.threat) {
    const calm = who(c, 'sabine') ?? who(c, 'nev');
    if (calm) T('calm', 'Put the weapon away', calm, 3);
    return { phase: 'A weapon is out. Nobody on the apron is moving.', progress: m.progress, props, actors, targets, pressure: 'Holster, then talk to them.' };
  }
  if (v.s.wanted.phase !== 'clear') return { phase: 'Police on the street. The drill is on hold until they have gone.', progress: m.progress, props, actors, targets };
  let phase = v.chapter.directions;
  let pressure: string | undefined = held ? `Carrying: ${LABEL[held] ?? held}` : undefined;
  const who2 = (slot: string) => present(c, slot) ? who(c, slot) : undefined;
  const sabine = who2('sabine'), nev = who2('nev'), edgar = who2('edgar'), lidia = who2('lidia');
  if (ep === 0) {
    if (stage === 'walk') phase = 'Walk the outside route with Sabine, from the front corner along the wall.';
    else if (stage === 'layout') {
      T('layout-lane', 'Assemble at the kerb board · quicker, across the loading lane', BOARD.lane, 1.8);
      T('layout-court', 'Assemble at the back court board · longer, along the wall', BOARD.court, 1.8);
      phase = 'Two valid boards. Choose where everybody assembles.';
    } else if (stage === 'clear') {
      if (!held) {
        if (where(m, 'barrier') === 'path') T('lift-barrier', 'Lift the council barrier', BARRIER_PATH, 1.6);
        if (!m.flags.permCases && nev && (where(m, 'kit') === 'path' || where(m, 'trunk') === 'path')) T('ask-cases', 'Ask Nev about his cases', nev, 1.4);
        if (m.flags.permCases) for (const key of ['kit', 'trunk'] as const) if (where(m, key) === 'path') T(`lift-${key}`, `Lift ${LABEL[key]}`, CASE_PATH[key], 1.1);
      }
      if (held === 'barrier') T('put-line', 'Set the barrier on its painted line at the kerb', BARRIER_LINE, 1.6);
      if (held === 'kit' || held === 'trunk') T('put-rack', 'Put it on the rack', RACK, 1.5);
      if (m.flags.tagged && !held) T('tags', 'Read the luggage tag on the grey case', ON_RACK.kit.p, 1.2);
      phase = 'Move the council barrier to its mark. Ask Nev before you touch his cases.';
    } else if (stage === 'drill' || stage === 'count') {
      if (!m.flags.lit) T('light', 'Light the drill lamp', BOARD[lay], 1.6);
      else {
        const bag = m.text.bag ?? '';
        if (!m.flags.stopped && (bag === 'turn' || bag === 'fetch' || bag === 'got' && !m.flags.bagBack) && !m.flags.restarted) T('stop', 'Stop the drill: Tamar has gone back in', BOARD[lay], 1.6);
        if (m.flags.stopped && bag === 'got' && m.flags.bagBack) T('restart', "Restart from the box office door", BOARD[lay], 1.6);
        if (WALKERS.some(s => !m.flags[`tick.${s}`])) T('tick', 'Tick the names of people standing at the board', SPOT[lay].sabine, 1.5);
        if (m.flags.blockedSaid && !m.flags.wayClear) {
          if (ride && mine?.id !== ride.id) T('van', "Edgar's van · across the dock steps", ride, .01);
          if (edgar) T('ask-van', 'Ask Edgar to move his van', edgar, 1.4);
          props.push(prop('bay', 'parking-bay', "Edgar's loading bay · park it here", VAN_BAY, { heading: VAN_BAY.h, status: 'target' }));
          T('bay-hint', "Edgar's loading bay", VAN_BAY, .01, true);
        }
      }
      if (m.flags.tagged && !m.flags.tagsRead) T('tags', 'Read the luggage tag on the grey case', ON_RACK.kit.p, 1.2);
      phase = !m.flags.lit ? 'Light the lamp when you are ready.' : m.flags.stopped ? 'Stopped. Tamar fetches her bag and walks it back.'
        : m.flags.blockedSaid && !m.flags.wayClear ? "Ruben can't get off the dock steps. The van has to move." : 'Walk, nobody runs. Tick people only when they are standing at the board.';
      pressure = m.flags.lit ? `At the board: ${WALKERS.filter(s => m.flags[`arrived.${s}`]).length} of 4 · ticked ${WALKERS.filter(s => m.flags[`tick.${s}`]).length}` : pressure;
    } else if (stage === 'card') {
      if (m.flags.signed1 && !m.flags.cardRead) T('card-read', 'Read the completion card', SPOT[lay].sabine, 1.5);
      phase = m.flags.backSaid ? 'Back to work, by the doors they came out of.' : 'Edgar brings the completion card to the board.';
    }
  } else if (ep === 1) {
    const caseAt = (key: string): string => custody(m, key);
    const onTail = (key: string): Vec2 => bayTail(TAIL_SIDE[key]), home = !!ride && gap(ride, VAN_BAY) < 1.5;
    if (stage === 'van') {
      for (const key of ['kit', 'machine', 'lamp']) if (!m.flags[`tag.${key}`] && caseAt(key) === 'van') T(`tag-${key}`, `Read the tag on ${key === 'kit' ? 'the grey case' : key === 'machine' ? 'the tall case' : 'the lamp'}`, onTail(key), .9);
      if (!m.flags.identified && nev) T('identify', 'Ask Nev whose these are', nev, 1.4);
      if (!m.flags.exitChecked) T('exit', 'Walk the exit path to the front corner', EXIT_CHECK, 1.4);
      phase = 'Read the tags, hear whose they are, and check the way out. There is no clock yet.';
    } else if (stage === 'offer') {
      if (nev) T('intervene', 'Intervene before departure · 90 active seconds', nev, 1.4);
      if (sabine) T('let-go', 'Let the van go', sabine, 1.4);
      phase = 'If you step in, Edgar shuts his doors in 90 active seconds. Whatever is still in the van leaves with it, and the story goes on.';
    } else {
      const open = stage === 'window' && windowLive(m) || (stage === 'held' || stage === 'terms' || stage === 'names') && (!!m.text.standstill && !m.text.depart || !!m.flags.wrecked) && !m.flags.settled;
      // The van-side actions. Several share a person or a case, and the nearest target wins with ties going to the one
      // listed first, so they are listed after the stage's own decisions and in the order a person would offer them:
      // carrying before reading a tag again, proof before a bare request, a description before permission.
      const vanSide = (): void => {
        for (const key of ['kit', 'machine'] as const) {
          if (caseAt(key) !== 'van') continue;
          if (m.flags[`perm.${OWNER[key]}`] && !held) T(`take-${key}`, `Take ${CASE_NAME[key]} from the tail`, onTail(key), .8);
          if (!m.flags[`inspect.${key}`]) T(`inspect-${key}`, key === 'kit' ? 'Inspect the grey case' : 'Inspect the tall case', onTail(key), .8);
          if (m.flags[`inspect.${key}`] && m.flags[`id.${key}`] && !m.flags[`proof.${key}`] && edgar) T(`show-${key}`, key === 'kit' ? 'Show Edgar the red-taped handle' : 'Show Edgar the green-thread initials', edgar, 1.6);
        }
        if (caseAt('lamp') === 'van' && !m.flags['inspect.lamp']) T('inspect-lamp', 'Inspect the lamp', onTail('lamp'), .8);
        if ((m.flags['perm.nev'] || m.flags['perm.lidia']) && !held && caseAt('lamp') === 'van') T('take-lamp', 'Take the lamp as well', onTail('lamp'), .7);
        if (!m.flags['id.machine'] && lidia && caseAt('machine') === 'van') T('id-lidia', 'Ask Lidia to describe her machine', lidia, 1.4);
        if (!m.flags['perm.nev'] && nev && caseAt('kit') === 'van') T('perm-nev', 'Ask Nev if you can take his case', nev, 1.4);
        if (!m.flags['perm.lidia'] && lidia && caseAt('machine') === 'van') T('perm-lidia', 'Ask Lidia if you can take her machine', lidia, 1.4);
        if (stage === 'window' && !m.text.dispatch) T('dispatch', 'Call it in from the stage door phone', PHONE, 1.2);
        if (edgar) T('ask-stop', 'Ask Edgar to stop', edgar, 1.4);
      };
      if (held === 'kit' || held === 'machine') T('bay', 'Put it in the held bay', HELD_BAY, 1.7);
      const away = !!ride && ride.health > 0 && !home && (stage === 'window' || stage === 'van' || stage === 'offer') && m.text.depart !== 'driving' && m.text.depart !== 'gone';
      if (away) {
        props.push(prop('bay', 'parking-bay', "Edgar's loading bay · his van goes back here", VAN_BAY, { heading: VAN_BAY.h, status: 'target' }));
        T('bay-hint', "Edgar's loading bay", VAN_BAY, .01, true);
      }
      if (stage === 'window') {
        const secs = Math.ceil(m.values.window ?? WINDOW), edge = !!m.flags.edge && windowLive(m) && home;
        if (edge) T('let-go-now', 'Let the van go and carry on', rarePlayer(v.s), 2.5, true);
        phase = away ? "Edgar won't load anywhere but his bay. Until his van is back there, he waits, and so does the clock."
          : m.text.depart ? 'Doors closing. Edgar is driving out.'
          : edge ? `You're past the edge of the court, so the clock is held. Walk back to carry on, pause the chapter from the menu to keep ${secs} seconds, or let the van go.`
          : 'Prove whose it is, call it in, or carry out what you have permission for.';
        pressure = m.text.depart ? `Doors shut · ${caseLine(m)}` : `Van leaves in ${secs}s${edge ? ' · held while you are away' : m.text.dispatch === 'called' ? ` · constable in ${Math.ceil(m.values.dispatch ?? 0)}s` : m.text.dispatch === 'walking' ? ' · constable walking in' : ''} · ${caseLine(m)}`;
      } else if (stage === 'held') {
        const waiting = edgarAway(c);
        if (sabine && !held && m.flags.heldSaid && !waiting) T('terms', 'Talk it through with Sabine', sabine, 1.4);
        phase = m.text.standstill ? 'The van stays put. Sort it with paper, not hands.'
          : m.flags.wrecked ? "Edgar's van is a wreck. What was still on the paving is still here. Work out what happens next."
          : waiting ? 'The van has gone. Edgar parked round the corner and is coming back on foot.' : 'The van has gone. Work out what happens next.';
        pressure = `${caseLine(m)}${m.text.dispatch === 'called' || m.text.dispatch === 'walking' ? ' · constable on her way' : ''}`;
      } else if (stage === 'terms') {
        if (!held) {
          if (sabine) T('plan-public', 'Propose a public correction', sabine, 1.4);
          if (lidia && edgar) T('plan-release', 'Propose a quiet release', lidia, 1.4);
          if (edgar) T('plan-collect', "Take Edgar's collection fee", edgar, 1.4);
        }
        phase = 'Sabine wants it in public, two of them want it quiet, and Edgar has a fee. Choose the arrangement.';
        pressure = caseLine(m);
      } else if (stage === 'names') {
        if (!m.flags.settled) {
          for (const slot of ['nev', 'lidia', 'ruben']) { const actor = who2(slot); if (actor && !m.text[`name.${slot}`]) T(`name-${slot}`, `Ask ${FIRST[slot]} if their name can go on it`, actor, 1.4); }
          if (['nev', 'lidia', 'ruben'].every(slot => m.text[`name.${slot}`] || !present(c, slot)) && sabine && !held) T('settle', 'Settle the arrangement', sabine, 1.4);
        }
        phase = m.flags.settled ? 'Settled. Edgar leaves with whatever is still in his van.' : 'Each of them decides whether their name can be used.';
        pressure = caseLine(m);
      }
      if (open) vanSide();
    }
  } else {
    const p = plan(m);
    if (stage === 'return') {
      if (m.flags.vanIn && !held) {
        for (const key of PERSONAL) {
          if (custody(m, key) === 'released') T(`take-${key}`, `Take ${CASE_NAME[key]} off the paving`, bayTail(TAIL_SIDE[key]), .8);
          if (custody(m, key) === 'bay') T(`take-${key}`, `Take ${CASE_NAME[key]} from the held bay`, IN_BAY[key], .9);
        }
      }
      if (held === 'kit') T('home-kit', "Put it on Nev's bench", ELEC, 1.3);
      if (held === 'machine') T('home-machine', "Put it on Lidia's station", WARD, 1.3);
      phase = m.flags.vanIn ? 'Take back only what was agreed, and put it where it belongs.' : "Edgar's van is coming back with what was agreed. Only that.";
    } else if (stage === 'stations') {
      if (p === 'public') {
        if (custody(m, 'lamp') === 'released' && !held) T('take-lamp', "Pick up Edgar's follow spot", bayTail(TAIL_SIDE.lamp), .8);
        if (held === 'lamp') T('stand-lamp', "Put it on Edgar's own stand", STAND, 1.3);
        if (!m.flags.boardFixed && !held) T('board', 'Correct the board with Sabine', SPOT[lay].sabine, 1.5);
        phase = "Separate the promoter's property, and correct the board in public.";
      } else if (p === 'release') {
        if (custody(m, 'house') === 'rack' && !held) T('take-house', 'Take the house dimmer case off the rack', ON_RACK.house.p, 1.1);
        if (held === 'house' && ride && gap(ride, VAN_BAY) < 1.5) T('load-house', "Load it into Edgar's van, as agreed", bayTail(0, 3.4), 1.4);
        if (!m.flags.smallKit && nev) T('small-kit', 'Lay out the smaller kit with Nev', ELEC, 1.4);
        phase = 'Load what was agreed, and set the station up on a smaller kit.';
      } else {
        if (!m.flags.confirmed && edgar) T('confirm', 'Confirm the collection', edgar, 1.4);
        if (m.flags.confirmed && custody(m, 'basic') === 'released' && !held) T('take-basic', "Pick up the promoter's basic kit", bayTail(TAIL_SIDE.basic), .8);
        if (held === 'basic') T('bench-basic', 'Set it on the electrics bench', ELEC, 1.3);
        phase = "Confirm the collection, then set the doors up on the promoter's basic kit.";
      }
    } else if (stage === 'route') {
      if (!m.flags.lit) T('light', 'Light the drill lamp', BOARD[lay], 1.6);
      else if (WALKERS.some(s => !m.flags[`tick.${s}`])) T('tick', "Tick who's standing at the board", SPOT[lay].sabine, 1.5);
      phase = m.flags.lit ? 'Same route, for anybody who wants to walk it. The path has to be clear.' : 'Run the route once more.';
      pressure = m.flags.lit ? `At the board: ${WALKERS.filter(s => m.flags[`arrived.${s}`]).length} of 4` : undefined;
    } else if (stage === 'card') {
      if (m.flags.edgarCard && edgar && !routeBlocked(c)) {
        T('endorse', 'Sign the corrected card', edgar, 1.6);
        T('misleading', "Sign Edgar's card as written", offsetP(edgar, .9, 0), 1);
        T('withhold', 'Sign neither', offsetP(edgar, -.9, 0), 1);
      }
      phase = routeBlocked(c) ? 'Something is in the path. Nothing gets signed while it is.' : 'Decide what the card can truthfully say.';
    } else if (stage === 'name') phase = 'Sabine decides whether her name goes beside yours.';
    else if (stage === 'lamp') {
      if (!m.flags.lampOn && nev) T('lamp', 'Switch on the bench lamp with Nev', ELEC, 1.4);
      phase = 'Nev tests what is left of the kit.';
    }
    pressure = held ? `Carrying: ${LABEL[held] ?? held}` : stage === 'route' ? pressure : `Home: ${atStation(m).length} of 2`;
  }
  return { phase, progress: m.progress, props, actors, targets, pressure };
}
function caseLine(m: Memory): string {
  const word: Record<string, string> = { van: 'in the van', carried: 'carried', bay: 'held bay', offsite: 'gone', destroyed: 'destroyed', handed: 'handed back' };
  return `Grey case: ${word[custody(m, 'kit')] ?? custody(m, 'kit')} · Machine: ${word[custody(m, 'machine')] ?? custody(m, 'machine')}`;
}

registerLong(ID, {
  setup, step, use, scene, policy, warning, withdraw, world,
  cast: () => CAST,
});
