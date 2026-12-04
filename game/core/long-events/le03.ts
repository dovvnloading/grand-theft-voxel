import { registerLong, type LongScene, type LongViewCtx } from './registry';
import {
  alight, alive, car, cast, chapterEnd, conclude, dead, decide, escort, face, gap, goto, near, note, notice,
  parkedAt, person, playerCar, prop, say, stageName, target, vehicle, walk, wear, who, type LongCtx,
} from './kit';
import type { RareCastView, RarePropView, RareTarget } from '../../rare-types';
import type { VehicleState, Vec2 } from '../types';

/**
 * LE03 — Everything on the Pavement. Three household bundles, one van with one protected space,
 * and two people with a real claim to the same door.
 * Facts: loc.<item>, cond.<item>, protected, clue.<key>, firstChoice, advance, advancePaid,
 * omarConsent, tamsinConsent, sharedBench, arrangement, terms, bench, lodged, mendingSeen.
 */
const ID = 'LE03';
const ITEMS = ['sewing', 'household', 'keepsake'] as const;
type Item = typeof ITEMS[number];
type Memory = { text: Record<string, string>; flags: Record<string, boolean>; values: Record<string, number> };
const NAME: Record<Item, string> = { sewing: 'Sewing machine and table', household: 'Bedding and kitchen', keepsake: 'Chair, plant and photographs' };
const SHORT: Record<Item, string> = { sewing: 'machine', household: 'bedding', keepsake: 'chair' };
const P = (x: number, z: number): Vec2 => ({ x, z });
// Sutter Court's west frontage; the court interior stays free for other stories.
const DOOR = P(18, -339.4), LAMP = P(28, -337.8), CART_START = P(31, -331.5), CART_DOOR = P(21, -336.5);
const BIN = P(18, -337.2), BIN_MOVED = P(9, -339), VAN_ROAD = P(22, -324), TARP = P(10.8, -330.5);
const DELIA = P(22, -332), TAMSIN_IN = P(9, -330), TAMSIN_SPOT = P(16.5, -336.2), OMAR_IN = P(44, -331), OMAR_SPOT = P(21, -334.5);
const LODGING = P(126, -334), LODGING_ROAD = P(124, -325), LODGING_DOOR = P(128.5, -337);
const ALT = P(-36, -336), ALT_ROAD = P(-36, -325);
const PAVE: Record<Item, Vec2> = { sewing: P(11, -337.5), household: P(15, -337.5), keepsake: P(25, -337.5) };
const LAYOUT_A: Record<Item, Vec2> = { keepsake: P(14, -337), sewing: P(18, -337), household: P(22, -337) };
const LAYOUT_B: Record<Item, Vec2> = { keepsake: P(26, -330.5), sewing: P(29, -330.5), household: P(32, -330.5) };
const ALT_SPOTS: Record<string, Vec2> = { window: P(-42, -338), door: P(-34, -338), household: P(-38, -334), keepsake: P(-36, -337.5) };
const CLUE_ITEM: Record<string, Item | null> = { clothes: 'household', meal: null, name: 'keepsake' };
const ADVANCE = 60;

const where = (m: Memory, item: Item): string => m.text[`loc.${item}`] ?? 'pavement';
const condition = (m: Memory, item: Item): number => m.values[`cond.${item}`] ?? 100;
const worn = (m: Memory, item: Item): boolean => condition(m, item) < 50;
function spot(m: Memory, item: Item, place = where(m, item)): Vec2 | null {
  if (place === 'pavement') return PAVE[item];
  if (place === 'tarp') return { x: TARP.x + (ITEMS.indexOf(item) - 1) * 1.7, z: TARP.z };
  if (place === 'a' || place === 'door') return LAYOUT_A[item];
  if (place === 'b') return LAYOUT_B[item];
  if (place === 'alt') return item === 'sewing' ? ALT_SPOTS[m.text.bench || 'window'] : ALT_SPOTS[item];
  return null;
}
/** Things come out of the van one at a time, chair last; only the next one is ever offered. */
const VAN_ORDER: readonly Item[] = ['household', 'sewing', 'keepsake'];
const vanNext = (m: Memory, skip: (item: Item) => boolean = () => false): Item | undefined =>
  VAN_ORDER.find(item => where(m, item) === 'van' && !skip(item));
const rear = (v: VehicleState): Vec2 => ({ x: v.x - Math.sin(v.heading) * 3.4, z: v.z + Math.cos(v.heading) * 3.4 });
/** The working van: the crew's own, or the neutral mover that replaced the latest wreck. */
const service = (c: { s: LongCtx['s']; run: LongCtx['run'] }) => vehicle(c, c.run.text.ride || 'van');
const carrying = (c: LongCtx): Item | '' => (c.run.text.carry ?? '') as Item | '';
const first = (slot: string, v: { meta: { cast: Record<string, { name: string }> } }) => v.meta.cast[slot]?.name.split(' ')[0] ?? slot;
const advanceOwed = (c: LongCtx): number => c.run.flags.advance && !c.run.flags.advancePaid ? ADVANCE : 0;
const finalPay = (c: LongCtx, key: string): number => Math.max(0, (c.meta.outcomes[key]?.payout ?? 0) - (c.run.flags.advancePaid ? ADVANCE : 0));

