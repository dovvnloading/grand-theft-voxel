import type { ActorEmit } from './core/actors';
import type { Vec2 } from './core/types';
import type { Protagonist, ProtagonistPose } from './rare-types';

export type PartnerAction = 'invite' | 'summon' | 'follow' | 'hold' | 'defensive' | 'passive' | 'dismiss' | 'track';
export type PartnerPhase = 'idle' | 'rendezvous' | 'together';
export type PartnerOrder = 'follow' | 'hold';
export type PartnerStance = 'defensive' | 'passive';
export type PartnerStatus = 'idle' | 'rendezvous' | 'following' | 'holding' | 'boarding' | 'riding'
  | 'separated' | 'defending' | 'downed' | 'reviving' | 'waiting' | 'travelling' | 'standby';

/** An outing waiting to continue: after a job ('stay') or a partner on the way by cab ('come'). */
export interface PartnerResume {
  lead: Protagonist;
  leader: Protagonist;
  order: PartnerOrder;
  stance: PartnerStance;
  /** Earliest played time at which the partner reappears. */
  at: number;
  mode: 'stay' | 'come';
}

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
  /** Optional; absent in older saves. */
  resume?: PartnerResume | null;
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
  /** Smoothed direction of travel, so the follow slot does not swing with the aim cursor. */
  travelHeading: number;
  lastPlayer: Vec2 | null;
  hurryUntil: number;
  hornHeld: boolean;
  /** Set when a fare took the seat; the partner follows again once it is free. */
  autoHold: boolean;
  nextResumeCheck: number;
  nextShotAt: number;
}

export interface PartnerHooks { emit: ActorEmit; capture?(): void }
export interface PartnerCommandResult { ok: boolean; message: string }
export interface PartnerView {
  available: boolean;
  unavailableReason: string | null;
  active: boolean;
  /** An outing that resumes after a job, or a partner travelling to you. */
  pending: 'stay' | 'come' | null;
  eta: number;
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
