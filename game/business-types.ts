import type { CityDistrictId } from './city-content';
import type { GameEvent, Vec2, VehicleState } from './core/types';

export type BusinessId = 'taxi' | 'medical' | 'recovery' | 'courier';
export type BusinessAction = 'buy' | 'start' | 'repeat' | 'collect' | 'retry' | 'abandon';
export type BusinessStepAction = 'pickup' | 'dropoff' | 'load' | 'deliver' | 'inspect' | 'repair' | 'return';

/** Authored service work, expressed as real places and explicit handoffs. */
export interface BusinessStep {
  position: Vec2;
  label: string;
  action: BusinessStepAction;
  onFoot?: boolean;
  holdSeconds?: number;
  /** Recovery callouts place a real customer car at the service location. */
  customerModelId?: string;
  customerHeading?: number;
  /** Named customer, consignment or repair case shown on the live manifest. */
  subject?: string;
  /** Authored acknowledgement for this specific completed handoff. */
  completion?: string;
  /** Dispatch beat revealed once when the current service stop comes into view. */
  event?: { title: string; detail: string };
  message: string;
}

export interface BusinessMission {
  id: string;
  title: string;
  briefing: string;
  completion: string;
  payout: number;
  bonus: number;
  /** A service target for the optional bonus; missing the target never ends a shift. */
  parSeconds: number;
  cleanDamage: number;
  steps: readonly BusinessStep[];
}

export interface BusinessDefinition {
  id: BusinessId;
  name: string;
  contact: string;
  premise: string;
  price: number;
  districtId: CityDistrictId;
  desk: Vec2;
  bay: Vec2;
  heading: number;
  modelId: string;
  color: number;
  missions: readonly BusinessMission[];
  repeatable: readonly BusinessMission[];
  /** Full-rate income per five minutes of unpaused play, unlocked after chapter five. */
  incomePerPeriod: number;
  incomeCap: number;
}

export interface BusinessRecord {
  owned: boolean;
  /** Number of consecutively completed authored chapters. */
  chapter: number;
  repeats: number;
  treasury: number;
  incomeSeconds: number;
  totalEarned: number;
  collections: number;
  incomeCollected: number;
  /** Zero-based completed chapter / shift indices which earned their service bonus. */
  chapterBonuses: number[];
  repeatBonuses: number[];
  /** A new identity for each issued company vehicle; an old parked car is never teleported. */
  vehicleSerial: number;
}

export interface BusinessRun {
  businessId: BusinessId;
  missionId: string;
  repeat: boolean;
  step: number;
  vehicleId: string;
  serviceVehicleId: string | null;
  elapsed: number;
  damageTaken: number;
  lastHealth: number;
  dwell: number;
  suspended: boolean;
  /** Last arrival briefing delivered; persisted so loading does not repeat it. */
  announcedStep: number;
}

export interface BusinessState {
  version: 1;
  records: Record<BusinessId, BusinessRecord>;
  active: BusinessRun | null;
  trackedId: BusinessId | null;
  lastResult: string | null;
  revision: number;
}

/** Vehicle creation stays with the simulation so clearance and population limits are shared. */
export interface BusinessHooks {
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
  reward(id: string, amount: number): boolean;
  capture(): void;
  /** Commit income metadata without moving an unrelated story's recovery point. */
  persist(): void;
  spawn(id: string, modelId: string, position: Vec2, heading: number): VehicleState | undefined;
}
