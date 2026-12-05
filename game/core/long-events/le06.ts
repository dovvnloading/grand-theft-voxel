import { registerLong, type LongPolicy, type LongScene, type LongViewCtx } from './registry';
import {
  alight, board, car, cast, chapterEnd, conclude, dead, decide, drive, face, fate, gap, goto, note, notice, person,
  prop, rarePlayer, riding, say, slotId, stageName, stopped, target, vehicle, walk, who, type DriveState, type LongCtx,
} from './kit';
import { rectangleContact, vehicleRectangle } from '../vehicle-footprint';
import { senseTraffic } from '../traffic-perception';
import type { RareCastView, RareDirectorHooks, RarePropView, RareRecord, RareTarget } from '../../rare-types';
import type { GameState, NpcState, Vec2, VehicleState, WorldDefinition } from '../types';

/**
 * LE06 — Right of Way. A shared loading forecourt at the Freight Exchange: Mara walks the approaches with Rhea Toller,
 * moves Lenny's flatbed out of the court mouth and puts Dora's truck and Pascal's van through in an agreed order, then
 * finds the arrangement turned into a price, redraws the bays, and proves what the drivers agreed to when Willem Eames
 * drives the flatbed into the merge out of turn.
 * Facts: walkW, walkE, turnSeen, loadAsked, keys, bay (w1|w2), order (van|truck), done.<truck|van>, go.<ride>, ack.<ride>,
 * signal, hold, unloaded, leg, tokens, tokenOne, premium, queue, fee, rideSaid, bayFound, chalkWW, paintW1, vanWW,
 * loaded, rival, plan (shared|paid|exclusive), loser (pascal|lenny), consent.<dora|pascal|lenny> (yes|no),
 * revised.pascal, comp.<slot>, protest.<slot>, intrusion, mx/mz, affected (dora|pascal), resolution (hold|fee|alternate|wreck),
 * holdOn, revised, feeHeard, feeAccepted, feeRefused, choice (later|withdraw), feeSettled, rearConsent, handback,
 * willemGo, willemOut, affGo, released, name (kept|erased), lost.<ride>, sub.<ride>, gone.<ride>, cargo.<ride>, x/z/h.<ride>,
 * wrecked, wreckEarly, towed (Willem's flatbed wrecked in chapter three and towed, never replaced).
 */
const ID = 'LE06';
type Memory = { text: Record<string, string>; flags: Record<string, boolean>; values: Record<string, number> };
interface Pose extends Vec2 { h: number }
type Ride = 'truck' | 'van' | 'flat';
type Driver = 'dora' | 'pascal';
type Plan = 'shared' | 'paid' | 'exclusive';
const P = (x: number, z: number): Vec2 => ({ x, z });
const N = 0, S = Math.PI, E = Math.PI / 2, W = -Math.PI / 2;
const CAST = ['rhea', 'pascal', 'willem', 'dora', 'lenny', 'joy'] as const;
const DRIVERS = ['dora', 'pascal', 'lenny'] as const;
const RIDES: readonly Ride[] = ['truck', 'van', 'flat'];
const MODEL: Record<Ride, string> = { truck: 'union-refrigerated', van: 'union-panel', flat: 'harbor-flatbed' };
const PAINT: Record<Ride, number> = { truck: 0xc9ccc4, van: 0x5d6274, flat: 0x6b5a4a };
const LABEL: Record<Ride, string> = { truck: 'the Harlan Cold Store truck', van: "Pascal's van", flat: "Lenny's flatbed" };
const RIDE: Record<Driver, 'truck' | 'van'> = { dora: 'truck', pascal: 'van' };
const NAME: Record<string, string> = { dora: 'Dora', pascal: 'Pascal', lenny: 'Lenny', rhea: 'Rhea', willem: 'Willem', joy: 'Joy' };
/** The drivers' own pronouns, as Rhea and the drivers use them: subject, object, possessive. */
const PRONOUN: Record<string, readonly [string, string, string]> = { dora: ['she', 'her', 'her'], pascal: ['he', 'him', 'his'], lenny: ['he', 'him', 'his'] };
const they = (who: string): string => PRONOUN[who]?.[0] ?? 'they', them = (who: string): string => PRONOUN[who]?.[1] ?? 'them', their = (who: string): string => PRONOUN[who]?.[2] ?? 'their';
const KEY: Record<Plan, string> = { shared: 'shared_rota', paid: 'paid_access', exclusive: 'exclusive_contract' };
const TOTAL: Record<Plan, number> = { shared: 320, paid: 400, exclusive: 480 };
const PLAN_NAME: Record<Plan, string> = { shared: 'a shared rota', paid: "Willem's paid priority, disclosed", exclusive: "Harlan's exclusive morning contract" };
const FEE = 50, COMPENSATION = 50;

// ── The forecourt ────────────────────────────────────────────────────────────
// The court (x 340–380, z -361..-343) opens onto the forecourt at z -343 between the wings. Harbor Road's pavement crosses
// the forecourt's kerb side (walkers along z -330 and -331.4, and x 330/331.4 on the west street), and the Exchange's own
// queue stands at x 351–355, z -339..-328. Waiting vehicles stand just inside the pavement, and every story route keeps
// the traffic sense's pedestrian margin from the queue: the truck swings in west of it, the van comes down the east side
// and across the court. Each route was replayed against the driver's steering and the traffic sense, with the parked
// vehicles, the queue and the cast in place, before it was used.
const LANE = P(352, -334);
const T0: Pose = { x: 333.0, z: -334.0, h: E }, DOCK: Pose = { x: 350.5, z: -356.5, h: N };
const V0: Pose = { x: 369.5, z: -336.0, h: N }, DOOR: Pose = { x: 343.5, z: -355.5, h: N };
// Across the court mouth, where the truck's swing and the van's run both pass.
const F1: Pose = { x: 351.0, z: -345.6, h: W };
const W1: Pose = { x: 363.0, z: -336.5, h: W }, W2: Pose = { x: 345.0, z: -336.0, h: W }, WW: Pose = { x: 334.4, z: -338.2, h: E };
const KERB: Pose = { x: 334.5, z: -334.2, h: E }, M: Pose = { x: 347.5, z: -342.0, h: W };
const Q: Record<Driver, Pose> = { pascal: { x: 357.4, z: -341.6, h: N }, dora: { x: 357.4, z: -341.8, h: N } };
// Along the west wing's face (x 331.9–340.1, z -343.3): the board, Rhea's pad, the canteen hatch, then Joy's crossing to the kerb.
// Joy waits right at the hatch counter, out of the line Willem's flatbed takes from the merge to the west mouth.
// Rhea keeps her back to the wall: when Willem's flatbed bends north for the west mouth, its sense sweeps the strip in front of her.
const PAD = P(335.6, -342.2), BOARD = P(333.0, -342.6), RHEA_AT = P(335.0, -342.4), BOOTH = P(330.9, -342.2);
const HATCH = P(338.6, -342.3), KERB_J = P(338.6, -327.9), CROSS = { x0: 337.4, x1: 339.8, z0: -342.6, z1: -327.6 };
const STILLAGE = P(363.0, -340.9), PAINT_W1 = P(359.0, -334.4), CHALK_WW = P(334.4, -339.9);
const AP_W = P(345.0, -328.9), AP_E = P(366.6, -342.0), TURN_AT = P(345.6, -334.6);
const DORA_K = P(336.6, -336.2), DORA_WATCH = P(353.5, -344.5), PASCAL_V0 = P(367.2, -335.5);
// The tile door is in the west wing's east wall; Pascal waits clear of the van's approach and unloads between van and wall.
const PASCAL_WAIT = P(341.3, -348.6), PASCAL_DOOR = P(341.4, -352.2), TILES = P(340.8, -350.8), PASCAL_W1 = P(363.0, -333.9);
const LENNY_W2 = P(345.0, -333.4), LENNY_SEAT = P(366.6, -340.2), WILLEM_IN = P(372.5, -328.6), WILLEM_W1 = P(360.6, -334.3);
const NAME_SPOT = P(332.2, -340.4), WILLEM_AWAY = P(330.4, -352.0);
const FAR: Pose = { x: 374.0, z: -337.5, h: N };
const GARAGE: Pose = { x: 212.5, z: -275.0, h: N }, GARAGE_DOOR = P(212.5, -279.3);
const START: readonly Record<Ride, Pose>[] = [
  { truck: T0, van: V0, flat: F1 }, { truck: T0, van: W1, flat: W2 }, { truck: T0, van: WW, flat: W1 },
];
const BAY: Record<'truck' | 'van', Pose> = { truck: DOCK, van: DOOR };
// Story routes: forward only, turning no tighter than an unhurried driver can at walking pace.
const TRUCK_IN: readonly Vec2[] = [P(338.0, -334.1), P(341.6, -334.4), P(344.6, -335.8), P(346.6, -338.3), P(347.4, -341.4), P(347.6, -344.6), P(348.9, -348.2), P(350.3, -351.8), DOCK];
const TRUCK_ALT: readonly Vec2[] = [P(357.3, -344.5), P(356.6, -346.6), P(354.2, -348.5), P(351.8, -350.4), P(350.7, -353.0), DOCK];
const VAN_V0: readonly Vec2[] = [P(369.5, -340.5), P(369.2, -343.5), P(368.0, -345.6), P(365.8, -347.0), P(362.5, -347.4), P(355.0, -347.4), P(347.8, -347.4), P(345.0, -348.9), P(343.8, -351.6), P(343.5, -353.5), DOOR];
const VAN_WW: readonly Vec2[] = [P(337.8, -338.2), P(340.4, -338.6), P(342.6, -340.2), P(343.6, -343.0), P(343.5, -346.0), P(343.5, -350.5), DOOR];
const VAN_KERB: readonly Vec2[] = [P(337.5, -334.3), P(340.4, -334.6), P(342.7, -336.1), P(343.8, -338.8), P(343.6, -341.6), P(343.5, -346.0), P(343.5, -350.5), DOOR];
const VAN_ALT: readonly Vec2[] = [P(357.3, -344.3), P(356.1, -346.1), P(353.0, -347.2), P(347.8, -347.4), P(345.0, -348.9), P(343.8, -351.6), P(343.5, -353.5), DOOR];
const FLAT_IN: readonly Vec2[] = [P(359.8, -337.0), P(357.6, -338.8), P(355.8, -341.0), P(353.6, -342.4), P(350.5, -342.4), M];
const FLAT_OUT: readonly Vec2[] = [P(345.2, -341.6), P(343.4, -340.4), P(341.6, -339.3), P(339.5, -338.9), P(336.0, -338.9), P(332.0, -338.9), P(328.8, -340.9), P(326.2, -344.6), P(324.4, -351.0), P(323.4, -365.0), P(323.2, -400.0)];

const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const round = (n: number, k = 100): number => Math.round(n * k) / k;
const list = (names: string[]): string => !names.length ? 'nobody' : names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
const plan = (m: Memory): Plan | '' => (m.text.plan ?? '') as Plan | '';
const struck = (m: Memory): Driver | '' => (m.text.affected ?? '') as Driver | '';
const consent = (m: Memory, slot: string): string => m.text[`consent.${slot}`] ?? '';
/** The two scheduled movements of the chapter, in agreed order. */
function order(c: LongCtx): ['truck' | 'van', 'truck' | 'van'] {
  const m = c.run, first = c.run.episode === 0 ? (m.text.order === 'van' ? 'van' : 'truck') : plan(m) === 'shared' ? 'van' : 'truck';
  return first === 'van' ? ['van', 'truck'] : ['truck', 'van'];
}
const driverOf = (ride: 'truck' | 'van'): Driver => ride === 'truck' ? 'dora' : 'pascal';

