import { registerLong, type LongPolicy, type LongScene, type LongViewCtx } from './registry';
import {
  alight, car, cast, chapterEnd, conclude, dead, decide, face, fate, gap, goto, note, notice, person, prop, rarePlayer,
  riding, say, slotId, stageName, stopped, target, vehicle, walk, who, type LongCtx,
} from './kit';
import { createVehicleDamage } from '../vehicle-damage';
import { rectangleContact, vehicleRectangle } from '../vehicle-footprint';
import { worldCollisionIndex } from '../../navigation';
import { resolveVehicleModel } from '../../vehicle-catalog';
import { ARM_LOW, LE10_FLAT, RING_SPEED, SLIP_SPEED, armBox, loadForm, loadPose, placeBox, type ArmBox } from './le10-load';
import type { RareCastView, RareDirectorHooks, RarePropView, RareRecord, RareTarget } from '../../rare-types';
import type { GameState, NpcState, Vec2, VehicleState, WorldDefinition } from '../types';

/**
 * LE10 — A Monument to Nobody. Veda Hask's sculpture of welded tools rides a hired flatbed from the Crown Title Office
 * forecourt to Grant Orsell's plinth in the Crown Development side yard. Mara walks round the load, picks how it rides,
 * stages it and drives a supervised proving run with two kerbside checks and a choice at the yard mouth; then hears whose
 * tools are clamped into it, tries the frame without them, and settles what goes up, on what terms and under what plaque.
 * The load has one fixed envelope per configuration (le10-load): its arm meets walls, lamp posts, tall vehicles and Grant's
 * banner stands, and the piece remembers every scrape, jolt and slipped strap.
 * Facts: want, orient (reach|trail), form (full|open), gate (wide|fold), plan (return|restitution|intact),
 * cust.<gauge|level> (armature|case|demo|bench|tavian|ines), cond.<gauge|level> (intact|scored|broken), case.at (bed|mara|bench),
 * plaque.approved, plaque.placed, plaque.claim (true|misleading|false), attend.<veda|tavian>, codaVariant, work, worker, seen.<arm|crest|foot>,
 * footprint, moved, staged, stop1, stop2, overshot.<1|2>, folded, slack, arrived, toolSeen, rubbing, titleSaid, down.<0|1>,
 * lost.flat, sub.flat, towed, wreck.gauge, onPlinth, tavianIn, named.gauge, traced.<gauge|level|scrap>, letter, tagged, unclamped, demo, grantIn,
 * heard.<grant|veda|tavian>, reclamped, locked, settled, cleared, plaqueSaid, plaqueRead, mounted, unveiled, away.<slot>,
 * x/z/h.flat, vhp, fhp, scrape.<arm|hand>, slips, slipT, scrapeCool, cond.load, knocks, wrecks, workT, rubT.
 */
const ID = 'LE10';
type Memory = { text: Record<string, string>; flags: Record<string, boolean>; values: Record<string, number> };
interface Pose extends Vec2 { h: number }
type Plan = 'return' | 'restitution' | 'intact';
type Frame = { x: number; z: number; heading: number };
const P = (x: number, z: number): Vec2 => ({ x, z });
const N = 0, E = Math.PI / 2, S = Math.PI, W = -Math.PI / 2;
const CAST = ['veda', 'grant', 'tavian', 'ines'] as const;
const MODEL = 'harbor-flatbed', PAINT = 0x6d6a64;
const KEY: Record<Plan, string> = { return: 'tools_returned', restitution: 'restitution_monument', intact: 'patron_commission' };
const TOTAL: Record<Plan, number> = { return: 300, restitution: 380, intact: 500 };
const SETTLEMENT = 400;
const PLAN_NAME: Record<Plan, string> = {
  return: 'the tools go home and the frame goes up on its own', restitution: 'Crown pays both claimants and the plaque says paid, not given',
  intact: "the whole piece goes up on Grant's terms",
};
const PLAQUE_FOR: Record<Plan, string> = { return: 'returned', restitution: 'paid', intact: 'commission' };

// ── Places ───────────────────────────────────────────────────────────────────
// Crown Title Office forecourt: the building's south face is z -675 and the kerb of the road along z -640 is z -647.
// The flatbed waits square in the forecourt, nose west; the chalk outline is by the gate, nose south, so the run leaves
// with one right turn into the near lane.
const YARD: Pose = { x: 58.5, z: -666, h: W }, PAD: Pose = { x: 50, z: -656.5, h: S };
const VEDA_YARD = P(55.4, -670.2), GRANT_YARD = P(47.2, -668.6), GRANT_IN = P(44, -652.6);
const TAVIAN_IN = P(66.4, -652.6), TAVIAN_YARD = P(60.6, -670.6), BENCH = P(64.6, -671.4), BENCH_SIDE = P(64.6, -670.3);
/** Where a withdrawn or closed commission leaves the piece: on its skid against the Title Office's east wall. */
const SKID: Pose = { x: 68.4, z: -693.5, h: N };
// The proving run: two kerbside stops in the westbound lane, the arm over the pavement.
const STOP1: Pose = { x: -40, z: -645.3, h: W }, STOP2: Pose = { x: -120, z: -645.3, h: W };
// Crown Development's side yard: a paved strip between the building's east wall (x -179) and the street at x -160, open to
// the south at z -666 (where Grant's banner stands narrow the mouth to 3.6 m) and to the back street at its north end.
const CROWN = P(-176, -668), PLINTH = P(-177.9, -675);
const BAY_N: Pose = { x: -175.2, z: -676, h: N }, BAY_S: Pose = { x: -175.2, z: -674, h: S };
const STANDS: readonly Vec2[] = [P(-177.45, -666.6), P(-172.95, -666.6)];
// People wait in the yard's east strip or by the wall, never in the lane the flatbed uses to come and go along x -175.
const GRANT_CROWN = P(-181.4, -663.4), GRANT_LOOK = P(-171.4, -673.6), GRANT_SETTLE = P(-172.8, -681.6), GRANT_PLAQUE = P(-175.6, -671.2);
const EASEL = P(-176.6, -670.2), HANDOVER = P(-177.6, -685), BENCH_AT = P(-176.3, -685);
const TAVIAN_CROWN = P(-172.4, -687.2), INES_CROWN = P(-171.6, -683), INES_GONE = P(-170.5, -700), VEDA_BENCH = P(-177.6, -683);
const PLAQUE_FACE = P(-176.4, -675), VEDA_PLINTH = P(-177.9, -677.5), VEDA_AWAY = P(-181.8, -661), TAVIAN_BACK = P(-171.4, -668.4);
const YARD_BOX = { x0: -179, x1: -167, z0: -708, z1: -666 };
/** The agreed lines: forecourt to the second stop, then straight in through the stands or round by the north end. */
const ROUTES: readonly (readonly Vec2[])[] = [
  [P(58.5, -666), P(54, -665.4), P(51.6, -663.4), P(50.3, -660.6), P(50, -656.5), P(50, -651.5), P(49, -647.4), P(46.2, -644.6), P(42, -643.4),
    P(30, -643.4), P(0, -643.6), P(-30, -644.6), P(-40, -645.3), P(-60, -643.6), P(-100, -643.6), P(-112, -644.6), P(-120, -645.3)],
  [P(-120, -645.3), P(-150, -643.4), P(-163.5, -643.6), P(-169.5, -645.5), P(-173.6, -649.6), P(-175.2, -655), P(-175.2, -680)],
  [P(-120, -645.3), P(-145, -643.4), P(-152.5, -644.5), P(-156.3, -648.5), P(-157, -655), P(-157, -712), P(-158.2, -718.6),
    P(-162.5, -722.6), P(-168, -722), P(-172.5, -718.6), P(-174.8, -713.5), P(-175.2, -706), P(-175.2, -674)],
];

const PLAQUE_TEXT: Record<string, string> = {
  returned: 'VEDA HASK · FRAME · A gauge and a level hung here. They went home to Tavian Fen and Ines Corr.',
  paid: 'VEDA HASK · With tools of Tavian Fen and Ines Corr, taken by collectors and paid for by Crown Development. Not given.',
  commission: 'VEDA HASK · Commissioned by Crown Development',
  gift: 'A GIFT FROM THE PEOPLE · Crown Development, in proud partnership with the city',
};
/** The plaque as it reads for this run: restitution names a broken gauge as a loss rather than a returned tool. */
const plaqueText = (m: Memory, placed: string): string => placed === 'paid' && m.text['cond.gauge'] === 'broken'
  ? `${PLAQUE_TEXT.paid} The gauge was broken in transit.` : PLAQUE_TEXT[placed] ?? '';
const WHERE: Record<string, string> = {
  armature: 'clamped in the piece', case: "in Veda's case", demo: "in Tavian's bench fixture", bench: 'on the handover bench',
  tavian: "back in Tavian's hands", ines: "back in Ines Corr's hands",
};

const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const round = (n: number, k = 100): number => Math.round(n * k) / k;
const list = (names: string[]): string => !names.length ? 'nobody' : names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
const plan = (m: Memory): Plan | '' => (m.text.plan === 'return' || m.text.plan === 'restitution' || m.text.plan === 'intact' ? m.text.plan : '');
const frameOf = (p: Pose): Frame => ({ x: p.x, z: p.z, heading: p.h });
/** A point in a vehicle's own frame (+x its right flank, +z towards the tail) placed in the world. */
const at = (v: Frame, lx: number, lz: number): Vec2 => ({
  x: v.x + lx * Math.cos(v.heading) - lz * Math.sin(v.heading), z: v.z + lx * Math.sin(v.heading) + lz * Math.cos(v.heading),
});
/** +1 when the right flank faces east, -1 when the left one does: the side of the plinth bay people can stand on. */
const east = (v: Frame): number => Math.cos(v.heading) >= 0 ? 1 : -1;
const scrapes = (m: Memory): number => (m.values['scrape.arm'] ?? 0) + (m.values['scrape.hand'] ?? 0);
const broken = (m: Memory): boolean => m.text['cond.gauge'] === 'broken';
/** The gauge bent through while it still braces the joint: it shows on the piece. */
const bent = (m: Memory): boolean => broken(m) && m.text['cust.gauge'] === 'armature';
function segment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x, dz = b.z - a.z, len = dx * dx + dz * dz;
  const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len)) : 0;
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
}
const offRoute = (p: Vec2): number => Math.min(...ROUTES.flatMap(route => route.slice(1).map((b, i) => segment(p, route[i], b))));
function fx(c: LongCtx, ...tags: string[]): void {
  const effects = c.record.long?.effects;
  if (effects) for (const tag of tags) if (!effects.includes(tag) && effects.length < 32) effects.push(tag);
}

// ── The load on the bed ─────────────────────────────────────────────────────
/** The side of the bed people work from: the right flank, except beside the plinth, where only the east side is open. */
const side = (v: Frame): number => gap(v, PLINTH) < 9 ? east(v) : 1;
const turned = (m: Memory): boolean => m.text.orient === 'trail' && !m.flags.folded;
/** Tavian's gauge on the loaded bed: bracing the joint, or by the tail when the piece is turned onto the trail. */
const gaugeAt = (m: Memory, v: Frame): Vec2 => turned(m) ? at(v, -.17, 3.68) : at(v, 1.05, 1.16);
/**
 * Where somebody stands to look at, rub, tag or unclamp the gauge; and a step further out to watch. Every spot people walk to
 * keeps .9 m clear of the flatbed's body, outside the margin walkers give a parked vehicle.
 */
const gaugeSpot = (m: Memory, v: Frame): Vec2 => turned(m) ? at(v, 1.0, 4.3) : at(v, 2.15 * side(v), 2.0);
const besideGauge = (m: Memory, v: Frame): Vec2 => turned(m) ? at(v, 1.7, 4.9) : at(v, 2.7 * side(v), 2.5);
/** Ines Corr's level, clamped across the arm's end, and where to stand to read the scratches in its end cap. */
const levelAt = (m: Memory, v: Frame): Vec2 => m.text.orient === 'trail' ? at(v, 0, 4.83) : at(v, 2.2, .99);
const levelSpot = (m: Memory, v: Frame): Vec2 => m.text.orient === 'trail' ? at(v, 0, 5.6) : at(v, 3.1, .6);
/** The counterweight foot of offcut plate, seen from the left flank. */
const footSpot = (m: Memory, v: Frame): Vec2 => at(v, -2.0, m.text.orient === 'trail' ? 1.85 : 1.1);
/** Under the arm, where somebody stops and looks up at it. */
const underArm = (m: Memory, v: Frame): Vec2 => m.text.orient === 'trail' ? at(v, .9, 5.3) : at(v, 2.2, .9);
/** Veda's case rides behind the cab on the right of the bed. */
const caseSpot = (v: Frame): Vec2 => at(v, 2.0 * east(v), -.73);
const jointSpot = (v: Frame): Vec2 => at(v, 2.0, 1.0);

