import { registerLong, type LongPolicy, type LongScene, type LongViewCtx } from './registry';
import {
  cast, chapterEnd, conclude, dead, decide, face, fate, gap, goto, note, notice, person, prop, rarePlayer, say, stageName,
  target, walk, who, type LongCtx,
} from './kit';
import type { RareCastView, RarePropView, RareTarget } from '../../rare-types';
import type { NpcState, Vec2 } from '../types';

/**
 * LE12 — The Jackpot Nobody Wanted. Mavis Dorr's three-lane token table in the south end of Lantern Court gives account
 * cards out of her collection book as prizes. Mara plays two rounds as a player, finds out the house owes money too, then
 * takes the house for the one scheduled third round and has to honour whatever she offered.
 * Facts: tok (the arrangement on the board now), r1, r2, r3 (committed arrangements), res1, res2 (won|lost), q3 (the
 * participant's reply), hold.<c1|c2|c3> (house|held|mara|claudia|felix|void|settled), custody1 (decline|hold|take),
 * stake (c2|c3), prize2 (accept|decline), plan (void|fair|sale), auth (c2|c3|none), pub.<claudia|felix> (named|masked),
 * settle.<claudia|felix>, play.<claudia|felix> (yes|no), offer (c1|c2|c3), cand, participant (claudia|felix|none),
 * response (accept|reject|refuse), offerStatus (uncommitted|committed|not_awarded|declined|owed|honored|reneged|remedied),
 * carry (lamp|stub), settled (void|fair|sale), chair (sat|given|empty), codaVariant, work, worker;
 * flags tableSet, trays, rules, demo, cardSeen, claudiaIn, toBench, atBench, inspected, mounted, asked, read.<c1|c2|c3>,
 * watched, accountSaid, refused.c1, asked.<claudia|felix>, house, breakAsked, breach, remedy, creditBooked, cardsRead,
 * stubs, edge, chairOut (Felix pulled it out), chairReady (nobody could), away.<slot>, threat; values workT, nellT,
 * path.<slot>.<route>. pub.<slot> is unasked when somebody could not be asked: their name stays off the board too.
 */
const ID = 'LE12';
const N = 0, S = Math.PI, E = Math.PI / 2, W = -Math.PI / 2;
type Memory = { text: Record<string, string>; flags: Record<string, boolean>; values: Record<string, number> };
type Claim = 'c1' | 'c2' | 'c3';
type Plan = 'void' | 'fair' | 'sale';
type Pose = Vec2 & { h: number };
const P = (x: number, z: number): Vec2 => ({ x, z });

const CAST = ['mavis', 'claudia', 'felix', 'winner'] as const;
const CLAIMS: readonly Claim[] = ['c1', 'c2', 'c3'];
const DEBTOR: Record<Claim, 'claudia' | 'felix'> = { c1: 'claudia', c2: 'felix', c3: 'claudia' };
const AMOUNT: Record<Claim, number> = { c1: 120, c2: 60, c3: 40 };
const WHAT: Record<Claim, string> = { c1: "Claudia Rane's $120", c2: "Felix Hume's $60", c3: 'the $40 fee charged twice to Claudia Rane' };
/** A card as the person it names would hear it described: only Claudia ever holds C1 or C3, only Felix C2. */
const OWN: Record<Claim, string> = { c1: 'her own $120 account', c2: 'his own $60 account', c3: 'the $40 fee charged to her twice' };
/** The same cards as the court hears them when the person named asked to stay off the board. */
const WHAT_MASKED: Record<Claim, string> = { c1: 'a $120 account, name kept off the board', c2: 'a $60 account, name kept off the board', c3: 'a $40 fee charged twice, name kept off the board' };
const CREDIT = 70;
const KEY: Record<Plan, string> = { void: 'void_house_claims', fair: 'fair_settlement', sale: 'take_the_book' };
const TOTAL: Record<Plan, number> = { void: 300, fair: 400, sale: 480 };
const PLAN_NAME: Record<Plan, string> = { void: 'an open correction of the house claims', fair: 'settlement one account at a time', sale: 'sale of the collection book' };
const FIRST: Record<string, string> = { mavis: 'Mavis', claudia: 'Claudia', felix: 'Felix', winner: 'Nell', mara: 'Mara' };
const FULL: Record<string, string> = { mavis: 'Mavis Dorr', claudia: 'Claudia Rane', felix: 'Felix Hume', winner: 'Nell Avery' };
/** The house's tokens for rounds one and two, lanes A, B and C. Authored, so a reload never redraws them. */
const HOUSE_TOKENS = ['231', '132'] as const;
const WHERE: Record<string, string> = {
  house: 'in the house book', held: 'held on the board', mara: "in Mara's custody", claudia: 'back with Claudia Rane',
  felix: 'back with Felix Hume', void: 'struck out', settled: 'settled',
};

// ── Lantern Court, south end ─────────────────────────────────────────────────
// Between the two shoppers' loops, clear of the stall counters and well back from the supper queue at the north end.
const TABLE: Pose = { x: 520, z: -687, h: N };
const HOUSE = P(520, -688.45), PLAYER = P(520, -685.5);
const BOARD: Pose = { x: 520, z: -691.2, h: S }, POST = P(522.6, -688.6);
const ASIDE = P(517.5, -689.2);
/** Where Nell's game left the table: jammed against the east stall counters, across the shoppers' way. */
const OLD: Pose = { x: 533.4, z: -690, h: N }, MAVIS_OLD = P(533.4, -691.45), NELL_OLD = P(532.9, -688.75), FELIX_OLD = P(530.6, -688.4);
const CHAIR_IN: Pose = { x: 517.55, z: -687, h: E }, CHAIR_OUT: Pose = { x: 520, z: -688.95, h: S };
const FELIX_WATCH = P(517.1, -684.9), DEMO = P(519.4, -685.5);
/** Nell's way home: out through the east passage between the stalls and north up the sidewalk to the road. */
const NELL_OUT = [P(531, -688.6), P(549, -688.2), P(549.5, -650)] as const;
const CLAUDIA_TABLE = P(522.9, -684.9), CLAUDIA_IN = P(533.5, -706), MOUTH = P(533.4, -695.4), EDGE = P(521.4, -685.8);
const BENCH: Pose = { x: 535.75, z: -699, h: W }, CLAUDIA_BENCH = P(535.2, -699), LAMP_BENCH = P(535.75, -698.6);
/** On the table's house edge: the book at lane A, the prize tray at lane B. */
const BOOK = P(518.8, -687.47), TRAY = P(520, -687.47), OLD_BOOK = P(532.2, -690.47);
/** Against the rowhouse wall at the end of the court, where the table and board stand when nobody runs a game. */
const WALL_TABLE: Pose = { x: 516.4, z: -696.6, h: S }, WALL_BOARD: Pose = { x: 521.4, z: -696.6, h: S };
/** Swap and commit marks along whichever side Mara is playing from. */
const SWAP_AB = (house: boolean): Vec2 => P(519.4, house ? -688.1 : -685.9);
const SWAP_BC = (house: boolean): Vec2 => P(520.6, house ? -688.1 : -685.9);
const COMMIT = (house: boolean): Vec2 => P(522.15, house ? -688 : -686);
const CARD_AT: Record<Claim, Vec2> = { c1: P(519.35, -690.45), c2: P(520, -690.45), c3: P(520.65, -690.45) };
const PLACARD: Pose = { x: 522.9, z: -690.7, h: S };
// ── Blue Hour Arcade, east forecourt ─────────────────────────────────────────
// East of the forecourt's walking loop and well clear of the Night Audit lockers along the road.
const ARCADE = P(460.2, -513.4), FELIX_ARC = P(463.4, -513.4);
const LEDGE: Pose = { x: 461.7, z: -513.4, h: W };
const LEDGE_CARD: Record<Claim, Vec2> = { c1: P(460.95, -514.3), c2: P(460.95, -513.4), c3: P(460.95, -512.5) };
const REPAIR: Pose = { x: 466.2, z: -516.8, h: S }, MACHINE: Pose = { x: 464.6, z: -517.7, h: S }, CLAUDIA_ARC = P(466.2, -515.6);

// ── Tokens ──────────────────────────────────────────────────────────────────
const valid = (s: string | undefined): s is string => !!s && /^[123]{3}$/.test(s) && new Set(s).size === 3;
const lanesWon = (mine: string, theirs: string): number => [0, 1, 2].filter(i => +mine[i] > +theirs[i]).length;
/** The reply that takes two lanes against any face-up board: one more than its 1 and its 2, the 1 against its 3. */
const reply = (shown: string): string => [...shown].map(d => d === '3' ? '1' : String(+d + 1)).join('');
const swapped = (s: string, i: number): string => { const a = [...s]; [a[i], a[i + 1]] = [a[i + 1], a[i]]; return a.join(''); };
const spell = (s: string): string => `A ${s[0]} · B ${s[1]} · C ${s[2]}`;
const tokens = (m: Memory): string => valid(m.text.tok) ? m.text.tok : '123';