// ── People ───────────────────────────────────────────────────────────────────
const present = (c: LongCtx, slot: string): boolean => { const a = who(c, slot); return !!a && a.health > 0; };
const able = (c: LongCtx, slot: string): boolean => present(c, slot) && fate(c, slot) !== 'hurt';
const free = (a: NpcState | undefined): a is NpcState => !!a && a.health > 0 && !riding(a);
function voice(c: LongCtx, slot: string, cue: string): boolean {
  if (slot !== 'mara' && !present(c, slot)) return false;
  return say(c, cue);
}
function hold(c: LongCtx, slot: string, home: Vec2, dt: number, look: Vec2, pace = 1.5): void {
  const actor = who(c, slot);
  if (free(actor) && walk(c, actor, home, dt, pace, .45)) face(actor, look);
}
/** Seats a willing passenger once the vehicle stands still beside them. */
function seat(c: LongCtx, actor: NpcState | undefined, ride: VehicleState, dt: number): boolean {
  if (!actor || actor.health <= 0) return false;
  if (riding(actor)) return actor.vehicleId === ride.id;
  if (gap(actor, ride) > 18 || !stopped(ride)) { actor.moving = false; return false; }
  const rx = Math.cos(ride.heading), rz = Math.sin(ride.heading);
  const side = (actor.x - ride.x) * rx + (actor.z - ride.z) * rz >= 0 ? 1 : -1;
  const door = { x: ride.x + rx * 1.9 * side, z: ride.z + rz * 1.9 * side };
  if (gap(actor, ride) > 3.2 && !walk(c, actor, door, dt, 1.8, .6)) return false;
  actor.mode = 'riding'; actor.vehicleId = ride.id; actor.moving = false;
  return true;
}
function disembark(c: LongCtx, slot: string): void {
  const actor = who(c, slot);
  if (actor && riding(actor)) { const holder = c.s.vehicles.find(v => v.id === actor.vehicleId); if (!holder || stopped(holder)) alight(c, actor, holder); }
}
function unload(c: LongCtx): void {
  for (const p of c.s.peds) if (riding(p) && c.run.actors.includes(p.id)) { const holder = c.s.vehicles.find(v => v.id === p.vehicleId); if (!holder || stopped(holder)) alight(c, p, holder); }
}
function scatter(c: LongCtx, dt: number): void {
  for (const slot of CAST) {
    const actor = who(c, slot);
    if (!free(actor)) continue;
    const away = gap(actor, c.s.player) || 1;
    walk(c, actor, P(actor.x + (actor.x - c.s.player.x) / away * 5, actor.z + (actor.z - c.s.player.z) / away * 5), dt, 2.6, .7);
  }
}

// ── Vehicles ─────────────────────────────────────────────────────────────────
const still = (v: VehicleState | undefined): v is VehicleState => !!v && v.health > 0 && stopped(v) && Math.abs(v.speed) < .35;
const driving = (c: LongCtx, ride: Ride): boolean => { const v = vehicle(c, ride); return !!v && c.s.player.vehicleId === v.id; };
/** Stopped inside a chalked bay: centred along and across it, and lined up with it (either way round when allowed). */
function inBay(v: VehicleState | undefined, pose: Pose, along = 1.8, across = 1.1, angle = .5, either = false): boolean {
  if (!still(v)) return false;
  const fx = Math.sin(pose.h), fz = -Math.cos(pose.h), dx = v.x - pose.x, dz = v.z - pose.z;
  const off = Math.abs(turn(v.heading - pose.h));
  return Math.abs(dx * fx + dz * fz) <= along && Math.abs(dx * fz - dz * fx) <= across && (off <= angle || either && Math.PI - off <= angle);
}
function remember(m: Memory, ride: Ride, v: VehicleState): void {
  m.values[`x.${ride}`] = round(v.x); m.values[`z.${ride}`] = round(v.z); m.values[`h.${ride}`] = round(v.heading, 1000);
  m.values[`vhp.${ride}`] = Math.round(v.health);
}
function saved(m: Memory, ride: Ride, ep: number): Pose {
  const x = m.values[`x.${ride}`];
  return x === undefined ? START[ep][ride] : { x, z: m.values[`z.${ride}`], h: m.values[`h.${ride}`] ?? 0 };
}
function dress(v: VehicleState, ride: Ride): void { v.color = PAINT[ride]; v.name = LABEL[ride][0].toUpperCase() + LABEL[ride].slice(1); }
/** Brings an event vehicle into the scene at its remembered place. A destroyed one returns only as one acknowledged substitute. */
function ensure(c: LongCtx, ride: Ride): VehicleState | undefined {
  const m = c.run;
  if (m.flags[`lost.${ride}`] && !m.flags[`sub.${ride}`] || m.flags[`gone.${ride}`]) return undefined;
  const at = saved(m, ride, m.episode), v = car(c, ride, MODEL[ride], at, at.h);
  if (!v) return undefined;
  if (Math.abs(v.x - at.x) > .6 || Math.abs(v.z - at.z) > .6) m.values[`x.${ride}`] = undefined as never;
  dress(v, ride);
  return v;
}
function place(v: VehicleState, p: Pose): void {
  Object.assign(v, { x: p.x, z: p.z, heading: p.h, vx: 0, vz: 0, speed: 0 });
  Object.assign(v.previous, { x: p.x, z: p.z, heading: p.h });
}
function halt(v: VehicleState | undefined): void { if (v) { v.vx = 0; v.vz = 0; v.speed = 0; v.brakeLight = true; } }
/** The first standing vehicle (or wall-side car) a route would touch, sampled every metre with the mover's own footprint. */
/** Radius of an oriented body projected on a unit axis (as the traffic sense measures it). */
function reach(r: { heading: number; width: number; length: number }, x: number, z: number): number {
  const c = Math.cos(r.heading), sn = Math.sin(r.heading);
  return Math.abs(x * c + z * sn) * r.width / 2 + Math.abs(x * sn - z * c) * r.length / 2;
}
/**
 * The first standing vehicle that would stop this story drive. Replays the driver's own steering (kit.drive) along the
 * route and applies the traffic sense's corridor rule for a parked vehicle: a body inside the corridor ahead, looked
 * along the heading turned toward the next waypoint, closer than the parking gap, or one the swept body would clip.
 * The replay steers along the whole route, as the drive does, and checks only until it heads past waypoint `limit`.
 * Moving traffic is left to the drive itself; it passes.
 */
function blocker(c: LongCtx, ride: Ride, route: readonly Vec2[], limit = route.length, pace = 3.6): VehicleState | undefined {
  const self = vehicle(c, ride);
  if (!self || !route.length) return undefined;
  const others = c.s.vehicles.filter(v => v !== self && v.health > 0 && !v.flight && Math.abs(v.speed) < .8 && gap(v, self) < 80)
    .map(v => ({ v, r: vehicleRectangle(v) }));
  if (!others.length) return undefined;
  const body = vehicleRectangle(self), pose = { x: self.x, z: self.z, h: self.heading }, dt = 1 / 15;
  let i = 0, speed = 0;
  for (let t = 0; t < 45; t += dt) {
    while (i < route.length - 1 && gap(pose, route[i]) < Math.max(2.6, speed * .85)) i++;
    if (i >= limit) return undefined;
    let remaining = gap(pose, route[i]);
    for (let k = i; k < route.length - 1; k++) remaining += gap(route[k], route[k + 1]);
    if (i === route.length - 1 && remaining < .4) return undefined;
    const aim = route[i], bend = turn(Math.atan2(aim.x - pose.x, pose.z - aim.z) - pose.h);
    const look = pose.h + Math.max(-.48, Math.min(.48, bend)), fx = Math.sin(look), fz = -Math.cos(look), rx = -fz, rz = fx;
    const here = { ...body, x: pose.x, z: pose.z, heading: pose.h }, minGap = remaining < 14 ? .9 : 2.4;
    const front = reach(here, fx, fz), half = reach(here, rx, rz), swept = { ...here, width: here.width + .3, length: here.length + .3 };
    for (const o of others) {
      const dx = o.r.x - pose.x, dz = o.r.z - pose.z, ahead = dx * fx + dz * fz, across = dx * rx + dz * rz;
      const corridor = ahead > 0 && ahead - front - reach(o.r, fx, fz) < minGap + .3 && Math.abs(across) < half + reach(o.r, rx, rz) + .25;
      if (corridor || rectangleContact(swept, o.r)) return o.v;
    }
    let desired = pace * Math.max(.3, 1 - Math.abs(bend) * .6);
    desired = Math.min(desired, Math.max(.45, Math.sqrt(2 * 1.6 * Math.max(0, remaining - .3))));
    speed = desired > speed ? Math.min(desired, speed + 1.9 * dt) : Math.max(desired, speed - 5.5 * dt);
    const yaw = speed * .23 * dt;
    pose.h = turn(pose.h + Math.max(-yaw, Math.min(yaw, bend)));
    pose.x += Math.sin(pose.h) * speed * dt; pose.z += -Math.cos(pose.h) * speed * dt;
  }
  return undefined;
}
const describe = (c: LongCtx, v: VehicleState): string => {
  for (const ride of RIDES) if (vehicle(c, ride)?.id === v.id) return LABEL[ride];
  return v.id === c.s.player.vehicleId ? "Mara's car" : 'a parked car';
};
// Somebody walking it, not waiting at either end: Joy rests by the hatch and at the kerb.
const onCrossing = (p: Vec2): boolean => p.x >= CROSS.x0 - .3 && p.x <= CROSS.x1 + .3 && p.z > HATCH.z + 1 && p.z < KERB_J.z - 1;
/** Somebody is on Joy's crossing, or a vehicle stands on it. */
function crossingBusy(c: LongCtx): string {
  if (c.s.peds.some(p => p.health > 0 && !riding(p) && onCrossing(p))) return 'somebody is on the crossing';
  const parked = c.s.vehicles.find(v => v.health > 0 && still(v) && crossesStrip(v));
  return parked ? `${describe(c, parked)} is standing on the crossing` : '';
}
function crossesStrip(v: VehicleState): boolean {
  const strip = { x: (CROSS.x0 + CROSS.x1) / 2, z: (CROSS.z0 + CROSS.z1) / 2, width: CROSS.x1 - CROSS.x0, length: CROSS.z1 - CROSS.z0, heading: 0 };
  return !!rectangleContact(vehicleRectangle(v), strip);
}
const routeCrosses = (path: readonly Vec2[], from: Vec2): boolean => [from, ...path].some((p, i, all) => i > 0 && (Math.min(p.x, all[i - 1].x) <= CROSS.x1 && Math.max(p.x, all[i - 1].x) >= CROSS.x0));
/** Only one event vehicle moves at a time, Mara's included. */
function othersStill(c: LongCtx, except: Ride): boolean {
  return RIDES.every(ride => ride === except || !vehicle(c, ride) || still(vehicle(c, ride)) && !driving(c, ride));
}

// ── Joy's crossing ───────────────────────────────────────────────────────────
/** A story departure has been signalled and has not finished: nobody steps out in front of it. */
function departing(c: LongCtx): boolean {
  const m = c.run;
  return RIDES.some(ride => m.flags[`go.${ride}`]) || !!m.flags.willemGo && !m.flags.willemOut || !!m.flags.affGo
    || m.text.resolution === 'alternate' && !!m.flags.handback && !m.flags[`done.${RIDE[struck(m) || 'pascal']}`]
    || stageName(c) === 'merge';
}
/** The canteen cook carries the tea trolley across between the hatch and the kerb, and never steps in front of a moving vehicle. */
function stepJoy(c: LongCtx, dt: number): void {
  const joy = who(c, 'joy'), m = c.run;
  if (!free(joy)) return;
  const leg = m.values.joyLeg ?? 0, wait = m.values.joyT ?? 6;
  const ends = [HATCH, KERB_J];
  if (leg === 0 || leg === 2) {
    face(joy, leg === 0 ? KERB_J : HATCH);
    if (wait > 0) { m.values.joyT = wait - dt; return; }
    const moving = departing(c) || c.s.vehicles.some(v => v.health > 0 && Math.abs(v.speed) > .8 && gap(v, P(HATCH.x, Math.max(CROSS.z0, Math.min(CROSS.z1, v.z)))) < 9);
    if (moving || crossingBusy(c).includes('standing')) { m.values.joyT = 1; if (crossingBusy(c).includes('standing') && !m.flags.joyBlocked) { m.flags.joyBlocked = true; notice(c, `Joy waits at the ${leg === 0 ? 'hatch' : 'kerb'} with the tea trolley. ${crossingBusy(c)[0].toUpperCase()}${crossingBusy(c).slice(1)}.`); } return; }
    m.flags.joyBlocked = false;
    m.values.joyLeg = leg + 1;
    return;
  }
  const to = ends[leg === 1 ? 1 : 0];
  if (walk(c, joy, to, dt, 1.3, .2)) { m.values.joyLeg = (leg + 1) % 4; m.values.joyT = 16; }
}

