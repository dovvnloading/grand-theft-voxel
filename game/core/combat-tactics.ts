import { walkTo } from './actors';
import { traceShot } from './combat';
import { coverPoint, coverSurfaces, coverSurfaceValid, type CoverSurface } from './cover';
import { clearFootSegment } from './foot-navigation';
import { streetLineOfSight } from './street-senses';
import { crossesVehicle, pointVehicleContact } from './vehicle-footprint';
import type { GameState, NpcState, Vec2, WorldDefinition } from './types';

interface CoverPlan {
  kind: 'cover';
  surface: CoverSurface;
  hold: Vec2;
  peek: Vec2;
  phase: 'withdraw' | 'hold' | 'peek';
  arrivedAt: number;
  ready: boolean;
}
interface FlankPlan {
  kind: 'flank';
  goal: Vec2;
}
interface TacticalMind {
  owner: GameState;
  subject: string;
  observed: Vec2;
  observedAt: number;
  touchedAt: number;
  nextThink: number;
  beganAt: number;
  stuck: number;
  plan?: CoverPlan | FlankPlan;
}
interface TacticalBudget {
  tick: number;
  decisions: number;
  actors: Map<NpcState, number>;
}

const minds = new WeakMap<NpcState, TacticalMind>();
const budgets = new WeakMap<GameState, TacticalBudget>();
const MAX_ACTORS = 8;
const MAX_DECISIONS_PER_TICK = 2;
const MEMORY_SECONDS = 3;
const MAX_CANDIDATES = 12;
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const point = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });

function variation(actor: NpcState): number {
  let hash = 0;
  for (const char of actor.id) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  return (hash % 997) / 997;
}

function budgetFor(s: GameState): TacticalBudget {
  let budget = budgets.get(s);
  if (!budget) {
    budget = { tick: -1, decisions: 0, actors: new Map() };
    budgets.set(s, budget);
  }
  if (budget.tick !== s.tick) {
    budget.tick = s.tick;
    budget.decisions = 0;
    for (const [actor, time] of budget.actors) {
      if (s.time - time > 4 || actor.health <= 0 || !s.peds.includes(actor)) {
        budget.actors.delete(actor);
        minds.delete(actor);
      }
    }
  }
  return budget;
}

export function clearCombatTactics(actor: NpcState): void {
  const mind = minds.get(actor);
  if (mind) budgets.get(mind.owner)?.actors.delete(actor);
  minds.delete(actor);
}

/** A renderer hint only. Protection comes from actual positions and shot traces. */
export function combatTacticsPose(actor: NpcState): { inCover: boolean; exposed: boolean; low: boolean } | undefined {
  const mind = minds.get(actor), plan = mind?.plan;
  if (!mind || !plan || plan.kind !== 'cover' || actor.health <= 0 ||
    mind.owner.time - mind.touchedAt > .2 && actor.mode !== 'windup') return;
  // NPCs step around corners. They never claim a smaller hit volume by posing.
  return { inCover: plan.phase !== 'peek' && gap(actor, plan.hold) < .65,
    exposed: plan.phase === 'peek', low: false };
}

function clearGround(s: GameState, actor: NpcState, at: Vec2, w: WorldDefinition): boolean {
  return at.x > w.bounds.minX + .7 && at.x < w.bounds.maxX - .7 &&
    at.z > w.bounds.minZ + .7 && at.z < w.bounds.maxZ - .7 &&
    clearFootSegment(at, at, w, .65) &&
    !s.vehicles.some(car => pointVehicleContact(at, .65, car)) &&
    !s.peds.some(other => other !== actor && other.health > 0 &&
      !['riding', 'safe', 'downed'].includes(other.mode) && gap(other, at) < 1.25);
}

function clearWalk(s: GameState, from: Vec2, to: Vec2, w: WorldDefinition): boolean {
  return clearFootSegment(from, to, w) &&
    !s.vehicles.some(car => crossesVehicle(from, to, car, .6));
}

function reserved(budget: TacticalBudget, actor: NpcState, at: Vec2): boolean {
  for (const other of budget.actors.keys()) {
    if (other === actor) continue;
    const plan = minds.get(other)?.plan;
    if (plan && (plan.kind === 'flank' ? gap(plan.goal, at) < 1.8
      : gap(plan.hold, at) < 1.8 || gap(plan.peek, at) < 1.8)) return true;
  }
  return false;
}

