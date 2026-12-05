import type { VehicleState } from './core/types';
import { vehicleWheelLayout } from './core/vehicle-damage';
import { resolveVehicleModel, vehicleSpec } from './vehicle-catalog';
import { watercraftProfile } from './watercraft-roster';

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** Small, stable presentation snapshot. Bit order follows the shared physical wheel layout. */
export interface VehicleConditionFeedback {
  puncturedMask: number;
  blownMask: number;
  lampMask: number;
  /** Loose carcass slapping the road; zero for bare rims and solid industrial wheels. */
  tireFlap: number;
  rimScrape: number;
  wheelHz: number;
  warning: string | null;
}

function vehicleCondition(car: VehicleState, speed: number): VehicleConditionFeedback {
  const result: VehicleConditionFeedback = { puncturedMask: 0, blownMask: 0, lampMask: 0,
    tireFlap: 0, rimScrape: 0, wheelHz: 0, warning: null };
  const damage = car.damage;
  if (!damage) return result;
  const layout = vehicleWheelLayout(car);
  let flats = 0, looseWheels = 0;
  for (let index = 0; index < layout.length; index++) {
    const position = layout[index], wheel = damage.wheels?.find(item => item.id === position.id);
    if (!wheel) continue;
    if (wheel.punctured) result.puncturedMask |= 1 << index;
    if (wheel.blown) result.blownMask |= 1 << index;
    if (wheel.pressure < .18 && !position.solid) flats++;
    if (wheel.suspension < .24 || wheel.rim < .2) looseWheels++;
    const flat = position.solid ? 0 : clamp((.42 - wheel.pressure) / .42, 0, 1);
    const flap = flat * (wheel.blown ? .7 : .38) * clamp(wheel.rubber * 3, 0, 1);
    result.tireFlap = Math.max(result.tireFlap, flap);
    const scrape = wheel.blown ? clamp((.32 - wheel.rubber) / .32, 0, 1) * clamp((.18 - wheel.pressure) / .18, 0, 1) : 0;
    result.rimScrape = Math.max(result.rimScrape, scrape);
    if (flap > 0 || scrape > 0) result.wheelHz = Math.max(result.wheelHz,
      speed / (Math.PI * 2 * position.radius * Math.max(.58, 1 - flat * .34)));
  }
  if (damage.lamps) for (const [index, lamp] of ['frontLeft', 'frontRight', 'rearLeft', 'rearRight'].entries()) {
    if (damage.lamps[lamp as keyof typeof damage.lamps] <= .12) result.lampMask |= 1 << index;
  }
  result.tireFlap *= clamp(speed / 5, 0, 1);
  result.rimScrape *= clamp((speed - .8) / 7, 0, 1);
  result.wheelHz = clamp(result.wheelHz, 0, 24);
  result.warning = damage.burning ? 'ENGINE FIRE — STOP AND EXIT'
    : result.rimScrape > .05 ? 'RUNNING ON RIMS — STOP SAFELY'
    : result.blownMask ? 'TIRE BLOWOUT — EASE OFF'
    : looseWheels ? 'WHEEL DAMAGE — REDUCE SPEED'
    : flats ? 'FLAT TIRE — REDUCED GRIP'
    : result.puncturedMask ? 'TIRE PRESSURE LOW'
    : (damage.engine ?? 1) < .38 ? 'ENGINE DAMAGE'
    : result.lampMask ? 'BROKEN LIGHTS' : null;
  return result;
}

export interface VehicleFeedback {
  gear: string;
  rpm: number;
  redline: number;
  /** Normalized engine speed, shared by the tachometer and both sound engines. */
  revs: number;
  /** Actual sideways tire velocity, with extra scrub under the handbrake. */
  tireSlip: number;
  running: boolean;
  condition: VehicleConditionFeedback;
}

/** Presentation of the existing automatic drivetrain. Reads the actual velocity
 * rather than steering input, so a slide sounds different from a clean turn.
 * It owns no simulation state and cannot affect deterministic driving or saves. */
