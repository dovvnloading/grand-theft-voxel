import type { GameEvent, GameInput, Vec2, VehicleState } from './core/types';

/** Race content stays in metres and seconds, like the ordinary driving simulation. */
export interface StreetRaceDefinition {
  id: string; title: string; district: string; description: string;
  meet: Vec2; start: Vec2; heading: number;
  /** Ordered road centreline gates. The last segment closes back to route[0]. */
  route: readonly Vec2[];
  laps: number; buyIn: number;
  /** Gross returned cash by finish position, before clean-driving bonuses. */
  purse: readonly [number, number, number, number];
  timeLimit: number; parTime: number; accent: number;
}
export interface StreetRivalDefinition {
  id: string; name: string; modelId: string; color: number;
  pace: number; temper: number; courage: number; style: string;
}
export interface StreetRaceResult {
  raceId: string; title: string; place: number; time: number;
  payout: number; buyIn: number; cleanBonus: number; penalty: number; reputationDelta: number;
  outcome: 'won' | 'placed' | 'lost' | 'disqualified' | 'retired' | 'interrupted';
  reason: string; clean: boolean;
}
export interface StreetRaceRecord { starts: number; wins: number; bestTime: number; lastPlace: number }
/** Committed together with the stake, before the starting lights. */
export interface RaceEntryReceipt { raceId: string; serial: number; buyIn: number; vehicleId: string }
/** Only settled records and a paid entry receipt cross a save boundary. */
export interface StreetRacingProgress {
  version: 1; rng: number; eligibleTime: number; cooldown: number; serial: number;
  known: string[]; reputation: number; grudges: Record<string, number>; bannedUntil: number;
  starts: number; wins: number; cleanFinishes: number; totalEarned: number;
  records: Record<string, StreetRaceRecord>;
  lastResult: StreetRaceResult | null; entry: RaceEntryReceipt | null;
}
export interface StreetRaceMeet { raceId: string; expires: number; discovered: boolean; vehicleIds: string[]; confirmUntil: number }
export interface StreetRaceRival {
  id: string; vehicleId: string; gate: number; lap: number; passed: number;
  finishTime: number | null; retired: boolean; anger: number; provokedAt: number;
  collisionAfter: number; attackUntil: number; attackAfter: number; pace: number; lastProgressAt: number;
}
export interface StreetRaceRun {
  raceId: string; serial: number; phase: 'countdown' | 'racing' | 'escape' | 'finished';
  vehicleId: string; elapsed: number; countdown: number; gate: number; lap: number; passed: number;
  place: number; rivals: StreetRaceRival[]; penalty: number; infractions: number; dirty: number;
  violence: boolean; offCourseTime: number; wrongWay: boolean; warning: string | null;
  escapeTime: number; result: StreetRaceResult | null; cleanPasses: number; lastPlace: number; lastAhead: string[];
  barkAfter: number; lastProgressAt: number; leaveTime: number; courseWarningAt: number; lastCountdown: number;
  playerStart: Vec2; acceptedAt: number;
  playerFinishTime: number | null; settledAt: number | null; cruiseSpeed: number;
}
export interface StreetRacingState extends StreetRacingProgress {
  meet: StreetRaceMeet | null; active: StreetRaceRun | null;
  departures: { vehicleIds: string[]; until: number }[];
}
export interface StreetRaceHooks {
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
  reward(id: string, amount: number): boolean;
  capture(): void;
  spawn(request: { id: string; modelId: string; context: { source: 'event'; tag: string }; position: Vec2; heading?: number }): VehicleState | undefined;
  reportCrime(tier: number, at: Vec2): void;
}
export interface StreetRaceView {
  definition: StreetRaceDefinition; meet: StreetRaceMeet | null; run: StreetRaceRun | null;
  position: number; total: number; nextGate: Vec2 | null; lap: number; laps: number; progress: number;
  hostility: 'clean' | 'warned' | 'hostile' | 'banned'; result: StreetRaceResult | null;
  standings: { id: string; name: string; place: number; player: boolean; finished: boolean; retired: boolean; anger: number }[];
}
/** The core returns ordinary input; no race car has a second physics model. */
export type StreetRaceControl = GameInput | null;
