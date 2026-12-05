import { HEAD_SPOT, POCKETS, nearestPlacement, placementReason, poolRandom, rackBalls, spotPosition } from '../pool-table';
import { POOL_SUBSTEP, ballsAtRest, stepPoolBalls, strikeCueBall } from './pool-physics';
import { freshRules, judgePractice, judgeShot, legalTargets, newShotLog, onEight, otherSide, recordContact } from './pool-rules';
import { IRENE_OFFER, louTableLine, poolRegular, regularHours, regularPresent, regularStakes, type PoolLineKey, type PoolRegular } from '../pool-regulars';
import { NIGHTLIFE_LIMITS, recordRack } from '../nightlife';
import { POOL_REGULAR_IDS, type PoolBall, type PoolContact, type PoolImpact, type PoolIntent, type PoolMatch, type PoolRegularId,
  type PoolShotLog, type PoolSide, type PoolStroke } from '../pool-types';
import { poolServiceReason, venueCanStand, type VenueHooks } from './venues';
import { venueById } from '../venues';
import type { GameState } from './types';
import { cashRoom } from './cash';

/** A shot that somehow never settles is stopped where it lies. */
const MAX_SHOT_SECONDS = 40;
const IMPACT_LOG = 96;
/** Seconds between unprompted remarks. */
const LINE_SPACING = 3;
/** How readily each regular talks during play. */
const CHATTER: Record<PoolRegularId, number> = { clive: 1.35, irene: .85, teo: .7, lou: 1 };

const clamp = (value: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, value));
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
export const firstName = (regular: PoolRegular): string => regular.name.split(' ')[0];
export const poolCueBall = (match: PoolMatch): PoolBall => match.balls.find(ball => ball.n === 0)!;
export const poolOnEight = (match: PoolMatch, side: PoolSide): boolean => !!match.opponent && onEight(match.rules, side, match.balls);
export const poolTargets = (match: PoolMatch, side: PoolSide): number[] => legalTargets(match.rules, side, match.balls);

function matchSeed(s: GameState, salt: number): number {
  let h = (s.seed ^ Math.imul(s.tick + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b)) >>> 0;
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16;
  return h >>> 0 || 0x2f6b3a1;
}

function newRack(match: PoolMatch, breaker: PoolSide): void {
  match.balls = rackBalls(() => poolRandom(match));
  match.rules = freshRules();
  match.breaker = breaker; match.turn = breaker;
  match.phase = 'aim'; match.inHand = 'kitchen'; match.isBreak = true; match.phaseAt = match.clock;
  match.log = null; match.stroke = null; match.called = null; match.shots = 0; match.practicePots = 0;
  match.result = null; match.offer = null; match.foul = false;
}

function lineText(s: GameState, match: PoolMatch, regular: PoolRegular, key: PoolLineKey): string | null {
  if (regular.id === 'lou' && (key === 'accept' && match.rack === 1 || key === 'loseSelf')) {
    const memory = louTableLine(s, key);
    if (memory && (key === 'accept' || poolRandom(match) < .5)) return memory;
  }
  const set = match.serious && regular.seriousLines?.[key] || regular.lines[key];
  if (!set?.length) return null;
  const tag = (match.serious ? 'serious:' : '') + key, last = match.barks[tag];
  const index = last === undefined ? Math.floor(poolRandom(match) * set.length)
    : (last + 1 + Math.floor(poolRandom(match) * Math.max(1, set.length - 1))) % set.length;
  match.barks[tag] = index;
  return set[index];
}

/** Schedule a remark from the opponent. Openers and verdicts always land and replace waiting chatter unless they follow on;
 * table talk is occasional and spaced out. */
function queueLine(s: GameState, match: PoolMatch, key: PoolLineKey, delay: number, chance = 1, followOn = false): void {
  const regular = poolRegular(match.opponent);
  if (!regular) return;
  const at = match.clock + delay;
  const certain = key === 'accept' || key === 'rematch' || key === 'winSelf' || key === 'loseSelf' || key === 'concede';
  if (certain) { if (!followOn) match.pending.length = 0; }
  else if (poolRandom(match) > Math.min(1, chance * CHATTER[regular.id]) || at < match.lastLineAt + LINE_SPACING) return;
  const text = lineText(s, match, regular, key);
  if (!text) return;
  match.pending.push({ speaker: firstName(regular), text, at });
  match.lastLineAt = at;
}

