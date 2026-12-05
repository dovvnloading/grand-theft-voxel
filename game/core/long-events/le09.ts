import { registerLong, type LongScene, type LongViewCtx } from './registry';
import {
  alight, car, cast, chapterEnd, conclude, dead, decide, escort, face, gap, goto, note, notice, offset, person, playerCar,
  prop, rarePlayer, riding, say, slotId, stageName, stopped, target, vehicle, walk, wear, who, type LongCtx,
} from './kit';
import type { RareCastView, RareDirectorHooks, RarePropView, RareRecord, RareTarget } from '../../rare-types';
import type { GameState, NpcState, Vec2, VehicleState, WorldDefinition } from '../types';

/**
 * LE09 — A Place at the Table. Esther Mott turns the west apron of Highwater Gardens into a staff banquet,
 * paid for out of an envelope that belongs to Sabine Merrit's office. Mara parks the loaned cars, sets the
 * table, serves it, and is in the room when the money and the late arrival have to be settled.
 * Facts: loc.<tables|chairs1|chairs2|counter|cloth|spare>, carry, from.<item>, counter (kerb|back), test, revised,
 * seat.<lotte|cass|femi|esther|mara|bea> (N1..S3), met.<slot>, mara (sit|work), contributed, spent, fromEnvelope, balance,
 * guest, sabine (seated|path|edge|welcome), advocated, served.<slot>, ledgerRead, memoSeen, held, heard.<private|quiet>,
 * plan (collective|private|quiet), consent.<slot>, sabineStance, settled, wagesPaid, envelope (face|held|returned|applied),
 * attend.<slot>, aboard.<slot>, revise (spare|mara|sabine), shift.<slot>, spareAt (van|carried|foot), cleared,
 * linus (joined|declined), welcome, maraAnswer, threatened, foodLost, left.<slot>, sat.<slot>, ride.<car>.
 */
const ID = 'LE09';
const NORTH = 0, SOUTH = Math.PI, EAST = Math.PI / 2, WEST = -Math.PI / 2;
type Memory = { text: Record<string, string>; flags: Record<string, boolean>; values: Record<string, number> };
type Place = 'N1' | 'N2' | 'N3' | 'S2' | 'S3';
type Staff = 'lotte' | 'femi' | 'cass';
type Diner = Staff | 'esther';
type Plan = 'collective' | 'private' | 'quiet';
type Pose = Vec2 & { h: number };
const P = (x: number, z: number): Vec2 => ({ x, z });
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

const CAST = ['esther', 'sabine', 'arlo', 'lotte', 'femi', 'cass', 'linus'] as const;
const STAFF: readonly Staff[] = ['lotte', 'cass', 'femi'];
const DINERS: readonly Diner[] = ['lotte', 'femi', 'cass', 'esther'];
const FIRST: Record<string, string> = { esther: 'Esther', sabine: 'Sabine', arlo: 'Arlo', lotte: 'Lotte', femi: 'Femi', cass: 'Cass', linus: 'Linus', mara: 'Mara', bea: 'Bea' };
const KEY: Record<Plan, string> = { collective: 'collective_settlement', private: 'private_restitution', quiet: 'quiet_sponsorship' };
const ENVELOPE = 500, SUPPER = 180, CONTRIBUTION = 40, WAGES = 1200, DISCRETION = 100;
const HOURS: Record<string, number> = { lotte: 14, femi: 17, cass: 9, esther: 16, linus: 24 };

// ── The apron ───────────────────────────────────────────────────────────────
const TABLE = P(-370.5, -580.5);
const PLACES: readonly Place[] = ['N1', 'N2', 'N3', 'S2', 'S3'];
const SEAT: Record<Place | 'HEAD' | 'FOOT', Pose> = {
  N1: { x: -371.7, z: -581.35, h: SOUTH }, N2: { x: -370.5, z: -581.35, h: SOUTH }, N3: { x: -369.3, z: -581.35, h: SOUTH },
  S2: { x: -370.5, z: -579.65, h: NORTH }, S3: { x: -369.3, z: -579.65, h: NORTH },
  HEAD: { x: -372.75, z: -580.5, h: EAST }, FOOT: { x: -368.25, z: -580.5, h: WEST },
};
/** Same-side neighbours: Femi wants the chair beside Cass, not across from her. */
const BESIDE: Record<Place, readonly Place[]> = { N1: ['N2'], N2: ['N1', 'N3'], N3: ['N2'], S2: ['S3'], S3: ['S2'] };
const COUNTER: Record<'kerb' | 'back', Pose> = { kerb: { x: -367.3, z: -574.4, h: SOUTH }, back: { x: -370.5, z: -583.6, h: SOUTH } };
const LOTTE_COUNTER = P(-370.5, -584.55);
const BAY_A: Pose = { x: -379.6, z: -574.5, h: NORTH }, BAY_B: Pose = { x: -376.2, z: -574.5, h: NORTH };
const WAGON_GATE: Pose = { x: -394.6, z: -597, h: SOUTH }, VAN_GATE: Pose = { x: -394.6, z: -604, h: SOUTH };
const DROP = P(-367.5, -565.2), DOOR = P(-367.5, -567.9), MOUTH = P(-367.4, -577.4), TABLE_SE = P(-368.6, -578.85);
const BLOCK_STOP = P(-367.45, -572.9);
const WALK_LINE: readonly Vec2[] = [DOOR, MOUTH, TABLE_SE];
const ESTHER_GATE = P(-392.4, -599.4), LINUS_GATE = P(-392.4, -596.4), LOTTE_REHEARSE = P(-370.5, -578.3);
const ESTHER_HOST = P(-367.5, -583.5);
const EAST_IN = P(-338, -568.4);
const CASS_WAIT = P(-366.1, -578.6), FEMI_WAIT = P(-366.3, -577.4);
const SABINE_MEET = P(-366.6, -576.3), PATH = P(-365.1, -580.4), EDGE = P(-366.2, -583.2);
const ARLO_SPOT = P(-366.2, -579.9), LINUS_WAIT = P(-366.0, -577.6);
const PICKUP = P(-352, -645.2), RIDER: Record<'femi' | 'cass', Vec2> = { femi: P(-353.2, -649.3), cass: P(-350.8, -649.3) };
/** Anything parked here sits between the table and the city. */
const inView = (p: Vec2): boolean => p.x > -374 && p.x < -362.5 && p.z > -571.5 && p.z < -559;
/** Things laid on the cloth, and things on the counter top. */
const ON_TABLE = .76, ON_COUNTER = .95;
const MODEL: Record<'wagon' | 'van', string> = { wagon: 'crown-wagon', van: 'union-panel' };
const LABEL: Record<string, string> = {
  tables: 'The folding tables', chairs1: 'Three folding chairs', chairs2: 'Three more chairs', counter: 'The supper counter',
  cloth: 'The good tablecloth', spare: 'The authorized spare chair', tray: 'A tray', plate: 'A plate',
};
const WAGON_LOAD = ['tables', 'chairs1', 'chairs2', 'cloth'], VAN_LOAD = ['counter', 'spare'];

// ── Memory helpers ──────────────────────────────────────────────────────────
const where = (m: Memory, key: string): string => m.text[`loc.${key}`] ?? '';
const carrying = (c: LongCtx): string => c.run.text.carry ?? '';
const plan = (m: Memory): Plan | '' => (m.text.plan ?? '') as Plan | '';
const seatOf = (m: Memory, slot: string): Place | '' => (m.text[`seat.${slot}`] ?? '') as Place | '';
const taken = (m: Memory): Place[] => ['lotte', 'cass', 'femi', 'esther', 'mara', 'bea', 'linus'].map(slot => seatOf(m, slot)).filter(Boolean) as Place[];
const freePlaces = (m: Memory): Place[] => PLACES.filter(place => !taken(m).includes(place));
const needsMet = (m: Memory): number => STAFF.filter(slot => m.text[`met.${slot}`] === 'yes').length;
const counterAt = (m: Memory): 'kerb' | 'back' | '' => where(m, 'counter') === 'kerb' ? 'kerb' : where(m, 'counter') === 'back' ? 'back' : '';
const ride = (c: { s: GameState; run: Memory & LongCtx['run'] }, slot: 'wagon' | 'van'): VehicleState | undefined => vehicle(c, c.run.text[`ride.${slot}`] || slot);
const tail = (v: { x: number; z: number; heading: number }): Vec2 => ({ x: v.x - Math.sin(v.heading) * 2.9, z: v.z + Math.cos(v.heading) * 2.9 });
const ahead = (a: { x: number; z: number; heading: number }, d: number): Vec2 => ({ x: a.x + Math.sin(a.heading) * d, z: a.z - Math.cos(a.heading) * d });
const list = (names: readonly string[]): string => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
const attending = (m: Memory, slot: Staff): boolean => m.text[`consent.${slot}`] !== 'decline';
/** A place laid at the table, by whom it is kept, and where the chair stands. */
function placeAt(p: Place | 'HEAD' | 'FOOT'): Pose { return SEAT[p]; }
/** On the scene: alive, standing here, and not walking away. */
function present(c: { s: GameState; run: LongCtx['run'] }, slot: string): boolean {
  const actor = who(c, slot);
  return !!actor && actor.health > 0 && !c.run.flags[`left.${slot}`];
}
/** Where a guest's chair is tonight, if they have one at the table. */
function chairOf(m: Memory, slot: string): Pose | null {
  if (slot === 'sabine') return m.text.welcome === 'sabine-sit' ? placeAt(seatOf(m, 'bea') || 'N1') : m.text.sabine === 'seated' ? SEAT.FOOT : null;
  if (slot === 'linus') {
    if (m.text.linus !== 'joined') return null;
    return m.text.revise === 'mara' ? placeAt(seatOf(m, 'mara') || 'N1') : SEAT.FOOT;
  }
  const place = seatOf(m, slot);
  return place ? placeAt(place) : null;
}
/** A point inside a parked car's footprint, with a little elbow room. */
function inCar(v: VehicleState, p: Vec2, pad = .45): boolean {
  const dx = p.x - v.x, dz = p.z - v.z, fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
  return Math.abs(dx * fx + dz * fz) < 2.45 + pad && Math.abs(dx * fz - dz * fx) < 1.0 + pad;
}
/** A walk never cuts through the counter behind the table: it goes round whichever end is nearer. */
function aroundCounter(m: Memory, from: Vec2, to: Vec2): Vec2 {
  if (counterAt(m) !== 'back') return to;
  const k = COUNTER.back, north = (p: Vec2): boolean => p.z < k.z - .35, south = (p: Vec2): boolean => p.z > k.z + .35;
  if (!(north(from) && south(to) || south(from) && north(to))) return to;
  const t = (k.z - from.z) / (to.z - from.z), x = from.x + (to.x - from.x) * t;
  if (Math.abs(x - k.x) > 1.15) return to;
  return P((from.x + to.x) / 2 < k.x ? k.x - 1.5 : k.x + 1.5, k.z);
}
/** The open end of the table, wide of the foot chair, in line with the walks behind each row of chairs. */
const NE = P(-367.15, -582.45), SE = P(-367.15, -578.55);
/** Where a guest stands to step into a side chair: a pace behind it, clear of the chairs beside. */
const behind = (chair: Pose): Vec2 => P(chair.x, chair.z < TABLE.z ? chair.z - 1.1 : chair.z + 1.1);
/** True when a straight walk keeps off the table and, unless it ends there, wide of whoever sits at its foot. */
function clearLine(a: Vec2, b: Vec2): boolean {
  const n = Math.max(2, Math.ceil(gap(a, b) / .25)), toFoot = gap(b, SEAT.FOOT) < .3;
  for (let i = 1; i < n; i++) {
    const p = P(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n);
    if (Math.abs(p.x - TABLE.x) < 1.95 && Math.abs(p.z - TABLE.z) < .62) return false;
    if (!toFoot && gap(a, SEAT.FOOT) > .3 && gap(p, SEAT.FOOT) < .95) return false;
  }
  return true;
}
/**
 * The next point on the way to a chair. A side chair is entered from a pace behind it, along the walk behind
 * its row, so nobody threads between seated backs; the far side is reached round the table's open end.
 */
