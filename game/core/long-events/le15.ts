import { registerLong, type LongPolicy, type LongScene, type LongViewCtx } from './registry';
import {
  alight, car, cast, chapterEnd, conclude, dead, decide, face, fate, gap, goto, note, notice, onFoot, parkedAt, person,
  playerCar, prop, rarePlayer, say, slotId, stageName, stopped, target, vehicle, walk, wear, who, type LongCtx,
} from './kit';
import type { RareCastView, RarePropView, RareRecord, RareRun, RareTarget } from '../../rare-types';
import type { GameState, NpcState, Vec2, VehicleState } from '../types';

/**
 * LE15 — The Orchard on the Back of a Truck. Kian, three boxed nursery trees at Wren Orchard: the brace tree (a mended
 * branch), the graft tree (Dev's own graft, sold separately and properly) and the frame tree (trained on Dev's chestnut
 * frame, jointly his, released in Marta's hand alone).
 * Facts (text): at.<tree> row | bed:0-2 (front to tail) | temp:b0-2 | temp:p0-1 | dest:o0-2 | dest:d0-1 | lost,
 * face.<tree> cab|tail, custody row|objection|full, consent unknown|objection|signed|released, plan retain|shared|whole,
 * settled, work, worker, carry. Flags: inspect.<tree>, papers, odileGone, tagsRead, set, turned, bend, reloaded, read.*,
 * planPicked, inspected, demoed, contribution, brace.open, in.<clearance>, lost.flat, sub.flat, devLocked.
 * Values: dmg.<tree> (branches lost, 0-3), cond.box.<tree>, truckHp, workT, subs.
 */
const ID = 'LE15';
type Memory = { text: Record<string, string>; flags: Record<string, boolean>; values: Record<string, number> };
type Tree = 'frame' | 'graft' | 'brace';
type Plan = 'retain' | 'shared' | 'whole';
type Ending = 'grove_retained' | 'shared_roots' | 'whole_sale' | 'partial_grove';
const TREES: readonly Tree[] = ['frame', 'graft', 'brace'];
const CAST = ['marta', 'dev', 'odile', 'pip'] as const;
const FULL: Record<string, string> = { marta: 'Marta Quill', dev: 'Dev Ravel', odile: 'Odile Senn', pip: 'Pip Arden' };
const NAME: Record<Tree, string> = { frame: 'the frame tree', graft: 'the graft tree', brace: 'the brace tree' };
const P = (x: number, z: number): Vec2 => ({ x, z });
const toward = (from: Vec2, to: Vec2): number => Math.atan2(to.x - from.x, from.z - to.z);
/** A tree's canopy leans along its local -x; this is the prop heading that points that lean along `dir`. */
const leanAlong = (dir: Vec2): number => Math.atan2(-dir.z, -dir.x);
const unit = (from: Vec2, to: Vec2): Vec2 => { const d = gap(from, to) || 1; return P((to.x - from.x) / d, (to.z - from.z) / d); };
const W = -Math.PI / 2;
const CONTRIBUTION = 80;
const CAREFUL = 6.2;   // m/s under a low place: walking pace for a truck with trees on

// ── Wren Orchard ─────────────────────────────────────────────────────────────
// The yard is the lot at 916,-614. The orchard's own box van stands at 916,-614 and its tractor at 929,-615; the press
// barn closes the far side. The row of boxed trees stands along the lane side of the lot, the flatbed noses out toward
// the lane end at 904,-612.
const YARD = P(912, -618);
const ROW: Record<Tree, Vec2> = { frame: P(922, -607.4), graft: P(926, -607.4), brace: P(930, -607.4) };
const ROW_HEADING = leanAlong(P(0, -1));
const TRUCK_BAY = P(915.5, -609.2);
const BAY_POSE = { x: TRUCK_BAY.x, z: TRUCK_BAY.z, heading: W };
const BED_Z = [-.2, 1.05, 2.3] as const, BED_Y = 1.17;
const MARTA_ROW = P(924, -610.6), MARTA_DESK = P(920.6, -614.4), DEV_SPOT = P(919.6, -606.2), PIP_REST = P(919.4, -612.6);
const ODILE_DESK = P(923.6, -616.4), DESK = P(922, -615), LANE_OUT = P(903.6, -597);
const PLAN_AT = P(907.4, -616.4);
const PLAN_SPOTS: Record<string, Vec2> = { marta: P(909.6, -615.1), dev: P(909.8, -617.7), odile: P(910.4, -616.4) };
const TEMP_B = [P(921.8, -611.4), P(924, -611.4), P(926.2, -611.4)], TEMP_P = [P(928.4, -611.4), P(930.6, -611.4)];
// Orchard Lane's two low places, the Salt Lane corner where the trial turns, and the lane bend for chapter two's turn.
const CLEARS: readonly Vec2[] = [P(902.4, -596.5), P(913.2, -561.2)];
const CLEAR_NAME = ['the gate oak', 'the phone wire'];
const TRIAL_TURN = P(925, -541), TURN_POINT = P(902.6, -600);
interface Destination {
  key: 'o' | 'd'; name: string; stop: Vec2; heading: number; tight: Vec2; slots: readonly Vec2[]; cue: string; seat?: Vec2;
  /** Odile's place, and where the others stand: beyond the pads, clear of the flank Pip unloads from. */
  wait: Vec2; gather: Record<'marta' | 'dev' | 'pip', Vec2>;
}
const DEST: Record<'odile' | 'display', Destination> = {
  // The end of Kiln Lane; the garden lies on the flatbed's right as it pulls up.
  odile: { key: 'o', name: "Odile Senn's garden at Kiln Bank", stop: P(818.6, -683.2), heading: -.49, tight: P(792, -578),
    slots: [P(824.4, -683.3), P(823.2, -685.6), P(822, -687.9)], cue: 'le15.v3.drive-odile',
    wait: P(826.3, -682.3), gather: { marta: P(826.1, -684.3), dev: P(825.3, -686.2), pip: P(824.9, -680.3) } },
  // Beside the Garden track below East Allotments; the bed lies on the flatbed's left, a seat between the two trees.
  display: { key: 'd', name: 'the public bed by East Allotments', stop: P(1571, -156), heading: .49, tight: P(1445, -265),
    slots: [P(1564.7, -156.9), P(1566.7, -160.7)], cue: 'le15.v3.drive-display', seat: P(1565.7, -158.8),
    wait: P(1563.2, -155), gather: { marta: P(1562.8, -157.4), dev: P(1564, -160.4), pip: P(1569.2, -159) } },
};