// ── Memory helpers ──────────────────────────────────────────────────────────
const holder = (m: Memory, k: Claim): string => m.text[`hold.${k}`] ?? 'house';
const plan = (m: Memory): Plan | '' => (m.text.plan ?? '') as Plan | '';
const status = (m: Memory): string => m.text.offerStatus ?? 'uncommitted';
const offer = (m: Memory): Claim | '' => (CLAIMS.includes(m.text.offer as Claim) ? m.text.offer : '') as Claim | '';
const masked = (m: Memory, slot: string): boolean => m.text[`pub.${slot}`] === 'masked' || m.text[`pub.${slot}`] === 'unasked';
/** A card as it is said aloud or captioned in front of the court. */
const publicly = (m: Memory, k: Claim): string => masked(m, DEBTOR[k]) ? WHAT_MASKED[k] : WHAT[k];
/** Cue for a line that names a card's debtor: its masked take when they refused publicity. */
const named = (m: Memory, k: Claim, cue: string): string => masked(m, DEBTOR[k]) && k !== 'c2' ? `${cue}.masked` : cue;
/** Rights Mara may put up as the house: what Mavis wrote down for her, and whatever Mara holds herself. */
function prizes(m: Memory): Claim[] {
  return CLAIMS.filter(k => holder(m, k) === 'mara' || m.text.auth === k && holder(m, k) === 'house');
}
/** What Mavis writes down in chapter two: the card that was on the table in round two if she still holds it, else the other small one. */
function authority(m: Memory): Claim | 'none' {
  const staked = m.text.stake as Claim | undefined;
  if (staked && holder(m, staked) === 'house') return staked;
  return (['c2', 'c3'] as const).find(k => holder(m, k) === 'house') ?? 'none';
}
/** Claims still written in a book somebody holds. The book is thinner as names leave it. */
const inBook = (m: Memory): Claim[] => CLAIMS.filter(k => ['house', 'held', 'mara'].includes(holder(m, k)));
const list = (names: readonly string[]): string => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
function present(c: LongCtx, slot: string): boolean {
  const a = who(c, slot);
  return !!a && a.health > 0 && fate(c, slot) !== 'hurt' && !c.run.flags[`away.${slot}`];
}

// ── People ──────────────────────────────────────────────────────────────────
function stand(c: LongCtx, slot: string, p: Vec2, look: Vec2, dt: number, pace = 1.4): boolean {
  const a = who(c, slot);
  if (!a || a.health <= 0) return false;
  if (gap(a, p) <= .55) { a.moving = false; face(a, look); return true; }
  if (walk(c, a, p, dt, pace, .4)) { face(a, look); return true; }
  return false;
}
/** Walks an authored route; the leg reached is a saved fact, so a reload carries on from the same corner. */
function follow(c: LongCtx, slot: string, route: string, path: readonly Vec2[], look: Vec2, dt: number, pace = 1.5): boolean {
  const m = c.run, key = `path.${slot}.${route}`, a = who(c, slot);
  if (!a || a.health <= 0) return false;
  const i = Math.min(m.values[key] ?? 0, path.length - 1);
  if (i === path.length - 1) return stand(c, slot, path[i], look, dt, pace);
  if (walk(c, a, path[i], dt, pace, .5)) m.values[key] = i + 1;
  return false;
}
/** Moves somebody where the story needs them while the player is nowhere near either place. */
function relocate(c: LongCtx, slot: string, to: Vec2, heading: number): boolean {
  const a = who(c, slot), me = rarePlayer(c.s);
  if (!a || a.health <= 0) return false;
  if (gap(a, to) < 6) return true;
  if (gap(a, me) < 45 || gap(to, me) < 45) return false;
  Object.assign(a, { x: to.x, z: to.z, heading, mode: 'waiting', moving: false, path: [], pathIndex: 0, previous: { x: to.x, z: to.z, heading } });
  return true;
}
/** Somebody who has had their part walks off by an authored route; at its end and out of sight they are gone for the evening. */
function retire(c: LongCtx, slot: string, route: readonly Vec2[], dt: number): void {
  const a = who(c, slot), m = c.run, end = route[route.length - 1];
  if (!a || m.flags[`away.${slot}`]) return;
  if (a.health > 0) follow(c, slot, 'out', route, P(end.x, end.z + 10), dt, 1.4);
  if (gap(a, rarePlayer(c.s)) > 40 && gap(a, end) < 3) {
    c.s.peds = c.s.peds.filter(p => p !== a); m.actors = m.actors.filter(id => id !== a.id); m.flags[`away.${slot}`] = true;
  }
}
function scatter(c: LongCtx, dt: number): void {
  for (const slot of CAST) {
    const a = who(c, slot);
    if (!a || a.health <= 0) continue;
    const away = gap(a, c.s.player) || 1;
    walk(c, a, P(a.x + (a.x - c.s.player.x) / away * 5, a.z + (a.z - c.s.player.z) / away * 5), dt, 2.4, .7);
  }
}
function busy(m: Memory, id?: string): boolean { return id ? m.text.work === id : !!m.text.work; }
function begin(c: LongCtx, id: string, slot: string): void { c.run.text.work = id; c.run.text.worker = slot; c.run.values.workT = 0; }
/** Timed handwork at a spot. The clock is a saved fact, so a reload carries on rather than starting over. */
function labour(c: LongCtx, spot: Vec2, look: Vec2, seconds: number, dt: number): boolean {
  const m = c.run, slot = m.text.worker ?? 'mavis', actor = who(c, slot);
  if (!actor || actor.health <= 0) return false;
  if (!stand(c, slot, spot, look, dt)) return false;
  m.values.workT = Math.round(((m.values.workT ?? 0) + dt) * 1000) / 1000;
  if (m.values.workT < seconds) return false;
  delete m.text.work; delete m.text.worker; delete m.values.workT;
  return true;
}

// ── Setup ────────────────────────────────────────────────────────────────────
function setup(c: LongCtx, fresh: boolean): boolean {
  const m = c.run, ep = m.episode, stage = stageName(c), tag = `rare-${ID.toLowerCase()}-`;
  if (fresh) {
    for (const k of Object.keys(m.values)) if (/^(workT$|nellT$|path\.)/.test(k)) delete m.values[k];
    for (const k of Object.keys(m.flags)) if (/^(away\.)|^(breakAsked)$/.test(k)) delete m.flags[k];
    delete m.text.work; delete m.text.worker; delete m.text.carry; delete m.text.cand;
    c.s.peds = c.s.peds.filter(p => !p.id.startsWith(tag));
    m.actors = m.actors.filter(id => !id.startsWith(tag));
    m.text.tok = '123';
    if (ep === 0) for (const k of CLAIMS) m.text[`hold.${k}`] = 'house';
    if (ep === 2) m.text.offerStatus = 'uncommitted';
  }
  const at = (slot: string, p: Vec2, h: number): NpcState | undefined => dead(c, slot) || m.flags[`away.${slot}`] ? undefined : person(c, slot, p, h);
  if (ep === 0) {
    at('mavis', m.flags.tableSet ? HOUSE : MAVIS_OLD, S);
    at('felix', m.flags.tableSet ? FELIX_WATCH : FELIX_OLD, E);
    at('winner', NELL_OLD, N);
    if (m.flags.claudiaIn) at('claudia', m.flags.toBench && !m.flags.mounted ? CLAUDIA_BENCH : CLAUDIA_TABLE, W);
    if (fresh) note(c, "Mavis Dorr's token table gives account cards out of her collection book as prizes. Nobody stakes money; a prize is offered, and taking it is a separate yes.");
  } else if (ep === 1) {
    const atCourt = stage !== 'accounts' && stage !== 'walk';
    at('mavis', HOUSE, S);
    at('felix', atCourt ? FELIX_WATCH : FELIX_ARC, atCourt ? E : W);
    at('claudia', atCourt ? CLAUDIA_TABLE : CLAUDIA_ARC, atCourt ? W : N);
    if (atCourt) m.origin = { x: PLAYER.x, z: PLAYER.z };
    if (fresh) note(c, `Three cards in Mavis's book: Claudia Rane's $120, Felix Hume's $90 with $30 paid, and a $40 fee. Card C1 is ${WHERE[holder(m, 'c1')]}.`);
  } else {
    at('mavis', m.flags.house ? ASIDE : HOUSE, S);
    at('felix', FELIX_WATCH, E);
    at('claudia', CLAUDIA_TABLE, W);
    if (fresh) note(c, `The final table. Agreed: ${plan(m) ? PLAN_NAME[plan(m) as Plan] : 'nothing yet'}. ${m.text.auth && m.text.auth !== 'none' ? `Mavis authorized card ${m.text.auth.toUpperCase()} for the house round.` : 'Mavis authorized no card of hers for the house round.'}`);
  }
  return true;
}

// ── Running ──────────────────────────────────────────────────────────────────
function harmGate(c: LongCtx): boolean {
  const m = c.run, killed = CAST.filter(slot => dead(c, slot));
  if (!killed.length) return false;
  say(c, 'le12.end.claims_held');
  const names = killed.map(slot => FULL[slot]);
  conclude(c, 'claims_held', 0, `${list(names)} ${names.length > 1 ? 'were' : 'was'} killed during chapter ${m.episode + 1}. The table closed. ${claimsLine(m)} ${owedLine(m)}Nobody inherits anything.`.replace(/\s+/g, ' ').trim());
  return true;
}
function step(c: LongCtx, _input: unknown, dt: number): void {
  if (harmGate(c)) return;
  if (c.s.rare.active !== c.run) return;
  const m = c.run;
  if (m.flags.threat) { scatter(c, dt); return; }
  // Police on the street: everybody stays put until it has passed.
  if (c.s.wanted.phase !== 'clear') return;
  if (m.episode === 0) stepOne(c, dt); else if (m.episode === 1) stepTwo(c, dt); else stepThree(c, dt);
}

