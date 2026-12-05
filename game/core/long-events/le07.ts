import { registerLong, type LongScene, type LongViewCtx } from './registry';
import {
  alive, cast, chapterEnd, conclude, dead, decide, face, gap, goto, note, notice, person, prop, say,
  stageName, target, walk, wear, who, type LongCtx,
} from './kit';
import type { RareCastView, RarePropView, RareTarget } from '../../rare-types';
import type { Vec2 } from '../types';

/**
 * LE07 — The People's Property. Three parcels on a pop-up lost-property counter, one of which
 * is truthfully two people's: Otto's rebuilt player and Agnes's tape inside it.
 * Facts: loc.<item>, cond.<item>, to.<item>, carry, from.<item>, shelved.<item>, inspected.<item>, labelFixed,
 * mark, contents, listen, transcript, consent.otto, consent.agnes, split, ledger, contributed, summaries,
 * identity, tapeShown, authorization, signDisputed, plan, accept.<slot>, excluded, premium, premiumRefused,
 * premiumWithdrawn, signJoint, shelfKept, shelfDown, paid, stockOnCart, trolleySpare.
 */
const ID = 'LE07';
type Item = 'cassette' | 'player' | 'tape' | 'tools' | 'sign';
type Memory = { text: Record<string, string>; flags: Record<string, boolean>; values: Record<string, number> };
type Recipient = 'otto' | 'agnes' | 'courier';
const NAME: Record<Item, string> = { cassette: 'Cassette player with its tape', player: 'Cassette player', tape: 'Cassette tape', tools: 'Tool roll', sign: 'Folding sign' };
const SHORT: Record<Item, string> = { cassette: 'cassette parcel', player: 'player', tape: 'tape', tools: 'tool roll', sign: 'sign' };
/** Owners established by evidence in chapter two. The sign has none anybody can sign for. */
const OWNER: Partial<Record<Item, Recipient>> = { player: 'otto', tape: 'agnes', tools: 'courier' };
const PLAN_KEY: Record<string, string> = { open: 'open_returns', private: 'private_settlements', sale: 'bulk_sale' };
const CAST = ['miriam', 'otto', 'agnes', 'lyle', 'courier'] as const;
const CONTRIBUTION = 40;
const P = (x: number, z: number): Vec2 => ({ x, z });
// West half of the Civic Hall forecourt, clear of the steps, the bus stop and the Sleeping Car's curb.
const COUNTER = P(-212.5, -505.2), MIRIAM = P(-212.5, -506.7), FRONT = P(-212.5, -504.2), BELL = P(-210.7, -504.3);
const LEDGER = P(-214.3, -504.2), SHELF = P(-218.5, -506.4), HELD = P(-223, -503.2), HELD_FRONT = P(-223, -501.6);
const TROLLEY = P(-207.5, -501.5), STOCK = P(-208, -506.6), INTAKE = P(-215.6, -507.1);
const TABLE = P(-212.5, -500), ASK = P(-212.5, -498.7), OTTO = P(-214.3, -499.1), AGNES = P(-210.7, -499.1), COURIER = P(-208.6, -498.2);
const CART = P(-219, -497), LYLE = P(-220.4, -496.1);
const OTTO_IN = P(-203, -489), AGNES_IN = P(-225.5, -490), LYLE_IN = P(-225.5, -493), COURIER_IN = P(-203, -490.5);
const ARCHIVE = P(-360, -418.2), ARCHIVE_READ = P(-360, -416.6);
const BACK: Record<string, Vec2> = { otto: P(-216.5, -491.5), agnes: P(-209, -491.5), courier: P(-205, -492), lyle: P(-224, -491.5) };
const BAY: Record<Item, Vec2> = { cassette: P(-220.08, -506.3), player: P(-220.08, -506.3), tape: P(-219.03, -506.3), tools: P(-217.98, -506.3), sign: P(-216.93, -506.3) };
const HOLD: Record<Item, Vec2> = { cassette: P(-223.7, -503.8), player: P(-223.7, -503.8), tools: P(-222.3, -503.8), sign: P(-223.7, -502.5), tape: P(-222.3, -502.5) };
const ON_COUNTER: Record<Item, Vec2> = { cassette: P(-214, -505.2), player: P(-214, -505.2), tape: P(-213.1, -505.2), tools: P(-212.2, -505.2), sign: P(-211.3, -505.2) };
const ON_TABLE: Record<Item, Vec2> = { cassette: P(-213.2, -500.1), player: P(-213.2, -500.1), tape: P(-212.5, -500.25), tools: P(-211.8, -500.1), sign: P(-211.8, -500.1) };
const ON_TROLLEY: Record<Item, Vec2> = { cassette: P(-207.5, -501.78), player: P(-207.5, -501.78), tape: P(-207.5, -501.78), tools: P(-207.5, -501.5), sign: P(-207.5, -501.22) };
const ON_CART: Record<Item, Vec2> = { cassette: P(-218.55, -497.3), player: P(-218.55, -497.3), tape: P(-218.15, -497.3), tools: P(-218.4, -496.7), sign: P(-218.05, -496.95) };
const HEIGHT: Record<string, number> = { trolley: .42, shelf: 1.03, held: .16, counter: .99, joint: .99, table: .97, cart: .4 };
const TROLLEY_ORDER: readonly Item[] = ['cassette', 'tools', 'sign'];
const HOLD_BY_PLACE: Record<string, Record<Item, Vec2>> = { trolley: ON_TROLLEY, shelf: BAY, held: HOLD, counter: ON_COUNTER, table: ON_TABLE, cart: ON_CART };

const items = (m: Memory): Item[] => m.flags.split ? ['player', 'tape', 'tools', 'sign'] : ['cassette', 'tools', 'sign'];
const where = (m: Memory, item: Item): string => m.text[`loc.${item}`] ?? 'trolley';
const condition = (m: Memory, item: Item): number => m.values[`cond.${item}`] ?? 100;
const broken = (m: Memory, item: Item): boolean => condition(m, item) < 40;
const carrying = (c: { run: Memory }): Item | '' => (c.run.text.carry ?? '') as Item | '';
const placed = (m: Memory, item: Item): Vec2 | null => {
  const place = where(m, item);
  const table = place === 'trolley' ? ON_TROLLEY : place === 'shelf' ? BAY : place === 'held' ? HOLD
    : place === 'counter' || place === 'joint' ? ON_COUNTER : place === 'table' ? ON_TABLE : place === 'cart' ? ON_CART : null;
  return table ? table[item] : null;
};
const first = (slot: string): string => ({ miriam: 'Miriam', otto: 'Otto', agnes: 'Agnes', lyle: 'Lyle', courier: 'the courier' } as Record<string, string>)[slot] ?? slot;
const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const plan = (m: Memory): string => m.text.plan ?? '';
const list = (names: string[]): string => !names.length ? 'nothing' : names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
/** The parcels still in the counter's custody (not handed over, not sold). */
const inCustody = (m: Memory): Item[] => items(m).filter(item => !['given', 'sold'].includes(where(m, item)));
/** Parcels with an owner who can take them, not yet handed over. The whole cassette parcel has two owners and cannot go to either. */
const owed = (m: Memory): Item[] => items(m).filter(item => OWNER[item] && !['given', 'sold'].includes(where(m, item)));