function openShot(s: GameState, actor: NpcState, from: Vec2, target: Vec2, w: WorldDefinition): boolean {
  const distance = gap(from, target);
  if (distance < 4.8 || distance > 24 || !streetLineOfSight(s, from, target, w)) return false;
  const trace = traceShot(s, from, (target.x - from.x) / distance, (target.z - from.z) / distance,
    distance, w, actor.id);
  return trace.distance >= distance - .8;
}

function choosePlan(s: GameState, actor: NpcState, mind: TacticalMind, w: WorldDefinition, budget: TacticalBudget): CoverPlan | FlankPlan | undefined {
  const target = mind.observed;
  // A shielding ray starts inside an NPC subject's body. Exclude that source;
  // player subjects are already omitted by traceShot and keep the original rule.
  const shieldSource = s.peds.some(other => other.id === mind.subject) ? mind.subject : actor.id;
  let inspected = 0, bestScore = Infinity, best: CoverPlan | undefined;
  // Reserve two of the twelve samples for a partner's lateral reposition.
  const coverLimit = MAX_CANDIDATES - 2;
  for (const surface of coverSurfaces(s, w, actor, 10).slice(0, 12)) {
    if (inspected >= coverLimit) break;
    if (surface.height < 1.3 || !coverSurfaceValid(s, surface) ||
      (target.x - surface.center.x) * surface.normal.x + (target.z - surface.center.z) * surface.normal.z >= -.25) continue;
    const preferred = ((actor.x - surface.center.x) * surface.tangent.x +
      (actor.z - surface.center.z) * surface.tangent.z) >= 0 ? 1 : -1;
    for (const side of [preferred, -preferred]) {
      if (inspected++ >= coverLimit) break;
      const hold = coverPoint(surface, side * Math.max(0, surface.halfLength - 1.05));
      const peek = coverPoint(surface, side * (surface.halfLength + .95));
      const travel = gap(actor, hold);
      if (travel > 9 || gap(hold, target) < 6 || !clearGround(s, actor, hold, w) ||
        !clearGround(s, actor, peek, w) || reserved(budget, actor, hold) || reserved(budget, actor, peek) ||
        !clearWalk(s, actor, hold, w) || !clearWalk(s, hold, peek, w) || !openShot(s, actor, peek, target, w)) continue;
      const distance = gap(target, hold);
      const shield = traceShot(s, target, (hold.x - target.x) / distance, (hold.z - target.z) / distance,
        distance, w, shieldSource);
      if (shield.id !== surface.id || shield.kind !== (surface.kind === 'vehicle' ? 'vehicle' : 'world')) continue;
      const score = travel + gap(hold, peek) * .65 + Math.abs(gap(peek, target) - 13) * .13;
      if (score < bestScore) {
        bestScore = score;
        best = { kind: 'cover', surface, hold, peek, phase: 'withdraw', arrivedAt: -1, ready: false };
      }
    }
  }
  if (best) return best;
  const distance = gap(actor, target);
  if (distance < 8 || distance > 24) return;
  // A second armed opponent takes a different lane instead of forming a firing stack.
  const partner = [...budget.actors.keys()].some(other => other !== actor && other.health > 0 &&
    minds.get(other)?.subject === mind.subject && gap(other, actor) < 18 &&
    gap(other, target) < distance + 2);
  if (!partner) return;
  const dx = (target.x - actor.x) / distance, dz = (target.z - actor.z) / distance;
  const preferred = variation(actor) < .5 ? -1 : 1;
  for (const side of [preferred, -preferred]) {
    if (inspected++ >= MAX_CANDIDATES) break;
    const goal = { x: actor.x - dz * side * 3.8, z: actor.z + dx * side * 3.8 };
    if (clearGround(s, actor, goal, w) && !reserved(budget, actor, goal) &&
      clearWalk(s, actor, goal, w) && openShot(s, actor, goal, target, w)) return { kind: 'flank', goal };
  }
}

function move(s: GameState, actor: NpcState, mind: TacticalMind, goal: Vec2, dt: number, w: WorldDefinition, stop = .28): boolean {
  if (!clearWalk(s, actor, goal, w)) {
    mind.plan = undefined; mind.nextThink = s.time + .8; return false;
  }
  const before = point(actor);
  actor.mode = 'chase';
  walkTo(actor, goal, 3.2, dt, s, w, stop);
  mind.stuck = gap(actor, before) < .004 && gap(actor, goal) > .45 ? mind.stuck + dt : 0;
  if (mind.stuck > 1.15) {
    mind.plan = undefined; mind.nextThink = s.time + 1.5; return false;
  }
  return true;
}