// ── Chapter 1: put a name to the prize ──────────────────────────────────────
function stepOne(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), me = rarePlayer(c.s);
  // Nell, tonight's winner, goes home once Mara has sat in.
  m.values.nellT = Math.min(60, (m.values.nellT ?? 0) + dt);
  if (m.values.nellT > 5) retire(c, 'winner', NELL_OUT, dt);
  else stand(c, 'winner', NELL_OLD, OLD, dt);
  if (busy(m, 'demo')) {
    if (labour(c, DEMO, TABLE, 3, dt)) {
      m.flags.demo = true; say(c, 'le12.v1.demo');
      m.text.tok = '123'; goto(c, 'round', 'le12.v1.house');
    }
  } else if (m.flags.tableSet) stand(c, 'felix', FELIX_WATCH, TABLE, dt);
  else stand(c, 'felix', FELIX_OLD, OLD, dt);
  stand(c, 'mavis', m.flags.tableSet ? HOUSE : MAVIS_OLD, m.flags.tableSet ? TABLE : OLD, dt);
  if (!m.flags.claudiaIn) return;
  // Claudia comes up the alley from the road with the lamp, talks at the bench, then waits at the end of the table.
  if (!m.flags.payoutSaid) {
    if (follow(c, 'claudia', 'in', [CLAUDIA_IN, MOUTH, CLAUDIA_TABLE], TABLE, dt)) { m.flags.payoutSaid = true; say(c, 'le12.v1.payout'); goto(c, 'lamp'); }
    return;
  }
  if (m.flags.toBench && !m.flags.mounted) {
    if (follow(c, 'claudia', 'bench', [MOUTH, CLAUDIA_BENCH], P(BENCH.x - 2, BENCH.z), dt) && !m.flags.atBench && gap(me, CLAUDIA_BENCH) < 3.4) {
      m.flags.atBench = true; say(c, 'le12.v1.bench');
      note(c, 'Claudia Rane repaired the table\'s signal lamp: $70, quoted and agreed with Mavis, unpaid for a week. Her $120 debt to the house is a separate account.');
    }
    return;
  }
  if (m.flags.mounted) follow(c, 'claudia', 'back', [MOUTH, CLAUDIA_TABLE], TABLE, dt);
  else if (stage !== 'lamp' || !m.flags.toBench) stand(c, 'claudia', CLAUDIA_TABLE, TABLE, dt);
}
function useOne(c: LongCtx, id: string, stage: string): void {
  const m = c.run;
  if (stage === 'set') {
    if (id === 'set-table' && !m.flags.tableSet) { m.flags.tableSet = true; say(c, 'le12.v1.set'); return; }
    if (id === 'set-trays' && m.flags.tableSet && !m.flags.trays) { m.flags.trays = true; goto(c, 'rules', 'le12.v1.trays'); }
    return;
  }
  if (stage === 'rules') {
    if (id === 'rules' && !m.flags.rules) { m.flags.rules = true; say(c, 'le12.v1.rules'); if (present(c, 'felix')) begin(c, 'demo', 'felix'); else { m.text.tok = '123'; goto(c, 'round', 'le12.v1.house'); } }
    return;
  }
  if (stage === 'round') { useRound(c, id, 1); return; }
  if (stage === 'card') {
    if (id === 'card' && !m.flags.cardSeen) {
      m.flags.cardSeen = true; say(c, m.text.res1 === 'won' ? 'le12.v1.card' : 'le12.v1.card-lost');
      if (!dead(c, 'claudia')) { m.flags.claudiaIn = true; person(c, 'claudia', CLAUDIA_IN, N); m.values['path.claudia.in'] = 0; say(c, 'le12.v1.claudia-in'); }
      else goto(c, 'lamp');
    }
    return;
  }
  if (stage === 'lamp') {
    if (id === 'bench' && !m.flags.toBench) { m.flags.toBench = true; m.values['path.claudia.bench'] = 0; return; }
    if (id === 'inspect' && m.flags.atBench && !m.flags.inspected) { m.flags.inspected = true; say(c, 'le12.v1.inspect'); return; }
    if (id === 'carry-lamp' && m.flags.inspected && !m.text.carry && !m.flags.mounted) { m.text.carry = 'lamp'; return; }
    if (id === 'mount' && m.text.carry === 'lamp') {
      delete m.text.carry; m.flags.mounted = true; m.values['path.claudia.back'] = 0; say(c, 'le12.v1.mount');
      return;
    }
    if (id === 'ask' && m.flags.mounted && !m.flags.asked) {
      m.flags.asked = true; say(c, 'le12.v1.credit');
      note(c, "Mavis owes Claudia $70 for the lamp, and it is not in the book. The book only lists what people owe the house.");
      if (m.text.res1 === 'won') goto(c, 'custody');
      else { m.text.offer1 = 'not_awarded'; goto(c, 'close', 'le12.v1.close'); }
    }
    return;
  }
  if (stage === 'custody') {
    const choice = id === 'custody-decline' ? 'decline' : id === 'custody-hold' ? 'hold' : id === 'custody-take' ? 'take' : '';
    if (!choice || m.text.custody1) return;
    if (!decide(c, 'custody1', () => { m.text.custody1 = choice; m.text['hold.c1'] = choice === 'decline' ? 'house' : choice === 'hold' ? 'held' : 'mara'; })) return;
    say(c, `le12.v1.${choice}`);
    note(c, choice === 'take' ? "Mara took temporary custody of Claudia Rane's $120 card and asked for nothing." : choice === 'hold' ? "Claudia Rane's $120 card is held on the board: nobody collects it, nobody owns it, until the accounts are talked through." : "Mara left Claudia Rane's $120 card in Mavis's book.");
    goto(c, 'close', 'le12.v1.close');
    return;
  }
  if (stage === 'close' && id === 'leave') chapterEnd(c, summaryOne(m));
}

// ── The rounds ───────────────────────────────────────────────────────────────
function useRound(c: LongCtx, id: string, n: 1 | 2): void {
  const m = c.run;
  if (id === 'swap-ab') { m.text.tok = swapped(tokens(m), 0); return; }
  if (id === 'swap-bc') { m.text.tok = swapped(tokens(m), 1); return; }
  if (id !== 'commit' || m.text[`res${n}`]) return;
  const mine = tokens(m), house = HOUSE_TOKENS[n - 1], won = lanesWon(mine, house) >= 2;
  if (!decide(c, `round${n}`, () => { m.text[`r${n}`] = mine; m.text[`res${n}`] = won ? 'won' : 'lost'; })) return;
  const lanes = lanesWon(mine, house), lost = lanesWon(house, mine);
  notice(c, `Round ${n === 1 ? 'one' : 'two'} · house ${spell(house)}, Mara ${spell(mine)}. Mara takes ${lanes} lane${lanes === 1 ? '' : 's'}, the house ${lost}. ${won ? 'Mara wins the round.' : 'The house keeps the prize.'}`);
  if (n === 1) { say(c, won ? 'le12.v1.round.won' : 'le12.v1.round.lost'); goto(c, 'card'); return; }
  say(c, won ? 'le12.v2.round.won' : 'le12.v2.round.lost');
  if (won) goto(c, 'prize');
  else { m.text.prize2 = 'not_awarded'; goto(c, 'arrange'); }
}