function setup(c: LongCtx, fresh: boolean): boolean {
  const ep = c.run.episode, stage = stageName(c);
  // A paused chapter never sends a parcel round the city: whatever was in hand went back where it was lifted from.
  const held = carrying(c);
  if (!fresh && held) put(c, c.run.text[`from.${held}`] || 'held');
  person(c, 'miriam', MIRIAM, Math.PI);
  if (ep === 0) {
    if (fresh) {
      for (const item of items(c.run)) c.run.text[`loc.${item}`] = 'trolley';
      note(c, 'Three parcels came in on slips: a cassette player with a tape inside, a tool roll and a folding sign. Nothing is sold today.');
    }
    if (['claims', 'dealer', 'hold'].includes(stage)) { person(c, 'otto', OTTO, Math.PI); person(c, 'agnes', AGNES, Math.PI); }
    if (['dealer', 'hold'].includes(stage)) person(c, 'lyle', LYLE, Math.PI / 2);
    return true;
  }
  person(c, 'otto', OTTO, Math.PI); person(c, 'agnes', AGNES, Math.PI);
  if (ep === 1 && ['offer', 'plan'].includes(stage)) person(c, 'lyle', stage === 'offer' && fresh ? LYLE_IN : LYLE, Math.PI / 2);
  if (ep === 2) {
    person(c, 'lyle', LYLE, Math.PI / 2);
    person(c, 'courier', fresh ? COURIER_IN : COURIER, -Math.PI / 2);
    if (fresh) {
      if (carrying(c)) put(c, 'held');
      for (const item of items(c.run)) if (where(c.run, item) === 'table') c.run.text[`loc.${item}`] = 'held';
      if (plan(c.run) === 'sale') {
        // Lyle loads what was left on the open shelf. The held bay is exactly what he may not touch.
        c.run.flags.stockOnCart = true;
        const loaded = items(c.run).filter(item => where(c.run, item) === 'shelf');
        for (const item of loaded) c.run.text[`loc.${item}`] = 'cart';
        note(c, `Lyle's cart holds the unclaimed stock${loaded.length ? ` and, from the open shelf, the ${list(loaded.map(item => SHORT[item]))}` : ''}.`);
      }
    }
  }
  return true;
}

function harmGate(c: LongCtx): boolean {
  if (!CAST.some(slot => dead(c, slot))) return false;
  // A death closes the counter. Nothing is sold or handed on because of it; everything is held where it stood.
  const held = carrying(c);
  if (held) put(c, 'held');
  for (const item of items(c.run)) if (['table', 'cart', 'trolley', 'counter'].includes(where(c.run, item))) c.run.text[`loc.${item}`] = 'held';
  say(c, 'le07.end.estate_held');
  note(c, 'The counter closed after a death. Every parcel in its custody is held; nobody was named heir.');
  conclude(c, 'estate_held', 0);
  return true;
}
/** Parcels wear where they sit. A wrecked trolley is replaced by the spare; what broke on it stays broken. */
function upkeep(c: LongCtx, dt: number): void {
  if (c.run.episode === 0 && !c.run.flags.trolleySpare && items(c.run).some(item => where(c.run, item) === 'trolley')
    && wear(c, 'trolley', TROLLEY, dt) < 40) {
    c.run.flags.trolleySpare = true;
    say(c, 'le07.shared.vehicle-loss', { urgent: true });
    note(c, 'The trolley was wrecked. Miriam fetched the spare; what broke on it stayed broken.');
  }
  for (const item of items(c.run)) {
    const p = placed(c.run, item);
    if (p) wear(c, item, p, dt);
    if (broken(c.run, item) && !c.run.flags[`broken.${item}`]) {
      c.run.flags[`broken.${item}`] = true; say(c, 'le07.shared.object-loss');
      note(c, `${NAME[item]} was damaged. It is recorded as broken, not as lost.`);
    }
  }
}
function lift(c: LongCtx, item: Item): void {
  if (carrying(c) || !items(c.run).includes(item)) return;
  if (c.run.episode === 2 && where(c.run, item) === 'cart') c.run.flags.excluded = true;
  c.run.text.carry = item; c.run.text[`from.${item}`] = where(c.run, item); c.run.text[`loc.${item}`] = 'carried';
}
function put(c: LongCtx, place: string): Item | '' {
  const item = carrying(c);
  if (!item) return '';
  c.run.text[`loc.${item}`] = place; c.run.text.carry = '';
  if (place === 'shelf') c.run.flags[`shelved.${item === 'player' || item === 'tape' ? 'cassette' : item}`] = true;
  return item;
}
/** Tape and player become two parcels only with both claimants' recorded consent. The whole parcel then no longer exists. */
function separate(c: LongCtx): void {
  if (c.run.flags.split || !c.run.flags['consent.otto'] || !c.run.flags['consent.agnes'] || where(c.run, 'cassette') === 'carried') return;
  const place = where(c.run, 'cassette'), cond = condition(c.run, 'cassette');
  c.run.flags.split = true;
  for (const piece of ['player', 'tape'] as const) {
    c.run.text[`loc.${piece}`] = place; c.run.values[`cond.${piece}`] = cond;
    if (c.run.flags['broken.cassette']) c.run.flags[`broken.${piece}`] = true;
  }
  delete c.run.text['loc.cassette']; delete c.run.values['cond.cassette']; delete c.run.values['hit.cassette']; delete c.run.flags['broken.cassette'];
  note(c, 'With both claimants’ consent, the tape came out of the player: two parcels now, two owners. Nobody played it.');
}
function askToSeparate(c: LongCtx): void {
  if (!c.run.flags['consent.otto']) { c.run.flags['consent.otto'] = true; say(c, 'le07.v1.split-ask'); }
  if (c.run.episode === 0 || !c.run.flags.tapeShown) {
    say(c, 'le07.v1.split-refuse');
    note(c, 'Otto agreed to separate tape and player. Agnes said not yet, so the parcel stays whole.');
    return;
  }
  if (!alive(c, 'agnes')) return;
  c.run.flags['consent.agnes'] = true; say(c, 'le07.v2.private');
  note(c, 'Agnes agreed: the tape goes with her, the machine with Otto, and nobody presses play.');
}

