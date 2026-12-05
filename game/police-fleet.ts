import { canSpawnVehicle, vehicleDefinition } from './vehicle-catalog';
import type { EmergencyService, VehicleDefinition } from './vehicle-types';

export type PoliceAgency = 'city' | 'county' | 'swat' | 'military';
/** A specialist left over from an earlier call cannot join a minor offence. */
export function policeAgencyMayRespond(agency: PoliceAgency, tier: number): boolean {
  return tier >= (agency === 'military' ? 5 : agency === 'swat' ? 3 : 1);
}
export interface PoliceUnitProfile {
  agency: PoliceAgency;
  /** Includes the driver. Capacity and deployment are separate from empty seats. */
  crewSize: number;
  /** Seconds between successive exits, so a squad cannot appear in one frame. */
  deployInterval: number;
  heavyTransport?: boolean;
}

const CITY: Readonly<PoliceUnitProfile> = Object.freeze({ agency: 'city', crewSize: 1, deployInterval: .75 });
const COUNTY: Readonly<PoliceUnitProfile> = Object.freeze({ agency: 'county', crewSize: 1, deployInterval: .75 });
const unit = (agency: PoliceAgency, crewSize: number, deployInterval: number, heavyTransport = false): Readonly<PoliceUnitProfile> =>
  Object.freeze({ agency, crewSize, deployInterval, ...(heavyTransport ? { heavyTransport } : {}) });

const PROFILES: Readonly<Record<string, Readonly<PoliceUnitProfile>>> = Object.freeze({
  'vesper-patrol': CITY, 'regent-interceptor': CITY, 'fleetline-patrol': CITY,
  'harbor-patrol-suv': CITY, 'metro-patrol-suv': CITY, 'detective-unmarked': CITY,
  'county-cruiser': COUNTY, 'county-interceptor': COUNTY, 'county-trailwarden': COUNTY,
  'swat-entry-van': unit('swat', 4, .8),
  'swat-carrier': unit('swat', 6, .85),
  'swat-command': unit('swat', 4, .95),
  'tactical-rescue': unit('swat', 6, .9),
  'federal-armored': unit('swat', 4, .85),
  'riot-control': unit('swat', 6, .9),
  'riot-water-cannon': unit('swat', 2, 1),
  'command-communications': unit('swat', 4, 1),
  'garrison-jeep': unit('military', 2, .7),
  'garrison-recon': unit('military', 3, .8),
  'garrison-command': unit('military', 3, .85),
  'recon-scout': unit('military', 3, .8),
  // Driver and front passenger plus two rear benches of three: eight total.
  'garrison-transport': unit('military', 8, .9, true),
  'sentinel-apc': unit('military', 6, .95),
  'rampart-apc': unit('military', 6, .95),
  'bastion-tank': unit('military', 2, 1),
  'bulwark-tank': unit('military', 2, 1),
  'field-ambulance': unit('military', 2, 1),
  'garrison-fuel': unit('military', 2, 1),
});

/** Legacy patrols and authored unmarked cars keep their original single officer. */
export function policeUnitProfile(modelId?: string): Readonly<PoliceUnitProfile> {
  return modelId && Object.hasOwn(PROFILES, modelId) ? PROFILES[modelId] : CITY;
}

export interface PoliceFleetRequest {
  jurisdiction: 'city' | 'county';
  tier: number;
  /** Time at the current wanted tier; escalation does not inherit lower-tier age. */
  escalationAge: number;
  /** Include occupied vehicles and dismounted crews whose vehicle is still assigned. */
  activeModelIds?: readonly string[];
  /** Most recent dispatch is last. This is a bounded history owned by the caller. */
  recentModelIds?: readonly string[];
}

