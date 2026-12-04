import type { VehicleState } from './core/types';
import { resolveVehicleModel } from './vehicle-catalog';

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export interface VehicleFeedback {
  gear: string;
  rpm: number;
  redline: number;
  /** Normalized engine speed, shared by the tachometer and both sound engines. */
  revs: number;
  /** Actual sideways tire velocity, with extra scrub under the handbrake. */
  tireSlip: number;
  running: boolean;
}

/** Presentation of the existing automatic drivetrain. Reads the actual velocity
 * rather than steering input, so a slide sounds different from a clean turn.
 * It owns no simulation state and cannot affect deterministic driving or saves. */
export function vehicleFeedback(car: VehicleState, throttle = 0, handbrake = false): VehicleFeedback {
  const model = resolveVehicleModel(car), body = model.visual.body;
  if (body === 'helicopter') {
    const rotor = clamp(car.flight?.rotor ?? 0, 0, 1);
    return { gear: car.flight?.grounded ? 'PAD' : handbrake ? 'HOV' : 'AIR', rpm: Math.round(rotor * 480),
      redline: 480, revs: rotor, tireSlip: 0, running: rotor > .01 };
  }
  const bike = body === 'motorcycle', scooter = body === 'scooter';
  const diesel = car.kind === 'van' || ['tractor', 'loader', 'forklift', 'tank', 'apc'].includes(body);
  const redline = bike ? 10500 : scooter ? 7500 : diesel ? 4200 : 6800;
  const idle = bike ? 1250 : diesel ? 650 : 850;
  const forward = car.vx * Math.sin(car.heading) - car.vz * Math.cos(car.heading);
  const lateral = Math.abs(car.vx * Math.cos(car.heading) + car.vz * Math.sin(car.heading));
  const speed = Math.hypot(car.vx, car.vz), load = clamp(Math.abs(throttle), 0, 1);
  const running = car.health > 0 && !car.damage?.exploded && car.driver !== null;
  const tireSlip = speed < 3 ? 0 : clamp((lateral - .65) / 6 + (handbrake ? speed / 65 : 0), 0, 1);
  if (!running) return { gear: '—', rpm: 0, redline, revs: 0, tireSlip, running };
  if (forward < -.7) {
    const revs = clamp(.18 + Math.abs(forward) / model.spec.reverseSpeed * .62 + load * .04, 0, .92);
    return { gear: 'R', rpm: Math.round(redline * revs), redline, revs, tireSlip, running };
  }
  if (Math.abs(forward) < .7) {
    const rpm = idle + load * (redline * .26 - idle);
    return { gear: load > .1 ? '1' : 'N', rpm: Math.round(rpm), redline, revs: rpm / redline, tireSlip, running };
  }
  // A scooter's continuously variable transmission settles into its power band.
  if (scooter) {
    const revs = clamp(.35 + forward / model.spec.topSpeed * .43 + load * .1, .2, .94);
    return { gear: 'D', rpm: Math.round(redline * revs), redline, revs, tireSlip, running };
  }
  const limits = bike ? [0, .16, .29, .43, .59, .78, 1.1] : [0, .19, .35, .53, .75, 1.1];
  const ratio = clamp(forward / model.spec.topSpeed, 0, 1.1);
  let gear = 1;
  while (gear < limits.length - 1 && ratio > limits[gear]) gear++;
  const progress = (ratio - limits[gear - 1]) / (limits[gear] - limits[gear - 1]);
  const low = gear === 1 ? idle / redline : .48;
  const revs = clamp(low + progress * (.90 - low) + load * .035, idle / redline, .97);
  return { gear: String(gear), rpm: Math.round(redline * revs), redline, revs, tireSlip, running };
}

/** An engine fire stays audible after the player leaves the car. Only the
 * nearest fire is mixed, bounding cost even during a chain reaction. */
export function nearestVehicleFire(cars: readonly VehicleState[], listener: { x: number; z: number }): { x: number; z: number; intensity: number } | undefined {
  let nearest: VehicleState | undefined, nearestDistance = 50 * 50;
  for (const car of cars) {
    if (!car.damage?.burning) continue;
    const distance = (car.x - listener.x) ** 2 + (car.z - listener.z) ** 2;
    if (distance < nearestDistance) { nearest = car; nearestDistance = distance; }
  }
  return nearest ? { x: nearest.x, z: nearest.z, intensity: nearest.damage!.exploded ? .55 : .65 + nearest.damage!.heat * .35 } : undefined;
}
