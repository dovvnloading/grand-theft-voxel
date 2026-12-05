import type { Vec2 } from './core/types';

/** Live street services never own campaign actors, rewards or saved progress. */
export type EmergencyService = 'medical' | 'fire';
export type EmergencyPhase = 'reported' | 'responding' | 'working' | 'returning' | 'departing' | 'withdrawn';
export type EmergencyCrewAction = 'aboard' | 'approach' | 'treat' | 'assess' | 'spray' | 'return' | 'downed';
export type EmergencyOutcome = 'treated' | 'assessed' | 'extinguished' | 'cleared' | 'unsafe' | 'blocked' | 'lost';

/** Physical bodies live in GameState.peds, using the ordinary impact and weapon rules. */
export interface EmergencyCrewMember {
  actorId: string;
  service: EmergencyService;
  seat: number;
  action: EmergencyCrewAction;
  /** Only present while a geometrically valid spray is actually doing work. */
  sprayTarget?: Vec2;
  hosePath?: Vec2[];
  blockedFor: number;
}

export interface EmergencyIncident {
  id: string;
  service: EmergencyService;
  phase: EmergencyPhase;
  targetId: string;
  /** Ambient residents reuse their id when they leave the simulation. */
  targetGeneration?: number;
  position: Vec2;
  staging: Vec2;
  heading: number;
  createdAt: number;
  dispatchAt: number;
  phaseAt: number;
  expiresAt: number;
  nextPlanAt: number;
  vehicleId?: string;
  crew: EmergencyCrewMember[];
  cones?: Vec2[];
  /** Seconds of uninterrupted, physically present aid. */
  progress: number;
  treatmentSeconds: number;
  dangerousUntil: number;
  lastTargetHealth: number;
  lastTargetPosition: Vec2;
  status: string;
  outcome?: EmergencyOutcome;
  noticeUntil: number;
  departure?: Vec2;
  settled: boolean;
  /** Once taken, a unit is never reclaimed or removed by its old dispatch. */
  claimed?: boolean;
}

export interface EmergencyResponseState {
  serial: number;
  nextScanAt: number;
  nextDispatchAt: number;
  incidents: EmergencyIncident[];
  /** Bounded expiry map; values are simulation times, never wall-clock times. */
  serviced: Record<string, number>;
}

export const EMERGENCY_RESPONSE = Object.freeze({
  maximumIncidents: 2,
  crewPerUnit: 2,
  scanInterval: 1.25,
  detectionRadius: 125,
  casualtyHealth: 45,
  dispatchDelay: 2.5,
  incidentLifetime: 145,
  medicalSeconds: 6,
  assessmentSeconds: 3.5,
  suppressionSeconds: 2.5,
  sceneDangerRadius: 26,
  treatmentRange: 1.65,
  sprayRange: 11,
  serviceCooldown: 90,
  maximumRemembered: 80,
  routePlansPerDispatch: 18,
});

export function createEmergencyResponse(): EmergencyResponseState {
  return { serial: 0, nextScanAt: 3, nextDispatchAt: 0, incidents: [], serviced: {} };
}
