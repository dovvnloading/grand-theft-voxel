import { registerLong, type LongScene, type LongViewCtx } from './registry';
import {
  alight, car, cast, chapterEnd, conclude, dead, decide, face, fate, gap, goto, note, notice, person, prop,
  rarePlayer, say, slotId, stageName, stopped, target, vehicle, walk, who, type LongCtx,
} from './kit';
import { createVehicleDamage } from '../vehicle-damage';
import { pointVehicleContact, rectangleContact, vehicleContact, vehicleRectangle, type Rectangle } from '../vehicle-footprint';
import type { RareCastView, RareDirectorHooks, RarePropView, RareRecord, RareRun, RareTarget } from '../../rare-types';
import type { GameState, Vec2, VehicleState, WorldDefinition } from '../types';

/**
 * LE08 — An Honest Accident. Two damaged cars in the Civic Hall bus bay. Moving them is useful work
 * and also erases where they stopped; later Mara rebuilds only what can be known.
 * Facts: inspected.<hatch|van|marker>, markAsked, marked.<slot>, moved.<slot>, first, bayed.<slot>, lost.<slot>,
 * gone.<slot>, recovered.<slot>, x/z/h.<slot>, vhp.<slot>, dmg.<slot>, choice (preserve|suggested|decline), formCar,
 * fixerGone, advance, maintenanceAdmitted, outline.<slot>, cone.<spot>, overlay.<orla|galen>, demo, terms
 * (public|repair|clean), consent.<orla|galen>, walkthrough, signed.<orla|galen>, sketch (carried|given),
 * delivered, padCleared, release.<slot> (given|refused), demo3.
 */
const ID = 'LE08';
type Slot = 'hatch' | 'van';
interface Pose extends Vec2 { h: number }
type Memory = { text: Record<string, string>; flags: Record<string, boolean>; values: Record<string, number> };
const P = (x: number, z: number): Vec2 => ({ x, z });
const WEST = -Math.PI / 2;
const SLOTS: readonly Slot[] = ['hatch', 'van'];
const CAST = ['rhea', 'orla', 'galen', 'fixer'] as const;
const MODEL: Record<Slot, string> = { hatch: 'aster-hatch', van: 'union-panel' };
const OWNER: Record<Slot, 'orla' | 'galen'> = { hatch: 'orla', van: 'galen' };
const CAR: Record<Slot, string> = { hatch: "Orla's hatchback", van: "Galen's van" };
const SHORT: Record<Slot, string> = { hatch: 'hatchback', van: 'van' };
// The collision as authored on admission: westbound, the van slid its last metre into the parked hatchback.
const CRASH: Record<Slot, Pose> = { hatch: { x: -180, z: -485.7, h: WEST }, van: { x: -174.95, z: -485.4, h: WEST + .12 } };
/** The intermediary's form: the hatchback out in the bay mouth, the van straight in its lane. */
const FORM: Record<Slot, Pose> = { hatch: { x: -180, z: -484.3, h: WEST }, van: { x: -175.6, z: -485.6, h: WEST } };
const BAY: Record<Slot, Pose> = { hatch: { x: -193.5, z: -485.6, h: WEST }, van: { x: -200.6, z: -485.6, h: WEST } };
/** Health, then panel wear (front, rear, left, right). Fixed on admission; a reload never rerolls it. */
const CRASH_STATE: Record<Slot, readonly number[]> = { hatch: [66, .04, .52, .22, .05], van: [71, .5, .03, .16, .06] };
const RHEA = P(-179, -489.3), ORLA = P(-171.8, -489.6), CART = P(-170.4, -489.2), GALEN = P(-174.5, -488.8);
const MARKER = P(-173.2, -487.6), BUS_BAY = P(-177, -486.5);
const FIXER_IN = P(-205, -489.2), FIXER = P(-186.5, -489.6);
// The forecourt pad holds the street scene shifted ten metres onto the paving, one to one.
const PAD_Z = -10;
const RHEA_PAD = P(-178.6, -492.3), ORLA_PAD = P(-182.6, -493.3), GALEN_PAD = P(-171.2, -492.8), FIXER_PAD = P(-187.8, -491.8);
const BOARD = P(-185, -495.6);
const CONES: Record<string, Vec2> = { glass: P(-177.6, -495.9), marker: P(-173.2, -497.6), braking: P(-169.6, -495.2) };
const LANE_Z = -482.8, STOP_LINES = [-208.5, -213.5] as const;
// Orla waits by her car off the pavement line, so Galen can walk past her to his van.
const GALEN_VAN = P(-200.6, -488.3), ORLA_CAR = P(-194, -489.7);
const DESK = P(-346, -421), RHEA_DESK = P(-346, -422.6), DESK_FRONT = P(-346, -419.7), FIXER_DESK = P(-343.2, -420.4);
const PLANTER = P(-176.6, -488.3), NOTICE_AT = P(-184.6, -488.7);
const TOTAL: Record<string, number> = { public: 260, repair: 340, clean: 520 };
const KEY: Record<string, string> = { public: 'public_account', repair: 'repair_agreement', clean: 'clean_story' };
const ADVANCE = 60, FAIR_CONDITION = 40, DEMO_PACE = 1.3;

const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const round = (n: number, k = 100): number => Math.round(n * k) / k;
const list = (names: string[]): string => !names.length ? 'nothing' : names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
const lost = (m: Memory, slot: Slot): boolean => !!m.flags[`lost.${slot}`];
const bayed = (m: Memory, slot: Slot): boolean => !!m.flags[`bayed.${slot}`];
const cleared = (m: Memory, slot: Slot): boolean => bayed(m, slot) || !!m.flags[`gone.${slot}`];
const route = (m: Memory): string => m.text.terms ?? '';
const known = (m: Memory, slot: Slot): 'marked' | 'noted' | 'unknown' =>
  m.flags[`marked.${slot}`] ? 'marked' : m.flags[`inspected.${slot}`] ? 'noted' : 'unknown';
const saved = (m: Memory, slot: Slot): Pose => m.values[`x.${slot}`] === undefined ? CRASH[slot]
  : { x: m.values[`x.${slot}`], z: m.values[`z.${slot}`], h: m.values[`h.${slot}`] ?? WEST };
const shifted = (p: Pose, dx = 0, dz = 0, dh = 0): Pose => ({ x: p.x + dx, z: p.z + PAD_Z + dz, h: p.h + dh });
const inBay = (ride: Vec2 & { heading: number }, bay: Pose, slack = 0): boolean => Math.abs(ride.x - bay.x) <= 1.4 + slack
  && Math.abs(ride.z - bay.z) <= .9 + slack && Math.abs(turn(ride.heading - bay.h)) <= .55 + slack;
const occupied = (s: GameState, ride: VehicleState): boolean => s.player.vehicleId === ride.id || s.peds.some(p => p.mode === 'riding' && p.vehicleId === ride.id);
const inEventCar = (c: { s: GameState; run: RareRun }): boolean => SLOTS.some(slot => { const ride = vehicle(c, slot); return !!ride && c.s.player.vehicleId === ride.id; });
const handled = (m: Memory, slot: Slot): boolean => lost(m, slot) || !!m.text[`release.${slot}`];

// ── Cars ─────────────────────────────────────────────────────────────────────
/** Puts the authored crash damage, or the saved condition, on an event car. */
function condition(m: Memory | undefined, slot: Slot, ride: VehicleState): void {
  const [hp, ...panels] = CRASH_STATE[slot];
  const health = Math.max(1, m?.values[`vhp.${slot}`] ?? hp);
  const stored = (m?.text[`dmg.${slot}`] ?? '').split(',').map(Number);
  const [front, rear, left, right] = stored.length === 4 && stored.every(Number.isFinite) ? stored : panels;
  ride.health = health;
  ride.damage = { ...createVehicleDamage(health), front, rear, left, right, lastHealth: health };
}
function remember(c: LongCtx, slot: Slot, ride: VehicleState): void {
  const v = c.run.values;
  v[`x.${slot}`] = round(ride.x); v[`z.${slot}`] = round(ride.z); v[`h.${slot}`] = round(ride.heading, 1000);
  if (v[`vhp.${slot}`] !== ride.health) {
    v[`vhp.${slot}`] = ride.health;
    const d = ride.damage;
    if (d) c.run.text[`dmg.${slot}`] = [d.front, d.rear, d.left, d.right].map(n => n.toFixed(2)).join(',');
  }
}
/** Re-materializes an event car where the story left it, in its own condition. A wreck is never rebuilt. */
function ensureCar(c: LongCtx, slot: Slot, fresh: boolean): VehicleState | null {
  let ride = vehicle(c, slot);
  if (lost(c.run, slot)) return ride ?? null;
  const place = saved(c.run, slot);
  if (ride && occupied(c.s, ride)) return ride.id === c.s.player.vehicleId && fresh ? null : ride;
  const disturbed = !!ride && (c.run.episode === 0 && fresh
    ? gap(ride, place) > 1 || ride.health < CRASH_STATE[slot][0] - 1
    : fresh && gap(ride, place) > 4);
  // A car somebody wandered off with between chapters is brought back to where the story left it.
  if (ride && disturbed) { c.s.vehicles = c.s.vehicles.filter(v => v !== ride); ride = undefined; }
  const rebuilt = !ride;
  if (!ride) {
    ride = car(c, slot, MODEL[slot], place, place.h);
    if (!ride) return null;
  }
  if (fresh || rebuilt) condition(c.run, slot, ride);
  return ride;
}

