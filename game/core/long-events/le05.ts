import { registerLong, type LongPolicy, type LongScene, type LongViewCtx } from './registry';
import {
  alight, car, cast, chapterEnd, conclude, dead, decide, face, fate, gap, goto, note, notice, person, prop,
  rarePlayer, riding, say, slotId, stageName, stopped, target, vehicle, walk, who, type LongCtx,
} from './kit';
import { createVehicleDamage, repairVehicleDamage } from '../vehicle-damage';
import { pointVehicleContact } from '../vehicle-footprint';
import { LE05_CAR } from './le05-look';
import { CITY_DAY_SECONDS, worldClock } from '../../world-clock';
import type { RareCastView, RareDirectorHooks, RarePropView, RareRecord, RareTarget } from '../../rare-types';
import type { GameState, NpcState, Vec2, VehicleState, WorldDefinition } from '../types';

/**
 * LE05 — The Car That Couldn't Fail. Petra Lott's three-colour Roan at the Union Garage: Mara sets her up and drives
 * an honest evaluation at the Freight Exchange, hears Alden Saye's offer to retire her in a cradle, shows two buyers
 * what she can do, and then carries out what was chosen in front of the people who built her.
 * Facts: part.<door|panel|banner>, panelOn, arr (bench|floor), checked, mirekWill, mirekRode, ballast, leg, crateHit,
 * cone.<i>, rough, delivered, panelStory, trialHp, trialEnd, wear, assessed, repaired, repairBefore, repairDone,
 * detail (door|stencil|plain), history, x/z/h.car, vhp, dmg, lost.car, lostWhen, mirek (informed|panel|excluded),
 * panelBack, offerSaid, aldenGone, pad, cradle, board, asked, trial, fleg, tleg, t.<freight|tenants>,
 * offer.<freight|tenants>, plan (workhorse|sale|retire), buyer (freight|tenants), padOpen, recapSaid, refused,
 * loaded3, passengerWill, passenger, docked3, dropped, partsOff, handedOver, padChecked, cradled, authorized,
 * press, decommissioned, bannerDown, theft, codaVariant.
 */
const ID = 'LE05';
type Memory = { text: Record<string, string>; flags: Record<string, boolean>; values: Record<string, number> };
interface Pose extends Vec2 { h: number }
type Plan = 'workhorse' | 'sale' | 'retire';
type Buyer = 'freight' | 'tenants';
const P = (x: number, z: number): Vec2 => ({ x, z });
const N = 0, S = Math.PI, E = Math.PI / 2, W = -Math.PI / 2;
const CAST = ['petra', 'mirek', 'alden', 'odile', 'hal'] as const;
const MODEL = 'roan-classic', BODY = 0x7c2f2b;
// The one event car is slot 'car' (LE05_CAR); the renderer dresses it with its donated panels (see le05-look).

// ── Union Garage forecourt (west half; the repair counter at (200,-255) stays clear) ──
const HOME: Pose = { x: 188.0, z: -273.2, h: S };
const BANNER = P(188.0, -279.0), BOARD = P(183.2, -277.7), RACK = P(181.3, -275.2), BENCH = P(194.2, -277.9), STACK = P(197.8, -276.4);
const PETRA_G = P(192.2, -270.8), MIREK_G = P(184.0, -270.0), ALDEN_G = P(195.8, -268.2);
const BANNER_T = P(191.4, -278.5), DROP_AT = P(183.0, -266.0);
// ── Freight Exchange forecourt and yard ──
const STOP_BAY: Pose = { x: 336.0, z: -334.6, h: N }, CRATE_MARK = P(336.0, -339.3);
const GATE_A: readonly Vec2[] = [P(345.0, -343.6), P(348.6, -343.6)];
const CONE_IN = P(350.4, -354.0);
const GATE_B: readonly Vec2[] = [P(353.6, -355.8), P(353.6, -359.4)];
const CONES: readonly Vec2[] = [GATE_A[0], GATE_A[1], CONE_IN, GATE_B[0], GATE_B[1]];
const DOCK: Pose = { x: 361.0, z: -357.6, h: E }, ODILE_DOCK = P(361.4, -360.3);
const APRON: Pose = { x: 381.0, z: -334.0, h: W };
const PETRA_X = P(364.6, -339.4), MIREK_X = P(360.4, -339.6), ALDEN_X = P(368.4, -338.2), OFFERS = P(366.2, -341.8);
const CRADLE: Pose = { x: 373.2, z: -353.0, h: N }, CONTROL = P(365.4, -344.8);
const PAD = { x0: 367.6, x1: 378.8, z0: -361.2, z1: -344.2 };
const CORDONS: readonly Pose[] = [{ x: 370.6, z: -343.4, h: N }, { x: 375.8, z: -343.4, h: N }, { x: 367.2, z: -352.0, h: E }];
const PETRA_PAD = P(363.2, -345.6), MIREK_PAD = P(362.6, -343.2), ALDEN_PAD = P(364.8, -341.6);
const MARKER = P(356.0, -333.6);
const HAL_DOOR = P(338.0, -310.6), HAL_KERB: Pose = { x: 338.0, z: -315.0, h: E };
const DOOR_TWO = P(384.0, -310.6), KERB_TWO: Pose = { x: 384.0, z: -315.0, h: E };
const AWAY = P(318.0, -336.0);

const TOTAL: Record<Plan, number> = { workhorse: 360, sale: 280, retire: 520 };
const KEY: Record<Plan, string> = { workhorse: 'public_workhorse', sale: 'small_honest_sale', retire: 'sponsor_retirement' };
const EFFECT: Record<Plan, string> = { workhorse: 'LE05:workhorse-routine', sale: 'LE05:repair-voucher', retire: 'LE05:empty-plinth' };
const BUYER_SLOT: Record<Buyer, 'odile' | 'hal'> = { freight: 'odile', tenants: 'hal' };
const BUYER_NAME: Record<Buyer, string> = { freight: 'Odile Brask at the Freight Exchange', tenants: "Hal Ostrow's tenants' co-op" };
const DETAIL: Record<string, string> = { door: "Petra's grey first-car door", stencil: "Mirek's Dace Deliveries stencil", plain: 'a plain mended panel, unpainted' };

const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const round = (n: number, k = 10): number => Math.round(n * k) / k;
const list = (names: string[]): string => !names.length ? 'nothing' : names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
const plan = (m: Memory): Plan | '' => (m.text.plan ?? '') as Plan | '';
const buyerOf = (m: Memory): Buyer | '' => (m.text.buyer ?? '') as Buyer | '';
const lost = (m: Memory): boolean => !!m.flags['lost.car'];
const coneHits = (m: Memory): number => CONES.filter((_, i) => m.flags[`cone.${i}`]).length;
/** Donated parts that go back to their donors before a sale. The chosen detail stays with her. */
const personal = (m: Memory): string[] => [
  m.text.detail !== 'door' ? "Petra's grey door" : '',
  m.flags.panelOn && !m.flags.panelBack && m.text.detail !== 'stencil' ? "Mirek's aluminium panel" : '',
].filter(Boolean);
/** What on her still says where she came from: the chosen detail, unless it went home with Mirek's panel. */
function shown(m: Memory): string {
  const d = m.text.detail ?? '';
  if (d === 'stencil' && (m.flags.panelBack || !m.flags.panelOn)) return 'a plain primed quarter where the stencilled panel was';
  return d ? DETAIL[d] : 'her marks';
}
/** Alive and still part of the story. A hurt adult keeps their voice; only a death closes their part. */
const alive = (c: LongCtx, slot: string): boolean => !dead(c, slot);
const present = (c: LongCtx, slot: string): boolean => { const a = who(c, slot); return !!a && a.health > 0; };
const able = (c: LongCtx, slot: string): boolean => { const a = who(c, slot); return !!a && a.health > 0 && !riding(a); };
/** Mirek gets into a car with Mara only while nobody has frightened or hurt him and he is still part of it. */
const willing = (c: LongCtx): boolean => alive(c, 'mirek') && present(c, 'mirek') && fate(c, 'mirek') !== 'hurt'
  && !c.run.flags.threat && !c.run.flags.mirekShaken && c.run.text.mirek !== 'excluded';
const occupied = (s: GameState, ride: VehicleState): boolean => s.player.vehicleId === ride.id || s.peds.some(p => p.mode === 'riding' && p.vehicleId === ride.id);
const inCar = (c: LongCtx): boolean => { const ride = vehicle(c, 'car'); return !!ride && c.s.player.vehicleId === ride.id; };
const still = (ride: VehicleState): boolean => stopped(ride) && Math.abs(ride.speed) < .35;
/** A point beside or behind the car, measured along its own heading. */
function onCar(ride: { x: number; z: number; heading: number }, along: number, side: number): Vec2 {
  const fx = Math.sin(ride.heading), fz = -Math.cos(ride.heading), rx = Math.cos(ride.heading), rz = Math.sin(ride.heading);
  return P(ride.x + fx * along + rx * side, ride.z + fz * along + rz * side);
}
/** The car's centre inside a painted box, nose either way when `either`. */
function inBox(ride: VehicleState, pose: Pose, along = 1.1, across = 1.0, angle = .55, either = false): boolean {
  const fx = Math.sin(pose.h), fz = -Math.cos(pose.h), rx = Math.cos(pose.h), rz = Math.sin(pose.h);
  const dx = ride.x - pose.x, dz = ride.z - pose.z, a = dx * fx + dz * fz, b = dx * rx + dz * rz;
  const d = Math.abs(turn(ride.heading - pose.h));
  return Math.abs(a) <= along && Math.abs(b) <= across && (d <= angle || either && Math.PI - d <= angle);
}
const onPad = (p: Vec2): boolean => p.x > PAD.x0 && p.x < PAD.x1 && p.z > PAD.z0 && p.z < PAD.z1;

// ── The car ──────────────────────────────────────────────────────────────────
const savedPose = (m: Memory, fallback: Pose): Pose => m.values['x.car'] === undefined ? fallback
  : { x: m.values['x.car'], z: m.values['z.car'], h: m.values['h.car'] ?? fallback.h };