/**
 * Returns true while tactics owns this movement/settling frame. Call outside a
 * committed attack, passing a target only when the actor currently sees it.
 * A corner peek returns false only when the normal attack telegraph can begin.
 */
export function stepCombatTactics(s: GameState, actor: NpcState, subject: string,
  observedTarget: Vec2 | null, dt: number, w: WorldDefinition): boolean {
  if (actor.health <= 0 || actor.stunTimer > 0 || ['safe', 'downed', 'retreat', 'riding'].includes(actor.mode)) {
    clearCombatTactics(actor); return false;
  }
  const budget = budgetFor(s);
  let mind = minds.get(actor);
  if (mind && (mind.subject !== subject || mind.owner !== s)) {
    clearCombatTactics(actor); mind = undefined;
  }
  if (!observedTarget && (!mind || s.time - mind.observedAt > MEMORY_SECONDS)) {
    clearCombatTactics(actor); return false;
  }
  if (observedTarget && (gap(actor, observedTarget) < 4.8 || gap(actor, observedTarget) > 32)) {
    clearCombatTactics(actor); return false;
  }
  if (!mind) {
    if (!observedTarget || budget.actors.size >= MAX_ACTORS) return false;
    mind = { owner: s, subject, observed: point(observedTarget), observedAt: s.time,
      touchedAt: s.time, nextThink: s.time, beganAt: s.time, stuck: 0 };
    minds.set(actor, mind);
  }
  mind.touchedAt = s.time;
  budget.actors.set(actor, s.time);
  if (observedTarget) {
    mind.observed = point(observedTarget); mind.observedAt = s.time;
  }
  if (actor.mode === 'windup') return false;

  let plan = mind.plan;
  if (plan && (s.time - mind.beganAt > 9 ||
    plan.kind === 'cover' && (!coverSurfaceValid(s, plan.surface) ||
      observedTarget && (observedTarget.x - plan.surface.center.x) * plan.surface.normal.x +
        (observedTarget.z - plan.surface.center.z) * plan.surface.normal.z > -.1))) {
    mind.plan = undefined; mind.nextThink = s.time + .6; plan = undefined;
  }
  if (!plan && observedTarget && s.time >= mind.nextThink && budget.decisions < MAX_DECISIONS_PER_TICK) {
    budget.decisions++;
    mind.nextThink = s.time + 1 + variation(actor) * .45;
    mind.plan = choosePlan(s, actor, mind, w, budget);
    mind.beganAt = s.time; mind.stuck = 0; plan = mind.plan;
  }
  if (!plan) return false;
  if (plan.kind === 'flank') {
    if (gap(actor, plan.goal) > .4) return move(s, actor, mind, plan.goal, dt, w);
    mind.plan = undefined; mind.nextThink = s.time + 4.5; return false;
  }
  if (plan.phase === 'peek' && plan.ready && actor.attackCooldown > .9) {
    plan.phase = 'withdraw'; plan.arrivedAt = -1; plan.ready = false;
  }
  const peeking = plan.phase === 'peek', goal = peeking ? plan.peek : plan.hold;
  // A peek must reach the exposed point that passed the shot trace; stopping
  // short can leave the actor screened by the edge of a vehicle or wall.
  if (gap(actor, goal) > (peeking ? .12 : .4)) return move(s, actor, mind, goal, dt, w, peeking ? .08 : .28);
  actor.moving = false; actor.mode = 'chase';
  actor.heading = Math.atan2(mind.observed.x - actor.x, actor.z - mind.observed.z);
  if (plan.arrivedAt < 0) plan.arrivedAt = s.time;
  if (plan.phase !== 'peek') {
    plan.phase = 'hold';
    if (s.time - plan.arrivedAt >= .42 &&
      (actor.attackCooldown <= .7 || s.time - mind.observedAt > 1.6)) {
      plan.phase = 'peek'; plan.arrivedAt = -1;
    }
    return true;
  }
  if (!observedTarget) {
    if (s.time - plan.arrivedAt > .45) {
      mind.plan = undefined; mind.nextThink = s.time + 1; return false;
    }
    return true;
  }
  if (actor.attackCooldown > 0) return true;
  plan.ready = true;
  return false;
}
