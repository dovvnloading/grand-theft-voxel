import { createGame, resetCheckpoint } from './simulation';
import type { Checkpoint, GameState, MissionState, VehicleKind, VehicleSnapshot, WorldDefinition } from './types';

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'low-water.save.v1';
export class SaveValidationError extends Error {
  constructor(message: string) { super(message); this.name = 'SaveValidationError'; }
}
const fail = (message: string): never => { throw new SaveValidationError(message); };
const object = (v: unknown, label: string): Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : fail(`${label} is missing or invalid.`);
const number = (v: unknown, label: string, lo = 0, hi = 1e9, integer = false): number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi && (!integer || Number.isInteger(v)) ? v : fail(`${label} is out of range.`);
const boolean = (v: unknown, label: string): boolean => typeof v === 'boolean' ? v : fail(`${label} is invalid.`);
function readVehicle(value: unknown, world: WorldDefinition, label: string, minimumHealth: number): VehicleSnapshot {
  const car = object(value, label), kinds: VehicleKind[] = ['compact', 'sedan', 'coupe', 'van', 'patrol'];
  if (!kinds.includes(car.kind as VehicleKind)) fail(`${label} type is unknown.`);
  if (typeof car.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(car.id)) fail(`${label} identity is invalid.`);
  return { id: car.id as string, kind: car.kind as VehicleKind,
    x: number(car.x, `${label} X`, world.bounds.minX, world.bounds.maxX), z: number(car.z, `${label} Z`, world.bounds.minZ, world.bounds.maxZ),
    heading: number(car.heading, `${label} heading`, -Math.PI * 2, Math.PI * 2), health: number(car.health, `${label} condition`, minimumHealth, 100), color: number(car.color, `${label} paint`, 0, 0xffffff, true) };
}

/** Saves the last committed checkpoint, not a partially completed transaction. */
export function serializeSave(state: GameState): string {
  return JSON.stringify({ version: SAVE_VERSION, seed: state.seed, checkpoint: structuredClone(state.checkpoint), stats: { ...state.stats }, time: state.time });
}
/** Never deletes or replaces bad input. Callers can preserve it and offer another slot. */
export function restoreSave(raw: string, world: WorldDefinition): GameState {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 128_000) fail('The save is empty or too large.');
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { fail('The save could not be read.'); }
  const data = object(parsed, 'Save');
  if (data.version !== SAVE_VERSION) fail('This save uses an unsupported version.');
  const seed = number(data.seed, 'World seed', 0, 0xffffffff, true);
  const cp = object(data.checkpoint, 'Checkpoint'), mission = object(cp.mission, 'Mission');
  const stage = mission.stage;
  if (!['delivery', 'collect', 'escape', 'return', 'complete'].includes(String(stage))) fail('Unknown mission stage.');
  if (mission.id !== 'P00') fail('Unknown mission.');
  const missionState: MissionState = {
    id: 'P00', stage: stage as MissionState['stage'], completed: boolean(mission.completed, 'Mission completion'),
    elapsed: number(mission.elapsed, 'Mission time', 0, 1e8), stageTime: number(mission.stageTime, 'Stage time', 0, 1e8),
    deliveryRewarded: boolean(mission.deliveryRewarded, 'Delivery reward'), rewarded: boolean(mission.rewarded, 'Mission reward'),
    evidence: boolean(mission.evidence, 'Evidence'), satchelRecovered: boolean(mission.satchelRecovered, 'Satchel'),
    targetWrecked: boolean(mission.targetWrecked, 'Target condition'), failures: number(mission.failures, 'Retries', 0, 1e6, true),
  };
  if (missionState.completed !== (stage === 'complete') || missionState.rewarded !== missionState.completed) fail('Mission completion and reward disagree.');
  if (missionState.deliveryRewarded !== (stage !== 'delivery')) fail('The delivery checkpoint is inconsistent.');
  if (missionState.evidence !== missionState.satchelRecovered || (missionState.completed && !missionState.evidence)) fail('Essential evidence is missing.');
  if (stage === 'delivery' && missionState.evidence) fail('The evidence checkpoint is inconsistent.');
  const ledger = cp.rewardLedger;
  if (!Array.isArray(ledger) || ledger.length > 10_002 || !ledger.every(id => typeof id === 'string' && /^(delivery_pay|p00_pay|repo_pay_\d+)$/.test(id)) || new Set(ledger).size !== ledger.length) fail('The reward ledger is invalid.');
  const rewards = ledger as string[], paid = new Set(rewards);
  if (paid.has('delivery_pay') !== missionState.deliveryRewarded || paid.has('p00_pay') !== missionState.rewarded) fail('Reward records do not match the checkpoint.');
  const sideCompleted = number(cp.sideCompleted, 'Repo count', 0, 10_000, true);
  if (sideCompleted > 0 && !missionState.completed) fail('Repo jobs cannot precede the prologue.');
  if (rewards.filter(id => id.startsWith('repo_pay_')).length !== sideCompleted) fail('Repo rewards do not match the checkpoint.');
  for (let i = 0; i < sideCompleted; i++) if (!paid.has(`repo_pay_${i}`)) fail('A repo reward is missing.');
  // Older version 1 checkpoints did not record the unattended mission vehicle.
  // Retain their original authored spawn while validating new snapshots strictly.
  const targetVehicle = cp.targetVehicle === undefined ? undefined : readVehicle(cp.targetVehicle, world, 'Crown', 0);
  if (targetVehicle && (targetVehicle.id !== 'crown' || targetVehicle.kind !== 'sedan')) fail('The mission vehicle is invalid.');
  const checkpoint: Checkpoint = {
    mission: missionState, cash: number(cp.cash, 'Cash', 0, 10_000_000, true), health: number(cp.health, 'Health', 0, 100),
    vehicle: readVehicle(cp.vehicle, world, 'Vehicle', 1), targetVehicle,
    rewardLedger: [...rewards], sideCompleted,
  };
  const st = object(data.stats, 'Statistics');
  const stats: GameState['stats'] = {
    distance: number(st.distance, 'Distance', 0, 1e9), collisions: number(st.collisions, 'Collisions', 0, 1e8, true), topSpeed: number(st.topSpeed, 'Top speed', 0, 300),
    pursuitsEscaped: number(st.pursuitsEscaped, 'Pursuits', 0, 1e8, true), completedJobs: number(st.completedJobs, 'Completed jobs', 0, 1e8, true),
  };
  const state = createGame(world, seed);
  state.checkpoint = checkpoint; state.stats = stats; state.time = number(data.time, 'Play time', 0, 1e8); state.tick = Math.floor(state.time * 60);
  resetCheckpoint(state, world);
  state.mission.failures = missionState.failures; state.checkpoint.mission.failures = missionState.failures;
  return state;
}
