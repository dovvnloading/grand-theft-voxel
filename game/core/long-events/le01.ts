import { registerLong, type LongScene, type LongViewCtx } from './registry';
import {
  alight, board, car, cast, chapterEnd, conclude, dead, decide, drive, face, gap, goto, note, notice, person, prop,
  rarePlayer, riding, say, slotId, stageName, stopped, target, vehicle, walk, who, type LongCtx,
} from './kit';
import { createVehicleDamage } from '../vehicle-damage';
import type { RareCastView, RareDirectorHooks, RarePropView, RareRecord, RareTarget } from '../../rare-types';
import type { GameState, NpcState, Vec2, VehicleState, WorldDefinition } from '../types';

/**
 * LE01 — The Funeral Tax. Three ribboned cars at Brine Ship Repair, a rehearsal round the block, an obligation the
 * family renegotiates in the open, and a slow procession to a meal at the water's edge at South Ferry.
 * Facts: seen.<photo|route|chair>, order (workmates|sponsor), maud (sedan|back), coatRide (front|jonah), frontRefused,
 * bayed.<slot>, lost.<slot>, replaced, awaitingLoaner, leadTwice, cab.<person>, reached, leg.<slot>, rolling.<slot>,
 * deliverySent, deliveryPassed, rehearsed, route (water|straight), ackRead, signed, ack2, heard.<garin|lenora>,
 * folded, sedanOut, smaller, plan (quiet|independent|sponsored), revised.<who>.<plan>, consent.<lenora|jonah>,
 * contribution, terms, card, photo (stand|hands|lead|lenora|table), chair (yard|hands|estate|lead|table|lost),
 * coat (chair|jonah|front|table|rail), coatSmoke, hands, chairSpot (middle|end), accounted.<bay>, arrived, released,
 * x/z/h/vhp/dmg.<slot>.
 */
const ID = 'LE01';
type Slot = 'lead' | 'sedan' | 'estate';
type Follower = 'sedan' | 'estate';
type Memory = { text: Record<string, string>; flags: Record<string, boolean>; values: Record<string, number> };
type Run = Memory & { episode: number };
interface Pose extends Vec2 { h: number }
const P = (x: number, z: number): Vec2 => ({ x, z });
const Q = (x: number, z: number, h: number): Pose => ({ x, z, h });
const WEST = -Math.PI / 2, EAST = Math.PI / 2, SOUTH = Math.PI;
const CAST = ['lenora', 'jonah', 'garin', 'wren', 'maud'] as const;
type Person = typeof CAST[number];
const RIDERS = ['lenora', 'maud', 'jonah'] as const;
type Rider = typeof RIDERS[number];
const SLOTS: readonly Slot[] = ['lead', 'sedan', 'estate'];
const FOLLOWERS: readonly Follower[] = ['sedan', 'estate'];
const MODEL: Record<Slot, string> = { lead: 'harbor-diplomat', sedan: 'alder-executive', estate: 'harbor-longroof' };
const CAR: Record<Slot, string> = { lead: 'the photograph car', sedan: "Garin's sedan", estate: "Wren's estate" };
const DRIVER: Record<Follower, Person> = { sedan: 'garin', estate: 'wren' };
const NAME: Record<Person, string> = { lenora: 'Lenora', jonah: 'Jonah', garin: 'Garin', wren: 'Wren', maud: 'Maud' };

// Kerb bays sit where the city parks its own cars: clear of the lane, a car length apart, facing the traffic.
const BAYS: Record<string, readonly Pose[]> = {
  home: [Q(431, 73.4, WEST), Q(437.5, 73.4, WEST), Q(444, 73.4, WEST)],
  // The rehearsed regroup bay on the back avenue. On the long route it is the first regroup again.
  back: [Q(436, 6.6, EAST), Q(429.5, 6.6, EAST), Q(423, 6.6, EAST)],
  r1: [Q(200, 73.4, WEST), Q(206.5, 73.4, WEST), Q(213, 73.4, WEST)],
  r2: [Q(-120, 73.4, WEST), Q(-113.5, 73.4, WEST), Q(-107, 73.4, WEST)],
  // South Ferry: down the quay road to the water's edge, kerbside.
  ferry: [Q(-326.6, 106, SOUTH), Q(-326.6, 99.5, SOUTH), Q(-326.6, 93, SOUTH)],
};
const BAY_LABEL: Record<string, string> = {
  home: 'the yard bays', back: 'the rehearsed regroup bay', r1: 'the first regroup bay', r2: 'the second regroup bay', ferry: 'the quay road at South Ferry',
};
/** Pavement a short walk from each bay, where somebody who fell behind is staged out of sight to walk in. */
const WALK_IN: Record<string, Vec2> = { home: P(462, 70), back: P(462, 10), r1: P(232, 70), r2: P(-88, 70), ferry: P(-345, 70) };
// Street paths between bays, lane centre to lane centre, with corners drawn at a walking-pace turning circle.
const AROUND = [P(452, 3), P(468, 3), P(472, 3), P(474.5, 3.7), P(476.3, 5.5), P(477, 8), P(477, 40), P(477, 68), P(477, 72), P(476.3, 74.5), P(474.5, 76.3), P(472, 77), P(460, 77)];
const STREET: Record<string, readonly Vec2[]> = {
  'home>back': [P(420, 77), P(412, 77), P(408, 77), P(405.5, 76.3), P(403.7, 74.5), P(403, 72), P(403, 64), P(403, 40), P(403, 14), P(403.2, 8.5), P(403.7, 5.5), P(405.5, 3.7), P(408.5, 3)],
  'back>home': AROUND,
  'home>r1': [P(400, 77), P(320, 77), P(250, 77)],
  'back>r2': [...AROUND, P(400, 77), P(300, 77), P(200, 77), P(100, 77), P(0, 77), P(-80, 77)],
  'r1>r2': [P(160, 77), P(80, 77), P(0, 77), P(-80, 77)],
  'r2>ferry': [P(-160, 77), P(-240, 77), P(-300, 77), P(-311, 77), P(-315.8, 77.6), P(-319.7, 79.4), P(-322.2, 82.4), P(-323, 86)],
};
const PACE: Record<string, number> = { rehearsal: 5.5, water: 5, straight: 6.5 };
const YARD: Record<Follower, Pose> = { sedan: Q(450, 50, SOUTH), estate: Q(430, 50, SOUTH) };
// The forecourt frontage: everything the family brought stands between the working cars.
const PHOTO = P(434.5, 66.2), CHAIR = P(439.5, 65.8), BOARD = P(444.6, 65.2), STACK = P(455.2, 64.6), BANNER = P(463.9, 63.9);
const SPOT: Record<Person, Vec2> = { lenora: P(436.8, 68.6), jonah: P(441.8, 68.2), garin: P(446.2, 66.8), wren: P(425.8, 66.5), maud: P(424, 68.6) };
const GATE = P(452.6, 69.6);
// The meal: one long table at the quay edge, every chair facing the water.
const TABLE = P(-343, 110.5), GAP_OUT = P(-329.4, 108.3), CAB_DROP = P(-385, 109.6), RAIL = P(-348.3, 111.2);
const SEAT_X0 = -346.6, SEAT_DX = 1.2, SEAT_Z = 109.3;
const DELIVERY_FROM = Q(290, 3, EAST), DELIVERY_TO = P(556, 3);
const TOTAL: Record<string, number> = { quiet: 300, independent: 260, sponsored: 420 };
const KEY: Record<string, string> = { quiet: 'quiet_settlement', independent: 'independent_procession', sponsored: 'sponsored_procession' };
const CONTRIBUTION = 60;

const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const round = (n: number, k = 100): number => Math.round(n * k) / k;
const fwd = (h: number): Vec2 => ({ x: Math.sin(h), z: -Math.cos(h) });
const lft = (h: number): Vec2 => ({ x: -Math.cos(h), z: -Math.sin(h) });
const along = (p: Pose, ahead: number, side = 0): Vec2 => {
  const f = fwd(p.h), l = lft(p.h);
  return P(p.x + f.x * ahead + l.x * side, p.z + f.z * ahead + l.z * side);
};
/** The pavement beside a car's kerb-side doors. */
const kerb = (ride: VehicleState, d = 2.1, ahead = 0): Vec2 => along(Q(ride.x, ride.z, ride.heading), ahead, -d);
const list = (names: string[]): string => !names.length ? 'nobody' : names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const lost = (m: Memory, slot: Slot): boolean => !!m.flags[`lost.${slot}`];
const plan = (m: Memory): string => m.text.plan ?? '';
const halt = (ride: VehicleState): void => { ride.vx = 0; ride.vz = 0; ride.speed = 0; };
/** The procession, front to back: the photograph first, then the followers the family agreed to. */
function order(m: Memory): Slot[] {
  const followers: Slot[] = plan(m) === 'independent' ? ['estate'] : m.text.order === 'sponsor' ? ['sedan', 'estate'] : ['estate', 'sedan'];
  return ['lead', ...followers];
}
/** The bays the followers run this chapter, in order. */
const sequence = (m: Memory, episode: number): string[] =>
  episode === 0 ? ['back', 'home'] : m.text.route === 'straight' ? ['r1', 'r2', 'ferry'] : ['back', 'r2', 'ferry'];
function inBay(ride: VehicleState, bay: Pose, slack = 0): boolean {
  const f = fwd(bay.h), l = lft(bay.h), dx = ride.x - bay.x, dz = ride.z - bay.z;
  return Math.abs(dx * f.x + dz * f.z) <= 1.8 + slack && Math.abs(dx * l.x + dz * l.z) <= 1.1 + slack
    && Math.abs(turn(ride.heading - bay.h)) <= .45 + slack;
}
const into = (bay: Pose): Vec2[] => [along(bay, -11, 3.6), along(bay, -5.5, 1.8), along(bay, -1.6), P(bay.x, bay.z)];
const out = (bay: Pose): Vec2[] => [along(bay, 5, 1.8), along(bay, 10, 3.6)];
/** One car's path from its slot in one bay to the same slot in the next. */
function legPath(from: string, to: string, slot: number): Vec2[] {
  const a = BAYS[from][slot], b = BAYS[to][slot], head = out(a), tail = into(b), street = [...(STREET[`${from}>${to}`] ?? [])];
  const fa = fwd(a.h), fb = fwd(b.h), o = head[1], e = tail[0];
  while (street.length && (street[0].x - o.x) * fa.x + (street[0].z - o.z) * fa.z <= 1) street.shift();
  while (street.length && (street.at(-1)!.x - e.x) * fb.x + (street.at(-1)!.z - e.z) * fb.z >= -1) street.pop();
  return [...head, ...street, ...tail];
}
/** Seats at the table, west to east. Lenora decides where his chair goes; everyone else sits around it. */
function seating(m: Memory): string[] {
  const people = m.text.chairSpot === 'end' ? ['ellis', 'lenora', 'jonah', 'maud', 'wren'] : ['maud', 'lenora', 'ellis', 'jonah', 'wren'];
  if (plan(m) !== 'independent') people.push('garin');
  return [...people, 'spare'];
}
const seatAt = (m: Memory, name: string): Vec2 => P(SEAT_X0 + Math.max(0, seating(m).indexOf(name)) * SEAT_DX, SEAT_Z);
const chairSpotAt = (m: Memory, spot: string): Vec2 => seatAt({ ...m, text: { ...m.text, chairSpot: spot } }, 'ellis');