// ── Harm and loss ────────────────────────────────────────────────────────────
function accountable(c: LongCtx): string {
  const hurt: string[] = [], killed: string[] = [];
  for (const slot of CAST) {
    const f = fate(c, slot), name = c.meta.cast[slot]?.name;
    if (f === 'dead') killed.push(name); else if (f === 'hurt') hurt.push(name);
  }
  return [killed.length ? ` ${list(killed)} ${killed.length > 1 ? 'were' : 'was'} killed, and it is written down.` : '',
    hurt.length ? ` ${list(hurt)} ${hurt.length > 1 ? 'were' : 'was'} hurt, and it is written down.` : ''].join('');
}
function harmGate(c: LongCtx): boolean {
  const m = c.run, killed = CAST.filter(slot => dead(c, slot));
  if (!killed.length) return false;
  unload(c);
  for (const ride of RIDES) halt(vehicle(c, ride));
  say(c, 'le06.end.lane_closed');
  conclude(c, 'lane_closed', 0, `${list(killed.map(slot => c.meta.cast[slot].name))} ${killed.length > 1 ? 'were' : 'was'} killed during chapter ${m.episode + 1}. The lane closed. ${standing(c)}${accountable(c).replace(/^ .*?killed, and it is written down\./, '')}`.trim());
  return true;
}
/** What stood agreed when the work stopped, for closures. */
function standing(c: LongCtx): string {
  const m = c.run, moves = (['truck', 'van'] as const).filter(r => m.flags[`done.${r}`]).map(r => LABEL[r]);
  const p = plan(m);
  return [m.episode === 0 ? '' : m.episode === 1 && p ? `${PLAN_NAME[p][0].toUpperCase()}${PLAN_NAME[p].slice(1)} was on the board, not locked.` : p ? `${PLAN_NAME[p][0].toUpperCase()}${PLAN_NAME[p].slice(1)} had been agreed.` : '',
    moves.length ? `Completed today: ${list(moves)}.` : 'No movement had been completed today.',
    (['truck', 'van', 'flat'] as const).filter(r => m.text[`cargo.${r}`] === 'lost').map(r => `The load on ${LABEL[r]} was lost.`).join(' ')].filter(Boolean).join(' ');
}
/** Tracks each event vehicle: place, condition, destruction and its one substitute. True when the story closed. */
function watchRides(c: LongCtx): boolean {
  const m = c.run;
  for (const ride of RIDES) {
    let v = vehicle(c, ride);
    if (!v && !m.flags[`lost.${ride}`]) v = ensure(c, ride);
    if (v && v.health <= 0 && !m.flags[`lost.${ride}`]) {
      m.flags[`lost.${ride}`] = true;
      const delivered = ride !== 'flat' && m.flags[`done.${ride}`];
      if (!delivered) m.text[`cargo.${ride}`] = 'lost';
      say(c, 'le06.shared.vehicle-loss');
      note(c, `${LABEL[ride][0].toUpperCase()}${LABEL[ride].slice(1)} was wrecked in chapter ${m.episode + 1}.${delivered ? ' Its delivery had already been made.' : ' Its load is lost and is not claimed as delivered.'}`);
      if (ride === 'flat' && m.episode === 2 && !m.flags.willemOut) { abandonFlat(c); continue; }
      if (m.flags[`sub.${ride}`]) {
        unload(c);
        conclude(c, 'trial_withdrawn', 0, `${LABEL[ride][0].toUpperCase()}${LABEL[ride].slice(1)} was wrecked a second time in chapter ${m.episode + 1}; there is no third vehicle. ${standing(c)}${accountable(c)}`);
        return true;
      }
      continue;
    }
    if (m.flags[`lost.${ride}`] && !m.flags[`sub.${ride}`] && !m.flags[`gone.${ride}`]) {
      // An acknowledged substitute of the same length, brought round out of sight. It still has to do the work.
      const at = START[m.episode][ride], wreck = vehicle(c, ride), me = rarePlayer(c.s);
      if (gap(me, at) < 40 || wreck && gap(me, wreck) < 40 || c.s.vehicles.some(o => o !== wreck && o.health > 0 && gap(o, at) < 5)) continue;
      if (wreck) { c.s.vehicles = c.s.vehicles.filter(o => o !== wreck); m.vehicles = m.vehicles.filter(id => id !== wreck.id); }
      const id = `${slotId(ID, ride)}-sub`;
      // The kit never respawns a lost slot; the substitute is a new vehicle, and a second wreck is caught as one.
      m.text[`car.${ride}`] = id; m.flags[`sub.${ride}`] = true; m.flags[`lost.${ride}`] = false; delete m.values[`x.${ride}`];
      for (const k of Object.keys(m.values)) if (k.startsWith(`drive.${ride}`)) delete m.values[k];
      m.flags[`go.${ride}`] = false;
      const made = ensure(c, ride);
      if (made) notice(c, `A substitute ${ride === 'truck' ? 'box truck' : ride === 'van' ? 'panel van' : 'flatbed'} of the same length has been brought round to ${ride === 'van' ? "Pascal's" : ride === 'truck' ? "Dora's" : "Lenny's"} bay. Nothing it does counts twice.`);
      continue;
    }
    if (ride === 'flat' && m.flags.wrecked && !m.flags.towed && (!v || gap(rarePlayer(c.s), v) >= 40)) {
      if (v) { c.s.vehicles = c.s.vehicles.filter(o => o !== v); m.vehicles = m.vehicles.filter(id => id !== v.id); }
      m.flags.towed = true;
      note(c, "The Exchange's forklift dragged the wrecked flatbed out of the merge.");
      continue;
    }
    if (v) remember(m, ride, v);
  }
  return false;
}
/** Willem's flatbed was wrecked in the merge: his way out went with it. He climbs down and walks off; the yard tows the wreck. */
function abandonFlat(c: LongCtx): void {
  const m = c.run, willem = who(c, 'willem');
  if (willem && riding(willem)) alight(c, willem, vehicle(c, 'flat'));
  const early = !m.flags.intrusion;
  m.flags.wrecked = true; m.flags.willemOut = true; m.flags.willemGo = false; m.flags['gone.flat'] = true; m.flags.wreckEarly = early;
  if (!m.text.resolution) m.text.resolution = 'wreck';
  note(c, early ? "Lenny's flatbed was wrecked before Willem could take it into the merge. He walked off through the west mouth."
    : "Willem climbed down from the wrecked flatbed in the merge and walked off through the west mouth. Lenny's load went nowhere.");
}

// ── Setup ────────────────────────────────────────────────────────────────────
/** A new day: yesterday's vehicles and people leave the forecourt before today's arrive. Refused while Mara sits in one. */
function clearStage(c: LongCtx): boolean {
  const tag = `rare-${ID.toLowerCase()}-`;
  if (c.s.player.vehicleId?.startsWith(tag)) return false;
  const gone = new Set(c.s.vehicles.filter(v => v.id.startsWith(tag)).map(v => v.id));
  c.s.vehicles = c.s.vehicles.filter(v => !gone.has(v.id));
  c.s.peds = c.s.peds.filter(p => !p.id.startsWith(tag));
  for (const p of c.s.peds) if (p.vehicleId && gone.has(p.vehicleId)) { p.mode = 'waiting'; p.vehicleId = null; }
  c.run.vehicles = c.run.vehicles.filter(id => !gone.has(id));
  c.run.actors = c.run.actors.filter(id => !id.startsWith(tag));
  return true;
}
function setup(c: LongCtx, fresh: boolean): boolean {
  const m = c.run, ep = m.episode;
  if (fresh) {
    for (const k of Object.keys(m.values)) if (/^(x|z|h|vhp)\.|^drive\.|^held\.|^joy|^(unload|leg|garageT|tokenT|loadT|lost)$/.test(k)) delete m.values[k];
    for (const k of Object.keys(m.flags)) if (/^(go|ack|done|sub|lost|away|warned|stuck|gone)\.|^(hold|joyBlocked)$/.test(k)) delete m.flags[k];
    for (const ride of RIDES) delete m.text[`car.${ride}`];
    if (!clearStage(c)) return false;
  }
  for (const ride of RIDES) {
    const v = ensure(c, ride);
    if (!v && !m.flags[`lost.${ride}`] && !m.flags[`gone.${ride}`]) return false;
    if (v && fresh) place(v, START[ep][ride]);
  }
  const with_ = (slot: string, p: Vec2, h: number): NpcState | undefined => dead(c, slot) || m.flags[`away.${slot}`] ? undefined : person(c, slot, p, h);
  with_('rhea', RHEA_AT, S); with_('joy', HATCH, S);
  if (ep === 0) {
    with_('dora', DORA_K, E);
    const pascal = with_('pascal', PASCAL_V0, W), van = vehicle(c, 'van');
    // Pascal sits at his wheel until somebody else drives his van.
    if (pascal && van && fresh) { pascal.mode = 'riding'; pascal.vehicleId = van.id; }
    if (stageName(c) === 'tokens' || m.flags.tokens) with_('willem', BOARD, S);
    if (fresh) note(c, "Rhea Toller wants one limited loading trial in the Exchange forecourt: Dora's long-turn truck, Pascal's van for the tile door, and a pedestrian crossing to keep clear.");
  } else if (ep === 1) {
    with_('dora', DORA_K, E); with_('pascal', PASCAL_W1, S); with_('lenny', LENNY_W2, S); with_('willem', BOOTH, S);
    if (fresh) note(c, "Willem's tokens now buy places in the queue. Lenny's flatbed waits in the truck's swing, and Pascal's van waits in the stillage bay.");
  } else {
    const dora = with_('dora', P(T0.x, T0.z - 2.2), E), pascal = with_('pascal', P(WW.x, WW.z - 2.1), E);
    with_('lenny', LENNY_SEAT, S); with_('willem', WILLEM_W1, W);
    const truck = vehicle(c, 'truck'), van = vehicle(c, 'van');
    if (fresh) {
      if (dora && truck) { dora.mode = 'riding'; dora.vehicleId = truck.id; }
      if (pascal && van) { pascal.mode = 'riding'; pascal.vehicleId = van.id; }
      const p = plan(m);
      if (p) say(c, `le06.v3.open-${p}`);
      note(c, `First morning of ${p ? PLAN_NAME[p] : 'the arrangement'}. Agreed order: ${order(c).map(r => LABEL[r]).join(', then ')}, then Lenny's collection.`);
    }
  }
  return true;
}

function step(c: LongCtx, _input: unknown, dt: number): void {
  if (harmGate(c)) return;
  if (watchRides(c)) return;
  if (c.s.rare.active !== c.run) return;
  const m = c.run;
  if (m.flags.threat) { for (const ride of RIDES) if (!driving(c, ride)) halt(vehicle(c, ride)); scatter(c, dt); return; }
  // Police on the street: nothing new departs, moving vehicles stop where they are, and people step back to safety.
  if (c.s.wanted.phase !== 'clear') { for (const ride of RIDES) if (!driving(c, ride)) halt(vehicle(c, ride)); return; }
  stepJoy(c, dt);
  if (stray(c)) return;
  if (m.episode === 0) stepOne(c, dt); else if (m.episode === 1) stepTwo(c, dt); else stepThree(c, dt);
}
/** An event vehicle driven right away from the job ends the trial: it is somebody's living, not a loan. */
function stray(c: LongCtx): boolean {
  const m = c.run;
  for (const ride of RIDES) {
    const v = vehicle(c, ride);
    if (!v || !driving(c, ride)) continue;
    const loop = m.episode === 0 && ride === 'van' && stageName(c) === 'loop', reach = loop ? 330 : 140;
    const far = loop ? Math.min(gap(v, LANE), gap(v, GARAGE)) : gap(v, LANE);
    if (far > reach * .7 && !m.flags[`warned.${ride}`]) { m.flags[`warned.${ride}`] = true; notice(c, `${LABEL[ride][0].toUpperCase()}${LABEL[ride].slice(1)} belongs back at the Exchange.`); }
    if (far > reach) {
      unload(c);
      say(c, 'le06.end.trial_withdrawn');
      conclude(c, 'trial_withdrawn', 0, `Mara drove off in ${LABEL[ride]} during chapter ${m.episode + 1}. The trial stopped there and nobody was paid. ${standing(c)}${accountable(c)}`);
      return true;
    }
  }
  return false;
}

