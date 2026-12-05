import { policeAgencyMayRespond, policeUnitProfile } from '../police-fleet';
import { resolveVehicleModel, vehicleSpec } from '../vehicle-catalog';
import type { GameState, NpcState, PoliceCrewMember, PoliceCrewState, Vec2, VehicleState } from './types';

export const MAX_FOOT_RESPONDERS = 24;

/** Called for a dispatched vehicle, not for every matching parked model. */
export function ensurePoliceCrew(car: VehicleState): PoliceCrewState | undefined {
  if (car.policeCrew) return car.policeCrew;
  if (car.role !== 'police' || car.driver !== 'police' || car.flight || car.marine ||
    car.health <= 0 || car.damage?.burning) return;
  const profile = policeUnitProfile(car.modelId);
  car.policeCrew = {
    agency: profile.agency, mode: 'aboard', nextDeployAt: 0,
    members: Array.from({ length: profile.crewSize }, (_, seat) => ({
      seat, station: seat === 0 ? 'driver' : seat === 1 ? 'front' : 'rear',
      officerId: seat === 0 ? `officer-${car.id}` : `officer-${car.id}-${seat}`,
      health: 60, state: 'aboard',
    })),
  };
  return car.policeCrew;
}

export function crewMayPursue(s: GameState, crew: PoliceCrewState): boolean {
  if (s.wanted.phase === 'clear' || s.wanted.phase === 'cooldown') return false;
  return !crew.detached && policeAgencyMayRespond(crew.agency, s.wanted.tier);
}

export function crewMemberFor(car: VehicleState | undefined, officer: NpcState): PoliceCrewMember | undefined {
  return car?.policeCrew?.members.find(member => member.officerId === officer.id);
}

export function nextCrewMember(car: VehicleState): PoliceCrewMember | undefined {
  return car.policeCrew?.members.find(member => member.state === 'aboard' && member.health > 0);
}

export function activeFootResponders(s: GameState): number {
  return s.peds.filter(officer => officer.role === 'officer' && officer.health > 0 &&
    !['riding', 'safe', 'downed', 'retreat'].includes(officer.mode)).length;
}

/** A surviving passenger can change seats after everyone is safely inside. */
export function assignCrewDriver(car: VehicleState): boolean {
  const crew = car.policeCrew;
  if (!crew || crew.detached || crew.members.some(member => member.state === 'deployed' || member.state === 'returning')) return false;
  const driver = crew.members.find(member => member.station === 'driver');
  if (!driver) return false;
  if (driver.state === 'aboard' && driver.health > 0) return true;
  const passenger = crew.members.find(member => member !== driver && member.state === 'aboard' && member.health > 0);
  if (!passenger) return false;
  // Move identities, not health or fresh actors. The casualty remains in the
  // roster and can never be generated again by a later deployment.
  const vacant = { officerId: driver.officerId, health: driver.health, state: driver.state };
  Object.assign(driver, { officerId: passenger.officerId, health: passenger.health, state: passenger.state });
  Object.assign(passenger, vacant);
  return true;
}

/** Cab occupants use cab doors; a truck's open bed empties through its tailgate. */
export function crewExitPositions(car: VehicleState, member: PoliceCrewMember): Vec2[] {
  const spec = vehicleSpec(car), profile = policeUnitProfile(car.modelId);
  const rightX = Math.cos(car.heading), rightZ = Math.sin(car.heading);
  const forwardX = Math.sin(car.heading), forwardZ = -Math.cos(car.heading);
  const point = (side: number, along: number): Vec2 => ({
    x: car.x + rightX * side + forwardX * along,
    z: car.z + rightZ * side + forwardZ * along,
  });
  const side = spec.width / 2 + .95;
  if (member.station !== 'rear') {
    const preferred = member.station === 'driver' ? -1 : 1;
    const along = spec.length * (profile.heavyTransport ? .29 : .18);
    return [point(preferred * side, along), point(-preferred * side, along)];
  }
  const rearSeats = Math.max(1, (car.policeCrew?.members.length ?? profile.crewSize) - 2);
  const preferred = member.seat - 2 < Math.ceil(rearSeats / 2) ? -1 : 1;
  const body = resolveVehicleModel(car).visual.body;
  if (profile.heavyTransport || body === 'van' || body === 'armored' || body === 'apc') {
    const lane = Math.min(.65, spec.width * .25), rear = -spec.length / 2 - .95;
    return [point(preferred * lane, rear), point(-preferred * lane, rear), point(0, rear)];
  }
  return [point(preferred * side, -spec.length * .18), point(-preferred * side, -spec.length * .18)];
}

/** No movement until every surviving assigned officer has finished boarding. */
export function holdCrewVehicle(car: VehicleState): void {
  car.driver = null;
  car.vx = 0; car.vz = 0; car.speed = 0;
  car.brakeLight = true; car.stuckTimer = 0; car.reverseTimer = 0;
}