// ── Chapter 2: the house has an account ─────────────────────────────────────
function stepTwo(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), me = rarePlayer(c.s);
  stand(c, 'mavis', HOUSE, TABLE, dt);
  if (stage === 'accounts') {
    stand(c, 'felix', FELIX_ARC, LEDGE, dt);
    stand(c, 'claudia', CLAUDIA_ARC, REPAIR, dt);
    return;
  }
  // They make their own way back to the court; out of sight they are simply there.
  for (const [slot, spot] of [['felix', FELIX_WATCH], ['claudia', CLAUDIA_TABLE]] as const) {
    const a = who(c, slot);
    if (!a || a.health <= 0) continue;
    if (gap(a, spot) > 30 && !relocate(c, slot, spot, slot === 'felix' ? E : W)) {
      // Already at the table before them: they come in by the nearest way into the court the player isn't standing at.
      if (gap(me, spot) < 45 && gap(a, me) > 45) {
        const door = [P(506, -651), P(546, -688), P(533.5, -706)].filter(p => gap(p, me) > 22).sort((p, q) => gap(p, spot) - gap(q, spot))[0];
        if (door) Object.assign(a, { x: door.x, z: door.z, mode: 'waiting', moving: false, path: [], pathIndex: 0, previous: { x: door.x, z: door.z, heading: a.heading } });
      }
      if (gap(a, me) <= 45) stand(c, slot, spot, TABLE, dt, 1.6);
      continue;
    }
    stand(c, slot, spot, TABLE, dt, 1.6);
  }
  if (stage === 'walk' && !c.s.player.vehicleId && gap(me, PLAYER) < 3.5) goto(c, 'stake');
}
function useTwo(c: LongCtx, id: string, stage: string): void {
  const m = c.run;
  if (stage === 'accounts') {
    if (id.startsWith('card-')) {
      const k = id.slice(5) as Claim;
      if (!CLAIMS.includes(k) || m.flags[`read.${k}`]) return;
      m.flags[`read.${k}`] = true; say(c, `le12.v2.${k}`);
    } else if (id === 'work' && !m.flags.watched) { m.flags.watched = true; say(c, 'le12.v2.work'); }
    else return;
    if (CLAIMS.every(k => m.flags[`read.${k}`]) && m.flags.watched && !m.flags.accountSaid) {
      m.flags.accountSaid = true; say(c, 'le12.v2.account');
      note(c, `Three accounts, not one: Claudia owes $120 and is owed $${CREDIT}; Felix owes $60 after $30 paid; the $40 fee is the same parts order charged twice.`);
      m.origin = { x: PLAYER.x, z: PLAYER.z };
      goto(c, 'walk', 'le12.v2.walk');
    }
    return;
  }
  if (stage === 'stake') {
    if (id === 'stake-c1' && holder(m, 'c1') === 'house' && !m.flags['refused.c1']) { m.flags['refused.c1'] = true; say(c, 'le12.v2.refuse'); return; }
    if (id !== 'stake-c2' && id !== 'stake-c3') return;
    const k = id.slice(6) as Claim;
    if (holder(m, k) !== 'house' || !decide(c, 'stake', () => { m.text.stake = k; })) return;
    say(c, `le12.v2.stake-${k}`);
    m.text.tok = '123'; goto(c, 'round', 'le12.v2.house');
    return;
  }
  if (stage === 'round') { useRound(c, id, 2); return; }
  if (stage === 'prize') {
    const k = m.text.stake as Claim;
    if (id === 'prize-accept' && !m.text.prize2) {
      if (!decide(c, 'prize2', () => { m.text.prize2 = 'accept'; m.text[`hold.${k}`] = 'mara'; })) return;
      say(c, 'le12.v2.accept-prize'); note(c, `Mara won card ${k.toUpperCase()}, ${WHAT[k]}, and took custody of it. Winning it collected nothing.`);
      goto(c, 'arrange');
    } else if (id === 'prize-decline' && !m.text.prize2) {
      if (!decide(c, 'prize2', () => { m.text.prize2 = 'decline'; })) return;
      say(c, 'le12.v2.decline-prize'); note(c, `Mara won card ${k.toUpperCase()} and declined it. It stays in Mavis's book; nobody owes anybody for the win.`);
      goto(c, 'arrange');
    }
    return;
  }
  if (stage === 'arrange') {
    if (id.startsWith('plan-') && !plan(m)) {
      const p = id.slice(5) as Plan;
      if (!(p in KEY)) return;
      if (!decide(c, 'plan', () => { m.text.plan = p; m.text.auth = authority(m); })) return;
      say(c, `le12.v2.plan-${p}`); say(c, 'le12.v2.authority');
      const auth = m.text.auth as Claim | 'none';
      notice(c, auth === 'none' ? 'Mavis writes it down: no card of hers goes on the house round. Mara can only offer what she holds herself.'
        : `Mavis writes it down: for the house round Mara may offer card ${auth.toUpperCase()}, ${WHAT[auth]}. Nothing else of hers.`);
      note(c, `The final table is set for ${PLAN_NAME[p]}. ${auth === 'none' ? 'Mavis authorized none of her cards for the house round.' : `Mavis authorized card ${auth.toUpperCase()} for the house round.`}`);
      return;
    }
    const p = plan(m);
    if (!p) return;
    if (id === 'ask-claudia' && !m.flags['asked.claudia'] && present(c, 'claudia')) {
      if (!decide(c, 'consent.claudia', () => {
        m.flags['asked.claudia'] = true;
        m.text['pub.claudia'] = p === 'void' ? 'named' : 'masked';
        m.text['settle.claudia'] = p === 'sale' ? 'no' : 'yes';
        m.text['play.claudia'] = p === 'sale' ? 'no' : 'yes';
      })) return;
      say(c, `le12.v2.claudia-${p}`);
      return;
    }
    if (id === 'ask-felix' && !m.flags['asked.felix'] && present(c, 'felix')) {
      if (!decide(c, 'consent.felix', () => {
        m.flags['asked.felix'] = true;
        m.text['pub.felix'] = 'named'; m.text['settle.felix'] = 'yes'; m.text['play.felix'] = 'yes';
      })) return;
      say(c, 'le12.v2.felix-consent'); say(c, 'le12.v2.announce');
      return;
    }
    if (id === 'promise' && consentsDone(c)) {
      for (const slot of ['claudia', 'felix'] as const) if (!m.flags[`asked.${slot}`]) {
        // Somebody who couldn't be asked hasn't agreed to anything.
        m.text[`pub.${slot}`] = 'unasked'; m.text[`settle.${slot}`] = 'no'; m.text[`play.${slot}`] = 'no';
      }
      say(c, 'le12.v2.promise');
      chapterEnd(c, summaryTwo(m));
    }
  }
}
const consentsDone = (c: LongCtx): boolean => (['claudia', 'felix'] as const).every(slot => c.run.flags[`asked.${slot}`] || !present(c, slot));

// ── Chapter 3: the collector's chair ────────────────────────────────────────
function stepThree(c: LongCtx, dt: number): void {
  const m = c.run, stage = stageName(c), k = offer(m);
  const busyWith = m.text.worker ?? '';
  if (busyWith !== 'mavis') stand(c, 'mavis', m.flags.house ? ASIDE : HOUSE, TABLE, dt);
  if (stage === 'play') { stepPlay(c, dt); return; }
  if (busyWith !== 'felix') stand(c, 'felix', stage === 'chair' && m.flags.chairOut ? P(518.9, -689.4) : FELIX_WATCH, TABLE, dt);
  if (busyWith !== 'claudia') stand(c, 'claudia', CLAUDIA_TABLE, TABLE, dt);
  if (stage === 'handover' || stage === 'settle') {
    // Whoever won stays at the table across from the house until it is settled between them.
    const p = m.text.participant;
    if (p && p !== 'none' && k) stand(c, p, PLAYER, TABLE, dt);
  }
  if (stage !== 'chair') return;
  if (!m.flags.stubs) {
    m.flags.stubs = true;
    notice(c, `The resolved cards come off the board and the stubs go where they belong: ${CLAIMS.map(x => `${x.toUpperCase()} ${WHERE[holder(m, x)]}`).join('; ')}.`);
  }
  if (!m.flags.edge && !busy(m) && willing(c)) begin(c, 'edge', 'claudia');
  if (busy(m, 'edge')) { if (labour(c, EDGE, TABLE, 3.5, dt)) { m.flags.edge = true; say(c, 'le12.v3.edge'); } return; }
  if (!m.flags.chairOut && !busy(m) && present(c, 'felix')) begin(c, 'chair', 'felix');
  // Felix takes the chair from its open west side, clear of Mavis standing aside.
  if (busy(m, 'chair')) { if (labour(c, P(516.75, -687.3), CHAIR_IN, 1.5, dt)) { m.flags.chairOut = true; say(c, 'le12.v3.chair'); } return; }
  // Nobody to pull it out: the chair waits where it stands, and the choice is Mara's all the same.
  if (!m.flags.chairOut && !present(c, 'felix')) m.flags.chairReady = true;
}
/** Claudia fixes the table edge only if she still wants anything to do with this table. */
function willing(c: LongCtx): boolean {
  const m = c.run;
  return present(c, 'claudia') && m.text.settled !== 'sale' && !(m.flags.breach && m.text.participant === 'claudia' && status(m) === 'reneged');
}
/**
 * The scheduled third round, played out in front of everyone: Claudia looks first; she plays only for her own paper and only
 * if she agreed to; otherwise Felix, if he agreed, looks and plays. Whoever plays lays the reply that takes two lanes.
 */