// ── A story driver ──────────────────────────────────────────────────────────
/** Seats the driver and moves the vehicle along its route once everything else stands still. Returns true on arrival. */
function move(c: LongCtx, ride: Ride, slot: string, path: readonly Vec2[], key: string, dt: number, heading?: number, pace = 3.6): boolean {
  const v = vehicle(c, ride), actor = who(c, slot), m = c.run;
  if (!v || !actor || actor.health <= 0) return false;
  if (!riding(actor)) { if (!board(c, actor, v, dt, 1.9)) { halt(v); return false; } }
  if (actor.vehicleId !== v.id || c.s.player.vehicleId === v.id) return false;
  if (m.flags.hold || !othersStill(c, ride)) { halt(v); return false; }
  const state: DriveState = drive(c, v, path, key, dt, { pace, heading, park: true });
  m.values[`held.${key}`] = state === 'held' ? (m.values[`held.${key}`] ?? 0) + dt : 0;
  if ((m.values[`held.${key}`] ?? 0) > 8 && !m.flags[`stuck.${key}`]) {
    m.flags[`stuck.${key}`] = true;
    const at = Math.min(path.length - 1, m.values[`drive.${key}`] ?? 0);
    const seen = senseTraffic(c.s, v, c.w, { desiredSpeed: 2, headway: .8, minGap: .9, comfortableBrake: 2.8, reactionTime: .45, intent: path[at] });
    const leader = seen.reason === 'vehicle' && seen.leaderId ? c.s.vehicles.find(o => o.id === seen.leaderId) : undefined;
    const hit = leader ?? blocker(c, ride, path.slice(at));
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading), me = rarePlayer(c.s);
    const mine = !c.s.player.vehicleId && (() => { const dx = me.x - v.x, dz = me.z - v.z, ahead = dx * fx + dz * fz; return ahead > 0 && ahead < 10 && Math.abs(dx * fz - dz * fx) < 2.4; })();
    const reason = seen.reason === 'pedestrian' ? mine ? 'you are standing in front' : 'somebody on foot is in front'
      : hit ? `${describe(c, hit)} is in the way` : seen.reason === 'junction' ? 'traffic is crossing ahead'
      : crossingBusy(c) || 'something is in the way';
    notice(c, `${NAME[slot]} is waiting: ${reason}. Clear it, and the move carries on.`);
  }
  if (state === 'driving') m.flags[`stuck.${key}`] = false;
  return state === 'arrived';
}
/** A departure the driver will acknowledge: route clear, crossing clear, everybody else standing. Empty when clear. */
function why(c: LongCtx, ride: Ride, path: readonly Vec2[]): string {
  const v = vehicle(c, ride);
  if (!v) return `${LABEL[ride]} is not here`;
  if (!othersStill(c, ride)) return 'another vehicle is still moving';
  const hit = blocker(c, ride, path);
  if (hit) return `${describe(c, hit)} is in the route`;
  if (routeCrosses(path, v)) { const busy = crossingBusy(c); if (busy) return busy; }
  return '';
}

// ── Chapter 1: let somebody through ─────────────────────────────────────────
function stepOne(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), me = rarePlayer(c.s);
  const flat = vehicle(c, 'flat');
  hold(c, 'rhea', stage === 'approaches' ? !m.flags.walkW ? P(AP_W.x - 1.6, AP_W.z) : !m.flags.walkE ? P(AP_E.x - 1.6, AP_E.z) : RHEA_AT : RHEA_AT, dt, me);
  const [first, second] = order(c);
  if (stage !== 'trial' || !m.text.order || first === 'van' || !m.flags[`done.${first}`] && !driving(c, 'truck')) {
    if (!(stage === 'trial' && second === 'truck' && m.flags['done.van'])) hold(c, 'dora', stage === 'trial' && first === 'truck' ? DORA_WATCH : DORA_K, dt, vehicle(c, 'truck') ?? me);
  }
  if (stage === 'footprints' && m.flags.turnSeen && m.flags.loadAsked) { goto(c, 'clear'); say(c, 'le06.v1.keys'); m.flags.keys = true; }
  if (stage === 'clear' && flat) {
    const bay = inBay(flat, W1, 2.2, 1.3, .55, true) ? 'w1' : inBay(flat, W2, 2.2, 1.3, .55, true) ? 'w2' : '';
    if (bay) {
      m.text.bay = bay; say(c, 'le06.v1.parked');
      note(c, `Lenny's flatbed is out of the court mouth, parked in the ${bay === 'w1' ? 'east' : 'second'} waiting bay.`);
      goto(c, 'order');
    }
  }
  if (stage === 'trial') trial(c, dt);
  else if (stage === 'loop') loop(c, dt);
  else if (stage === 'tokens') tokens(c, dt);
  else if (stage !== 'order' || !m.text.order) hold(c, 'pascal', PASCAL_V0, dt, me);
}
function trial(c: LongCtx, dt: number): void {
  const m = c.run, [first, second] = order(c), lead = vehicle(c, first);
  const pascal = who(c, 'pascal');
  // Pascal unloads by hand once his van stands at the tile door.
  if (m.flags['done.van'] && !m.flags.unloaded) {
    disembark(c, 'pascal');
    if (free(pascal) && walk(c, pascal, PASCAL_DOOR, dt, 1.6, .5)) { face(pascal, DOOR); m.values.unload = (m.values.unload ?? 0) + dt; }
    if ((m.values.unload ?? 0) > 9) { m.flags.unloaded = true; say(c, 'le06.v1.unloaded'); }
  } else if (first === 'van' && !m.flags['done.van'] && free(pascal)) hold(c, 'pascal', PASCAL_WAIT, dt, DOOR);
  if (!m.flags[`done.${first}`]) {
    // Mara drives the first movement herself and stops it square in its bay.
    if (inBay(lead, BAY[first], 1.9, 1.2, .5)) {
      m.flags[`done.${first}`] = true;
      say(c, 'le06.v1.spacing');
      if (first === 'truck') say(c, 'le06.v1.docked');
      note(c, `Mara drove ${LABEL[first]} through first and stopped it ${first === 'truck' ? 'on the dock' : 'at the tile door'}.`);
    }
    return;
  }
  if (!m.flags[`done.${second}`]) {
    const slot = driverOf(second), path = second === 'truck' ? TRUCK_IN : VAN_V0;
    if (second === 'truck') hold(c, 'dora', P(T0.x + 1, T0.z - 2.2), dt, vehicle(c, 'truck') ?? T0);
    if (!m.flags[`go.${second}`]) {
      const v = vehicle(c, second), actor = who(c, slot);
      if (v && actor && !riding(actor) && gap(actor, v) < 6 && still(v) && c.s.player.vehicleId !== v.id) board(c, actor, v, dt);
      return;
    }
    if (move(c, second, slot, path, `${second}1`, dt, BAY[second].h, second === 'van' ? 4 : 3.4)) {
      halt(vehicle(c, second));
      m.flags[`done.${second}`] = true; m.flags[`go.${second}`] = false;
      if (second === 'truck') say(c, 'le06.v1.docked');
      note(c, `${NAME[slot]} followed through after acknowledging a clear route.`);
    }
    return;
  }
  if (m.flags.unloaded) { goto(c, 'loop'); say(c, 'le06.v1.loop'); note(c, 'Both movements are through. Pascal has one more drop, at the Union Garage.'); }
}
function loop(c: LongCtx, dt: number): void {
  const m = c.run, van = vehicle(c, 'van'), pascal = who(c, 'pascal'), me = rarePlayer(c.s);
  if (!van || !pascal || pascal.health <= 0) return;
  const leg = m.values.leg ?? 0, inVan = c.s.player.vehicleId === van.id;
  if (leg === 0 || leg === 1 || leg === 4) {
    if (!riding(pascal)) { if (!seat(c, pascal, van, dt)) { if (!stopped(van) || gap(pascal, van) > 18) hold(c, 'pascal', gap(pascal, van) > 18 ? pascal : PASCAL_DOOR, dt, van); } return; }
  }
  if (leg === 0 && inVan && riding(pascal) && pascal.vehicleId === van.id) m.values.leg = 1;
  else if (leg === 1 && (van.z > -326.5 || van.x < 327.5 || van.x > 392.5)) { m.values.leg = 2; say(c, 'le06.v1.out'); note(c, 'Pascal on unpaid waiting: wait an hour, lose a load. So drivers push.'); }
  else if (leg === 2 && still(van) && gap(van, GARAGE) < 7) { disembark(c, 'pascal'); if (!riding(pascal)) m.values.leg = 3; }
  else if (leg === 3) {
    if (walk(c, pascal, GARAGE_DOOR, dt, 1.8, .5)) m.values.garageT = (m.values.garageT ?? 0) + dt;
    if ((m.values.garageT ?? 0) > 2.5) { m.values.leg = 4; say(c, 'le06.v1.garage'); }
  } else if (leg === 4 && riding(pascal) && still(van) && gap(van, LANE) < 22 && van.z < -327.5) {
    m.values.leg = 5; say(c, 'le06.v1.back'); goto(c, 'tokens');
  }
  if (leg === 3 && !free(pascal)) return;
  face(pascal, me);
}
function tokens(c: LongCtx, dt: number): void {
  const m = c.run, me = rarePlayer(c.s);
  disembark(c, 'pascal');
  hold(c, 'pascal', P(BOARD.x + 2.6, BOARD.z + 1.6), dt, BOARD);
  if (!who(c, 'willem') && !dead(c, 'willem')) person(c, 'willem', WILLEM_IN, W);
  const willem = who(c, 'willem');
  if (free(willem) && walk(c, willem, P(BOARD.x - .4, BOARD.z + 1.4), dt, 1.5, .5)) {
    face(willem, me);
    if (!m.flags.tokens && gap(me, BOARD) < 14) { m.flags.tokens = true; say(c, 'le06.v1.token'); m.values.tokenT = 0; note(c, 'Willem Eames offered to watch the bays while Rhea eats, and hung numbered tokens on the board.'); }
  }
  if (m.flags.tokens && !m.flags.tokenOne) {
    m.values.tokenT = (m.values.tokenT ?? 0) + dt;
    if (m.values.tokenT > 7) { m.flags.tokenOne = true; say(c, 'le06.v1.one'); }
  }
}

// ── Chapter 2: a number becomes a price ─────────────────────────────────────
function stepTwo(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), me = rarePlayer(c.s), van = vehicle(c, 'van'), flat = vehicle(c, 'flat');
  hold(c, 'rhea', RHEA_AT, dt, me); hold(c, 'willem', BOOTH, dt, me); hold(c, 'dora', DORA_K, dt, me);
  if (!(stage === 'rework' && driving(c, 'van'))) hold(c, 'pascal', inBay(van, WW, 2, 1.2, .6) ? P(WW.x, WW.z - 2.2) : PASCAL_W1, dt, me);
  const lenny = who(c, 'lenny');
  if (stage === 'ride' || stage === 'rework') {
    if (flat && m.flags.rideSaid && !m.flags.loaded && driving(c, 'flat') && lenny && !riding(lenny) && !m.flags.lennyOut) seat(c, lenny, flat, dt);
    if (lenny && riding(lenny) && flat && !driving(c, 'flat') && still(flat) && (m.flags.bayFound && inBay(flat, W1, 2.2, 1.3, .6, true) || !m.flags.bayFound && gap(flat, W1) > 11)) { disembark(c, 'lenny'); m.flags.lennyOut = m.flags.bayFound; }
  }
  if (free(lenny) && !(stage === 'ride' && m.flags.rideSaid && driving(c, 'flat'))) hold(c, 'lenny', m.flags.loaded || inBay(flat, W1, 2.2, 1.3, .6, true) ? P(STILLAGE.x - 2.4, STILLAGE.z + 1.2) : flat ? P(flat.x, flat.z + 2.6) : LENNY_W2, dt, flat ?? me);
  if (stage === 'ride' && flat && lenny && riding(lenny) && lenny.vehicleId === flat.id && still(flat) && gap(flat, W1) < 11) {
    m.flags.bayFound = true; say(c, 'le06.v2.bay');
    note(c, "The 'idle' waiting bay is Lenny's loading position: the only place the forklift reaches the steel stillage.");
    goto(c, 'rework');
  }
  if (stage === 'rework') {
    if (!m.flags.vanWW && m.flags.chalkWW && inBay(van, WW, 2, 1.2, .6)) { m.flags.vanWW = true; say(c, 'le06.v2.moved'); }
    if (!m.flags.loaded && inBay(flat, W1, 2.2, 1.3, .6, true) && !driving(c, 'flat') && free(lenny) && gap(lenny, STILLAGE) < 5) {
      m.values.loadT = (m.values.loadT ?? 0) + dt;
      if (m.values.loadT > 10) { m.flags.loaded = true; say(c, 'le06.v2.loaded'); }
    }
    if (m.flags.chalkWW && m.flags.paintW1 && m.flags.vanWW && m.flags.loaded) {
      say(c, 'le06.v2.rework');
      note(c, 'New layout: a waiting bay by the west wall, and the stillage bay painted LOADING · PIKE.');
      goto(c, 'propose');
    }
  }
}

