import { resolveVehicleModel } from '../vehicle-catalog';
import type { DamageSource, VehicleDamageState, VehicleState, VehicleWheelDamage, VehicleWheelId } from './types';
import { vehicleWheelLayout } from './vehicle-wheels';
export { vehicleWheelId, vehicleWheelLayout, type VehicleWheelLocation } from './vehicle-wheels';

/** Every ignition gives the driver time to stop, exit and use an extinguisher. */
export const VEHICLE_FIRE_ESCAPE_TIME = 8;
export const VEHICLE_WRECK_FIRE_TIME = 22;
export const VEHICLE_FIRE_SUPPRESSION_TIME = 12;
export const VEHICLE_ODOMETER_LIMIT = 1e9;
const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const smoothstep = (value: number, low: number, high: number) => {
  const t = clamp((value - low) / (high - low)); return t * t * (3 - 2 * t);
};

export interface VehicleDamageTransition {
  wheelId: VehicleWheelId;
  kind: 'puncture' | 'flat' | 'blowout' | 'shred';
}
export interface VehicleDamageContact { x: number; z: number; y?: number }
type LampState = Pick<VehicleDamageState, 'front' | 'rear' | 'left' | 'right'>
  & Partial<Pick<VehicleDamageState, 'lamps' | 'exploded'>>;

/** A single corner powers both its emissive lens and its projected light. */
export function vehicleLampStrength(damage: LampState | undefined, front: boolean, side: number): number {
  if (!damage) return 1;
  if (damage.exploded) return 0;
  if (damage.lamps) {
    const left = front ? damage.lamps.frontLeft : damage.lamps.rearLeft;
    const right = front ? damage.lamps.frontRight : damage.lamps.rearRight;
    return clamp(side === 0 ? Math.min(left, right) : side < 0 ? left : right);
  }
  // Old saves use their existing panel-based lamps until mechanical state is initialized.
  if (!front) return 1 - smoothstep(damage.rear, .65, .95);
  const corner = side === 0 ? Math.max(damage.left, damage.right) * .25 : side < 0 ? damage.left : damage.right;
  return 1 - smoothstep(damage.front * .7 + corner * .65, .40, .77);
}

export function createVehicleWheelDamage(id: VehicleWheelId): VehicleWheelDamage {
  return { id, integrity: 1, pressure: 1, tread: 1, temperature: 0,
    rubber: 1, rim: 1, suspension: 1, punctured: false, blown: false };
}

/** Snapshots must never share nested tire arrays or lamp state with a live car. */
export function cloneVehicleDamage(damage: VehicleDamageState): VehicleDamageState {
  return { ...damage, ...(damage.wheels ? { wheels: damage.wheels.map(wheel => ({ ...wheel })) } : {}),
    ...(damage.lamps ? { lamps: { ...damage.lamps } } : {}) };
}

/** The authoritative trace supplies the contact; this never chooses a target behind cover. */
export function vehicleWheelAtContact(car: Pick<VehicleState, 'kind' | 'modelId' | 'x' | 'z' | 'heading'>,
  contact: VehicleDamageContact): number {
  if (!Number.isFinite(contact.x) || !Number.isFinite(contact.z)
    || contact.y !== undefined && (!Number.isFinite(contact.y) || contact.y < 0)) return -1;
  const sin = Math.sin(car.heading), cos = Math.cos(car.heading);
  const x = (contact.x - car.x) * cos + (contact.z - car.z) * sin;
  const z = -(contact.x - car.x) * sin + (contact.z - car.z) * cos;
  const layout = vehicleWheelLayout(car), halfWidth = resolveVehicleModel(car).spec.width / 2;
  let struck = -1, best = Infinity;
  for (let i = 0; i < layout.length; i++) {
    const wheel = layout[i];
    if (wheel.x !== 0 && x * wheel.x <= 0) continue;
    // Ballistic traces stop at the chassis footprint. Extend only the outward
    // tire face to that boundary, including inset farm wheels and narrow bikes.
    // A near-side contact can never select a wheel across the chassis.
    const outward = wheel.x === 0 || Math.abs(x) >= Math.abs(wheel.x);
    const lateralReach = outward ? Math.max(.36, halfWidth - Math.abs(wheel.x) + .1) : .36;
    const distance = Math.hypot((x - wheel.x) / lateralReach, (z - wheel.z) / (wheel.radius + .23));
    if (distance < best && distance < 1.18 && (contact.y === undefined || contact.y < wheel.radius * 2 + .16)) {
      struck = i; best = distance;
    }
  }
  return struck;
}