function seatWay(actor: Vec2, chair: Pose): Vec2 {
  const side = chair !== SEAT.FOOT && chair !== SEAT.HEAD, goal = side ? behind(chair) : chair;
  const outward = chair.z < TABLE.z ? actor.z <= chair.z + .05 : actor.z >= chair.z - .05;
  if (side && outward && Math.abs(actor.x - chair.x) < .45 && gap(actor, chair) < 1.5) return chair;
  if (clearLine(actor, goal)) return goal;
  const corner = chair.z < TABLE.z ? NE : SE, near = chair.z < TABLE.z ? SE : NE;
  return clearLine(actor, corner) ? corner : near;
}
/** The first car standing in the walk from the drop-off door to the table, if any. */
function blockingCar(c: LongCtx): VehicleState | undefined {
  const points: Vec2[] = [];
  for (let k = 0; k < WALK_LINE.length - 1; k++) {
    const a = WALK_LINE[k], b = WALK_LINE[k + 1], n = Math.ceil(gap(a, b) / .7);
    for (let i = 0; i <= n; i++) points.push(P(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n));
  }
  return c.s.vehicles.find(v => v.health > 0 && points.some(p => inCar(v, p)));
}

// ── Carrying ────────────────────────────────────────────────────────────────
function lift(c: LongCtx, key: string): void {
  if (carrying(c)) return;
  c.run.text.carry = key; c.run.text[`from.${key}`] = where(c.run, key); c.run.text[`loc.${key}`] = 'carried';
}
function put(c: LongCtx, place: string): string {
  const key = carrying(c);
  if (!key) return '';
  c.run.text[`loc.${key}`] = place; c.run.text.carry = '';
  return key;
}
/** Whatever Mara is holding goes back where she picked it up. A plate goes back to the counter. */
function drop(c: LongCtx): void {
  const key = carrying(c);
  if (!key) return;
  if (key !== 'plate' && key !== 'tray') c.run.text[`loc.${key}`] = c.run.text[`from.${key}`] || 'wagon';
  c.run.text.carry = '';
}
function depart(c: LongCtx, slot: string): void {
  if (c.run.flags[`left.${slot}`]) return;
  c.run.flags[`left.${slot}`] = true; c.run.values[`exit.${slot}`] = 0;
}

// ── Setup ───────────────────────────────────────────────────────────────────
function cars(c: LongCtx, ep: number, stage: string): boolean {
  const m = c.run;
  for (const slot of ['wagon', 'van'] as const) {
    let found = ride(c, slot);
    if (found && found.health <= 0) { replaceCar(c, slot); found = undefined; }
    if (found) continue;
    const pose = ep === 0 && stage === 'cars' ? (slot === 'wagon' ? WAGON_GATE : VAN_GATE) : slot === 'wagon' ? BAY_A : BAY_B;
    if (!car(c, m.text[`ride.${slot}`] || slot, MODEL[slot], pose, pose.h)) return false;
  }
  return true;
}
function replaceCar(c: LongCtx, slot: 'wagon' | 'van'): void {
  const m = c.run, n = (m.values[`cars.${slot}`] ?? 0) + 1;
  m.values[`cars.${slot}`] = n; m.text[`ride.${slot}`] = `${slot}${n + 1}`;
}
function setup(c: LongCtx, fresh: boolean): boolean {
  const m = c.run, ep = m.episode, stage = stageName(c);
  if (!cars(c, ep, stage)) return false;
  if (!fresh) drop(c);
  if (fresh) {
    for (const slot of CAST) { delete m.flags[`left.${slot}`]; delete m.values[`exit.${slot}`]; delete m.flags[`sat.${slot}`]; }
    // A new evening: yesterday's figures do not linger where they stood. Everyone is placed fresh below.
    if (ep > 0) for (const slot of CAST) { const stale = who(c, slot); if (stale && !riding(stale)) c.s.peds = c.s.peds.filter(item => item !== stale); }
    if (ep === 2) { delete m.flags.arloHere; delete m.flags.arloSaid; }
    m.text.carry = '';
  }
  if (ep === 0) {
    if (fresh) {
      Object.assign(m.text, { 'loc.tables': 'wagon', 'loc.chairs1': 'wagon', 'loc.chairs2': 'wagon', 'loc.cloth': 'wagon', 'loc.counter': 'van', 'loc.spare': 'van' });
      note(c, "Esther Mott is setting a supper for the staff of the Highwater houses, on the garden apron, with two loaned cars.");
    }
    person(c, 'esther', stage === 'cars' ? ESTHER_GATE : MOUTH, EAST);
    person(c, 'lotte', counterAt(m) === 'back' ? LOTTE_COUNTER : LOTTE_REHEARSE, NORTH);
    if (stage === 'cars' && fresh) { person(c, 'linus', LINUS_GATE, SOUTH); depart(c, 'linus'); }
    if (['seats', 'envelope', 'supper'].includes(stage)) {
      for (const slot of ['cass', 'femi'] as const) {
        const chair = chairOf(m, slot);
        person(c, slot, chair ?? (slot === 'cass' ? CASS_WAIT : FEMI_WAIT), chair?.h ?? WEST);
      }
    }
  } else {
    if (fresh) {
      Object.assign(m.text, { 'loc.tables': 'set', 'loc.chairs1': 'set', 'loc.chairs2': 'set', 'loc.cloth': 'set', 'loc.counter': 'back' });
      if (m.text.sabine !== 'seated') m.text['loc.spare'] = 'van';
      // Tonight's plates are new plates: yesterday's serving does not count.
      if (ep === 2) { m.text.spareAt = m.text.sabine === 'seated' ? 'foot' : 'van'; for (const slot of [...DINERS, 'sabine', 'linus']) delete m.flags[`served.${slot}`]; }
    }
    person(c, 'esther', chairOf(m, 'esther') ?? ESTHER_HOST, SOUTH);
    person(c, 'lotte', ep === 2 && !m.flags['served.all'] ? LOTTE_COUNTER : chairOf(m, 'lotte') ?? LOTTE_COUNTER, SOUTH);
    for (const slot of ['femi', 'cass'] as const) {
      if (ep === 2 && (!attending(m, slot) || !m.flags[`home.${slot}`])) {
        if (attending(m, slot) && !m.flags[`home.${slot}`] && !m.flags[`aboard.${slot}`]) person(c, slot, RIDER[slot], SOUTH);
        continue;
      }
      const chair = chairOf(m, slot);
      person(c, slot, chair ?? (slot === 'cass' ? CASS_WAIT : FEMI_WAIT), chair?.h ?? WEST);
    }
    if (ep === 1 && m.text.guest) person(c, 'sabine', m.text.sabine === 'seated' ? SEAT.FOOT : m.text.sabine === 'path' ? PATH : SABINE_MEET, WEST);
    if (ep === 2) person(c, 'sabine', m.text.sabine === 'seated' ? SEAT.FOOT : PATH, WEST);
    if (ep === 1 && m.flags.arloHere && !m.flags['left.arlo']) person(c, 'arlo', ARLO_SPOT, WEST);
    if (ep === 2 && m.flags.linusHere && !m.flags['left.linus']) person(c, 'linus', chairOf(m, 'linus') ?? LINUS_WAIT, WEST);
    if (ep === 2 && m.flags.arloHere && !m.flags['left.arlo']) person(c, 'arlo', ARLO_SPOT, WEST);
  }
  return true;
}

/** Before the story is accepted: the two loaners stand at the west gate where Esther is arguing with the driver. */
const seeded = new WeakMap<GameState, number>();
function world(s: GameState, _w: WorldDefinition, h: RareDirectorHooks, record: RareRecord | undefined): void {
  if (s.protagonists.active !== 'mara' || s.rare.active || record && (record.episode > 0 || record.completed || record.long?.suspended)) return;
  if (!record?.known && s.rare.cooldown > 0) return;
  const d = gap(rarePlayer(s), WAGON_GATE);
  if (d < 60 || d > 145 || s.time - (seeded.get(s) ?? -10) < 5) return;
  seeded.set(s, s.time);
  for (const [slot, pose] of [['wagon', WAGON_GATE], ['van', VAN_GATE]] as const) {
    const id = slotId(ID, slot);
    if (s.vehicles.some(v => v.id === id)) continue;
    const spawned = h.spawnVehicle(id, MODEL[slot], pose, pose.h);
    if (spawned && gap(spawned, pose) > .05) s.vehicles = s.vehicles.filter(v => v !== spawned);
  }
}

// ── Harm, loss and upkeep ───────────────────────────────────────────────────
/** Anybody killed at the gardens ends the evening; the envelope is held, counted, for whoever settles it. */
function harmGate(c: LongCtx): boolean {
  const m = c.run, victim = CAST.find(slot => dead(c, slot) && !m.flags[`gone.${slot}`]);
  if (!victim) return false;
  drop(c);
  const speaker = victim !== 'lotte' && present(c, 'lotte') ? 'lotte' : '';
  if (speaker) say(c, 'le09.end.table_cleared');
  const held = m.flags.settled ? (m.text.plan === 'collective' ? 'The wages had been settled in the open the day before.' : 'The wages had been settled the day before.')
    : m.text.envelope === 'held' ? `$${balance(m)} is held in the office envelope, counted.`
      : m.flags.paid ? `$${balance(m)} is left in the office envelope.` : 'The office envelope was never opened.';
  conclude(c, 'table_cleared', 0, `${c.meta.cast[victim]?.name ?? 'Someone'} was killed at the gardens. The table was cleared. ${held}`);
  return true;
}
const balance = (m: Memory): number => m.values.balance ?? ENVELOPE;
function upkeep(c: LongCtx, dt: number): void {
  const m = c.run;
  for (const slot of ['wagon', 'van'] as const) {
    const found = ride(c, slot);
    if (found && found.health > 0) continue;
    if (!m.flags[`wreck.${slot}`]) {
      m.flags[`wreck.${slot}`] = true; m.values[`wait.${slot}`] = 8;
      if (present(c, 'esther')) say(c, 'le09.shared.vehicle-loss', { urgent: true });
      else notice(c, 'A loaned car is wrecked. Another is on its way, at no cost to you.');
      note(c, `The loaned ${slot} was wrecked. Esther signed for another; what was inside came out bruised but usable.`);
      replaceCar(c, slot);
    } else if ((m.values[`wait.${slot}`] = (m.values[`wait.${slot}`] ?? 0) - dt) <= 0) {
      const pose = slot === 'wagon' ? WAGON_GATE : VAN_GATE;
      if (car(c, m.text[`ride.${slot}`] || slot, MODEL[slot], pose, pose.h)) m.flags[`wreck.${slot}`] = false;
      else m.values[`wait.${slot}`] = 4;
    }
  }
  const counter = counterAt(m);
  if (counter) wear(c, 'counter', COUNTER[counter], dt);
  if ((m.values['cond.counter'] ?? 100) < 40 && !m.flags.foodLost) {
    m.flags.foodLost = true;
    if (present(c, 'lotte')) say(c, 'le09.shared.object-loss');
    note(c, 'The supper counter was knocked over. Half the food is on the gravel, and the setting is smaller for it.');
  }
  if (c.run.flags.threat && !m.flags.threatened) m.flags.threatened = true;
  const arlo = who(c, 'arlo');
  if (arlo && arlo.health > 0 && arlo.health < 100 && !m.flags.arloHurt) {
    m.flags.arloHurt = true; say(c, 'le09.shared.unsettled', { urgent: true });
    note(c, 'Arlo was hurt. It settled nothing: the envelope stayed on the counter and the wages stayed owed.');
  }
}

