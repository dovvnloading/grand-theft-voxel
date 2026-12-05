import {
  NIGHT_JOBS,
  nightPoint,
  nightSite,
  type NightJob,
  type NightCast,
  type NightStage,
  type NightPay,
  type NightPropKind,
} from '../night-work';
import { createActor, walkTo, type ActorEmit } from './actors';
import { fight, frozen, setFightingStyle } from './night-combat';
import { clearFootSegment } from './foot-navigation';
import type { GameInput, GameState, NpcState, Objective, Vec2, WorldDefinition } from './types';

export interface NightRun {
  id: string;
  stage: number;
  elapsed: number;
  stageTime: number;
  used: string[];
  work: number;
  lastStroke: number;
  strokeAt: number;
  engaged: boolean;
  lastFoleyAt: number;
  cargoAt?: Vec2;
  carrying?: boolean;
  courierLeg: number;
}
interface Hooks {
  emit: ActorEmit;
  finish(id: string, outcome: string, payout: number): void;
  fail(id: string, reason: string): void;
}
export interface NightPropView extends Vec2 {
  id: string;
  kind: NightPropKind;
  label: string;
  status: 'idle' | 'target' | 'spent' | 'choice';
  progress?: number;
  seated?:boolean;
  seatHeight?:number;
}
export interface NightView {
  id: string;
  title: string;
  phase: string;
  progress: number;
  props: NightPropView[];
  accent: number;
  pressure?: string;
}
const catalog = new Map(NIGHT_JOBS.map((job) => [job.id, job]));
const bodies = new Map<string, NightCast>();
const geometry = new Map<string, Map<string, Vec2>>();
const personId = (id: string, slot: string) => `incident-${id}-${slot}`;
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
for (const job of NIGHT_JOBS) {
  geometry.set(job.id, new Map(job.props.map((prop) => [prop.id, nightPoint(job, prop)])));
  const lead: NightCast = {
    slot: 'contact',
    name: job.contact,
    x: -14,
    z: 6,
    behavior: 'local',
    hp: 85,
    color: job.accent,
  };
  for (const stage of job.stages) {
    for (const actor of stage.cast ?? []) bodies.set(personId(job.id, actor.slot), actor);
    if (stage.alarm) bodies.set(personId(job.id, stage.alarm.slot), stage.alarm);
  }
  bodies.set(personId(job.id, lead.slot), lead);
}
const propAt = (job: NightJob, id: string) => geometry.get(job.id)!.get(id)!;
const person = (s: GameState, job: NightJob, slot: string) => s.peds.find((p) => p.id === personId(job.id, slot))!;
const livingEnemies = (s: GameState) => s.peds.filter((p) => bodies.has(p.id) && p.role === 'incident-hostile' && p.health > 0);
export function nightActor(_s: GameState, id: string) {
  return bodies.get(id);
}
function spawn(s: GameState, job: NightJob, actor: NightCast) {
  const role = actor.behavior === 'local' ? 'incident-local' : 'incident-hostile';
  const p = createActor(personId(job.id, actor.slot), role, nightPoint(job, actor), Math.PI);
  setFightingStyle(p, actor.behavior);
  p.health = actor.hp;
  p.attackCooldown = 0.85;
  s.peds.push(p);
}
function enterStage(s: GameState, job: NightJob, run: NightRun, h: Hooks) {
  const stage = job.stages[run.stage];
  run.stageTime = 0;
  run.work = 0;
  run.engaged = false;
  run.lastStroke = -1;
  run.strokeAt = -1;
  run.courierLeg = 0;
  if (stage.cargo) {
    run.cargoAt = { ...propAt(job, stage.cargo) };
    run.carrying = false;
  }
  for (const actor of stage.cast ?? []) spawn(s, job, actor);
  if (run.stage > 0) h.emit('mission', 'night_beat', { ref: job.id, text: stage.title });
}
export function startNightWork(s: GameState, id: string, _w: WorldDefinition, h: Hooks) {
  const job = catalog.get(id);
  if (!job || s.night.active || s.night.completed[id]) return;
  const run: NightRun = {
    id,
    stage: 0,
    elapsed: 0,
    stageTime: 0,
    used: [],
    work: 0,
    lastStroke: -1,
    strokeAt: -1,
    engaged: false,
    lastFoleyAt: -1,
    courierLeg: 0,
  };
  s.night.active = run;
  spawn(s, job, bodies.get(personId(id, 'contact'))!);
  enterStage(s, job, run, h);
  h.emit('dialogue', 'night_voice', { ref: id, speaker: job.contact, text: job.line, ...nightSite(job) });
}
export function clearNightWork(s: GameState) {
  s.peds = s.peds.filter((p) => !bodies.has(p.id));
  s.combat.statuses = s.combat.statuses.filter((effect) => !bodies.has(effect.targetId));
  s.night.active = null;
}
function advance(s: GameState, job: NightJob, run: NightRun, h: Hooks, ending?: NightPay) {
  if (ending || run.stage === job.stages.length - 1) {
    const result = ending ?? job.pay;
    clearNightWork(s);
    h.finish(job.id, result.outcome, result.payout);
  } else {
    run.stage++;
    enterStage(s, job, run, h);
  }
}
function failed(s: GameState, job: NightJob, reason: string, h: Hooks) {
  clearNightWork(s);
  h.fail(job.id, reason);
}
function signature(job: NightJob, run: NightRun, at: Vec2, h: Hooks) {
  if (job.stages[run.stage].foley && run.elapsed - run.lastFoleyAt >= 0.65) {
    run.lastFoleyAt = run.elapsed;
    h.emit('mission', 'night_foley', { ref: job.id, x: at.x, z: at.z });
  }
}
const pulseCycle = (run: NightRun) => Math.floor(run.stageTime / 2);
const strokeReady = (run: NightRun) => run.stageTime % 2 >= 0.75 && run.lastStroke !== pulseCycle(run);
function activeTargets(
  s: GameState,
  job: NightJob,
  run: NightRun,
  stage: NightStage,
): { id: string; label: string; at: Vec2 }[] {
  if (stage.action === 'carry' && !run.carrying)
    return [{ id: stage.cargo!, label: 'Lift the insulin case', at: run.cargoAt! }];
  if (stage.action === 'fight') return livingEnemies(s).map((p) => ({ id: p.id, label: bodies.get(p.id)!.name, at: p }));
  if (stage.action === 'intercept') {
    const p = person(s, job, stage.people![0]);
    return p ? [{ id: p.id, label: bodies.get(p.id)!.name, at: p }] : [];
  }
  if (stage.action === 'escort') {
    const p = person(s, job, stage.people![0]);
    if (p && gap(s.player, p) > 8) return [{ id: p.id, label: bodies.get(p.id)!.name, at: p }];
  }
  const targetIds = stage.action === 'gate' ? stage.targets.slice(0, 1) : stage.targets;
  return targetIds
    .filter((id) => (stage.action !== 'use' && stage.action !== 'search') || !run.used.includes(id))
    .map((id) => ({ id, label: job.props.find((p) => p.id === id)!.label, at: propAt(job, id) }));
}
function nearest<T extends { at: Vec2 }>(s: GameState, candidates: T[]): T | undefined {
  return candidates.reduce<T | undefined>(
    (best, item) => (!best || gap(s.player, item.at) < gap(s.player, best.at) ? item : best),
    undefined,
  );
}
// One reach rule serves the prompt, the interaction and every sustained action:
// in range and a clear foot path, so a partition never carries an action.
function within(a: Vec2, at: Vec2, range: number, w?: WorldDefinition) {
  return gap(a, at) <= range && (!w || clearFootSegment(a, at, w, 0.05));
}
function currentAction(s: GameState, job: NightJob, run: NightRun, stage: NightStage, w?: WorldDefinition) {
  if (s.player.vehicleId || ['fight', 'escort', 'broadcast'].includes(stage.action)) return;
  const targets = activeTargets(s, job, run, stage);
  const candidates = stage.action === 'gate' ? targets.slice(0, 1) : targets;
  return nearest(s, candidates.filter((item) => within(s.player, item.at, 2.9, w)));
}
function blockedAction(s: GameState, job: NightJob, run: NightRun, stage: NightStage) {
  if (s.player.vehicleId || ['fight', 'escort', 'broadcast'].includes(stage.action)) return false;
  return activeTargets(s, job, run, stage).some((item) => gap(s.player, item.at) <= 2.9);
}
function pressure(s: GameState, job: NightJob, run: NightRun, stage: NightStage): string | undefined {
  if (job.deadline) return `${Math.max(0, Math.ceil(job.deadline - run.elapsed))}s · Cold stock`;
  switch (stage.action) {
    case 'pulse':
      return `${strokeReady(run) ? 'READY' : 'Wait'} · ${run.work}/${stage.strokes} strokes`;
    case 'broadcast':
      return `${run.engaged ? 'On air' : 'Off air'} · ${Math.floor(run.work)}/${stage.seconds}s`;
    case 'gate':
      return `Lift ${Math.round(run.work * 100)}% · ${crossed(s, job, stage)}/${stage.people!.length} through`;
    case 'fight':
      return `${livingEnemies(s).length} still standing`;
    case 'intercept':
      return `${Math.ceil(gap(person(s, job, stage.people![0]), propAt(job, stage.targets[0])))} m to corner`;
    case 'escort': {
      const ally = person(s, job, stage.people![0]);
      return `${bodies.get(ally.id)!.name} · ${Math.ceil(ally.health)} HP`;
    }
    case 'choose':
      return 'Choose a handoff';
    default:
      return stage.targets.length > 1 && stage.action === 'use'
        ? `${stage.targets.filter((id) => run.used.includes(id)).length}/${stage.targets.length} checked`
        : undefined;
  }
}
export function nightView(s: GameState): NightView | null {
  const run = s.night.active,
    id = run?.id ?? s.night.offer?.id,
    job = id && catalog.get(id);
  if (!job) return null;
  if (!run)
    return {
      id: job.id,
      title: job.title,
      phase: 'Street lead',
      progress: 0,
      accent: job.accent,
      props: [{ id: 'contact', kind: 'contact', label: job.contact, status: 'target', ...nightSite(job) }],
    };
  const stage = job.stages[run.stage];
  return {
    id: job.id,
    title: job.title,
    phase: stage.title,
    progress: run.stage / job.stages.length,
    accent: job.accent,
    pressure: pressure(s, job, run, stage),
    props: job.props.map((p) =>
      p.id === stage.cargo
        ? {
            id: p.id,
            kind: p.kind,
            label: 'Insulin case',
            ...(run.carrying
              ? { x: s.player.x + Math.cos(s.player.heading) * 0.46, z: s.player.z + Math.sin(s.player.heading) * 0.46 }
              : run.cargoAt!),
            status: run.carrying ? 'idle' : 'target',
          }
        : {
            id: p.id,
            kind: p.kind,
            label: p.label,
            ...propAt(job, p.id),
            status:
              stage.targets.includes(p.id) && (!run.used.includes(p.id) || stage.action === 'broadcast')
                ? stage.action === 'choose' || stage.action === 'search'
                  ? 'choice'
                  : 'target'
                : run.used.includes(p.id)
                  ? 'spent'
                  : 'idle',
          },
    ),
  };
}
export function nightObjective(s: GameState): Objective | null {
  const run = s.night.active;
  if (!run) return null;
  const job = catalog.get(run.id)!,
    stage = job.stages[run.stage],
    target = nearest(s, activeTargets(s, job, run, stage));
  return {
    title: stage.title,
    detail: stage.detail,
    label: target?.label ?? job.title,
    target: target ? { x: target.at.x, z: target.at.z } : null,
    progress: run.stage / job.stages.length,
  };
}
export function nightBroadcast(s: GameState): { at: Vec2; time: number; live: boolean } | undefined {
  const run = s.night.active;
  if (run?.id !== 'dead-air') return;
  const job = catalog.get(run.id)!;
  if (job.stages[run.stage].action === 'broadcast') return { at: propAt(job, 'mic'), time: run.work, live: run.engaged };
}
/** Without a world the prompt can only rank by distance; gameplay always passes it. */
export function nightPrompt(s: GameState, w?: WorldDefinition): string | null {
  const run = s.night.active;
  if (!run) return null;
  const job = catalog.get(run.id)!,
    stage = job.stages[run.stage],
    action = currentAction(s, job, run, stage, w);
  if (!action) return blockedAction(s, job, run, stage) ? 'No clear way through from here' : null;
  if (stage.action === 'intercept') return `Grab ${action.label}`;
  if (stage.action === 'carry') return run.carrying ? 'Set the insulin on ice' : 'Lift the insulin case';
  if (stage.action === 'pulse') return `${action.label} · ${strokeReady(run) ? 'READY' : 'Wait for the stroke'}`;
  if (stage.action === 'gate') return run.engaged ? 'Keep the crank turning' : 'Engage the lift crank';
  return action.label;
}

