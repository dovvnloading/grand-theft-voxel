import type { CityDistrictId } from './city-content';
import type { VehicleKind, VehicleSpec } from './core/types';

/** Physical families stay compatible with version-one saves; models carry identity. */
export type VehicleBody = 'hatchback' | 'sedan' | 'wagon' | 'coupe' | 'fastback' | 'convertible'
  | 'pickup' | 'suv' | 'van' | 'box-truck' | 'flatbed' | 'tanker' | 'bus' | 'minibus'
  | 'motorcycle' | 'scooter' | 'tow-truck' | 'garbage-truck' | 'fire-engine' | 'ambulance'
  | 'armored' | 'apc' | 'tank' | 'buggy' | 'tractor' | 'forklift' | 'loader' | 'monster' | 'limousine';
export type VehicleCategory = 'compact' | 'sedan' | 'estate' | 'coupe' | 'sports' | 'offroad'
  | 'pickup' | 'van' | 'motorcycle' | 'taxi' | 'commercial' | 'transit' | 'utility'
  | 'police' | 'fire' | 'medical' | 'rescue' | 'tactical' | 'military' | 'mission' | 'event';
export type EmergencyService = 'police' | 'fire' | 'medical' | 'rescue' | 'tactical' | 'military';
export interface VehicleVisual {
  body: VehicleBody;
  /** Overall roof height in metres, before removable equipment. */
  height: number;
  accent: number;
  livery: 'none' | 'taxi' | 'police' | 'sheriff' | 'fire' | 'medical' | 'utility'
    | 'military' | 'racing' | 'security' | 'transit' | 'news';
  variant: number;
  roof: 'plain' | 'rack' | 'taxi' | 'lightbar' | 'ladder' | 'spare' | 'beacon';
  axles: 2 | 3;
  lightbar: 'none' | 'red-blue' | 'red' | 'amber';
}
export interface VehicleAvailability {
  /** Zero explicitly excludes a model from this ambient pool. */
  trafficWeight: number;
  parkedWeight: number;
  /** Per-district multipliers; omitted districts use one. Zero excludes that district. */
  districts: Partial<Record<CityDistrictId, number>>;
  missions: readonly string[];
  events: readonly string[];
  emergency?: { service: EmergencyService; minTier: number; maxTier: number };
}
export interface VehicleDefinition {
  id: string;
  name: string;
  kind: VehicleKind;
  category: VehicleCategory;
  spec: VehicleSpec;
  visual: VehicleVisual;
  /** Includes the driver's seat. One-seat equipment cannot carry a companion or fare. */
  seats: number;
  /** Multiplies resistance, keeping condition normalized to 0–100. */
  damageResistance: number;
  availability: VehicleAvailability;
}
export type VehicleSpawnContext =
  | { source: 'traffic' | 'parked'; district?: CityDistrictId }
  | { source: 'mission' | 'event'; tag: string }
  | { source: 'emergency'; service: EmergencyService; tier: number };