// ── Movement ────────────────────────────────────────────────────────────────
function leavers(c: LongCtx, dt: number): void {
  const route = [P(-364.5, -569.2), EAST_IN];
  for (const slot of CAST) {
    if (!c.run.flags[`left.${slot}`]) continue;
    const actor = who(c, slot);
    if (!actor || actor.health <= 0 || riding(actor)) continue;
    let leg = c.run.values[`exit.${slot}`] ?? 0;
    const path = slot === 'linus' && c.run.episode === 0 ? [P(-392.4, -580), P(-388, -568.2), EAST_IN] : route;
    if (leg < path.length && walk(c, actor, path[leg], dt, 1.5, .7)) c.run.values[`exit.${slot}`] = ++leg;
    if (leg >= path.length && gap(actor, rarePlayer(c.s)) > 18) {
      c.s.peds = c.s.peds.filter(item => item !== actor);
      c.run.actors = c.run.actors.filter(id => id !== actor.id);
      c.run.flags[`gone.${slot}`] = true;
    }
  }
}
/** Seats a guest in their chair once they reach it, facing the table. */
function sit(c: LongCtx, slot: string, chair: Pose, dt: number): boolean {
  const actor = who(c, slot), m = c.run;
  if (!actor || actor.health <= 0 || riding(actor)) return false;
  if (m.flags[`sat.${slot}`] && gap(actor, chair) < .3) { actor.moving = false; actor.heading = chair.h; return true; }
  // Round the counter and round the table's open end, wide of whoever sits at the foot; never through either.
  const via = aroundCounter(m, actor, seatWay(actor, chair));
  if (via !== chair) { walk(c, actor, via, dt, 1.35, .3); return false; }
  const there = walk(c, actor, chair, dt, 1.35, .25);
  if (there) {
    Object.assign(actor, { x: chair.x, z: chair.z, moving: false, path: [], pathIndex: 0, heading: chair.h });
    m.flags[`sat.${slot}`] = true;
  }
  return there;
}
function stand(c: LongCtx, slot: string, p: Vec2, dt: number, look: Vec2 = TABLE): boolean {
  const actor = who(c, slot);
  delete c.run.flags[`sat.${slot}`];
  if (!actor || actor.health <= 0 || riding(actor)) return false;
  const via = aroundCounter(c.run, actor, p);
  if (via !== p) { walk(c, actor, via, dt, 1.5, .3); return false; }
  const there = walk(c, actor, p, dt, 1.5, .4);
  if (there) face(actor, look);
  return there;
}
/** Where each person belongs when nothing scripted is happening. */
function home(c: LongCtx, slot: string): { p: Pose | Vec2; seated: boolean } | null {
  const m = c.run, ep = m.episode, stage = stageName(c);
  if (m.flags[`left.${slot}`]) return null;
  if (slot === 'esther') {
    if (ep === 0 && stage === 'cars') return { p: m.flags.parkedBoth ? MOUTH : ESTHER_GATE, seated: false };
    if (ep === 0 && (stage === 'unload' || stage === 'test')) return null;
    const chair = chairOf(m, 'esther');
    const hosting = ep === 2 && ['pickup', 'serve', 'late', 'revise'].includes(stage) || ep === 1 && stage === 'arlo' || m.text.welcome?.endsWith('stand');
    return chair && !hosting ? { p: chair, seated: true } : { p: ESTHER_HOST, seated: false };
  }
  if (slot === 'lotte') {
    if (ep === 0 && !counterAt(m)) return { p: LOTTE_REHEARSE, seated: false };
    // She tries her chair when she is shown to it, and keeps the counter until the plates are out.
    const chair = chairOf(m, 'lotte'), serving = ep === 0 && stage !== 'seats' && (stage !== 'supper' || !m.flags.supperServed) || ep === 2 && !m.flags['served.all'];
    if (!chair || serving) return { p: counterAt(m) === 'back' ? LOTTE_COUNTER : offset(COUNTER.kerb, 0, -.9), seated: false };
    return { p: chair, seated: true };
  }
  if (slot === 'femi' || slot === 'cass') {
    if (ep === 2 && !m.flags[`home.${slot}`]) return null;
    const chair = chairOf(m, slot);
    return chair ? { p: chair, seated: true } : { p: slot === 'cass' ? CASS_WAIT : FEMI_WAIT, seated: false };
  }
  if (slot === 'sabine') {
    const chair = chairOf(m, 'sabine');
    if (chair) return { p: chair, seated: true };
    if (m.text.sabine === 'edge' || m.text.welcome === 'sabine-stand') return { p: m.text.welcome === 'sabine-stand' ? offset(ESTHER_HOST, .9, .2) : EDGE, seated: false };
    if (m.text.sabine === 'path') return { p: PATH, seated: false };
    return m.text.guest ? { p: SABINE_MEET, seated: false } : null;
  }
  if (slot === 'arlo') return m.flags.arloHere ? { p: ARLO_SPOT, seated: false } : null;
  if (slot === 'linus') {
    const chair = chairOf(m, 'linus');
    return chair ? { p: chair, seated: true } : m.flags.linusHere ? { p: LINUS_WAIT, seated: false } : null;
  }
  return null;
}
function idleAll(c: LongCtx, dt: number): void {
  for (const slot of CAST) {
    const actor = who(c, slot), spot = home(c, slot);
    if (!actor || actor.health <= 0 || riding(actor) || !spot || c.run.flags[`busy.${slot}`]) continue;
    if (spot.seated) sit(c, slot, spot.p as Pose, dt);
    else stand(c, slot, spot.p, dt);
  }
}
function freeze(c: LongCtx): void {
  const me = rarePlayer(c.s);
  for (const slot of CAST) {
    const actor = who(c, slot);
    if (actor && actor.health > 0 && !riding(actor)) { actor.moving = false; if (!c.run.flags[`sat.${slot}`]) face(actor, me); }
  }
}

// ── Step ────────────────────────────────────────────────────────────────────
function step(c: LongCtx, _input: unknown, dt: number): void {
  if (harmGate(c)) return;
  upkeep(c, dt);
  leavers(c, dt);
  if (c.run.flags.threat || c.s.wanted.phase !== 'clear') { freeze(c); return; }
  const ep = c.run.episode;
  if (ep === 0) stepOne(c, dt); else if (ep === 1) stepTwo(c, dt); else stepThree(c, dt);
  idleAll(c, dt);
  // Busy marks only live for one frame; they never reach the save.
  for (const slot of CAST) delete c.run.flags[`busy.${slot}`];
}

function stepOne(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c);
  if (!m.flags.linusOff && (who(c, 'linus')?.health ?? 0) > 0) { m.flags.linusOff = true; say(c, 'le09.v1.linus-off'); }
  if (!m.flags.announced && gap(rarePlayer(c.s), LOTTE_REHEARSE) < 9) { m.flags.announced = true; say(c, 'le09.v1.announce'); }
  if (stage === 'cars') {
    m.progress = .04;
    if (!m.flags.carsSaid) { m.flags.carsSaid = true; say(c, 'le09.v1.cars'); }
    const inBay = (slot: 'wagon' | 'van', bay: Pose): boolean => {
      const v = ride(c, slot);
      return !!v && stopped(v) && gap(v, bay) < 1.7 && Math.abs(Math.sin(wrap(v.heading - bay.h))) < .45 && c.s.player.vehicleId !== v.id;
    };
    const a = inBay('wagon', BAY_A), b = inBay('van', BAY_B);
    if ((a || b) && !m.flags.parkedOne) { m.flags.parkedOne = true; say(c, 'le09.v1.one-in'); }
    if (a && b) {
      m.flags.parkedBoth = true;
      say(c, 'le09.v1.both-in'); note(c, 'Both loaners are nosed into their bays on the apron, clear of the path.');
      goto(c, 'unload');
    }
    return;
  }
  if (stage === 'unload') {
    m.progress = .12 + ['tables', 'chairs1', 'chairs2', 'counter'].filter(k => where(m, k) !== 'wagon' && where(m, k) !== 'van' && where(m, k) !== 'carried').length * .04;
    c.run.flags['busy.esther'] = true;
    stand(c, 'esther', offset(TABLE, 1.6, 2.1), dt);
    return;
  }
  if (stage === 'test') { m.progress = .3; testStep(c, dt); return; }
  if (stage === 'seats') { m.progress = .42 + taken(m).length * .04; seatsStep(c, dt); return; }
  if (stage === 'envelope') { m.progress = .66; return; }
  if (stage === 'supper') {
    m.progress = .8;
    if (where(m, 'cloth') === 'set' && !m.flags.supperServed) {
      // Lotte carries the plates out herself, once: the supper is real, the service is a rehearsal.
      const lotte = who(c, 'lotte');
      c.run.flags['busy.lotte'] = true;
      const leg = m.values.lotteLeg ?? 0;
      // Round the counter's end to the open foot of the table and back: never behind a seated back.
      const route = [P(-367.7, -581.2), LOTTE_COUNTER];
      const via = lotte ? aroundCounter(m, lotte, route[leg]) : route[leg];
      if (lotte && lotte.health > 0 && walk(c, lotte, via, dt, 1.3, .45) && via === route[leg]) m.values.lotteLeg = leg + 1;
      if ((m.values.lotteLeg ?? 0) >= route.length || !present(c, 'lotte')) { m.flags.supperServed = true; delete m.values.lotteLeg; }
    }
  }
}
/** The arrival test: the wagon pulls up at the drop-off, and Esther walks a tray from its door to the table. */
function testStep(c: LongCtx, dt: number): void {
  const m = c.run, esther = who(c, 'esther'), wagon = ride(c, 'wagon');
  c.run.flags['busy.esther'] = true;
  if (!esther || esther.health <= 0) return;
  const phase = m.text.test ?? '';
  if (!phase) {
    stand(c, 'esther', DOOR, dt, DROP);
    const atDrop = !!wagon && stopped(wagon) && gap(wagon, DROP) < 3.4 && Math.abs(Math.sin(wagon.heading)) > .8;
    if (atDrop && gap(esther, DOOR) < 1) { m.text.test = 'walk'; m.values.leg = 1; }
    return;
  }
  if (phase === 'walk') {
    const car = blockingCar(c);
    if (counterAt(m) === 'kerb') {
      if (walk(c, esther, BLOCK_STOP, dt, 1.25, .3)) { m.text.test = 'blocked'; m.text.blocker = 'counter'; say(c, 'le09.v1.blocked-counter'); }
      return;
    }
    if (car) {
      m.text.test = 'blocked'; m.text.blocker = 'car'; esther.moving = false;
      say(c, 'le09.v1.blocked-car', { repeat: m.text.blockerSaid !== car.id }); m.text.blockerSaid = car.id;
      return;
    }
    const leg = Math.max(1, m.values.leg ?? 1);
    if (walk(c, esther, WALK_LINE[leg], dt, 1.25, .35)) {
      if (leg + 1 < WALK_LINE.length) m.values.leg = leg + 1;
      else {
        m.text.test = 'clear';
        if (m.flags.revised) say(c, 'le09.v1.moved');
        say(c, 'le09.v1.clear');
        note(c, m.flags.revised ? 'The arrival test hit the counter at the kerb. It moved behind the table; the walk from the drop-off is clear.'
          : 'Esther walked a tray from the drop-off to the table without turning sideways once.');
        goto(c, 'seats');
      }
    }
    return;
  }
  if (phase === 'blocked') {
    esther.moving = false; face(esther, rarePlayer(c.s));
    const clear = m.text.blocker === 'counter' ? counterAt(m) === 'back' : !blockingCar(c);
    if (clear) { m.text.test = 'walk'; m.values.leg = m.text.blocker === 'counter' ? 1 : Math.max(1, m.values.leg ?? 1); }
  }
}
/** Lotte, Cass and Femi each say what they need from a chair; Mara shows them to one. */
function seatsStep(c: LongCtx, dt: number): void {
  const m = c.run;
  for (const slot of ['cass', 'femi'] as const) {
    const actor = person(c, slot, slot === 'cass' ? offset(EAST_IN, 0, 0) : offset(EAST_IN, 1.4, .4), WEST);
    if (actor && !chairOf(m, slot)) { c.run.flags[`busy.${slot}`] = true; stand(c, slot, slot === 'cass' ? CASS_WAIT : FEMI_WAIT, dt); }
  }
  const cass = who(c, 'cass');
  if (!m.flags.staffSaid && cass && gap(cass, CASS_WAIT) < 1.2) { m.flags.staffSaid = true; say(c, 'le09.v1.staff'); say(c, 'le09.v1.head'); }
  if (!m.flags.staffSaid) return;
  const next = nextGuest(m);
  if (next) { say(c, `le09.v1.need-${next}`); return; }
  // Each guest's verdict once they are actually sitting down.
  for (const slot of STAFF) if (m.flags[`sat.${slot}`] && !m.flags[`verdict.${slot}`]) {
    m.flags[`verdict.${slot}`] = true;
    say(c, `le09.v1.${m.text[`met.${slot}`] === 'yes' ? 'met' : 'miss'}-${slot}`);
  }
  if (!seatOf(m, 'esther') && STAFF.every(slot => seatOf(m, slot))) {
    const counter = COUNTER[counterAt(m) || 'back'];
    const mine = [...freePlaces(m)].sort((a, b) => gap(SEAT[a], counter) - gap(SEAT[b], counter))[0];
    if (mine) m.text['seat.esther'] = mine;
  }
  if (seatOf(m, 'esther') && STAFF.every(slot => m.flags[`verdict.${slot}`]) && !m.flags.offerSaid) { m.flags.offerSaid = true; say(c, 'le09.v1.offer-seat'); }
}
const nextGuest = (m: Memory): Staff | undefined => STAFF.find(slot => !seatOf(m, slot));

