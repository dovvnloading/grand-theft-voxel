import type { GameInput, GameState } from './core/types';
import type { PoolBall, PoolCommand, PoolImpact, PoolIntent, PoolMatch, PoolPresentation, PoolSide } from './pool-types';
import { HEAD_SPOT, POCKETS, POOL, nearestPlacement, placementReason } from './pool-table';
import { cloneBalls, traceAim } from './core/pool-physics';
import { PoolPlanner, type PoolPlan } from './core/pool-ai';
import { poolOnEight, poolShootReason, poolTargets } from './core/pool';
import { poolRegular, regularProfile } from './pool-regulars';

/** `clicks` counts mouse presses on the table, so a click that starts and ends between two frames still lands. */
export interface PoolPointer { at: { x: number; y: number } | null; held: boolean; aim: boolean; touch: boolean; clicks: number }
export interface PoolLinks {
  command(command: PoolCommand): { ok: boolean; message: string };
  ready(side: PoolSide): boolean;
  impact(impact: PoolImpact): void;
  portrait(): boolean;
}
type Swing = { stage: 'back' | 'pause' | 'forward' | 'follow'; at: number; side: PoolSide; angle: number; power: number; spinX: number; spinY: number; called: number | null; intent: PoolIntent; anchor: { x: number; y: number } };
type Turn = { key: string; planner: PoolPlanner; until: number; stage: 'think' | 'walk' | 'practice' | 'swing'; at: number; waggles: number; plan: PoolPlan | null };
type Queued = 'strike' | 'place' | 'pocket' | 'guide' | 'concede';

const BACK = .3, PAUSE = .07, FOLLOW = .6, PULL = .45;
const backGap = (power: number) => .035 + .15 * power;
const forwardTime = (power: number) => .17 - .09 * power;
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const hash = (seed: number) => { let x = seed | 0 || 1; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; };

/** The player's cue and the opponent's turn, run on the client. Everything that changes the rack goes through `command`. */
export class PoolController {
  angle = 0; power = .45; spinX = 0; spinY = 0; guide: 0 | 1 | 2 = 1;
  called: number | null = null; hover: number | null = null;
  locked = false; pulling = false; ready = false; placing = false; onEight = false;
  notice = ''; noticeUntil = 0;
  device: 'mouse' | 'keys' | 'pad' | 'touch' = 'mouse';
  private manualCall = false; private turnKey = ''; private matchSeed = -1; private impactSerial = 0; private clock = 0;
  private swing: Swing | null = null; private turn: Turn | null = null;
  private spot: { x: number; y: number } | null = null;
  private press: { x: number; y: number; before: number } | null = null;
  private pointerAngle: number | null = null; private lastAt: { x: number; y: number } | null = null;
  private wasHeld = false; private wasAim = false; private holding = 0; private lastClicks = 0;
  /** The player is carrying the cue ball. The table keeps ball in hand until the stroke, so this tracks whether it is set down. */
  private carrying = false; private stickPeak = 0; private stickRest = 0;
  private concedeAt = -Infinity; private queued: Queued | null = null; private nudges = 0;

  nudge(steps: number): void { this.nudges += steps; }
  act(action: Queued): void { this.queued = action; }
  setPower(value: number): void { this.power = clamp01(value); this.device = 'touch'; }
  setSpin(x: number, y: number): void { const r = Math.hypot(x, y), k = r > .5 ? .5 / r : 1; this.spinX = x * k; this.spinY = y * k; }
  get gap(): number { return this.pulling ? backGap(this.power) : .05; }

  private reset(): void { this.swing = null; this.turn = null; this.turnKey = ''; this.pulling = false; this.press = null; this.spot = null; }
  private notify(text: string): void { this.notice = text; this.noticeUntil = this.clock + 3.5; }