// ── Cars ─────────────────────────────────────────────────────────────────────
function condition(m: Memory, slot: Slot, ride: VehicleState): void {
  const health = m.values[`vhp.${slot}`];
  if (health === undefined) return;
  const stored = (m.text[`dmg.${slot}`] ?? '').split(',').map(Number);
  const [front, rear, left, right] = stored.length === 4 && stored.every(Number.isFinite) ? stored : [0, 0, 0, 0];
  ride.health = Math.max(1, health);
  ride.damage = { ...createVehicleDamage(ride.health), front, rear, left, right, lastHealth: ride.health };
}
/** Wear, dents and the last place each car stood are facts: they carry between visits exactly. */
function remember(c: LongCtx, slot: Slot, ride: VehicleState): void {
  const v = c.run.values;
  v[`x.${slot}`] = round(ride.x); v[`z.${slot}`] = round(ride.z); v[`h.${slot}`] = round(ride.heading, 1000);
  if (v[`vhp.${slot}`] !== ride.health) {
    v[`vhp.${slot}`] = ride.health;
    const d = ride.damage;
    if (d) c.run.text[`dmg.${slot}`] = [d.front, d.rear, d.left, d.right].map(n => n.toFixed(2)).join(',');
  }
}
/** Where each car stands when a visit begins: its bay in the agreed order, or the yard while it is out of the plan. */
function restPose(m: Memory, episode: number, slot: Slot): Pose {
  if (slot === 'lead') return BAYS.home[0];
  if (episode === 0) return YARD[slot];
  if (slot === 'sedan' && (episode === 1 ? m.flags.sedanOut : plan(m) === 'independent')) return YARD.sedan;
  const index = order(m).indexOf(slot);
  return index > 0 ? BAYS.home[index] : YARD[slot];
}
function ensureCar(c: LongCtx, slot: Slot, fresh: boolean): VehicleState | null {
  const m = c.run;
  if (lost(m, slot)) return vehicle(c, slot) ?? null;
  const saved = m.values[`x.${slot}`] === undefined ? undefined : Q(m.values[`x.${slot}`], m.values[`z.${slot}`], m.values[`h.${slot}`] ?? WEST);
  const place = fresh || !saved ? restPose(m, m.episode, slot) : saved;
  let ride = vehicle(c, slot);
  if (ride && c.s.player.vehicleId === ride.id) return fresh && gap(ride, place) > 4 ? null : ride;
  // A car somebody drove off with between visits is back where the family keeps it, in its own condition.
  if (ride && fresh && gap(ride, place) > 4) { c.s.vehicles = c.s.vehicles.filter(v => v !== ride); ride = undefined; }
  if (!ride) {
    ride = car(c, slot, MODEL[slot], place, place.h);
    if (!ride) return null;
    condition(m, slot, ride);
  }
  // A car carried over from the last visit belongs to this one too, so free-roam upkeep never retires it.
  if (!m.vehicles.includes(ride.id)) m.vehicles.push(ride.id);
  return ride;
}
/** Every car's fate, every frame: a wreck is never rebuilt, and the loaner is replaced exactly once. */
function watchCars(c: LongCtx): void {
  const m = c.run;
  if (m.flags.awaitingLoaner) deliverLoaner(c);
  for (const slot of SLOTS) {
    if (lost(m, slot) || slot === 'lead' && m.flags.awaitingLoaner) continue;
    const ride = vehicle(c, slot);
    if (ride && ride.health > 0) { remember(c, slot, ride); continue; }
    lose(c, slot, ride);
  }
}
function lose(c: LongCtx, slot: Slot, ride: VehicleState | undefined): void {
  const m = c.run;
  for (const id of m.actors) {
    const actor = c.s.peds.find(p => p.id === id);
    if (actor && riding(actor) && actor.vehicleId === ride?.id) alight(c, actor, ride);
  }
  if (m.text.chair === slot) {
    m.text.chair = 'lost'; say(c, 'le01.shared.object-loss');
    note(c, `Ellis's chair was in ${CAR[slot]} when it was wrecked. It is lost, and nobody pretends otherwise.`);
  }
  say(c, 'le01.shared.vehicle-loss', { urgent: true, repeat: true });
  if (slot === 'lead') {
    if (m.text.photo === 'lead') { m.text.photo = 'lenora'; note(c, 'Lenora carried the photograph out of the wrecked car herself.'); }
    if (m.text.coat === 'front') { m.text.coat = 'jonah'; m.flags.coatSmoke = true; note(c, "Jonah pulled his father's coat off the front seat of the wreck. It smells of smoke now."); }
    if (m.flags.replaced) { m.flags['lost.lead'] = true; m.flags.leadTwice = true; return; }
    // The family's loaner is replaced once, with the loss acknowledged. The wreck stays where it stopped.
    m.flags.replaced = true; m.flags.awaitingLoaner = true;
    m.text['car.lead'] = slotId(ID, 'lead2');
    delete m.values['vhp.lead']; delete m.text['dmg.lead'];
    note(c, `The photograph car was wrecked and stays where it stopped. The yard is sending one replacement loaner to ${BAY_LABEL[loanerBay(c)]}; there will not be another.`);
    return;
  }
  m.flags[`lost.${slot}`] = true;
  const driver = DRIVER[slot as Follower];
  m.flags[`cab.${driver}`] = true;
  note(c, `${cap(CAR[slot])} was wrecked and stays where it stopped. ${NAME[driver]} comes the rest of the way by cab; the others squeeze into the cars that are left.`);
}
/** The replacement waits at the next safe bay, delivered out of sight. */
function loanerBay(c: { run: Run }): string {
  const m = c.run;
  if (m.episode !== 2 || !m.flags.procession && !m.flags.arrived) return 'home';
  const seq = sequence(m, 2), reached = m.values.reached ?? -1;
  return m.flags.arrived ? 'ferry' : seq[Math.min(seq.length - 1, reached + 1)];
}
function deliverLoaner(c: LongCtx): void {
  const m = c.run, spot = BAYS[loanerBay(c)][0];
  if (gap(rarePlayer(c.s), spot) < 40 || c.s.vehicles.some(v => gap(v, spot) < 3.2)) return;
  const ride = c.h.spawnVehicle(slotId(ID, 'lead2'), MODEL.lead, spot, spot.h);
  if (!ride) return;
  m.flags.awaitingLoaner = false;
  if (!m.vehicles.includes(ride.id)) m.vehicles.push(ride.id);
  notice(c, `A replacement loaner is waiting at ${BAY_LABEL[loanerBay(c)]}. It is the only one.`);
}

// ── Discovery ────────────────────────────────────────────────────────────────
const seeded = new WeakMap<GameState, number>();
/** Before the story is accepted: the loaner at the kerb and the two borrowed cars in the yard. Nothing pays. */
function world(s: GameState, _w: WorldDefinition, h: RareDirectorHooks, record: RareRecord | undefined): void {
  if (s.protagonists.active !== 'mara' || s.rare.active || record && (record.episode > 0 || record.completed || record.long?.suspended)) return;
  if (!record?.known && s.rare.cooldown > 0) return;
  const d = gap(rarePlayer(s), BAYS.home[0]);
  if (d < 60 || d > 150 || s.time - (seeded.get(s) ?? -10) < 5) return;
  seeded.set(s, s.time);
  for (const [slot, pose] of [['lead', BAYS.home[0]], ['sedan', YARD.sedan], ['estate', YARD.estate]] as const) {
    const id = slotId(ID, slot);
    if (s.vehicles.some(v => v.id === id)) continue;
    const ride = h.spawnVehicle(id, MODEL[slot], pose, pose.h);
    if (ride && gap(ride, pose) > .05) s.vehicles = s.vehicles.filter(v => v !== ride);
  }
}

// ── People ───────────────────────────────────────────────────────────────────
const up = (actor: NpcState | undefined): actor is NpcState => !!actor && actor.health > 0;
function hold(c: LongCtx, slot: Person, home: Vec2, dt: number, look: Vec2, pace = 1.6): boolean {
  const actor = who(c, slot);
  if (!up(actor) || riding(actor)) return false;
  const there = walk(c, actor, home, dt, pace, .45);
  if (there) face(actor, look);
  return there;
}
/** Moves somebody who is out of sight to where they would have got to. Never in front of the player. */
function relocate(c: LongCtx, slot: Person, to: Vec2, near = 45): boolean {
  const actor = who(c, slot), me = rarePlayer(c.s);
  if (!up(actor) || riding(actor) || gap(actor, to) < 3 || gap(me, actor) < near || gap(me, to) < 25) return false;
  Object.assign(actor, { x: to.x, z: to.z, previous: { x: to.x, z: to.z, heading: actor.heading }, path: [], pathIndex: 0, moving: false });
  return true;
}
/** Seats a passenger from the kerb side of a standing car. Nobody boards a moving vehicle. */
function seat(c: LongCtx, slot: Person, ride: VehicleState | undefined, dt: number): boolean {
  const actor = who(c, slot);
  if (!up(actor) || !ride) return false;
  if (riding(actor)) return actor.vehicleId === ride.id;
  if (gap(actor, ride) > 2.9) { walk(c, actor, kerb(ride), dt, 1.8, .5); return false; }
  if (!stopped(ride) || c.s.peds.filter(p => riding(p) && p.vehicleId === ride.id).length >= 3) return false;
  actor.mode = 'riding'; actor.vehicleId = ride.id; actor.moving = false;
  return true;
}
/** Who rides in which car on the day. A lost car's passenger squeezes into the photograph car. */
function carFor(m: Memory, slot: Rider): Slot {
  const live = (it: Slot): boolean => !lost(m, it) && order(m).includes(it);
  if (slot === 'maud') return m.text.maud === 'sedan' && live('sedan') ? 'sedan' : 'lead';
  if (slot === 'jonah') return live('estate') ? 'estate' : 'lead';
  return 'lead';
}
/** A passenger heads for their car wherever it stands, and gets in when it stops beside them. */
function aboard(c: LongCtx, slot: Rider, dt: number): boolean {
  const m = c.run, actor = who(c, slot), ride = vehicle(c, carFor(m, slot)), me = rarePlayer(c.s);
  if (!up(actor)) return true;
  if (riding(actor)) {
    if (actor.vehicleId === ride?.id) return true;
    const holder = c.s.vehicles.find(v => v.id === actor.vehicleId);
    if (!holder || stopped(holder)) alight(c, actor, holder);
    return false;
  }
  if (!ride) return false;
  if (gap(actor, ride) > 30 && stopped(ride) && !relocate(c, slot, kerb(ride, 2.3, -1.5)) && gap(actor, ride) > 60 && gap(me, actor) > 60) {
    const bay = Object.keys(BAYS).find(name => gap(BAYS[name][0], ride) < 25);
    if (bay) relocate(c, slot, WALK_IN[bay], 60);
  }
  return seat(c, slot, ride, dt);
}
function driverAboard(c: LongCtx, slot: Follower, dt: number, move = true): boolean {
  const ride = vehicle(c, slot), actor = who(c, DRIVER[slot]);
  if (!ride || !up(actor)) return false;
  if (riding(actor)) return actor.vehicleId === ride.id;
  return move && board(c, actor, ride, dt, 1.9);
}

