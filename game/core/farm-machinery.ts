import { vehicleSpec } from '../vehicle-catalog';
import type { PedestrianVehicleImpact } from './pedestrian-impact';
import type { GameEvent, VehicleState } from './types';

interface HarvestVictim { health: number; generation?: number }
interface HeaderCapture { time: number; x: number; z: number; dx: number; dz: number; generation?: number }
const captures = new WeakMap<HarvestVictim, HeaderCapture>();

/** Transient presentation belongs to this life of the actor, never a saved identity. */
export function captureHarvesterVictim(victim: HarvestVictim & { x: number; z: number }, car: VehicleState, time: number): void {
  if (victim.health <= 0) captures.set(victim, { time, x: victim.x, z: victim.z,
    dx: -Math.sin(car.heading), dz: Math.cos(car.heading), generation: victim.generation });
}

/** The same short intake pose serves the batched street crowd and authored actors. */
export function harvesterIntake(victim: HarvestVictim, time: number): (HeaderCapture & { progress: number }) | undefined {
  const capture = captures.get(victim);
  if (!capture) return;
  if (victim.health > 0 || victim.generation !== capture.generation || time < capture.time - .1) { captures.delete(victim); return; }
  return { ...capture, progress: Math.max(0, Math.min(1, (time - capture.time) / .55)) };
}

/** The cutter is driven with forward travel; an empty cab or a wreck cannot harvest. */
export function harvesterRunning(car: Pick<VehicleState, 'modelId' | 'driver' | 'health' | 'damage' | 'vx' | 'vz' | 'heading'>): boolean {
  return car.modelId === 'threshing-king' && !!car.driver && car.health > 0 && !car.damage?.exploded
    && car.vx * Math.sin(car.heading) - car.vz * Math.cos(car.heading) > 1.1;
}

/** Reuse the exact swept contact, then accept only the front cutting face, not side/rear tires. */
export function touchesHarvesterHeader(car: VehicleState, hit: PedestrianVehicleImpact | null, radius: number): boolean {
  if (!hit || !harvesterRunning(car) || hit.closingSpeed < .35) return false;
  const turn = Math.atan2(Math.sin(car.heading - car.previous.heading), Math.cos(car.heading - car.previous.heading));
  const heading = car.previous.heading + turn * hit.time, c = Math.cos(heading), s = Math.sin(heading);
  const x = hit.x - (car.previous.x + (car.x - car.previous.x) * hit.time);
  const z = hit.z - (car.previous.z + (car.z - car.previous.z) * hit.time);
  const across = x * c + z * s, along = -x * s + z * c;
  const spec = vehicleSpec(car), forwardNormal = hit.nx * s - hit.nz * c;
  return Math.abs(across) <= spec.width * .46 + radius && along <= -spec.length * .34
    && along >= -spec.length / 2 - radius - .05 && forwardNormal > .5;
}

/** Keep one ordinary vehicle injury receipt for witnesses, pursuit, sound and body lifetime. */
export function harvesterImpact(extra?: Partial<GameEvent>): Partial<GameEvent> | undefined {
  return extra?.impact ? { ...extra, impact: { ...extra.impact, machinery: 'harvester' } } : extra;
}
