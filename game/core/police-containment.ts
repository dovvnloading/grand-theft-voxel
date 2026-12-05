import { CITY_BOUNDS, districtAt } from '../city-content';
import { COUNTY_ROADS } from '../bellwether';
import { lowerCounty, regionAt } from '../regions/world';
import { HEIST_BUSY_STAGES } from '../heist-types';
import { policeUnitProfile } from '../police-fleet';
import { clearRouteSegment, worldCollisionIndex } from '../navigation';
import { resolveVehicleModel, vehicleDefinition } from '../vehicle-catalog';
import { CONTAINMENT, containmentLocalPoint, containmentStripEnd, createPoliceContainment,
  type ContainmentBlock, type PoliceContainmentState } from '../police-containment';
import { groundPoliceAssignments, policeCarHasFieldCrew } from './police-dispatch';
import { policeHuntEvidence } from './police-hunt';
import { cityCanStart } from './city-life';
import { armoredBusy } from './armored';
import { responseProfile } from './police-response';
import { ensurePoliceCrew } from './police-crew';
import { ensureVehicleDamage, type VehicleDamageTransition } from './vehicle-damage';
import { vehicleWheelLayout } from './vehicle-wheels';
import { pointVehicleContact, vehicleBounds, vehicleContact, vehicleObstacleContact } from './vehicle-footprint';
import type { GameEvent, GameInput, GameState, Vec2, VehicleState, ViewBounds, WantedState, WorldDefinition } from './types';

export { createPoliceContainment };
export type { ContainmentBlock, PoliceContainmentState };

export interface ContainmentVehicleRequest {
  id: string; modelId: string; position: Vec2; heading: number;
}
export interface PoliceContainmentHooks {
  /** Commit a real police car, or leave the world unchanged on failure. */
  spawn(request: ContainmentVehicleRequest, relief?: VehicleState): VehicleState | undefined;
  canPlace?(request: ContainmentVehicleRequest, relief?: VehicleState): boolean;
  emit(key: string, extra?: Partial<GameEvent>): void;
  wheelEvents(car: VehicleState, events: VehicleDamageTransition[]): void;
}
interface Observation {
  wanted: WantedState; tier: number; position: Vec2; time: number; speed: number;
  attemptAt: number; failedAt?: number;
}
interface Road { name: string; width: number; nodes: readonly Vec2[] }
interface RoadEntry {
  road: Road; index: number; point: Vec2; direction: 1 | -1; distance: number; alignment: number;
}
interface Site { position: Vec2; heading: number; width: number; name: string; distance: number }

const observations = new WeakMap<GameState, Observation>();
const roadCache = new WeakMap<WorldDefinition, Road[]>();
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const copy = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
// Vehicle convention: zero faces north (-Z), positive turns toward east (+X).
const heading = (a: Vec2, b: Vec2) => Math.atan2(b.x - a.x, a.z - b.z);
const angle = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const holdInput = (): GameInput => ({ throttle: 0, steer: 0, brake: 1, handbrake: true,
  moveX: 0, moveZ: 0, sprint: false, interact: false });
const warmup = (tier: number) => tier >= 5 ? 6 : tier >= 4 ? 9 : 12;

function stateFor(s: GameState): PoliceContainmentState { return s.containment ??= createPoliceContainment(); }
function groundSuspect(s: GameState): { speed: number; width: number } | undefined {
  if (s.wanted.hunt) {
    // The reported vehicle owns this plan even after an unseen change of ride.
    const evidence = policeHuntEvidence(s), subject = evidence?.subject;
    if (!evidence || subject?.kind !== 'vehicle' || subject.body === 'helicopter' || subject.body === 'watercraft') return;
    return { speed: evidence.speed, width: vehicleDefinition(subject.modelId)?.spec.width ?? 2 };
  }
  const car = s.vehicles.find(candidate => candidate.id === s.player.vehicleId);
  return car && car.health > 0 && !car.flight && !car.marine
    ? { speed: car.speed, width: resolveVehicleModel(car).spec.width } : undefined;
}
function inStreet(s: GameState): boolean {
  // A hidden swim cannot dissolve the perimeter around a reported road vehicle.
  return !s.recoveryTimer && s.player.health > 0 && !s.venue && !s.safehouse.inside
    && !s.yard && !s.rail?.ride && !s.lottery?.vacation.trip && (!!s.wanted.hunt || !s.player.swimming);
}
function pursuing(s: GameState): boolean {
  return containmentSceneEligible(s) && s.wanted.tier >= CONTAINMENT.minimumTier
    && (s.wanted.phase === 'alert' || s.wanted.phase === 'pursuit') && (s.wanted.dispatchIn ?? 0) <= 0;
}