function setup(c: LongCtx, fresh: boolean): boolean {
  const ep = c.run.episode;
  const van = service(c);
  if ((!van || van.health <= 0) && !car(c, c.run.text.ride || 'van', 'union-panel', VAN_ROAD, Math.PI / 2)) {
    // A wreck left from an earlier visit is replaced before work resumes.
    c.run.text.ride = `mover${(c.run.values.movers ?? 0) + 1}`; c.run.values.movers = (c.run.values.movers ?? 0) + 1;
    if (!car(c, c.run.text.ride, 'union-panel', VAN_ROAD, Math.PI / 2)) return false;
  }
  person(c, 'delia', DELIA, Math.PI);
  if (ep === 0) {
    if (['return', 'decide', 'store'].includes(stageName(c))) person(c, 'tamsin', TAMSIN_SPOT, Math.PI);
  } else {
    const home = c.run.text.tamsinAt === 'alt' ? ALT : TAMSIN_SPOT;
    person(c, 'tamsin', home, Math.PI);
    if (ep === 1 && stageName(c) === 'arrive' && fresh) person(c, 'omar', OMAR_IN, -Math.PI / 2);
    else person(c, 'omar', c.run.text.omarAt === 'lodging' ? LODGING : c.run.text.omarAt === 'door' ? offset2(DOOR, 1, 1.6) : OMAR_SPOT, Math.PI);
  }
  if (fresh && ep === 0) {
    for (const item of ITEMS) c.run.text[`loc.${item}`] = 'pavement';
    note(c, 'Three bundles on the pavement. The van has protected space for one of them.');
  }
  if (fresh && ep === 2) c.run.text.trip = '';
  return true;
}
const offset2 = (p: Vec2, x: number, z: number): Vec2 => ({ x: p.x + x, z: p.z + z });

function harmGate(c: LongCtx): boolean {
  const lost = ['tamsin', 'omar', 'delia'].find(slot => dead(c, slot));
  if (!lost) return false;
  if (carrying(c)) { c.run.text[`loc.${carrying(c)}`] = 'tarp'; c.run.text.carry = ''; }
  say(c, 'le03.end.household_harmed');
  conclude(c, 'household_harmed', 0);
  return true;
}
/** Bundles wear where they sit; anything inside the van shares the van's knocks. A broken van gets one neutral mover at a time. */
function upkeep(c: LongCtx, dt: number): void {
  const van = service(c);
  if (van && van.health > 0) {
    const before = c.run.values.vanHp ?? van.health;
    if (van.health < before - .5) for (const item of ITEMS) if (where(c.run, item) === 'van') c.run.values[`cond.${item}`] = Math.max(0, condition(c.run, item) - (before - van.health) * .8);
    c.run.values.vanHp = van.health;
  } else if (!c.run.flags.moverPending) {
    // Loss is recorded once per wreck: what was inside is knocked about, and a neutral mover is sent for.
    c.run.flags.moverPending = true; c.run.values.moverWait = 8; delete c.run.values.vanHp;
    for (const item of ITEMS) if (where(c.run, item) === 'van') c.run.values[`cond.${item}`] = Math.max(0, condition(c.run, item) - 30);
    say(c, 'le03.shared.vehicle-loss', { urgent: true });
    note(c, 'The van was wrecked. A neutral mover replaced it at no cost; what broke inside stayed broken.');
    for (const slot of ['tamsin', 'omar']) { const actor = who(c, slot); if (actor?.mode === 'riding') alight(c, actor); }
    c.run.values.movers = (c.run.values.movers ?? 0) + 1; c.run.text.ride = `mover${c.run.values.movers}`;
  } else if ((c.run.values.moverWait = (c.run.values.moverWait ?? 0) - dt) <= 0) {
    if (car(c, c.run.text.ride || 'van', 'union-panel', VAN_ROAD, Math.PI / 2)) c.run.flags.moverPending = false;
    else c.run.values.moverWait = 4;
  }
  for (const item of ITEMS) {
    const p = spot(c.run, item);
    if (p) wear(c, item, p, dt);
    if (condition(c.run, item) < 40 && !c.run.flags[`broken.${item}`]) {
      c.run.flags[`broken.${item}`] = true; say(c, 'le03.shared.object-loss');
      note(c, `${NAME[item]} was damaged. It stays damaged.`);
    }
  }
}
function lift(c: LongCtx, item: Item): void {
  if (carrying(c)) return;
  c.run.text.carry = item; c.run.text[`from.${item}`] = where(c.run, item); c.run.text[`loc.${item}`] = 'carried';
  // The contradiction is found by handling the household, not by being told about it.
  for (const [clue, owner] of Object.entries(CLUE_ITEM)) if (owner === item && c.run.episode === 0 && !c.run.flags[`clue.${clue}`] && c.run.flags.protectedChosen) findClue(c, clue);
}
function set(c: LongCtx, place: string): Item | '' {
  const item = carrying(c);
  if (!item) return '';
  c.run.text[`loc.${item}`] = place; c.run.text.carry = '';
  return item;
}
function findClue(c: LongCtx, clue: string): void {
  if (c.run.flags[`clue.${clue}`]) return;
  c.run.flags[`clue.${clue}`] = true;
  say(c, `le03.v1.clue-${clue}`);
  note(c, clue === 'clothes' ? 'Fresh shift clothes in the bedding.' : clue === 'meal' ? "A meal box by the door, dated today." : "A name under the chair's arm: T. Rell.");
}
const cluesFound = (c: LongCtx) => ['clothes', 'meal', 'name'].every(clue => c.run.flags[`clue.${clue}`]);

function step(c: LongCtx, _input: unknown, dt: number): void {
  if (harmGate(c)) return;
  upkeep(c, dt);
  const working = !c.run.flags.threat && c.s.wanted.phase === 'clear';
  const delia = who(c, 'delia');
  if (delia && !walk(c, delia, DELIA, dt, 1.5, .6)) { /* walking back to her post */ } else face(delia, c.s.player);
  if (!working) { for (const slot of ['tamsin', 'omar']) { const actor = who(c, slot); if (actor && actor.mode !== 'riding') { actor.moving = false; face(actor, c.s.player); } } return; }
  const ep = c.run.episode;
  if (ep === 0) stepOne(c, dt); else if (ep === 1) stepTwo(c, dt); else stepThree(c, dt);
}