function stepPlay(c: LongCtx, dt: number): void {
  const m = c.run, k = offer(m);
  if (!k) return;
  const queue = (['claudia', 'felix'] as const).filter(slot => present(c, slot) && !m.flags[`looked.${slot}`]);
  for (const slot of ['claudia', 'felix'] as const) if (slot !== m.text.cand) stand(c, slot, slot === 'felix' ? FELIX_WATCH : CLAUDIA_TABLE, TABLE, dt);
  if (!m.text.cand) {
    const next = queue[0];
    if (!next) { respond(c, 'none', 'refuse'); return; }
    m.text.cand = next; begin(c, 'look', next);
  }
  const slot = m.text.cand as 'claudia' | 'felix';
  if (!busy(m, 'look')) return;
  if (!present(c, slot)) { delete m.text.work; delete m.text.worker; m.flags[`looked.${slot}`] = true; delete m.text.cand; return; }
  if (!labour(c, PLAYER, TABLE, 2.5, dt)) return;
  m.flags[`looked.${slot}`] = true;
  const mine = DEBTOR[k] === slot;
  if (slot === 'claudia') {
    if (mine && m.text['play.claudia'] === 'yes') { respond(c, 'claudia', 'accept'); return; }
    say(c, DEBTOR[k] === 'felix' ? 'le12.v3.round.claudia-refuse' : 'le12.v3.round.claudia-no');
    notice(c, DEBTOR[k] === 'felix' ? "Claudia looks at the card and steps back: it is Felix's paper, not hers." : 'Claudia looks at the card and steps back. She said in advance she would not play while Mara was buying the book.');
    delete m.text.cand;
    return;
  }
  if (m.text['play.felix'] === 'yes') { respond(c, 'felix', mine ? 'accept' : 'reject'); return; }
  delete m.text.cand;
}
function respond(c: LongCtx, who_: 'claudia' | 'felix' | 'none', response: 'accept' | 'reject' | 'refuse'): void {
  const m = c.run, k = offer(m) as Claim, shown = m.text.r3 ?? '123';
  const q = who_ === 'none' ? '' : reply(shown);
  const owed = response === 'accept';
  if (!decide(c, 'round3', () => {
    m.text.participant = who_; m.text.response = response; if (q) m.text.q3 = q;
    m.text.offerStatus = owed ? 'owed' : 'declined';
  })) return;
  delete m.text.cand;
  if (who_ === 'none') {
    say(c, 'le12.v3.round.none');
    note(c, 'Nobody played the house round. It is settled as declined: no transfer, no gratitude, no fourth round.');
    goto(c, 'settle');
    return;
  }
  say(c, `le12.v3.round.${who_}-${response}`);
  notice(c, `${FIRST[who_]} lays ${spell(q)} against Mara's ${spell(shown)} and takes two lanes. ${owed ? `${FIRST[who_]} accepts card ${k.toUpperCase()}. It is owed now.` : `${FIRST[who_]} turns the card down. Nothing transfers and nothing is owed.`}`);
  note(c, owed ? `${FULL[who_]} won the house round and accepted card ${k.toUpperCase()}, ${DEBTOR[k] === who_ ? OWN[k] : WHAT[k]}. Mara owes the handover.` : `${FULL[who_]} won the house round and declined card ${k.toUpperCase()}. No transfer, and no gratitude owed.`);
  goto(c, owed ? 'handover' : 'settle');
}
function useThree(c: LongCtx, id: string, stage: string): void {
  const m = c.run, k = offer(m), p = m.text.participant as 'claudia' | 'felix' | undefined;
  if (stage === 'recap') {
    if (id === 'cards' && !m.flags.cardsRead) { m.flags.cardsRead = true; notice(c, cardsText(m)); goto(c, 'house'); }
    return;
  }
  if (stage === 'house') {
    if (id === 'house' && !m.flags.house) {
      m.flags.house = true; say(c, 'le12.v3.house');
      if (!prizes(m).length) {
        if (!decide(c, 'round3', () => { m.text.offerStatus = 'declined'; m.text.participant = 'none'; m.text.response = 'refuse'; })) return;
        say(c, 'le12.v3.none'); goto(c, 'settle');
      }
      return;
    }
    if (id.startsWith('prize-') && m.flags.house) {
      const pick = id.slice(6) as Claim;
      if (!prizes(m).includes(pick)) return;
      m.text.offer = pick; m.text.tok = '123'; goto(c, 'offer');
    }
    return;
  }
  if (stage === 'offer') {
    if (id.startsWith('prize-')) { const pick = id.slice(6) as Claim; if (prizes(m).includes(pick)) m.text.offer = pick; return; }
    if (id === 'swap-ab') { m.text.tok = swapped(tokens(m), 0); return; }
    if (id === 'swap-bc') { m.text.tok = swapped(tokens(m), 1); return; }
    if (id === 'commit-offer' && k && status(m) === 'uncommitted') {
      const mine = tokens(m);
      if (!decide(c, 'offer', () => { m.text.r3 = mine; m.text.offerStatus = 'committed'; })) return;
      // Felix announces it if he is able to take part; the caption carries it either way.
      if (present(c, 'felix')) say(c, named(m, k, `le12.v3.read-${k}`));
      notice(c, `Committed, face up: card ${k.toUpperCase()}, ${publicly(m, k)}, and Mara's tokens ${spell(mine)}. Whoever wins it and accepts it is owed that card.`);
      goto(c, 'play');
    }
    return;
  }
  if (stage === 'handover' && k && p) {
    if (id === 'take-stub' && !m.text.carry) { m.text.carry = 'stub'; return; }
    if (id === 'handover' && m.text.carry === 'stub' && present(c, p)) {
      if (!decide(c, 'handover', () => { m.text.offerStatus = 'honored'; m.text[`hold.${k}`] = p; delete m.text.carry; })) return;
      say(c, named(m, k, `le12.v3.choice.honor-${k}`));
      note(c, `Mara handed ${FULL[p]} the stub for card ${k.toUpperCase()}, as offered: ${OWN[k]} is out of the book.`);
      goto(c, 'settle');
      return;
    }
    if (id === 'break' && !m.flags.breakAsked) {
      m.flags.breakAsked = true;
      notice(c, `Break the offered promise? ${FULL[p]} won card ${k.toUpperCase()}, ${OWN[k]}, and accepted it. Keeping it records the breach, and nothing later can pretend it was paid.`);
      return;
    }
    if (id === 'break-confirm' && m.flags.breakAsked) {
      if (!decide(c, 'breach', () => { m.text.offerStatus = 'reneged'; m.text[`hold.${k}`] = 'mara'; m.flags.breach = true; delete m.text.carry; })) return;
      say(c, `le12.v3.choice.break-${p}`); say(c, `le12.v3.broken-${p}`);
      note(c, `Mara broke the offered promise: ${FULL[p]} won and accepted card ${k.toUpperCase()}, and Mara kept it. The breach is recorded.`);
      goto(c, 'settle');
    }
    return;
  }
  if (stage === 'settle') {
    if (id === 'remedy' && status(m) === 'reneged' && k && p && present(c, p)) {
      if (!decide(c, 'remedy', () => { m.text.offerStatus = 'remedied'; m.text[`hold.${k}`] = p; m.flags.remedy = true; })) return;
      say(c, 'le12.v3.remedy');
      note(c, `Mara remedied the breach: she handed ${FULL[p]} the card ${k.toUpperCase()} stub after all. The breach and the remedy are both on record.`);
      return;
    }
    const how = id === 'settle-void' ? 'void' : id === 'settle-fair' ? 'fair' : id === 'settle-take' ? 'sale' : '';
    if (!how || m.text.settled || !settleOpen(m).includes(how)) return;
    if (!decide(c, 'settle', () => { settleBook(m, how); m.text.settled = how; })) return;
    say(c, how === 'sale' ? m.flags.breach && status(m) === 'reneged' ? 'le12.v3.paper.take-broken' : 'le12.v3.paper.take' : `le12.v3.paper.${how}`);
    note(c, settledLine(m));
    goto(c, 'chair');
    return;
  }
  if (stage === 'chair' && (m.flags.chairOut || m.flags.chairReady) && !m.text.chair) {
    const choice = id === 'chair-sit' ? 'sat' : id === 'chair-give' ? 'given' : id === 'chair-empty' ? 'empty' : '';
    if (!choice) return;
    m.text.chair = choice;
    say(c, choice === 'sat' ? 'le12.v3.sit' : choice === 'given' ? 'le12.v3.give' : 'le12.v3.empty');
    finish(c);
  }
}
/** Endings the book can still reach. An unremedied breach rules out every ending that would call the table fair. */
function settleOpen(m: Memory): Plan[] {
  const p = plan(m), owed = status(m) === 'owed', broken = status(m) === 'reneged';
  if (owed) return [];
  const open: Plan[] = ['sale'];
  if ((p === 'void' || p === 'fair') && !broken) open.unshift(p);
  return open;
}
/** Applies the agreed settlement to every card that is not already back with the person it names. */
function settleBook(m: Memory, how: Plan): void {
  for (const k of CLAIMS) {
    const h = holder(m, k);
    if (h === 'claudia' || h === 'felix') continue;
    if (how === 'sale') { m.text[`hold.${k}`] = 'mara'; continue; }
    if (how === 'void') {
      // Mavis strikes the house cards she authorized, never Claudia's; Mara releases whatever she holds herself.
      m.text[`hold.${k}`] = h === 'mara' || k !== 'c1' ? 'void' : 'house';
      if (k === 'c1' && m.text[`hold.${k}`] === 'house') m.flags.creditBooked = true;
      continue;
    }
    // Fair: custody returns to the house and each account is reconciled with the person it names, if they agreed.
    if (k === 'c3') m.text[`hold.${k}`] = 'void';
    else m.text[`hold.${k}`] = m.text[`settle.${DEBTOR[k]}`] === 'yes' ? 'settled' : 'house';
  }
  if (how === 'fair') m.flags.creditBooked = true;
}

function finish(c: LongCtx): void {
  const m = c.run, how = (m.text.settled || 'sale') as Plan, p = m.text.participant;
  const broken = m.flags.breach && status(m) === 'reneged' && (p === 'claudia' || p === 'felix');
  if (how === 'sale' && broken) { m.text.codaVariant = `broken-${p}`; say(c, `le12.end.take_the_book.broken-${p}`); }
  else say(c, `le12.end.${KEY[how]}`);
  const effects = c.record.long?.effects;
  if (effects) for (const effect of [how === 'void' ? 'LE12:meal-token' : how === 'fair' ? 'LE12:fair-terms' : 'LE12:collector-book', broken ? `LE12:refused-play.${p}` : '']) {
    if (effect && !effects.includes(effect)) effects.push(effect);
  }
  conclude(c, KEY[how], TOTAL[how], summaryThree(c));
}

// ── Dispatch ────────────────────────────────────────────────────────────────
function use(c: LongCtx, id: string): void {
  const m = c.run, stage = stageName(c);
  if (id === 'calm') { m.flags.threat = false; notice(c, 'Everyone waits until the weapon is away.'); return; }
  if (m.flags.threat || c.s.wanted.phase !== 'clear') return;
  if (m.episode === 0) useOne(c, id, stage); else if (m.episode === 1) useTwo(c, id, stage); else useThree(c, id, stage);
}
function policy(c: LongCtx): LongPolicy {
  const m = c.run;
  if (m.flags.threat) return 'withdraw';
  return busy(m) ? 'atomic' : 'suspend';
}
function warning(c: LongCtx): string {
  const m = c.run, p = m.text.participant;
  if (m.text.settled) return 'The book is already settled as agreed. Leaving now leaves the collector\'s chair empty.';
  if (status(m) === 'owed' && p && p !== 'none') return `If you leave now the table folds, and the card ${FIRST[p]} won and accepted is recorded as owed and unpaid.`;
  return 'If you leave now the table folds. Every card stays where it was last held, and nobody collects anything.';
}
function withdraw(c: LongCtx): void {
  const m = c.run;
  delete m.text.work; delete m.text.worker; delete m.text.carry;
  if (m.text.settled) { m.text.chair ||= 'empty'; finish(c); return; }
  if (present(c, 'mavis')) say(c, 'le12.end.table_folded');
  conclude(c, 'table_folded', 0, `Mara left during chapter ${m.episode + 1}. The table folded early. ${claimsLine(m)} ${owedLine(m)}Nobody collected anything.`.replace(/\s+/g, ' ').trim());
}

