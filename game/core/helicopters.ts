import { clearCoverSight, playerTargetHeight } from './cover';
import { HELIPADS } from '../helicopter-content';
import { resolveVehicleModel, vehicleDefinition } from '../vehicle-catalog';
import { rectangleContact } from './vehicle-footprint';
import { worldCollisionIndex } from '../navigation';
import { stepVehicleWear, vehicleDamageHandling } from './vehicle-damage';
import { policeIdentifies } from './police-identification';
import { policeHuntEvidence, policeHuntOrder, reportPoliceHuntProgress } from './police-hunt';
import { damageNpc } from './actors';
import { partnerActor } from './partner';
import type { Collider, GameEvent, GameInput, GameState, HelicopterState, NpcState, Vec2, VehicleState, ViewBounds, WorldDefinition } from './types';

export const FLIGHT_CEILING = 112;
export const HELICOPTER_ROTOR_RADIUS = 5.1;
/** Rotor disc above world-zero skids, including the visual apron clearance. */
export const HELICOPTER_ROTOR_HEIGHT = 3.54;
const ROTOR_FORWARD_OFFSET = 1.47;
const AIR_RESPONSE_DELAY = 18;
const AIR_BACKUP_INTERVAL = 25;
/** Full forward cyclic tilts the nose down about 17 degrees; full aft cyclic flares it up about 14. */
export const HELICOPTER_MAX_PITCH = .29;
export const HELICOPTER_MAX_FLARE = .25;
/** Bank limit for coordinated turns and lateral corrections, about 29 degrees. */
export const HELICOPTER_MAX_BANK = .5;
const ATTITUDE_FREQUENCY = 7.5;
const ATTITUDE_DAMPING = .8;
const CLIMB_RATE = 9;
const DESCENT_RATE = 7.5;
/** Shift's hover brake: the velocity gain of the automatic flare. */
const HOVER_BRAKE = 2.4;
/** Aft cyclic stops adding rearward speed here. */
const REVERSE_LIMIT = 13;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = (v: number) => Math.atan2(Math.sin(v), Math.cos(v));
const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);
const smoothstep = (low: number, high: number, v: number) => { const t = clamp((v - low) / (high - low), 0, 1); return t * t * (3 - 2 * t); };
/** A stable per-airframe phase, so damage wander differs between aircraft but stays deterministic. */
function airframeSeed(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
  return (hash >>> 0) / 0x100000000 * Math.PI * 2;
}

export function isHelicopter(car: Pick<VehicleState, 'kind' | 'modelId'> | undefined): boolean {
  return !!car && resolveVehicleModel(car).visual.body === 'helicopter';
}
export function helicopterAltitude(car: Pick<VehicleState, 'flight'> | undefined): number { return car?.flight?.altitude ?? 0; }
/** Height separation for legacy street-only physics, weapons and pedestrian contacts. */
export function isAirborne(car: Pick<VehicleState, 'flight'> | undefined): boolean { return helicopterAltitude(car) > 3; }
export function ensureHelicopter(car: VehicleState): HelicopterState {
  return car.flight ??= {
    altitude: 0, previousAltitude: 0, verticalSpeed: 0, rotor: 0, pitch: 0, roll: 0,
    pitchRate: 0, rollRate: 0, yawRate: 0, lateral: 0, load: 0, squash: 0, squashRate: 0, stabilizing: false,
    grounded: true, supportHeight: 0, claimed: false,
    sightTimer: 0, fireTimer: 5, burstRemaining: 0, burstTimer: 0, orbit: 0, retiring: false,
  };
}

export interface HelicopterHooks {
  emit: (type: GameEvent['type'], key: string, extra?: Partial<GameEvent>) => void;
  collision: (car: VehicleState, impulse: number, dx: number, dz: number) => void;
  hitVehicle: (car: VehicleState, damage: number, dx: number, dz: number) => void;
  hitPlayer: (damage: number) => number;
  crash: (car: VehicleState) => void;
}

/** One reusable slab ray against the height of each actual physical obstacle. */
function nearbyObstacles(world: WorldDefinition, from: Vec2, to = from, margin = 0): Collider[] {
  return worldCollisionIndex(world).query(Math.min(from.x, to.x) - margin, Math.min(from.z, to.z) - margin,
    Math.max(from.x, to.x) + margin, Math.max(from.z, to.z) + margin);
}

function segmentBox(from: Vec2, to: Vec2, b: Collider, padding = 0): [number, number] | null {
  let enter = 0, leave = 1;
  for (const [origin, delta, low, high] of [
    [from.x, to.x - from.x, b.x - b.width / 2 - padding, b.x + b.width / 2 + padding],
    [from.z, to.z - from.z, b.z - b.depth / 2 - padding, b.z + b.depth / 2 + padding],
  ]) {
    if (Math.abs(delta) < 1e-8) { if (origin < low || origin > high) return null; continue; }
    let a = (low - origin) / delta, c = (high - origin) / delta;
    if (a > c) [a, c] = [c, a];
    enter = Math.max(enter, a); leave = Math.min(leave, c);
    if (enter > leave) return null;
  }
  return [enter, leave];
}

function clipHeight(interval: [number, number] | null, fromY: number, toY: number, bottom: number, top: number): [number, number] | null {
  if (!interval) return null;
  const rise = toY - fromY;
  if (Math.abs(rise) < 1e-8) return fromY >= bottom && fromY <= top ? interval : null;
  const a = (bottom - fromY) / rise, b = (top - fromY) / rise;
  const enter = Math.max(interval[0], Math.min(a, b)), leave = Math.min(interval[1], Math.max(a, b));
  return enter <= leave ? [enter, leave] : null;
}