function stepTwo(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c);
  m.progress = ({ guest: .08, serve: .25, account: .45, arlo: .6, consent: .75, settle: .9 } as Record<string, number>)[stage] ?? .1;
  if (stage === 'guest') {
    if (!m.text.guest) { m.text.guest = 'arriving'; person(c, 'sabine', EAST_IN, WEST); }
    const sabine = who(c, 'sabine');
    if (m.text.guest === 'arriving' && sabine) {
      c.run.flags['busy.sabine'] = true;
      if (walk(c, sabine, SABINE_MEET, dt, 1.3, .4)) { m.text.guest = 'asked'; face(sabine, rarePlayer(c.s)); say(c, 'le09.v2.request'); }
    }
    if (m.text.sabine === 'seated' && m.flags['sat.sabine'] && !m.flags.seatedSaid) { m.flags.seatedSaid = true; say(c, 'le09.v2.seated'); }
    if ((m.text.sabine === 'seated' && m.flags['sat.sabine'] || m.text.sabine === 'path' && sabine && gap(sabine, PATH) < .8) && !m.flags.guestDone) {
      m.flags.guestDone = true; say(c, 'le09.v2.serve'); goto(c, 'serve');
    }
    return;
  }
  if (stage === 'arlo') {
    if (!m.flags.arloHere) { m.flags.arloHere = true; person(c, 'arlo', EAST_IN, WEST); }
    const arlo = who(c, 'arlo');
    if (arlo && !m.flags.arloSaid && gap(arlo, ARLO_SPOT) < .8) { m.flags.arloSaid = true; say(c, 'le09.v2.arlo'); }
  }
}

function stepThree(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c);
  m.progress = ({ pickup: .1, serve: .32, late: .5, revise: .62, welcome: .82, meal: .92 } as Record<string, number>)[stage] ?? .1;
  if (!m.flags.recapNote) {
    m.flags.recapNote = true;
    if (!attending(m, 'cass')) say(c, 'le09.v3.cass-empty');
    say(c, m.text.sabine === 'seated' ? 'le09.v3.sabine' : 'le09.v3.sabine-path');
  }
  if (stage === 'pickup') pickupStep(c, dt);
  else if (stage === 'serve') {
    if (DINERS.filter(slot => diningTonight(m, slot)).every(slot => m.flags[`served.${slot}`]) && (m.text.sabine !== 'seated' || m.flags['served.sabine'])) {
      m.flags['served.all'] = true;
      say(c, m.flags.foodLost ? 'le09.v3.reduced' : 'le09.v3.served');
      goto(c, 'late');
    }
  } else if (stage === 'late') {
    if (!m.flags.linusHere) { m.flags.linusHere = true; person(c, 'linus', EAST_IN, WEST); }
    const linus = who(c, 'linus');
    if (linus && gap(linus, LINUS_WAIT) < .9 && !m.flags.seatSaid) { m.flags.seatSaid = true; say(c, 'le09.v3.seat'); goto(c, 'revise'); }
  } else if (stage === 'revise') reviseStep(c, dt);
  else if (stage === 'meal') {
    if (!m.flags.arloHere) { m.flags.arloHere = true; person(c, 'arlo', EAST_IN, WEST); }
    const arlo = who(c, 'arlo');
    if (arlo && gap(arlo, ARLO_SPOT) < .9 && !m.flags.receipt) { m.flags.receipt = true; say(c, 'le09.v3.meal'); }
  }
}
const diningTonight = (m: Memory, slot: Diner): boolean => slot === 'esther' || slot === 'lotte' || attending(m, slot);
function pickupStep(c: LongCtx, dt: number): void {
  const m = c.run, wagon = ride(c, 'wagon'), mine = playerCar(c.s);
  const riders = (['femi', 'cass'] as const).filter(slot => attending(m, slot) && !m.flags[`home.${slot}`]);
  for (const slot of riders) {
    const actor = who(c, slot);
    if (!actor || actor.health <= 0) continue;
    c.run.flags[`busy.${slot}`] = true;
    if (riding(actor)) {
      // Out at the drop-off, and up the walk to the table.
      const holder = c.s.vehicles.find(v => v.id === actor.vehicleId);
      if (holder && stopped(holder) && gap(holder, DROP) < 3.6) { if (alight(c, actor, holder)) { m.flags[`walking.${slot}`] = true; } }
      continue;
    }
    if (m.flags[`walking.${slot}`]) {
      const chair = chairOf(m, slot);
      if (!chair) { m.flags[`home.${slot}`] = true; continue; }
      const leg = m.values[`in.${slot}`] ?? 0, route = [MOUTH];
      if (leg < route.length) { if (walk(c, actor, route[leg], dt, 1.25, .5)) m.values[`in.${slot}`] = leg + 1; }
      else if (sit(c, slot, chair, dt)) {
        m.flags[`home.${slot}`] = true;
        if (slot === 'cass') say(c, 'le09.v3.dropoff');
      }
      continue;
    }
    // Waiting at the office door; they get into the wagon when it stops beside them.
    if (mine && wagon && mine.id === wagon.id && gap(mine, RIDER[slot]) < 9) {
      if (escort(c, actor, dt, 3) === 'riding') {
        m.flags[`aboard.${slot}`] = true;
        say(c, riders.length > 1 || attending(m, 'cass') && attending(m, 'femi') ? 'le09.v3.pickup' : 'le09.v3.pickup-alone');
      }
    } else stand(c, slot, RIDER[slot], dt, PICKUP);
  }
  if ((['femi', 'cass'] as const).every(slot => !attending(m, slot) || m.flags[`home.${slot}`] || dead(c, slot))) {
    note(c, `${list((['femi', 'cass'] as const).filter(slot => attending(m, slot)).map(slot => FIRST[slot]))} came in through the drop-off and walked the cleared path to the table.`);
    say(c, 'le09.v3.serve');
    goto(c, 'serve');
  }
}
function reviseStep(c: LongCtx, dt: number): void {
  const m = c.run, mode = m.text.revise;
  if (!mode) return;
  const ready = mode === 'mara' || mode === 'sabine' && m.text.sabine === 'edge'
    || mode === 'spare' && m.text.spareAt === 'foot' && shiftNeeded(m).every(slot => m.flags[`shift.${slot}`]);
  if (!ready) return;
  if (!m.flags.carSaid) { m.flags.carSaid = true; say(c, 'le09.v3.car'); }
  const wagon = ride(c, 'wagon');
  if (!m.flags.cleared) {
    if (!wagon || wagon.health <= 0 || (stopped(wagon) && !inView(wagon) && c.s.player.vehicleId !== wagon.id)) {
      m.flags.cleared = true; say(c, 'le09.v3.cleared');
      note(c, 'The wagon was moved out of the view between the table and the city.');
    }
    return;
  }
  // Linus takes the chair that was made for him, or takes a plate and goes.
  if (!m.text.linus) m.text.linus = plan(m) === 'quiet' ? 'declined' : 'joined';
  if (m.text.linus === 'declined') {
    if (!m.flags.declineSaid) { m.flags.declineSaid = true; say(c, 'le09.v3.decline'); note(c, 'Linus would not sit under the sponsor card. He took a plate home to eat in the car.'); depart(c, 'linus'); }
  } else {
    const chair = chairOf(m, 'linus');
    c.run.flags['busy.linus'] = true;
    if (chair && sit(c, 'linus', chair, dt) && !m.flags.joinSaid) {
      m.flags.joinSaid = true; say(c, 'le09.v3.join');
      note(c, m.text.revise === 'mara' ? "Linus sat in Mara's place, which she gave him." : m.text.revise === 'sabine' ? "Linus sat in Sabine's chair; she took the edge when she was asked." : 'Linus sat in the borrowed spare chair at the end, after the people beside it agreed to shift.');
    }
  }
  if (m.flags.joinSaid || m.flags.declineSaid) welcome(c);
}
/** The people a spare chair at the foot actually squeezes: whoever sits at the two east places. */
function shiftNeeded(m: Memory): Diner[] {
  return DINERS.filter(slot => ['N3', 'S3'].includes(seatOf(m, slot)) && diningTonight(m, slot));
}
/**
 * Esther decides whom to welcome. Her wishes and the promises actually kept decide it, never money:
 * a weapon at her table, a guest who gave a chair up, and whether a chair is free at all.
 */