function pushImpact(match: PoolMatch, kind: PoolImpact['kind'], speed: number, x: number, y: number): void {
  match.impacts.push({ serial: ++match.impactSerial, kind, speed, x, y, at: match.physics });
  if (match.impacts.length > IMPACT_LOG) match.impacts.splice(0, match.impacts.length - IMPACT_LOG);
}
function feedImpact(match: PoolMatch, contact: PoolContact): void {
  pushImpact(match, contact.kind === 'cushion' ? contact.jaw ? 'jaw' : 'cushion' : contact.kind, contact.speed, contact.x, contact.y);
}

function placeCue(match: PoolMatch, x: number, y: number): void {
  Object.assign(poolCueBall(match), { x, y, on: true, pocket: -1, droppedAt: 0, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0 });
}
/** A scratched cue ball comes back to the head spot until the incoming player places it. */
function returnCue(match: PoolMatch): void {
  if (poolCueBall(match).on) return;
  const spot = nearestPlacement(match.balls, HEAD_SPOT.x, HEAD_SPOT.y, 'table');
  placeCue(match, spot.x, spot.y);
}

/** Whether the visitor can start this rack. Money racks need the stake in hand and a recovery point to commit to. */
export function poolStartReason(s: GameState, opponent: PoolRegularId | null, stake: number, canCapture: boolean): string | null {
  const service = poolServiceReason(s);
  if (service) return service;
  if (s.venue?.pool) return 'A rack is already on the table.';
  if (!Number.isFinite(stake)) return 'Choose a stake.';
  if (opponent === null) return stake === 0 ? null : 'Practice racks are free.';
  const regular = poolRegular(opponent);
  if (!regular) return 'Choose someone to play.';
  if (!regularPresent(regular, s.time)) return `${firstName(regular)} is usually here ${regularHours(regular)}.`;
  if (!regularStakes(regular, s.nightlife).includes(stake)) return `${firstName(regular)} won’t play for that.`;
  if (stake > s.player.cash) return `You need $${stake} in hand for this rack.`;
  if (stake > 0 && !canCapture) return 'Finish the current job before playing for money.';
  return null;
}

export function startPool(s: GameState, opponent: PoolRegularId | null, stake: number, hooks: VenueHooks): { ok: boolean; message: string } {
  const reason = poolStartReason(s, opponent, stake, hooks.canCapture());
  if (reason) return { ok: false, message: reason };
  const visit = s.venue!, regular = poolRegular(opponent);
  const seed = matchSeed(s, opponent ? POOL_REGULAR_IDS.indexOf(opponent) + 1 : 0);
  const match: PoolMatch = {
    opponent, stake, serious: regular?.id === 'irene' && s.nightlife.pool.ireneSerious, seed, rng: seed, rack: 1,
    breaker: 'player', turn: 'player', phase: 'aim', inHand: 'kitchen', clock: 0, physics: 0, phaseAt: 0,
    rules: freshRules(), balls: [], isBreak: true, log: null, shots: 0, stroke: null, called: null,
    verdict: '', verdictSerial: 0, foul: false, result: null, line: null, lineSerial: 0, lastLineAt: -LINE_SPACING, pending: [], barks: {},
    impacts: [], impactSerial: 0, session: { racks: 0, won: 0, net: 0 }, offer: null, practicePots: 0,
    origin: { x: visit.x, z: visit.z, heading: s.player.heading },
  };
  newRack(match, 'player');
  match.verdict = regular ? `${regular.name} · ${stake ? `$${stake} on the rack` : 'a friendly rack'}. Your break.` : 'Practice rack. Break when you’re ready.';
  match.verdictSerial++;
  visit.pool = match; visit.activity = null; visit.activityTime = 0; visit.arcade = undefined;
  s.player.moving = false; s.player.sprinting = false;
  if (regular) queueLine(s, match, 'accept', .7);
  hooks.emit('pool_started', { ref: opponent ?? 'practice', value: stake });
  return { ok: true, message: match.verdict };
}

/** Ball in hand: move the cue ball to a legal spot. */
export function poolPlace(s: GameState, side: PoolSide, x: number, y: number): string | null {
  const match = s.venue?.pool;
  if (!match || match.phase !== 'aim' || match.turn !== side || !match.inHand) return 'The cue ball is not in hand.';
  const reason = placementReason(match.balls, x, y, match.inHand);
  if (reason) return reason;
  placeCue(match, x, y);
  return null;
}

