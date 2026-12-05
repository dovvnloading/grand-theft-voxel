import { registerLong, type LongScene, type LongViewCtx } from './registry';
import {
  alive, car, cast, chapterEnd, conclude, dead, decide, face, gap, goto, note, notice, offset, parkedAt, person,
  playerCar, prop, rarePlayer, say, stageName, target, vehicle, walk, wear, who, type LongCtx,
} from './kit';
import type { RareCastView, RarePropView, RareTarget } from '../../rare-types';
import type { NpcState, Vec2, VehicleState } from '../types';

/**
 * LE02 — The Man Who Sold the Pier. Basil sells numbered pitches on a ferry forecourt he does not own.
 * Mara carries his boards and walks his customers round, then faces the people who paid for them.
 * Facts: loc.<b1|b2|b3|bench|trolley|itrolley|cart|barrow|fee>, carry, from.<item>, layout (plan|turn), ionaBay,
 * walk, demo, step, rep.<teodor|hester> (qualified|repeated), disc.lamp, disc.temporary, wheelFixed,
 * card.<who>, recalled, need.<who>, painted, rota, offerMade, offerWithdrawn, basil (present|gone), claimsOnDesk,
 * plan (common|close|sell), pot, commission, contributed, paid.<who> (yes|held), give.<who>, consent.<who>,
 * placard (permanent|amended|corrected|down), signed, stance, face.b1, left.<slot>, cond.<item>, broken.<item>.
 */
const ID = 'LE02';
const WEST = -Math.PI / 2;
type Memory = { text: Record<string, string>; flags: Record<string, boolean>; values: Record<string, number> };
type Bay = 'A' | 'B' | 'C' | 'D';
type Board = 'b1' | 'b2' | 'b3';
type Claimant = 'teodor' | 'hester' | 'iona';
type Customer = 'teodor' | 'hester';
type Plan = 'common' | 'close' | 'sell';
const P = (x: number, z: number): Vec2 => ({ x, z });
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const CAST = ['basil', 'iona', 'anton', 'teodor', 'hester'] as const;
const BOARDS: readonly Board[] = ['b1', 'b2', 'b3'];
const BAY_LIST: readonly Bay[] = ['A', 'B', 'C', 'D'];
/** Cards are honored in the order Basil wrote them; the tin never stretches past what is in it. */
const PAY_ORDER: readonly Claimant[] = ['teodor', 'hester', 'iona'];
const CLAIM: Record<Claimant, number> = { teodor: 220, hester: 150, iona: 180 };
/** What each claimant takes away if they turn the sale down. */
const OWN: Record<Claimant, string> = { teodor: 'his cart', hester: 'her barrow', iona: 'her bench' };
const TIN = 310, COMMISSION = 200, CONTRIBUTION = 40;
const KEY: Record<Plan, string> = { common: 'common_bays', close: 'close_and_settle', sell: 'sell_the_scheme' };
const FIRST: Record<string, string> = { basil: 'Basil', iona: 'Iona', anton: 'Anton', teodor: 'Teodor', hester: 'Hester' };
const NUMBER: Record<Board, string> = { b1: '1', b2: '2', b3: '3' };
const PLANNED: Record<Board, Bay> = { b1: 'A', b2: 'B', b3: 'C' };
const LABEL: Record<string, string> = {
  b1: 'Board 1', b2: 'Board 2', b3: 'Board 3', bench: "Iona's bench", trolley: "Basil's trolley", barrow: "Hester's barrow",
  cart: "Teodor's coffee cart", fee: "Gilt's fee board",
};

// The east corner of the South Ferry forecourt: four painted bays between the lamp and the terminal walkway.
const BAYS: Record<Bay, Vec2> = { A: P(-330.8, 66), B: P(-334.6, 66), C: P(-338.4, 66), D: P(-342.2, 66) };
const isBay = (place: string): place is Bay => place === 'A' || place === 'B' || place === 'C' || place === 'D';
const boardAt = (bay: Bay): Vec2 => P(BAYS[bay].x, BAYS[bay].z - 1.75);
const benchAt = (bay: Bay): Vec2 => P(BAYS[bay].x, BAYS[bay].z - .55);
const cartAt = (bay: Bay): Vec2 => P(BAYS[bay].x - .1, BAYS[bay].z - .3);
const barrowAt = (bay: Bay): Vec2 => P(BAYS[bay].x + .2, BAYS[bay].z + .1);
const standAt = (bay: Bay): Vec2 => P(BAYS[bay].x, BAYS[bay].z + .45);
const trolleyAt = (bay: Bay): Vec2 => P(BAYS[bay].x - 1.15, BAYS[bay].z + .1);
const ownTrolleyAt = (bay: Bay): Vec2 => P(BAYS[bay].x + 1.2, BAYS[bay].z + .2);
const LAMP = P(-329, 63.4), STACK = P(-331.2, 58.3), DESK = P(-336, 61.6), BASIL_SPOT = P(-336, 60.6);
const TROLLEY_HOME = P(-333.9, 61), DESK_BOARD = P(-337.9, 61.4), PLACARD = P(-329.4, 69.4), FEE_HOME = P(-333.4, 60.6);
const SHADE = P(-335.4, 63.4), LINE = P(-344.6, 70.5), HOLD = P(-343.4, 60.6), CART_REST = P(-340.2, 62.4);
const VAN_BAY = { x: -341, z: 73.4, h: WEST }, VAN_START = { x: -298, z: 73.4, h: WEST }, VAN_DOOR = P(-340.6, 71.4);
const IONA_IN = P(-361, 70.8), IONA_KERB = P(-347.6, 71), TEODOR_W = P(-357, 69.8), HESTER_IN = P(-357, 70.8);
const DEMO_MEET = P(-337, 69.2), TRY_A = P(-330.8, 66.3), ANTON_SPOT = P(-334, 62);
const TEODOR_SPOT = P(-333.2, 67), HESTER_SPOT2 = P(-339.8, 67.2), HESTER_SPOT3 = P(-341.6, 61.6), BASIL_MEASURE = P(-331.5, 67.4);
const LAMP_SIDE = P(-329.8, 64.6);
const STAND = { shade: P(-335.4, 64.6), lamp: P(-329.4, 64.9), turn: P(-334.6, 66.4), terms: P(-330.8, 68.6) };
/** People leave round the terminal corner to the north, or west along the walkway, out of sight of the bays. */
const EXIT: Record<'east' | 'west', readonly Vec2[]> = { east: [P(-327.6, 70.6), P(-328.6, 50.5)], west: [P(-372, 70.8), P(-392, 70.8)] };
const ANTON_ROUTE: readonly Vec2[] = [P(-328.6, 50.5), P(-328.2, 62), ANTON_SPOT];
const PLACARD_LABEL: Record<string, string> = {
  permanent: 'Lease placard · harbor frontage, permanent pitches by arrangement · apply B. Quade',
  amended: 'Placard, amended · shared bays, temporary, no ownership, ferry access always',
  corrected: 'Notice, corrected · no pitches for sale; unrecovered deposits listed by name',
};

// ── State helpers ───────────────────────────────────────────────────────────
const where = (m: Memory, key: string): string => m.text[`loc.${key}`] ?? '';
const carrying = (c: LongCtx): string => c.run.text.carry ?? '';
const ionaBay = (m: Memory): Bay => {
  const bay = m.text.ionaBay ?? '';
  return isBay(bay) ? bay : m.text.layout === 'turn' ? 'D' : 'A';
};
const plan = (m: Memory): Plan | '' => (m.text.plan ?? '') as Plan | '';
const rep = (m: Memory, slot: Customer): string => m.text[`rep.${slot}`] ?? '';
const reps = (m: Memory): string[] => (['teodor', 'hester'] as const).map(slot => rep(m, slot)).filter(Boolean);
const worn = (m: Memory, key: string): boolean => (m.values[`cond.${key}`] ?? 100) < 50;
const service = (c: { s: LongCtx['s']; run: LongCtx['run'] }): VehicleState | undefined => vehicle(c, c.run.text.ride || 'van');
/** The van's side door is on its kerb side. */
const kerbDoor = (v: VehicleState): Vec2 => ({ x: v.x + Math.cos(v.heading) * 2.1, z: v.z + Math.sin(v.heading) * 2.1 });
const ahead = (a: { x: number; z: number; heading: number }, d: number): Vec2 => ({ x: a.x + Math.sin(a.heading) * d, z: a.z - Math.cos(a.heading) * d });
const list = (names: readonly string[]): string => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
/** On the scene: alive, standing here, and not walking away. */
function present(c: { s: LongCtx['s']; run: LongCtx['run'] }, slot: string): boolean {
  const actor = who(c, slot);
  return !!actor && actor.health > 0 && !c.run.flags[`left.${slot}`];
}
const basilHere = (c: LongCtx): boolean => c.run.text.basil !== 'gone' && present(c, 'basil');
const benchUp = (m: Memory): boolean => isBay(where(m, 'bench'));

/** What is left in the pot after the cards before it. An envelope held for a dead claimant still takes its share. */
function envelope(m: Memory, slot: Claimant): number {
  let left = m.values.pot ?? 0;
  for (const other of PAY_ORDER) {
    const give = Math.min(CLAIM[other], Math.max(0, left));
    if (other === slot) return give;
    left -= give;
  }
  return 0;
}
const handed = (m: Memory, slot: Claimant): number => m.text[`paid.${slot}`] === 'yes' ? m.values[`give.${slot}`] ?? 0 : m.text[`paid.${slot}`] === 'held' ? envelope(m, slot) : 0;
const unrecovered = (m: Memory): number => PAY_ORDER.reduce((sum, slot) => sum + CLAIM[slot] - handed(m, slot), 0);
const nextPay = (m: Memory): Claimant | undefined => PAY_ORDER.find(slot => !m.text[`paid.${slot}`]);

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
/** Whatever Mara is holding goes back where she picked it up. */
function drop(c: LongCtx): void {
  const key = carrying(c);
  if (!key) return;
  c.run.text[`loc.${key}`] = c.run.text[`from.${key}`] || 'desk'; c.run.text.carry = '';
}
function depart(c: LongCtx, slot: string, way: 'east' | 'west'): void {
  if (c.run.flags[`left.${slot}`]) return;
  c.run.flags[`left.${slot}`] = true; c.run.text[`route.${slot}`] = way; c.run.values[`exit.${slot}`] = 0;
}