/** Authored scenes retain their staging. Systemic escapes can use the street. */
function containmentSceneEligible(s: GameState): boolean {
  if (!inStreet(s)) return false;
  if (s.highWater && s.highWater.beat !== 'done' || s.regional?.storm || s.regional?.cargo
    || s.regional?.memorial?.active || s.regional?.pendingStatement || s.rare.active || s.industrial.active) return false;
  if (s.city.freeRoam || s.rampage.active || s.racing.active || s.city.active
    || armoredBusy(s) || HEIST_BUSY_STAGES.includes(s.heist.stage)) return true;
  return cityCanStart(s, true, true);
}

/** One existing ground slot, never an extra responder. Failed placement releases
 * the reservation after five attempts, so a wide camera cannot starve dispatch. */
export function containmentReservedSlots(s: GameState): number {
  const car = groundSuspect(s), state = stateFor(s);
  return pursuing(s) && !!car && car.speed >= 4 && s.time >= state.nextPlanAt
    && state.blocks.length < 3 && groundPoliceAssignments(s).length < responseProfile(s.wanted.tier).groundUnits
    && !state.blocks.some(block => block.phase !== 'withdrawing') ? 1 : 0;
}

function observe(s: GameState): Observation {
  const wanted = s.wanted, state = stateFor(s), stamp = wanted.sightedAt ?? -Infinity;
  let memory = observations.get(s);
  if (!memory || memory.wanted !== wanted || memory.tier !== wanted.tier) {
    if (memory?.wanted !== wanted) retirePoliceContainment(s);
    memory = { wanted, tier: wanted.tier, position: copy(wanted.lastKnown), time: stamp, speed: 0, attemptAt: 0 };
    observations.set(s, memory); state.eligibleTime = 0;
  } else if (stamp > memory.time && Number.isFinite(stamp)) {
    const elapsed = stamp - memory.time;
    const speed = elapsed > 0 && elapsed <= .75 ? gap(wanted.lastKnown, memory.position) / elapsed : 0;
    memory.speed = speed < 90 ? Math.max(speed, memory.speed * .85) : 0;
    memory.position = copy(wanted.lastKnown); memory.time = stamp;
  }
  return memory;
}

function offCamera(point: Vec2, s: GameState, view?: ViewBounds, padding = 18): boolean {
  return gap(point, s.player) >= CONTAINMENT.minimumDistance && (!view
    || point.x < view.minX - padding || point.x > view.maxX + padding
    || point.z < view.minZ - padding || point.z > view.maxZ + padding);
}
function cityRoads(w: WorldDefinition): Road[] {
  let roads = roadCache.get(w); if (roads) return roads;
  const minX = Math.max(w.bounds.minX, CITY_BOUNDS.minX), maxX = Math.min(w.bounds.maxX, CITY_BOUNDS.maxX);
  const minZ = Math.max(w.bounds.minZ, CITY_BOUNDS.minZ), maxZ = Math.min(w.bounds.maxZ, CITY_BOUNDS.maxZ);
  roads = [
    ...w.roads.vertical.filter(x => x >= minX && x <= maxX).map(x => ({ name: 'avenue', width: w.roads.width,
      nodes: [{ x, z: minZ }, { x, z: maxZ }] })),
    ...w.roads.horizontal.filter(z => z >= minZ && z <= maxZ).map(z => ({ name: 'cross street', width: w.roads.width,
      nodes: [{ x: minX, z }, { x: maxX, z }] })),
  ];
  roadCache.set(w, roads); return roads;
}
function roadsAt(p: Vec2, w: WorldDefinition): Road[] {
  const region = regionAt(p);
  if (region) return region.roads.filter(road => road.surface !== 'deck');
  if (lowerCounty(p)) return COUNTY_ROADS.filter(road => road.surface === 'paved');
  return cityRoads(w);
}
function project(point: Vec2, a: Vec2, b: Vec2): Vec2 {
  const dx = b.x - a.x, dz = b.z - a.z, lengthSq = dx * dx + dz * dz;
  const t = lengthSq > .001 ? clamp(((point.x - a.x) * dx + (point.z - a.z) * dz) / lengthSq, 0, 1) : 0;
  return { x: a.x + dx * t, z: a.z + dz * t };
}

