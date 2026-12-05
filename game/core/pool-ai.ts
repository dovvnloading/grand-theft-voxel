import { BREAK_SPOT, FOOT_SPOT, POCKETS, POOL, nearestPlacement, placementReason, type PoolPocket } from '../pool-table';
import { cloneBalls, firstObjectDirection, simulateToRest, strikeCueBall, strokePower, traceAim } from './pool-physics';
import { judgeShot, legalTargets, newShotLog, onEight, otherSide, recordContact } from './pool-rules';
import type { PoolProfile } from '../pool-regulars';
import type { PoolBall, PoolRules, PoolSide, PoolStroke, PoolVerdict } from '../pool-types';

const R = POOL.radius, HALF_L = POOL.length / 2, HALF_W = POOL.width / 2;
const TYPICAL_AIM = .006;

export interface PoolPlan extends PoolStroke {
  place?: { x: number; y: number };
  called: number | null;
  kind: 'break' | 'pot' | 'bank' | 'safety' | 'kick';
  target: number | null;
  pocket: number | null;
  score: number;
}
export interface PlannerInput {
  balls: readonly PoolBall[];
  rules: PoolRules;
  side: PoolSide;
  inHand: 'kitchen' | 'table' | null;
  isBreak: boolean;
  profile: PoolProfile;
  seed: number;
}

function streamFrom(seed: number): () => number {
  let state = seed >>> 0 || 0x51f15e;
  return () => { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state / 4294967296; };
}
function gaussian(random: () => number): number {
  const u = Math.max(1e-9, random()), v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
/** Abramowitz–Stegun 7.1.26. */
function erf(x: number): number {
  const sign = Math.sign(x), a = Math.abs(x), t = 1 / (1 + .3275911 * a);
  return sign * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-a * a));
}
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const clamp = (value: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, value));

function laneClear(balls: readonly PoolBall[], ax: number, ay: number, bx: number, by: number, skipA: number, skipB: number): boolean {
  const dx = bx - ax, dy = by - ay, length2 = dx * dx + dy * dy, clearance = (2 * R - .0006) ** 2;
  for (const ball of balls) {
    if (!ball.on || ball.n === skipA || ball.n === skipB) continue;
    const t = length2 > 0 ? clamp(((ball.x - ax) * dx + (ball.y - ay) * dy) / length2, 0, 1) : 0;
    const px = ax + dx * t - ball.x, py = ay + dy * t - ball.y;
    if (px * px + py * py < clearance) return false;
  }
  return true;
}
const onBed = (x: number, y: number) => Math.abs(x) <= HALF_L - R + .0005 && Math.abs(y) <= HALF_W - R + .0005;

/** Half-width of the line a ball may travel and still drop, by approach angle. */
function pocketTolerance(pocket: PoolPocket, approach: number): number {
  return pocket.side ? .034 * clamp((approach - .55) / .45, 0, 1) : .03 * (.5 + .5 * clamp((approach - .35) / .65, 0, 1));
}

interface Route { dirX: number; dirY: number; length: number; approach: number; bank: boolean }
/** The object ball's path to a pocket, directly or off one cushion. */
function routes(balls: readonly PoolBall[], ball: PoolBall, pocket: PoolPocket, banks: boolean): Route[] {
  const found: Route[] = [];
  const direct = (fromX: number, fromY: number) => {
    const dx = pocket.aimX - fromX, dy = pocket.aimY - fromY, length = Math.hypot(dx, dy) || 1;
    return { dx: dx / length, dy: dy / length, length, approach: (dx * pocket.axisX + dy * pocket.axisY) / length };
  };
  const straight = direct(ball.x, ball.y);
  if (straight.approach >= (pocket.side ? .58 : .42) && laneClear(balls, ball.x, ball.y, pocket.aimX, pocket.aimY, ball.n, -1))
    found.push({ dirX: straight.dx, dirY: straight.dy, length: straight.length, approach: straight.approach, bank: false });
  if (!banks) return found;
  const lineX = HALF_L - R, lineY = HALF_W - R;
  for (const [axis, rail] of [['y', lineY], ['y', -lineY], ['x', lineX], ['x', -lineX]] as const) {
    const mirrorX = axis === 'x' ? 2 * rail - pocket.aimX : pocket.aimX, mirrorY = axis === 'y' ? 2 * rail - pocket.aimY : pocket.aimY;
    const along = axis === 'y' ? (rail - ball.y) / (mirrorY - ball.y) : (rail - ball.x) / (mirrorX - ball.x);
    if (!(along > .05 && along < .95)) continue;
    const bx = ball.x + (mirrorX - ball.x) * along, by = ball.y + (mirrorY - ball.y) * along;
    // The bounce must land on cushion rubber, clear of the pocket mouths.
    if (axis === 'y' && (Math.abs(bx) < POOL.sideNose + R || Math.abs(bx) > HALF_L - POOL.cornerNose - R)) continue;
    if (axis === 'x' && Math.abs(by) > HALF_W - POOL.cornerNose - R) continue;
    const exit = direct(bx, by);
    if (exit.approach < (pocket.side ? .6 : .45)) continue;
    if (!laneClear(balls, ball.x, ball.y, bx, by, ball.n, -1) || !laneClear(balls, bx, by, pocket.aimX, pocket.aimY, ball.n, -1)) continue;
    const first = Math.hypot(bx - ball.x, by - ball.y) || 1;
    found.push({ dirX: (bx - ball.x) / first, dirY: (by - ball.y) / first, length: first + exit.length, approach: exit.approach, bank: true });
  }
  return found;
}