function welcome(c: LongCtx): void {
  const m = c.run;
  if (m.text.welcome) return;
  const bea = !!seatOf(m, 'bea');
  let choice: string;
  if (m.flags.threatened) choice = 'unwelcome';
  else if (m.text.revise === 'sabine' && present(c, 'sabine')) choice = bea ? 'sabine-sit' : 'sabine-stand';
  else if (m.text.revise === 'mara' && needsMet(m) >= 2) choice = 'mara-stand';
  else if (bea && m.text.mara === 'work' && needsMet(m) >= 2) choice = 'mara-sit';
  else if (m.text.sabine === 'path' && present(c, 'sabine')) choice = 'refusal';
  else choice = 'keep';
  decide(c, 'welcome', () => {
    m.text.welcome = choice;
    const cue = { unwelcome: 'unwelcome', 'sabine-sit': 'welcome-sabine', 'sabine-stand': 'welcome-sabine-stand', 'mara-stand': 'welcome-mara', 'mara-sit': 'welcome-worker', refusal: 'refusal-stands', keep: 'keep-spare' }[choice]!;
    say(c, `le09.v3.${cue}`);
    note(c, {
      unwelcome: 'Esther did not invite Mara to sit, after the weapon at her table.',
      'sabine-sit': "Esther gave Sabine Bea's chair, because she gave hers up to Linus without being made to.",
      'sabine-stand': 'Esther asked Sabine to stand with her at the counter, after she gave her chair to Linus.',
      'mara-stand': 'There was no chair left for Mara. Esther asked her to stand with her; hosts stand.',
      'mara-sit': "Esther offered Mara Bea's chair: it is for whoever has been working.",
      refusal: 'Esther kept her answer to Sabine: no chair. Sabine stayed on the path.',
      keep: "Esther kept Bea's chair empty for Bea, who is on nights.",
    }[choice]!);
    goto(c, choice === 'mara-sit' ? 'welcome' : 'meal');
  });
}

// ── Use ─────────────────────────────────────────────────────────────────────
function use(c: LongCtx, id: string): void {
  const m = c.run, ep = m.episode, stage = stageName(c);
  if (id === 'calm') { m.flags.threat = false; notice(c, 'Everyone waits until the weapon is away.'); return; }
  if (m.flags.threat || c.s.wanted.phase !== 'clear') return;
  if (id.startsWith('lift-')) { lift(c, id.slice(5)); if (id === 'lift-counter') say(c, 'le09.v1.counter'); return; }
  if (ep === 0) useOne(c, id, stage); else if (ep === 1) useTwo(c, id, stage); else useThree(c, id, stage);
}

function useOne(c: LongCtx, id: string, stage: string): void {
  const m = c.run, held = carrying(c);
  if (stage === 'unload') {
    if (id === 'put-tables' && held === 'tables') { put(c, 'set'); say(c, 'le09.v1.tables'); }
    else if ((id === 'put-chairs1' || id === 'put-chairs2') && held === id.slice(4) && where(m, 'tables') === 'set') {
      put(c, 'set');
      if (where(m, 'chairs1') === 'set' && where(m, 'chairs2') === 'set') say(c, 'le09.v1.chairs');
    } else if ((id === 'put-kerb' || id === 'put-back') && held === 'counter') {
      put(c, id.slice(4));
      note(c, id === 'put-kerb' ? 'The supper counter went by the kerb, where the food comes straight off the van.' : 'The supper counter went behind the table, where Lotte can see the plates.');
    }
    if (['tables', 'chairs1', 'chairs2'].every(k => where(m, k) === 'set') && counterAt(m) && !carrying(c)) { say(c, 'le09.v1.test'); goto(c, 'test'); }
    return;
  }
  if (stage === 'test') {
    if (id === 'put-back' && held === 'counter') { put(c, 'back'); m.flags.revised = true; }
    return;
  }
  if (stage === 'seats') {
    const guest = nextGuest(m);
    if (guest && id.startsWith('seat-')) {
      const place = id.slice(5) as Place;
      if (!freePlaces(m).includes(place)) return;
      decide(c, `seat-${guest}`, () => {
        m.text[`seat.${guest}`] = place;
        const cass = seatOf(m, 'cass');
        const met = guest === 'lotte' ? place.startsWith('N') : guest === 'cass' ? place === 'S3' : !!cass && BESIDE[place].includes(cass);
        m.text[`met.${guest}`] = met ? 'yes' : 'no';
        note(c, `${FIRST[guest]} ${met ? 'got the chair they asked for' : 'did not get the chair they asked for'}: ${guest === 'lotte' ? 'facing the city' : guest === 'cass' ? 'the end chair on the path side' : 'beside Cass'}.`);
      });
      return;
    }
    if ((id === 'sit' || id === 'work') && seatOf(m, 'esther') && !m.text.mara) {
      decide(c, 'mara-place', () => {
        m.text.mara = id;
        const last = freePlaces(m)[0];
        if (last) m.text[id === 'sit' ? 'seat.mara' : 'seat.bea'] = last;
        say(c, `le09.v1.mara-${id}`);
        if (id === 'work') say(c, 'le09.v1.bea');
        note(c, id === 'sit' ? 'Mara took a place at the table.' : "Mara kept working. The last place is laid for Bea, who is on nights.");
        goto(c, 'envelope');
      });
    }
    return;
  }
  if (stage === 'envelope') {
    if (id === 'docket') { if (!m.flags.docketRead) { m.flags.docketRead = true; say(c, 'le09.v1.docket'); } return; }
    if ((id === 'pay' || id === 'contribute') && !m.flags.paid) {
      if (id === 'contribute' && c.s.player.cash < CONTRIBUTION) return;
      decide(c, id === 'contribute' ? 'contribution' : 'supplier', () => {
        const mine = id === 'contribute';
        if (mine) {
          c.s.player.cash -= CONTRIBUTION; m.flags.contributed = true;
          const effects = c.record.long?.effects;
          if (effects && !effects.includes('LE09:contribution')) effects.push('LE09:contribution');
          say(c, 'le09.v1.contribute');
        }
        m.flags.paid = true; m.values.spent = SUPPER; m.values.fromEnvelope = SUPPER - (mine ? CONTRIBUTION : 0);
        m.values.balance = ENVELOPE - m.values.fromEnvelope; m.text.envelope = 'face';
        say(c, 'le09.v1.envelope');
        notice(c, `Paid to Coulter's: $${SUPPER}. From the office envelope: $${m.values.fromEnvelope}${mine ? `; from Mara: $${CONTRIBUTION}` : ''}. Left in the envelope: $${m.values.balance}.`);
        note(c, `Esther paid Coulter's $${SUPPER} for supper: $${m.values.fromEnvelope} from the office envelope${mine ? ` and $${CONTRIBUTION} from Mara` : ''}. Her claim: the staff earned it already.`);
        goto(c, 'supper');
      });
    }
    return;
  }
  if (stage === 'supper') {
    if (id === 'lay-cloth' && held === 'cloth') { put(c, 'set'); say(c, 'le09.v1.cloth'); return; }
    if ((id === 'sit-down' || id === 'stand-by') && m.flags.supperServed && where(m, 'cloth') === 'set') {
      m.flags.maraSat = id === 'sit-down';
      say(c, 'le09.v1.rehearsal');
      chapterEnd(c, summaryOne(m));
    }
  }
}

function useTwo(c: LongCtx, id: string, stage: string): void {
  const m = c.run, held = carrying(c);
  if (stage === 'guest') {
    if (id === 'explain' && m.text.guest === 'asked') { say(c, 'le09.v2.explain'); say(c, 'le09.v2.refuse'); m.text.guest = 'refused'; return; }
    if ((id === 'advocate' || id === 'respect') && m.text.guest === 'refused') {
      decide(c, `guest-${id}`, () => {
        m.flags.advocated = id === 'advocate';
        const admit = id === 'advocate' && needsMet(m) >= 2;
        say(c, `le09.v2.${id}`);
        if (id === 'advocate') say(c, admit ? 'le09.v2.admit' : 'le09.v2.hold');
        if (!admit) say(c, 'le09.v2.path');
        m.text.guest = admit ? 'admitted' : 'path';
        if (!admit) m.text.sabine = 'path';
        note(c, admit ? 'Mara asked Esther to let Sabine sit. Esther gave her one chair, at the end by the path.'
          : id === 'advocate' ? "Mara asked Esther to seat Sabine. Esther said no: Mara had not seated the staff the way they asked." : "Mara left it with Esther. Sabine was refused a chair and stood on the public path.");
      });
      return;
    }
    if (m.text.guest === 'admitted') {
      if (id === 'put-foot' && held === 'spare') { put(c, 'foot'); m.text.sabine = 'seated'; }
    }
    return;
  }
  if (stage === 'serve') {
    if (id === 'plate' && !held) { m.text.carry = 'plate'; return; }
    if (id.startsWith('serve-') && held === 'plate') {
      const slot = id.slice(6);
      m.text.carry = ''; m.flags[`served.${slot}`] = true;
      if (slot === 'sabine') say(c, m.text.sabine === 'seated' ? 'le09.v2.serve-sabine' : 'le09.v2.serve-path');
      else say(c, `le09.v2.serve-${slot}`);
      if (slot === 'sabine' && m.text.sabine !== 'seated') say(c, 'le09.v2.serve-sabine');
      const owed = [...DINERS, 'sabine'].filter(s => present(c, s));
      if (owed.every(s => m.flags[`served.${s}`])) goto(c, 'account');
    }
    return;
  }
  if (stage === 'account') {
    if (id === 'ledger' && !m.flags.ledgerRead) { m.flags.ledgerRead = true; say(c, 'le09.v2.ledger'); }
    if (id === 'memo' && !m.flags.memoSeen) { m.flags.memoSeen = true; say(c, 'le09.v2.memo'); }
    if (m.flags.ledgerRead && (m.flags.memoSeen || !present(c, 'sabine')) && !m.flags.verified) {
      m.flags.verified = true;
      say(c, 'le09.v2.account');
      if (present(c, 'sabine')) say(c, 'le09.v2.monogram');
      say(c, 'le09.v2.took');
      note(c, `Verified: eighty unpaid hours across five staff, $${WAGES}, against a memo Sabine signed. Esther admits taking the office envelope.`);
    }
    if (id === 'hold' && m.flags.verified && !m.flags.held) {
      m.flags.held = true; m.text.envelope = 'held';
      say(c, 'le09.v2.held'); notice(c, `Held in the office envelope: $${balance(m)}.`);
      goto(c, 'arlo');
    }
    return;
  }
  if (stage === 'arlo') {
    if (!m.flags.arloSaid) return;
    if (id === 'hear-private' && !m.flags['heard.private']) { m.flags['heard.private'] = true; say(c, 'le09.v2.offer'); return; }
    if (id === 'hear-quiet' && !m.flags['heard.quiet']) { m.flags['heard.quiet'] = true; say(c, 'le09.v2.hush'); return; }
    const key: Plan | '' = id === 'disclose' ? 'collective' : id === 'accept-private' && m.flags['heard.private'] ? 'private' : id === 'accept-quiet' && m.flags['heard.quiet'] ? 'quiet' : '';
    if (!key) return;
    if (key !== 'collective' && !present(c, 'arlo')) return;
    decide(c, `plan-${key}`, () => {
      m.text.plan = key;
      say(c, key === 'collective' ? 'le09.v2.disclose' : key === 'private' ? 'le09.v2.private' : 'le09.v2.quiet');
      note(c, key === 'collective' ? 'The ledger went on the table: hours worked, hours paid, and what the envelope bought.'
        : key === 'private' ? "Terms: the balance goes back to Arlo privately; the supper becomes an approved staff evening; wages through payroll by Friday."
          : `Terms: Gilt pays the wages plus $${DISCRETION} each for discretion, and sponsors the evening. The staff are asked one by one.`);
      goto(c, 'consent');
    });
    return;
  }
  if (stage === 'consent') {
    if (id.startsWith('ask-')) {
      const slot = id.slice(4) as Staff, p = plan(m);
      if (!STAFF.includes(slot) || m.text[`consent.${slot}`] || !present(c, slot)) return;
      decide(c, `consent-${slot}`, () => {
        say(c, p === 'collective' ? 'le09.v2.ask-name' : p === 'private' ? 'le09.v2.ask-private' : 'le09.v2.ask-quiet');
        const answer = p === 'collective' ? (slot === 'femi' ? 'initials' : 'name') : p === 'private' ? 'agree' : slot === 'cass' ? 'decline' : 'accept';
        m.text[`consent.${slot}`] = answer;
        say(c, p === 'collective' ? `le09.v2.name-${slot}` : p === 'private' ? `le09.v2.agree-${slot}` : `le09.v2.quiet-${slot}`);
        note(c, `${FIRST[slot]}: ${{ name: 'name on the notice', initials: 'initials only', agree: 'agreed to the private terms', accept: 'accepted the paid quiet', decline: 'took the wages, refused the card and the extra, and will not attend' }[answer]}.`);
      });
      return;
    }
    if (id === 'write' && consentDone(c) && !m.flags.settled) settle(c);
  }
}
const consentDone = (c: LongCtx): boolean => STAFF.every(slot => c.run.text[`consent.${slot}`] || !present(c, slot));
/** Wages, the envelope, the supper and consent are committed together, in this chapter, as one record. */
function settle(c: LongCtx): void {
  const m = c.run, p = plan(m);
  decide(c, 'settle', () => {
    m.flags.settled = true; m.values.wagesPaid = WAGES;
    if (p === 'collective') {
      m.text.envelope = 'applied';
      m.text.sabineStance = present(c, 'sabine') ? (m.text.sabine === 'seated' ? 'accountable' : 'limited') : '';
      if (m.text.sabineStance) say(c, m.text.sabineStance === 'accountable' ? 'le09.v2.accountable' : 'le09.v2.limited');
    } else {
      m.text.envelope = 'returned';
      if (p === 'private' && present(c, 'sabine')) { m.text.sabineStance = 'accounts'; say(c, 'le09.v2.accounts'); }
      if (p === 'quiet' && present(c, 'esther')) say(c, 'le09.v2.quiet-esther');
    }
    if (present(c, 'sabine')) say(c, 'le09.v2.wishes');
    say(c, 'le09.v2.terms');
    note(c, settlementLine(m));
    chapterEnd(c, summaryTwo(c));
  });
}