/** Follow the observed street, never a hidden player's position or waypoint. */
function roadEntries(s: GameState, w: WorldDefinition): RoadEntry[] {
  const evidence = policeHuntEvidence(s);
  const at = evidence?.at ?? s.wanted.lastKnown, yaw = evidence ? evidence.heading : s.wanted.travelHeading;
  if (yaw === undefined || !Number.isFinite(yaw)) return [];
  const result: RoadEntry[] = [];
  for (const road of roadsAt(at, w)) {
    if (road.width < CONTAINMENT.minimumRoadWidth) continue;
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1], b = road.nodes[i], point = project(at, a, b), distance = gap(point, at);
      if (distance > road.width / 2 + 1.5) continue;
      const alignment = Math.cos(heading(a, b) - yaw), direction = alignment >= 0 ? 1 : -1;
      if (Math.abs(alignment) < .72) continue;
      result.push({ road, index: i - 1, point, direction, distance, alignment: Math.abs(alignment) });
    }
  }
  return result.sort((a, b) => b.alignment - a.alignment || a.distance - b.distance).slice(0, 3);
}
function alongRoad(entry: RoadEntry, distance: number): Site | undefined {
  let point = entry.point, index = entry.index, remaining = distance, lastYaw: number | undefined;
  for (let count = 0; count < entry.road.nodes.length; count++) {
    const end = entry.road.nodes[entry.direction > 0 ? index + 1 : index]; if (!end) return;
    const length = gap(point, end), yaw = heading(point, end);
    if (length > .01 && lastYaw !== undefined && Math.abs(angle(yaw, lastYaw)) > .72) return;
    if (length >= remaining) {
      if (length - remaining < 10 && entry.road.nodes.length > 2) return;
      return { position: { x: point.x + (end.x - point.x) * remaining / length,
        z: point.z + (end.z - point.z) * remaining / length }, heading: yaw,
        width: entry.road.width, name: entry.road.name, distance };
    }
    if (length > .01) lastYaw = yaw;
    remaining -= length; point = end; index += entry.direction;
  }
}
function nearJunction(site: Site, roads: readonly Road[]): boolean {
  for (const road of roads) for (let i = 1; i < road.nodes.length; i++) {
    const a = road.nodes[i - 1], b = road.nodes[i];
    if (Math.abs(Math.cos(heading(a, b) - site.heading)) > .94) continue;
    if (gap(project(site.position, a, b), site.position) < road.width / 2 + 11) return true;
  }
  return false;
}

function requestFits(s: GameState, w: WorldDefinition, request: ContainmentVehicleRequest): boolean {
  const model = vehicleDefinition(request.modelId); if (!model) return false;
  const pose = { ...request.position, heading: request.heading, kind: model.kind, modelId: model.id };
  const bounds = vehicleBounds(pose, .4), worldBounds = w.bounds;
  if (bounds.minX < worldBounds.minX || bounds.maxX > worldBounds.maxX
    || bounds.minZ < worldBounds.minZ || bounds.maxZ > worldBounds.maxZ) return false;
  const index = worldCollisionIndex(w);
  if (index.query(bounds.minX, bounds.minZ, bounds.maxX, bounds.maxZ)
    .some(box => vehicleObstacleContact(pose, box, .25))) return false;
  if (s.vehicles.some(other => vehicleContact(pose, other, 1))) return false;
  return !pointVehicleContact(s.player, 3, pose)
    && s.peds.every(actor => !pointVehicleContact(actor, 1, pose))
    && s.crowd.every(actor => !pointVehicleContact(actor, 1, pose));
}