// ── Facts ────────────────────────────────────────────────────────────────────
const where = (m: Memory, t: Tree): string => m.text[`at.${t}`] ?? 'row';
const bedIndex = (m: Memory, t: Tree): number => where(m, t).startsWith('bed:') ? Number(where(m, t).slice(4)) : -1;
const onBed = (m: Memory): Tree[] => TREES.filter(t => bedIndex(m, t) >= 0).sort((a, b) => bedIndex(m, a) - bedIndex(m, b));
const lost = (m: Memory, t: Tree): boolean => where(m, t) === 'lost';
const viable = (m: Memory): Tree[] => TREES.filter(t => !lost(m, t));
const planOf = (m: Memory): Plan => (m.text.plan as Plan) || 'retain';
/** What each plan sends away from the nursery, in the order the boxes come off. */
function going(m: Memory, plan = planOf(m)): Tree[] {
  return plan === 'retain' ? ['graft'] : plan === 'shared' ? ['frame', 'graft'] : ['frame', 'graft', 'brace'];
}
const destOf = (m: Memory, plan = planOf(m)): Destination => plan === 'shared' ? DEST.display : DEST.odile;
const dmg = (m: Memory, t: Tree): number => m.values[`dmg.${t}`] ?? 0;
/** The brace and graft trees are both on the flatbed (or lost), ready for the trial. */
const firstTwo = (m: Memory): boolean => onBed(m).length > 0 && (['brace', 'graft'] as const).every(t => lost(m, t) || bedIndex(m, t) >= 0);
const nextBed = (m: Memory): number => [0, 1, 2].find(i => !TREES.some(t => bedIndex(m, t) === i)) ?? -1;
type Live = { s: GameState; run: RareRun; record?: RareRecord };
const present = (c: Live, slot: string): boolean => { const a = who(c, slot); return !!a && a.health > 0 && fate(c, slot) !== 'hurt'; };
const flat = (c: { s: GameState; run: RareRun }): VehicleState | undefined => vehicle(c, 'flat');
/** A point in a vehicle's own frame (+x its right flank, +z towards the tail). */
const onCar = (v: { x: number; z: number; heading: number }, lx: number, lz: number): Vec2 => ({
  x: v.x + lx * Math.cos(v.heading) - lz * Math.sin(v.heading), z: v.z + lx * Math.sin(v.heading) + lz * Math.cos(v.heading),
});
const ramp = (v: { x: number; z: number; heading: number }): Vec2 => onCar(v, 0, 4.3);
/** Where a box comes off at a destination: beside the bed on whichever flank faces the pad, never down the tail into the road. */
function unloadAt(v: { x: number; z: number; heading: number }, d: Destination): Vec2 {
  const mid = d.slots[Math.floor(d.slots.length / 2)], a = onCar(v, 2.4, 2.3), b = onCar(v, -2.4, 2.3);
  return gap(a, mid) <= gap(b, mid) ? a : b;
}
function list(items: string[]): string {
  return items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
const cap = (t: string): string => t[0].toUpperCase() + t.slice(1);

// ── People and things ────────────────────────────────────────────────────────
function stand(c: LongCtx, slot: string, p: Vec2, look: Vec2, dt: number, pace = 1.5): boolean {
  const a = who(c, slot);
  if (!a || a.health <= 0 || a.mode === 'riding') return false;
  if (gap(a, p) <= .55) { a.moving = false; face(a, look); return true; }
  walk(c, a, p, dt, pace, .45);
  return false;
}
function place(v: VehicleState, p: Vec2, heading: number): void {
  Object.assign(v, { x: p.x, z: p.z, heading, speed: 0, vx: 0, vz: 0 });
  if (v.previous) Object.assign(v.previous, { x: p.x, z: p.z, heading });
}
function scatter(c: LongCtx, dt: number): void {
  for (const slot of CAST) {
    const a = who(c, slot);
    if (!a || a.health <= 0 || a.mode === 'riding') continue;
    const away = gap(a, c.s.player) || 1;
    walk(c, a, P(a.x + (a.x - c.s.player.x) / away * 5, a.z + (a.z - c.s.player.z) / away * 5), dt, 2.4, .7);
  }
}
const busy = (m: Memory, id?: string): boolean => id ? m.text.work === id : !!m.text.work;
/** Pip does the box work; when Pip can't, it falls to Kian. */
function begin(c: LongCtx, id: string, carry = ''): void {
  const m = c.run, v = flat(c), pip = who(c, 'pip');
  // Pip only takes the job if he is actually here: a hand left behind at the yard does not walk across the county.
  const here = !!pip && pip.mode !== 'riding' && gap(pip, ramp(v ?? BAY_POSE)) < 30;
  m.text.work = id; m.text.worker = present(c, 'pip') && here ? 'pip' : 'kian'; m.values.workT = 0;
  if (carry) m.text.carry = carry; else delete m.text.carry;
}
/** Timed handwork at a spot; Kian's own work counts only while he stays beside it. The clock is a saved fact. */
function labour(c: LongCtx, spot: Vec2, look: Vec2, seconds: number, dt: number): boolean {
  const m = c.run, slot = m.text.worker ?? 'kian';
  if (slot !== 'kian' && !present(c, slot)) m.text.worker = 'kian';
  if ((m.text.worker ?? 'kian') === 'kian') { if (gap(rarePlayer(c.s), spot) > 3.4 || !onFoot(c)) return false; }
  else if (!stand(c, slot, spot, look, dt)) return false;
  m.values.workT = Math.round(((m.values.workT ?? 0) + dt) * 1000) / 1000;
  if (m.values.workT < seconds) return false;
  delete m.text.work; delete m.text.worker; delete m.values.workT;
  return true;
}
/** Everyone off the bed and clear of the straps. */
function clearOfLoad(c: LongCtx, v: VehicleState): boolean {
  const centre = onCar(v, 0, 1.05);
  return CAST.every(slot => { const a = who(c, slot); return !a || a.health <= 0 || a.mode === 'riding' || gap(a, centre) > 2.6; });
}
/** Marta's flatbed, or the one borrowed in its place once it is wrecked. */
function ensureFlat(c: LongCtx, p: Vec2, heading: number): VehicleState | undefined {
  const m = c.run, old = flat(c);
  if (m.flags['lost.flat'] || old && old.health <= 0) {
    const n = (m.values.subs ?? 0) + 1;
    m.values.subs = n; m.text['car.flat'] = `${slotId(ID, 'flat')}-sub${n}`; m.flags['lost.flat'] = false; m.flags['sub.flat'] = true;
    if (onBed(m).length) notice(c, 'Pip and Dev shift what survived onto a borrowed flatbed.');
    else notice(c, 'A borrowed flatbed stands in for the wrecked one.');
  }
  const v = car(c, 'flat', 'harbor-flatbed', p, heading);
  if (v) m.values.truckHp = v.health;
  return v;
}
function loseTree(c: LongCtx, t: Tree, how: string): void {
  const m = c.run;
  if (lost(m, t)) return;
  m.text[`at.${t}`] = 'lost'; say(c, 'le15.shared.object-loss', { repeat: true });
  note(c, `${cap(NAME[t])} was lost during chapter ${m.episode + 1}: ${how}.`);
}
/** Root boxes take real damage: rams and rounds on the ground, collisions and a wreck on the truck. */
function watchLoad(c: LongCtx, dt: number): void {
  const m = c.run, v = flat(c);
  for (const t of TREES) {
    if (lost(m, t) || bedIndex(m, t) >= 0) continue;
    const p = groundAt(m, t);
    if (p && wear(c, `box.${t}`, p, dt) <= 0) loseTree(c, t, 'its root box was smashed');
  }
  if (!v) return;
  if (v.health <= 0 && !m.flags['lost.flat']) {
    m.flags['lost.flat'] = true; say(c, 'le15.shared.vehicle-loss', { urgent: true });
    note(c, `Marta's flatbed was wrecked during chapter ${m.episode + 1}${onBed(m).length ? ' with trees on it' : ''}.`);
    for (const t of onBed(m)) {
      const left = (m.values[`cond.box.${t}`] ?? 100) - 70;
      m.values[`cond.box.${t}`] = Math.max(0, left);
      m.values[`dmg.${t}`] = Math.min(3, dmg(m, t) + 1);
      if (left <= 0) loseTree(c, t, 'it went down with the flatbed');
    }
    // The survivors go onto a borrowed flatbed beside the wreck.
    ensureFlat(c, onCar(v, 4.2, 0), v.heading);
    return;
  }
  const before = m.values.truckHp ?? v.health;
  if (v.health < before - 6) {
    // A hard knock throws the load against its straps: the tail box takes it.
    const hit = onBed(m).pop();
    if (hit) {
      const left = (m.values[`cond.box.${hit}`] ?? 100) - (before - v.health) * 1.6;
      m.values[`cond.box.${hit}`] = Math.max(0, Math.round(left));
      m.values[`dmg.${hit}`] = Math.min(3, dmg(m, hit) + 1);
      if (hit === 'brace') m.flags['brace.open'] = true;
      if (left <= 0) loseTree(c, hit, 'its box split in a collision');
      else notice(c, `The load slams against its straps. ${cap(NAME[hit])} loses a branch.`);
    }
  }
  m.values.truckHp = v.health;
}
/** The two low places on Orchard Lane, for any loaded pass in any chapter. */
function watchClearance(c: LongCtx): void {
  const m = c.run, v = flat(c), aboard = onBed(m);
  if (!v || v.health <= 0) return;
  CLEARS.forEach((p, i) => {
    const key = `in.${i}`, d = gap(v, p);
    if (d > 12) { m.flags[key] = false; return; }
    if (d > 6.5 || m.flags[key]) return;
    m.flags[key] = true;
    if (!aboard.length) return;
    // The brace riding mend-first opens on the first low place, at any speed.
    if (bedIndex(m, 'brace') >= 0 && m.text['face.brace'] === 'cab' && !m.flags['brace.open']) {
      m.flags['brace.open'] = true;
      say(c, 'le15.v1.brace-hit', { repeat: true });
      note(c, `The brace tree rode mend-first under ${CLEAR_NAME[i]} and the old split opened.`);
      return;
    }
    const front = aboard[0];
    if (Math.abs(v.speed) > CAREFUL) {
      m.values[`dmg.${front}`] = Math.min(3, dmg(m, front) + 1);
      if (front === 'brace') m.flags['brace.open'] = true;
      say(c, 'le15.v1.snag', { repeat: true });
      note(c, `Too fast under ${CLEAR_NAME[i]}: ${NAME[front]} lost a branch.`);
      return;
    }
    if (m.text[`face.${front}`] === 'cab') say(c, 'le15.v1.brush', { repeat: true });
  });
}
/** Where a tree stands on the ground, if it is not on the bed. */
function groundAt(m: Memory, t: Tree): Vec2 | undefined {
  const at = where(m, t);
  if (at === 'row') return ROW[t];
  if (at.startsWith('temp:')) return (at[5] === 'b' ? TEMP_B : TEMP_P)[Number(at.slice(6))];
  if (at.startsWith('dest:')) return (at[5] === 'o' ? DEST.odile : DEST.display).slots[Number(at.slice(6))];
  return undefined;
}

// ── Setup ────────────────────────────────────────────────────────────────────
function setup(c: LongCtx, fresh: boolean): boolean {
  const m = c.run, ep = m.episode, stage = stageName(c), tag = `rare-${ID.toLowerCase()}-`;
  if (fresh) {
    // Each chapter stages its own people afresh: nobody is left standing where the last visit ended.
    c.s.peds = c.s.peds.filter(p => !p.id.startsWith(tag));
    m.actors = m.actors.filter(id => !id.startsWith(tag));
    delete m.text.work; delete m.text.worker; delete m.text.carry; delete m.values.workT;
    for (const k of Object.keys(m.flags)) if (k.startsWith('in.')) delete m.flags[k];
    if (ep === 0) for (const t of TREES) { m.text[`at.${t}`] = 'row'; m.text[`face.${t}`] = t === 'brace' ? 'cab' : 'tail'; }
    if (ep === 0) m.text.consent = 'unknown';
  }
  const v = ensureFlat(c, TRUCK_BAY, W);
  if (!v) return false;
  if (fresh) { place(v, TRUCK_BAY, W); m.values.truckHp = v.health; }
  const at = (slot: string, p: Vec2, look: Vec2): NpcState | undefined => dead(c, slot) ? undefined : person(c, slot, p, toward(p, look));
  if (ep === 0) {
    at('marta', stage === 'walk' ? MARTA_ROW : MARTA_DESK, ROW.graft);
    at('dev', DEV_SPOT, ROW.frame);
    at('pip', PIP_REST, TRUCK_BAY);
    if (stage === 'walk' && !m.flags.odileGone) at('odile', ODILE_DESK, DESK);
    if (fresh) note(c, "Three boxed trees for Odile Senn's garden at Kiln Bank: the brace tree, the graft tree, and the frame tree on Dev Ravel's chestnut frame.");
    return true;
  }
  if (ep === 1) {
    at('marta', m.flags.inspected ? PLAN_SPOTS.marta : MARTA_DESK, DESK);
    at('dev', m.flags.inspected ? PLAN_SPOTS.dev : DEV_SPOT, ROW.frame);
    at('odile', m.flags.inspected ? PLAN_SPOTS.odile : ODILE_DESK, DESK);
    at('pip', PIP_REST, TRUCK_BAY);
    return true;
  }
  const d = destOf(m);
  for (const slot of ['marta', 'dev', 'pip'] as const) {
    const a = who(c, slot);
    if (a?.mode === 'riding') continue;
    if (stage === 'setdown' || stage === 'settle' || stage === 'stand') at(slot, d.gather[slot], d.slots[0]);
    else at(slot, slot === 'marta' ? MARTA_DESK : slot === 'dev' ? DEV_SPOT : PIP_REST, TRUCK_BAY);
  }
  at('odile', d.wait, d.slots[0]);
  return true;
}

// ── Step ─────────────────────────────────────────────────────────────────────
/** Secures every box that can be recovered at the Wren Orchard yard; delivered trees stay where they were set down. */
function secure(m: Memory): void {
  for (const t of TREES) if (!lost(m, t) && !where(m, t).startsWith('dest:')) m.text[`at.${t}`] = 'row';
}
function harmGate(c: LongCtx): boolean {
  const m = c.run;
  if (dead(c, 'dev') && !m.flags.devLocked) {
    m.flags.devLocked = true;
    note(c, `Dev Ravel was killed during chapter ${m.episode + 1}. His last word on the frame tree stands: ${m.text.consent === 'signed' || m.text.consent === 'released' ? 'he had signed' : 'he had not agreed'}.`);
  }
  if (m.text.settled) return false;
  const gone = (['marta', 'odile'] as const).filter(slot => dead(c, slot));
  if (!gone.length) return false;
  secure(m);
  say(c, 'le15.end.left_at_yard');
  conclude(c, 'left_at_yard', 0, `${list(gone.map(slot => FULL[slot]))} ${gone.length > 1 ? 'were' : 'was'} killed during chapter ${m.episode + 1}. The sale stopped. ${treesLine(m)} Nobody was paid.`);
  return true;
}
function step(c: LongCtx, _input: unknown, dt: number): void {
  if (harmGate(c)) return;
  if (c.s.rare.active !== c.run) return;
  const m = c.run, stage = stageName(c);
  watchLoad(c, dt);
  if (!viable(m).length) {
    say(c, 'le15.end.load_lost');
    conclude(c, 'load_lost', 0, `None of the three trees survived the move. ${m.flags.contribution ? `Kian's $${CONTRIBUTION} toward the public bed was already spent. ` : ''}Nobody was paid.`);
    return;
  }
  watchClearance(c);
  // The scene is wherever the loaded flatbed is once it leaves the yard.
  const v = flat(c);
  if (v && v.health > 0 && (m.episode === 0 && stage === 'trial' || m.episode === 1 && stage === 'turn' || m.episode === 2 && stage !== 'recap' && stage !== 'set'))
    m.origin = gap(v, TRUCK_BAY) < 30 ? { ...YARD } : { x: Math.round(v.x * 10) / 10, z: Math.round(v.z * 10) / 10 };
  if (m.flags.threat) { scatter(c, dt); return; }
  if (c.s.wanted.phase !== 'clear') return;
  if (m.episode === 0) stepOne(c, dt); else if (m.episode === 1) stepTwo(c, dt); else stepThree(c, dt);
}

// ── Chapter 1: take the left one last ───────────────────────────────────────
function stepOne(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), v = flat(c);
  odileLeaves(c, dt);
  if (stage === 'walk') {
    stand(c, 'marta', MARTA_ROW, ROW.graft, dt); stand(c, 'dev', DEV_SPOT, ROW.frame, dt); stand(c, 'pip', PIP_REST, TRUCK_BAY, dt);
    return;
  }
  stand(c, 'marta', MARTA_DESK, TRUCK_BAY, dt); stand(c, 'dev', DEV_SPOT, TRUCK_BAY, dt);
  if (busy(m, 'load') && v) {
    if (labour(c, ramp(v), v, 3.5, dt)) loaded(c);
    return;
  }
  stand(c, 'pip', PIP_REST, TRUCK_BAY, dt);
  if (stage === 'trial') stepTrial(c);
  // After the choice, the left one goes on unless it was halted.
  if (stage === 'set' && m.text.custody !== 'row' && where(m, 'frame') === 'row' && !busy(m) && present(c, 'pip')) begin(c, 'load', 'frame');
}
function odileLeaves(c: LongCtx, dt: number): void {
  const m = c.run, o = who(c, 'odile');
  if (!o || m.flags.odileGone || stageName(c) === 'walk' && !m.flags.papers) return;
  if (walk(c, o, LANE_OUT, dt, 1.6, .8)) {
    c.s.peds = c.s.peds.filter(p => p !== o);
    m.actors = m.actors.filter(id => id !== o.id);
    m.flags.odileGone = true;
  }
}
function loaded(c: LongCtx): void {
  const m = c.run, t = m.text.carry as Tree | undefined, i = nextBed(m);
  delete m.text.carry;
  if (!t || i < 0 || lost(m, t)) return;
  m.text[`at.${t}`] = `bed:${i}`;
  say(c, 'le15.v1.loaded', { repeat: true });
}
function stepTrial(c: LongCtx): void {
  const m = c.run, v = flat(c), ride = playerCar(c.s);
  if (!v || !ride || ride.id !== v.id) return;
  if (!m.flags.turned && gap(v, TRIAL_TURN) < 11) { m.flags.turned = true; say(c, 'le15.v1.trial-turn'); return; }
  if (m.flags.turned && parkedAt(c, TRUCK_BAY, 6, 'flat')) {
    note(c, trialLine(m));
    goto(c, 'tags', 'le15.v1.home');
  }
}
function trialLine(m: Memory): string {
  const hurt = TREES.filter(t => dmg(m, t) > 0), open = !!m.flags['brace.open'];
  if (!hurt.length && !open) return 'The trial run went clean: not a branch lost under the gate oak or the phone wire.';
  const cost = hurt.length ? `cost ${list(hurt.map(t => `${NAME[t]} ${dmg(m, t) > 1 ? `${dmg(m, t)} branches` : 'a branch'}`))}` : '';
  return `The trial run ${[cost, open ? "opened the brace tree's old split" : ''].filter(Boolean).join(' and ')}.`;
}

// ── Chapter 2: what exactly was sold? ───────────────────────────────────────
/** Odile's arrival and the first look at the load lead the chapter, whatever Kian does first. */
function arriveTwo(c: LongCtx): void {
  const m = c.run;
  if (m.flags.arriveSaid) return;
  m.flags.arriveSaid = true; say(c, 'le15.v2.arrive');
  say(c, m.flags['brace.open'] ? 'le15.v2.damage' : TREES.some(t => dmg(m, t) > 0) ? 'le15.v2.snagged' : 'le15.v2.clean');
}
function stepTwo(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), v = flat(c);
  arriveTwo(c);
  const walkers = ['marta', 'dev', 'odile'] as const;
  if (stage === 'plan' && m.flags.planPicked && !m.flags.inspected) {
    // All three walk the plan before anything moves.
    let there = 0;
    for (const slot of walkers) if (!who(c, slot) || dead(c, slot) || stand(c, slot, PLAN_SPOTS[slot], PLAN_AT, dt)) there++;
    if (there === walkers.length) { m.flags.inspected = true; say(c, 'le15.v2.inspect'); goto(c, 'demo'); }
    return;
  }
  if (m.flags.inspected) for (const slot of walkers) stand(c, slot, PLAN_SPOTS[slot], PLAN_AT, dt);
  else { stand(c, 'marta', MARTA_DESK, DESK, dt); stand(c, 'dev', DEV_SPOT, ROW.frame, dt); stand(c, 'odile', ODILE_DESK, DESK, dt); }
  if (busy(m) && v) {
    const job = m.text.work;
    if (labour(c, ramp(v), v, 5, dt)) { if (job === 'demo') demoed(c); else if (job === 'reload') reloaded(c); }
    return;
  }
  stand(c, 'pip', PIP_REST, TRUCK_BAY, dt);
  if (stage === 'turn' && m.flags.reloaded && v) {
    const ride = playerCar(c.s);
    if (!ride || ride.id !== v.id) return;
    if (!m.flags.bend && gap(v, TURN_POINT) < 7) m.flags.bend = true;
    if (m.flags.bend && parkedAt(c, TRUCK_BAY, 6, 'flat')) { say(c, 'le15.v2.turned'); goto(c, 'agree'); }
  }
}
/** The demonstration: every box on the pad each plan would give it. */
function demoed(c: LongCtx): void {
  const m = c.run, plan = planOf(m), away = going(m, plan).filter(t => !lost(m, t));
  delete m.text.carry;
  let b = 0, p = 0;
  for (const t of TREES) {
    if (lost(m, t)) continue;
    m.text[`at.${t}`] = !away.includes(t) ? 'row' : plan === 'shared' ? `temp:p${p++}` : `temp:b${b++}`;
  }
  m.flags.demoed = true;
  say(c, 'le15.v2.demo'); say(c, `le15.v2.split-${plan}`);
  note(c, plan === 'retain' ? 'Laid out: the frame and brace trees back in the row; the graft tree on the Kiln Bank pad.'
    : plan === 'shared' ? 'Laid out: the frame and graft trees on the public-bed pad; the brace tree back in the row.'
      : 'Laid out: all three trees on the Kiln Bank pad; three bare places in the row.');
  goto(c, 'turn');
}
/** What is leaving goes back on, last stop first; what stays goes back to the row. */
function reloaded(c: LongCtx): void {
  const m = c.run, away = going(m).filter(t => !lost(m, t));
  delete m.text.carry;
  for (const t of TREES) if (!lost(m, t)) m.text[`at.${t}`] = 'row';
  away.forEach((t, i) => { m.text[`at.${t}`] = `bed:${i}`; });
  m.flags.reloaded = true;
  say(c, 'le15.v2.reload'); say(c, 'le15.v2.turn');
}