// ── People ───────────────────────────────────────────────────────────────────
const present = (c: LongCtx, slot: string): boolean => { const a = who(c, slot); return !!a && a.health > 0; };
const free = (a: NpcState | undefined): a is NpcState => !!a && a.health > 0 && !riding(a);
function voice(c: LongCtx, slot: string, cue: string): boolean {
  if (slot !== 'mara' && !present(c, slot)) return false;
  return say(c, cue);
}
function hold(c: LongCtx, slot: string, home: Vec2, dt: number, look: Vec2, pace = 1.5): void {
  const actor = who(c, slot);
  if (free(actor) && walk(c, actor, home, dt, pace, .45)) face(actor, look);
}
/** Seats a willing passenger once the vehicle stands still beside them, on the side they are standing. */
function seat(c: LongCtx, actor: NpcState | undefined, ride: VehicleState, dt: number): boolean {
  if (!actor || actor.health <= 0) return false;
  if (riding(actor)) return actor.vehicleId === ride.id;
  if (gap(actor, ride) > 18 || !stopped(ride)) { actor.moving = false; return false; }
  const rx = Math.cos(ride.heading), rz = Math.sin(ride.heading);
  const side = (actor.x - ride.x) * rx + (actor.z - ride.z) * rz >= 0 ? 1 : -1;
  const door = { x: ride.x + rx * 1.9 * side, z: ride.z + rz * 1.9 * side };
  if (gap(actor, ride) > 3.2 && !walk(c, actor, door, dt, 1.8, .6)) return false;
  if (c.s.peds.some(p => p !== actor && p.mode === 'riding' && p.vehicleId === ride.id)) return false;
  actor.mode = 'riding'; actor.vehicleId = ride.id; actor.moving = false;
  return true;
}
/** A vehicle somebody can step down from: standing still, or wrecked. */
const settled = (v: VehicleState | undefined): boolean => !v || v.health <= 0 || stopped(v);
function unload(c: LongCtx): void {
  for (const p of c.s.peds) if (riding(p) && c.run.actors.includes(p.id)) { const holder = c.s.vehicles.find(v => v.id === p.vehicleId); if (settled(holder)) alight(c, p, holder); }
}
function scatter(c: LongCtx, dt: number): void {
  for (const slot of CAST) {
    const actor = who(c, slot);
    if (!free(actor)) continue;
    const away = gap(actor, c.s.player) || 1;
    walk(c, actor, P(actor.x + (actor.x - c.s.player.x) / away * 5, actor.z + (actor.z - c.s.player.z) / away * 5), dt, 2.6, .7);
  }
}
/** Moves somebody to where the story needs them while nobody is looking: never in sight of the player. */
function relocate(c: LongCtx, slot: string, to: Vec2, heading: number): boolean {
  const a = who(c, slot), me = rarePlayer(c.s);
  if (!a || a.health <= 0 || riding(a)) return false;
  if (gap(a, to) < 8) return true;
  if (gap(a, me) < 45 || gap(to, me) < 45) return false;
  Object.assign(a, { x: to.x, z: to.z, heading, mode: 'waiting', moving: false, path: [], pathIndex: 0, previous: { x: to.x, z: to.z, heading } });
  return true;
}
/** Somebody who has had their say walks off; out of sight they are gone for the day. */
function retire(c: LongCtx, slot: string, to: Vec2, dt: number): void {
  const a = who(c, slot), m = c.run;
  if (!a || m.flags[`away.${slot}`]) return;
  if (free(a)) walk(c, a, to, dt, 1.5, .6);
  if (gap(a, rarePlayer(c.s)) > 40 && gap(a, to) < 3) {
    c.s.peds = c.s.peds.filter(p => p !== a); m.actors = m.actors.filter(id => id !== a.id); m.flags[`away.${slot}`] = true;
  }
}
function busy(m: Memory, id?: string): boolean { return id ? m.text.work === id : !!m.text.work; }
function begin(c: LongCtx, id: string, slot: string): void { c.run.text.work = id; c.run.text.worker = slot; c.run.values.workT = 0; }
/**
 * A timed piece of handwork: the worker walks to the spot and works for `seconds`, never on a moving load. True on the
 * frame it finishes; the clock is a saved fact, so a reload carries on rather than starting over.
 */
function labour(c: LongCtx, at_: Vec2, look: Vec2, seconds: number, dt: number): boolean {
  const m = c.run, slot = m.text.worker ?? 'veda', actor = who(c, slot);
  if (!actor || actor.health <= 0) return false;
  if (riding(actor)) { const holder = c.s.vehicles.find(v => v.id === actor.vehicleId); if (settled(holder)) alight(c, actor, holder); return false; }
  if (!walk(c, actor, at_, dt, 1.6, .45)) return false;
  face(actor, look);
  const flat = vehicle(c, 'flat');
  if (flat && !m.flags.onPlinth && !still(flat)) return false;
  m.values.workT = round((m.values.workT ?? 0) + dt, 1000);
  if (m.values.workT < seconds) return false;
  delete m.text.work; delete m.text.worker; delete m.values.workT;
  return true;
}
/** Veda back aboard: she walks to a stopped flatbed and gets in; out of sight she is brought round to it. */
function boardVeda(c: LongCtx, v: VehicleState | undefined, dt: number): boolean {
  const veda = who(c, 'veda');
  if (!v || !veda || veda.health <= 0 || v.health <= 0) return false;
  if (riding(veda)) {
    if (veda.vehicleId === v.id) return true;
    // Still sitting in a wreck: she climbs down first.
    if (!settled(c.s.vehicles.find(o => o.id === veda.vehicleId))) return false;
    alight(c, veda);
  }
  if (gap(veda, v) > 16 && still(v)) {
    const door = at(v, -2.4 * east(v), -1);
    if (!(gap(veda, v) > 30 && relocate(c, 'veda', door, v.heading))) walk(c, veda, door, dt, 1.8, .6);
    return false;
  }
  return seat(c, veda, v, dt);
}
const vedaAboard = (c: LongCtx, v: VehicleState | undefined): boolean => { const veda = who(c, 'veda'); return !!v && !!veda && riding(veda) && veda.vehicleId === v.id; };

// ── The flatbed ──────────────────────────────────────────────────────────────
const still = (v: VehicleState | undefined): v is VehicleState => !!v && v.health > 0 && stopped(v) && Math.abs(v.speed) < .35;
const driving = (c: LongCtx, v: VehicleState | undefined): boolean => !!v && c.s.player.vehicleId === v.id;
function inBay(v: VehicleState | undefined, pose: Pose, along = 1.8, across = 1.1, angle = .5, either = false): boolean {
  if (!still(v)) return false;
  const fx_ = Math.sin(pose.h), fz = -Math.cos(pose.h), dx = v.x - pose.x, dz = v.z - pose.z;
  const off = Math.abs(turn(v.heading - pose.h));
  return Math.abs(dx * fx_ + dz * fz) <= along && Math.abs(dx * fz - dz * fx_) <= across && (off <= angle || either && Math.PI - off <= angle);
}
const atPlinth = (v: VehicleState | undefined): boolean => inBay(v, BAY_N, 1.6, .6, .35) || inBay(v, BAY_S, 1.6, .6, .35);
const safeBay = (v: VehicleState): boolean => [YARD, PAD, STOP1, STOP2, BAY_N, BAY_S].some(p => inBay(v, p, 4.5, 1.6, .6, true));
function dress(v: VehicleState): void { v.color = PAINT; v.name = 'Hired flatbed'; }
function place(v: VehicleState, p: Pose): void {
  Object.assign(v, { x: p.x, z: p.z, heading: p.h, vx: 0, vz: 0, speed: 0 });
  Object.assign(v.previous, { x: p.x, z: p.z, heading: p.h });
}
function halt(v: VehicleState | undefined): void { if (v) { v.vx = 0; v.vz = 0; v.speed = 0; v.brakeLight = true; } }
function remember(m: Memory, v: VehicleState): void {
  m.values['x.flat'] = round(v.x); m.values['z.flat'] = round(v.z); m.values['h.flat'] = round(v.heading, 1000);
  m.values.vhp = round(Math.max(0, v.health));
}
function ensureFlat(c: LongCtx): VehicleState | undefined {
  const m = c.run;
  if (m.flags['lost.flat'] || m.flags.towed) return vehicle(c, 'flat');
  const x = m.values['x.flat'], saved: Pose = x === undefined ? YARD : { x, z: m.values['z.flat'], h: m.values['h.flat'] ?? W };
  const existed = !!vehicle(c, 'flat'), v = car(c, 'flat', MODEL, saved, saved.h);
  if (!v) return undefined;
  dress(v);
  if (!existed) { const hp = Math.max(1, m.values.vhp ?? 100); v.health = hp; v.damage = createVehicleDamage(hp); m.values.fhp = hp; }
  return v;
}
/** Crown's replacement flatbed, of the same length, in the Title Office yard with the surviving load on it. */
function substitute(c: LongCtx): VehicleState | undefined {
  const m = c.run, wreck = vehicle(c, 'flat');
  if (wreck) { c.s.vehicles = c.s.vehicles.filter(o => o !== wreck); m.vehicles = m.vehicles.filter(id => id !== wreck.id); }
  m.text['car.flat'] = `${slotId(ID, 'flat')}-sub`; m.flags['sub.flat'] = true; m.flags['lost.flat'] = false;
  for (const k of ['x.flat', 'z.flat', 'h.flat', 'vhp', 'fhp']) delete m.values[k];
  const made = ensureFlat(c);
  if (made) place(made, YARD);
  return made;
}