function makeBlock(s: GameState, w: WorldDefinition, hooks: PoliceContainmentHooks,
  site: Site, view?: ViewBounds, relief?: VehicleState): ContainmentBlock | undefined {
  const state = stateFor(s), half = site.width / 2;
  const retainedIds = new Set([s.safehouse.garage?.id, s.checkpoint.vehicle.id, s.crownAccess?.stored?.id,
    ...s.vehicles.map(car => car.id), ...s.workshop.cars.map(car => car.id),
    ...Object.values(s.protagonists.poses).map(pose => pose.vehicleId)]);
  let serial = state.serial + 1;
  while (retainedIds.has(`containment-${serial}-car`)) serial++;
  const jurisdiction = lowerCounty(site.position) || regionAt(site.position)?.id === 'upper' ? 'county' : 'city';
  const modelId = jurisdiction === 'county' ? 'county-cruiser' : serial % 2 ? 'vesper-patrol' : 'fleetline-patrol';
  const model = vehicleDefinition(modelId); if (!model) return;
  const suspect = groundSuspect(s);
  const bypassWidth = Math.max(CONTAINMENT.minimumGap + .35, suspect ? suspect.width + .75 : 0);
  if (site.width < model.spec.length + bypassWidth + .8) return;
  const sides: (1 | -1)[] = serial % 2 ? [1, -1] : [-1, 1];
  for (const bypassSide of sides) {
    const block: ContainmentBlock = { id: `containment-${serial}`, position: copy(site.position), heading: site.heading,
      phase: 'forming', roadWidth: site.width, roadName: site.name, vehicleIds: [], spike: null,
      bypassSide, bypassWidth,
      createdAt: s.time, armedAt: s.time + CONTAINMENT.deploymentSeconds,
      expiresAt: s.time + CONTAINMENT.lifetimeSeconds, noticeUntil: s.time + 7, playerHit: false };
    const shift = -bypassSide * (half - .65 - model.spec.length / 2);
    const carAt = containmentLocalPoint(block, shift);
    const request: ContainmentVehicleRequest = { id: `${block.id}-car`, modelId, position: carAt,
      heading: site.heading + bypassSide * Math.PI / 2 };
    if (!offCamera(site.position, s, view, half + 18) || !offCamera(carAt, s, view, 12)
      || !requestFits(s, w, request) || hooks.canPlace && !hooks.canPlace(request, relief)) continue;
    const gapCenter = bypassSide * (half - block.bypassWidth / 2);
    if (!clearRouteSegment(containmentLocalPoint(block, gapCenter, -18), containmentLocalPoint(block, gapCenter, 18),
      w, block.bypassWidth / 2 - .1)) continue;
    if (!clearRouteSegment(containmentLocalPoint(block, -half + .4, -5.2),
      containmentLocalPoint(block, half - .4, -5.2), w, .25)) continue;
    const stripA = containmentLocalPoint(block, -bypassSide * (half - .7), -5.2);
    const stripB = containmentLocalPoint(block, bypassSide * (half - block.bypassWidth), -5.2);
    if (s.vehicles.some(car => gap(car, site.position) < Math.max(12, site.width))) continue;
    const car = hooks.spawn(request, relief); if (!car) continue;
    car.role = 'police'; car.driver = 'police'; car.siren = true;
    car.route = []; car.routeIndex = 0; car.aiTimer = 0; car.stuckTimer = 0; car.reverseTimer = 0;
    ensurePoliceCrew(car); block.vehicleIds.push(car.id);
    if (s.wanted.tier >= CONTAINMENT.spikeTier) block.spike = { a: stripA, b: stripB, active: false, extension: 0 };
    state.serial = serial;
    const district = districtAt(site.position.x, site.position.z);
    if (site.name === 'avenue' || site.name === 'cross street') block.roadName = `${district?.name ?? 'Vesper Bay'} ${site.name}`;
    hooks.emit('containment_deployed', { ref: block.id, x: block.position.x, z: block.position.z,
      value: s.wanted.tier, text: block.spike
        ? `Dispatch: tire strip on ${block.roadName}. A narrow lane remains open. Brake early or turn away.`
        : `Dispatch: roadblock on ${block.roadName}. Patrol across one lane. Find the opening or change streets.` });
    return block;
  }
}