  frame(s: GameState, input: GameInput, pointer: PoolPointer, pad: boolean, links: PoolLinks): PoolPresentation | null {
    const match = s.venue?.pool;
    if (!match) { this.reset(); return null; }
    if (match.seed !== this.matchSeed) { this.matchSeed = match.seed; this.impactSerial = match.impactSerial; this.reset(); this.clock = match.clock; }
    const dt = Math.min(.1, Math.max(0, match.clock - this.clock)); this.clock = match.clock;
    for (const impact of match.impacts) if (impact.serial > this.impactSerial) { this.impactSerial = impact.serial; links.impact(impact); }
    this.device = pointer.touch ? 'touch' : pad ? 'pad' : input.moveX || input.moveZ ? 'keys' : pointer.at && this.lastAt && Math.hypot(pointer.at.x - this.lastAt.x, pointer.at.y - this.lastAt.y) > .002 ? 'mouse' : this.device;
    const cue = match.balls.find(ball => ball.n === 0)!;
    if (match.phase === 'aim' && `${match.rack}:${match.shots}` !== this.turnKey) { this.turnKey = `${match.rack}:${match.shots}`; this.beginTurn(match, cue); }
    let view: PoolPresentation = { shooter: null, down: false, angle: this.angle, gap: .06, spinX: 0, spinY: 0, guide: null, placing: null,
      pockets: { show: false, called: null, hover: null }, targets: [], anchor: null };
    this.placing = false; this.onEight = false; this.ready = false;
    if (this.swing) view = this.swinging(match, links, view);
    else if (match.phase === 'rolling') view = { ...view, shooter: match.stroke?.side ?? match.turn };
    else if (match.phase === 'aim') view = match.turn === 'player' ? this.aim(match, cue, input, pointer, pad, links, view, dt) : this.think(match, links, view);
    this.wasHeld = pointer.held; this.wasAim = pointer.aim; this.lastAt = pointer.at; this.lastClicks = pointer.clicks;
    this.queued = null; this.nudges = 0;
    return view;
  }

  private beginTurn(match: PoolMatch, cue: PoolBall): void {
    this.carrying = !!match.inHand; this.manualCall = false; this.called = null; this.spinX = 0; this.spinY = 0; this.locked = false; this.pulling = false; this.press = null; this.pointerAngle = null;
    this.spot = match.inHand ? (cue.on && !placementReason(match.balls, cue.x, cue.y, match.inHand) ? { x: cue.x, y: cue.y } : nearestPlacement(match.balls, HEAD_SPOT.x, HEAD_SPOT.y, match.inHand)) : null;
    const from = this.spot ?? cue, targets = poolTargets(match, match.turn);
    let best = Infinity;
    for (const ball of match.balls) if (ball.on && targets.includes(ball.n)) {
      const distance = Math.hypot(ball.x - from.x, ball.y - from.y);
      if (distance < best) { best = distance; this.angle = Math.atan2(ball.y - from.y, ball.x - from.x); }
    }
  }

  /** The stroke: back, a beat, through the ball, and a held follow-through. Contact sends the shot. */
  private swinging(match: PoolMatch, links: PoolLinks, view: PoolPresentation): PoolPresentation {
    const swing = this.swing!, t = match.clock - swing.at, full = backGap(swing.power);
    let gap = full;
    if (swing.stage === 'back') { gap = .035 + (full - .035) * Math.min(1, t / BACK); if (t >= BACK) { swing.stage = 'pause'; swing.at = match.clock; } }
    else if (swing.stage === 'pause') { if (t >= PAUSE) { swing.stage = 'forward'; swing.at = match.clock; } }
    else if (swing.stage === 'forward') {
      const u = Math.min(1, t / forwardTime(swing.power));
      gap = full * (1 - u * u);
      if (u >= 1) {
        const stroke = { angle: swing.angle, power: swing.power, spinX: swing.spinX, spinY: swing.spinY };
        let result = links.command({ kind: 'shoot', side: swing.side, stroke, called: swing.called, intent: swing.intent });
        if (!result.ok && swing.side === 'opponent') result = links.command({ kind: 'shoot', side: 'opponent', stroke, called: swing.called ?? 0, intent: swing.intent });
        if (!result.ok) { this.swing = null; this.turn = null; if (swing.side === 'player') this.notify(result.message); return view; }
        swing.stage = 'follow'; swing.at = match.clock; gap = 0;
      }
    } else { gap = -.03 * Math.min(1, t / .12); if (t >= FOLLOW) this.swing = null; }
    return { ...view, shooter: swing.side, down: true, angle: swing.angle, gap, spinX: swing.spinX, spinY: swing.spinY, anchor: swing.anchor };
  }