// ── Envelope and condition ───────────────────────────────────────────────────
interface Hit { id: string; kind: 'wall' | 'lamp' | 'vehicle' | 'stand'; stand?: number }
const standsOut = (c: LongCtx): boolean => c.run.episode !== 1;
const standRect = (i: number) => ({ x: STANDS[i].x, z: STANDS[i].z, heading: 0, width: .9, length: .4 });
/** The first thing the arm's fixed envelope touches: a wall or a tall fixture, a lamp post, a tall vehicle, a banner stand. */
function armHit(c: LongCtx, v: VehicleState, box: ArmBox, grow = 0, standsOnly = false): Hit | null {
  const arm = placeBox(v, box, grow), m = c.run;
  if (standsOut(c)) for (let i = 0; i < STANDS.length; i++) if (!m.flags[`down.${i}`] && rectangleContact(arm, standRect(i))) return { id: `stand-${i}`, kind: 'stand', stand: i };
  if (standsOnly) return null;
  const reach = Math.max(arm.width, arm.length) / 2 + 1;
  for (const b of worldCollisionIndex(c.w).query(arm.x - reach, arm.z - reach, arm.x + reach, arm.z + reach)) {
    const lamp = b.id.startsWith('foot-lamp');
    if (!lamp && b.height < ARM_LOW) continue;
    if (rectangleContact(arm, { x: b.x, z: b.z, heading: 0, width: lamp ? .3 : b.width, length: lamp ? .3 : b.depth })) return { id: b.id, kind: lamp ? 'lamp' : 'wall' };
  }
  for (const o of c.s.vehicles) {
    if (o.id === v.id || o.flight || gap(o, v) > 12 || resolveVehicleModel(o).visual.height < ARM_LOW) continue;
    if (rectangleContact(arm, vehicleRectangle(o))) return { id: o.id, kind: 'vehicle' };
  }
  return null;
}
function knock(c: LongCtx, i: number): void {
  const m = c.run;
  if (m.flags[`down.${i}`]) return;
  m.flags[`down.${i}`] = true; m.values.knocks = (m.values.knocks ?? 0) + 1;
  if (!say(c, 'le10.v1.knock')) notice(c, "Grant's other banner stand went over as well.");
}
/** A knock through the cradle. The gauge braces the joint, so it takes what the frame takes. */
function jolt(c: LongCtx, severity: 1 | 2): void {
  const m = c.run, braced = m.text['cust.gauge'] === 'armature' && m.text.form !== 'open', before = m.text['cond.gauge'];
  m.values['cond.load'] = Math.max(0, (m.values['cond.load'] ?? 100) - (severity === 2 ? 15 : 6));
  if (braced) {
    if (severity === 2) m.text['cond.gauge'] = 'broken';
    else if (before === 'intact') m.text['cond.gauge'] = 'scored';
    if (!say(c, 'le10.v1.jolt') && m.text['cond.gauge'] === before) notice(c, 'Another jolt through the cradle. The joint brace took it again.');
  } else if (!m.flags.joltOpen) { m.flags.joltOpen = true; notice(c, 'The frame jolted on its cradle. Nothing in it can bend that far.'); }
  if (severity === 2 && m.text['cust.level'] === 'armature' && m.text['cond.level'] === 'intact') m.text['cond.level'] = 'scored';
  if (braced && before !== m.text['cond.gauge']) {
    const now = m.text['cond.gauge'];
    // Before chapter two nobody knows whose gauge it is.
    const whose = m.episode > 0 ? "Tavian's gauge" : 'the old dial gauge bracing the joint';
    notice(c, now === 'broken' ? `The knock bent ${whose} through. Whatever happens now, it is broken.` : `${m.episode > 0 ? "Tavian's gauge" : 'The dial gauge bracing the joint'} took the knock: its glass is scored.`);
    note(c, now === 'broken' ? `Chapter ${m.episode + 1}: a hard impact bent the gauge bracing the joint. It cannot come back intact.` : `Chapter ${m.episode + 1}: an impact scored the gauge's dial.`);
  }
}
function scrape(c: LongCtx, hit: Hit, speed: number): void {
  const m = c.run, open = m.text.form === 'open', hard = speed > 6, key = open ? 'scrape.hand' : 'scrape.arm';
  m.values[key] = (m.values[key] ?? 0) + 1; m.values.scrapeCool = 1.2;
  m.values['cond.load'] = Math.max(0, (m.values['cond.load'] ?? 100) - (hard ? 22 : 10));
  if (!say(c, 'le10.v1.scrape')) notice(c, `The ${open ? "frame's hand" : 'arm'} scraped again. More bright metal.`);
  if (hit.stand !== undefined) knock(c, hit.stand);
  if (hard) jolt(c, 1);
  if (scrapes(m) === 1 || !m.flags[`scraped.${m.episode}`]) {
    m.flags[`scraped.${m.episode}`] = true;
    const what = hit.kind === 'stand' ? "one of Grant's banner stands" : hit.kind === 'lamp' ? 'a lamp post' : hit.kind === 'vehicle' ? 'a tall vehicle' : 'a wall';
    note(c, `Chapter ${m.episode + 1}: the ${open ? "frame's hand" : "arm's outer edge"} scraped ${what}${hard ? ' at speed' : ''}. The bright metal stays.`);
  }
}
/** What the bed's load suffers this frame: impacts, speed, the arm's envelope. Fixed geometry, no swinging physics. */
function load(c: LongCtx, v: VehicleState, dt: number): void {
  const m = c.run, speed = Math.abs(v.speed);
  const last = m.values.fhp ?? v.health, drop = last - v.health;
  m.values.fhp = round(v.health);
  if (drop >= 4 && v.health > 0) jolt(c, drop >= 12 ? 2 : 1);
  if (speed > RING_SPEED) say(c, 'le10.v1.ring');
  if (speed > SLIP_SPEED) {
    m.values.slipT = round((m.values.slipT ?? 0) + dt, 1000);
    if (m.values.slipT >= 1.5) {
      m.values.slipT = 0; m.values.slips = (m.values.slips ?? 0) + 1;
      m.values['cond.load'] = Math.max(0, (m.values['cond.load'] ?? 100) - (m.flags.slack ? 4 : 6));
      if (!m.flags.slack) {
        m.flags.slack = true; say(c, 'le10.v1.slip', { repeat: true });
        note(c, `Chapter ${m.episode + 1}: a ratchet strap crept at speed and the piece shifted on its cradle.`);
      }
    }
  } else if (m.values.slipT) m.values.slipT = round(Math.max(0, m.values.slipT - dt), 1000);
  const cool = Math.max(0, (m.values.scrapeCool ?? 0) - dt);
  if (m.values.scrapeCool) m.values.scrapeCool = round(cool, 1000);
  if (standsOut(c) && speed > .25) {
    const body = vehicleRectangle(v);
    for (let i = 0; i < STANDS.length; i++) if (!m.flags[`down.${i}`] && rectangleContact(body, standRect(i))) knock(c, i);
  }
  const box = armBox(loadForm(m), loadPose(m));
  if (!box || speed < .25) return;
  if (cool <= 0) { const hit = armHit(c, v, box); if (hit) { scrape(c, hit, speed); return; } }
  // Through the mouth with a hand's width to spare, Veda talks the last metre.
  if (m.episode === 2 && !m.flags.clearanceSaid && gap(v, CROWN) < 22 && !armHit(c, v, box, 0, true) && armHit(c, v, box, .45, true)) {
    m.flags.clearanceSaid = true; voice(c, 'veda', 'le10.v3.clearance');
  }
}
function wreckLoad(m: Memory): void {
  m.values['cond.load'] = Math.max(0, (m.values['cond.load'] ?? 100) - 40);
  if (m.text['cust.gauge'] === 'armature' && m.text['cond.gauge'] !== 'broken') { m.text['cond.gauge'] = 'broken'; m.flags['wreck.gauge'] = true; }
  else if (m.text['cust.gauge'] === 'case' && m.text['cond.gauge'] === 'intact') m.text['cond.gauge'] = 'scored';
  if (m.text['cust.level'] === 'armature' && m.text['cond.level'] === 'intact') m.text['cond.level'] = 'scored';
}
/** Tracks the flatbed: its place and condition, the load's wear, destruction, the one replacement, and the tow. */
function watchFlat(c: LongCtx, dt: number): boolean {
  const m = c.run;
  let v = vehicle(c, 'flat');
  if (!v && !m.flags['lost.flat'] && !m.flags.towed) v = ensureFlat(c);
  if (v && v.health <= 0 && !m.flags['lost.flat']) {
    m.flags['lost.flat'] = true; m.values.wrecks = (m.values.wrecks ?? 0) + 1;
    unload(c);
    if (m.flags.onPlinth) { note(c, 'The empty flatbed was wrecked after the piece came off it. The yard will tow it away.'); return false; }
    wreckLoad(m);
    voice(c, 'veda', 'le10.shared.vehicle-loss');
    if (m.flags['sub.flat']) {
      endCommission(c, `The replacement flatbed was wrecked as well, in chapter ${m.episode + 1}. There is no third, and the commission is off. The piece went back to the Title Office yard on its skid. ${custody(m)}${accountable(c)}`);
      return true;
    }
    note(c, `The flatbed was wrecked in chapter ${m.episode + 1}. ${custody(m)} Crown is sending a replacement to the Title Office yard.`);
    return false;
  }
  if (m.flags['lost.flat']) {
    const wreck = vehicle(c, 'flat'), me = rarePlayer(c.s);
    if (m.flags.onPlinth) {
      if (!m.flags.towed && (!wreck || gap(me, wreck) >= 40)) {
        if (wreck) { c.s.vehicles = c.s.vehicles.filter(o => o !== wreck); m.vehicles = m.vehicles.filter(id => id !== wreck.id); }
        m.flags.towed = true; note(c, "Crown's yard towed the wrecked flatbed away.");
      }
      return false;
    }
    if (!m.flags['sub.flat'] && gap(me, YARD) >= 40 && (!wreck || gap(me, wreck) >= 40)
      && !c.s.vehicles.some(o => o !== wreck && o.health > 0 && gap(o, YARD) < 5) && substitute(c)) {
      notice(c, 'A replacement flatbed of the same length stands in the Title Office yard. The piece is on it exactly as it came off the wreck.');
    }
    return false;
  }
  if (!v) return false;
  remember(m, v);
  if (!m.flags.onPlinth && !m.flags.unloaded) load(c, v, dt);
  return false;
}

// ── Accounts ─────────────────────────────────────────────────────────────────
function custody(m: Memory): string {
  if (!m.flags['named.gauge']) {
    // Until Tavian names his gauge nobody knows the tools are anybody's: they are parts of the piece.
    const how = (key: 'gauge' | 'level'): string => ({ broken: 'bent through', scored: 'scored' } as Record<string, string>)[m.text[`cond.${key}`] ?? ''] ?? 'unmarked';
    const gauge = how('gauge'), level = how('level');
    return gauge === level && gauge === 'unmarked' ? 'The dial gauge and the level clamped in the piece are unmarked.'
      : `The dial gauge bracing the piece's joint is ${gauge}; the level across its arm is ${level}.`;
  }
  const part = (key: 'gauge' | 'level', whose: string): string => {
    const where = WHERE[m.text[`cust.${key}`] ?? 'armature'] ?? 'clamped in the piece', cond = m.text[`cond.${key}`];
    return `${whose} is ${where}${cond === 'broken' ? ', bent through' : cond === 'scored' ? ', scored' : ''}`;
  };
  return `${part('gauge', "Tavian's gauge")}; ${part('level', m.flags['traced.level'] ? "Ines Corr's level" : 'the level across the arm')}.`;
}
/** Ends the commission with the piece back on its skid. The coda mentions custody tags only if they were ever put on. */
function endCommission(c: LongCtx, summary: string): void {
  if (!c.run.flags.tagged) c.run.text.codaVariant = 'untagged';
  conclude(c, 'commission_withdrawn', 0, summary.replace(/\s+/g, ' ').trim());
}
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
  unload(c); halt(vehicle(c, 'flat'));
  voice(c, 'veda', 'le10.end.unveiling_closed');
  const names = killed.map(slot => c.meta.cast[slot].name), rest = accountable(c).replace(/^ .*?killed, and it is written down\./, '');
  conclude(c, 'unveiling_closed', 0, `${list(names)} ${names.length > 1 ? 'were' : 'was'} killed during chapter ${m.episode + 1}. ${m.flags.onPlinth ? 'Nothing was unveiled; the piece came down off the plinth and went' : 'Nothing went up. The piece went'} back to the Title Office yard on its skid. ${custody(m)}${rest}`);
  return true;
}
/** An event flatbed driven right away from the agreed line ends the commission: it is somebody's piece, not a loan. */
function stray(c: LongCtx): boolean {
  const m = c.run, v = vehicle(c, 'flat');
  if (!v || !driving(c, v) || m.flags.onPlinth || m.flags.unloaded) return false;
  const far = m.episode === 1 ? gap(v, YARD) : offRoute(v);
  if (far > 60 && !m.flags.warned) {
    m.flags.warned = true;
    notice(c, m.episode === 1 ? 'The flatbed stays in the Title Office yard today. Veda wants it back.' : 'The flatbed is off the agreed line. Veda wants it back on the way to Crown Development.');
  }
  if (far <= 110) return false;
  unload(c);
  voice(c, 'veda', 'le10.end.commission_withdrawn');
  endCommission(c, `Mara drove the loaded flatbed off the agreed line in chapter ${m.episode + 1}. The commission is off and the piece went back to the Title Office yard on its skid. ${custody(m)}${accountable(c)}`);
  return true;
}

