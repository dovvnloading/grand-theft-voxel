import type { Vec2 } from './core/types';

/* Shared state shapes for the Crown Armored robberies and the one-time Vesper Mutual job.
 * This module imports no game logic, so protagonists, saves and the renderer can read it
 * without creating import cycles. */

export type ArmoredPhase = 'route' | 'alarm' | 'lockdown' | 'breached';

export interface ArmoredBag extends Vec2 {
  id: string;
  value: number;
  /** Bursts a few seconds after it leaves the truck and stains part of the cash. */
  dye: boolean;
  /** Crown's transponder keeps reporting the carrier until it is cut out. */
  tracker: boolean;
  carried: boolean;
  dyeAt: number;
  burst: boolean;
  stripped: boolean;
}

export interface ArmoredRun {
  vehicleId: string;
  route: string;
  phase: ArmoredPhase;
  stops: Vec2[];
  stopIndex: number;
  /** Seconds left at the current curbside stop. */
  dwell: number;
  door: number;
  doorMax: number;
  /** Highest door threshold already voiced: 0 sealed, 1 dented, 2 buckled, 3 hinges, 4 open. */
  stage: number;
  alarmAt: number;
  lockedAt: number;
  responseAt: number;
  responders: string[];
  portCooldown: number;
  /** Share of the cash burned by explosive breaching. */
  burned: number;
  stuck: number;
  phaseTime: number;
  spawnedAt: number;
}

export interface ArmoredInstallment {
  at: number;
  cash: number;
  item?: string;
  quantity?: number;
  note: string;
}

export interface ArmoredProgress {
  robberies: number;
  cooldownUntil: number;
  /** Benny Ruiz's Route Nine badge, taken from the first truck that is opened. */
  badge: boolean;
  installments: ArmoredInstallment[];
  lastDropAt: number;
  fenceMet: boolean;
}

export interface ArmoredState extends ArmoredProgress {
  run: ArmoredRun | null;
  bags: ArmoredBag[];
  stripTimer: number;
  pingTimer: number;
  spawnCheck: number;
  serial: number;
  /** Street sightings announced this session; never saved. */
  sighted: number;
}

export type HeistStage = 'none' | 'paged' | 'call' | 'case' | 'walk' | 'vestibule' | 'takeover' | 'office' | 'code'
  | 'vault' | 'handoff' | 'getaway' | 'clean' | 'stash' | 'done';

/** Stages a checkpoint may capture. The rest of the night resumes from the bank door. */
export const HEIST_SAVED_STAGES: readonly HeistStage[] = ['none', 'paged', 'case', 'walk', 'done'];
export const HEIST_BUSY_STAGES: readonly HeistStage[] = ['call', 'vestibule', 'takeover', 'office', 'code', 'vault',
  'handoff', 'getaway', 'clean', 'stash'];

export interface HeistDrop {
  at: number;
  spot: number;
  cash: number;
  item?: string;
  quantity?: number;
  note: string;
  paged: boolean;
  collected: boolean;
}

export interface HeistProgress {
  stage: HeistStage;
  cased: { camera: boolean; pedal: boolean; cart: boolean };
  /** Duffels filled on the night; settled when the money reaches Flat 4. */
  duffels: number;
  /** 'hit' when Mara sold Lorraine's alibi, 'refused' when Lorraine did it herself. */
  choice: '' | 'hit' | 'refused';
  take: number;
  drops: HeistDrop[];
  completedAt: number;
}

export interface HeistState extends HeistProgress {
  stageTime: number;
  /** Police arrival countdown once the silent alarm is down. */
  eta: number;
  etaMax: number;
  filling: number;
  coldCarId: string | null;
  getawayId: string | null;
  door: Vec2 | null;
  aboard: boolean;
  warned: boolean;
  commandHeld: boolean;
  lines: Record<string, boolean>;
}

export const ARMORED_TRUCK_PREFIX = 'crown-armored-route-';
export const ARMORED_RESPONDER_PREFIX = 'armored-crown-';
export const HEIST_VENUE_ID = 'vesper-mutual';
export const HEIST_COLD_CAR = 'heist-cold-finch';