// ── The procession ───────────────────────────────────────────────────────────
/** A car leaves its bay only behind the car in front: that car has reached this bay too, and pulled away. */
function clearToLeave(c: LongCtx, slot: Follower, index: number, done: number, seq: string[]): boolean {
  const m = c.run, line = order(m), here = done < 0 ? 'home' : seq[done];
  if (m.episode === 0 && here === 'back' && !m.flags.deliveryPassed) return false;
  const ahead = line.slice(0, index).reverse().find(other => !lost(m, other)) ?? 'lead';
  if (ahead === 'lead') {
    const reached = m.values.reached ?? -1, lead = vehicle(c, 'lead');
    return reached > done || reached === done && (!lead || gap(lead, BAYS[here][0]) > 9);
  }
  const aheadDone = m.values[`leg.${ahead}`] ?? -1, other = vehicle(c, ahead);
  if (aheadDone !== done) return aheadDone > done;
  return !!m.flags[`rolling.${ahead}`] && (!other || gap(other, BAYS[here][line.indexOf(ahead)]) > 9);
}
function followers(c: LongCtx, dt: number, startNew = true): void {
  const m = c.run, seq = sequence(m, m.episode), line = order(m), lead = vehicle(c, 'lead');
  const reached = m.values.reached ?? -1;
  if (lead && !m.flags.awaitingLoaner && reached + 1 < seq.length && gap(lead, BAYS[seq[reached + 1]][0]) < 8) {
    m.values.reached = reached + 1;
    // Resuming later starts from the last safe bay the procession reached.
    const bay = BAYS[seq[reached + 1]][0];
    c.run.origin = P(bay.x, bay.z);
  }
  const pace = m.episode === 0 ? PACE.rehearsal : PACE[m.text.route ?? 'water'] ?? PACE.water;
  for (const [index, slot] of line.entries()) {
    if (slot === 'lead' || lost(m, slot)) continue;
    const follower = slot as Follower, ride = vehicle(c, follower);
    if (!ride || c.s.player.vehicleId === ride.id) continue;
    if (!driverAboard(c, follower, dt, startNew)) { halt(ride); continue; }
    const done = m.values[`leg.${slot}`] ?? -1, next = done + 1;
    if (next >= seq.length) { halt(ride); continue; }
    if (!m.flags[`rolling.${slot}`]) {
      if (!startNew || !m.flags.procession || !clearToLeave(c, follower, index, done, seq)) { halt(ride); continue; }
      m.flags[`rolling.${slot}`] = true; m.values[`drive.${slot}`] = 0; m.values[`held.${slot}`] = 0;
    }
    const from = done < 0 ? 'home' : seq[done], to = seq[next], bay = BAYS[to][index], path = legPath(from, to, index);
    const state = drive(c, ride, path, slot, dt, { pace, heading: bay.h, park: true });
    m.values[`held.${slot}`] = state === 'held' ? (m.values[`held.${slot}`] ?? 0) + dt : 0;
    // Blocked short of its own slot, a driver pulls in as close as the street allows.
    if (state === 'arrived' || (m.values[`held.${slot}`] ?? 0) > 4 && gap(ride, bay) < 7) {
      halt(ride); m.flags[`rolling.${slot}`] = false; m.values[`leg.${slot}`] = next;
      continue;
    }
    hurry(c, follower, ride, path, next, bay);
  }
}
/**
 * A follower stuck far out of sight, or hopelessly far behind, is staged on the approach to a bay the photograph car
 * has already reached, and drives the last stretch in; one jammed just short of that bay pulls straight in.
 * It never appears ahead of the photograph, or in view.
 */
function hurry(c: LongCtx, slot: Follower, ride: VehicleState, path: Vec2[], next: number, bay: Pose): void {
  const m = c.run, me = rarePlayer(c.s), reached = m.values.reached ?? -1;
  const stuck = (m.values[`held.${slot}`] ?? 0) > 10, far = gap(ride, me) > 110;
  if (!stuck && !far || gap(ride, me) < 60 || reached < next) return;
  if (gap(ride, bay) < 70) {
    // Jammed short of its own bay where nobody can see (a junction deadlock with traffic): it squeezes past and pulls in.
    if (!stuck || gap(bay, me) < 45 || c.s.vehicles.some(v => v !== ride && gap(v, bay) < 4.5)) return;
    Object.assign(ride, { x: bay.x, z: bay.z, heading: bay.h, vx: 0, vz: 0, speed: 0 });
    Object.assign(ride.previous, { x: bay.x, z: bay.z, heading: bay.h });
    m.values[`drive.${slot}`] = path.length - 1; m.values[`held.${slot}`] = 0; delete m.values[`drive.${slot}.v`];
    return;
  }
  // As near the bay as stays out of sight, and never back along the street the car has already driven.
  const current = m.values[`drive.${slot}`] ?? 0;
  for (const back of [55, 85, 120, 160]) {
    let i = path.length - 1, rest = 0;
    while (i > 1 && rest < back) { rest += gap(path[i], path[i - 1]); i--; }
    if (i + 1 <= current) return;
    const at = path[i], aim = path[i + 1];
    if (gap(at, me) < 45 || c.s.vehicles.some(v => v !== ride && gap(v, at) < 6)) continue;
    const heading = Math.atan2(aim.x - at.x, at.z - aim.z);
    Object.assign(ride, { x: at.x, z: at.z, heading, vx: 0, vz: 0, speed: 0 });
    Object.assign(ride.previous, { x: at.x, z: at.z, heading });
    m.values[`drive.${slot}`] = i + 1; m.values[`held.${slot}`] = 0; delete m.values[`drive.${slot}.v`];
    return;
  }
}
/** Every agreed follower stands in its slot at the named bay. */
function gathered(c: { run: Run }, name: string): boolean {
  const m = c.run, index = sequence(m, m.episode).indexOf(name);
  return order(m).every(slot => slot === 'lead' || lost(m, slot) || (m.values[`leg.${slot}`] ?? -1) >= index);
}
/** The photograph car is standing at the front of a bay. */
const leadAt = (lead: VehicleState | undefined, name: string): boolean => !!lead && stopped(lead) && gap(lead, BAYS[name][0]) < 6;
function lostSight(c: LongCtx): void {
  const m = c.run, lead = vehicle(c, 'lead'), reached = m.values.reached ?? -1, key = `lostSaid.${m.episode}.${reached + 1}`;
  if (!lead || c.s.player.vehicleId !== lead.id || stopped(lead) || m.flags[key]) return;
  // Pulling into a bay is not losing anybody.
  const here = reached < 0 ? 'home' : sequence(m, m.episode)[reached];
  if (gap(lead, BAYS[here][0]) < 16) return;
  const behind = FOLLOWERS.some(slot => { const it = vehicle(c, slot); return order(m).includes(slot) && !lost(m, slot) && !!it && gap(it, lead) > 70; });
  if (!behind) return;
  m.flags[key] = true;
  say(c, m.episode === 0 ? 'le01.v1.lost' : 'le01.v3.lost', { repeat: true });
}

// ── The delivery that comes through the rehearsal regroup ───────────────────
function delivery(c: LongCtx, dt: number): void {
  const m = c.run, lead = vehicle(c, 'lead');
  if (m.flags.deliveryPassed) {
    const van = vehicle(c, 'delivery');
    if (!van) return;
    if (gap(van, DELIVERY_TO) < 4 || gap(rarePlayer(c.s), van) > 140) { c.s.vehicles = c.s.vehicles.filter(v => v !== van); m.vehicles = m.vehicles.filter(id => id !== van.id); }
    else drive(c, van, [DELIVERY_TO], 'delivery-out', dt, { pace: 8 });
    return;
  }
  if (!m.flags.deliverySent) {
    if (!leadAt(lead, 'back') || !gathered(c, 'back')) return;
    if (!car(c, 'delivery', 'union-panel', DELIVERY_FROM, DELIVERY_FROM.h)) return;
    m.flags.deliverySent = true;
    say(c, 'le01.v1.regroup');
  }
  const van = vehicle(c, 'delivery');
  if (!van || van.health <= 0) { m.flags.deliveryPassed = true; return; }
  const state = drive(c, van, [P(400, 3), P(470, 3), DELIVERY_TO], 'delivery', dt, { pace: 7.5 });
  m.values['held.delivery'] = state === 'held' ? (m.values['held.delivery'] ?? 0) + dt : 0;
  if (van.x > 446) {
    m.flags.deliveryPassed = true;
    say(c, 'le01.v1.delivery');
    note(c, 'At the regroup bay the procession pulled in and let an ordinary delivery through.');
  } else if ((m.values['held.delivery'] ?? 0) > 10) {
    // Something else is in the van's way. It finds another way round; nobody is made to wait on it.
    m.flags.deliveryPassed = true;
    note(c, 'The delivery van could not get past the junction and went round another way.');
  }
}

// ── Running ──────────────────────────────────────────────────────────────────
function setup(c: LongCtx, fresh: boolean): boolean {
  const m = c.run, ep = m.episode;
  for (const slot of SLOTS) {
    if (slot === 'lead' && m.flags.awaitingLoaner) continue;
    if (!ensureCar(c, slot, fresh) && !lost(m, slot)) return false;
  }
  for (const slot of CAST) person(c, slot, ep === 2 && slot === 'garin' && plan(m) === 'independent' ? GATE : SPOT[slot], SOUTH);
  if (!fresh) return true;
  if (ep === 0) note(c, "A loaner at the kerb, Garin's sedan and Wren's estate in the yard. Ellis Vey asked for a slow procession and a meal by the water.");
  else if (ep === 1) note(c, "Jonah is washing Garin's sedan instead of helping his mother. What he signed is back on the envelope board.");
  else {
    m.text.photo ||= 'stand'; m.text.chair ||= 'yard'; m.text.coat ||= 'chair'; m.text.hands ||= '';
    const agreed: Record<string, string> = { quiet: 'a quiet settlement with a last callout', independent: 'a smaller procession of their own', sponsored: "Garin's larger send-off, knowingly" };
    note(c, `Agreed and settled: ${agreed[plan(m)] ?? 'the agreed send-off'}. Today it goes to the water, the ${m.text.route === 'straight' ? 'straight way' : 'long way'}.`);
  }
  return true;
}