// ── Setup ────────────────────────────────────────────────────────────────────
function setup(c: LongCtx, fresh: boolean): boolean {
  const m = c.run, ep = m.episode, tag = `rare-${ID.toLowerCase()}-`;
  if (fresh) {
    // Mara can't start a new day sitting in yesterday's flatbed.
    if (c.s.player.vehicleId?.startsWith(tag)) return false;
    for (const k of Object.keys(m.values)) if (/^(drive\.|x\.flat$|z\.flat$|h\.flat$|fhp$|slipT$|scrapeCool$|workT$|rubT$)/.test(k)) delete m.values[k];
    for (const k of Object.keys(m.flags)) if (/^(down\.|overshot\.|away\.|scraped\.)|^(warned|clearanceSaid|retSaid|recapSaid|arrived|moved|joltOpen|plaqueSaid)$/.test(k)) delete m.flags[k];
    delete m.text.work; delete m.text.worker;
    c.s.peds = c.s.peds.filter(p => !p.id.startsWith(tag));
    m.actors = m.actors.filter(id => !id.startsWith(tag));
    if (ep === 0) {
      Object.assign(m.text, { orient: 'reach', form: 'full', 'cust.gauge': 'armature', 'cust.level': 'armature', 'cond.gauge': 'intact', 'cond.level': 'intact' });
      m.values['cond.load'] = 100;
    }
    // A new day: Crown sent another flatbed overnight if the last one was wrecked and nobody had brought one round.
    if (m.flags['lost.flat'] && !m.flags['sub.flat'] && !m.flags.onPlinth) substitute(c);
    if (ep === 1) m.flags.folded = false;
    if (ep === 2) m.flags.folded = loadForm(m) === 'full' && m.text.gate === 'fold';
  }
  const v = ensureFlat(c);
  if (!v && !m.flags['lost.flat']) return false;
  if (v && fresh) { place(v, YARD); m.values.fhp = round(v.health); m.origin = { x: YARD.x, z: YARD.z }; }
  const with_ = (slot: string, p: Vec2, h: number): NpcState | undefined => dead(c, slot) || m.flags[`away.${slot}`] ? undefined : person(c, slot, p, h);
  // A resumed day puts people where the story left them: Veda with the load once it has left the yard.
  const p = plan(m), stage = stageName(c), beside = v ? at(v, 2.4 * east(v), -1) : VEDA_YARD;
  if (ep === 0) {
    const corner = at(frameOf(STOP2), 2.6, -6);
    with_('veda', ['look', 'orient'].includes(stage) || !v ? VEDA_YARD : stage === 'stage' ? at(frameOf(PAD), -2.6, 0) : stage === 'turn' && !m.text.gate ? corner : beside, E);
    with_('grant', m.flags.arrived ? GRANT_LOOK : ['look', 'orient', 'stage'].includes(stage) ? GRANT_YARD : GRANT_CROWN, E);
    if (fresh) note(c, "Veda Hask's sculpture rides a hired flatbed with its arm a metre past the bed. Grant Orsell wants it on his plinth at Crown Development; Veda wants one careful proving run first.");
  } else if (ep === 1) {
    with_('veda', VEDA_YARD, E);
    if (stage === 'meet' && fresh) with_('tavian', TAVIAN_IN, W); else with_('tavian', stage === 'demo' ? BENCH_SIDE : TAVIAN_YARD, N);
    if (['offers', 'agree'].includes(stage)) with_('grant', GRANT_YARD, E);
  } else {
    with_('veda', !m.flags.arrived ? stage === 'recap' ? VEDA_YARD : beside : m.text['attend.veda'] === 'away' ? VEDA_AWAY : VEDA_PLINTH, E);
    with_('grant', m.flags.arrived ? GRANT_LOOK : GRANT_CROWN, S);
    if (p === 'return' || p === 'restitution') {
      if (!m.flags['away.tavian']) with_('tavian', TAVIAN_CROWN, E);
      if (!m.flags['away.ines']) with_('ines', INES_CROWN, W);
    }
    if (fresh) note(c, `The unveiling. Agreed: ${p ? PLAN_NAME[p] : 'the plan'}. ${custody(m)}`);
  }
  return true;
}

function step(c: LongCtx, _input: unknown, dt: number): void {
  if (harmGate(c)) return;
  if (watchFlat(c, dt)) return;
  if (c.s.rare.active !== c.run) return;
  const m = c.run, v = vehicle(c, 'flat');
  // The scene is wherever the load is, until it reaches the yard; then it is the yard.
  if (v && !m.flags.arrived && !m.flags['lost.flat']) m.origin = { x: round(v.x, 10), z: round(v.z, 10) };
  if (m.flags.threat) { if (v && !driving(c, v)) halt(v); scatter(c, dt); return; }
  // Police on the street: everybody waits where they are until it has passed.
  if (c.s.wanted.phase !== 'clear') return;
  if (stray(c)) return;
  if (m.episode === 0) stepOne(c, dt); else if (m.episode === 1) stepTwo(c, dt); else stepThree(c, dt);
}

// ── Chapter 1: something worth protecting ───────────────────────────────────
function stepOne(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), v = vehicle(c, 'flat'), me = rarePlayer(c.s);
  const ride: Frame = v ?? frameOf(YARD);
  // Grant watches the yard until the run leaves, then waits for it at his plinth.
  if (['look', 'orient', 'stage'].includes(stage)) hold(c, 'grant', GRANT_YARD, dt, ride);
  else if (!m.flags.arrived) { if (relocate(c, 'grant', GRANT_CROWN, S)) hold(c, 'grant', GRANT_CROWN, dt, P(-175.2, -660)); }
  else hold(c, 'grant', GRANT_LOOK, dt, ride);
  if (stage === 'look' || stage === 'orient') {
    if (stage === 'orient' && m.text.want) orient(c, ride, dt);
    else hold(c, 'veda', VEDA_YARD, dt, ride);
    return;
  }
  if (stage === 'stage') {
    if (v && gap(v, YARD) > 1.5) m.flags.moved = true;
    if (!m.flags.staged) {
      hold(c, 'veda', at(frameOf(PAD), -2.6, 0), dt, PAD);
      if (inBay(v, PAD, .9, .6, .2)) { m.flags.staged = true; say(c, 'le10.v1.staged'); }
      return;
    }
    if (boardVeda(c, v, dt)) { note(c, `Staged square on the chalk outline by the gate, ${m.text.orient === 'trail' ? 'turned over the tail' : 'arm out over the kerb side'}. Veda is aboard.`); goto(c, 'prove'); }
    return;
  }
  if (stage === 'prove') { prove(c, v, dt); return; }
  if (stage === 'turn') { gate(c, v, dt); return; }
  if (stage === 'plinth') {
    if (!vedaAboard(c, v)) { if (v && Math.abs(v.speed) > 1.2 && !riding(who(c, 'veda'))) say(c, 'le10.v1.no-veda'); boardVeda(c, v, dt); }
    if (atPlinth(v) && vedaAboard(c, v)) {
      m.flags.arrived = true; m.origin = { ...CROWN }; unload(c);
      voice(c, 'grant', bent(m) ? 'le10.v1.arrive-bent' : scrapes(m) ? 'le10.v1.arrive-scraped' : 'le10.v1.arrive-clean');
      note(c, `The flatbed stands beside Grant's plinth, ${scrapes(m) ? `the arm scraped ${scrapes(m) > 1 ? `${scrapes(m)} times` : 'once'}` : 'without a mark on the piece'}${m.flags.slack ? ', one strap crept' : ''}.`);
      goto(c, 'mark');
    }
    return;
  }
  if (stage === 'mark' && v) {
    const spot = gaugeSpot(m, v), watch = besideGauge(m, v), gauge = gaugeAt(m, v);
    if (m.flags.folded) {
      // Veda unpins the arm at the plinth so Grant can see the piece as it will stand.
      if (!busy(m, 'unfold')) begin(c, 'unfold', 'veda');
      if (labour(c, at(v, 2.2 * east(v), 1.0), at(v, 1.2 * east(v), 1.0), 3, dt)) { m.flags.folded = false; say(c, 'le10.v3.unfold'); }
      return;
    }
    if (!m.flags.toolSeen) { hold(c, 'veda', watch, dt, gauge); return; }
    if (!m.flags.rubbing) {
      m.values.rubT = round((m.values.rubT ?? 0) + dt, 1000);
      if (m.values.rubT < 7) { hold(c, 'veda', watch, dt, gauge); return; }
      if (!busy(m, 'rubbing')) begin(c, 'rubbing', 'veda');
      if (labour(c, spot, gauge, 3, dt)) { m.flags.rubbing = true; m.values.rubT = 0; say(c, 'le10.v1.rubbing'); note(c, 'Under fresh paint the gauge handle is stamped by hand: T. F. Grant calls it texture. Veda took a rubbing.'); }
      return;
    }
    hold(c, 'veda', watch, dt, who(c, 'grant') ?? me);
    if (!m.flags.titleSaid) {
      m.values.rubT = round((m.values.rubT ?? 0) + dt, 1000);
      if (m.values.rubT > 2) { m.flags.titleSaid = true; voice(c, 'grant', 'le10.v1.title'); }
    }
  }
}
/** The chosen orientation: Veda turns the cradle if it must turn, then chalks the load's real outline by the gate. */
function orient(c: LongCtx, ride: Frame, dt: number): void {
  const m = c.run;
  if (m.text.want !== m.text.orient) {
    if (!busy(m, 'turn')) begin(c, 'turn', 'veda');
    if (labour(c, at(ride, -2.0, .9), at(ride, 0, .9), 4, dt)) { m.text.orient = m.text.want; say(c, 'le10.v1.turned', { repeat: true }); }
    return;
  }
  if (!busy(m, 'chalk')) begin(c, 'chalk', 'veda');
  if (labour(c, at(frameOf(PAD), -2.6, 0), PAD, 3, dt)) {
    m.flags.footprint = true; say(c, 'le10.v1.footprint');
    goto(c, 'stage');
  }
}
/** Two supervised stops at the kerb. Veda gets down, checks the joint pin and the straps, and climbs back in. */
function prove(c: LongCtx, v: VehicleState | undefined, dt: number): void {
  const m = c.run, veda = who(c, 'veda');
  if (!v) return;
  if (m.flags.stop2) {
    // Both stops made: Veda walks on to the corner to look at what is ahead.
    if (!busy(m, 'corner')) begin(c, 'corner', 'veda');
    const corner = at(frameOf(STOP2), 2.6, -6);
    if (labour(c, corner, at(frameOf(STOP2), 2.6, -14), 1.5, dt)) {
      say(c, m.text.orient === 'trail' ? 'le10.v1.gate-trail' : 'le10.v1.gate-reach');
      note(c, "Grant has put two banner stands either side of his yard's mouth. The arm, as it rides now, decides whether it fits between them.");
      goto(c, 'turn');
    }
    return;
  }
  const next = !m.flags.stop1 ? 1 : 2, stop = next === 1 ? STOP1 : STOP2;
  const checking = busy(m, `check${next}`);
  if (checking || inBay(v, stop, 5, 1.1, .4) && veda && (vedaAboard(c, v) || gap(veda, v) < 15)) {
    if (!checking) begin(c, `check${next}`, 'veda');
    if (labour(c, at(v, 2.5, 1.0), at(v, 1.2, 1.0), 3, dt)) {
      const slack = m.flags.slack;
      m.flags[`stop${next}`] = true; m.flags.slack = false;
      say(c, `le10.v1.stop${next}`);
      note(c, `Stop ${next}: Veda checked the joint pin and both straps${slack ? ' and took up the strap that had crept' : ''}.`);
    }
    return;
  }
  // Rolling past a stop without stopping: it is behind you, and Veda wants it.
  if (!m.flags[`overshot.${next}`] && v.x < stop.x - 14 && Math.abs(v.z - stop.z) < 8) {
    m.flags[`overshot.${next}`] = true;
    notice(c, `Stop ${next === 1 ? 'one' : 'two'} is behind you. Veda wants it: back up to the chalk mark at the kerb.`);
  }
  if (!vedaAboard(c, v)) {
    if (Math.abs(v.speed) > 1.2 && !riding(veda)) say(c, 'le10.v1.no-veda');
    boardVeda(c, v, dt);
  }
}
/** At the second stop Veda looks at the yard mouth: the long way in from the north, or the arm folded. */
function gate(c: LongCtx, v: VehicleState | undefined, dt: number): void {
  const m = c.run, corner = at(frameOf(STOP2), 2.6, -6);
  if (!m.text.gate) { hold(c, 'veda', corner, dt, at(frameOf(STOP2), 2.6, -14)); return; }
  if (m.text.gate === 'fold' && !m.flags.folded && v) {
    if (!busy(m, 'fold')) { begin(c, 'fold', 'veda'); voice(c, 'veda', 'le10.v1.fold'); }
    if (labour(c, jointSpot(v), at(v, 1.2, 1.0), 3.5, dt)) {
      m.flags.folded = true; say(c, 'le10.v1.folded');
      note(c, 'Veda folded the arm back along the bed for the yard mouth. It is made to fold; she never wanted to.');
    }
    return;
  }
  if (boardVeda(c, v, dt)) goto(c, 'plinth');
}