function withdraw(s: GameState, block: ContainmentBlock): void {
  if (block.phase === 'withdrawing') return;
  block.phase = 'withdrawing'; block.withdrawAt = s.time;
  if (block.spike) block.spike.active = false;
  for (const id of block.vehicleIds) {
    const car = s.vehicles.find(candidate => candidate.id === id);
    if (car && (s.wanted.phase === 'clear' || s.wanted.phase === 'cooldown')) car.siren = false;
  }
}

/** Retract hazards immediately; cars and surviving crews remain physical. */
export function retirePoliceContainment(s: GameState): void {
  const state = stateFor(s);
  for (const block of state.blocks) withdraw(s, block);
  state.eligibleTime = 0;
}

function updateBlocks(s: GameState, dt: number, view?: ViewBounds): void {
  const state = stateFor(s);
  for (const block of state.blocks) {
    const cars = block.vehicleIds.map(id => s.vehicles.find(car => car.id === id)).filter((car): car is VehicleState => !!car);
    const lostLine = !cars.some(car => car.health > 0 && !car.damage?.burning && !car.policeCrew?.detached
      && car.driver !== 'player' && gap(car, block.position) < block.roadWidth / 2 + 5
      && car.policeCrew?.members.some(member => member.health > 0 && !['dead', 'missing'].includes(member.state)));
    if (!containmentSceneEligible(s) || s.wanted.phase === 'clear' || s.wanted.phase === 'cooldown'
      || s.wanted.tier < CONTAINMENT.minimumTier || block.spike && s.wanted.tier < CONTAINMENT.spikeTier
      || s.time >= block.expiresAt || lostLine) withdraw(s, block);
    const spike = block.spike;
    if (block.phase === 'withdrawing') {
      if (spike) { spike.active = false; spike.extension = Math.max(0, spike.extension - dt / CONTAINMENT.withdrawalSeconds); }
      continue;
    }
    if (spike) spike.extension = clamp((s.time - block.createdAt) / CONTAINMENT.deploymentSeconds, 0, 1);
    if (s.time >= block.armedAt) { block.phase = 'holding'; if (spike) spike.active = spike.extension >= 1; }
  }
  state.blocks = state.blocks.filter(block => block.phase !== 'withdrawing'
    || s.time - (block.withdrawAt ?? s.time) < CONTAINMENT.withdrawalSeconds
    || !offCamera(block.position, s, view, block.roadWidth + 18));
}

/** Reassign only an unseen, intact routine assignment. Its occupants have not
 * entered the street, and no owned/saved car or authored unit can be exchanged. */
function reliefAssignment(s: GameState, view?: ViewBounds): VehicleState | undefined {
  const protectedIds = new Set([s.player.vehicleId, s.safehouse.garage?.id, s.checkpoint.vehicle.id, s.crownAccess?.stored?.id,
    ...s.workshop.cars.map(car => car.id), ...s.lottery.ownedCars,
    ...Object.values(s.protagonists.poses).map(pose => pose.vehicleId)]);
  return s.vehicles.filter(car => /^(patrol-|containment-)/.test(car.id)
    && car.role === 'police' && car.driver === 'police' && car.health > 0 && !car.damage?.burning
    && !car.flight && !car.marine && !protectedIds.has(car.id) && !isContainmentVehicle(s, car)
    && car.policeCrew?.mode === 'aboard' && !car.policeCrew.detached
    && car.policeCrew.members.every(member => member.state === 'aboard' && member.health > 0)
    && ['city', 'county'].includes(policeUnitProfile(car.modelId).agency)
    && !policeCarHasFieldCrew(s, car) && gap(car, s.player) > 160 && offCamera(car, s, view, 24))
    .sort((a, b) => Number(b.id.startsWith('containment-')) - Number(a.id.startsWith('containment-'))
      || gap(b, s.player) - gap(a, s.player))[0];
}

