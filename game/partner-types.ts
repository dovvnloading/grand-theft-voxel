import type { ActorEmit } from './core/actors';
import type { Vec2 } from './core/types';
import type { Protagonist, ProtagonistPose } from './rare-types';

export type PartnerAction = 'invite' | 'follow' | 'hold' | 'defensive' | 'passive' | 'dismiss' | 'track';
export type PartnerPhase = 'idle' | 'rendezvous' | 'together';
export type PartnerOrder = 'follow' | 'hold';
export type PartnerStance = 'defensive' | 'passive';
export type PartnerStatus = 'idle' | 'rendezvous' | 'following' | 'holding' | 'boarding' | 'riding'
  | 'separated' | 'defending' | 'downed' | 'reviving' | 'waiting';

export interface PartnerStats {
  outings: number;
  togetherSeconds: number;
  /** Threats the partner helped defeat, rather than shots fired or rewards earned. */
  assists: number;
  revives: number;
}

/** Additive save record. A passenger's vehicle belongs here, never in a driver bookmark. */
export interface PartnerProgress {
  version: 1;
  lead: Protagonist | null;
  leader: Protagonist | null;
  phase: PartnerPhase;
  order: PartnerOrder;
  stance: PartnerStance;
  tracked: boolean;
  pose: ProtagonistPose | null;
  /** Last actual clear foot position; also the fallback if saved transport is unavailable. */
  safePose: ProtagonistPose | null;
  stats: PartnerStats;
  lastMessage: string;
  /** A downed partner released to care needs active world time before another outing. */
  recoveryUntil: number;
}

export interface PartnerState extends PartnerProgress {
  status: PartnerStatus;
  reason: string;
  rescue: number;
  rescueHealth: number;
  rescuePosition: Vec2 | null;
  commandHeld: boolean;
  lastEvent: number;
  threatId: string | null;
  threatUntil: number;
  nextThreatScan: number;
  rounds: number;
  reloadUntil: number;
  contributed: string[];
  separatedWarned: boolean;
  downedAnnounced: boolean;
  lastCapture: number;
  nextPathAt: number;
  pathTarget: Vec2 | null;
}

export interface PartnerHooks { emit: ActorEmit; capture?(): void }
export interface PartnerCommandResult { ok: boolean; message: string }
export interface PartnerView {
  available: boolean;
  unavailableReason: string | null;
  active: boolean;
  lead: Protagonist;
  name: string;
  phase: PartnerPhase;
  status: PartnerStatus;
  statusLabel: string;
  order: PartnerOrder;
  stance: PartnerStance;
  health: number;
  distance: number;
  target: Vec2 | null;
  tracked: boolean;
  rescueProgress: number;
  detail: string;
  lastMessage: string;
  stats: PartnerStats;
  commands: { action: PartnerAction; label: string; disabled: boolean; reason?: string }[];
}