// ── Chapter 2: the things inside it ─────────────────────────────────────────
function stepTwo(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), v = vehicle(c, 'flat'), me = rarePlayer(c.s), ride: Frame = v ?? frameOf(YARD);
  if (!m.flags.retSaid) { m.flags.retSaid = true; voice(c, 'veda', bent(m) ? 'le10.v2.return-bent' : scrapes(m) ? 'le10.v2.return-scraped' : 'le10.v2.return-clean'); }
  const worker = busy(m) ? m.text.worker : '';
  if (worker !== 'veda') hold(c, 'veda', VEDA_YARD, dt, stage === 'meet' || stage === 'gauge' ? who(c, 'tavian') ?? ride : me);
  if (worker !== 'tavian') {
    if (stage === 'meet') {
      const tav = who(c, 'tavian'), spot = underArm(m, ride);
      if (free(tav) && walk(c, tav, spot, dt, 1.4, .5)) {
        face(tav, gaugeAt(m, ride));
        if (!m.flags.tavianIn) { m.flags.tavianIn = true; say(c, 'le10.v2.tavian-in'); goto(c, 'gauge'); }
      }
    } else if (stage === 'gauge') hold(c, 'tavian', underArm(m, ride), dt, gaugeAt(m, ride));
    else hold(c, 'tavian', stage === 'demo' ? BENCH_SIDE : TAVIAN_YARD, dt, stage === 'demo' ? BENCH : me);
  }
  if (stage === 'trace' && ['traced.gauge', 'traced.level', 'traced.scrap', 'letter'].every(k => m.flags[k])) {
    if (!busy(m, 'tags')) begin(c, 'tags', 'veda');
    if (labour(c, gaugeSpot(m, ride), gaugeAt(m, ride), 2.5, dt)) {
      m.flags.tagged = true; say(c, 'le10.v2.tagged');
      note(c, "Custody, piece by piece: Tavian's gauge, seized from his lock-up and never sold; Ines Corr's level, claimed and held for collection; the plate and blades, given. Grant's letter says all of it was freely given.");
      goto(c, 'unclamp');
    }
    return;
  }
  if (stage === 'unclamp' && busy(m, 'unclamp')) {
    // Veda works the joint; Tavian takes the level off the arm's end.
    const tav = who(c, 'tavian');
    if (free(tav) && walk(c, tav, levelSpot(m, ride), dt, 1.5, .45)) face(tav, levelAt(m, ride));
    if (labour(c, gaugeSpot(m, ride), gaugeAt(m, ride), 4, dt)) {
      Object.assign(m.text, { form: 'open', 'cust.gauge': 'case', 'cust.level': 'case', 'case.at': 'bed' });
      m.flags.unclamped = true;
      say(c, 'le10.v2.unclamp'); voice(c, 'veda', 'le10.v2.smaller');
      note(c, "Unclamped: the outer arm, the gauge and the level are off and padded in Veda's case. What is left is her own frame.");
      goto(c, 'demo');
    }
    return;
  }
  if (stage === 'demo' && busy(m, 'demo')) {
    if (labour(c, BENCH_SIDE, BENCH, 4, dt)) {
      m.text['cust.gauge'] = 'case'; m.flags.demo = true;
      say(c, broken(m) ? 'le10.v2.demo-broken' : 'le10.v2.demo');
      note(c, broken(m) ? 'Tavian laid what is left of his gauge on the bench fixture. It is bent through; he did not try.' : 'Tavian set his gauge in a test bore on his bench fixture and it read dead on the line.');
      goto(c, 'offers');
    }
    return;
  }
  if (stage === 'offers' || stage === 'agree') {
    if (!who(c, 'grant') && !dead(c, 'grant')) person(c, 'grant', GRANT_IN, S);
    const grant = who(c, 'grant');
    if (free(grant) && walk(c, grant, GRANT_YARD, dt, 1.5, .5)) {
      face(grant, ride);
      if (!m.flags.grantIn) { m.flags.grantIn = true; say(c, 'le10.v2.grant-in'); }
    }
    if (stage === 'offers' && m.flags['heard.grant'] && m.flags['heard.veda'] && m.flags['heard.tavian']) goto(c, 'agree');
    if (stage === 'agree' && plan(m)) {
      if (plan(m) !== 'return' && !m.flags.reclamped) {
        if (!busy(m, 'reclamp')) begin(c, 'reclamp', 'veda');
        if (labour(c, gaugeSpot(m, ride), gaugeAt(m, ride), 4, dt)) {
          Object.assign(m.text, { form: 'full', 'cust.gauge': 'armature', 'cust.level': 'armature', 'case.at': '' });
          m.flags.reclamped = true; say(c, 'le10.v2.reclamp');
        }
        return;
      }
      if (!m.flags.locked) { m.flags.locked = true; voice(c, 'veda', 'le10.v2.lock'); chapterEnd(c, summaryTwo(c)); }
    }
  }
}

// ── Chapter 3: put a name on it ─────────────────────────────────────────────
function stepThree(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), v = vehicle(c, 'flat'), me = rarePlayer(c.s), p = plan(m) || 'intact';
  const ride: Frame = v ?? frameOf(BAY_N);
  if (!m.flags.recapSaid) {
    m.flags.recapSaid = true; voice(c, 'veda', `le10.v3.recap-${p}`);
    if (m.flags.folded) say(c, 'le10.v3.fold-again');
  }
  // Grant waits at the yard mouth, then by the piece; the claimants wait by the handover bench.
  if (!m.flags.arrived) hold(c, 'grant', GRANT_CROWN, dt, P(-175.2, -660));
  else if (stage === 'transfer' || stage === 'clear') hold(c, 'grant', GRANT_LOOK, dt, PLINTH);
  else if (stage === 'handover') hold(c, 'grant', p === 'restitution' ? GRANT_SETTLE : GRANT_LOOK, dt, p === 'restitution' ? TAVIAN_CROWN : PLINTH);
  else {
    const grant = who(c, 'grant');
    if (free(grant) && walk(c, grant, GRANT_PLAQUE, dt, 1.4, .45)) {
      face(grant, PLAQUE_FACE);
      if (stage === 'plaque' && !m.flags.plaqueSaid) { m.flags.plaqueSaid = true; voice(c, 'grant', 'le10.v3.plaque'); }
    }
  }
  if (!m.flags['away.tavian'] && present(c, 'tavian')) {
    if (m.text['attend.tavian'] === 'away') retire(c, 'tavian', P(-164.5, -664), dt);
    else if (m.text['attend.tavian'] === 'stays') hold(c, 'tavian', TAVIAN_BACK, dt, PLINTH);
    else hold(c, 'tavian', TAVIAN_CROWN, dt, HANDOVER);
  }
  if (!m.flags['away.ines'] && present(c, 'ines')) {
    if (m.text['cust.level'] === 'ines' || m.flags.settled) retire(c, 'ines', INES_GONE, dt);
    else hold(c, 'ines', INES_CROWN, dt, HANDOVER);
  }
  if (stage === 'recap') {
    if (busy(m, 'fold') && v) {
      if (labour(c, jointSpot(v), at(v, 1.2, 1.0), 3.5, dt)) { m.flags.folded = true; say(c, 'le10.v1.folded', { repeat: true }); note(c, 'Veda folded the arm along the bed for the drive.'); }
      return;
    }
    if (v && gap(v, YARD) > 1.5) m.flags.moved = true;
    if (boardVeda(c, v, dt) && v && Math.abs(v.speed) > .5) goto(c, 'drive');
    else if (v && !vedaAboard(c, v) && Math.abs(v.speed) > 1.2) say(c, 'le10.v1.no-veda');
    return;
  }
  if (stage === 'drive') {
    if (!vedaAboard(c, v)) { if (v && Math.abs(v.speed) > 1.2 && !riding(who(c, 'veda'))) say(c, 'le10.v1.no-veda'); boardVeda(c, v, dt); }
    if (atPlinth(v) && vedaAboard(c, v)) {
      m.flags.arrived = true; m.origin = { ...CROWN }; unload(c);
      say(c, 'le10.v3.arrive');
      note(c, `The flatbed stands beside the plinth${scrapes(m) ? `; the ${loadForm(m) === 'open' ? 'frame' : 'arm'} carries ${scrapes(m) > 1 ? `${scrapes(m)} scrapes` : 'a scrape'}` : ', the piece unmarked'}.`);
      goto(c, 'transfer');
    }
    return;
  }
  if (stage === 'transfer') {
    if (busy(m, 'transfer') && v) {
      if (labour(c, at(v, 2.4 * east(v), .4), ride, 4.5, dt)) {
        m.flags.onPlinth = true;
        say(c, 'le10.v3.transfer');
        note(c, `The piece is on the plinth under a dust sheet${loadForm(m) === 'open' ? ", Veda's frame on its own" : ', whole'}.`);
        if (!m.flags.folded) goto(c, p === 'intact' ? 'clear' : 'handover');
      }
      return;
    }
    if (m.flags.onPlinth && m.flags.folded) {
      if (!busy(m, 'unfold')) begin(c, 'unfold', 'veda');
      if (labour(c, VEDA_PLINTH, PLINTH, 2.5, dt)) { m.flags.folded = false; say(c, 'le10.v3.unfold'); goto(c, p === 'intact' ? 'clear' : 'handover'); }
      return;
    }
    if (v && !m.flags.onPlinth) hold(c, 'veda', at(v, 2.6 * east(v), -1.2), dt, ride);
    return;
  }
  if (stage === 'handover' || stage === 'clear' || stage === 'plaque' || stage === 'unveil') {
    const away = m.text['attend.veda'] === 'away';
    hold(c, 'veda', away ? VEDA_AWAY : stage === 'handover' && p === 'return' ? VEDA_BENCH : VEDA_PLINTH, dt, away ? PLINTH : stage === 'handover' ? HANDOVER : me);
  }
  if (stage === 'handover') {
    const done = p === 'return' ? m.text['cust.gauge'] === 'tavian' && m.text['cust.level'] === 'ines' : !!m.flags.settled;
    if (done) goto(c, 'clear');
    return;
  }
  if (stage === 'clear') {
    const out = !v || m.flags.towed || still(v) && (v.x < YARD_BOX.x0 - 3.4 || v.x > YARD_BOX.x1 + 3.4 || v.z < YARD_BOX.z0 - 3.4 || v.z > YARD_BOX.z1 + 3.4);
    if (out && (!m.flags['lost.flat'] || m.flags.towed)) {
      m.flags.cleared = true; say(c, 'le10.v3.clear');
      goto(c, 'plaque');
    }
  }
}

