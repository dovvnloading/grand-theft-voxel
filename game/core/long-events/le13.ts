import { registerLong, type LongPolicy, type LongScene, type LongViewCtx } from './registry';
import {
  alight, car, cast, chapterEnd, conclude, dead, decide, drive, face, fate, gap, goto, note, notice, onFoot, parkedAt,
  person, playerCar, prop, rarePlayer, say, slotId, stageName, stopped, target, vehicle, walk, wear, who, type LongCtx,
} from './kit';
import type { RareCastView, RarePropView, RareRecord, RareRun, RareTarget } from '../../rare-types';
import type { GameState, NpcState, Vec2, VehicleState } from '../types';

/**
 * LE13 — The Light on Salt Lane. Kian, Cora Fenwick's three approach lamps on the last bend of Salt Lane, her son
 * Joss's yard traffic, and Edwin Shaw's pickup on the lower turnout.
 * Facts (text): lampA bend|hedge, lampB turnout|landing|yard, lampC dark|steady|slow, path confront|restitution|paid,
 * settled, work, worker, loader (yard|pad|returned), compactor (bed|pad|yard|lost|returned).
 * Flags: crate, jossIn, loaderDown, tool, top, trialPassed, theftKnown, admitted, insp.<loader|compactor|load>,
 * repositioned, parked, returnPad, pickupAsked, edwinUp, edwinBooked, lit, drums, guiding, refuge, handoff, recovered,
 * broken.<A|B|C>, threat, sub.flat, lost.flat. Values: walkI, homeI, guideI, workT, edwinHp, cond.lamp<A|B|C>.
 */
const ID = 'LE13';
type Memory = { text: Record<string, string>; flags: Record<string, boolean>; values: Record<string, number> };
type Lamp = 'A' | 'B' | 'C';
type Ending = 'public_light' | 'quiet_restitution' | 'paid_silence';
const LAMPS: readonly Lamp[] = ['A', 'B', 'C'];
const CAST = ['cora', 'joss', 'ruth', 'edwin'] as const;
const FULL: Record<string, string> = { cora: 'Cora Fenwick', joss: 'Joss Fenwick', ruth: 'Ruth Calder', edwin: 'Edwin Shaw' };
const P = (x: number, z: number): Vec2 => ({ x, z });
const toward = (from: Vec2, to: Vec2): number => Math.atan2(to.x - from.x, from.z - to.z);
const W = -Math.PI / 2, E = Math.PI / 2;

// ── Salt Lane ────────────────────────────────────────────────────────────────
// The gravel lane runs down from (831,-558) through the bend at (792,-578) to the landing yard at (747,-586); the water
// starts west of x 732 here. Everything authored sits on the dry side, beside the lane rather than in it.
const LANE_HEAD = P(826, -560.6), LANDING = P(748, -583.4);
const LOOKS: readonly Vec2[] = [P(816.2, -561.1), P(790.2, -574.4), P(779.5, -575.2)];
const LOOK_CUES = ['le13.v1.walk-head', 'le13.v1.walk-bend', 'le13.v1.walk-turnout'];
// Lamp pads: the post at the bend or back by the hedge, the hood where the turnout forks off, the low lamp at the turnout.
const POST_BEND = P(794.1, -582.2), POST_HEDGE = P(804, -566.6), HOOD_PAD = P(784, -583.4), LOW_PAD = P(776.4, -570.4);
const TURNOUT = P(777.6, -574.4);
const CRATE_AT = P(777.2, -573.4), CRATE_ASIDE = P(782.9, -570.2);
const BOARD = P(783.6, -572.6), STOOL = P(781.5, -571.2), CORA_STOOL = P(781.3, -572.4), CORA_BOARD = P(783.4, -574.4);
const TOOL = P(785.3, -584.4);
// The landing yard (the clay lot at 744,-583): Joss's bay on its open north side, clear of the shellfish ute parked at
// 747,-579 and the winch at 736,-582; the first machine under its tarp by the winch; the return pad chalked in the
// north-east corner.
const YARD_BAY = P(741.2, -573.6), LOADER_AT = P(738.6, -578.4), RETURN_PAD = P(752.4, -572.4), JOSS_GATE = P(757.6, -579.4);
const JOSS_START = P(846, -555.8);
const JOSS_IN: readonly Vec2[] = [P(831, -558), P(812, -567.7), P(792, -578), P(776, -579.6), P(762, -581), P(755.4, -578.4), P(750.6, -575.2), P(746.2, -573.8), YARD_BAY];
// Chapter two: the flatbed stands across the public turnout; Ruth waits at its edge.
const ACROSS = P(777.6, -575.4), RUTH_AT = P(784.6, -576.6), JOSS_TAIL = P(779.9, -571);
// Chapter three: Edwin's pickup nose-in on the soft verge of the lower turnout, the dry path up to the turnout,
// the drums across it, and the hard pad his pickup is rolled onto.
const EDWIN_CAR = P(761.5, -597), EDWIN_WAIT = P(764.4, -595.2), EDWIN_MEET = P(781.2, -577.4);
const DRY_PATH: readonly Vec2[] = [P(764.8, -591.6), P(766.4, -586.8), P(769.6, -582.8), P(774.2, -578.6), P(780.4, -576)];
const REFUGE = DRY_PATH[DRY_PATH.length - 1];
const DRUMS = P(765.6, -589.2), RECOVER_PAD = P(771, -589.6), LOOK = P(790.6, -574.6);
const AIM: Record<string, Vec2> = { turnout: TURNOUT, landing: P(741, -586), yard: YARD_BAY };
const LABEL: Record<Lamp, string> = { A: 'the post lamp', B: 'the hood lamp', C: 'the low lamp' };