export function poolShootReason(match: PoolMatch, side: PoolSide, called: number | null): string | null {
  if (match.phase !== 'aim') return match.phase === 'rolling' ? 'Wait for the balls to settle.' : 'The rack is over.';
  if (match.turn !== side) return 'It isn’t your shot.';
  const cue = poolCueBall(match);
  if (!cue.on) return 'Place the cue ball first.';
  if (match.inHand) { const reason = placementReason(match.balls, cue.x, cue.y, match.inHand); if (reason) return reason; }
  if (poolOnEight(match, side) && (called === null || !POCKETS[called])) return 'Call a pocket for the eight.';
  return null;
}

/** The stroke is applied to the authoritative table; both players go through here. */
export function poolShoot(s: GameState, side: PoolSide, stroke: PoolStroke, called: number | null, intent: PoolIntent = 'player'): string | null {
  const match = s.venue?.pool;
  if (!match) return 'There is no rack on the table.';
  const pocket = called !== null && Number.isInteger(called) && called >= 0 && called < POCKETS.length ? called : null;
  const reason = poolShootReason(match, side, pocket);
  if (reason) return reason;
  if (![stroke.angle, stroke.power, stroke.spinX, stroke.spinY].every(Number.isFinite)) return 'Line up the shot first.';
  const clean: PoolStroke = { angle: wrap(stroke.angle), power: clamp(stroke.power, 0, 1), spinX: clamp(stroke.spinX, -.5, .5), spinY: clamp(stroke.spinY, -.5, .5) };
  const eight = poolOnEight(match, side), cue = poolCueBall(match);
  match.log = newShotLog(match.isBreak, legalTargets(match.rules, side, match.balls), eight, eight ? pocket : null);
  match.called = eight ? pocket : null;
  Object.assign(cue, { vx: 0, vy: 0, wx: 0, wy: 0, wz: 0 });
  const speed = strikeCueBall(cue, clean);
  match.stroke = { ...clean, side, at: match.clock, intent };
  match.phase = 'rolling'; match.phaseAt = match.clock; match.physics = match.clock; match.inHand = null; match.shots++;
  pushImpact(match, 'cue', speed, cue.x, cue.y);
  return null;
}

function finishRack(s: GameState, match: PoolMatch, winner: PoolSide, reason: string, hooks: VenueHooks, remark?: PoolLineKey): void {
  const regular = poolRegular(match.opponent), won = winner === 'player';
  match.phase = 'over'; match.phaseAt = match.clock; match.inHand = null; match.log = null;
  let amount = 0;
  if (regular) {
    // The stake was in hand at the break; never take more than the visitor still holds.
    amount = won ? match.stake : Math.min(match.stake, Math.max(0, Math.floor(s.player.cash)));
    if (won) amount = Math.min(amount, cashRoom(s));
    const net = won ? amount : -amount;
    s.player.cash += net;
    recordRack(s.nightlife, regular.id, won, net);
    match.session.racks++; match.session.won += won ? 1 : 0; match.session.net += net;
    if (regular.id === 'irene' && !match.serious) match.offer = { stake: 100, serious: true, text: IRENE_OFFER };
    const verdict: PoolLineKey = won ? 'loseSelf' : 'winSelf';
    if (remark) { queueLine(s, match, remark, .4); queueLine(s, match, verdict, 3, 1, true); }
    else queueLine(s, match, verdict, .9);
  }
  match.result = { winner, reason, amount };
  if (hooks.canCapture()) hooks.capture();
  const text = regular ? `${won ? `You beat ${firstName(regular)}` : `${firstName(regular)} takes the rack`}${amount ? ` · ${won ? '+' : '−'}$${amount}` : ''}`
    : reason;
  hooks.emit('pool_settled', { ref: match.opponent ?? 'practice', value: won ? amount : -amount, text });
}

