import { vehicleSpec } from '../vehicle-catalog';
import type { Vec2, VehicleState } from './types';

export interface PedestrianVehicleImpact {
  /** Unit normal pointing out of the vehicle and toward the pedestrian. */
  nx: number; nz: number; depth: number;
  /** Metres per second toward the contact, including rotation and pedestrian movement. */
  closingSpeed: number;
  /** Vehicle point velocity toward the pedestrian, before pedestrian-relative motion.
   * Negative means the vehicle is separating; walking into a parked car is zero. */
  vehicleClosingSpeed: number;
  /** Pedestrian position at the first contact; time is a fraction of this step. */
  x: number; z: number; time: number;
}

/**
 * Sweep a rounded pedestrian against the actual rotating vehicle footprint.
 * Conservative advancement uses distance to the rectangle and a bound on
 * translation plus angular motion; discrete overlap samples can skip grazes.
 * `point` is the current pedestrian pose; velocity reconstructs its previous
 * pose when the caller has already moved it. Use zero velocity before moving.
 */
export function sweptVehiclePedestrianContact(
  point: Vec2, radius: number, car: VehicleState,
  pedestrianVelocity: Vec2 = { x: 0, z: 0 }, dt = 1 / 60, bodyHeight = 1.8,
): PedestrianVehicleImpact | null {
  if (!Number.isFinite(radius) || radius <= 0 || !Number.isFinite(dt) || dt <= 0) return null;
  if (!Number.isFinite(bodyHeight) || bodyHeight <= 0) return null;
  if (car.flight && Math.min(car.flight.altitude, car.flight.previousAltitude) > bodyHeight) return null;
  if (car.flight && Math.max(car.flight.altitude, car.flight.previousAltitude) > bodyHeight) {
    // A climbing aircraft can cross a pedestrian's horizontal path only after
    // its skids clear their head. Restrict the sweep to the height overlap;
    // testing either endpoint alone invents impacts during takeoff/descent.
    const before = car.flight.previousAltitude, after = car.flight.altitude;
    const crossing = (bodyHeight - before) / (after - before);
    const start = before > bodyHeight ? crossing : 0, end = after > bodyHeight ? crossing : 1;
    if (end - start < 1e-7) return null;
    const turn = Math.atan2(Math.sin(car.heading - car.previous.heading), Math.cos(car.heading - car.previous.heading));
    const pose = (time: number) => ({ x: car.previous.x + (car.x - car.previous.x) * time,
      z: car.previous.z + (car.z - car.previous.z) * time, heading: car.previous.heading + turn * time });
    const clipped = { ...car, ...pose(end), previous: pose(start), flight: undefined };
    const atEnd = { x: point.x - pedestrianVelocity.x * dt * (1 - end), z: point.z - pedestrianVelocity.z * dt * (1 - end) };
    const hit = sweptVehiclePedestrianContact(atEnd, radius, clipped, pedestrianVelocity, dt * (end - start), bodyHeight);
    return hit ? { ...hit, time: start + hit.time * (end - start) } : null;
  }
  const spec = vehicleSpec(car), halfW = spec.width / 2, halfL = spec.length / 2;
  const turn = Math.atan2(Math.sin(car.heading - car.previous.heading), Math.cos(car.heading - car.previous.heading));
  const dx = car.x - car.previous.x, dz = car.z - car.previous.z;
  const pdx = pedestrianVelocity.x * dt, pdz = pedestrianVelocity.z * dt;
  const px = point.x - pdx, pz = point.z - pdz;
  const reach = Math.hypot(halfW, halfL) + radius;
  if (Math.max(px, point.x) < Math.min(car.previous.x, car.x) - reach
    || Math.min(px, point.x) > Math.max(car.previous.x, car.x) + reach
    || Math.max(pz, point.z) < Math.min(car.previous.z, car.z) - reach
    || Math.min(pz, point.z) > Math.max(car.previous.z, car.z) + reach) return null;
  const motion = Math.hypot(dx - pdx, dz - pdz) + Math.abs(turn) * Math.hypot(halfW, halfL);
  // A current-overlap fixture may set velocity without advancing the pose.
  // Real sweeps use displacement, preserving hits before a reflected velocity.
  const movingPose = Math.hypot(dx, dz) > 1e-7;
  const vx = movingPose ? dx / dt : car.vx, vz = movingPose ? dz / dt : car.vz;
  let time = 0;
  if (Math.abs(turn) < 1e-8 && motion > 1e-9) {
    // Exact segment versus the rectangle's rounded Minkowski boundary catches
    // even an almost-tangent corner graze without asymptotic refinement.
    const c = Math.cos(car.heading), s = Math.sin(car.heading);
    const x = (px - car.previous.x) * c + (pz - car.previous.z) * s;
    const z = -(px - car.previous.x) * s + (pz - car.previous.z) * c;
    const mx = (pdx - dx) * c + (pdz - dz) * s, mz = -(pdx - dx) * s + (pdz - dz) * c;
    if (Math.hypot(Math.max(0, Math.abs(x) - halfW), Math.max(0, Math.abs(z) - halfL)) > radius) {
      let first = Infinity;
      for (const side of [-1, 1]) {
        if (mx * side < 0) {
          const t = (side * (halfW + radius) - x) / mx;
          if (t >= 0 && t <= 1 && Math.abs(z + mz * t) <= halfL) first = Math.min(first, t);
        }
        if (mz * side < 0) {
          const t = (side * (halfL + radius) - z) / mz;
          if (t >= 0 && t <= 1 && Math.abs(x + mx * t) <= halfW) first = Math.min(first, t);
        }
      }
      const quadratic = mx * mx + mz * mz;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const ox = x - sx * halfW, oz = z - sz * halfL;
        const b = 2 * (ox * mx + oz * mz), discriminant = b * b - 4 * quadratic * (ox * ox + oz * oz - radius * radius);
        if (discriminant < 0) continue;
        const t = (-b - Math.sqrt(discriminant)) / (2 * quadratic);
        if (t >= 0 && t <= 1 && (x + mx * t) * sx >= halfW - 1e-7 && (z + mz * t) * sz >= halfL - 1e-7) first = Math.min(first, t);
      }
      if (!Number.isFinite(first)) return null;
      time = first;
    }
  }
  for (let iteration = 0; iteration < 64; iteration++) {
    const heading = car.previous.heading + turn * time, c = Math.cos(heading), s = Math.sin(heading);
    const x = px + pdx * time, z = pz + pdz * time;
    const relativeX = x - car.previous.x - dx * time, relativeZ = z - car.previous.z - dz * time;
    const localX = relativeX * c + relativeZ * s, localZ = -relativeX * s + relativeZ * c;
    const edgeX = localX - Math.max(-halfW, Math.min(halfW, localX));
    const edgeZ = localZ - Math.max(-halfL, Math.min(halfL, localZ));
    const gap = Math.hypot(edgeX, edgeZ), separation = gap - radius;
    if (separation <= 1e-5) {
      let localNX: number, localNZ: number, depth: number;
      if (gap > 1e-7) { localNX = edgeX / gap; localNZ = edgeZ / gap; depth = Math.max(0, radius - gap); }
      else if (halfW - Math.abs(localX) < halfL - Math.abs(localZ)) {
        localNX = localX < 0 ? -1 : 1; localNZ = 0; depth = halfW - Math.abs(localX) + radius;
      } else { localNX = 0; localNZ = localZ < 0 ? -1 : 1; depth = halfL - Math.abs(localZ) + radius; }
      const nx = localNX * c - localNZ * s, nz = localNX * s + localNZ * c;
      const angular = turn / dt;
      const vehicleClosingSpeed = (vx - angular * relativeZ) * nx + (vz + angular * relativeX) * nz;
      const closingSpeed = Math.max(0, vehicleClosingSpeed - pedestrianVelocity.x * nx - pedestrianVelocity.z * nz);
      return { nx, nz, depth, closingSpeed, vehicleClosingSpeed, x, z, time };
    }
    if (motion < 1e-9 || separation > motion * (1 - time)) return null;
    time += Math.max(1e-7, separation / motion);
    if (time > 1) return null;
  }
  return null;
}