function stepOne(c: LongCtx, dt: number): void {
  const stage = stageName(c);
  c.run.progress = [.05, .15, .3, .45, .6, .7, .8][c.run.stage] ?? .5;
  if (stage === 'evidence' && cluesFound(c)) {
    say(c, 'le03.v1.evidence'); note(c, 'The room is described as vacant while someone is plainly living in it.');
    person(c, 'tamsin', TAMSIN_IN, Math.PI / 2); goto(c, 'return');
  } else if (stage === 'return') {
    const tamsin = who(c, 'tamsin');
    if (tamsin && walk(c, tamsin, TAMSIN_SPOT, dt, 1.6, .5)) {
      const kept = c.run.text.protected as Item;
      say(c, kept === 'keepsake' ? 'le03.v1.keepsake' : `le03.v1.keepsake-${kept}`);
      say(c, 'le03.v1.stop');
      note(c, `Tamsin came home and asked the crew to stop. The ${SHORT[kept]} was the thing Mara had protected.`);
      goto(c, 'decide');
    }
  } else if (stage === 'store' && !carrying(c)) {
    const choice = c.run.text.firstChoice, kept = c.run.text.protected as Item;
    const want = (item: Item): string => choice === 'advance' ? 'van' : choice === 'safe' && item === kept ? 'van' : 'tarp';
    if (ITEMS.every(item => where(c.run, item) === want(item))) {
      say(c, 'le03.v1.stored');
      const verb = choice === 'halt' ? 'halted the job' : choice === 'safe' ? 'finished only the agreed safe storage' : `took Delia's $${ADVANCE} advance and kept clearing`;
      const layout = choice === 'advance' ? 'Everything is in the van.' : choice === 'safe' ? `The ${SHORT[kept]} rides in the van; the rest is under the tarp.` : 'Everything is under the tarp by the door.';
      if (c.run.flags.advance) c.run.flags.advancePaid = true;
      chapterEnd(c, `Tamsin came home to a crew clearing her room. Mara ${verb}. ${layout}`, c.run.flags.advance ? ADVANCE : 0);
    }
  }
  const tamsin = who(c, 'tamsin');
  if (tamsin && stage !== 'return') face(tamsin, c.s.player);
}

function stepTwo(c: LongCtx, dt: number): void {
  const stage = stageName(c), tamsin = who(c, 'tamsin'), omar = who(c, 'omar');
  c.run.progress = [.1, .25, .4, .55, .7, .8][c.run.stage] ?? .5;
  if (!c.run.flags.returnSaid) {
    c.run.flags.returnSaid = true;
    say(c, ITEMS.some(item => worn(c.run, item)) ? 'le03.v2.loss' : 'le03.v2.care');
  }
  if (stage === 'arrive' && omar) walk(c, omar, OMAR_SPOT, dt, 1.7, .6);
  const trip = c.run.text.trip ?? '';
  // The two applicants stay with the inventory while Mara walks it, and walk home after a viewing.
  for (const [slot, actor, home] of [['tamsin', tamsin, TAMSIN_SPOT], ['omar', omar, OMAR_SPOT]] as const) {
    if (!actor || actor.mode === 'riding') continue;
    if (trip === slot || trip === 'bench' && slot === 'tamsin' || stage === 'inventory') { if (gap(actor, c.s.player) > 2.6) walk(c, actor, c.s.player, dt, gap(actor, c.s.player) > 8 ? 3 : 1.9, 2.2); else { actor.moving = false; face(actor, c.s.player); } }
    else if (stage !== 'arrive' || slot === 'tamsin') { if (walk(c, actor, home, dt, 1.7, .6)) face(actor, c.s.player); }
  }
  if (stage === 'consent' && (trip === 'omar' || trip === 'tamsin')) {
    const actor = trip === 'omar' ? omar : tamsin, dest = trip === 'omar' ? LODGING : ALT;
    if (actor && near(c, dest, 7) && gap(actor, dest) < 8) {
      if (trip === 'omar') {
        say(c, 'le03.v2.lodging'); c.run.flags.omarConsent = true; c.run.text.trip = '';
        note(c, 'Omar inspected the short-let room and agreed, with a written way back.');
      } else if (!worn(c.run, 'sewing') || c.run.flags.sharedBench) {
        say(c, 'le03.v2.wishes'); c.run.flags.tamsinConsent = true; c.run.text.trip = '';
        note(c, 'Tamsin inspected the west-frontage room and consented to it.');
      } else if (trip === 'tamsin') { say(c, 'le03.v2.wishes-bench'); c.run.text.trip = 'bench'; }
    }
  }
}