// ── Setup ───────────────────────────────────────────────────────────────────
function setup(c: LongCtx, fresh: boolean): boolean {
  const m = c.run, ep = m.episode, stage = stageName(c);
  if (ep !== 1) {
    // Chapter two needs no van. The others start from a working one: a wreck left behind is replaced first.
    let van = service(c);
    const spot = ep === 2 || stage !== 'van' ? VAN_BAY : VAN_START;
    if (van && van.health <= 0) { m.values.vans = (m.values.vans ?? 0) + 1; m.text.ride = `van${m.values.vans + 1}`; van = undefined; }
    if (!van && !car(c, m.text.ride || 'van', 'union-panel', spot, spot.h)) return false;
    m.flags.vanPending = false;
  }
  if (!fresh) drop(c);
  if (!dead(c, 'basil') && m.text.basil !== 'gone') person(c, 'basil', BASIL_SPOT, Math.PI);
  if (ep === 0) {
    if (fresh) {
      for (const board of BOARDS) m.text[`loc.${board}`] = 'stack';
      Object.assign(m.text, { 'loc.bench': 'van', 'loc.trolley': 'desk', placard: 'permanent', carry: '' });
      note(c, 'Basil sells numbered pitches on the ferry forecourt. His placard names no owner and no permit.');
    }
    const phase = m.text.walk ?? 'arrive';
    if (stage === 'walk' || stage === 'demo' || stage === 'bench') {
      const spot = stage !== 'walk' || phase === 'settle' ? standAt(ionaBay(m)) : phase === 'arrive' ? IONA_IN
        : phase === 'back' || phase === 'choose' ? VAN_DOOR : IONA_KERB;
      person(c, 'iona', spot, Math.PI / 2);
    }
    if ((stage === 'walk' && ['back', 'choose', 'settle'].includes(phase) || stage === 'demo' && m.text.demo === 'teodor') && !m.flags['left.teodor'])
      person(c, 'teodor', stage === 'demo' ? DEMO_MEET : TEODOR_W, Math.PI / 2);
    if (stage === 'demo' && m.text.demo === 'hester' && !m.flags['left.hester']) person(c, 'hester', HESTER_IN, Math.PI / 2);
  } else {
    if (fresh) {
      for (const slot of CAST) { delete m.flags[`left.${slot}`]; delete m.values[`exit.${slot}`]; }
      m.text.carry = '';
      // Whoever walked out of the story stays out of it, even if their figure is still wandering nearby.
      for (const slot of [m.text.basil === 'gone' ? 'basil' : '', m.flags.offerWithdrawn ? 'anton' : ''].filter(Boolean)) {
        const stale = who(c, slot);
        if (stale) { c.s.peds = c.s.peds.filter(item => item !== stale); m.flags[`left.${slot}`] = true; }
      }
      if (ep === 1) {
        // Overnight the boards moved, and board three came back wearing a two.
        const bay = ionaBay(m);
        Object.assign(m.text, { ionaBay: bay, 'loc.b1': bay, 'loc.b2': 'B', 'loc.b3': 'C', 'loc.bench': bay, 'loc.itrolley': bay,
          'loc.trolley': 'bench', 'loc.cart': 'B', 'loc.barrow': 'C' });
        m.flags.painted = true;
      } else if (!m.flags.offerWithdrawn && !dead(c, 'anton')) m.text['loc.fee'] = 'desk';
    }
    person(c, 'iona', standAt(ionaBay(m)), 0);
    if (!m.flags['left.teodor']) person(c, 'teodor', TEODOR_SPOT, Math.PI);
    if (!m.flags['left.hester']) person(c, 'hester', ep === 1 ? HESTER_SPOT2 : HESTER_SPOT3, Math.PI);
    const antonDue = ep === 2 ? !m.flags.offerWithdrawn : stage === 'offer' && !m.flags.offerSkipped;
    if (antonDue && !m.flags['left.anton']) person(c, 'anton', ep === 2 || m.flags.antonHere ? ANTON_SPOT : ANTON_ROUTE[0], Math.PI);
  }
  return true;
}

// ── Harm, loss and upkeep ───────────────────────────────────────────────────
/** Iona's death closes the pitch; so does Basil's while he is still selling, or Anton's once the sale is the plan. */
function harmGate(c: LongCtx): boolean {
  const m = c.run;
  const victim = dead(c, 'iona') ? 'iona' : m.episode === 0 && dead(c, 'basil') ? 'basil' : plan(m) === 'sell' && dead(c, 'anton') ? 'anton' : '';
  if (!victim) return false;
  drop(c);
  if (present(c, 'teodor')) say(c, 'le02.end.pitch_closed');
  conclude(c, 'pitch_closed', 0, `${c.meta.cast[victim]?.name ?? 'Someone'} was killed at the corner. The boards came down and every claim was left on the desk, unsettled.`);
  return true;
}
/** A death elsewhere in the cast is a fact the settlement has to carry: nothing of theirs is handed to anybody else. */
function losses(c: LongCtx): void {
  const m = c.run;
  if (m.episode > 0 && dead(c, 'basil') && !m.flags['loss.basil']) {
    m.flags['loss.basil'] = true; note(c, "Basil's own money died with him. Nobody can count it back onto the desk.");
  }
  for (const slot of ['teodor', 'hester'] as const) if (dead(c, slot) && !m.flags[`loss.${slot}`]) {
    m.flags[`loss.${slot}`] = true; note(c, `${FIRST[slot]}'s card and property are held on the desk, not handed to anybody else.`);
  }
  if (dead(c, 'anton') && !m.flags.offerWithdrawn) m.flags.offerWithdrawn = true;
}
/** A weapon near Gilt's man before the terms are chosen ends his offer for good. */
function antonWatch(c: LongCtx): void {
  const m = c.run, anton = who(c, 'anton');
  if (!m.flags.threat || m.flags.offerWithdrawn || !anton || anton.health <= 0 || m.flags['left.anton'] || gap(anton, rarePlayer(c.s)) > 25) return;
  if (!(m.episode === 1 && stageName(c) === 'offer' || m.episode === 2 && !plan(m))) return;
  m.flags.offerWithdrawn = true;
  say(c, 'le02.shared.changed-terms', { urgent: true });
  note(c, 'Anton withdrew his offer after Mara drew a weapon near him.');
  depart(c, 'anton', 'east');
}
function spotOf(m: Memory, key: string): Vec2 | null {
  const place = where(m, key);
  if (key === 'bench') return isBay(place) ? benchAt(place) : null;
  if (key === 'cart') return place === 'B' ? cartAt('B') : place === 'rest' ? CART_REST : null;
  if (key === 'barrow') return isBay(place) ? barrowAt(place) : place === 'hold' ? HOLD : null;
  return null;
}
/** The van can be wrecked and replaced; what was inside shares the knocks. Livelihoods wear where they stand. */
function upkeep(c: LongCtx, dt: number): void {
  const m = c.run;
  if (m.episode !== 1) {
    const van = service(c);
    if (van && van.health > 0) {
      const before = m.values.vanHp ?? van.health;
      if (van.health < before - .5 && where(m, 'bench') === 'van') m.values['cond.bench'] = Math.max(0, (m.values['cond.bench'] ?? 100) - (before - van.health) * .8);
      m.values.vanHp = van.health;
    } else if (!m.flags.vanPending) {
      m.flags.vanPending = true; m.values.vanWait = 8; delete m.values.vanHp;
      if (where(m, 'bench') === 'van') m.values['cond.bench'] = Math.max(0, (m.values['cond.bench'] ?? 100) - 45);
      if (basilHere(c)) say(c, 'le02.shared.vehicle-loss', { urgent: true });
      else notice(c, 'The van is wrecked. Another is on its way, at no cost to you.');
      note(c, 'The borrowed van was wrecked. Another came at no cost to Mara; what broke inside stayed broken.');
      m.values.vans = (m.values.vans ?? 0) + 1; m.text.ride = `van${m.values.vans + 1}`;
    } else if ((m.values.vanWait = (m.values.vanWait ?? 0) - dt) <= 0) {
      const clear = gap(rarePlayer(c.s), VAN_BAY) > 30 && !c.s.vehicles.some(v => gap(v, VAN_BAY) < 4.5);
      const spot = clear ? VAN_BAY : VAN_START;
      if (car(c, m.text.ride || 'van', 'union-panel', spot, spot.h)) m.flags.vanPending = false;
      else m.values.vanWait = 4;
    }
  }
  for (const key of ['bench', 'cart', 'barrow']) {
    const p = spotOf(m, key);
    if (p) wear(c, key, p, dt);
    if ((m.values[`cond.${key}`] ?? 100) < 40 && !m.flags[`broken.${key}`]) {
      m.flags[`broken.${key}`] = true;
      if (present(c, 'iona')) say(c, 'le02.shared.object-loss');
      note(c, `${LABEL[key]} was damaged. It stays damaged.`);
    }
  }
}

