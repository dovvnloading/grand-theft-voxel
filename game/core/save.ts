import { createGame, resetCheckpoint } from './simulation';
import { createCampaign } from './campaign';
import type { CampaignState, Checkpoint, GameState, MissionState, VehicleKind, VehicleSnapshot, WorldDefinition } from './types';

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

function readCampaign(value: unknown, prologueComplete: boolean, paid: Set<string>): CampaignState {
  // Campaign data is an additive v1 extension. Existing P00 checkpoints begin at
  // the first offer, without inventing rewards or losing their evidence/cash.
  const defaults = createCampaign();
  const data = value === undefined ? defaults : object(value, 'Campaign');
  if (Object.keys(data).some(key => !Object.hasOwn(defaults, key))) fail('Unknown campaign state.');
  const stages: CampaignState['stage'][] = ['m01_offer', 'm01_collect', 'm01_return', 'm02_offer', 'm02_collect', 'm02_drive', 'm02_choice', 'm02_assist', 'm02_deliver', 'complete'];
  if (!stages.includes(data.stage as CampaignState['stage'])) fail('Unknown campaign stage.');
  if (data.m02Choice !== null && data.m02Choice !== 'cargo' && data.m02Choice !== 'partner') fail('Unknown harbor choice.');
  const campaign: CampaignState = {
    stage: data.stage as CampaignState['stage'],
    m01Complete: boolean(data.m01Complete, 'M01 completion'),
    m02Complete: boolean(data.m02Complete, 'M02 completion'),
    carefulDelivery: boolean(data.carefulDelivery, 'Careful delivery'),
    m01StartHealth: number(data.m01StartHealth, 'Recovery starting condition', 62, 62),
    m02Choice: data.m02Choice as CampaignState['m02Choice'],
    partnerRescued: boolean(data.partnerRescued, 'Partner rescue'),
    pressureTriggered: boolean(data.pressureTriggered, 'Freight interception'),
    distance: number(data.distance, 'Freight distance', 0, 1e9),
    breakwaterTrust: number(data.breakwaterTrust, 'Breakwater trust', 0, 3, true),
    workshopUnlocked: boolean(data.workshopUnlocked, 'Workshop access'),
    freightUnlocked: boolean(data.freightUnlocked, 'Freight access'),
    lastPayout: number(data.lastPayout, 'Last campaign payment', 0, 420, true),
  };
  const stageIndex = stages.indexOf(campaign.stage);
  if (campaign.m01Complete !== (stageIndex >= 3) || campaign.m02Complete !== (campaign.stage === 'complete')) fail('Campaign milestones disagree with the active job.');
  if (campaign.workshopUnlocked !== campaign.m01Complete || campaign.freightUnlocked !== campaign.m02Complete) fail('Campaign services disagree with completed jobs.');
  if (!prologueComplete && Object.keys(defaults).some(key => campaign[key as keyof CampaignState] !== defaults[key as keyof CampaignState])) fail('Campaign jobs cannot precede the prologue.');
  if (campaign.stage === 'm01_offer' && !campaign.carefulDelivery) fail('The recovery offer has no committed delivery damage.');
  if (stageIndex < 5 && campaign.distance !== 0) fail('Freight travel cannot precede the freight pickup.');
  if (campaign.pressureTriggered !== (stageIndex >= 6)) fail('The freight interception is inconsistent.');
  if (stageIndex <= 6 && (campaign.m02Choice !== null || campaign.partnerRescued)) fail('The harbor choice has not been made.');
  if (campaign.stage === 'm02_assist' && (campaign.m02Choice !== 'partner' || campaign.partnerRescued)) fail('The partner rescue is inconsistent.');
  if (stageIndex >= 8 && (campaign.m02Choice === null || campaign.partnerRescued !== (campaign.m02Choice === 'partner'))) fail('The harbor delivery has no valid committed choice.');
  const expectedTrust = campaign.m02Complete ? campaign.m02Choice === 'partner' ? 3 : 1 : 0;
  if (campaign.breakwaterTrust !== expectedTrust) fail('Trust does not match the committed harbor outcome.');
  const expectedPayout = campaign.m02Complete ? campaign.m02Choice === 'cargo' ? 420 : 300
    : campaign.m01Complete ? campaign.carefulDelivery ? 300 : 220 : 0;
  if (campaign.lastPayout !== expectedPayout) fail('The campaign payment summary is inconsistent.');
  if (paid.has('m01_pay') !== campaign.m01Complete
    || paid.has('m01_bonus') !== (campaign.m01Complete && campaign.carefulDelivery)
    || paid.has('m02_pay') !== campaign.m02Complete
    || paid.has('m02_cargo_bonus') !== (campaign.m02Complete && campaign.m02Choice === 'cargo')) fail('Campaign rewards do not match the checkpoint.');
  return campaign;
}

function readCampaignVehicles(value: unknown, world: WorldDefinition): VehicleSnapshot[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 2) fail('Campaign vehicles are invalid.');
  const vehicles = (value as unknown[]).map((car, index) => readVehicle(car, world, `Campaign vehicle ${index + 1}`, 0));
  if (new Set(vehicles.map(car => car.id)).size !== vehicles.length) fail('A campaign vehicle is duplicated.');
  for (const car of vehicles) {
    if ((car.id !== 'm01-recovery' || car.kind !== 'compact') && (car.id !== 'm02-freight' || car.kind !== 'van')) fail('Unknown campaign vehicle.');
  }
  return vehicles;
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
  if (!Array.isArray(ledger) || ledger.length > 10_006 || !ledger.every(id => typeof id === 'string' && /^(delivery_pay|p00_pay|m01_pay|m01_bonus|m02_pay|m02_cargo_bonus|repo_pay_\d+)$/.test(id)) || new Set(ledger).size !== ledger.length) fail('The reward ledger is invalid.');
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
  const campaign = readCampaign(cp.campaign, missionState.completed, paid);
  const campaignVehicles = readCampaignVehicles(cp.campaignVehicles, world);
  const recoveryCar = campaignVehicles.find(car => car.id === 'm01-recovery');
  const freightVan = campaignVehicles.find(car => car.id === 'm02-freight');
  if (!!recoveryCar !== (campaign.stage !== 'm01_offer')) fail('The recovery vehicle checkpoint is missing or premature.');
  const needsFreightVan = !['m01_offer', 'm01_collect', 'm01_return', 'm02_offer'].includes(campaign.stage);
  if (!!freightVan !== needsFreightVan) fail('The freight vehicle checkpoint is missing or premature.');
  if (recoveryCar && !campaign.m01Complete && recoveryCar.health < 57 && campaign.carefulDelivery) fail('The careful delivery record contradicts vehicle damage.');
  const playerVehicle = readVehicle(cp.vehicle, world, 'Vehicle', 1);
  if (playerVehicle.id === 'm01-recovery' || playerVehicle.id === 'm02-freight') {
    const essential = campaignVehicles.find(car => car.id === playerVehicle.id);
    if (!essential || Object.keys(essential).some(key => essential[key as keyof VehicleSnapshot] !== playerVehicle[key as keyof VehicleSnapshot])) fail('The active campaign vehicle snapshots disagree.');
  }
  const checkpoint: Checkpoint = {
    mission: missionState, cash: number(cp.cash, 'Cash', 0, 10_000_000, true), health: number(cp.health, 'Health', 0, 100),
    vehicle: playerVehicle, targetVehicle,
    rewardLedger: [...rewards], sideCompleted, campaign, campaignVehicles,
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