/** Puts the recorded condition back on the same car. A new chassis starts sound. */
function condition(m: Memory, ride: VehicleState): void {
  const health = Math.max(1, m.values.vhp ?? 100);
  const stored = (m.text.dmg ?? '').split(',').map(Number);
  const [front, rear, left, right] = stored.length === 4 && stored.every(Number.isFinite) ? stored : [0, 0, 0, 0];
  ride.health = health;
  ride.damage = { ...createVehicleDamage(health), front, rear, left, right, lastHealth: health };
}
function remember(m: Memory, ride: VehicleState): void {
  m.values['x.car'] = round(ride.x, 100); m.values['z.car'] = round(ride.z, 100); m.values['h.car'] = round(ride.heading, 1000);
  const hp = round(ride.health, 100);
  if (m.values.vhp !== hp) {
    m.values.vhp = hp;
    const d = ride.damage;
    if (d) m.text.dmg = [d.front, d.rear, d.left, d.right].map(n => n.toFixed(2)).join(',');
  }
}
/** The damage history is a short, honest list: what happened to her and when, never rewritten. */
function history(m: Memory, entry: string): void {
  const all = (m.text.history ? m.text.history.split('; ') : []).concat(entry);
  while (all.join('; ').length > 420) all.shift();
  m.text.history = all.join('; ');
}
function place(ride: VehicleState, p: Pose): void {
  Object.assign(ride, { x: p.x, z: p.z, heading: p.h, vx: 0, vz: 0, speed: 0 });
  if (ride.previous) Object.assign(ride.previous, { x: p.x, z: p.z, heading: p.h });
}
function dress(ride: VehicleState): void { ride.color = BODY; ride.name = "Petra's three-colour Roan"; }
/** Chapter one keeps her in the bay; two finds her on the Exchange apron; three back in the bay. */
const startPose = (c: LongCtx): Pose => c.run.episode === 1 ? APRON : HOME;
/** Re-materializes the same car in its own recorded condition. A wreck is never rebuilt. */
function ensureCar(c: LongCtx, fresh: boolean): VehicleState | null {
  const m = c.run;
  let ride = vehicle(c, 'car');
  if (lost(m)) return ride ?? null;
  const want = fresh ? startPose(c) : savedPose(m, startPose(c));
  if (ride && fresh && !occupied(c.s, ride) && gap(ride, want) > 6) place(ride, want);
  if (!ride) {
    ride = car(c, 'car', MODEL, want, want.h);
    if (!ride) return null;
    condition(m, ride);
  }
  dress(ride);
  m.values.lastHp = ride.health;
  return ride;
}
/** Between chapters the record keeps the car's place and condition, so damage done in free roam stays hers. */
function sync(record: RareRecord, ride: VehicleState): void {
  if (ride.health <= 0) { if (!record.flags['lost.car']) { record.flags['lost.car'] = true; record.text.lostWhen = 'between'; } return; }
  const was = record.values.vhp ?? 100;
  if (Math.abs(ride.health - was) > 1) history(record, ride.health < was ? `between visits: lost ${Math.round(was - ride.health)} condition` : `between visits: repaired to ${Math.round(ride.health)}`);
  remember(record, ride);
}

// ── People ───────────────────────────────────────────────────────────────────
function voice(c: LongCtx, slot: string, cue: string, options: { repeat?: boolean } = {}): boolean {
  if (!alive(c, slot) || !present(c, slot)) return false;
  return say(c, cue, options);
}
function hold(c: LongCtx, slot: string, home: Vec2, dt: number, look: Vec2, pace = 1.5): void {
  const actor = who(c, slot);
  if (actor && actor.health > 0 && !riding(actor) && walk(c, actor, home, dt, pace, .45)) face(actor, look);
}
/** Seats a willing passenger once the car is stopped beside them. They walk to the nearer door first. */
function seat(c: LongCtx, actor: NpcState | undefined, ride: VehicleState, dt: number): boolean {
  if (!actor || actor.health <= 0) return false;
  if (riding(actor)) return actor.vehicleId === ride.id;
  if (gap(actor, ride) > 16 || !still(ride)) { actor.moving = false; return false; }
  const rx = Math.cos(ride.heading), rz = Math.sin(ride.heading);
  const side = (actor.x - ride.x) * rx + (actor.z - ride.z) * rz >= 0 ? 1 : -1;
  if (gap(actor, ride) > 3.2 && !walk(c, actor, onCar(ride, .3, side * 1.95), dt, 1.8, .6)) return false;
  actor.mode = 'riding'; actor.vehicleId = ride.id; actor.moving = false;
  return true;
}
/** Walks someone out of the story's way and lets them go once nobody can see. */
function leave(c: LongCtx, slot: string, to: Vec2, dt: number): void {
  const actor = who(c, slot);
  if (!actor || actor.health <= 0 || riding(actor)) return;
  walk(c, actor, to, dt, 1.5, 1);
  if (gap(actor, rarePlayer(c.s)) > 42) {
    c.s.peds = c.s.peds.filter(p => p !== actor);
    c.run.actors = c.run.actors.filter(id => id !== actor.id);
    c.run.flags[`away.${slot}`] = true;
  }
}
/** Moves someone to where the story needs them while the player is well away from both places. */
function relocate(c: LongCtx, slot: string, to: Vec2): void {
  const actor = who(c, slot);
  if (!actor || actor.health <= 0 || riding(actor) || gap(actor, to) < 3) return;
  const me = rarePlayer(c.s);
  if (gap(me, actor) < 45 || gap(me, to) < 30) return;
  Object.assign(actor, { x: to.x, z: to.z, previous: { x: to.x, z: to.z, heading: actor.heading }, path: [], pathIndex: 0, moving: false });
}
function scatter(c: LongCtx, dt: number): void {
  for (const slot of CAST) {
    const actor = who(c, slot);
    if (!actor || actor.health <= 0 || riding(actor)) continue;
    const away = gap(actor, c.s.player) || 1;
    walk(c, actor, P(actor.x + (actor.x - c.s.player.x) / away * 5, actor.z + (actor.z - c.s.player.z) / away * 5), dt, 2.6, .7);
  }
}
/** Everybody aboard steps out on a clear spot. */
function unload(c: LongCtx, ride: VehicleState | undefined): void {
  if (!ride) return;
  for (const p of c.s.peds) if (riding(p) && p.vehicleId === ride.id && c.run.actors.includes(p.id)) alight(c, p, ride);
}
function padBusy(c: LongCtx): string {
  const ride = vehicle(c, 'car');
  if (onPad(c.s.player) && c.s.player.vehicleId === null) return 'Mara is standing on the pad';
  if (c.s.peds.some(p => p.health > 0 && !riding(p) && onPad(p))) return 'somebody is on the pad';
  if (c.s.vehicles.some(v => v !== ride && v.health > 0 && onPad(v))) return 'another vehicle is on the pad';
  return '';
}

// ── Harm and loss ────────────────────────────────────────────────────────────
function harmGate(c: LongCtx): boolean {
  const m = c.run;
  if (dead(c, 'petra')) {
    const heir = !dead(c, 'mirek');
    m.text.codaVariant = heir ? 'handoff' : 'closed';
    say(c, `le05.end.estate_handoff.${m.text.codaVariant}`);
    unload(c, vehicle(c, 'car'));
    conclude(c, 'estate_handoff', 0, `Petra Lott died during chapter ${m.episode + 1}. ${heir ? 'The workshop passes to Mirek Dace, as she wrote down years ago, and it opens smaller.' : 'Nobody she named survives; the workshop is closed while the estate is settled.'} ${carLine(c)}`);
    return true;
  }
  const b = buyerOf(m);
  if (m.episode === 2 && plan(m) === 'sale' && b && dead(c, BUYER_SLOT[b]) && !m.flags.handedOver) {
    unload(c, vehicle(c, 'car'));
    conclude(c, 'work_stopped', 0, `${c.meta.cast[BUYER_SLOT[b]].name} died before the sale. Nothing was sold and nobody pretends it was. ${carLine(c)}`);
    return true;
  }
  return false;
}
/** Tracks the car every frame: place, condition, knocks, cargo, and destruction. True when the story closed. */
function watch(c: LongCtx): boolean {
  const m = c.run;
  let ride = vehicle(c, 'car');
  if (!ride && !lost(m)) ride = ensureCar(c, false) ?? undefined;
  if (lost(m) || ride && ride.health <= 0) {
    m.flags['lost.car'] = true; m.text.lostWhen ||= `chapter ${m.episode + 1}`;
    unload(c, ride);
    voice(c, 'petra', 'le05.end.workhorse_lost');
    history(m, 'destroyed');
    note(c, 'The car was destroyed before anything was settled. Nobody pays out for it.');
    conclude(c, 'workhorse_lost', 0, `The car was destroyed ${m.text.lostWhen === 'between' ? 'between visits' : `during ${m.text.lostWhen}`}, before anything was settled. Its wreck stays at the garage under a sheet and its trial book stays open. No sponsor money, no replacement.${accountable(c)}`);
    return true;
  }
  if (!ride) return false;
  const last = m.values.lastHp ?? ride.health, drop = last - ride.health;
  m.values.lastHp = ride.health;
  if (drop > .5) knock(c, drop);
  remember(m, ride);
  return false;
}
/** A real knock: rough driving is remembered, and a hard one splits a crate. Strapped floors take more. */
function knock(c: LongCtx, drop: number): void {
  const m = c.run;
  if (drop >= 3) m.flags.rough = true;
  // A hard knock with Hal in the back is a rough ride, written down with the rest.
  if (m.text.trial === 'tenants' && m.text.tleg !== 'pickup' && drop >= 6 && !m.flags.tRough) { m.flags.tRough = true; history(m, 'a hard knock with a passenger aboard'); }
  const cargo = m.values.cargo ?? 0, broken = m.values.broken ?? 0;
  if (cargo > broken && drop >= (m.text.arr === 'floor' ? 9 : 6)) {
    m.values.broken = broken + 1;
    if (m.text.trial === 'freight') say(c, 'le05.v2.spilled', { repeat: true });
  }
}
/** Injury and death stay in the accountability text; a later chapter cannot rehydrate them away. */
function accountable(c: LongCtx): string {
  const hurt: string[] = [], killed: string[] = [];
  for (const slot of CAST) {
    const f = fate(c, slot), name = c.meta.cast[slot]?.name;
    if (!name) continue;
    if (f === 'dead') killed.push(name); else if (f === 'hurt') hurt.push(name);
  }
  return [killed.length ? ` ${list(killed)} ${killed.length > 1 ? 'were' : 'was'} killed, and it is written down.` : '',
    hurt.length ? ` ${list(hurt)} ${hurt.length > 1 ? 'were' : 'was'} hurt during the work, and it is written down.` : ''].join('');
}
/** One honest line about where the car stands, for closures. */
function carLine(c: LongCtx): string {
  const m = c.run, ride = vehicle(c, 'car');
  if (lost(m)) return 'The car is a wreck.';
  // Afterwards she stands in the garage bay as she is (see world), so the closure says so.
  return ride ? gap(ride, HOME) < 12 ? `The car stays in the garage bay, condition ${Math.round(ride.health)} of 100.`
    : `Petra brings the car back to the garage bay as she is, condition ${Math.round(ride.health)} of 100.` : '';
}

// ── Running ──────────────────────────────────────────────────────────────────
function setup(c: LongCtx, fresh: boolean): boolean {
  const m = c.run, ep = m.episode;
  if (ensureCar(c, fresh) === null && !lost(m)) return false;
  const with_ = (slot: string, p: Vec2, h: number) => { if (!dead(c, slot) && !m.flags[`away.${slot}`]) person(c, slot, p, h); };
  if (ep === 0) {
    with_('petra', PETRA_G, W); with_('mirek', MIREK_G, E); with_('alden', ALDEN_G, N);
    if (fresh) note(c, "Petra Lott wants a real road evaluation of the shop's rebuilt Roan before Alden Saye unveils it.");
    const stage = stageName(c);
    if (stage === 'route' && m.text.leg !== 'board') with_('odile', ODILE_DOCK, S);
  } else if (ep === 1) {
    if (fresh) { for (const k of ['offerSaid', 'aldenGone', 'away.alden', 'away.mirek', 'away.hal']) delete m.flags[k]; delete m.text.trial; }
    with_('petra', PETRA_X, S); with_('odile', ODILE_DOCK, S);
    if (m.text.mirek !== 'excluded') with_('mirek', MIREK_X, S);
    if (!m.flags.aldenGone) with_('alden', ALDEN_X, S);
    if (m.flags.aldenGone || stageName(c) !== 'offer') with_('hal', HAL_DOOR, N);
    if (fresh) note(c, 'Petra drove the car over to the Freight Exchange apron. Alden Saye is waiting with her.');
  } else {
    const p = plan(m);
    if (fresh) { for (const k of ['away.alden', 'away.mirek', 'away.hal', 'away.odile']) delete m.flags[k]; delete m.text.trial; m.values.cargo = 0; m.values.broken = 0; }
    with_('petra', p === 'retire' && m.flags.atPad ? PETRA_PAD : PETRA_G, W);
    if (m.text.mirek !== 'excluded' && !m.flags.dropped) with_('mirek', p === 'retire' && m.flags.atPad ? MIREK_PAD : MIREK_G, E);
    if (p !== 'sale' && !m.flags.refused) with_('alden', p === 'retire' && m.flags.atPad ? ALDEN_PAD : ALDEN_G, N);
    const b = buyerOf(m);
    if (p === 'sale' && b) with_(BUYER_SLOT[b], b === 'freight' ? ODILE_DOCK : HAL_DOOR, b === 'freight' ? S : N);
    if (fresh) note(c, `Petra brought the car back to the bay. Chosen: ${p === 'workhorse' ? 'she works for the shop' : p === 'sale' ? `sell her to ${b ? BUYER_NAME[b] : 'a buyer'}` : 'the cradle'}.`);
  }
  return true;
}