// ── Facts ────────────────────────────────────────────────────────────────────
const lampAt = (m: Memory, k: Lamp): Vec2 => k === 'A' ? (m.text.lampA === 'bend' ? POST_BEND : POST_HEDGE) : k === 'B' ? HOOD_PAD : LOW_PAD;
/** The first lamp that would mislead a stranger coming down the lane, if any. */
function misleading(m: Memory): Lamp | undefined {
  if (m.text.lampA !== 'bend') return 'A';
  if (m.text.lampB !== 'turnout') return 'B';
  if (m.text.lampC !== 'slow') return 'C';
  return undefined;
}
type Live = { s: GameState; run: RareRun; record?: RareRecord };
/** On their feet and unhurt: a hurt adult stops working and leaves the heavy lifting to Kian. */
const present = (c: Live, slot: string): boolean => { const a = who(c, slot); return !!a && a.health > 0 && fate(c, slot) !== 'hurt'; };
const living = (c: Live, slot: string): boolean => !dead(c, slot);
const flat = (c: LongCtx): VehicleState | undefined => vehicle(c, 'flat');
const pickup = (c: LongCtx): VehicleState | undefined => vehicle(c, 'edwin');
/** A point in a vehicle's own frame (+x its right flank, +z towards the tail). */
const onCar = (v: { x: number; z: number; heading: number }, lx: number, lz: number): Vec2 => ({
  x: v.x + lx * Math.cos(v.heading) - lz * Math.sin(v.heading), z: v.z + lx * Math.sin(v.heading) + lz * Math.cos(v.heading),
});
function patternLine(m: Memory): string {
  const post = m.text.lampA === 'bend' ? 'the post at the bend' : 'the post back by the hedge';
  const hood = m.text.lampB === 'turnout' ? 'the hood pointing into the turnout' : m.text.lampB === 'yard' ? "the hood pointing at Joss's yard" : 'the hood pointing on down to the landing';
  const low = m.text.lampC === 'slow' ? 'the low lamp swinging slow at the turnout' : m.text.lampC === 'steady' ? 'the low lamp steady at the turnout' : 'the low lamp dark';
  return `${post}, ${hood}, ${low}`;
}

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
function begin(c: LongCtx, id: string, slot: string): void { c.run.text.work = id; c.run.text.worker = slot; c.run.values.workT = 0; }
/** Timed handwork at a spot; Kian's own work counts only while he stays beside it. The clock is a saved fact. */
function labour(c: LongCtx, spot: Vec2, look: Vec2, seconds: number, dt: number): boolean {
  const m = c.run, slot = m.text.worker ?? 'kian';
  if (slot === 'kian') { if (gap(rarePlayer(c.s), spot) > 3.4 || !onFoot(c)) return false; }
  else if (!stand(c, slot, spot, look, dt)) return false;
  m.values.workT = Math.round(((m.values.workT ?? 0) + dt) * 1000) / 1000;
  if (m.values.workT < seconds) return false;
  delete m.text.work; delete m.text.worker; delete m.values.workT;
  return true;
}
/** Cora's flatbed, or the one she borrows from the dairy once hers is wrecked. */
function ensureFlat(c: LongCtx, p: Vec2, heading: number): VehicleState | undefined {
  const m = c.run;
  const old = flat(c);
  if (m.flags['lost.flat'] || old && old.health <= 0) {
    const n = (m.values.subs ?? 0) + 1;
    m.values.subs = n; m.text['car.flat'] = `${slotId(ID, 'flat')}-sub${n}`; m.flags['lost.flat'] = false; m.flags['sub.flat'] = true;
    notice(c, 'A borrowed flatbed from the dairy stands in for the wrecked one.');
  }
  return car(c, 'flat', 'harbor-flatbed', p, heading);
}
function ensurePickup(c: LongCtx): VehicleState | undefined {
  const m = c.run;
  if (m.flags['lost.edwin']) return undefined;
  const v = car(c, 'edwin', 'workhorse', m.flags.recovered ? RECOVER_PAD : EDWIN_CAR, m.flags.recovered ? E : .35);
  if (v && m.values.edwinHp === undefined) m.values.edwinHp = 34;
  if (v && v.health > (m.values.edwinHp ?? 34)) v.health = m.values.edwinHp ?? 34;
  return v;
}
/** Edwin's pickup is his living: if it is wrecked, the recovery carries his fencing gear instead. */
function watchPickup(c: LongCtx): void {
  const m = c.run, v = pickup(c);
  if (!v || v.health > 0 || m.flags['lost.edwin']) return;
  m.flags['lost.edwin'] = true;
  notice(c, "Edwin's pickup is wrecked. Whatever is recovered now is his fencing gear.");
  note(c, `Edwin Shaw's pickup was wrecked during chapter ${m.episode + 1}.`);
}
/** Lamps take real damage from cars and rounds; a broken one gets a taped temporary marker and stays broken. */
function watchLamps(c: LongCtx, dt: number): void {
  const m = c.run;
  for (const k of LAMPS) {
    if (m.flags[`broken.${k}`]) continue;
    if (wear(c, `lamp${k}`, lampAt(m, k), dt) <= 0) {
      m.flags[`broken.${k}`] = true; say(c, 'le13.shared.object-loss', { repeat: true });
      note(c, `${LABEL[k][0].toUpperCase()}${LABEL[k].slice(1)} was broken during chapter ${m.episode + 1}; a temporary marker is taped to its post.`);
    }
  }
}
/** The flatbed's condition is a saved fact; a wreck loses whatever was strapped to it. */
function watchFlat(c: LongCtx): void {
  const m = c.run, v = flat(c);
  if (!v || v.health > 0 || m.flags['lost.flat']) return;
  m.flags['lost.flat'] = true; say(c, 'le13.shared.vehicle-loss', { urgent: true });
  if (m.text.compactor === 'bed') { m.text.compactor = 'lost'; note(c, 'The flatbed was wrecked with the Brennan compactor strapped to it. That machine is lost.'); }
  else note(c, `Cora's flatbed was wrecked during chapter ${m.episode + 1}.`);
  if (m.episode === 1) m.flags.parked = true;
}

// ── Setup ────────────────────────────────────────────────────────────────────
function setup(c: LongCtx, fresh: boolean): boolean {
  const m = c.run, ep = m.episode, stage = stageName(c), tag = `rare-${ID.toLowerCase()}-`;
  if (fresh) {
    // Each chapter stages its own people afresh: nobody is left standing where the last visit ended.
    c.s.peds = c.s.peds.filter(p => !p.id.startsWith(tag));
    m.actors = m.actors.filter(id => !id.startsWith(tag));
    delete m.text.work; delete m.text.worker; delete m.values.workT;
    for (const k of Object.keys(m.values)) if (k.startsWith('drive.')) delete m.values[k];
  }
  const at = (slot: string, p: Vec2, h = 0): NpcState | undefined => dead(c, slot) ? undefined : person(c, slot, p, h);
  if (ep === 0) {
    if (fresh) { m.text.lampA ??= 'hedge'; m.text.lampB ??= 'landing'; m.text.lampC ??= 'dark'; m.values.walkI = 0; }
    at('cora', CORA_STOOL, toward(CORA_STOOL, LOOKS[1]));
    if (m.flags.jossIn) {
      const v = ensureFlat(c, YARD_BAY, W);
      if (!v && !m.flags['lost.flat']) return false;
      at('joss', JOSS_GATE, toward(JOSS_GATE, TURNOUT));
    } else if (stage === 'joss' && !fresh) {
      // A resumed arrival starts again from the top of the lane.
      const v = ensureFlat(c, JOSS_START, -1.42);
      if (v) { place(v, JOSS_START, -1.42); m.values['drive.joss'] = 0; delete m.values['drive.joss.v']; }
      const j = at('joss', JOSS_START);
      if (j && v) { j.mode = 'riding'; j.vehicleId = v.id; }
    }
    return true;
  }
  if (ep === 1) {
    if (fresh) {
      m.text.lampB = 'yard'; m.text.compactor = 'bed'; m.text.loader = 'yard';
      const v = ensureFlat(c, ACROSS, 0);
      if (!v) return false;
      place(v, ACROSS, 0);
    } else if (!flat(c) && !m.flags['lost.flat'] && !m.flags.parked) ensureFlat(c, ACROSS, 0);
    at('cora', CORA_STOOL, toward(CORA_STOOL, TURNOUT));
    at('joss', stage === 'arrive' || stage === 'admit' ? JOSS_TAIL : JOSS_GATE, toward(JOSS_TAIL, ACROSS));
    at('ruth', RUTH_AT, toward(RUTH_AT, ACROSS));
    if (stage === 'edwin') ensurePickup(c);
    if (stage === 'edwin' && !m.flags.edwinBooked) at('edwin', m.flags.edwinUp ? EDWIN_MEET : EDWIN_WAIT, toward(EDWIN_WAIT, EDWIN_MEET));
    return true;
  }
  if (fresh) {
    if (m.text.compactor === 'bed') m.text.compactor = m.text.path === 'paid' ? 'yard' : 'pad';
    if (m.text.lampB === 'yard' && m.text.path !== 'paid') m.text.lampB = 'turnout';
  }
  const v = ensureFlat(c, m.flags.handoff ? TURNOUT : YARD_BAY, W);
  if (fresh && v) place(v, YARD_BAY, W);
  if (!v) return false;
  const car_ = ensurePickup(c);
  if (fresh && car_ && !m.flags.recovered) place(car_, EDWIN_CAR, .35);
  at('cora', CORA_STOOL, toward(CORA_STOOL, TURNOUT));
  if (m.text.path !== 'confront' || stage !== 'settle') at('joss', JOSS_GATE, toward(JOSS_GATE, TURNOUT));
  at('edwin', m.flags.refuge ? REFUGE : m.flags.guiding ? DRY_PATH[Math.max(0, (m.values.guideI ?? 0) - 1)] ?? EDWIN_WAIT : EDWIN_WAIT, toward(EDWIN_WAIT, TURNOUT));
  return true;
}