function settlePractice(s: GameState, match: PoolMatch, log: PoolShotLog, hooks: VenueHooks): void {
  const verdict = judgePractice(log);
  match.isBreak = false;
  match.practicePots += log.pocketed.filter(item => item.ball !== 0).length;
  match.verdict = verdict.summary; match.verdictSerial++; match.foul = !!verdict.foul;
  match.inHand = verdict.ballInHand ? 'table' : null;
  if (verdict.ballInHand) returnCue(match);
  match.phase = 'aim';
  if (match.balls.some(ball => ball.on && ball.n !== 0)) return;
  s.nightlife.pool.practice = Math.min(NIGHTLIFE_LIMITS.practice, s.nightlife.pool.practice + 1);
  match.verdict = `Rack cleared in ${match.shots} ${match.shots === 1 ? 'shot' : 'shots'}.`;
  finishRack(s, match, 'player', match.verdict, hooks);
}

/** Judge a finished shot and hand the table on. */
function settleShot(s: GameState, match: PoolMatch, hooks: VenueHooks): void {
  for (const ball of match.balls) Object.assign(ball, { vx: 0, vy: 0, wx: 0, wy: 0, wz: 0 });
  const side = match.turn, intent = match.stroke?.intent ?? 'player';
  const log = match.log ?? newShotLog(match.isBreak, [], false, null);
  match.log = null; match.phaseAt = match.clock;
  if (!match.opponent) { settlePractice(s, match, log, hooks); return; }
  const verdict = judgeShot(match.rules, side, log);
  match.verdict = verdict.summary; match.verdictSerial++; match.foul = !!verdict.foul;
  if (verdict.winner) { finishRack(s, match, verdict.winner, verdict.reason ?? verdict.summary, hooks); return; }
  if (verdict.rerack) {
    newRack(match, otherSide(side));
    match.verdict = verdict.summary;
    if (side === 'opponent') queueLine(s, match, 'missSelf', .6, 1.2);
    else queueLine(s, match, 'breakSelf', 2.8, 1.4);
    return;
  }
  if (verdict.respotEight) {
    const spot = spotPosition(match.balls, 8);
    Object.assign(match.balls.find(ball => ball.n === 8)!, { ...spot, on: true, pocket: -1, droppedAt: 0 });
  }
  if (verdict.assign) {
    match.rules.open = false; match.rules.groups[side] = verdict.assign;
    match.rules.groups[otherSide(side)] = verdict.assign === 'solids' ? 'stripes' : 'solids';
  }
  match.isBreak = false;
  if (verdict.ballInHand) { match.turn = otherSide(side); match.inHand = 'table'; returnCue(match); }
  else { match.inHand = null; match.turn = verdict.continues ? side : otherSide(side); }
  match.phase = 'aim';
  const potted = log.pocketed.some(item => item.ball !== 0);
  if (side === 'opponent') {
    if (verdict.foul) queueLine(s, match, 'foulSelf', .7, .95);
    else if (verdict.continues) queueLine(s, match, 'potSelf', .6, .45);
    else if (intent === 'safety' || intent === 'kick') queueLine(s, match, 'safetySelf', .8, .7);
    else queueLine(s, match, 'missSelf', .7, .6);
  } else if (verdict.foul) queueLine(s, match, 'foulPlayer', .7, .75);
  else if (verdict.continues && potted) queueLine(s, match, 'potPlayer', .8, .22);
  else if (!verdict.continues && log.firstContact !== null) queueLine(s, match, 'missPlayer', .8, .2);
  if (match.turn === 'player' && poolOnEight(match, 'player') && !match.barks[`eight#${match.rack}`]) {
    match.barks[`eight#${match.rack}`] = 1;
    queueLine(s, match, 'eightPlayer', 1.8, 1.6);
  }
}

/** Advances the match clock with the simulation; balls move in fixed 240 Hz substeps. */
export function stepPool(s: GameState, dt: number, hooks: VenueHooks): void {
  const match = s.venue?.pool;
  if (!match || !(dt > 0)) return;
  match.clock += dt;
  if (match.phase === 'rolling') {
    const contacts: PoolContact[] = [];
    let due = Math.floor((match.clock - match.physics) / POOL_SUBSTEP + 1e-6);
    while (due-- > 0 && match.phase === 'rolling') {
      contacts.length = 0;
      stepPoolBalls(match.balls, POOL_SUBSTEP, match.physics, contacts, true);
      match.physics += POOL_SUBSTEP;
      for (const contact of contacts) {
        if (match.log) recordContact(match.log, contact);
        feedImpact(match, contact);
      }
      if (ballsAtRest(match.balls) || match.physics - match.phaseAt > MAX_SHOT_SECONDS) settleShot(s, match, hooks);
    }
    if (match.phase !== 'rolling') match.physics = match.clock;
  }
  while (match.pending.length && match.pending[0].at <= match.clock) {
    const next = match.pending.shift()!;
    match.line = { serial: ++match.lineSerial, speaker: next.speaker, text: next.text, at: next.at };
  }
}