// ── Chapter 3: put down roots ───────────────────────────────────────────────
/** The load matches the agreement: exactly the going trees on the bed, nothing else. */
function sorted(m: Memory): boolean {
  const away = going(m).filter(t => !lost(m, t));
  return TREES.every(t => lost(m, t) || (away.includes(t) ? bedIndex(m, t) >= 0 || where(m, t).startsWith('dest:') : where(m, t) === 'row'));
}
function stepThree(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), v = flat(c), d = destOf(m);
  if (stage === 'recap') { goto(c, 'set'); return; }
  stand(c, 'odile', d.wait, d.slots[1] ?? d.slots[0], dt);
  if (stage === 'set') {
    stand(c, 'marta', MARTA_DESK, TRUCK_BAY, dt); stand(c, 'dev', DEV_SPOT, TRUCK_BAY, dt);
    // Everything that was to leave is gone: there is nothing to drive, only a smaller settlement to sign here.
    if (!going(m).some(t => !lost(m, t)) && !busy(m)) { secure(m); goto(c, 'settle', 'le15.v3.choice'); return; }
    if (busy(m, 'sort') && v) { if (labour(c, ramp(v), v, 5, dt)) { reloadedQuiet(m); } return; }
    if (!sorted(m) && !busy(m) && present(c, 'pip')) { begin(c, 'sort'); return; }
    stand(c, 'pip', PIP_REST, TRUCK_BAY, dt);
    return;
  }
  if (stage === 'drive') {
    if (!v || v.health <= 0) return;
    // Dev, Marta and Pip climb into the cab while the flatbed waits in the yard.
    if (gap(v, TRUCK_BAY) < 40) for (const [slot, side] of [['dev', 1.9], ['marta', 1.9], ['pip', -1.9]] as const) boardRider(c, slot, v, side, dt);
    if (!m.flags.tight && gap(v, d.tight) < 14) { m.flags.tight = true; say(c, 'le15.v3.turn'); }
    if (parkedAt(c, d.stop, 9, 'flat')) {
      for (const slot of CAST) { const a = who(c, slot); if (a && a.mode === 'riding' && a.vehicleId === v.id) alight(c, a, v); }
      m.origin = { ...d.stop };
      if (onBed(m).length) goto(c, 'setdown', 'le15.v3.arrive'); else goto(c, 'settle', 'le15.v3.choice');
    }
    return;
  }
  // Anyone still in the cab steps down once it is standing.
  if (v && stopped(v)) for (const slot of CAST) { const a = who(c, slot); if (a && a.mode === 'riding' && a.vehicleId === v.id) alight(c, a, v); }
  gather(c, d, dt);
  if (stage === 'setdown' && busy(m, 'unload') && v && labour(c, unloadAt(v, d), d.slots[0], 3.5, dt)) unloadOne(c);
}
/** The helpers who came along stand together by the pad; anyone left at the yard stays there. */
function gather(c: LongCtx, d: Destination, dt: number): void {
  for (const slot of ['marta', 'dev', 'pip'] as const) {
    const a = who(c, slot);
    if (!a || slot === c.run.text.worker || gap(a, d.stop) > 60) continue;
    stand(c, slot, d.gather[slot], d.slots[0], dt);
  }
}
function reloadedQuiet(m: Memory): void {
  const away = going(m).filter(t => !lost(m, t));
  for (const t of TREES) if (!lost(m, t) && !where(m, t).startsWith('dest:')) m.text[`at.${t}`] = 'row';
  away.forEach((t, i) => { m.text[`at.${t}`] = `bed:${i}`; });
}
function boardRider(c: LongCtx, slot: string, v: VehicleState, side: number, dt: number): void {
  const a = who(c, slot);
  if (!a || a.health <= 0 || a.mode === 'riding' || dead(c, slot)) return;
  const door = onCar(v, side, -2.1);
  if (gap(a, door) > .9) { walk(c, a, door, dt, 1.9, .6); return; }
  if (!stopped(v)) return;
  const aboard = c.s.peds.filter(p => p.mode === 'riding' && p.vehicleId === v.id).length;
  if (aboard >= 3) return;
  a.mode = 'riding'; a.vehicleId = v.id; a.moving = false;
}
/** The tail box comes off first, onto the next free place at the pad. Each box is set down once. */
function unloadOne(c: LongCtx): void {
  const m = c.run, d = destOf(m), t = onBed(m).pop();
  if (!t) return;
  const used = new Set(TREES.map(x => where(m, x)));
  const i = d.slots.findIndex((_, k) => !used.has(`dest:${d.key}${k}`));
  m.text[`at.${t}`] = `dest:${d.key}${Math.max(0, i)}`;
  say(c, 'le15.v3.unload', { repeat: true });
  if (onBed(m).length) return;
  say(c, 'le15.v3.setdown');
  goto(c, 'settle', 'le15.v3.choice');
}