/** Searchlights, targeting and damage all agree on cover, including high rooftops. */
export function helicopterLineOfSight(from: Vec2, fromY: number, to: Vec2, toY: number, world: WorldDefinition): boolean {
  if (!Number.isFinite(from.x + from.z + fromY + to.x + to.z + toY)) return false;
  for (const block of nearbyObstacles(world, from, to)) {
    if (block.height + .18 < Math.min(fromY, toY)) continue;
    if (clipHeight(segmentBox(from, to, block), fromY, toY, 0, block.height + .18)) return false;
  }
  return true;
}

function targetPosition(state: GameState): VehicleState | GameState['player'] {
  return state.vehicles.find(car => car.id === state.player.vehicleId) ?? state.player;
}
function targetHeight(state: GameState): number {
  const car = state.vehicles.find(car => car.id === state.player.vehicleId);
  return helicopterAltitude(car) + (car ? 1.45 : state.foot.cover?.low ? playerTargetHeight(state) : 1.1);
}
export function helicopterCanSee(state: GameState, car: VehicleState, world: WorldDefinition): boolean {
  if (car.health <= 0 || car.driver !== 'police' || !car.flight || car.flight.retiring
    || state.safehouse.inside || state.venue || state.recoveryTimer > 0) return false;
  const target = targetPosition(state);
  const fromY = car.flight.altitude + 1.2, toY = targetHeight(state);
  return Math.hypot(distance(car, target), fromY - toY) < 138 && helicopterLineOfSight(car, fromY, target, toY, world)
    && (!state.foot.cover?.low || clearCoverSight(state, car, target, world, fromY, toY));
}

function newAircraft(id: string, modelId: string, position: Vec2, heading: number, police = false): VehicleState {
  const model = vehicleDefinition(modelId)!;
  const car: VehicleState = {
    id, kind: model.kind, modelId, role: police ? 'police' : 'parked', name: model.name,
    x: position.x, z: position.z, heading, previous: { x: position.x, z: position.z, heading },
    vx: 0, vz: 0, speed: 0, health: 100, color: model.spec.color, steering: 0, wheelSpin: 0,
    brakeLight: false, siren: police, driver: police ? 'police' : null,
    route: [], routeIndex: 0, aiTimer: 0, stuckTimer: 0, reverseTimer: 0, damageCooldown: 0, wreckTimer: 0,
  };
  ensureHelicopter(car);
  return car;
}

export function spawnHelipadAircraft(state: GameState, world: WorldDefinition): void {
  for (const pad of HELIPADS) {
    if (pad.x < world.bounds.minX || pad.x > world.bounds.maxX || pad.z < world.bounds.minZ || pad.z > world.bounds.maxZ) continue;
    const id = `helicopter-${pad.id}`;
    if (state.vehicles.some(car => car.id === id)) continue;
    const car = newAircraft(id, pad.modelId, pad, pad.heading);
    car.color = pad.site === 'hospital' ? 0xe7e3d4 : 0x315c64;
    car.name = pad.site === 'hospital' ? 'Kestrel · Vesper Air Transfer' : 'Kestrel · Breakwater Charter';
    state.vehicles.push(car);
  }
}

function surfaceHeights(car: VehicleState, world: WorldDefinition, fromAltitude: number): { support: number; surface: number } {
  let support = 0, surface = 0;
  for (const block of nearbyObstacles(world, car)) {
    if (block.height > fromAltitude + .05) continue;
    surface = Math.max(surface, block.height);
    // Only roofs broad enough for the skids support a landing. Poles and fences cannot.
    if (block.height < 3 || block.width < 7 || block.depth < 7) continue;
    if (Math.abs(car.x - block.x) <= block.width / 2 - 2.5 && Math.abs(car.z - block.z) <= block.depth / 2 - 2.5)
      support = Math.max(support, block.height);
  }
  return { support, surface };
}

/**
 * Arcade flight with a physical spine.
 * - Cyclic (W/S) commands an attitude. The airframe springs toward it, and forward
 *   acceleration comes from the pitch it actually holds, so the visible tilt is the thrust.
 * - At speed the tail fin and rotor carve: sideslip becomes airspeed instead of a sideways
 *   slide, and the airframe banks with airspeed times turn rate.
 * - In a hover the pedals (A/D) turn in place. With the cyclic released, the aircraft trims
 *   level and holds its position over the ground. Shift flares and brakes into a steady hover.
 * - Collective (Space/C) has inertia, holds altitude when released, and cushions the last
 *   metres above any landing surface.
 */