// ── Accounts and summaries ──────────────────────────────────────────────────
// Each chapter summary also becomes a recap line, so it stays inside the 300 characters a saved line holds.
/** Mara knows a card once she has read it: C1 across the table in chapter one, C2 and C3 on the arcade ledge. */
const known = (m: Memory, k: Claim): boolean => k === 'c1' ? !!m.flags.cardSeen || !!m.flags['read.c1'] : !!m.flags[`read.${k}`];
function claimsLine(m: Memory): string {
  const label: Record<Claim, string> = { c1: 'C1 (Claudia Rane, $120)', c2: 'C2 (Felix Hume, $60)', c3: 'C3 (the $40 duplicate fee)' };
  const seen = CLAIMS.filter(k => known(m, k));
  if (!seen.length) return 'No card had left the book.';
  return `Card ${seen.map((k, i) => `${label[k]} ${i ? '' : 'is '}${WHERE[holder(m, k)]}`).join('; ')}.`;
}
function owedLine(m: Memory): string {
  const k = offer(m), p = m.text.participant;
  if (!k || !p || p === 'none') return '';
  if (status(m) === 'owed') return `${FULL[p]} won and accepted card ${k.toUpperCase()}; it is recorded as owed and unpaid. `;
  if (status(m) === 'reneged') return `Mara broke the offered promise of card ${k.toUpperCase()} to ${FULL[p]}; the breach is recorded. `;
  return '';
}
function summaryOne(m: Memory): string {
  const r1 = m.text.r1 ?? '123', won = m.text.res1 === 'won', custody = m.text.custody1;
  const round = won ? `Round one: Mara took two lanes, ${spell(r1)} against the house's 2-3-1.` : `Round one went to the house; Mara laid ${spell(r1)} against its 2-3-1.`;
  const card = !won ? "The prize, Claudia Rane's $120 card, stays in the book."
    : custody === 'take' ? "The prize was Claudia Rane's $120 card; Mara took temporary custody and asked for nothing."
      : custody === 'hold' ? "The prize was Claudia Rane's $120 card; it is held on the board for discussion."
        : "The prize was Claudia Rane's $120 card; Mara left it in the book.";
  return `${round} ${card} Claudia's lamp works again; the $${CREDIT} Mavis owes her for it is not in the book.`.slice(0, 299);
}
function summaryTwo(m: Memory): string {
  const k = (m.text.stake ?? 'c2') as Claim, p = plan(m) || 'fair', auth = m.text.auth as Claim | 'none' | undefined;
  const round = m.text.res2 === 'won' ? m.text.prize2 === 'accept' ? `Mara won card ${k.toUpperCase()} in round two and took custody.` : `Mara won card ${k.toUpperCase()} in round two and declined it.`
    : `Round two, for card ${k.toUpperCase()}, went to the house.`;
  return `Accounts: Claudia $120 with $${CREDIT} owed back to her; Felix $60 after $30 paid; a $40 fee charged twice. ${round} Final table: ${PLAN_NAME[p]}; ${auth && auth !== 'none' ? `Mavis authorized card ${auth.toUpperCase()} for the house round` : 'Mavis authorized none of her cards for the house round'}.`.slice(0, 299);
}
function settledLine(m: Memory): string {
  const how = m.text.settled as Plan, c1 = holder(m, 'c1');
  if (how === 'sale') {
    const kept = inBook(m), back = CLAIMS.filter(k => holder(m, k) === 'claudia' || holder(m, k) === 'felix');
    return `Mara bought the collection book${m.flags.breach && status(m) === 'reneged' ? ', with the broken promise written in the front' : ''}: ${kept.length ? `card${kept.length > 1 ? 's' : ''} ${list(kept.map(k => k.toUpperCase()))} ${kept.length > 1 ? 'are' : 'is'} now hers to answer for.` : 'there is nothing left in it to answer for.'}${back.map(k => ` Card ${k.toUpperCase()} is ${WHERE[holder(m, k)]}.`).join('')}`;
  }
  if (how === 'void') {
    const struck = CLAIMS.filter(k => holder(m, k) === 'void').map(k => k.toUpperCase());
    return `${struck.length ? `${struck.length > 1 ? 'Cards' : 'Card'} ${list(struck)} ${struck.length > 1 ? 'were' : 'was'} struck in front of the court.` : 'Nothing was left to strike.'}${c1 === 'house' ? ` Claudia's $120 stands, with the $${CREDIT} the house owes her written beside it.` : ''}`;
  }
  return ['Every account was reconciled with the person it names.',
    c1 === 'settled' ? `Claudia's $120 and her $${CREDIT} lamp credit were offset to $50.` : c1 === 'house' ? `Claudia's $120 and her $${CREDIT} credit both stand, separately; she did not agree to an offset.` : '',
    holder(m, 'c2') === 'settled' ? "Felix's $60 is settled." : holder(m, 'c2') === 'house' ? "Felix's $60 stands; he did not agree to settle it." : '',
    holder(m, 'c3') === 'void' ? 'The $40 duplicate fee is struck.' : '',
    'A fair-terms placard hangs on the board.'].filter(Boolean).join(' ');
}
/** The lamp credit is Claudia's to give up, never the book's: say where it stands, once. */
function creditLine(m: Memory): string {
  const c1 = holder(m, 'c1'), how = m.text.settled;
  if (c1 === 'settled' || c1 === 'house' && (how === 'void' || how === 'fair')) return '';
  if (how === 'sale') return `The $${CREDIT} Mavis owes Claudia for the lamp was never in the book; it is still Mavis's to pay.`;
  return `Mavis still owes Claudia the $${CREDIT} for the lamp${m.flags.creditBooked ? ', now written in her book' : ''}.`;
}
function summaryThree(c: LongCtx): string {
  const m = c.run, k = offer(m), p = m.text.participant;
  const round = !k || p === 'none' || !p ? 'Nobody played the house round; it was settled as declined.'
    : m.text.response === 'accept'
      ? status(m) === 'honored' ? `${FULL[p]} won the house round, accepted card ${k.toUpperCase()}, and Mara handed it over.`
        : status(m) === 'remedied' ? `${FULL[p]} won card ${k.toUpperCase()}; Mara kept it, then remedied the breach and handed it over.`
          : `${FULL[p]} won and accepted card ${k.toUpperCase()}, and Mara broke the promise and kept it.`
      : `${FULL[p]} won the house round and declined card ${k.toUpperCase()}.`;
  const chair = m.text.chair === 'sat' ? "Mara sat in the collector's chair." : m.text.chair === 'given' ? 'Mara gave the chair back to Mavis.' : 'The chair was left empty.';
  // A bought book already says where every card is.
  return [round, settledLine(m), m.text.settled === 'sale' ? '' : claimsLine(m), creditLine(m), chair].filter(Boolean).join(' ').slice(0, 1199);
}
function cardsText(m: Memory): string {
  const name = (k: Claim): string => !masked(m, DEBTOR[k]) ? `card ${k.toUpperCase()} (${FULL[DEBTOR[k]]})`
    : `card ${k.toUpperCase()} (name masked${m.text[`pub.${DEBTOR[k]}`] === 'unasked' ? '; they could not be asked' : ' at their request'})`;
  return `On the board: ${name('c1')}, $120, ${WHERE[holder(m, 'c1')]}; ${name('c2')}, $60, ${WHERE[holder(m, 'c2')]}; ${name('c3')}, $40 duplicate fee, ${WHERE[holder(m, 'c3')]}.`;
}