interface Pot { target: number; pocket: number; angle: number; p: number; cut: number; distance: number; travel: number; bank: boolean; objAngle: number; place?: { x: number; y: number } }
/** Ghost-ball pots from one cue position, each with an analytic success estimate for this aim error. */
function potsFrom(balls: readonly PoolBall[], cueX: number, cueY: number, targets: readonly number[], aim: number, banks: boolean): Pot[] {
  const pots: Pot[] = [];
  for (const n of targets) {
    const ball = balls.find(item => item.n === n && item.on);
    if (!ball) continue;
    for (const pocket of POCKETS) for (const route of routes(balls, ball, pocket, banks)) {
      const gx = ball.x - route.dirX * 2 * R, gy = ball.y - route.dirY * 2 * R;
      if (!onBed(gx, gy)) continue;
      const dx = gx - cueX, dy = gy - cueY, distance = Math.hypot(dx, dy);
      if (distance < 1e-4) continue;
      const cut = (dx * route.dirX + dy * route.dirY) / distance;
      if (cut < .12 || !laneClear(balls, cueX, cueY, gx, gy, 0, n)) continue;
      const lateral = aim * distance / (2 * R * Math.max(cut, .15));
      const spread = route.length * lateral * (route.bank ? 1.7 : 1) + (route.bank ? .012 : 0) + .002;
      const tolerance = pocketTolerance(pocket, route.approach) * (route.bank ? .85 : 1);
      const p = erf(tolerance / (spread * Math.SQRT2)) * (.62 + .38 * cut) * (route.bank ? .85 : 1);
      pots.push({ target: n, pocket: pocket.index, angle: Math.atan2(dy, dx), p, cut, distance, travel: route.length, bank: route.bank, objAngle: Math.atan2(route.dirY, route.dirX) });
    }
  }
  return pots;
}

/** Best success estimate available to `side` in this layout; ball in hand is nearly always a good look. */
function bestChance(balls: readonly PoolBall[], rules: PoolRules, side: PoolSide, aim: number, inHand: boolean): number {
  const cue = balls.find(ball => ball.n === 0);
  if (inHand || !cue?.on) return .86;
  const targets = legalTargets(rules, side, balls);
  let best = 0;
  for (const pot of potsFrom(balls, cue.x, cue.y, targets, aim, false)) best = Math.max(best, pot.p);
  return best;
}

interface Outcome { verdict: PoolVerdict; balls: PoolBall[]; rules: PoolRules }
function simulate(input: PlannerInput, stroke: PoolStroke, place: { x: number; y: number } | undefined, called: number | null): Outcome {
  const balls = cloneBalls(input.balls), cue = balls.find(ball => ball.n === 0)!;
  if (place) Object.assign(cue, { x: place.x, y: place.y, on: true, pocket: -1, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0 });
  const targets = legalTargets(input.rules, input.side, balls);
  const log = newShotLog(input.isBreak, targets, onEight(input.rules, input.side, balls), called);
  strikeCueBall(cue, stroke);
  simulateToRest(balls, 9, contact => recordContact(log, contact));
  const verdict = judgeShot(input.rules, input.side, log);
  const rules: PoolRules = { open: input.rules.open, groups: { ...input.rules.groups } };
  if (verdict.assign) {
    rules.open = false; rules.groups[input.side] = verdict.assign;
    rules.groups[otherSide(input.side)] = verdict.assign === 'solids' ? 'stripes' : 'solids';
  }
  return { verdict, balls, rules };
}