function wheelStage(wheel: VehicleWheelDamage): number {
  return wheel.rubber <= .02 ? 4 : wheel.blown ? 3 : wheel.pressure <= .18 ? 2 : wheel.punctured ? 1 : 0;
}
function recordWheelTransition(wheel: VehicleWheelDamage, previous: number, events: VehicleDamageTransition[]): void {
  const stage = wheelStage(wheel);
  if (stage <= previous) return;
  const kinds = ['puncture', 'flat', 'blowout', 'shred'] as const;
  // A violent blowout announces its strongest new state once, not four simultaneous pops.
  events.push({ wheelId: wheel.id, kind: kinds[stage - 1] });
}

export function createVehicleDamage(health = 100): VehicleDamageState {
  const wear = clamp((100 - health) / 180, 0, .55);
  return { front: wear, rear: wear, left: wear, right: wear, heat: 0,
    burning: false, fireTime: 0, exploded: false, suppression: 0, lastHealth: health };
}

export function ensureVehicleDamage(car: VehicleState): VehicleDamageState {
  const damage = car.damage ??= createVehicleDamage(car.health), layout = vehicleWheelLayout(car);
  if (!damage.wheels || layout.length !== damage.wheels.length || layout.some((wheel, i) => damage.wheels![i].id !== wheel.id)) {
    const old = damage.wheels;
    damage.wheels = layout.map(wheel => old?.find(saved => saved.id === wheel.id) ?? createVehicleWheelDamage(wheel.id));
  }
  damage.lamps ??= { frontLeft: vehicleLampStrength(damage, true, -1), frontRight: vehicleLampStrength(damage, true, 1),
    rearLeft: vehicleLampStrength(damage, false, -1), rearRight: vehicleLampStrength(damage, false, 1) };
  damage.engine ??= 1;
  damage.grime ??= 0;
  damage.odometer ??= 0;
  return damage;
}

/** Record physical impact severity after authoritative collision/combat code updates health.
 * Local tire shots retain component severity even when they only graze the chassis.
 * Incoming direction is the impulse into the body: a northbound shot hits its south face.
 * Visible dents accumulate independently on the impacted panels, including oblique hits. */
export function recordVehicleDamage(car: VehicleState, amount: number, dx = 0, dz = 0, source: DamageSource = 'vehicle', contact?: VehicleDamageContact): VehicleDamageTransition[] {
  const events: VehicleDamageTransition[] = [];
  if (!Number.isFinite(amount) || amount <= 0) return events;
  const damage = ensureVehicleDamage(car), length = Math.hypot(dx, dz);
  const fx = Math.sin(car.heading), fz = -Math.cos(car.heading);
  const forward = length > 1e-7 ? -(dx * fx + dz * fz) / length : 1;
  const side = length > 1e-7 ? -(dx * -fz + dz * fx) / length : 0;
  const panelAmount = amount / (source === 'fire' ? 210 : source === 'firearm' ? 95 : 53);
  const longitudinal = forward >= 0 ? 'front' : 'rear', lateral = side >= 0 ? 'right' : 'left';
  const tireOnly = source === 'firearm' && !!contact && vehicleWheelAtContact(car, contact) >= 0;
  if (!tireOnly) {
    damage[longitudinal] = clamp(damage[longitudinal] + panelAmount * Math.abs(forward));
    damage[lateral] = clamp(damage[lateral] + panelAmount * Math.abs(side));
    if (source === 'vehicle' || source === 'explosion') {
      damage.left = clamp(damage.left + panelAmount * Math.abs(forward) * .12);
      damage.right = clamp(damage.right + panelAmount * Math.abs(forward) * .12);
    }
  }
  recordMechanicalImpact(car, damage, amount, forward, side, source, contact, events);
  if (!damage.exploded && damage.suppression <= 0) {
    if (source === 'fire') damage.heat = clamp(damage.heat + amount * .14);
    else if (source === 'explosion') damage.heat = clamp(damage.heat + amount * .018);
    // Electrical disablement alone should not spontaneously ignite a vehicle.
    if (source !== 'electric' && !tireOnly && car.health <= 24) damage.heat = 1;
  }
  damage.lastHealth = car.health;
  return events;
}