/** Before ordinary dispatch. Actual player distance and speed only prevent
 * unsafe materialization; recent observations select the road. */
export function stepPoliceContainment(s: GameState, dt: number, w: WorldDefinition,
  hooks: PoliceContainmentHooks, view?: ViewBounds): void {
  if (!Number.isFinite(dt) || dt <= 0) return;
  dt = Math.min(dt, .05);
  const state = stateFor(s), observation = observe(s);
  updateBlocks(s, dt, view);
  const car = groundSuspect(s), evidence = policeHuntEvidence(s);
  if (!pursuing(s) || !car || car.speed < 4) {
    state.eligibleTime = 0; observation.failedAt = undefined; return;
  }
  state.eligibleTime += dt;
  if (state.eligibleTime < warmup(s.wanted.tier) || s.time < state.nextPlanAt
    || s.time < observation.attemptAt || state.blocks.some(block => block.phase !== 'withdrawing') || state.blocks.length >= 3) return;
  observation.attemptAt = s.time + 1; observation.failedAt ??= s.time;
  if (s.time - observation.failedAt >= 5) {
    state.nextPlanAt = s.time + 12; state.eligibleTime = 0; observation.failedAt = undefined; return;
  }
  if (s.time - (evidence?.observedAt ?? s.wanted.sightedAt ?? -Infinity) > CONTAINMENT.observationMaxAge
    || (evidence ? evidence.heading : s.wanted.travelHeading) === undefined) return;
  const assignments = groundPoliceAssignments(s).length, budget = responseProfile(s.wanted.tier).groundUnits;
  if (assignments > budget) return;
  const relief = assignments === budget ? reliefAssignment(s, view) : undefined;
  if (assignments === budget && !relief) return;
  const speed = evidence ? evidence.speed : Math.max(car.speed, observation.speed);
  const minimum = Math.max(CONTAINMENT.minimumDistance, speed * 3.4);
  if (minimum > CONTAINMENT.maximumDistance) return;
  const lastKnown = evidence?.at ?? s.wanted.lastKnown;
  const entries = roadEntries(s, w), roads = roadsAt(lastKnown, w), sites: Site[] = [];
  for (const entry of entries) for (let ahead = minimum; ahead <= CONTAINMENT.maximumDistance; ahead += 12) {
    const site = alongRoad(entry, ahead);
    if (site && gap(site.position, lastKnown) >= minimum * .9 && gap(site.position, s.player) >= minimum
      && !nearJunction(site, roads) && offCamera(site.position, s, view, site.width + 18)) sites.push(site);
  }
  for (const site of sites.slice(0, 18)) {
    const block = makeBlock(s, w, hooks, site, view, relief); if (!block) continue;
    state.blocks.push(block); state.nextPlanAt = block.expiresAt + CONTAINMENT.cooldownSeconds;
    state.eligibleTime = 0; observation.failedAt = undefined; return;
  }
}

export function isContainmentVehicle(s: GameState, car: VehicleState): boolean {
  return !!s.containment?.blocks.some(block => block.phase !== 'withdrawing' && block.vehicleIds.includes(car.id));
}

/** Brakes hold the real car. A ram can move it; theft restores player controls. */
export function containmentVehicleInput(s: GameState, car: VehicleState): GameInput | undefined {
  if (car.driver !== 'police' || car.health <= 0 || car.damage?.burning || car.policeCrew?.detached) return;
  const block = s.containment?.blocks.find(line => line.vehicleIds.includes(car.id));
  if (!block || block.phase === 'withdrawing' && (!block.spike || block.spike.extension <= 0)) return;
  car.stuckTimer = 0; car.reverseTimer = 0; return holdInput();
}