function step(c: LongCtx, _input: unknown, dt: number): void {
  if (harmGate(c)) return;
  if (watch(c)) return;
  if (c.s.rare.active !== c.run) return;
  const m = c.run;
  if (m.flags.threat) { m.flags.mirekShaken = true; scatter(c, dt); return; }
  // Police on the street: the work holds where it is, with its damage and its audience, until they have gone.
  if (c.s.wanted.phase !== 'clear') return;
  if (m.episode === 0) stepOne(c, dt); else if (m.episode === 1) stepTwo(c, dt); else stepThree(c, dt);
}

// ── Chapter 1: our best parts ────────────────────────────────────────────────
const LEGS = ['board', 'stop', 'gate', 'turn', 'dock', 'home', 'done'];
function stepOne(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), ride = vehicle(c, 'car');
  const look = ride ?? HOME;
  if (!(stage === 'route' && m.flags.mirekWill)) hold(c, 'mirek', MIREK_G, dt, look);
  if (stage !== 'debrief') hold(c, 'petra', PETRA_G, dt, look);
  hold(c, 'alden', ALDEN_G, dt, BANNER);
  hold(c, 'odile', ODILE_DOCK, dt, DOCK);
  if (stage === 'parts') {
    m.progress = .04 + ['door', 'panel', 'banner'].filter(k => m.flags[`part.${k}`]).length * .03;
    if (['door', 'panel', 'banner'].every(k => m.flags[`part.${k}`])) goto(c, 'fit');
    return;
  }
  if (stage === 'fit') {
    m.progress = .14 + [m.flags.panelOn, !!m.text.arr, m.flags.checked].filter(Boolean).length * .04;
    if (m.flags.panelOn && m.text.arr && m.flags.checked) {
      m.values.cargo = m.text.arr === 'floor' ? 4 : 2; m.values.broken = 0;
      m.values.trialHp = ride?.health ?? 100; m.text.leg = 'board';
      if (!dead(c, 'odile')) person(c, 'odile', ODILE_DOCK, S);
      goto(c, 'route', `le05.v1.loaded-${m.text.arr}`);
      note(c, `Loaded for the Exchange dock: ${m.values.cargo} crates of brake parts${m.text.arr === 'floor' ? ', strapped flat on the load floor' : ' in the boot'}.`);
    }
    return;
  }
  if (stage === 'route') { route(c, ride, dt); return; }
  if (stage === 'debrief') { debrief(c, ride, dt); return; }
  if (stage === 'ready') {
    m.progress = .95;
    m.values.beat = (m.values.beat ?? 0) + dt;
    if (m.values.beat > 4) { delete m.values.beat; chapterEnd(c, summaryOne(c)); }
  }
}
function route(c: LongCtx, ride: VehicleState | undefined, dt: number): void {
  const m = c.run, leg = m.text.leg ?? 'board', mirek = who(c, 'mirek'), driving = !!ride && c.s.player.vehicleId === ride.id;
  m.progress = .3 + Math.max(0, LEGS.indexOf(leg)) * .07;
  if (!ride) return;
  if (leg === 'board') {
    if (m.flags.mirekWill && willing(c)) seat(c, mirek, ride, dt);
    if (driving && !m.flags.started) { m.flags.started = true; say(c, 'le05.v1.starter'); voice(c, 'petra', 'le05.v1.go'); }
    // Moving off starts the drive: whoever is aboard rides; an empty seat gets the sandbags, so the weight is the same.
    if (driving && Math.abs(ride.speed) > 1.2) {
      m.flags.mirekRode = !!mirek && riding(mirek) && mirek.vehicleId === ride.id;
      if (!m.flags.mirekRode) { m.flags.ballast = true; say(c, 'le05.v1.ballast'); }
      m.values.trialHp = ride.health; delete m.flags.rough;
      m.text.leg = 'stop';
    }
    return;
  }
  const aboard = !!m.flags.mirekRode && !!mirek && riding(mirek) && mirek.vehicleId === ride.id;
  if (leg === 'stop') {
    if (!m.flags.crateHit && pointVehicleContact(CRATE_MARK, .6, ride)) {
      m.flags.crateHit = true; history(m, 'ran long at the stop bay and split the marked crate');
      say(c, 'le05.v1.crate'); if (aboard) say(c, 'le05.v1.crate-mirek');
    }
    if (inBox(ride, STOP_BAY, 1.1, 1.0, .5) && still(ride)) {
      m.values.held = (m.values.held ?? 0) + dt;
      if (m.values.held > .8) { delete m.values.held; m.text.leg = 'gate'; if (!m.flags.crateHit) say(c, 'le05.v1.stopped'); }
    } else delete m.values.held;
    return;
  }
  if (leg === 'gate' || leg === 'turn') {
    CONES.forEach((p, i) => { if (!m.flags[`cone.${i}`] && pointVehicleContact(p, .32, ride)) m.flags[`cone.${i}`] = true; });
    if (leg === 'gate' && Math.abs(turn(ride.heading - N)) < .8 && ride.z < GATE_A[0].z && ride.z > GATE_A[0].z - 3 && ride.x > GATE_A[0].x && ride.x < GATE_A[1].x) m.text.leg = 'turn';
    if (leg === 'turn' && Math.abs(turn(ride.heading - E)) < .8 && ride.x > GATE_B[0].x && ride.x < GATE_B[0].x + 3 && ride.z < GATE_B[0].z && ride.z > GATE_B[1].z) {
      m.text.leg = 'dock';
      const hit = coneHits(m);
      if (hit) history(m, `clipped ${hit === 1 ? 'a cone' : `${hit} cones`} on the narrow turn`);
      say(c, hit ? 'le05.v1.cone' : 'le05.v1.turned'); if (hit && aboard) say(c, 'le05.v1.cone-mirek');
    }
    return;
  }
  if (leg === 'dock') {
    if (inBox(ride, DOCK, 1.4, 1.0, .55) && still(ride)) {
      m.values.held = (m.values.held ?? 0) + dt;
      if (m.values.held > 1.2) {
        delete m.values.held; m.text.leg = 'home';
        const cargo = m.values.cargo ?? 0, broken = m.values.broken ?? 0;
        m.values.delivered = cargo - broken;
        say(c, broken ? 'le05.v1.dock-damaged' : 'le05.v1.dock');
        if (broken) history(m, `${broken} of ${cargo} crates split on the way to the dock`);
        note(c, `Exchange dock: ${cargo - broken} of ${cargo} crates arrived whole and were signed for.`);
        m.values.cargo = 0; m.values.broken = 0;
      }
    } else delete m.values.held;
    return;
  }
  if (leg === 'home') {
    // A gentle drive lets Mirek tell the panel's story on the way back.
    if (aboard && !m.flags.rough && !m.flags.panelStory && gap(ride, DOCK) > 30) { m.flags.panelStory = true; say(c, 'le05.v1.panel-story'); }
    if (gap(ride, HOME) < 2.8 && still(ride) && !driving) {
      unload(c, ride);
      m.values.trialEnd = ride.health; m.text.leg = 'done';
      goto(c, 'debrief', 'le05.v1.back');
    }
  }
}
function debrief(c: LongCtx, ride: VehicleState | undefined, dt: number): void {
  const m = c.run;
  m.progress = .8;
  const spot = ride ? onCar(ride, .9, -2.7) : PETRA_G;
  hold(c, 'petra', spot, dt, ride ?? HOME);
  const petra = who(c, 'petra');
  if (!m.flags.assessed && ride && (!petra || gap(petra, spot) < 1.3)) {
    m.flags.assessed = true;
    const worn = Math.max(0, (m.values.trialHp ?? 100) - ride.health);
    m.values.wear = round(worn);
    if (worn >= 2) voice(c, 'petra', 'le05.v1.repair-offer');
    else { m.flags.repairDone = true; voice(c, 'petra', 'le05.v1.clean'); voice(c, 'petra', 'le05.v1.detail'); }
    if (!alive(c, 'petra')) m.flags.repairDone = true;
  }
}