// ── Step ─────────────────────────────────────────────────────────────────────
function harmGate(c: LongCtx): boolean {
  const m = c.run;
  if (dead(c, 'cora')) {
    say(c, 'le13.end.keeper_lost');
    conclude(c, 'keeper_lost', 0, `Cora Fenwick was killed during chapter ${m.episode + 1}. The lamps stand untended: ${patternLine(m)}, a temporary marker taped to the post.`);
    return true;
  }
  if (dead(c, 'edwin') && (m.episode === 2 || m.flags.edwinUp)) {
    say(c, 'le13.end.recovery_lost');
    conclude(c, 'recovery_lost', 0, `Edwin Shaw was killed during chapter ${m.episode + 1}. The recovery stopped, and nobody was paid for it.${dead(c, 'joss') ? ' Joss Fenwick was killed too.' : ''}`);
    return true;
  }
  return false;
}
function step(c: LongCtx, _input: unknown, dt: number): void {
  if (harmGate(c)) return;
  if (c.s.rare.active !== c.run) return;
  const m = c.run;
  watchFlat(c);
  if (m.episode > 0) watchPickup(c);
  watchLamps(c, dt);
  if (m.flags.threat) { scatter(c, dt); return; }
  // Police on the lane: everybody stands still until it has passed.
  if (c.s.wanted.phase !== 'clear') return;
  if (m.episode === 0) stepOne(c, dt); else if (m.episode === 1) stepTwo(c, dt); else stepThree(c, dt);
}

// ── Chapter 1: a way home ────────────────────────────────────────────────────
function stepOne(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c);
  if (stage === 'walk') {
    // Cora walks the approach a pace behind Kian, to the last place he stopped to look.
    const i = Math.min(2, Math.max(0, (m.values.walkI ?? 0) - 1));
    if ((m.values.walkI ?? 0) > 0) stand(c, 'cora', P(LOOKS[i].x + 1.4, LOOKS[i].z + .6), LOOKS[Math.min(2, i + 1)], dt);
    return;
  }
  if (stage === 'place') { stand(c, 'cora', CORA_BOARD, BOARD, dt); return; }
  if (stage === 'joss') { stepArrival(c, dt); return; }
  if (stage === 'trial') { stand(c, 'cora', CORA_BOARD, TURNOUT, dt); stand(c, 'joss', JOSS_GATE, TURNOUT, dt); stepTrial(c); return; }
  if (stage === 'home') {
    stand(c, 'joss', JOSS_GATE, TURNOUT, dt);
    // The all-home round: the low lamp, the hood, the post, then the words to the empty lane.
    const route = [P(LOW_PAD.x + 1.1, LOW_PAD.z - .4), P(HOOD_PAD.x + 1.1, HOOD_PAD.z + .9), P(lampAt(m, 'A').x - 1.1, lampAt(m, 'A').z + .9)];
    const i = m.values.homeI ?? 0;
    if (i < route.length) { if (stand(c, 'cora', route[i], lampAt(m, (['C', 'B', 'A'] as const)[i]), dt)) m.values.homeI = i + 1; return; }
    if (!m.flags.allHome) { m.flags.allHome = true; say(c, 'le13.v1.home'); m.values.homeT = 0; return; }
    m.values.homeT = (m.values.homeT ?? 0) + dt;
    if (m.values.homeT >= 3) chapterEnd(c, summaryOne(m));
  }
}
function stepArrival(c: LongCtx, dt: number): void {
  const m = c.run;
  stand(c, 'cora', CORA_BOARD, TURNOUT, dt);
  if (!m.flags.jossIn) {
    let v = flat(c);
    if (!v) {
      v = ensureFlat(c, JOSS_START, -1.42);
      if (!v) return;
      place(v, JOSS_START, -1.42);
      const j = person(c, 'joss', JOSS_START);
      if (j) { j.mode = 'riding'; j.vehicleId = v.id; }
    }
    const j = who(c, 'joss');
    if (!j || j.health <= 0 || j.vehicleId !== v.id || v.health <= 0) {
      // Nobody at the wheel any more, or the flatbed is wrecked: it stops where it is, and the machine comes off there.
      if (v.health > 0) { v.vx = 0; v.vz = 0; v.speed = 0; }
      if (j && j.health > 0 && j.mode === 'riding' && !alight(c, j, v)) return;
      m.flags.jossIn = true; return;
    }
    if (drive(c, v, JOSS_IN, 'joss', dt, { pace: 6, heading: W }) !== 'arrived') return;
    if (!alight(c, j, v)) return;
    m.flags.jossIn = true; say(c, 'le13.v1.joss-arrive');
    return;
  }
  if (!m.flags.loaderDown) {
    if (!busy(m)) {
      if (present(c, 'joss')) begin(c, 'unload', 'joss');
      else return;  // Kian unloads it himself (the 'unload' target).
    }
    const v = flat(c), tail = v ? onCar(v, 0, 4.6) : YARD_BAY;
    if (busy(m, 'unload') && labour(c, tail, LOADER_AT, 4, dt)) unloaded(c);
    return;
  }
  stand(c, 'joss', JOSS_GATE, TURNOUT, dt);
}
function unloaded(c: LongCtx): void {
  const m = c.run;
  m.flags.loaderDown = true; m.text.loader = 'yard';
  say(c, 'le13.v1.joss-unload'); say(c, 'le13.v1.dont-worry');
  goto(c, 'trial', 'le13.v1.trial-start');
}
function stepTrial(c: LongCtx): void {
  const m = c.run, ride = playerCar(c.s);
  if (!ride) return;
  const usable = ride.id === flat(c)?.id || m.flags['lost.flat'];
  if (!usable) return;
  if (!m.flags.top && gap(ride, LANE_HEAD) < 9) { m.flags.top = true; say(c, 'le13.v1.trial-top', { repeat: true }); return; }
  if (!m.flags.top) return;
  if (stopped(ride) && gap(ride, LANDING) < 11) {
    // Stopping at the landing is what the hood tells a stranger while it points there; otherwise the lamps were ignored.
    m.flags.top = false;
    if (m.text.lampB !== 'turnout') { say(c, 'le13.v1.trial-hood', { repeat: true }); goto(c, 'place'); }
    else say(c, 'le13.v1.trial-landing', { repeat: true });
    return;
  }
  if (!parkedAt(c, TURNOUT, 6)) return;
  const wrong = misleading(m);
  m.flags.top = false;
  if (!wrong) {
    m.flags.trialPassed = true; say(c, 'le13.v1.trial-pass');
    note(c, `The trial passed: ${patternLine(m)}.`);
    goto(c, 'home');
    return;
  }
  say(c, `le13.v1.trial-${wrong === 'A' ? 'post' : wrong === 'B' ? 'hood' : 'low'}`, { repeat: true });
  goto(c, 'place');
}