const seeded = new WeakMap<GameState, number>();
/**
 * Discovery: before the story is accepted, the two stopped cars stand in the bus bay. They are placed
 * out of sight, exactly as authored, or not at all. Nothing here rolls, pays or starts a chapter.
 */
function world(s: GameState, _w: WorldDefinition, h: RareDirectorHooks, record: RareRecord | undefined): void {
  if (s.protagonists.active !== 'mara' || s.rare.active || record && (record.episode > 0 || record.completed || record.long?.suspended)) return;
  // Only when the story is discovered, or about to be: an inert crash with nobody to ask is not staged.
  if (!record?.known && s.rare.cooldown > 0) return;
  const d = gap(rarePlayer(s), CRASH.hatch);
  if (d < 60 || d > 145 || s.time - (seeded.get(s) ?? -10) < 5) return;
  seeded.set(s, s.time);
  for (const slot of SLOTS) {
    const id = slotId(ID, slot);
    if (s.vehicles.some(v => v.id === id)) continue;
    const ride = h.spawnVehicle(id, MODEL[slot], CRASH[slot], CRASH[slot].h);
    if (ride && gap(ride, CRASH[slot]) < .05) condition(undefined, slot, ride);
    else if (ride) s.vehicles = s.vehicles.filter(v => v !== ride);
  }
}

/** Tracks each car's place and condition, the first move, the lay-bys and losses. */
function watchCars(c: LongCtx, dt: number): void {
  const m = c.run;
  for (const slot of SLOTS) {
    const ride = vehicle(c, slot);
    if (!ride) {
      if (!m.flags[`gone.${slot}`]) {
        m.flags[`gone.${slot}`] = true; m.flags[`lost.${slot}`] = true;
        note(c, `${CAR[slot]} is gone from the street. What it could still have shown went with it.`);
      }
      continue;
    }
    remember(c, slot, ride);
    if (ride.health <= 0 && !lost(m, slot)) {
      m.flags[`lost.${slot}`] = true;
      say(c, 'le08.shared.vehicle-loss', { urgent: true });
      note(c, `${CAR[slot]} was wrecked. Its remaining evidence is gone; what was already written down stays.`);
      if (slot === 'van' && m.flags.demoRunning) finishDemo(c, 'none');
    }
    if (m.episode === 0 && !m.flags[`moved.${slot}`] && gap(ride, CRASH[slot]) > .8) movedOff(c, slot, ride);
    const driven = c.s.player.vehicleId === ride.id;
    if (!bayed(m, slot) && !driven && stopped(ride) && inBay(ride, BAY[slot])) {
      m.flags[`bayed.${slot}`] = true;
      if (m.episode === 0) note(c, `${CAR[slot]} is in its marked lay-by.`);
    } else if (bayed(m, slot) && !m.flags[`recovered.${slot}`] && (driven || !inBay(ride, BAY[slot], .6))) m.flags[`bayed.${slot}`] = false;
    if (m.episode === 0 && lost(m, slot) && !bayed(m, slot)) recover(c, slot, ride, dt);
  }
}
function movedOff(c: LongCtx, slot: Slot, ride: VehicleState): void {
  const m = c.run, k = known(m, slot), byMara = c.s.player.vehicleId === ride.id;
  m.flags[`moved.${slot}`] = true;
  m.text.first ||= slot;
  if (byMara && k !== 'marked' && !m.flags.moveSaid) { m.flags.moveSaid = true; say(c, 'le08.v1.move'); }
  note(c, lost(m, slot) ? `The wrecked ${SHORT[slot]} was moved. Where it stopped is ${k === 'marked' ? 'still chalked on the road' : k === 'noted' ? 'only in Mara’s notes' : 'now unknown'}.`
    : k === 'marked' ? `The ${SHORT[slot]} moved. Its chalk marks still show where it stopped.`
      : k === 'noted' ? `The ${SHORT[slot]} moved. Mara noted roughly where it stood; nobody marked it.`
        : `The ${SHORT[slot]} moved before anyone marked or looked at where it stopped.${byMara ? '' : ' Nobody was driving it.'}`);
}
/**
 * A wreck that cannot drive is rolled to its lay-by by the scene worker, on skates, at walking pace:
 * only once the lay-by is clear, and only while nothing stands in the way. It never jumps.
 */
function recover(c: LongCtx, slot: Slot, ride: VehicleState, dt: number): void {
  const m = c.run, bay = BAY[slot];
  if (ride.damage?.burning) return;
  const pose = (x: number, z: number, heading: number) => ({ kind: ride.kind, modelId: ride.modelId, x, z, heading });
  if (!m.flags[`recovering.${slot}`]) {
    m.flags.bayBlocked = c.s.vehicles.some(v => v !== ride && !!vehicleContact(pose(bay.x, bay.z, bay.h), v, .3));
    if (m.flags.bayBlocked) return;
    m.flags[`recovering.${slot}`] = true;
    if (!m.flags[`moved.${slot}`]) movedOff(c, slot, ride);
    // Straight along the kerb when it is clear; out through the lane and back in when a parked car is in the way.
    m.flags[`detour.${slot}`] = [.2, .4, .6, .8].some(t => c.s.vehicles.some(v => v !== ride
      && !!vehicleContact(pose(ride.x + (bay.x - ride.x) * t, ride.z + (bay.z - ride.z) * t, ride.heading), v, .2)));
    m.values[`rx.${slot}`] = round(ride.x); m.values[`leg.${slot}`] = 0;
    say(c, 'le08.v1.recovery');
  }
  const path = m.flags[`detour.${slot}`] ? [P(m.values[`rx.${slot}`], LANE_Z), P(bay.x, LANE_Z), P(bay.x, bay.z)] : [P(bay.x, bay.z)];
  const leg = Math.min(m.values[`leg.${slot}`] ?? 0, path.length - 1), goal = path[leg], d = gap(ride, goal);
  if (d < .05) {
    if (leg < path.length - 1) { m.values[`leg.${slot}`] = leg + 1; return; }
    Object.assign(ride, { x: bay.x, z: bay.z, heading: bay.h, vx: 0, vz: 0, speed: 0 });
    m.flags[`recovering.${slot}`] = false; m.flags[`recovered.${slot}`] = true; m.flags[`bayed.${slot}`] = true; m.flags.recoveryWaiting = false;
    note(c, `The scene worker rolled the wrecked ${SHORT[slot]} into its lay-by.`);
    return;
  }
  const k = Math.min(1, .8 * dt / d), next = pose(ride.x + (goal.x - ride.x) * k, ride.z + (goal.z - ride.z) * k, ride.heading + turn(bay.h - ride.heading) * Math.min(1, dt * .5));
  const blocked = c.s.vehicles.some(v => v !== ride && !!vehicleContact(next, v, .2))
    || c.s.peds.some(p => p.health > 0 && p.mode !== 'riding' && !!pointVehicleContact(p, .45, next))
    || c.s.crowd.some(p => p.health > 0 && !!pointVehicleContact(p, .45, next))
    || !c.s.player.vehicleId && !!pointVehicleContact(c.s.player, .5, next);
  m.flags.recoveryWaiting = blocked;
  if (!blocked) Object.assign(ride, { x: next.x, z: next.z, heading: next.heading, vx: 0, vz: 0, speed: 0 });
}