function tend(c: LongCtx, slot: string, home: Vec2, dt: number): void {
  const actor = who(c, slot);
  if (actor && walk(c, actor, home, dt, 1.6, .5)) face(actor, c.s.player);
}
function step(c: LongCtx, _input: unknown, dt: number): void {
  if (harmGate(c)) return;
  upkeep(c, dt);
  const miriam = who(c, 'miriam');
  if (miriam && walk(c, miriam, MIRIAM, dt, 1.5, .5)) face(miriam, c.s.player);
  if (c.run.flags.threat || c.s.wanted.phase !== 'clear') {
    // The counter closes under ordinary law: civilians step well back until it is safe.
    for (const slot of Object.keys(BACK)) { const actor = who(c, slot); if (actor && walk(c, actor, BACK[slot], dt, 2.6, .7)) face(actor, c.s.player); }
    return;
  }
  const ep = c.run.episode, stage = stageName(c);
  tend(c, 'otto', OTTO, dt); tend(c, 'agnes', AGNES, dt);
  const lyle = who(c, 'lyle');
  if (ep === 0) {
    c.run.progress = [.08, .25, .45, .65, .8][c.run.stage] ?? .5;
    if (lyle && walk(c, lyle, LYLE, dt, 1.5, .5)) {
      face(lyle, TABLE);
      if (stage === 'dealer' && !c.run.flags.dealerHeard) { c.run.flags.dealerHeard = true; say(c, 'le07.v1.dealer'); note(c, 'Lyle Dray offered cash for the whole lot, unopened.'); }
    }
  } else if (ep === 1) {
    c.run.progress = [.06, .2, .35, .5, .6, .7, .85][c.run.stage] ?? .5;
    if (lyle && walk(c, lyle, LYLE, dt, 1.5, .5)) {
      face(lyle, TABLE);
      if (stage === 'offer' && !c.run.flags.offerHeard) {
        c.run.flags.offerHeard = true; say(c, 'le07.v2.offer');
        note(c, "Lyle's bulk offer clears Miriam's shortfall, if the contested parcels go with it.");
        goto(c, 'plan');
      }
    }
  } else {
    c.run.progress = [.15, .45, .75, .9][c.run.stage] ?? .5;
    tend(c, 'courier', COURIER, dt);
    if (lyle) { if (c.run.flags.paid) walk(c, lyle, LYLE_IN, dt, 1.3, .8); else if (walk(c, lyle, LYLE, dt, 1.5, .5)) face(lyle, TABLE); }
    if (stage === 'layout' && plan(c.run) !== 'sale' && layoutDone(c)) goto(c, 'transfers', plan(c.run) === 'private' ? 'le07.v3.layout-private' : 'le07.v3.layout');
    if (stage === 'transfers' && !carrying(c) && !owed(c.run).length && c.run.flags.split) afterTransfers(c);
  }
}
/** The premium is offered only for a sign that is still in custody and unsold. */
function afterTransfers(c: LongCtx): void {
  const sign = where(c.run, 'sign');
  if (['held', 'shelf', 'counter'].includes(sign) && !c.run.flags.premiumWithdrawn && alive(c, 'lyle') && who(c, 'lyle')) goto(c, 'premium', 'le07.v3.choice');
  else goto(c, 'close', 'le07.v3.shelf');
}

function use(c: LongCtx, id: string): void {
  const stage = stageName(c), ep = c.run.episode;
  if (id === 'calm') {
    c.run.flags.threat = false;
    if (ep === 2 && who(c, 'lyle') && !c.run.flags.premiumDecided && !c.run.flags.premiumWithdrawn) {
      c.run.flags.premiumWithdrawn = true; say(c, 'le07.shared.changed-terms');
      note(c, 'Lyle withdrew his premium for the sign after Mara drew a weapon near his cart.');
    }
    notice(c, 'Everyone waits until the weapon is away. Then the shutter goes back up.');
    return;
  }
  if (id.startsWith('lift-')) { lift(c, id.slice(5) as Item); return; }
  if (id === 'set-held') { put(c, 'held'); return; }
  if (id === 'contribute' && !c.run.flags.contributed && c.s.player.cash >= CONTRIBUTION) {
    decide(c, 'contribute', () => {
      // Recorded before the debit; it buys shelf time, never anybody's consent.
      c.run.flags.contributed = true;
      note(c, `Mara put $${CONTRIBUTION} toward the storage shortfall. It buys shelf time, not anybody's consent.`);
      c.s.player.cash -= CONTRIBUTION;
      say(c, 'le07.v2.contribute');
    });
    return;
  }
  if (id === 'propose') { askToSeparate(c); return; }
  if (id === 'separate') { separate(c); return; }
  if (ep === 0) useOne(c, id, stage); else if (ep === 1) useTwo(c, id, stage); else useThree(c, id, stage);
}

function useOne(c: LongCtx, id: string, stage: string): void {
  if (stage === 'shelve' && id === 'shelve') {
    put(c, 'shelf');
    if (items(c.run).every(item => where(c.run, item) === 'shelf')) goto(c, 'inspect');
  } else if (stage === 'inspect' && id.startsWith('label-')) {
    const item = id.slice(6) as Item;
    c.run.flags[`inspected.${item}`] = true; say(c, `le07.v1.label-${item}`);
    if (item === 'sign') note(c, "The sign's label says red. The paint under the label is blue.");
    nextAfterInspect(c);
  } else if (stage === 'inspect' && id === 'correct') {
    c.run.flags.labelFixed = true; say(c, 'le07.v1.correct');
    note(c, 'Label corrected by hand: the folding sign is blue.');
    nextAfterInspect(c);
  } else if (id === 'mark') {
    c.run.flags.mark = true; say(c, 'le07.v1.mark');
    note(c, "Otto knew the handle's catch before he touched it. He put it in.");
    nextAfterClaims(c);
  } else if (id === 'contents') {
    c.run.flags.contents = true; say(c, 'le07.v1.contents');
    note(c, "Agnes recognized her own handwriting on the tape: 'Sunday, kitchen.'");
    nextAfterClaims(c);
  } else if (id === 'listen') {
    c.run.flags.listen = true; say(c, 'le07.v1.listen');
    note(c, 'Agnes declined to play the tape. Nobody needs to hear it to return it.');
  } else if (id === 'transcript') {
    c.run.flags.transcript = true; say(c, 'le07.v1.transcript');
  } else if (stage === 'dealer' && id === 'refuse-dealer') {
    say(c, 'le07.v1.keep'); goto(c, 'hold');
  } else if (stage === 'hold' && id === 'set-shelf') {
    put(c, 'shelf');
  } else if (stage === 'hold' && id === 'close-hold' && where(c.run, 'cassette') === 'held' && !carrying(c)) {
    decide(c, 'hold', () => {
      const held = items(c.run).filter(item => where(c.run, item) === 'held'), open = items(c.run).filter(item => where(c.run, item) === 'shelf');
      say(c, 'le07.v1.held');
      note(c, `Held for claims: ${list(held.map(item => SHORT[item]))}. On the open shelf: ${list(open.map(item => SHORT[item]))}.`);
      chapterEnd(c, `Miriam's counter is sorted. Held for claims: ${list(held.map(item => SHORT[item]))}. On the open shelf: ${list(open.map(item => SHORT[item]))}. Nothing was sold.`);
    });
  }
}
function nextAfterInspect(c: LongCtx): void {
  if (!items(c.run).every(item => c.run.flags[`inspected.${item}`]) || !c.run.flags.labelFixed) return;
  person(c, 'otto', OTTO_IN, -Math.PI / 2); person(c, 'agnes', AGNES_IN, Math.PI / 2);
  goto(c, 'claims');
}
function nextAfterClaims(c: LongCtx): void {
  if (!c.run.flags.mark || !c.run.flags.contents || stageName(c) !== 'claims') return;
  person(c, 'lyle', LYLE_IN, Math.PI / 2);
  goto(c, 'dealer');
}

