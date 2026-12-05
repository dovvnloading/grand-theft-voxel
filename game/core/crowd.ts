import { districtAt } from '../city-content';
import { emergencyHoldsPatient } from './emergency-response';
import { dressCivilian } from '../civilian-cast';
import { sidewalkPlans, type CrowdRoute, type WalkPlan } from './crowd-routes';
import { streetPosts, type StreetPost, type StreetMark } from './crowd-venues';
import { aimedPedestrian, streetInteraction, type StreetMemory } from './street-encounters';
import { sidewalkDetour } from './sidewalk-detour';
import { PedestrianFlow, steerStep, turnBody, entersRoad, type Neighbors } from './pedestrian-flow';
import { WORLD } from '../world';
import { moveCaller } from './street-report';
import { CLUBGOER } from './palace-witness';
import { vehicleSpec } from '../vehicle-catalog';
import { clearFootSegment, findFootRoute } from './foot-navigation';
import { crossesVehicle, pointVehicleContact } from './vehicle-footprint';
import { remember, retireResident, gap, identifiesLead, rememberNeighbors, stepFavor } from './street-memory';
import { sceneHolds, stepSamaritan } from './samaritan';
import { streetLineOfSight } from './street-senses';
import { sweptVehiclePedestrianContact } from './pedestrian-impact';
import { captureHarvesterVictim, harvesterImpact, touchesHarvesterHeader } from './farm-machinery';
import { alarmWitnesses, takeShelter, type CivilianAlarm } from './crowd-alarm';
import { giveElbowRoom, placeNeighborhoodRegulars, pursueActivity, thinkNeighborhood, type SidewalkActivity } from './sidewalk-life';
import { stepNightlifeCrowd } from './nightlife';
import type { DamageSource, GameEvent, GameInput, GameState, VehicleState, Vec2, ViewBounds, WorldDefinition } from './types';

const BASE_CROWD_LIMIT = 3200;
/** Preserve the original seeded population and reserve a bounded nightlife supplement. */
export const CROWD_LIMIT = BASE_CROWD_LIMIT + 176;
export const CROWD_VISIBLE_LIMIT = 192;
export const CROWD_BODY_SECONDS = 55;
const ACTIVE_RADIUS = 165, PEDESTRIAN_RADIUS = .48;
type CrowdEmit = (type: GameEvent['type'], key: string, extra?: Partial<GameEvent>) => void;
type Wardrobe = ReturnType<typeof dressCivilian>;