type FleetEntry = readonly [modelId: string, weight: number];
const CITY_POOL: readonly FleetEntry[] = [
  ['vesper-patrol', 3], ['regent-interceptor', 2.5], ['fleetline-patrol', 2.5],
  ['harbor-patrol-suv', 1.5], ['metro-patrol-suv', 1.75], ['detective-unmarked', .8],
];
const COUNTY_POOL: readonly FleetEntry[] = [
  ['county-trailwarden', 4], ['county-cruiser', 3], ['county-interceptor', 2],
];
const SWAT_INITIAL: readonly FleetEntry[] = [['swat-entry-van', 1]];
const SWAT_POOL: readonly FleetEntry[] = [
  ['swat-entry-van', 3], ['swat-carrier', 2.5], ['swat-command', 1],
  ['federal-armored', 1], ['tactical-rescue', .5],
];
const MILITARY_POOL: readonly FleetEntry[] = [
  ['garrison-jeep', 3], ['garrison-recon', 3], ['garrison-command', 2], ['recon-scout', 2],
];
const TRANSPORT_POOL: readonly FleetEntry[] = [['garrison-transport', 1]];

/** Specialist assignment delays are additional to ordinary dispatch pacing. */
export const POLICE_FLEET_DELAYS = Object.freeze({ swatTier3: 24, swatTier4: 16, military: 20, transport: 40 });

/** Jurisdiction and escalation select the pool; the caller still owns unit caps,
 * safe spawn locations, road fitting and staggered arrival times. No hidden RNG. */
export function selectPoliceVehicle(request: PoliceFleetRequest, roll: number,
  fits?: (model: VehicleDefinition) => boolean): VehicleDefinition | undefined {
  if (!Number.isInteger(request.tier) || request.tier < 1 || request.tier > 5 ||
    !Number.isFinite(roll) || roll < 0 || roll > 1) return undefined;
  const active = request.activeModelIds ?? [], recent = request.recentModelIds ?? [];
  const age = Number.isFinite(request.escalationAge) ? Math.max(0, request.escalationAge) : 0;
  const count = (agency: PoliceAgency) => active.filter(id => policeUnitProfile(id).agency === agency).length;
  const local = request.jurisdiction === 'county' ? COUNTY_POOL : CITY_POOL;
  const pools: (readonly FleetEntry[])[] = [];
  if (request.tier === 5 && age >= POLICE_FLEET_DELAYS.transport &&
    !active.some(id => policeUnitProfile(id).heavyTransport)) pools.push(TRANSPORT_POOL);
  if (request.tier === 5 && age >= POLICE_FLEET_DELAYS.military && count('military') < 3) pools.push(MILITARY_POOL);
  if (request.tier >= 4 && age >= POLICE_FLEET_DELAYS.swatTier4 && count('swat') < 2) pools.push(SWAT_POOL);
  else if (request.tier === 3 && age >= POLICE_FLEET_DELAYS.swatTier3 && count('swat') < 1) pools.push(SWAT_INITIAL);
  pools.push(local);

  for (const pool of pools) {
    let candidates = pool.flatMap(([id, weight]) => {
      const model = vehicleDefinition(id);
      const agency = policeUnitProfile(id).agency;
      const service: EmergencyService = agency === 'city' || agency === 'county' ? 'police'
        : agency === 'swat' ? 'tactical' : 'military';
      return model && canSpawnVehicle(id, { source: 'emergency', service, tier: request.tier }) &&
        (!fits || fits(model)) ? [{ model, weight }] : [];
    });
    if (!candidates.length) continue;
    // Favor a different silhouette from both the active response and recent calls.
    // Once every eligible model has been used, reuse can still fill an assignment.
    const unused = candidates.filter(candidate => !active.includes(candidate.model.id));
    if (unused.length) candidates = unused;
    const fresh = candidates.filter(candidate => !recent.includes(candidate.model.id));
    if (fresh.length) candidates = fresh;
    else {
      const different = candidates.filter(candidate => candidate.model.id !== recent.at(-1));
      if (different.length) candidates = different;
    }
    const total = candidates.reduce((sum, candidate) => sum + candidate.weight, 0);
    let cursor = Math.min(roll, 1 - Number.EPSILON) * total;
    for (const candidate of candidates) {
      cursor -= candidate.weight;
      if (cursor < 0) return candidate.model;
    }
    return candidates.at(-1)?.model;
  }
  return undefined;
}
