import { MARINE_BOUNDS, MARINAS, supportsMarineWorld } from '../marine-world';
import { vehicleSpec } from '../vehicle-catalog';
import { isWatercraftModel, watercraftProfile } from '../watercraft-roster';
import { clearMarineSegment, marineDockAt, marineHullFits, marineWaterAt, nearestMarineWater, nearestMarina } from './marine-navigation';
import { distanceToVehicle, pointVehicleContact } from './vehicle-footprint';
import { stepVehicleWear, vehicleDamageHandling } from './vehicle-damage';
import { streetLineOfSight } from './street-senses';
import { sweptVehiclePedestrianContact } from './pedestrian-impact';
import type { GameEvent, GameInput, GameState, MarineState, Vec2, VehicleState, WorldDefinition } from './types';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);
const angle = (v: number) => Math.atan2(Math.sin(v), Math.cos(v));

export interface WatercraftHooks {
  emit: (type: GameEvent['type'], key: string, extra?: Partial<GameEvent>) => void;
  collision: (car: VehicleState, impulse: number, dx: number, dz: number) => void;
  hitVehicle: (car: VehicleState, damage: number, dx: number, dz: number) => void;
  hitPlayer: (damage: number) => number;
}

export function isWatercraft(car: Pick<VehicleState, 'modelId'> | undefined): boolean {
  return !!car && isWatercraftModel(car.modelId);
}
export function ensureWatercraft(car: VehicleState): MarineState {
  return car.marine ??= { bob: 0, previousBob: 0, pitch: 0, roll: 0, throttle: 0,
    moored: !car.driver, claimed: false, routeId: '', panicTimer: 0, stuckTimer: 0,
    fireTimer: 0, retiring: false };
}
export function marineWaveHeight(x: number, z: number, time: number): number {
  return Math.sin(x * .049 + z * .031 + time * 1.35) * .065
    + Math.sin(z * .083 - x * .023 + time * 2.08) * .035;
}

/** Physical contact uses the entire rotated hull. The last valid pose bounds recovery. */
export function resolveWatercraftWorld(car: VehicleState, _world: WorldDefinition, hooks: WatercraftHooks): boolean {
  const spec = vehicleSpec(car), hull = { x: car.x, z: car.z, heading: car.heading, width: spec.width, length: spec.length };
  if (marineHullFits(hull, .08)) return false;
  const oldX = car.x, oldZ = car.z, before = Math.hypot(car.vx, car.vz), previous = car.previous;
  // First preserve tangential motion along a quay or pier instead of trapping the bow.
  if (marineHullFits({ ...hull, x: previous.x }, .08)) {
    car.x = previous.x; car.vx *= -.12;
  } else if (marineHullFits({ ...hull, z: previous.z }, .08)) {
    car.z = previous.z; car.vz *= -.12;
  } else if (marineHullFits({ ...hull, ...previous }, .08)) {
    car.x = previous.x; car.z = previous.z; car.heading = previous.heading;
    car.vx *= -.12; car.vz *= -.12;
  } else {
    const safe = nearestMarineWater(car, Math.hypot(spec.width, spec.length) / 2 + .2);
    car.x = safe.x; car.z = safe.z; car.vx = 0; car.vz = 0;
  }
  const dx = car.x - oldX, dz = car.z - oldZ;
  const normal = Math.hypot(dx, dz) || 1;
  const closing = Math.max(0, -(car.vx * dx + car.vz * dz) / normal);
  if (before > 2.8) hooks.collision(car, Math.max(closing, before * .65), dx / normal, dz / normal);
  ensureWatercraft(car).stuckTimer += .2;
  return true;
}