function recordMechanicalImpact(car: VehicleState, damage: VehicleDamageState, amount: number, forward: number, side: number,
  source: DamageSource, contact: VehicleDamageContact | undefined, events: VehicleDamageTransition[]): void {
  if (source === 'electric') return;
  const model = resolveVehicleModel(car), { width, length } = model.spec, layout = vehicleWheelLayout(car);
  const precise = !!contact && Number.isFinite(contact.x) && Number.isFinite(contact.z);
  const sin = Math.sin(car.heading), cos = Math.cos(car.heading);
  const x = precise ? (contact!.x - car.x) * cos + (contact!.z - car.z) * sin : 0;
  const z = precise ? -(contact!.x - car.x) * sin + (contact!.z - car.z) * cos : 0;
  const ballistic = source === 'firearm' || source === 'melee';
  const struckWheel = precise && ballistic ? vehicleWheelAtContact(car, contact!) : -1;
  for (let i = 0; i < layout.length; i++) {
    const position = layout[i], wheel = damage.wheels![i], before = wheelStage(wheel);
    const frontWheel = position.z < 0, wheelSide = Math.sign(position.x);
    const facing = Math.max(0, (frontWheel ? forward : -forward)) * .8
      + Math.max(0, wheelSide * side) * .9;
    const proximity = precise ? clamp(1 - Math.hypot((x - position.x) / (position.radius + .65),
      (z - position.z) / (position.radius + .85)) * .5) : clamp(facing);
    let hit = 0;
    if (source === 'fire') {
      wheel.temperature = clamp(wheel.temperature + amount * .018);
      hit = amount / 290;
    } else if (source === 'explosion') hit = amount / 100 * (.25 + clamp(facing) * .75);
    else if (ballistic) hit = struckWheel === i ? amount / (source === 'melee' ? 90 : 28) + (source === 'firearm' ? .28 : 0) : 0;
    else hit = Math.max(0, amount - 3) / 58 * proximity;
    if (hit <= 0) continue;
    // A sharp tire strike damages the sidewall more readily than the protected rim/hub.
    wheel.integrity = clamp(wheel.integrity - hit);
    wheel.suspension = clamp(wheel.suspension - hit * (source === 'vehicle' ? .43 : source === 'explosion' ? .31 : .05));
    wheel.rim = clamp(wheel.rim - hit * (wheel.rubber < .2 ? .7 : .12));
    if (!position.solid) {
      if (struckWheel === i && source === 'firearm' || wheel.integrity < .32) wheel.punctured = true;
      if (wheel.punctured) wheel.pressure = clamp(wheel.pressure - hit * .45);
      if (wheel.integrity < .09 || hit >= 1.05) {
        wheel.blown = true; wheel.punctured = true; wheel.pressure = 0;
        wheel.rubber = Math.min(wheel.rubber, .82);
      }
    }
    recordWheelTransition(wheel, before, events);
  }
  const lamps = damage.lamps!;
  for (const front of [true, false]) for (const lampSide of [-1, 1]) {
    const key = front ? lampSide < 0 ? 'frontLeft' : 'frontRight' : lampSide < 0 ? 'rearLeft' : 'rearRight';
    const longitudinal = Math.max(0, front ? forward : -forward);
    const lateral = Math.max(0, lampSide * side);
    const lampX = lampSide * width * .32, lampZ = (front ? -1 : 1) * length * .47;
    const proximity = precise ? clamp(1 - Math.hypot((x - lampX) / Math.max(.5, width * .6),
      (z - lampZ) / Math.max(.6, length * .27))) : clamp(longitudinal * .8 + lateral * .6);
    // A low, localized tire shot does not also shatter the nearest headlamp.
    const hit = source === 'fire' ? amount / 320 : source === 'explosion' ? amount / 62 * (.2 + proximity * .8)
      : ballistic ? struckWheel < 0 && precise ? proximity > .55 ? 1 : amount / 24 * proximity : 0 : amount / 31 * proximity;
    lamps[key] = clamp(lamps[key] - hit);
    if (lamps[key] < .16) lamps[key] = 0;
  }
  const engineHit = struckWheel >= 0 && ballistic ? 0 : source === 'fire' ? amount / 100 : source === 'explosion' ? amount / 240
    : source === 'vehicle' ? amount / 190 * Math.max(0, forward) : amount / 470 * Math.max(0, forward);
  damage.engine = clamp(damage.engine! - engineHit);
}