function wheelPoint(pose: Vec2 & { heading: number }, x: number, z: number): Vec2 {
  return { x: pose.x + Math.cos(pose.heading) * x - Math.sin(pose.heading) * z,
    z: pose.z + Math.sin(pose.heading) * x + Math.cos(pose.heading) * z };
}

/** Segment against the finite strip rectangle, including tire tread width. */
function crossesStrip(from: Vec2, to: Vec2, a: Vec2, b: Vec2, padding: number): boolean {
  const length = gap(a, b); if (length < .01) return false;
  const ux = (b.x - a.x) / length, uz = (b.z - a.z) / length;
  const local = (p: Vec2) => ({ x: (p.x - a.x) * ux + (p.z - a.z) * uz,
    z: -(p.x - a.x) * uz + (p.z - a.z) * ux });
  const p = local(from), q = local(to), half = CONTAINMENT.stripWidth / 2 + padding;
  let enter = 0, leave = 1;
  for (const [origin, delta, min, max] of [[p.x, q.x - p.x, -padding, length + padding],
    [p.z, q.z - p.z, -half, half]]) {
    if (Math.abs(delta) < 1e-8) { if (origin < min || origin > max) return false; }
    else {
      const t0 = (min - origin) / delta, t1 = (max - origin) / delta;
      enter = Math.max(enter, Math.min(t0, t1)); leave = Math.min(leave, Math.max(t0, t1));
      if (enter > leave) return false;
    }
  }
  return true;
}

/** After movement/collision resolution. Only the tire crossing the strip is
 * punctured; no hull, engine, lamp or opposite-wheel damage is manufactured. */
export function stepContainmentContacts(s: GameState, hooks: PoliceContainmentHooks): void {
  if (!containmentSceneEligible(s) || s.wanted.phase === 'clear' || s.wanted.phase === 'cooldown') return;
  for (const block of s.containment?.blocks ?? []) {
    const spike = block.spike;
    if (!spike?.active || block.phase !== 'holding' || s.wanted.tier < CONTAINMENT.spikeTier) continue;
    const end = containmentStripEnd(spike);
    for (const car of s.vehicles) {
      if (car.flight || car.marine || car.health <= 0) continue;
      const displacement = gap(car.previous, car);
      if (displacement > 12 || gap(car, block.position) > block.roadWidth + resolveVehicleModel(car).spec.length + displacement) continue;
      const layout = vehicleWheelLayout(car); if (!layout.length) continue;
      const turns = Math.abs(angle(car.heading, car.previous.heading));
      const pieces = Math.max(1, Math.ceil(turns / .09)), events: VehicleDamageTransition[] = [];
      for (const wheel of layout) {
        if (wheel.solid || car.damage?.wheels?.find(saved => saved.id === wheel.id)?.punctured) continue;
        let before = wheelPoint(car.previous, wheel.x, wheel.z), touched = false;
        for (let piece = 1; piece <= pieces && !touched; piece++) {
          const f = piece / pieces;
          const pose = { x: car.previous.x + (car.x - car.previous.x) * f,
            z: car.previous.z + (car.z - car.previous.z) * f,
            heading: car.previous.heading + angle(car.heading, car.previous.heading) * f };
          const after = wheelPoint(pose, wheel.x, wheel.z);
          touched = crossesStrip(before, after, spike.a, end, .1); before = after;
        }
        if (!touched) continue;
        const condition = ensureVehicleDamage(car).wheels!.find(saved => saved.id === wheel.id)!;
        condition.punctured = true; condition.integrity = Math.min(condition.integrity, .3);
        condition.pressure = Math.min(condition.pressure, .62);
        events.push({ wheelId: condition.id, kind: 'puncture' });
      }
      if (!events.length) continue;
      hooks.wheelEvents(car, events);
      if (car.id === s.player.vehicleId && !block.playerHit) {
        block.playerHit = true;
        hooks.emit('containment_tires', { ref: block.id, x: car.x, z: car.z, value: events.length,
          text: 'Tire strip hit. Ease off, countersteer and find a repair when the pursuit clears.' });
      }
    }
  }
}