// ── Chapter 2: the other traffic ────────────────────────────────────────────
/** What Kian walks into: said once, before anything anyone says to him. */
function arrive(c: LongCtx): void { if (!c.run.flags.arriveSaid) { c.run.flags.arriveSaid = true; say(c, 'le13.v2.arrive'); } }
function stepTwo(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c);
  arrive(c);
  stand(c, 'cora', stage === 'admit' ? CORA_BOARD : CORA_STOOL, TURNOUT, dt);
  if (stage !== 'edwin') stand(c, 'ruth', RUTH_AT, ACROSS, dt);
  const v = flat(c);
  if (stage === 'arrive' || stage === 'admit' || stage === 'inspect') stand(c, 'joss', v && !m.flags.parked ? onCar(v, 0, 4.4) : JOSS_GATE, v ?? TURNOUT, dt);
  else stand(c, 'joss', JOSS_GATE, TURNOUT, dt);
  if (stage === 'separate') {
    if (!m.flags.parked && (m.flags['lost.flat'] || parkedAt(c, YARD_BAY, 6, 'flat'))) {
      m.flags.parked = true; if (!m.flags['lost.flat']) say(c, 'le13.v2.park');
    }
    if (m.flags.parked && m.flags.repositioned && m.flags.returnPad && onFoot(c)) goto(c, 'choose', 'le13.v2.choose');
    return;
  }
  if (stage === 'edwin') {
    if (!m.flags.edwinUp) {
      ensurePickup(c);
      const e = who(c, 'edwin') ?? person(c, 'edwin', EDWIN_WAIT, toward(EDWIN_WAIT, EDWIN_MEET));
      if (!e) return;
      if (stand(c, 'edwin', EDWIN_MEET, rarePlayer(c.s), dt, 1.3) || gap(e, rarePlayer(c.s)) < 2.5) { m.flags.edwinUp = true; say(c, 'le13.v2.edwin'); }
      return;
    }
    stand(c, 'edwin', EDWIN_MEET, rarePlayer(c.s), dt);
  }
}

// ── Chapter 3: keep one lit ─────────────────────────────────────────────────
function jossHelps(c: LongCtx): boolean { return present(c, 'joss') && c.run.text.path !== 'confront'; }
function stepThree(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c);
  if (stage === 'recap') { goto(c, 'markers'); return; }
  stand(c, 'cora', stage === 'markers' || stage === 'settle' ? CORA_BOARD : CORA_STOOL, TURNOUT, dt);
  if (busy(m, 'drums')) {
    if (labour(c, P(DRUMS.x + .9, DRUMS.z + .9), DRUMS, m.text.worker === 'kian' ? 3.5 : 4, dt)) drumsMoved(c);
  } else if (stage !== 'settle' || m.text.path !== 'confront') stand(c, 'joss', JOSS_GATE, TURNOUT, dt);
  if (stage === 'guide' || stage === 'obstruction' || stage === 'markers') {
    if (!m.flags.guiding) { stand(c, 'edwin', EDWIN_WAIT, pickup(c) ?? EDWIN_CAR, dt); return; }
    guideEdwin(c, dt);
    return;
  }
  stand(c, 'edwin', REFUGE, TURNOUT, dt);
  if (stage === 'replacement' && m.flags['lost.flat']) ensureFlat(c, YARD_BAY, W);
  if (stage === 'replacement' && !m.flags.handoff && parkedAt(c, TURNOUT, 6, 'flat')) {
    m.flags.handoff = true; say(c, 'le13.v3.handoff');
    note(c, "Kian brought the flatbed round to the turnout for Edwin to work out of while his pickup is seen to.");
    goto(c, 'recover');
    return;
  }
  if (busy(m, 'recover')) {
    const car_ = pickup(c);
    if (labour(c, car_ ? onCar(car_, 1.9, 0) : EDWIN_CAR, car_ ?? EDWIN_CAR, 4, dt)) recovered(c);
  }
}
function drumsMoved(c: LongCtx): void {
  const m = c.run;
  m.flags.drums = true;
  note(c, m.flags['drums.joss'] ? 'Joss moved his own drums off the dry path to the chalked pad.' : 'Kian moved the drums off the dry path to the chalked pad.');
  goto(c, 'guide', 'le13.v3.edwin-meet');
}
/** Edwin walks the dry path only while Kian is close by and leading; he never cuts across the soft ground. */
function guideEdwin(c: LongCtx, dt: number): void {
  const m = c.run, e = who(c, 'edwin');
  if (!e || e.health <= 0 || m.flags.refuge) return;
  const i = Math.min(DRY_PATH.length - 1, m.values.guideI ?? 0), next = DRY_PATH[i], me = rarePlayer(c.s);
  if (gap(me, e) > 7 || !onFoot(c)) { e.moving = false; face(e, me); return; }
  if (walk(c, e, next, dt, 1.25, .35)) {
    m.values.guideI = i + 1;
    if (i + 1 >= DRY_PATH.length) {
      m.flags.refuge = true; m.flags.guiding = false; say(c, 'le13.v3.refuge');
      note(c, 'Kian walked Edwin up the dry path from the lower turnout to solid ground at the turnout.');
      goto(c, 'replacement', 'le13.v3.replacement');
    }
  }
}
function recovered(c: LongCtx): void {
  const m = c.run, found = pickup(c), car_ = found && found.health > 0 ? found : undefined;
  if (car_) {
    m.values.edwinHp = Math.round(car_.health);
    if (gap(car_, RECOVER_PAD) > 3) place(car_, RECOVER_PAD, E);
  }
  m.flags.recovered = true;
  say(c, 'le13.v3.recover');
  note(c, car_ ? `Edwin's pickup is on the hard pad, condition ${Math.round(car_.health)} of 100 as it was found.` : "Edwin's pickup was wrecked; his fencing gear went onto the flatbed.");
  goto(c, 'settle', 'le13.v3.settle');
}

