import { INDUSTRIAL_BARKS, INDUSTRIAL_CUES, INDUSTRIAL_MISSIONS } from '../industrial-content';
import { INDUSTRIAL_CRANE, INDUSTRIAL_POINTS, INDUSTRIAL_SITES } from '../industrial-world';
import { activeProtagonist } from '../protagonists';
import type { IndustrialAssignment, IndustrialCast, IndustrialChoice, IndustrialCraneState, IndustrialHooks,
  IndustrialLoad, IndustrialMission, IndustrialProgress, IndustrialRun, IndustrialStage, IndustrialState, IndustrialTarget, IndustrialView } from '../industrial-types';
import { createActor, walkTo } from './actors';
import { cityCanStart } from './city-life';
import { crimePlayerBusy } from './city-crime';
import { clearFootSegment } from './foot-navigation';
import { fight, frozen, setFightingStyle } from './night-combat';
import { pointVehicleContact } from './vehicle-footprint';
import type { GameInput, GameState, Objective, Vec2, WorldDefinition } from './types';

export const INDUSTRIAL_REPEAT_LIMIT = 10_000;
const PREFIX = 'industrial-actor-';
const missions = new Map(INDUSTRIAL_MISSIONS.map(mission => [mission.id, mission]));
const cues = new Map(INDUSTRIAL_CUES.map(cue => [cue.id, cue]));
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const point = (at: Vec2): Vec2 => ({ x: at.x, z: at.z });
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const site = (id: string) => INDUSTRIAL_SITES[id as keyof typeof INDUSTRIAL_SITES];
const board = (mission: IndustrialMission): Vec2 => site(mission.siteId).board;
const actorId = (run: IndustrialAssignment, id: string) => `${PREFIX}${run.id}-${id}`;
const actor = (s: GameState, run: IndustrialAssignment, id: string) => s.peds.find(p => p.id === actorId(run, id));
export const industrialMission = (id?: string | null) => id ? missions.get(id) : undefined;
export const industrialOperating = (s: GameState): boolean => !!s.industrial?.active?.crane?.operating;
export const industrialCarrying = (s: GameState): boolean => !!s.industrial?.active?.carrying;