// ── Choices ─────────────────────────────────────────────────────────────────
function use(c: LongCtx, id: string): void {
  const m = c.run, stage = stageName(c);
  if (id === 'calm') { m.flags.threat = false; notice(c, 'Veda waits until the weapon is away before anybody touches the piece.'); return; }
  if (m.flags.threat || c.s.wanted.phase !== 'clear') return;
  if (m.episode === 0) useOne(c, id, stage);
  else if (m.episode === 1) useTwo(c, id, stage);
  else useThree(c, id, stage);
}
function useOne(c: LongCtx, id: string, stage: string): void {
  const m = c.run;
  if (stage === 'look' && id.startsWith('see-')) {
    const part = id.slice(4);
    if (!['arm', 'crest', 'foot'].includes(part) || m.flags[`seen.${part}`]) return;
    m.flags[`seen.${part}`] = true; say(c, `le10.v1.${part}`);
    if (['arm', 'crest', 'foot'].every(k => m.flags[`seen.${k}`])) {
      note(c, 'Walked round the load: the arm reaches a metre and a bit past the bed at head height and a half, the saw-blade crest is near four metres, and a counterweight foot holds it all on the cradle.');
      goto(c, 'orient');
    }
    return;
  }
  if ((id === 'orient-reach' || id === 'orient-trail') && !busy(m)) {
    const want = id === 'orient-trail' ? 'trail' : 'reach';
    if (stage === 'orient' && !m.text.want || stage === 'stage' && !m.flags.moved && !m.flags.staged && want !== m.text.orient) {
      m.text.want = want; say(c, `le10.v1.orient-${want}`, { repeat: true });
      if (stage === 'stage') { m.flags.footprint = false; goto(c, 'orient'); }
    }
    return;
  }
  if (stage === 'turn' && (id === 'gate-wide' || id === 'gate-fold') && !m.text.gate) {
    const veda = who(c, 'veda');
    if (!veda || gap(veda, at(frameOf(STOP2), 2.6, -6)) > 3.5) return;
    m.text.gate = id === 'gate-wide' ? 'wide' : 'fold';
    if (m.text.gate === 'wide') { say(c, 'le10.v1.wide'); note(c, 'The long way: past the yard, up the side street, along the back of the building and in from the north end.'); }
    return;
  }
  if (stage === 'mark' && id === 'mark' && !m.flags.toolSeen && !m.flags.folded && !busy(m)) {
    m.flags.toolSeen = true; m.values.rubT = 0; voice(c, 'veda', 'le10.v1.tool');
    return;
  }
  if (stage === 'mark' && id === 'leave' && m.flags.titleSaid) chapterEnd(c, summaryOne(c));
}
function useTwo(c: LongCtx, id: string, stage: string): void {
  const m = c.run;
  if (stage === 'gauge' && id === 'tavian') {
    voice(c, 'tavian', broken(m) ? 'le10.v2.provenance-broken' : 'le10.v2.provenance');
    m.flags['named.gauge'] = true;
    note(c, `Tavian Fen knows his gauge by the handle he filed to fit his hand. Collectors cleared his lock-up last spring; he never sold it.${broken(m) ? ' It is bent through now.' : ''}`);
    goto(c, 'trace');
    return;
  }
  if (stage === 'trace') {
    const key = id === 'letter' ? 'letter' : id.startsWith('trace-') ? `traced.${id.slice(6)}` : '';
    if (!key || m.flags[key] || !['letter', 'traced.gauge', 'traced.level', 'traced.scrap'].includes(key)) return;
    m.flags[key] = true; say(c, `le10.v2.${id}`);
    return;
  }
  if (stage === 'unclamp' && id === 'unclamp' && !busy(m) && present(c, 'veda')) { begin(c, 'unclamp', 'veda'); return; }
  if (stage === 'demo' && id === 'demo' && !busy(m) && m.text['cust.gauge'] === 'case' && present(c, 'tavian')) {
    m.text['cust.gauge'] = 'demo'; begin(c, 'demo', 'tavian');
    return;
  }
  if (stage === 'offers') {
    if (id === 'grant' && m.flags.grantIn && !m.flags['heard.grant'] && present(c, 'grant')) {
      m.flags['heard.grant'] = true; voice(c, 'grant', 'le10.v2.purchase'); voice(c, 'grant', 'le10.v2.intact');
      note(c, `Grant's offer: $${SETTLEMENT} each to Tavian and Ines Corr, the tools stay, and the plaque says the people gave them. Mara's fee is the full fee if the piece goes up whole.`);
      return;
    }
    if (id === 'veda' && m.flags['heard.grant'] && !m.flags['heard.veda']) { m.flags['heard.veda'] = true; voice(c, 'veda', 'le10.v2.veda-plan'); return; }
    if (id === 'tavian-terms' && m.flags['heard.grant'] && !m.flags['heard.tavian']) {
      m.flags['heard.tavian'] = true; voice(c, 'tavian', 'le10.v2.tavian-terms');
      note(c, 'Tavian will take payment if the plaque says paid for. He will not have it say he gave anything.');
    }
    return;
  }
  if (stage === 'agree' && id.startsWith('plan-') && !plan(m)) {
    const choice = id.slice(5) as Plan;
    if (!(choice in KEY)) return;
    // Each proposal needs the person whose terms it is, standing and able to agree.
    const owner = choice === 'return' ? 'veda' : choice === 'restitution' ? 'tavian' : 'grant';
    if (!present(c, owner)) return;
    decide(c, 'plan', () => {
      m.text.plan = choice; m.text['plaque.approved'] = PLAQUE_FOR[choice];
      voice(c, 'tavian', `le10.v2.agree-${choice}`); say(c, `le10.v2.ines-${choice}`);
      // Grant's terms take the custody tags off; restitution keeps them on as provenance.
      if (choice === 'intact') m.flags.tagged = false;
      note(c, `Agreed: ${PLAN_NAME[choice]}. Approved plaque: "${plaqueText(m, PLAQUE_FOR[choice])}"`);
    });
  }
}
function useThree(c: LongCtx, id: string, stage: string): void {
  const m = c.run, v = vehicle(c, 'flat'), p = plan(m) || 'intact';
  if (stage === 'recap' && id === 'fold' && loadForm(m) === 'full' && !m.flags.folded && !m.flags.moved && !busy(m) && still(v)) { begin(c, 'fold', 'veda'); voice(c, 'veda', 'le10.v1.fold'); return; }
  if (stage === 'transfer' && id === 'transfer' && !m.flags.onPlinth && !busy(m) && atPlinth(v) && present(c, 'veda')) { begin(c, 'transfer', 'veda'); return; }
  if (stage === 'handover') {
    if (id === 'case' && p === 'return' && m.text['case.at'] === 'bed' && v && still(v)) { m.text['case.at'] = 'mara'; say(c, 'le10.v3.case'); return; }
    if (id === 'bench' && m.text['case.at'] === 'mara') {
      m.text['case.at'] = 'bench';
      for (const part of ['gauge', 'level']) if (m.text[`cust.${part}`] === 'case') m.text[`cust.${part}`] = 'bench';
      say(c, 'le10.v3.bench');
      return;
    }
    if (id === 'give-gauge' && m.text['cust.gauge'] === 'bench' && present(c, 'tavian')) {
      m.text['cust.gauge'] = 'tavian'; voice(c, 'tavian', broken(m) ? 'le10.v3.uncover-broken' : 'le10.v3.uncover');
      note(c, broken(m) ? 'Tavian took back what is left of his gauge: the handle, and a bent beam. It is written down as broken, not returned whole.' : 'Tavian took his gauge out of the foam himself.');
      return;
    }
    if (id === 'give-level' && m.text['cust.level'] === 'bench' && present(c, 'ines')) {
      m.text['cust.level'] = 'ines'; say(c, 'le10.v3.ines');
      note(c, `Ines Corr took her level back in her own hands${m.text['cond.level'] === 'scored' ? ', scored on the road,' : ''} and left before the speeches.`);
      return;
    }
    if (id === 'settle' && p === 'restitution' && !m.flags.settled && present(c, 'grant') && present(c, 'tavian') && present(c, 'ines')) {
      decide(c, 'settle', () => {
        m.flags.settled = true; say(c, 'le10.v3.settle');
        fx(c, 'LE10:settlement:tavian', 'LE10:settlement:ines');
        note(c, `Grant paid Tavian Fen and Ines Corr $${SETTLEMENT} each, as payment for tools${broken(m) ? ', and the gauge is named as broken in transit' : ''}. Neither receipt says gift.`);
      });
    }
    return;
  }
  if (stage === 'plaque') {
    if (id === 'read' && m.flags.plaqueSaid && !m.flags.plaqueRead) { m.flags.plaqueRead = true; say(c, 'le10.v3.read'); return; }
    if ((id === 'keep' || id === 'swap') && m.flags.plaqueRead && !m.flags.mounted) mount(c, id === 'keep');
    return;
  }
  if (stage === 'unveil' && id === 'unveil' && m.flags.mounted && !m.flags.unveiled) unveil(c);
}
/** The plaque that goes up, and who chooses to stand by it. */
function mount(c: LongCtx, keep: boolean): void {
  const m = c.run, p = plan(m) || 'intact', approved = m.text['plaque.approved'] || PLAQUE_FOR[p];
  decide(c, 'plaque', () => {
    const placed = keep ? approved : 'gift';
    m.text['plaque.placed'] = placed; m.flags.mounted = true;
    // The gift plaque claims a donation: false wherever a claimant's tool is in the piece and they refused; misleading over Veda's own frame.
    m.text['plaque.claim'] = placed === 'gift' ? p === 'return' ? 'misleading' : 'false' : 'true';
    m.flags.plaqueFalse = placed === 'gift';
    say(c, keep ? 'le10.v3.keep' : 'le10.v3.swap');
    say(c, 'le10.v3.mounted');
    const veda = present(c, 'veda') && fate(c, 'veda') !== 'hurt' && !(placed === 'gift' && p !== 'return');
    m.text['attend.veda'] = present(c, 'veda') ? veda ? 'stays' : 'away' : 'absent';
    if (present(c, 'veda')) say(c, veda ? 'le10.v3.veda-stays' : 'le10.v3.veda-away');
    const tavian = present(c, 'tavian') && (p === 'return' || p === 'restitution' && keep);
    m.text['attend.tavian'] = tavian ? 'stays' : 'away';
    if (tavian) say(c, 'le10.v3.tavian-stays');
    else if (p === 'intact' || !present(c, 'tavian')) say(c, 'le10.v3.tavian-away');
    else notice(c, 'Tavian reads the printed plaque, puts his envelope in his pocket, and walks out of the yard before the sheet comes off.');
    fx(c, `LE10:plaque:${placed}`);
    note(c, keep ? `The agreed plaque went up: "${plaqueText(m, placed)}"` : `Mara let Grant's plaque go up knowing it is ${m.text['plaque.claim']}: "${PLAQUE_TEXT.gift}"`);
    goto(c, 'unveil');
  });
}
function unveil(c: LongCtx): void {
  const m = c.run, p = plan(m) || 'intact';
  decide(c, 'unveil', () => {
    m.flags.unveiled = true;
    say(c, 'le10.v3.unveil');
    if (p === 'restitution' && m.text['plaque.placed'] === 'paid' && m.text['attend.tavian'] === 'stays') voice(c, 'tavian', 'le10.v3.uncover-paid');
    if (p === 'return') fx(c, broken(m) ? 'LE10:gauge-pieces-returned' : 'LE10:gauge-returned', 'LE10:level-returned', 'LE10:condition-repair');
    else if (p === 'restitution') fx(c, 'LE10:workshop-inspection');
    else fx(c, 'LE10:vehicle-storage', 'LE10:gauge-retained');
    // The closing line and the later return line follow what actually went up: a broken gauge, or Grant's plaque over a paid piece.
    const gift = p === 'restitution' && m.text['plaque.placed'] === 'gift';
    if (p === 'return' && broken(m)) m.text.codaVariant = 'broken';
    if (gift) m.text.codaVariant = 'gift';
    voice(c, p === 'intact' ? 'grant' : 'veda', gift ? 'le10.end.restitution_monument.gift' : `le10.end.${KEY[p]}`);
    conclude(c, KEY[p], TOTAL[p], summaryThree(c));
  });
}

// ── Interruption ────────────────────────────────────────────────────────────
function policy(c: LongCtx): LongPolicy {
  const m = c.run;
  if (m.flags.threat) return 'withdraw';
  if (m.text.work) return 'atomic';
  const v = vehicle(c, 'flat');
  if (!v || m.flags['lost.flat']) return 'suspend';
  // Nobody leaves the piece mid-road or takes it with them: park it, get out, then pause.
  if (!still(v) || driving(c, v)) return 'atomic';
  // A loaded flatbed pauses only in a safe bay: the yard, the chalk outline, a stop, or beside the plinth.
  if (!m.flags.onPlinth && !m.flags.unloaded && !safeBay(v)) return 'atomic';
  return 'suspend';
}
function warning(_c: LongCtx): string {
  return "If you leave now the commission is off: the piece goes back to the Title Office yard on its skid, every tool stays where it is, and nobody is paid.";
}
function withdraw(c: LongCtx): void {
  const m = c.run;
  unload(c); halt(vehicle(c, 'flat'));
  // Nothing is half-done: a tool in Tavian's fixture goes back in the case, a carried case goes back down.
  if (m.text['cust.gauge'] === 'demo') m.text['cust.gauge'] = 'case';
  if (m.text['case.at'] === 'mara') m.text['case.at'] = m.flags.onPlinth ? 'bench' : 'bed';
  if (m.text['case.at'] === 'bench') for (const part of ['gauge', 'level']) if (m.text[`cust.${part}`] === 'case') m.text[`cust.${part}`] = 'bench';
  voice(c, 'veda', 'le10.end.commission_withdrawn');
  endCommission(c, `Mara stopped during chapter ${m.episode + 1}. The commission is off and the piece went back to the Title Office yard on its skid. ${custody(m)}${accountable(c)}`);
}