/** Throttle, hydrodynamic drag and rudder authority remain distinct from road grip. */
export function stepWatercraft(state: GameState, car: VehicleState, input: GameInput, dt: number,
  world: WorldDefinition, hooks: WatercraftHooks): void {
  const m = ensureWatercraft(car), profile = watercraftProfile(car.modelId)!;
  const spec = vehicleSpec(car), running = !!car.driver && car.health > 0 && !car.damage?.exploded;
  dt = clamp(dt, 0, .05);
  car.previous = { x: car.x, z: car.z, heading: car.heading }; m.previousBob = m.bob;
  car.damageCooldown = Math.max(0, car.damageCooldown - dt);
  let throttle = running ? clamp(input.throttle, -1, 1) : 0;
  const brake = running && (input.handbrake || input.brake > .1);
  if (Math.abs(throttle) > .04 || Math.abs(input.steer) > .1) m.moored = false;
  stepVehicleWear(car, dt, { throttle, brake: brake ? 1 : 0, handbrake: false, offroad: false, lateralSpeed: 0 });
  const condition = vehicleDamageHandling(car, state.time);
  const fx = Math.sin(car.heading), fz = -Math.cos(car.heading), rx = Math.cos(car.heading), rz = Math.sin(car.heading);
  let forward = car.vx * fx + car.vz * fz, sideways = car.vx * rx + car.vz * rz;
  if (m.moored) { forward = 0; sideways = 0; throttle = 0; }
  const reverse = throttle < 0 && forward < .8;
  const thrust = throttle * spec.acceleration * condition.acceleration * (reverse ? profile.reverseThrust : 1);
  const speedFraction = clamp(Math.abs(forward) / spec.topSpeed, 0, 1.4);
  forward += thrust * dt;
  forward *= Math.exp(-(profile.waterDrag * (.5 + speedFraction * .85) + (brake ? 1.55 : 0) + (!running ? .22 : 0)) * dt);
  forward = clamp(forward, -spec.reverseSpeed, spec.topSpeed * condition.topSpeed);
  sideways *= Math.exp(-profile.lateralDrag * dt);
  car.steering = damp(car.steering, running ? clamp(input.steer, -1, 1) : 0, 4.2, dt);
  // Prop wash gives a little authority while maneuvering, but no stationary spinning.
  const authority = clamp(Math.abs(forward) / (profile.hull === 'jet-ski' ? 6 : 9), 0, 1)
    + Math.abs(throttle) * .12;
  const steerSign = forward < -.3 ? -1 : 1;
  const turn = car.steering * profile.rudder * authority * steerSign * dt;
  const nextHeading = angle(car.heading + turn);
  if (marineHullFits({ x: car.x, z: car.z, heading: nextHeading, width: spec.width, length: spec.length }, .08)) car.heading = nextHeading;
  // Inertia carries the stern outward before the hull regains its heading.
  const nextFx = Math.sin(car.heading), nextFz = -Math.cos(car.heading);
  const redirected = clamp(profile.lateralDrag * dt, 0, 1);
  car.vx = forward * (fx * (1 - redirected) + nextFx * redirected) + sideways * rx;
  car.vz = forward * (fz * (1 - redirected) + nextFz * redirected) + sideways * rz;
  if (m.moored) car.vx = car.vz = 0;
  // Short swept steps keep narrow jet skis and fast runabouts out of thin piers.
  const steps = Math.max(1, Math.ceil(Math.hypot(car.vx, car.vz) * dt / .7));
  for (let step = 0; step < steps; step++) {
    const last = { x: car.x, z: car.z, heading: car.heading };
    car.x += car.vx * dt / steps; car.z += car.vz * dt / steps;
    const framePrevious = car.previous; car.previous = last;
    resolveWatercraftWorld(car, world, hooks); car.previous = framePrevious;
  }
  car.speed = Math.hypot(car.vx, car.vz); car.brakeLight = false;
  m.throttle = damp(m.throttle, throttle, 4, dt);
  const plane = profile.planeSpeed ? clamp(forward / profile.planeSpeed, 0, 1.8) : 0;
  const bowLift = profile.planeSpeed ? Math.sin(Math.min(1, plane) * Math.PI * .75) * .065 : 0;
  m.bob = marineWaveHeight(car.x, car.z, state.time) * profile.buoyancy;
  m.pitch = damp(m.pitch, bowLift + throttle * .024 + Math.sin(state.time * 1.35 + car.z * .031) * .012 * profile.buoyancy, 3.4, dt);
  m.roll = damp(m.roll, -car.steering * clamp(car.speed / 24, 0, 1) * (profile.hull === 'jet-ski' ? .23 : .095)
    + Math.sin(state.time * 1.7 + car.x * .06) * .018 * profile.buoyancy, 3.6, dt);
}