// ── Movement ────────────────────────────────────────────────────────────────
function leavers(c: LongCtx, dt: number): void {
  for (const slot of CAST) {
    if (!c.run.flags[`left.${slot}`]) continue;
    const actor = who(c, slot);
    if (!actor || actor.health <= 0) continue;
    const route = EXIT[c.run.text[`route.${slot}`] === 'east' ? 'east' : 'west'];
    let leg = c.run.values[`exit.${slot}`] ?? 0;
    if (leg < route.length && walk(c, actor, route[leg], dt, 1.5, .7)) c.run.values[`exit.${slot}`] = ++leg;
    // Out of the scene once nobody is watching them go; their own things go with them.
    if (leg >= route.length && gap(actor, rarePlayer(c.s)) > 18) {
      c.s.peds = c.s.peds.filter(item => item !== actor);
      c.run.actors = c.run.actors.filter(id => id !== actor.id);
      for (const key of ['cart', 'barrow', 'itrolley']) if (where(c.run, key) === slot) c.run.text[`loc.${key}`] = 'gone';
    }
  }
}
function home(c: LongCtx, slot: string): Vec2 | null {
  const m = c.run, ep = m.episode, stage = stageName(c);
  if (slot === 'basil') return m.text.basil === 'gone' ? null : BASIL_SPOT;
  if (slot === 'anton') return m.flags.offerWithdrawn ? null : ep === 2 || m.flags.antonHere ? ANTON_SPOT : null;
  if (slot === 'iona') return ep > 0 || stage === 'demo' || stage === 'bench' ? standAt(ionaBay(m)) : null;
  if (slot === 'teodor') return ep > 0 ? TEODOR_SPOT : null;
  if (slot === 'hester') return ep === 1 ? HESTER_SPOT2 : ep === 2 ? HESTER_SPOT3 : null;
  return null;
}
/** People not in a scripted beat drift back to their places; Iona works at her bench unless Mara is close. */
function idleAll(c: LongCtx, dt: number): void {
  const me = rarePlayer(c.s);
  for (const slot of CAST) {
    const actor = who(c, slot), spot = home(c, slot);
    if (!actor || actor.health <= 0 || actor.mode === 'riding' || c.run.flags[`left.${slot}`] || !spot) continue;
    if (!walk(c, actor, spot, dt, 1.5, .45)) continue;
    if (slot === 'iona' && benchUp(c.run) && gap(actor, me) > 4.5) actor.heading = 0;
    else face(actor, me);
  }
}
function freeze(c: LongCtx): void {
  const me = rarePlayer(c.s);
  for (const slot of CAST) {
    const actor = who(c, slot);
    if (actor && actor.health > 0 && actor.mode !== 'riding') { actor.moving = false; face(actor, me); }
  }
}
function follow(c: LongCtx, actor: NpcState, dt: number): void {
  const me = rarePlayer(c.s), d = gap(actor, me);
  if (d > 2.6) walk(c, actor, me, dt, d > 8 ? 3 : 1.8, 2.2);
  else { actor.moving = false; face(actor, me); }
}

// ── Step ────────────────────────────────────────────────────────────────────
function step(c: LongCtx, _input: unknown, dt: number): void {
  if (harmGate(c)) return;
  losses(c);
  upkeep(c, dt);
  antonWatch(c);
  leavers(c, dt);
  if (c.run.flags.threat || c.s.wanted.phase !== 'clear') { freeze(c); return; }
  idleAll(c, dt);
  const ep = c.run.episode;
  if (ep === 0) stepOne(c, dt); else if (ep === 1) stepTwo(c, dt); else stepThree(c);
}

function stepOne(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c);
  const placed = BOARDS.filter(board => isBay(where(m, board))).length;
  m.progress = stage === 'van' ? .05 : stage === 'boards' ? .1 + placed * .06 : stage === 'walk' ? .32 : stage === 'demo' ? (m.text.demo === 'hester' ? .66 : .5) : .84 + (m.flags.wheelFixed ? .1 : 0);
  if (stage === 'van') {
    const van = service(c);
    if (van && parkedAt(c, VAN_BAY, 3.4, m.text.ride || 'van') && Math.abs(wrap(van.heading - WEST)) < .6) {
      say(c, 'le02.v1.parked'); note(c, "Basil's van is parked at the corner with Iona's bench inside.");
      goto(c, 'boards');
    }
  } else if (stage === 'walk') walkBeat(c, dt);
  else if (stage === 'demo') demoBeat(c, dt);
  else if (stage === 'bench') {
    const iona = who(c, 'iona');
    if (where(m, 'trolley') === 'bench' && !m.flags.wheelFixed && iona && gap(iona, standAt(ionaBay(m))) < 1) {
      iona.heading = 0;
      m.values.repair = (m.values.repair ?? 0) + dt;
      if (m.values.repair >= 4) {
        m.flags.wheelFixed = true; say(c, 'le02.v1.repair');
        note(c, "Iona fixed Basil's trolley wheel for free. First job at a new address is always free.");
      }
    }
  }
}
/** Iona's route from the street: the kerb, the premium bay, back to the van while the coffee cart passes, and the choice. */
function walkBeat(c: LongCtx, dt: number): void {
  const m = c.run, iona = who(c, 'iona'), teodor = who(c, 'teodor'), phase = m.text.walk ?? 'arrive', me = rarePlayer(c.s);
  if (!iona || iona.health <= 0) return;
  if (phase === 'arrive') { if (walk(c, iona, IONA_KERB, dt, 1.5, .5)) face(iona, me); }
  else if (phase === 'follow') follow(c, iona, dt);
  else if (phase === 'try') {
    if (walk(c, iona, TRY_A, dt, 1.4, .35)) {
      iona.heading = Math.PI / 2;
      say(c, 'le02.v1.turn-tight');
      note(c, 'Bay 1 by the lamp: Iona gets her trolley in but cannot turn it. She would reverse into the ferry queue.');
      m.text.walk = 'back';
      person(c, 'teodor', TEODOR_W, Math.PI / 2); m.text['loc.cart'] = 'teodor';
    }
  } else if (phase === 'back' || phase === 'choose') {
    const atVan = walk(c, iona, VAN_DOOR, dt, 1.5, .5);
    const rolling = !!teodor && teodor.health > 0 && !m.flags['left.teodor'];
    if (rolling) {
      if (walk(c, teodor, DEMO_MEET, dt, 1.4, .5)) face(teodor, me);
      if (!m.flags.passSaid && (gap(teodor, iona) < 8 || gap(teodor, me) < 8)) { m.flags.passSaid = true; say(c, 'le02.v1.pass'); }
    }
    if (atVan) face(iona, phase === 'back' ? LINE : me);
    if (phase === 'back' && atVan && (!rolling || teodor!.x > LINE.x + 1)) {
      if (rolling) say(c, 'le02.v1.boundary');
      note(c, "Basil's painted boundary crosses the public walkway. The ferry queue stands on it twice a day.");
      m.text.walk = 'choose';
    }
  } else if (phase === 'settle') {
    if (teodor && teodor.health > 0 && !m.flags['left.teodor'] && walk(c, teodor, DEMO_MEET, dt, 1.4, .5)) face(teodor, me);
    if (walk(c, iona, standAt(ionaBay(m)), dt, 1.5, .4)) {
      iona.heading = 0; m.text['loc.itrolley'] = ionaBay(m);
      say(c, m.text.layout === 'turn' ? 'le02.v1.room' : 'le02.v1.reverse');
      Object.assign(m.text, { demo: 'teodor', step: 'arrive' });
      goto(c, 'demo');
    }
  }
}
/** Two short demonstrations: the shade or the lamp, a turn in bay 2, and the posted terms. */
function demoBeat(c: LongCtx, dt: number): void {
  const m = c.run, slot = m.text.demo as Customer, me = rarePlayer(c.s);
  if (slot !== 'teodor' && slot !== 'hester') return;
  const actor = who(c, slot);
  if (!actor || actor.health <= 0 || m.flags[`left.${slot}`]) {
    // The next customer comes once this one is out of earshot: they were never meant to meet.
    if (actor && actor.health > 0 && gap(actor, DEMO_MEET) < 8) return;
    if (slot === 'teodor') {
      Object.assign(m.text, { demo: 'hester', step: 'arrive', 'loc.barrow': 'hester' });
      person(c, 'hester', HESTER_IN, Math.PI / 2);
    } else { m.text.demo = 'done'; goto(c, 'bench', 'le02.v1.bench'); }
    return;
  }
  const step = m.text.step ?? 'arrive';
  if (step === 'arrive') {
    if (walk(c, actor, DEMO_MEET, dt, 1.4, .5)) { say(c, `le02.v1.${slot}`); m.text.step = 'look'; }
  } else if (step === 'looking') {
    if (walk(c, actor, slot === 'teodor' ? STAND.shade : STAND.lamp, dt, 1.3, .4)) {
      if (slot === 'teodor') { face(actor, SHADE); say(c, 'le02.v1.shade'); note(c, 'Shade till four, said Basil. It is not yet eleven and the shade is already moving.'); }
      else {
        face(actor, LAMP); say(c, 'le02.v1.lamp-ask');
        if (basilHere(c)) say(c, 'le02.v1.lamp-claim');
        say(c, 'le02.v1.lamp-plate'); m.flags['disc.lamp'] = true;
        note(c, 'The lamp carries a harbor board plate, No. 41. Basil did not install it.');
      }
      m.text.step = 'turn';
    }
  } else if (step === 'turning') {
    if (walk(c, actor, STAND.turn, dt, 1.2, .35)) {
      say(c, `le02.v1.turn-${slot}-${m.text.layout === 'turn' ? 'room' : 'tight'}`);
      m.text.step = 'terms';
    }
  } else if (step === 'reading') {
    if (walk(c, actor, STAND.terms, dt, 1.3, .4)) {
      face(actor, PLACARD); say(c, `le02.v1.terms-${slot}`);
      if (slot === 'hester') { m.flags['disc.temporary'] = true; note(c, "Hester's card says temporary. Basil's sign says permanent."); }
      m.text.step = 'say';
    }
  } else if (step !== 'leaving') face(actor, me);
}

function stepTwo(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c);
  m.progress = stage === 'claims' ? .1 : stage === 'needs' ? .35 : stage === 'arrange' ? .55 : .8;
  if (!m.flags.apartSaid) { m.flags.apartSaid = true; if (basilHere(c)) say(c, 'le02.v2.apart'); }
  if (stage === 'claims' && claimsSeen(c) && !basilHere(c)) goto(c, 'needs');
  else if (stage === 'needs' && needsHeard(c)) goto(c, 'arrange');
  else if (stage === 'arrange' && arranged(c)) toOffer(c);
  else if (stage === 'offer' && !m.flags.offerMade && !m.flags.offerSkipped) {
    const anton = who(c, 'anton');
    if (!anton || anton.health <= 0 || m.flags.offerWithdrawn || m.flags['left.anton']) { m.flags.offerSkipped = true; return; }
    const leg = m.values.antonLeg ?? 1;
    if (leg < ANTON_ROUTE.length) {
      if (walk(c, anton, ANTON_ROUTE[leg], dt, 1.5, leg === ANTON_ROUTE.length - 1 ? .45 : .8)) m.values.antonLeg = leg + 1;
      return;
    }
    m.flags.offerMade = true; m.flags.antonHere = true;
    say(c, 'le02.v2.offer');
    note(c, 'Anton offered $480 for the customer list. Deposits would become introduction fees, plus a service fee. No land changes hands.');
    if (basilHere(c)) { say(c, 'le02.v2.disappear'); say(c, 'le02.v2.present'); }
  }
}
const claimants = (c: LongCtx): Claimant[] => PAY_ORDER.filter(slot => present(c, slot));
const claimsSeen = (c: LongCtx): boolean => claimants(c).every(slot => c.run.flags[`card.${slot}`]) && (c.run.flags.recalled || !reps(c.run).length);
const needsHeard = (c: LongCtx): boolean => claimants(c).every(slot => c.run.flags[`need.${slot}`]);
const rotaOpen = (c: LongCtx): boolean => !dead(c, 'teodor') && !dead(c, 'hester');
function arranged(c: LongCtx): boolean {
  const m = c.run;
  return (where(m, 'barrow') === 'hold' || dead(c, 'hester')) && where(m, 'b3') === 'desk' && (m.flags.rota || !rotaOpen(c)) && !carrying(c);
}
function toOffer(c: LongCtx): void {
  const m = c.run;
  if (alive(c, 'anton') && !m.flags.offerWithdrawn) { person(c, 'anton', ANTON_ROUTE[0], Math.PI); m.values.antonLeg = 1; }
  else m.flags.offerSkipped = true;
  goto(c, 'offer');
}