// ── The walking-pace demonstration ───────────────────────────────────────────
const halt = (van: VehicleState): void => { van.vx = 0; van.vz = 0; van.speed = 0; };
const noseX = (van: VehicleState): number => van.x + Math.sin(van.heading) * vehicleRectangle(van).length / 2;
/** Nobody and nothing stands between the van's nose and a metre and a half past the line. */
function clearAhead(c: LongCtx, van: VehicleState, end: number): boolean {
  const nose = noseX(van), far = end - 1.5;
  const zone: Rectangle = { x: (nose + far) / 2, z: van.z, width: 3.2, length: Math.max(.6, nose - far), heading: WEST };
  const inside = (p: Vec2) => Math.abs(p.x - zone.x) <= zone.length / 2 + .25 && Math.abs(p.z - zone.z) <= zone.width / 2 + .25;
  if (!c.s.player.vehicleId && inside(c.s.player)) return false;
  if (c.s.peds.some(p => p.health > 0 && p.mode !== 'riding' && inside(p)) || c.s.crowd.some(p => p.health > 0 && inside(p))) return false;
  return !c.s.vehicles.some(v => v !== van && !!rectangleContact(vehicleRectangle(v), zone));
}
/** Where the van can show its brakes from: in the kerb lane, facing the way traffic runs, short of the line. */
function demoReady(c: LongCtx, line: number): string {
  const van = vehicle(c, 'van');
  if (!van || lost(c.run, 'van')) return 'gone';
  if (occupied(c.s, van)) return 'Get out of the van first. Galen drives his own demonstration.';
  const nose = noseX(van);
  if (Math.abs(van.z - BAY.van.z) > 1.2 || Math.abs(turn(van.heading - WEST)) > .6 || nose - line < 1.5 || nose - line > 16)
    return "Put Galen's van back in its lay-by first, facing the way traffic runs.";
  return '';
}
function startDemo(c: LongCtx, line: number): void {
  const m = c.run;
  m.flags.demoRunning = true; m.values.demoLine = line; m.text.demoPhase = 'board'; m.values.demoWait = 0;
  m.values.demoStart = round(noseX(vehicle(c, 'van')!));
}
function stepDemo(c: LongCtx, dt: number): void {
  const m = c.run, van = vehicle(c, 'van'), galen = who(c, 'galen');
  if (!van || van.health <= 0 || !galen || galen.health <= 0) { finishDemo(c, 'none'); return; }
  const phase = m.text.demoPhase, line = m.values.demoLine;
  if (phase === 'board') {
    if (walk(c, galen, P(van.x, van.z - 2.1), dt, 1.8, .6)) {
      galen.mode = 'riding'; galen.vehicleId = van.id; galen.moving = false;
      m.text.demoPhase = 'roll';
      say(c, m.episode === 2 ? 'le08.v3.demo' : 'le08.v2.demo');
    }
    return;
  }
  if (phase === 'roll') {
    if (m.flags.threat || c.s.wanted.phase !== 'clear') { halt(van); return; }
    // A van in poor condition pulls and runs past the line. Its actual condition decides, not the story.
    const end = van.health < FAIR_CONDITION ? line - .9 : line, nose = noseX(van);
    if (nose <= end + .02) { halt(van); van.brakeLight = true; m.text.demoPhase = 'stopped'; m.values.demoWait = 0; return; }
    m.flags.demoBlocked = !clearAhead(c, van, end);
    if (m.flags.demoBlocked) { halt(van); return; }
    const pace = Math.min(DEMO_PACE, Math.max(.35, (nose - end) * .9));
    van.heading = turn(van.heading + turn(WEST - van.heading) * Math.min(1, dt * 1.2));
    van.vx = Math.sin(van.heading) * pace; van.vz = -Math.cos(van.heading) * pace; van.brakeLight = false;
    return;
  }
  if (phase === 'stopped') {
    halt(van);
    m.values.demoWait = (m.values.demoWait ?? 0) + dt;
    if (m.values.demoWait > 1.2 && alight(c, galen, van)) finishDemo(c, van.health < FAIR_CONDITION ? 'fail' : 'pass');
  }
}
function finishDemo(c: LongCtx, result: 'pass' | 'fail' | 'none'): void {
  const m = c.run, key = m.episode === 2 ? 'demo3' : 'demo';
  const van = vehicle(c, 'van'), galen = who(c, 'galen');
  if (van) { halt(van); van.brakeLight = false; }
  if (galen?.mode === 'riding') alight(c, galen, van);
  m.flags.demoRunning = false; m.flags.demoBlocked = false; m.text.demoPhase = '';
  m.text[key] = result;
  if (result === 'pass') {
    say(c, 'le08.v2.demo-stop', { repeat: true });
    note(c, m.episode === 2 ? 'Galen stopped at the line again, with Orla watching. The repair holds.' : 'At walking pace, the repaired van stopped on the line. That shows the repair works now; it shows nothing about the crash.');
  } else if (result === 'fail') {
    say(c, 'le08.v2.demo-fail', { repeat: true });
    note(c, 'The van pulled and ran past the line. Nobody wrote down that it was fixed.');
  } else note(c, 'The demonstration could not happen. What the brakes would have shown is not known.');
  if (m.episode === 1 && stageName(c) === 'demo') goto(c, 'terms');
}

// ── People ───────────────────────────────────────────────────────────────────
/** A hurt witness is not asked to perform a statement. What they already said stands, in writing. */
function voice(c: LongCtx, slot: string, cue: string, options: { repeat?: boolean } = {}): void {
  if (fate(c, slot) === 'hurt' || dead(c, slot)) {
    if (!c.run.flags.hurtNoticed) { c.run.flags.hurtNoticed = true; say(c, 'le08.shared.hurt'); }
    return;
  }
  say(c, cue, options);
}
const able = (c: LongCtx, slot: string): boolean => { const actor = who(c, slot); return !!actor && actor.health > 0 && actor.mode !== 'riding'; };
function hold(c: LongCtx, slot: string, home: Vec2, dt: number, look: Vec2, pace = 1.6): void {
  const actor = who(c, slot);
  if (actor && actor.health > 0 && actor.mode !== 'riding' && walk(c, actor, home, dt, pace, .5)) face(actor, look);
}
/** Moves someone to where the story needs them while the player is well away from both places. */
function relocate(c: LongCtx, slot: string, to: Vec2): void {
  const actor = who(c, slot);
  if (!actor || actor.health <= 0 || actor.mode === 'riding' || gap(actor, to) < 3) return;
  const me = rarePlayer(c.s);
  if (gap(me, actor) < 45 || gap(me, to) < 30) return;
  Object.assign(actor, { x: to.x, z: to.z, previous: { x: to.x, z: to.z, heading: actor.heading }, path: [], pathIndex: 0, moving: false });
}

function observations(m: Memory): string[] {
  const out: string[] = [];
  for (const slot of SLOTS) {
    if (m.flags[`marked.${slot}`]) out.push(`chalk marks at the ${SHORT[slot]}'s wheels`);
    else if (m.flags[`inspected.${slot}`]) out.push(`Mara's notes on where the ${SHORT[slot]} stood`);
  }
  if (m.flags['inspected.marker']) out.push('the flattened street marker');
  if (m.flags.maintenanceAdmitted) out.push("Galen's admission about the soft pedal");
  if (m.text.demo === 'pass' || m.text.demo3 === 'pass') out.push('a working stop at walking pace');
  return out;
}
function unknowns(m: Memory): string[] {
  const out = ['who started it'];
  for (const slot of SLOTS) if (known(m, slot) === 'unknown') out.push(`where the ${SHORT[slot]} stopped`);
  out.push('when the street marker fell');
  if (m.text.demo !== 'pass' && m.text.demo3 !== 'pass') out.push('whether the brakes work now');
  return out;
}

function harmGate(c: LongCtx): boolean {
  const victim = CAST.find(slot => dead(c, slot));
  if (!victim) return false;
  const m = c.run;
  if (m.flags.demoRunning) finishDemo(c, 'none');
  const kept = observations(m);
  say(c, 'le08.end.account_incomplete');
  note(c, `${c.meta.cast[victim].name} died before the account was finished. Nobody else may speak for them.`);
  conclude(c, 'account_incomplete', 0, `${c.meta.cast[victim].name} died before the account was finished. Kept exactly as written: ${list(kept.length ? kept : ['the cleared lane'])}. Nobody else may speak for the dead.${m.text.sketch === 'given' ? " The intermediary's form, already handed over, still stands." : ''}`);
  return true;
}

// ── Running ──────────────────────────────────────────────────────────────────
function setup(c: LongCtx, fresh: boolean): boolean {
  const ep = c.run.episode, m = c.run;
  for (const slot of SLOTS) if (ensureCar(c, slot, fresh) === null && !lost(m, slot)) return false;
  if (ep === 0) {
    person(c, 'rhea', RHEA, 0); person(c, 'orla', ORLA, -Math.PI / 2); person(c, 'galen', GALEN, 0);
    if (!m.flags.fixerGone && !dead(c, 'fixer') && (m.flags.offerHeard || stageName(c) === 'offer')) person(c, 'fixer', m.text.choice ? FIXER_IN : FIXER, 0);
    if (fresh) note(c, 'Two damaged cars in the Civic Hall bus bay. Rhea pays $60 to clear them, once the lane is open.');
  } else if (ep === 1) {
    person(c, 'rhea', RHEA_PAD, Math.PI); person(c, 'orla', ORLA_PAD, Math.PI); person(c, 'galen', GALEN_VAN, 0);
    if (!m.flags.fixerGone) person(c, 'fixer', FIXER_PAD, Math.PI / 2);
    if (fresh) note(c, "Galen's brakes were repaired overnight. The bodywork is exactly as the crash left it.");
  } else {
    const r = route(m);
    person(c, 'rhea', m.flags.delivered ? RHEA_DESK : RHEA_PAD, Math.PI); person(c, 'orla', m.flags.walkthrough || r === 'clean' ? ORLA_CAR : ORLA_PAD, Math.PI);
    person(c, 'galen', r === 'repair' && !m.flags['signed.galen'] ? GALEN_PAD : GALEN_VAN, 0);
    if (r === 'clean') person(c, 'fixer', m.text.sketch === 'given' ? FIXER : FIXER_DESK, Math.PI);
    if (fresh) note(c, r === 'public' ? 'Agreed: a public account of what is known, filed at the claims desk.'
      : r === 'repair' ? 'Agreed: a private repair agreement, if both owners sign it.' : "Agreed: the intermediary's clean version, and Mara's sketch to go with it.");
  }
  return true;
}