function stepThree(c: LongCtx, dt: number): void {
  const stage = stageName(c), terms = c.run.text.terms ?? '', tamsin = who(c, 'tamsin'), omar = who(c, 'omar');
  c.run.progress = stage === 'talk' ? .1 : stage === 'terms' ? .2 : stage === 'work' ? .3 + ITEMS.filter(item => done(c, item)).length * .15 : .9;
  const van = service(c), inVan = !!van && playerCar(c.s)?.id === van.id;
  if (stage === 'work' && terms === 'room_kept' && omar && !c.run.flags.lodged) {
    if (c.run.text.omarAt === 'lodging') { if (walk(c, omar, LODGING, dt, 1.6, .6)) { c.run.flags.lodged = true; say(c, 'le03.v3.lodged'); note(c, "Omar moved into the short-let room and left a forwarding card at Tamsin's door."); } }
    else if (omar.mode === 'riding' && parkedAt(c, LODGING_ROAD, 10)) { if (alight(c, omar)) c.run.text.omarAt = 'lodging'; }
    else if (inVan || omar.mode === 'riding') escort(c, omar, dt, 2);
  }
  if (stage === 'work' && terms === 'move_agreed' && tamsin) {
    if (c.run.text.tamsinAt === 'alt') walk(c, tamsin, offset2(ALT, 0, 1.4), dt, 1.5, .6);
    else if (tamsin.mode === 'riding' && parkedAt(c, ALT_ROAD, 10)) { if (alight(c, tamsin)) { c.run.text.tamsinAt = 'alt'; note(c, 'Tamsin rode to the west-frontage room with her things.'); } }
    else if (ITEMS.every(item => where(c.run, item) === 'van' || where(c.run, item) === 'alt') && (inVan || tamsin.mode === 'riding')) escort(c, tamsin, dt, 2);
    if (c.run.flags.omarHome && omar) walk(c, omar, offset2(DOOR, 1, 1.6), dt, 1.5, .5);
  }
  if (stage === 'work' && ITEMS.every(item => done(c, item)) && !carrying(c)) {
    if (terms === 'room_kept' && !c.run.flags.lodged) return;
    if (terms === 'move_agreed' && (c.run.text.tamsinAt !== 'alt' || !c.run.flags.benchPlaced)) return;
    goto(c, 'handoff');
  }
}
/** Where each bundle must end for the chosen terms. Reclaimed things are never sold twice. */
function done(c: LongCtx, item: Item): boolean {
  const terms = c.run.text.terms, place = where(c.run, item);
  if (terms === 'room_kept') return place === 'door' || place === 'a';
  if (terms === 'move_agreed') return place === 'alt';
  if (terms === 'clearance_sold') return place === 'van' || c.run.flags[`reclaimed.${item}`];
  return false;
}