function useThree(c: LongCtx, id: string, stage: string): void {
  const m = c.run, held = carrying(c);
  if (stage === 'serve') {
    if (id === 'plate' && !held) { m.text.carry = 'plate'; return; }
    if (id.startsWith('serve-') && held === 'plate') { m.text.carry = ''; m.flags[`served.${id.slice(6)}`] = true; }
    return;
  }
  if (stage === 'revise') {
    if (id.startsWith('opt-') && !m.text.revise) {
      const mode = id.slice(4);
      if (!reviseOpen(c).includes(mode)) return;
      decide(c, `revise-${mode}`, () => {
        m.text.revise = mode;
        if (mode === 'mara') { say(c, 'le09.v3.give'); }
        note(c, mode === 'spare' ? 'For Linus: the borrowed spare chair at the end, if the people beside it agree to shift.'
          : mode === 'mara' ? 'Mara gave Linus her place at the table.' : 'Mara asked Sabine to take the edge so Linus could sit.');
      });
      return;
    }
    if (m.text.revise === 'spare') {
      if (id.startsWith('shift-')) {
        const slot = id.slice(6) as Diner;
        if (!shiftNeeded(m).includes(slot) || m.flags[`shift.${slot}`]) return;
        say(c, 'le09.v3.ask-shift');
        m.flags[`shift.${slot}`] = true; say(c, `le09.v3.shift-${slot}`);
        return;
      }
      if (id === 'put-foot' && held === 'spare' && shiftNeeded(m).every(slot => m.flags[`shift.${slot}`])) { put(c, 'foot'); m.text.spareAt = 'foot'; say(c, 'le09.v3.spare'); }
      return;
    }
    if (m.text.revise === 'sabine' && id === 'ask-sabine' && m.text.sabine === 'seated') {
      say(c, 'le09.v3.ask-edge'); say(c, 'le09.v3.edge'); m.text.sabine = 'edge';
    }
    return;
  }
  if (stage === 'welcome' && (id === 'accept-seat' || id === 'decline-seat') && m.text.welcome === 'mara-sit' && !m.text.maraAnswer) {
    m.text.maraAnswer = id === 'accept-seat' ? 'sit' : 'decline';
    say(c, `le09.v3.${id}`);
    note(c, id === 'accept-seat' ? "Mara sat down in Bea's chair." : "Mara thanked Esther and stayed by the counter. The chair stayed hers, and empty.");
    goto(c, 'meal');
    return;
  }
  if (stage === 'meal' && id === 'eat' && m.flags.receipt) finish(c);
}
function reviseOpen(c: LongCtx): string[] {
  const m = c.run, open: string[] = [];
  if (m.text.spareAt !== 'foot' && where(m, 'spare') !== 'foot') open.push('spare');
  if (m.text.mara === 'sit' && seatOf(m, 'mara')) open.push('mara');
  if (m.text.sabine === 'seated' && present(c, 'sabine')) open.push('sabine');
  return open;
}
function finish(c: LongCtx): void {
  const m = c.run, p = plan(m) || 'collective';
  say(c, `le09.end.${KEY[p]}`);
  const effects = c.record.long?.effects, effect = p === 'quiet' ? 'LE09:gilt-reliability' : 'LE09:meal-token';
  if (effects && !effects.includes(effect)) effects.push(effect);
  conclude(c, KEY[p], undefined, summaryThree(c));
}

function policy(c: LongCtx) { return c.run.flags.threat ? 'withdraw' as const : 'suspend' as const; }
function warning(c: LongCtx): string {
  return c.run.flags.settled
    ? 'The wages stay settled as agreed. The evening itself does not happen: the chairs go back in the wagon.'
    : 'The chairs go back in the wagon and the envelope stays counted. Nothing is reconciled because you left.';
}
function withdraw(c: LongCtx): void {
  const m = c.run;
  drop(c);
  if (present(c, 'esther')) say(c, 'le09.end.banquet_interrupted');
  const money = m.flags.settled ? 'The wages stay settled as agreed the day before.' : m.flags.paid ? `$${balance(m)} stays in the office envelope, counted.` : 'The office envelope was never opened.';
  conclude(c, 'banquet_interrupted', 0, `Mara left during chapter ${m.episode + 1}. The chairs went back in the wagon and nobody pretended the evening happened. ${money}`);
}

// ── Summaries ───────────────────────────────────────────────────────────────
// Each summary also becomes a recap line, so it stays well inside the 300 characters a saved line holds.
function summaryOne(m: Memory): string {
  const met = needsMet(m);
  return [
    'Two loaners parked, a table for six on the garden apron.',
    met === 3 ? 'Every chair went to what its guest asked for.' : `${met} of 3 guests got the chair they asked for.`,
    m.text.mara === 'sit' ? 'Mara took a place.' : "Mara kept working; one place is laid for Bea.",
    `Supper $${SUPPER}: $${m.values.fromEnvelope ?? SUPPER} from the office envelope${m.flags.contributed ? `, $${CONTRIBUTION} from Mara` : ''}; Esther says the staff earned it.`,
  ].join(' ');
}
function settlementLine(m: Memory): string {
  const p = plan(m);
  if (p === 'collective') return `Settled in the open: the envelope's $${ENVELOPE} counts toward the $${WAGES} in wages; the office pays the other $${WAGES - ENVELOPE}. Staff chose their own wording on the notice.`;
  if (p === 'private') return `Settled privately: $${balance(m)} went back to Arlo, the supper became an approved staff evening, and $${WAGES} in wages goes through payroll by Friday.`;
  return `Settled quietly: Gilt pays $${WAGES} in wages and sponsors the evening; $${balance(m)} went back to Arlo. Those who accepted get $${DISCRETION} each for discretion.`;
}
function summaryTwo(c: LongCtx): string {
  const m = c.run, p = plan(m);
  const names = STAFF.filter(slot => m.text[`consent.${slot}`]).map(slot => `${FIRST[slot]} ${m.text[`consent.${slot}`]}`);
  return [
    m.text.sabine === 'seated' ? 'Sabine was given a chair at the end.' : 'Sabine was refused a chair and stood on the path.',
    `Wages owed: $${WAGES}, verified.`,
    p === 'collective' ? 'Ledger disclosed.' : p === 'private' ? "Balance returned to Arlo; wages by payroll." : 'Gilt paid for quiet and sponsorship.',
    names.length ? `Consent: ${names.join(', ')}.` : '',
  ].filter(Boolean).join(' ');
}
function summaryThree(c: LongCtx): string {
  const m = c.run, p = plan(m);
  // Who is actually sitting: hosts who stand are not, and nobody is seated by the welcome they were refused.
  const hostsStand = m.text.welcome?.endsWith('stand') ?? false;
  const seated = [...DINERS.filter(slot => diningTonight(m, slot) && present(c, slot) && !(slot === 'esther' && hostsStand)),
    ...(m.text.linus === 'joined' ? ['linus'] : []), ...(m.text.sabine === 'seated' || m.text.welcome === 'sabine-sit' ? ['sabine'] : []),
    ...(m.text.welcome !== 'unwelcome' && (m.text.maraAnswer === 'sit' || m.text.mara === 'sit' && m.text.revise !== 'mara') ? ['mara'] : [])];
  const stood = ({ 'mara-stand': 'Mara stood with Esther: hosts stand.', 'sabine-stand': 'Sabine stood with Esther at the counter.',
    unwelcome: 'Mara was not asked to sit.', refusal: 'Sabine stayed on the path.' } as Record<string, string>)[m.text.welcome ?? ''] ?? '';
  const empty = [...STAFF.filter(slot => !attending(m, slot)).map(slot => `${FIRST[slot]}'s`), ...(seatOf(m, 'bea') && m.text.welcome !== 'sabine-sit' && m.text.maraAnswer !== 'sit' ? ["Bea's"] : [])];
  return [
    p === 'collective' ? 'Wages settled in the open; the staff wrote the notice.' : p === 'private' ? 'Wages settled privately; the accounts still differ.' : 'Gilt paid for the quiet and the card.',
    `At the table: ${list(seated.map(slot => FIRST[slot]))}.`, stood,
    empty.length ? `Empty: ${list(empty)} chair${empty.length > 1 ? 's' : ''}.` : '',
    m.text.linus === 'declined' ? 'Linus took a plate home instead.' : '',
    m.flags.foodLost ? 'Half portions: the counter went over.' : '',
  ].filter(Boolean).join(' ');
}

