import type { CityDistrictId } from './city-content';
import type { SuspectObservation, SuspectVehicleDescription } from './police-identification';
import type { Protagonist } from './rare-types';
import type { GameEvent, Vec2, VehicleState } from './core/types';
export type OpenFileKind = 'robbery' | 'violence' | 'gunfire';
export type OpenFileSource = 'witness' | 'police';
export type OpenFileAction = 'trace' | 'cancel' | 'route-deal' | 'inform';
export type OpenFileOutcome = 'cold' | 'intercepted' | 'informed' | 'custody';
export interface OpenFileReport { kind: string; tier: number; at: Vec2; observedAt?: number; suspect?: SuspectObservation }
export interface OpenFileReceipt { id: number; kind: OpenFileKind; source: OpenFileSource; tier: number; observation: SuspectObservation }
export interface OpenFileCase {
  id: number; investigator: string; openedAt: number; origin: Vec2; district: CityDistrictId;
  phase: 'pending' | 'open'; quietSeconds: number; renewed: boolean; contactUnavailable: boolean;
  people: Protagonist[]; vehicles: SuspectVehicleDescription[]; receipts: OpenFileReceipt[]; receiptSerial: number;
}
export interface OpenFileRecord extends OpenFileCase { outcome: OpenFileOutcome; closedAt: number; gangId: string | null }
export interface OpenFileTransfer {
  caseId: number; phase: 'marked' | 'tailing' | 'handoff' | 'carried';
  start: Vec2; stop: Vec2; packet: Vec2; heading: number; axis: 'x' | 'z'; line: number; direction: 1 | -1;
  retrySeconds: number;
}
export interface OpenFileProgress {
  version: 1; seed: number; serial: number; revision: number;
  active: OpenFileCase | null; archive: OpenFileRecord[]; operation: OpenFileTransfer | null;
  tracked: 'transfer' | 'deal' | null; graceSeconds: number;
}
export interface OpenFileRuntime {
  resumePending: boolean; carId: string | null; started: boolean; elapsed: number; lostSeconds: number;
  lastSeen: Vec2 | null; lastSeenAt: number; nextStageAt: number;
  observerId: string | null; recognitionKey: string | null; recognitionSeconds: number; warningShown: boolean;
}
export interface OpenFileState extends OpenFileProgress { runtime: OpenFileRuntime }
export interface OpenFileHooks {
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
  capture(): void;
  reportCrime(tier: number, at: Vec2, suspect?: SuspectObservation): void;
  spawn(id: string, modelId: string, at: Vec2, heading: number): VehicleState | undefined;
}
export interface OpenFileMarker { id: string; at: Vec2; label: string; kind: 'transfer' | 'packet' | 'deal'; selected: boolean }
export interface OpenFileView {
  active: OpenFileCase | null; archive: readonly OpenFileRecord[];
  investigator: { id: string; name: string; title: string; motto: string } | null;
  phase: 'none' | 'pending' | 'open' | OpenFileTransfer['phase']; title: string; detail: string;
  quietRemaining: number; recognition: number; warning: string; operation: OpenFileTransfer | null;
  packetVisible: boolean; target: Vec2 | null; knownPeople: string; knownVehicles: string[];
}