function harmGate(c: LongCtx): boolean {
  const victim = CAST.find(slot => dead(c, slot));
  if (!victim) return false;
  for (const slot of [...SLOTS, 'delivery']) { const ride = vehicle(c, slot); if (ride && ride.id !== c.s.player.vehicleId) halt(ride); }
  say(c, 'le01.end.gathering_closed');
  conclude(c, 'gathering_closed', 0, `${c.meta.cast[victim].name} died. The gathering was called off where it stood; nobody drove on, and nobody pretends it went ahead.${c.run.values.contribution ? ` Mara's $${CONTRIBUTION} toward the advance stays with the family.` : ''}`);
  return true;
}

function step(c: LongCtx, _input: unknown, dt: number): void {
  if (harmGate(c)) return;
  watchCars(c);
  if (c.run.flags.leadTwice) { withdraw(c); return; }
  if (c.s.rare.active !== c.run) return;
  const m = c.run, ep = m.episode;
  // A drawn weapon changes Garin's terms while they are still being made.
  if (m.flags.threat && ep === 1 && !m.text.terms && !m.flags.changedTerms) {
    m.flags.changedTerms = true; say(c, 'le01.shared.changed-terms');
    note(c, 'Mara drew a weapon at the agreement table. Garin will not make arrangements at gunpoint.');
  }
  if (m.flags.threat || c.s.wanted.phase !== 'clear') { scatter(c, dt); return; }
  if (ep === 0) stepOne(c, dt); else if (ep === 1) stepTwo(c, dt); else stepThree(c, dt);
}
/** Threats and pursuits disperse the gathering to safe waiting states. Cars already rolling finish their leg. */
function scatter(c: LongCtx, dt: number): void {
  const me = c.s.player;
  for (const slot of CAST) {
    const actor = who(c, slot);
    if (!up(actor)) continue;
    if (riding(actor)) {
      const holder = c.s.vehicles.find(v => v.id === actor.vehicleId);
      if (holder && holder.id === me.vehicleId && stopped(holder)) alight(c, actor, holder);
      continue;
    }
    const away = gap(actor, me) || 1;
    if (away < 14) walk(c, actor, P(actor.x + (actor.x - me.x) / away * 5, actor.z + (actor.z - me.z) / away * 5), dt, 2.6, .7);
  }
  if (c.run.flags.procession) followers(c, dt, false);
  else for (const slot of FOLLOWERS) { const ride = vehicle(c, slot); if (ride && ride.id !== me.vehicleId) halt(ride); }
}
/** A driver whose car was wrecked makes their own way back; out of sight, they are already there. */
function stranded(c: LongCtx, dt: number, home: (slot: Person) => Vec2, look: Vec2): void {
  for (const slot of FOLLOWERS) {
    const driver = DRIVER[slot];
    if (!lost(c.run, slot)) continue;
    relocate(c, driver, home(driver));
    hold(c, driver, home(driver), dt, look);
  }
}

function stepOne(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), me = c.s.player, lead = vehicle(c, 'lead');
  for (const slot of ['lenora', 'jonah', 'maud'] as const) hold(c, slot, SPOT[slot], dt, stage === 'rehearse' && lead ? lead : me);
  if (stage !== 'rehearse' || m.flags.rehearsed) for (const slot of ['garin', 'wren'] as const) hold(c, slot, SPOT[slot], dt, me);
  else stranded(c, dt, slot => SPOT[slot], BAYS.home[0]);
  if (stage === 'stage') {
    for (const slot of FOLLOWERS) {
      const ride = vehicle(c, slot);
      if (!ride || lost(m, slot)) continue;
      m.flags[`bayed.${slot}`] = me.vehicleId !== ride.id && stopped(ride) && inBay(ride, BAYS.home[order(m).indexOf(slot)]);
    }
    if (FOLLOWERS.every(slot => lost(m, slot) || m.flags[`bayed.${slot}`]) && !me.vehicleId) {
      const behind = order(m).slice(1).filter(slot => !lost(m, slot));
      if (behind.length === 2) say(c, 'le01.v1.staged');
      note(c, behind.length ? `${behind.length === 2 ? 'Three' : 'Two'} cars at the kerb in the agreed order: the photograph car, then ${list(behind.map(slot => CAR[slot]))}.`
        : 'Only the photograph car is left to stage. The rehearsal is the photograph car alone, and everybody knows why.');
      m.flags.procession = true; m.values.reached = -1;
      goto(c, 'rehearse', 'le01.v1.rehearse');
    }
  } else if (stage === 'rehearse' && !m.flags.rehearsed) {
    followers(c, dt);
    delivery(c, dt);
    lostSight(c);
    const home = (m.values.reached ?? -1) >= 1 && leadAt(lead, 'home') && gathered(c, 'home');
    if (home && !me.vehicleId && lead && inBay(lead, BAYS.home[0], .8)) {
      m.flags.rehearsed = true; m.flags.procession = false;
      for (const slot of FOLLOWERS) { const d = who(c, DRIVER[slot]); if (up(d) && riding(d)) alight(c, d); }
      say(c, 'le01.v1.home');
      note(c, 'The rehearsal came home: every car back in its bay with exactly the dents it left with.');
    }
  } else if (stage === 'rehearse') delivery(c, dt);
  m.progress = [.08, .22, .4, .62, .85][m.stage] ?? .5;
}

function stepTwo(c: LongCtx, dt: number): void {
  const m = c.run, me = c.s.player, sedan = vehicle(c, 'sedan');
  for (const slot of ['lenora', 'maud', 'wren', 'garin'] as const) hold(c, slot, SPOT[slot], dt, me);
  // Jonah washes Garin's sedan wherever it stands, until both of them have been heard.
  if (sedan && !lost(m, 'sedan') && !m.flags.heardBoth && stopped(sedan) && me.vehicleId !== sedan.id) hold(c, 'jonah', kerb(sedan, 1.9), dt, sedan, 1.4);
  else hold(c, 'jonah', SPOT.jonah, dt, me);
  if (sedan && !lost(m, 'sedan')) {
    const yard = stopped(sedan) && me.vehicleId !== sedan.id && sedan.x > 422 && sedan.x < 458 && sedan.z > 41 && sedan.z < 63;
    if (yard && !m.flags.sedanOut) { m.flags.sedanOut = true; note(c, "Garin's sedan is out of the procession bays and back in the yard."); }
    else if (!yard && m.flags.sedanOut && !m.text.terms) m.flags.sedanOut = false;
  }
  if (!m.flags.smaller && m.flags.folded && (m.flags.sedanOut || lost(m, 'sedan'))) {
    m.flags.smaller = true; say(c, 'le01.v2.practice');
    note(c, 'Tried smaller: no sponsor chairs, no sedan in the bays. Two cars, a chair and the people who came.');
  }
  m.progress = [.12, .35, .6, .9][m.stage] ?? .5;
}

function stepThree(c: LongCtx, dt: number): void {
  const stage = stageName(c);
  if (stage === 'assemble') assemble(c, dt);
  else if (stage === 'procession') procession(c, dt);
  else arrival(c, dt, stage);
  c.run.progress = [.12, .45, .78, .95][c.run.stage] ?? .5;
}

/** Jonah lifts the coat off the chair; if it rides on the empty front seat, he lays it there himself. Returns true while busy. */
function coatToCar(c: LongCtx, dt: number): boolean {
  const m = c.run, jonah = who(c, 'jonah'), lead = vehicle(c, 'lead');
  if (!up(jonah)) return false;
  if (riding(jonah)) {
    // Somebody already seated with the coat still over his arm gets out and lays it on the front seat first.
    if (m.text.coat !== 'jonah' || m.text.coatRide !== 'front' || m.flags.coatSeated) return false;
    const holder = c.s.vehicles.find(v => v.id === jonah.vehicleId);
    if (holder && stopped(holder)) alight(c, jonah, holder);
    return true;
  }
  if (m.text.coat === 'chair') {
    if (walk(c, jonah, P(CHAIR.x + .9, CHAIR.z + .7), dt, 1.6, .45)) { m.text.coat = 'jonah'; note(c, "Jonah lifted his father's coat off the chair. He will carry it himself."); }
    return true;
  }
  if (m.text.coat !== 'jonah' || m.text.coatRide !== 'front' || m.flags.coatSeated || !lead || !stopped(lead)) return false;
  if (walk(c, jonah, kerb(lead, 2, 1.2), dt, 1.6, .5)) { m.text.coat = 'front'; m.flags.coatSeated = true; }
  return true;
}
function assemble(c: LongCtx, dt: number): void {
  const m = c.run, me = c.s.player, lead = vehicle(c, 'lead'), line = order(m);
  for (const [index, slot] of line.entries()) {
    const ride = vehicle(c, slot);
    if (slot === 'lead' || !ride || lost(m, slot)) continue;
    m.flags[`bayed.${slot}`] = me.vehicleId !== ride.id && stopped(ride) && inBay(ride, BAYS.home[index], .3);
  }
  const parked = line.every(slot => slot === 'lead' || lost(m, slot) || m.flags[`bayed.${slot}`]);
  const busy = coatToCar(c, dt);
  const coatReady = m.text.coatRide === 'front' ? m.text.coat === 'front' : m.text.coat === 'jonah';
  const loaded = m.text.photo === 'lead' && ['estate', 'lead', 'lost'].includes(m.text.chair) && coatReady;
  if (loaded && !m.flags.loadSaid) {
    m.flags.loadSaid = true;
    if (m.text.chair === 'estate' && m.text.coat === 'front') say(c, 'le01.v3.load');
    note(c, `Loaded: the photograph on the back seat of the photograph car, his chair ${m.text.chair === 'estate' ? "in the estate's boot" : m.text.chair === 'lead' ? 'on the back seat beside it' : 'lost'}, the coat ${m.text.coat === 'front' ? 'folded on the empty front seat' : "over Jonah's arm"}.`);
  }
  // People get in only once the cars stand in their agreed bays and everything is loaded.
  let seated = true;
  for (const slot of RIDERS) {
    if (slot === 'jonah' && busy) { seated = false; continue; }
    if (!loaded || !parked) { hold(c, slot, SPOT[slot], dt, lead ?? me); seated = false; continue; }
    if (!aboard(c, slot, dt)) seated = false;
  }
  for (const slot of FOLLOWERS) {
    const driver = DRIVER[slot];
    if (slot === 'sedan' && plan(m) === 'independent') { hold(c, 'garin', GATE, dt, BAYS.home[0]); continue; }
    if (lost(m, slot)) { hold(c, driver, SPOT[driver], dt, me); continue; }
    if (!parked || !loaded) { hold(c, driver, SPOT[driver], dt, me); seated = false; continue; }
    if (!driverAboard(c, slot, dt)) seated = false;
  }
  if (parked && loaded && seated && lead && me.vehicleId === lead.id && stopped(lead)) {
    m.flags.procession = true; m.values.reached = -1;
    for (const slot of FOLLOWERS) { m.values[`leg.${slot}`] = -1; m.flags[`rolling.${slot}`] = false; }
    goto(c, 'procession', 'le01.v3.go');
  }
}

function procession(c: LongCtx, dt: number): void {
  const m = c.run, lead = vehicle(c, 'lead'), seq = sequence(m, 2);
  followers(c, dt);
  lostSight(c);
  // Passengers stay with their car; after a wreck they make their way to the replacement.
  for (const slot of RIDERS) aboard(c, slot, dt);
  for (const slot of CAST) if (m.flags[`cab.${slot}`]) relocate(c, slot, CAB_DROP);
  if (plan(m) === 'independent') hold(c, 'garin', GATE, dt, BAYS.home[0]);
  const reached = m.values.reached ?? -1, bay = seq[reached];
  if (reached < 0 || !leadAt(lead, bay)) return;
  const all = gathered(c, bay) && RIDERS.every(slot => { const a = who(c, slot); return !up(a) || riding(a) && a.vehicleId === vehicle(c, carFor(m, slot))?.id; });
  m.values[`waited.${bay}`] = (m.values[`waited.${bay}`] ?? 0) + dt;
  if (bay !== 'ferry') {
    if (m.flags[`accounted.${bay}`] || !all && m.values[`waited.${bay}`] < 25) return;
    m.flags[`accounted.${bay}`] = true;
    const missing = order(m).filter(slot => slot !== 'lead' && !lost(m, slot) && (m.values[`leg.${slot}`] ?? -1) < reached).map(slot => CAR[slot]);
    say(c, all ? 'le01.v3.prepare' : 'le01.v3.prepare-missing', { repeat: true });
    note(c, all ? `At ${BAY_LABEL[bay]} every car and every passenger was accounted for.`
      : `At ${BAY_LABEL[bay]}, ${missing.length ? list(missing) : 'somebody'} had not arrived. They hold at the next bay; nobody races to catch up.`);
    return;
  }
  if (!all) return;
  m.flags.procession = false; m.flags.arrived = true;
  const cabs = CAST.filter(slot => m.flags[`cab.${slot}`]).map(slot => NAME[slot]);
  say(c, 'le01.v3.arrive');
  note(c, `The procession reached the water at South Ferry${cabs.length ? `; ${list(cabs)} came by cab` : ', every car in its place'}.`);
  goto(c, 'arrival');
}

