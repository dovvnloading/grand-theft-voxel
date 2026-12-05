import { VEHICLE_CATALOG, resolveVehicleModel, vehicleSpec } from '../vehicle-catalog';
import type { Collider, Vec2, VehicleKind, ViewBounds } from './types';

export interface VehiclePose extends Vec2 { kind: VehicleKind; modelId?: string; heading: number; flight?: { altitude: number } }
export interface VehicleContact { nx: number; nz: number; depth: number }
export interface Rectangle extends Vec2 { width: number; length: number; heading: number }
export const maxVehicleRadius = Math.max(...VEHICLE_CATALOG.map(model => Math.hypot(model.spec.length, model.spec.width) / 2));
export const vehicleRectangle = (car: VehiclePose): Rectangle => {
  const spec = vehicleSpec(car);
  return { x: car.x, z: car.z, heading: car.heading, width: spec.width, length: spec.length };
};

/** Exact oriented footprints keep long vehicles out of walls and other traffic. */
export function rectangleContact(a: Rectangle, b: Rectangle): VehicleContact | null {
  const ax = Math.cos(a.heading), az = Math.sin(a.heading), bx = Math.cos(b.heading), bz = Math.sin(b.heading);
  const dx = a.x - b.x, dz = a.z - b.z;
  let result: VehicleContact | null = null;
  for (const [nx, nz] of [[ax, az], [-az, ax], [bx, bz], [-bz, bx]]) {
    const ar = Math.abs(nx * ax + nz * az) * a.width / 2 + Math.abs(-nx * az + nz * ax) * a.length / 2;
    const br = Math.abs(nx * bx + nz * bz) * b.width / 2 + Math.abs(-nx * bz + nz * bx) * b.length / 2;
    const projection = dx * nx + dz * nz, depth = ar + br - Math.abs(projection);
    if (depth <= 0) return null;
    if (!result || depth < result.depth) {
      const direction = projection < 0 ? -1 : 1;
      result = { nx: nx * direction, nz: nz * direction, depth };
    }
  }
  return result;
}

export function vehicleBounds(car: VehiclePose, padding = 0): ViewBounds {
  const spec = vehicleSpec(car), sin = Math.abs(Math.sin(car.heading)), cos = Math.abs(Math.cos(car.heading));
  const x = cos * (spec.width / 2 + padding) + sin * (spec.length / 2 + padding);
  const z = sin * (spec.width / 2 + padding) + cos * (spec.length / 2 + padding);
  return { minX: car.x - x, maxX: car.x + x, minZ: car.z - z, maxZ: car.z + z };
}

/** The vertical band a vehicle occupies: its altitude (zero on the road) and model height. */
export function vehicleVerticalSpan(car: VehiclePose): { base: number; height: number } {
  return { base: car.flight?.altitude ?? 0, height: resolveVehicleModel(car).visual.height };
}
/** The one vertical-overlap rule for physics and traffic perception. A margin
 * above zero keeps planners conservative about a hull that only just clears. */
export function verticalSpansOverlap(a: { base: number; height: number }, b: { base: number; height: number }, margin = 0): boolean {
  return a.base <= b.base + b.height + margin && b.base <= a.base + a.height + margin;
}

export function vehicleContact(a: VehiclePose, b: VehiclePose, padding = 0): VehicleContact | null {
  // Air traffic shares the map with road traffic, but only overlapping heights collide.
  if ((a.flight || b.flight) && !verticalSpansOverlap(vehicleVerticalSpan(a), vehicleVerticalSpan(b))) return null;
  const first = vehicleRectangle(a), second = vehicleRectangle(b);
  first.width += padding * 2; first.length += padding * 2;
  return rectangleContact(first, second);
}

export function vehicleObstacleContact(car: VehiclePose, box: Collider, padding = 0): VehicleContact | null {
  if (car.flight && box.height <= car.flight.altitude + .05) return null;
  const shape = vehicleRectangle(car); shape.width += padding * 2; shape.length += padding * 2;
  return rectangleContact(shape, { ...box, length: box.depth, heading: 0 });
}

/** Alternative separating directions are needed beside a world edge: the
 * shortest translation can point out of bounds while another side is clear. */