// ── Use ──────────────────────────────────────────────────────────────────────
function use(c: LongCtx, id: string): void {
  const m = c.run;
  if (id === 'calm') { m.flags.threat = false; notice(c, 'Everyone waits until the weapon is away.'); return; }
  if (m.flags.threat || c.s.wanted.phase !== 'clear') return;
  if (m.episode === 0) useOne(c, id); else if (m.episode === 1) useTwo(c, id); else useThree(c, id);
}
function setLoad(c: LongCtx): boolean {
  const v = flat(c);
  if (!v) return false;
  if (!clearOfLoad(c, v)) { say(c, 'le15.v1.clear', { repeat: true }); return false; }
  c.run.flags.set = true;
  return true;
}
function useOne(c: LongCtx, id: string): void {
  const m = c.run, stage = stageName(c);
  if (stage === 'walk') {
    if (id.startsWith('inspect-')) {
      const t = id.slice(8) as Tree;
      if (!TREES.includes(t) || m.flags[`inspect.${t}`]) return;
      m.flags[`inspect.${t}`] = true; say(c, `le15.v1.inspect-${t}`);
      if (t === 'frame') note(c, "The frame tree carries Dev Ravel's mark burned into its training frame, but its release tag is in Marta's hand.");
      if (TREES.every(x => m.flags[`inspect.${x}`])) {
        say(c, 'le15.v1.root');
        if (!m.flags.papers && who(c, 'odile')) { m.flags.papers = true; say(c, 'le15.v1.purchase'); }
        goto(c, 'load', 'le15.v1.order');
      }
      return;
    }
    if (id === 'papers' && !m.flags.papers && who(c, 'odile')) {
      m.flags.papers = true; say(c, 'le15.v1.purchase');
      note(c, "Odile Senn has paid for the grove and expects it standing by Thursday.");
    }
    return;
  }
  if (stage === 'load') {
    if (id.startsWith('load-') && !busy(m)) {
      const t = id.slice(5) as Tree;
      if (t === 'frame' || !TREES.includes(t) || where(m, t) !== 'row' || nextBed(m) < 0) return;
      begin(c, 'load', t);
      return;
    }
    if (id.startsWith('turn-')) {
      const t = id.slice(5) as Tree;
      if (!TREES.includes(t) || bedIndex(m, t) < 0 || busy(m)) return;
      m.text[`face.${t}`] = m.text[`face.${t}`] === 'cab' ? 'tail' : 'cab';
      say(c, `le15.v1.face-${m.text[`face.${t}`]}`, { repeat: true });
      return;
    }
    if (id === 'set' && firstTwo(m) && !busy(m) && setLoad(c)) {
      say(c, 'le15.v1.set', { repeat: true });
      note(c, `Loaded: ${onBed(m).map((t, i) => `${NAME[t]} ${['at the front', 'in the middle', 'at the tail'][i]}, leaning to the ${m.text[`face.${t}`]}`).join('; ')}.`);
      goto(c, 'trial', 'le15.v1.trial-start');
    }
    return;
  }
  if (stage === 'tags') {
    if (id === 'tags' && !m.flags.tagsRead) {
      m.flags.tagsRead = true; m.text.consent = 'objection'; say(c, 'le15.v1.tags');
      note(c, "Dev Ravel objects: the frame tree is half his, and he never signed its release.");
      return;
    }
    if (!m.flags.tagsRead) return;
    const custody = id === 'halt' ? 'row' : id === 'object-load' ? 'objection' : id === 'full' ? 'full' : '';
    if (!custody) return;
    decide(c, 'third', () => {
      m.text.custody = custody;
      say(c, custody === 'row' ? 'le15.v1.halt' : custody === 'objection' ? 'le15.v1.object-load' : 'le15.v1.full');
      note(c, custody === 'row' ? 'Kian halted the third load: the frame tree stays in the row until Marta and Dev settle it.'
        : custody === 'objection' ? "The frame tree goes on the flatbed with Dev's objection written on its release tag."
          : "Marta's paid instruction: the frame tree goes on with the rest. Dev's objection stands on the record.");
      goto(c, 'set');
    });
    return;
  }
  if (stage === 'set') {
    if (id === 'load-frame' && !busy(m) && m.text.custody !== 'row' && where(m, 'frame') === 'row') { begin(c, 'load', 'frame'); return; }
    const ready = m.text.custody === 'row' || bedIndex(m, 'frame') >= 0 || lost(m, 'frame');
    if (id === 'set' && ready && !busy(m) && setLoad(c)) {
      say(c, 'le15.v1.set', { repeat: true }); say(c, 'le15.v1.done');
      chapterEnd(c, summaryOne(m));
    }
  }
}
function useTwo(c: LongCtx, id: string): void {
  const m = c.run, stage = stageName(c);
  arriveTwo(c);
  if (stage === 'papers') {
    if (id === 'read-agreement' && !m.flags['read.agreement']) {
      m.flags['read.agreement'] = true;
      if (who(c, 'odile')) say(c, 'le15.v2.agreement'); else notice(c, "Odile Senn's agreement: all three trees, signed and paid.");
      note(c, "Odile Senn's agreement covers all three trees, signed and paid in full.");
    } else if (id === 'read-release' && !m.flags['read.release']) {
      m.flags['read.release'] = true;
      if (present(c, 'dev') || who(c, 'dev')) say(c, 'le15.v2.release'); else notice(c, "Dev Ravel's release: the graft tree, sold by him, and his hours on the frame. Not the frame tree.");
      note(c, "Dev Ravel's release covers the graft tree, which he sold himself, and his hours on the frame. It does not release the frame tree.");
    }
    if (m.flags['read.agreement'] && m.flags['read.release']) goto(c, 'admit');
    return;
  }
  if (stage === 'admit' && id === 'ask-marta') {
    say(c, 'le15.v2.debt'); m.text.disclosure = 'admitted';
    note(c, 'Marta admits a lender wanted a payment by the end of the month, and she promised Odile more than was hers to give.');
    goto(c, 'plan', 'le15.v2.plan');
    return;
  }
  if ((stage === 'plan' || stage === 'demo' && !m.flags.demoed) && id.startsWith('plan-')) {
    const plan = id.slice(5) as Plan;
    if (!['retain', 'shared', 'whole'].includes(plan) || plan === 'shared' && dead(c, 'dev')) return;
    if (m.text.plan === plan) return;
    m.text.plan = plan; m.flags.planPicked = true; say(c, `le15.v2.plan-${plan}`, { repeat: true });
    return;
  }
  if (stage === 'demo' && id === 'demo' && !busy(m) && m.text.plan) { begin(c, 'demo'); return; }
  if (stage === 'turn' && id === 'reload' && !busy(m) && !m.flags.reloaded) { begin(c, 'reload'); return; }
  if (stage !== 'agree') return;
  const plan = planOf(m), devAlive = !dead(c, 'dev');
  if (id === 'contribute' && plan === 'shared' && devAlive && !m.flags.contribution && c.s.player.cash >= CONTRIBUTION) {
    decide(c, 'contribute', () => {
      c.s.player.cash -= CONTRIBUTION; m.flags.contribution = true;
      const effects = c.record.long?.effects;
      if (effects && !effects.includes('LE15:contribution')) effects.push('LE15:contribution');
      say(c, 'le15.v2.contribute'); note(c, `Kian put $${CONTRIBUTION} of his own toward planed boards for the public bed. Nobody asked him to.`);
    });
    return;
  }
  const consent = id === 'sign' && plan !== 'whole' && (plan === 'retain' || devAlive) ? 'signed'
    : id === 'release' && plan === 'whole' && devAlive ? 'released'
      : id === 'over' && plan === 'whole' ? 'objection' : '';
  if (id === 'sign' && plan === 'shared' && !devAlive) {
    // Nothing of a dead man's can be given away on his behalf: the public bed falls, and the return needs no consent.
    decide(c, 'agreement', () => {
      m.text.plan = 'retain';
      note(c, "With Dev Ravel dead, nothing of his can go to a public bed. The frame and brace trees go home; Odile takes the graft tree.");
      say(c, 'le15.v2.done');
      chapterEnd(c, summaryTwo(m));
    });
    return;
  }
  if (!consent) return;
  decide(c, 'agreement', () => {
    // A dead man's last word stands: a return needs no new consent, a release can't be invented.
    m.text.consent = devAlive ? consent : m.text.consent === 'signed' || m.text.consent === 'released' ? m.text.consent : 'objection';
    if (devAlive) say(c, plan === 'retain' ? 'le15.v2.sign-retain' : plan === 'shared' ? 'le15.v2.sign-shared' : consent === 'released' ? 'le15.v2.release-whole' : 'le15.v2.over');
    say(c, 'le15.v2.done');
    chapterEnd(c, summaryTwo(m));
  });
}
function useThree(c: LongCtx, id: string): void {
  const m = c.run, stage = stageName(c), d = destOf(m);
  if (stage === 'set') {
    if (id === 'sort' && !busy(m) && !sorted(m)) { begin(c, 'sort'); return; }
    if (id === 'set' && sorted(m) && !busy(m) && setLoad(c)) {
      say(c, 'le15.v3.set');
      goto(c, 'drive', d.cue);
    }
    return;
  }
  if (stage === 'setdown' && id === 'unload' && !busy(m) && onBed(m).length) { begin(c, 'unload'); return; }
  if (stage === 'settle' && id === 'sign') {
    decide(c, 'settle', () => {
      const how = endingKey(m);
      m.text.settled = how;
      if (how === 'whole_sale') m.text.codaVariant = m.text.consent === 'released' ? 'released' : 'objection';
      goto(c, 'stand');
    });
    return;
  }
  if (stage === 'stand' && id === 'stand') { say(c, 'le15.v3.stand'); finish(c); }
}