  private aim(match: PoolMatch, cue: PoolBall, input: GameInput, pointer: PoolPointer, pad: boolean, links: PoolLinks, view: PoolPresentation, dt: number): PoolPresentation {
    const clicked = pointer.clicks !== this.lastClicks && !this.wasHeld;
    const pressed = (pointer.held || clicked) && !this.wasHeld, released = !pointer.held && (this.wasHeld || clicked), mouse = !pad && !pointer.touch;
    if (pointer.aim && !this.wasAim && mouse) this.locked = !this.locked;
    if (input.weaponCycle || this.queued === 'guide') this.guide = ((this.guide + 1) % 3) as 0 | 1 | 2;
    if (input.reload || this.queued === 'concede') {
      if (match.clock - this.concedeAt < 2.5) { const result = links.command({ kind: 'concede' }); if (!result.ok) this.notify(result.message); return view; }
      this.concedeAt = match.clock; this.notify(match.opponent ? 'Press again to concede the rack.' : 'Press again to put the cue back.');
    }
    const portrait = links.portrait(), right = portrait ? { x: 0, y: -1 } : { x: 1, y: 0 }, up = portrait ? { x: 1, y: 0 } : { x: 0, y: 1 };
    if (match.inHand && !this.carrying && (input.interact || this.queued === 'place')) { this.carrying = true; this.spot = { x: cue.x, y: cue.y }; this.pulling = false; this.press = null; return { ...view, shooter: 'player' }; }
    if (match.inHand && this.carrying) {
      // Ball in hand: the pointer or the stick carries the cue ball; a click, E or Y sets it down.
      const zone = match.inHand, R = POOL.radius;
      this.placing = true;
      if (!this.spot) this.spot = nearestPlacement(match.balls, HEAD_SPOT.x, HEAD_SPOT.y, zone);
      const overCloth = pointer.at && Math.abs(pointer.at.x) < POOL.length / 2 && Math.abs(pointer.at.y) < POOL.width / 2;
      if (pointer.at && overCloth && (pointer.touch || this.device === 'mouse')) this.spot = { ...pointer.at };
      if (input.moveX || input.moveZ) {
        const step = (input.sprint ? .15 : .55) * dt;
        this.spot = { x: this.spot.x + (input.moveX * right.x - input.moveZ * up.x) * step, y: this.spot.y + (input.moveX * right.y - input.moveZ * up.y) * step };
      }
      this.spot = { x: Math.max(-POOL.length / 2 + R, Math.min(POOL.length / 2 - R, this.spot.x)), y: Math.max(-POOL.width / 2 + R, Math.min(POOL.width / 2 - R, this.spot.y)) };
      const legal = !placementReason(match.balls, this.spot.x, this.spot.y, zone);
      if (input.interact || this.queued === 'place' || (released && mouse)) {
        const target = legal ? this.spot : nearestPlacement(match.balls, this.spot.x, this.spot.y, zone);
        const result = links.command({ kind: 'place', side: 'player', x: target.x, y: target.y });
        if (!result.ok) this.notify(result.message);
        else { this.spot = null; this.pointerAngle = null; this.carrying = false; }
      }
      return { ...view, shooter: 'player', placing: this.spot ? { ...this.spot, legal, zone } : null };
    }
    const ready = this.ready = links.ready('player'), onEight = this.onEight = poolOnEight(match, 'player'), targets = poolTargets(match, 'player');
    // Aim: the pointer leads, Shift slows it, keys and the stick turn it, the wheel nudges and locks it.
    if (pointer.at && !this.pulling && !this.locked && Math.hypot(pointer.at.x - cue.x, pointer.at.y - cue.y) > 2.2 * POOL.radius) {
      const toward = Math.atan2(pointer.at.y - cue.y, pointer.at.x - cue.x);
      if (this.pointerAngle !== null && input.sprint && !pointer.touch) this.angle = wrap(this.angle + wrap(toward - this.pointerAngle) * .1);
      else if (this.pointerAngle === null || Math.abs(wrap(toward - this.pointerAngle)) > 1e-5) this.angle = toward;
      this.pointerAngle = toward;
    }
    const spinning = !!input.sneak;
    if (!spinning && input.moveX) {
      this.holding += dt;
      const rate = (input.sprint ? .045 : .42) * (1 + Math.min(2.5, this.holding * 1.6)) * (pad ? input.moveX * input.moveX : 1);
      this.angle = wrap(this.angle - Math.sign(input.moveX) * rate * dt);
    } else this.holding = 0;
    if (this.nudges) { this.angle = wrap(this.angle - this.nudges * .0025); this.locked = true; }
    if (spinning) this.setSpin(this.spinX + input.moveX * dt * .9, this.spinY - input.moveZ * dt * .9);
    else if (input.moveZ && !pad) this.power = clamp01(this.power - input.moveZ * dt * .6);
    // The eight needs a called pocket: it follows the aim until one is picked by hand.
    this.hover = onEight && pointer.at ? this.pocketAt(pointer.at) : null;
    if (onEight && (input.command || this.queued === 'pocket')) { this.called = ((this.called ?? -1) + 1) % POCKETS.length; this.manualCall = true; }
    if (onEight && !this.manualCall) {
      const trace = traceAim(match.balls, cue.x, cue.y, this.angle), eight = match.balls.find(ball => ball.n === 8);
      if (trace.kind === 'ball' && trace.target === 8 && eight && trace.objX !== undefined && trace.objY !== undefined) {
        let best = -2;
        for (const pocket of POCKETS) {
          const dx = pocket.x - eight.x, dy = pocket.y - eight.y, along = (dx * trace.objX + dy * trace.objY) / Math.hypot(dx, dy);
          if (along > best) { best = along; this.called = pocket.index; }
        }
      }
    }
    // Strokes: pull the mouse back and release, pull the right stick back and flick it, or set power and press Space, B or STRIKE.
    if (mouse) {
      if (pressed && pointer.at) {
        const pocket = onEight ? this.pocketAt(pointer.at) : null;
        if (pocket !== null) { this.called = pocket; this.manualCall = true; }
        else if (ready) { this.press = { ...pointer.at, before: this.power }; this.pulling = true; }
        else this.notify('Getting down on the shot.');
      }
      if (this.pulling && this.press && pointer.held && pointer.at)
        this.power = clamp01(((this.press.x - pointer.at.x) * Math.cos(this.angle) + (this.press.y - pointer.at.y) * Math.sin(this.angle)) / PULL);
      if (released && this.pulling && this.press) {
        const before = this.press.before; this.pulling = false; this.press = null;
        if (this.power >= .02) this.strike(match, cue, this.power); else this.power = before;
      }
    }
    if (pad) {
      const stick = input.aimZ ?? 0;
      if (stick > .06 && ready) { this.stickPeak = Math.max(this.stickPeak, stick); this.pulling = true; this.power = clamp01(this.stickPeak); this.stickRest = 0; }
      else if (stick < -.45 && this.stickPeak > .08) { this.pulling = false; this.strike(match, cue, this.stickPeak); this.stickPeak = 0; }
      else if (this.stickPeak > 0 && (this.stickRest += dt) > .5) { this.pulling = false; this.stickPeak = 0; }
    }
    if ((input.dodge || this.queued === 'strike') && !this.pulling) {
      if (ready) this.strike(match, cue, Math.max(.05, this.power)); else this.notify('Getting down on the shot.');
    }
    return { ...view, shooter: 'player', down: true, angle: this.angle, gap: this.gap, spinX: this.spinX, spinY: this.spinY, guide: this.guide,
      pockets: { show: onEight, called: this.called, hover: this.hover }, targets };
  }

