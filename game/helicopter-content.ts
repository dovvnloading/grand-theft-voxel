import type { Vec2, VehicleState } from './core/types';

export interface Helipad extends Vec2 {
  id: string;
  name: string;
  shortName: string;
  description: string;
  heading: number;
  modelId: 'kestrel-civilian';
  site: 'hospital' | 'harbor';
  radius: number;
  color: number;
  approach: Vec2;
}

/** Ground-level aprons keep both aircraft reachable on foot from public streets.
 * These are the only permanent helicopter pickup locations in Vesper Bay. */
export const HELIPADS: readonly Helipad[] = [
  {
    id: 'vesper-general', name: 'Vesper General Air Transfer', shortName: 'HOSPITAL HELIPAD',
    description: 'The medical transfer apron on the east side of Vesper General Hospital in Municipal Core.',
    x: -262, z: -507, heading: Math.PI, modelId: 'kestrel-civilian',
    site: 'hospital', radius: 9, color: 0x78c6b4, approach: { x: -262, z: -481 },
  },
  {
    id: 'breakwater-air', name: 'Breakwater Air Services', shortName: 'HARBOR HELIPORT',
    description: 'A working offshore charter hangar east of Brine Ship Repair, on the Breakwater waterfront.',
    x: 520, z: 44, heading: Math.PI * .82, modelId: 'kestrel-civilian',
    site: 'harbor', radius: 10, color: 0xe6b466, approach: { x: 520, z: 79 },
  },
] as const;

export const HARBOR_AIR_BLOCK = { x: 520, z: 40 } as const;

export type HelipadStatus = 'ready' | 'occupied' | 'away' | 'unavailable';
export const HELIPAD_STATUS_LABEL: Readonly<Record<HelipadStatus, string>> = {
  ready: 'AIRCRAFT ON THE APRON', occupied: 'AIRCRAFT IN USE',
  away: 'AIRCRAFT AWAY FROM THE PAD', unavailable: 'AIRCRAFT UNAVAILABLE',
};

/** Map and directory agree on a reachable aircraft, rather than its projection
 * onto the apron while it is still in flight. */
export function helipadStatus(pad: Helipad, vehicles: readonly VehicleState[]): HelipadStatus {
  const car = vehicles.find(vehicle => vehicle.id === `helicopter-${pad.id}`);
  if (!car || car.health <= 0 || car.damage?.burning || car.damage?.exploded) return 'unavailable';
  if (car.driver !== null) return 'occupied';
  if (car.flight && (!car.flight.grounded || car.flight.altitude > .15)
    || Math.hypot(car.x - pad.x, car.z - pad.z) > pad.radius + 1) return 'away';
  return 'ready';
}

/** Keep aircraft, their rotor clearance and a walkable access lane free of
 * procedural street furniture as the surrounding city is regenerated. */
export function inHelipadClearance(x: number, z: number, width = 0, depth = 0): boolean {
  return HELIPADS.some(pad =>
    Math.abs(x - pad.x) < pad.radius + 2 + width / 2 && Math.abs(z - pad.z) < pad.radius + 2 + depth / 2
    || Math.abs(x - pad.approach.x) < 3.5 + width / 2
      && z + depth / 2 > pad.z && z - depth / 2 < pad.approach.z + 2);
}