// ── Endings ──────────────────────────────────────────────────────────────────
function endingKey(m: Memory): Ending {
  const away = going(m);
  if (viable(m).length < 2 || away.some(t => lost(m, t))) return 'partial_grove';
  const plan = planOf(m);
  return plan === 'retain' ? 'grove_retained' : plan === 'shared' ? 'shared_roots' : 'whole_sale';
}
const EFFECT: Record<Ending, (m: Memory) => string> = {
  grove_retained: () => 'LE15:careful-load',
  shared_roots: () => 'LE15:produce-gift',
  whole_sale: m => m.text.consent === 'released' ? 'LE15:credited-sale' : 'LE15:disputed-sale',
  partial_grove: () => 'LE15:partial',
};
function finish(c: LongCtx): void {
  const m = c.run, how = (m.text.settled as Ending) || endingKey(m);
  m.text.settled = how;
  say(c, `le15.end.${how}`);
  const effects = c.record.long?.effects, effect = EFFECT[how](m);
  if (effects && !effects.includes(effect)) effects.push(effect);
  conclude(c, how, undefined, summaryThree(c));
}
function treesLine(m: Memory): string {
  const place = (t: Tree): string => {
    const w = where(m, t);
    if (w === 'lost') return '';
    if (w.startsWith('dest:o')) return "in Odile Senn's garden at Kiln Bank";
    if (w.startsWith('dest:d')) return 'in the public bed by East Allotments';
    if (w.startsWith('bed:')) return 'still on the flatbed';
    return 'in the Wren Orchard row';
  };
  const groups = new Map<string, Tree[]>();
  for (const t of TREES) groups.set(place(t), [...(groups.get(place(t)) ?? []), t]);
  const parts = [...groups].map(([at, ts]) => {
    const who = ts.length === 3 ? 'all three trees' : ts.length === 2 ? `the ${ts[0]} and ${ts[1]} trees` : NAME[ts[0]];
    return at ? `${who} ${ts.length > 1 ? 'are' : 'is'} ${at}` : `${who} ${ts.length > 1 ? 'were' : 'was'} lost`;
  });
  return `${cap(parts.join('; '))}.`;
}
function damageLine(m: Memory): string {
  const open = (t: Tree): boolean => t === 'brace' && !!m.flags['brace.open'];
  const parts = TREES.filter(t => !lost(m, t) && (dmg(m, t) > 0 || open(t))).map(t => {
    const missing = dmg(m, t) ? `${dmg(m, t) > 1 ? `${dmg(m, t)} branches` : 'a branch'} missing` : '';
    return `${NAME[t]} with ${[open(t) ? 'its split opened again' : '', missing].filter(Boolean).join(' and ')}`;
  });
  return parts.length ? `Marked by the move: ${list(parts)}.` : 'Not a branch lost on any of them.';
}
function summaryOne(m: Memory): string {
  const load = onBed(m).map(t => NAME[t]);
  const custody = m.text.custody === 'row' ? "The frame tree stays in the row; Dev's objection stands."
    : m.text.custody === 'objection' ? "The frame tree is on, with Dev's objection written on its tag."
      : "The frame tree is on under Marta's paid full-load instruction, over Dev's objection.";
  return `On the flatbed, front to back: ${list(load)}. ${custody} ${TREES.some(t => dmg(m, t) > 0) || m.flags['brace.open'] ? damageLine(m) : 'The trial run went clean.'}`.slice(0, 299);
}
function summaryTwo(m: Memory): string {
  const plan = planOf(m);
  const what = plan === 'retain' ? 'The frame and brace trees stay at Wren Orchard; Odile takes the graft tree and a smaller settlement.'
    : plan === 'shared' ? 'The frame and graft trees go to a public bed by East Allotments with all three names on the board; the brace tree stays.'
      : 'All three trees go to Kiln Bank as sold.';
  const consent = m.text.consent === 'released' ? 'Dev released the frame tree for credit and his share, in writing.'
    : m.text.consent === 'signed' ? 'Dev signed.' : 'Dev did not agree; his objection is on the record.';
  return `Marta admitted the lender. ${what} ${consent}${m.flags.contribution ? ` Kian put in $${CONTRIBUTION}.` : ''}`.slice(0, 299);
}
function summaryThree(c: LongCtx): string {
  const m = c.run, how = m.text.settled as Ending;
  const head = how === 'grove_retained' ? "Two trees went home to the Wren Orchard row and the graft tree went to Odile Senn's garden. Marta took the smaller settlement; Dev's credit tag hangs in the gap."
    : how === 'shared_roots' ? `Two trees stand in a public bed by East Allotments under a board with Marta's, Dev's and Odile's names, ${m.flags.contribution ? 'with a seat of planed boards Kian paid for' : 'with a seat knocked up from offcuts'}. Marta and Dev take turns with the watering.`
      : how === 'whole_sale' ? m.text.consent === 'released'
        ? "All three trees stand behind Odile Senn's display fence at Kiln Bank, Dev's name on the fence by his own release. Three bare pads remain at Wren Orchard."
        : "All three trees stand behind Odile Senn's display fence at Kiln Bank. Dev never agreed to the frame tree's sale, and the record says so. Three bare pads remain at Wren Orchard."
        : 'Not enough of the grove survived for the agreed settlement; what was left went where it was agreed, for less.';
  const deaths = CAST.filter(slot => dead(c, slot)).map(slot => `${FULL[slot]} was killed.`).join(' ');
  return [head, how === 'partial_grove' ? treesLine(m) : '', damageLine(m), deaths].filter(Boolean).join(' ').slice(0, 1199);
}