export function stepHelicopter(state: GameState, car: VehicleState, input: GameInput, dt: number,
  world: WorldDefinition, hooks: HelicopterHooks): void {
  const h = ensureHelicopter(car), spec = resolveVehicleModel(car).spec;
  stepVehicleWear(car, dt, { throttle: input.throttle, brake: 0, handbrake: false, offroad: false, lateralSpeed: 0 });
  const condition = vehicleDamageHandling(car, state.time);
  car.previous = { x: car.x, z: car.z, heading: car.heading };
  h.previousAltitude = h.altitude;
  car.damageCooldown = Math.max(0, car.damageCooldown - dt);
  let pitchRate = h.pitchRate ?? 0, rollRate = h.rollRate ?? 0, yawRate = h.yawRate ?? 0, lateral = h.lateral ?? 0;
  let squash = h.squash ?? 0, squashRate = h.squashRate ?? 0;
  const running = !!car.driver && car.health > 0 && !car.damage?.exploded;
  h.rotor = damp(h.rotor, running ? 1 : 0, running ? 1.45 : .7, dt);
  if (h.rotor < .001) h.rotor = 0;
  const ready = running && h.rotor > .75;
  // Climb authority builds over the last few percent of spool-up, so the first lift is gentle.
  const authority = ready ? .35 + .65 * smoothstep(.75, .93, h.rotor) : 0;
  const collective = ready ? clamp(input.lift ?? 0, -1, 1) : 0;
  const cyclic = ready ? clamp(input.throttle, -1, 1) : 0;
  const pedal = ready ? clamp(input.steer, -1, 1) : 0;
  const stabilize = ready && !!input.handbrake && !h.grounded;
  const falling = !ready && !h.grounded;
  const seed = airframeSeed(car.id), wounded = running && car.health < 40 ? 1 - car.health / 40 : 0;

  // Collective: vertical speed eases toward the commanded rate and settles into altitude hold.
  const wasGrounded = h.grounded, oldVerticalSpeed = h.verticalSpeed;
  h.supportHeight = surfaceHeights(car, world, h.altitude).support;
  const clearance = h.altitude - h.supportHeight;
  let desiredVertical = collective >= 0 ? collective * CLIMB_RATE * condition.acceleration * authority : collective * DESCENT_RATE;
  // Ground cushion: descent slows over the last dozen metres to a firm, survivable touchdown.
  if (desiredVertical < 0 && clearance < 12 && running) desiredVertical = Math.max(desiredVertical, -(1.9 + clearance * .48));
  if (h.altitude > FLIGHT_CEILING - 8 && desiredVertical > 0) desiredVertical *= clamp((FLIGHT_CEILING - h.altitude) / 8, 0, 1);
  if (ready) h.verticalSpeed = damp(h.verticalSpeed, desiredVertical, collective !== 0 ? 2.9 : 4.4, dt);
  // A spinning-down rotor still cushions a powerless descent a little.
  else if (!h.grounded) h.verticalSpeed = Math.max(-(19 - h.rotor * 8), h.verticalSpeed - 9.5 * (1 - h.rotor * .45) * dt);
  else h.verticalSpeed = 0;
  h.altitude = clamp(h.altitude + h.verticalSpeed * dt, 0, FLIGHT_CEILING);
  h.grounded = h.altitude <= h.supportHeight + .015 && h.verticalSpeed <= 0;
  if (h.grounded) {
    const impact = Math.max(-oldVerticalSpeed, -h.verticalSpeed);
    h.altitude = h.supportHeight; h.verticalSpeed = 0;
    if (!wasGrounded) squashRate -= Math.min(impact, 9) * .9;
    if (impact > 4.8) hooks.collision(car, impact * 2.6, -car.vx, -car.vz);
    if (car.health <= 0 && h.previousAltitude > h.altitude + .02) hooks.crash(car);
    else if (h.previousAltitude > h.altitude + .02 && impact > 1.4)
      hooks.emit('vehicle', 'helicopter_landed', { ref: car.id, x: car.x, z: car.z, y: h.altitude, value: impact });
  }
  // The skid gear is a lightly damped spring: a touchdown settles with a short, readable bounce.
  squashRate += (-196 * squash - 11 * squashRate) * dt;
  squash = clamp(squash + squashRate * dt, -.3, .08);

  // Pedals: yaw rate has inertia. Turns are quick in a hover and widen with airspeed.
  const headingX = Math.sin(car.heading), headingZ = -Math.cos(car.heading);
  const forward0 = car.vx * headingX + car.vz * headingZ, side0 = car.vx * -headingZ + car.vz * headingX;
  car.steering = damp(car.steering, pedal, pedal === 0 ? 14 : 9, dt);
  const cruise = smoothstep(10, 42, forward0);
  let targetYaw = car.steering * spec.turnRate * (1.5 - .72 * cruise);
  if (h.grounded) targetYaw *= .4;
  // The tail fin weathervanes the nose into the relative wind once there is airflow over it.
  else if (forward0 > 0) targetYaw += Math.atan2(side0, Math.max(4, forward0)) * 1.1 * smoothstep(6, 20, forward0);
  if (falling && car.health <= 0) targetYaw = (yawRate >= 0 ? 1 : -1) * 2.7; // Tail rotor lost: the airframe spins.
  else if (wounded && !h.grounded) targetYaw += Math.sin(state.time * 1.9 + seed) * .32 * wounded;
  yawRate = damp(yawRate, targetYaw, h.grounded ? 9 : falling ? 1.2 : pedal !== 0 ? 6.5 : 7.5, dt);
  car.heading = angle(car.heading + yawRate * dt);

  // Body axes after the yaw. Rotating the nose under existing momentum is what creates sideslip.
  const fx = Math.sin(car.heading), fz = -Math.cos(car.heading), rx = -fz, rz = fx;
  let forward = car.vx * fx + car.vz * fz, side = car.vx * rx + car.vz * rz;
  const speed = Math.hypot(forward, side);
  const thrust = spec.acceleration * condition.acceleration * (.55 + Math.min(1, car.health / 65) * .45);
  // A flare loads the disc harder than a dive: braking is stronger than acceleration.
  const flareThrust = thrust * 1.15, topSpeed = spec.topSpeed * condition.topSpeed;
  const airborne = ready && !h.grounded;
  const command = (acceleration: number) => acceleration / (acceleration >= 0 ? thrust : flareThrust);

  // Cyclic: command an attitude (+1 is full nose-down, -1 a full flare).
  let pitchCommand = 0, sideWant = 0;
  if (airborne) {
    if (stabilize) {
      pitchCommand = command(-forward * HOVER_BRAKE);
      sideWant = -side * HOVER_BRAKE;
    } else {
      if (cyclic > 0) pitchCommand = cyclic;
      // Aft cyclic flares against forward speed, then backs up to the reverse limit.
      else if (cyclic < 0) pitchCommand = cyclic * (forward > 0 ? 1 : clamp((forward + REVERSE_LIMIT) / 5, 0, 1));
      // Released cyclic trims level: a gentle coast at speed, a position hold near a hover.
      else pitchCommand = command(-forward * (.11 + .79 * (1 - smoothstep(5, 16, speed))));
      sideWant = -side * 1.1 * (1 - smoothstep(6, 18, speed));
    }
  }
  pitchCommand = clamp(pitchCommand, -1, 1);
  lateral = damp(lateral, airborne ? clamp(sideWant, -thrust * .8, thrust * .8) : 0, 6, dt);
  let targetPitch = 0, targetRoll = 0;
  if (airborne) {
    targetPitch = pitchCommand >= 0 ? pitchCommand * HELICOPTER_MAX_PITCH : pitchCommand * HELICOPTER_MAX_FLARE;
    // Coordinated bank follows airspeed times turn rate; lateral corrections lean the disc too.
    targetRoll = clamp(Math.max(0, forward) * yawRate / 38, -1, 1) * HELICOPTER_MAX_BANK
      + lateral / thrust * HELICOPTER_MAX_BANK * .8 + yawRate * .035 * (1 - cruise);
    targetRoll = clamp(targetRoll, -HELICOPTER_MAX_BANK * 1.1, HELICOPTER_MAX_BANK * 1.1);
    if (wounded) {
      targetPitch += Math.sin(state.time * 2.3 + seed) * .05 * wounded;
      targetRoll += Math.sin(state.time * 3.1 + seed * 1.7) * .08 * wounded;
    }
  } else if (falling) {
    targetPitch = .16 + Math.sin(state.time * 2.1 + seed) * .1;
    targetRoll = Math.sin(state.time * 1.4 + seed) * .34;
  }
  // Attitude is a slightly underdamped spring: weight and a settle, without wobble.
  const frequency = h.grounded ? 12 : ATTITUDE_FREQUENCY, dampingRatio = h.grounded ? 1 : ATTITUDE_DAMPING;
  pitchRate += (frequency * frequency * (targetPitch - h.pitch) - 2 * dampingRatio * frequency * pitchRate) * dt;
  rollRate += (frequency * frequency * (targetRoll - h.roll) - 2 * dampingRatio * frequency * rollRate) * dt;
  h.pitch = clamp(h.pitch + pitchRate * dt, -.6, .6);
  h.roll = clamp(h.roll + rollRate * dt, -.7, .7);

  const tilt = clamp(h.pitch >= 0 ? h.pitch / HELICOPTER_MAX_PITCH : h.pitch / HELICOPTER_MAX_FLARE, -1.15, 1.15);
  if (airborne) {
    // Near top speed the rotor runs out of thrust margin.
    const margin = Math.max(0, 1 - .65 * (Math.max(0, forward) / topSpeed) ** 2);
    forward += (tilt >= 0 ? thrust * tilt * margin : flareThrust * tilt) * dt;
    side += lateral * dt;
  }
  if (h.grounded) {
    const friction = Math.exp(-8 * dt); forward *= friction; side *= friction;
  } else {
    // Parasite drag rises with airspeed.
    forward *= Math.exp(-(.06 + .000625 * Math.abs(forward)) * dt);
    // The fuselage side is draggy, and at speed the tail and rotor carve:
    // sideslip is converted into airspeed instead of scrubbing the aircraft sideways.
    const carve = ready ? smoothstep(4, 18, forward) : 0;
    const settled = side * Math.exp(-(.55 + carve * 3.6) * dt);
    if (carve > 0) forward = Math.sqrt(forward * forward + (side * side - settled * settled) * .85 * carve);
    side = settled;
  }
  car.vx = fx * forward + rx * side; car.vz = fz * forward + rz * side;
  const cap = spec.topSpeed * 1.08, total = Math.hypot(car.vx, car.vz);
  if (total > cap) { car.vx *= cap / total; car.vz *= cap / total; }
  car.x += car.vx * dt; car.z += car.vz * dt;
  const beforeX = car.vx, beforeZ = car.vz;
  resolveHelicopterWorld(car, world, hooks);
  // A strike jolts the airframe away from whatever it hit.
  const joltX = car.vx - beforeX, joltZ = car.vz - beforeZ;
  if (joltX || joltZ) {
    pitchRate = clamp(pitchRate + (joltX * fx + joltZ * fz) * .07, -1.6, 1.6);
    rollRate = clamp(rollRate + (joltX * rx + joltZ * rz) * .07, -1.6, 1.6);
  }

  // Rotor power demand drives blade slap, turbine pitch and rotor wash.
  const demand = airborne ? clamp(.4 + collective * .3 + Math.max(0, h.verticalSpeed) / CLIMB_RATE * .1
    + Math.abs(tilt) * .18 + Math.max(0, -tilt) * .14 + Math.abs(h.roll) / HELICOPTER_MAX_BANK * .16 + speed / topSpeed * .1, 0, 1)
    : ready ? .2 : running ? .1 : 0;
  h.load = damp(h.load ?? 0, demand, 3.5, dt);
  h.pitchRate = pitchRate; h.rollRate = rollRate; h.yawRate = yawRate; h.lateral = lateral;
  h.squash = squash; h.squashRate = squashRate;
  h.stabilizing = stabilize && speed > .6;
  car.speed = Math.hypot(car.vx, car.vz); car.brakeLight = false;
}