// ── Use ──────────────────────────────────────────────────────────────────────
function use(c: LongCtx, id: string): void {
  const m = c.run;
  if (id === 'calm') { m.flags.threat = false; notice(c, 'Everyone waits until the weapon is away.'); return; }
  if (m.flags.threat || c.s.wanted.phase !== 'clear') return;
  if (m.episode === 0) useOne(c, id); else if (m.episode === 1) useTwo(c, id); else useThree(c, id);
}
function useOne(c: LongCtx, id: string): void {
  const m = c.run;
  if (id.startsWith('look-')) {
    const i = m.values.walkI ?? 0;
    if (id !== `look-${i + 1}`) return;
    m.values.walkI = i + 1; say(c, LOOK_CUES[i]);
    if (i === 1) note(c, 'Below the bend the hedge hides the turnout: the yard light is the only thing a stranger can see.');
    if (i + 1 >= LOOKS.length) goto(c, 'place', 'le13.v1.place');
    return;
  }
  if (id === 'explain') { say(c, 'le13.v1.explain', { repeat: true }); return; }
  if (id === 'tool') {
    if (m.flags.tool) return;
    m.flags.tool = true; say(c, 'le13.v1.tool');
    note(c, "A Varn 300 quick-hitch pin lay by the hood lamp's stand, the same model as the machine Joss brought in.");
    return;
  }
  if (id === 'unload') { if (!busy(m)) begin(c, 'unload', 'kian'); return; }
  if (stageName(c) !== 'place') return;
  if (id === 'post') { m.text.lampA = m.text.lampA === 'bend' ? 'hedge' : 'bend'; say(c, `le13.v1.post-${m.text.lampA}`, { repeat: true }); return; }
  if (id === 'hood') { m.text.lampB = m.text.lampB === 'turnout' ? 'landing' : 'turnout'; say(c, `le13.v1.hood-${m.text.lampB}`, { repeat: true }); return; }
  if (id === 'crate') { m.flags.crate = true; say(c, 'le13.v1.crate'); return; }
  if (id === 'low' && m.flags.crate) { m.text.lampC = m.text.lampC === 'slow' ? 'steady' : 'slow'; say(c, `le13.v1.low-${m.text.lampC}`, { repeat: true }); return; }
  if (id === 'ready' && m.flags.crate && m.text.lampC !== 'dark') {
    if (m.flags.jossIn) goto(c, 'trial', 'le13.v1.trial-start');
    else goto(c, 'joss');
  }
}
function useTwo(c: LongCtx, id: string): void {
  const m = c.run, stage = stageName(c);
  if (stage === 'arrive' && id === 'listen') {
    arrive(c);
    if (present(c, 'ruth') && living(c, 'joss')) say(c, 'le13.v2.owner');
    else notice(c, "Ruth Calder's question stands without an answer: where did the Varn 300 come from?");
    m.flags.theftKnown = true;
    note(c, "Ruth Calder asked Joss where the Varn 300 came from. Joss said an auction up the coast, and could not name it.");
    goto(c, 'admit');
    return;
  }
  if (stage === 'admit' && id === 'ask-cora') {
    say(c, 'le13.v2.admit'); m.flags.admitted = true;
    note(c, 'Cora admits she knew the lamps were guiding stolen loads into the yard, and says the light still helped people.');
    goto(c, 'inspect');
    return;
  }
  if (stage === 'inspect' && id.startsWith('inspect-')) {
    const k = id.slice(8);
    if (m.flags[`insp.${k}`]) return;
    m.flags[`insp.${k}`] = true; say(c, `le13.v2.${id}`);
    if (['loader', 'compactor', 'load'].every(x => m.flags[`insp.${x}`])) {
      if (present(c, 'joss')) say(c, 'le13.v2.story');
      note(c, "Two machines: Ruth Calder's Varn 300 loader, and a plate compactor stencilled BRENNAN PLANT HIRE 0414. Joss's story was an auction he couldn't name.");
      goto(c, 'separate');
    }
    return;
  }
  if (stage === 'separate') {
    if (id === 'reposition' && !m.flags.repositioned) { m.flags.repositioned = true; m.text.lampB = 'turnout'; say(c, 'le13.v2.reposition'); return; }
    if (id === 'return-pad' && !m.flags.returnPad) { m.flags.returnPad = true; say(c, 'le13.v2.return-pad'); return; }
    return;
  }
  if (stage === 'choose') {
    if (id === 'ask-pickup' && living(c, 'joss') && !m.flags.pickupAsked) { m.flags.pickupAsked = true; say(c, 'le13.v2.ask-pickup'); return; }
    const path = id === 'confront' ? 'confront' : id === 'restitution' ? 'restitution' : id === 'paid' ? 'paid' : '';
    if (!path || (path !== 'confront' && !living(c, 'joss'))) return;
    decide(c, 'path', () => {
      m.text.path = path; say(c, `le13.v2.${path}`);
      if (path === 'paid') { m.flags.envelope = true; m.text.lampB = 'yard'; }
      note(c, path === 'confront' ? 'Kian said it plainly to both Fenwicks: both machines go back, and the hood stays on the turnout.'
        : path === 'restitution' ? 'Joss agreed to return both machines privately and keep the lamps lit for nothing until it is square.'
          : "Kian took Joss's envelope. The hood lamp went back to pointing at the yard.");
      goto(c, 'edwin');
    });
    return;
  }
  if (stage === 'edwin' && id === 'appointment' && m.flags.edwinUp && !m.flags.edwinBooked) {
    m.flags.edwinBooked = true; say(c, 'le13.v2.appointment');
    chapterEnd(c, summaryTwo(m));
  }
}
function useThree(c: LongCtx, id: string): void {
  const m = c.run, stage = stageName(c);
  if (stage === 'markers' && id === 'light') {
    m.flags.lit = true; say(c, 'le13.v3.markers'); if (m.text.path === 'paid') say(c, 'le13.v3.markers-paid');
    goto(c, 'obstruction', 'le13.v3.obstruction');
    return;
  }
  if (stage === 'obstruction' && id === 'drums' && !busy(m)) {
    if (jossHelps(c)) { m.flags['drums.joss'] = true; begin(c, 'drums', 'joss'); say(c, 'le13.v3.drums-joss'); }
    else { begin(c, 'drums', 'kian'); say(c, 'le13.v3.drums-kian'); }
    return;
  }
  if (stage === 'guide' && id === 'edwin' && !m.flags.guiding && !m.flags.refuge) {
    m.flags.guiding = true; m.values.guideI = 0; say(c, 'le13.v3.guide');
    return;
  }
  if (stage === 'recover' && id === 'recover' && !busy(m)) {
    const car_ = pickup(c);
    // Already off the verge (somebody drove it out), or wrecked: there is nothing left to jack.
    if (!car_ || car_.health <= 0 || gap(car_, EDWIN_CAR) > 8) { recovered(c); return; }
    begin(c, 'recover', 'kian');
    return;
  }
  if (stage === 'settle') {
    const joss = living(c, 'joss');
    const key: Ending | '' = id === 'settle-public' ? 'public_light'
      : id === 'settle-quiet' && m.text.path === 'restitution' && joss ? 'quiet_restitution'
        : id === 'settle-paid' && m.text.path === 'paid' && joss ? 'paid_silence' : '';
    if (!key) return;
    decide(c, 'settle', () => {
      m.text.settled = key;
      if (key === 'public_light') {
        if (m.flags.envelope) { m.flags.refunded = true; say(c, 'le13.v3.settle-public-refund'); }
        say(c, 'le13.v3.settle-public'); m.text.lampB = 'turnout';
      } else if (key === 'quiet_restitution') say(c, 'le13.v3.settle-quiet');
      else { say(c, 'le13.v3.settle-paid'); m.text.lampB = 'yard'; m.text.lampC = 'dark'; }
      for (const k of ['loader', 'compactor'] as const) if (m.text[k] !== 'lost' && key !== 'paid_silence') m.text[k] = 'returned';
      goto(c, 'look');
    });
    return;
  }
  if (stage === 'look' && id === 'look') {
    say(c, 'le13.v3.look');
    notice(c, `From the bend: ${patternLine(m)}${m.text.settled === 'paid_silence' ? ", and the yard lit brighter than the lane" : ''}.`);
    finish(c);
  }
}

// ── Endings ──────────────────────────────────────────────────────────────────
const EFFECT: Record<Ending, string> = { public_light: 'LE13:keeper-lantern', quiet_restitution: 'LE13:service-card', paid_silence: 'LE13:unreturned' };
function finish(c: LongCtx): void {
  const m = c.run, how = m.text.settled as Ending;
  say(c, `le13.end.${how}`);
  const effects = c.record.long?.effects;
  if (effects && !effects.includes(EFFECT[how])) effects.push(EFFECT[how]);
  conclude(c, how, undefined, summaryThree(c));
}
function machinesLine(c: LongCtx): string {
  const m = c.run, how = m.text.settled;
  const compactor = m.text.compactor === 'lost' ? 'The Brennan compactor was lost with the wrecked flatbed.' : '';
  if (how === 'paid_silence') return `Ruth Calder's Varn 300 stays in Joss's yard${m.text.compactor === 'lost' ? '' : ', and so does the Brennan compactor'}. ${compactor}`.trim();
  const ruth = dead(c, 'ruth') ? "Ruth Calder's Varn 300 went back to Calder Farm" : "Ruth Calder took back her Varn 300";
  const back = how === 'quiet_restitution'
    ? `Both machines went back quietly: the Varn 300 to Calder Farm${m.text.compactor === 'lost' ? '' : ' and the compactor to Brennan Plant Hire'}.`
    : `${ruth}${m.text.compactor === 'lost' ? '' : ', and the Brennan compactor went back to the hire firm'}.`;
  return `${back} ${compactor}`.trim();
}
function summaryOne(m: Memory): string {
  return [`Kian set the lamps for a stranger: ${patternLine(m)}. The trial passed.`,
    "Joss brought a Varn 300 loader into the yard with its maker's plate painted over.",
    m.flags.tool ? 'A quick-hitch pin for the same model lay by the hood lamp.' : '',
    "Cora said all home to the empty lane."].filter(Boolean).join(' ');
}
function summaryTwo(m: Memory): string {
  const path = m.text.path === 'confront' ? 'Kian said it plainly to both Fenwicks: both machines go back, and the hood stays on the turnout.'
    : m.text.path === 'restitution' ? 'Joss agreed to a private return of both machines and unpaid lamp duty.'
      : "Kian took Joss's envelope, and the hood lamp points at the yard again.";
  return [`Cora admitted the lamps had guided stolen loads.${m.flags.parked && !m.flags['lost.flat'] ? ' The loaded flatbed is parked clear of the public turnout.' : ''}`, path,
    m.flags.pickupAsked ? 'Joss kept his own pickup.' : '', "Edwin Shaw's recovery from the lower turnout is booked."].filter(Boolean).join(' ');
}
function summaryThree(c: LongCtx): string {
  const m = c.run, how = m.text.settled as Ending, car_ = pickup(c);
  const rescue = `Kian walked Edwin Shaw up the dry path, brought him the flatbed, and recovered his pickup${car_ ? ` in the condition it was found (${m.values.edwinHp ?? Math.round(car_.health)} of 100)` : ''}.`;
  const lamps = `The lamps: ${patternLine(m)}.`;
  const tail = how === 'public_light' ? `${m.flags.refunded ? "Kian gave Joss's envelope back. " : ''}A plain handover notice is on the board, and Cora has a working lantern put by for Kian.`
    : how === 'quiet_restitution' ? 'Joss keeps the lamps lit for nothing until it is square. Nobody else was told.'
      : "Kian kept Joss's money, and the yard is lit brighter than the lane.";
  const deaths = (['joss', 'ruth'] as const).filter(slot => dead(c, slot)).map(slot => `${FULL[slot]} was killed.`).join(' ');
  return [rescue, machinesLine(c), lamps, tail, deaths].filter(Boolean).join(' ').slice(0, 1199);
}

