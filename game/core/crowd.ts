import { aimedPedestrian, streetInteraction, type StreetMemory } from './street-encounters';
import type { GameInput } from './types';
import { CLUBGOER, placePalaceCast } from './palace-witness';
import { CITY_LANDMARKS, districtAt } from '../city-content';
import { vehicleSpec } from '../vehicle-catalog';
import { clearFootSegment, findFootRoute } from './foot-navigation';
import { pointVehicleContact } from './vehicle-footprint';
import { sweptVehiclePedestrianContact } from './pedestrian-impact';
import { alarmWitnesses, takeShelter, type CivilianAlarm } from './crowd-alarm';
import { giveElbowRoom, placeNeighborhoodRegulars, pursueActivity, thinkNeighborhood, type SidewalkActivity } from './sidewalk-life';
import type { DamageSource, GameEvent, GameState, Vec2, ViewBounds, WorldDefinition } from './types';

export const CROWD_LIMIT = 256;
export const CROWD_VISIBLE_LIMIT = 96;
export const CROWD_BODY_SECONDS = 55;
const ACTIVE_RADIUS = 165, PEDESTRIAN_RADIUS = .48;
const CLOTH = [0xa49069, 0x56757c, 0x8b5a49, 0x9d8c7b, 0x4d5c65, 0x604d61, 0x788063, 0xb78c59];
const SKIN = [0xc59a7d, 0x966a51, 0xd6b494, 0x725247];
type CrowdEmit = (type: GameEvent['type'], key: string, extra?: Partial<GameEvent>) => void;
interface CrowdRoute { a: Vec2; b: Vec2; length: number }