/** Reapply world constraints after vehicle separation without advancing flight twice. */
export function resolveHelicopterWorld(car: VehicleState, world: WorldDefinition, hooks: HelicopterHooks): boolean {
  const h = ensureHelicopter(car), spec = resolveVehicleModel(car).spec;
  const originalX = car.x, originalZ = car.z;
  const edge = HELICOPTER_ROTOR_RADIUS + ROTOR_FORWARD_OFFSET + .2, beforeX = car.x, beforeZ = car.z;
  car.x = clamp(car.x, world.bounds.minX + edge, world.bounds.maxX - edge);
  car.z = clamp(car.z, world.bounds.minZ + edge, world.bounds.maxZ - edge);
  if (beforeX !== car.x) car.vx = 0;
  if (beforeZ !== car.z) car.vz = 0;
  for (let pass = 0; pass < 3; pass++) {
    const passX = car.x, passZ = car.z;
    for (const block of nearbyObstacles(world, car, car, 8)) {
      // The road world's one-metre water barriers are surfaces, not walls in the sky.
      if (block.id.startsWith('tidal-channel-') || block.id.startsWith('deep-pool-')) {
        if (h.altitude <= .45 && Math.abs(car.x - block.x) < block.width / 2 && Math.abs(car.z - block.z) < block.depth / 2 && !car.damage?.exploded) {
          hooks.emit('vehicle', 'helicopter_ditched', { ref: car.id, x: car.x, z: car.z, text: 'Aircraft ditched in the water. Returning to your last safe checkpoint.' });
          hooks.crash(car);
        }
        continue;
      }
      if (block.height <= h.altitude + .05) continue;
      const hull = rectangleContact({ x: car.x, z: car.z, width: spec.width, length: spec.length, heading: car.heading },
        { x: block.x, z: block.z, width: block.width, length: block.depth, heading: 0 });
      if (hull) {
        car.x += hull.nx * (hull.depth + .001); car.z += hull.nz * (hull.depth + .001);
        const closing = Math.max(0, -(car.vx * hull.nx + car.vz * hull.nz));
        hooks.collision(car, closing + (h.rotor > .65 ? 3.8 : 0), hull.nx, hull.nz);
        car.vx += hull.nx * closing * 1.1; car.vz += hull.nz * closing * 1.1;
      }
      if (block.height <= h.altitude + HELICOPTER_ROTOR_HEIGHT || h.rotor <= .3) continue;
      const radius = HELICOPTER_ROTOR_RADIUS;
      const rotorX = car.x + Math.sin(car.heading) * ROTOR_FORWARD_OFFSET, rotorZ = car.z - Math.cos(car.heading) * ROTOR_FORWARD_OFFSET;
      const nearestX = clamp(rotorX, block.x - block.width / 2, block.x + block.width / 2);
      const nearestZ = clamp(rotorZ, block.z - block.depth / 2, block.z + block.depth / 2);
      let dx = rotorX - nearestX, dz = rotorZ - nearestZ, length = Math.hypot(dx, dz);
      if (length >= radius) continue;
      if (length < 1e-6) {
        const sides = [{ d: rotorX - (block.x - block.width / 2), x: -1, z: 0 },
          { d: block.x + block.width / 2 - rotorX, x: 1, z: 0 },
          { d: rotorZ - (block.z - block.depth / 2), x: 0, z: -1 },
          { d: block.z + block.depth / 2 - rotorZ, x: 0, z: 1 }].sort((a, b) => a.d - b.d);
        dx = sides[0].x; dz = sides[0].z; length = 1;
        car.x += dx * (sides[0].d + radius); car.z += dz * (sides[0].d + radius);
      } else { car.x += dx / length * (radius - length); car.z += dz / length * (radius - length); }
      const nx = dx / length, nz = dz / length, closing = Math.max(0, -(car.vx * nx + car.vz * nz));
      hooks.collision(car, closing + (h.rotor > .65 ? 3.8 : 0), nx, nz);
      car.vx += nx * closing * 1.1; car.vz += nz * closing * 1.1;
    }
    car.x = clamp(car.x, world.bounds.minX + edge, world.bounds.maxX - edge);
    car.z = clamp(car.z, world.bounds.minZ + edge, world.bounds.maxZ - edge);
    if (Math.abs(car.x - passX) + Math.abs(car.z - passZ) < 1e-6) break;
  }
  // Walking off a roof cannot leave a parked aircraft suspended in mid-air.
  const surface = surfaceHeights(car, world, Math.max(h.altitude, h.previousAltitude));
  if (h.grounded && surface.support < h.supportHeight - .1) h.grounded = false;
  h.supportHeight = surface.support;
  h.clearance = Math.max(0, h.altitude - surface.surface);
  return Math.abs(car.x - originalX) + Math.abs(car.z - originalZ) > 1e-6;
}