// ── Chapter 2: better broken ─────────────────────────────────────────────────
function stepTwo(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), ride = vehicle(c, 'car'), me = rarePlayer(c.s);
  hold(c, 'petra', PETRA_X, dt, me);
  hold(c, 'odile', ODILE_DOCK, dt, DOCK);
  if (m.text.mirek === 'excluded') leave(c, 'mirek', AWAY, dt); else if (!(m.text.trial === 'tenants')) hold(c, 'mirek', MIREK_X, dt, me);
  if (m.flags.aldenGone) leave(c, 'alden', AWAY, dt); else hold(c, 'alden', ALDEN_X, dt, me);
  if (m.flags.aldenGone && !who(c, 'hal') && !dead(c, 'hal') && gap(me, HAL_DOOR) > 30) person(c, 'hal', HAL_DOOR, N);
  if (!(m.text.trial === 'tenants' && m.text.tleg !== 'pickup')) hold(c, 'hal', HAL_DOOR, dt, HAL_KERB);
  if (stage === 'offer') {
    m.progress = .05;
    if (!m.flags.offerSaid && gap(me, PETRA_X) < 10) {
      m.flags.offerSaid = true;
      const how = m.flags.repaired ? 'repaired' : (m.values.wear ?? 0) >= 2 || m.flags.crateHit || coneHits(m) ? 'marked' : 'clean';
      voice(c, 'mirek', `le05.v2.return-${how}`);
      if (voice(c, 'alden', 'le05.v2.offer')) {
        voice(c, 'petra', 'le05.v2.retire'); voice(c, 'alden', 'le05.v2.alden-leaves');
        note(c, "Alden's second deal: take the car out of service in a private demonstration. $1,100 to the shop, $520 to Mara. Petra had already thought of it.");
      } else note(c, 'There is no sponsor to make the second offer. The pad and the buyers are still there.');
      m.flags.aldenGone = true;
      goto(c, 'pad');
    }
    return;
  }
  if (stage === 'pad') {
    m.progress = .15 + ['pad', 'cradle', 'board'].filter(k => m.flags[k]).length * .05;
    if (m.flags.pad && m.flags.cradle && m.flags.board) goto(c, willing(c) || alive(c, 'mirek') && present(c, 'mirek') ? 'mirek' : 'trials');
    return;
  }
  if (stage === 'mirek') { m.progress = .32; if (!alive(c, 'mirek') || !present(c, 'mirek')) goto(c, 'trials'); return; }
  if (stage === 'trials') {
    m.progress = .4 + ['freight', 'tenants'].filter(t => m.text[`t.${t}`]).length * .2;
    if (ride) trials(c, ride, dt);
    if (['freight', 'tenants'].every(t => m.text[`t.${t}`] || dead(c, BUYER_SLOT[t as Buyer]))) goto(c, 'choose');
    return;
  }
  if (stage === 'choose') {
    m.progress = .85;
    if (!m.flags.chooseSaid && gap(me, PETRA_X) < 8) { m.flags.chooseSaid = true; voice(c, 'petra', 'le05.v2.choose'); }
    return;
  }
  if (stage === 'clear' && m.flags.padOpen) {
    m.values.beat = (m.values.beat ?? 0) + dt;
    if (m.values.beat > 3) { delete m.values.beat; unload(c, ride); chapterEnd(c, summaryTwo(c)); }
  }
}
/** The two buyers' trials: different setups, one attempt each, results as they happened. */
function trials(c: LongCtx, ride: VehicleState, dt: number): void {
  const m = c.run, hal = who(c, 'hal');
  if (m.text.trial === 'freight') {
    const fleg = m.text.fleg ?? 'bring';
    if (fleg === 'bring' || fleg === 'return') {
      if (inBox(ride, DOCK, 1.4, 1.0, .6) && still(ride)) {
        m.values.held = (m.values.held ?? 0) + dt;
        if (m.values.held < 1) return;
        delete m.values.held;
        if (fleg === 'bring') {
          m.values.cargo = 4; m.values.broken = 0; m.text.fleg = 'lap'; m.values.lap = 0;
          m.values.lapAt = Math.atan2(ride.z - MARKER.z, ride.x - MARKER.x);
          say(c, 'le05.v2.loaded');
        } else {
          const pass = !(m.values.broken ?? 0);
          m.text['t.freight'] = pass ? 'pass' : 'poor';
          voice(c, 'petra', pass ? 'le05.v2.run-freight' : 'le05.v2.run-poor', { repeat: true });
          if (pass) { m.text['offer.freight'] = 'yes'; say(c, 'le05.v2.offer-freight'); }
          note(c, `Freight trial for Odile Brask: four crates on the floor, ${pass ? 'none split; she offers $280 and a platform contract' : `${m.values.broken} split; no offer`}.`);
          m.values.cargo = 0; m.values.broken = 0; delete m.text.trial; delete m.text.fleg; delete m.values.lap; delete m.values.lapAt;
        }
      } else delete m.values.held;
      return;
    }
    // Round the forecourt marker: the angle swept around it, close enough to count.
    const d = gap(ride, MARKER);
    if (d > 2.5 && d < 16) {
      const a = Math.atan2(ride.z - MARKER.z, ride.x - MARKER.x);
      m.values.lap = (m.values.lap ?? 0) + turn(a - (m.values.lapAt ?? a));
      m.values.lapAt = a;
      if (Math.abs(m.values.lap) > Math.PI * 1.85) { m.text.fleg = 'return'; say(c, 'le05.v2.marker'); }
    } else m.values.lapAt = Math.atan2(ride.z - MARKER.z, ride.x - MARKER.x);
    return;
  }
  if (m.text.trial === 'tenants') {
    const tleg = m.text.tleg ?? 'pickup';
    if (tleg === 'pickup') {
      if (inBox(ride, HAL_KERB, 3.2, 2.0, .7, true) && still(ride) && seat(c, hal, ride, dt)) { m.text.tleg = 'second'; say(c, 'le05.v2.aboard'); }
      return;
    }
    if (tleg === 'second') {
      const inside = inBox(ride, KERB_TWO, 3.2, 2.0, .7, true);
      if (inside && still(ride)) {
        m.values.held = (m.values.held ?? 0) + dt;
        if (m.values.held > 1.4) { delete m.values.held; delete m.flags.tThrough; m.text.tleg = 'back'; say(c, 'le05.v2.door-two'); }
        return;
      }
      delete m.values.held;
      // Rolling past the second door without stopping is not a complete stop. It goes in the book as it happened.
      if (inside && Math.abs(ride.speed) > 4 && inBox(ride, KERB_TWO, 3.2, 1.4, .9, true)) m.flags.tThrough = true;
      else if (!inside && m.flags.tThrough) {
        delete m.flags.tThrough; m.flags.tRough = true; m.text.tleg = 'back';
        say(c, 'le05.v2.rough'); history(m, 'rolled past the second door without a complete stop');
      }
      return;
    }
    if (tleg === 'back' && gap(ride, APRON) < 10 && still(ride)) {
      if (hal && riding(hal)) alight(c, hal, ride);
      const pass = !m.flags.tRough;
      m.text['t.tenants'] = pass ? 'pass' : 'poor';
      voice(c, 'petra', pass ? 'le05.v2.run-tenants' : 'le05.v2.run-poor', { repeat: true });
      if (pass) { m.text['offer.tenants'] = 'yes'; say(c, 'le05.v2.offer-tenants'); }
      note(c, `Neighbourhood trial for Hal Ostrow: two kerb stops with a passenger, ${pass ? 'both clean; he offers $280 and a standing contract' : 'one rough; no offer'}.`);
      delete m.text.trial; delete m.text.tleg; delete m.flags.tRough;
    }
  }
}

// ── Chapter 3: take the banner down ──────────────────────────────────────────
function stepThree(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), ride = vehicle(c, 'car'), me = rarePlayer(c.s), p = plan(m) as Plan;
  const b = buyerOf(m);
  const atPad = p === 'retire' && !!m.flags.atPad;
  if (p === 'retire' && !m.flags.atPad && stage !== 'recap') {
    // Petra, Mirek and Alden go ahead to the pad while Mara brings the car.
    relocate(c, 'petra', PETRA_PAD); relocate(c, 'mirek', MIREK_PAD); relocate(c, 'alden', ALDEN_PAD);
    const petra = who(c, 'petra');
    if (!petra || gap(petra, PETRA_PAD) < 3) m.flags.atPad = true;
  }
  hold(c, 'petra', atPad ? PETRA_PAD : stage === 'finish' && p !== 'retire' ? P(BANNER.x + 2.4, BANNER.z + 1.6) : PETRA_G, dt, ride ?? HOME);
  if (m.text.mirek === 'excluded') leave(c, 'mirek', DROP_AT, dt);
  else if (!m.flags.passengerWill || m.flags.dropped) hold(c, 'mirek', atPad ? MIREK_PAD : MIREK_G, dt, ride ?? HOME);
  if (m.flags.refused) leave(c, 'alden', P(205, -246), dt); else hold(c, 'alden', atPad ? ALDEN_PAD : ALDEN_G, dt, ride ?? HOME);
  if (b) hold(c, BUYER_SLOT[b], b === 'freight' ? ODILE_DOCK : HAL_DOOR, dt, b === 'freight' ? DOCK : HAL_KERB);
  if (m.flags.dropped && m.text.mirek !== 'excluded') relocate(c, 'mirek', MIREK_G);
  if (stage === 'recap') {
    m.progress = .05;
    if (!m.flags.recapSaid && gap(me, who(c, 'petra') ?? PETRA_G) < 7) {
      m.flags.recapSaid = true;
      voice(c, 'petra', `le05.v3.recap-${p}`); say(c, 'le05.v3.choice');
      goto(c, 'prep');
    }
    return;
  }
  if (!ride) return;
  const driving = c.s.player.vehicleId === ride.id;
  if (stage === 'prep') {
    m.progress = .2;
    if (p === 'workhorse') {
      if (m.flags.passengerWill && willing(c)) seat(c, who(c, 'mirek'), ride, dt);
      const ready = (m.flags.refused || !present(c, 'alden')) && m.flags.loaded3;
      if (driving && ready && !m.flags.launched) { m.flags.launched = true; voice(c, 'petra', 'le05.v3.launch'); }
      if (driving && ready && Math.abs(ride.speed) > 1.2) {
        const mirek = who(c, 'mirek');
        m.flags.passenger = !!mirek && riding(mirek) && mirek.vehicleId === ride.id;
        m.values.runHp = ride.health; delete m.flags.rough;
        goto(c, 'run');
      }
    } else if (p === 'sale') {
      // Nothing personal left on her (the detail stays, and Mirek may already have his panel): nothing to strip.
      if (!m.flags.partsOff && !personal(m).length) {
        m.flags.partsOff = true;
        note(c, `Nothing personal is left on her to take off. ${shown(m)[0].toUpperCase()}${shown(m).slice(1)} stays with her.`);
      }
      if (driving && m.flags.partsOff && !m.flags.launched) { m.flags.launched = true; voice(c, 'petra', 'le05.v3.handover'); }
      if (driving && m.flags.partsOff && Math.abs(ride.speed) > 1.2) goto(c, 'run');
    }
    return;
  }
  if (stage === 'run') {
    if (p === 'workhorse') {
      m.progress = .45 + [m.flags.docked3, m.flags.dropped || !m.flags.passenger].filter(Boolean).length * .15;
      if (!m.flags.docked3 && inBox(ride, DOCK, 1.4, 1.0, .6) && still(ride)) {
        m.values.held = (m.values.held ?? 0) + dt;
        if (m.values.held > 1.2) {
          delete m.values.held; m.flags.docked3 = true;
          const broken = m.values.broken ?? 0;
          m.values.delivered3 = (m.values.cargo ?? 0) - broken;
          say(c, 'le05.v3.dock');
          if (broken) history(m, `${broken} crates split on the working run`);
          m.values.cargo = 0; m.values.broken = 0;
        }
      } else if (!m.flags.docked3) delete m.values.held;
      const mirek = who(c, 'mirek');
      if (m.flags.passenger && !m.flags.dropped && inBox(ride, HAL_KERB, 3.2, 2.0, .7, true) && still(ride) && mirek && riding(mirek)) {
        alight(c, mirek, ride); m.flags.dropped = true; say(c, 'le05.v3.dropoff');
      }
      if (m.flags.docked3 && (m.flags.dropped || !m.flags.passenger) && gap(ride, HOME) < 2.8 && still(ride) && !driving) {
        unload(c, ride); goto(c, 'finish');
      }
    } else if (p === 'sale') {
      m.progress = .6;
    } else if (p === 'retire') {
      m.progress = m.flags.authorized ? .7 + (m.values.press ?? 0) * .2 : .55;
      m.flags.cradled = inBox(ride, CRADLE, .9, .6, .3) && still(ride) && !occupied(c.s, ride);
      if (m.flags.authorized && !m.flags.decommissioned) press(c, ride, dt);
    }
    return;
  }
  if (stage === 'finish') {
    m.progress = .95;
    if (p === 'retire' || m.flags.bannerDown) {
      m.values.beat = (m.values.beat ?? 0) + dt;
      if (m.values.beat > 4.5) { delete m.values.beat; finish(c); }
    }
  }
}
/** The press comes down over five seconds and stops dead if anybody comes onto the pad or gets into the car. */
function press(c: LongCtx, ride: VehicleState, dt: number): void {
  const m = c.run, busy = padBusy(c) || (occupied(c.s, ride) ? 'somebody is in the car' : '');
  if (busy) { if (!m.flags.pressWaiting) { m.flags.pressWaiting = true; say(c, 'le05.v3.waits', { repeat: true }); } return; }
  delete m.flags.pressWaiting;
  m.values.press = Math.min(1, (m.values.press ?? 0) + dt / 5);
  if (m.values.press < 1) return;
  // One irreversible transition of the same car: folded, never on fire, never driven again.
  m.flags.decommissioned = true;
  ride.health = 26; ride.vx = 0; ride.vz = 0; ride.speed = 0;
  ride.damage = { ...createVehicleDamage(26), front: .86, rear: .72, left: .92, right: .9, lastHealth: 26 };
  m.values.lastHp = 26;
  history(m, 'taken out of service in the collection cradle');
  say(c, 'le05.v3.decommission');
  goto(c, 'finish');
}
function finish(c: LongCtx): void {
  const m = c.run, p = plan(m) as Plan;
  if (!p) return;
  const mirekHere = alive(c, 'mirek') && present(c, 'mirek') && m.text.mirek !== 'excluded';
  if (!mirekHere || !voice(c, 'mirek', `le05.v3.finish-${p}`)) voice(c, 'petra', 'le05.v3.finish-quiet');
  voice(c, 'petra', `le05.end.${KEY[p]}`);
  const effects = c.record.long?.effects;
  if (effects && !effects.includes(EFFECT[p])) effects.push(EFFECT[p]);
  if (p === 'retire') {
    // Alden's people collect what is left. The same car does not come back.
    const ride = vehicle(c, 'car');
    if (ride) { c.s.vehicles = c.s.vehicles.filter(v => v !== ride); c.run.vehicles = c.run.vehicles.filter(id => id !== ride.id); }
    m.flags.collected = true;
  }
  conclude(c, KEY[p], TOTAL[p], summaryThree(c));
}