// ── Chapter 3: prove the arrangement ────────────────────────────────────────
function stepThree(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), me = rarePlayer(c.s), [first, second] = order(c);
  hold(c, 'rhea', RHEA_AT, dt, me); hold(c, 'lenny', LENNY_SEAT, dt, me);
  const affected = struck(m);
  if (m.flags['done.van'] && !(stage === 'name' && affected === 'pascal')) {
    const van = vehicle(c, 'van'), pascal = who(c, 'pascal');
    if (pascal && riding(pascal) && inBay(van, DOOR, 2.4, 1.4, .6)) disembark(c, 'pascal');
    if (free(pascal) && walk(c, pascal, PASCAL_DOOR, dt, 1.5, .45)) { face(pascal, P(340.1, PASCAL_DOOR.z)); m.values.unload = (m.values.unload ?? 0) + dt; }
  }
  if (stage === 'first') {
    if (move(c, first, driverOf(first), first === 'truck' ? TRUCK_IN : VAN_WW, `${first}3`, dt, BAY[first].h, first === 'van' ? 4 : 3.4)) {
      halt(vehicle(c, first)); m.flags[`done.${first}`] = true; m.flags[`go.${first}`] = false;
      say(c, `le06.v3.recap-${first}`);
      note(c, `${LABEL[first][0].toUpperCase()}${LABEL[first].slice(1)} reached its bay and stopped. Next agreed: ${LABEL[second]}.`);
      goto(c, 'merge');
    }
    hold(c, 'willem', WILLEM_W1, dt, me);
    return;
  }
  if (stage === 'merge') {
    // Out of turn: Willem takes the staged flatbed into the merge as soon as the first delivery stands in its bay.
    const flat = vehicle(c, 'flat');
    if (m.flags.wrecked || !flat) {
      // Nothing left to cut in with: the second departure waits only for the merge to be clear.
      m.text.affected ||= driverOf(second); m.text.lostSlot ||= 'the second departure';
      if (!m.text.resolution) { m.text.resolution = 'wreck'; m.flags.willemOut = true; m.flags.towed = !flat; }
      goto(c, 'resolve'); return;
    }
    if (!m.flags.intrusion) { m.flags.intrusion = true; note(c, "Willem Eames climbed into Lenny's flatbed while the first delivery was stopping."); }
    if (move(c, 'flat', 'willem', FLAT_IN, 'flatIn', dt, M.h, 3)) {
      halt(flat);
      m.values.mx = round(flat.x); m.values.mz = round(flat.z);
      m.text.affected = driverOf(second); m.text.lostSlot = 'the second departure';
      say(c, 'le06.v3.merge'); voice(c, driverOf(second), `le06.v3.crossing-${driverOf(second)}`);
      note(c, `Willem drove the flatbed into the merge out of turn. ${NAME[driverOf(second)]} lost the second departure and is waiting where ${they(driverOf(second))} stands.`);
      goto(c, 'resolve');
    }
    return;
  }
  if (m.flags.wrecked && !m.flags['away.willem']) {
    const willem = who(c, 'willem');
    if (willem && riding(willem)) alight(c, willem);
    if (!willem || free(willem) && walk(c, willem, WILLEM_AWAY, dt, 1.5, .6)) {
      if (willem) { c.s.peds = c.s.peds.filter(p => p !== willem); m.actors = m.actors.filter(id => id !== willem.id); }
      m.flags['away.willem'] = true;
    }
  }
  if (stage === 'resolve') resolve(c, dt, affected || driverOf(second));
  if (stage === 'clear') { say(c, 'le06.v3.release'); note(c, 'The lane is empty and everybody is where they agreed to be.'); goto(c, 'name'); }
  if (stage === 'name' && affected) {
    const ride = vehicle(c, RIDE[affected]);
    if (ride && still(ride)) disembark(c, affected);
    hold(c, affected, NAME_SPOT, dt, BOARD);
    hold(c, 'willem', BOOTH, dt, me);
    if (!m.flags.nameSaid && gap(who(c, affected) ?? me, BOARD) < 3.5) { m.flags.nameSaid = true; say(c, 'le06.v3.name'); }
  }
}
/** The corridor Willem needs to leave through, inside the lot. */
const willemBlocked = (c: LongCtx): VehicleState | undefined => blocker(c, 'flat', FLAT_OUT, 4, 4.2);
function resolve(c: LongCtx, dt: number, affected: Driver): void {
  const m = c.run, ride = RIDE[affected], res = m.text.resolution ?? '';
  m.values.lost = (m.values.lost ?? 0) + dt;
  const done = !!m.flags[`done.${ride}`], out = !!m.flags.willemOut;
  const flat = vehicle(c, 'flat'), mine = vehicle(c, ride);
  const withdrew = m.text.choice === 'withdraw' || fate(c, affected) === 'hurt';
  // The affected driver stays put until a resolution gives them a way through.
  if (mine && !m.flags.affGo && !driving(c, ride) && !(res === 'alternate' && m.flags.rearConsent)) halt(mine);
  // Willem leaves only once a resolution lets him and his corridor is physically clear.
  const willemMay = res === 'hold' && m.flags.revised || res === 'fee' && m.flags.feeAccepted && !!m.text.choice
    || res === 'alternate' && done || withdrew && (res !== '' || m.flags.feeRefused);
  if (flat && !out && willemMay) {
    if (!m.flags.willemGo) {
      const hit = willemBlocked(c);
      if (hit) {
        if (!m.flags.corridorSaid) { m.flags.corridorSaid = true; notice(c, `Willem can't clear the merge: ${describe(c, hit)} is in his way out. Move it clear of the west mouth; the chalk mark by the kerb is clear.`); }
      } else if (othersStill(c, 'flat') && !crossingBusy(c)) { m.flags.willemGo = true; m.flags.corridorSaid = false; }
    }
    if (m.flags.willemGo) {
      const state = move(c, 'flat', 'willem', FLAT_OUT, 'flatOut', dt, undefined, 4.2);
      if (!m.flags.willemSaid && flat.x < 330) { m.flags.willemSaid = true; say(c, 'le06.v3.willem-out'); }
      if (state || gap(flat, rarePlayer(c.s)) > 60 && flat.z < -360) retireFlat(c);
    }
  } else if (!out && !m.flags.willemGo) hold(c, 'willem', flat ? P(flat.x, flat.z - 2.3) : BOOTH, dt, rarePlayer(c.s));
  // The affected driver's own way through.
  if (!done && !withdrew) {
    if (res === 'alternate' && m.flags.rearConsent) {
      if (!m.flags.handback) {
        // Mara drives the first segment herself; the driver steps out and walks alongside.
        disembark(c, affected);
        if (inBay(mine, Q[affected], 2.2, 1.4, .6) && c.s.player.vehicleId === mine?.id) {
          const hp = m.values[`hpStart.${ride}`] ?? mine.health;
          if (mine.health < hp - 2) { if (!m.flags.scraped) { m.flags.scraped = true; notice(c, `That was not clear: ${LABEL[ride]} touched something on the way round. Bring it back and show the gap clean.`); } }
          else { m.flags.handback = true; say(c, 'le06.v3.handback'); note(c, `Mara drove the first segment of the rear approach clear of the flatbed and stopped; ${NAME[affected]} took the wheel back.`); }
        }
        if (mine && !driving(c, ride) && !m.flags.handback) { const a = who(c, affected); if (free(a)) hold(c, affected, P(mine.x + 2.4, mine.z + 1.4), dt, mine, 1.8); }
        if (!driving(c, ride)) m.values[`hpStart.${ride}`] = mine?.health ?? 100;
        return;
      }
      if (driving(c, ride)) return;
      if (move(c, ride, affected, ride === 'truck' ? TRUCK_ALT : VAN_ALT, `${ride}Alt`, dt, BAY[ride].h, 3.2)) arrive(c, affected, 'by the rear approach');
      return;
    }
    const clearToGo = out && (res === 'hold' && m.flags.revised || res === 'fee' && m.text.choice === 'later' || res === 'wreck' && !!m.flags.towed);
    if (clearToGo) {
      m.flags.affGo = true;
      const v = vehicle(c, ride), path = ride === 'truck' ? TRUCK_IN : inBay(v, KERB, 2.4, 1.3, .6) || !!v && v.z > -336.4 && v.x < 342 ? VAN_KERB : VAN_WW;
      if (!m.text.path && v) m.text.path = path === VAN_KERB ? 'kerb' : path === VAN_WW ? 'west' : 'truck';
      const route = m.text.path === 'kerb' ? VAN_KERB : m.text.path === 'west' ? VAN_WW : TRUCK_IN;
      if (move(c, ride, affected, route, `${ride}Late`, dt, BAY[ride].h, ride === 'van' ? 4 : 3.4)) arrive(c, affected, 'in a later slot');
    }
  }
  if ((m.flags[`done.${ride}`] || withdrew) && m.flags.willemOut && res) goto(c, 'clear');
}
function arrive(c: LongCtx, affected: Driver, how: string): void {
  const m = c.run, ride = RIDE[affected];
  halt(vehicle(c, ride)); m.flags[`done.${ride}`] = true; m.flags.affGo = false;
  note(c, `${NAME[affected]} reached ${ride === 'truck' ? 'the dock' : 'the tile door'} ${how}.`);
}
function retireFlat(c: LongCtx): void {
  const m = c.run, flat = vehicle(c, 'flat');
  if (flat) { c.s.vehicles = c.s.vehicles.filter(v => v !== flat); m.vehicles = m.vehicles.filter(id => id !== flat.id); }
  const willem = who(c, 'willem');
  if (willem) { c.s.peds = c.s.peds.filter(p => p !== willem); m.actors = m.actors.filter(id => id !== willem.id); m.flags['away.willem'] = true; }
  m.flags.willemOut = true; m.flags.willemGo = false;
  m.flags['gone.flat'] = true;
  note(c, "Willem took Lenny's flatbed out through the west mouth, half-strapped, ahead of its agreed collection.");
}

