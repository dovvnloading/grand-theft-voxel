import type { IncidentRoad } from './world-incident-types';
import type { SuspectObservation } from '../police-identification';
import type { Vec2 } from './types';

/** Ordinary street work has its own quiet cadence, separate from player jobs. */
export type CivicFamily = 'sanitation' | 'signal-repair' | 'traffic-stop' | 'ambulance';
export type CivicPhase = 'dispatch' | 'inbound' | 'working' | 'boarding' | 'departing' | 'cleared';
export type CivicRole = 'sanitation' | 'technician' | 'officer';
export interface CivicProgress {
  rng: number;
  serial: number;
  cooldown: number;
  transitCooldown: number;
  recent: CivicFamily[];
  completed: number;
}
export interface CivicCrew {
  id: string;
  role: CivicRole;
  task: 'riding' | 'to-bin' | 'lift' | 'to-hopper' | 'load' | 'return' | 'to-work' | 'work' | 'to-car' | 'flee';
  timer: number;
  home: Vec2;
  carrying: boolean;
  working: boolean;
}
export interface CivicCollection extends Vec2 {
  /** Bags awaiting collection; interrupted lifts move into the dropped list. */
  bags: number;
  initialBags: number;
  stand: Vec2;
  collected: boolean;
}
export interface CivicScene {
  id: number;
  family: CivicFamily;
  phase: CivicPhase;
  phaseTime: number;
  elapsed: number;
  origin: Vec2;
  road: IncidentRoad;
  vehicleId: string | null;
  crew: CivicCrew[];
  stand: Vec2;
  approach: Vec2;
  heading: number;
  dispatchAt: number;
  retryAt: number;
  interrupted: boolean;
  reported: boolean;
  /** Work only advances while the assigned worker is physically able to work. */
  work: number;
  lastCue: number;
  cones: Vec2[];
  claimed?: boolean;
  credited?: boolean;
  seenEvent?: number;
  offence?: Vec2;
  /** Identity and location at the action, not the later radio/report tick. */
  offenceSuspect?: SuspectObservation;
  /** Crew who saw the action and suspect; later arrivals cannot infer either. */
  offenceWitnesses?: string[];
  offenceReported?: boolean;
  collection?: { stops: CivicCollection[]; index: number; loaded: number; compact: number; dropped?: Vec2[] };
  signal?: {
    junctionId: string; state: 'failed' | 'testing' | 'restored'; cabinet: Vec2; clearance: number; opened?: boolean;
    /** Unattended offscreen retirement still clears traffic; it earns no repair credit. */
    retireUntil?: number;
    retireAt?: number;
  };
  stop?: {
    vehicleId: string;
    /** Return the ordinary driver's route once the officer is safely aboard. */
    route: Vec2[];
    routeIndex: number;
    stand: Vec2;
    released: boolean;
    stage: 'following' | 'contact' | 'records' | 'returning';
    initialHealth: number;
    stageTime: number;
    releasedAt?: number;
  };
}
export interface CivicState extends CivicProgress {
  scenes: CivicScene[];
  nextThink: number;
  /** Leftovers stay physical until safely out of sight. */
  strays: string[];
  /** Recently serviced blocks cannot immediately become the next work site. */
  serviced: { at: Vec2; until: number }[];
}
