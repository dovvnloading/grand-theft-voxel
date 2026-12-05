import type { FirearmId, WeaponId } from './weapon-catalog';
import type { GameEvent, Vec2, VehicleState } from './core/types';

export type RampageMode = 'kills' | 'streak' | 'demolition' | 'survival' | 'waves' | 'shotgun';
export interface RampageLocation { id: string; label: string; position: Vec2 }
export interface RampageDefinition {
  id: string; title: string; district: string; description: string; briefing: string;
  mode: RampageMode; locations: readonly RampageLocation[];
  timeLimit: number; kills: number; streak: number; wrecks: number; surviveSeconds: number;
  waves: readonly number[]; heat: number; payout: number; bonus: number; accent: number;
  weapon: FirearmId;
}
export interface RampageOffer { id: number; rampageId: string; locationId: string; expires: number; discovered: boolean }
export interface RampageRecord { starts: number; wins: number; bestStreak: number; bestTime: number; bestScore: number }
export interface RampageResult {
  rampageId: string; locationId: string; serial: number; title: string;
  outcome: 'complete' | 'failed' | 'abandoned' | 'interrupted'; reason: string;
  kills: number; bestStreak: number; score: number; payout: number; bonus: number; time: number;
}
/** A receipt commits before the first enemy appears. Reloading never resumes a paid attempt. */
export interface RampageEntry { rampageId: string; locationId: string; serial: number }
export interface RampageProgress {
  version: 1; rng: number; eligibleTime: number; cooldown: number; serial: number; offerSerial: number;
  known: string[]; lastOffered: string[]; records: Record<string, RampageRecord>;
  starts: number; wins: number; totalEarned: number; bestStreak: number;
  lastResult: RampageResult | null; entry: RampageEntry | null;
}
export interface RampageRun extends RampageEntry {
  phase: 'countdown' | 'active'; countdown: number; elapsed: number; startedAt: number;
  kills: number; streak: number; bestStreak: number; combo: number; comboTime: number; lastKillAt: number;
  wrecks: number; survived: number; wave: number; waveKills: number; waveDelay: number; outsideTime: number;
  score: number; actorIds: string[]; vehicleIds: string[]; credited: string[];
  spawnSerial: number; spawnTimer: number; spawnBlocked: number;
  playerCars: string[]; vehicleCauses: Record<string, { player: boolean; at: number }>;
  lastShotWeapon: FirearmId | null; lastShotTick: number; fatal: boolean;
  loan: { legacyEquipped: import('./arsenal').Equipment; weapon: FirearmId; owned: boolean; wasStowed: boolean; magazine: number; reserve: number; equipped: WeaponId };
}
export interface RampageState extends RampageProgress {
  offers: RampageOffer[]; active: RampageRun | null; resultUntil: number;
}
export interface RampageHooks {
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
  reward(id: string, amount: number): boolean;
  capture(preservePose?: boolean): void;
  clearHeat(): void;
  startHeat(tier: number): void;
  damageVehicle(car: VehicleState, amount: number, source: 'melee' | 'firearm', instigatorId: string, direction: Vec2): void;
  spawn(request: { id: string; modelId: string; position: Vec2; heading?: number }): VehicleState | undefined;
}
export interface RampageMetric { label: string; current: number; target: number }
export interface RampageView {
  definition: RampageDefinition; location: RampageLocation;
  offer: RampageOffer | null; run: RampageRun | null; result: RampageResult | null;
  metrics: RampageMetric[]; warning: string | null; progress: number;
}