export interface CrowdPedestrian extends Vec2, Wardrobe {
  id: string; heading: number; health: number;
  mode: 'walk' | 'idle' | 'panic' | 'downed' | 'dead';
  previous: Vec2 & { heading: number };
  vx: number; vz: number; knockdownTimer: number; bodyTimer: number; downTime: number;
  route: CrowdRoute; progress: number; direction: 1 | -1; walkSpeed: number;
  panicTimer: number; panicFrom: Vec2; idleTimer: number;
  damageCooldown: number; phase: number;
  itinerary: WalkPlan; leg: number; post?: StreetPost; returnPath?: Vec2[];
  moving: boolean; generation: number; seated: number; encounter?: StreetMemory;
  stopIndex: number; dwell: number; leaving?: StreetMark; engaged: boolean;
  blockedTime?: number;
  rejoining?: boolean;
  walkingSample?: { leg: CrowdRoute; direction: number; rejoining: boolean; progress: number; elapsed: number };
  squeezeFor?: number;
  dutyStop?: 0 | 1;
  friend?: string; activity?: SidewalkActivity; routineAfter?: number; checkedOn?: string; alarm?: CivilianAlarm;
  missingFriend?: boolean;
  glance?: {at: Vec2; until: number; wave: boolean; keepsake?: 'mugging' | 'carjacking'};
  streetPose?: 'work' | 'guard' | 'surrender' | 'kneel' | 'beckon';
  /** Only a live, safe medical assignment may temporarily hold a casualty. */
  receivingAid?: boolean;
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const distanceSq = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const insideView = (p: Vec2, view?: ViewBounds, margin = 24) => !!view
  && p.x >= view.minX - margin && p.x <= view.maxX + margin
  && p.z >= view.minZ - margin && p.z <= view.maxZ + margin;
export function crowdRandom(seed: number): () => number {
  let value = seed >>> 0;
  return () => { value = (Math.imul(value, 1664525) + 1013904223) >>> 0; return value / 4294967296; };
}
function routePosition(route: CrowdRoute, progress: number): Vec2 {
  const t = progress / route.length;
  return { x: route.a.x + (route.b.x - route.a.x) * t, z: route.a.z + (route.b.z - route.a.z) * t };
}
function routeHeading(ped: CrowdPedestrian): number {
  const route = ped.route;
  return route.heading === undefined ? Math.atan2((route.b.x - route.a.x) * ped.direction, -(route.b.z - route.a.z) * ped.direction)
    : ped.direction === 1 ? route.heading : route.heading + Math.PI;
}

let cityLayout: { plans: WalkPlan[]; posts: StreetPost[] } | undefined;
function crowdLayout(world: WorldDefinition) {
  if (world === WORLD && cityLayout) return cityLayout;
  const layout = { plans: sidewalkPlans(world), posts: streetPosts(world) };
  // Only the deeply frozen production world can share validated geometry between checkpoints.
  if (world === WORLD) cityLayout = layout;
  return layout;
}

/** Separate seeded state leaves traffic RNG, mission actors and old saves intact. */
export function createCrowd(world: WorldDefinition, seed = 1998): CrowdPedestrian[] {
  const { plans, posts } = crowdLayout(world);
  const pedestrians: CrowdPedestrian[] = [];
  const add = (plan: WalkPlan, leg: number, progress: number, pace: number, random: () => number, post?: StreetPost) => {
    const route = plan.legs[leg], position = post ? { x: post.x, z: post.z } : routePosition(route, progress);
    const wardrobe = dressCivilian(random, districtAt(position.x, position.z)?.id, post?.role);
    const heading = post?.heading ?? Math.atan2(route.b.x - route.a.x, -(route.b.z - route.a.z));
    pedestrians.push({ id: post?.speakerId ?? `resident-${pedestrians.length}`, ...position, ...wardrobe, heading, health: 100, mode: post ? 'idle' : 'walk',
      previous: { ...position, heading }, vx: 0, vz: 0, knockdownTimer: 0, bodyTimer: 0, downTime: 0,
      route, itinerary: plan, leg, post, progress, direction: 1, walkSpeed: pace,
      panicTimer: 0, panicFrom: { ...position }, idleTimer: 0, damageCooldown: 0,
      stopIndex: post?.start ?? 0, dwell: (post?.circuit?.[post.start ?? 0]?.dwell ?? 0) * (.25 + random() * .75), engaged: false,
      phase: random() * Math.PI * 2, moving: !post, generation: 0, seated: Number(post?.activity === 'sit') });
  };
  const totalSlots = plans.reduce((n, p) => n + p.slots, 0);
  const budget = Math.max(0, Math.min(totalSlots, BASE_CROWD_LIMIT - posts.length));
  let slots = 0;
  plans.forEach((plan, index) => {
    const count = Math.floor((slots + plan.slots) * budget / totalSlots) - Math.floor(slots * budget / totalSlots);
    slots += plan.slots;
    const random = crowdRandom(seed ^ Math.imul(index + 1, 0x9e3779b1));
    const length = plan.legs.reduce((sum, leg) => sum + leg.length, 0);
    const pace = .96 + random() * .36;
    for (let i = 0; i < count; i++) {
      let progress = (i + .14 + random() * .72) * length / count, leg = 0;
      while (leg < plan.legs.length - 1 && progress >= plan.legs[leg].length) progress -= plan.legs[leg++].length;
      add(plan, leg, progress, pace + random() * .38, random);
    }
  });
  for (const post of posts.slice(0, BASE_CROWD_LIMIT - pedestrians.length)) {
    const random = crowdRandom(seed ^ Math.imul(pedestrians.length + 1, 0x85ebca6b));
    const point = { x: post.x, z: post.z };
    add({ legs: [{ a: point, b: point, length: 0 }], slots: 1, closed: false }, 0, 0, 1.1, random, post);
  }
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
  const byPlayer = instigatorId === 'player' || instigatorId === state.player.vehicleId;
  const resisting = state.street.scene?.offender === ped && state.street.scene.phase === 'threat';
  if (ped.health === 0) retireResident(state,ped);
  else if (world && byPlayer && !resisting && identifiesLead(state,ped,world,22))
    remember(state,ped.id,'hurt',ped.generation);
  if (!resisting && world && byPlayer && source !== 'fire' && state.time >= state.street.witnessAfter) {
    state.street.witnessAfter = state.time + 1.5;
    const witness = state.crowd.find(other => other !== ped && other.health > 0 && other.mode !== 'downed' &&
      !state.street.history.people[other.id] && gap(other,ped) < 11 && gap(other,state.player) < 13 &&
      streetLineOfSight(state,other,ped,world) && identifiesLead(state,other,world,13));
    if (witness) remember(state,witness.id,'witnessed',witness.generation);
  }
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
interface TrafficEntry extends ViewBounds { car: VehicleState; moving: boolean }
type LocalTraffic = readonly TrafficEntry[];
const EMPTY_STREET: LocalTraffic = [];

/** Index parked bodies, swept movement and near misses together. Every pedestrian
 * sees local traffic, including ones well outside the player's view. */
function indexTraffic(vehicles: VehicleState[]) {
  const columns = new Map<number, Map<number, TrafficEntry[]>>(), cell = 24;
  for (const car of vehicles) {
    const spec = vehicleSpec(car), reach = Math.hypot(spec.width / 2, spec.length / 2) + PEDESTRIAN_RADIUS;
    const turn = car.heading - car.previous.heading;
    const moving = Math.hypot(car.vx, car.vz) > .1 || Math.hypot(car.x - car.previous.x, car.z - car.previous.z) > .001
      || Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > 1e-5;
    const entry = { car, moving, minX: Math.min(car.x, car.previous.x) - reach, maxX: Math.max(car.x, car.previous.x) + reach,
      minZ: Math.min(car.z, car.previous.z) - reach, maxZ: Math.max(car.z, car.previous.z) + reach };
    // The next footstep can cross a cell boundary. Near-miss prediction is already gated at 35 metres.
    const tx = car.x + clamp(car.vx * .55, -35, 35), tz = car.z + clamp(car.vz * .55, -35, 35);
    const minX = Math.floor(Math.min(entry.minX - 1, tx - 6) / cell), maxX = Math.floor(Math.max(entry.maxX + 1, tx + 6) / cell);
    const minZ = Math.floor(Math.min(entry.minZ - 1, tz - 6) / cell), maxZ = Math.floor(Math.max(entry.maxZ + 1, tz + 6) / cell);
    for (let x = minX; x <= maxX; x++) {
      let column = columns.get(x);
      if (!column) { column = new Map(); columns.set(x, column); }
      for (let z = minZ; z <= maxZ; z++) {
        const entries = column.get(z);
        if (entries) entries.push(entry); else column.set(z, [entry]);
      }
    }
  }
  return (point: Vec2): LocalTraffic => columns.get(Math.floor(point.x / cell))?.get(Math.floor(point.z / cell)) ?? EMPTY_STREET;
}
function blockingVehicle(point: Vec2, traffic: LocalTraffic) {
  return traffic.find(e => point.x >= e.minX && point.x <= e.maxX && point.z >= e.minZ && point.z <= e.maxZ
    && pointVehicleContact(point, PEDESTRIAN_RADIUS, e.car));
}
function walkClear(ped: CrowdPedestrian, dx: number, dz: number, traffic: LocalTraffic, world: WorldDefinition): boolean {
  const target = { x: ped.x + dx, z: ped.z + dz };
  if (!clearFootSegment(ped, target, world, PEDESTRIAN_RADIUS) || blockingVehicle(target, traffic)) return false;
  ped.x = target.x; ped.z = target.z;
  if (Math.hypot(dx, dz) > 1e-6) { ped.heading = Math.atan2(dx, -dz); ped.moving = true; }
  return true;
}
/** Respect the whole local crowd on detours, social errands and panic steps too. */
function walkAmong(ped: CrowdPedestrian, dx: number, dz: number, traffic: LocalTraffic, world: WorldDefinition,
  neighbors: Neighbors, speed = ped.walkSpeed, horizon = 1.05, spacing = 1.08): boolean {
  if (!neighbors.length) return walkClear(ped,dx,dz,traffic,world);
  const step = steerStep(ped,dx,dz,speed,neighbors,(x,z,divert) =>
    !(divert && entersRoad(ped,x,z,world)) && clearFootSegment(ped,{x,z},world,PEDESTRIAN_RADIUS)
    && !blockingVehicle({x,z},traffic),horizon,spacing);
  return !!step && walkClear(ped,step.x,step.z,traffic,world);
}
/** Scripted movement outside the crowd step uses the same footprint and static clearance. */
export function safeWalk(ped: CrowdPedestrian, dx: number, dz: number, state: GameState, world: WorldDefinition): boolean {
  const traffic = indexTraffic(state.vehicles);
  return walkAmong(ped, dx, dz, traffic(ped), world, PedestrianFlow.current(state)?.around(ped) ?? []);
}
function approach(ped: CrowdPedestrian, target: Vec2, dt: number, traffic: LocalTraffic, world: WorldDefinition, neighbors: Neighbors) {
  const dx = target.x - ped.x, dz = target.z - ped.z, gap = Math.hypot(dx, dz);
  if (gap < .01) return true;
  const step = Math.min(1, ped.walkSpeed * dt / gap);
  return walkAmong(ped, dx * step, dz * step, traffic, world, neighbors,ped.walkSpeed,Math.min(1.05,gap/ped.walkSpeed),ped.post || ped.squeezeFor ? 1.08 : 1.48)
    && distanceSq(ped,target) < .0001;
}
function currentMark(ped: CrowdPedestrian): StreetPost | StreetMark | undefined {
  return ped.post?.circuit?.[ped.stopIndex] ?? ped.post;
}
export function streetActivity(ped: CrowdPedestrian) {
  const mark = currentMark(ped);
  return mark && !ped.engaged && !ped.activity && !ped.glance && ped.mode === 'idle' && distanceSq(ped, mark) < .0001 ? mark.activity : undefined;
}

function followPath(ped: CrowdPedestrian, dt: number, traffic: LocalTraffic, world: WorldDefinition, neighbors: Neighbors, player?: Vec2) {
  const path = ped.returnPath!, target = path[0];
  if (path.length>1 && distanceSq(ped,target)<.38**2 && pavementClear(ped,path[1],traffic,world)) {
    path.shift(); return;
  }
  if (!ped.post && path.length===1 && distanceSq(ped,target)<.14**2) {
    ped.returnPath=undefined; return;
  }
  if (!ped.post && neighbors.some(b=>distanceSq(b.person,target)<1.08**2 &&
      Math.hypot(b.vx,b.vz)<.2)) {
    if (path.length>1 && pavementClear(ped,path[1],traffic,world)) path.shift();
    else ped.returnPath=undefined;
    return;
  }
  const dx = target.x - ped.x, dz = target.z - ped.z, distance = Math.hypot(dx, dz);
  const fraction = distance > 0 ? Math.min(1, ped.walkSpeed * dt / distance) : 0;
  const step = { x: ped.x + dx * fraction, z: ped.z + dz * fraction };
  const car = traffic.length ? blockingVehicle(step, traffic) : undefined;
  const playerInWay = player && distanceSq(step, player) < 1.16 ** 2 && distanceSq(step, player) < distanceSq(ped, player);
  if (distance > .01 && (car || playerInWay)) {
    const route = { a: ped, b: target, length: distance };
    const around = car ? !car.moving && aroundVehicle(ped, car.car, route, 1, traffic, world)
      : passingPath(ped, player!, .55, .55, traffic, world, route, 1);
    if (around) path.unshift(...around);
    else if (car && !car.moving) {
      const bypass=sidewalkDetour(ped,target,(a,b)=>pavementClear(a,b,traffic,world));
      if (bypass) path.splice(0,1,...bypass);
      else if (!ped.post) ped.returnPath=undefined;
    }
    ped.mode = 'idle'; ped.idleTimer = around ? .12 : .45;
    return;
  }
  if (approach(ped, target, dt, traffic, world, neighbors)) path.shift();
  else if (!ped.moving) {
    ped.mode = 'idle'; ped.idleTimer = .45; ped.returnPath = undefined;
    return;
  }
  if (!path.length) ped.returnPath = undefined;
}

/** Returning walkers and venue customers both travel continuously around static cover. */
function travelTo(ped: CrowdPedestrian, point: Vec2, dt: number, traffic: LocalTraffic, world: WorldDefinition, neighbors: Neighbors, player?: Vec2) {
  if (ped.idleTimer > 0) return;
  ped.mode = 'walk';
  if (!ped.returnPath?.length) {
    ped.returnPath = clearFootSegment(ped, point, world, PEDESTRIAN_RADIUS) ? [{ x: point.x, z: point.z }]
      : findFootRoute(ped, point, world, PEDESTRIAN_RADIUS).slice(1);
    if (!ped.returnPath.length) {
      ped.returnPath = undefined; ped.mode = 'idle'; ped.idleTimer = 1.2;
      return;
    }
  }
  followPath(ped, dt, traffic, world, neighbors, player);
}

type Reservations = Map<StreetMark, CrowdPedestrian>;
function resumePost(ped: CrowdPedestrian, post: StreetPost, dt: number, traffic: LocalTraffic, world: WorldDefinition, occupied: Reservations, neighbors: Neighbors, player?: Vec2) {
  const circuit = post.circuit, mark = circuit?.[ped.stopIndex] ?? post;
  if (distanceSq(ped, mark) > .0001) {
    travelTo(ped, mark, dt, traffic, world, neighbors, player);
    return;
  }
  ped.mode = 'idle'; ped.heading = mark.heading; ped.returnPath = undefined;
  if (!circuit) return;
  ped.dwell = Math.max(0, ped.dwell - dt);
  if (ped.dwell > 0) return;
  const index = (ped.stopIndex + 1) % circuit.length, next = circuit[index];
  if (occupied.has(next)) return;
  ped.leaving = circuit[ped.stopIndex];
  occupied.set(next, ped);
  ped.stopIndex = index; ped.dwell = next.dwell * (.9 + ped.phase * .035);
  travelTo(ped, next, dt, traffic, world, neighbors, player);
}
function pavementClear(from: Vec2, to: Vec2, traffic: LocalTraffic, world: WorldDefinition) {
  if (entersRoad(from,to.x,to.z,world) || !clearFootSegment(from,to,world,PEDESTRIAN_RADIUS)) return false;
  return !traffic.some(entry => crossesVehicle(from,to,entry.car,PEDESTRIAN_RADIUS));
}
/** Choose a continuous, clearance-tested diversion around a parked body or Mara. */
function passingPath(ped: CrowdPedestrian, obstacle: Vec2, halfWidth: number, halfLength: number, traffic: LocalTraffic, world: WorldDefinition, route = ped.route, direction = ped.direction) {
  const dx = (route.b.x - route.a.x) / route.length, dz = (route.b.z - route.a.z) / route.length;
  const center = (obstacle.x - route.a.x) * dx + (obstacle.z - route.a.z) * dz;
  const clearAt = clamp(center + direction * (halfLength + .85), 0, route.length);
  if ((clearAt - center) * direction < halfLength + .5) return;
  const end = routePosition(route, clearAt), side = (obstacle.x - ped.x) * dz - (obstacle.z - ped.z) * dx;
  const preferred = Math.abs(side) < .15 ? direction : side > 0 ? -1 : 1;
  for (const sign of [preferred, -preferred]) {
    const shift = side + sign * (halfWidth + .85);
    const path = [{ x: ped.x + dz * shift, z: ped.z - dx * shift },
      { x: end.x + dz * shift, z: end.z - dx * shift }, end];
    let from: Vec2 = ped;
    const clear = path.every(to => {
      if (!pavementClear(from,to,traffic,world)) return false;
      from = to; return true;
    });
    if (clear) return path;
  }
}
function aroundVehicle(ped: CrowdPedestrian, car: VehicleState, route: CrowdRoute, direction: 1 | -1, traffic: LocalTraffic, world: WorldDefinition) {
  const rx = (route.b.x - route.a.x) / route.length, rz = (route.b.z - route.a.z) / route.length;
  const across = Math.abs(rx * Math.cos(car.heading) + rz * Math.sin(car.heading));
  const along = Math.abs(rx * Math.sin(car.heading) - rz * Math.cos(car.heading));
  const spec = vehicleSpec(car);
  return passingPath(ped, car, (along * spec.width + across * spec.length) / 2,
    (along * spec.length + across * spec.width) / 2, traffic, world, route, direction);
}
function reserveMarks(crowd: CrowdPedestrian[], occupied: Reservations) {
  for (const ped of crowd) if (ped.health > 0 && ped.post?.circuit) {
    occupied.set(ped.post.circuit[ped.stopIndex], ped);
    if (ped.leaving && distanceSq(ped, ped.leaving) < 1.05 ** 2) occupied.set(ped.leaving, ped);
    else ped.leaving = undefined;
  }
}
/** Check progress along the itinerary rather than counting sidesteps as forward travel. */
function recoverFootway(ped: CrowdPedestrian, dt: number, flow: PedestrianFlow, traffic: LocalTraffic,
  world: WorldDefinition, neighbors: Neighbors, player?: Vec2) {
  const route=ped.route;
  const along=((ped.x-route.a.x)*(route.b.x-route.a.x)+(ped.z-route.a.z)*(route.b.z-route.a.z))/route.length;
  const rejoining=!!ped.rejoining;
  const progress=rejoining ? -Math.sqrt(distanceSq(ped,routePosition(route,clamp(along,0,route.length)))) : along*ped.direction;
  const sample=ped.walkingSample;
  if (!sample || sample.leg!==route || sample.direction!==ped.direction || sample.rejoining!==rejoining || progress-sample.progress>.5) {
    ped.walkingSample={leg:route,direction:ped.direction,rejoining,progress,elapsed:0};
    return;
  }
  sample.elapsed+=dt;
  if (sample.elapsed<2.2 || !flow.canPlan(ped)) return;
  sample.elapsed=0;
  const clear=(a:Vec2,b:Vec2) => {
    if (!pavementClear(a,b,traffic,world)) return false;
    const dx=b.x-a.x,dz=b.z-a.z, length=dx*dx+dz*dz;
    const passes=(c:Vec2,radius:number) => {
      const t=length ? clamp(((c.x-a.x)*dx+(c.z-a.z)*dz)/length,0,1) : 0;
      const gap=(a.x+dx*t-c.x)**2+(a.z+dz*t-c.z)**2;
      return gap>=Math.min(distanceSq(a,c),radius*radius)-1e-7 && (length>0 || gap>=radius*radius);
    };
    return (!player || passes(player,1.17)) && neighbors.every(b=>Math.hypot(b.vx,b.vz)>.32 || passes(b.person,1.1));
  };
  for (const advance of [5,9,14]) {
    const end=routePosition(route,clamp(along+ped.direction*advance,0,route.length));
    const path=sidewalkDetour(ped,end,clear);
    if (path?.length) {
      ped.returnPath=path; ped.idleTimer=0; ped.squeezeFor=1.3;
      return;
    }
  }
  // A corner or destination can stay occupied. Continue around the block if
  // its next leg is reachable, otherwise give up this direction and walk out.
  const plan=ped.itinerary, index=ped.leg+ped.direction;
  if (plan.closed || index>=0 && index<plan.legs.length) {
    const leg=(index+plan.legs.length)%plan.legs.length, next=plan.legs[leg];
    const end=routePosition(next,ped.direction>0 ? Math.min(4,next.length) : Math.max(0,next.length-4));
    const path=sidewalkDetour(ped,end,clear);
    if (path) { ped.route=next; ped.leg=leg; ped.returnPath=path; ped.idleTimer=0; return; }
  }
  ped.returnPath=undefined; ped.direction=ped.direction===1 ? -1 : 1; ped.idleTimer=.2;
}

function walkRoute(ped: CrowdPedestrian, dt: number, traffic: LocalTraffic, world: WorldDefinition,
  neighbors: Neighbors, occupied: Reservations, flow: PedestrianFlow, player?: Vec2): void {
  if (ped.squeezeFor) ped.squeezeFor=Math.max(0,ped.squeezeFor-dt);
  if (ped.post) { resumePost(ped, ped.post, dt, traffic, world, occupied, neighbors, player); return; }
  if (flow.isLocal(ped) && ped.route.length > 0 && !(ped.mode==='idle' && ped.idleTimer>1)) recoverFootway(ped,dt,flow,traffic,world,neighbors,player);
  if (ped.mode === 'idle' && ped.idleTimer > 0) return;
  if (ped.returnPath?.length) {
    ped.mode = 'walk';
    followPath(ped, dt, traffic, world, neighbors, player);
    return;
  }
  const route = ped.route, rx = (route.b.x - route.a.x) / route.length, rz = (route.b.z - route.a.z) / route.length;
  const projection = clamp((ped.x - route.a.x) * rx + (ped.z - route.a.z) * rz, 0, route.length);
  ped.progress = projection; ped.mode = 'walk';
  const nearX = route.a.x + rx * projection, nearZ = route.a.z + rz * projection;
  const offset = (ped.x - nearX) ** 2 + (ped.z - nearZ) ** 2;
  if (offset > 2.7 ** 2 || (ped.rejoining && offset > .14 ** 2)) {
    const advances = neighbors.length ? [3,6,9,0,-3] : [0,2,-2,5,-5];
    for (const along of advances) {
      const join=routePosition(route,clamp(projection+ped.direction*along,0,route.length));
      if (blockingVehicle(join,traffic) || (player && distanceSq(join,player)<1.2**2)
          || neighbors.some(b=>distanceSq(join,b.person)<1.1**2)
          || !clearFootSegment(join,join,world,PEDESTRIAN_RADIUS)) continue;
      travelTo(ped,join,dt,traffic,world,neighbors,player);
      return;
    }
    ped.mode='idle'; ped.idleTimer=.25;
    return;
  }
  ped.rejoining=false;
  const next = clamp(projection + ped.direction * ped.walkSpeed * dt, 0, route.length);
  const target = routePosition(route, next);
  const obstruction = traffic.length && blockingVehicle(target, traffic);
  if (obstruction) {
    if (!obstruction.moving) ped.returnPath = aroundVehicle(ped, obstruction.car, route, ped.direction, traffic, world);
    if (!ped.returnPath && !obstruction.moving && flow.canPlan(ped)) {
      const end=routePosition(route,clamp(projection+ped.direction*14,0,route.length));
      ped.returnPath=sidewalkDetour(ped,end,(a,b)=>pavementClear(a,b,traffic,world));
    }
    if (!ped.returnPath && !obstruction.moving) {
      ped.blockedTime = (ped.blockedTime ?? 0) + .35;
      if (ped.blockedTime >= 1.4) { ped.direction = ped.direction === 1 ? -1 : 1; ped.blockedTime = undefined; }
    }
    ped.mode = 'idle'; ped.idleTimer = .35; return;
  }
  if (player && distanceSq(target, player) < 1.6 && (player.x - ped.x) * rx * ped.direction + (player.z - ped.z) * rz * ped.direction > 0) {
    ped.returnPath = passingPath(ped, player, .55, .55, traffic, world);
    if (!ped.returnPath) {
      ped.blockedTime=(ped.blockedTime ?? 0)+.22;
      if (ped.blockedTime>1.4) { ped.direction=ped.direction===1 ? -1 : 1; ped.blockedTime=undefined; }
    }
    ped.mode = 'idle'; ped.idleTimer = .22; return;
  }
  if (neighbors.length || offset > .000001) {
    // Aim ahead along the leg. Forcing a sidestep back to its starting point
    // while someone still occupies the lane makes two walkers oscillate.
    const ahead = routePosition(route,clamp(projection + ped.direction * 3.4,0,route.length));
    const ax=ahead.x-ped.x, az=ahead.z-ped.z, length=Math.hypot(ax,az);
    const pace=ped.squeezeFor ? ped.walkSpeed*.65 : ped.walkSpeed;
    const step=Math.min(length,pace*dt);
    if (length > .001 && !walkAmong(ped,ax/length*step,az/length*step,traffic,world,neighbors,pace,Math.min(1.5,length/pace),ped.squeezeFor ? 1.08 : 1.48)) {
      ped.blockedTime=(ped.blockedTime ?? 0)+dt;
      if (ped.blockedTime>.45 && !ped.squeezeFor) ped.squeezeFor=1.1;
      if (ped.blockedTime > 1.8 + ped.phase*.12) {
        ped.direction=ped.direction===1 ? -1 : 1; ped.blockedTime=undefined;
      }
      return;
    }
    ped.progress=clamp((ped.x-route.a.x)*rx+(ped.z-route.a.z)*rz,0,route.length);
    const remaining = ped.direction > 0 ? route.length - ped.progress : ped.progress;
    if (remaining > .12 || distanceSq(ped, ped.direction > 0 ? route.b : route.a) > .55 ** 2) {
      ped.blockedTime=undefined; return;
    }
  } else {
    // The route itself was clearance tested when it was built.
    ped.x = target.x; ped.z = target.z; ped.heading = routeHeading(ped); ped.moving = true; ped.progress = next;
  }
  ped.blockedTime=undefined;
  if (!neighbors.length && offset <= .000001 && next !== 0 && next !== route.length) return;
  const plan = ped.itinerary, index = ped.leg + ped.direction;
  if (plan.closed || index >= 0 && index < plan.legs.length) {
    ped.leg = (index + plan.legs.length) % plan.legs.length; ped.route = plan.legs[ped.leg];
    ped.progress = ped.direction > 0 ? 0 : ped.route.length;
  } else {
    ped.direction = ped.direction === 1 ? -1 : 1; ped.mode = 'idle'; ped.idleTimer = .5 + ped.phase * .13; ped.moving = false;
  }
}
function flee(ped: CrowdPedestrian, dt: number, traffic: LocalTraffic, world: WorldDefinition, neighbors: Neighbors): void {
  const dx = ped.x - ped.panicFrom.x, dz = ped.z - ped.panicFrom.z;
  const heading = Math.hypot(dx, dz) > .05 ? Math.atan2(dx, -dz) : ped.heading;
  const side = Math.sin(ped.phase) < 0 ? -1 : 1, speed = 3.5 + ped.walkSpeed * .6;
  const roads = world.roads;
  const roadDepth = (x: number, z: number) => {
    let crossX = Infinity, crossZ = Infinity;
    for (const road of roads.vertical) crossX = Math.min(crossX, Math.abs(road - x));
    for (const road of roads.horizontal) crossZ = Math.min(crossZ, Math.abs(road - z));
    return Math.max(0, roads.width / 2 + .65 - crossX) + Math.max(0, roads.width / 2 + .65 - crossZ);
  };
  const depth = roadDepth(ped.x, ped.z);
  for (const angle of [0, side * .75, -side * .75, side * 1.5, -side * 1.5, side * 2.2, -side * 2.2]) {
    const direction = heading + angle;
    const stepX = Math.sin(direction) * speed * dt, stepZ = -Math.cos(direction) * speed * dt;
    // A fright on the pavement should not send a bystander into live traffic.
    if (roadDepth(ped.x + stepX, ped.z + stepZ) <= depth + 1e-7
      && walkAmong(ped, stepX, stepZ, traffic, world, neighbors,speed)) return;
  }
}
function respawn(ped: CrowdPedestrian, state: GameState, view?: ViewBounds): boolean {
  const random = crowdRandom(Math.imul(ped.generation + 1, 0x85ebca6b) ^ Math.floor(ped.phase * 100000));
  const progress = ped.route.length * (.15 + random() * .7), target = currentMark(ped) ?? routePosition(ped.route, progress);
  if (insideView(target, view) || distanceSq(target, state.player) < ACTIVE_RADIUS ** 2
    || state.vehicles.some(car => pointVehicleContact(target, .7, car))) return false;
  ped.generation++; ped.encounter = undefined; ped.activity = undefined; ped.alarm = undefined; ped.routineAfter = undefined; ped.checkedOn = undefined;
  ped.missingFriend = undefined; ped.glance = undefined; ped.streetPose = undefined;
  ped.rejoining = false; ped.walkingSample = undefined;
  Object.assign(ped, { x: target.x, z: target.z, health: 100, mode: ped.post ? 'idle' : 'walk', progress, vx: 0, vz: 0,
    damageCooldown: 0, knockdownTimer: 0, bodyTimer: 0, downTime: 0, panicTimer: 0, idleTimer: 0 });
  ped.engaged = false; ped.returnPath = undefined; ped.heading = currentMark(ped)?.heading ?? routeHeading(ped); ped.previous = { x: target.x, z: target.z, heading: ped.heading }; return true;
}

/** Fixed-step crowd simulation; visibility never gates whether an impact occurs. */
export function stepCrowd(state: GameState, dt: number, world: WorldDefinition, emit: CrowdEmit, view?: ViewBounds, input?: GameInput, motion: Vec2 = {x:0,z:0}, withStreetEvents = false): void {
  if (!Number.isFinite(dt) || dt <= 0) return;
  stepNightlifeCrowd(state, world, view);
  const neighborhood = thinkNeighborhood(state, world, dt, !!input?.horn);
  const localTraffic = indexTraffic(state.vehicles), onFoot = state.player.vehicleId || state.rail?.ride ? undefined : state.player;
  const target = input && aimedPedestrian(state, input, world);
  const occupied: Reservations = new Map();
  reserveMarks(state.crowd, occupied);
  const flow = new PedestrianFlow(state,dt);
  for (const ped of state.crowd) {
    ped.previous.x = ped.x; ped.previous.z = ped.z; ped.previous.heading = ped.heading; ped.moving = false;
    ped.engaged = false;
    if (ped.post?.activity === 'sit') {
      const resting = ped.mode === 'idle' && !ped.encounter?.covered && !ped.encounter?.fighting && distanceSq(ped, ped.post) < .0001;
      ped.seated = resting ? Math.min(1, ped.seated + dt * 2.6) : Math.max(0, ped.seated - dt * 4.8);
    }
    ped.damageCooldown = Math.max(0, ped.damageCooldown - dt); ped.idleTimer = Math.max(0, ped.idleTimer - dt);
    ped.panicTimer = Math.max(0, ped.panicTimer - dt); ped.knockdownTimer = Math.max(0, ped.knockdownTimer - dt);
    const call = state.disturbance.call;
    if (call?.witness === ped.id && (call.generation !== ped.generation || ped.health <= 0 || ped.mode === 'downed')) state.disturbance.call = undefined;
    if (ped.health <= 0) {
      ped.mode = 'dead'; ped.bodyTimer += dt; ped.downTime += dt; settle(ped, dt, world);
      if (ped.bodyTimer >= CROWD_BODY_SECONDS && distanceSq(ped, state.player) >= ACTIVE_RADIUS ** 2 && !insideView(ped, view)) respawn(ped, state, view);
      continue;
    }
    const traffic = localTraffic(ped);
    const neighbors = flow.around(ped);
    for (const bounds of traffic) {
      if (!bounds.moving) {
        if (ped.health>0 && ped.mode!=='downed') {
          const overlap=pointVehicleContact(ped, PEDESTRIAN_RADIUS, bounds.car);
          if (overlap) {
            const step=Math.min(overlap.depth+.001, 2.4*dt);
            moveClear(ped, overlap.nx*step, overlap.nz*step, world);
          }
        }
        continue;
      }
      const car = bounds.car;
      const contact = ped.x >= bounds.minX && ped.x <= bounds.maxX && ped.z >= bounds.minZ && ped.z <= bounds.maxZ
        ? sweptVehiclePedestrianContact(ped, PEDESTRIAN_RADIUS, car, { x: 0, z: 0 }, dt) : null;
      if (touchesHarvesterHeader(car, contact, PEDESTRIAN_RADIUS) && ped.damageCooldown === 0) {
        const caught = damageCivilian(state, ped, 100, 'vehicle', -Math.sin(car.heading), Math.cos(car.heading), 1,
          (type, key, extra) => emit(type, key, harvesterImpact(extra)), car.id, world);
        // The feeder draws inward instead of launching a body through the field.
        if (caught) {
          ped.vx = -Math.sin(car.heading) * 1.2; ped.vz = Math.cos(car.heading) * 1.2;
          captureHarvesterVictim(ped, car, state.time);
        }
        break;
      }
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
    const receivingAid = emergencyHoldsPatient(state, ped);
    if (ped.receivingAid && !receivingAid && ped.streetPose === 'kneel') ped.streetPose = undefined;
    ped.receivingAid = receivingAid;
    if (receivingAid && ped.mode === 'downed') ped.knockdownTimer = Math.max(.25, ped.knockdownTimer);
    if (ped.mode === 'downed' || ped.health <= 0) {
      if (state.disturbance.call?.witness === ped.id) state.disturbance.call = undefined;
      ped.encounter = undefined;
      ped.downTime += dt;
      settle(ped, dt, world);
      if (ped.health <= 0) ped.mode = 'dead';
      else if (ped.knockdownTimer === 0) { ped.mode = 'panic'; ped.panicTimer = Math.max(2.5, ped.panicTimer); }
      continue;
    }
    if (receivingAid) {
      ped.mode = 'idle'; ped.streetPose = 'kneel'; ped.activity = undefined;
      ped.vx = 0; ped.vz = 0; ped.encounter = undefined;
      continue;
    }
    if (state.disturbance.call?.witness === ped.id) {
      const call = state.disturbance.call;
      moveCaller(call, ped, dt, emit, (dx,dz)=>walkAmong(ped,dx,dz,traffic,world,neighbors,3.6));
      if (call.stalled > 5) state.disturbance.call = undefined;
      continue;
    }
    if (ped.id === CLUBGOER && state.palace && state.palace.phase !== 'finished') { ped.mode = 'idle'; ped.idleTimer = .3; continue; }
    if ((state.street.scene || state.street.aid) && sceneHolds(state,ped) && target !== ped) continue;
    if (ped.encounter || (onFoot && distanceSq(ped, onFoot) <= 25 * 25)) {
      ped.engaged = streetInteraction(state, ped, target, motion, dt, world, emit,
        (dx, dz) => walkAmong(ped, dx, dz, traffic, world, neighbors));
      if (ped.engaged) {
        ped.returnPath = undefined; ped.activity = undefined; ped.glance = undefined;
        continue;
      }
    }
    if (ped.glance) {
      if (ped.mode !== 'panic' && neighborhood.time < ped.glance.until) {
        ped.heading = Math.atan2(ped.glance.at.x - ped.x, ped.z - ped.glance.at.z);
        ped.mode = 'idle'; ped.idleTimer = .12; continue;
      }
      ped.glance = undefined;
    }
    if (ped.mode === 'panic') {
      ped.activity = undefined; ped.returnPath = undefined;
      if (ped.panicTimer > 0) {
        const sheltered = ped.alarm && takeShelter(ped, state, world, dt, (dx, dz) => walkAmong(ped, dx, dz, traffic, world, neighbors));
        if (!sheltered) flee(ped, dt, traffic, world, neighbors);
        continue;
      }
      ped.mode = 'walk'; ped.alarm = undefined; ped.idleTimer = 0; ped.vx = 0; ped.vz = 0;
      ped.rejoining=true; ped.walkingSample=undefined;
    }
    if (ped.activity && pursueActivity(ped, neighborhood, world, dt, (dx, dz) => walkAmong(ped, dx, dz, traffic, world, neighbors))) {
      ped.returnPath = undefined; continue;
    }
    walkRoute(ped, dt, traffic, world, neighbors, occupied, flow, onFoot);
  }
  const walk = (p: CrowdPedestrian, dx: number, dz: number) => walkClear(p,dx,dz,localTraffic(p),world);
  giveElbowRoom(neighborhood, dt, walk);
  const streetWalk = (p: CrowdPedestrian, dx: number, dz: number) => walkAmong(p,dx,dz,localTraffic(p),world,flow.around(p));
  if (withStreetEvents) {
    rememberNeighbors(state,world,emit);
    stepSamaritan(state,dt,world,emit,streetWalk,view);
    stepFavor(state,dt,world,emit,streetWalk);
  }
  for (const ped of state.crowd) {
    if (ped.heading === ped.previous.heading || ped.mode === 'downed' || ped.mode === 'dead') continue;
    ped.heading = turnBody(ped.previous.heading, ped.heading, dt, ped.mode === 'panic' ? 6 : 3.6);
  }
}