function stepThree(c: LongCtx): void {
  const m = c.run, stage = stageName(c);
  m.progress = stage === 'gather' ? .05 : stage === 'terms' ? .15 : stage === 'settle' ? .3 + settleShare(c) * .45 : stage === 'pitch' ? .82 : .92;
  if (!m.flags.openSaid) {
    m.flags.openSaid = true;
    if (m.text.basil === 'gone') say(c, 'le02.v3.basil-gone');
    else if (basilHere(c)) say(c, 'le02.v3.basil-here');
  }
  if (stage !== 'settle') return;
  if (plan(m) !== 'sell') for (const slot of PAY_ORDER) if (!m.text[`paid.${slot}`] && dead(c, slot)) {
    m.text[`paid.${slot}`] = 'held'; note(c, `${FIRST[slot]}'s envelope is held: $${envelope(m, slot)}, not handed to anybody else.`);
  }
  if (settleChecks(c).every(Boolean)) toPitch(c);
}
/** Everything the chosen terms require on the ground before anyone gives a speech. */
function settleChecks(c: LongCtx): boolean[] {
  const m = c.run, p = plan(m), paidUp = PAY_ORDER.every(slot => !!m.text[`paid.${slot}`]);
  if (carrying(c)) return [false];
  if (p === 'common') return [paidUp, swapDone(c), m.text.placard === 'amended', turnable(m)];
  if (p === 'close') return [paidUp, where(m, 'b2') === 'van', where(m, 'b3') === 'van', m.text.placard === 'corrected', where(m, 'bench') === 'van',
    !present(c, 'hester') || where(m, 'barrow') === 'hester'];
  if (p === 'sell') return [m.text.placard === 'down', where(m, 'fee') === 'placard', ...claimants(c).map(slot => !!m.text[`consent.${slot}`]), !!m.flags.signed];
  return [false];
}
const settleShare = (c: LongCtx): number => { const checks = settleChecks(c); return checks.filter(Boolean).length / Math.max(1, checks.length); };
const turnable = (m: Memory): boolean => m.text.layout === 'turn' || where(m, 'bench') === 'D' && where(m, 'b1') === 'D';
function swapDone(c: LongCtx): boolean {
  const m = c.run;
  if (dead(c, 'teodor') || dead(c, 'hester')) return true;
  return where(m, 'cart') === 'rest' && where(m, 'barrow') === 'B';
}
function toPitch(c: LongCtx): void {
  goto(c, 'pitch');
  if (basilHere(c)) {
    say(c, 'le02.v3.pitch');
    if (reps(c.run).includes('repeated')) say(c, 'le02.v3.pitch-quote');
  } else if (present(c, 'iona')) say(c, 'le02.v3.pitch-absent');
}

// ── Use ─────────────────────────────────────────────────────────────────────
function use(c: LongCtx, id: string): void {
  const m = c.run, ep = m.episode, stage = stageName(c);
  if (id === 'calm') { m.flags.threat = false; notice(c, 'Everyone waits until the weapon is away.'); return; }
  if (m.flags.threat || c.s.wanted.phase !== 'clear') return;
  if (id === 'placard') {
    if (!m.flags.placardRead) { m.flags.placardRead = true; say(c, 'le02.v1.placard'); note(c, 'Placard: permanent pitches by arrangement. No owner is named, and there is no permit number.'); }
    return;
  }
  if (id.startsWith('lift-')) { lift(c, id.slice(5)); return; }
  if (ep === 0) useOne(c, id, stage); else if (ep === 1) useTwo(c, id, stage); else useThree(c, id, stage);
}

function useOne(c: LongCtx, id: string, stage: string): void {
  const m = c.run;
  if (stage === 'boards' && id.startsWith('set-')) {
    const board = carrying(c) as Board, bay = id.slice(4);
    if (!BOARDS.includes(board) || PLANNED[board] !== bay) return;
    put(c, bay);
    if (board === 'b1') say(c, 'le02.v1.lamp');
    if (BOARDS.every(key => isBay(where(m, key)))) {
      say(c, 'le02.v1.boards'); note(c, 'Three numbered pitches stand on the corner. Board 1 is the premium bay, by the lamp.');
      person(c, 'iona', IONA_IN, Math.PI / 2);
      Object.assign(m.text, { walk: 'arrive', 'loc.itrolley': 'iona' });
      goto(c, 'walk');
    }
    return;
  }
  if (stage === 'walk') {
    const phase = m.text.walk ?? 'arrive';
    if (id === 'meet-iona' && phase === 'arrive') { say(c, 'le02.v1.iona'); m.text.walk = 'follow'; }
    else if (id === 'show-a' && phase === 'follow') m.text.walk = 'try';
    else if (phase === 'choose') {
      if (id === 'retain' || id === 'set-A' && carrying(c) === 'b1') chooseLayout(c, 'plan');
      else if (id === 'set-D' && carrying(c) === 'b1') chooseLayout(c, 'turn');
    }
    return;
  }
  if (stage === 'demo') {
    const slot = m.text.demo as Customer, step = m.text.step ?? '';
    if (slot !== 'teodor' && slot !== 'hester' || !present(c, slot)) return;
    if (id === 'look' && step === 'look') m.text.step = 'looking';
    else if (id === 'turn' && step === 'turn') m.text.step = 'turning';
    else if (id === 'terms' && step === 'terms') m.text.step = 'reading';
    else if ((id === 'qualify' || id === 'repeat') && step === 'say') {
      const kind = id === 'qualify' ? 'qualified' : 'repeated';
      decide(c, `rep-${slot}`, () => {
        m.text[`rep.${slot}`] = kind;
        say(c, `le02.v1.${kind}`, { repeat: true });
        if (basilHere(c)) say(c, kind === 'qualified' ? 'le02.v1.promise' : 'le02.v1.promise-repeat');
        note(c, kind === 'qualified' ? `Mara told ${FIRST[slot]} she could show the space, not who owns it.` : `Mara repeated Basil's sign to ${FIRST[slot]}: permanent pitches, by arrangement.`);
        m.text.step = 'leaving';
        depart(c, slot, slot === 'teodor' ? 'east' : 'west');
      });
    }
    return;
  }
  if (stage === 'bench') {
    if (id === 'set-bench' && carrying(c) === 'bench') {
      put(c, ionaBay(m));
      say(c, m.text.layout === 'turn' ? 'le02.v1.bench-set' : 'le02.v1.bench-tight'); say(c, 'le02.v1.wheel');
      note(c, `Iona's bench stands in her bay${worn(m, 'bench') ? ', dented from the van' : ''}.`);
    } else if (id === 'set-trolley' && carrying(c) === 'trolley') put(c, 'bench');
    else if (id === 'key' && m.flags.wheelFixed && basilHere(c)) { say(c, 'le02.v1.key'); chapterEnd(c, summaryOne(c)); }
  }
}
function chooseLayout(c: LongCtx, layout: 'plan' | 'turn'): void {
  const m = c.run;
  decide(c, `layout-${layout}`, () => {
    if (carrying(c) === 'b1') put(c, layout === 'turn' ? 'D' : 'A');
    m.text.layout = layout; m.text.ionaBay = layout === 'turn' ? 'D' : 'A';
    if (basilHere(c)) say(c, layout === 'turn' ? 'le02.v1.revise' : 'le02.v1.retain');
    note(c, layout === 'turn' ? "Mara moved board 1 to the far bay so Iona can turn her trolley. Basil calls it 'the quiet premium'."
      : 'Board 1 stayed by the lamp: the premium label on the worst turning room on the corner.');
    m.text.walk = 'settle';
  });
}