function step(c: LongCtx, _input: unknown, dt: number): void {
  if (harmGate(c)) return;
  watchCars(c, dt);
  if (c.s.rare.active !== c.run) return;
  const m = c.run, ep = m.episode;
  const fixer = who(c, 'fixer');
  // Threatening the intermediary ends any tidy version that has not yet been agreed.
  if (m.flags.threat && fixer && fixer.health > 0 && !m.flags.fixerGone && gap(fixer, c.s.player) < 30
    && (ep === 0 && !m.text.choice || ep === 1 && !m.text.terms)) {
    m.flags.fixerGone = true;
    say(c, 'le08.shared.changed-terms');
    note(c, 'Mara drew a weapon. The intermediary withdrew his offer and walked off; there is no tidy version now.');
  }
  if (m.flags.threat || c.s.wanted.phase !== 'clear') {
    for (const slot of CAST) {
      const actor = who(c, slot);
      if (!actor || actor.health <= 0 || actor.mode === 'riding') continue;
      const away = gap(actor, c.s.player) || 1;
      walk(c, actor, P(actor.x + (actor.x - c.s.player.x) / away * 5, actor.z + (actor.z - c.s.player.z) / away * 5), dt, 2.6, .7);
    }
    if (m.flags.demoRunning) stepDemo(c, dt);
    return;
  }
  if (fixer && fixer.health > 0 && m.flags.fixerGone) walk(c, fixer, FIXER_IN, dt, 1.4, .8);
  if (ep === 0) stepOne(c, dt); else if (ep === 1) stepTwo(c, dt); else stepThree(c, dt);
}

function stepOne(c: LongCtx, dt: number): void {
  const m = c.run, onFoot = !c.s.player.vehicleId;
  m.values.clock = (m.values.clock ?? 0) + dt;
  hold(c, 'rhea', RHEA, dt, c.s.player); hold(c, 'orla', ORLA, dt, CRASH.hatch); hold(c, 'galen', GALEN, dt, CRASH.van);
  const anyMoved = SLOTS.some(slot => m.flags[`moved.${slot}`]);
  if (!m.flags.markAsked && m.values.clock > 2.5 && !anyMoved) { m.flags.markAsked = true; voice(c, 'orla', 'le08.v1.mark'); }
  if (stageName(c) === 'scene' && anyMoved) goto(c, 'first');
  if (stageName(c) === 'first' && onFoot && SLOTS.some(slot => m.flags[`moved.${slot}`] && cleared(m, slot))) {
    if (!m.flags.fixerGone && !dead(c, 'fixer')) person(c, 'fixer', FIXER_IN, Math.PI / 2);
    goto(c, 'offer');
  }
  const fixer = who(c, 'fixer');
  if (fixer && fixer.health > 0 && !m.flags.fixerGone) {
    if (m.text.choice) walk(c, fixer, FIXER_IN, dt, 1.4, .8);
    else if (walk(c, fixer, FIXER, dt, 1.4, .5)) {
      face(fixer, c.s.player);
      if (!m.flags.offerHeard) {
        m.flags.offerHeard = true; say(c, 'le08.v1.offer');
        note(c, 'An After-Hours intermediary offered extra if the second car "matches the form". Rhea never asked for that.');
      }
    }
  }
  if (stageName(c) === 'second' && onFoot && SLOTS.every(slot => cleared(m, slot))) goto(c, 'settle');
  m.progress = [.08, .25, .45, .65, .85][m.stage] ?? .5;
}

function stepTwo(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c);
  hold(c, 'rhea', RHEA_PAD, dt, c.s.player); hold(c, 'orla', ORLA_PAD, dt, c.s.player);
  // Galen waits by his van until it has shown its brakes; with no van to show, he joins the pad.
  if (m.flags.demoRunning) stepDemo(c, dt);
  else if (stage === 'terms' || lost(m, 'van') && stage !== 'return') hold(c, 'galen', GALEN_PAD, dt, c.s.player, 2.2);
  else hold(c, 'galen', GALEN_VAN, dt, c.s.player);
  const fixer = who(c, 'fixer');
  if (fixer && fixer.health > 0 && !m.flags.fixerGone) hold(c, 'fixer', FIXER_PAD, dt, c.s.player);
  if (stage === 'terms' && !m.flags.termsHeard) {
    const galen = who(c, 'galen');
    if ((!galen || galen.health <= 0 || galen.mode !== 'riding' && gap(galen, GALEN_PAD) < 8) && gap(c.s.player, RHEA_PAD) < 16) {
      m.flags.termsHeard = true;
      if (!lost(m, 'van') && !lost(m, 'hatch')) voice(c, 'galen', 'le08.v2.repair');
      voice(c, 'orla', 'le08.v2.orla-terms');
      if (fixer && fixer.health > 0 && !m.flags.fixerGone) say(c, 'le08.v2.clean');
      note(c, 'Three ways to end it: a public account of what is known, a private repair both owners sign, or the clean version.');
    }
  }
  m.progress = [.1, .3, .5, .65, .85][m.stage] ?? .5;
}

function stepThree(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), r = route(m);
  // Rhea keeps the outdoor claims desk while the account is delivered, then comes back to see it through.
  if (stage === 'deliver') relocate(c, 'rhea', RHEA_DESK);
  else if (stage === 'vehicles') relocate(c, 'rhea', RHEA_PAD);
  const rhea = who(c, 'rhea');
  if (rhea) hold(c, 'rhea', gap(rhea, RHEA_DESK) < 6 ? RHEA_DESK : RHEA_PAD, dt, c.s.player);
  if (r === 'clean') {
    if (m.text.sketch === 'given') relocate(c, 'fixer', FIXER);
    const fixer = who(c, 'fixer');
    if (fixer) hold(c, 'fixer', gap(fixer, FIXER_DESK) < 6 ? FIXER_DESK : FIXER, dt, c.s.player);
  }
  hold(c, 'orla', stage === 'walkthrough' && r !== 'clean' ? ORLA_PAD : ORLA_CAR, dt, c.s.player);
  if (m.flags.demoRunning) stepDemo(c, dt);
  else {
    const van = vehicle(c, 'van');
    hold(c, 'galen', r === 'repair' && stage === 'walkthrough' ? GALEN_PAD : van && !lost(m, 'van') ? P(van.x, -488.3) : GALEN_VAN, dt, c.s.player);
  }
  if (stage === 'vehicles' && !m.flags.demoRunning && routeDone(m)) finishRoute(c);
  m.progress = [.2, .5, .8][m.stage] ?? .5;
}
const routeDone = (m: Memory): boolean => {
  const r = route(m);
  if (r === 'public') return !!m.flags.padCleared && handled(m, 'van') && handled(m, 'hatch');
  if (r === 'repair') return (!!m.text.demo3 || lost(m, 'van')) && handled(m, 'van') && handled(m, 'hatch');
  return handled(m, 'van') && handled(m, 'hatch');
};
function finishRoute(c: LongCtx): void {
  const m = c.run, r = route(m), key = KEY[r];
  if (!key) return;
  if (r === 'public') voice(c, 'rhea', 'le08.end.public_account');
  else if (r === 'repair') voice(c, 'galen', 'le08.end.repair_agreement');
  else if (!dead(c, 'fixer')) say(c, 'le08.end.clean_story');
  conclude(c, key, Math.max(0, TOTAL[r] - (m.values.advance ?? 0)), closing(m));
}
function closing(m: Memory): string {
  const r = route(m), cars = (slot: Slot) => lost(m, slot) ? `${CAR[slot]} was wrecked; there was nothing to hand back`
    : m.text[`release.${slot}`] === 'refused' ? `Orla refused to take her car back under that story; it stays in the lay-by` : `${CAR[slot]} went back to ${OWNER[slot] === 'orla' ? 'Orla' : 'Galen'}`;
  const brakes = m.text.demo3 === 'pass' || m.text.demo === 'pass' ? 'the repaired brakes stopped the van at walking pace' : m.text.demo3 === 'fail' || m.text.demo === 'fail' ? 'the brakes are not right yet, and nobody wrote that they were' : 'whether the brakes work now was never shown';
  const filed = m.text.demo3 === 'pass' || m.text.demo === 'pass' ? 'the lane, the damage, and the repaired van stopping at walking pace'
    : m.text.demo3 === 'fail' || m.text.demo === 'fail' ? 'the lane, the damage, and brakes that are not right yet' : 'the lane and the damage; whether the brakes work now was never shown';
  if (r === 'public') return `A supported account is filed: ${filed}. Who started it stays marked unknown, because nobody saw. ${cars('van')}${lost(m, 'van') ? '' : ', with a maintenance obligation'}. ${cars('hatch')}.`;
  if (r === 'repair') return `Orla and Galen both signed a private repair agreement: her panel, her lost day, his brakes. ${cap(brakes)}. ${cars('hatch')}. ${cars('van')}. The dispute stays private without anyone claiming it never happened.`;
  return `The intermediary has a clean form and Mara's sketch. ${cars('van')}. ${cars('hatch')}, and her refusal is filed next to the form.`;
}
const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