function useTwo(c: LongCtx, id: string, stage: string): void {
  if (stage === 'fee' && id === 'ledger') {
    c.run.flags.ledger = true; say(c, 'le07.v2.fee');
    note(c, "Miriam admitted moving one day's storage fees to stop another day's disposal. Nothing was thrown out; the account is short.");
    goto(c, 'archive');
  } else if (stage === 'archive' && id === 'summaries') {
    c.run.flags.summaries = true; say(c, 'le07.v2.summaries');
    note(c, 'Intake summaries show custody only: who handed each parcel in, and where. They do not show who owns anything.');
    goto(c, 'demonstrate');
  } else if (id === 'set-table') {
    put(c, 'table');
  } else if (id === 'set-shelf') {
    put(c, 'shelf');
  } else if (stage === 'demonstrate' && id === 'identity') {
    c.run.flags.identity = true; say(c, 'le07.v2.identity');
    note(c, "Otto found his own latch and spring behind the battery door. That proves the repair, not the tape.");
    if (c.run.flags.tapeShown) goto(c, 'authorization');
  } else if (stage === 'demonstrate' && id === 'tape') {
    c.run.flags.tapeShown = true; say(c, 'le07.v2.tape');
    note(c, "Agnes wrote 'Sunday, kitchen' on the claim form. It matches the tape's label. Nobody played it.");
    if (c.run.flags.identity) goto(c, 'authorization');
  } else if (stage === 'authorization' && id === 'slip') {
    c.run.flags.authorization = true; say(c, 'le07.v2.authorization');
    note(c, 'The tool roll has a signed pickup authorization: R. Vance, or whoever holds the slip. Undisputed.');
    goto(c, 'dispute');
  } else if (stage === 'dispute' && id === 'sign-story') {
    c.run.flags.signDisputed = true; say(c, 'le07.v2.sign');
    note(c, "The sign was given away; its painter says the design was never part of the gift. Unresolved, and recorded as unresolved.");
    person(c, 'lyle', LYLE_IN, Math.PI / 2);
    goto(c, 'offer');
  } else if (stage === 'plan' && id.startsWith('plan-') && !carrying(c) && !items(c.run).some(item => where(c.run, item) === 'table')) {
    const choice = id.slice(5);
    if (!PLAN_KEY[choice]) return;
    decide(c, id, () => {
      c.run.text.plan = choice; say(c, `le07.v2.plan-${choice}`);
      const summary = choice === 'open' ? 'Mara set up an open return counter for the next visit. Anybody may come and argue.'
        : choice === 'private' ? 'Mara booked private settlements: one claimant at a time, with a number and a signature.'
          : "Mara agreed to a reduced sale: Lyle may buy only what is settled. Everything held stays off his cart.";
      note(c, summary);
      chapterEnd(c, summary);
    });
  }
}