export interface CrowdPedestrian extends Vec2 {
  id: string; heading: number; health: number;
  mode: 'walk' | 'idle' | 'panic' | 'downed' | 'dead';
  previous: Vec2 & { heading: number };
  vx: number; vz: number; knockdownTimer: number; bodyTimer: number; downTime: number;
  route: CrowdRoute; progress: number; direction: 1 | -1; walkSpeed: number;
  panicTimer: number; panicFrom: Vec2; idleTimer: number;
  damageCooldown: number; cloth: number; skin: number; phase: number;
  moving: boolean; generation: number; encounter?: StreetMemory;
  friend?: string; activity?: SidewalkActivity; routineAfter?: number; checkedOn?: string; alarm?: CivilianAlarm;
  missingFriend?: boolean; returnPath?: Vec2[];
  glance?: {at: Vec2; until: number; wave: boolean};
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const distanceSq = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const insideView = (p: Vec2, view?: ViewBounds, margin = 24) => !!view
  && p.x >= view.minX - margin && p.x <= view.maxX + margin
  && p.z >= view.minZ - margin && p.z <= view.maxZ + margin;
function seeded(seed: number): () => number {
  let value = seed >>> 0;
  return () => { value = (Math.imul(value, 1664525) + 1013904223) >>> 0; return value / 4294967296; };
}
function routePosition(route: CrowdRoute, progress: number): Vec2 {
  const t = progress / route.length;
  return { x: route.a.x + (route.b.x - route.a.x) * t, z: route.a.z + (route.b.z - route.a.z) * t };
}
function routeHeading(ped: CrowdPedestrian): number {
  return Math.atan2((ped.route.b.x - ped.route.a.x) * ped.direction, -(ped.route.b.z - ped.route.a.z) * ped.direction);
}

/** Separate seeded state leaves traffic RNG, mission actors and old saves intact. */
export function createCrowd(world: WorldDefinition, seed = 1998): CrowdPedestrian[] {
  const routes: CrowdRoute[] = [];
  const sidewalk = world.roads.width / 2 + 2.6;
  const add = (a: Vec2, b: Vec2) => {
    const length = Math.hypot(b.x - a.x, b.z - a.z), bounds = world.bounds;
    if (length < 5 || [a, b].some(p => p.x < bounds.minX + 1 || p.x > bounds.maxX - 1 || p.z < bounds.minZ + 1 || p.z > bounds.maxZ - 1)
      || !clearFootSegment(a, b, world, .65)) return;
    routes.push({ a, b, length });
  };
  for (const x of world.roads.vertical) for (let j = 0; j < world.roads.horizontal.length - 1; j++) {
    for (const side of [-1, 1]) add({ x: x + side * sidewalk, z: world.roads.horizontal[j] + 15 },
      { x: x + side * sidewalk, z: world.roads.horizontal[j + 1] - 15 });
  }
  for (const site of CITY_LANDMARKS) if (site.site !== 'existing') {
    for (const side of [-1, 1]) add({ x: site.position.x + side * 18 - 7, z: site.position.z },
      { x: site.position.x + side * 18 + 7, z: site.position.z });
  }
  const count = Math.min(CROWD_LIMIT, routes.length * 2), pedestrians: CrowdPedestrian[] = [];
  for (let i = 0; i < count; i++) {
    // Even sampling covers the entire city when authored density exceeds the cap.
    const candidate = Math.floor(i * routes.length * 2 / count), route = routes[Math.floor(candidate / 2)];
    const random = seeded((seed ^ Math.imul(candidate + 1, 0x9e3779b1)) >>> 0);
    const progress = route.length * (.08 + random() * .84), position = routePosition(route, progress);
    const direction: 1 | -1 = random() < .5 ? 1 : -1;
    const heading = Math.atan2((route.b.x - route.a.x) * direction, -(route.b.z - route.a.z) * direction);
    pedestrians.push({ id: `civilian-${candidate}`, ...position, heading, health: 100, mode: 'walk',
      previous: { ...position, heading }, vx: 0, vz: 0, knockdownTimer: 0, bodyTimer: 0, downTime: 0,
      route, progress, direction, walkSpeed: .7 + random() * .65, panicTimer: 0, panicFrom: { ...position }, idleTimer: 0,
      damageCooldown: 0, cloth: districtAt(position.x, position.z)?.id === 'switchyard' && i % 2 === 0 ? 0xb98a41 : CLOTH[candidate % CLOTH.length],
      skin: SKIN[candidate % SKIN.length], phase: random() * Math.PI * 2, moving: true, generation: 0 });
  }
  placePalaceCast(pedestrians);
  placeNeighborhoodRegulars(pedestrians, world);
  return pedestrians;
}

/** Gunshots, melee and impacts share the same persistent civilian reaction. */
export const panicCrowd = alarmWitnesses;

/** Returns true only for an accepted hit, so consequences cannot double count. */
export function damageCivilian(
  state: GameState, ped: CrowdPedestrian, damage: number, source: DamageSource,
  dx: number, dz: number, strength: number, emit: CrowdEmit, instigatorId = 'player', world?: WorldDefinition,
): boolean {
  if (ped.health <= 0 || ped.damageCooldown > 0 || !Number.isFinite(damage) || damage <= 0) return false;
  const amount = Math.min(ped.health, damage), intensity = clamp(Number.isFinite(strength) ? strength : .5, 0, 1);
  const length = Math.hypot(dx, dz), nx = Number.isFinite(length) && length > 1e-6 ? dx / length : Math.sin(ped.heading);
  const nz = Number.isFinite(length) && length > 1e-6 ? dz / length : -Math.cos(ped.heading);
  ped.health = Math.max(0, ped.health - amount);
  // Reject duplicate same-tick delivery without swallowing the fastest authored cadence.
  ped.damageCooldown = source === 'vehicle' ? .85 : source === 'melee' ? .18 : source === 'firearm' ? .025 : .06;
  const impulse = source === 'vehicle' ? 2.5 + intensity * 9 : source === 'explosion' ? 4 + intensity * 7 : 1.1 + intensity * 2.6;
  ped.vx = nx * impulse; ped.vz = nz * impulse; ped.heading = Math.atan2(nx, -nz);
  ped.knockdownTimer = source === 'vehicle' || source === 'explosion' || ped.health === 0 ? 1.3 + intensity * 1.5 : .34 + intensity * .5;
  ped.bodyTimer = 0; if (ped.mode !== 'downed') ped.downTime = 0;
  ped.moving = false; ped.mode = ped.health === 0 ? 'dead' : 'downed';
  ped.activity = undefined; ped.alarm = undefined;
  ped.panicFrom = { x: ped.x - nx * 2, z: ped.z - nz * 2 }; ped.panicTimer = 6;
  emit('combat', 'damage_impact', { value: amount, x: ped.x, z: ped.z, impact: {
    source, targetId: ped.id, targetKind: 'civilian', directionX: nx, directionZ: nz,
    damage: amount, fatal: ped.health === 0, strength: intensity, instigatorId,
  } });
  panicCrowd(state, ped, source === 'firearm' ? 36 : 20, world, 'impact');
  return true;
}

function moveClear(ped: CrowdPedestrian, dx: number, dz: number, world: WorldDefinition): void {
  const target = { x: ped.x + dx, z: ped.z + dz };
  if (clearFootSegment(ped, target, world, PEDESTRIAN_RADIUS)) { ped.x = target.x; ped.z = target.z; return; }
  const x = { x: target.x, z: ped.z };
  if (clearFootSegment(ped, x, world, PEDESTRIAN_RADIUS)) ped.x = x.x;
  else ped.vx = 0;
  const z = { x: ped.x, z: target.z };
  if (clearFootSegment(ped, z, world, PEDESTRIAN_RADIUS)) ped.z = z.z;
  else ped.vz = 0;
}
function settle(ped: CrowdPedestrian, dt: number, world: WorldDefinition): void {
  if (Math.abs(ped.vx) + Math.abs(ped.vz) < .04) { ped.vx = 0; ped.vz = 0; return; }
  moveClear(ped, ped.vx * dt, ped.vz * dt, world);
  const drag = Math.exp(-4.2 * dt); ped.vx *= drag; ped.vz *= drag;
}
function vehicleBlocks(point: Vec2, state: GameState): boolean {
  return state.vehicles.some(car => Math.abs(car.x - point.x) < 9 && Math.abs(car.z - point.z) < 9
    && pointVehicleContact(point, PEDESTRIAN_RADIUS, car));
}
export function safeWalk(ped: CrowdPedestrian, dx: number, dz: number, state: GameState, world: WorldDefinition): boolean {
  const target = { x: ped.x + dx, z: ped.z + dz };
  if (!clearFootSegment(ped, target, world, PEDESTRIAN_RADIUS)
    || vehicleBlocks(target, state)) return false;
  ped.x = target.x; ped.z = target.z;
  if (Math.hypot(dx, dz) > 1e-6) { ped.heading = Math.atan2(dx, -dz); ped.moving = true; }
  return true;
}
function walkRoute(ped: CrowdPedestrian, dt: number, state: GameState, world: WorldDefinition, active: boolean): void {
  const route = ped.route, rx = (route.b.x - route.a.x) / route.length, rz = (route.b.z - route.a.z) / route.length;
  // Return physically after panic; never teleport back onto a visible sidewalk.
  const projection = clamp((ped.x - route.a.x) * rx + (ped.z - route.a.z) * rz, 0, route.length);
  const nearest = routePosition(route, projection), gap = Math.hypot(nearest.x - ped.x, nearest.z - ped.z);
  if (gap > .08) {
    let goal = nearest;
    if (active && !clearFootSegment(ped, nearest, world, PEDESTRIAN_RADIUS)) {
      if (!ped.returnPath?.length && ped.idleTimer > 0) return;
      ped.returnPath ??= findFootRoute(ped, nearest, world).slice(1);
      while (ped.returnPath[0] && distanceSq(ped, ped.returnPath[0]) < .12 ** 2) ped.returnPath.shift();
      if (!ped.returnPath.length) { ped.returnPath = undefined; ped.idleTimer = .9; return; }
      goal = ped.returnPath[0];
    } else ped.returnPath = undefined;
    const remaining = Math.hypot(goal.x - ped.x, goal.z - ped.z), step = Math.min(remaining, ped.walkSpeed * dt);
    const dx = (goal.x - ped.x) / remaining * step, dz = (goal.z - ped.z) / remaining * step;
    if (!safeWalk(ped, dx, dz, state, world)) {
      if (!safeWalk(ped, dx, 0, state, world)) safeWalk(ped, 0, dz, state, world);
    }
    ped.progress = projection; return;
  }
  ped.progress = projection;
  if (ped.mode === 'idle' && ped.idleTimer > 0) return;
  ped.mode = 'walk';
  const next = clamp(ped.progress + ped.direction * ped.walkSpeed * dt, 0, route.length), target = routePosition(route, next);
  if (active) {
    if (!safeWalk(ped, target.x - ped.x, target.z - ped.z, state, world)) { ped.mode = 'idle'; ped.idleTimer = .35; return; }
  } else {
    // Authored routes already clear static cover, but parked cars are dynamic.
    // Keep avoidance identical offscreen so the camera cannot change collisions.
    if (vehicleBlocks(target, state)) { ped.mode = 'idle'; ped.idleTimer = .35; return; }
    ped.x = target.x; ped.z = target.z; ped.heading = routeHeading(ped); ped.moving = true;
  }
  ped.progress = next;
  if (next === 0 || next === route.length) {
    ped.direction = ped.direction === 1 ? -1 : 1; ped.mode = 'idle'; ped.idleTimer = .5 + ped.phase * .13; ped.moving = false;
  }
}
function flee(ped: CrowdPedestrian, dt: number, state: GameState, world: WorldDefinition): void {
  const dx = ped.x - ped.panicFrom.x, dz = ped.z - ped.panicFrom.z;
  const heading = Math.hypot(dx, dz) > .05 ? Math.atan2(dx, -dz) : ped.heading;
  const side = Math.sin(ped.phase) < 0 ? -1 : 1, speed = 3.5 + ped.walkSpeed * .6;
  for (const angle of [0, side * .75, -side * .75, side * 1.5, -side * 1.5]) {
    const direction = heading + angle;
    if (safeWalk(ped, Math.sin(direction) * speed * dt, -Math.cos(direction) * speed * dt, state, world)) return;
  }
}
function respawn(ped: CrowdPedestrian, state: GameState, view?: ViewBounds): boolean {
  const random = seeded(Math.imul(ped.generation + 1, 0x85ebca6b) ^ Math.floor(ped.phase * 100000));
  const progress = ped.route.length * (.15 + random() * .7), target = routePosition(ped.route, progress);
  if (insideView(target, view) || distanceSq(target, state.player) < ACTIVE_RADIUS ** 2
    || state.vehicles.some(car => pointVehicleContact(target, .7, car))) return false;
  ped.generation++; ped.encounter = undefined; ped.activity = undefined; ped.alarm = undefined; ped.routineAfter = undefined; ped.checkedOn = undefined;
  ped.missingFriend = undefined; ped.returnPath = undefined; ped.glance = undefined;
  Object.assign(ped, target, { health: 100, mode: 'walk', progress, vx: 0, vz: 0,
    damageCooldown: 0, knockdownTimer: 0, bodyTimer: 0, downTime: 0, panicTimer: 0, idleTimer: 0 });
  ped.heading = routeHeading(ped); ped.previous = { ...target, heading: ped.heading }; return true;
}

/** Fixed-step crowd simulation; visibility never gates whether an impact occurs. */
export function stepCrowd(state: GameState, dt: number, world: WorldDefinition, emit: CrowdEmit, view?: ViewBounds, input?: GameInput, motion: Vec2 = {x:0,z:0}): void {
  if (!Number.isFinite(dt) || dt <= 0) return;
  const neighborhood = thinkNeighborhood(state, world, dt, !!input?.horn);
  const target = input && aimedPedestrian(state,input,world);
  const movingCars = state.vehicles.filter(car => Math.hypot(car.vx, car.vz) > .1
    || Math.hypot(car.x - car.previous.x, car.z - car.previous.z) > .001
    || Math.abs(Math.atan2(Math.sin(car.heading - car.previous.heading), Math.cos(car.heading - car.previous.heading))) > 1e-5).map(car => {
    const spec = vehicleSpec(car), reach = Math.hypot(spec.width / 2, spec.length / 2) + PEDESTRIAN_RADIUS;
    return { car, minX: Math.min(car.x, car.previous.x) - reach, maxX: Math.max(car.x, car.previous.x) + reach,
      minZ: Math.min(car.z, car.previous.z) - reach, maxZ: Math.max(car.z, car.previous.z) + reach };
  });
  for (const ped of state.crowd) {
    ped.previous = { x: ped.x, z: ped.z, heading: ped.heading }; ped.moving = false;
    ped.damageCooldown = Math.max(0, ped.damageCooldown - dt); ped.idleTimer = Math.max(0, ped.idleTimer - dt);
    ped.panicTimer = Math.max(0, ped.panicTimer - dt); ped.knockdownTimer = Math.max(0, ped.knockdownTimer - dt);
    const active = distanceSq(ped, state.player) < ACTIVE_RADIUS ** 2 || insideView(ped, view);
    if (ped.health <= 0) {
      ped.mode = 'dead'; ped.bodyTimer += dt; ped.downTime += dt; settle(ped, dt, world);
      if (ped.bodyTimer >= CROWD_BODY_SECONDS && !active) respawn(ped, state, view);
      continue;
    }
    for (const bounds of movingCars) {
      const car = bounds.car;
      const contact = ped.x >= bounds.minX && ped.x <= bounds.maxX && ped.z >= bounds.minZ && ped.z <= bounds.maxZ
        ? sweptVehiclePedestrianContact(ped, PEDESTRIAN_RADIUS, car, { x: 0, z: 0 }, dt) : null;
      if (contact && contact.closingSpeed > 2.8 && ped.damageCooldown === 0) {
        const damage = Math.min(100, (contact.closingSpeed - 2.4) * 6);
        damageCivilian(state, ped, damage, 'vehicle', contact.nx, contact.nz, contact.closingSpeed / 22, emit, car.id, world);
        break;
      }
      if (contact) {
        // Gentle parking-speed nudges separate bodies without inventing blood
        // or damage. A cooldown also must not leave a living body inside a car.
        const overlap = pointVehicleContact(ped, PEDESTRIAN_RADIUS, car);
        if (overlap) moveClear(ped, overlap.nx * (overlap.depth + .025), overlap.nz * (overlap.depth + .025), world);
        if (contact.closingSpeed > .8 && ped.mode !== 'downed') {
          ped.alarm = undefined;
          ped.panicFrom = { x: car.x, z: car.z }; ped.panicTimer = Math.max(ped.panicTimer, 2.4); ped.mode = 'panic';
        }
      }
      if (ped.mode !== 'downed' && car.speed > 5 && distanceSq(ped, car) < 35 ** 2) {
        const tx = car.x + car.vx * .55, tz = car.z + car.vz * .55;
        const gap = Math.hypot(ped.x - tx, ped.z - tz);
        const approaching = (ped.x - car.x) * car.vx + (ped.z - car.z) * car.vz > 0;
        if (approaching && gap < 5.2) { ped.alarm = undefined; ped.panicFrom = { x: car.x, z: car.z }; ped.panicTimer = Math.max(ped.panicTimer, 2.4); ped.mode = 'panic'; }
      }
    }
    if (ped.mode === 'downed' || ped.health <= 0) {
      ped.encounter = undefined;
      ped.downTime += dt;
      settle(ped, dt, world);
      if (ped.health <= 0) ped.mode = 'dead';
      else if (ped.knockdownTimer === 0) { ped.mode = 'panic'; ped.panicTimer = Math.max(2.5, ped.panicTimer); }
      continue;
    }
    if (ped.id === CLUBGOER && state.palace && state.palace.phase !== 'finished') { ped.mode = 'idle'; ped.idleTimer = .3; continue; }
    const walk = (dx: number, dz: number) => safeWalk(ped, dx, dz, state, world);
    if (streetInteraction(state,ped,target,motion,dt,world,emit,walk)) { ped.activity = undefined; ped.glance = undefined; continue; }
    if (ped.glance) {
      if (ped.mode !== 'panic' && neighborhood.time < ped.glance.until) {
        ped.heading = Math.atan2(ped.glance.at.x - ped.x, ped.z - ped.glance.at.z);
        ped.mode = 'idle'; ped.idleTimer = .12; continue;
      }
      ped.glance = undefined;
    }
    if (ped.mode === 'panic') {
      ped.activity = undefined;
      if (ped.panicTimer > 0) {
        if (!takeShelter(ped, state, world, dt, walk)) flee(ped, dt, state, world);
      } else {
        ped.mode = 'walk'; ped.alarm = undefined; ped.vx = 0; ped.vz = 0;
        walkRoute(ped, dt, state, world, active);
      }
    } else if (!pursueActivity(ped, neighborhood, world, dt, walk)) walkRoute(ped, dt, state, world, active);
  }
  giveElbowRoom(neighborhood, dt, (p, dx, dz) => safeWalk(p, dx, dz, state, world));
}