// ── Choices ──────────────────────────────────────────────────────────────────
function use(c: LongCtx, id: string): void {
  const m = c.run, ep = m.episode, stage = stageName(c);
  if (id === 'calm') { m.flags.threat = false; notice(c, 'Everyone waits until the weapon is away. Then they come back to the lane.'); return; }
  if (ep === 0) useOne(c, id, stage); else if (ep === 1) useTwo(c, id, stage); else useThree(c, id, stage);
}

function useOne(c: LongCtx, id: string, stage: string): void {
  const m = c.run;
  if (id.startsWith('see-')) {
    const what = id.slice(4);
    if (m.flags[`inspected.${what}`] || what !== 'marker' && m.flags[`moved.${what}`]) return;
    m.flags[`inspected.${what}`] = true;
    say(c, `le08.v1.see-${what}`);
    note(c, what === 'marker' ? 'Observed: the street marker is flat. Reported: Galen says it was down already. Unknown: when it fell.'
      : `Observed before moving: where the ${SHORT[what as Slot]} stood, and its damage.`);
    return;
  }
  if (id === 'mark' && !m.flags.marked) {
    const unmoved = SLOTS.filter(slot => !m.flags[`moved.${slot}`] && !lost(m, slot));
    if (!unmoved.length) return;
    m.flags.marked = true;
    for (const slot of unmoved) m.flags[`marked.${slot}`] = true;
    if (unmoved.length === 2) say(c, 'le08.v1.marked');
    else notice(c, `Two chalk marks at the ${SHORT[unmoved[0]]}'s wheels. The other car had already moved; nothing marks where it stopped.`);
    note(c, `Chalk marks at the ${list(unmoved.map(slot => SHORT[slot]))}'s wheels, readable from the pavement.`);
    return;
  }
  if (['preserve', 'suggested', 'decline'].includes(id) && !m.text.choice && ['offer', 'second', 'settle'].includes(stage)) {
    if (id === 'suggested' && (m.flags.fixerGone || !able(c, 'fixer')) || able(c, 'fixer') && !m.flags.fixerGone && !m.flags.offerHeard) return;
    const second = SLOTS.find(slot => slot !== m.text.first) ?? 'hatch';
    const ok = decide(c, `choice-${id}`, () => {
      m.text.choice = id;
      if (id === 'preserve') {
        voice(c, 'rhea', 'le08.v1.preserve');
        note(c, `Rhea's notebook keeps what was seen: ${SLOTS.map(slot => `the ${SHORT[slot]} ${({ marked: 'marked in chalk', noted: 'noted roughly', unknown: 'not observed' })[known(m, slot)]}`).join('; ')}.`);
      } else if (id === 'suggested') {
        m.text.formCar = second;
        say(c, 'le08.v1.suggested');
        note(c, `Mara agreed to let the form say where the ${SHORT[second]} stood. The extra is promised, not paid.`);
      } else {
        say(c, 'le08.v1.decline');
        note(c, 'Mara declined to make any claim about how the cars got there. She only moved them.');
      }
    });
    if (ok) goto(c, SLOTS.every(slot => cleared(m, slot)) ? 'settle' : 'second');
    return;
  }
  if (id === 'settle' && stage === 'settle' && m.text.choice && SLOTS.every(slot => cleared(m, slot)) && !c.s.player.vehicleId) {
    const ok = decide(c, 'settle', () => {
      m.values.advance = ADVANCE; m.flags.advancePaid = true;
      voice(c, 'rhea', 'le08.v1.clear');
      note(c, `Lane clear. Rhea paid the $${ADVANCE} clearance advance; it counts against whatever this ends up paying.`);
    });
    if (ok) chapterEnd(c, `The bus bay is clear. ${SLOTS.map(slot => m.flags[`recovered.${slot}`] ? `The wrecked ${SHORT[slot]} was rolled into its lay-by.` : m.flags[`gone.${slot}`] ? `${CAR[slot]} is gone.` : `${CAR[slot]} is in its lay-by.`).join(' ')} Rhea paid a $${ADVANCE} clearance advance, counted against the final total.`, ADVANCE);
  }
}

function useTwo(c: LongCtx, id: string, stage: string): void {
  const m = c.run;
  if (id === 'admission' && stage === 'return') {
    m.flags.maintenanceAdmitted = true;
    voice(c, 'galen', 'le08.v2.admission');
    note(c, 'Galen: the pedal went soft last week and the van was booked in for Friday. True, and not the whole crash.');
    goto(c, 'reconstruct');
    return;
  }
  if (stage === 'reconstruct' && id.startsWith('outline-')) {
    const [, slot, quality] = id.split('-') as [string, Slot, string];
    if (!SLOTS.includes(slot) || m.text[`outline.${slot}`]) return;
    if (quality === 'observed' && known(m, slot) !== 'marked' || quality === 'approximate' && known(m, slot) !== 'noted'
      || quality === 'form' && m.text.formCar !== slot) return;
    m.text[`outline.${slot}`] = quality;
    if (quality === 'unknown') say(c, 'le08.v2.cones-unknown');
    note(c, quality === 'observed' ? `The ${SHORT[slot]} outline is chalked from the wheel marks: observed.`
      : quality === 'approximate' ? `The ${SHORT[slot]} outline is chalked from Mara's notes, and labelled approximate.`
        : quality === 'unknown' ? `The ${SHORT[slot]} outline is where Mara thinks it stood, labelled UNKNOWN in big letters.`
          : quality === 'form' ? `The ${SHORT[slot]} outline is chalked where the form says. It is labelled as the form's version.`
            : `The ${SHORT[slot]} is left blank on the pad: not observed.`);
    return;
  }
  if (stage === 'reconstruct' && id.startsWith('cone-')) {
    const spot = id.slice(5);
    if (!CONES[spot] || m.text[`cone.${spot}`] || spot === 'braking' && !m.flags.maintenanceAdmitted) return;
    const label = spot === 'glass' ? 'reported' : spot === 'braking' ? 'reported' : m.flags['inspected.marker'] ? 'observed' : 'unknown';
    m.text[`cone.${spot}`] = label;
    if (!m.flags.conesSaid) { m.flags.conesSaid = true; voice(c, 'rhea', 'le08.v2.cones'); }
    if (label === 'unknown') say(c, 'le08.v2.cones-unknown');
    return;
  }
  if (id === 'pad-done' && stage === 'reconstruct' && SLOTS.every(slot => m.text[`outline.${slot}`])) {
    const cones = Object.keys(CONES).filter(spot => m.text[`cone.${spot}`]);
    note(c, `The pad shows ${SLOTS.map(slot => `the ${SHORT[slot]} ${m.text[`outline.${slot}`] === 'blank' ? 'left blank' : m.text[`outline.${slot}`]}`).join(', ')}${cones.length ? `, and cones at ${list(cones.map(spot => ({ glass: 'where the glass stopped', marker: 'the marker', braking: 'where Galen says he braked' })[spot] ?? spot))}` : ''}.`);
    goto(c, 'accounts');
    return;
  }
  if (stage === 'accounts' && (id === 'overlay-orla' || id === 'overlay-galen')) {
    const who2 = id.slice(8);
    if (m.flags[`overlay.${who2}`]) return;
    m.flags[`overlay.${who2}`] = true;
    say(c, `le08.v2.overlay-${who2}`);
    if (m.flags['overlay.orla'] && m.flags['overlay.galen']) {
      say(c, 'le08.v2.contradiction');
      note(c, "Orla's account starts after the impact, Galen's before it. They cover different seconds; neither proves who started it.");
      if (m.text.formCar) note(c, `The form's version puts the ${SHORT[m.text.formCar as Slot]} somewhere nobody saw it. ${m.flags[`marked.${m.text.formCar}`] ? 'The chalk marks say otherwise.' : 'Nothing on the road says either way.'}`);
      if (lost(m, 'van')) { note(c, "No demonstration: Galen's van is wrecked."); goto(c, 'terms'); }
      else goto(c, 'demo');
    }
    return;
  }
  if (id === 'demo' && stage === 'demo' && !m.flags.demoRunning && able(c, 'galen')) {
    const reason = demoReady(c, STOP_LINES[0]);
    if (reason === 'gone') { finishDemo(c, 'none'); return; }
    if (reason) { notice(c, reason); return; }
    startDemo(c, STOP_LINES[0]);
    return;
  }
  if (stage === 'terms' && m.flags.termsHeard && id.startsWith('terms-')) {
    const r = id.slice(6);
    if (r === 'repair' && !repairPossible(c) || r === 'clean' && (m.flags.fixerGone || !able(c, 'fixer')) || !TOTAL[r]) return;
    const ok = decide(c, id, () => {
      m.text.terms = r;
      if (r === 'public') { voice(c, 'rhea', 'le08.v2.agree-public'); m.text['consent.orla'] = 'not asked'; }
      else if (r === 'repair') { voice(c, 'orla', 'le08.v2.agree-repair'); m.text['consent.orla'] = 'yes'; m.text['consent.galen'] = 'yes'; }
      else {
        say(c, 'le08.v2.agree-clean'); voice(c, 'orla', 'le08.v2.orla-refuses');
        m.text['consent.orla'] = 'refused'; m.text['consent.galen'] = 'yes';
      }
      note(c, r === 'public' ? 'Agreed: keep it public. Write what is known and mark what is not.'
        : r === 'repair' ? 'Orla and Galen agreed in principle: panel and lost day paid, brakes fixed, and nobody says it never happened.'
          : 'Mara took the clean version. Orla refused to put her name to it, and her refusal is kept.');
    });
    if (ok) chapterEnd(c, r === 'public' ? 'An annotated reconstruction is saved. Rhea will take a public account of what is known, and mark what is not.'
      : r === 'repair' ? 'An annotated reconstruction is saved. Orla and Galen consented to a private repair agreement, to be signed and carried out.'
        : "An annotated reconstruction is saved, and so is Orla's refusal. The intermediary wants the clean version filed, with Mara's sketch.");
  }
}
const repairPossible = (c: LongCtx): boolean => !lost(c.run, 'van') && !lost(c.run, 'hatch') && able(c, 'orla') && able(c, 'galen')
  && fate(c, 'orla') !== 'hurt' && fate(c, 'galen') !== 'hurt';