function use(c: LongCtx, id: string): void {
  const stage = stageName(c), ep = c.run.episode;
  if (id === 'calm') {
    c.run.flags.threat = false;
    const delia = who(c, 'delia');
    if (ep === 0 && !c.run.text.firstChoice && delia && gap(delia, c.s.player) < 20 && !c.run.flags.advanceWithdrawn) {
      c.run.flags.advanceWithdrawn = true; say(c, 'le03.shared.changed-terms'); note(c, "Delia withdrew the advance after Mara drew a weapon near her crew.");
    }
    notice(c, 'Everyone waits until the weapon is away.');
    return;
  }
  if (id.startsWith('lift-')) { lift(c, id.slice(5) as Item); return; }
  if (ep === 0) {
    if (stage === 'inventory' && id.startsWith('see-')) {
      const item = id.slice(4) as Item;
      c.run.flags[`seen.${item}`] = true; say(c, `le03.v1.bundle-${item}`);
      if (ITEMS.every(key => c.run.flags[`seen.${key}`])) goto(c, 'protect');
    } else if (stage === 'protect' && id.startsWith('protect-')) {
      const item = id.slice(8) as Item;
      decide(c, `protect-${item}`, () => {
        c.run.text.protected = item; c.run.flags.protectedChosen = true; say(c, 'le03.v1.protect');
        note(c, `Protected in the van: ${NAME[item]}.`); goto(c, 'load');
      });
    } else if (id === 'cart') { c.run.flags.cart = true; notice(c, 'The handcart is at the door.'); }
    else if (id === 'bin') { c.run.flags.passage = true; findClue(c, 'meal'); }
    else if (id === 'set-van') {
      const item = set(c, 'van');
      if (stage === 'load' && item === c.run.text.protected) { say(c, 'le03.v1.threshold'); goto(c, 'evidence'); }
    } else if (id === 'set-tarp') set(c, 'tarp');
    else if (id.startsWith('clue-')) findClue(c, id.slice(5));
    else if (stage === 'decide' && ['halt', 'safe', 'advance'].includes(id)) {
      decide(c, `first-${id}`, () => {
        c.run.text.firstChoice = id; if (id === 'advance') c.run.flags.advance = true;
        say(c, `le03.v1.${id}`);
        note(c, id === 'halt' ? 'Mara halted the job. Nobody was paid.' : id === 'safe' ? 'Mara finished only the agreed safe storage.' : `Mara took a disclosed $${ADVANCE} advance to keep clearing.`);
        goto(c, 'store');
      });
    }
    return;
  }
  if (ep === 1) {
    if (stage === 'arrive' && id === 'omar-doc') { say(c, 'le03.v2.second-claim'); note(c, 'Omar has a paid reservation and a key to the new lock. He did not hire the crew.'); goto(c, 'inventory'); }
    else if (stage === 'inventory' && id.startsWith('show-')) {
      const item = id.slice(5) as Item;
      c.run.flags[`shown.${item}`] = true;
      note(c, `${NAME[item]}: ${where(c.run, item) === 'van' ? 'in the van' : 'under the tarp'}, ${worn(c.run, item) ? 'damaged' : 'intact'}.`);
      if (ITEMS.every(key => c.run.flags[`shown.${key}`])) goto(c, 'record');
    } else if (stage === 'record' && id === 'order') { say(c, 'le03.v2.false-record'); note(c, "Delia admits the clearance came through Gilt's subcontractor, unchecked."); goto(c, 'layouts'); }
    else if (stage === 'layouts' && id.startsWith('place-')) {
      const item = id.slice(6) as Item, next = where(c.run, item) === 'a' ? 'b' : 'a';
      c.run.text[`loc.${item}`] = next;
      for (const layout of ['a', 'b']) if (ITEMS.every(key => where(c.run, key) === layout) && !c.run.flags[`layout.${layout}`]) {
        c.run.flags[`layout.${layout}`] = true; say(c, `le03.v2.layout-${layout}`);
        note(c, layout === 'a' ? `Layout A: Tamsin can ${worn(c.run, 'sewing') ? 'only work at a shared bench' : 'work at her machine'}; Omar would lodge elsewhere.` : "Layout B: Omar gets the room; Tamsin's bench is staged to move.");
      }
      if (c.run.flags['layout.a'] && c.run.flags['layout.b']) goto(c, 'liaison');
    } else if (stage === 'liaison' && id === 'liaison') { say(c, 'le03.v2.liaison'); note(c, 'The housing liaison offers a temporary remedy, not a ruling.'); goto(c, 'consent'); }
    else if (stage === 'consent') {
      if (id === 'trip-omar' || id === 'trip-tamsin') { c.run.text.trip = id.slice(5); notice(c, id === 'trip-omar' ? 'Omar walks with you to the short-let room, east past the junction.' : 'Tamsin walks with you to the room on the west frontage.'); }
      else if (id === 'bench') { c.run.flags.sharedBench = true; c.run.flags.tamsinConsent = true; c.run.text.trip = ''; say(c, 'le03.v2.bench-set'); note(c, 'A shared bench went in at the west-frontage room. Tamsin consented.'); }
      else if (id === 'agree-stay' || id === 'agree-move' || id === 'contractor') {
        decide(c, id, () => {
          c.run.text.arrangement = id; say(c, `le03.v2.${id}`);
          chapterEnd(c, id === 'agree-stay' ? 'Tamsin stays for now. Omar agreed to the short-let room with a written way back.'
            : id === 'agree-move' ? 'Omar keeps the key. Tamsin agreed to the west-frontage room she inspected.'
              : "Mara chose Gilt's contract route, out loud, in front of both of them.");
        });
      }
    }
    return;
  }
  // Chapter three
  if (stage === 'talk' && id === 'talk') { say(c, 'le03.v3.choice'); goto(c, 'terms'); return; }
  if (stage === 'terms' && id.startsWith('terms-')) {
    const key = id.slice(6);
    decide(c, `terms-${key}`, () => {
      c.run.text.terms = key;
      if (key === 'clearance_sold') {
        say(c, 'le03.v3.disclose');
        for (const item of ITEMS) if (where(c.run, item) === 'a' || where(c.run, item) === 'door') c.run.flags[`reclaimed.${item}`] = true;
        note(c, `Mara told Tamsin before lifting anything. Reclaimed and staying: ${ITEMS.filter(item => c.run.flags[`reclaimed.${item}`]).map(item => SHORT[item]).join(', ') || 'nothing'}.`);
      } else note(c, key === 'room_kept' ? 'Terms: Tamsin keeps the room; Omar moves to the short-let room by van.' : 'Terms: Omar takes the address; Tamsin moves to the room she inspected.');
      goto(c, 'work');
    });
    return;
  }
  if (stage === 'work') {
    const terms = c.run.text.terms;
    if (id === 'set-door' || id === 'set-van' || id === 'set-alt') {
      const item = set(c, id.slice(4));
      if (item === 'keepsake' && (id === 'set-door' || id === 'set-alt')) say(c, worn(c.run, 'keepsake') ? 'le03.v3.unpack-worn' : 'le03.v3.unpack');
    } else if (id === 'bench-window' || id === 'bench-door') {
      set(c, 'alt'); c.run.text.bench = 'window'; c.run.flags.benchPlaced = true;
      if (id === 'bench-door') say(c, 'le03.v3.bench');
      note(c, 'Tamsin set her bench by the window. Her choice.');
    } else if (id === 'replacement') { c.run.flags.replacementRefused = true; say(c, 'le03.v3.replacement'); note(c, "Tamsin refused the liaison's cracked replacement machine."); }
    else if (id === 'key' && terms === 'move_agreed') { c.run.flags.omarHome = true; c.run.text.omarAt = 'door'; say(c, 'le03.v3.key'); }
    return;
  }
  if (stage === 'handoff') {
    const terms = c.run.text.terms!;
    if (terms === 'room_kept' && id === 'crew') { c.run.flags.crewPaid = true; say(c, 'le03.v3.crew'); return; }
    if (terms === 'clearance_sold' && id === 'keys') { say(c, 'le03.v3.keys'); say(c, 'le03.end.clearance_sold'); conclude(c, terms, finalPay(c, terms)); return; }
    if (id === 'chair' && (terms !== 'room_kept' || c.run.flags.crewPaid)) {
      if (!c.run.long!.played.some(cue => cue.startsWith('le03.v3.unpack'))) say(c, worn(c.run, 'keepsake') ? 'le03.v3.unpack-worn' : 'le03.v3.unpack');
      say(c, 'le03.v3.threshold'); say(c, `le03.end.${terms}`);
      note(c, terms === 'room_kept' ? 'The chair is back by Tamsin’s door.' : 'The chair stands at the west-frontage room.');
      conclude(c, terms, finalPay(c, terms));
    }
  }
}

function policy(c: LongCtx) {
  if (c.run.flags.threat) return 'withdraw' as const;
  const van = service(c);
  const passenger = ['tamsin', 'omar'].some(slot => who(c, slot)?.mode === 'riding');
  return passenger && van && Math.abs(van.speed) > .7 ? 'atomic' as const : 'suspend' as const;
}
function warning(c: LongCtx): string {
  const owed = advanceOwed(c);
  return `Everything still on the pavement goes under the tarp, labeled with Tamsin's name. Nobody is evicted because you leave.${owed ? ` Delia still pays the $${owed} advance you agreed.` : ''}`;
}
function withdraw(c: LongCtx): void {
  for (const slot of ['tamsin', 'omar']) { const actor = who(c, slot); if (actor?.mode === 'riding') alight(c, actor); }
  if (carrying(c)) set(c, 'tarp');
  for (const item of ITEMS) if (['pavement', 'a', 'b', 'carried'].includes(where(c.run, item))) c.run.text[`loc.${item}`] = 'tarp';
  const owed = advanceOwed(c);
  if (owed) c.run.flags.advancePaid = true;
  say(c, 'le03.end.left_in_storage');
  conclude(c, 'left_in_storage', owed);
}