function freshRun(assignment: IndustrialAssignment): IndustrialRun {
  return { ...assignment, stageTime: 0, used: [], work: 0, working: null, crane: null, cargo: null, carrying: false,
    lastHealth: 100, warningTime: 0, stageCondition: assignment.condition, controlInteractHeld: false, barks: [], witnessHealth: null };
}
export function createIndustrialState(progress?: IndustrialProgress): IndustrialState {
  return { version: 1, completed: structuredClone(progress?.completed ?? {}), totalEarned: progress?.totalEarned ?? 0,
    tracked: progress?.tracked ?? null, active: progress?.active ? freshRun(progress.active) : null };
}
export function snapshotIndustrial(industrial: IndustrialState): IndustrialProgress {
  const run = industrial.active;
  return { version: 1, completed: structuredClone(industrial.completed), totalEarned: industrial.totalEarned,
    tracked: industrial.tracked, active: run ? { id: run.id, stage: run.stage, condition: run.stageCondition } : null };
}
function clearCast(s: GameState): void {
  s.peds = s.peds.filter(p => !p.id.startsWith(PREFIX));
  s.combat.statuses = s.combat.statuses.filter(effect => !effect.targetId.startsWith(PREFIX));
}
function emitCues(ids: readonly string[] | undefined, h: IndustrialHooks): void {
  for (const id of ids ?? []) {
    const cue = cues.get(id);
    if (cue) h.emit('dialogue', 'industrial_line', { ref: id, speaker: cue.speaker, text: cue.text });
  }
}
function bark(s: GameState, key: string, h: IndustrialHooks): void {
  const c = current(s); if (!c || c.run.barks.includes(key)) return;
  // The forewoman supervises ordinary shifts; she is absent from Sallow's off-book work.
  if (key.startsWith('crane-') && !c.mission.repeatable && !['first-bell', 'taking-the-strain'].includes(c.mission.id)) return;
  c.run.barks.push(key); emitCues(INDUSTRIAL_BARKS[key], h);
}
function stageCrane(stage: Extract<IndustrialStage, { action: 'crane' }>, condition: number): IndustrialCraneState {
  const load = stage.loads[0];
  return { siteId: stage.siteId, x: load.from.x, z: load.from.z, height: 5, swayX: 0, swayZ: 0,
    velocityX: 0, velocityZ: 0, swayVelocityX: 0, swayVelocityZ: 0, operating: false,
    cargo: { id: load.id, label: load.label, ...point(load.from), height: 0, attached: false, condition, width: load.width ?? 2.8, depth: load.depth ?? 1.8 },
    loadIndex: 0, totalLoads: stage.loads.length, grounded: 0, fallSpeed: 0 };
}
function enterStage(s: GameState, w: WorldDefinition, h?: IndustrialHooks): void {
  const run = s.industrial.active, mission = industrialMission(run?.id);
  if (!run || !mission) return;
  const stage = mission.stages[run.stage];
  clearCast(s);
  run.stageTime = 0; run.used = []; run.work = 0; run.working = null; run.warningTime = 0;
  run.carrying = false; run.stageCondition = run.condition; run.lastHealth = s.player.health;
  run.controlInteractHeld = false; run.barks = []; run.witnessHealth = null;
  run.crane = stage.action === 'crane' ? stageCrane(stage, run.condition) : null;
  run.cargo = stage.action === 'carry' ? point(stage.cargo.from) : null;
  for (const cast of stage.cast ?? []) {
    const spawn = [point(cast), { x: cast.x + 1.2, z: cast.z }, { x: cast.x - 1.2, z: cast.z },
      { x: cast.x, z: cast.z + 1.2 }, { x: cast.x, z: cast.z - 1.2 }]
      .find(at => clearFootSegment(at, at, w, .55) && !s.vehicles.some(car => pointVehicleContact(at, .6, car))) ?? point(cast);
    const p = createActor(actorId(run, cast.id), cast.behavior === 'local' ? 'incident-local' : 'incident-hostile', spawn, Math.PI);
    p.health = cast.hp; p.attackCooldown = 1.1;
    setFightingStyle(p, cast.behavior); s.peds.push(p);
  }
  if (h) { h.emit('mission', 'industrial_stage', { ref: mission.id, text: stage.title }); emitCues(stage.cues, h); }
}
/** Call after ordinary checkpoint actors are restored. No industrial NPC enters cp.peds. */
export function restoreIndustrial(s: GameState, w: WorldDefinition): void { enterStage(s, w); }
export function industrialEligible(s: GameState, mission: IndustrialMission): boolean {
  const runs = s.industrial.completed[mission.id]?.runs ?? 0;
  return (mission.requires ?? []).every(id => (s.industrial.completed[id]?.runs ?? 0) > 0)
    && (mission.repeatable ? runs < INDUSTRIAL_REPEAT_LIMIT : runs === 0);
}
export function industrialOffers(s: GameState): readonly IndustrialMission[] {
  return INDUSTRIAL_MISSIONS.filter(mission => industrialEligible(s, mission));
}
export function industrialAvailable(s: GameState): boolean {
  return activeProtagonist(s) === 'mara' && !s.industrial.active && !s.yard && !s.city.active && !s.safehouse.inside && !s.venue && !s.recoveryTimer
    && s.player.health > 0 && s.wanted.phase === 'clear' && !crimePlayerBusy(s) && cityCanStart(s);
}
export function trackIndustrial(s: GameState, id: string | null, h?: IndustrialHooks): boolean {
  if (s.industrial.active) return false;
  if (id && (!industrialMission(id) || !industrialEligible(s, industrialMission(id)!))) return false;
  s.industrial.tracked = id; h?.capture();
  h?.emit('mission', 'industrial_tracked', { ref: id ?? undefined,
    text: id ? `${industrialMission(id)!.title} · marked on the map.` : 'Industrial route cleared.' });
  return true;
}
function reachable(s: GameState, at: Vec2, w: WorldDefinition, radius = 2.9): boolean {
  return !s.player.vehicleId && gap(s.player, at) < radius && clearFootSegment(s.player, at, w, .15);
}
function offerAtPlayer(s: GameState, w: WorldDefinition): IndustrialMission | undefined {
  if (s.industrial.active || s.player.vehicleId) return;
  const offered = industrialOffers(s).filter(mission => reachable(s, board(mission), w));
  return offered.find(mission => mission.id === s.industrial.tracked) ?? offered.find(mission => !mission.repeatable) ?? offered[0];
}
function current(s: GameState) {
  const run = s.industrial.active, mission = industrialMission(run?.id);
  return run && mission ? { run, mission, stage: mission.stages[run.stage] } : null;
}
function stageTargets(s: GameState): IndustrialTarget[] {
  const c = current(s); if (!c) return [];
  const { run, stage } = c;
  switch (stage.action) {
    case 'inspect': case 'use': return stage.targets.filter(target => !run.used.includes(target.id));
    case 'crane': return [{ id: 'crane-console', label: 'Gantry controls', ...INDUSTRIAL_CRANE.console }];
    case 'carry': return [{ id: stage.cargo.id, label: run.carrying ? `Deliver ${stage.cargo.label}` : `Lift ${stage.cargo.label}`,
      ...(run.carrying ? stage.cargo.to : run.cargo ?? stage.cargo.from) }];
    case 'fight': return stage.cast.filter(cast => cast.behavior !== 'local')
      .flatMap(cast => { const p = actor(s, run, cast.id); return p && p.health > 0 ? [{ id: cast.id, label: cast.name, ...point(p) }] : []; });
    case 'escort': {
      const p = actor(s, run, stage.escort);
      return p && gap(s.player, p) > 11 ? [{ id: stage.escort, label: `Return to ${stage.cast.find(cast => cast.id === stage.escort)!.name}`, ...point(p) }]
        : [stage.destination];
    }
    case 'choice': return [...stage.choices];
  }
}
function nearestTarget(s: GameState, targets: readonly IndustrialTarget[]): IndustrialTarget | undefined {
  return targets.reduce<IndustrialTarget | undefined>((best, at) => !best || gap(s.player, at) < gap(s.player, best) ? at : best, undefined);
}
export function industrialPrompt(s: GameState, w: WorldDefinition): string | null {
  if (s.recoveryTimer > 0 || s.safehouse.inside || s.venue) return null;
  const c = current(s);
  if (!c) {
    const mission = offerAtPlayer(s, w); if (!mission) return null;
    return industrialAvailable(s) ? `Sign on · ${mission.title} · $${mission.payout}` : 'Industrial dispatch · finish your current job and lose the heat';
  }
  if (s.player.vehicleId) return null;
  const { run, mission, stage } = c;
  if (run.crane?.operating) return run.crane.cargo.attached ? 'Release load · Space / B leaves controls' : 'Latch load · Space / B leaves controls';
  const target = nearestTarget(s, stageTargets(s));
  if (target && reachable(s, target, w)) {
    if (stage.action === 'crane') return 'Operate gantry · travel, hoist, latch and land';
    if (stage.action === 'fight' || stage.action === 'escort') return null;
    if (run.working) return 'Keep still while the work is completed';
    return target.label;
  }
  if (run.carrying) return 'Put the load down';
  if (reachable(s, board(mission), w)) return `Hand back the slip · abandon ${mission.title}`;
  return null;
}
function notice(s: GameState, h: IndustrialHooks, text: string): void {
  const run = s.industrial.active; if (!run || run.warningTime > 0) return;
  run.warningTime = 2.2; h.emit('mission', 'industrial_notice', { ref: run.id, text });
}
function finish(s: GameState, h: IndustrialHooks, choice?: IndustrialChoice): void {
  const c = current(s); if (!c) return;
  const { run, mission } = c, previous = s.industrial.completed[mission.id], index = previous?.runs ?? 0;
  const base = choice?.payout ?? mission.payout;
  const payout = mission.repeatable ? Math.round(base * (.5 + clamp(run.condition, 0, 100) / 200)) : base;
  if (!h.reward(`industrial_pay_${mission.id}_${index}`, payout)) return;
  s.industrial.completed[mission.id] = { runs: index + 1, bestCondition: Math.max(previous?.bestCondition ?? 0, run.condition),
    lastPayout: payout, outcome: choice?.outcome ?? `${mission.title} complete` };
  s.industrial.totalEarned += payout; s.stats.completedJobs++;
  clearCast(s); s.industrial.active = null;
  s.industrial.tracked = industrialOffers(s).find(job => !job.repeatable)?.id ?? null;
  if (choice) emitCues(choice.cues, h);
  emitCues(mission.completion, h); h.capture();
  h.emit('mission', 'industrial_completed', { ref: mission.id, value: payout,
    text: `${choice?.outcome ?? mission.title + ' complete'} · $${payout}` });
}
function advance(s: GameState, w: WorldDefinition, h: IndustrialHooks): void {
  if (failForLostLocal(s, h)) return;
  const c = current(s); if (!c) return;
  emitCues(c.stage.completeCues, h);
  if (c.run.stage + 1 >= c.mission.stages.length) { finish(s, h); return; }
  c.run.stage++; enterStage(s, w, h); h.capture();
  h.emit('mission', 'industrial_checkpoint', { ref: c.mission.id });
}
function failMission(s: GameState, h: IndustrialHooks, reason: string): void {
  const c = current(s); if (!c) return;
  const id = c.mission.id; emitCues(c.mission.failure, h);
  clearCast(s); s.industrial.active = null; s.industrial.tracked = id; h.capture();
  h.emit('mission', 'industrial_failed', { ref: id, text: `${reason} Return to the dispatch board to retry.` });
}
/** Authored contacts are required people, including before their escort stage begins. */
function failForLostLocal(s: GameState, h: IndustrialHooks): boolean {
  const c = current(s); if (!c) return false;
  const lost = c.stage.cast?.find(cast => cast.behavior === 'local' && (actor(s, c.run, cast.id)?.health ?? 0) <= 0);
  if (!lost) return false;
  failMission(s, h, `${lost.name} did not survive the assignment.`);
  return true;
}
export function leaveIndustrial(s: GameState, h: IndustrialHooks): boolean {
  if (!s.industrial.active) return false;
  const mission = industrialMission(s.industrial.active.id);
  if (mission?.repeatable || mission?.id === 'first-bell' || mission?.id === 'taking-the-strain') bark(s, 'job-abandoned', h);
  failMission(s, h, 'Slip returned. No payment was claimed.'); return true;
}
export function interactIndustrial(s: GameState, w: WorldDefinition, h: IndustrialHooks): boolean {
  if (s.recoveryTimer > 0 || s.player.vehicleId || s.safehouse.inside || s.venue) return false;
  const c = current(s);
  if (!c) {
    const mission = offerAtPlayer(s, w); if (!mission) return false;
    if (!industrialAvailable(s)) {
      h.emit('mission', 'industrial_notice', { ref: mission.id, text: 'Finish the current assignment and lose the heat before signing on.' });
      return true;
    }
    s.industrial.active = freshRun({ id: mission.id, stage: 0, condition: 100 });
    s.industrial.tracked = mission.id; emitCues(mission.briefing, h); enterStage(s, w, h); h.capture();
    h.emit('mission', 'industrial_started', { ref: mission.id, text: `${mission.title} · ${mission.summary}` });
    return true;
  }
  if (failForLostLocal(s, h)) return true;
  const { run, mission, stage } = c;
  // Crane E is consumed from raw input before the player's controls are suppressed.
  if (run.crane?.operating) return true;
  const target = nearestTarget(s, stageTargets(s));
  if (target && reachable(s, target, w)) {
    if (stage.action === 'crane' && run.crane) {
      run.crane.operating = true; run.controlInteractHeld = true;
      h.emit('mission', 'industrial_operating', { ref: mission.id,
        text: 'WASD / left stick: trolley. Hold Q / command + forward/back: hoist. E / interact: latch or release. Space / dodge: leave.' });
      return true;
    }
    if (stage.action === 'inspect' || stage.action === 'use') {
      if (stage.seconds && stage.seconds > 0) {
        run.working = target.id; run.work = 0;
        h.emit('mission', 'industrial_notice', { ref: mission.id, text: 'Hold position. Moving away or taking a hit interrupts the work.' });
      } else {
        run.used.push(target.id);
        h.emit('mission', 'industrial_handled', { ref: mission.id, text: target.label, ...point(target) });
        if (stage.targets.every(at => run.used.includes(at.id))) advance(s, w, h);
      }
      return true;
    }
    if (stage.action === 'carry') {
      if (run.carrying) { run.carrying = false; advance(s, w, h); }
      else { run.carrying = true; run.lastHealth = s.player.health; }
      return true;
    }
    if (stage.action === 'choice') {
      if (s.wanted.phase !== 'clear') notice(s, h, 'Lose the heat before making the final handoff.');
      else finish(s, h, stage.choices.find(choice => choice.id === target.id));
      return true;
    }
  }
  if (run.carrying) {
    run.carrying = false; run.cargo = point(s.player);
    h.emit('mission', 'industrial_notice', { ref: mission.id, text: 'Load set down. It stays marked until you collect it.' });
    return true;
  }
  if (reachable(s, board(mission), w)) return leaveIndustrial(s, h);
  return false;
}
function obstructed(s: GameState, w: WorldDefinition, at: Vec2, height: number, width: number, depth: number): boolean {
  return w.obstacles.some(box => height < box.height && Math.abs(at.x - box.x) < (width + box.width) / 2
    && Math.abs(at.z - box.z) < (depth + box.depth) / 2)
    || height < 2.5 && s.vehicles.some(car => gap(at, car) < Math.max(width, depth) / 2 + 2.4)
    || height < 2.2 && [...s.peds, ...s.crowd, s.player].some(p => p.health > 0 && gap(at, p) < Math.max(width, depth) / 2 + .65);
}
function insideReceiving(at: Vec2, load: IndustrialLoad): boolean {
  return Math.abs(at.x - load.to.x) <= Math.max(.15, (4.64 - (load.width ?? 2.8)) / 2)
    && Math.abs(at.z - load.to.z) <= Math.max(.15, (4.04 - (load.depth ?? 1.8)) / 2);
}
function latch(s: GameState, w: WorldDefinition, h: IndustrialHooks): void {
  const c = current(s); if (!c || c.stage.action !== 'crane' || !c.run.crane) return;
  const { run, stage } = c, crane = run.crane!, cargo = crane.cargo;
  if (cargo.attached) {
    if (Math.hypot(crane.velocityX, crane.velocityZ) > .8) { notice(s, h, 'Stop the trolley before releasing the hooks.'); return; }
    cargo.attached = false; crane.fallSpeed = 0;
    if (cargo.height > .8) {
      cargo.condition = Math.max(0, cargo.condition - Math.round((cargo.height - .5) * 9));
      bark(s, 'crane-damaged', h);
      notice(s, h, 'Hard drop. The cargo allowance is taking the damage.');
    }
    if (!insideReceiving(cargo, stage.loads[crane.loadIndex])) bark(s, 'crane-miss', h);
    h.emit('mission', 'industrial_load_released', { ref: c.mission.id, ...point(cargo) });
  } else {
    if (cargo.height > .05) { notice(s, h, 'Wait for the load to settle on the apron.'); return; }
    if (crane.height > .95) { notice(s, h, 'Lower the empty hook to the load before latching.'); return; }
    if (gap(crane, cargo) > 1.5 || Math.hypot(crane.swayX, crane.swayZ) > .6) {
      notice(s, h, 'Center the hook over the load and let the sway settle.'); return;
    }
    const load = stage.loads[crane.loadIndex];
    if (obstructed(s, w, cargo, .8, load.width ?? 2.8, load.depth ?? 1.8)) {
      notice(s, h, 'The load envelope is occupied. Clear the apron before lifting.'); return;
    }
    cargo.attached = true;
    bark(s, 'crane-attached', h);
    h.emit('mission', 'industrial_load_latched', { ref: c.mission.id, ...point(cargo) });
  }
}
function stepCrane(s: GameState, input: GameInput, dt: number, w: WorldDefinition, h: IndustrialHooks,
  run: IndustrialRun, stage: Extract<IndustrialStage, { action: 'crane' }>): void {
  const crane = run.crane!;
  if (crane.operating && (input.dodge || input.handbrake || s.player.vehicleId || gap(s.player, INDUSTRIAL_CRANE.console) > 4)) {
    crane.operating = false;
    bark(s, 'crane-exit', h);
    h.emit('mission', 'industrial_notice', { ref: run.id, text: 'Controls released. The load brake holds. Return to the console to continue.' });
  }
  if (crane.operating && input.interact && !run.controlInteractHeld) latch(s, w, h);
  run.controlInteractHeld = !!input.interact;
  const controlled = crane.operating && !s.recoveryTimer && s.player.health > 0;
  const hoist = controlled && !!input.command, maxSpeed = crane.cargo.attached ? 2.5 : 3.6;
  const clearToTravel = !crane.cargo.attached || crane.cargo.height >= 1.25;
  if (controlled && !hoist && !clearToTravel && Math.hypot(input.moveX, input.moveZ) > .1)
    notice(s, h, 'Lift the cargo at least 1.25 m clear of the apron before travelling.');
  const oldVX = crane.velocityX, oldVZ = crane.velocityZ, blend = 1 - Math.exp(-dt * 2.4);
  crane.velocityX += ((controlled && !hoist && clearToTravel ? input.moveX * maxSpeed : 0) - crane.velocityX) * blend;
  crane.velocityZ += ((controlled && !hoist && clearToTravel ? input.moveZ * maxSpeed : 0) - crane.velocityZ) * blend;
  const b = INDUSTRIAL_CRANE.bounds;
  const next = { x: clamp(crane.x + crane.velocityX * dt, b.minX, b.maxX), z: clamp(crane.z + crane.velocityZ * dt, b.minZ, b.maxZ) };
  const load = stage.loads[crane.loadIndex], width = load.width ?? 2.8, depth = load.depth ?? 1.8;
  const proposedHeight = clamp(crane.height + (hoist ? -input.moveZ * dt * 1.8 : 0), INDUSTRIAL_CRANE.minHeight, INDUSTRIAL_CRANE.maxHeight);
  const loadHeight = Math.max(0, proposedHeight - .6);
  const proposedCargo = { x: next.x + crane.swayX, z: next.z + crane.swayZ };
  if (crane.cargo.attached && obstructed(s, w, proposedCargo, loadHeight, width, depth)) {
    crane.velocityX = crane.velocityZ = 0;
    crane.height = Math.max(crane.height, proposedHeight);
    notice(s, h, 'Load clearance. Raise the hook or clear the people and vehicles below.');
  } else { crane.x = next.x; crane.z = next.z; crane.height = proposedHeight; }
  // A damped pendulum responds to changes in trolley speed, not button presses.
  const mass = clamp(load.weight ?? 4, 1, 18), damping = 1.35, spring = 2.9;
  crane.swayVelocityX += (-spring * crane.swayX - damping * crane.swayVelocityX) * dt - (crane.velocityX - oldVX) * (.24 + mass * .008);
  crane.swayVelocityZ += (-spring * crane.swayZ - damping * crane.swayVelocityZ) * dt - (crane.velocityZ - oldVZ) * (.24 + mass * .008);
  crane.swayX = clamp(crane.swayX + crane.swayVelocityX * dt, -1.4, 1.4);
  crane.swayZ = clamp(crane.swayZ + crane.swayVelocityZ * dt, -1.4, 1.4);
  const cargo = crane.cargo;
  if (cargo.attached) {
    cargo.x = crane.x + crane.swayX; cargo.z = crane.z + crane.swayZ; cargo.height = Math.max(0, crane.height - .6);
  } else if (cargo.height > 0) {
    crane.fallSpeed += 9.81 * dt; cargo.height = Math.max(0, cargo.height - crane.fallSpeed * dt);
  }
  run.condition = Math.min(run.condition, cargo.condition);
  if (Math.hypot(crane.swayX, crane.swayZ) > .65) bark(s, 'crane-sway', h);
  if (run.condition < 20) { failMission(s, h, 'The load was damaged beyond the receiving limit.'); return; }
  const landed = !cargo.attached && cargo.height === 0 && insideReceiving(cargo, load) && Math.hypot(crane.swayX, crane.swayZ) < .6;
  crane.grounded = landed ? crane.grounded + dt : 0;
  if (crane.grounded < .75) return;
  bark(s, 'crane-settled', h);
  h.emit('mission', 'industrial_load_landed', { ref: run.id, text: `${load.label} signed into receiving.`, value: cargo.condition, ...point(cargo) });
  if (crane.loadIndex + 1 >= stage.loads.length) { advance(s, w, h); return; }
  const nextLoad = stage.loads[++crane.loadIndex];
  crane.cargo = { id: nextLoad.id, label: nextLoad.label, ...point(nextLoad.from), height: 0, attached: false, condition: run.condition,
    width: nextLoad.width ?? 2.8, depth: nextLoad.depth ?? 1.8 };
  crane.grounded = 0; crane.fallSpeed = 0;
}
/** Feed raw input once per tick after ordinary actor timers; the player receives a masked copy. */
export function stepIndustrial(s: GameState, input: GameInput, dt: number, w: WorldDefinition, h: IndustrialHooks): void {
  const c = current(s);
  if (!c || !Number.isFinite(dt) || dt <= 0 || s.recoveryTimer > 0 || s.player.health <= 0) return;
  if (failForLostLocal(s, h)) return;
  dt = Math.min(dt, .05);
  const { run, stage } = c;
  run.stageTime += dt; run.warningTime = Math.max(0, run.warningTime - dt);
  if (stage.action === 'crane') { stepCrane(s, input, dt, w, h, run, stage); return; }
  const locals = (stage.cast ?? []).filter(cast => cast.behavior === 'local')
    .flatMap(cast => { const p = actor(s, run, cast.id); return p ? [p] : []; });
  for (const cast of stage.cast ?? []) {
    if (cast.behavior === 'local') continue;
    const enemy = actor(s, run, cast.id);
    if (enemy) fight(s, enemy, locals, dt, w, h.emit);
  }
  if (failForLostLocal(s, h)) return;
  if (stage.action === 'fight') {
    const threats = stage.cast.filter(cast => cast.behavior !== 'local');
    if (threats.length > 0 && threats.every(cast => (actor(s, run, cast.id)?.health ?? 0) <= 0)) advance(s, w, h);
  } else if (stage.action === 'escort') {
    const witness = actor(s, run, stage.escort);
    if (!witness || witness.health <= 0) { failMission(s, h, 'The witness did not survive the extraction.'); return; }
    if (run.witnessHealth !== null && witness.health < run.witnessHealth) bark(s, 'witness-hurt', h);
    run.witnessHealth = witness.health;
    if (gap(s.player, witness) > 11) bark(s, 'witness-wait', h);
    if (!frozen(s, witness) && !s.player.vehicleId && gap(s.player, witness) <= 11) {
      witness.mode = 'following';
      const nearExit = gap(s.player, stage.destination) < 4;
      walkTo(witness, nearExit ? stage.destination : s.player, 3.05, dt, s, w, nearExit ? 1.3 : 2.2);
    } else witness.moving = false;
    if (!s.player.vehicleId && gap(s.player, stage.destination) < 4 && gap(witness, stage.destination) < 3
      && !stage.cast.some(cast => cast.behavior !== 'local' && (actor(s, run, cast.id)?.health ?? 0) > 0)) advance(s, w, h);
  } else if (stage.action === 'carry' && run.carrying) {
    const struck = s.player.health < run.lastHealth;
    if (input.sprint || input.attack || input.dodge || struck || s.player.vehicleId) {
      run.carrying = false; run.cargo = point(s.player);
      bark(s, 'cargo-dropped', h);
      notice(s, h, struck ? 'The hit knocked the case loose. Pick it up where it fell.' : 'The load is on the ground. Walk it steadily to receiving.');
    } else run.cargo = point(s.player);
  } else if ((stage.action === 'use' || stage.action === 'inspect') && run.working) {
    const target = stage.targets.find(at => at.id === run.working);
    if (!target || !reachable(s, target, w) || input.attack || input.dodge || s.player.health < run.lastHealth
      || Math.hypot(input.moveX, input.moveZ) > .1) {
      run.working = null; run.work = 0; notice(s, h, 'Work interrupted. Return to the fitting and start again.');
    } else {
      run.work += dt;
      if (run.work >= (stage.seconds ?? 0)) {
        run.used.push(target.id); run.working = null; run.work = 0;
        h.emit('mission', 'industrial_handled', { ref: run.id, text: target.label, ...point(target) });
        if (stage.targets.every(at => run.used.includes(at.id))) advance(s, w, h);
      }
    }
  }
  run.lastHealth = s.player.health;
}
/** Industrial hardware receives raw controls; neither protagonist can shoot or walk at the console. */
export function industrialPlayerInput(s: GameState, input: GameInput): GameInput {
  if (!industrialOperating(s)) return input;
  return { throttle: 0, steer: 0, brake: 1, handbrake: false, moveX: 0, moveZ: 0, sprint: false,
    interact: false, attack: false, dodge: false, sneak: false, command: false, holdup: false,
    reload: false, weaponCycle: false, aimX: 0, aimZ: 0 };
}
export function industrialActor(s: GameState, id: string): IndustrialCast | undefined {
  const c = current(s); return c?.stage.cast?.find(cast => actorId(c.run, cast.id) === id);
}
function pressure(s: GameState): string | undefined {
  const c = current(s); if (!c) return;
  const { run, stage } = c;
  if (run.crane) {
    const crane = run.crane;
    return `Load ${crane.loadIndex + 1}/${crane.totalLoads} · ${Math.round(crane.cargo.condition)}% condition · hook ${crane.height.toFixed(1)} m · sway ${Math.hypot(crane.swayX, crane.swayZ).toFixed(1)} m`;
  }
  if (run.working && (stage.action === 'use' || stage.action === 'inspect')) return `Working · ${Math.min(100, Math.floor(run.work / (stage.seconds ?? 1) * 100))}%`;
  if (stage.action === 'fight') return `${stageTargets(s).length} still standing`;
  if (stage.action === 'escort') return `${stage.cast.find(p => p.id === stage.escort)!.name} · ${Math.ceil(actor(s, run, stage.escort)?.health ?? 0)} HP`;
  if (stage.action === 'carry') return run.carrying ? 'Carrying · walk steadily; E sets it down' : 'Load marked on the ground';
  if (stage.action === 'choice') return 'Choose a final handoff';
  if (stage.action === 'inspect' || stage.action === 'use') return `${run.used.length}/${stage.targets.length} signed off`;
}
export function industrialObjective(s: GameState): Objective | null {
  const c = current(s);
  if (!c) {
    const tracked = industrialMission(s.industrial.tracked);
    if (!tracked || !industrialEligible(s, tracked) || activeProtagonist(s) !== 'mara') return null;
    return { industrial: tracked.id, title: tracked.title, detail: `${tracked.summary} Park and sign on at the dispatch board.`, target: board(tracked),
      label: `${tracked.contact.toUpperCase()} · ${site(tracked.siteId).name.toUpperCase()}`, progress: 0 };
  }
  const { mission, run, stage } = c, target = nearestTarget(s, stageTargets(s));
  let detail = stage.detail;
  if (run.crane?.operating) detail = 'WASD / stick: travel. Hold Q / command + forward/back: hoist. E / interact: latch or release. Space / dodge: leave controls.';
  const p = pressure(s);
  return { industrial: mission.id, title: `${mission.title} · ${stage.title}`, detail: detail + (p ? ` ${p}` : ''),
    target: target ? point(target) : null, label: target?.label ?? 'INDUSTRIAL DISPATCH', progress: run.stage / mission.stages.length };
}
export function industrialView(s: GameState): IndustrialView | null {
  const c = current(s);
  if (!c) {
    const mission = industrialMission(s.industrial.tracked) ?? industrialOffers(s).find(job => !job.repeatable);
    if (!mission || activeProtagonist(s) !== 'mara') return null;
    const target = { id: `${mission.id}-board`, label: mission.title, ...board(mission) };
    return { id: mission.id, title: mission.title, stage: 'Dispatch board', detail: mission.summary, progress: 0,
      targets: [{ ...target, status: 'target' }], props: [], crane: null };
  }
  const { run, mission, stage } = c;
  const targets = stageTargets(s).map(target => ({ ...target, status: stage.action === 'choice' ? 'choice' as const : 'target' as const }));
  const props: IndustrialView['props'] = [];
  if (stage.action === 'inspect' || stage.action === 'use') for (const target of stage.targets)
    props.push({ ...target, kind: target.id.includes('body') ? 'body' : stage.action === 'use' ? 'control' : 'evidence', active: !run.used.includes(target.id) });
  if (stage.action === 'carry') props.push({ id: stage.cargo.id, label: stage.cargo.label,
    ...(run.carrying ? { x: s.player.x + Math.cos(s.player.heading) * .55, z: s.player.z + Math.sin(s.player.heading) * .55 } : run.cargo ?? stage.cargo.from),
    kind: 'crate', active: true, height: run.carrying ? .75 : 0 });
  if (stage.action === 'crane' && run.crane) {
    const load = stage.loads[run.crane.loadIndex];
    props.push({ id: 'receiving-mark', label: 'Receiving mark', ...load.to, kind: 'marker', active: true });
  }
  if (stage.action === 'choice') for (const target of stage.choices) props.push({ ...target, kind: 'evidence', active: true });
  if (mission.id === 'dead-weight') {
    const body = props.find(prop => prop.kind === 'body');
    if (body) body.active = true;
    else props.push({ id: 'owen-body', label: 'Owen March · covered body', ...INDUSTRIAL_POINTS.brineBody, kind: 'body', active: true });
  }
  return { id: mission.id, title: mission.title, stage: stage.title, detail: stage.detail, progress: run.stage / mission.stages.length,
    targets, props, crane: run.crane, pressure: pressure(s) };
}