function useThree(c: LongCtx, id: string, stage: string): void {
  const m = c.run, r = route(m);
  if (stage === 'walkthrough') {
    if (id === 'walk-orla' && r === 'public') {
      m.flags.walkthrough = true;
      voice(c, 'orla', 'le08.v3.walkthrough');
      note(c, 'Orla walked the outline: where the glass stopped, she will stand on. The rest she says she does not know.');
      goto(c, 'deliver');
    } else if (id === 'ask-sign' && r === 'repair' && !m.flags.askedSign) { m.flags.askedSign = true; say(c, 'le08.v3.choice'); }
    else if ((id === 'sign-orla' || id === 'sign-galen') && r === 'repair' && m.flags.askedSign) {
      const slot = id.slice(5);
      if (m.text[`signed.${slot}`]) return;
      if (decide(c, id, () => { m.text[`signed.${slot}`] = 'yes'; note(c, `${slot === 'orla' ? 'Orla' : 'Galen'} signed the repair agreement.`); })
        && m.text['signed.orla'] && m.text['signed.galen']) { m.flags.walkthrough = true; goto(c, 'deliver'); }
    } else if (id === 'take-sketch' && r === 'clean' && !m.text.sketch) {
      m.text.sketch = 'carried';
      note(c, "Mara took her own scene sketch off the pad, for the intermediary.");
      goto(c, 'deliver');
    }
    return;
  }
  if (stage === 'deliver') {
    const rhea = able(c, 'rhea') && gap(who(c, 'rhea')!, RHEA_DESK) < 4;
    if (id === 'present' && r === 'public' && rhea) {
      if (decide(c, 'present', () => { m.flags.delivered = true; voice(c, 'rhea', 'le08.v3.record'); note(c, `Filed at the claims desk: the lane, the damage, the brakes. Not filed: ${list(unknowns(m))}.`); })) goto(c, 'vehicles');
    } else if (id === 'file' && r === 'repair' && rhea) {
      if (decide(c, 'file', () => { m.flags.delivered = true; voice(c, 'rhea', 'le08.v3.record-repair'); note(c, 'Filed as a private repair agreement. It happened, it is settled, and that is all the file says.'); })) goto(c, 'vehicles');
    } else if (id === 'give-sketch' && r === 'clean' && m.text.sketch === 'carried' && able(c, 'fixer')) {
      decide(c, 'give-sketch', () => { m.text.sketch = 'given'; say(c, 'le08.v3.sketch'); note(c, "The intermediary has Mara's sketch. It will stand behind a version nobody saw."); });
    } else if (id === 'file-clean' && r === 'clean' && m.text.sketch === 'given' && rhea) {
      if (decide(c, 'file-clean', () => { m.flags.delivered = true; voice(c, 'rhea', 'le08.v3.record-clean'); note(c, "Rhea filed the clean version as asked, and kept Mara's first notes in her drawer. Orla's refusal is filed beside it."); })) goto(c, 'vehicles');
    }
    return;
  }
  if (stage !== 'vehicles') return;
  if (id === 'stack-cones' && r === 'public' && !m.flags.padCleared) {
    m.flags.padCleared = true;
    note(c, 'The cones are stacked and the pad is clear. The chalk stays until the rain takes it.');
    return;
  }
  if (id === 'demo3' && r === 'repair' && !m.text.demo3 && !m.flags.demoRunning && able(c, 'galen')) {
    const reason = demoReady(c, STOP_LINES[1]);
    if (reason === 'gone') { finishDemo(c, 'none'); return; }
    if (reason) { notice(c, reason); return; }
    startDemo(c, STOP_LINES[1]);
    return;
  }
  if (id === 'keys-galen' && !handled(m, 'van') && able(c, 'galen')) {
    if (r === 'public' && !bayed(m, 'van')) { notice(c, "Drive Galen's van back into its lay-by first. Then it is his to take."); return; }
    if (r === 'repair' && !m.text.demo3) { notice(c, 'Galen wants Orla to watch it stop first.'); return; }
    decide(c, 'keys-galen', () => {
      m.text['release.van'] = 'given';
      voice(c, 'galen', 'le08.v3.release-galen');
      note(c, r === 'public' ? 'Galen took his van back, with a maintenance obligation in writing.' : 'Galen took his van back.');
    });
    return;
  }
  if (id === 'keys-orla' && !handled(m, 'hatch') && able(c, 'orla')) {
    decide(c, 'keys-orla', () => {
      if (r === 'clean') {
        m.text['release.hatch'] = 'refused';
        voice(c, 'orla', 'le08.v3.refuse-release');
        note(c, "Orla refused to take her car back under the clean story. It stays in the lay-by until somebody tells the truth.");
      } else {
        m.text['release.hatch'] = 'given';
        voice(c, 'orla', 'le08.v3.release-orla');
        note(c, 'Orla has her keys and her hatchback, still dented.');
      }
    });
  }
}

// ── Interruption ─────────────────────────────────────────────────────────────
function policy(c: LongCtx) {
  if (c.run.flags.threat) return 'withdraw' as const;
  // Nothing rolls against a paused menu: a moving demonstration, a wreck on skates or a car Mara is sitting in.
  if (c.run.flags.demoRunning || SLOTS.some(slot => c.run.flags[`recovering.${slot}`]) || inEventCar(c)) return 'atomic' as const;
  return 'suspend' as const;
}
function warning(c: LongCtx): string {
  const m = c.run, paid = m.values.advance ? ` The $${m.values.advance} advance stays yours.` : ' Nothing has been paid yet.';
  return `If you leave, the cars stay where they were safely cleared and Rhea writes down what is still unknown. This story closes.${paid}${m.text.sketch === 'given' ? " The intermediary keeps the sketch you gave him." : ''}`;
}
function withdraw(c: LongCtx): void {
  const m = c.run;
  if (m.flags.demoRunning) finishDemo(c, 'none');
  const unmoved = m.episode === 0 ? SLOTS.filter(slot => !m.flags[`moved.${slot}`] && !lost(m, slot)) : [];
  if (alive(c, 'rhea')) say(c, 'le08.end.left_unknown');
  conclude(c, 'left_unknown', 0, `Mara stopped. ${unmoved.length ? `The ${list(unmoved.map(slot => SHORT[slot]))} ${unmoved.length > 1 ? 'are' : 'is'} still in the bus bay, for the scene worker to clear; the rest stay where they were safely left.` : 'The cars stay where they were safely left.'} Rhea's notebook lists what is still unknown: ${list(unknowns(m))}.`);
}
const alive = (c: LongCtx, slot: string): boolean => !dead(c, slot) && fate(c, slot) !== 'hurt';

// ── Presentation ─────────────────────────────────────────────────────────────
const OUTLINE_LABEL: Record<string, string> = {
  observed: 'OBSERVED · chalked from the wheel marks', approximate: "APPROXIMATE · from Mara's notes", unknown: 'UNKNOWN · nobody marked it',
  form: "THE FORM'S VERSION · nobody saw it there",
};
const CONE_LABEL: Record<string, string> = { glass: 'where the glass stopped', marker: 'the street marker', braking: 'where Galen says he braked' };
const CONE_STATUS: Record<string, string> = { observed: 'OBSERVED', reported: 'REPORTED', unknown: 'UNKNOWN' };
function outlinePose(m: Memory, slot: Slot): Pose {
  const q = m.text[`outline.${slot}`];
  // Only the observed outline matches the street; the others say how far from it they might be.
  return q === 'form' ? shifted(FORM[slot]) : q === 'approximate' ? shifted(CRASH[slot], .45, .3, .07) : q === 'unknown' ? shifted(CRASH[slot], -.9, .55, -.1) : shifted(CRASH[slot]);
}