/** Marine units can observe the water and quay, never see through piers or inland blocks. */
export function marineCanSee(state: GameState, car: VehicleState, world: WorldDefinition): boolean {
  if (!supportsMarineWorld(world) || !isWatercraft(car) || car.driver !== 'police' || car.health <= 0
    || car.marine?.retiring || state.safehouse.inside || state.venue || state.recoveryTimer > 0) return false;
  const target = state.vehicles.find(v => v.id === state.player.vehicleId) ?? state.player;
  if (target.z < MARINE_BOUNDS.minZ - 13 || distance(car, target) > 115) return false;
  const water = marineWaterAt(target) ? target : nearestMarineWater(target, .2);
  return distance(water, target) < 18 && clearMarineSegment(car, water, .15) && streetLineOfSight(state, car, target, world);
}

function clearSwimmingPosition(state: GameState, point: Vec2): boolean {
  return marineWaterAt(point, .45) && state.vehicles.every(car => !isWatercraft(car) || !pointVehicleContact(point, .45, car));
}

/** Local, bounded clearance search also works when a wreck occupies a ladder berth. */
export function safeSwimmingPosition(state: GameState, desired: Vec2): Vec2 | undefined {
  if (clearSwimmingPosition(state, desired)) return { ...desired };
  for (const radius of [1, 2, 3, 4.5, 6, 8, 12]) for (let i = 0; i < 16; i++) {
    const theta = i * Math.PI / 8;
    const point = { x: desired.x + Math.cos(theta) * radius, z: desired.z + Math.sin(theta) * radius };
    if (clearSwimmingPosition(state, point) && clearMarineSegment(desired, point, 0)) return point;
  }
  return;
}

/** Boarding from a pier, from the water, or alongside another slow vessel. */
export function nearbyBoardableWatercraft(state: GameState, world: WorldDefinition): VehicleState | undefined {
  if (!supportsMarineWorld(world) || state.safehouse.inside || state.venue) return;
  const current = state.vehicles.find(v => v.id === state.player.vehicleId);
  if (current && (!isWatercraft(current) || current.speed > 4)) return;
  const source = current ?? state.player, dock = !current && !state.player.swimming ? marineDockAt(source, 6, 'access') : undefined;
  return state.vehicles.filter(car => {
    if (!isWatercraft(car) || car === current || car.health <= 0 || car.damage?.burning || car.speed > 5
      || car.driver === 'mara' || car.driver === 'kian') return false;
    if (dock) return distance(car, dock.berth) < 11;
    if (!current && !state.player.swimming) return false;
    const gap = distanceToVehicle(source, car), reach = current ? vehicleSpec(current).width / 2 + 2.6 : 2.5;
    return gap < reach && clearMarineSegment(source, car, .15);
  }).sort((a, b) => distance(source, a) - distance(source, b))[0];
}

export function watercraftExitPosition(state: GameState, car: VehicleState): { position: Vec2; swimming: boolean } | undefined {
  const dock = marineDockAt(car, 10, 'berth');
  if (dock) return { position: { ...dock.access }, swimming: false };
  const spec = vehicleSpec(car), offsets = [spec.width / 2 + 1.1, -(spec.width / 2 + 1.1)];
  for (const offset of offsets) {
    const position = { x: car.x + Math.cos(car.heading) * offset, z: car.z + Math.sin(car.heading) * offset };
    if (marineWaterAt(position, .5) && state.vehicles.every(v => v === car || !pointVehicleContact(position, .65, v)))
      return { position, swimming: true };
  }
  // A burning or disabled hull may have both sides blocked by other boats.
  if (car.health <= 0 || car.damage?.burning) {
    const position = safeSwimmingPosition(state, car);
    if (position) return { position, swimming: true };
  }
  return;
}

/** Displaced skippers remain visible and swim for the nearest ladder. */
export function displaceMarineSkipper(state: GameState, car: VehicleState): void {
  if (car.driver !== 'traffic' && car.driver !== 'police') return;
  const side = watercraftExitPosition(state, car), spec = vehicleSpec(car);
  const desired = side?.swimming ? side.position : nearestMarineWater({ x: car.x + spec.width / 2 + 1.2, z: car.z }, .5);
  const position = safeSwimmingPosition(state, desired) ?? desired;
  const cast = state.marinePeople ??= [];
  if (cast.length >= 12) cast.shift();
  cast.push({ id: `skipper-${state.tick}-${cast.length}`, ...position, heading: car.heading,
    kind: car.driver === 'police' ? 'police' : 'civilian', ttl: 120, target: { ...nearestMarina(position).berth } });
}

