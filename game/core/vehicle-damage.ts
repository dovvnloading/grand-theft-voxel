import type { DamageSource, VehicleDamageState, VehicleState } from './types';

/** Every ignition gives the driver time to stop, exit and use an extinguisher. */
export const VEHICLE_FIRE_ESCAPE_TIME = 8;
export const VEHICLE_WRECK_FIRE_TIME = 22;
export const VEHICLE_FIRE_SUPPRESSION_TIME = 12;
const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));

export function createVehicleDamage(health = 100): VehicleDamageState {
  const wear = clamp((100 - health) / 180, 0, .55);
  return { front: wear, rear: wear, left: wear, right: wear, heat: 0,
    burning: false, fireTime: 0, exploded: false, suppression: 0, lastHealth: health };
}

export function ensureVehicleDamage(car: VehicleState): VehicleDamageState {
  return car.damage ??= createVehicleDamage(car.health);
}

/** Record health loss already applied by the authoritative collision/combat code.
 * Incoming direction is the impulse into the body: a northbound shot hits its south face.
 * Visible dents accumulate independently on the impacted panels, including oblique hits. */
export function recordVehicleDamage(car: VehicleState, amount: number, dx = 0, dz = 0, source: DamageSource = 'vehicle'): void {
  if (!Number.isFinite(amount) || amount <= 0) return;
  const damage = ensureVehicleDamage(car), length = Math.hypot(dx, dz);
  const fx = Math.sin(car.heading), fz = -Math.cos(car.heading);
  const forward = length > 1e-7 ? -(dx * fx + dz * fz) / length : 1;
  const side = length > 1e-7 ? -(dx * -fz + dz * fx) / length : 0;
  const panelAmount = amount / (source === 'fire' ? 210 : source === 'firearm' ? 95 : 53);
  const longitudinal = forward >= 0 ? 'front' : 'rear', lateral = side >= 0 ? 'right' : 'left';
  damage[longitudinal] = clamp(damage[longitudinal] + panelAmount * Math.abs(forward));
  damage[lateral] = clamp(damage[lateral] + panelAmount * Math.abs(side));
  if (source === 'vehicle' || source === 'explosion') {
    damage.left = clamp(damage.left + panelAmount * Math.abs(forward) * .12);
    damage.right = clamp(damage.right + panelAmount * Math.abs(forward) * .12);
  }
  if (!damage.exploded && damage.suppression <= 0) {
    if (source === 'fire') damage.heat = clamp(damage.heat + amount * .14);
    else if (source === 'explosion') damage.heat = clamp(damage.heat + amount * .018);
    // Electrical disablement alone should not spontaneously ignite a vehicle.
    if (source !== 'electric' && car.health <= 24) damage.heat = 1;
  }
  damage.lastHealth = car.health;
}

/** Full workshop repairs restore the shell and all lamps. Field kits repair proportionally. */
export function repairVehicleDamage(car: VehicleState, repairedAmount = 100): void {
  const damage = car.damage;
  if (!damage) return;
  if (car.health >= 99.99 || repairedAmount >= 100) {
    car.damage = createVehicleDamage(car.health); car.wreckTimer = 0; return;
  }
  const scale = clamp(1 - repairedAmount / Math.max(1, 100 - damage.lastHealth));
  for (const key of ['front', 'rear', 'left', 'right'] as const) damage[key] *= scale;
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