/** The physical searchlight and air crew scan the same assigned sector. */
export function helicopterSearchFocus(state: GameState, car: VehicleState): Vec2 {
  const order = policeHuntOrder(state, car.id);
  if (!order) return state.wanted.lastKnown;
  return order.action === 'scan' ? order.lookAt ?? order.target : order.target;
}

function airInput(state: GameState, car: VehicleState, dt: number, world: WorldDefinition): GameInput {
  const h = ensureHelicopter(car);
  // Raw aerial visibility is also used by fresh crime witnesses. Following a
  // vehicle additionally requires the current dispatch identification.
  const seen = policeIdentifies(state, car.id) && helicopterCanSee(state, car, world);
  const order = policeHuntOrder(state, car.id);
  const tracking = seen && (!order || order.direct);
  const retreat = h.retiring || state.wanted.phase === 'clear' || state.wanted.phase === 'cooldown';
  h.retiring = retreat;
  h.orbit += dt * .19;
  const reported = policeHuntEvidence(state)?.at ?? state.wanted.lastKnown;
  const known = retreat ? reported : tracking ? targetPosition(state) : order?.target ?? reported;
  // Depart toward the far side of the map so a player beside an edge cannot
  // pin retired units at a fixed exit and consume the next pursuit's budget.
  const target = retreat ? {
    x: known.x < (world.bounds.minX + world.bounds.maxX) / 2 ? world.bounds.maxX - 12 : world.bounds.minX + 12,
    z: known.z < (world.bounds.minZ + world.bounds.maxZ) / 2 ? world.bounds.maxZ - 12 : world.bounds.minZ + 12,
  }
    : { x: known.x + Math.sin(h.orbit) * 39, z: known.z + Math.cos(h.orbit) * 39 };
  const range = distance(car, target), desiredHeading = Math.atan2(target.x - car.x, car.z - target.z);
  const difference = angle(desiredHeading - car.heading);
  // Look ahead at the actual terrain/roofs; street navigation is deliberately bypassed.
  let desiredHeight = retreat ? 75 : tracking ? Math.max(32, targetHeight(state) + 17) : 40;
  const end = { x: car.x + car.vx * 5, z: car.z + car.vz * 5 };
  for (const block of nearbyObstacles(world, car, end, 8)) if (segmentBox(car, end, block, 8)) desiredHeight = Math.max(desiredHeight, block.height + 12);
  desiredHeight = Math.min(FLIGHT_CEILING - 5, desiredHeight);
  const headingFactor = clamp(1 - Math.abs(difference) / 1.6, 0, 1);
  const climbingClear = h.altitude >= desiredHeight - 10;
  const desiredSpeed = Math.min(climbingClear ? 39 : 7, retreat ? 39 : order?.speed ?? 39, range * .85) * headingFactor;
  const forward = car.vx * Math.sin(car.heading) - car.vz * Math.cos(car.heading);
  // Proportional cyclic: an on/off throttle makes an attitude-driven airframe pump its nose.
  return { throttle: clamp((desiredSpeed - forward) * .14, -.8, .9), steer: clamp(difference * 1.7, -1, 1),
    lift: clamp((desiredHeight - h.altitude) * .2, -1, 1), brake: 0,
    // Close in, the proportional cyclic already eases onto the orbit point; a binary
    // hover brake there made the airframe rock between flare and dive.
    handbrake: Math.abs(difference) > 1.2,
    moveX: 0, moveZ: 0, sprint: false, interact: false };
}