  private strike(match: PoolMatch, cue: PoolBall, power: number): void {
    const called = this.onEight ? this.called : null, reason = poolShootReason(match, 'player', called);
    if (reason) { this.notify(reason); return; }
    this.swing = { stage: 'back', at: match.clock, side: 'player', angle: this.angle, power: clamp01(power), spinX: this.spinX, spinY: this.spinY, called, intent: 'player', anchor: { x: cue.x, y: cue.y } };
  }

  private pocketAt(at: { x: number; y: number }): number | null {
    let found: number | null = null, best = .11;
    for (const pocket of POCKETS) { const distance = Math.hypot(at.x - pocket.x, at.y - pocket.y); if (distance < best) { best = distance; found = pocket.index; } }
    return found;
  }

  /** The opponent studies the table while the planner works, places the ball if it is theirs, gets down, waggles and plays. */
  private think(match: PoolMatch, links: PoolLinks, view: PoolPresentation): PoolPresentation {
    const regular = match.opponent ? poolRegular(match.opponent) : undefined;
    if (!regular) return view;
    const key = `${match.rack}:${match.shots}`;
    if (this.turn?.key !== key) {
      const profile = regularProfile(regular, match.serious), seed = (match.seed ^ Math.imul(match.rack, 7919) ^ Math.imul(match.shots + 1, 104729)) >>> 0;
      const planner = new PoolPlanner({ balls: cloneBalls(match.balls), rules: { open: match.rules.open, groups: { ...match.rules.groups } }, side: 'opponent', inHand: match.inHand, isBreak: match.isBreak, profile, seed });
      this.turn = { key, planner, until: match.clock + profile.think[0] + (profile.think[1] - profile.think[0]) * hash(seed), stage: 'think', at: match.clock, waggles: 2 + seed % 2, plan: null };
    }
    const turn = this.turn;
    if (!turn.planner.done) turn.planner.step(4);
    if (turn.stage === 'think') {
      if (!turn.planner.done || match.clock < turn.until) return { ...view, shooter: 'opponent', angle: turn.planner.preview?.angle ?? view.angle };
      const plan = turn.plan = turn.planner.plan!;
      if (match.inHand) {
        const want = plan.place ?? nearestPlacement(match.balls, HEAD_SPOT.x, HEAD_SPOT.y, match.inHand);
        if (!links.command({ kind: 'place', side: 'opponent', x: want.x, y: want.y }).ok) {
          const near = nearestPlacement(match.balls, want.x, want.y, match.inHand);
          links.command({ kind: 'place', side: 'opponent', x: near.x, y: near.y });
        }
      }
      turn.stage = 'walk'; turn.at = match.clock;
    }
    const plan = turn.plan!, base = { ...view, shooter: 'opponent' as const, down: true, angle: plan.angle, gap: .06, spinX: plan.spinX, spinY: plan.spinY };
    if (turn.stage === 'walk' && (links.ready('opponent') || match.clock - turn.at > 6)) { turn.stage = 'practice'; turn.at = match.clock; }
    if (turn.stage === 'practice') {
      const u = (match.clock - turn.at) / .62;
      if (u < turn.waggles) return { ...base, gap: .045 + .055 * (1 - Math.cos(u * Math.PI * 2)) / 2 };
      const cue = match.balls.find(ball => ball.n === 0)!;
      this.swing = { stage: 'back', at: match.clock, side: 'opponent', angle: plan.angle, power: plan.power, spinX: plan.spinX, spinY: plan.spinY, called: plan.called, intent: plan.kind, anchor: { x: cue.x, y: cue.y } };
      turn.stage = 'swing';
    }
    return base;
  }
}