function scene(v: LongViewCtx): LongScene {
  const run = v.run, record = v.record, m: Memory = run ?? record ?? { text: {}, flags: {}, values: {} }, ep = v.episode;
  const props: RarePropView[] = [], actors: RareCastView[] = [], targets: RareTarget[] = [];
  const completed = !run && !!record?.completed, ending = completed ? record?.long?.terminal || record?.long?.ending || '' : '';
  const started = !!run || (record?.episode ?? 0) > 0 || completed;
  const pressure = !!run && !v.paused && (run.flags.threat || v.s.wanted.phase !== 'clear');
  const r = route(m);
  props.push(prop('busbay', 'bus-bay', 'Civic Hall bus bay', BUS_BAY, { heading: 0 }));
  const upright = ending === 'public_account';
  props.push(prop('marker', 'street-marker', upright ? 'Street marker · back upright' : m.flags['inspected.marker'] ? 'Street marker · OBSERVED flat · when it fell: UNKNOWN' : 'A street marker, flat on the kerb',
    MARKER, { heading: 0, variant: upright ? 'upright' : 'flat' }));
  for (const slot of SLOTS) props.push(prop(`bay-${slot}`, 'lay-by', `Lay-by · ${CAR[slot]}`, BAY[slot], { heading: 0, variant: slot }));
  for (const slot of SLOTS) if (m.flags[`marked.${slot}`])
    props.push(prop(`marks-${slot}`, 'wheel-marks', `Chalk marks · where the ${SHORT[slot]} stopped`, CRASH[slot], { heading: CRASH[slot].h, variant: `${slot}${completed ? '-faint' : ''}` }));
  const turnedAway = ending === 'clean_story';
  props.push(prop('cart', 'cleaning-cart', "Orla's cleaning cart", CART, { heading: turnedAway ? Math.PI / 2 : WEST }));

  if (completed) {
    if (ending === 'public_account' || ending === 'repair_agreement') props.push(prop('planter', 'bumper-planter', 'A split bumper, planted up', PLANTER, { heading: 0 }));
    const card: Record<string, [string, string]> = {
      public_account: ['public', 'Claims notice · lane, damage, brakes. Who started it: UNKNOWN'],
      clean_story: ['polished', "Notice · 'Single-vehicle fault, fully resolved.'"],
      account_incomplete: ['incomplete', 'Claims file · INCOMPLETE'], left_unknown: ['unknown', 'Claims card · what is still unknown'],
    };
    if (card[ending]) props.push(prop('notice', 'claims-notice', card[ending][1], NOTICE_AT, { heading: Math.PI, variant: card[ending][0] }));
    if (ending === 'public_account' || ending === 'repair_agreement') { const orla = cast(v, 'orla', P(PLANTER.x + .9, PLANTER.z - .4), { heading: WEST, pose: 'working' }); if (orla) actors.push(orla); }
    else if (ending === 'clean_story') { const orla = cast(v, 'orla', P(CART.x + .8, CART.z), { heading: Math.PI / 2 }); if (orla) actors.push(orla); }
    if (ending === 'clean_story' && m.text['release.hatch'] === 'refused') props.push(prop('keys', 'claims-notice', "Orla's car · held until somebody tells the truth", P(BAY.hatch.x, -487.6), { heading: Math.PI, variant: 'tag' }));
    return { phase: v.meta.outcomes[ending]?.title ?? v.def.title, progress: 1, props, actors, targets };
  }
  if (!started) {
    const view = (slot: string, p: Vec2, extra: Partial<RareCastView> = {}) => { const a = cast(v, slot, p, extra); if (a) actors.push(a); };
    view('galen', GALEN, { heading: Math.PI / 2, pose: 'working' }); view('orla', ORLA, { heading: WEST }); view('rhea', RHEA, { heading: 0 });
    return { phase: v.paused ? 'Paused' : v.chapter.invitation, progress: 0, props, actors, targets };
  }

  // Chapter two onward: the forecourt pad, the account board and the closed kerb lane.
  if (ep >= 1) {
    for (const slot of SLOTS) {
      const q = m.text[`outline.${slot}`];
      if (!q) continue;
      if (q === 'blank') { props.push(prop(`outline-${slot}`, 'claim-cone', `${CAR[slot]} · NOT OBSERVED`, shifted(CRASH[slot]), { variant: 'card' })); continue; }
      const p = outlinePose(m, slot);
      props.push(prop(`outline-${slot}`, 'chalk-car', `${CAR[slot]} outline · ${OUTLINE_LABEL[q]}`, p, { heading: p.h, variant: `${slot}-${q}` }));
    }
    if (!m.flags.padCleared) for (const spot of Object.keys(CONES)) {
      const q = m.text[`cone.${spot}`];
      if (q) props.push(prop(`cone-${spot}`, 'claim-cone', `Cone · ${CONE_LABEL[spot]} · ${CONE_STATUS[q]}`, CONES[spot], { variant: q }));
    }
    if (m.flags.padCleared) props.push(prop('cone-stack', 'claim-cone', 'Stacked cones', P(BOARD.x + .2, BOARD.z + 1.4), { variant: 'stack' }));
    const overlays = m.flags['overlay.orla'] && m.flags['overlay.galen'] ? 'both' : m.flags['overlay.orla'] ? 'orla' : m.flags['overlay.galen'] ? 'galen' : 'none';
    props.push(prop('board', 'account-board', 'Account board · observed, reported, unknown', BOARD, { heading: Math.PI / 2, variant: overlays }));
    props.push(prop('line-1', 'stop-line', 'Stop line · walking pace', P(STOP_LINES[0], BAY.van.z), { heading: 0 }));
    if (ep === 2 && r === 'repair') props.push(prop('line-2', 'stop-line', 'Stop line · with Orla watching', P(STOP_LINES[1], BAY.van.z), { heading: 0 }));
    for (const [i, p] of [P(-204.2, -483.9), P(-210.6, -483.9), P(-217, -485.6)].entries()) props.push(prop(`lane-cone-${i}`, 'cone', 'Closed kerb lane', p));
  }
  if (ep === 2) {
    props.push(prop('desk', 'claims-desk', 'Outdoor claims desk', DESK, { heading: Math.PI }));
    if (r === 'clean') {
      const sketch = m.text.sketch, me = v.s.player;
      const fixer = run ? who({ s: v.s, run }, 'fixer') : undefined;
      const at = !sketch || v.paused && sketch === 'carried' ? { x: BOARD.x + .35, z: BOARD.z, y: 1.1 }
        : sketch === 'carried' ? { x: me.x + Math.sin(me.heading) * .4, z: me.z - Math.cos(me.heading) * .4, y: .95 }
          : fixer && fixer.health > 0 ? { x: fixer.x + Math.sin(fixer.heading) * .35, z: fixer.z - Math.cos(fixer.heading) * .35, y: .95 } : null;
      if (at) props.push(prop('sketch', 'scene-sketch', "Mara's scene sketch", at, { y: at.y, heading: sketch === 'carried' && !v.paused ? me.heading : Math.PI / 2 }));
    }
  }
  if (!run) return { phase: v.paused ? 'Paused' : v.chapter.invitation, progress: (record?.episode ?? 0) / 3, props, actors, targets };

  for (const slot of CAST) { const actor = who({ s: v.s, run }, slot); if (actor) { const view = cast(v, slot, actor); if (view) actors.push(view); } }
  const c = { ...v, run } as unknown as LongCtx, stage = v.chapter.stages[run.stage] ?? '';
  const T = (id: string, label: string, p: Vec2, radius = 1.1) => targets.push(target(id, label, p, radius));
  const near = (slot: string): Vec2 | undefined => { const actor = who(c, slot); return actor && actor.health > 0 && actor.mode !== 'riding' ? actor : undefined; };
  if (pressure) {
    const rhea = near('rhea');
    if (run.flags.threat && rhea) T('calm', 'Put the weapon away', rhea, 1.6);
    return { phase: run.flags.threat ? 'A weapon is out. Everyone has stepped back from the lane.' : 'Police are coming through. Everyone is off the pad until they pass.',
      progress: run.progress, props, actors, targets, pressure: run.flags.threat ? 'Holster, then talk to Rhea.' : 'Lose the pursuit, then come back.' };
  }
  let phase = v.chapter.directions, hint: string | undefined;
  const choices = () => {
    const rhea = near('rhea'), fixer = !run.flags.fixerGone ? near('fixer') : undefined;
    // The choice is made knowingly: not before the intermediary has said what he wants.
    if (run.text.choice || fixer && !run.flags.offerHeard) return;
    if (rhea) T('preserve', 'Keep the notebook to what was actually seen', rhea, 1.1);
    if (fixer && run.flags.offerHeard) T('suggested', 'Let the form say where the second car stood · extra later', fixer, 1.1);
    if (rhea) T('decline', 'Make no claim about how they got there', P(rhea.x + 1.4, rhea.z), .9);
  };
  if (ep === 0) {
    const unmoved = SLOTS.filter(slot => !run.flags[`moved.${slot}`] && !lost(run, slot));
    if (!run.flags['inspected.marker']) T('see-marker', 'Look at the street marker · optional', P(MARKER.x, MARKER.z - .7), .8);
    if (unmoved.includes('van') && !run.flags['inspected.van']) T('see-van', "Look at the van's damage and where it stopped · optional", P(-176.6, -487.65), .75);
    if (unmoved.includes('hatch') && !run.flags['inspected.hatch']) T('see-hatch', "Look at the hatchback's damage and where it stands · optional", P(-178.4, -487.65), .75);
    const orla = near('orla');
    if (orla && run.flags.markAsked && !run.flags.marked && unmoved.length) T('mark', unmoved.length === 2 ? 'Chalk the wheel marks Orla asked for' : `Chalk the ${SHORT[unmoved[0]]}'s wheel marks`, orla, 1.1);
    const waiting = SLOTS.filter(slot => !cleared(run, slot));
    if (stage === 'scene') phase = 'Look first if you want to. Then drive each car into its marked lay-by, west along the kerb, facing the way traffic runs.';
    else if (stage === 'first') phase = 'Put the car in its marked lay-by and step out.';
    else if (stage === 'offer') { choices(); phase = run.flags.offerHeard || run.flags.fixerGone ? 'Decide what the notebook says about where the cars stood.' : 'Someone in a good suit is walking up the pavement.'; }
    else if (stage === 'second') phase = `Clear the ${list(waiting.map(slot => SHORT[slot]))} into ${waiting.length > 1 ? 'their lay-bys' : 'its lay-by'}.`;
    else if (stage === 'settle') { const rhea = near('rhea'); if (rhea && !c.s.player.vehicleId) T('settle', 'Tell Rhea the lane is open', rhea, 1.2); phase = 'Both cars are in their lay-bys. Tell Rhea.'; }
    if (['second', 'settle'].includes(stage) && !run.text.choice) choices();
    if (SLOTS.some(slot => run.flags[`recovering.${slot}`])) hint = run.flags.recoveryWaiting ? 'The scene worker waits for the way to clear.' : 'The scene worker is rolling the wreck in on skates.';
    else if (run.flags.bayBlocked && SLOTS.some(slot => lost(run, slot) && !bayed(run, slot))) hint = 'Clear the lay-by so the scene worker can roll the wreck in.';
    else if (SLOTS.some(slot => run.flags[`moved.${slot}`] && !cleared(run, slot)) && !c.s.player.vehicleId) hint = 'A lay-by counts once the car is stopped inside the lines, facing west, with nobody in it.';
  } else if (ep === 1) {
    const galen = near('galen');
    if (stage === 'return') { if (galen) T('admission', 'Ask Galen what he knew about the van', galen, 1.2); phase = 'Orla has corrected herself. Hear Galen out, by his van.'; }
    else if (stage === 'reconstruct') {
      for (const slot of SLOTS) {
        if (run.text[`outline.${slot}`]) continue;
        const base = shifted(CRASH[slot]), k = known(run, slot), row = base.z + 1.6, name = SHORT[slot];
        if (k === 'marked') T(`outline-${slot}-observed`, `Chalk the ${name} outline from the wheel marks`, P(base.x, row), .7);
        else if (k === 'noted') T(`outline-${slot}-approximate`, `Chalk the ${name} outline from your notes · approximate`, P(base.x, row), .7);
        else T(`outline-${slot}-unknown`, `Chalk the ${name} where you think it stood · labelled unknown`, P(base.x, row), .7);
        T(`outline-${slot}-blank`, `Leave the ${name} blank · not observed`, P(base.x + 1.6, row), .7);
        if (run.text.formCar === slot) T(`outline-${slot}-form`, `Chalk the ${name} where the form says`, P(base.x - 1.6, row), .7);
      }
      for (const spot of Object.keys(CONES)) if (!run.text[`cone.${spot}`] && (spot !== 'braking' || run.flags.maintenanceAdmitted))
        T(`cone-${spot}`, `Set a cone · ${CONE_LABEL[spot]} · ${spot === 'marker' && !run.flags['inspected.marker'] ? 'unknown' : spot === 'marker' ? 'observed' : 'reported'}`, CONES[spot], .8);
      const rhea = near('rhea');
      if (rhea && SLOTS.every(slot => run.text[`outline.${slot}`])) T('pad-done', 'Tell Rhea the pad shows only what is known', rhea, 1.1);
      phase = 'Chalk each car from what was actually recorded, or leave it blank. Cones only where somebody knows something.';
    } else if (stage === 'accounts') {
      if (!run.flags['overlay.orla']) T('overlay-orla', "Pin Orla's account over the pad", P(BOARD.x + .9, BOARD.z - .7), .8);
      if (!run.flags['overlay.galen']) T('overlay-galen', "Pin Galen's account over the pad", P(BOARD.x + .9, BOARD.z + .7), .8);
      phase = 'Lay each account over the reconstruction, one at a time.';
    } else if (stage === 'demo') {
      if (galen && !run.flags.demoRunning) T('demo', 'Ask Galen to show the brakes · stand clear of the kerb lane', galen, 1.2);
      phase = run.flags.demoRunning ? 'Walking pace, in the closed kerb lane, to the stop line.' : 'Galen will show whether the repair works. Only that.';
      if (run.flags.demoBlocked) hint = 'Galen waits. Somebody or something is in front of the van.';
    } else if (stage === 'terms') {
      if (run.flags.termsHeard) {
        const rhea = near('rhea'), orla = near('orla'), fixer = !run.flags.fixerGone ? near('fixer') : undefined;
        if (rhea) T('terms-public', 'Keep it public: what is known, and what is not · $260 in all', rhea, 1.1);
        if (orla && repairPossible(c)) T('terms-repair', 'Broker a private repair agreement · both must sign · $340 in all', orla, 1.1);
        if (fixer) T('terms-clean', 'Take the clean version · $520 in all', fixer, 1.1);
        phase = 'Choose how this ends, knowing what each version says.';
        hint = repairPossible(c) ? undefined : 'A private repair needs both owners, both cars, and both of them able to sign.';
      } else phase = 'Everyone is coming back to the pad.';
    }
  } else {
    const rhea = near('rhea'), orla = near('orla'), galen = near('galen'), fixer = near('fixer');
    const atDesk = !!rhea && gap(rhea, RHEA_DESK) < 4;
    if (stage === 'walkthrough') {
      if (r === 'public') { if (orla) T('walk-orla', 'Walk the outline with Orla', orla, 1.2); phase = 'Walk the pad with Orla. She will stand on what she saw, and nothing more.'; }
      else if (r === 'repair') {
        if (!run.flags.askedSign && orla) T('ask-sign', 'Ask both of them to sign', orla, 1.2);
        if (run.flags.askedSign) { if (orla && !run.text['signed.orla']) T('sign-orla', 'Orla signs', orla, 1.1); if (galen && !run.text['signed.galen']) T('sign-galen', 'Galen signs', galen, 1.1); }
        phase = 'Both owners sign, or it is not private. It is just quiet.';
      } else { if (!run.text.sketch) T('take-sketch', 'Take your scene sketch off the board', P(BOARD.x + .9, BOARD.z), .9); phase = 'The intermediary wants your sketch. Orla will not walk the pad for this version.'; }
    } else if (stage === 'deliver') {
      if (r === 'public' && atDesk) T('present', 'Present only the supported facts', DESK_FRONT, 1.3);
      else if (r === 'repair' && atDesk) T('file', 'File the signed agreement', DESK_FRONT, 1.3);
      else if (r === 'clean') {
        if (run.text.sketch === 'carried' && fixer) T('give-sketch', 'Give the intermediary your sketch', fixer, 1.2);
        if (run.text.sketch === 'given' && atDesk) T('file-clean', 'Let Rhea file the clean form', DESK_FRONT, 1.3);
      }
      phase = 'Take it to the outdoor claims desk at the dispatch archive, west along the avenue.';
    } else if (stage === 'vehicles') {
      if (r === 'public' && !run.flags.padCleared) T('stack-cones', 'Stack the cones off the pad', P(BOARD.x + .9, BOARD.z + 1.4), .9);
      if (r === 'repair' && !run.text.demo3 && galen && !run.flags.demoRunning && !lost(run, 'van')) T('demo3', 'Ask Galen to show Orla the brakes', galen, 1.2);
      if (galen && !handled(run, 'van') && (r !== 'repair' || run.text.demo3)) T('keys-galen', 'Hand Galen his keys', galen, 1.2);
      if (orla && !handled(run, 'hatch')) T('keys-orla', r === 'clean' ? 'Offer Orla her keys' : 'Hand Orla her keys', orla, 1.2);
      phase = r === 'public' ? "Clear the pad, put Galen's van back in its lay-by for him, and hand back the keys."
        : r === 'repair' ? 'Let Orla watch the van stop, then hand both cars back.' : 'Hand back what each owner will take.';
      if (r === 'public' && !bayed(run, 'van') && !lost(run, 'van')) hint = "Galen's van is still out on the stop line. Drive it back into its lay-by.";
      if (run.flags.demoBlocked) hint = 'Galen waits. Somebody or something is in front of the van.';
    }
  }
  return { phase, progress: run.progress, props, actors, targets, pressure: hint };
}

registerLong(ID, {
  setup, step, use, scene, policy, warning, withdraw, world,
  cast: () => CAST,
});