function armed(s: GameState) {
  return s.combat.equipped !== 'unarmed' || s.arsenal.equipped !== 'unarmed';
}
export function useNightWork(s: GameState, w: WorldDefinition, h: Hooks): boolean {
  const run = s.night.active;
  if (!run) return false;
  const job = catalog.get(run.id)!,
    stage = job.stages[run.stage],
    item = currentAction(s, job, run, stage, w);
  if (!item) return false;
  if (job.bareKnuckle && armed(s)) {
    h.emit('mission', 'night_beat', { ref: job.id, text: 'Mick points at the sign. Empty hands in the ring.' });
    return true;
  }
  switch (stage.action) {
    case 'carry':
      if (run.carrying) advance(s, job, run, h);
      else {
        run.carrying = true;
        h.emit('mission', 'night_beat', { ref: job.id, text: 'Case in hand. Walk it to the cart.' });
      }
      break;
    case 'choose':
      advance(s, job, run, h, stage.choices![item.id]);
      break;
    case 'pulse':
      if (!strokeReady(run)) {
        h.emit('mission', 'night_beat', { ref: job.id, text: 'Missed the stroke. Watch for READY.' });
        return true;
      }
      run.lastStroke = pulseCycle(run);
      run.strokeAt = run.stageTime;
      run.work++;
      signature(job, run, item.at, h);
      if (run.work >= stage.strokes!) {
        run.used.push(item.id);
        advance(s, job, run, h);
      }
      break;
    case 'gate':
      if (!run.engaged) signature(job, run, item.at, h);
      run.engaged = true;
      break;
    case 'intercept': {
      const runner = person(s, job, stage.people![0]);
      runner.mode = 'safe';
      runner.moving = false;
      signature(job, run, item.at, h);
      advance(s, job, run, h);
      break;
    }
    case 'search':
      run.used.push(item.id);
      if (item.id !== stage.correct) {
        if (job.deadline) run.elapsed += 8;
        if (stage.alarm) spawn(s, job, stage.alarm);
        h.emit('mission', 'night_beat', { ref: job.id, text: stage.wrong });
        break;
      }
      signature(job, run, item.at, h);
      advance(s, job, run, h);
      break;
    case 'use':
      run.used.push(item.id);
      signature(job, run, item.at, h);
      if (stage.targets.every((id) => run.used.includes(id))) advance(s, job, run, h);
      else h.emit('mission', 'night_beat', { ref: job.id, text: item.label + ' · checked' });
      break;
  }
  return true;
}