// ── Presentation ────────────────────────────────────────────────────────────
function itemProps(m: Memory, ending: string): RarePropView[] {
  const out: RarePropView[] = [];
  for (const item of ITEMS) {
    const p = spot(m, item);
    if (!p || ending === 'clearance_sold' && !m.flags[`reclaimed.${item}`] && where(m, item) === 'van') continue;
    const damaged = worn(m, item), label = `${NAME[item]}${damaged ? ' · damaged' : ''}`;
    if (item === 'keepsake') out.push({ ...prop('chair', 'armchair', ending ? (ending === 'household_harmed' ? 'An empty chair, facing the door' : "Tamsin's chair") : label, p,
      { variant: damaged ? 'worn' : m.flags.mendingSeen ? 'patched' : 'plain', heading: where(m, item) === 'alt' ? 0 : Math.PI }) });
    else out.push(prop(item, 'bundle', label, p, { variant: `${item}${damaged ? '-worn' : ''}`, heading: Math.PI }));
  }
  return out;
}
function scene(v: LongViewCtx): LongScene {
  const run = v.run, record = v.record, memory: Memory = run ?? record ?? { text: {}, flags: {}, values: {} }, ep = v.episode;
  const props: RarePropView[] = [], actors: RareCastView[] = [], targets: RareTarget[] = [];
  const completed = !run && !!record?.completed, ending = completed ? record?.long?.terminal || record?.long?.ending || '' : '';
  const started = !!run || (record?.episode ?? 0) > 0 || completed;
  if (!started) {
    props.push(prop('chair', 'armchair', 'An armchair with one mended arm', PAVE.keepsake, { variant: 'plain', heading: Math.PI }));
    props.push(prop('lamp', 'standard-lamp', 'Unplugged lamp', LAMP, { variant: 'off' }));
    for (const item of ['sewing', 'household'] as const) props.push(prop(item, 'bundle', NAME[item], PAVE[item], { variant: item, heading: Math.PI }));
    const delia = cast(v, 'delia', DELIA); if (delia) actors.push(delia);
    return { phase: v.chapter.invitation, progress: 0, props, actors, targets };
  }
  props.push(...itemProps(memory, ending));
  if (ITEMS.some(item => where(memory, item) === 'tarp') || ending === 'left_in_storage') props.push(prop('tarp', 'tarp', 'Covered storage', TARP, { variant: ending === 'left_in_storage' ? 'labeled' : 'open' }));
  if (!ending || ending === 'room_kept') props.push(prop('lamp', 'standard-lamp', ending ? 'Lamp by the door' : 'Lamp', ending ? offset2(DOOR, -1.4, 1.2) : LAMP, { variant: ending ? 'on' : 'off' }));
  if (run) props.push(prop('cart', 'handcart', 'Handcart', memory.flags.cart ? CART_DOOR : CART_START, { heading: Math.PI / 2 }));
  if (run && ep === 0) props.push(prop('bin', 'barrel', 'Bin', memory.flags.passage ? BIN_MOVED : BIN));
  if (ep === 1 && run && ['layouts', 'liaison', 'consent'].includes(v.chapter.stages[run.stage])) {
    props.push(prop('layout-a', 'chalk-layout', 'Layout A · Tamsin works here', LAYOUT_A.sewing, { variant: 'a' }));
    props.push(prop('layout-b', 'chalk-layout', "Layout B · Omar's room, bench staged", LAYOUT_B.sewing, { variant: 'b' }));
    props.push(prop('liaison', 'noticeboard', 'Housing liaison notice', offset2(DOOR, 3.4, .8), { heading: Math.PI }));
  }
  if (memory.flags.sharedBench) props.push(prop('shared-bench', 'repair-table', 'Shared bench', offset2(ALT_SPOTS.door, 0, 1.2), { variant: 'dark', heading: 0 }));
  if (ending === 'room_kept' || memory.flags.lodged) props.push(prop('card', 'report', "Omar's forwarding card", offset2(DOOR, 1.4, .5), { scale: .6 }));
  if (ending === 'move_agreed') props.push(prop('omar-light', 'standard-lamp', "Omar's light at the old door", offset2(DOOR, 1.2, 1.2), { variant: 'on' }));
  if (ending === 'clearance_sold') props.push(prop('board', 'sale-board', 'Clearance board · Gilt Property Services', PAVE.keepsake, { heading: Math.PI }));

  if (!run) {
    if (completed) {
      const stay = (slot: string, p: Vec2, extra: Partial<RareCastView> = {}) => { const view = cast(v, slot, p, extra); if (view) actors.push(view); };
      if (ending === 'room_kept') stay('tamsin', offset2(LAYOUT_A.keepsake, 0, .9), { pose: 'working' });
      else if (ending === 'move_agreed') { stay('tamsin', offset2(ALT_SPOTS.window, 0, 1.1), { pose: 'working' }); stay('omar', offset2(DOOR, 1, 1.6)); }
    } else { const delia = cast(v, 'delia', DELIA); if (delia) actors.push(delia); }
    return { phase: completed ? v.meta.outcomes[ending]?.title ?? v.def.title : v.paused ? 'Paused' : v.chapter.invitation,
      progress: completed ? 1 : (record?.episode ?? 0) / 3, props, actors, targets };
  }
  for (const slot of ['tamsin', 'omar', 'delia']) { const actor = who({ s: v.s, run }, slot); if (actor) { const view = cast(v, slot, actor); if (view) actors.push(view); } }
  const c = { ...v, run } as unknown as LongCtx, stage = v.chapter.stages[run.stage] ?? '';
  const T = (id: string, label: string, p: Vec2, r = 3) => targets.push(target(id, label, p, r));
  const van = service(c), held = (run.text.carry ?? '') as Item | '';
  const vanPoint = van && van.health > 0 ? rear(van) : null;
  if (run.flags.threat) {
    const calm = who(c, 'delia') ?? who(c, 'tamsin');
    if (calm) T('calm', 'Put the weapon away', calm);
    return { phase: 'A weapon is out. Nobody is lifting anything.', progress: run.progress, props, actors, targets, pressure: 'Holster, then talk to them.' };
  }
  const liftable = (item: Item, label = `Lift · ${NAME[item]}`) => {
    if (held) return;
    const place = where(run, item), p = place === 'van' ? vanPoint : spot(run, item);
    if (place === 'van' && item !== vanNext(run)) return;
    if (p) T(`lift-${item}`, place === 'van' ? `Take the ${SHORT[item]} out of the van` : label, p, place === 'van' ? 4.5 : 1.3);
  };
  let phase = v.chapter.directions, pressure: string | undefined = held ? `Carrying: ${NAME[held]}` : undefined;
  if (ep === 0) {
    if (stage === 'inventory') { ITEMS.filter(item => !run.flags[`seen.${item}`]).forEach(item => T(`see-${item}`, `Look · ${NAME[item]}`, PAVE[item], 1.3)); phase = 'Walk the three bundles with Delia.'; }
    else if (stage === 'protect') { ITEMS.forEach(item => T(`protect-${item}`, `Protect in the van · ${NAME[item]}`, PAVE[item], 1.3)); phase = 'Choose what gets the van’s one protected space.'; }
    else if (stage === 'load' || stage === 'evidence' || stage === 'store') {
      const kept = run.text.protected as Item, choice = run.text.firstChoice;
      if (!run.flags.cart) T('cart', 'Wheel the handcart to the door', CART_START, 1.6);
      if (!run.flags.passage) T('bin', 'Clear the passage · move the bin', BIN, 1.2);
      if (run.flags.cart && run.flags.passage) {
        const want = (item: Item): string => choice === 'advance' ? 'van' : choice === 'safe' && item === kept ? 'van' : 'tarp';
        const movable = stage === 'load' ? [kept] : stage === 'store' ? ITEMS.filter(item => where(run, item) !== want(item)) : ITEMS.filter(item => item !== kept);
        movable.forEach(item => { if (stage === 'store' || where(run, item) !== 'van') liftable(item); });
        if (held) {
          const toVan = stage === 'load' || stage === 'store' && (choice === 'advance' || choice === 'safe' && held === kept);
          if (toVan && vanPoint) T('set-van', `Load the ${SHORT[held]} into the van`, vanPoint, 4.5);
          if (!toVan) T('set-tarp', `Put the ${SHORT[held]} under the tarp`, TARP, 2.2);
        }
      }
      if (stage === 'evidence') {
        for (const [clue, owner] of Object.entries(CLUE_ITEM)) if (!run.flags[`clue.${clue}`]) {
          const p = owner ? (where(run, owner) === 'van' ? vanPoint : spot(run, owner)) : offset2(DOOR, 1.4, .8);
          if (p) T(`clue-${clue}`, clue === 'clothes' ? 'Look in the bedding' : clue === 'meal' ? 'Look by the door' : 'Look under the chair arm', p, 1.2);
        }
        phase = 'Keep working. Something here does not match the order.';
      } else phase = stage === 'load' ? 'Get the cart to the door, clear the passage, and load the protected bundle.'
        : choice === 'advance' ? 'Keep clearing: everything goes into the van.' : choice === 'safe' ? 'Finish the safe storage: the protected bundle stays in the van, the rest under the tarp.' : 'Get everything under the tarp. The job is stopped.';
    } else if (stage === 'return') phase = 'Someone is coming up the frontage.';
    else if (stage === 'decide') {
      const delia = who(c, 'delia');
      if (delia) {
        T('halt', 'Stop the job', offset2(delia, -1.4, 0), 1.1);
        T('safe', 'Finish only the safe storage', offset2(delia, 0, 1.3), 1.1);
        if (!run.flags.advanceWithdrawn) T('advance', `Take the $${ADVANCE} advance · keep clearing`, offset2(delia, 1.4, 0), 1.1);
      }
      phase = 'Tamsin asked the crew to stop. Decide what happens to the rest.';
    }
  } else if (ep === 1) {
    if (stage === 'arrive') { const omar = who(c, 'omar'); if (omar && gap(omar, OMAR_SPOT) < 2) T('omar-doc', "Look at Omar's reservation", omar); phase = 'A man is walking up with a key.'; }
    else if (stage === 'inventory') {
      const shownNext = vanNext(run, item => !!run.flags[`shown.${item}`]);
      ITEMS.filter(item => !run.flags[`shown.${item}`] && (where(run, item) !== 'van' || item === shownNext)).forEach(item => {
        const p = where(run, item) === 'van' ? vanPoint : spot(run, item); if (p) T(`show-${item}`, `Show them · ${NAME[item]}`, p, where(run, item) === 'van' ? 4.5 : 1.5); });
      phase = 'Walk Tamsin and Omar through what was stored, and where.';
    } else if (stage === 'record') { const delia = who(c, 'delia'); if (delia) T('order', 'Ask Delia who sent the order', delia); phase = 'Ask about the clearance order.'; }
    else if (stage === 'layouts') {
      ITEMS.forEach(item => { const place = where(run, item), p = place === 'van' ? vanPoint : spot(run, item); if (place === 'van' && item !== vanNext(run)) return; if (p) T(`place-${item}`, `Wheel the ${SHORT[item]} to layout ${place === 'a' ? 'B' : 'A'}`, p, place === 'van' ? 4.5 : 1.3); });
      phase = 'Try both layouts. See who can use each one.';
      pressure = `Layout A ${run.flags['layout.a'] ? 'tried' : 'not tried'} · Layout B ${run.flags['layout.b'] ? 'tried' : 'not tried'}`;
    } else if (stage === 'liaison') { T('liaison', 'Read the liaison notice', offset2(DOOR, 3.4, .8), 1.4); phase = 'There is a notice from the housing liaison.'; }
    else if (stage === 'consent') {
      const trip = run.text.trip ?? '', omar = who(c, 'omar'), tamsin = who(c, 'tamsin'), delia = who(c, 'delia');
      if (trip === 'omar') { T('dest', 'Short-let room', LODGING, .01); phase = 'Walk Omar to the short-let room east of the junction.'; }
      else if (trip === 'tamsin') { T('dest', 'West-frontage room', ALT, .01); phase = 'Walk Tamsin to the room on the west frontage.'; }
      else if (trip === 'bench') { T('bench', 'Set up a shared bench', ALT_SPOTS.door, 1.6); phase = 'Tamsin will only take the room with a shared bench.'; }
      else {
        if (omar && !run.flags.omarConsent && alive(c, 'omar')) T('trip-omar', 'Show Omar the short-let room', omar);
        if (tamsin && !run.flags.tamsinConsent && alive(c, 'tamsin')) T('trip-tamsin', 'Show Tamsin the west-frontage room', tamsin);
        if (delia) {
          if (run.flags.omarConsent) T('agree-stay', 'Agree: Tamsin stays, Omar lodges', offset2(delia, -1.4, 0), 1.1);
          if (run.flags.tamsinConsent) T('agree-move', 'Agree: Omar keeps the key, Tamsin moves', offset2(delia, 0, 1.3), 1.1);
          T('contractor', "Take Gilt's contract route", offset2(delia, 1.4, 0), 1.1);
        }
        phase = 'Find an arrangement the people involved actually agree to.';
      }
    }
  } else {
    const terms = run.text.terms ?? '';
    if (stage === 'talk') { const tamsin = who(c, 'tamsin'); if (tamsin) T('talk', 'Talk it through · Tamsin', tamsin); phase = 'Everyone is here.'; }
    else if (stage === 'terms') {
      const anchor = who(c, 'delia') ?? who(c, 'tamsin');
      if (anchor) {
        if (run.flags.omarConsent && alive(c, 'omar')) T('terms-room_kept', 'Room kept · Omar lodges by consent', offset2(anchor, -1.4, 0), 1.1);
        if (run.flags.tamsinConsent && alive(c, 'tamsin')) T('terms-move_agreed', 'Move agreed · Tamsin moves by consent', offset2(anchor, 0, 1.3), 1.1);
        if (alive(c, 'delia')) T('terms-clearance_sold', "Clearance sold · Gilt's contract", offset2(anchor, 1.4, 0), 1.1);
      }
      phase = 'Where does everybody go next?';
      if (!run.flags.omarConsent && !run.flags.tamsinConsent) pressure = 'Nobody has consented to a move. Only the contract route is open.';
    } else if (stage === 'work') {
      const reclaimed = (item: Item) => !!run.flags[`reclaimed.${item}`];
      ITEMS.forEach(item => { if (!done(c, item) || terms === 'move_agreed' && where(run, item) === 'van') {
        if (terms === 'move_agreed' && where(run, item) === 'van') { if (vanPoint && van && gap(van, ALT_ROAD) < 14) liftable(item); }
        else if (!(terms === 'clearance_sold' && reclaimed(item))) liftable(item);
      } });
      if (held) {
        if (terms === 'room_kept') T('set-door', `Set the ${SHORT[held]} by Tamsin's door`, LAYOUT_A[held], 1.6);
        else if (terms === 'clearance_sold' && vanPoint) T('set-van', `Load the ${SHORT[held]} into the van`, vanPoint, 4.5);
        else if (terms === 'move_agreed') {
          if (van && vanPoint && gap(van, ALT_ROAD) > 14) T('set-van', `Load the ${SHORT[held]} into the van`, vanPoint, 4.5);
          else if (held === 'sewing') { T('bench-window', 'Set the bench by the window', ALT_SPOTS.window, 1.4); T('bench-door', 'Set the bench by the door', ALT_SPOTS.door, 1.4); }
          else T('set-alt', `Set the ${SHORT[held]} down`, ALT_SPOTS[held], 1.6);
        }
      }
      if (terms === 'room_kept') {
        if (!run.flags.lodged && run.text.omarAt !== 'lodging') { if (van && !(playerCar(v.s)?.id === van.id)) T('van', 'Get in the van', van, .01); T('drop', 'Short-let room', LODGING_ROAD, .01); }
        phase = 'Return Tamsin’s things to her door and drive Omar to the short-let room.';
      } else if (terms === 'move_agreed') {
        const omar = who(c, 'omar');
        if (omar && !run.flags.omarHome) T('key', 'Give Omar the door', omar);
        if (run.text.tamsinAt !== 'alt') T('drop', 'West-frontage room', ALT_ROAD, .01);
        if (worn(run, 'sewing') && !run.flags.replacementRefused && run.text.tamsinAt === 'alt') T('replacement', "Offer the liaison's replacement machine", offset2(ALT, 2, 1.4), 1.2);
        phase = 'Load her things, drive Tamsin to the room she chose, and let her place her bench.';
      } else phase = 'Load everything she has not reclaimed into the van.';
    } else if (stage === 'handoff') {
      if (terms === 'room_kept' && !run.flags.crewPaid) { const delia = who(c, 'delia'); if (delia) T('crew', 'Settle up with Delia', delia); }
      else if (terms === 'clearance_sold') { const delia = who(c, 'delia'); if (delia) T('keys', 'Hand Delia the keys', delia); }
      else T('chair', 'Pull the chair out', terms === 'room_kept' ? LAYOUT_A.keepsake : ALT_SPOTS.keepsake, 1.4);
      phase = terms === 'clearance_sold' ? 'Hand the contract back to Delia.' : 'Set it down, and let her have the last word.';
    }
  }
  return { phase, progress: run.progress, props, actors, targets, pressure };
}

registerLong(ID, {
  setup, step, use, scene, policy, warning, withdraw,
  cast: () => ['tamsin', 'omar', 'delia'],
});
