import type { GameEvent, GameState, Vec2 } from './core/types';
import type { BehaviorTick } from './core/police-behavior';
import type { PoliceObserverKind, PoliceSightObservation, SuspectDescription, SuspectObservation } from './police-identification';
import { suspectDescriptionLabel } from './police-identification';

export type PoliceHuntRole = 'lead' | 'intercept' | 'sweep' | 'contain';
export type PoliceHuntAction = 'pursue' | 'intercept' | 'investigate' | 'sweep' | 'scan' | 'contain' | 'regroup';
export type PoliceHuntStage = 'contact' | 'investigate' | 'sweep' | 'release';
export type PoliceHuntSectorKind = 'road' | 'foot' | 'air' | 'water' | 'clue';
export interface PoliceHuntObservation extends PoliceSightObservation {
  /** Supplied only after physical sight AND suspect identification succeed. */
  suspect?: SuspectObservation;
}
export interface PoliceHuntEvidence {
  at: Vec2; observedAt: number; receivedAt: number;
  source: 'police' | 'witness'; observerId?: string;
  subject: SuspectDescription;
  velocity: Vec2; speed: number; heading?: number;
}
export interface PoliceHuntOrder {
  role: PoliceHuntRole; action: PoliceHuntAction;
  target: Vec2; lookAt?: Vec2; speed: number;
  direct: boolean; sectorId?: string; evidenceAt: number;
  permitDismount: boolean;
}
export interface PoliceHuntSector {
  id: string; at: Vec2; radius: number; kind: PoliceHuntSectorKind;
  status: 'pending' | 'assigned' | 'cleared'; role: PoliceHuntRole;
  generation: number; priority: number; assignedTo?: string; leaseUntil: number;
  clearedAt?: number; failedUntil: number;
}
export interface PoliceHuntClue {
  id: string; at: Vec2; heardAt: number; observerId: string; radius: number; kind: 'gunshot';
  expiresAt: number;
  taskedAt?: number;
}
export interface PoliceHuntUnit {
  id: string; kind: PoliceObserverKind; at: Vec2;
  role: PoliceHuntRole; order?: PoliceHuntOrder;
  direct: boolean; localEvidence?: PoliceHuntEvidence; sharedAt: number;
  fixed: boolean; nextOrderAt: number;
  sectorId?: string; leaseUntil: number; arrived: boolean; scanFor: number;
  progressAt: number; progressTick: number; lastProgressPosition?: Vec2;
  lastDistance: number; bestDistance: number; stalledFor: number;
  projectedTarget?: Vec2;
  blockedUntil: number; touchedAt: number;
  tree?: BehaviorTick; execution?: BehaviorTick;
  executionAt?: number;
}
export interface PoliceHuntState {
  stage: PoliceHuntStage; contact: boolean; evidence: PoliceHuntEvidence;
  pending?: { evidence: PoliceHuntEvidence; deliverAt: number };
  trail: PoliceHuntEvidence[]; units: PoliceHuntUnit[]; sectors: PoliceHuntSector[]; clues: PoliceHuntClue[];
  generation: number; serial: number; sectorOrigin: Vec2;
  nextPlanAt: number; nextRadioAt: number; lastStepTick: number; lastInputAt: number;
  uncertainty: number; confidence: number; tactic: string;
  announcement: string; announcementUntil: number; nextAnnouncementAt: number;
  lastClearAnnouncement: number;
  announcedClues: string[];
  tree?: BehaviorTick;
}
export interface PoliceHuntProgress {
  at: Vec2; dt: number; arrived?: boolean; scanning?: boolean; blocked?: boolean;
  /** Actual navigable goal, if a marine/air consumer projected its assigned focus. */
  target?: Vec2;
}
export type PoliceHuntEmit = (key: string, extra?: Partial<GameEvent>) => void;
export const POLICE_HUNT = Object.freeze({
  maxUnits: 32, maxSectors: 28, maxTrail: 10, maxClues: 4,
  planInterval: .7, radioDelay: .65, radioInterval: .8,
  assignmentLease: 14, assignmentFailure: 4, stalledSeconds: 8,
  groundScanSeconds: 2.7, footScanSeconds: 2.1, airScanSeconds: 3.8, marineScanSeconds: 3.2,
  clueSeconds: 12, maximumUncertainty: 120,
});
export interface PoliceHuntView {
  stage: PoliceHuntStage; contact: boolean;
  lastContact: { at: Vec2; observedAt: number; source: 'police' | 'witness'; label: string };
  uncertainty: number; tactic: string; announcement: string;
  sectorCount: number; searchedCount: number;
  sectors: { id: string; at: Vec2; radius: number; status: PoliceHuntSector['status']; role: PoliceHuntRole }[];
}
/** Presentation consumes the same evidence and actual sector completion as AI. */
export function policeHuntView(s: GameState): PoliceHuntView | null {
  const hunt = s.wanted.hunt;
  if (!hunt || !s.wanted.identity || s.wanted.phase === 'clear') return null;
  return { stage: hunt.stage, contact: hunt.contact,
    lastContact: { at: { ...hunt.evidence.at }, observedAt: hunt.evidence.observedAt,
      source: hunt.evidence.source, label: suspectDescriptionLabel(hunt.evidence.subject) },
    uncertainty: hunt.uncertainty, tactic: hunt.tactic,
    announcement: s.time < hunt.announcementUntil ? hunt.announcement : '',
    sectorCount: hunt.sectors.length, searchedCount: hunt.sectors.filter(sector => sector.status === 'cleared').length,
    sectors: hunt.sectors.map(sector => ({ id: sector.id, at: { ...sector.at }, radius: sector.radius,
      status: sector.status, role: sector.role })) };
}