export function vehicleFeedback(car: VehicleState, throttle = 0, handbrake = false): VehicleFeedback {
  const model = resolveVehicleModel(car), body = model.visual.body, spec = vehicleSpec(car);
  const speed = Math.hypot(car.vx, car.vz), condition = vehicleCondition(car, speed);
  if (body === 'helicopter') {
    const rotor = clamp(car.flight?.rotor ?? 0, 0, 1);
    return { gear: car.flight?.grounded ? 'PAD' : handbrake ? 'HOV' : 'AIR', rpm: Math.round(rotor * 480),
      redline: 480, revs: rotor, tireSlip: 0, running: rotor > .01, condition };
  }
  if (body === 'watercraft') {
    const profile = watercraftProfile(model.id), diesel = profile?.engine === 'diesel';
    const redline = diesel ? 3600 : profile?.engine === 'jet' ? 8200 : 6200;
    const running = car.health > 0 && !car.damage?.exploded && car.driver !== null;
    const signed = car.vx * Math.sin(car.heading) - car.vz * Math.cos(car.heading);
    const load = clamp(Math.abs(car.marine?.throttle ?? throttle), 0, 1);
    const revs = running ? clamp((diesel ? .19 : .14) + load * .57 + speed / spec.topSpeed * .19, 0, .97) : 0;
    condition.tireFlap = condition.rimScrape = condition.wheelHz = 0;
    condition.puncturedMask = condition.blownMask = 0;
    condition.warning = car.damage?.burning ? 'ENGINE FIRE — LEAVE THE VESSEL'
      : (car.damage?.engine ?? 1) < .38 ? 'ENGINE DAMAGE — RETURN TO A BERTH'
      : car.health < 30 ? 'HULL DAMAGE — RETURN TO A BERTH' : null;
    return { gear: car.marine?.moored ? 'DOCK' : !running ? '—' : signed < -.45 ? 'AST' : signed > .45 ? 'FWD' : 'N',
      rpm: Math.round(revs * redline), redline, revs, tireSlip: 0, running, condition };
  }
  const bike = body === 'motorcycle', scooter = body === 'scooter';
  const diesel = car.kind === 'van' || ['tractor', 'loader', 'forklift', 'tank', 'apc'].includes(body);
  const redline = bike ? 10500 : scooter ? 7500 : diesel ? 4200 : 6800;
  const idle = bike ? 1250 : diesel ? 650 : 850;
  const forward = car.vx * Math.sin(car.heading) - car.vz * Math.cos(car.heading);
  const lateral = Math.abs(car.vx * Math.cos(car.heading) + car.vz * Math.sin(car.heading));
  const load = clamp(Math.abs(throttle), 0, 1);
  const running = car.health > 0 && !car.damage?.exploded && car.driver !== null;
  const tireSlip = speed < 3 ? 0 : clamp((lateral - .65) / 6 + (handbrake ? speed / 65 : 0), 0, 1);
  if (!running) return { gear: '—', rpm: 0, redline, revs: 0, tireSlip, running, condition };
  if (forward < -.7) {
    const revs = clamp(.18 + Math.abs(forward) / spec.reverseSpeed * .62 + load * .04, 0, .92);
    return { gear: 'R', rpm: Math.round(redline * revs), redline, revs, tireSlip, running, condition };
  }
  if (Math.abs(forward) < .7) {
    const rpm = idle + load * (redline * .26 - idle);
    return { gear: load > .1 ? '1' : 'N', rpm: Math.round(rpm), redline, revs: rpm / redline, tireSlip, running, condition };
  }
  // A scooter's continuously variable transmission settles into its power band.
  if (scooter) {
    const revs = clamp(.35 + forward / spec.topSpeed * .43 + load * .1, .2, .94);
    return { gear: 'D', rpm: Math.round(redline * revs), redline, revs, tireSlip, running, condition };
  }
  const limits = bike ? [0, .16, .29, .43, .59, .78, 1.1] : [0, .19, .35, .53, .75, 1.1];
  const ratio = clamp(forward / spec.topSpeed, 0, 1.1);
  let gear = 1;
  while (gear < limits.length - 1 && ratio > limits[gear]) gear++;
  const progress = (ratio - limits[gear - 1]) / (limits[gear] - limits[gear - 1]);
  const low = gear === 1 ? idle / redline : .48;
  const revs = clamp(low + progress * (.90 - low) + load * .035, idle / redline, .97);
  return { gear: String(gear), rpm: Math.round(redline * revs), redline, revs, tireSlip, running, condition };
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