// ── Summaries (each also becomes a recap line, so they stay inside 300 characters) ──
function summaryOne(c: LongCtx): string {
  const m = c.run, n = scrapes(m), scored = m.text['cond.gauge'] === 'scored';
  const marks = [n ? `scraped${n > 1 ? ` ${n} times` : ''}` : '', broken(m) ? `with the bracing gauge bent through ${m.flags['wreck.gauge'] ? 'in the wreck' : 'by a knock'}` : scored ? "with the gauge's glass scored by a knock" : ''].filter(Boolean);
  const wreck = (m.values.wrecks ?? 0) > 0 ? ' The flatbed was wrecked and replaced.' : '';
  return `Veda's piece rode to Crown's yard ${m.text.orient === 'trail' ? 'turned over the tail' : 'with its arm out over the kerb'}, ${m.text.gate === 'fold' ? 'folded in only for the yard mouth' : 'in by the north end'}.${wreck} It arrived ${marks.length ? marks.join(' and ') : 'without a mark'}${(m.values.slips ?? 0) > 0 ? ', after a strap crept' : ''}. Veda kept a rubbing of the T. F. stamp under the paint.`.slice(0, 299);
}
function summaryTwo(c: LongCtx): string {
  const m = c.run, p = plan(m) || 'intact';
  return `Tavian Fen named his gauge${broken(m) ? ', bent through on the road' : ''}; Ines Corr's level was held for collection; the plate and blades were given. Agreed: ${PLAN_NAME[p]}.`.slice(0, 299);
}
function summaryThree(c: LongCtx): string {
  const m = c.run, p = plan(m) || 'intact', placed = m.text['plaque.placed'] || PLAQUE_FOR[p], gift = placed === 'gift';
  const veda = m.text['attend.veda'] === 'stays' ? 'Veda stood beside it.' : m.text['attend.veda'] === 'away' ? fate(c, 'veda') === 'hurt' ? 'Veda, hurt, watched from the forecourt.' : 'Veda would not stand beside that plaque.' : '';
  const tavian = m.text['attend.tavian'] === 'stays' ? 'Tavian stayed at the back.' : '';
  let body = '';
  if (p === 'return') {
    body = `Veda's open frame stands on the plinth with chalk where the tools hung. ${broken(m) ? 'Tavian has the pieces of his gauge back, written down as broken' : 'Tavian has his gauge back'}, and Ines Corr her level. ${gift ? "Grant's GIFT FROM THE PEOPLE plaque went up over it instead of the agreed one." : 'The plaque says where the tools went.'}`;
  } else if (p === 'restitution') {
    body = `The whole piece stands. Crown paid Tavian Fen and Ines Corr $${SETTLEMENT} each${broken(m) ? ', and named the broken gauge as a loss' : ''}. ${gift ? "Grant's plaque calls it a gift anyway; Mara let it go up knowing it is false." : 'The plaque says paid, not given.'}`;
  } else {
    body = `The complete piece stands under ${gift ? "Grant's GIFT FROM THE PEOPLE plaque, which Mara knew to be false" : "Grant's commission plaque"}. Tavian Fen's bench is still missing its gauge${broken(m) ? ', now bent through in the piece' : ''}, and Ines Corr's claim is still open.`;
  }
  return [body, veda, tavian, accountable(c).trim()].filter(Boolean).join(' ').slice(0, 1199);
}

// ── Free roam ───────────────────────────────────────────────────────────────
/**
 * Before and between chapters the flatbed waits in the Title Office forecourt with the piece as it stands, brought round
 * out of sight. Once the story is settled no flatbed carries it: the piece is on the plinth or on its skid.
 */
function world(s: GameState, _w: WorldDefinition, h: RareDirectorHooks, record: RareRecord | undefined): void {
  if (s.protagonists.active !== 'mara' || s.rare.active?.id === ID || record?.long?.suspended) return;
  const me = rarePlayer(s), tag = `rare-${ID.toLowerCase()}-`;
  for (const p of [...s.peds]) if (p.id.startsWith(tag) && gap(p, me) > 70) s.peds = s.peds.filter(o => o !== p);
  for (const v of [...s.vehicles]) {
    if (!v.id.startsWith(tag) || s.player.vehicleId === v.id) continue;
    if ((record?.completed || v.health <= 0 || gap(v, YARD) > 6) && gap(v, me) > 70) s.vehicles = s.vehicles.filter(o => o !== v);
  }
  if (record?.completed || record?.flags['lost.flat']) return;
  if (!record?.known && s.rare.cooldown > 0) return;
  const id = record?.text['car.flat'] ?? LE10_FLAT, d = gap(me, YARD);
  if (s.vehicles.some(v => v.id === id) || d < 60 || d > 145 || s.vehicles.some(v => gap(v, YARD) < 5)) return;
  const made = h.spawnVehicle(id, MODEL, YARD, YARD.h);
  if (!made || gap(made, YARD) > .05) { if (made) s.vehicles = s.vehicles.filter(v => v !== made); return; }
  dress(made);
  const hp = Math.max(1, record?.values.vhp ?? 100); made.health = hp; made.damage = createVehicleDamage(hp);
}