// ── Choices ─────────────────────────────────────────────────────────────────
function use(c: LongCtx, id: string): void {
  const m = c.run, stage = stageName(c);
  if (id === 'calm') { m.flags.threat = false; notice(c, 'Rhea waits until the weapon is away before anyone moves a wheel.'); return; }
  if (m.flags.threat || c.s.wanted.phase !== 'clear') return;
  if (m.episode === 0) useOne(c, id, stage);
  else if (m.episode === 1) useTwo(c, id, stage);
  else useThree(c, id, stage);
}
function useOne(c: LongCtx, id: string, stage: string): void {
  const m = c.run;
  if (stage === 'approaches') {
    if (id === 'walk-w' && !m.flags.walkW) { m.flags.walkW = true; say(c, 'le06.v1.west'); }
    if (id === 'walk-e' && !m.flags.walkE) { m.flags.walkE = true; say(c, 'le06.v1.east'); }
    if (m.flags.walkW && m.flags.walkE) { note(c, "Walked both approaches with Rhea: the trucks' kerb swing from the west, and the vans' run down the east side of the court."); goto(c, 'footprints'); }
    return;
  }
  if (stage === 'footprints') {
    if (id === 'turn' && !m.flags.turnSeen) { m.flags.turnSeen = true; voice(c, 'dora', 'le06.v1.turn'); note(c, "Dora's truck needs the whole corner, kerb to drain, to swing into the court."); }
    if (id === 'load' && !m.flags.loadAsked) { m.flags.loadAsked = true; voice(c, 'pascal', 'le06.v1.load'); note(c, "Pascal's load ends at the tile door, inside the court on the left: forty boxes by hand."); }
    return;
  }
  if (stage === 'order' && (id === 'order-van' || id === 'order-truck')) {
    const first = id === 'order-van' ? 'van' : 'truck';
    m.text.order = first; say(c, `le06.v1.order-${first}`);
    if (first === 'van') { disembark(c, 'pascal'); voice(c, 'pascal', 'le06.v1.drive-van'); }
    else voice(c, 'dora', 'le06.v1.drive-truck');
    note(c, `Order on the board: ${first === 'van' ? "Pascal's van to the tile door, then Dora's truck to the dock" : "Dora's truck to the dock, then Pascal's van to the tile door"}. Mara drives the first one through.`);
    goto(c, 'trial');
    return;
  }
  if (stage === 'trial') {
    const [first, second] = order(c);
    if (id === 'rewrite' && !m.flags[`done.${first}`]) {
      m.text.order = second; say(c, `le06.v1.order-${second}`, { repeat: true });
      if (second === 'van') disembark(c, 'pascal');
      return;
    }
    if (id === 'hold') { m.flags.hold = true; halt(vehicle(c, second)); notice(c, 'Hold signalled from the pad. Nothing moves until you signal clear again.'); return; }
    if (id === 'signal' && m.flags[`done.${first}`] && !m.flags[`done.${second}`]) {
      m.flags.hold = false;
      const slot = driverOf(second), path = second === 'truck' ? TRUCK_IN : VAN_V0;
      if (m.flags[`go.${second}`]) { notice(c, `Clear signalled again. ${NAME[slot]} carries on.`); return; }
      const reason = why(c, second, path);
      if (reason) {
        if (second === 'truck' && /flatbed/.test(reason)) voice(c, 'dora', 'le06.v1.refuse');
        notice(c, `${NAME[slot]} stays put: ${reason}. Clear it and signal again.`);
        note(c, `${NAME[slot]} would not go: ${reason}.`);
        return;
      }
      m.flags[`go.${second}`] = true; m.flags[`ack.${second}`] = true;
      say(c, `le06.v1.ack-${slot}`);
    }
    return;
  }
  if (stage === 'tokens' && id === 'leave' && m.flags.tokenOne) {
    chapterEnd(c, summaryOne(c));
  }
}
function useTwo(c: LongCtx, id: string, stage: string): void {
  const m = c.run;
  if (stage === 'return' && id === 'willem') { say(c, 'le06.v2.premium'); m.flags.premium = true; note(c, "Willem wants Mara to demonstrate a 'premium lane' on her own layout, so he can put a price on it."); goto(c, 'board'); return; }
  if (stage === 'board') {
    if (id === 'hooks' && !m.flags.queue) { m.flags.queue = true; say(c, 'le06.v2.queue'); note(c, "Pascal's token one still opens the lane. Lenny's token three is crossed out: he didn't pay Willem this week."); }
    if (id === 'paid' && m.flags.queue && !m.flags.fee) { m.flags.fee = true; say(c, 'le06.v2.fee'); note(c, "Rhea admits she once paid Willem's cousin forty a month to keep the corner clear on double shifts."); goto(c, 'ride'); }
    return;
  }
  if (stage === 'ride' && id === 'ride' && !m.flags.rideSaid) { m.flags.rideSaid = true; voice(c, 'lenny', 'le06.v2.ride'); return; }
  if (stage === 'rework') {
    if (id === 'chalk' && !m.flags.chalkWW) { m.flags.chalkWW = true; notice(c, 'A new waiting bay chalked along the west wall, clear of the swing, the crossing and the stillage.'); }
    if (id === 'paint' && !m.flags.paintW1) { m.flags.paintW1 = true; notice(c, 'LOADING · PIKE painted across the stillage bay.'); }
    return;
  }
  if (stage === 'propose' || stage === 'consent') {
    if (id === 'rival' && !m.flags.rival) { m.flags.rival = true; voice(c, 'dora', 'le06.v2.rival'); return; }
    if (stage === 'propose' && ['shared', 'paid', 'exclusive'].includes(id)) {
      if (id === 'exclusive' && !m.flags.rival) return;
      m.text.plan = id; delete m.text.loser; say(c, `le06.v2.${id}`, { repeat: true });
      if (id !== 'exclusive') { note(c, `Proposed: ${PLAN_NAME[id as Plan]}.`); goto(c, 'consent'); }
      return;
    }
    if (stage === 'propose' && (id === 'lose-pascal' || id === 'lose-lenny') && plan(m) === 'exclusive') {
      m.text.loser = id === 'lose-pascal' ? 'pascal' : 'lenny';
      note(c, `Proposed: ${PLAN_NAME.exclusive}. ${NAME[m.text.loser]} would give up ${their(m.text.loser)} morning place.`);
      goto(c, 'consent');
      return;
    }
    if (stage === 'consent' && id === 'withdraw-plan' && DRIVERS.every(d => consent(m, d) !== 'yes')) {
      for (const d of DRIVERS) { delete m.text[`consent.${d}`]; delete m.flags[`comp.${d}`]; delete m.flags[`protest.${d}`]; delete m.flags[`revised.${d}`]; }
      delete m.text.plan; delete m.text.loser; notice(c, 'Proposal taken down. The board is open again.'); goto(c, 'propose');
      return;
    }
    if (stage !== 'consent') return;
    const p = plan(m);
    if (!p) return;
    const ask = id.startsWith('ask-') ? id.slice(4) : '';
    if (ask && (DRIVERS as readonly string[]).includes(ask) && !consent(m, ask) && able(c, ask)) { answer(c, ask, p); return; }
    if (id === 'alternate-pascal' && p === 'shared' && consent(m, 'pascal') === 'no') { m.flags['revised.pascal'] = true; m.text['consent.pascal'] = 'yes'; voice(c, 'pascal', 'le06.v2.pascal-alternate'); note(c, 'Pascal accepted first place on alternate days, in writing.'); return; }
    if (id === 'free-pascal' && p === 'paid' && consent(m, 'pascal') === 'no') { m.flags['revised.pascal'] = true; m.text['consent.pascal'] = 'yes'; voice(c, 'pascal', 'le06.v2.pascal-free'); note(c, 'Pascal took the free slot, last, and asked for his refusal of the rest to be written down.'); return; }
    const loser = m.text.loser ?? '';
    if (p === 'exclusive' && loser && consent(m, loser) === 'no') {
      if (id === 'compensate' && c.s.player.cash >= COMPENSATION) {
        decide(c, `comp-${loser}`, () => {
          c.s.player.cash -= COMPENSATION; m.flags[`comp.${loser}`] = true; m.text[`consent.${loser}`] = 'yes';
          const effects = c.record.long?.effects; const tag = `LE06:compensation:${loser}`;
          if (effects && !effects.includes(tag)) effects.push(tag);
          voice(c, loser, `le06.v2.comp-${loser}`);
          note(c, `Mara paid ${NAME[loser]} $${COMPENSATION} for the lost morning place. It changed the answer, not the loss.`);
        });
        return;
      }
      if (id === 'protest') { m.flags[`protest.${loser}`] = true; m.text[`consent.${loser}`] = 'yes'; voice(c, loser, `le06.v2.protest-${loser}`); note(c, `${NAME[loser]} signed after saying no first, and the no is written down.`); return; }
    }
    if (id === 'lock' && DRIVERS.every(d => consent(m, d) === 'yes' || !able(c, d) && !dead(c, d))) {
      decide(c, 'lock', () => {
        m.text.schedule = `${p}${loser ? `:${loser}` : ''}`;
        for (const d of DRIVERS) if (consent(m, d) !== 'yes') m.text[`consent.${d}`] = 'out';
        voice(c, 'rhea', 'le06.v2.lock');
        note(c, `Locked: ${PLAN_NAME[p]}.${DRIVERS.filter(d => m.flags[`protest.${d}`]).map(d => ` ${NAME[d]}'s refusal is on record.`).join('')}`);
        chapterEnd(c, summaryTwo(c));
      });
    }
  }
}
function answer(c: LongCtx, slot: string, p: Plan): void {
  const m = c.run, loser = m.text.loser ?? '';
  let yes = true, cue = '';
  if (slot === 'dora') cue = `le06.v2.dora-${p}`;
  else if (slot === 'lenny') { cue = p === 'exclusive' ? loser === 'lenny' ? 'le06.v2.lenny-lose' : 'le06.v2.lenny-keep' : `le06.v2.lenny-${p}`; yes = !(p === 'exclusive' && loser === 'lenny'); }
  else { cue = p === 'exclusive' ? loser === 'pascal' ? 'le06.v2.pascal-lose' : 'le06.v2.pascal-keep' : `le06.v2.pascal-${p}`; yes = p === 'exclusive' && loser !== 'pascal'; }
  m.text[`consent.${slot}`] = yes ? 'yes' : 'no';
  voice(c, slot, cue);
  note(c, `${NAME[slot]} ${yes ? 'accepted' : 'refused'} ${PLAN_NAME[p]}.`);
}
function useThree(c: LongCtx, id: string, stage: string): void {
  const m = c.run, [first] = order(c), affected = struck(m);
  if (stage === 'open' && id === 'signal') {
    const reason = why(c, first, first === 'truck' ? TRUCK_IN : VAN_WW);
    if (reason) { notice(c, `${NAME[driverOf(first)]} stays put: ${reason}. Clear it and signal again.`); return; }
    m.flags[`go.${first}`] = true;
    say(c, `le06.v1.ack-${driverOf(first)}`, { repeat: true });
    goto(c, 'first');
    return;
  }
  if (stage === 'resolve' && affected) {
    const res = m.text.resolution ?? '', flat = vehicle(c, 'flat');
    if (id === 'hold' && !res && still(flat)) {
      decide(c, 'hold', () => { m.text.resolution = 'hold'; m.flags.holdOn = true; say(c, 'le06.v3.choice-hold'); note(c, 'Mara signalled a hold from the pad with Willem stopped in the merge.'); });
      return;
    }
    if (id === 'revise' && res === 'hold' && !m.flags.revised && able(c, affected)) {
      decide(c, 'revised', () => { m.flags.revised = true; voice(c, affected, `le06.v3.consent-${affected}`); note(c, `${NAME[affected]} agreed a revised sequence: Willem clears first, then ${them(affected)}.`); });
      return;
    }
    if (id === 'fee' && !res && !m.flags.feeHeard) {
      m.flags.feeHeard = true; say(c, 'le06.v3.choice-fee');
      notice(c, `Willem's offer: $${FEE}, already paid by Lenny, event money, for ${NAME[affected]}'s slot: ${m.text.lostSlot ?? 'the second departure'}. Accept or refuse.`);
      return;
    }
    if ((id === 'fee-accept' || id === 'fee-refuse') && !res && m.flags.feeHeard && !m.flags.feeRefused) {
      if (id === 'fee-accept') decide(c, 'fee', () => { m.text.resolution = 'fee'; m.flags.feeAccepted = true; say(c, 'le06.v3.fee-accept'); note(c, `Mara accepted Willem's disclosed $${FEE} priority. ${NAME[affected]} decides what happens to ${their(affected)} slot.`); });
      else decide(c, 'fee-refused', () => { m.flags.feeRefused = true; say(c, 'le06.v3.fee-refuse'); note(c, "Mara refused Willem's paid priority. He stays in the merge until the lane is cleared another way."); });
      return;
    }
    if (id === 'tell' && res === 'fee' && !m.text.choice && able(c, affected)) {
      // The displaced driver chooses; nobody consents for them.
      const choice = affected === 'pascal' && (m.flags['protest.pascal'] || m.text.loser === 'pascal' && !m.flags['comp.pascal']) ? 'withdraw' : 'later';
      decide(c, 'choice', () => {
        m.text.choice = choice;
        if (choice === 'later') {
          m.flags.feeSettled = true;
          const effects = c.record.long?.effects, tag = `LE06:priority-fee:${affected}`;
          if (effects && !effects.includes(tag)) effects.push(tag);
        }
        voice(c, affected, `le06.v3.${choice === 'later' ? 'later' : 'withdraw'}-${affected}`);
        note(c, choice === 'later' ? `${NAME[affected]} took a later slot, and the $${FEE} went to ${them(affected)} inside the event account.` : `${NAME[affected]} withdrew from today rather than sell the slot. The $${FEE} stayed with Willem.`);
      });
      return;
    }
    if (id === 'rear' && (!res || m.flags.feeRefused && !res) && !m.flags.rearConsent && able(c, affected)) {
      decide(c, 'rear', () => {
        m.text.resolution = 'alternate'; m.flags.rearConsent = true;
        say(c, 'le06.v3.choice-alternate'); voice(c, affected, `le06.v3.rear-${affected}`);
        note(c, `${NAME[affected]} agreed to the longer rear approach, if Mara drives the first segment clear.`);
      });
      return;
    }
    return;
  }
  if (stage === 'name' && affected && (id === 'keep' || id === 'erase')) finish(c, id === 'keep' ? 'kept' : 'erased');
}
function finish(c: LongCtx, name: 'kept' | 'erased'): void {
  const m = c.run, p = plan(m) || 'shared';
  decide(c, 'name', () => {
    m.text.name = name;
    const effects = c.record.long?.effects, tag = p === 'shared' ? 'LE06:reservation' : p === 'paid' ? 'LE06:prepaid' : '';
    if (effects && tag && !effects.includes(tag)) effects.push(tag);
    unload(c);
    say(c, `le06.end.${KEY[p]}`);
    conclude(c, KEY[p], TOTAL[p], summaryThree(c));
  });
}

// ── Interruption ────────────────────────────────────────────────────────────
function policy(c: LongCtx): LongPolicy {
  const m = c.run;
  if (m.flags.threat) return 'withdraw';
  // A moving event vehicle finishes its movement, or stops, before anything pauses.
  if (RIDES.some(ride => { const v = vehicle(c, ride); return !!v && !still(v); })) return 'atomic';
  if (m.flags.willemGo && !m.flags.willemOut) return 'atomic';
  return 'suspend';
}
function warning(c: LongCtx): string {
  return 'If you leave, the trial stops: vehicles go back to their bays, the unfinished work is named on the board, and nobody is paid.';
}
function withdraw(c: LongCtx): void {
  const m = c.run;
  unload(c);
  for (const ride of RIDES) halt(vehicle(c, ride));
  say(c, 'le06.end.trial_withdrawn');
  const p = plan(m), pending = m.episode === 2 ? order(c).filter(r => !m.flags[`done.${r}`]).map(r => LABEL[r]) : [];
  conclude(c, 'trial_withdrawn', 0, `Mara stopped during chapter ${m.episode + 1}. ${standing(c)}${pending.length ? ` Unsettled: ${list(pending)}.` : ''}${p && m.episode === 2 && m.flags.intrusion ? ` Willem's cut-in was never resolved.` : ''} The vehicles went back to their bays and nobody was paid.${accountable(c)}`.replace(/\s+/g, ' ').trim());
}

// ── Summaries (each also becomes a recap line, so they stay inside 300 characters) ──
function summaryOne(c: LongCtx): string {
  const m = c.run, first = m.text.order === 'van' ? 'van' : 'truck';
  return `Mara moved Lenny's flatbed into the ${m.text.bay === 'w2' ? 'second' : 'east'} waiting bay, drove ${LABEL[first]} through first, and the other followed on a clear signal. Willem now watches the bays with numbered tokens; Pascal kept token one.`;
}
function summaryTwo(c: LongCtx): string {
  const m = c.run, p = plan(m) || 'shared', loser = m.text.loser;
  const dissent = DRIVERS.filter(d => m.flags[`protest.${d}`] || m.flags[`revised.${d}`]).map(d => NAME[d]);
  return `Locked: ${PLAN_NAME[p]}${loser ? `, with ${NAME[loser]} giving up the morning place${m.flags[`comp.${loser}`] ? ` for $${COMPENSATION}` : ''}` : ''}. The stillage bay is Lenny's loading position again.${dissent.length ? ` ${list(dissent)} first said no.` : ''} Rhea admitted paying for the corner before.`;
}
function summaryThree(c: LongCtx): string {
  const m = c.run, p = plan(m) || 'shared', a = struck(m), res = m.text.resolution;
  const how = res === 'hold' ? 'Mara held the lane and agreed a revised sequence' : res === 'fee' ? `Mara accepted Willem's disclosed $${FEE}` : res === 'alternate' ? 'Mara drove the rear approach clear first' : res === 'wreck' ? 'the flatbed was wrecked in the merge and towed' : 'The lane cleared';
  const fate_ = a ? m.text.choice === 'withdraw' ? `${NAME[a]} withdrew rather than sell the slot` : `${NAME[a]} still made the delivery` : '';
  const cut = m.flags.wreckEarly || !m.flags.intrusion ? "Lenny's flatbed was wrecked before Willem could cut in, and towed" : `Willem cut in out of turn; ${how}`;
  return `${c.meta.outcomes[KEY[p]].summary.split('.')[0]}. ${cut}. ${fate_}${a ? `, and ${m.text.name === 'kept' ? `${their(a)} name stays on the board` : `${their(a)} name was wiped off the board`}` : ''}.`.slice(0, 299);
}

// ── Free roam ───────────────────────────────────────────────────────────────
/** Between chapters nothing of the trial is left standing in the forecourt. Afterwards one familiar vehicle keeps its place. */
function world(s: GameState, _w: WorldDefinition, h: RareDirectorHooks, record: RareRecord | undefined): void {
  const owned = s.rare.active?.id === ID || !!record?.long?.suspended;
  if (owned) return;
  const me = rarePlayer(s), prefix = `rare-${ID.toLowerCase()}-`;
  const ending = record?.completed ? record.long?.ending ?? '' : '';
  const keep = ending === 'shared_rota' ? { id: slotId(ID, 'van'), ride: 'van' as Ride, at: WW } : ending === 'exclusive_contract' ? { id: slotId(ID, 'truck'), ride: 'truck' as Ride, at: DOCK } : null;
  for (const v of [...s.vehicles]) {
    if (!v.id.startsWith(prefix) || keep && v.id === keep.id) continue;
    if (gap(v, me) > 70) s.vehicles = s.vehicles.filter(o => o !== v);
  }
  for (const p of [...s.peds]) if (p.id.startsWith(prefix) && gap(p, me) > 70) s.peds = s.peds.filter(o => o !== p);
  if (!keep) return;
  const there = s.vehicles.find(v => v.id === keep.id);
  if (there || gap(me, keep.at) < 60 || s.vehicles.some(v => gap(v, keep.at) < 5)) return;
  const made = h.spawnVehicle(keep.id, MODEL[keep.ride], keep.at, keep.at.h);
  if (made) dress(made, keep.ride);
}

// ── Presentation ────────────────────────────────────────────────────────────
function boardVariant(m: Memory, ep: number, stage: string, ending: string): [string, string] {
  if (ending === 'shared_rota') return ['rota', 'Handwritten rota · alternate mornings, everybody waits a turn'];
  if (ending === 'paid_access') return ['printed', 'Printed times · Eames Access priority, prices shown'];
  if (ending === 'exclusive_contract') return ['contract', 'Mornings: HARLAN COLD STORE · contract'];
  if (ending === 'lane_closed') return ['closed', "LANE CLOSED · in Rhea's hand, with the date"];
  if (ending === 'trial_withdrawn') return ['grey', 'A grey board, wiped too often'];
  if (ep === 2 && stage !== 'open' && stage !== 'first' && m.flags.intrusion) return ['actual', 'Scheduled and actual order, side by side'];
  if (ep === 2) return [plan(m) === 'paid' ? 'printed' : plan(m) === 'exclusive' ? 'contract' : 'rota', 'The agreed order for this morning'];
  if (ep === 1 && (m.flags.chalkWW || ['propose', 'consent', 'lock'].includes(stage))) return ['redrawn', 'Redrawn bays · LOADING · PIKE and a new waiting bay'];
  if (ep === 1 || m.flags.tokens) return ['tokens', 'Numbered tokens on hooks · 1 2 3, number three crossed out'];
  if (m.text.order) return ['order', m.text.order === 'van' ? '1 · van to the tile door   2 · truck to the dock' : '1 · truck to the dock   2 · van to the tile door'];
  return ['grey', 'A grey board, wiped too often'];
}
function scene(v: LongViewCtx): LongScene {
  const run = v.run, record = v.record, m: Memory = run ?? record ?? { text: {}, flags: {}, values: {} }, ep = v.episode;
  const props: RarePropView[] = [], actors: RareCastView[] = [], targets: RareTarget[] = [];
  const completed = !run && !!record?.completed, ending = completed ? record?.long?.terminal || record?.long?.ending || '' : '';
  const started = !!run || (record?.episode ?? 0) > 0 || completed;
  const stage = run ? v.chapter.stages[run.stage] ?? '' : '';
  const T = (id: string, label: string, at: Vec2, r = 1.6, inVehicle = false): void => { targets.push(target(id, label, at, r, inVehicle)); };
  const view = (slot: string, at: Vec2, extra: Partial<RareCastView> = {}): void => { const a = cast(v, slot, at, extra); if (a) actors.push(a); };
  const bay = (id: string, label: string, at: Pose, variant: string) => props.push(prop(id, 'lane-bay', label, at, { heading: at.h, variant }));

  // The forecourt's fixed furniture: the board, Joy's crossing and hatch, and the stillage.
  const [variant, label] = boardVariant(m, ep, stage, ending);
  props.push(prop('board', 'dispatch-board', `Dispatch board · ${label}`, BOARD, { heading: S, variant }));
  props.push(prop('crossing', 'lane-crossing', "Joy's crossing · keep clear", P(HATCH.x, (CROSS.z0 + CROSS.z1) / 2), { heading: N }));
  props.push(prop('hatch', 'food-window', 'Canteen hatch', P(HATCH.x, -342.95), { heading: S }));
  props.push(prop('stillage', 'steel-stillage', 'Steel stillage · Pike Steel', STILLAGE, { heading: S, variant: completed || ep > 1 || m.flags.loaded ? 'part' : 'full' }));
  const redrawn = ep > 1 || completed && ep >= 1 || !!m.flags.chalkWW;
  bay('w1', redrawn || m.flags.paintW1 ? 'LOADING · PIKE' : 'Chalked waiting bay', W1, redrawn || m.flags.paintW1 ? 'loading' : 'wait');
  if (!redrawn && !completed) bay('w2', 'Chalked waiting bay', W2, 'wait');
  if (redrawn || m.flags.chalkWW) bay('ww', 'Waiting bay · west wall', WW, ending === 'shared_rota' ? 'shared' : 'wait');
  bay('door', 'Tile door', DOOR, 'door');
  bay('dock', 'Dock 2 · Harlan Cold Store', DOCK, ending === 'exclusive_contract' ? 'kept' : 'dock');

  if (completed) {
    const loser = m.text.loser ?? '';
    if (ending === 'paid_access') props.push(prop('booth', 'lost-counter', 'Eames Access · priority bookings, prices shown', P(334.0, -338.4), { heading: E }));
    if (ending === 'exclusive_contract' && loser) bay('outline', `An unused chalk outline · ${NAME[loser]}'s old place`, loser === 'pascal' ? DOOR : W1, 'outline');
    if (ending === 'shared_rota' || ending === 'paid_access') bay('reserved', ending === 'paid_access' ? "Prepaid · MARA" : "Reserved once · MARA", FAR, 'reserved');
    view('rhea', RHEA_AT, { heading: S });
    if (ending === 'shared_rota') { view('pascal', P(WW.x + 2.2, WW.z - 2.4), { heading: S }); view('lenny', P(STILLAGE.x - 2.4, STILLAGE.z + 1.2), { heading: S, pose: 'working' }); }
    if (ending === 'paid_access') { view('willem', P(333.0, -338.4), { heading: E }); view('dora', DORA_K, { heading: E }); }
    if (ending === 'exclusive_contract') {
      view('dora', P(DOCK.x - 2.6, DOCK.z + 4.6), { heading: S });
      if (loser) view(loser, P(FAR.x - 2.1, FAR.z + .8), { heading: E, pose: 'working' });
    }
    view('joy', HATCH, { heading: S });
    return { phase: v.meta.outcomes[ending]?.title ?? v.def.title, progress: 1, props, actors, targets };
  }
  if (!started || !run) {
    view('rhea', RHEA_AT, { heading: S }); view('joy', HATCH, { heading: S });
    if (ep === 0) { view('dora', DORA_K, { heading: E }); view('pascal', PASCAL_V0, { heading: W }); }
    else { view('willem', BOOTH, { heading: S, pose: 'sitting' }); view('pascal', P(WW.x, WW.z - 2.2), { heading: S }); }
    return { phase: v.paused ? 'Paused' : v.chapter.invitation, progress: (record?.episode ?? 0) / 3, props, actors, targets };
  }

  const c = { ...v, run } as unknown as LongCtx, me = rarePlayer(v.s), onFoot = !v.s.player.vehicleId;
  for (const slot of CAST) { const a = who(c, slot); if (a && !riding(a)) view(slot, a, {}); }
  // Loads that ride on the vehicles.
  const flat = vehicle(c, 'flat');
  // The bed sits behind the cab: about a metre aft of the flatbed's centre.
  if (flat && (ep === 1 && m.flags.loaded || ep === 2)) props.push(prop('rebar', 'rebar', ep === 2 ? 'Rebar, half-strapped' : 'Rebar bundles, strapped', P(flat.x - Math.sin(flat.heading) * .95, flat.z + Math.cos(flat.heading) * .95), { heading: flat.heading, y: 1.2, variant: ep === 2 ? 'part' : 'full' }));
  if (ep === 0 && m.flags.unloaded || ep === 2 && (m.values.unload ?? 0) > 6) props.push(prop('tiles', 'tile-boxes', "Pascal's tiles, at the tile door", TILES, { heading: E }));
  if (m.flags.threat) {
    const calm = who(c, 'rhea') ?? who(c, 'pascal');
    if (calm) T('calm', 'Put the weapon away', calm, 3);
    return { phase: 'A weapon is out. Every wheel has stopped and people have stepped back.', progress: run.progress, props, actors, targets, pressure: 'Holster, then talk to them.' };
  }
  if (v.s.wanted.phase !== 'clear') return { phase: 'Police on the street. Everything parks; nothing departs until they have gone.', progress: run.progress, props, actors, targets };
  const atPad = onFoot && gap(me, PAD) < 2.6;
  const person_ = (slot: string): NpcState | undefined => { const a = who(c, slot); return a && a.health > 0 ? a : undefined; };
  const at = (slot: string, fallback: Vec2): Vec2 => { const a = person_(slot); if (!a) return fallback; if (!riding(a)) return a; const holder = v.s.vehicles.find(x => x.id === a.vehicleId); return holder ?? fallback; };
  let phase = v.chapter.directions, pressure: string | undefined;

  if (ep === 0) {
    const [first, second] = order(c);
    if (stage === 'approaches') {
      phase = 'Walk both approaches with Rhea: the trucks come along the west kerb, the vans come down the east side of the court.';
      if (!m.flags.walkW && onFoot) T('walk-w', 'Walk the west approach with Rhea', AP_W, 2.4);
      if (!m.flags.walkE && onFoot) T('walk-e', 'Walk the east approach with Rhea', AP_E, 2.4);
      for (const [i, p] of [TRUCK_IN[1], TRUCK_IN[2], TRUCK_IN[3]].entries()) props.push(prop(`arc${i}`, 'route-paint', 'Chalked swing', p, { heading: Math.atan2(TRUCK_IN[i + 2].x - p.x, p.z - TRUCK_IN[i + 2].z) }));
    } else if (stage === 'footprints') {
      phase = "Look at the truck's real turning room, and ask Pascal where his load has to end.";
      for (const [i, p] of [TRUCK_IN[1], TRUCK_IN[2], TRUCK_IN[3], TRUCK_IN[4]].entries()) props.push(prop(`arc${i}`, 'route-paint', 'Chalked swing', p, { heading: Math.atan2(TRUCK_IN[i + 2].x - p.x, p.z - TRUCK_IN[i + 2].z) }));
      if (!m.flags.turnSeen && onFoot) T('turn', "Walk the truck's swing with Dora", TURN_AT, 2.2);
      if (!m.flags.loadAsked && onFoot) T('load', 'Ask Pascal where his load ends', at('pascal', V0), 3.2);
    } else if (stage === 'clear') {
      phase = "Lenny's flatbed is parked across the court mouth. Rhea has the keys: move it into one of the chalked waiting bays.";
      pressure = 'Either chalked bay will take it. Think about the truck.';
    } else if (stage === 'order') {
      phase = 'Choose a two-step order on the dispatch board. You drive the first vehicle; the second follows on your signal.';
      if (onFoot) { T('order-van', "Order: Pascal's van first, then Dora's truck", BOARD, 2.2); T('order-truck', "Order: Dora's truck first, then Pascal's van", P(BOARD.x + .9, BOARD.z + .3), 2.2); }
    } else if (stage === 'trial') {
      if (!m.flags[`done.${first}`]) {
        phase = first === 'van' ? "Drive Pascal's van to the tile door and stop it square in the bay." : "Drive Dora's truck round the long swing and stop it square on the dock.";
        if (onFoot && gap(me, BOARD) < 3) T('rewrite', 'Rewrite the order the other way round', BOARD, 2.2);
      } else if (!m.flags[`done.${second}`]) {
        const rolling = !!m.flags[`go.${second}`];
        phase = rolling ? m.flags.hold ? `Held. ${NAME[driverOf(second)]} is waiting on your signal.` : `${NAME[driverOf(second)]} is bringing ${LABEL[second]} through. Keep the route and the crossing clear.`
          : `From the pad, signal ${NAME[driverOf(second)]} that the route is clear.`;
        if (atPad && (!rolling || m.flags.hold)) T('signal', `Signal ${NAME[driverOf(second)]}: route clear`, PAD, 2.6);
        if (atPad && rolling && !m.flags.hold) T('hold', 'Signal a hold', PAD, 2.6);
      } else phase = 'Pascal is carrying his tiles in through the door.';
      props.push(prop('pad', 'lane-bay', 'Dispatch pad', PAD, { heading: S, variant: 'pad' }));
    } else if (stage === 'loop') {
      const leg = m.values.leg ?? 0;
      phase = leg <= 1 ? "Drive Pascal's van out of the Exchange with him aboard: getting out is part of access." : leg === 2 ? 'Union Garage: pull up by the door and let Pascal drop the adhesive.' : leg === 3 ? 'Pascal is carrying the adhesive in.' : 'Back to the Exchange with Pascal.';
      if (leg === 2) props.push(prop('drop', 'lane-bay', 'Union Garage · drop', GARAGE, { heading: GARAGE.h, variant: 'door' }));
    } else if (stage === 'tokens') {
      phase = m.flags.tokenOne ? 'Willem has the bays and the tokens. Let Rhea go and eat.' : 'Willem Eames has turned up at the board.';
      if (m.flags.tokenOne && onFoot) T('leave', 'Let Rhea go and eat', BOARD, 2.8);
    }
  } else if (ep === 1) {
    if (stage === 'return') { phase = 'Willem wants a word about your layout.'; if (onFoot) T('willem', 'Hear Willem out', at('willem', BOOTH), 3); }
    else if (stage === 'board') {
      phase = 'Compare the tokens on the board with who is actually waiting where.';
      if (!m.flags.queue && onFoot) T('hooks', 'Compare the tokens with the yard', BOARD, 2.4);
      if (m.flags.queue && !m.flags.fee && onFoot) T('paid', 'Ask Rhea who has been paid', at('rhea', RHEA_AT), 3);
    } else if (stage === 'ride') {
      phase = m.flags.rideSaid ? "Drive Lenny's flatbed in to his spot by the steel stillage, with Lenny aboard." : "Lenny's trip has been delayed every morning this week. Ride it with him.";
      if (!m.flags.rideSaid && onFoot) T('ride', 'Ride in with Lenny', at('lenny', LENNY_W2), 3);
    } else if (stage === 'rework') {
      phase = 'Rework the layout: chalk a new waiting bay, paint the stillage bay for loading, move the van into the new bay, and let Lenny load.';
      if (!m.flags.chalkWW && onFoot) T('chalk', 'Chalk a waiting bay along the west wall', CHALK_WW, 2.4);
      if (!m.flags.paintW1 && onFoot) T('paint', 'Paint LOADING · PIKE on the stillage bay', PAINT_W1, 2.4);
    } else if (stage === 'propose' || stage === 'consent') {
      const p = plan(m), loser = m.text.loser ?? '';
      if (!m.flags.rival && onFoot) T('rival', "Hear Harlan's offer from Dora", at('dora', DORA_K), 3);
      if (stage === 'propose') {
        phase = p === 'exclusive' ? "Harlan's contract costs one crew its morning place. Say which, on the board." : 'Put one arrangement on the board, with its costs written out.';
        if (onFoot && gap(me, BOARD) < 4) {
          if (p === 'exclusive') { T('lose-pascal', 'Pascal gives up his morning place', BOARD, 2.4); T('lose-lenny', 'Lenny gives up his morning place', P(BOARD.x + .8, BOARD.z + .3), 2.4); }
          else { T('shared', 'Propose a shared rota', BOARD, 2.4); T('paid', "Propose Willem's priority, prices shown", P(BOARD.x + .6, BOARD.z + .3), 2.4); if (m.flags.rival) T('exclusive', "Propose Harlan's morning contract", P(BOARD.x + 1.2, BOARD.z + .5), 2.4); }
        }
      } else if (p) {
        const waiting = DRIVERS.filter(d => consent(m, d) !== 'yes');
        phase = waiting.length ? `Put ${PLAN_NAME[p]} to every driver. Waiting on: ${waiting.map(d => NAME[d]).join(', ')}.` : 'Everybody has answered. Lock it on the board.';
        for (const d of DRIVERS) if (!consent(m, d) && able(c, d) && onFoot) T(`ask-${d}`, `Put it to ${NAME[d]}`, at(d, BOARD), 3);
        if (consent(m, 'pascal') === 'no' && p === 'shared' && onFoot) T('alternate-pascal', 'Offer Pascal first place on alternate days', at('pascal', BOARD), 3);
        if (consent(m, 'pascal') === 'no' && p === 'paid' && onFoot) T('free-pascal', 'Offer Pascal the free slot, last', at('pascal', BOARD), 3);
        if (p === 'exclusive' && loser && consent(m, loser) === 'no' && onFoot) {
          // Two answers beside the same driver: the nearer one is the one taken, so they stand apart like the board's own pairs.
          const by = at(loser, BOARD);
          if (v.s.player.cash >= COMPENSATION) T('compensate', `Offer ${NAME[loser]} $${COMPENSATION} for the lost place · you have $${Math.floor(v.s.player.cash)}`, by, 3);
          T('protest', `Hold ${NAME[loser]} to it, with the refusal written down`, P(by.x + .9, by.z + .3), 3);
        }
        if (onFoot && gap(me, BOARD) < 4 && DRIVERS.every(d => consent(m, d) !== 'yes')) T('withdraw-plan', 'Take the proposal down', P(BOARD.x - .6, BOARD.z + .3), 2.4);
        if (onFoot && !waiting.length) T('lock', 'Lock the arrangement', BOARD, 2.6);
      }
    }
  } else {
    const [first, second] = order(c), a = struck(m), res = m.text.resolution ?? '';
    props.push(prop('pad', 'lane-bay', 'Dispatch pad', PAD, { heading: S, variant: 'pad' }));
    if (stage === 'open') { phase = `From the pad, send the first departure: ${LABEL[first]}.`; if (atPad) T('signal', `Signal ${NAME[driverOf(first)]}: route clear`, PAD, 2.6); }
    else if (stage === 'first') phase = `${NAME[driverOf(first)]} is bringing ${LABEL[first]} through.`;
    else if (stage === 'merge') phase = `Willem is pulling Lenny's flatbed out of the stillage bay, ahead of ${NAME[driverOf(second)]}.`;
    else if (stage === 'resolve' && a) {
      const lost = Math.floor((m.values.lost ?? 0) / 60), ride = RIDE[a], mine = vehicle(c, ride);
      pressure = `${NAME[a]} has lost ${lost < 1 ? 'under a minute' : `${lost} minute${lost > 1 ? 's' : ''}`} of working time.`;
      const flatHere = vehicle(c, 'flat');
      if (!res) {
        phase = `Willem sits in the merge out of turn. Hold and replan from the pad, hear his paid offer, or take ${NAME[a]} round the rear approach.`;
        if (atPad && still(flatHere)) T('hold', 'Signal a hold', PAD, 2.6);
        if (!m.flags.feeHeard && onFoot && flatHere) T('fee', 'Ask Willem what he is charging', P(flatHere.x - 1.4, flatHere.z - 2.4), 3.2);
        if (m.flags.feeHeard && !m.flags.feeRefused && onFoot && flatHere) { T('fee-accept', `Accept the paid priority · $${FEE}, event money, to ${NAME[a]}`, P(flatHere.x - 1.4, flatHere.z - 2.4), 3.2); T('fee-refuse', 'Refuse the paid priority', P(flatHere.x + .2, flatHere.z - 2.4), 3.2); }
        if (able(c, a) && onFoot && mine) T('rear', `Ask ${NAME[a]} about the rear approach`, mine, 3.4);
      } else if (res === 'hold') {
        phase = !m.flags.revised ? `Held. Ask ${NAME[a]} to agree a revised sequence: Willem out first, then ${them(a)}.` : !m.flags.willemOut ? 'Agreed. Make sure nothing stands in Willem\'s way out through the west mouth.' : `${NAME[a]} is taking the slot back.`;
        if (!m.flags.revised && able(c, a) && onFoot && mine) T('revise', `Ask ${NAME[a]} to agree the revised sequence`, mine, 3.4);
      } else if (res === 'wreck') {
        phase = !m.flags.towed ? 'The wrecked flatbed blocks the merge. The yard will tow it once you step well away.' : `${NAME[a]} is taking the slot back.`;
      } else if (res === 'fee') {
        phase = !m.text.choice ? `Tell ${NAME[a]} about the fifty. ${they(a)[0].toUpperCase()}${they(a).slice(1)} chooses: a later slot, or out.` : !m.flags.willemOut ? 'Make sure nothing stands in Willem\'s way out through the west mouth.' : m.text.choice === 'later' ? `${NAME[a]} is taking the later slot.` : `${NAME[a]} has withdrawn for today.`;
        if (!m.text.choice && able(c, a) && onFoot && mine) T('tell', `Tell ${NAME[a]} about the fifty`, mine, 3.4);
      } else {
        phase = !m.flags.handback ? `Drive ${LABEL[ride]} round the rear approach, clear of the flatbed, and stop at the chalk mark.` : `${NAME[a]} has the wheel back and is finishing the approach.`;
        if (!m.flags.handback) props.push(prop('mark', 'lane-bay', 'Stop clear here', Q[a], { heading: Q[a].h, variant: 'mark' }));
      }
      if (m.flags.corridorSaid && !m.flags.willemGo && !m.flags.willemOut) props.push(prop('kerbmark', 'lane-bay', 'Waiting spot · clear of the west mouth', KERB, { heading: KERB.h, variant: 'mark' }));
      if (m.flags.willemGo && !m.flags.willemOut) phase = 'Willem is taking the flatbed out through the west mouth.';
    } else if (stage === 'name' && a) {
      phase = `${NAME[a]} waits by the board. Keep ${their(a)} name on it, or wipe it off.`;
      if (onFoot && gap(me, BOARD) < 4) { T('keep', `Keep ${NAME[a]}'s name on the board`, BOARD, 2.6); T('erase', `Wipe ${NAME[a]}'s name off the board`, P(BOARD.x + .8, BOARD.z + .3), 2.6); }
    }
  }
  return { phase, progress: run.progress, props, actors, targets, pressure };
}

registerLong(ID, { setup, step, use, scene, policy, warning, withdraw, world, cast: () => CAST });