// ── Interruption ─────────────────────────────────────────────────────────────
function policy(c: LongCtx): LongPolicy {
  const m = c.run;
  if (m.flags.threat) return 'withdraw';
  if (m.text.settled) return 'withdraw';
  if (busy(m)) return 'atomic';
  return 'suspend';
}
function warning(c: LongCtx): string {
  if (c.run.text.settled) return "It's signed. Leaving now only means you don't stand under them.";
  return 'If you leave now, every box that can be recovered is set down at the Wren Orchard yard, and nothing is settled.';
}
function withdraw(c: LongCtx): void {
  const m = c.run;
  delete m.text.work; delete m.text.worker; delete m.text.carry;
  if (m.text.settled) { finish(c); return; }
  secure(m);
  say(c, 'le15.end.left_at_yard');
  conclude(c, 'left_at_yard', 0, `Kian walked away during chapter ${m.episode + 1}. ${treesLine(m)} Nothing was settled, and nobody was paid.`);
}
/** Where a paused chapter waits once the flatbed has left the yard: the pad it reached, or wherever it was parked. */
function whereNow(c: LongCtx): string | undefined {
  const m = c.run, v = flat(c);
  if (!v || gap(v, TRUCK_BAY) < 30) return undefined;
  const d = destOf(m);
  if (m.episode === 2 && gap(v, d.stop) < 25) return d.name;
  return 'the parked flatbed';
}

