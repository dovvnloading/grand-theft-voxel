import type { CityDistrictId } from '../city-content';
import type { Vec2 } from './types';

/** Persistent consequences are deliberately separate from transient street actors. */
export type CrimeOutcome = 'prevented' | 'escaped' | 'paid' | 'lost' | 'recovered' | 'reported' | 'dispersed';
export interface CrimeRecord {
  serial: number;
  definitionId: string;
  district: CityDistrictId;
  gangId: string;
  outcome: CrimeOutcome;
  /** Negative values are actual losses; positive values are property secured, not a cash award. */
  cash: number;
  at: number;
}
export interface CrimeProgress {
  rng: number;
  serial: number;
  cooldown: number;
  victimCooldown: number;
  recent: string[];
  gangHeat: Record<string, number>;
  districtPressure: Record<string, number>;
  communityGoodwill: number;
  history: CrimeRecord[];
  stats: {
    witnessed: number;
    prevented: number;
    escaped: number;
    victimized: number;
    cashLost: number;
    cashRecovered: number;
  };
}

export type CrimePhase = 'approach' | 'warning' | 'active' | 'fleeing' | 'dropped' | 'resolved';
export interface CrimeCast {
  id: string;
  role: 'offender' | 'victim' | 'responder';
  side: number;
  gangId: string;
  name: string;
  maxHealth: number;
  armed: boolean;
  attackTarget: string | null;
  /** One persistent identity may be bound to only one live street actor. */
  rivalId?: string;
  rivalObserved?: boolean;
  rivalMethod?: import('../rival-types').RivalMethod;
  rivalFatal?: boolean;
  rivalInjured?: boolean;
  rivalSettled?: boolean;
}
export interface CrimeScene {
  id: number;
  definitionId: string;
  district: CityDistrictId;
  gangId: string;
  rivalGangId?: string;
  origin: Vec2;
  escape: Vec2;
  phase: CrimePhase;
  elapsed: number;
  phaseTime: number;
  limit: number;
  warningSeconds: number;
  amount: number;
  playerTarget: boolean;
  engaged: boolean;
  discovered: boolean;
  grabbed: boolean;
  harmedLocal: boolean;
  cast: CrimeCast[];
  drop?: Vec2;
  carId?: string;
  carTaken: boolean;
  reportTime: number | null;
  responseDelay: number;
  responderArrived: boolean;
  assisted: boolean;
  cleanupTime: number;
  outcome?: CrimeOutcome;
  lastBark: number;
  lastDamage: number;
  /** Collection meetings use the same capped actor and property lifecycle. */
  rivalOperationId?: number;
}
export interface CrimeState extends CrimeProgress {
  scenes: CrimeScene[];
  nextThink: number;
}

export interface CrimeActorView {
  rivalId?: string;
  name: string;
  color: number;
  maxHealth: number;
  weapon?: 'sidearm';
  revealed: boolean;
  faction: string;
  gangId: string;
  role: CrimeCast['role'];
}
export interface CrimeView {
  id: number;
  title: string;
  phase: string;
  detail: string;
  hint: string;
  faction: string;
  target: Vec2;
  threatened: boolean;
  secondsLeft?: number;
  amount: number;
  moneyLabel: string;
}
export interface CrimeMapMarker {
  id: number;
  at: Vec2;
  label: string;
  kind: 'incident' | 'threat' | 'recovery';
  color: number;
}
