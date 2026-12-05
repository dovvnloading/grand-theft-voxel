import { POLICE_FLEET_DELAYS, policeAgencyMayRespond, policeUnitProfile, type PoliceAgency, type PoliceFleetRequest } from '../police-fleet';
import { lowerCounty, regionAt } from '../regions/world';
import type { GameState, VehicleState } from './types';

interface DispatchMemory {
  wanted: GameState['wanted']; tier: number; escalatedAt: number; recent: string[];
}
const memories = new WeakMap<GameState, DispatchMemory>();
function memoryFor(s: GameState): DispatchMemory {
  let memory = memories.get(s);
  if (!memory) {
    memory = { wanted: s.wanted, tier: s.wanted.tier, escalatedAt: s.time, recent: [] };
    memories.set(s, memory);
  }
  if (memory.wanted !== s.wanted || memory.tier !== s.wanted.tier) {
    memory.wanted = s.wanted; memory.tier = s.wanted.tier; memory.escalatedAt = s.time;
  }
  return memory;
}

/** Hidden time and the initial call-processing delay cannot advance a specialist callout. */
export function observePoliceDispatch(s: GameState): void {
  const memory = memoryFor(s);
  if (s.wanted.phase !== 'alert' && s.wanted.phase !== 'pursuit' || (s.wanted.dispatchIn ?? 0) > 0)
    memory.escalatedAt = s.time;
}

export interface GroundPoliceAssignment {
  id: string; modelId: string; agency: PoliceAgency; car?: VehicleState;
}
/** A vehicle and all of its dismounted passengers occupy one response slot. */
export function groundPoliceAssignments(s: GameState): GroundPoliceAssignment[] {
  const assigned = new Map<string, GroundPoliceAssignment>();
  for (const car of s.vehicles) {
    if (car.flight || car.marine || car.role !== 'police' || car.health <= 0 || car.damage?.burning || car.policeCrew?.detached) continue;
    if (!policeAgencyMayRespond(policeUnitProfile(car.modelId).agency, s.wanted.tier)) continue;
    if (car.driver !== 'police' && !car.policeCrew?.members.some(member => member.state === 'aboard' && member.health > 0)) continue;
    assigned.set(car.id, { id: car.id, modelId: car.modelId, agency: policeUnitProfile(car.modelId).agency, car });
  }
  for (const officer of s.peds) {
    const id = officer.pursuit?.carId;
    if (!id || officer.health <= 0 || officer.mode === 'downed' || assigned.has(id)) continue;
    const car = s.vehicles.find(candidate => candidate.id === id);
    const modelId = car?.modelId ?? officer.pursuit?.modelId ?? 'vesper-patrol';
    if (!policeAgencyMayRespond(policeUnitProfile(modelId).agency, s.wanted.tier)) continue;
    assigned.set(id, { id, modelId, agency: policeUnitProfile(modelId).agency, car });
  }
  return [...assigned.values()];
}

export interface PoliceDispatchPlan {
  request: PoliceFleetRequest;
  agency: PoliceAgency;
  heavy: boolean;
}
/** Leave space for the specialist assignment while its callout is pending.
 * Existing nearby units are never removed to make that space. */
export function policeDispatchPlan(s: GameState, assigned: readonly GroundPoliceAssignment[], authoredUnmarked = false): PoliceDispatchPlan | undefined {
  const memory = memoryFor(s), tier = s.wanted.tier;
  const age = Math.max(0, s.time - memory.escalatedAt);
  const region = regionAt(s.wanted.lastKnown);
  const jurisdiction = lowerCounty(s.wanted.lastKnown) || region?.id === 'upper' ? 'county' : 'city';
  const count = (agency: PoliceAgency) => assigned.filter(unit => unit.agency === agency).length;
  const routine = count('city') + count('county');
  let agency: PoliceAgency | undefined, heavy = false;
  if (authoredUnmarked) agency = 'city';
  else if (tier >= 5) {
    const hasTransport = assigned.some(unit => policeUnitProfile(unit.modelId).heavyTransport);
    if (!hasTransport && age >= POLICE_FLEET_DELAYS.transport) { agency = 'military'; heavy = true; }
    else if (age >= POLICE_FLEET_DELAYS.military && count('military') < (hasTransport ? 2 : 1)) agency = 'military';
    else if (age >= POLICE_FLEET_DELAYS.swatTier4 && count('swat') < 1) agency = 'swat';
    else if (routine < 1) agency = jurisdiction;
  } else if (tier >= 3) {
    const delay = tier >= 4 ? POLICE_FLEET_DELAYS.swatTier4 : POLICE_FLEET_DELAYS.swatTier3;
    if (age >= delay && count('swat') < (tier >= 4 ? 2 : 1)) agency = 'swat';
    else if (routine < 2) agency = jurisdiction;
  } else if (tier > 0) agency = jurisdiction;
  if (!agency) return;
  return { agency, heavy, request: { jurisdiction, tier, escalationAge: age,
    activeModelIds: assigned.map(unit => unit.modelId), recentModelIds: memory.recent } };
}

export function rememberPoliceDispatch(s: GameState, modelId: string): void {
  const recent = memoryFor(s).recent;
  recent.push(modelId);
  if (recent.length > 4) recent.shift();
}

export function policeAssignmentPriority(modelId: string): number {
  const profile = policeUnitProfile(modelId);
  return profile.heavyTransport ? 4 : profile.agency === 'military' ? 3 : profile.agency === 'swat' ? 2 : 1;
}

/** A live officer must be allowed to return to the vehicle they arrived in. */
export function policeCarHasFieldCrew(s: GameState, car: VehicleState): boolean {
  return s.peds.some(officer => officer.pursuit?.carId === car.id && officer.health > 0 && officer.mode !== 'downed');
}