function gateDest(job: NightJob, stage: NightStage, index: number): Vec2 {
  const p = propAt(job, stage.targets[1]);
  return { x: p.x, z: p.z + index * 1.8 };
}
function crossed(s: GameState, job: NightJob, stage: NightStage): number {
  return stage.people!.filter((slot, i) => gap(person(s, job, slot), gateDest(job, stage, i)) < 1.4).length;
}

export function stepNightWork(s: GameState, input: GameInput, dt: number, w: WorldDefinition, h: Hooks) {
  const run = s.night.active;
  if (!run) return;
  const job = catalog.get(run.id)!,
    stage = job.stages[run.stage];
  run.elapsed += dt;
  run.stageTime += dt;
  if (gap(s.player, nightSite(job)) > 115) return failed(s, job, 'You left the block. The job folded.', h);
  if (job.deadline && run.elapsed >= job.deadline)
    return failed(s, job, 'The cold stock spoiled before it reached the cart.', h);
  if (job.bareKnuckle && run.stage > 0 && (armed(s) || s.player.vehicleId))
    return failed(s, job, 'House rule broken. Mick calls the fight and keeps the purse.', h);
  const casualty = s.peds.find((p) => bodies.has(p.id) && p.role === 'incident-local' && p.health <= 0);
  if (casualty) return failed(s, job, `${bodies.get(casualty.id)!.name} went down. The job is over.`, h);
  // The scene plays on while the lead swims, but walking an ally out, holding the mic and
  // cranking the gate all wait for dry land.
  const afoot = !s.player.vehicleId && !s.player.swimming;
  const cast = (stage.people ?? []).map((slot) => person(s, job, slot));
  const escorts = stage.action === 'escort' || stage.action === 'gate' ? cast : [];
  const enemies = livingEnemies(s);
  if (job.id === 'dead-air' && (run.stage > 0 || run.work > 0)) {
    const june = person(s, job, 'contact'),
      mic = propAt(job, 'mic');
    if (!frozen(s, june)) {
      june.mode = 'following';
      walkTo(june, { x: mic.x, z: mic.z - 1.2 }, 3.85, dt, s, w, 0.35);
    }
  }
  for (const enemy of enemies) fight(s, enemy, escorts, dt, w, h.emit);
  if (s.player.health <= 0) return;
  switch (stage.action) {
    case 'carry':
      if (
        run.carrying &&
        (s.player.sprinting ||
          input.attack ||
          s.foot.dodgeTimer > 0 ||
          s.player.vehicleId ||
          s.player.damageCooldown > 0.25)
      ) {
        run.carrying = false;
        run.cargoAt = { x: s.player.x, z: s.player.z };
        h.emit('mission', 'night_beat', { ref: job.id, text: 'The insulin case slipped. Pick it up.' });
      }
      break;
    case 'fight':
      if (!enemies.length) advance(s, job, run, h);
      break;
    case 'escort': {
      const ally = cast[0],
        exit = propAt(job, stage.targets[0]);
      if (!frozen(s, ally) && afoot && gap(s.player, ally) <= 8) {
        ally.mode = 'following';
        walkTo(ally, exit, 2.65, dt, s, w, 0.5);
      }
      if (gap(ally, exit) < 1.35) advance(s, job, run, h);
      break;
    }
    case 'intercept': {
      const runner = cast[0],
        exit = propAt(job, stage.targets[0]);
      if (runner.health <= 0) {
        signature(job, run, runner, h);
        advance(s, job, run, h);
        break;
      }
      const turn = stage.route?.[run.courierLeg];
      const waypoint = turn ? nightPoint(job, turn) : exit;
      if (!frozen(s, runner)) {
        runner.mode = 'chase';
        walkTo(runner, waypoint, run.stageTime < 3 ? 7.2 : 5.7, dt, s, w, 0.45);
      }
      if (turn && gap(runner, waypoint) < 1.1) run.courierLeg++;
      if (gap(runner, exit) < 1) failed(s, job, `${bodies.get(runner.id)!.name} made the corner and disappeared.`, h);
      break;
    }
    case 'broadcast': {
      const mic = propAt(job, stage.targets[0]);
      run.engaged =
        afoot &&
        within(s.player, mic, 8, w) &&
        within(person(s, job, 'contact'), mic, 2.3, w) &&
        !enemies.some((p) => !frozen(s, p) && gap(p, mic) < 4.4);
      if (run.engaged) run.work += dt;
      if (run.work >= stage.seconds!) advance(s, job, run, h);
      break;
    }
    case 'gate': {
      const crank = propAt(job, stage.targets[0]);
      const turning = run.engaged && afoot && within(s.player, crank, 3, w);
      run.work = Math.min(1, Math.max(0, run.work + dt * (turning ? 0.65 : -0.32)));
      if (run.work >= 0.48)
        for (const [index, ally] of cast.entries()) {
          if (frozen(s, ally)) continue;
          ally.mode = 'following';
          walkTo(ally, gateDest(job, stage, index), index === 0 ? 3.8 : 3.05, dt, s, w, 0.55);
        }
      if (crossed(s, job, stage) === cast.length) advance(s, job, run, h);
      break;
    }
  }
}