export function vehicleObstacleCorrections(car: VehiclePose, box: Collider): VehicleContact[] {
  if (car.flight && box.height <= car.flight.altitude + .05) return [];
  const spec = vehicleSpec(car), rx = Math.cos(car.heading), rz = Math.sin(car.heading);
  const dx = car.x - box.x, dz = car.z - box.z, contacts: VehicleContact[] = [];
  for (const [nx, nz] of [[rx, rz], [-rz, rx], [1, 0], [0, 1]]) {
    const radius = Math.abs(nx * rx + nz * rz) * spec.width / 2 + Math.abs(-nx * rz + nz * rx) * spec.length / 2
      + Math.abs(nx) * box.width / 2 + Math.abs(nz) * box.depth / 2;
    const projection = dx * nx + dz * nz;
    if (Math.abs(projection) >= radius) return [];
    contacts.push({ nx, nz, depth: radius - projection }, { nx: -nx, nz: -nz, depth: radius + projection });
  }
  return contacts.sort((a, b) => a.depth - b.depth);
}

/** Contact normal points from the vehicle toward the pedestrian or exit point. */
export function pointVehicleContact(point: Vec2, radius: number, car: VehiclePose): VehicleContact | null {
  if ((car.flight?.altitude ?? 0) > 1.8) return null;
  return pointRectangleContact(point,radius,vehicleRectangle(car));
}
export function pointRectangleContact(point:Vec2,radius:number,car:Rectangle):VehicleContact|null {
  const rx = Math.cos(car.heading), rz = Math.sin(car.heading);
  const dx = point.x - car.x, dz = point.z - car.z;
  const x = dx * rx + dz * rz, z = -dx * rz + dz * rx;
  const halfW = car.width / 2, halfL = car.length / 2;
  const closestX = Math.max(-halfW, Math.min(halfW, x)), closestZ = Math.max(-halfL, Math.min(halfL, z));
  const vx = x - closestX, vz = z - closestZ, gap = Math.hypot(vx, vz);
  if (gap >= radius && (Math.abs(x) >= halfW || Math.abs(z) >= halfL)) return null;
  if (gap > .00001) return { nx: (vx * rx - vz * rz) / gap, nz: (vx * rz + vz * rx) / gap, depth: radius - gap };
  const side = halfW - Math.abs(x), end = halfL - Math.abs(z);
  if (side < end) { const direction = x < 0 ? -1 : 1; return { nx: rx * direction, nz: rz * direction, depth: side + radius }; }
  const direction = z < 0 ? -1 : 1; return { nx: -rz * direction, nz: rx * direction, depth: end + radius };
}

/** Clip a walking segment against the expanded, oriented vehicle footprint. */
export function crossesVehicle(from: Vec2, to: Vec2, car: VehiclePose, radius: number): boolean {
  if ((car.flight?.altitude ?? 0) > 1.8) return false;
  const spec = vehicleSpec(car), c = Math.cos(car.heading), s = Math.sin(car.heading);
  const x = from.x-car.x, z = from.z-car.z, dx = to.x-from.x, dz = to.z-from.z;
  let enter = 0, leave = 1;
  function clips(origin: number, delta: number, extent: number) {
    if (Math.abs(delta) < 1e-9) return Math.abs(origin) <= extent;
    const first = (-extent-origin)/delta, last = (extent-origin)/delta;
    enter = Math.max(enter, Math.min(first,last));
    leave = Math.min(leave, Math.max(first,last));
    return enter <= leave;
  }
  return clips(x*c+z*s, dx*c+dz*s, spec.width/2+radius) &&
    clips(-x*s+z*c, -dx*s+dz*c, spec.length/2+radius);
}

export function distanceToVehicle(point: Vec2, car: VehiclePose): number {
  const spec = vehicleSpec(car), rx = Math.cos(car.heading), rz = Math.sin(car.heading);
  const dx = point.x - car.x, dz = point.z - car.z;
  return Math.hypot(Math.max(0, Math.abs(dx * rx + dz * rz) - spec.width / 2),
    Math.max(0, Math.abs(-dx * rz + dz * rx) - spec.length / 2), Math.max(0, (car.flight?.altitude ?? 0) - 1.8));
}

/** Preserve legacy door spacing while clearing larger bodies and their ends. */
export function vehicleExitPositions(car: VehiclePose, sideMinimum = 2.5, endMinimum = 3.8): Vec2[] {
  const spec = vehicleSpec(car), side = Math.max(sideMinimum, spec.width / 2 + .9), end = Math.max(endMinimum, spec.length / 2 + .9);
  const rx = Math.cos(car.heading), rz = Math.sin(car.heading), fx = Math.sin(car.heading), fz = -Math.cos(car.heading);
  return [{ x: car.x - rx * side, z: car.z - rz * side }, { x: car.x + rx * side, z: car.z + rz * side },
    { x: car.x - fx * end, z: car.z - fz * end }, { x: car.x + fx * end, z: car.z + fz * end }];
}