function useTwo(c: LongCtx, id: string, stage: string): void {
  const m = c.run;
  if (stage === 'claims') {
    if (id.startsWith('card-')) {
      const slot = id.slice(5) as Claimant;
      if (m.flags[`card.${slot}`] || !present(c, slot)) return;
      m.flags[`card.${slot}`] = true; say(c, `le02.v2.card-${slot}`);
      note(c, slot === 'iona' ? 'Iona: card No. 1, $180.' : slot === 'teodor' ? 'Teodor: card No. 2, $220, "permanent", underlined.' : 'Hester: card No. 2, $150, "temporary".');
      if (m.flags['card.teodor'] && m.flags['card.hester'] && !m.flags.overlap) {
        m.flags.overlap = true; say(c, 'le02.v2.overlap');
        note(c, 'Two cards for bay 2. Teodor works mornings, Hester afternoons; they have never met.');
      }
    } else if (id === 'recall' && !m.flags.recalled && reps(m).length) {
      m.flags.recalled = true;
      const told = reps(m);
      say(c, told.every(kind => kind === 'qualified') ? 'le02.v2.recall-qualified' : told.every(kind => kind === 'repeated') ? 'le02.v2.recall-repeated' : 'le02.v2.recall-mixed');
    } else if (id === 'challenge' && claimsSeen(c) && basilHere(c)) { say(c, 'le02.v2.challenge'); goto(c, 'needs'); }
    return;
  }
  if (stage === 'needs' && id.startsWith('need-')) {
    const slot = id.slice(5) as Claimant;
    if (m.flags[`need.${slot}`] || !present(c, slot)) return;
    m.flags[`need.${slot}`] = true; say(c, `le02.v2.need-${slot}`);
    note(c, slot === 'teodor' ? 'Teodor wants his $220 back. He can push his cart anywhere.'
      : slot === 'hester' ? "Hester wants her barrow out of Basil's 'security' first, then the money."
        : 'Iona needs somewhere to work: she gave Mrs. Achterberg this address for her radio.');
    return;
  }
  if (stage === 'arrange') {
    if (id === 'set-hold' && carrying(c) === 'barrow') { put(c, 'hold'); say(c, 'le02.v2.held'); note(c, "Hester's barrow stands in a holding bay, labeled with her name."); }
    else if (id === 'set-desk' && carrying(c) === 'b3') { put(c, 'desk'); say(c, 'le02.v2.evidence'); note(c, 'Board 3 was painted over to read 2. It is on the desk as evidence.'); }
    else if (id === 'rota' && !m.flags.rota && rotaOpen(c)) { m.flags.rota = true; say(c, 'le02.v2.rota'); note(c, 'A rota is pinned to board 2: Teodor mornings, Hester afternoons.'); }
    return;
  }
  if (stage === 'offer') {
    if ((id === 'keep-basil' || id === 'release-basil') && m.flags.offerMade && !m.text.basil && basilHere(c)) {
      const keep = id === 'keep-basil';
      decide(c, keep ? 'basil-keep' : 'basil-release', () => {
        m.text.basil = keep ? 'present' : 'gone';
        say(c, keep ? 'le02.v2.keep' : 'le02.v2.release');
        note(c, keep ? 'Basil stays for the meeting, and so does his commission.' : 'Mara let Basil go. His commission left in his pocket.');
        if (!keep) depart(c, 'basil', 'west');
      });
    } else if (id === 'desk' && deskReady(c)) {
      if (!m.text.basil) m.text.basil = basilHere(c) ? 'present' : 'gone';
      m.flags.claimsOnDesk = true;
      say(c, 'le02.v2.desk'); say(c, 'le02.v2.tin');
      note(c, `On the desk: $${TIN} in the tin against $550 of cards, and board 3 with the three under the paint.`);
      chapterEnd(c, summaryTwo(c));
    }
  }
}
const deskReady = (c: LongCtx): boolean => !carrying(c) && (!!c.run.flags.offerSkipped || !!c.run.flags.offerMade && (!!c.run.text.basil || !basilHere(c)));

function planOpen(c: LongCtx, key: string): boolean {
  if (key === 'common') return !!c.run.flags.rota && rotaOpen(c);
  if (key === 'close') return true;
  return key === 'sell' && present(c, 'anton') && !c.run.flags.offerWithdrawn;
}
function stanceOpen(c: LongCtx, key: string): boolean {
  const told = reps(c.run);
  if (key === 'acknowledge') return true;
  if (key === 'distinguish') return told.length > 0 && told.every(kind => kind === 'qualified');
  return key === 'accept' && plan(c.run) === 'sell';
}
function useThree(c: LongCtx, id: string, stage: string): void {
  const m = c.run, p = plan(m);
  if (stage === 'gather' && id === 'open') { say(c, 'le02.v3.choice'); goto(c, 'terms'); return; }
  if (stage === 'terms' && id.startsWith('plan-')) {
    const key = id.slice(5) as Plan;
    if (!planOpen(c, key)) return;
    decide(c, `plan-${key}`, () => {
      m.text.plan = key;
      const commission = key !== 'sell' && m.text.basil === 'present' && basilHere(c);
      m.flags.commission = commission;
      m.values.pot = key === 'sell' ? 0 : TIN + (commission ? COMMISSION : 0);
      say(c, `le02.v3.plan-${key}`);
      note(c, key === 'common' ? 'Terms: shared bays, temporary and written down. The tin goes back to the cards.'
        : key === 'close' ? "Terms: close the frontage, give back what's here, and say out loud what isn't."
          : 'Terms: Anton buys the customer list. Deposits become disclosed introduction fees, for each customer who says yes.');
      goto(c, 'settle');
    });
    return;
  }
  if (stage === 'settle') {
    if (id === 'contribute') {
      if (p !== 'common' || m.flags.contributed || PAY_ORDER.some(slot => m.text[`paid.${slot}`] === 'yes') || c.s.player.cash < CONTRIBUTION) return;
      decide(c, 'contribute', () => {
        c.s.player.cash -= CONTRIBUTION; m.flags.contributed = true; m.values.pot = (m.values.pot ?? 0) + CONTRIBUTION;
        const effects = c.record.long?.effects;
        if (effects && !effects.includes('LE02:contribution')) effects.push('LE02:contribution');
        say(c, 'le02.v3.contribute'); note(c, `Mara put $${CONTRIBUTION} of her own in the tin. She did not owe it.`);
      });
    } else if (id.startsWith('pay-')) pay(c, id.slice(4) as Claimant);
    else if (p === 'common') commonUse(c, id);
    else if (p === 'close') closeUse(c, id);
    else if (p === 'sell') sellUse(c, id);
    return;
  }
  if (stage === 'pitch' && stanceOpen(c, id)) {
    decide(c, `stance-${id}`, () => {
      m.text.stance = id; say(c, `le02.v3.${id}`);
      note(c, id === 'acknowledge' ? 'Mara owned what she said for Basil.' : id === 'distinguish' ? 'Mara said exactly what she had promised, and what she had not.' : 'Mara called it sold.');
      goto(c, 'image');
    });
    return;
  }
  if (stage === 'image') {
    if (id === 'turn-board' && p === 'common') { m.text['face.b1'] = 'turned'; say(c, 'le02.v3.turn'); finish(c); }
    else if (id === 'fold-board' && p === 'close') { m.text['loc.b1'] = 'kept'; say(c, 'le02.v3.fold'); finish(c); }
    else if (id === 'cover-board' && p === 'sell') { m.text['face.b1'] = 'gilt'; say(c, 'le02.v3.cover'); finish(c); }
  }
}
function pay(c: LongCtx, slot: Claimant): void {
  const m = c.run;
  if (nextPay(m) !== slot || !present(c, slot) || plan(m) === 'sell') return;
  const give = envelope(m, slot), full = give >= CLAIM[slot];
  m.text[`paid.${slot}`] = 'yes'; m.values[`give.${slot}`] = give;
  if (slot === 'teodor') say(c, rep(m, 'teodor') === 'repeated' ? 'le02.v3.paid-teodor-told' : 'le02.v3.paid-teodor');
  else say(c, `le02.v3.${full ? 'paid' : 'short'}-${slot}`);
  note(c, `${FIRST[slot]} got $${give}${full ? ' back, in full' : ` of $${CLAIM[slot]}`}.`);
  if (plan(m) === 'close' && slot === 'teodor') { m.text['loc.cart'] = 'teodor'; depart(c, 'teodor', 'east'); }
  if (plan(m) === 'close' && PAY_ORDER.every(other => !!m.text[`paid.${other}`] || dead(c, other)) && unrecovered(m) > 0) say(c, 'le02.v3.unrecovered');
}
function commonUse(c: LongCtx, id: string): void {
  const m = c.run, held = carrying(c);
  if (id === 'set-rest' && held === 'cart') put(c, 'rest');
  else if (id === 'set-B' && held === 'barrow') put(c, 'B');
  else if (id === 'set-D' && (held === 'bench' || held === 'b1')) {
    put(c, 'D');
    if (where(m, 'bench') === 'D' && m.text.ionaBay !== 'D') { m.text.ionaBay = 'D'; m.text['loc.itrolley'] = 'D'; note(c, "Iona's bench moved to the far bay, where she can turn."); }
  } else if (id === 'amend' && m.text.placard !== 'amended') {
    m.text.placard = 'amended'; say(c, 'le02.v3.amend');
    note(c, 'The placard now reads: shared bays, temporary, no ownership, ferry access always.');
  } else return;
  if (!m.flags.demonstrated && !dead(c, 'teodor') && !dead(c, 'hester') && swapDone(c) && turnable(m)) {
    m.flags.demonstrated = true; say(c, 'le02.v3.demonstrate');
    note(c, 'Cart out, barrow in, and Iona can still turn her trolley: the shared bay works.');
  }
}
function closeUse(c: LongCtx, id: string): void {
  const m = c.run;
  if (id === 'set-van') {
    const key = put(c, 'van');
    if (key === 'b2' || key === 'b3') say(c, 'le02.v3.dismantle');
    if (key === 'bench') { say(c, 'le02.v3.load-bench'); note(c, "Iona's bench is in the van, vise and all. It goes where she goes."); }
  } else if (id === 'correct' && m.text.placard !== 'corrected') {
    m.text.placard = 'corrected'; say(c, 'le02.v3.corrected');
    note(c, 'The corrected notice says no pitches were ever for sale, and lists what was not recovered, by name.');
  } else if (id === 'set-hester' && carrying(c) === 'barrow' && m.text['paid.hester']) {
    put(c, 'hester'); say(c, 'le02.v3.barrow-back');
    note(c, 'Hester took her barrow back to find a corner nobody is selling.');
    depart(c, 'hester', 'west');
  }
}
function sellUse(c: LongCtx, id: string): void {
  const m = c.run;
  if (id === 'placard-down' && m.text.placard !== 'down') { m.text.placard = 'down'; note(c, 'The permanent-pitches placard came down.'); }
  else if (id === 'set-placard' && carrying(c) === 'fee' && m.text.placard === 'down') {
    put(c, 'placard'); say(c, 'le02.v3.fee-board');
    note(c, "Gilt's fee board is up: bay introductions, a daily service fee, no ownership implied.");
  } else if (id.startsWith('offer-')) {
    const slot = id.slice(6) as Claimant;
    if (m.text[`consent.${slot}`] || !present(c, slot)) return;
    // Each answer follows what Mara actually did for them.
    const yes = slot === 'iona' ? m.text.layout === 'turn' : rep(m, slot) === 'qualified';
    m.text[`consent.${slot}`] = yes ? 'yes' : 'no';
    say(c, `le02.v3.${yes ? 'accept' : 'refuse'}-${slot}`);
    note(c, yes ? `${FIRST[slot]} accepted the disclosed fees.` : `${FIRST[slot]} refused and left with ${slot === 'teodor' ? 'the cart' : slot === 'hester' ? 'the barrow' : 'her bench'}.`);
    if (yes) return;
    if (slot === 'teodor') m.text['loc.cart'] = 'teodor';
    if (slot === 'hester') m.text['loc.barrow'] = 'hester';
    if (slot === 'iona') { m.text['loc.bench'] = 'gone'; m.text['loc.itrolley'] = 'iona'; }
    depart(c, slot, slot === 'teodor' ? 'east' : 'west');
  } else if (id === 'sign' && sellReady(c) && !m.flags.signed) {
    decide(c, 'sale', () => {
      m.flags.signed = true;
      if (basilHere(c)) say(c, 'le02.v3.receipt');
      note(c, 'Mara signed the customer list over to Anton, fees disclosed.');
    });
  }
}
const sellReady = (c: LongCtx): boolean => c.run.text.placard === 'down' && where(c.run, 'fee') === 'placard' && claimants(c).every(slot => !!c.run.text[`consent.${slot}`]);
function finish(c: LongCtx): void {
  const m = c.run, p = plan(m);
  if (!p) return;
  const key = KEY[p];
  say(c, `le02.end.${key}`);
  const effects = c.record.long?.effects, effect = p === 'common' ? 'LE02:repair-favor' : p === 'sell' ? 'LE02:parking-reservation' : '';
  if (effects && effect && !effects.includes(effect)) effects.push(effect);
  conclude(c, key, undefined, summaryThree(c));
}