interface AirShotContact {
  time: number;
  kind: 'none' | 'concrete' | 'metal' | 'flesh' | 'bystander';
  vehicle?: VehicleState;
  actor?: NpcState;
}

function segmentPerson(from: Vec2, fromY: number, to: Vec2, toY: number, person: Vec2, radius: number, top = 1.9): [number, number] | null {
  const dx = to.x - from.x, dz = to.z - from.z, ox = from.x - person.x, oz = from.z - person.z;
  const a = dx * dx + dz * dz, c = ox * ox + oz * oz - radius * radius;
  if (a < 1e-8) return c <= 0 ? clipHeight([0, 1], fromY, toY, 0, top) : null;
  const b = 2 * (ox * dx + oz * dz), discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return null;
  const root = Math.sqrt(discriminant), enter = Math.max(0, (-b - root) / (2 * a)), leave = Math.min(1, (-b + root) / (2 * a));
  return enter <= leave ? clipHeight([enter, leave], fromY, toY, 0, top) : null;
}

/** The rendered tracer and damage use the same first solid three-dimensional contact. */
function traceAirShot(state: GameState, shooter: VehicleState, from: Vec2, fromY: number, to: Vec2, toY: number, world: WorldDefinition): AirShotContact {
  let hit: AirShotContact = { time: 1, kind: 'none' };
  const accept = (interval: [number, number] | null, kind: AirShotContact['kind'], vehicle?: VehicleState, actor?: NpcState) => {
    if (interval && (interval[0] < hit.time - 1e-7 || hit.kind === 'none' && interval[0] <= hit.time))
      hit = { time: interval[0], kind, vehicle, actor };
  };
  for (const block of nearbyObstacles(world, from, to))
    accept(clipHeight(segmentBox(from, to, block), fromY, toY, 0, block.height), 'concrete');
  for (const other of state.vehicles) {
    if (other === shooter) continue;
    const model = resolveVehicleModel(other), { width, length } = model.spec, radius = Math.hypot(width, length) / 2;
    if (other.x < Math.min(from.x, to.x) - radius || other.x > Math.max(from.x, to.x) + radius
      || other.z < Math.min(from.z, to.z) - radius || other.z > Math.max(from.z, to.z) + radius) continue;
    const c = Math.cos(other.heading), n = Math.sin(other.heading);
    const local = (p: Vec2) => ({ x: (p.x - other.x) * c + (p.z - other.z) * n, z: -(p.x - other.x) * n + (p.z - other.z) * c });
    const bottom = helicopterAltitude(other);
    accept(clipHeight(segmentBox(local(from), local(to), { id: other.id, x: 0, z: 0, width, depth: length, height: model.visual.height }),
      fromY, toY, bottom, bottom + model.visual.height), other.driver === 'police' ? 'bystander' : 'metal', other);
  }
  if (!state.player.vehicleId) accept(segmentPerson(from, fromY, to, toY, state.player, .65,
    state.foot.cover?.low ? 1.38 + state.foot.cover.exposure * .52 : 1.9), 'flesh');
  // Uninvolved people cancel a discharge. The companion is a physical target,
  // subject to the same first-contact and height clipping as the player.
  for (const person of state.crowd) if (person.health > 0)
    accept(segmentPerson(from, fromY, to, toY, person, .53), 'bystander');
  const companion = partnerActor(state);
  for (const person of state.peds) if (person.health > 0 && !['riding', 'safe', 'downed'].includes(person.mode))
    accept(segmentPerson(from, fromY, to, toY, person, .53), person === companion ? 'flesh' : 'bystander', undefined,
      person === companion ? person : undefined);
  return hit;
}