/** Value of a simulated result for the shooter. */
function value(input: PlannerInput, outcome: Outcome): number {
  const { verdict } = outcome, other = otherSide(input.side);
  if (verdict.winner === input.side) return 100;
  if (verdict.winner) return -100;
  if (verdict.rerack) return -1;
  if (verdict.foul) return -8;
  if (verdict.continues) return 6 + 5 * input.profile.position * bestChance(outcome.balls, outcome.rules, input.side, input.profile.aim, false);
  return -3 - 4 * bestChance(outcome.balls, outcome.rules, other, TYPICAL_AIM, false);
}

/** Rotate the aim so the object ball leaves on the intended line, absorbing throw. */
function refineAim(input: PlannerInput, stroke: PoolStroke, place: { x: number; y: number } | undefined, target: number, objAngle: number): number {
  const probe = (angle: number) => {
    const balls = cloneBalls(input.balls), cue = balls.find(ball => ball.n === 0)!;
    if (place) Object.assign(cue, { x: place.x, y: place.y, on: true, pocket: -1 });
    strikeCueBall(cue, { ...stroke, angle });
    const hit = firstObjectDirection(balls);
    return hit && hit.ball === target ? hit.angle : null;
  };
  const step = .0025, first = probe(stroke.angle), second = probe(stroke.angle + step);
  if (first === null || second === null) return stroke.angle;
  const slope = wrap(second - first) / step;
  if (Math.abs(slope) < .05) return stroke.angle;
  return stroke.angle + clamp(wrap(objAngle - first) / slope, -.05, .05);
}

/** A speed that leaves the object ball rolling into the pocket with margin. */
function potSpeed(pot: Pot): number {
  const roll = Math.sqrt(2 * .108 * pot.travel) * 1.4 / .72 + .35;
  const contact = roll / (.97 * Math.max(.25, pot.cut));
  return clamp(Math.sqrt(contact * contact + 2 * .55 * pot.distance) * 1.08, .7, 6.2);
}
const VARIANTS: readonly [number, number][] = [[1, 0], [1, .32], [1, -.34], [.82, 0], [1.45, 0], [1, -.12], [1.4, .3], [.85, -.38], [1.5, -.4]];

function breakPlan(input: PlannerInput, random: () => number): PoolPlan {
  const { profile } = input, side = random() < .5 ? -1 : 1;
  const place = nearestPlacement(input.balls, BREAK_SPOT.x, side * profile.breakOffset, 'kitchen');
  let apex = input.balls[1], best = Infinity;
  for (const ball of input.balls) {
    if (!ball.on || ball.n === 0) continue;
    const gap = Math.hypot(ball.x - FOOT_SPOT.x, ball.y - FOOT_SPOT.y);
    if (gap < best) { best = gap; apex = ball; }
  }
  const angle = Math.atan2(apex.y - place.y, apex.x - place.x);
  return withError({ angle, power: profile.breakPower, spinX: 0, spinY: -.12, place, called: null, kind: 'break', target: apex.n, pocket: null, score: 0 }, profile, random, .5);
}

/** Ball in hand: spots behind promising pots, at two distances and a slight angle for position. */
function placements(input: PlannerInput, zone: 'kitchen' | 'table', targets: readonly number[]): { x: number; y: number }[] {
  const spots: { x: number; y: number }[] = [];
  for (const n of targets) {
    const ball = input.balls.find(item => item.n === n && item.on);
    if (!ball) continue;
    for (const pocket of POCKETS) for (const route of routes(input.balls, ball, pocket, false)) {
      const gx = ball.x - route.dirX * 2 * R, gy = ball.y - route.dirY * 2 * R, base = Math.atan2(route.dirY, route.dirX);
      for (const turn of [0, .24, -.24]) for (const back of [.2, .38]) {
        const x = gx - Math.cos(base + turn) * back, y = gy - Math.sin(base + turn) * back;
        if (!placementReason(input.balls, x, y, zone) && !spots.some(spot => Math.hypot(spot.x - x, spot.y - y) < .03)) spots.push({ x, y });
      }
    }
  }
  if (!spots.length) {
    const cue = input.balls.find(ball => ball.n === 0)!;
    spots.push(nearestPlacement(input.balls, zone === 'kitchen' ? BREAK_SPOT.x : cue.on ? cue.x : -POOL.length / 4, 0, zone));
  }
  return spots;
}