// ── Interruption ─────────────────────────────────────────────────────────────
function policy(c: LongCtx): LongPolicy {
  const m = c.run, stage = stageName(c);
  if (m.flags.threat) return 'withdraw';
  if (busy(m)) return 'atomic';
  if (m.episode === 0 && stage === 'joss' && !m.flags.jossIn) return 'atomic';
  // Edwin is never left halfway up the soft ground: a pause waits until he is standing on the turnout.
  if (m.episode === 2 && m.flags.guiding && !m.flags.refuge) return 'atomic';
  return 'suspend';
}
function warning(c: LongCtx): string {
  return c.run.episode === 2
    ? "If you leave now, Edwin waits where he last stood safe, his pickup stays on the lower turnout, and nobody is paid."
    : 'If you leave now, Cora sets the lamps her own way, and whatever comes down the lane at night goes on as it did.';
}
function withdraw(c: LongCtx): void {
  const m = c.run;
  if (m.episode === 2) {
    const e = who(c, 'edwin'), safe = m.flags.refuge ? REFUGE : EDWIN_WAIT;
    if (e && e.health > 0) Object.assign(e, { x: safe.x, z: safe.z, moving: false });
    say(c, 'le13.end.recovery_withdrawn');
    conclude(c, 'recovery_withdrawn', 0, `Kian left during Edwin's recovery. Edwin waited ${m.flags.refuge ? 'on solid ground at the turnout' : 'beside his pickup on the lower turnout'}; ${m.flags.recovered ? 'his pickup was already on the hard pad' : 'his pickup stayed where it was'}. The lamps: ${patternLine(m)}.`);
    return;
  }
  m.text.lampA = 'hedge'; m.text.lampB = m.episode === 1 ? 'yard' : 'landing';
  say(c, 'le13.end.left_to_cora');
  conclude(c, 'left_to_cora', 0, m.episode === 1
    ? "Kian walked away once he knew. Cora set the lamps her own way, the hood still pointing at Joss's yard, and the machines stayed where they were."
    : 'Kian walked away before the lamps were proved. Cora set them her own way.');
}