export interface VehicleWearInput {
  throttle: number; brake: number; handbrake: boolean; offroad: boolean;
  /** Signed speed across the chassis, before the grip constraint is applied. */
  lateralSpeed: number;
}

/** Distance, wheel slip, heat and driving on a flat cause deterministic wear.
 * Parking a punctured vehicle stops abrasion, but does not magically seal its leak. */
export function stepVehicleWear(car: VehicleState, dt: number, input: VehicleWearInput): VehicleDamageTransition[] {
  const events: VehicleDamageTransition[] = [];
  if (!Number.isFinite(dt) || dt <= 0) return events;
  const speed = Math.hypot(car.vx, car.vz);
  // Parked pristine vehicles need no state; ordinary low-speed travel still
  // accumulates wear, and a deliberate stationary burnout starts it immediately.
  if (!car.damage && speed < .2 && !(input.handbrake && input.throttle > .65 && car.health > 0)) return events;
  // This routine runs once per fixed simulation tick. A stalled tab cannot consume a tire in one frame.
  const elapsed = Math.min(dt, .25), distance = speed * elapsed;
  const damage = ensureVehicleDamage(car), layout = vehicleWheelLayout(car);
  damage.odometer = Math.min(VEHICLE_ODOMETER_LIMIT, damage.odometer! + distance);
  const offroad = !!input.offroad;
  damage.grime = clamp(damage.grime! + distance * (offroad ? .000045 : .000005));
  const lateral = Number.isFinite(input.lateralSpeed) ? Math.min(35, Math.abs(input.lateralSpeed)) : 0;
  const throttle = Number.isFinite(input.throttle) ? clamp(input.throttle, -1, 1) : 0;
  const brake = Number.isFinite(input.brake) ? clamp(input.brake) : 0;
  const burning = damage.burning && !damage.exploded;
  for (let i = 0; i < layout.length; i++) {
    const location = layout[i], wheel = damage.wheels![i], before = wheelStage(wheel);
    const rear = location.z >= 0, moving = speed > .2;
    const lockup = moving ? (input.handbrake && rear ? 1 : brake > .7 ? (brake - .7) * 1.6 : 0) : 0;
    const burnout = rear && input.handbrake && throttle > .65 && car.health > 0 ? throttle * clamp(1 - speed / 8) : 0;
    const load = 1 + Math.abs(car.steering) * clamp(speed / 22) * .26;
    const lowPressure = location.solid ? 0 : 1 - wheel.pressure;
    const heatIn = lateral * .009 + lockup * .045 + burnout * .15 + lowPressure * speed * .0018 + (burning ? .24 : 0);
    wheel.temperature = clamp(wheel.temperature + (heatIn - wheel.temperature * (.055 + speed * .0015)) * elapsed);
    const abrasion = distance * (.0000025 + (offroad ? .000004 : 0) + lateral * .000065 + lockup * .00020) * load
      + burnout * elapsed * .018 * (1 + wheel.temperature);
    wheel.tread = clamp(wheel.tread - abrasion);
    if (burning) {
      wheel.integrity = clamp(wheel.integrity - elapsed * .025);
      wheel.rubber = clamp(wheel.rubber - elapsed * .016);
    }
    if (!location.solid) {
      // Worn cords become vulnerable under load; cold, stationary bald tires do not explode at random.
      if (!wheel.punctured && wheel.tread < .045 && (speed > 4 || burnout > .3)) wheel.punctured = true;
      if (wheel.punctured && !wheel.blown) {
        wheel.pressure = Math.max(0, wheel.pressure - elapsed * (.018 + (1 - wheel.integrity) * .065 + wheel.temperature * .012));
      }
      if (wheel.pressure < .18 && moving) {
        wheel.integrity = clamp(wheel.integrity - distance * .0011);
        wheel.rubber = clamp(wheel.rubber - distance * .00065 * (1 + wheel.temperature));
      }
      if (!wheel.blown && (wheel.integrity < .08 || wheel.rubber < .20 || wheel.temperature > .93 && wheel.tread < .16)) {
        wheel.blown = true; wheel.punctured = true; wheel.pressure = 0;
        wheel.rubber = Math.min(wheel.rubber, .82);
      }
      if (wheel.blown && moving) {
        // The failed carcass flaps, then sheds tread strips before the rim reaches the road.
        wheel.rubber = clamp(wheel.rubber - distance * .0032 - elapsed * .012);
        wheel.tread = Math.min(wheel.tread, wheel.rubber);
      }
    } else {
      wheel.pressure = 1; wheel.punctured = false; wheel.blown = false;
      wheel.rubber = Math.min(wheel.rubber, .55 + wheel.tread * .45);
    }
    if (wheel.rubber < .24 && moving) {
      wheel.rim = clamp(wheel.rim - distance * .00035 * (1 - wheel.rubber));
      wheel.suspension = clamp(wheel.suspension - distance * .00007 * (1 - wheel.rim));
    }
    recordWheelTransition(wheel, before, events);
  }
  if (burning) damage.engine = clamp(damage.engine! - elapsed * .025);
  return events;
}

