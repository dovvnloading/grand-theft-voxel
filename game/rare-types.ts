import type { ActorEmit } from './core/actors';
import type { GameState, NpcSnapshot, Vec2, VehicleSnapshot, VehicleState } from './core/types';

export type Protagonist = 'mara' | 'kian';
export type RareId = 'M01' | 'M02' | 'M03' | 'M04' | 'M05' | 'M06' | 'M07' | 'M08' | 'M09' | 'M10' | 'M11' | 'M12' | 'M13'
  | 'K01' | 'K02' | 'K03' | 'K04' | 'K05' | 'K06' | 'K07' | 'K08' | 'K09' | 'K10' | 'K11' | 'K12';
export interface RareDefinition {
  id: RareId; owner: Protagonist; region: 'city' | 'county'; title: string; location: string;
  at: Vec2; radius: number; episodes: number; accent: number; contact: string;
  cue: string; invitation: string; directions: string;
}
export interface RareMemory {
  flags: Record<string, boolean>;
  values: Record<string, number>;
  text: Record<string, string>;
}
export interface RareRun extends RareMemory {
  id: RareId; owner: Protagonist;
  /** Zero based: each visit is an activity. The character is free between visits. */
  episode: number; stage: number; elapsed: number; stageTime: number; progress: number;
  actors: string[]; vehicles: string[]; origin: Vec2;
}
export interface RareRecord extends RareMemory {
  episode: number; known: boolean; completed: boolean; outcome: string;
  nextAt: number; leftSite: boolean; visits: number;
}
export interface RareWreck extends VehicleSnapshot {
  owner: Protagonist; abandonedAt: number; radio: string;
}
export interface RareState {
  version: 1; rng: number; eligibleTime: number; cooldown: number;
  offer: RareId | null; active: RareRun | null;
  offers: Record<Protagonist, RareId | null>;
  records: Partial<Record<RareId, RareRecord>>;
  wrecks: RareWreck[];
  actors: NpcSnapshot[];
  vehicles: VehicleSnapshot[];
  revision: number;
}
export interface RareTarget extends Vec2 {
  id: string; label: string; radius?: number; inVehicle?: boolean;
}
export interface RarePropView extends Vec2 {
  id: string; kind: string; label: string; status: 'idle' | 'target' | 'spent' | 'choice';
  heading?: number; progress?: number; variant?: string; color?: number; scale?: number;
}
export interface RareCastView extends Vec2 {
  id: string; name: string; color: number; heading?: number;
  pose?: 'standing' | 'sitting' | 'down' | 'working';
}
export interface RareView {
  id: RareId; title: string; phase: string; accent: number; progress: number;
  props: RarePropView[]; actors?: RareCastView[]; targets: RareTarget[]; pressure?: string;
}
export interface RareHooks {
  emit: ActorEmit;
  capture(): void;
  reward(key: string, amount: number): void;
  /** Settle an episode and release its character lock in the same transaction. */
  finish(outcome: string, payout?: number, followup?: boolean): void;
  fail(reason: string): void;
  spawnVehicle(id: string, modelId: string, at: Vec2, heading?: number): VehicleState | undefined;
}
export type RareDirectorHooks = Pick<RareHooks, 'emit' | 'capture' | 'reward' | 'spawnVehicle'>;
export interface ProtagonistPose extends Vec2 {
  heading: number; health: number; vehicleId: string | null;
}
export interface ProtagonistState {
  active: Protagonist; poses: Record<Protagonist, ProtagonistPose>; switchedAt: number;
  /** The rescue snapshot remains historical after Kian becomes the controlled body. */
  companionRetired?: boolean;
}
export const rareDistance = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
export const rarePlayer = (s: GameState): Vec2 => s.vehicles.find(v => v.id === s.player.vehicleId) ?? s.player;
export const rarePoint = (run: RareRun, x: number, z: number): Vec2 => ({ x: run.origin.x + x, z: run.origin.z + z });
export function rareStage(run: RareRun, stage: number, h?: RareHooks): void {
  run.stage = stage; run.stageTime = 0; run.progress = 0; h?.capture();
}
export function rareRecord(state: RareState, id: RareId): RareRecord {
  return state.records[id] ??= { episode: 0, known: false, completed: false, outcome: '', nextAt: 0,
    leftSite: false, visits: 0, flags: {}, values: {}, text: {} };
}
export function rareTargetAt(s: GameState, view: RareView): RareTarget | undefined {
  const at = rarePlayer(s);
  return view.targets.filter(t => (!s.player.vehicleId || t.inVehicle) && rareDistance(at, t) <= (t.radius ?? 3.5))
    .sort((a, b) => rareDistance(at, a) - rareDistance(at, b))[0];
}