// ── Interactions ─────────────────────────────────────────────────────────────
function use(c: LongCtx, id: string): void {
  const m = c.run, stage = stageName(c), ride = vehicle(c, 'car');
  if (id === 'calm') { m.flags.threat = false; notice(c, 'Petra waits until the weapon is away before anyone goes back to the car.'); return; }
  if (m.flags.threat || c.s.wanted.phase !== 'clear') return;
  if (id === 'swap' && ride && still(ride) && !occupied(c.s, ride) && !(m.values.cargo ?? 0)) {
    m.text.arr = m.text.arr === 'floor' ? 'bench' : 'floor';
    say(c, `le05.v2.swap-${m.text.arr}`, { repeat: true });
    return;
  }
  if (m.episode === 0) useOne(c, id, stage, ride);
  else if (m.episode === 1) useTwo(c, id, stage, ride);
  else useThree(c, id, stage, ride);
}
function useOne(c: LongCtx, id: string, stage: string, ride: VehicleState | undefined): void {
  const m = c.run;
  if (stage === 'parts') {
    if (id === 'part-door' && !m.flags['part.door']) { m.flags['part.door'] = true; voice(c, 'petra', 'le05.v1.part-door'); return; }
    if (id === 'part-panel' && !m.flags['part.panel']) {
      m.flags['part.panel'] = true; voice(c, 'mirek', 'le05.v1.part-panel');
      if (!m.flags.acceptSaid) { m.flags.acceptSaid = true; voice(c, 'mirek', 'le05.v1.accept'); }
      return;
    }
    if (id === 'part-banner' && !m.flags['part.banner']) {
      m.flags['part.banner'] = true;
      if (voice(c, 'alden', 'le05.v1.promise')) note(c, "Alden Saye's promise: $700 on unveiling day, guaranteed, and his name on the banner.");
      return;
    }
  }
  if (stage === 'fit') {
    if (id === 'fit-panel' && !m.flags.panelOn) { m.flags.panelOn = true; voice(c, 'petra', 'le05.v1.fit'); return; }
    if (id === 'arr-bench' || id === 'arr-floor') {
      const arr = id.slice(4);
      if (m.text.arr === arr) return;
      m.text.arr = arr; voice(c, arr === 'bench' ? 'mirek' : 'petra', `le05.v1.${arr}`, { repeat: true });
      return;
    }
    if (id === 'check' && m.flags.panelOn && m.text.arr && !m.flags.checked) { m.flags.checked = true; voice(c, 'petra', 'le05.v1.fault'); return; }
  }
  if (stage === 'route' && id === 'ask-ride' && m.text.leg === 'board' && willing(c) && !m.flags.mirekWill) {
    m.flags.mirekWill = true; voice(c, 'mirek', 'le05.v1.ride');
    return;
  }
  if (stage === 'debrief' && m.flags.assessed && !m.flags.repairDone && ride) {
    if (id === 'repair') {
      const before = round(ride.health);
      if (!decide(c, 'repair', () => { ride.health = 100; repairVehicleDamage(ride, 100); m.flags.repaired = true; m.flags.repairDone = true; m.values.repairBefore = before; m.values.lastHp = 100; })) return;
      say(c, 'le05.v1.repaired');
      history(m, `the one agreed trial repair: ${before} to 100`);
      note(c, `Petra repaired the trial wear once, as agreed: condition ${before} before, 100 after. Written down.`);
      voice(c, 'petra', 'le05.v1.detail');
      return;
    }
    if (id === 'wear') {
      m.flags.repairDone = true; voice(c, 'petra', 'le05.v1.wear');
      history(m, `trial wear left on her: ${m.values.wear}`);
      voice(c, 'petra', 'le05.v1.detail');
      return;
    }
  }
  if (stage === 'debrief' && m.flags.repairDone && id.startsWith('detail-')) {
    const detail = id.slice(7);
    if (detail === 'stencil' && (!m.flags.panelOn || !alive(c, 'mirek'))) return;
    if (!decide(c, 'detail', () => { m.text.detail = detail; })) return;
    voice(c, detail === 'stencil' ? 'mirek' : 'petra', `le05.v1.detail-${detail}`);
    note(c, `The visible donor detail: ${DETAIL[detail]}. It stays on her as long as the part does.`);
    goto(c, 'ready');
    voice(c, 'petra', 'le05.v1.ready');
  }
}
function useTwo(c: LongCtx, id: string, stage: string, ride: VehicleState | undefined): void {
  const m = c.run;
  if (stage === 'pad') {
    if (id === 'inspect-pad' && !m.flags.pad) { m.flags.pad = true; voice(c, 'petra', 'le05.v2.pad'); return; }
    if (id === 'inspect-cradle' && !m.flags.cradle) { m.flags.cradle = true; say(c, 'le05.v2.cradle'); return; }
    if (id === 'read-board' && !m.flags.board) {
      m.flags.board = true; say(c, 'le05.v2.board'); voice(c, 'mirek', 'le05.v2.smaller');
      note(c, "Two smaller honest offers: $280 and a contract each, from the Freight Exchange and from the tenants' co-op, if she shows them what she can do.");
      return;
    }
  }
  if (stage === 'mirek') {
    if (id === 'ask-mirek' && !m.flags.asked) { m.flags.asked = true; voice(c, 'mirek', 'le05.v2.ask'); return; }
    if (m.flags.asked && (id === 'mirek-inform' || id === 'mirek-panel' || id === 'mirek-exclude')) {
      const how = id === 'mirek-inform' ? 'informed' : id === 'mirek-panel' ? 'panel' : 'excluded';
      if (!decide(c, 'mirek', () => { m.text.mirek = how; if (how === 'panel') m.flags.panelBack = true; })) return;
      say(c, `le05.v2.${how === 'informed' ? 'inform' : how === 'panel' ? 'panel' : 'exclude'}`);
      if (how === 'panel') { say(c, 'le05.v2.panel-off'); history(m, "Mirek's aluminium panel returned to him; plain primed panel fitted"); }
      note(c, how === 'informed' ? 'Mirek stays in it: he hears every term before anyone signs.' : how === 'panel' ? 'Mirek took his panel back before anything was decided. A plain one is on her now.'
        : 'Mara kept Mirek out of it. He walked off towards the tenants\' office.');
      goto(c, 'trials');
      return;
    }
  }
  if (stage === 'trials' && !m.text.trial) {
    if (id === 'trial-freight' && !m.text['t.freight']) {
      if (m.text.arr !== 'floor') { say(c, 'le05.v2.need-floor', { repeat: true }); return; }
      m.text.trial = 'freight'; m.text.fleg = 'bring'; say(c, 'le05.v2.freight');
      return;
    }
    if (id === 'trial-tenants' && !m.text['t.tenants']) {
      if (m.text.arr !== 'bench') { say(c, 'le05.v2.need-bench', { repeat: true }); return; }
      m.text.trial = 'tenants'; m.text.tleg = 'pickup'; delete m.flags.tRough; say(c, 'le05.v2.tenants');
      return;
    }
  }
  if (stage === 'choose' && id.startsWith('plan-')) {
    const [, which, buyer] = id.split('-') as [string, Plan, Buyer | undefined];
    if (which === 'retire' && (!alive(c, 'alden') || !m.flags.pad || !m.flags.cradle)) return;
    if (which === 'sale' && (!buyer || m.text[`offer.${buyer}`] !== 'yes' || dead(c, BUYER_SLOT[buyer]))) return;
    if (!decide(c, 'plan', () => { m.text.plan = which; if (buyer) m.text.buyer = buyer; else delete m.text.buyer; })) return;
    say(c, `le05.v2.plan-${which}`);
    note(c, which === 'workhorse' ? 'Chosen: she works for the shop in public, and Alden gets told no.'
      : which === 'sale' ? `Chosen: the personal parts come off and she is sold to ${BUYER_NAME[buyer!]}.` : 'Chosen: the cradle. Empty car, closed pad, and nobody calls it an accident.');
    goto(c, 'clear');
    return;
  }
  if (stage === 'clear' && id === 'open-pad' && !m.flags.padOpen && !occupied(c.s, ride ?? ({} as VehicleState))) {
    m.flags.padOpen = true; voice(c, 'petra', 'le05.v2.clear');
  }
}
function useThree(c: LongCtx, id: string, stage: string, ride: VehicleState | undefined): void {
  const m = c.run, p = plan(m) as Plan;
  if (stage === 'prep' && p === 'workhorse') {
    if (id === 'refuse' && !m.flags.refused && present(c, 'alden')) {
      if (!decide(c, 'refuse', () => { m.flags.refused = true; })) return;
      say(c, 'le05.v3.refuse'); note(c, "Mara refused Alden's money. He left with his banner money and his occasion.");
      return;
    }
    if (id === 'load3' && !m.flags.loaded3 && m.text.arr === 'floor') {
      m.flags.loaded3 = true; m.values.cargo = 4; m.values.broken = 0;
      say(c, 'le05.v1.loaded-floor', { repeat: true });
      return;
    }
    if (id === 'ask-passenger' && !m.flags.passengerWill && willing(c)) { m.flags.passengerWill = true; voice(c, 'mirek', 'le05.v3.passenger'); return; }
  }
  if (stage === 'prep' && p === 'sale' && id === 'parts-off' && !m.flags.partsOff) {
    const off = personal(m);
    if (!decide(c, 'parts', () => { m.flags.partsOff = true; m.text.strip = list(off); })) return;
    say(c, 'le05.v3.parts');
    history(m, `personal parts removed before the sale: ${list(off)}`);
    note(c, `Before the sale: ${list(off)} came off and went back to ${off.length > 1 ? 'their donors' : 'its donor'}. ${shown(m)[0].toUpperCase()}${shown(m).slice(1)} stays with her.`);
    return;
  }
  if (stage === 'run' && p === 'sale' && id === 'handover' && !m.flags.handedOver && ride) {
    const b = buyerOf(m) as Buyer;
    if (!decide(c, 'handover', () => { m.flags.handedOver = true; })) return;
    say(c, `le05.v3.handover-${b}`);
    note(c, `Handed over to ${BUYER_NAME[b]}: the same car, ${shown(m)} and all.`);
    goto(c, 'finish');
    return;
  }
  if (p === 'retire' && id === 'check-pad' && !m.flags.padChecked && (stage === 'prep' || stage === 'run')) {
    const busy = padBusy(c);
    if (busy) { say(c, 'le05.v3.pad-busy', { repeat: true }); return; }
    m.flags.padChecked = true; say(c, 'le05.v3.pad-clear');
    if (stage === 'prep') goto(c, 'run');
    return;
  }
  if (stage === 'run' && p === 'retire' && id === 'authorize' && !m.flags.authorized && ride && m.flags.cradled && m.flags.padChecked) {
    if (padBusy(c)) { say(c, 'le05.v3.pad-busy', { repeat: true }); return; }
    if (occupied(c.s, ride)) { say(c, 'le05.v3.occupied', { repeat: true }); return; }
    if (!decide(c, 'retire', () => { m.flags.authorized = true; m.values.press = 0; })) return;
    say(c, 'le05.v3.authorize');
    note(c, 'Mara authorized the decommissioning at the post: the car empty, the pad clear, said out loud.');
    return;
  }
  if (stage === 'finish' && p !== 'retire' && id === 'banner' && !m.flags.bannerDown) {
    m.flags.bannerDown = true; voice(c, 'petra', 'le05.v3.banner');
  }
}

