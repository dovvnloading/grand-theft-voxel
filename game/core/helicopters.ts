import { clearCoverSight, playerTargetHeight } from './cover';
import { HELIPADS } from '../helicopter-content';
import { resolveVehicleModel, vehicleDefinition } from '../vehicle-catalog';
import { rectangleContact } from './vehicle-footprint';
import { worldCollisionIndex } from '../navigation';
import { stepVehicleWear, vehicleDamageHandling } from './vehicle-damage';
import { policeIdentifies } from './police-identification';
import type { Collider, GameEvent, GameInput, GameState, HelicopterState, Vec2, VehicleState, ViewBounds, WorldDefinition } from './types';

export const FLIGHT_CEILING = 112;
export const HELICOPTER_ROTOR_RADIUS = 5.1;
/** Rotor disc above world-zero skids, including the visual apron clearance. */
export const HELICOPTER_ROTOR_HEIGHT = 3.54;
const ROTOR_FORWARD_OFFSET = 1.47;
const AIR_RESPONSE_DELAY = 18;
const AIR_BACKUP_INTERVAL = 25;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = (v: number) => Math.atan2(Math.sin(v), Math.cos(v));
const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);

export function isHelicopter(car: Pick<VehicleState, 'kind' | 'modelId'> | undefined): boolean {
  return !!car && resolveVehicleModel(car).visual.body === 'helicopter';
}
export function helicopterAltitude(car: Pick<VehicleState, 'flight'> | undefined): number { return car?.flight?.altitude ?? 0; }
/** Height separation for legacy street-only physics, weapons and pedestrian contacts. */
export function isAirborne(car: Pick<VehicleState, 'flight'> | undefined): boolean { return helicopterAltitude(car) > 3; }
export function ensureHelicopter(car: VehicleState): HelicopterState {
  return car.flight ??= {
    altitude: 0, previousAltitude: 0, verticalSpeed: 0, rotor: 0, pitch: 0, roll: 0,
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

/** Collective holds altitude when released. Hover brake arrests drift; yaw works at a standstill. */
export function stepHelicopter(state: GameState, car: VehicleState, input: GameInput, dt: number,
  world: WorldDefinition, hooks: HelicopterHooks): void {
  const h = ensureHelicopter(car), spec = resolveVehicleModel(car).spec;
  stepVehicleWear(car, dt, { throttle: input.throttle, brake: 0, handbrake: false, offroad: false, lateralSpeed: 0 });
  const condition = vehicleDamageHandling(car, state.time);
  car.previous = { x: car.x, z: car.z, heading: car.heading };
  h.previousAltitude = h.altitude;
  car.damageCooldown = Math.max(0, car.damageCooldown - dt);
  const running = !!car.driver && car.health > 0 && !car.damage?.exploded;
  h.rotor = damp(h.rotor, running ? 1 : 0, running ? 1.45 : .7, dt);
  if (h.rotor < .001) h.rotor = 0;
  const ready = running && h.rotor > .75;
  const lift = ready ? clamp(input.lift ?? 0, -1, 1) : 0;
  const pitch = ready ? clamp(input.throttle, -1, 1) : 0;
  const yaw = ready ? clamp(input.steer, -1, 1) : 0;
  const oldVerticalSpeed = h.verticalSpeed;
  h.supportHeight = surfaceHeights(car, world, h.altitude).support;
  const clearance = h.altitude - h.supportHeight;
  let desiredVertical = lift * (lift >= 0 ? 9 : 7);
  if (desiredVertical > 0) desiredVertical *= condition.acceleration;
  if (lift < 0 && clearance < 8 && running) desiredVertical = Math.max(desiredVertical, -2.4 - clearance * .22);
  if (h.altitude > FLIGHT_CEILING - 8 && desiredVertical > 0) desiredVertical *= clamp((FLIGHT_CEILING - h.altitude) / 8, 0, 1);
  if (ready) h.verticalSpeed = damp(h.verticalSpeed, desiredVertical, 3.5, dt);
  else if (!h.grounded) h.verticalSpeed = Math.max(-19, h.verticalSpeed - 9.5 * dt);
  else h.verticalSpeed = 0;
  h.altitude = clamp(h.altitude + h.verticalSpeed * dt, 0, FLIGHT_CEILING);
  h.grounded = h.altitude <= h.supportHeight + .015 && h.verticalSpeed <= 0;
  if (h.grounded) {
    const impact = Math.max(-oldVerticalSpeed, -h.verticalSpeed);
    h.altitude = h.supportHeight; h.verticalSpeed = 0;
    if (impact > 4.8) hooks.collision(car, impact * 2.6, -car.vx, -car.vz);
    if (car.health <= 0 && h.previousAltitude > h.altitude + .02) hooks.crash(car);
    else if (h.previousAltitude > h.altitude + .02 && impact > 1.4)
      hooks.emit('vehicle', 'helicopter_landed', { ref: car.id, x: car.x, z: car.z, y: h.altitude, value: impact });
  }
  car.steering = damp(car.steering, yaw, 5, dt);
  car.heading = angle(car.heading + car.steering * spec.turnRate * dt * (h.grounded ? .45 : 1));
  const fx = Math.sin(car.heading), fz = -Math.cos(car.heading);
  const forwardSpeed = car.vx * fx + car.vz * fz;
  // Reverse input brakes existing momentum. It must not instantly replace the
  // aircraft's forward speed with the lower reverse-flight limit.
  const reverseLimited = pitch < 0 && forwardSpeed <= -spec.reverseSpeed;
  const thrust = !h.grounded && ready && !reverseLimited ? pitch * spec.acceleration * condition.acceleration * (.55 + Math.min(1, car.health / 65) * .45) : 0;
  car.vx += fx * thrust * dt; car.vz += fz * thrust * dt;
  const drag = h.grounded ? 8 : input.handbrake ? 3.6 : .26;
  car.vx *= Math.exp(-drag * dt); car.vz *= Math.exp(-drag * dt);
  const speed = Math.hypot(car.vx, car.vz), cap = spec.topSpeed;
  if (speed > cap) { car.vx *= cap / speed; car.vz *= cap / speed; }
  car.x += car.vx * dt; car.z += car.vz * dt;
  resolveHelicopterWorld(car, world, hooks);
  h.pitch = damp(h.pitch, h.grounded ? 0 : pitch * .18 + (input.handbrake ? -.035 : 0), 4.5, dt);
  h.roll = damp(h.roll, h.grounded ? 0 : -car.steering * clamp(Math.hypot(car.vx, car.vz) / 35, .15, 1) * .25, 4, dt);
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

function airInput(state: GameState, car: VehicleState, dt: number, world: WorldDefinition): GameInput {
  const h = ensureHelicopter(car), suspect = targetPosition(state);
  // Raw aerial visibility is also used by fresh crime witnesses. Following a
  // vehicle additionally requires the current dispatch identification.
  const seen = policeIdentifies(state, car.id) && helicopterCanSee(state, car, world);
  const retreat = h.retiring || state.wanted.phase === 'clear' || state.wanted.phase === 'cooldown';
  h.retiring = retreat;
  h.orbit += dt * .19;
  const known = seen ? suspect : state.wanted.lastKnown;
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
  let desiredHeight = retreat ? 75 : seen ? Math.max(32, targetHeight(state) + 17) : 40;
  const end = { x: car.x + car.vx * 5, z: car.z + car.vz * 5 };
  for (const block of nearbyObstacles(world, car, end, 8)) if (segmentBox(car, end, block, 8)) desiredHeight = Math.max(desiredHeight, block.height + 12);
  desiredHeight = Math.min(FLIGHT_CEILING - 5, desiredHeight);
  const headingFactor = clamp(1 - Math.abs(difference) / 1.6, 0, 1);
  const climbingClear = h.altitude >= desiredHeight - 10;
  const desiredSpeed = Math.min(climbingClear ? 39 : 7, range * .85) * headingFactor;
  const forward = car.vx * Math.sin(car.heading) - car.vz * Math.cos(car.heading);
  return { throttle: forward < desiredSpeed ? .9 * headingFactor : 0, steer: clamp(difference * 1.7, -1, 1),
    lift: clamp((desiredHeight - h.altitude) * .2, -1, 1), brake: 0,
    handbrake: range < 13 || Math.abs(difference) > 1.2 || forward > desiredSpeed + 4,
    moveX: 0, moveZ: 0, sprint: false, interact: false };
}

interface AirShotContact {
  time: number;
  kind: 'none' | 'concrete' | 'metal' | 'flesh' | 'bystander';
  vehicle?: VehicleState;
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
  const accept = (interval: [number, number] | null, kind: AirShotContact['kind'], vehicle?: VehicleState) => {
    if (interval && (interval[0] < hit.time - 1e-7 || hit.kind === 'none' && interval[0] <= hit.time))
      hit = { time: interval[0], kind, vehicle };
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
  // As with a foot officer, a crossing civilian or partner cancels the discharge.
  for (const person of state.crowd) if (person.health > 0)
    accept(segmentPerson(from, fromY, to, toY, person, .53), 'bystander');
  for (const person of state.peds) if (person.health > 0 && !['riding', 'safe', 'downed'].includes(person.mode))
    accept(segmentPerson(from, fromY, to, toY, person, .53), 'bystander');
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
    shot: { weapon: 'carbine', fromX: from.x, fromZ: from.z, fromY, toX: end.x, toZ: end.z, toY,
      hitKind: contact.kind } });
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
