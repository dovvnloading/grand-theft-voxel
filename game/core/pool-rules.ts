import { BALL_NAMES, groupBalls, groupOf } from '../pool-table';
import type { PoolBall, PoolContact, PoolGroup, PoolRules, PoolShotLog, PoolSide, PoolVerdict } from '../pool-types';

export const otherSide = (side: PoolSide): PoolSide => side === 'player' ? 'opponent' : 'player';
export const freshRules = (): PoolRules => ({ open: true, groups: { player: null, opponent: null } });
export const ballOn = (balls: readonly PoolBall[], n: number): boolean => balls.some(ball => ball.n === n && ball.on);

/** The shooter is on the eight once their group is cleared, or once nothing else is left on an open table. */
export function onEight(rules: PoolRules, side: PoolSide, balls: readonly PoolBall[]): boolean {
  if (!ballOn(balls, 8)) return false;
  const group = rules.groups[side];
  if (rules.open || !group) return !balls.some(ball => ball.on && ball.n !== 0 && ball.n !== 8);
  return groupBalls(group).every(n => !ballOn(balls, n));
}

/** Balls the shooter may contact first. */
export function legalTargets(rules: PoolRules, side: PoolSide, balls: readonly PoolBall[]): number[] {
  if (rules.open || !rules.groups[side]) {
    const open = balls.filter(ball => ball.on && ball.n !== 0 && ball.n !== 8).map(ball => ball.n);
    return open.length ? open : ballOn(balls, 8) ? [8] : [];
  }
  const own = groupBalls(rules.groups[side]!).filter(n => ballOn(balls, n));
  return own.length ? own : ballOn(balls, 8) ? [8] : [];
}

export function newShotLog(isBreak: boolean, targets: number[], eight: boolean, called: number | null): PoolShotLog {
  return { isBreak, targets: [...targets], onEight: eight, firstContact: null, cushionAfterContact: false, cushionBalls: [], pocketed: [], called };
}

/** Every rule decision reads this log, whether the shot was live or simulated by an opponent. */
export function recordContact(log: PoolShotLog, contact: PoolContact): void {
  if (contact.kind === 'ball') {
    if (log.firstContact === null && (contact.a === 0 || contact.b === 0)) log.firstContact = contact.a === 0 ? contact.b : contact.a;
  } else if (contact.kind === 'cushion') {
    if (log.firstContact !== null) log.cushionAfterContact = true;
    if (contact.ball !== 0 && !log.cushionBalls.includes(contact.ball)) log.cushionBalls.push(contact.ball);
  } else log.pocketed.push({ ball: contact.ball, pocket: contact.pocket });
}

const named = (n: number) => n === 0 ? 'the cue ball' : `the ${BALL_NAMES[n]}`;
const groupName = (group: PoolGroup) => group;

/** Posted house rules: open table after the break, call the eight only, ball in hand after any foul. */
export function judgeShot(rules: PoolRules, side: PoolSide, log: PoolShotLog): PoolVerdict {
  const other = otherSide(side);
  const scratch = log.pocketed.some(item => item.ball === 0);
  const eight = log.pocketed.find(item => item.ball === 8);
  const objects = log.pocketed.filter(item => item.ball !== 0 && item.ball !== 8);
  if (log.isBreak) {
    const legal = log.pocketed.some(item => item.ball !== 0) || log.cushionBalls.length >= 4;
    if (!legal) return { foul: 'Illegal break', continues: false, rerack: true,
      summary: `Illegal break: only ${log.cushionBalls.length} object ${log.cushionBalls.length === 1 ? 'ball' : 'balls'} reached a cushion. Fresh rack, other player breaks.` };
    if (scratch) return { foul: 'Scratch on the break', continues: false, ballInHand: true, respotEight: !!eight,
      summary: `Scratch on the break${eight ? ', and the eight is spotted' : ''}. Ball in hand. The table is open.` };
    const count = objects.length + (eight ? 1 : 0);
    return { foul: null, continues: count > 0, respotEight: !!eight,
      summary: eight ? 'The eight dropped on the break and is spotted. The breaker continues on an open table.'
        : count ? `${count} down on the break. The table is open.` : 'Legal break. Nothing dropped.' };
  }
  let foul: string | null = null;
  if (log.firstContact === null) foul = 'No ball was hit';
  else if (!log.targets.includes(log.firstContact))
    foul = log.firstContact === 8 && !log.onEight ? 'The eight was hit first' : `Wrong ball first: ${named(log.firstContact)}`;
  else if (!log.pocketed.length && !log.cushionAfterContact) foul = 'No ball reached a cushion after contact';
  if (scratch) foul = 'Scratch';
  if (eight) {
    if (!log.onEight) return { foul, continues: false, winner: other, reason: 'The eight went down early', summary: 'The eight went down before the group was cleared.' };
    if (foul) return { foul, continues: false, winner: other, reason: scratch ? 'Scratched on the eight' : 'Fouled on the eight', summary: `${foul} while potting the eight.` };
    if (eight.pocket !== log.called) return { foul: null, continues: false, winner: other, reason: 'The eight went in an uncalled pocket', summary: 'The eight dropped, but not in the called pocket.' };
    return { foul: null, continues: false, winner: side, reason: 'The eight in the called pocket', summary: 'The eight, in the called pocket.' };
  }
  if (foul) return { foul, continues: false, ballInHand: true, summary: `${foul}. Ball in hand.` };
  if (rules.open) {
    if (!objects.length) return { foul: null, continues: false, summary: 'Nothing dropped. The table is still open.' };
    const assign = groupOf(objects[0].ball) as PoolGroup;
    return { foul: null, continues: true, assign, summary: `${named(objects[0].ball)[0].toUpperCase() + named(objects[0].ball).slice(1)} decides it: ${groupName(assign)}.` };
  }
  const own = rules.groups[side];
  const mine = objects.filter(item => groupOf(item.ball) === own).length;
  return { foul: null, continues: mine > 0, summary: mine ? `${mine} of ${own} down.` : objects.length ? 'Only the other group dropped.' : 'Nothing dropped.' };
}

/** Practice keeps the cloth honest without an opponent: scratches and air balls give ball in hand. */
export function judgePractice(log: PoolShotLog): PoolVerdict {
  if (log.pocketed.some(item => item.ball === 0)) return { foul: 'Scratch', continues: true, ballInHand: true, summary: 'Scratch. Place the cue ball anywhere.' };
  if (log.firstContact === null && !log.isBreak) return { foul: 'No ball was hit', continues: true, ballInHand: true, summary: 'Missed everything. Ball in hand.' };
  const count = log.pocketed.length;
  return { foul: null, continues: true, summary: count ? `${count} down.` : log.isBreak ? 'Rack broken.' : 'Nothing dropped.' };
}
