import type { CityDistrictId } from './city-content';
import type { GameEvent, Vec2 } from './core/types';

export type RivalMethod = 'firearm' | 'melee' | 'vehicle' | 'reported';
export type RivalStatus = 'active' | 'recovering' | 'dead';
export type RivalAction = 'mark' | 'cancel' | 'sell' | 'expose' | 'route-sell' | 'route-expose';
export interface RivalCaptain {
  id: string;
  gangId: string;
  name: string;
  epithet: string;
  generation: number;
  discovered: boolean;
  encounters: number;
  wins: number;
  defeats: number;
  rank: number;
  grudge: number;
  method: RivalMethod | null;
  scars: string[];
  lastMemory: string;
  recoverUntil: number;
  status: RivalStatus;
}
export interface RivalCrew {
  captain: RivalCaptain;
  power: number;
  intel: number;
  suppressedUntil: number;
  operationCooldownUntil: number;
}
export interface RivalRecord {
  id: number;
  gangId: string;
  captainId: string;
  at: number;
  kind: 'identified' | 'survived' | 'defeated' | 'killed' | 'promoted' | 'marked' | 'stolen' | 'sold' | 'exposed' | 'lost';
  text: string;
}
export interface RivalOperation {
  id: number;
  gangId: string;
  captainId: string;
  district: CityDistrictId;
  meeting: Vec2;
  phase: 'marked' | 'meeting' | 'carried';
  startedAt: number;
  reported: boolean;
  secured: boolean;
  handoff: 'sell' | 'expose';
  /** Runtime link only. Snapshots clear it and restage a meeting away from view. */
  sceneId: number | null;
}
export interface RivalState {
  version: 1;
  seed: number;
  serial: number;
  revision: number;
  crews: Record<string, RivalCrew>;
  archive: RivalCaptain[];
  history: RivalRecord[];
  operation: RivalOperation | null;
}
export type RivalProgress = RivalState;
export interface RivalHooks {
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
  capture(): void;
  reportCrime(tier: number, at: Vec2): void;
}