/** The chair, the coat and the photograph come to the table; Lenora decides where he sits. */
function arrival(c: LongCtx, dt: number, stage: string): void {
  const m = c.run, me = c.s.player;
  for (const slot of CAST) {
    const actor = who(c, slot);
    if (!up(actor)) continue;
    if (riding(actor)) {
      const holder = c.s.vehicles.find(v => v.id === actor.vehicleId);
      if (holder && stopped(holder)) alight(c, actor, holder);
      continue;
    }
    if (slot === 'garin' && plan(m) === 'independent') continue;
    // The drivers stay with their cars until they are released.
    const own: Slot | undefined = slot === 'garin' ? 'sedan' : slot === 'wren' ? 'estate' : undefined;
    const ownCar = own && !lost(m, own) ? vehicle(c, own) : undefined;
    if (ownCar && !m.flags.released) { hold(c, slot, kerb(ownCar, 1.9, 1.4), dt, TABLE); continue; }
    if (slot === 'jonah' && coatErrand(c, actor, dt)) continue;
    const seatP = seatAt(m, slot);
    if (actor.x > -332 && actor.z < 107.6) { walk(c, actor, GAP_OUT, dt, 1.5, .6); continue; }
    const sat = walk(c, actor, seatP, dt, 1.45, .3);
    if (sat && !m.flags[`sat.${slot}`]) Object.assign(actor, { x: seatP.x, z: seatP.z, moving: false, path: [], pathIndex: 0 });
    m.flags[`sat.${slot}`] = sat;
    if (sat) face(actor, P(seatP.x, seatP.z + 5));
  }
  const lenora = who(c, 'lenora');
  // Lenora chooses only once the chair is actually at the water, in front of her.
  if (m.text.chair === 'hands' && !m.text.chairSpot && gap(rarePlayer(c.s), TABLE) < 8 && up(lenora)) {
    m.text.chairSpot = m.text.route === 'water' ? 'end' : 'middle';
    say(c, m.text.chairSpot === 'end' ? 'le01.v3.choice-end' : 'le01.v3.choice');
    note(c, m.text.chairSpot === 'end' ? 'Lenora put him on the end, by the water, where he can watch the boats come in.' : 'Lenora put him in the middle of the table, between her and Jonah.');
  }
  // Lenora sets the photograph down herself if she carried it out of a wreck.
  if (m.text.photo === 'lenora' && (m.flags['sat.lenora'] || !up(lenora))) { m.text.photo = 'table'; note(c, 'Lenora stood the photograph on the table herself, facing the water.'); }
  const chairDone = m.text.chair === 'table' || m.text.chair === 'lost';
  const coatDone = m.text.coat === 'table' || m.text.coat === 'rail';
  if (stage === 'arrival' && chairDone && coatDone && m.text.photo === 'table' && !me.vehicleId) goto(c, 'passage');
}
/** Jonah fetches the coat from the front seat if it rode there, and lays it over the chair once the chair is placed. */
function coatErrand(c: LongCtx, jonah: NpcState, dt: number): boolean {
  const m = c.run, lead = vehicle(c, 'lead');
  if (m.text.coat === 'front' && lead) {
    if (walk(c, jonah, kerb(lead, 2, 1.2), dt, 1.5, .5)) m.text.coat = 'jonah';
    return true;
  }
  if (m.text.coat !== 'jonah' || m.text.chair !== 'lost' && m.text.chair !== 'table') return false;
  if (jonah.x > -332 && jonah.z < 107.6) { walk(c, jonah, GAP_OUT, dt, 1.5, .6); return true; }
  if (m.text.chair === 'lost') {
    if (walk(c, jonah, P(RAIL.x, RAIL.z - .8), dt, 1.4, .35)) {
      m.text.coat = 'rail'; say(c, 'le01.v3.coat');
      note(c, `With the chair lost, Jonah hung his father's coat on the quay rail beside the table${m.flags.coatSmoke ? '. It still smells of smoke' : ''}.`);
    }
    return true;
  }
  const spot = chairSpotAt(m, m.text.chairSpot ?? 'middle');
  if (walk(c, jonah, P(spot.x + .2, spot.z - .85), dt, 1.4, .3)) {
    m.text.coat = 'table'; say(c, 'le01.v3.coat');
    note(c, m.flags.coatSmoke ? 'Jonah laid the coat over the chair. Salt on the sleeve, and smoke from the wreck: both part of it now.' : 'Jonah laid the coat over the chair. Salt on the sleeve, as it always was.');
  }
  return true;
}

// ── Choices ──────────────────────────────────────────────────────────────────
function use(c: LongCtx, id: string): void {
  const m = c.run, stage = stageName(c);
  if (id === 'calm') {
    if (c.s.arsenal.aiming || c.s.arsenal.equipped !== 'unarmed') { notice(c, 'Put the weapon away first.'); return; }
    m.flags.threat = false; notice(c, 'Everyone waits until the weapon is away. Then they come back to the cars.'); return;
  }
  if (m.episode === 0) useOne(c, id, stage); else if (m.episode === 1) useTwo(c, id, stage); else useThree(c, id, stage);
}

function useOne(c: LongCtx, id: string, stage: string): void {
  const m = c.run;
  if (id.startsWith('see-') && (stage === 'meet' || stage === 'arrange')) {
    const what = id.slice(4);
    if (m.flags[`seen.${what}`]) return;
    m.flags[`seen.${what}`] = true;
    say(c, what === 'photo' ? 'le01.v1.photo' : what === 'route' ? 'le01.v1.route' : 'le01.v1.object');
    if (what === 'chair') note(c, "Ellis's coat over the chair he sat in at every launch. Jonah wants it seen.");
    if (what === 'route') note(c, "Lenora's route card: the yard, the waterfront, South Ferry. Walking pace, water on her side, nobody overtakes the photograph.");
    if (stage === 'meet' && m.flags['seen.route'] && m.flags['seen.chair']) goto(c, 'arrange');
    return;
  }
  if (stage === 'arrange') {
    if (id === 'order-workmates' || id === 'order-sponsor') {
      const choice = id.slice(6);
      if (m.text.order === choice) return;
      m.text.order = choice; say(c, `le01.v1.order-${choice}`, { repeat: true });
      return;
    }
    if (id === 'seat-front' && !m.flags.frontRefused) {
      // Maud refuses the front seat. Her refusal is what puts the coat there instead.
      m.flags.frontRefused = true; m.text.maud = 'back'; m.text.coatRide = 'front';
      say(c, 'le01.v1.seat-front');
      note(c, "Maud refused the photograph car's front seat: \"That's Ellis's seat.\" The coat will ride there, with Maud behind it.");
      return;
    }
    if (id === 'seat-sedan' || id === 'seat-back') {
      m.text.maud = id === 'seat-sedan' ? 'sedan' : 'back';
      if (id === 'seat-sedan') say(c, 'le01.v1.seat-sedan', { repeat: true });
      else notice(c, 'Maud will ride in the back of the photograph car, beside Lenora.');
      return;
    }
    if (id === 'confirm' && m.text.order && m.text.maud) {
      m.text.coatRide ||= 'jonah';
      note(c, `Agreed with Lenora: ${m.text.order === 'sponsor' ? "Garin's sedan behind the photograph, then Wren's estate" : "Wren's estate behind the photograph, then Garin's sedan"}. Maud rides ${m.text.maud === 'sedan' ? "in Garin's sedan" : 'in the photograph car'}; the coat rides ${m.text.coatRide === 'front' ? 'on the empty front seat' : "over Jonah's arm"}.`);
      goto(c, 'stage');
    }
    return;
  }
  if (stage === 'rehearse' && m.flags.rehearsed && (id === 'route-water' || id === 'route-straight') && !m.text.route) {
    const choice = id.slice(6);
    if (!decide(c, 'route', () => {
      m.text.route = choice;
      say(c, `le01.v1.route-${choice}`);
      note(c, choice === 'water' ? "Route chosen: the long way, once round the yard where he worked, then the water on Lenora's side all the way." : "Route chosen: straight along the water, kinder on Maud's hip.");
    })) return;
    say(c, 'le01.v1.ribbon');
    note(c, 'Garin unpinned his company name from the lead ribbon and pinned it on the envelope board.');
    goto(c, 'sign', 'le01.v1.price');
    return;
  }
  if (stage === 'sign' && id === 'read-ack' && !m.flags.ackRead) {
    m.flags.ackRead = true; say(c, 'le01.v1.ack');
    note(c, 'Mara read the acknowledgment before Jonah signed it: callouts "as required until the advance is settled".');
    return;
  }
  if (stage === 'sign' && id === 'witness' && !m.flags.signed) {
    if (!decide(c, 'witness', () => { m.flags.signed = true; say(c, 'le01.v1.signed'); })) return;
    chapterEnd(c, `The procession is arranged and rehearsed: ${list(order(m).filter(slot => !lost(m, slot)).map(slot => CAR[slot]))}, the ${m.text.route === 'straight' ? 'straight way' : 'long way'} to South Ferry. Jonah signed Hookline's acknowledgment${m.flags.ackRead ? ' after Mara read it' : ''}. The empty chair and the coat stay between the working cars.`);
  }
}