/** Police bursts are aimed at a remembered position, with a visible acquisition delay. */
function fireAirSupport(state: GameState, car: VehicleState, dt: number, world: WorldDefinition, hooks: HelicopterHooks): void {
  const h = ensureHelicopter(car), target = targetPosition(state);
  const seen = policeIdentifies(state, car.id) && helicopterCanSee(state, car, world);
  h.sightTimer = seen ? Math.min(5, h.sightTimer + dt) : 0;
  h.fireTimer = Math.max(0, h.fireTimer - dt); h.burstTimer = Math.max(0, h.burstTimer - dt);
  if (!seen || h.retiring || state.wanted.phase !== 'pursuit' || state.wanted.tier < 3 || !state.wanted.firedOnPeople
    || Math.hypot(distance(car, target), h.altitude + .97 - targetHeight(state)) > 105 || h.sightTimer < 1.7) {
    h.burstRemaining = 0; return;
  }
  if (!h.burstRemaining && h.fireTimer <= 0) {
    h.burstRemaining = state.wanted.tier >= 5 ? 6 : 4; h.burstTimer = .85;
    h.fireTimer = state.wanted.tier >= 5 ? 4.5 : 6;
    // Freeze the aim for the whole burst. A moving player can outrun it.
    car.route = [{ x: target.x, z: target.z }];
    h.aimAltitude = targetHeight(state);
    hooks.emit('pursuit', 'helicopter_lock', { ref: car.id, x: car.x, z: car.z, y: h.altitude,
      text: 'AIR SUPPORT — incoming burst. Keep moving or break the searchlight.' });
  }
  if (!h.burstRemaining || h.burstTimer > 0) return;
  h.burstRemaining--; h.burstTimer = .16;
  const aim = car.route[0] ?? target, spread = state.wanted.tier >= 5 ? 1.7 : 2.5;
  let shotSeed = (2166136261 ^ state.tick) >>> 0;
  for (let i = 0; i < car.id.length; i++) shotSeed = Math.imul(shotSeed ^ car.id.charCodeAt(i), 16777619);
  // Independent axis hashes cover the center of the spread without consuming city RNG.
  const jitter = (salt: number) => {
    let hash = shotSeed ^ Math.imul(salt, 0x9e3779b9);
    hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
    hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b);
    hash ^= hash >>> 16;
    return ((hash >>> 0) / 0x100000000 * 2 - 1) * spread;
  };
  const to = { x: aim.x + jitter(17), z: aim.z + jitter(41) };
  const fromY = h.altitude + .97, aimY = h.aimAltitude ?? targetHeight(state), side = h.burstRemaining % 2 ? 1.34 : -1.34;
  const from = { x: car.x + Math.sin(car.heading) * 2.8 + Math.cos(car.heading) * side,
    z: car.z - Math.cos(car.heading) * 2.8 + Math.sin(car.heading) * side };
  const contact = traceAirShot(state, car, from, fromY, to, aimY, world);
  if (contact.kind === 'bystander') return;
  const end = { x: from.x + (to.x - from.x) * contact.time, z: from.z + (to.z - from.z) * contact.time };
  const toY = fromY + (aimY - fromY) * contact.time;
  const targetCar = contact.vehicle, hit = contact.kind === 'flesh' || !!targetCar;
  const dx = end.x - from.x, dz = end.z - from.z, length = Math.hypot(dx, dz) || 1;
  hooks.emit('combat', 'helicopter_shot', { ref: car.id, x: car.x, z: car.z, y: fromY,
    shot: { weapon: 'carbine', instigatorId: car.id, originX: from.x, originZ: from.z,
      fromX: from.x, fromZ: from.z, fromY, toX: end.x, toZ: end.z, toY,
      hitKind: contact.kind } });
  if (contact.actor) {
    damageNpc(state, contact.actor, 7, 'firearm', dx / length, dz / length, .22, hooks.emit, world, car.id);
    return;
  }
  if (hit && (targetCar?.health ?? state.player.health) > 0) {
    const before = targetCar?.health ?? state.player.health;
    if (targetCar) hooks.hitVehicle(targetCar, state.wanted.tier >= 5 ? 6 : 4.5, dx / length, dz / length);
    else hooks.hitPlayer(7);
    const after = targetCar?.health ?? state.player.health;
    hooks.emit('combat', 'damage_impact', { x: end.x, z: end.z, y: toY, impact: {
      source: 'firearm', targetId: targetCar?.id ?? 'player', targetKind: targetCar ? 'vehicle' : 'player', instigatorId: car.id,
      directionX: dx / length, directionZ: dz / length, damage: before - after, fatal: before > 0 && after <= 0, strength: .22 } });
  }
}