function useThree(c: LongCtx, id: string, stage: string): void {
  const route = plan(c.run);
  if (stage === 'layout') {
    if (id === 'set-counter' && route === 'open' || id === 'set-shelf' && route === 'private') put(c, route === 'open' ? 'counter' : 'shelf');
    else if (id === 'cart-final' && route === 'sale') {
      const removed = !!c.run.flags.excluded;
      const left = items(c.run).filter(item => where(c.run, item) === 'cart');
      if (removed) say(c, 'le07.v3.excluded');
      note(c, `On Lyle's cart for sale: ${left.length ? list(['the unclaimed stock', ...left.map(item => `the ${SHORT[item]}`)]) : 'the unclaimed stock only'}.`);
      goto(c, 'transfers');
      return;
    }
    if (route !== 'sale' && layoutDone(c)) goto(c, 'transfers', route === 'private' ? 'le07.v3.layout-private' : 'le07.v3.layout');
    return;
  }
  if (stage === 'transfers') {
    if (id === 'set-counter' && route === 'open') put(c, 'counter');
    else if (id === 'set-shelf' && route === 'private') put(c, 'shelf');
    else if (id === 'set-cart' && route === 'sale') put(c, 'cart');
    else if (id.startsWith('accept-') && route === 'private') {
      const slot = id.slice(7) as Recipient;
      decide(c, id, () => {
        c.run.flags[`accept.${slot}`] = true; say(c, `le07.v3.accept-${slot}`);
        note(c, slot === 'otto' ? 'Otto accepted a disclosed settlement: his parts covered from the event fund, and the machine.' : 'Agnes accepted: the tape, and a written promise that nobody keeps a copy.');
      });
    } else if (id.startsWith('give-')) give(c, id.slice(5) as Recipient);
    else if (id === 'done-transfers' && !carrying(c)) afterTransfers(c);
    return;
  }
  if (stage === 'premium') {
    if (id === 'premium-take') {
      decide(c, 'premium-take', () => {
        c.run.flags.premium = true; c.run.flags.premiumDecided = true;
        c.run.text['loc.sign'] = route === 'sale' ? 'cart' : 'sold';
        say(c, 'le07.v3.premium-take');
        note(c, "Mara took Lyle's premium. The folding sign is sold, disputed, without the painter's or the donor's consent.");
        goto(c, 'close', 'le07.v3.shelf');
      });
    } else if (id === 'premium-refuse' || id === 'premium-joint' && route === 'open') {
      decide(c, id, () => {
        c.run.flags.premiumRefused = true; c.run.flags.premiumDecided = true;
        if (id === 'premium-joint') { c.run.flags.signJoint = true; c.run.text['loc.sign'] = 'joint'; }
        say(c, 'le07.v3.premium-refuse');
        note(c, id === 'premium-joint' ? 'Mara refused the premium and released the sign jointly: it goes to whoever comes with the other’s signature.' : 'Mara refused the premium. The sign stays held, still disputed.');
        goto(c, 'close', 'le07.v3.shelf');
      });
    }
    return;
  }
  if (stage === 'close') {
    if ((id === 'shelf-keep' || id === 'shelf-down') && !c.run.flags.shelfKept && !c.run.flags.shelfDown) {
      c.run.flags[id === 'shelf-keep' ? 'shelfKept' : 'shelfDown'] = true;
      note(c, id === 'shelf-keep' ? 'One small intake shelf stays standing, whatever happens to the counter.' : 'The intake shelf came down with the counter.');
    } else if (id === 'pay' && route === 'sale' && !c.run.flags.paid) {
      decide(c, 'pay', () => {
        const sold = items(c.run).filter(item => where(c.run, item) === 'cart');
        for (const item of sold) c.run.text[`loc.${item}`] = 'sold';
        c.run.flags.paid = true;
        note(c, `Sold to Lyle: ${list(['the unclaimed stock', ...sold.map(item => item === 'sign' ? 'the disputed sign' : `the ${SHORT[item]}`)])}.`);
      });
    } else if (id === 'bell' && (c.run.flags.shelfKept || c.run.flags.shelfDown) && (route !== 'sale' || c.run.flags.paid)) {
      const key = PLAN_KEY[route] ?? 'open_returns';
      say(c, 'le07.v3.close'); say(c, `le07.end.${key}`);
      conclude(c, key, undefined, closing(c, key));
    }
  }
}
/** The settlement states exactly where every parcel went. Nothing is described as returned that was not. */
function closing(c: LongCtx, key: string): string {
  const m = c.run, at = (item: Item) => where(m, item);
  const opening = key === 'open_returns' ? 'A staffed return shelf stands on the forecourt.'
    : key === 'private_settlements' ? 'Each settlement was disclosed, signed and handed over one person at a time.'
      : "Lyle's cart left with the sale lot and Miriam's account is closed.";
  const parts: string[] = [];
  if (m.flags.split) {
    parts.push(at('tape') === 'given' ? 'Agnes has her tape' : at('tape') === 'sold' ? 'the tape was sold' : 'the tape is still held');
    parts.push(at('player') === 'given' ? 'Otto has his player' : at('player') === 'sold' ? 'the player was sold' : 'the player is still held');
  } else parts.push(at('cassette') === 'sold' ? 'the cassette parcel was sold whole' : 'the cassette parcel is still whole and held, because nobody consented to separate it');
  parts.push(at('tools') === 'given' ? 'the tool roll went to its owner against the signed slip' : at('tools') === 'sold' ? 'the tool roll was sold despite its signed slip' : 'the tool roll is still held');
  const sign = at('sign') === 'sold' ? "the disputed sign was sold to Lyle without the painter's or the donor's consent"
    : at('sign') === 'joint' ? "the disputed sign was released jointly, to whoever brings the other's signature" : 'the disputed sign is still held, honestly';
  const text = `${opening} ${cap(parts.join(', '))}, and ${sign}.`;
  return key === 'bulk_sale' ? `${text} The people who come too late will still be asking.` : text;
}
/** Every parcel that is not the disputed sign stands where this route shows it. */
function layoutDone(c: LongCtx): boolean {
  const want = plan(c.run) === 'open' ? 'counter' : 'shelf';
  return !carrying(c) && inCustody(c.run).filter(item => item !== 'sign').every(item => where(c.run, item) === want);
}
/** Hands the carried parcel to a person. Only its owner accepts it; a refusal changes nothing. */
function give(c: LongCtx, slot: Recipient): void {
  const item = carrying(c);
  if (!item || !who(c, slot) || !alive(c, slot)) return;
  if (OWNER[item] !== slot) {
    notice(c, item === 'cassette' ? `${cap(first(slot))} won't take the whole parcel. ${slot === 'otto' ? "Agnes's tape is still inside." : slot === 'agnes' ? 'The machine is not hers.' : 'The slip covers the tool roll only.'}`
      : item === 'sign' ? 'Nobody here can sign for the folding sign. It stays in custody unless someone actually agrees.'
        : `${cap(first(slot))} won't take the ${SHORT[item]}. It isn't ${slot === 'courier' ? 'on the slip' : slot === 'otto' ? 'his' : 'hers'}.`);
    return;
  }
  if (plan(c.run) === 'private' && slot !== 'courier' && !c.run.flags[`accept.${slot}`]) {
    notice(c, `Settle with ${first(slot)} first. Private terms need ${slot === 'otto' ? 'his' : 'her'} signature before anything changes hands.`);
    return;
  }
  decide(c, `give-${item}`, () => {
    c.run.text[`loc.${item}`] = 'given'; c.run.text[`to.${item}`] = slot; c.run.text.carry = '';
    if (item === 'tape') say(c, 'le07.v3.handoff');
    else if (item === 'player') say(c, 'le07.v3.handoff-otto');
    else notice(c, 'The courier checks the slip against the strap, R.V., signs, and takes the roll.');
    note(c, `Handed over: the ${SHORT[item]} to ${first(slot)}${broken(c.run, item) ? ', damaged' : ''}.`);
  });
}

function policy(c: LongCtx) {
  return c.run.flags.threat ? 'withdraw' as const : 'suspend' as const;
}
function warning(c: LongCtx): string {
  const handed = items(c.run).filter(item => where(c.run, item) === 'given').length;
  return `If you leave, Miriam keeps every parcel exactly where it stands, labeled and unsold, and this story closes unresolved.${handed ? ' Handovers already made stand.' : ''}${c.run.flags.contributed ? ` Your $${CONTRIBUTION} contribution stays spent.` : ''}`;
}
function withdraw(c: LongCtx): void {
  if (carrying(c)) put(c, 'held');
  for (const item of items(c.run)) {
    const place = where(c.run, item);
    if (place === 'trolley' || place === 'cart') c.run.text[`loc.${item}`] = 'shelf';
    else if (place === 'table') c.run.text[`loc.${item}`] = 'held';
  }
  c.run.flags.stockOnCart = false;
  say(c, 'le07.end.left_unresolved');
  conclude(c, 'left_unresolved', 0);
}