/** Finite stamina limits sprint strokes; treading water recovers without a soft lock. */
export function stepSwimming(state: GameState, input: GameInput, dt: number, hooks: WatercraftHooks): void {
  const player = state.player, length = Math.hypot(input.moveX, input.moveZ), moving = length > .05;
  // Boats move first. Resolve swept contact before strokes so a passing hull
  // cannot leave the swimmer embedded and unable to swim out of its footprint.
  for (const car of state.vehicles) {
    if (!isWatercraft(car)) continue;
    const hit = sweptVehiclePedestrianContact(player, .45, car, { x: 0, z: 0 }, dt);
    if (!hit) continue;
    const overlap = pointVehicleContact(player, .45, car);
    if (overlap) {
      const desired = { x: player.x + overlap.nx * (overlap.depth + .08), z: player.z + overlap.nz * (overlap.depth + .08) };
      const safe = safeSwimmingPosition(state, desired) ?? safeSwimmingPosition(state, player);
      if (safe) Object.assign(player, safe);
    }
    if (hit.vehicleClosingSpeed > 3 && hit.closingSpeed > 3 && player.damageCooldown <= 0) {
      const damage = hooks.hitPlayer(Math.min(65, (hit.closingSpeed - 2) * 3));
      player.damageCooldown = 1.1;
      hooks.emit('combat', 'damage_impact', { x: player.x, z: player.z, value: damage,
        impact: { source: 'vehicle', targetId: 'player', targetKind: 'player', instigatorId: car.id,
          directionX: hit.nx, directionZ: hit.nz, damage, fatal: player.health <= 0, strength: Math.min(1, hit.closingSpeed / 22) } });
    }
  }
  const stamina = player.swimStamina ?? 1, fast = input.sprint && moving && stamina > .04;
  player.swimStamina = clamp(stamina + (fast ? -.055 : moving ? .012 : .075) * dt, 0, 1);
  const speed = fast ? 4.5 : 2.5, old = { x: player.x, z: player.z };
  const mx = length ? input.moveX / Math.max(1, length) : 0, mz = length ? input.moveZ / Math.max(1, length) : 0;
  const next = { x: player.x + mx * speed * dt, z: player.z + mz * speed * dt };
  if (clearSwimmingPosition(state, next)) { player.x = next.x; player.z = next.z; }
  else if (clearSwimmingPosition(state, { x: next.x, z: player.z })) player.x = next.x;
  else if (clearSwimmingPosition(state, { x: player.x, z: next.z })) player.z = next.z;
  player.moving = distance(old, player) > .001; player.sprinting = fast && player.moving;
  if (moving) player.heading = Math.atan2(mx, -mz);
  state.foot.dodgeTimer = 0; state.foot.sneaking = false;
}

export function stepMarineCastaways(state: GameState, dt: number): void {
  if (!state.marinePeople?.length) return;
  for (const person of state.marinePeople) {
    person.ttl -= dt;
    const dx = person.target.x - person.x, dz = person.target.z - person.z, gap = Math.hypot(dx, dz);
    if (gap < 2) { person.ttl = 0; continue; }
    person.heading = Math.atan2(dx, -dz);
    const next = { x: person.x + dx / gap * 1.7 * dt, z: person.z + dz / gap * 1.7 * dt };
    if (clearSwimmingPosition(state, next)) { person.x = next.x; person.z = next.z; }
    else if (marineWaterAt(next, .4)) {
      const safe = safeSwimmingPosition(state, person);
      if (safe) { person.x = safe.x; person.z = safe.z; }
    }
    else { person.target = nearestMarineWater({ x: person.target.x, z: 156 }, 1); }
  }
  state.marinePeople = state.marinePeople.filter(person => person.ttl > 0);
}

export function swimmingLadder(state: GameState) {
  return state.player.swimming ? marineDockAt(state.player, 10, 'berth') : undefined;
}
export function shoreSwimmingEntry(state: GameState, world: WorldDefinition) {
  return !state.player.vehicleId && !state.player.swimming && supportsMarineWorld(world)
    ? MARINAS.find(dock => distance(state.player, dock.access) < 4.5) : undefined;
}