const airDispatch = new WeakMap<GameState, { next: number; eligibleSince?: number; wanted: GameState['wanted'] }>();
function aircraftInView(car: VehicleState, view: ViewBounds | undefined): boolean {
  // The north-up tilted camera projects elevated aircraft north of their
  // pavement position. Include that height before removing or replacing one.
  return !!view && car.x >= view.minX - 20 && car.x <= view.maxX + 20
    && car.z >= view.minZ - 20 && car.z <= view.maxZ + helicopterAltitude(car) + 20;
}
/** Two aircraft maximum. Arrival is outside the camera, loss of contact sends them home. */
export function stepAirSupport(state: GameState, dt: number, world: WorldDefinition, hooks: HelicopterHooks, view?: ViewBounds, maxVehicles = Infinity): void {
  let dispatch = airDispatch.get(state);
  if (!dispatch || dispatch.wanted !== state.wanted) {
    dispatch = { next: state.time + AIR_RESPONSE_DELAY, wanted: state.wanted }; airDispatch.set(state, dispatch);
  }
  const player = targetPosition(state), wanted = state.wanted;
  const aircraft = state.vehicles.filter(car => isHelicopter(car) && car.role === 'police' && car.driver === 'police' && car.health > 0);
  const desired = wanted.tier >= 5 ? 2 : wanted.tier >= 3 ? 1 : 0;
  // Air support needs a sustained active callout. Escalating an old low-level
  // incident cannot skip the inbound delay, and lost contact sends no backup.
  const canDispatch = desired > 0 && (wanted.phase === 'alert' || wanted.phase === 'pursuit') && (wanted.dispatchIn ?? 0) <= 0;
  if (!canDispatch) dispatch.eligibleSince = undefined;
  else if (dispatch.eligibleSince === undefined) {
    dispatch.eligibleSince = state.time;
    dispatch.next = Math.max(dispatch.next, state.time + AIR_RESPONSE_DELAY);
  }
  const assigned = aircraft.filter(car => !car.flight?.retiring)
    .sort((a, b) => distance(a, wanted.lastKnown) - distance(b, wanted.lastKnown));
  for (const car of assigned.slice(desired)) { ensureHelicopter(car).retiring = true; car.siren = false; }
  const airframes = state.vehicles.filter(car => car.id.startsWith('air-support-')).length;
  if (aircraft.length < 2 && airframes < 6 && state.vehicles.length < maxVehicles
    && canDispatch && desired > aircraft.filter(car => !car.flight?.retiring).length && state.time >= dispatch.next) {
    const candidates: Vec2[] = [];
    for (let i = 0; i < 16; i++) {
      const bearing = i * Math.PI / 8;
      candidates.push({ x: clamp(wanted.lastKnown.x + Math.sin(bearing) * 225, world.bounds.minX + 12, world.bounds.maxX - 12),
        z: clamp(wanted.lastKnown.z + Math.cos(bearing) * 225, world.bounds.minZ + 12, world.bounds.maxZ - 12) });
    }
    const spawn = candidates.find(p => distance(p, player) > 145 && distance(p, wanted.lastKnown) > 145
      && (!view || p.x < view.minX - 20 || p.x > view.maxX + 20 || p.z < view.minZ - 20 || p.z > view.maxZ + FLIGHT_CEILING + 20)
      && aircraft.every(car => distance(car, p) > 25));
    if (spawn) {
      const car = newAircraft(`air-support-${state.tick}`, 'kestrel-police', spawn, Math.atan2(wanted.lastKnown.x - spawn.x, spawn.z - wanted.lastKnown.z), true);
      const h = ensureHelicopter(car); h.altitude = h.previousAltitude = 62; h.rotor = 1; h.grounded = false;
      for (const block of nearbyObstacles(world, spawn, spawn, 8)) if (Math.abs(spawn.x - block.x) < block.width / 2 + 8 && Math.abs(spawn.z - block.z) < block.depth / 2 + 8)
        h.altitude = h.previousAltitude = Math.min(FLIGHT_CEILING, Math.max(h.altitude, block.height + 12));
      h.orbit = aircraft.length ? Math.PI : 0;
      state.vehicles.push(car); aircraft.push(car); dispatch.next = state.time + AIR_BACKUP_INTERVAL;
      hooks.emit('pursuit', 'helicopter_dispatched', { text: 'Vesper Air Support is inbound. Use tall buildings to break their line of sight.', ref: car.id });
    } else dispatch.next = state.time + 2;
  }
  for (const car of aircraft) {
    const controls = airInput(state, car, dt, world);
    stepHelicopter(state, car, controls, dt, world, hooks);
    fireAirSupport(state, car, dt, world, hooks);
    const order = policeHuntOrder(state, car.id), h = car.flight!;
    if (order && !h.retiring) {
      const focus = helicopterSearchFocus(state, car);
      const arrived = distance(car, order.target) <= 58 && h.rotor > .45
        && helicopterLineOfSight(car, h.altitude + 1.2, focus, 1.1, world);
      const tracking = policeIdentifies(state, car.id) && helicopterCanSee(state, car, world);
      const scanning = !tracking && arrived;
      // Looking across a sector must not move its physical navigation anchor.
      reportPoliceHuntProgress(state, car.id, { at: car, dt, arrived, scanning, target: order.target });
    }
  }
  state.vehicles = state.vehicles.filter(car => {
    if (!car.flight || car.id === state.player.vehicleId) return true;
    const visible = aircraftInView(car, view), separation = distance(car, player);
    if (car.flight.retiring && separation >= 175 && !visible) return false;
    if (car.id.startsWith('air-support-') && car.health <= 0) {
      car.wreckTimer += dt;
      if (car.wreckTimer >= 75 && separation >= 150 && !visible) return false;
    }
    return true;
  });
  // Destroyed pad aircraft can be replaced only out of sight and away from the player.
  for (const pad of HELIPADS) {
    const car = state.vehicles.find(v => v.id === `helicopter-${pad.id}`);
    if (!car || car.health > 0 || car.id === state.player.vehicleId
      || Object.values(state.protagonists.poses).some(pose => pose.vehicleId === car.id)
      || state.peds.some(ped => ped.vehicleId === car.id)) continue;
    car.wreckTimer += dt;
    if (car.wreckTimer < 90 || distance(car, player) < 150 || distance(pad, player) < 150 || aircraftInView(car, view)
      || view && (pad.x >= view.minX - 20 && pad.x <= view.maxX + 20 && pad.z >= view.minZ - 20 && pad.z <= view.maxZ + 20)) continue;
    if (state.vehicles.some(other => other !== car && helicopterAltitude(other) < 5 && distance(other, pad) < 12)) continue;
    const replacement = newAircraft(car.id, pad.modelId, pad, pad.heading);
    replacement.color = pad.site === 'hospital' ? 0xe7e3d4 : 0x315c64;
    replacement.name = pad.site === 'hospital' ? 'Kestrel · Vesper Air Transfer' : 'Kestrel · Breakwater Charter';
    Object.assign(car, replacement, { damage: undefined, traffic: undefined });
  }
}