// ── Scene ────────────────────────────────────────────────────────────────────
function lampProps(m: Memory, lit: boolean, ending?: string): RarePropView[] {
  const out: RarePropView[] = [];
  const state = (k: Lamp, on: string): string => m.flags[`broken.${k}`] ? 'broken' : lit ? on : 'dark';
  const a = lampAt(m, 'A');
  out.push(prop('lamp-post', 'approach-lamp', m.text.lampA === 'bend' ? 'Post lamp: the lane bends' : 'Post lamp, by the hedge', a,
    { heading: toward(a, LANE_HEAD), variant: `post|${state('A', 'steady')}` }));
  out.push(prop('lamp-hood', 'approach-lamp', m.text.lampB === 'turnout' ? 'Hood lamp: into the turnout' : m.text.lampB === 'yard' ? 'Hood lamp, aimed at the yard' : 'Hood lamp, aimed at the landing', HOOD_PAD,
    { heading: toward(HOOD_PAD, AIM[m.text.lampB ?? 'landing'] ?? TURNOUT), variant: `hood|${state('B', 'steady')}` }));
  const low = ending === 'paid_silence' ? 'empty' : m.text.lampC === 'dark' ? 'dark' : state('C', m.text.lampC ?? 'dark');
  out.push(prop('lamp-low', 'approach-lamp', ending === 'paid_silence' ? 'Empty fitting where the low lamp was' : m.text.lampC === 'slow' ? 'Low lamp: pull in and stop' : 'Low lamp', LOW_PAD,
    { heading: toward(LOW_PAD, LANE_HEAD), variant: `low|${low}`, progress: low === 'slow' ? 1 : 0 }));
  for (const k of LAMPS) if (m.flags[`broken.${k}`]) {
    const p = lampAt(m, k);
    out.push(prop(`marker-${k}`, 'traffic-cone', 'Temporary marker, taped', P(p.x + .9, p.z + .5)));
  }
  return out;
}
function scene(v: LongViewCtx): LongScene {
  const { run, record, s } = v, m = run ?? record;
  const props: RarePropView[] = [], actors: RareCastView[] = [], targets: RareTarget[] = [];
  const view = { def: v.def, meta: v.meta, s, run, record };
  const actor = (slot: string, p: Vec2, extra: Partial<RareCastView> = {}) => { const a = cast(view, slot, p, extra); if (a) actors.push(a); };
  const T = (id: string, label: string, p: Vec2, radius = 2.6, inVehicle = false) => targets.push(target(id, label, p, radius, inVehicle));
  const ending = !run && record?.completed ? record.long?.terminal || record.long?.ending || '' : '';
  const deadV = (slot: string): boolean => run?.text[`fate.${slot}`] === 'dead' || record?.text[`fate.${slot}`] === 'dead';
  const memory = (m ?? { flags: {}, values: {}, text: {} }) as Memory;
  // The board and the stool are Cora's, in every state.
  props.push(prop('diagram', 'route-diagram', 'Route diagram: post, the lane bends · hood, go where it points · low and slow, pull in and stop', BOARD,
    { heading: toward(BOARD, TURNOUT) }));
  props.push(prop('stool', 'folding-chair', "Cora's stool", STOOL, { heading: toward(STOOL, TURNOUT), variant: 'plain' }));
  if (!run) {
    if (record?.completed) {
      const how = ending;
      const lit = how !== 'keeper_lost';
      props.push(...lampProps(memory, lit, how));
      if (how === 'keeper_lost') props.push(prop('marker-keeper', 'traffic-cone', 'Temporary marker, taped to the post', P(POST_BEND.x + .9, POST_BEND.z + .5)));
      if (how === 'public_light') props.push(prop('handover', 'noticeboard', 'Handover notice: two machines returned to their owners', P(BOARD.x + 2.6, BOARD.z - .4), { heading: toward(BOARD, TURNOUT) }));
      if (how === 'quiet_restitution') props.push(prop('duty', 'noticeboard', 'Lamp duty: Cora and Joss Fenwick', P(BOARD.x + 2.6, BOARD.z - .4), { heading: toward(BOARD, TURNOUT) }));
      if (how === 'paid_silence') {
        props.push(prop('yard-light', 'work-light', "Joss's yard light", P(JOSS_GATE.x - 1.4, JOSS_GATE.z + 1.2), { heading: toward(JOSS_GATE, LANE_HEAD) }));
        props.push(prop('loader', 'covered-machine', 'Varn 300 loader, still in the yard', LOADER_AT, { heading: W, variant: 'loader|covered|stripped' }));
      }
      if (how === 'recovery_lost') props.push(prop('memorial', 'traffic-cone', 'A plain marker', EDWIN_WAIT));
      if (how !== 'keeper_lost') actor('cora', CORA_STOOL, { heading: toward(CORA_STOOL, TURNOUT), pose: 'sitting' });
      if (how === 'quiet_restitution') actor('joss', P(HOOD_PAD.x + 1.2, HOOD_PAD.z + .9), { heading: toward(HOOD_PAD, TURNOUT) });
      return { phase: '', progress: 1, props, actors, targets };
    }
    const ep = record?.episode ?? 0;
    // Discovery and the invitations: the lamps as they stand, the crate on the turnout until somebody moves it.
    props.push(...lampProps(memory, true));
    if (ep === 0) {
      props.push(prop('crate', 'crate', 'Loose crate on the turnout', CRATE_AT, { heading: .3, scale: .7 }));
      actor('cora', CORA_STOOL, { heading: toward(CORA_STOOL, LOW_PAD), pose: 'sitting' });
    } else {
      props.push(prop('crate', 'crate', 'Loose crate, moved aside', CRATE_ASIDE, { heading: .9, scale: .7 }));
      props.push(prop('loader', 'covered-machine', 'Machine under a tarp', LOADER_AT, { heading: W, variant: 'loader|covered|stripped' }));
      actor('cora', CORA_STOOL, { heading: toward(CORA_STOOL, TURNOUT), pose: 'sitting' });
      if (ep === 2) props.push(prop('chalk', 'chalk-pad', 'Chalked return pad', RETURN_PAD));
    }
    return { phase: '', progress: 0, props, actors, targets };
  }

  // ── A chapter in progress (or paused) ──
  const stage = v.chapter.stages[run.stage] ?? '', ep = run.episode, onFoot_ = !s.player.vehicleId;
  let phase = '';
  const progress = Math.min(.95, run.stage / Math.max(1, v.chapter.stages.length));
  // The lamps burn every night but the one Kian has come to light them himself.
  props.push(...lampProps(run, !(ep === 2 && !run.flags.lit)));
  props.push(prop('crate', 'crate', run.flags.crate || ep > 0 ? 'Loose crate, moved aside' : 'Loose crate on the turnout', run.flags.crate || ep > 0 ? CRATE_ASIDE : CRATE_AT, { heading: .6, scale: .7 }));
  props.push(prop('pin', 'hitch-pin', 'A quick-hitch pin', TOOL, { heading: .8 }));
  const bed = (vv: VehicleState): RarePropView => ({ ...prop('on-bed', 'covered-machine', ep === 0 ? 'Covered machine on the flatbed' : 'Plate compactor on the flatbed', onCar(vv, 0, 1),
    { heading: vv.heading, y: 1.17, variant: ep === 0 ? 'loader|covered|stripped' : `compactor|${run.flags['insp.compactor'] ? 'open' : 'covered'}|stripped` }) });
  const fb = s.vehicles.find(x => x.id === (run.text['car.flat'] ?? slotId(ID, 'flat')));
  if (ep === 0 && fb && stage === 'joss' && !run.flags.loaderDown) props.push(bed(fb));
  if (ep === 1 && fb && run.text.compactor === 'bed') props.push(bed(fb));
  if (ep > 0 || run.flags.loaderDown) {
    const loaderGone = run.text.loader === 'returned';
    if (!loaderGone) props.push(prop('loader', 'covered-machine', run.flags['insp.loader'] ? 'Varn 300 loader: plate ground off, blue stripe under the grey' : 'Machine under a tarp', LOADER_AT,
      { heading: W, variant: `loader|${run.flags['insp.loader'] ? 'open' : 'covered'}|stripped` }));
  }
  if (ep === 2 && (run.text.compactor === 'pad' || run.text.compactor === 'yard'))
    props.push(prop('compactor', 'covered-machine', 'Brennan plate compactor', run.text.compactor === 'pad' ? P(RETURN_PAD.x + .8, RETURN_PAD.z) : P(LOADER_AT.x + 2.6, LOADER_AT.z + 1.4), { heading: W, variant: 'compactor|open|tagged' }));
  if (run.flags.returnPad || ep === 2) props.push(prop('chalk', 'chalk-pad', 'Chalked return pad', RETURN_PAD));
  if (ep === 2) {
    const drumsAt = run.flags.drums ? P(RETURN_PAD.x - .9, RETURN_PAD.z + .6) : DRUMS;
    for (const [i, [dx, dz]] of ([[-.6, 0], [.4, .3], [0, -.7]] as const).entries())
      props.push(prop(`drum-${i}`, 'barrel', 'Oil drum', P(drumsAt.x + dx, drumsAt.z + dz), { scale: .8 }));
    if (!run.flags.drums) props.push(prop('pallet', 'pallet', 'Pallet across the path', P(DRUMS.x + 1.3, DRUMS.z - .6), { heading: 1.1, scale: .8 }));
  }

  if (run.flags.threat) {
    phase = 'A weapon is out. Everyone has backed off the lane. | Put it away, then talk to them.';
    const calm = who({ s, run }, 'cora') ?? who({ s, run }, 'joss');
    if (calm && onFoot_) T('calm', 'Put the weapon away', calm, 3);
    return { phase, progress, props, actors, targets: v.paused ? [] : targets };
  }
  if (s.wanted.phase !== 'clear') {
    phase = 'Police on the lane. Everybody stands still until they have gone by.';
    return { phase, progress, props, actors, targets: [] };
  }
  const cora = who({ s, run }, 'cora'), joss = who({ s, run }, 'joss'), edwin = who({ s, run }, 'edwin');
  if (ep === 0) {
    if (stage === 'walk') {
      const i = run.values.walkI ?? 0;
      phase = ['Walk to the top of the approach with Cora.', 'Walk down to the bend: where does a driver lose sight of the turnout?', 'Walk down to the turnout.'][Math.min(2, i)];
      if (onFoot_ && i < LOOKS.length) T(`look-${i + 1}`, ['Look down the lane from the top', 'Look from the bend', 'Look at the turnout'][i], LOOKS[i], 3);
    } else if (stage === 'place') {
      phase = `Set the lamps for a stranger. Post: the lane bends. Hood: go where it points. Low and slow: pull in and stop. | Now: ${patternLine(run)}`;
      if (onFoot_) {
        const a = lampAt(run, 'A');
        T('post', run.text.lampA === 'bend' ? 'Move the post lamp back by the hedge' : 'Move the post lamp to the bend', P(a.x + .9, a.z + .9), 2.2);
        T('hood', run.text.lampB === 'turnout' ? 'Aim the hood lamp at the landing' : 'Aim the hood lamp into the turnout', P(HOOD_PAD.x + 1, HOOD_PAD.z + 1), 2.2);
        if (!run.flags.crate) T('crate', 'Clear the loose crate off the turnout', P(CRATE_AT.x + 1.1, CRATE_AT.z + .8), 2.2);
        else T('low', run.text.lampC === 'slow' ? 'Set the low lamp steady' : 'Set the low lamp swinging slow', P(LOW_PAD.x + 1, LOW_PAD.z - .6), 2.2);
        if (cora) T('explain', 'Ask Cora to explain the lamps again', P(BOARD.x - 1.2, BOARD.z - 1.1), 2);
        if (run.flags.crate && run.text.lampC !== 'dark') T('ready', "That's how I'd set them", P(BOARD.x + .4, BOARD.z - 1.4), 2);
      }
    } else if (stage === 'joss') {
      phase = run.flags.jossIn ? (run.flags.loaderDown ? '' : busy(run) ? 'The machine is coming off the flatbed.' : 'Somebody has to get the machine off the flatbed.') : 'Somebody is coming down the lane.';
      if (run.flags.jossIn && !run.flags.loaderDown && !busy(run) && !present({ s, run, record }, 'joss') && fb && onFoot_)
        T('unload', 'Roll the machine off the flatbed', onCar(fb, 0, 4.6), 2.4);
    } else if (stage === 'trial') {
      phase = run.flags.top ? 'Come down the lane like a stranger and stop where the lamps tell you.' : 'Drive the flatbed up to the top of the lane and turn round.';
      if (!onFoot_ && !run.flags.top) T('top', 'Top of the lane: turn round here', LANE_HEAD, 9, true);
      if (onFoot_ && cora) T('explain', 'Ask Cora to explain the lamps again', P(BOARD.x - 1.2, BOARD.z - 1.1), 2);
    } else if (stage === 'home') phase = 'Cora walks the lamps.';
    if (onFoot_ && !run.flags.tool && (stage === 'joss' || stage === 'trial' || stage === 'home') && run.flags.jossIn) T('tool', 'Look at what is lying by the hood lamp', P(TOOL.x + .8, TOOL.z + .5), 1.8);
  } else if (ep === 1) {
    if (stage === 'arrive') {
      phase = "The hood lamp is pointing at the yard, and somebody is asking Joss a question.";
      const ruth = who({ s, run }, 'ruth');
      if (onFoot_) T('listen', 'Listen to what Ruth is asking', ruth ? P(ruth.x + 1.2, ruth.z) : RUTH_AT, 3);
    } else if (stage === 'admit') {
      phase = 'Ask Cora what she knew.';
      if (onFoot_ && cora) T('ask-cora', 'Ask Cora what she knew', P(cora.x - 1.1, cora.z - .6), 2.2);
    } else if (stage === 'inspect') {
      phase = "Look at both machines and how the load is rigged. Separate what's Ruth's, what's Brennan's, and what's Joss's story.";
      if (onFoot_) {
        if (!run.flags['insp.loader']) T('inspect-loader', 'Look under the tarp in the yard', P(LOADER_AT.x + 1.6, LOADER_AT.z + .4), 2.2);
        if (!run.flags['insp.compactor']) T('inspect-compactor', 'Look at the machine on the flatbed', fb ? onCar(fb, 1.8, 2.4) : P(RETURN_PAD.x + 1.6, RETURN_PAD.z), 2.2);
        if (!run.flags['insp.load']) T('inspect-load', 'Look at how the load is strapped', fb ? onCar(fb, -1.8, 0) : P(ACROSS.x - 2, ACROSS.z), 2.2);
      }
    } else if (stage === 'separate') {
      const todo = [run.flags.repositioned ? '' : 'turn the hood back to the turnout', run.flags.parked ? '' : 'drive the loaded flatbed into the yard, clear of the public turn', run.flags.returnPad ? '' : 'chalk a return pad in the yard'].filter(Boolean);
      phase = todo.length ? `Separate the public light from the yard: ${todo.join('; ')}.` : 'Step out of the flatbed.';
      if (onFoot_ && !run.flags.repositioned) T('reposition', 'Turn the hood lamp back to the turnout', P(HOOD_PAD.x + 1, HOOD_PAD.z + 1), 2.2);
      if (onFoot_ && !run.flags.returnPad) T('return-pad', 'Chalk a return pad in the yard corner', P(RETURN_PAD.x + 1.4, RETURN_PAD.z + .4), 2.2);
      if (!onFoot_ && !run.flags.parked && fb && s.player.vehicleId === fb.id) T('park', 'Park the flatbed in the yard bay', YARD_BAY, 6, true);
    } else if (stage === 'choose') {
      phase = "Choose: say it plainly to both Fenwicks, arrange a private return, or take Joss's money.";
      if (onFoot_) {
        const at = cora ?? rarePlayer(s);
        T('confront', 'Say it plainly: both machines go back', P(at.x - 1.4, at.z - 1.2), 1.8);
        if (!deadV('joss')) {
          const j = joss ?? JOSS_GATE;
          T('restitution', 'Arrange a private return, and unpaid lamp duty for Joss', P(j.x + 1.4, j.z - .8), 1.8);
          T('paid', "Take Joss's envelope and keep his yard lit", P(j.x + 1.4, j.z + 1.4), 1.8);
          if (!run.flags.pickupAsked) T('ask-pickup', 'Ask about his own pickup', P(j.x - 1.4, j.z + 1.2), 1.6);
        }
      }
    } else if (stage === 'edwin') {
      phase = run.flags.edwinUp ? 'Edwin Shaw is asking for a day to get his pickup out.' : 'Somebody is walking up from the lower turnout.';
      if (onFoot_ && run.flags.edwinUp && edwin) T('appointment', 'Book a day to recover his pickup', P(edwin.x + 1.1, edwin.z), 2.2);
    }
  } else {
    if (stage === 'markers') {
      phase = 'Light the lamps the way you left them.';
      if (onFoot_) T('light', 'Light the lamps', P(BOARD.x + .4, BOARD.z - 1.4), 2);
    } else if (stage === 'obstruction') {
      phase = busy(run) ? 'The drums are coming off the dry path.' : 'Drums and a pallet block the dry path to the lower turnout.';
      if (onFoot_ && !busy(run)) T('drums', 'Shift the drums to the chalked pad', P(DRUMS.x + .9, DRUMS.z + .9), 2.4);
    } else if (stage === 'guide') {
      phase = run.flags.guiding ? 'Lead Edwin up the dry path. He follows only while you lead.' : 'Edwin is waiting beside his pickup on the lower turnout.';
      if (onFoot_ && !run.flags.guiding && edwin) T('edwin', 'Walk Edwin out on the dry path', P(edwin.x + 1, edwin.z + .6), 2.2);
    } else if (stage === 'replacement') {
      phase = 'Bring the flatbed round to the turnout for Edwin.';
      if (!onFoot_ && fb && s.player.vehicleId === fb.id) T('handoff', 'Park the flatbed at the turnout', TURNOUT, 6, true);
    } else if (stage === 'recover') {
      const car_ = s.vehicles.find(x => x.id === (run.text['car.edwin'] ?? slotId(ID, 'edwin')));
      phase = busy(run) ? 'Jacking, chocking and rolling the pickup onto the hard pad.' : "Get Edwin's pickup off the soft verge onto the hard pad.";
      if (onFoot_ && !busy(run)) T('recover', "Jack and roll Edwin's pickup onto the hard pad", car_ ? onCar(car_, 1.9, 0) : EDWIN_CAR, 2.4);
    } else if (stage === 'settle') {
      phase = 'Settle the lamps, and the machines.';
      if (onFoot_) {
        const at = cora ?? rarePlayer(s), joss_ = !deadV('joss');
        T('settle-public', run.flags.envelope ? "Give Joss his envelope back: machines to their owners, hood on the turnout" : 'Machines to their owners, hood on the turnout for good', P(at.x - 1.4, at.z - 1.2), 1.8);
        if (run.text.path === 'restitution' && joss_) T('settle-quiet', 'Return the machines quietly; Joss keeps the lamps for nothing', P(at.x + 1.4, at.z - 1.2), 1.8);
        if (run.text.path === 'paid' && joss_) T('settle-paid', 'Keep the yard lit: the reduced public layout', P(at.x + 1.4, at.z - 1.2), 1.8);
      }
    } else if (stage === 'look') {
      phase = 'Walk up to the bend and look back at the lamps.';
      if (onFoot_) T('look', 'Look back down the lane', LOOK, 2.6);
    }
  }
  return { phase, progress, props, actors, targets: v.paused ? [] : targets };
}

registerLong(ID, {
  setup, step, use, scene, policy, warning, withdraw,
  cast: () => CAST,
});