/** Conceding pays the stake. In practice it simply racks the cue. */
export function poolConcede(s: GameState, hooks: VenueHooks): string | null {
  const match = s.venue?.pool;
  if (!match || match.phase === 'over') return 'There is no rack to concede.';
  if (match.phase === 'rolling') return 'Let the balls settle first.';
  if (!match.opponent) return poolLeave(s, hooks);
  match.verdict = 'You concede the rack.'; match.verdictSerial++; match.foul = false;
  finishRack(s, match, 'opponent', 'Rack conceded', hooks, 'concede');
  return null;
}

/** Another rack with the same opponent, or the counter-offer on the table. */
export function poolRematch(s: GameState, hooks: VenueHooks, takeOffer = false): { ok: boolean; message: string } {
  const match = s.venue?.pool;
  if (!match || match.phase !== 'over') return { ok: false, message: 'Finish this rack first.' };
  const regular = poolRegular(match.opponent);
  if (!regular) {
    match.rack++; newRack(match, 'player');
    match.verdict = 'Fresh practice rack. Break when you’re ready.'; match.verdictSerial++;
    hooks.emit('pool_rack', { ref: 'practice' });
    return { ok: true, message: match.verdict };
  }
  if (!regularPresent(regular, s.time)) return { ok: false, message: `${firstName(regular)} has called it a night.` };
  const offer = takeOffer ? match.offer : null;
  if (takeOffer && !offer) return { ok: false, message: 'That offer is off the table.' };
  const stake = offer?.stake ?? match.stake;
  if (!offer && !regularStakes(regular, s.nightlife).includes(stake)) return { ok: false, message: `${firstName(regular)} won’t play for that.` };
  if (stake > s.player.cash) return { ok: false, message: `You need $${stake} in hand for another rack.` };
  if (stake > 0 && !hooks.canCapture()) return { ok: false, message: 'Finish the current job before playing for money.' };
  match.stake = stake; match.rack++;
  newRack(match, otherSide(match.breaker));
  if (offer?.serious) {
    // She never pretends again once the real cue has come out of its case.
    match.serious = true; s.nightlife.pool.ireneSerious = true;
    if (hooks.canCapture()) hooks.capture();
  }
  queueLine(s, match, offer ? 'accept' : 'rematch', .5);
  if (match.breaker === 'opponent') queueLine(s, match, 'breakSelf', 3.6, 1.6);
  match.verdict = `Rack ${match.rack} · ${stake ? `$${stake}` : 'friendly'} · ${match.breaker === 'player' ? 'your break' : `${firstName(regular)} breaks`}.`;
  match.verdictSerial++;
  hooks.emit('pool_rack', { ref: regular.id, value: stake });
  return { ok: true, message: match.verdict };
}

/** Put the cue back in the rack. A rack against a regular must be finished or conceded first. */
export function poolLeave(s: GameState, hooks: VenueHooks): string | null {
  const visit = s.venue, match = visit?.pool;
  if (!visit || !match) return null;
  if (match.phase === 'rolling') return 'Let the balls settle first.';
  if (match.opponent && match.phase !== 'over') return 'Finish or concede the rack before stepping away.';
  visit.pool = undefined;
  const venue = venueById(visit.venueId);
  if (!venue || venueCanStand(venue, match.origin)) Object.assign(visit, { x: match.origin.x, z: match.origin.z });
  s.player.heading = match.origin.heading; s.player.moving = false; s.player.sprinting = false;
  visit.cooldownUntil = s.time + .5;
  const regular = poolRegular(match.opponent), tally = match.session;
  const text = regular && tally.racks
    ? `${regular.name} · ${tally.won}–${tally.racks - tally.won} tonight${tally.net ? ` · ${tally.net > 0 ? 'up' : 'down'} $${Math.abs(tally.net)}` : ''}`
    : 'You put the cue back in the rack.';
  visit.feedback = text; visit.feedbackUntil = s.time + 9;
  hooks.emit('pool_left', { ref: match.opponent ?? 'practice', text });
  return null;
}