export interface VehicleDamageHandling {
  grip: number; acceleration: number; braking: number; topSpeed: number;
  /** Radians/second before the caller scales by signed road speed. */
  pull: number; wobble: number;
}

/** A single failed front tire pulls; rear failures lose lateral stability.
 * All penalties remain bounded, leaving a slowing driver a chance to recover. */
export function vehicleDamageHandling(car: VehicleState, time = 0): VehicleDamageHandling {
  const result: VehicleDamageHandling = { grip: 1, acceleration: 1, braking: 1, topSpeed: 1, pull: 0, wobble: 0 };
  const damage = car.damage;
  if (!damage) return result;
  result.acceleration = .35 + .65 * (damage.engine ?? 1);
  result.topSpeed = .55 + .45 * (damage.engine ?? 1);
  const layout = vehicleWheelLayout(car), wheels = damage.wheels;
  if (!wheels?.length || !layout.length) return result;
  let traction = 0, drag = 0, brakeLoss = 0, worst = 0, rearWorst = 0, pull = 0, wobble = 0;
  for (let i = 0; i < layout.length; i++) {
    const location = layout[i], wheel = wheels.find(value => value.id === location.id);
    if (!wheel) { traction += 1; continue; }
    const pressureLoss = location.solid ? 0 : 1 - wheel.pressure;
    const carcassLoss = 1 - wheel.rubber;
    const failure = clamp(pressureLoss * .62 + carcassLoss * .45 + (1 - wheel.suspension) * .35 + (1 - wheel.rim) * .25);
    const treadGrip = .72 + wheel.tread * .28;
    traction += Math.max(.08, (1 - failure * .82) * treadGrip);
    drag += pressureLoss * .24 + carcassLoss * .34 + (1 - wheel.rim) * .12;
    brakeLoss += failure * .55;
    worst = Math.max(worst, failure);
    if (location.z >= 0) rearWorst = Math.max(rearWorst, failure);
    const sign = Math.sign(location.x);
    pull += sign * failure * (location.steering ? .18 : .095);
    // A bent wheel produces a speed-synchronized beat, not random camera or steering noise.
    const eccentricity = (wheel.blown ? .02 : pressureLoss * .012) + (1 - wheel.rim) * .038 + (1 - wheel.suspension) * .018;
    wobble += Math.sin(car.wheelSpin * .36 / location.radius * .93 + i * 1.7) * eccentricity;
  }
  const count = layout.length, twoWheels = count === 2;
  result.grip = clamp(traction / count - rearWorst * .15 - (twoWheels ? worst * .13 : 0), .12, 1);
  result.acceleration *= clamp(1 - drag / count, .25, 1);
  result.braking = clamp(1 - brakeLoss / count - worst * .14, .28, 1);
  result.topSpeed *= clamp(1 - drag / count * .7 - worst * .15, .35, 1);
  result.pull = clamp(pull, -.34, .34);
  result.wobble = clamp(wobble * (twoWheels ? 1.6 : 1), -.12, .12);
  return result;
}

/** A sound shell can still need tires, suspension, an engine or replacement lenses.
 * Dust, tire warmth and lifetime mileage alone never solicit a paid service. */
export function vehicleNeedsRepair(car: Pick<VehicleState, 'health' | 'damage'>): boolean {
  if (car.health < 99.5) return true;
  const damage = car.damage;
  if (!damage) return false;
  return damage.burning || damage.exploded || Math.max(damage.front, damage.rear, damage.left, damage.right) > .02
    || (damage.engine ?? 1) < .98
    || !!damage.lamps && Object.values(damage.lamps).some(value => value < .98)
    || !!damage.wheels?.some(wheel => wheel.punctured || wheel.blown || wheel.pressure < .95 || wheel.integrity < .95
      || wheel.tread < .85 || wheel.rubber < .97 || wheel.rim < .98 || wheel.suspension < .98);
}