// ── Presentation ────────────────────────────────────────────────────────────
const LABEL: Record<Item, string> = { cassette: 'ITEM 0417', player: 'ITEM 0417-A', tape: 'ITEM 0417-B', tools: 'ITEM 0422 · R.V.', sign: 'ITEM 0431' };
function parcelProps(v: LongViewCtx, m: Memory, ending: string): RarePropView[] {
  const out: RarePropView[] = [];
  for (const item of items(m)) {
    const place = where(m, item), label = `${NAME[item]} · ${item === 'sign' ? (m.flags.labelFixed ? 'blue' : 'label says red') : LABEL[item]}${broken(m, item) ? ' · broken' : ''}`;
    const variant = `${item}${broken(m, item) ? '-worn' : ''}`;
    let p: (Vec2 & { y: number; heading?: number }) | null = null;
    const base = placed(m, item);
    if (base) p = { ...base, y: HEIGHT[place] ?? 0, heading: place === 'cart' || place === 'trolley' ? Math.PI / 2 : Math.PI };
    else if (place === 'carried' && v.paused) {
      const back = (HOLD_BY_PLACE[m.text[`from.${item}`] ?? 'held'] ?? HOLD)[item];
      p = { ...back, y: HEIGHT[m.text[`from.${item}`] ?? 'held'] ?? .16, heading: Math.PI };
    } else if (place === 'carried' && v.run) {
      const me = v.s.player;
      p = { x: me.x + Math.sin(me.heading) * .42, z: me.z - Math.cos(me.heading) * .42, y: .88, heading: me.heading };
    } else if ((place === 'given' || place === 'sold') && !ending) {
      const holder = place === 'sold' ? 'lyle' : m.text[`to.${item}`] ?? '';
      const actor = v.run ? who({ s: v.s, run: v.run }, holder) : undefined;
      if (actor && actor.health > 0) p = { x: actor.x + Math.sin(actor.heading) * .36, z: actor.z - Math.cos(actor.heading) * .36, y: .82, heading: actor.heading };
    }
    if (p) out.push(prop(item, 'parcel', label, p, { variant, y: p.y, heading: p.heading, scale: item === 'tape' ? 1.4 : 1 }));
  }
  // An empty outline marks each shelf position whose parcel is gone: what an immediate sale would have taken.
  const onShelf = (item: Item) => where(m, item) === 'shelf';
  const groups: [string, Item[]][] = [['cassette', m.flags.split ? ['player', 'tape'] : ['cassette']], ['tools', ['tools']], ['sign', ['sign']]];
  for (const [key, members] of groups) if ((m.flags[`shelved.${key}`] || ending === 'bulk_sale') && !members.some(onShelf))
    out.push(prop(`outline-${key}`, 'shelf-outline', 'An empty outline on the shelf', BAY[key as Item], { y: HEIGHT.shelf, heading: Math.PI }));
  return out;
}
function scene(v: LongViewCtx): LongScene {
  const run = v.run, record = v.record, m: Memory = run ?? record ?? { text: {}, flags: {}, values: {} }, ep = v.episode;
  const props: RarePropView[] = [], actors: RareCastView[] = [], targets: RareTarget[] = [];
  const completed = !run && !!record?.completed, ending = completed ? record?.long?.terminal || record?.long?.ending || '' : '';
  const started = !!run || (record?.episode ?? 0) > 0 || completed, route = plan(m);
  const pressure = !!run && !v.paused && (run.flags.threat || v.s.wanted.phase !== 'clear');
  const closedCounter = pressure || ['bulk_sale', 'left_unresolved', 'estate_held'].includes(ending);
  props.push(prop('counter', 'lost-counter', closedCounter ? 'Lost property · shutter down' : 'Lost property counter', COUNTER, { heading: Math.PI, variant: closedCounter ? 'closed' : 'open' }));
  props.push(prop('shelf', 'return-shelf', ending === 'bulk_sale' ? 'Mostly empty shelves' : route === 'private' && ep === 2 || ending === 'private_settlements' ? 'Numbered appointment shelf' : 'Return shelf', SHELF,
    { heading: Math.PI, variant: ending === 'bulk_sale' ? 'sold' : route === 'private' && ep === 2 || ending === 'private_settlements' ? 'numbered' : 'plain' }));
  props.push(prop('held', 'held-bay', ending === 'estate_held' ? 'Estate property · held' : 'Held bay', HELD, { heading: Math.PI, variant: ending === 'estate_held' ? 'estate' : 'plain' }));
  if (!(ending === 'bulk_sale' || m.flags.stockOnCart)) props.push(prop('stock', 'lost-stock', 'Unclaimed stock and a carefully labelled lunch tin', STOCK, { heading: Math.PI }));
  if (m.flags.shelfKept) props.push(prop('intake', 'intake-shelf', 'Intake shelf', INTAKE, { heading: Math.PI }));
  if (!started) {
    for (const item of items(m)) props.push(prop(item, 'parcel', NAME[item], ON_TROLLEY[item], { variant: item, y: HEIGHT.trolley, heading: Math.PI / 2 }));
    props.push(prop('trolley', 'handcart', 'Trolley', TROLLEY, { heading: Math.PI / 2 }));
    const miriam = cast(v, 'miriam', MIRIAM, { heading: Math.PI }); if (miriam) actors.push(miriam);
    return { phase: v.chapter.invitation, progress: 0, props, actors, targets };
  }
  props.push(...parcelProps(v, m, ending));
  if (run && ep === 0) props.push(prop('trolley', 'handcart', m.flags.trolleySpare ? 'Spare trolley' : 'Trolley', TROLLEY, { heading: Math.PI / 2 }));
  if (run && (ep > 0 || ['claims', 'dealer', 'hold'].includes(v.chapter.stages[run.stage] ?? ''))) props.push(prop('table', 'claim-table', 'Claim table', TABLE, { heading: Math.PI, variant: m.flags.transcript || ep > 0 ? 'card' : 'plain' }));
  if (run && ep === 1) props.push(prop('archive', 'intake-board', 'Intake summaries · dispatch archive', ARCHIVE, { heading: Math.PI }));
  const lyle = run ? who({ s: v.s, run }, 'lyle') : undefined;
  if (run && lyle && lyle.health > 0 || ending === 'bulk_sale') {
    const pushing = !!run && !!lyle && (m.flags.paid || gap(lyle, LYLE) > 1.5);
    const at = pushing && lyle ? { x: lyle.x + Math.sin(lyle.heading) * 1.3, z: lyle.z - Math.cos(lyle.heading) * 1.3 } : CART;
    props.push(prop('cart', 'dealer-cart', "Lyle's cart", at, { heading: pushing && lyle ? lyle.heading - Math.PI / 2 : 0, variant: m.flags.stockOnCart && !ending ? 'loaded' : 'empty' }));
  }

  if (!run) {
    if (completed) {
      const stay = (slot: string, p: Vec2, extra: Partial<RareCastView> = {}) => { const view = cast(v, slot, p, extra); if (view) actors.push(view); };
      if (ending === 'open_returns' || ending === 'left_unresolved') stay('miriam', MIRIAM, { heading: Math.PI });
      if (ending === 'private_settlements') { stay('miriam', MIRIAM, { heading: Math.PI }); stay('otto', P(TABLE.x - .6, TABLE.z + 1), { heading: 0, pose: 'working' }); props.push(prop('table', 'claim-table', 'Claim table', TABLE, { heading: Math.PI, variant: 'card' })); }
    } else { const miriam = cast(v, 'miriam', MIRIAM, { heading: Math.PI }); if (miriam) actors.push(miriam); }
    return { phase: completed ? v.meta.outcomes[ending]?.title ?? v.def.title : v.paused ? 'Paused' : v.chapter.invitation,
      progress: completed ? 1 : (record?.episode ?? 0) / 3, props, actors, targets };
  }
  for (const slot of CAST) { const actor = who({ s: v.s, run }, slot); if (actor) { const view = cast(v, slot, actor); if (view) actors.push(view); } }
  const c = { ...v, run } as unknown as LongCtx, stage = v.chapter.stages[run.stage] ?? '', held = carrying(c);
  const T = (id: string, label: string, p: Vec2, r = 1.1) => targets.push(target(id, label, p, r));
  const front = (p: Vec2, dz = .9): Vec2 => ({ x: p.x, z: p.z + dz });
  if (pressure) {
    const miriam = who(c, 'miriam');
    if (run.flags.threat && miriam) T('calm', 'Put the weapon away', front(FRONT, 0), 1.6);
    return { phase: run.flags.threat ? 'A weapon is out. The shutter is down and everyone has stepped back.' : 'Police on the forecourt. The counter is closed until it is quiet.',
      progress: run.progress, props, actors, targets, pressure: run.flags.threat ? 'Holster, then talk to Miriam.' : 'Lose the pursuit, then come back.' };
  }
  const liftAt = (item: Item, label = `Lift · ${NAME[item]}`) => { if (held) return; const p = placed(m, item); if (p) T(`lift-${item}`, label, where(m, item) === 'shelf' ? front(p, .8) : where(m, item) === 'counter' ? front(p, .95) : p, .9); };
  const person2 = (slot: string) => { const actor = who(c, slot); return actor && actor.health > 0 && gap(actor, slot === 'otto' ? OTTO : slot === 'agnes' ? AGNES : slot === 'courier' ? COURIER : LYLE) < 1.4 ? actor : undefined; };
  const contribute = () => { if (!run.flags.contributed && v.s.player.cash >= CONTRIBUTION && !run.text.plan) T('contribute', `Contribute $${CONTRIBUTION} to the shortfall · optional`, P(-210.9, -504.2), .9); };
  const separation = () => {
    if (run.flags.split || held) return;
    if (run.flags['consent.otto'] && run.flags['consent.agnes']) {
      const p = placed(m, 'cassette'), place = where(m, 'cassette');
      if (p) T('separate', 'Take the tape out of the player', place === 'shelf' ? front(p, .8) : place === 'counter' ? front(p, .95) : place === 'held' ? HELD_FRONT
        : place === 'table' ? front(p, .9) : place === 'cart' ? P(CART.x + 1.2, CART.z + 1) : p, .9);
    }
    else if (person2('otto') && person2('agnes') && (ep === 0 ? run.flags.mark && run.flags.contents && !run.flags['consent.otto'] : run.flags.tapeShown)) T('propose', 'Ask both about separating tape and player', ASK, .9);
  };
  let phase = v.chapter.directions, hint: string | undefined = held ? `Carrying: ${NAME[held]}` : undefined;
  if (ep === 0) {
    if (stage === 'shelve') {
      const next = TROLLEY_ORDER.find(item => where(m, item) === 'trolley');
      if (!held && next) T(`lift-${next}`, `Lift from the trolley · ${NAME[next]}`, front(TROLLEY, 0), 1.6);
      if (held) T('shelve', `Shelve the ${SHORT[held]} at its labelled bay`, front(BAY[held], .8), .9);
      phase = 'Carry the three parcels from the trolley to their labelled shelf bays. Carry by the base.';
    } else if (stage === 'inspect') {
      items(m).filter(item => !run.flags[`inspected.${item}`]).forEach(item => T(`label-${item}`, `Read the label · ${NAME[item]}`, front(BAY[item], .8), .8));
      if (run.flags['inspected.sign'] && !run.flags.labelFixed) T('correct', 'Correct the label: blue, not red', front(BAY.sign, .8), .8);
      phase = 'Read each label against the thing itself. If they disagree, believe the thing.';
    } else {
      const otto = person2('otto'), agnes = person2('agnes');
      if (stage === 'claims') {
        if (otto && !run.flags.mark) T('mark', "Let Otto show you the handle", otto, 1.3);
        if (agnes && !run.flags.contents) T('contents', 'Show Agnes the tape label', agnes, 1.3);
        phase = otto && agnes ? 'Hear each claim on its own. Let them show you, not tell you.' : 'Two people are walking up to the counter.';
      }
      if (agnes && run.flags.contents && !run.flags.listen) T('listen', 'Ask Agnes if you may hear it · optional', agnes, 1.3);
      if (run.flags.mark || run.flags.contents) { if (!run.flags.transcript) T('transcript', 'Read the transcript card · optional', front(TABLE, .3), .8); separation(); }
      if (stage === 'dealer') {
        const dealer = person2('lyle');
        if (dealer && run.flags.dealerHeard) T('refuse-dealer', 'Tell Lyle nothing is sold today', dealer, 1.3);
        phase = 'A man with a cart is looking at the shelf.';
      } else if (stage === 'hold') {
        items(m).forEach(item => { if (['shelf', 'held'].includes(where(m, item))) liftAt(item, where(m, item) === 'held' ? `Lift out of the held bay · ${NAME[item]}` : `Lift · ${NAME[item]}`); });
        if (held) { T('set-held', `Hold the ${SHORT[held]} for claims`, HELD_FRONT, 1.4); T('set-shelf', `Leave the ${SHORT[held]} on the open shelf`, front(BAY[held], .8), .9); }
        if (where(m, 'cassette') === 'held' && !held) T('close-hold', 'Tell Miriam the held bay is done', FRONT, 1.1);
        phase = 'Put whatever still needs claims in the held bay. Whatever stays on the shelf is open stock.';
        hint ??= where(m, 'cassette') === 'held' ? undefined : 'The cassette parcel has two claims. It cannot stay on the open shelf.';
      }
    }
  } else if (ep === 1) {
    contribute();
    if (stage === 'fee') { T('ledger', "Read Miriam's fee ledger", LEDGER, 1); phase = 'Miriam has her ledger open. Read it.'; }
    else if (stage === 'archive') { T('summaries', 'Read the intake summaries', ARCHIVE_READ, 1.6); phase = 'Walk to the dispatch archive approach, west of the hall, and read the intake summaries Miriam arranged.'; }
    else {
      const otto = person2('otto'), agnes = person2('agnes'), onTable = where(m, 'cassette') === 'table' || where(m, 'player') === 'table';
      if (stage === 'demonstrate') {
        if (!onTable) { if (where(m, 'cassette') !== 'carried') liftAt('cassette', where(m, 'cassette') === 'held' ? 'Lift out of the held bay · cassette parcel' : 'Lift · cassette parcel'); phase = 'Bring the cassette parcel to the claim table.'; }
        else {
          if (otto && !run.flags.identity) T('identity', 'Let Otto open the battery door', otto, 1.3);
          if (agnes && !run.flags.tapeShown) T('tape', "Compare Agnes's handwriting with the label", agnes, 1.3);
          phase = 'Let each of them show what they know, on the table, without playing anything.';
        }
        if (held) T('set-table', `Set the ${SHORT[held]} on the claim table`, front(TABLE, .6), 1);
      } else if (stage === 'authorization') { T('slip', 'Read the pickup authorization', FRONT, 1.1); phase = 'Miriam has an envelope for the tool roll.'; }
      else if (stage === 'dispute') { T('sign-story', 'Ask Miriam about the folding sign', FRONT, 1.1); phase = 'Ask about the sign.'; }
      else if (stage === 'offer') phase = 'Lyle is wheeling his cart over.';
      else if (stage === 'plan') {
        const loose = items(m).filter(item => where(m, item) === 'table');
        if (loose.length || held) {
          loose.forEach(item => liftAt(item));
          if (held) { T('set-held', `Put the ${SHORT[held]} back in the held bay`, HELD_FRONT, 1.4); T('set-shelf', `Put the ${SHORT[held]} on the open shelf`, front(BAY[held], .8), .9); }
          phase = 'Put everything back in custody before you settle how it ends.';
        } else {
          T('plan-open', 'Plan an open return counter', P(-213.8, -504.2), .9);
          T('plan-private', 'Plan private settlements', P(-212.5, -504.2), .9);
          T('plan-sale', 'Plan a reduced sale · settled items only', P(-211.2, -504.2), .9);
          phase = 'Decide how the counter ends: open returns, private settlements, or a reduced sale.';
        }
      }
      if (['demonstrate', 'authorization', 'dispute', 'offer', 'plan'].includes(stage)) separation();
    }
  } else {
    const otto = person2('otto'), agnes = person2('agnes'), courier = person2('courier'), dealer = person2('lyle');
    if (stage === 'layout') {
      if (route === 'sale') {
        const next = items(m).find(item => where(m, item) === 'cart');
        if (!held && next) T(`lift-${next}`, `Take the ${SHORT[next]} off Lyle's cart`, P(CART.x + 1.2, CART.z), 1.4);
        if (held) T('set-held', `Hold the ${SHORT[held]} back`, HELD_FRONT, 1.4);
        if (dealer && !held) T('cart-final', "Tell Lyle that's the lot", dealer, 1.2);
        phase = 'Lyle has loaded his cart. Take off anything that is not settled before he pays.';
      } else {
        inCustody(m).filter(item => item !== 'sign' && where(m, item) !== (route === 'open' ? 'counter' : 'shelf')).forEach(item => liftAt(item));
        if (held) T(route === 'open' ? 'set-counter' : 'set-shelf', route === 'open' ? `Set the ${SHORT[held]} on the return counter` : `Set the ${SHORT[held]} in its numbered place`,
          route === 'open' ? front(ON_COUNTER[held], .95) : front(BAY[held], .8), .9);
        phase = route === 'open' ? 'Set the return counter out where everybody can see it. The disputed sign stays held.' : 'Set out the numbered appointment shelf. The disputed sign stays held.';
      }
    } else if (stage === 'transfers') {
      separation();
      const ready = !!run.flags['consent.otto'] && !!run.flags['consent.agnes'];
      inCustody(m).filter(item => OWNER[item] || item === 'cassette' && !ready).forEach(item => { if (where(m, item) !== 'carried') liftAt(item); });
      if (route === 'private' && !held) {
        if (otto && !run.flags['accept.otto'] && (owed(m).includes('player') || !run.flags.split)) T('accept-otto', 'Settle with Otto · his parts paid from the event fund', otto, 1.3);
        if (agnes && !run.flags['accept.agnes'] && (owed(m).includes('tape') || !run.flags.split)) T('accept-agnes', 'Settle with Agnes · the tape, no copies kept', agnes, 1.3);
      }
      if (held) {
        for (const [slot, actor] of [['otto', otto], ['agnes', agnes], ['courier', courier]] as const) if (actor) T(`give-${slot}`, `Hand the ${SHORT[held]} to ${first(slot)}`, actor, 1.3);
        if (route === 'open') T('set-counter', `Put the ${SHORT[held]} back on the counter`, front(ON_COUNTER[held], .95), .9);
        else if (route === 'private') T('set-shelf', `Put the ${SHORT[held]} back in its place`, front(BAY[held], .8), .9);
        else T('set-cart', `Put the ${SHORT[held]} on Lyle's cart · sells it`, P(CART.x + 1.2, CART.z), 1.4);
        T('set-held', `Hold the ${SHORT[held]}`, HELD_FRONT, 1.4);
      } else T('done-transfers', "Tell Miriam that's every handover", FRONT, 1.1);
      phase = route === 'private' ? 'Settle with each person, then hand each thing to the person it belongs to.' : 'Hand each thing to the person it belongs to. The bell does not decide ownership.';
      hint ??= run.flags.split ? undefined : 'The tape is still inside the player. It needs both claimants’ consent to come out.';
    } else if (stage === 'premium') {
      if (dealer) {
        T('premium-take', "Take Lyle's premium · sell the disputed sign", P(dealer.x - 1.3, dealer.z), 1);
        T('premium-refuse', 'Refuse · the sign stays held', P(dealer.x, dealer.z + 1.3), 1);
        if (route === 'open') T('premium-joint', 'Refuse · release the sign jointly', P(dealer.x + 1.3, dealer.z), 1);
      }
      phase = 'Lyle has one more offer, for the sign nobody agrees about.';
      hint = 'Neither the painter nor the man who gave it away has agreed to a sale.';
    } else if (stage === 'close') {
      if (!run.flags.shelfKept && !run.flags.shelfDown) {
        T('shelf-keep', 'Leave the small intake shelf standing', P(-213.6, -504.2), .9);
        T('shelf-down', 'Take the intake shelf down', P(-211.6, -504.2), .9);
        phase = 'Miriam wants one small intake shelf left standing.';
      } else if (route === 'sale' && !run.flags.paid) { if (dealer) T('pay', 'Let Lyle pay for what is on his cart', dealer, 1.3); phase = 'Lyle is ready to pay for exactly what is on his cart.'; }
      else { T('bell', 'Ring the bell', BELL, 1); phase = 'Ring the bell. It marks the end; it decides nothing.'; }
    }
  }
  return { phase, progress: run.progress, props, actors, targets, pressure: hint };
}

registerLong(ID, {
  setup, step, use, scene, policy, warning, withdraw,
  cast: () => CAST,
});