function useTwo(c: LongCtx, id: string, stage: string): void {
  const m = c.run;
  if (stage === 'return' && id === 'read-ack') {
    m.flags.ack2 = true; say(c, 'le01.v2.pattern');
    note(c, m.flags.ackRead ? 'The same words Mara read before he signed. What they are used for is new: night callouts, as often as Hookline likes.'
      : 'Read now: callouts "as required until the advance is settled". No number, and no end.');
    goto(c, 'compare');
    return;
  }
  if (stage === 'compare' && (id === 'hear-garin' || id === 'hear-lenora')) {
    const slot = id.slice(5);
    if (m.flags[`heard.${slot}`]) return;
    m.flags[`heard.${slot}`] = true;
    say(c, slot === 'garin' ? 'le01.v2.offer' : 'le01.v2.lenora');
    if (m.flags['heard.garin'] && m.flags['heard.lenora']) {
      m.flags.heardBoth = true;
      note(c, "Three versions on the board: a quiet settlement with an end, a smaller procession of their own, or Garin's larger send-off and its price.");
      goto(c, 'reshape');
    }
    return;
  }
  if (stage === 'card' && id === 'place-card') { placeCard(c); return; }
  if (stage !== 'reshape' || m.text.terms) return;
  if (id === 'fold-chairs' && !m.flags.folded) { m.flags.folded = true; note(c, "Garin's good chairs are folded and stacked, off the plan."); return; }
  if (id.startsWith('plan-')) {
    const choice = id.slice(5);
    if (choice === 'independent' && !m.flags.smaller) { notice(c, "Try it smaller first: fold Garin's chairs and drive his sedan out of the bays, back into the yard."); return; }
    if (m.text.plan === choice) return;
    m.text.plan = choice; delete m.text['consent.lenora']; delete m.text['consent.jonah'];
    if (choice === 'sponsored') m.values.contribution = 0;
    notice(c, choice === 'quiet' ? 'On the board: a quiet settlement. No banner; the callouts stay, written down.'
      : choice === 'independent' ? "On the board: their own, smaller procession. Garin's chairs and banner go back." : "On the board: Garin's larger send-off, banner and good chairs, and Jonah on his callout list.");
    return;
  }
  if ((id === 'ask-lenora' || id === 'ask-jonah') && m.text.plan) {
    const slot = id.slice(4), p = m.text.plan;
    if (m.text[`consent.${slot}`] === 'yes') return;
    // A refusal is not the end of it: it shows the revision they would accept.
    const refuses = slot === 'jonah' && p === 'quiet' || slot === 'lenora' && p === 'sponsored';
    if (refuses && !m.flags[`revised.${slot}.${p}`]) {
      m.flags[`revised.${slot}.${p}`] = true;
      say(c, slot === 'jonah' ? 'le01.v2.jonah-revise' : 'le01.v2.lenora-revise', { repeat: true });
      note(c, slot === 'jonah' ? 'Jonah refused callouts with no end. Revised on the board: twelve, then a last one.' : "Lenora refused Garin's name on the photograph car. Revised on the board: the banner hangs on the yard wall, not on Ellis.");
      return;
    }
    m.text[`consent.${slot}`] = 'yes';
    say(c, `le01.v2.consent-${slot}`, { repeat: true });
    return;
  }
  if (id === 'contribute' && m.text.plan && m.text.plan !== 'sponsored') {
    m.values.contribution = m.values.contribution ? 0 : CONTRIBUTION;
    notice(c, m.values.contribution ? `Mara will put $${CONTRIBUTION} toward the advance when the terms are settled. It is not required.` : 'No contribution. The terms stand without it.');
    return;
  }
  if (id === 'agree' && m.text.plan && m.text['consent.lenora'] === 'yes' && m.text['consent.jonah'] === 'yes') {
    const p = m.text.plan, give = (m.values.contribution ?? 0) > 0 && c.s.player.cash >= CONTRIBUTION;
    if (p === 'independent' && !m.flags.sedanOut && !lost(m, 'sedan')) { notice(c, "Garin's sedan is still in the procession bays. Drive it back into the yard first."); return; }
    if (!decide(c, `terms-${p}`, () => {
      m.text.terms = p;
      m.values.contribution = give ? CONTRIBUTION : 0;
      if (give) c.s.player.cash -= CONTRIBUTION;
      say(c, `le01.v2.terms-${p}`);
      if (give) say(c, `le01.v2.contribute-${p}`);
      const effects = c.record.long?.effects;
      if (effects) for (const effect of [`LE01:obligation-${p}`, ...give ? ['LE01:contribution-60'] : []]) if (!effects.includes(effect)) effects.push(effect);
      note(c, p === 'quiet' ? `Settled: Jonah owes Hookline ${give ? 'ten' : 'twelve'} callouts${give ? `, two fewer for Mara's $${CONTRIBUTION}` : ''}, then nothing. Dated and signed. No banner.`
        : p === 'independent' ? `Settled: Garin's chairs and banner go back, and the advance becomes a loan with a schedule${give ? `, $${CONTRIBUTION} lighter for Mara's contribution` : ''}. The family leads its own procession.`
          : 'Settled: the banner on the yard wall, good chairs for everybody, and Jonah on the callout list. Everyone said yes knowing the price.');
      if (p !== 'independent' && m.flags.sedanOut) note(c, "Garin's sedan goes back in its bay for the procession.");
    })) return;
    goto(c, 'card');
  }
}
function placeCard(c: LongCtx): void {
  const m = c.run;
  if (m.flags.card || !vehicle(c, 'lead')) return;
  if (!decide(c, 'card', () => { m.flags.card = true; say(c, 'le01.v2.card'); })) return;
  const what: Record<string, string> = { quiet: 'A quiet settlement', independent: 'An independent procession', sponsored: "Garin's sponsored send-off" };
  chapterEnd(c, `${what[plan(m)]} is agreed and settled, with both Lenora's and Jonah's consent${m.values.contribution ? `, and Mara's $${CONTRIBUTION} toward the advance` : ''}. The route card is on the photograph car's dashboard.`);
}

function useThree(c: LongCtx, id: string, stage: string): void {
  const m = c.run, hands = m.text.hands ?? '';
  if (c.s.player.vehicleId) return;
  if (stage === 'assemble') {
    if (id === 'take-photo' && m.text.photo === 'stand' && !hands) { m.text.photo = 'hands'; m.text.hands = 'photo'; return; }
    if (id === 'load-photo' && m.text.photo === 'hands') { m.text.photo = 'lead'; m.text.hands = ''; note(c, 'The photograph rides on the back seat of the photograph car.'); return; }
    if (id === 'take-chair' && m.text.chair === 'yard' && m.text.coat !== 'chair' && !hands) { m.text.chair = 'hands'; m.text.hands = 'chair'; return; }
    if (id === 'load-chair' && m.text.chair === 'hands') {
      m.text.chair = carFor(m, 'jonah') === 'estate' ? 'estate' : 'lead'; m.text.hands = '';
      note(c, m.text.chair === 'estate' ? "His folding chair is in the boot of Wren's estate." : 'His folding chair rides on the back seat of the photograph car.');
    }
    return;
  }
  if (stage === 'arrival') {
    if (id === 'unload-photo' && m.text.photo === 'lead' && !hands) { m.text.photo = 'hands'; m.text.hands = 'photo'; return; }
    if (id === 'unload-chair' && (m.text.chair === 'estate' || m.text.chair === 'lead') && !hands) { m.text.chair = 'hands'; m.text.hands = 'chair'; return; }
    if (id === 'place-chair' && m.text.chair === 'hands' && m.text.chairSpot) {
      m.text.chair = 'table'; m.text.hands = '';
      note(c, `His chair is at the table, ${m.text.chairSpot === 'end' ? 'on the end by the water' : 'in the middle, between Lenora and Jonah'}.`);
      return;
    }
    if (id === 'place-photo' && m.text.photo === 'hands') { m.text.photo = 'table'; m.text.hands = ''; note(c, 'The photograph stands on the table, facing the water.'); }
    return;
  }
  if (stage === 'passage' && id === 'release' && !m.flags.released) {
    m.flags.released = true;
    say(c, 'le01.v3.release'); say(c, 'le01.v3.passage');
    finish(c);
  }
}
function finish(c: LongCtx): void {
  const m = c.run, p = plan(m), key = KEY[p];
  if (!key) return;
  say(c, `le01.end.${key}`);
  const effects = c.record.long?.effects;
  const effect = p === 'independent' ? 'LE01:recovery-favor' : p === 'sponsored' ? 'LE01:parking-favor' : '';
  if (effects && effect && !effects.includes(effect)) effects.push(effect);
  const cabs = CAST.filter(slot => m.flags[`cab.${slot}`]).map(slot => NAME[slot]);
  const wrecks = [...FOLLOWERS.filter(slot => lost(m, slot)).map(slot => CAR[slot]), ...m.flags.replaced ? ['the first loaner'] : []];
  const chair = m.text.chair === 'lost' ? 'His chair was lost on the way; the coat hangs on the quay rail instead.'
    : `His chair is ${m.text.chairSpot === 'end' ? 'on the end of the table, by the water' : 'in the middle of the table'}, the coat over it${m.flags.coatSmoke ? ', smelling of smoke' : ''}.`;
  const terms = p === 'quiet' ? `The family accepted a finite, disclosed obligation: ${m.values.contribution ? 'ten' : 'twelve'} callouts, then nothing, and no banner.`
    : p === 'independent' ? "Garin's chairs and banner went back; the family led a smaller procession of their own, in the order they chose."
      : "The family took Garin's larger send-off knowingly; Jonah is on the callout list, and says so.";
  conclude(c, key, TOTAL[p], `${terms} ${chair}${wrecks.length ? ` Wrecked on the way and left where they stopped: ${list(wrecks)}.` : ''}${cabs.length ? ` ${list(cabs)} came by cab.` : ''}`);
}

// ── Interruption ─────────────────────────────────────────────────────────────
function policy(c: LongCtx) {
  const m = c.run;
  if (m.flags.threat) return 'withdraw' as const;
  const moving = [...SLOTS, 'delivery'].some(slot => { const ride = vehicle(c, slot); return !!ride && ride.health > 0 && !stopped(ride); });
  if (moving) return 'atomic' as const;
  // A procession pauses only at a bay, with every car standing still in it.
  if (m.flags.procession) {
    const seq = sequence(m, m.episode), reached = m.values.reached ?? -1;
    if (!leadAt(vehicle(c, 'lead'), reached < 0 ? 'home' : seq[reached]) || FOLLOWERS.some(slot => m.flags[`rolling.${slot}`])) return 'atomic' as const;
  }
  return 'suspend' as const;
}
function warning(c: LongCtx): string {
  const m = c.run;
  return `If you leave, Lenora takes the arrangements back and the family carries on without you. Unspent money returns to their fund, and nothing is held without them.${m.values.contribution ? ` Your $${CONTRIBUTION} stays with the family.` : ''}`;
}
function withdraw(c: LongCtx): void {
  const m = c.run;
  for (const slot of [...SLOTS, 'delivery']) { const ride = vehicle(c, slot); if (ride && ride.id !== c.s.player.vehicleId) halt(ride); }
  if (up(who(c, 'lenora'))) say(c, 'le01.end.arrangements_returned');
  conclude(c, 'arrangements_returned', 0, `${m.flags.leadTwice ? 'The replacement loaner was wrecked too. ' : ''}Lenora took the route card back; the family will arrange it themselves. Unspent money went back to their fund, and nothing was held in secret.${m.values.contribution ? ` Mara's $${CONTRIBUTION} stays with the family.` : ''}`);
}

// ── Presentation ─────────────────────────────────────────────────────────────
/** The meal at the water as it stands: the table, a chair for everyone, his chair, his coat and the photograph. */
function meal(m: Memory): RarePropView[] {
  const p = plan(m), chair = m.text.chair ?? 'yard', coat = m.text.coat ?? 'chair', his = chairSpotAt(m, m.text.chairSpot ?? 'middle');
  const props = [prop('table', 'trestle-table', p === 'sponsored' ? 'The meal by the water · Hookline linen' : 'The meal by the water', TABLE, { heading: 0, variant: p === 'sponsored' ? 'sponsored' : 'meal' })];
  for (const name of seating(m)) {
    if (name === 'ellis') continue;
    props.push(prop(`seat-${name}`, 'folding-chair', name === 'spare' ? 'A spare chair' : 'A chair at the table', seatAt(m, name), { heading: SOUTH, variant: p === 'sponsored' ? 'sponsor' : 'plain' }));
  }
  if (chair === 'table') props.push(prop('his-chair', 'memorial-chair', coat === 'table' ? "Ellis's chair, his coat over it" : "Ellis's chair", his, { heading: SOUTH, variant: coat === 'table' ? 'coat' : 'empty' }));
  if (coat === 'rail') props.push(prop('coat-rail', 'memorial-chair', 'His coat on the quay rail', RAIL, { heading: SOUTH, variant: 'rail' }));
  if (m.text.photo === 'table') props.push(prop('photo-table', 'photo-stand', 'The photograph, facing the water', P(chair === 'table' ? his.x : TABLE.x, TABLE.z), { heading: SOUTH, y: .81, variant: 'small' }));
  return props;
}
function scene(v: LongViewCtx): LongScene {
  const run = v.run, record = v.record, m: Memory = run ?? record ?? { text: {}, flags: {}, values: {} }, ep = v.episode;
  const props: RarePropView[] = [], actors: RareCastView[] = [], targets: RareTarget[] = [];
  const completed = !run && !!record?.completed, ending = completed ? record?.long?.terminal || record?.long?.ending || '' : '';
  const started = !!run || (record?.episode ?? 0) > 0 || completed;
  const p = plan(m), me = v.s.player;
  const view = (slot: Person, at: Vec2, extra: Partial<RareCastView> = {}) => { const a = cast(v, slot, at, extra); if (a) actors.push(a); };
  const ride = (slot: string): VehicleState | undefined => v.s.vehicles.find(it => it.id === (m.text[`car.${slot}`] ?? slotId(ID, slot)));
  if (completed) {
    const lingering = CAST.filter(slot => v.s.peds.some(a => a.id === slotId(ID, slot) && a.health > 0 && gap(a, TABLE) < 30));
    if (KEY[p] === ending && lingering.length) {
      props.push(...meal(m));
      for (const slot of lingering) {
        const actor = v.s.peds.find(a => a.id === slotId(ID, slot))!;
        view(slot, actor, { pose: m.flags[`sat.${slot}`] && gap(actor, seatAt(m, slot)) < .8 ? 'sitting' : undefined });
      }
      return { phase: v.meta.outcomes[ending]?.title ?? v.def.title, progress: 1, props, actors, targets };
    }
    if (ending === 'quiet_settlement') {
      props.push(prop('name-chair', 'folding-chair', 'A folding chair · ELLIS VEY, nothing else', CHAIR, { heading: SOUTH, variant: 'name' }));
      view('jonah', P(CHAIR.x + 1.3, CHAIR.z + .9), { heading: WEST });
    } else if (ending === 'independent_procession') {
      props.push(prop('display', 'photo-stand', 'Anniversary display · the photograph and the order they drove in', PHOTO, { heading: SOUTH, variant: 'display' }));
      for (const [i, x] of [437.2, 438.5, 439.8].entries()) props.push(prop(`borrowed-${i}`, 'folding-chair', 'Borrowed chairs, set out in the order they drove', P(x, 65.2), { heading: SOUTH, variant: 'plain' }));
      view('jonah', P(441.2, 67.4), { heading: WEST });
    } else if (ending === 'sponsored_procession') {
      props.push(prop('banner', 'sponsor-banner', 'HOOKLINE MARINE · on the yard wall', BANNER, { heading: SOUTH }));
      for (const [i, x] of [437.2, 438.5, 439.8].entries()) props.push(prop(`good-${i}`, 'folding-chair', 'Good chairs · Hookline sponsor plate', P(x, 65.2), { heading: SOUTH, variant: 'sponsor' }));
      view('jonah', P(441.2, 67.4), { heading: WEST, pose: 'working' });
    } else if (ending === 'arrangements_returned') {
      props.push(prop('card', 'envelope-board', "Route card · crossed out and rewritten in Lenora's hand", BOARD, { heading: SOUTH, variant: 'returned' }));
    } else {
      props.push(prop('ribbon', 'car-ribbon', 'Cream ribbon, faded, still knotted round a bollard by the slips', P(427.4, 71.8), { heading: 0, variant: 'faded' }));
    }
    if (KEY[p] === ending && m.text.chair === 'table') {
      const spot = chairSpotAt(m, m.text.chairSpot ?? 'middle');
      props.push(prop('ferry-chair', 'folding-chair', 'A folding chair chained to the quay rail · a name on the back, nothing else', P(spot.x, 111.1), { heading: SOUTH, variant: 'name' }));
    }
    return { phase: v.meta.outcomes[ending]?.title ?? v.def.title, progress: 1, props, actors, targets };
  }

  const stage = run ? v.chapter.stages[run.stage] ?? '' : '';
  const live = (slot: Person): NpcState | undefined => { const a = run ? who({ s: v.s, run }, slot) : undefined; return up(a) && !riding(a) ? a : undefined; };
  const photo = m.text.photo ?? 'stand', chair = m.text.chair ?? 'yard', coat = m.text.coat ?? 'chair';
  // The yard frontage: the bays, the photograph, his chair and coat, the board and Garin's chairs.
  for (const [i, bay] of BAYS.home.entries()) props.push(prop(`bay-${i}`, 'lay-by', i ? `Procession bay ${i + 1}` : 'Procession bay 1 · the photograph car', bay, { heading: 0, variant: 'procession' }));
  if (photo === 'stand') props.push(prop('photo', 'photo-stand', 'Photograph · Ellis Vey on the east slips', PHOTO, { heading: SOUTH }));
  if (chair === 'yard') props.push(prop('chair', 'memorial-chair', coat === 'chair' ? "Ellis's chair, his coat over it" : "Ellis's chair", CHAIR, { heading: SOUTH, variant: coat === 'chair' ? 'coat' : 'empty' }));
  props.push(prop('board', 'envelope-board', m.text.terms ? 'Envelope board · the agreed terms, signed' : m.flags.signed ? 'Envelope board · the acknowledgment, signed' : 'Envelope board · ribbons, the route, envelopes',
    BOARD, { heading: SOUTH, variant: m.text.terms ? `terms-${m.text.terms}` : m.flags.signed ? 'signed' : m.text.route ? 'ribbon' : 'plain' }));
  const folded = !!m.flags.folded || p === 'independent';
  props.push(prop('stack', 'chair-stack', folded ? "Garin's good chairs, folded off the plan" : "Garin's good chairs", STACK, { heading: SOUTH, variant: folded ? 'folded' : 'sponsor' }));
  if (p === 'sponsored' && m.text.terms) props.push(prop('banner', 'sponsor-banner', 'HOOKLINE MARINE · on the yard wall, not on the cars', BANNER, { heading: SOUTH }));
  if (ep === 1 && !m.flags.heardBoth) { const sedan = ride('sedan'); if (sedan) props.push(prop('bucket', 'wash-bucket', 'A bucket and a sponge', kerb(sedan, 1.4, -2.2))); }
  // Cream ribbons on every car in the procession.
  for (const slot of SLOTS) {
    const it = ride(slot);
    if (it && it.health > 0 && !(slot === 'sedan' && p === 'independent' && m.text.terms)) props.push(prop(`ribbon-${slot}`, 'car-ribbon', 'Cream ribbon', it, { heading: it.heading }));
  }
  if (!started) {
    view('lenora', P(432.6, 71.6), { heading: SOUTH, pose: 'working' }); view('jonah', SPOT.jonah, { heading: SOUTH });
    view('wren', P(CHAIR.x - 1.2, CHAIR.z + 1.4), { heading: EAST, pose: 'working' });
    return { phase: v.paused ? 'Paused' : v.chapter.invitation, progress: 0, props, actors, targets };
  }
  const seq = sequence(m, ep);
  if (ep === 0 && (!run || stage === 'rehearse')) for (const [i, bay] of BAYS.back.entries()) props.push(prop(`back-${i}`, 'lay-by', 'Regroup bay', bay, { heading: 0, variant: 'regroup' }));
  if (ep === 2) {
    for (const name of seq.filter(n => n !== 'ferry')) for (const [i, bay] of BAYS[name].entries()) props.push(prop(`${name}-${i}`, 'lay-by', 'Regroup bay', bay, { heading: 0, variant: 'regroup' }));
    for (const [i, bay] of BAYS.ferry.entries()) props.push(prop(`ferry-${i}`, 'lay-by', i ? 'South Ferry arrival bay' : 'South Ferry · the photograph car', bay, { heading: Math.PI / 2, variant: 'procession' }));
    props.push(...meal(m));
  }
  // What Mara is carrying rides in front of her.
  const ahead = P(me.x + Math.sin(me.heading) * .55, me.z - Math.cos(me.heading) * .55);
  if (run && !me.vehicleId && m.text.hands === 'chair') props.push(prop('carried-chair', 'memorial-chair', "Ellis's chair, folded", ahead, { heading: me.heading, y: .35, variant: 'folded' }));
  if (run && !me.vehicleId && m.text.hands === 'photo') props.push(prop('carried-photo', 'photo-stand', 'The photograph', ahead, { heading: me.heading, y: .55, variant: 'small' }));
  if (!run) return { phase: v.paused ? 'Paused' : v.chapter.invitation, progress: (record?.episode ?? 0) / 3, props, actors, targets };

  for (const slot of CAST) {
    const actor = who({ s: v.s, run }, slot);
    if (actor) view(slot, actor, { pose: run.flags[`sat.${slot}`] && !actor.moving ? 'sitting' : undefined });
  }
  const T = (id: string, label: string, at: Vec2, radius = 1.1, inVehicle = false) => targets.push(target(id, label, at, radius, inVehicle));
  if (run.flags.threat || v.s.wanted.phase !== 'clear') {
    const lenora = live('lenora');
    if (run.flags.threat && lenora) T('calm', 'Put the weapon away, then talk to Lenora', lenora, 1.6);
    return { phase: run.flags.threat ? 'A weapon is out. Everyone has stepped away from the cars.' : 'Police are coming through. The procession holds where it is.',
      progress: run.progress, props, actors, targets, pressure: run.flags.threat ? 'Holster, then talk to Lenora.' : 'Lose the pursuit, then come back to the cars.' };
  }
  const lead = ride('lead');
  let phase = v.chapter.directions, hint: string | undefined;
  if (run.flags.awaitingLoaner) hint = `A replacement loaner is on its way to ${BAY_LABEL[loanerBay({ run })]}.`;
  if (ep === 0) {
    if (stage === 'meet' || stage === 'arrange') {
      if (!run.flags['seen.photo']) T('see-photo', 'Look at the photograph · optional', P(PHOTO.x, PHOTO.z + 1.1), .8);
      if (!run.flags['seen.route']) T('see-route', "Read Lenora's handwritten route", P(BOARD.x - .5, BOARD.z + 1.1), .8);
      if (!run.flags['seen.chair']) T('see-chair', 'Look at the coat on the empty chair', P(CHAIR.x, CHAIR.z + 1.1), .8);
    }
    if (stage === 'meet') phase = 'Meet the family. Read the route, and look at the coat on the empty chair.';
    else if (stage === 'arrange') {
      T('order-workmates', `${run.text.order === 'workmates' ? '✓ ' : ''}Order: his workmates behind the photograph · Lenora's wish`, P(BOARD.x - 1.1, BOARD.z + 1.6), .7);
      T('order-sponsor', `${run.text.order === 'sponsor' ? '✓ ' : ''}Order: Garin's sedan behind the photograph · Garin's wish`, P(BOARD.x + 1.1, BOARD.z + 1.6), .7);
      const maud = live('maud');
      if (maud && !run.flags.frontRefused) T('seat-front', "Offer Maud the photograph car's front seat", P(maud.x + 1, maud.z - .6), .6);
      if (maud) T('seat-sedan', `${run.text.maud === 'sedan' ? '✓ ' : ''}Offer Maud the back of Garin's sedan`, P(maud.x + 1, maud.z + .7), .6);
      if (maud) T('seat-back', `${run.text.maud === 'back' ? '✓ ' : ''}Maud rides in the back of the photograph car`, P(maud.x - .2, maud.z + 1.3), .6);
      const lenora = live('lenora');
      if (lenora && run.text.order && run.text.maud) T('confirm', 'Agree the order and the seats with Lenora', lenora, 1.1);
      phase = 'Settle the order of the cars and where Maud rides. Nothing is fixed until Lenora agrees it.';
    } else if (stage === 'stage') {
      const line = order(run), left = FOLLOWERS.filter(slot => line.includes(slot) && !run.flags[`bayed.${slot}`] && !lost(run, slot));
      for (const slot of left) props.push(prop(`goal-${slot}`, 'lay-by', `${cap(CAR[slot])} goes here`, BAYS.home[line.indexOf(slot)], { heading: 0, variant: 'goal' }));
      phase = left.length ? `Drive ${list(left.map(slot => CAR[slot]))} out of the yard into ${left.length > 1 ? 'their bays' : 'its bay'} at the kerb, facing the way traffic runs, and step out.` : 'Step out of the car.';
      hint = 'Bay 1 is the photograph car. Each bay counts once its car stands in it, facing west, and you have stepped out.';
    } else if (stage === 'rehearse') {
      const reached = run.values.reached ?? -1;
      if (run.flags.rehearsed && !run.text.route) {
        T('route-water', 'Route: the long way · once round the yard, then the water', P(BOARD.x - .9, BOARD.z + 1.5), .7);
        T('route-straight', "Route: straight along the water · kinder on Maud's hip", P(BOARD.x + .9, BOARD.z + 1.5), .7);
        phase = 'Choose the route for the day itself with Lenora. Neither is the right answer; they suit different people.';
      } else if (lead && me.vehicleId !== lead.id && reached < 0) phase = 'Get in the photograph car. Garin and Wren will follow you round the block.';
      else if (reached < 0) phase = 'Lead them at walking pace: west, right up the side street, then right into the regroup bay on the back avenue.';
      else if (!run.flags.deliveryPassed) { phase = 'Pull into the front of the regroup bay and let the delivery through.'; if (!gathered({ run }, 'back')) hint = 'The others are still on their way to the bay.'; }
      else if (!run.flags.rehearsed) phase = 'Round the block and back into the first bay at the yard. Then step out.';
    } else if (stage === 'sign') {
      if (!run.flags.ackRead) T('read-ack', 'Read the acknowledgment · optional', P(BOARD.x + .4, BOARD.z + 1.1), .8);
      const jonah = live('jonah');
      if (jonah) T('witness', 'Witness Jonah signing', jonah, 1.1);
      phase = 'Garin has an acknowledgment for Jonah to sign. Read it if you like; it says what it says.';
    }
  } else if (ep === 1) {
    if (stage === 'return') { T('read-ack', 'Read what Jonah signed', P(BOARD.x, BOARD.z + 1.1), .8); phase = "Jonah is washing Garin's sedan. Read what he signed."; }
    else if (stage === 'compare') {
      const garin = live('garin'), lenora = live('lenora');
      if (garin && !run.flags['heard.garin']) T('hear-garin', 'Let Garin say his piece', garin, 1.1);
      if (lenora && !run.flags['heard.lenora']) T('hear-lenora', 'Let Lenora say hers', lenora, 1.1);
      phase = 'Let each of them speak, without interruption.';
    } else if (stage === 'reshape') {
      if (!run.flags.folded) T('fold-chairs', "Fold Garin's chairs off the plan · try it smaller", P(STACK.x - .2, STACK.z + 1.2), .8);
      const labels: Record<string, string> = {
        quiet: `Quiet settlement · no banner, a finite obligation · $${TOTAL.quiet}`, independent: `Their own procession · sponsor assets back · $${TOTAL.independent}`,
        sponsored: `Garin's send-off · banner, chairs, his callout list · $${TOTAL.sponsored}`,
      };
      if (!run.text.terms) for (const [i, k] of ['quiet', 'independent', 'sponsored'].entries()) T(`plan-${k}`, `${run.text.plan === k ? '✓ ' : ''}${labels[k]}`, P(BOARD.x - 1.5 + i * 1.5, BOARD.z + 1.6), .6);
      const lenora = live('lenora'), jonah = live('jonah'), garin = live('garin');
      if (run.text.plan && !run.text.terms) {
        if (lenora && run.text['consent.lenora'] !== 'yes') T('ask-lenora', 'Ask Lenora', lenora, 1.1);
        if (jonah && run.text['consent.jonah'] !== 'yes') T('ask-jonah', 'Ask Jonah', jonah, 1.1);
        if (run.text.plan !== 'sponsored' && (v.s.player.cash >= CONTRIBUTION || run.values.contribution))
          T('contribute', run.values.contribution ? `✓ $${CONTRIBUTION} toward the advance · tap to take it back` : `Put $${CONTRIBUTION} toward the advance · optional · you have $${v.s.player.cash}`, P(BOARD.x, BOARD.z + 2.6), .6);
        if (garin && run.text['consent.lenora'] === 'yes' && run.text['consent.jonah'] === 'yes') T('agree', `Settle it with Garin · ${run.text.plan}${run.values.contribution ? ` · pay $${CONTRIBUTION}` : ''}`, garin, 1.1);
      }
      phase = !run.text.plan ? 'Put the version the family wants on the board. If they want it smaller, try it smaller first.' : 'Both Lenora and Jonah have to say yes. A no shows you what they would accept instead.';
      if (run.text.plan === 'independent' && !run.flags.sedanOut && !lost(run, 'sedan')) hint = "Drive Garin's sedan out of the bays and back into the yard.";
    } else if (stage === 'card') {
      if (lead) T('place-card', "Put the route card on the photograph car's dashboard", kerb(lead, 1.6, 1.2), .9);
      phase = 'Put the agreed route card in the photograph car.';
    }
  } else if (stage === 'assemble') {
    const line = order(run), missing = line.filter(slot => slot !== 'lead' && !lost(run, slot) && !run.flags[`bayed.${slot}`]);
    const hands = run.text.hands ?? '', estate = ride('estate');
    if (photo === 'stand' && !hands) T('take-photo', 'Pick up the photograph', P(PHOTO.x, PHOTO.z + 1), .8);
    if (photo === 'hands' && lead) T('load-photo', 'Lay the photograph on the back seat of the photograph car', kerb(lead, 1.7, -.8), .9);
    if (chair === 'yard' && coat !== 'chair' && !hands) T('take-chair', "Pick up Ellis's folding chair", P(CHAIR.x, CHAIR.z + 1), .8);
    const holder = chair === 'hands' ? (carFor(run, 'jonah') === 'estate' ? estate : lead) : undefined;
    if (holder) T('load-chair', holder === estate ? "Put the chair in the estate's boot" : 'Put the chair on the back seat of the photograph car', holder === estate ? kerb(holder, 1.7, -2.1) : kerb(holder, 1.7, -.8), .9);
    if (missing.length) phase = `Put ${list(missing.map(slot => CAR[slot]))} back in ${missing.length > 1 ? 'their bays' : 'its bay'}, in the agreed order.`;
    else if (photo !== 'lead' || !['estate', 'lead', 'lost'].includes(chair)) phase = 'Load the photograph and his chair. Jonah carries the coat himself.';
    else if (lead && me.vehicleId !== lead.id) phase = 'Everyone is getting in. Take the wheel of the photograph car.';
    else phase = 'Wait while everyone is seated. Nobody gets into a moving car.';
  } else if (stage === 'procession') {
    const reached = run.values.reached ?? -1, here = reached >= 0 ? seq[reached] : 'home', next = seq[Math.min(seq.length - 1, reached + 1)];
    const atBay = reached >= 0 && leadAt(lead, here) && here !== 'ferry' && !run.flags[`accounted.${here}`];
    phase = atBay ? `Hold in ${BAY_LABEL[here]} until everyone is accounted for.`
      : next === 'ferry' ? 'On to South Ferry: left down the quay road to the water, and pull in at the kerb.'
        : `Walking pace to ${BAY_LABEL[next]}${next === 'back' ? ': west, right up the side street, right again' : next === 'r2' && here === 'back' ? ': once round the yard, then west along the water' : ', west along the water'}.`;
    if (here === 'ferry' && leadAt(lead, 'ferry')) phase = 'Wait at the water for every car to come in.';
    hint ??= 'Nobody overtakes the photograph. If they lose you, they hold at the next bay.';
  } else if (stage === 'arrival') {
    const hands = run.text.hands ?? '', holder = chair === 'estate' ? ride('estate') : chair === 'lead' ? lead : undefined;
    if (holder && !hands) T('unload-chair', `Take Ellis's chair out of ${chair === 'estate' ? "the estate's boot" : 'the photograph car'}`, holder === lead ? kerb(holder, 1.7, -.8) : kerb(holder, 1.7, -2.1), .9);
    if (photo === 'lead' && lead && !hands) T('unload-photo', 'Take the photograph out of the car', kerb(lead, 1.7, -.8), .9);
    if (chair === 'hands' && run.text.chairSpot) T('place-chair', run.text.chairSpot === 'end' ? 'Set his chair on the end, by the water' : 'Set his chair in the middle, between them', P(chairSpotAt(run, run.text.chairSpot).x, SEAT_Z - .9), .7);
    if (photo === 'hands') T('place-photo', 'Stand the photograph on the table, facing the water', P(chair === 'table' ? chairSpotAt(run, run.text.chairSpot ?? 'middle').x : TABLE.x, SEAT_Z - .9), .7);
    phase = chair === 'hands' && !run.text.chairSpot ? 'Carry his chair down to the table at the water. Lenora will say where it goes.'
      : chair === 'estate' || chair === 'lead' ? 'Everyone out. His chair is in the car that carried it.'
        : photo !== 'table' ? 'Bring the photograph to the table.' : chair === 'table' && coat !== 'table' ? 'Jonah brings the coat.' : 'Join them at the table.';
    if (chair === 'hands' && !run.text.chairSpot) hint = 'The table is on the quay at the end of the road, every chair facing the water.';
  } else if (stage === 'passage') {
    const wren = live('wren') ?? live('garin');
    if (wren) T('release', 'Thank the drivers and let them go', wren, 1.3);
    phase = 'Let the drivers go. Nobody has to make a speech.';
  }
  return { phase, progress: run.progress, props, actors, targets, pressure: hint };
}

/** A procession paused at a regroup bay or the ferry waits there; back in the yard bays it waits at the forecourt. */
function where(c: LongCtx): string | undefined {
  const m = c.run, reached = m.values.reached ?? -1;
  if (!m.flags.procession || reached < 0) return undefined;
  const bay = sequence(m, m.episode)[reached];
  return bay && bay !== 'home' ? BAY_LABEL[bay] : undefined;
}

registerLong(ID, {
  setup, step, use, scene, policy, warning, withdraw, world, where,
  cast: () => CAST,
});