/** Full workshop repairs restore the shell and all lamps. Field kits repair proportionally. */
export function repairVehicleDamage(car: VehicleState, repairedAmount = 100): void {
  const damage = car.damage;
  if (!damage || !Number.isFinite(repairedAmount) || repairedAmount <= 0) return;
  if (car.health >= 99.99 || repairedAmount >= 100) {
    const odometer = damage.odometer ?? 0;
    car.damage = createVehicleDamage(car.health); car.wreckTimer = 0;
    ensureVehicleDamage(car).odometer = odometer;
    return;
  }
  const scale = clamp(1 - repairedAmount / Math.max(1, 100 - damage.lastHealth));
  for (const key of ['front', 'rear', 'left', 'right'] as const) damage[key] *= scale;
  if (damage.lamps) for (const key of ['frontLeft', 'frontRight', 'rearLeft', 'rearRight'] as const) {
    damage.lamps[key] = 1 - (1 - damage.lamps[key]) * scale;
  }
  if (damage.wheels) for (const wheel of damage.wheels) {
    for (const key of ['integrity', 'tread', 'rubber', 'rim', 'suspension'] as const) wheel[key] = 1 - (1 - wheel[key]) * scale;
    wheel.temperature *= scale;
    // A field repair patches sidewall leaks and fits enough rubber to limp home.
    if (wheel.rubber > .45 && wheel.integrity > .35) wheel.blown = false;
    if (!wheel.blown && repairedAmount >= 12 && wheel.integrity > .35) wheel.punctured = false;
    if (!wheel.punctured && !wheel.blown) wheel.pressure = Math.max(wheel.pressure, Math.min(1, wheel.integrity));
  }
  if (damage.engine !== undefined) damage.engine = 1 - (1 - damage.engine) * scale;
  if (damage.grime !== undefined) damage.grime *= .5 + scale * .5;
  damage.lastHealth = car.health;
  if (car.health > 24) { damage.heat = 0; damage.burning = false; damage.fireTime = 0; }
}

/** Returns whether any thermal state changed; extinguishing never resurrects a wreck. */
export function extinguishVehicleFire(car: VehicleState): boolean {
  const damage = car.damage;
  if (!damage || !damage.burning && damage.heat <= 0) return false;
  damage.burning = false; damage.heat = 0; damage.fireTime = 0;
  damage.suppression = VEHICLE_FIRE_SUPPRESSION_TIME;
  return true;
}

export interface VehicleThermalStep { ignited: boolean; explode: boolean; fireTick: boolean }
/** Pure bounded thermal update. World damage and effects stay in the simulation owner. */
export function stepVehicleThermals(car: VehicleState, dt: number): VehicleThermalStep {
  const result = { ignited: false, explode: false, fireTick: false }, damage = car.damage;
  if (!damage || !Number.isFinite(dt) || dt <= 0) return result;
  // Older repair desks write health directly. Detect them before advancing the fire.
  if (car.health > damage.lastHealth + 1e-6) repairVehicleDamage(car, car.health - damage.lastHealth);
  const state = car.damage!;
  state.suppression = Math.max(0, state.suppression - dt);
  if (!state.burning && !state.exploded && state.heat >= 1 && state.suppression <= 0) {
    state.burning = true; state.fireTime = 0; result.ignited = true;
  }
  if (state.burning) {
    const beforeTime = state.fireTime;
    state.fireTime = Math.min(VEHICLE_WRECK_FIRE_TIME, state.fireTime + dt);
    state.heat = 1;
    result.fireTick = Math.floor(state.fireTime * 2) > Math.floor(beforeTime * 2);
    if (!state.exploded) {
      const burningStep = Math.min(dt, Math.max(0, state.fireTime - 2));
      car.health = Math.max(0, car.health - (1.8 + state.fireTime * .32) * burningStep);
      result.explode = state.fireTime + 1e-6 >= VEHICLE_FIRE_ESCAPE_TIME;
    } else if (state.fireTime >= VEHICLE_WRECK_FIRE_TIME) {
      state.burning = false; state.heat = 0;
    }
  } else state.heat = Math.max(0, state.heat - dt * .065);
  state.lastHealth = car.health;
  return result;
}