// ── Leaving ─────────────────────────────────────────────────────────────────
function policy(c: LongCtx): LongPolicy {
  const m = c.run, ride = vehicle(c, 'car');
  if (m.flags.threat) return 'withdraw';
  if (m.flags.authorized && !m.flags.decommissioned) return 'atomic';
  // A drive suspends once safely stopped.
  if (ride && occupied(c.s, ride) && !stopped(ride)) return 'atomic';
  return 'suspend';
}
function warning(c: LongCtx): string {
  if (inCar(c)) return "You're sitting in her. Leaving now means keeping the car: the shop writes it down as theft and pays nothing.";
  return 'If you leave, the work stops here. The car stays where it is, exactly as it is, and the trial book says what was done.';
}
function withdraw(c: LongCtx): void {
  const m = c.run, ride = vehicle(c, 'car');
  if (ride && c.s.player.vehicleId === ride.id) {
    m.text.theft = 'yes';
    for (const p of c.s.peds) if (riding(p) && p.vehicleId === ride.id && m.actors.includes(p.id)) alight(c, p, ride);
    // As far as the road is concerned she is Mara's now: no longer a story car.
    m.vehicles = m.vehicles.filter(id => id !== ride.id);
    voice(c, 'petra', 'le05.end.car_kept');
    history(m, 'driven off and kept by Mara');
    conclude(c, 'car_kept', 0, `Mara drove off in the car and kept it, during chapter ${m.episode + 1}. The shop has written it down as theft and will not take any money for it.${m.text.detail ? ` ${shown(m)[0].toUpperCase()}${shown(m).slice(1)} went with her.` : ''}${accountable(c)}`);
    return;
  }
  unload(c, ride);
  voice(c, 'petra', 'le05.end.work_stopped');
  conclude(c, 'work_stopped', 0, `Mara stopped during chapter ${m.episode + 1}. ${carLine(c)}${accountable(c)} The trial book says what was done${m.text.history ? `: ${m.text.history}` : ''}.`);
}

// ── Summaries ───────────────────────────────────────────────────────────────
// Each summary also becomes a recap line, so it stays well inside the 300 characters a saved line holds.
function summaryOne(c: LongCtx): string {
  const m = c.run, cones = coneHits(m);
  return [
    `Evaluation: ${m.flags.crateHit ? 'ran long at the stop bay and split the marked crate' : 'stopped clean in the bay'}, ${cones ? `clipped ${cones === 1 ? 'a cone' : `${cones} cones`}` : 'turned clean'}, ${m.values.delivered ?? 0} crates whole at the dock.`,
    m.flags.mirekRode ? 'Mirek rode.' : 'Sandbags rode instead of Mirek.',
    m.flags.repaired ? 'Petra made the one agreed repair.' : (m.values.wear ?? 0) >= 2 ? 'Trial marks left on.' : '',
    m.text.detail ? `Detail: ${DETAIL[m.text.detail]}.` : '',
  ].filter(Boolean).join(' ') + accountable(c);
}
function summaryTwo(c: LongCtx): string {
  const m = c.run, p = plan(m), b = buyerOf(m);
  const trial = (t: Buyer) => m.text[`t.${t}`] === 'pass' ? 'clean' : m.text[`t.${t}`] === 'poor' ? 'rough' : 'not run';
  return [
    `Trials: freight ${trial('freight')}, neighbourhood ${trial('tenants')}.`,
    m.text.mirek === 'informed' ? 'Mirek kept informed.' : m.text.mirek === 'panel' ? 'Mirek took his panel back.' : m.text.mirek === 'excluded' ? 'Mirek kept out of it.' : '',
    `Chosen: ${p === 'workhorse' ? 'she works for the shop' : p === 'sale' ? `sale to ${b === 'freight' ? 'Odile Brask' : 'Hal Ostrow'}` : 'the cradle'}. Pad open again.`,
  ].filter(Boolean).join(' ') + accountable(c);
}
function summaryThree(c: LongCtx): string {
  const m = c.run, p = plan(m) as Plan, ride = vehicle(c, 'car'), hp = ride ? Math.round(ride.health) : 0;
  const detail = shown(m);
  if (p === 'workhorse') {
    const rider = m.flags.dropped ? ", Mirek dropped at the tenants' door" : m.text.mirek === 'excluded' ? ', no passenger: Mirek was kept out of it' : ', no passenger';
    return `She works for the shop: ${m.values.delivered3 ?? 0} of 4 crates whole at the Exchange dock${rider}, back in the bay with ${detail}, condition ${hp} of 100. Alden's money refused. Mirek will lend her once, back in the bay by dark.${accountable(c)}`;
  }
  if (p === 'sale') {
    const b = buyerOf(m) as Buyer;
    return `Sold to ${BUYER_NAME[b]} for $280 with ${detail} still on her, condition ${hp} of 100. ${m.text.strip ? `${m.text.strip[0].toUpperCase()}${m.text.strip.slice(1)} went back first.` : 'Nothing personal was left to take off.'} A smaller open bench replaces the banner; Petra gives one repair voucher.${accountable(c)}`;
  }
  return `Taken out of service in the collection cradle: empty, pad clear, authorized out loud. New equipment around an empty plinth. ${m.flags.panelBack ? "Mirek's panel hangs on the garage wall." : "Mirek's panel went with her."} Mirek will not lend anything again. Nobody calls it an accident.${accountable(c)}`;
}

// ── Presentation ─────────────────────────────────────────────────────────────
const seeded = new WeakMap<GameState, number>();
/**
 * Her bounded routine after the honest ending, on the city calendar (day 0 is Friday 16 October): the Tuesday and
 * Thursday parts runs stand her at the Exchange dock in working hours, Saturday shopping at the tenants' door,
 * and the garage bay the rest of the time.
 */
function routineSpot(s: GameState): Pose {
  const { day, hour } = worldClock(s.time), weekday = day % 7;
  if ((weekday === 4 || weekday === 6) && hour >= 9 && hour < 16) return DOCK;
  if (weekday === 1 && hour >= 10 && hour < 14) return HAL_KERB;
  return HOME;
}
/** Mirek's one loan: taken from the bay, back in the bay by dark. Each step has a single receipt. */
function lend(s: GameState, h: RareDirectorHooks, record: RareRecord, ride: VehicleState): void {
  const state = record.text.loan ?? '';
  if (!state && s.player.vehicleId === ride.id && gap(ride, HOME) < 12) {
    const hourLength = CITY_DAY_SECONDS / 24;
    let wait = (21 - worldClock(s.time).hour + 24) % 24;
    if (wait < 3) wait += 24;
    record.text.loan = 'out'; record.values.loanDue = Math.round(s.time + wait * hourLength); s.rare.revision++;
    h.emit('mission', 'rare_notice', { ref: ID, text: `Mirek's loan: one loan. Have her back in the garage bay by dark, 21:00${wait > 24 ? ' tomorrow' : ''}.` });
    return;
  }
  if (state !== 'out' || gap(ride, HOME) > 3 || !stopped(ride) || s.player.vehicleId === ride.id) return;
  const late = s.time > (record.values.loanDue ?? Infinity);
  record.text.loan = late ? 'late' : 'back'; s.rare.revision++;
  h.emit('mission', 'rare_notice', { ref: ID, text: late ? 'Back in the bay, after dark. Mirek writes the time down. The loan is closed.'
    : 'Back in the bay before dark. Mirek checks the door still shuts with one finger. The loan is closed.' });
}
/**
 * Discovery, between visits and after the honest endings: the car stands where the story left it, in its own
 * condition. Its condition is recorded while it is in the world, so a wreck stays a wreck and is never quietly
 * replaced, and a car that has been collected, kept or destroyed is never staged again.
 */
function world(s: GameState, _w: WorldDefinition, h: RareDirectorHooks, record: RareRecord | undefined): void {
  if (s.protagonists.active !== 'mara' || s.rare.active?.id === ID || record?.long?.suspended) return;
  const ride = s.vehicles.find(v => v.id === LE05_CAR);
  const tracked = !!record && (record.episode > 0 || record.completed) && !record.flags.collected && record.text.theft !== 'yes';
  if (tracked && ride) {
    sync(record!, ride);
    if (record!.flags['lost.car'] && record!.text.loan === 'out') { record!.text.loan = 'lost'; s.rare.revision++; }
  }
  if (record?.flags['lost.car'] || record?.flags.collected || record?.text.theft === 'yes') return;
  const ending = record?.completed ? record.long?.terminal || record.long?.ending || '' : '';
  if (record?.completed && !['public_workhorse', 'small_honest_sale', 'work_stopped', 'estate_handoff'].includes(ending)) return;
  if (ride && record && ending === 'public_workhorse') lend(s, h, record, ride);
  if (!record?.known && s.rare.cooldown > 0) return;
  if (ride || s.time - (seeded.get(s) ?? -10) < 5) return;
  const b = (record?.text.buyer ?? '') as Buyer | '';
  const spot: Pose = ending === 'small_honest_sale' && b ? (b === 'freight' ? DOCK : HAL_KERB)
    : ending === 'public_workhorse' ? routineSpot(s) : record?.episode === 1 && !record.completed ? APRON : HOME;
  const d = gap(rarePlayer(s), spot);
  if (d < 60 || d > 145) return;
  seeded.set(s, s.time);
  const made = h.spawnVehicle(LE05_CAR, MODEL, spot, spot.h);
  if (!made || gap(made, spot) > .05) { if (made) s.vehicles = s.vehicles.filter(v => v !== made); return; }
  dress(made);
  if (record && record.values.vhp !== undefined) condition(record, made); else { made.health = 100; made.damage = createVehicleDamage(100); }
  // A loan nobody brought back: Mirek fetched her himself.
  if (record?.text.loan === 'out') {
    record.text.loan = 'fetched'; s.rare.revision++;
    h.emit('mission', 'rare_notice', { ref: ID, text: 'Mirek went and fetched her himself. The loan is closed.' });
  }
}