// ── Presentation ────────────────────────────────────────────────────────────
/** The piece as it stands on the plinth: the agreed configuration, its marks, and the dust sheet until the unveiling. */
function displayLook(m: Memory, covered: boolean): string {
  const form = loadForm(m), p = plan(m);
  const marks = [form === 'full' ? (m.values['scrape.arm'] ?? 0) > 0 ? 'scrape' : '' : (m.values['scrape.hand'] ?? 0) > 0 ? 'nick' : '',
    form === 'open' ? 'outline' : '', p === 'restitution' && m.flags.tagged ? 'tags' : '',
    bent(m) ? 'bent' : '', covered ? 'covered' : ''].filter(Boolean);
  return `${form}|display|${marks.join(',')}`;
}
function plinthProps(props: RarePropView[], placed: string, label: string): void {
  props.push(prop('plinth', 'sculpture-plinth', label, PLINTH, { heading: N, variant: placed }));
}
function scene(v: LongViewCtx): LongScene {
  const run = v.run, record = v.record, m: Memory = run ?? record ?? { text: {}, flags: {}, values: {} }, ep = v.episode;
  const props: RarePropView[] = [], actors: RareCastView[] = [], targets: RareTarget[] = [];
  const completed = !run && !!record?.completed, ending = completed ? record?.long?.terminal || record?.long?.ending || '' : '';
  const stage = run ? v.chapter.stages[run.stage] ?? '' : '';
  const T = (id: string, label: string, p: Vec2, r = 1.5): void => { targets.push(target(id, label, p, r)); };
  const view = (slot: string, p: Vec2, extra: Partial<RareCastView> = {}): void => { const a = cast(v, slot, p, extra); if (a) actors.push(a); };
  const placed = m.text['plaque.placed'] ?? '';

  if (completed) {
    const p = plan(m);
    if (ending === 'commission_withdrawn' || ending === 'unveiling_closed' || ending === 'withdrawn' || !p) {
      plinthProps(props, ending === 'unveiling_closed' ? 'date' : 'wrapped', ending === 'unveiling_closed' ? 'An empty plinth with a date chalked on it' : 'An empty plinth, wrapped in plastic');
      props.push(prop('skid', 'sculpture-skid', m.flags.tagged ? "Veda's piece on its skid, under a tarpaulin, custody tags still on" : "Veda's piece on its skid, under a tarpaulin",
        SKID, { heading: SKID.h, variant: `${loadForm(m)}|display|tarp${m.flags.tagged ? ',tags' : ''}` }));
      return { phase: v.meta.outcomes[ending]?.title ?? v.def.title, progress: 1, props, actors, targets };
    }
    plinthProps(props, placed || PLAQUE_FOR[p], `Plaque · ${plaqueText(m, placed || PLAQUE_FOR[p])}`);
    props.push(prop('monument', 'sculpture', p === 'return' ? "Veda Hask's frame, with chalk where the tools hung" : p === 'restitution' ? "Veda Hask's piece, every tool named and paid for" : "Veda Hask's piece, whole and polished",
      PLINTH, { heading: N, y: 1.2, variant: displayLook(m, false) }));
    if (p === 'intact') for (let i = 0; i < STANDS.length; i++) props.push(prop(`stand${i}`, 'banner-stand', 'Crown Development · Monument to the Working City', STANDS[i], { heading: S, variant: 'up' }));
    if (m.text['attend.veda'] === 'stays') view('veda', VEDA_PLINTH, { heading: E });
    return { phase: v.meta.outcomes[ending]?.title ?? v.def.title, progress: 1, props, actors, targets };
  }
  const mounted = run && ep === 2 && run.flags.mounted ? placed : '';
  plinthProps(props, mounted, mounted ? `Plaque · ${plaqueText(m, mounted)}` : "Grant Orsell's plinth · no plaque yet");
  if (!run) {
    if (ep === 0) { view('veda', VEDA_YARD, { heading: E }); view('grant', GRANT_YARD, { heading: E }); }
    else view('veda', VEDA_YARD, { heading: E });
    return { phase: v.paused ? 'Paused' : v.chapter.invitation, progress: (record?.episode ?? 0) / 3, props, actors, targets };
  }

  const c = { ...v, run } as unknown as LongCtx, me = rarePlayer(v.s), onFoot = !v.s.player.vehicleId, flat = vehicle(c, 'flat');
  const ride: Frame = flat ?? frameOf(YARD), worker = run.text.worker ?? '', working = (run.values.workT ?? 0) > 0;
  for (const slot of CAST) { const a = who(c, slot); if (a && !riding(a)) view(slot, a, worker === slot && working ? { pose: 'working' } : {}); }
  if (ep !== 1) for (let i = 0; i < STANDS.length; i++) props.push(prop(`stand${i}`, 'banner-stand', run.flags[`down.${i}`] ? "Grant's banner stand, face-down" : "Grant's banner stand · Crown Development",
    STANDS[i], { heading: S, variant: run.flags[`down.${i}`] ? 'down' : 'up' }));
  if (run.flags.threat) {
    const calm = who(c, 'veda') ?? who(c, 'grant');
    if (calm) T('calm', 'Put the weapon away', calm, 3);
    return { phase: 'A weapon is out. Everybody has stepped back from the piece.', progress: run.progress, props, actors, targets, pressure: 'Holster, then talk to them.' };
  }
  if (v.s.wanted.phase !== 'clear') return { phase: 'Police on the street. Pull the flatbed over somewhere wide and stop; nothing on this bed outruns anybody.', progress: run.progress, props, actors, targets };
  const condition = `Load ${Math.round(run.values['cond.load'] ?? 100)}%${scrapes(run) ? ` · ${scrapes(run)} scrape${scrapes(run) > 1 ? 's' : ''}` : ''}${run.flags.slack ? ' · a strap has crept' : ''} · keep under 27 km/h`;
  let phase = v.chapter.directions, pressure: string | undefined;

  if (ep === 0) {
    if (run.flags.footprint || ['stage', 'prove', 'turn', 'plinth', 'mark'].includes(stage)) {
      props.push(prop('outline', 'load-envelope', `Chalk outline · the load's real footprint, ${run.text.orient === 'trail' ? 'turned over the tail' : 'arm out over the kerb'}`, PAD, { heading: PAD.h, variant: `${loadForm(run)}|${run.text.orient === 'trail' ? 'trail' : 'reach'}` }));
    }
    if (stage === 'look') {
      phase = 'Walk round the load with Veda and look at the three things that stick out of it.';
      if (onFoot) {
        if (!run.flags['seen.arm']) T('see-arm', 'Look at the arm', at(ride, 2.9, .9));
        if (!run.flags['seen.crest']) T('see-crest', 'Look up at the crest', at(ride, -2.1, -1.2));
        if (!run.flags['seen.foot']) T('see-foot', 'Look at the counterweight foot', footSpot(run, ride));
      }
    } else if (stage === 'orient') {
      phase = run.text.want ? run.text.want !== run.text.orient ? 'Veda is turning the piece on its cradle.' : 'Veda is chalking the load\'s real outline by the gate.'
        : 'Choose how it rides: arm out over the kerb side, the way it will stand, or turned a quarter so the arm hangs over the tail.';
      if (onFoot && !run.text.want) { T('orient-reach', 'Keep the arm out over the kerb side', at(ride, 2.6, -1.6)); T('orient-trail', 'Turn it to hang over the tail', at(ride, 0, 4.6)); }
    } else if (stage === 'stage') {
      phase = run.flags.staged ? 'Veda is climbing into the cab.' : 'Drive the flatbed onto the chalk outline by the gate and stop it square inside the lines.';
      pressure = condition;
      if (onFoot && !run.flags.moved && !run.flags.staged) T(run.text.orient === 'trail' ? 'orient-reach' : 'orient-trail', run.text.orient === 'trail' ? 'Turn it back: arm out over the kerb' : 'Turn it to hang over the tail instead', at(ride, run.text.orient === 'trail' ? 2.6 : 0, run.text.orient === 'trail' ? -1.6 : 4.6));
    } else if (stage === 'prove') {
      const next = !run.flags.stop1 ? 1 : 2, stop = next === 1 ? STOP1 : STOP2;
      props.push(prop(`stop${next}`, 'load-envelope', `Stop ${next === 1 ? 'one' : 'two'} · pull in to the kerb here`, stop, { heading: stop.h, variant: 'stop' }));
      phase = busy(run, `check${next}`) ? `Veda is checking the joint pin and the straps. Wait for her.` : busy(run, 'corner') ? 'Veda is walking to the corner to look at what is ahead.'
        : `Drive the proving run west along the road and pull in to the kerb at stop ${next === 1 ? 'one' : 'two'}. Veda rides with the load.`;
      pressure = condition;
    } else if (stage === 'turn') {
      const corner = at(frameOf(STOP2), 2.6, -6);
      phase = !run.text.gate ? "Get out and talk to Veda at the corner: the long way round, in from the north end, or fold the arm." : run.text.gate === 'fold' && !run.flags.folded ? 'Veda is folding the arm. Hold the flatbed still.' : 'Veda is climbing back in.';
      if (!run.text.gate && onFoot) { T('gate-wide', 'Take the long way, in from the north end', corner, 2.2); T('gate-fold', 'Ask Veda to fold the arm', jointSpot(ride), 2.2); }
      props.push(prop('stop2', 'load-envelope', 'Stop two', STOP2, { heading: STOP2.h, variant: 'stop' }));
    } else if (stage === 'plinth') {
      phase = run.text.gate === 'fold' ? 'Drive in to the plinth through the yard mouth and stop alongside it.' : 'The long way: past the yard, up the side street, left along the back of the building, and into the yard from its north end. Stop alongside the plinth.';
      pressure = condition;
      props.push(prop('bay', 'load-envelope', 'Alongside the plinth', run.text.gate === 'fold' ? BAY_N : BAY_S, { heading: run.text.gate === 'fold' ? N : S, variant: 'stop' }));
    } else if (stage === 'mark') {
      phase = run.flags.folded ? 'Veda is unpinning the arm so Grant can see it as it will stand.' : !run.flags.toolSeen ? 'Look at the piece in place with Veda. Something under the paint catches her eye.'
        : !run.flags.titleSaid ? 'Veda is taking a rubbing of the stamp.' : 'Grant has said his piece. Leave the flatbed with Veda for now.';
      if (onFoot && !run.flags.folded && !run.flags.toolSeen && !busy(run)) T('mark', 'Look at the gauge handle with Veda', gaugeSpot(run, ride));
      if (onFoot && run.flags.titleSaid) T('leave', 'Leave the piece with Veda for now', who(c, 'veda') ?? ride, 2.6);
    }
  } else if (ep === 1) {
    if (run.flags.demo || stage === 'demo') props.push(prop('bench', 'gauge-bench', "Tavian's bench fixture · a test bore", BENCH, { heading: S, variant: run.text['cust.gauge'] === 'demo' ? broken(run) ? 'broken' : 'gauge' : '' }));
    if (stage === 'meet') phase = 'A man in work overalls has walked up the forecourt and stopped under the arm.';
    else if (stage === 'gauge') { phase = 'He is looking up at the joint. Ask him what he sees.'; if (onFoot) T('tavian', 'Ask him what he is looking at', who(c, 'tavian') ?? underArm(run, ride), 2.4); }
    else if (stage === 'trace') {
      phase = 'Trace each piece with Veda: the gauge, the level at the end of the arm, the scrap in the foot, and what Grant\'s letter says about all of them.';
      if (onFoot) {
        if (!run.flags['traced.gauge']) T('trace-gauge', "Check the gauge against Crown's ledger", gaugeSpot(run, ride), 1.3);
        if (!run.flags['traced.level']) T('trace-level', 'Look at the level on the end of the arm', levelSpot(run, ride), 1.3);
        if (!run.flags['traced.scrap']) T('trace-scrap', 'Look at the plate and blades in the foot', footSpot(run, ride), 1.5);
        if (!run.flags.letter) T('letter', "Read Grant's commission letter with Veda", who(c, 'veda') ?? VEDA_YARD, 2);
      }
    } else if (stage === 'unclamp') {
      phase = busy(run, 'unclamp') ? 'Veda and Tavian are slackening the clamps.' : 'Try the piece without the tools: unclamp the gauge and the level with Veda and Tavian.';
      if (onFoot && !busy(run)) T('unclamp', 'Unclamp the tools with Veda and Tavian', gaugeSpot(run, ride), 1.6);
    } else if (stage === 'demo') {
      phase = busy(run, 'demo') ? 'Tavian has the gauge in his bench fixture.' : "Take Tavian's gauge out of Veda's case for him. He has a bench fixture and a test bore.";
      if (onFoot && !busy(run) && run.text['case.at'] === 'bed') T('demo', "Take the gauge out of Veda's case for Tavian", caseSpot(ride), 1.6);
    } else if (stage === 'offers') {
      phase = !run.flags.grantIn ? 'Grant Orsell is coming across the forecourt.' : !run.flags['heard.grant'] ? 'Hear what Grant is offering.' : 'Hear what Veda wants, and what Tavian will accept.';
      if (onFoot && run.flags.grantIn && !run.flags['heard.grant']) T('grant', 'Hear Grant out', who(c, 'grant') ?? GRANT_YARD, 2.4);
      if (onFoot && run.flags['heard.grant'] && !run.flags['heard.veda']) T('veda', 'Ask Veda what she wants', who(c, 'veda') ?? VEDA_YARD, 2.2);
      if (onFoot && run.flags['heard.grant'] && !run.flags['heard.tavian']) T('tavian-terms', 'Ask Tavian what he will accept', who(c, 'tavian') ?? TAVIAN_YARD, 2.2);
    } else if (stage === 'agree') {
      const p = plan(run);
      phase = !p ? 'Choose what goes up, and on whose terms. Each proposal is put to the person whose terms it is.' : !run.flags.reclamped && p !== 'return' ? 'Veda is clamping the tools back in.' : 'Agreed.';
      if (onFoot && !p) {
        if (present(c, 'veda')) T('plan-return', 'Back Veda: the tools go home, the frame goes up', who(c, 'veda') ?? VEDA_YARD, 2.2);
        if (present(c, 'tavian')) T('plan-restitution', `Back Tavian: Crown pays $${SETTLEMENT} each, the plaque says paid`, who(c, 'tavian') ?? TAVIAN_YARD, 2.2);
        if (present(c, 'grant')) T('plan-intact', "Take Grant's terms: the whole piece, his plaque, the full fee", who(c, 'grant') ?? GRANT_YARD, 2.2);
      }
    }
  } else {
    const p = plan(run) || 'intact';
    if (run.flags.onPlinth) props.push(prop('monument', 'sculpture', run.flags.unveiled ? "Veda Hask's piece" : "Veda Hask's piece, under a dust sheet", PLINTH, { heading: N, y: 1.2, variant: displayLook(run, !run.flags.unveiled) }));
    if (p === 'return' && run.flags.arrived) {
      const onBench = run.text['case.at'] === 'bench';
      props.push(prop('handover', 'handover-bench', 'Handover bench', HANDOVER, { heading: E, variant: [onBench ? 'case' : '', run.text['cust.gauge'] === 'bench' ? 'gauge' : '', run.text['cust.level'] === 'bench' ? 'level' : ''].filter(Boolean).join(',') }));
      // Carried in both arms, against the chest.
      const h = v.s.player.heading;
      if (run.text['case.at'] === 'mara') props.push(prop('case', 'veda-case', "Veda's case, carried", { x: me.x + Math.sin(h) * .42, z: me.z - Math.cos(h) * .42 }, { heading: h, y: .86 }));
    }
    if (stage === 'plaque' && !run.flags.mounted) props.push(prop('easel', 'plaque-easel', "Grant's printed plaque", EASEL, { heading: E, variant: 'gift' }));
    if (stage === 'recap') {
      phase = busy(run, 'fold') ? 'Veda is folding the arm along the bed.' : `Drive the agreed piece to the plinth at Crown Development with Veda aboard. Grant's banner stands are back at the yard mouth.`;
      pressure = condition;
      if (onFoot && loadForm(run) === 'full' && !run.flags.folded && !run.flags.moved && !busy(run)) T('fold', 'Ask Veda to fold the arm for the drive', jointSpot(ride), 1.8);
    } else if (stage === 'drive') {
      phase = `Drive to the plinth and stop alongside it. ${loadForm(run) === 'open' ? 'The frame is narrower now.' : run.flags.folded ? 'The arm is folded.' : 'The arm is out: the stands are where they were.'}`;
      pressure = condition;
    } else if (stage === 'transfer') {
      phase = run.flags.onPlinth ? 'Veda is pinning the arm out over the yard.' : busy(run, 'transfer') ? 'Rollers under the cradle. Everybody pushes on Veda\'s count.' : 'Get out and help Veda roll the piece off the bed onto the plinth.';
      if (onFoot && !run.flags.onPlinth && !busy(run) && flat) T('transfer', 'Roll the piece onto the plinth', at(flat, 2.6 * east(flat), .2), 1.8);
    } else if (stage === 'handover') {
      if (p === 'return') {
        const g = run.text['cust.gauge'], l = run.text['cust.level'], caseAt = run.text['case.at'];
        phase = caseAt === 'bed' ? "Lift Veda's case off the flatbed." : caseAt === 'mara' ? 'Carry the case to the handover bench.' : 'Hand each tool to the person it belongs to.';
        if (onFoot && caseAt === 'bed' && flat) T('case', "Lift Veda's case off the bed", caseSpot(flat), 1.6);
        if (onFoot && caseAt === 'mara') T('bench', 'Set the case on the handover bench', BENCH_AT, 1.8);
        if (onFoot && g === 'bench' && present(c, 'tavian')) T('give-gauge', 'Hand Tavian his gauge', who(c, 'tavian') ?? TAVIAN_CROWN, 1.6);
        if (onFoot && l === 'bench' && present(c, 'ines')) T('give-level', 'Hand Ines Corr her level', who(c, 'ines') ?? INES_CROWN, 1.6);
      } else {
        phase = `Grant has two envelopes: $${SETTLEMENT} each, for Tavian Fen and Ines Corr, as payment for their tools.`;
        if (onFoot && !run.flags.settled) T('settle', 'Witness Grant paying Tavian and Ines', who(c, 'grant') ?? GRANT_SETTLE, 2.2);
      }
    } else if (stage === 'clear') {
      phase = run.flags['lost.flat'] && !run.flags.towed ? 'The wrecked flatbed is still in the yard. The yard will tow it once you step well away.' : 'Drive the empty flatbed out of the yard so the piece stands on its own.';
    } else if (stage === 'plaque') {
      phase = !run.flags.plaqueSaid ? 'Grant is bringing something across the yard.' : !run.flags.plaqueRead ? "Read Grant's printed plaque." : 'Put up the plaque that was agreed, or let Grant\'s go up instead, knowing what it says.';
      if (onFoot && run.flags.plaqueSaid && !run.flags.plaqueRead) T('read', "Read Grant's plaque", EASEL, 1.6);
      if (onFoot && run.flags.plaqueRead && !run.flags.mounted) {
        T('keep', 'Put up the agreed plaque', PLAQUE_FACE, 1.4);
        T('swap', "Let Grant's plaque go up", who(c, 'grant') ?? GRANT_PLAQUE, 1.6);
      }
    } else if (stage === 'unveil') {
      phase = 'Everybody who is staying is in place. Pull the dust sheet.';
      if (onFoot) T('unveil', 'Pull the dust sheet', PLAQUE_FACE, 1.6);
    }
  }
  return { phase, progress: run.progress, props, actors, targets, pressure };
}

/** Where a paused delivery waits once it has left the forecourt: a proving-run stop, Crown's side yard, or the flatbed. */
function where(c: LongCtx): string | undefined {
  const o = c.run.origin;
  if (gap(o, YARD) < 30) return undefined;
  if (gap(o, CROWN) < 30) return "Crown Development's side yard";
  if (gap(o, STOP1) < 12) return 'the first kerbside stop';
  if (gap(o, STOP2) < 12) return 'the second kerbside stop';
  return c.run.flags['lost.flat'] ? 'the wrecked flatbed' : 'the parked flatbed';
}

registerLong(ID, { setup, step, use, scene, policy, warning, withdraw, world, where, cast: () => CAST });