function withError(plan: PoolPlan, profile: PoolProfile, random: () => number, powerScale = 1): PoolPlan {
  const effort = clamp(plan.power, 0, 1);
  return { ...plan,
    angle: plan.angle + gaussian(random) * profile.aim * (.75 + .5 * effort),
    power: clamp(plan.power * (1 + gaussian(random) * profile.power * powerScale), .02, 1),
    spinX: clamp(plan.spinX + gaussian(random) * profile.spin * .5, -.5, .5),
    spinY: clamp(plan.spinY + gaussian(random) * profile.spin, -.5, .5) };
}

/** What the opponent is visibly sizing up while the planner works. */
export interface PlannerPreview { angle: number; place?: { x: number; y: number } }

function* planShot(input: PlannerInput, preview: { current: PlannerPreview | null }): Generator<void, PoolPlan, void> {
  const random = streamFrom(input.seed), { profile } = input;
  if (input.isBreak) return breakPlan(input, random);
  const cue = input.balls.find(ball => ball.n === 0)!;
  const targets = legalTargets(input.rules, input.side, input.balls);
  const eight = onEight(input.rules, input.side, input.balls);
  const starts: { x: number; y: number; place?: { x: number; y: number } }[] = input.inHand
    ? placements(input, input.inHand, targets).map(spot => ({ ...spot, place: spot })) : [{ x: cue.x, y: cue.y }];
  const pots: Pot[] = [];
  for (let index = 0; index < starts.length; index++) {
    const start = starts[index];
    for (const pot of potsFrom(input.balls, start.x, start.y, targets, profile.aim, profile.banks)) pots.push({ ...pot, place: start.place });
    if (index % 12 === 11) yield;
  }
  // Showmen rank by spectacle as well as by odds.
  const appeal = (pot: Pot) => pot.p * (1 - profile.flair) + profile.flair * ((1 - pot.cut) * .5 + pot.distance * .25 + (pot.bank ? .35 : 0));
  pots.sort((a, b) => appeal(b) - appeal(a));
  const shortlist: Pot[] = [];
  for (const pot of pots) {
    if (shortlist.length >= 3 + Math.round(profile.position * 4)) break;
    if (!shortlist.some(item => item.target === pot.target && item.pocket === pot.pocket && item.bank === pot.bank && !pot.place)) shortlist.push(pot);
  }
  let best: PoolPlan | null = null, bestPot = 0;
  const consider = (plan: PoolPlan) => { if (!best || plan.score > best.score) best = plan; };
  for (const pot of shortlist) {
    bestPot = Math.max(bestPot, pot.p);
    preview.current = { angle: pot.angle, place: pot.place };
    for (const [scale, spin] of VARIANTS.slice(0, clamp(profile.variants, 1, VARIANTS.length))) {
      const speed = clamp(potSpeed(pot) * scale * profile.powerBias, .5, 8.2);
      const stroke: PoolStroke = { angle: pot.angle, power: strokePower(speed), spinX: 0, spinY: spin };
      stroke.angle = refineAim(input, stroke, pot.place, pot.target, pot.objAngle);
      yield;
      const outcome = simulate(input, stroke, pot.place, eight ? pot.pocket : null);
      const result = value(input, outcome);
      const succeeded = outcome.verdict.continues || outcome.verdict.winner === input.side;
      const miss = eight ? -12 : -3 - 4 * .45;
      let score = succeeded ? pot.p * result + (1 - pot.p) * miss : result;
      score += profile.flair * 6 * (1 - pot.p) + (pot.bank ? profile.flair * 2 : 0);
      consider({ ...stroke, place: pot.place, called: eight ? pot.pocket : null, kind: pot.bank ? 'bank' : 'pot', target: pot.target, pocket: pot.pocket, score });
      yield;
    }
  }
  // Safeties: a legal contact that leaves the other player the least.
  const chosen = best as PoolPlan | null;
  if (profile.safety > 0 && (bestPot < profile.safety || !chosen || chosen.score < 0)) {
    const origin = input.inHand ? starts[0] : { x: cue.x, y: cue.y };
    const near = targets.map(n => input.balls.find(ball => ball.n === n && ball.on)!).filter(Boolean)
      .sort((a, b) => Math.hypot(a.x - origin.x, a.y - origin.y) - Math.hypot(b.x - origin.x, b.y - origin.y)).slice(0, 4);
    for (const ball of near) {
      const gap = Math.hypot(ball.x - origin.x, ball.y - origin.y), base = Math.atan2(ball.y - origin.y, ball.x - origin.x);
      for (const thin of [0, .55, -.55]) {
        const angle = base + Math.asin(clamp(thin * 2 * R / Math.max(gap, 2 * R + .001), -1, 1));
        const trace = traceAim(input.balls, origin.x, origin.y, angle);
        if (trace.kind !== 'ball' || trace.target !== ball.n) continue;
        preview.current = { angle, place: input.inHand ? origin : undefined };
        for (const speed of [.95, 1.45, 2.2]) {
          const stroke: PoolStroke = { angle, power: strokePower(speed * profile.powerBias), spinX: 0, spinY: -.1 };
          yield;
          const called = eight ? POCKETS.reduce((near, pocket) => Math.hypot(pocket.x - ball.x, pocket.y - ball.y) < Math.hypot(POCKETS[near].x - ball.x, POCKETS[near].y - ball.y) ? pocket.index : near, 0) : null;
          const outcome = simulate(input, stroke, input.inHand ? origin : undefined, called);
          const score = value(input, outcome) - (thin ? .6 : 0);
          consider({ ...stroke, place: input.inHand ? origin : undefined, called, kind: 'safety', target: ball.n, pocket: null, score });
        }
      }
    }
  }
  // Snookered: kick at a legal ball off one cushion.
  const fallback = best as PoolPlan | null;
  if (!fallback || fallback.score < -7) {
    const origin = input.inHand ? starts[0] : { x: cue.x, y: cue.y };
    for (const n of targets.slice(0, 4)) {
      const ball = input.balls.find(item => item.n === n && item.on);
      if (!ball) continue;
      for (const [axis, rail] of [['y', HALF_W - R], ['y', -(HALF_W - R)], ['x', HALF_L - R], ['x', -(HALF_L - R)]] as const) {
        const mx = axis === 'x' ? 2 * rail - ball.x : ball.x, my = axis === 'y' ? 2 * rail - ball.y : ball.y;
        const angle = Math.atan2(my - origin.y, mx - origin.x);
        preview.current = { angle, place: input.inHand ? origin : undefined };
        yield;
        const stroke: PoolStroke = { angle, power: strokePower(2.6), spinX: 0, spinY: 0 };
        const called = eight ? POCKETS[0].index : null;
        const outcome = simulate(input, stroke, input.inHand ? origin : undefined, called);
        consider({ ...stroke, place: input.inHand ? origin : undefined, called, kind: 'kick', target: n, pocket: null, score: value(input, outcome) - 1 });
      }
    }
  }
  const final = best as PoolPlan | null;
  if (!final) {
    const target = input.balls.find(ball => ball.on && targets.includes(ball.n));
    const origin = input.inHand ? starts[0] : { x: cue.x, y: cue.y };
    const angle = target ? Math.atan2(target.y - origin.y, target.x - origin.x) : 0;
    return withError({ angle, power: .45, spinX: 0, spinY: 0, place: input.inHand ? origin : undefined, called: eight ? 0 : null, kind: 'kick', target: target?.n ?? null, pocket: null, score: -10 }, profile, random);
  }
  return withError(final, profile, random);
}

/** Time-sliced opponent planning; each simulation is one slice so a frame never stalls. */
export class PoolPlanner {
  private readonly work: Generator<void, PoolPlan, void>;
  private readonly sight: { current: PlannerPreview | null } = { current: null };
  plan: PoolPlan | null = null;
  constructor(input: PlannerInput) { this.work = planShot(input, this.sight); }
  get preview(): PlannerPreview | null { return this.plan ? { angle: this.plan.angle, place: this.plan.place } : this.sight.current; }
  get done(): boolean { return !!this.plan; }
  step(budgetMs: number, now: () => number = () => performance.now()): boolean {
    if (this.plan) return true;
    const until = now() + Math.max(.5, budgetMs);
    do {
      const next = this.work.next();
      if (next.done) { this.plan = next.value; return true; }
    } while (now() < until);
    return false;
  }
}