// ── Leaving ─────────────────────────────────────────────────────────────────
function policy(c: LongCtx) { return c.run.flags.threat ? 'withdraw' as const : 'suspend' as const; }
function warning(): string {
  return 'Every claim goes on the desk with a name and an amount, and the corner goes back to the ferry. Nothing is sold because you left.';
}
function withdraw(c: LongCtx): void {
  drop(c);
  if (present(c, 'iona')) say(c, 'le02.end.claims_recorded');
  conclude(c, 'claims_recorded', 0);
}

// ── Summaries ───────────────────────────────────────────────────────────────
// Each summary also becomes a recap line, so it stays well inside the 300 characters a saved line holds.
function heard(m: Memory): string {
  const teodor = rep(m, 'teodor'), hester = rep(m, 'hester');
  const phrase = (kind: string): string => kind === 'qualified' ? 'she could not say who owns it' : "Basil's sign repeated word for word";
  if (teodor && teodor === hester) return `Both customers heard ${phrase(teodor)}.`;
  const parts = [teodor ? `Teodor heard ${phrase(teodor)}` : '', hester ? `Hester heard ${phrase(hester)}` : ''].filter(Boolean);
  return parts.length ? `${parts.join('; ')}.` : '';
}
function summaryOne(c: LongCtx): string {
  const m = c.run;
  return [
    "Mara set out Basil's three pitches.",
    m.text.layout === 'turn' ? 'Board 1 moved to the far bay so Iona can turn.' : 'Board 1 stayed by the lamp; Iona must reverse out.',
    heard(m),
    `Iona's bench is in${worn(m, 'bench') ? ', dented,' : ''} and Basil's wheel is fixed. There is no lock, and no key.`,
  ].filter(Boolean).join(' ');
}
function summaryTwo(c: LongCtx): string {
  const m = c.run;
  return [
    'Two cards for bay 2; board 3 was painted over to make the second.',
    where(m, 'barrow') === 'hold' ? "Hester's barrow is held in her name." : '',
    m.flags.rota ? 'Rota: Teodor mornings, Hester afternoons.' : '',
    m.flags.offerWithdrawn ? 'Anton withdrew his offer.' : m.flags.offerMade ? 'Anton offered $480 for the list.' : '',
    m.text.basil === 'present' && !dead(c, 'basil') ? 'Basil stays, with his commission.' : m.text.basil === 'gone' ? 'Basil left, with his commission.' : '',
    `On the desk: $${TIN} against $550 of cards.`,
  ].filter(Boolean).join(' ');
}
function summaryThree(c: LongCtx): string {
  const m = c.run, p = plan(m), parts: string[] = [];
  const money = PAY_ORDER.map(slot => m.text[`paid.${slot}`] === 'yes'
    ? `${FIRST[slot]} $${m.values[`give.${slot}`] ?? 0}${(m.values[`give.${slot}`] ?? 0) < CLAIM[slot] ? ` of $${CLAIM[slot]}` : ''}`
    : m.text[`paid.${slot}`] === 'held' ? `${FIRST[slot]}'s $${envelope(m, slot)} held` : '').filter(Boolean).join(', ');
  if (p === 'common') {
    parts.push('Shared bays, temporary and written down, with a rota for bay 2.');
    parts.push(`Paid: ${money}${m.flags.contributed ? ` (with Mara's $${CONTRIBUTION})` : ''}.`);
    if (m.text.basil === 'present' && !dead(c, 'basil')) parts.push('Basil stays on as a supervised helper.');
  } else if (p === 'close') {
    const missing = unrecovered(m);
    parts.push('The frontage came down.');
    parts.push(`Returned: ${money}.`);
    parts.push(missing > 0 ? `$${missing} was not recoverable and is named on the notice.` : 'Every dollar came back.');
  } else {
    const yes = PAY_ORDER.filter(slot => m.text[`consent.${slot}`] === 'yes').map(slot => FIRST[slot]);
    const no = PAY_ORDER.filter(slot => m.text[`consent.${slot}`] === 'no');
    parts.push('Anton bought the customer list for $480; the fees are disclosed on a Gilt board.');
    if (yes.length) parts.push(`${list(yes)} accepted.`);
    for (const slot of no) parts.push(`${FIRST[slot]} refused and took ${OWN[slot]} away.`);
  }
  if (m.text.stance) parts.push(m.text.stance === 'acknowledge' ? 'Mara owned what she said for Basil.'
    : m.text.stance === 'distinguish' ? 'Mara said what she had and had not promised.' : 'Mara called it sold.');
  return parts.join(' ');
}

// ── Presentation ────────────────────────────────────────────────────────────
function boardVariant(m: Memory, board: Board, ending: string): string {
  if (ending === 'pitch_closed') return 'down';
  if (board === 'b1') return m.text['face.b1'] || 'n1';
  if (board === 'b2') return m.flags.rota ? 'rota' : 'n2';
  return m.flags.painted ? 'n3-two' : 'n3';
}
function boardLabel(m: Memory, board: Board, ending: string): string {
  if (ending === 'pitch_closed') return `Board ${NUMBER[board]}, face to the wall`;
  if (board === 'b1') return m.text['face.b1'] === 'turned' ? 'Board 1, turned to its blank side' : m.text['face.b1'] === 'gilt' ? 'Board 1 under a clean Gilt sign' : m.text.layout === 'turn' ? 'Board 1 · the quiet premium' : 'Board 1 · premium, by the lamp';
  if (board === 'b2') return m.flags.rota ? 'Board 2 · rota: Teodor mornings, Hester afternoons' : 'Board 2';
  return m.flags.painted ? 'Board 3, painted over to read 2' : 'Board 3';
}
function dressing(v: LongViewCtx, m: Memory, ending: string): RarePropView[] {
  const out: RarePropView[] = [], run = v.run;
  const actor = (slot: string): NpcState | undefined => {
    const found = run ? who({ s: v.s, run }, slot) : undefined;
    return found && found.health > 0 ? found : undefined;
  };
  const consent = (slot: Claimant): boolean => m.text[`consent.${slot}`] === 'yes';
  const benchBay = where(m, 'bench');
  out.push(prop('lamp', 'harbor-lamp', m.flags['disc.lamp'] || ending ? 'Harbor board lamp · plate No. 41' : 'Lamp by the corner', LAMP, { variant: 'off' }));
  // Basil's three painted bays and the old faded outline at the far end, which only counts once somebody uses it.
  const used = (bay: Bay): boolean => bay !== 'D' || benchBay === 'D' || BOARDS.some(board => where(m, board) === 'D') || m.text.ionaBay === 'D';
  for (const bay of BAY_LIST) out.push(prop(`mark-${bay}`, 'pitch-mark', used(bay) ? 'Painted bay' : 'Old faded outline', BAYS[bay],
    { heading: 0, variant: !used(bay) ? 'faded' : ending === 'close_and_settle' ? 'numbered' : '' }));
  if (!ending) out.push(prop('line', 'pitch-line', "Basil's painted boundary, across the public walkway", LINE, { heading: 0 }));
  const placard = m.text.placard || 'permanent';
  if (ending === 'claims_recorded') out.push(prop('claims', 'claims-notice', 'Claims recorded · B. Quade pitches · enquire at the terminal office', PLACARD, { heading: Math.PI }));
  else if (ending === 'sell_the_scheme' || placard === 'down') {
    if (ending || where(m, 'fee') === 'placard') out.push(prop('fee', 'gilt-board', 'Gilt fee board · bay introductions, daily service fee, no ownership implied', PLACARD, { heading: Math.PI }));
  } else out.push(prop('placard', 'lease-placard', PLACARD_LABEL[placard] ?? PLACARD_LABEL.permanent, PLACARD, { heading: Math.PI, variant: placard === 'permanent' ? '' : placard }));
  const counted = m.flags.claimsOnDesk || ending === 'claims_recorded' || ending === 'pitch_closed';
  if (!ending || ending === 'common_bays' || ending === 'claims_recorded' || ending === 'pitch_closed')
    out.push(prop('desk', 'sales-desk', counted && ending !== 'common_bays' ? 'Sales desk · every card and the tin, laid out to count' : "Basil's folding sales desk",
      DESK, { heading: Math.PI, variant: counted && ending !== 'common_bays' ? 'claims' : '' }));
  if (!ending && v.episode === 2 && where(m, 'fee') === 'desk' && !m.flags.offerWithdrawn && (!m.text.plan || m.text.plan === 'sell'))
    out.push(prop('fee', 'gilt-board', "Gilt's fee board, leaning, waiting for a yes", FEE_HOME, { heading: Math.PI }));
  // Boards
  if (ending === 'claims_recorded' || !ending && BOARDS.some(board => where(m, board) === 'stack'))
    out.push(prop('stack', 'pitch-board', ending ? 'Numbered boards, stacked face in' : 'Numbered boards, stacked', STACK, { heading: Math.PI, variant: 'stack' }));
  if (ending !== 'claims_recorded' && ending !== 'close_and_settle') for (const board of BOARDS) {
    if (board === 'b3' && (ending === 'common_bays' || ending === 'sell_the_scheme')) continue;
    const place = where(m, board), p = isBay(place) ? boardAt(place) : place === 'desk' ? DESK_BOARD : null;
    if (p) out.push(prop(board, 'pitch-board', boardLabel(m, board, ending), p, { heading: Math.PI, variant: boardVariant(m, board, ending) }));
  }
  // Iona's bench and both trolleys
  const benchShown = isBay(benchBay) && (ending !== 'close_and_settle' && (ending !== 'sell_the_scheme' || consent('iona')));
  if (benchShown) out.push(prop('bench', 'workbench', `${LABEL.bench}${worn(m, 'bench') ? ' · dented' : ''}`, benchAt(benchBay as Bay), { heading: Math.PI, variant: worn(m, 'bench') ? 'worn' : '' }));
  const trolley = where(m, 'trolley'), trolleyAt2 = trolley === 'desk' ? TROLLEY_HOME : trolley === 'bench' && isBay(benchBay) ? trolleyAt(benchBay) : null;
  if (trolleyAt2 && (!ending || ending === 'common_bays'))
    out.push(prop('trolley', 'hand-trolley', m.flags.wheelFixed ? "Basil's trolley · wheel fixed" : "Basil's trolley · one wheel on backwards", trolleyAt2, { heading: Math.PI, variant: m.flags.wheelFixed ? '' : 'wobbly' }));
  const own = where(m, 'itrolley'), iona = actor('iona');
  if (own === 'iona' && iona) out.push(prop('itrolley', 'hand-trolley', "Iona's trolley", ahead(iona, .75), { heading: iona.heading, variant: 'loaded' }));
  else if (isBay(own) && (!ending || ending === 'common_bays' || ending === 'sell_the_scheme' && consent('iona')))
    out.push(prop('itrolley', 'hand-trolley', "Iona's trolley", ownTrolleyAt(own), { heading: Math.PI, variant: 'loaded' }));
  // The customers' livelihoods
  const cart = where(m, 'cart'), teodor = actor('teodor'), cartLabel = `${LABEL.cart}${(m.values['cond.cart'] ?? 100) < 40 ? ' · damaged' : ''}`;
  if (cart === 'teodor' && teodor) out.push(prop('cart', 'coffee-cart', cartLabel, ahead(teodor, 1.15), { heading: teodor.heading + Math.PI / 2 }));
  else if (cart === 'B' && (!ending || ending === 'sell_the_scheme' && consent('teodor'))) out.push(prop('cart', 'coffee-cart', cartLabel, cartAt('B'), { heading: Math.PI }));
  else if (cart === 'rest' && !ending) out.push(prop('cart', 'coffee-cart', cartLabel, CART_REST, { heading: Math.PI }));
  const barrow = where(m, 'barrow'), hester = actor('hester'), barrowDamaged = (m.values['cond.barrow'] ?? 100) < 40 ? ' · damaged' : '';
  if (barrow === 'hester' && hester) out.push(prop('barrow', 'grinding-barrow', `${LABEL.barrow}${barrowDamaged}`, ahead(hester, 1.35), { heading: hester.heading + Math.PI }));
  else if ((isBay(barrow) || barrow === 'hold') && (!ending || ending === 'common_bays' || ending === 'sell_the_scheme' && consent('hester'))) {
    const p = ending === 'sell_the_scheme' ? barrowAt('C') : barrow === 'hold' ? HOLD : barrowAt(barrow as Bay);
    out.push(prop('barrow', 'grinding-barrow', barrow === 'hold' && !ending ? `Hester's barrow · held, labeled with her name${barrowDamaged}` : `${LABEL.barrow}${barrowDamaged}`, p, { heading: 0 }));
  }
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
    props.push(...dressing(v, { text: { 'loc.b1': 'stack', 'loc.b2': 'stack', 'loc.b3': 'stack', 'loc.trolley': 'desk' }, flags: {}, values: {} }, ''));
    stay('basil', BASIL_MEASURE, { heading: -Math.PI / 2 });
    return { phase: v.chapter.invitation, progress: 0, props, actors, targets };
  }
  props.push(...dressing(v, memory, ending));
  if (!run) {
    if (completed) {
      const bay = ionaBay(memory);
      if (ending === 'common_bays') {
        stay('iona', standAt(bay), { heading: 0, pose: 'working' });
        if (memory.text.basil === 'present') stay('basil', BASIL_SPOT, { heading: Math.PI });
      } else if (ending === 'close_and_settle') stay('iona', LAMP_SIDE, { heading: Math.PI });
      else if (ending === 'sell_the_scheme' && memory.text['consent.iona'] === 'yes') stay('iona', standAt(bay), { heading: 0, pose: 'working' });
    } else {
      if (memory.text.basil !== 'gone') stay('basil', BASIL_SPOT, { heading: Math.PI });
      if (benchUp(memory)) stay('iona', standAt(ionaBay(memory)), { heading: 0, pose: 'working' });
    }
    return { phase: completed ? v.meta.outcomes[ending]?.title ?? v.def.title : v.paused ? 'Paused' : v.chapter.invitation,
      progress: completed ? 1 : (record?.episode ?? 0) / 3, props, actors, targets };
  }
  const c = { ...v, run } as unknown as LongCtx, m = run, stage = v.chapter.stages[run.stage] ?? '', ep = v.episode;
  for (const slot of CAST) {
    const actor = who(c, slot);
    if (!actor) continue;
    const working = slot === 'iona' && benchUp(m) && gap(actor, standAt(ionaBay(m))) < 1 && !actor.moving && Math.abs(wrap(actor.heading)) < .3;
    const view = cast(v, slot, actor, working ? { pose: 'working' } : {});
    if (view) actors.push(view);
  }
  const T = (id: string, label: string, p: Vec2, r = 1.4): void => { targets.push(target(id, label, p, r)); };
  if (run.flags.threat) {
    const calm = who(c, 'iona') ?? who(c, 'basil');
    if (calm) T('calm', 'Put the weapon away', calm, 3);
    return { phase: 'A weapon is out. Nobody on the corner is moving.', progress: run.progress, props, actors, targets, pressure: 'Holster, then talk to them.' };
  }
  if (v.s.wanted.phase !== 'clear') return { phase: 'Police on the forecourt. Nobody works until it is clear.', progress: run.progress, props, actors, targets };
  const held = carrying(c), van = service(c), vanNear = !!van && van.health > 0 && gap(van, VAN_BAY) < 25;
  let phase = v.chapter.directions;
  let pressure: string | undefined = held ? `Carrying: ${LABEL[held] ?? held}` : undefined;
  const basil = basilHere(c) ? who(c, 'basil') : undefined;
  if (ep === 0) {
    if (!m.flags.placardRead && ['van', 'boards', 'walk'].includes(stage)) T('placard', 'Read the lease placard', PLACARD, 1.4);
    if (stage === 'van') {
      if (van && playerCar(v.s)?.id !== van.id) T('van', "Basil's van", van, .01);
      T('bay', 'Van bay at the corner', VAN_BAY, .01);
      phase = "Drive Basil's van round and park it in the bay at the corner.";
    } else if (stage === 'boards') {
      const next = BOARDS.find(board => where(m, board) === 'stack');
      if (!held && next) T(`lift-${next}`, `Lift board ${NUMBER[next]}`, STACK, 1.3);
      if (BOARDS.includes(held as Board)) { const bay = PLANNED[held as Board]; T(`set-${bay}`, `Set board ${NUMBER[held as Board]}${bay === 'A' ? ' by the lamp' : ''}`, boardAt(bay), 1.3); }
      phase = 'Set the numbered boards out in order. Board 1 goes by the lamp.';
    } else if (stage === 'walk') {
      const walkPhase = m.text.walk ?? 'arrive', iona = who(c, 'iona');
      if (walkPhase === 'arrive') { if (iona && gap(iona, IONA_KERB) < 1.5) T('meet-iona', 'Meet Iona at the kerb', iona, 2.2); phase = 'Someone with a trolley is coming along the walkway.'; }
      else if (walkPhase === 'follow') { T('show-a', 'Walk Iona into bay 1', BAYS.A, 2); phase = 'Walk her route from the street to her bay.'; }
      else if (walkPhase === 'choose') {
        if (!held) { if (basil) T('retain', 'Tell Basil: board 1 stays by the lamp', basil, 2.2); T('lift-b1', 'Lift board 1', boardAt('A'), 1.3); }
        if (held === 'b1') { T('set-D', 'Set board 1 in the far bay, where she can turn', boardAt('D'), 1.4); T('set-A', 'Put board 1 back by the lamp', boardAt('A'), 1.3); }
        phase = 'The premium bay has the worst turning room. Keep its label, or move board 1.';
      } else phase = walkPhase === 'settle' ? 'Iona is setting up in her bay.' : 'Watch the walkway.';
    } else if (stage === 'demo') {
      const slot = m.text.demo as Customer, actor = slot === 'teodor' || slot === 'hester' ? who(c, slot) : undefined, step = m.text.step ?? '', name = FIRST[slot] ?? '';
      if (actor && actor.health > 0 && !m.flags[`left.${slot}`]) {
        if (step === 'look') T('look', slot === 'teodor' ? 'Show Teodor where the shade falls' : 'Show Hester the lamp', slot === 'teodor' ? SHADE : LAMP, 1.6);
        else if (step === 'turn') T('turn', `Let ${name} try the turn in bay 2`, BAYS.B, 1.8);
        else if (step === 'terms') T('terms', `Show ${name} the posted terms`, PLACARD, 1.6);
        else if (step === 'say') {
          T('qualify', "Say you can show the space, not who owns it", offset(actor, -1.3, 0), 1.1);
          T('repeat', "Repeat Basil's sign", offset(actor, 1.3, 0), 1.1);
        }
      }
      phase = step === 'say' ? `${name} asked who signs for permanent. What Mara says now is on the record.` : step === 'leaving' ? 'One customer is leaving. The next is on the way.' : `Show ${name || 'the customer'} the pitch: the ${slot === 'hester' ? 'lamp' : 'shade'}, a turn in bay 2, and the posted terms.`;
    } else if (stage === 'bench') {
      const bay = ionaBay(m);
      if (where(m, 'bench') === 'van' && !held) { if (vanNear && van) T('lift-bench', "Lift Iona's bench out of the van", kerbDoor(van), 2.4); else T('bay', 'Bring the van back to the corner', VAN_BAY, .01); }
      if (held === 'bench') T('set-bench', "Set Iona's bench in her bay", benchAt(bay), 1.6);
      if (benchUp(m) && where(m, 'trolley') === 'desk' && !held) T('lift-trolley', "Lift Basil's trolley", TROLLEY_HOME, 1.2);
      if (held === 'trolley') T('set-trolley', 'Wheel the trolley to Iona', trolleyAt(bay), 1.4);
      if (m.flags.wheelFixed && basil) T('key', 'Ask Basil for the key', basil, 2.2);
      phase = !benchUp(m) ? "Unload Iona's bench into her bay. Lift from the legs." : !m.flags.wheelFixed ? (where(m, 'trolley') === 'bench' ? 'Iona is fixing the wheel.' : "Basil's trolley has a wheel on backwards.") : 'Ask Basil for the key.';
    }
  } else if (ep === 1) {
    if (stage === 'claims') {
      for (const slot of claimants(c)) if (!m.flags[`card.${slot}`]) T(`card-${slot}`, `Look at ${FIRST[slot]}'s card`, who(c, slot)!, 2.2);
      if (!m.flags.recalled && reps(m).length) T('recall', 'Go over what you told them at the placard', PLACARD, 1.6);
      if (claimsSeen(c) && basil) T('challenge', 'Put the two No. 2 cards to Basil', basil, 2.2);
      phase = 'Compare the cards, and remember what you told each of them.';
      pressure = `Cards seen: ${PAY_ORDER.filter(slot => m.flags[`card.${slot}`]).length} of 3`;
    } else if (stage === 'needs') {
      for (const slot of claimants(c)) if (!m.flags[`need.${slot}`]) T(`need-${slot}`, `Ask ${FIRST[slot]} what they need`, who(c, slot)!, 2.2);
      phase = 'Money back, somewhere to work, their own things: ask each of them.';
    } else if (stage === 'arrange') {
      if (!held && where(m, 'barrow') === 'C') T('lift-barrow', "Wheel Hester's barrow out of Basil's 'security'", barrowAt('C'), 1);
      if (!held && where(m, 'b3') === 'C') T('lift-b3', 'Lift board 3', boardAt('C'), 1);
      if (held === 'barrow') T('set-hold', 'Park it in the holding bay, labeled with her name', HOLD, 1.6);
      if (held === 'b3') T('set-desk', 'Lean board 3 against the desk as evidence', DESK_BOARD, 1.4);
      if (!m.flags.rota && rotaOpen(c) && !held) T('rota', 'Pin a rota to board 2: mornings and afternoons', boardAt('B'), 1.2);
      phase = 'Get Hester\'s barrow somewhere safe, put board 3 on the desk, and pair the two bay-2 schedules.';
    } else if (stage === 'offer') {
      if (m.flags.offerMade && !m.text.basil && basil) {
        T('keep-basil', 'Keep Basil here for the meeting', offset(basil, -1.3, 1), 1.1);
        T('release-basil', 'Let Basil slip off', offset(basil, 1.3, 1), 1.1);
      }
      if (deskReady(c)) T('desk', 'Lay every claim on the desk', DESK, 1.6);
      phase = m.flags.offerMade || m.flags.offerSkipped ? 'Put every claim on the desk where anybody can count it.' : 'Somebody from Gilt is walking over.';
    }
  } else {
    const p = plan(m);
    if (stage === 'gather') { T('open', 'Open the meeting at the desk', DESK, 1.6); phase = 'Everyone is here with what is theirs.'; }
    else if (stage === 'terms') {
      if (planOpen(c, 'common')) T('plan-common', 'Shared bays · temporary, written down', offset(DESK, -1.6, 1.3), 1);
      T('plan-close', "Close it · give back what's here", offset(DESK, 0, 1.7), 1);
      if (planOpen(c, 'sell')) T('plan-sell', 'Sell Anton the customer list · $480', offset(DESK, 1.6, 1.3), 1);
      phase = 'Choose the terms in front of everybody.';
      pressure = `Claims $550 · tin $${TIN}${m.text.basil === 'present' && basil ? ` · Basil's commission $${COMMISSION}` : ''}`;
    } else if (stage === 'settle') {
      const next = nextPay(m);
      if (p !== 'sell' && next && present(c, next)) T(`pay-${next}`, `Hand ${FIRST[next]} the envelope · $${envelope(m, next)} of $${CLAIM[next]}`, who(c, next)!, 2.2);
      if (p === 'common') {
        if (!m.flags.contributed && !PAY_ORDER.some(slot => m.text[`paid.${slot}`] === 'yes') && v.s.player.cash >= CONTRIBUTION) T('contribute', `Put $${CONTRIBUTION} of your own in the tin`, offset(DESK, -1.4, 1.2), 1);
        const swap = !dead(c, 'teodor') && !dead(c, 'hester');
        if (!held && swap && where(m, 'cart') === 'B') T('lift-cart', "Roll Teodor's cart out: his morning's done", cartAt('B'), 1.3);
        if (held === 'cart') T('set-rest', 'Park the cart by the desk, out of the bay', CART_REST, 1.4);
        if (!held && swap && where(m, 'cart') === 'rest' && where(m, 'barrow') === 'hold') T('lift-barrow', "Wheel Hester's barrow in for the afternoon", HOLD, 1.3);
        if (held === 'barrow') T('set-B', 'Barrow into bay 2', barrowAt('B'), 1.4);
        if (m.text.layout !== 'turn') {
          if (!held && where(m, 'bench') === 'A') T('lift-bench', "Lift Iona's bench out of the lamp bay", benchAt('A'), 1.2);
          if (!held && where(m, 'b1') === 'A') T('lift-b1', 'Lift board 1', boardAt('A'), 1.1);
          if (held === 'bench') T('set-D', "Set Iona's bench in the far bay, where she can turn", benchAt('D'), 1.5);
          if (held === 'b1') T('set-D', 'Set board 1 at her bench', boardAt('D'), 1.3);
        }
        if (m.text.placard !== 'amended') T('amend', 'Amend the placard: shared bays, temporary', PLACARD, 1.4);
        phase = 'Return the money in card order, swap the cart and barrow in bay 2, and fix the sign.';
      } else if (p === 'close') {
        if (!held && where(m, 'b2') === 'B') T('lift-b2', 'Take board 2 down', boardAt('B'), 1.2);
        if (!held && where(m, 'b3') === 'desk') T('lift-b3', 'Take board 3 from the desk', DESK_BOARD, 1.2);
        if (!held && isBay(where(m, 'bench')) && where(m, 'b2') === 'van' && where(m, 'b3') === 'van') T('lift-bench', "Lift Iona's bench", benchAt(where(m, 'bench') as Bay), 1.2);
        if (held && ['b2', 'b3', 'bench'].includes(held)) { if (vanNear && van) T('set-van', 'Load it into the van', kerbDoor(van), 2.4); else T('bay', 'Bring the van back to the corner', VAN_BAY, .01); }
        if (!held && where(m, 'barrow') === 'hold' && m.text['paid.hester'] && present(c, 'hester')) T('lift-barrow', "Wheel Hester's barrow out", HOLD, 1.3);
        if (held === 'barrow' && present(c, 'hester')) T('set-hester', 'Give Hester her barrow', who(c, 'hester')!, 2.2);
        if (m.text.placard !== 'corrected') T('correct', 'Replace the placard with the corrected notice', PLACARD, 1.4);
        phase = 'Give back what is here, take the frontage down, and help people leave with their own things.';
      } else if (p === 'sell') {
        if (m.text.placard !== 'down') T('placard-down', 'Take the permanent-pitches placard down', PLACARD, 1.4);
        else if (!held && where(m, 'fee') === 'desk') T('lift-fee', "Lift Gilt's fee board", FEE_HOME, 1.3);
        if (held === 'fee') T('set-placard', 'Put the fee board up where the placard was', PLACARD, 1.5);
        for (const slot of claimants(c)) if (!m.text[`consent.${slot}`]) T(`offer-${slot}`, `Put the disclosed terms to ${FIRST[slot]}`, who(c, slot)!, 2.2);
        if (sellReady(c) && !m.flags.signed) T('sign', 'Sign the list over to Anton', DESK, 1.6);
        phase = 'Replace the ownership claim with disclosed terms, and ask each customer. Anybody can say no.';
      }
      if (p !== 'sell') pressure = `${held ? `Carrying: ${LABEL[held] ?? held} · ` : ''}In the tin: $${Math.max(0, (m.values.pot ?? 0) - PAY_ORDER.reduce((sum, slot) => sum + handed(m, slot), 0))}`;
    } else if (stage === 'pitch') {
      const anchor = basil ?? DESK;
      T('acknowledge', 'Own what you said for him', offset(anchor, -1.4, 1), 1.1);
      if (stanceOpen(c, 'distinguish')) T('distinguish', 'Say exactly what you did and did not promise', offset(anchor, 0, 1.5), 1.1);
      if (stanceOpen(c, 'accept')) T('accept', 'Call it sold', offset(anchor, 1.4, 1), 1.1);
      phase = basil ? 'Basil is giving his first pitch again.' : 'Say where you stand.';
    } else if (stage === 'image') {
      const place = where(m, 'b1'), spot = isBay(place) ? boardAt(place) : boardAt(ionaBay(m));
      if (p === 'common') T('turn-board', 'Turn board 1 round', spot, 1.3);
      else if (p === 'close') T('fold-board', 'Fold board 1 for Iona', spot, 1.3);
      else if (p === 'sell') T('cover-board', "Cover board 1 with Gilt's sign", spot, 1.3);
      phase = 'One board left.';
    }
  }
  return { phase, progress: run.progress, props, actors, targets, pressure };
}

registerLong(ID, {
  setup, step, use, scene, policy, warning, withdraw,
  cast: () => CAST,
});