function scene(v: LongViewCtx): LongScene {
  const run = v.run, record = v.record, m: Memory = run ?? record ?? { text: {}, flags: {}, values: {} }, ep = v.episode;
  const props: RarePropView[] = [], actors: RareCastView[] = [], targets: RareTarget[] = [];
  const completed = !run && !!record?.completed, ending = completed ? record?.long?.terminal || record?.long?.ending || '' : '';
  const started = !!run || (record?.episode ?? 0) > 0 || completed;
  const p = plan(m), b = buyerOf(m);
  const T = (id: string, label: string, at: Vec2, r = 1.4, inVehicle = false): void => { targets.push(target(id, label, at, r, inVehicle)); };
  const view = (slot: string, at: Vec2, extra: Partial<RareCastView> = {}): void => { const a = cast(v, slot, at, extra); if (a) actors.push(a); };

  // The garage: banner, board, panel rack, bench and the crate stack. The banner comes down only for an honest ending.
  const bannerUp = !(m.flags.bannerDown || ['public_workhorse', 'small_honest_sale', 'car_kept'].includes(ending));
  if (bannerUp) props.push(prop('banner', 'garage-banner', "Alden Saye's banner · THE CAR THAT COULDN'T FAIL", BANNER, { heading: S }));
  const board = ending === 'public_workhorse' ? 'routine' : ending === 'small_honest_sale' ? 'sold' : ending === 'car_kept' ? 'taken'
    : ending === 'estate_handoff' && m.text.codaVariant === 'closed' ? 'closed' : ep > 0 || completed || stageName({ chapter: v.chapter, run: m } as never) === 'ready' ? 'ready' : 'blank';
  props.push(prop('board', 'garage-board', board === 'ready' ? 'READY · hand-painted' : board === 'routine' ? 'Routine: Tue and Thu parts run, Sat shopping' : board === 'sold' ? 'Smaller sign · UNION GARAGE · REPAIRS'
    : board === 'taken' ? 'TAKEN, NOT SOLD' : board === 'closed' ? 'CLOSED WHILE THE ESTATE IS SETTLED' : 'A blank board, primed', BOARD, { heading: S, variant: board }));
  props.push(prop('rack', 'panel-rack', m.flags.panelOn ? 'Panel rack · empty hooks' : "Panel rack · Mirek's aluminium quarter", RACK, { heading: E, variant: m.flags.panelOn ? 'empty' : 'full' }));
  props.push(prop('bench', 'workbench', "Petra's bench", BENCH, { heading: S, variant: 'worn' }));
  props.push(prop('stack', 'trial-crate', 'Brake parts for the Exchange', STACK, { heading: S, variant: 'stack' }));

  if (completed) {
    if (ending === 'sponsor_retirement' || ending === 'car_kept') props.push(prop('plinth', 'plinth', ending === 'car_kept' ? 'An empty plinth · TAKEN, NOT SOLD' : 'An empty plinth', HOME, { heading: S, variant: ending === 'car_kept' ? 'taken' : '' }));
    if (ending === 'sponsor_retirement') {
      props.push(prop('compressor', 'spare-unit', 'A new compressor', P(196.4, -273.0), { heading: W, variant: 'cart' }));
      if (m.flags.panelBack) props.push(prop('wall', 'wall-panel', "Mirek's aluminium panel, hung on the wall", P(180.6, -278.9), { heading: S }));
    }
    if (ending === 'workhorse_lost') {
      props.push(prop('wreck', 'tarp', 'What is left of her, under a sheet', HOME, { heading: E, variant: 'labeled' }));
      // The chosen panel came off the wreck whole and went on the wall.
      if (m.text.detail === 'stencil' && m.flags.panelOn && !m.flags.panelBack) props.push(prop('wall', 'wall-panel', "Mirek's stencilled panel, saved from the wreck", P(180.6, -278.9), { heading: S }));
    }
    if (ending === 'small_honest_sale') props.push(prop('open-bench', 'workbench', 'A smaller open workbench', P(188.0, -276.8), { heading: S }));
    if (ending === 'public_workhorse') view('mirek', P(184.6, -270.6), { heading: E });
    else if (ending === 'estate_handoff' && m.text.codaVariant === 'handoff') view('mirek', P(193.6, -276.4), { heading: S, pose: 'working' });
    else if (ending !== 'estate_handoff') view('petra', ending === 'small_honest_sale' ? P(189.4, -276.4) : P(192.2, -270.8), { heading: ending === 'small_honest_sale' ? S : W, pose: ending === 'small_honest_sale' ? 'working' : undefined });
    return { phase: v.meta.outcomes[ending]?.title ?? v.def.title, progress: 1, props, actors, targets };
  }
  if (!started || !run) {
    if (ep === 1 && started) { view('petra', PETRA_X, { heading: S }); view('alden', ALDEN_X, { heading: S }); if (m.text.mirek !== 'excluded') view('mirek', MIREK_X, { heading: S }); }
    else { view('petra', PETRA_G, { heading: W, pose: 'working' }); view('mirek', MIREK_G, { heading: E }); if (ep !== 2 || p !== 'sale') view('alden', ALDEN_G, { heading: N }); }
    return { phase: v.paused ? 'Paused' : v.chapter.invitation, progress: (record?.episode ?? 0) / 3, props, actors, targets };
  }

  const c = { ...v, run } as unknown as LongCtx, stage = v.chapter.stages[run.stage] ?? '', ride = vehicle(c, 'car');
  const me = rarePlayer(v.s), onFoot = !v.s.player.vehicleId, driving = !!ride && v.s.player.vehicleId === ride.id;
  for (const slot of CAST) { const a = who(c, slot); if (a && !riding(a)) view(slot, a, {}); }
  if (m.flags.threat) {
    const calm = who(c, 'petra') ?? who(c, 'mirek');
    if (calm) T('calm', 'Put the weapon away', calm, 3);
    return { phase: 'A weapon is out. Everybody has stepped back from the car.', progress: run.progress, props, actors, targets, pressure: 'Holster, then talk to them.' };
  }
  if (v.s.wanted.phase !== 'clear') return { phase: 'Police on the street. Park her and wait; the work holds until they have gone.', progress: run.progress, props, actors, targets };
  const petra = who(c, 'petra'), mirek = who(c, 'mirek'), alden = who(c, 'alden'), odile = who(c, 'odile'), hal = who(c, 'hal');
  const free = (a: NpcState | undefined): a is NpcState => !!a && a.health > 0 && !riding(a);
  let phase = v.chapter.directions;
  let pressure: string | undefined;
  const homeOk = !!ride && gap(ride, HOME) < 12 && still(ride);
  const boot = (r: VehicleState) => onCar(r, -3.6, 0);
  const swapT = (need: 'bench' | 'floor') => { if (ride && onFoot && still(ride) && !occupied(v.s, ride) && m.text.arr !== need && !(m.values.cargo ?? 0)) T('swap', need === 'floor' ? 'Take the rear bench out · load floor' : 'Put the rear bench back in', boot(ride), 1.2); };
  const bay = (id: string, label: string, at: Pose) => props.push(prop(id, 'parking-bay', label, at, { heading: at.h, status: 'target' }));
  // Waypoint markers: shown, never usable from a car, so getting out is never swallowed by a marker under the seat.
  const hint = (id: string, label: string, at: Vec2) => T(id, label, at, .01);

  if (ep === 0) {
    if (stage === 'parts' || stage === 'fit') {
      if (!homeOk && ride) phase = 'Bring her back to the bay first. Petra fits nothing on a car that is somewhere else.';
      else if (stage === 'parts' && ride) {
        if (!m.flags['part.door']) T('part-door', "Look at the grey door", onCar(ride, .9, -1.95), 1.0);
        if (!m.flags['part.panel']) T('part-panel', "Look at the panel on the rack", RACK, 1.3);
        if (!m.flags['part.banner'] && free(alden)) T('part-banner', 'Read the banner', BANNER_T, 1.3);
        phase = 'See what each part does: the door, the panel waiting on the rack, and the banner.';
      } else if (ride) {
        if (!m.flags.panelOn) T('fit-panel', "Fit Mirek's panel with Petra", onCar(ride, -1.6, 1.95), 1.0);
        if (m.text.arr !== 'bench' && free(mirek)) T('arr-bench', 'Keep the rear bench · Mirek can ride, two crates', mirek, 1.4);
        if (m.text.arr !== 'floor' && free(petra)) T('arr-floor', 'Take the bench out · load floor, four crates', petra, 1.4);
        if (m.flags.panelOn && m.text.arr && !m.flags.checked) T('check', 'Check the doors and the boot', boot(ride), 1.1);
        phase = 'Fit the panel, choose the seats or the load floor, and check that the doors and boot still work.';
      }
    } else if (stage === 'route' && ride) {
      const leg = m.text.leg ?? 'board';
      if (leg === 'board') {
        if (!m.flags.mirekWill && willing(c) && free(mirek)) T('ask-ride', 'Ask Mirek to ride along', mirek, 1.4);
        if (!driving) hint('car-hint', "Petra's Roan", ride);
        phase = m.flags.mirekWill && mirek && !riding(mirek) ? 'Mirek is getting in. Wait until he is seated, then drive to the Exchange.' : 'Get in and drive her to the Freight Exchange. Turn her twice.';
      } else {
        bay('stop-bay', 'Stop bay · stop inside the paint', STOP_BAY);
        props.push(prop('crate-mark', 'trial-crate', m.flags.crateHit ? 'The marked crate · split' : 'The marked crate · do not touch', CRATE_MARK, { heading: S, variant: m.flags.crateHit ? 'broken' : 'marked' }));
        CONES.forEach((at, i) => props.push(prop(`cone-${i}`, 'trial-cone', m.flags[`cone.${i}`] ? 'Cone · knocked' : 'Cone', at, { variant: m.flags[`cone.${i}`] ? 'down' : '' })));
        bay('dock', 'Exchange dock · complete stop', DOCK);
        const next: Record<string, [string, Vec2, string]> = {
          stop: ['stop', STOP_BAY, 'Stop inside the painted bay on the Exchange forecourt. Gently: there is a marked crate at the end.'],
          gate: ['gate', P((GATE_A[0].x + GATE_A[1].x) / 2, GATE_A[0].z), 'Through the cone gate into the yard, heading in.'],
          turn: ['turn', P(GATE_B[0].x, (GATE_B[0].z + GATE_B[1].z) / 2), 'Tight right turn and out through the second pair of cones.'],
          dock: ['dock', DOCK, 'Along to the dock and stop completely, so Odile can unload.'],
          home: ['home', HOME, 'Bring her back to the bay at the Union Garage and get out.'],
        };
        const n = next[leg];
        if (n) { hint(`${n[0]}-hint`, n[2], n[1]); phase = n[2]; }
        if (leg === 'home') props.push(prop('home-bay', 'parking-bay', 'The garage bay', HOME, { heading: HOME.h, status: 'target' }));
        pressure = `Crates: ${m.values.cargo ?? 0}${m.values.broken ? ` · ${m.values.broken} split` : ''} · ${m.flags.mirekRode ? 'Mirek aboard' : 'ballast aboard'}${coneHits(m) ? ` · cones ${coneHits(m)}` : ''}`;
      }
    } else if (stage === 'debrief' && ride) {
      if (m.flags.assessed && !m.flags.repairDone) {
        if (free(petra)) T('repair', `Let Petra repair the trial wear · once, written down (${m.values.wear})`, petra, 1.4);
        T('wear', 'Leave the marks on her', boot(ride), 1.1);
        phase = 'Petra will put the trial wear right once, as agreed, or she can wear it.';
      } else if (m.flags.repairDone) {
        T('detail-door', "Keep the grey door grey", onCar(ride, .9, -1.95), 1.0);
        if (m.flags.panelOn && alive(c, 'mirek') && free(mirek)) T('detail-stencil', "Mirek's old stencil on his panel", mirek, 1.4);
        if (free(petra)) T('detail-plain', 'A plain mended panel, no paint', petra, 1.4);
        phase = 'Choose the one thing on her that says where she came from.';
      } else phase = 'Petra walks round her, every mark.';
      pressure = m.text.history ? `Trial book: ${m.text.history}` : 'Trial book: nothing to write';
    } else if (stage === 'ready') phase = 'READY, in hand-painted letters.';
  } else if (ep === 1) {
    props.push(prop('cradle', 'cradle', 'Collection cradle', CRADLE, { heading: CRADLE.h, variant: 'open' }));
    props.push(prop('control', 'saw-control', 'Cradle control post', CONTROL, { heading: S }));
    props.push(prop('offers', 'garage-board', 'Offers in writing', OFFERS, { heading: S, variant: 'offers' }));
    if (!m.flags.padOpen) CORDONS.forEach((at, i) => props.push(prop(`cordon-${i}`, 'cordon', 'Pad closed', at, { heading: at.h })));
    if (stage === 'offer') phase = 'Petra and Alden are waiting by the pad.';
    else if (stage === 'pad') {
      if (!m.flags.pad) T('inspect-pad', 'Walk the closed pad', P(372.4, -343.0), 1.4);
      if (!m.flags.cradle) T('inspect-cradle', 'Look at the collection cradle', onCar({ ...CRADLE, heading: CRADLE.h }, 0, -2.2), 1.3);
      if (!m.flags.board) T('read-board', 'Read the offers', OFFERS, 1.3);
      phase = 'Look at the pad and its cradle, and read the smaller honest offers.';
    } else if (stage === 'mirek' && free(mirek)) {
      if (!m.flags.asked) T('ask-mirek', 'Ask Mirek if he will sign off', mirek, 1.4);
      else {
        T('mirek-inform', 'Keep Mirek in it: every term, before anyone signs', mirek, 1.4);
        if (m.flags.panelOn) T('mirek-panel', 'Give Mirek his panel back first', onCar(mirek, 0, 1.6), 1.0);
        T('mirek-exclude', 'Leave Mirek out of it', onCar(mirek, 0, -1.6), 1.0);
      }
      phase = m.flags.asked ? 'Mirek will not lie for anybody. Decide how he is part of this.' : 'Ask Mirek whether he will sign off on any of it.';
    } else if (stage === 'trials' && ride) {
      const trial = m.text.trial;
      if (!trial) {
        if (!m.text['t.freight'] && free(odile)) T('trial-freight', 'Start Odile\'s loaded trial · load floor needed', odile, 1.6);
        if (!m.text['t.tenants'] && free(hal)) T('trial-tenants', 'Start Hal\'s neighbourhood trial · rear bench needed', hal, 1.6);
        swapT(!m.text['t.freight'] && m.text.arr !== 'floor' ? 'floor' : 'bench');
        phase = 'Two buyers, two setups. Odile wants loaded handling; Hal wants two clean stops with a passenger.';
      } else if (trial === 'freight') {
        bay('dock', 'Exchange dock · complete stop', DOCK);
        props.push(prop('marker', 'trial-cone', 'Forecourt marker', MARKER, { variant: 'marker' }));
        const f = m.text.fleg ?? 'bring';
        phase = f === 'bring' ? 'Bring her to the dock and stop. Odile loads her.' : f === 'lap' ? 'One lap round the forecourt marker, loaded.' : 'Back to the dock and stop.';
        hint('freight-hint', phase, f === 'lap' ? MARKER : DOCK);
        pressure = `Crates: ${m.values.cargo ?? 0}${m.values.broken ? ` · ${m.values.broken} split` : ''}`;
      } else {
        const t = m.text.tleg ?? 'pickup';
        bay('kerb-1', "Hal's door", HAL_KERB); bay('kerb-2', 'The second door', KERB_TWO);
        phase = t === 'pickup' ? "Stop at Hal's kerb. He gets in the back." : t === 'second' ? 'A clean stop at the second door.' : 'Back to the Exchange apron.';
        hint('tenants-hint', phase, t === 'pickup' ? HAL_KERB : t === 'second' ? KERB_TWO : APRON);
        pressure = hal && riding(hal) ? 'Hal aboard, shopping on his knee' : undefined;
      }
    } else if (stage === 'choose') {
      if (free(petra)) T('plan-workhorse', 'She works for the shop · $360 total, Alden gets told no', petra, 1.4);
      const offers = (['freight', 'tenants'] as const).filter(t => m.text[`offer.${t}`] === 'yes' && !dead(c, BUYER_SLOT[t]));
      offers.forEach((t, i) => T(`plan-sale-${t}`, `Sell her to ${t === 'freight' ? 'Odile' : 'Hal'} · $280 total, a smaller shop`, P(OFFERS.x + (offers.length > 1 ? (i ? 1.2 : -1.2) : 0), OFFERS.z), 1.0));
      if (alive(c, 'alden') && m.flags.pad && m.flags.cradle) T('plan-retire', 'The cradle · $520 total, and the car is gone', CONTROL, 1.3);
      phase = 'Choose the finale knowingly. Each one says what it pays and what it costs.';
    } else if (stage === 'clear') {
      if (!m.flags.padOpen) T('open-pad', 'Lift the cordons and give the pad back', CORDONS[0], 1.6);
      phase = m.flags.padOpen ? 'The pad is open to ordinary passage again.' : 'Give the pad back to ordinary passage.';
    }
  } else {
    if (p === 'retire') {
      props.push(prop('cradle', 'cradle', 'Collection cradle', CRADLE, { heading: CRADLE.h, variant: m.flags.decommissioned ? 'pressed' : 'open', progress: m.values.press ?? 0 }));
      props.push(prop('control', 'saw-control', 'Cradle control post', CONTROL, { heading: S }));
      if (!m.flags.decommissioned) CORDONS.forEach((at, i) => props.push(prop(`cordon-${i}`, 'cordon', 'Pad closed', at, { heading: at.h })));
    }
    if (stage === 'recap') phase = 'Petra has everything ready for what was chosen.';
    else if (stage === 'prep' && ride) {
      if (p === 'workhorse') {
        if (!m.flags.refused && free(alden)) T('refuse', "Tell Alden no to his money", alden, 1.4);
        swapT('floor');
        if (m.text.arr === 'floor' && !m.flags.loaded3 && homeOk && free(petra)) T('load3', 'Load four crates with Petra', petra, 1.4);
        if (!m.flags.passengerWill && willing(c) && free(mirek)) T('ask-passenger', 'Ask Mirek to ride as a passenger', mirek, 1.4);
        const ready = (m.flags.refused || !present(c, 'alden')) && m.flags.loaded3;
        phase = !m.flags.refused && present(c, 'alden') ? "Tell Alden no, load her, and ask whether anybody wants a lift."
          : !m.flags.loaded3 ? (m.text.arr !== 'floor' ? 'Take the rear bench out for the load floor.' : homeOk ? 'Load her up with Petra.' : 'Bring her back to the bay to load.')
          : ready ? 'Get in and drive. Second turn.' : '';
        if (ready && !driving) hint('car-hint', "Petra's Roan", ride);
      } else if (p === 'sale') {
        if (!m.flags.partsOff && homeOk && free(petra)) T('parts-off', 'Take the personal parts off with Petra', petra, 1.4);
        phase = m.flags.partsOff ? `Drive her to ${b === 'freight' ? 'Odile at the Exchange dock' : "Hal's kerb"}.`
          : homeOk ? 'The personal parts come off before the keys go anywhere.' : 'Bring her back to the bay so Petra can take the personal parts off.';
        if (m.flags.partsOff && !driving) hint('car-hint', "Petra's Roan", ride);
      } else {
        // A waypoint never sits on a live target: the post's own target replaces the marker once Mara is there.
        if (onFoot && gap(me, CONTROL) < 20 && gap(ride, CONTROL) < 30) T('check-pad', 'Check the pad is empty', CONTROL, 1.3);
        else hint('pad-hint', 'Drive her to the Exchange pad', CONTROL);
        phase = 'Drive her to the Exchange pad, then check it is empty from the post.';
      }
    } else if (stage === 'run' && ride) {
      if (p === 'workhorse') {
        bay('dock', 'Exchange dock · complete stop', DOCK);
        if (m.flags.passenger && !m.flags.dropped) bay('kerb-1', "The tenants' door", HAL_KERB);
        const nextAt = !m.flags.docked3 ? DOCK : m.flags.passenger && !m.flags.dropped ? HAL_KERB : HOME;
        phase = !m.flags.docked3 ? 'Crates to the Exchange dock. Stop completely.' : m.flags.passenger && !m.flags.dropped ? "Drop Mirek at the tenants' door." : 'Back to the bay at the garage, and get out.';
        hint('run-hint', phase, nextAt);
        if (nextAt === HOME) props.push(prop('home-bay', 'parking-bay', 'The garage bay', HOME, { heading: HOME.h, status: 'target' }));
        pressure = `Crates: ${m.values.cargo ?? 0}${m.values.broken ? ` · ${m.values.broken} split` : ''}${m.flags.passenger && !m.flags.dropped ? ' · Mirek aboard' : ''}`;
      } else if (p === 'sale') {
        const spot = b === 'freight' ? DOCK : HAL_KERB, buyer = b ? who(c, BUYER_SLOT[b]) : undefined;
        bay('sale-bay', `${b === 'freight' ? 'Exchange dock' : "Hal's kerb"} · the buyer`, spot);
        const there = gap(ride, spot) < 4 && still(ride);
        if (there && onFoot && free(buyer)) T('handover', `Hand her over to ${b === 'freight' ? 'Odile' : 'Hal'}`, buyer, 1.6);
        phase = there ? (onFoot ? 'Hand her over: keys in their hand.' : 'Get out and hand her over.') : `Drive her to ${b === 'freight' ? 'Odile at the Exchange dock' : "Hal's kerb"}.`;
        hint('sale-hint', phase, spot);
      } else {
        bay('cradle-bay', 'The cradle · park empty, then step clear', CRADLE);
        if (!m.flags.padChecked && onFoot) T('check-pad', 'Check the pad is empty', CONTROL, 1.3);
        if (m.flags.cradled && m.flags.padChecked && !m.flags.authorized && onFoot && !onPad(me)) T('authorize', 'Authorize the decommissioning, out loud', CONTROL, 1.3);
        phase = m.flags.authorized ? (m.flags.pressWaiting ? 'The press has stopped: somebody is on the pad or in the car.' : 'The press is coming down.')
          : !m.flags.cradled ? 'Park her in the cradle, stop, and get out.' : !m.flags.padChecked ? 'Check the pad is empty from the post.' : 'Step clear of the pad and authorize it at the post.';
        const busy = padBusy(c);
        pressure = busy && !m.flags.decommissioned ? `Pad: ${busy}` : m.flags.authorized ? `Press ${Math.round((m.values.press ?? 0) * 100)}%` : undefined;
      }
    } else if (stage === 'finish') {
      if (p !== 'retire' && !m.flags.bannerDown && onFoot) T('banner', 'Take the banner down with Petra', BANNER_T, 1.6);
      phase = p === 'retire' ? 'It is done. Nobody calls it anything it is not.' : m.flags.bannerDown ? 'The banner is down.' : 'Back at the garage, the banner comes down.';
      if (p !== 'retire' && !m.flags.bannerDown && !onFoot) hint('banner-hint', phase, BANNER_T);
    }
  }
  if (!pressure && ride && m.text.history) pressure = `Condition ${Math.round(ride.health)} · ${m.text.history.split('; ').at(-1)}`;
  return { phase, progress: run.progress, props, actors, targets, pressure };
}

registerLong(ID, {
  setup, step, use, scene, policy, warning, withdraw, world,
  cast: () => CAST,
});