// ── Presentation ─────────────────────────────────────────────────────────────
const bookLook = (m: Memory): string => {
  const n = inBook(m).length;
  return `${m.text.settled === 'sale' ? 'heavy' : n >= 3 ? 'full' : n === 2 ? 'worn' : 'thin'}${m.flags.breach && status(m) === 'reneged' ? ',breach' : ''}`;
};
/** The claim board: each card's state and whether the name on it is masked. */
function boardLook(m: Memory, ep: number, completed: boolean): string {
  const shown = ep === 0 && !completed ? holder(m, 'c1') === 'held' ? ['c1' as Claim] : [] : CLAIMS;
  const cards = shown.map(k => `${k}:${holder(m, k)}:${masked(m, DEBTOR[k]) ? 'm' : 'n'}`).join(',');
  return `${ep === 0 && !completed ? 'rules' : ''}|${cards}`;
}
function scene(v: LongViewCtx): LongScene {
  const run = v.run, record = v.record, m: Memory = run ?? record ?? { text: {}, flags: {}, values: {} }, ep = v.episode;
  const props: RarePropView[] = [], actors: RareCastView[] = [], targets: RareTarget[] = [];
  const completed = !run && !!record?.completed, ending = completed ? record?.long?.terminal || record?.long?.ending || '' : '';
  const stage = run ? v.chapter.stages[run.stage] ?? '' : '';
  const T = (id: string, label: string, p: Vec2, r = 1.2): void => { targets.push(target(id, label, p, r)); };
  const view = (slot: string, p: Vec2, extra: Partial<RareCastView> = {}): void => { const a = cast(v, slot, p, extra); if (a) actors.push(a); };
  const dash = (t: string): string => [...t].join('-');
  const table = (state: 'set' | 'folded' | 'marks', house = '', player = '', extra: string[] = [], pose: Pose = TABLE): void => {
    const label = state === 'folded' ? "Mavis's lane table, folded" : state === 'marks' ? 'Chalk marks for the lane table'
      : pose === OLD ? "Mavis's lane table, where the last game left it"
        : `Lane table${house ? ` · house ${dash(house)}` : ''}${player ? ` · ${ep === 2 ? 'player' : 'Mara'} ${dash(player)}` : ''}`;
    const id = state === 'marks' ? 'marks' : pose === TABLE ? 'table' : 'table-away';
    props.push(prop(id, 'lane-table', label, pose, { heading: pose.h, variant: `${state}|${house}|${player}|${extra.join(',')}` }));
  };
  const lamp = (variant: string, p: Vec2 = POST): void => { props.push(prop('lamp', 'signal-lamp', variant === 'lit' ? 'The signal lamp, working' : variant === 'loose' ? "Claudia's repaired signal lamp" : 'The signal lamp post, empty', p, { heading: S, variant })); };
  /** The board and the lamp post stand on Mavis's leased corner; the book lies on the table, wherever the table is. */
  const court = (book: Vec2 = BOOK): void => {
    props.push(prop('board', 'claim-board', 'The claim board', BOARD, { heading: BOARD.h, variant: boardLook(m, ep, completed) }));
    props.push(prop('book', 'prize-book', `The collection book · ${inBook(m).length} open card${inBook(m).length === 1 ? '' : 's'}`, book, { heading: N, y: .79, variant: bookLook(m) }));
    props.push(prop('bench', 'court-bench', 'A bench in the alley', BENCH, { heading: BENCH.h }));
  };
  const chair = (state: 'in' | 'out'): void => { const pose = state === 'in' ? CHAIR_IN : CHAIR_OUT; props.push(prop('chair', 'collector-chair', "The collector's chair", pose, { heading: pose.h, variant: state })); };

  if (completed) {
    const closed = ending === 'table_folded' || ending === 'claims_held' || ending === 'withdrawn';
    if (closed) {
      table('marks'); table('folded', '', '', [], WALL_TABLE); lamp('off');
      const pinned = ep === 0 ? CLAIMS.filter(k => holder(m, k) === 'held') : CLAIMS;
      props.push(prop('board', 'claim-board', 'The claim board, folded against the wall with the cards still pinned', WALL_BOARD,
        { heading: WALL_BOARD.h, variant: `folded|${pinned.map(k => `${k}:${holder(m, k)}:${masked(m, DEBTOR[k]) ? 'm' : 'n'}`).join(',')}` }));
      return { phase: v.meta.outcomes[ending]?.title ?? v.def.title, progress: 1, props, actors, targets };
    }
    table('set', '', '', ['trays', ...(m.flags.edge ? [] : ['loose'])]); court(); lamp('lit');
    chair(m.text.chair === 'given' || m.text.chair === 'sat' || m.flags.chairOut ? 'out' : 'in');
    if (ending === 'fair_settlement') props.push(prop('placard', 'terms-placard', 'Fair terms: credits against claims, payments counted, nothing charged twice', PLACARD, { heading: PLACARD.h }));
    view('mavis', HOUSE, { heading: S });
    return { phase: v.meta.outcomes[ending]?.title ?? v.def.title, progress: 1, props, actors, targets };
  }
  if (!run) {
    // Invitations show the meeting as the player will find it.
    if (ep === 0) {
      table('set', '', '', ['envelope', 'loose'], OLD); table('marks'); court(OLD_BOOK); chair('in'); lamp('empty');
      view('mavis', MAVIS_OLD, { heading: S }); view('winner', NELL_OLD, { heading: N }); view('felix', FELIX_OLD, { heading: E });
      return { phase: v.chapter.invitation, progress: 0, props, actors, targets };
    }
    if (ep === 1) {
      props.push(prop('ledge', 'card-ledge', 'Three claim cards on a ledge', LEDGE, { heading: LEDGE.h, variant: '' }));
      view('felix', FELIX_ARC, { heading: W });
      return { phase: v.chapter.invitation, progress: (record?.episode ?? 0) / 3, props, actors, targets };
    }
    table('set', '', '', ['trays', 'loose']); court(); chair('in'); lamp('lit');
    view('mavis', HOUSE, { heading: S }); view('felix', FELIX_WATCH, { heading: E }); view('claudia', CLAUDIA_TABLE, { heading: W });
    return { phase: v.chapter.invitation, progress: (record?.episode ?? 0) / 3, props, actors, targets };
  }

  const c = { ...v, run } as unknown as LongCtx, me = rarePlayer(v.s), onFoot = !v.s.player.vehicleId;
  const worker = run.text.worker ?? '', working = (run.values.workT ?? 0) > 0;
  for (const slot of CAST) { const a = who(c, slot); if (a) view(slot, a, worker === slot && working ? { pose: 'working' } : {}); }
  if (run.flags.threat) {
    const calm = who(c, 'mavis') ?? who(c, 'felix');
    if (calm) T('calm', 'Put the weapon away', calm, 3);
    return { phase: 'A weapon is out. The court has backed away from the table.', progress: run.progress, props, actors, targets, pressure: 'Holster, then talk to them.' };
  }
  if (v.s.wanted.phase !== 'clear') return { phase: 'Police on the street. Walk away from the table; nobody runs past it.', progress: run.progress, props, actors, targets };
  const carry = run.text.carry ?? '';
  let phase = v.chapter.directions, pressure: string | undefined = carry === 'lamp' ? 'Carrying: the signal lamp' : carry === 'stub' ? `Carrying: the card ${offer(m).toUpperCase()} stub` : undefined;
  const boardTokens = (n: 1 | 2): string => `House ${spell(HOUSE_TOKENS[n - 1])} · Mara ${spell(tokens(m))} · two lanes win`;

  if (ep === 0) {
    const tableSet = !!run.flags.tableSet, trays = run.flags.trays ? ['trays'] : [];
    const tokensShown = stage === 'round' ? [HOUSE_TOKENS[0], tokens(m)] : stage === 'card' ? [HOUSE_TOKENS[0], run.text.r1 ?? ''] : busy(m, 'demo') && working || stage === 'rules' && run.flags.demo ? ['', '231'] : ['', ''];
    if (tableSet) table('set', tokensShown[0], tokensShown[1], [...trays, 'loose', ...(stage === 'card' || stage === 'custody' ? ['stub'] : [])]);
    else { table('set', '', '', ['envelope', 'loose'], OLD); table('marks'); }
    court(tableSet ? BOOK : OLD_BOOK); chair('in');
    // The lamp: away being repaired, under Claudia's arm, on the bench, carried, then back on its post.
    const claudia = who(c, 'claudia');
    if (run.flags.mounted) lamp('lit');
    else {
      lamp('empty');
      if (carry === 'lamp') props.push(prop('lamp-loose', 'signal-lamp', 'The signal lamp, carried', P(me.x + .3, me.z + .15), { heading: S, variant: 'loose', y: .7 }));
      else if (run.flags.claudiaIn && claudia) props.push(prop('lamp-loose', 'signal-lamp', "Claudia's repaired signal lamp", run.flags.atBench ? LAMP_BENCH : P(claudia.x + .3, claudia.z + .15),
        { heading: S, variant: 'loose', y: run.flags.atBench ? .48 : .7 }));
    }
    if (stage === 'set') {
      phase = tableSet ? 'Set out the three token trays on the table.' : 'Help Mavis carry the lane table out to its chalk marks.';
      if (onFoot) { if (!tableSet) T('set-table', 'Carry the table out to its chalk marks with Mavis', P(OLD.x + 1, OLD.z + 1.3), 1.6); else T('set-trays', 'Set out the three token trays', PLAYER, 1.4); }
    } else if (stage === 'rules') {
      phase = !run.flags.rules ? 'Read the open rules on the claim board.' : 'Felix is laying a demonstration board.';
      if (onFoot && !run.flags.rules) T('rules', 'Read the open rules', P(BOARD.x, BOARD.z + .9), 1.4);
    } else if (stage === 'round') {
      phase = 'Round one. The house is face up. Swap your tokens between lanes until you are happy, then commit.';
      pressure = boardTokens(1);
      if (onFoot) roundTargets(T, false);
    } else if (stage === 'card') {
      phase = 'Mavis holds the prize card out across the table. Read it before anything else.';
      if (onFoot && !run.flags.cardSeen) T('card', 'Read the prize card', PLAYER, 1.2);
      if (run.flags.cardSeen) phase = 'Somebody is coming up the alley with a lamp.';
    } else if (stage === 'lamp') {
      if (!run.flags.toBench) { phase = 'Claudia wants a word, but not in front of the table.'; if (claudia && onFoot) T('bench', 'Talk with Claudia at the bench, away from the table', claudia, 1.6); }
      else if (!run.flags.atBench) phase = 'Go with Claudia to the bench in the alley.';
      else if (!run.flags.inspected) { phase = "Look at Claudia's work."; if (onFoot) T('inspect', 'Inspect the repaired lamp', LAMP_BENCH, 1.4); }
      else if (!run.flags.mounted) {
        phase = carry === 'lamp' ? 'Hang the lamp back on its post at the end of the table.' : 'Take the lamp back to the table.';
        if (onFoot) { if (carry !== 'lamp') T('carry-lamp', 'Pick up the lamp', LAMP_BENCH, 1.4); else T('mount', 'Hang the lamp on its post', POST, 1.4); }
      } else if (!run.flags.asked) { phase = 'Ask Mavis whether the lamp is in her book.'; const mavis = who(c, 'mavis'); if (mavis && onFoot) T('ask', 'Ask Mavis if the repair is in the book', P(mavis.x, mavis.z + 1.3), 1.4); }
    } else if (stage === 'custody') {
      phase = "The card is yours to take or leave. Taking custody isn't collecting.";
      if (onFoot) {
        T('custody-decline', 'Leave the card in the book', P(518.9, -685.9), .7);
        T('custody-hold', 'Have it held on the board for discussion', P(520, -685.6), .7);
        T('custody-take', 'Take temporary custody, asking nothing', P(521.1, -685.9), .7);
      }
    } else if (stage === 'close') {
      phase = 'The lamp is working beside a name nobody has settled.';
      if (onFoot) T('leave', 'Leave the table for tonight', PLAYER, 1.6);
    }
    return { phase, progress: run.progress, props, actors, targets, pressure };
  }

  if (ep === 1) {
    if (stage === 'accounts') {
      const read = CLAIMS.filter(k => run.flags[`read.${k}`]).join(',');
      props.push(prop('ledge', 'card-ledge', 'Three claim cards on a ledge', LEDGE, { heading: LEDGE.h, variant: read }));
      props.push(prop('repair', 'repair-table', "Claudia's repair table", REPAIR, { heading: REPAIR.h, variant: 'lit' }));
      props.push(prop('machine', 'change-machine', "The arcade's change machine, open", MACHINE, { heading: MACHINE.h, variant: 'open' }));
      phase = 'Read the three cards on the ledge, and watch what Claudia is doing at the arcade.';
      if (onFoot) {
        for (const k of CLAIMS) if (!run.flags[`read.${k}`]) T(`card-${k}`, `Read card ${k.toUpperCase()}`, LEDGE_CARD[k], .5);
        const claudia = who(c, 'claudia');
        if (!run.flags.watched && claudia) T('work', 'Watch Claudia work', P(claudia.x - 1.2, claudia.z + .4), 1.2);
      }
      return { phase, progress: run.progress, props, actors, targets, pressure };
    }
    const house = stage === 'round' ? HOUSE_TOKENS[1] : stage === 'prize' ? HOUSE_TOKENS[1] : '';
    const player = stage === 'round' ? tokens(m) : stage === 'prize' ? run.text.r2 ?? '' : '';
    table('set', house, player, ['trays', 'loose', ...(stage === 'prize' ? ['stub'] : [])]); court(); chair('in'); lamp('lit');
    if (stage === 'walk') { phase = 'Walk back to the table in Lantern Court.'; T('table', 'The table', PLAYER, 3.4); }
    else if (stage === 'stake') {
      phase = run.flags['refused.c1'] ? 'Mavis wants a smaller card on the table. Pick one she will allow.' : 'Pick which of the house cards goes up as the round-two prize.';
      if (onFoot) for (const k of CLAIMS) {
        if (k === 'c1' && (holder(m, 'c1') !== 'house' || run.flags['refused.c1'])) continue;
        if (holder(m, k) === 'house') T(`stake-${k}`, `Propose card ${k.toUpperCase()} · ${WHAT[k]}`, CARD_AT[k], .5);
      }
    } else if (stage === 'round') {
      phase = `Round two, for card ${(run.text.stake ?? '').toUpperCase()}. Swap your tokens, then commit.`;
      pressure = boardTokens(2);
      if (onFoot) roundTargets(T, false);
    } else if (stage === 'prize') {
      const k = run.text.stake as Claim;
      phase = `You won card ${k.toUpperCase()}, ${WHAT[k]}. Take custody of it, or decline it.`;
      if (onFoot) { T('prize-accept', `Take custody of card ${k.toUpperCase()}`, P(519.3, -685.8), .7); T('prize-decline', 'Decline it', P(520.7, -685.8), .7); }
    } else if (stage === 'arrange') {
      const p = plan(m), mavis = who(c, 'mavis');
      if (!p) {
        phase = 'Arrange the final table with Mavis: an open correction, settlements one account at a time, or buy the book.';
        if (onFoot && mavis) {
          T('plan-void', "Ask for an open correction of the house's claims", P(518.9, -685.8), .7);
          T('plan-fair', 'Ask for settlements, one account at a time', P(520, -685.5), .7);
          T('plan-sale', 'Offer to buy the collection book', P(521.1, -685.8), .7);
        }
      } else {
        phase = consentsDone(c) ? 'Promise the appointment for the final table.' : 'Ask Claudia and Felix, each for themselves: their names, their settlement, and the last round.';
        const claudia = who(c, 'claudia'), felix = who(c, 'felix');
        if (onFoot && claudia && present(c, 'claudia') && !run.flags['asked.claudia']) T('ask-claudia', 'Ask Claudia', claudia, 1.4);
        if (onFoot && felix && present(c, 'felix') && !run.flags['asked.felix']) T('ask-felix', 'Ask Felix', felix, 1.4);
        if (onFoot && consentsDone(c)) T('promise', 'Promise the appointment', PLAYER, 1.4);
      }
    }
    return { phase, progress: run.progress, props, actors, targets, pressure };
  }

  // Chapter 3: Mara is the house.
  const k = offer(m), st = status(m), committed = st !== 'uncommitted';
  const houseRow = stage === 'offer' ? tokens(m) : committed && k ? run.text.r3 ?? '' : '';
  const playerRow = run.text.q3 ?? '';
  const stubOnTray = committed && k && ['committed', 'owed'].includes(st) && carry !== 'stub';
  table('set', houseRow, playerRow, ['trays', ...(run.flags.edge ? [] : ['loose']), ...(stubOnTray ? ['stub'] : [])]);
  court(); lamp('lit'); chair(run.flags.chairOut ? 'out' : 'in');
  if (run.text.settled === 'fair') props.push(prop('placard', 'terms-placard', 'Fair terms: credits against claims, payments counted, nothing charged twice', PLACARD, { heading: PLACARD.h }));
  const p = run.text.participant as 'claudia' | 'felix' | undefined, pa = p ? who(c, p) : undefined;
  if (stage === 'recap') { phase = 'The three cards are laid out on the board. Read them.'; if (onFoot) T('cards', 'Read the cards on the board', P(BOARD.x, BOARD.z + .9), 1.4); }
  else if (stage === 'house') {
    if (!run.flags.house) { phase = "Take the house's place behind the table."; if (onFoot) T('house', "Take the house's place", HOUSE, 1.3); }
    else {
      phase = 'Choose the prize: only a card Mavis authorized, or one you hold yourself.';
      if (onFoot) for (const x of prizes(m)) T(`prize-${x}`, `Offer card ${x.toUpperCase()} · ${WHAT[x]}${holder(m, x) === 'mara' ? ' (yours)' : ' (authorized)'}`, CARD_AT[x], .5);
    }
  } else if (stage === 'offer') {
    phase = `Offering card ${k.toUpperCase()}, ${WHAT[k as Claim]}. Lay your tokens face up, then commit the offer.`;
    pressure = `Your tokens ${spell(tokens(m))} · face up, before anyone plays`;
    if (onFoot) {
      roundTargets(T, true);
      for (const x of prizes(m)) if (x !== k) T(`prize-${x}`, `Offer card ${x.toUpperCase()} instead`, CARD_AT[x], .5);
    }
  } else if (stage === 'play') {
    const cand = run.text.cand;
    phase = cand ? `${FIRST[cand]} is looking at the offer.` : 'Who will play the house?';
    pressure = `Committed: card ${k.toUpperCase()} · Mara ${spell(run.text.r3 ?? '123')}`;
  } else if (stage === 'handover' && k && p) {
    phase = `${FIRST[p]} won and accepted card ${k.toUpperCase()}. Hand over the stub.`;
    if (onFoot) {
      if (carry !== 'stub') T('take-stub', `Take the card ${k.toUpperCase()} stub from the prize tray`, P(TRAY.x, TRAY.z - .75), .8);
      else if (pa) T('handover', `Hand ${FIRST[p]} the card ${k.toUpperCase()} stub`, pa, 1.4);
      if (!run.flags.breakAsked) T('break', 'Break the offered promise', P(521.4, -688.4), .6);
      else T('break-confirm', `Confirm: keep ${FIRST[p]}'s card ${k.toUpperCase()}, ${WHAT[k]}`, P(521.4, -688.4), .6);
    }
  } else if (stage === 'settle') {
    const open = settleOpen(m), pl = plan(m);
    phase = st === 'reneged' && pl !== 'sale' ? 'A broken promise stands between you and a fair book. Remedy it, or take the book as it is.' : 'Settle the book.';
    if (onFoot) {
      if (st === 'reneged' && pa && p && present(c, p)) T('remedy', `Remedy: hand ${FIRST[p]} the card ${k.toUpperCase()} stub after all`, pa, 1.4);
      if (open.includes('void')) T('settle-void', 'Release the claims Mavis authorized, in front of the court', P(519.2, -689.6), .7);
      if (open.includes('fair')) T('settle-fair', 'Reconcile every account with the person it names', P(519.2, -689.6), .7);
      if (open.includes('sale')) T('settle-take', pl === 'sale' ? 'Buy the collection book' : 'Take the book instead', P(520.8, -689.6), .7);
    }
  } else if (stage === 'chair') {
    const ready = run.flags.chairOut || run.flags.chairReady, seat = run.flags.chairOut ? CHAIR_OUT : CHAIR_IN;
    phase = run.flags.chairOut ? "Felix has pulled out the collector's chair." : run.flags.chairReady ? "The collector's chair stands at the end of the table."
      : busy(m, 'edge') ? 'Claudia is fixing the loose table edge.' : 'The resolved cards are coming off the board.';
    if (onFoot && ready && !run.text.chair) {
      T('chair-sit', "Sit in the collector's chair", seat, .7);
      T('chair-give', 'Give the chair back to Mavis', run.flags.chairOut ? P(518.6, -689.6) : P(517.55, -688.4), .6);
      T('chair-empty', 'Leave it empty', run.flags.chairOut ? P(521.4, -689.6) : P(517.55, -685.6), .6);
    }
  }
  return { phase, progress: run.progress, props, actors, targets, pressure };
}
function roundTargets(T: (id: string, label: string, p: Vec2, r?: number) => void, house: boolean): void {
  T('swap-ab', 'Swap the tokens in lanes A and B', SWAP_AB(house), .6);
  T('swap-bc', 'Swap the tokens in lanes B and C', SWAP_BC(house), .6);
  T(house ? 'commit-offer' : 'commit', house ? 'Commit the offer and your tokens, face up' : 'Commit your tokens', COMMIT(house), .7);
}

registerLong(ID, {
  setup, step, use, scene, policy, warning, withdraw,
  cast: () => CAST,
});