// ── Presentation ────────────────────────────────────────────────────────────
/** Each place at the table is one prop: its chair, and the setting laid in front of it. */
function places(m: Memory, ending: string, ep: number): RarePropView[] {
  const out: RarePropView[] = [];
  const sponsored = plan(m) === 'quiet' && (ep === 2 || ending === 'quiet_sponsorship');
  const bare = where(m, 'cloth') === 'set' || ep > 0 || !!ending ? '' : '|bare';
  const set1 = where(m, 'chairs1') === 'set' || ep > 0 || !!ending, set2 = where(m, 'chairs2') === 'set' || ep > 0 || !!ending;
  const servedAll = ep === 0 ? !!m.flags.supperServed : ep === 1 ? !!m.flags.verified : !!m.flags['served.all'] || !!ending;
  const plate = (slot: string): string => servedAll || m.flags[`served.${slot}`] ? (m.flags.foodLost ? 'half' : 'served') : 'laid';
  const one = (place: Place): void => {
    const owner = ['lotte', 'cass', 'femi', 'esther', 'mara', 'bea'].find(slot => seatOf(m, slot) === place);
    const absent = !!owner && STAFF.includes(owner as Staff) && !attending(m, owner as Staff) && (ep === 2 || !!ending);
    // Bea's place stays laid for her, unless Esther gave it to somebody tonight: then that person eats there.
    const inBeas = m.text.welcome === 'sabine-sit' ? 'sabine' : m.text.maraAnswer === 'sit' ? 'mara' : '';
    const laid = !owner ? '' : owner === 'bea' && !inBeas || absent ? 'laid' : plate(owner === 'bea' ? inBeas : owner);
    const label = owner === 'bea'
      ? m.text.welcome === 'sabine-sit' ? "Bea's chair · Esther gave it to Sabine tonight" : m.text.maraAnswer === 'sit' ? "Bea's chair · Mara is sitting in it" : "Bea's place · she's on nights"
      : owner === 'mara' && m.text.revise === 'mara' && m.text.linus === 'joined' ? "Mara's place · she gave it to Linus"
        : absent ? `${FIRST[owner!]}'s place · not coming` : owner ? `${FIRST[owner]}'s place` : 'A folding chair at the table';
    out.push(prop(`place-${place}`, 'table-place', label, SEAT[place], { heading: SEAT[place].h, variant: `${owner === 'bea' ? 'name' : sponsored ? 'sponsor' : ''}|${laid}${laid ? bare : ''}` }));
  };
  if (set1) for (const place of ['N1', 'N2', 'N3'] as const) one(place);
  if (set2) {
    for (const place of ['S2', 'S3'] as const) one(place);
    out.push(prop('place-head', 'table-place', 'The head of the table · nobody sits here', SEAT.HEAD, { heading: SEAT.HEAD.h, variant: sponsored ? 'sponsor|' : '|' }));
  }
  if (where(m, 'spare') === 'foot' || m.text.spareAt === 'foot') {
    const guest = m.text.sabine === 'seated' ? 'Sabine' : m.text.linus === 'joined' && m.text.revise === 'spare' ? 'Linus' : '';
    out.push(prop('place-foot', 'table-place', guest ? `The borrowed spare chair · ${guest}'s place` : 'The borrowed spare chair, at the end by the path', SEAT.FOOT,
      { heading: SEAT.FOOT.h, variant: `plain|${plate(guest.toLowerCase() || 'foot')}${bare}` }));
  }
  return out;
}
function dressing(v: LongViewCtx, m: Memory, ending: string): RarePropView[] {
  const out: RarePropView[] = [], ep = v.episode, terminal = ending === 'banquet_interrupted' || ending === 'table_cleared';
  if (!ending) {
    out.push(prop('bay-a', 'parking-bay', 'Service bay 1 · the wagon', BAY_A, { heading: NORTH }));
    out.push(prop('bay-b', 'parking-bay', 'Service bay 2 · the van', BAY_B, { heading: NORTH }));
    out.push(prop('drop', 'stop-line', 'Drop-off', DROP, { heading: EAST }));
  }
  if (terminal) {
    out.push(prop('stack', 'folding-chair', ending === 'table_cleared' ? 'Folding chairs, stacked and chained to the railing' : 'Folding chairs, stacked', P(-374.2, -584.6), { heading: SOUTH, variant: 'folded' }));
    out.push(prop('notice', 'table-notice', ending === 'table_cleared' ? 'The table was cleared' : 'Staff supper · postponed', P(-367.6, -583.2), { heading: SOUTH, variant: 'interrupted' }));
    return out;
  }
  const tableSet = where(m, 'tables') === 'set' || ep > 0 || !!ending;
  if (tableSet) {
    const sponsored = plan(m) === 'quiet' && (ep === 2 || ending === 'quiet_sponsorship');
    const cloth = where(m, 'cloth') === 'set' || ep > 0 || !!ending;
    const variant = sponsored ? 'sponsored' : ending === 'private_restitution' ? 'small' : cloth ? 'cloth' : 'bare';
    out.push(prop('table', 'folding-table', sponsored ? 'Two tables under Gilt linen' : cloth ? 'Two folding tables under one good cloth' : 'Two folding tables, end to end', TABLE, { heading: 0, variant }));
    out.push(...places(m, ending, ep));
  }
  const counter = counterAt(m) || (ep > 0 || ending ? 'back' : '');
  if (counter) {
    const food = m.flags.foodLost ? 'spilled' : ep === 0 && !m.flags.paid ? 'docket' : '';
    out.push(prop('counter', 'supper-counter', m.flags.foodLost ? 'The supper counter · half the food on the gravel' : "The supper counter · Coulter's hampers", COUNTER[counter], { heading: COUNTER[counter].h, variant: food }));
  }
  const env = m.text.envelope;
  if (env === 'face' && !ending) out.push(prop('envelope', 'event-envelope', "The office envelope · Sabine Merrit's monogram, turned toward the table", offset(TABLE, -.6, 0), { heading: SOUTH, y: where(m, 'cloth') === 'set' || ep > 0 ? ON_TABLE : ON_TABLE - .02, variant: 'face' }));
  if (env === 'held' && !ending) out.push(prop('envelope', 'event-envelope', `The office envelope · counted and held: $${balance(m)}`, offset(COUNTER.back, .55, 0), { heading: SOUTH, y: ON_COUNTER, variant: 'held' }));
  if (ep === 1 && !ending && !plan(m)) out.push(prop('ledger', 'hours-ledger', "Esther's hours book", offset(COUNTER.back, -.55, 0), { heading: SOUTH, y: ON_COUNTER, variant: m.flags.ledgerRead ? 'open' : '' }));
  if (plan(m) === 'collective' && (ep >= 1 || ending)) out.push(prop('ledger', 'hours-ledger', 'The ledger, open on the table', offset(TABLE, .9, 0), { heading: SOUTH, y: ON_TABLE, variant: 'open' }));
  if (ending === 'collective_settlement') out.push(prop('notice', 'table-notice', 'Staff supper · wages settled in full · written by the staff', P(-367.6, -583.2), { heading: SOUTH, variant: 'staff' }));
  if (plan(m) === 'quiet' && (ep === 2 || ending === 'quiet_sponsorship')) out.push(prop('notice', 'table-notice', 'This evening kindly supported by Gilt Household Services', P(-367.6, -583.2), { heading: SOUTH, variant: 'sponsor' }));
  // The tray Esther walks out of the wagon during the arrival test.
  return out;
}
function scene(v: LongViewCtx): LongScene {
  const run = v.run, record = v.record;
  const memory: Memory = run ?? (v.paused ? record?.long?.suspended : null) ?? record ?? { text: {}, flags: {}, values: {} };
  const props: RarePropView[] = [], actors: RareCastView[] = [], targets: RareTarget[] = [];
  const completed = !run && !!record?.completed, ending = completed ? record?.long?.terminal || record?.long?.ending || '' : '';
  const started = !!run || v.paused || (record?.episode ?? 0) > 0 || completed;
  const stay = (slot: string, p: Vec2, extra: Partial<RareCastView> = {}): void => { const view = cast(v, slot, p, extra); if (view) actors.push(view); };
  if (!started) {
    // Discovery: the folding tables half into the wagon, Linus defending the leather, Lotte rehearsing an announcement.
    const wagon = v.s.vehicles.find(it => it.id === slotId(ID, 'wagon'));
    props.push(prop('tables', 'folding-table', 'Two folding tables, half in the wagon', wagon ? tail(wagon) : offset(WAGON_GATE, 0, -2.9), { heading: NORTH, variant: 'folded' }));
    stay('esther', ESTHER_GATE, { heading: WEST });
    stay('linus', LINUS_GATE, { heading: WEST });
    stay('lotte', LOTTE_REHEARSE, { heading: NORTH });
    return { phase: v.chapter.invitation, progress: 0, props, actors, targets };
  }
  props.push(...dressing(v, memory, ending));
  if (!run) {
    if (completed) {
      const sitAt = (slot: string): void => { const chair = chairOf(memory, slot); if (chair) stay(slot, chair, { heading: chair.h, pose: 'sitting' }); };
      if (ending === 'collective_settlement') { sitAt('lotte'); sitAt('cass'); }
      else if (ending === 'private_restitution') { sitAt('femi'); sitAt('cass'); }
      else if (ending === 'quiet_sponsorship') { sitAt('lotte'); sitAt('femi'); }
    } else {
      stay('esther', ESTHER_HOST, { heading: SOUTH });
      stay('lotte', LOTTE_COUNTER, { heading: SOUTH });
    }
    return { phase: completed ? v.meta.outcomes[ending]?.title ?? v.def.title : v.paused ? 'Paused' : v.chapter.invitation,
      progress: completed ? 1 : (record?.episode ?? 0) / 3, props, actors, targets };
  }
  const c = { ...v, run } as unknown as LongCtx, m = run, stage = v.chapter.stages[run.stage] ?? '', ep = v.episode;
  for (const slot of CAST) {
    const actor = who(c, slot);
    if (!actor || riding(actor)) continue;
    const seated = m.flags[`sat.${slot}`] && !actor.moving;
    const view = cast(v, slot, actor, seated ? { pose: 'sitting' } : slot === 'lotte' && gap(actor, LOTTE_COUNTER) < .8 && !actor.moving ? { pose: 'working' } : {});
    if (view) actors.push(view);
  }
  const esther = who(c, 'esther');
  if (ep === 0 && stage === 'test' && esther && ['walk', 'blocked'].includes(m.text.test ?? ''))
    props.push(prop('tray', 'banquet-tray', 'Esther with a tray', ahead(esther, .42), { heading: esther.heading }));
  const T = (id: string, label: string, p: Vec2, r = 1.4, inVehicle = false): void => { targets.push(target(id, label, p, r, inVehicle)); };
  if (run.flags.threat) {
    const calm = esther ?? who(c, 'lotte');
    if (calm) T('calm', 'Put the weapon away', calm, 3);
    return { phase: 'A weapon is out. Nobody at the table is moving.', progress: run.progress, props, actors, targets, pressure: 'Holster, then talk to them.' };
  }
  if (v.s.wanted.phase !== 'clear') return { phase: 'Police on the hill. Nobody sits down until it is clear.', progress: run.progress, props, actors, targets };
  const held = carrying(c), wagon = ride(c, 'wagon'), van = ride(c, 'van'), mine = playerCar(v.s);
  let phase = v.chapter.directions;
  let pressure: string | undefined = held ? `Carrying: ${LABEL[held] ?? held}` : undefined;
  const lift = (key: string, label: string, from: VehicleState | undefined, home: Vec2): void => {
    if (held || !from || from.health <= 0) return;
    if (gap(from, home) < 30) T(`lift-${key}`, label, tail(from), 2.2);
  };
  if (ep === 0) {
    if (stage === 'cars') {
      if (wagon && mine?.id !== wagon.id && !(gap(wagon, BAY_A) < 1.7 && stopped(wagon))) T('wagon', 'The loaned wagon', wagon, .01);
      if (van && mine?.id !== van.id && !(gap(van, BAY_B) < 1.7 && stopped(van))) T('van', 'The loaned van', van, .01);
      T('bay-a', 'Service bay 1 · the wagon, nose in', BAY_A, .01, true);
      T('bay-b', 'Service bay 2 · the van, nose in', BAY_B, .01, true);
      phase = 'Drive the two loaners from the west gate into the bays on the apron. Keep them off the path.';
    } else if (stage === 'unload') {
      if (where(m, 'tables') === 'wagon') lift('tables', 'Lift the folding tables out of the wagon', wagon, BAY_A);
      else for (const key of ['chairs1', 'chairs2']) if (where(m, key) === 'wagon') lift(key, `Lift ${LABEL[key].toLowerCase()} out of the wagon`, wagon, BAY_A);
      if (where(m, 'counter') === 'van') lift('counter', 'Lift the supper counter out of the van', van, BAY_B);
      if (held === 'tables') T('put-tables', 'Set the tables up, end to end', TABLE, 1.8);
      if (held === 'chairs1' || held === 'chairs2') T(`put-${held}`, 'Unfold the chairs round the table', TABLE, 2);
      if (held === 'counter') { T('put-kerb', 'Counter by the kerb (Esther)', COUNTER.kerb, 1.3); T('put-back', 'Counter behind the table (Lotte)', COUNTER.back, 1.3); }
      phase = 'Tables first, then the chairs, then the counter. Esther and Lotte disagree about the counter.';
    } else if (stage === 'test') {
      const t = m.text.test ?? '';
      if (!t) { T('drop', 'Pull the wagon up at the drop-off, at the kerb', DROP, .01, true); phase = 'Arrival test: bring the wagon round to the drop-off as if it were full of guests.'; }
      else if (t === 'blocked' && m.text.blocker === 'counter') {
        if (!held) T('lift-counter', 'Lift the counter out of the way', COUNTER.kerb, 1.4);
        if (held === 'counter') T('put-back', 'Set the counter behind the table', COUNTER.back, 1.3);
        phase = 'The counter blocks the walk from the car door. Move it.';
      } else if (t === 'blocked') phase = 'A parked car is standing in the walk from the drop-off to the table. Move it.';
      else phase = 'Esther is walking a tray from the car door to the table.';
    } else if (stage === 'seats') {
      const guest = nextGuest(m);
      if (guest && m.flags.staffSaid) for (const place of freePlaces(m)) T(`seat-${place}`, `Show ${FIRST[guest]} to this chair`, SEAT[place], .7);
      if (!guest && seatOf(m, 'esther') && !m.text.mara && m.flags.offerSaid) {
        const last = freePlaces(m)[0];
        if (last) T('sit', 'Take the last place yourself', SEAT[last], .8);
        T('work', 'Keep working', offset(COUNTER[counterAt(m) || 'back'], 1.4, .6), 1.1);
      }
      phase = guest ? (m.flags.staffSaid ? `${FIRST[guest]} has said what they need from a chair. Show them to one.` : 'The staff are coming in for the rehearsal.') : 'Esther has taken her chair. There is one place left.';
    } else if (stage === 'envelope') {
      const counter = COUNTER[counterAt(m) || 'back'];
      if (!m.flags.docketRead) T('docket', "Read the supplier's docket on the hampers", counter, 1.4);
      if (v.s.player.cash >= CONTRIBUTION) T('contribute', `Put in $${CONTRIBUTION} of your own first`, offset(counter, -1.2, .9), 1);
      T('pay', "Let Esther pay Coulter's out of the envelope", offset(counter, 1.2, .9), 1);
      phase = "Coulter's want $180 on collection. Esther has an envelope.";
    } else if (stage === 'supper') {
      if (where(m, 'cloth') === 'wagon') lift('cloth', 'Lift the good tablecloth out of the wagon', wagon, wagon ? P(wagon.x, wagon.z) : BAY_A);
      if (held === 'cloth') T('lay-cloth', 'Lay the cloth', TABLE, 1.8);
      if (where(m, 'cloth') === 'set' && m.flags.supperServed) {
        const mineSeat = seatOf(m, 'mara');
        if (mineSeat) T('sit-down', 'Sit down in your place', SEAT[mineSeat], .9);
        T('stand-by', 'Stand by the counter while they eat', offset(COUNTER[counterAt(m) || 'back'], 1.3, .4), 1);
      }
      phase = where(m, 'cloth') !== 'set' ? 'One good cloth, in the wagon.' : m.flags.supperServed ? 'Supper is on the table.' : 'Lotte is bringing the plates out.';
    }
  } else if (ep === 1) {
    const sabine = who(c, 'sabine'), arlo = who(c, 'arlo');
    if (stage === 'guest') {
      if (m.text.guest === 'asked' && sabine) T('explain', 'Tell her who runs the table', sabine, 2);
      if (m.text.guest === 'refused') { if (esther) T('advocate', 'Ask Esther to let her sit at the end', esther, 2); if (sabine) T('respect', 'Leave it with Esther', sabine, 2); }
      if (m.text.guest === 'admitted') {
        if (where(m, 'spare') === 'van') lift('spare', 'Lift the spare chair out of the van', van, BAY_B);
        if (held === 'spare') T('put-foot', 'Set it at the end, by the path', SEAT.FOOT, 1);
      }
      phase = m.text.guest === 'admitted' ? 'Esther said one chair, at the end by the path. The spare is in the van.' : m.text.guest === 'refused' ? 'Esther said no. Mara can argue or leave it.' : 'Someone is early.';
    } else if (stage === 'serve') {
      if (!held) T('plate', 'Take a plate from the counter', COUNTER.back, 1.3);
      if (held === 'plate') for (const slot of [...DINERS, 'sabine']) {
        const actor = who(c, slot);
        if (actor && present(c, slot) && !m.flags[`served.${slot}`]) T(`serve-${slot}`, `Serve ${FIRST[slot]}`, actor, 1.4);
      }
      phase = 'Serve the practice supper, one plate at a time, and listen.';
    } else if (stage === 'account') {
      if (!m.flags.ledgerRead) T('ledger', "Read Esther's hours book", offset(COUNTER.back, -.55, 0), 1.3);
      if (!m.flags.memoSeen && sabine && present(c, 'sabine')) T('memo', "Ask Sabine for her office's memo", sabine, 1.8);
      if (m.flags.verified && !m.flags.held) T('hold', 'Count the envelope and hold it on the counter', offset(TABLE, -.6, 0), 1.4);
      phase = m.flags.verified ? 'The envelope belongs to her office. Count what is left and hold it.' : 'Check the hours against the memo.';
    } else if (stage === 'arlo') {
      if (m.flags.arloSaid) {
        T('disclose', 'Put the ledger on the table', offset(COUNTER.back, -.55, 0), 1.3);
        if (arlo && present(c, 'arlo')) {
          T(m.flags['heard.private'] ? 'accept-private' : 'hear-private', m.flags['heard.private'] ? "Accept Arlo's private terms" : "Hear Arlo's private terms", offset(arlo, -1.1, .8), 1);
          T(m.flags['heard.quiet'] ? 'accept-quiet' : 'hear-quiet', m.flags['heard.quiet'] ? 'Accept the paid quiet' : 'Hear what else Gilt offers', offset(arlo, 1.1, .8), 1);
        }
      }
      phase = m.flags.arloSaid ? 'Forks are down. Arlo wants the envelope.' : 'Somebody from Gilt is walking up from the road.';
    } else if (stage === 'consent') {
      const p = plan(m);
      for (const slot of STAFF) { const actor = who(c, slot); if (actor && present(c, slot) && !m.text[`consent.${slot}`]) T(`ask-${slot}`, p === 'collective' ? `Ask ${FIRST[slot]} about their name` : p === 'private' ? `Put the private terms to ${FIRST[slot]}` : `Put the paid quiet to ${FIRST[slot]}`, actor, 1.4); }
      if (consentDone(c)) T('write', 'Write the settlement down', TABLE, 1.8);
      phase = p === 'collective' ? 'Each of them decides about their own name.' : p === 'private' ? 'Each of them hears the private terms.' : 'Each of them can say no to the paid quiet.';
    }
    pressure = held ? `Carrying: ${LABEL[held] ?? held}` : m.flags.held ? `Held: $${balance(m)}` : m.flags.paid ? `Envelope: $${balance(m)}` : undefined;
  } else {
    const sabine = who(c, 'sabine');
    if (stage === 'pickup') {
      const riders = (['femi', 'cass'] as const).filter(slot => attending(m, slot) && !m.flags[`home.${slot}`]);
      const aboard = riders.filter(slot => m.flags[`aboard.${slot}`]);
      if (wagon && mine?.id !== wagon.id && !aboard.length) T('wagon', 'The wagon', wagon, .01);
      if (riders.some(slot => !m.flags[`aboard.${slot}`])) T('office', 'Collect them at the office door', PICKUP, .01, true);
      else if (riders.length) T('dropoff', 'Bring them in at the drop-off', DROP, .01, true);
      phase = riders.some(slot => !m.flags[`aboard.${slot}`]) ? 'Take the wagon to the office door and collect the guests.' : 'Bring them in through the drop-off, the way you practised.';
    } else if (stage === 'serve') {
      if (!held) T('plate', 'Take a plate from the counter', COUNTER.back, 1.3);
      if (held === 'plate') for (const slot of [...DINERS, 'sabine']) {
        const actor = who(c, slot);
        const dining = slot === 'sabine' ? m.text.sabine === 'seated' : diningTonight(m, slot as Diner);
        if (actor && present(c, slot) && dining && !m.flags[`served.${slot}`]) T(`serve-${slot}`, `Serve ${FIRST[slot]}`, actor, 1.4);
      }
      phase = 'Serve everybody at the table.';
    } else if (stage === 'late') phase = 'Somebody is walking up from the road in a driver\'s suit.';
    else if (stage === 'revise') {
      const mode = m.text.revise;
      if (!mode) {
        const open = reviseOpen(c);
        if (open.includes('spare')) T('opt-spare', 'Fetch the spare chair for the end', BAY_B, 1.6);
        if (open.includes('mara')) T('opt-mara', 'Give Linus your place', SEAT[seatOf(m, 'mara') || 'N1'], .9);
        if (open.includes('sabine') && sabine) T('opt-sabine', 'Ask Sabine to take the edge', sabine, 1.4);
        phase = 'Linus needs a real chair. Somebody has to move, and they get asked first.';
      } else if (mode === 'spare' && m.text.spareAt !== 'foot') {
        for (const slot of shiftNeeded(m)) { const actor = who(c, slot); if (actor && !m.flags[`shift.${slot}`]) T(`shift-${slot}`, `Ask ${FIRST[slot]} to shift up`, actor, 1.3); }
        if (where(m, 'spare') === 'van') lift('spare', 'Lift the spare chair out of the van', van, BAY_B);
        if (held === 'spare' && shiftNeeded(m).every(slot => m.flags[`shift.${slot}`])) T('put-foot', 'Set the spare chair at the end', SEAT.FOOT, 1);
        phase = 'Ask the two at the end, then bring the spare chair.';
      } else if (mode === 'sabine' && m.text.sabine === 'seated' && sabine) { T('ask-sabine', 'Ask her', sabine, 1.4); phase = 'Ask Sabine.'; }
      else if (!m.flags.cleared) {
        if (wagon && mine?.id !== wagon.id) T('wagon', 'The wagon', wagon, .01);
        T('clear', 'Park the wagon back in its bay, out of the view', BAY_A, .01, true);
        phase = 'The wagon is parked across the view. Move it.';
      } else phase = m.text.linus === 'declined' ? 'Linus is taking a plate home.' : 'Linus is sitting down.';
    } else if (stage === 'welcome') {
      if (m.text.welcome === 'mara-sit' && !m.text.maraAnswer) {
        T('accept-seat', "Sit in Bea's chair", SEAT[seatOf(m, 'bea') || 'N1'], .9);
        T('decline-seat', 'Thank her, and stay by the counter', offset(COUNTER.back, 1.3, .4), 1);
      }
      phase = 'Esther decides who is welcome at her table.';
    } else if (stage === 'meal') {
      if (m.flags.receipt) T('eat', 'Stay for supper', TABLE, 2.4);
      phase = m.flags.receipt ? 'The receipt is on the table. Nobody is selling anything.' : 'Arlo is coming with the receipt.';
    }
  }
  return { phase, progress: run.progress, props, actors, targets, pressure };
}

registerLong(ID, {
  setup, step, use, scene, policy, warning, withdraw, world,
  cast: () => CAST,
});