// ── Scene ────────────────────────────────────────────────────────────────────
interface Placed { p: Vec2; heading: number; y: number }
/** Where a tree is drawn: on the flatbed (leaning to the cab or the tail), in the row, on a chalked pad, or planted. */
function placed(m: Memory, t: Tree, v: VehicleState | undefined): Placed | undefined {
  const at = where(m, t);
  if (at === 'lost') return undefined;
  const i = bedIndex(m, t);
  if (i >= 0) {
    const pose = v ?? BAY_POSE, fwd = P(Math.sin(pose.heading), -Math.cos(pose.heading));
    const lean = m.text[`face.${t}`] === 'cab' ? fwd : P(-fwd.x, -fwd.z);
    // With no flatbed (between visits, if it was taken away) the boxes wait on the ground beside the bay.
    return v ? { p: onCar(v, 0, BED_Z[i]), heading: leanAlong(lean), y: BED_Y } : { p: onCar(BAY_POSE, 2.6, BED_Z[i]), heading: leanAlong(lean), y: 0 };
  }
  const p = groundAt(m, t);
  if (!p) return undefined;
  if (at.startsWith('dest:')) { const d = at[5] === 'o' ? DEST.odile : DEST.display; return { p, heading: leanAlong(unit(p, d.stop)), y: 0 }; }
  return { p, heading: ROW_HEADING, y: 0 };
}
function treeLook(m: Memory, t: Tree, settled: string): string {
  const flags = [
    !settled ? 'tag' : '',
    t === 'frame' && !settled && (m.text.custody === 'objection' || m.text.custody === 'full' || m.text.consent === 'objection' && where(m, t) !== 'row') ? 'objection' : '',
    t === 'brace' && m.flags['brace.open'] ? 'open' : '',
    t === 'frame' && (settled === 'grove_retained' || settled === 'shared_roots' || settled === 'whole_sale' && m.text.consent === 'released') ? 'credit' : '',
  ].filter(Boolean).join(',');
  return `${t}|${Math.min(3, dmg(m, t))}|${flags}`;
}
function treeLabel(m: Memory, t: Tree): string {
  const base = cap(NAME[t]);
  const marks = [dmg(m, t) ? `${dmg(m, t)} branch${dmg(m, t) > 1 ? 'es' : ''} lost` : '', t === 'brace' && m.flags['brace.open'] ? 'mend split' : ''].filter(Boolean);
  return marks.length ? `${base} · ${marks.join(', ')}` : base;
}
function scene(v: LongViewCtx): LongScene {
  const { run, record, s } = v, m: Memory = run ?? record ?? { text: {}, flags: {}, values: {} };
  const props: RarePropView[] = [], actors: RareCastView[] = [], targets: RareTarget[] = [];
  const completed = !run && !!record?.completed, ending = completed ? record?.long?.terminal || record?.long?.ending || '' : '';
  const settled = completed ? ending : run?.text.settled ?? '';
  const view = { def: v.def, meta: v.meta, s, run, record };
  const actor = (slot: string, p: Vec2, extra: Partial<RareCastView> = {}): void => { const a = cast(view, slot, p, extra); if (a) actors.push(a); };
  const T = (id: string, label: string, p: Vec2, radius = 1.4, inVehicle = false): void => { targets.push(target(id, label, p, radius, inVehicle)); };
  const truck = s.vehicles.find(x => x.id === (m.text['car.flat'] ?? slotId(ID, 'flat')) && x.health > 0);
  const live = run ? { s, run } : undefined;
  const person_ = (slot: string): NpcState | undefined => live ? who(live, slot) : undefined;
  // Trees, and the bare places they left.
  for (const t of TREES) {
    const at = placed(m, t, truck);
    if (at) props.push(prop(`tree-${t}`, 'root-tree', treeLabel(m, t), at.p, { heading: at.heading, y: at.y || undefined, variant: treeLook(m, t, settled) }));
    if (where(m, t) !== 'row') props.push(prop(`pad-${t}`, 'tree-pad', settled || completed ? 'Empty root-box pad' : `Where ${NAME[t]} stood`, ROW[t]));
  }
  const ep = v.episode, stage = run ? v.chapter.stages[run.stage] ?? '' : '';
  const plan = m.text.plan as Plan | undefined, d = plan ? destOf(m, plan) : undefined;
  // A destination shows empty pads until something is actually planted there, never a finished display early.
  if (d && !completed) d.slots.forEach((p, k) => { if (!TREES.some(t => where(m, t) === `dest:${d.key}${k}`)) props.push(prop(`dest-${k}`, 'tree-pad', `Pad ready at ${d.name}`, p)); });
  if (completed) {
    if (ending === 'whole_sale' || ending === 'partial_grove' && TREES.some(t => where(m, t).startsWith('dest:o'))) {
      const mid = DEST.odile.slots[1], back = unit(DEST.odile.stop, mid);
      props.push(prop('fence', 'display-fence', ending === 'whole_sale' && m.text.consent === 'released' ? "Odile Senn's display fence · trained by Dev Ravel" : "Odile Senn's display fence",
        P(mid.x + back.x * 1.8, mid.z + back.z * 1.8), { heading: toward(mid, DEST.odile.stop), variant: ending === 'whole_sale' && m.text.consent === 'released' ? 'credit' : '' }));
    }
    if (ending === 'shared_roots') {
      const seat = DEST.display.seat!;
      props.push(prop('seat', m.flags.contribution ? 'court-bench' : 'pallet', m.flags.contribution ? 'A seat of planed boards' : 'A seat knocked up from offcuts', seat,
        { heading: toward(seat, DEST.display.stop), scale: m.flags.contribution ? 1 : .8 }));
      const board = P(1563.2, -159.2);
      props.push(prop('board', 'noticeboard', 'Planted by Wren Orchard · frame trained by Dev Ravel · bought by Odile Senn and shared · watered Tuesdays and Fridays', board, { heading: toward(board, DEST.display.stop), scale: .7 }));
      // Marta and Dev take turns at the bed.
      const turn = Math.floor((s.time ?? 0) / 600) % 2 ? 'dev' : 'marta';
      actor(turn, P(DEST.display.slots[0].x + .9, DEST.display.slots[0].z + .6), { heading: toward(DEST.display.slots[0], DEST.display.stop), pose: 'working' });
    }
    if (ending === 'grove_retained') {
      actor('marta', P(ROW.graft.x, ROW.graft.z - 1.8), { heading: toward(ROW.graft, YARD) });
      props.push(prop('credit', 'terms-placard', 'Dev Ravel trained the frame tree', P(ROW.graft.x, ROW.graft.z + .2), { heading: toward(ROW.graft, YARD), scale: .8 }));
    }
    if (ending === 'load_lost') props.push(prop('split-box', 'crate', 'A split root box', P(921.6, -623.6), { heading: .4, scale: .8 }));
    return { phase: '', progress: 1, props, actors, targets };
  }
  if (!run) {
    // Discovery and the invitations: the trees where they stand, Marta and Dev with them.
    actor('marta', ep === 0 ? MARTA_ROW : MARTA_DESK, { heading: toward(MARTA_ROW, ROW.graft) });
    actor('dev', DEV_SPOT, { heading: toward(DEV_SPOT, ROW.frame) });
    if (ep === 1) actor('odile', ODILE_DESK, { heading: toward(ODILE_DESK, DESK) });
    return { phase: '', progress: 0, props, actors, targets };
  }

  // ── A chapter in progress (or paused) ──
  const onFoot_ = !s.player.vehicleId, inTruck = !!truck && s.player.vehicleId === truck.id;
  let phase = '';
  const progress = Math.min(.95, run.stage / Math.max(1, v.chapter.stages.length));
  if (ep === 1 && stage !== 'papers' && stage !== 'admit') {
    props.push(prop('plan', 'noticeboard', 'Three destinations: the nursery row · Odile Senn\'s garden at Kiln Bank · a public bed by East Allotments', PLAN_AT, { heading: toward(PLAN_AT, P(PLAN_AT.x + 6, PLAN_AT.z)) }));
    TEMP_B.forEach((p, k) => props.push(prop(`chalk-b${k}`, 'chalk-pad', 'Chalked pad: Kiln Bank', p, { scale: .42 })));
    TEMP_P.forEach((p, k) => props.push(prop(`chalk-p${k}`, 'chalk-pad', 'Chalked pad: the public bed', p, { scale: .42 })));
  }
  if (truck && busy(run)) props.push(prop('pallet-truck', 'pallet', 'Pallet truck', ep === 2 && stage === 'setdown' && d ? unloadAt(truck, d) : ramp(truck), { heading: truck.heading, scale: .6 }));
  if (run.flags.threat) {
    phase = 'A weapon is out. Everyone has backed away from the trees. | Put it away, then talk to them.';
    const calm = person_('marta') ?? person_('dev');
    if (calm && onFoot_) T('calm', 'Put the weapon away', calm, 3);
    return { phase, progress, props, actors, targets: v.paused ? [] : targets };
  }
  if (s.wanted.phase !== 'clear') {
    phase = 'Police about. Pull in somewhere safe and keep the load still.';
    return { phase, progress, props, actors, targets: [] };
  }
  const marta = person_('marta'), dev = person_('dev'), odile = person_('odile');
  const near = (a: NpcState | undefined, fallback: Vec2, dx = 1.1, dz = 0): Vec2 => a ? P(a.x + dx, a.z + dz) : fallback;
  const rampAt = truck ? ramp(truck) : ramp(BAY_POSE);
  if (ep === 0) {
    if (stage === 'walk') {
      const left = TREES.filter(t => !run.flags[`inspect.${t}`]);
      phase = `Walk the three trees with Marta and Dev. ${left.length ? `Still to look at: ${list(left.map(t => NAME[t]))}.` : ''}`;
      if (onFoot_) {
        for (const t of left) T(`inspect-${t}`, `Look over ${NAME[t]}`, P(ROW[t].x, ROW[t].z - 1.7), 1.2);
        if (odile && !run.flags.papers) T('papers', "Look at Odile's purchase papers", P(DESK.x + .6, DESK.z + 1.1), 1.2);
      }
    } else if (stage === 'load') {
      const aboard = onBed(run);
      phase = busy(run) ? 'Pip is walking a box up the ramp.' : !firstTwo(run)
        ? 'Load the brace and graft trees in the order you choose. The left one, the frame tree, goes last. | Dev: the brace rides with its mend to the tail.'
        : 'Turn any box you want facing the other way, then set the load once everyone is clear.';
      if (onFoot_ && !busy(run)) {
        for (const t of ['brace', 'graft'] as const) if (where(run, t) === 'row' && nextBed(run) >= 0) T(`load-${t}`, `Load ${NAME[t]} next`, P(ROW[t].x, ROW[t].z - 1.7), 1.2);
        if (truck) for (const t of aboard) T(`turn-${t}`, `${cap(NAME[t])} leans to the ${run.text[`face.${t}`]} · turn it`, onCar(truck, 1.9, BED_Z[bedIndex(run, t)]), .9);
        if (truck && firstTwo(run)) T('set', 'Set the load', onCar(truck, -2.2, 3.4), 1.1);
      }
    } else if (stage === 'trial') {
      const out = !run.flags.turned;
      phase = out ? 'Drive the flatbed up Orchard Lane to the Salt Lane corner, at walking pace under the gate oak and the phone wire.'
        : 'Bring it back down the same careful way and into the bay.';
      if (!inTruck && truck) T('drive', 'Get in the flatbed', onCar(truck, -1.9, -2.1), 1.6);
      if (inTruck) T(out ? 'corner' : 'bay', out ? 'Salt Lane corner: turn round here' : 'Back into the bay', out ? TRIAL_TURN : TRUCK_BAY, out ? 11 : 6, true);
    } else if (stage === 'tags') {
      phase = run.flags.tagsRead ? 'Dev objects to the frame tree going. Halt it, load it with his objection written down, or take Marta\'s paid instruction.' : 'Now the left one. Look at the release tags first.';
      if (onFoot_) {
        if (!run.flags.tagsRead) T('tags', 'Read the three release tags', P(ROW.frame.x, ROW.frame.z - 1.7), 1.2);
        else {
          T('halt', 'Halt the third load: the frame tree stays', near(dev, DEV_SPOT, 1.2, -.9), 1.1);
          T('object-load', "Load it, with Dev's objection written on the tag", P(ROW.frame.x - .9, ROW.frame.z - 2.2), 1.1);
          T('full', "Take Marta's paid full-load instruction", near(marta, MARTA_DESK, -1.2, .4), 1.1);
        }
      }
    } else if (stage === 'set') {
      const needs = run.text.custody !== 'row' && where(run, 'frame') === 'row' && !lost(run, 'frame');
      phase = busy(run) ? 'Pip is walking the frame tree up the ramp.' : needs ? 'The frame tree goes on last.' : 'Set the load once everyone is clear, and leave the truck parked.';
      if (onFoot_ && !busy(run)) {
        if (needs && !present({ s, run, record }, 'pip')) T('load-frame', 'Walk the frame tree up the ramp yourself', P(ROW.frame.x, ROW.frame.z - 1.7), 1.2);
        if (!needs && truck) T('set', 'Set the load', onCar(truck, -2.2, 3.4), 1.1);
        if (truck && !needs) for (const t of onBed(run)) if (t === 'frame') T(`turn-${t}`, `${cap(NAME[t])} leans to the ${run.text[`face.${t}`]}`, onCar(truck, 1.9, BED_Z[bedIndex(run, t)]), .9);
      }
    }
  } else if (ep === 1) {
    if (stage === 'papers') {
      phase = "Read Odile's agreement and Dev's release.";
      if (onFoot_) {
        if (!run.flags['read.agreement']) T('read-agreement', "Read Odile's agreement", near(odile, ODILE_DESK, -1.1, .3), 1.2);
        if (!run.flags['read.release']) T('read-release', "Read Dev's release", near(dev, DEV_SPOT, 1.1, -.6), 1.2);
      }
    } else if (stage === 'admit') {
      phase = 'Ask Marta what she promised, and why.';
      if (onFoot_) T('ask-marta', 'Ask Marta what she promised', near(marta, MARTA_DESK, 1.1, .4), 1.2);
    } else if (stage === 'plan' || stage === 'demo') {
      const chosen = run.text.plan as Plan | undefined;
      phase = stage === 'plan' ? (chosen ? 'Marta, Dev and Odile walk the plan.' : 'Pick a plan on the board: what stays, what goes to Kiln Bank, what goes to a public bed.')
        : busy(run) ? 'Pip is moving the boxes onto the chalked pads.' : `Plan: ${chosen === 'retain' ? 'two stay, Odile gets the graft tree' : chosen === 'shared' ? 'two to the public bed, one stays' : 'all three to Kiln Bank'}. Lay it out on the pads, or pick another.`;
      if (onFoot_ && !busy(run)) {
        const devGone = dead({ run, record }, 'dev');
        const opts: [Plan, string, number][] = [['retain', 'Plan: the frame and brace stay; Odile gets the graft tree', -1.2], ['shared', 'Plan: two trees to a public bed, one stays', 0], ['whole', 'Plan: all three to Kiln Bank, as sold', 1.2]];
        for (const [p, label, dz] of opts) if (p !== chosen && !(p === 'shared' && devGone)) T(`plan-${p}`, label, P(PLAN_AT.x + 1.5, PLAN_AT.z + dz), .8);
        if (stage === 'demo' && chosen) T('demo', 'Lay the boxes out on the pads', rampAt, 1.4);
      }
    } else if (stage === 'turn') {
      if (!run.flags.reloaded) {
        phase = busy(run) ? 'Pip is loading what is leaving, last stop first.' : 'Load what is leaving, then try a loaded turn.';
        if (onFoot_ && !busy(run)) T('reload', 'Load what is leaving', rampAt, 1.4);
      } else {
        phase = run.flags.bend ? 'Back into the bay.' : 'Take the loaded flatbed up to the lane bend and back into the bay.';
        if (!inTruck && truck) T('drive', 'Get in the flatbed', onCar(truck, -1.9, -2.1), 1.6);
        if (inTruck) T(run.flags.bend ? 'bay' : 'bend', run.flags.bend ? 'Back into the bay' : 'The lane bend', run.flags.bend ? TRUCK_BAY : TURN_POINT, run.flags.bend ? 6 : 7, true);
      }
    } else if (stage === 'agree') {
      const chosen = planOf(run), devAlive = !dead({ run, record }, 'dev');
      phase = chosen === 'whole' ? (devAlive ? "Odile insists on all three. Dev will release the frame tree only for credit and his share in writing, or it goes over his objection." : "Dev can't sign anything now. It goes over his last word, or not at all.")
        : chosen === 'shared' && !devAlive ? "Dev can't consent to a public bed now. Two trees go home; Odile takes the graft tree." : 'Get it signed.';
      if (onFoot_) {
        const at = near(odile ?? dev, PLAN_SPOTS.odile, 1.2, 0);
        if (chosen !== 'whole') T('sign', chosen === 'retain' || !devAlive ? 'Sign: two trees home, the graft to Odile' : 'Sign: two trees to the public bed', at, 1.1);
        if (chosen === 'whole' && devAlive) T('release', "Dev's release: credit and his share, in writing", at, 1.1);
        if (chosen === 'whole') T('over', 'Proceed over his objection', P(at.x, at.z + 1.4), 1.1);
        if (chosen === 'shared' && devAlive && !run.flags.contribution && s.player.cash >= CONTRIBUTION) T('contribute', `Put $${CONTRIBUTION} of your own toward the bed · optional · you have $${Math.floor(s.player.cash)}`, P(at.x, at.z - 1.4), 1.1);
      }
    }
  } else if (d) {
    if (stage === 'set' || stage === 'recap') {
      phase = busy(run) ? 'Pip is sorting the load: what stays goes to the row, what leaves goes on.' : sorted(run) ? 'Set the load once everyone is clear.' : 'Sort the load to the agreement.';
      if (onFoot_ && !busy(run)) {
        if (!sorted(run) && !present({ s, run, record }, 'pip')) T('sort', 'Sort the load yourself', rampAt, 1.4);
        if (sorted(run) && truck) T('set', 'Set the load', onCar(truck, -2.2, 3.4), 1.1);
      }
    } else if (stage === 'drive') {
      const coming = (['marta', 'dev', 'pip'] as const).some(slot => { const a = person_(slot); return !!a && a.health > 0 && a.mode !== 'riding'; });
      phase = truck && coming && gap(truck, TRUCK_BAY) < 40 ? `Marta, Dev and Pip are climbing into the cab. Wait for them, then drive the load to ${d.name}.`
        : `Drive the load to ${d.name}. Walking pace under the low places.`;
      if (!inTruck && truck) T('drive', 'Get in the flatbed', onCar(truck, -1.9, -2.1), 1.6);
      if (inTruck) T('pad', `Pull up at ${d.name}`, d.stop, 9, true);
    } else if (stage === 'setdown') {
      const left = onBed(run).length;
      phase = busy(run) ? 'A box is coming down the ramp.' : `Set each box down once. ${left} to go.`;
      if (onFoot_ && !busy(run) && left) T('unload', 'Bring the next box down', truck ? unloadAt(truck, d) : rampAt, 1.4);
    } else if (stage === 'settle') {
      phase = 'Sign the settlement with everyone who is here.';
      const me = rarePlayer(s), signer = [odile, marta].filter((a): a is NpcState => !!a && a.health > 0).sort((a, b) => gap(a, me) - gap(b, me))[0];
      if (onFoot_) T('sign', 'Sign the settlement', near(signer, d.wait, 1.1, .4), 1.2);
    } else if (stage === 'stand') {
      phase = 'Stand between the trees, if you like.';
      // Between the trees where they now stand: the new pad if anything was planted there, else the row at home.
      const here = TREES.filter(t => where(run, t).startsWith('dest:')), spots = (here.length ? here : TREES.filter(t => where(run, t) === 'row')).map(t => groundAt(run, t)).filter((p): p is Vec2 => !!p);
      const mid = here.length && d.seat ? d.seat : spots.length ? P(spots.reduce((a, p) => a + p.x, 0) / spots.length, spots.reduce((a, p) => a + p.z, 0) / spots.length) : d.slots[0];
      const out = here.length ? unit(mid, d.stop) : P(0, -1);
      if (onFoot_) T('stand', 'Stand between the trees', P(mid.x + out.x * 1.1, mid.z + out.z * 1.1), 1.3);
    }
  }
  return { phase, progress, props, actors, targets: v.paused ? [] : targets };
}

registerLong(ID, {
  setup, step, use, scene, policy, warning, withdraw, where: whereNow,
  cast: () => CAST,
});
