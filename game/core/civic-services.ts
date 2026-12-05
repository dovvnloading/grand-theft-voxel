import { districtAt } from '../city-content';
import { CIVIC_MODELS, CIVIC_TUNING as T } from '../civic-content';
import { trafficJunctions } from '../traffic-controls';
import { vehicleSpec } from '../vehicle-catalog';
import { createActor } from './actors';
import { crimeAvailable } from './city-crime';
import { hasCombatStatus } from './combat';
import { clearFootSegment } from './foot-navigation';
import { snapshotSuspect } from './police-identification';
import { isAmbientTrafficDriver } from './traffic-personality';
import { trafficJunctionHasCommittedTraffic } from './traffic-controls';
import { trafficAngle } from './traffic-routing';
import { vehicleBounds, vehicleExitPositions } from './vehicle-footprint';
import { streetLineOfSight } from './street-senses';
import { alongOf, between, choose, curbOffset, driving, exitRoute, face, findApproach, findRoadSite, footClear, footSpot,
  forgetDrive, gap, incidentDriveInput, junctionClearance, laneSide, modelPose, modelSize,
  offsetOf, playerPosition, point, poseClear, probeVehicle, protectedPoint, roadFrame, roadPoint, roll, startDrive, stopDrive,
  travelHeading, unseen, walk, weighted } from './world-incident-kit';
import type { IncidentRoad } from './world-incident-types';
import type { WorldIncidentHooks, WorldIncidentSpawn } from './world-incidents';
import type { CivicCollection, CivicCrew, CivicFamily, CivicPhase, CivicProgress, CivicScene, CivicState } from './civic-types';
import type { DamageImpact, GameInput, GameState, NpcState, Vec2, VehicleState, ViewBounds, WorldDefinition } from './types';

const CAR_PREFIX = 'civic-car-', CREW_PREFIX = 'civic-crew-';
const BRAKE: GameInput = { throttle: 0, steer: 0, brake: 1, handbrake: false, moveX: 0, moveZ: 0, sprint: false, interact: false };
export type CivicHooks = Pick<WorldIncidentHooks, 'emit' | 'spawnVehicle' | 'report'>;
type Hooks = CivicHooks;
interface Context { s: GameState; state: CivicState; scene: CivicScene; w: WorldDefinition; h: Hooks; dt: number; view?: ViewBounds }

export function createCivicState(seed: number, progress?: CivicProgress): CivicState {
  return { rng: progress?.rng ?? ((seed ^ 0x62c18e37) >>> 0), serial: progress?.serial ?? 0,
    cooldown: Math.max(T.firstGrace, progress?.cooldown ?? 0), transitCooldown: Math.max(T.firstAmbulance, progress?.transitCooldown ?? 0),
    recent: [...progress?.recent ?? []], completed: progress?.completed ?? 0, scenes: [], nextThink: 0, strays: [], serviced: [] };
}
export function snapshotCivicServices(state: CivicState): CivicProgress {
  return { rng: state.rng >>> 0, serial: state.serial, cooldown: Math.max(0, state.cooldown),
    transitCooldown: Math.max(0, state.transitCooldown), recent: [...state.recent], completed: state.completed };
}
const carFor = (s: GameState, scene: CivicScene) => s.vehicles.find(car => car.id === scene.vehicleId);
const actorFor = (s: GameState, crew: CivicCrew) => s.peds.find(actor => actor.id === crew.id);
const stationary = (car: VehicleState) => Math.hypot(car.vx, car.vz) < .35;
const able = (s: GameState, actor: NpcState | undefined): actor is NpcState => !!actor && actor.health > 0
  && actor.mode !== 'downed' && actor.mode !== 'safe' && actor.mode !== 'retreat'
  && actor.stunTimer <= 0 && !(actor.reaction && actor.reaction.time > 0) && !hasCombatStatus(s, actor.id, 'stun');
function retained(s: GameState, car: VehicleState): boolean {
  return s.player.vehicleId === car.id || ['player', 'mara', 'kian'].includes(car.driver ?? '') || s.checkpoint?.vehicle?.id === car.id
    || s.checkpoint?.protagonistVehicles?.some(vehicle => vehicle.id === car.id) === true || s.safehouse.garage?.id === car.id
    || s.crownAccess?.stored?.id === car.id || s.workshop.cars.some(other => other.id === car.id)
    || Object.values(s.protagonists.poses).some(pose => pose.vehicleId === car.id);
}
function phase(scene: CivicScene, next: CivicPhase): void { scene.phase = next; scene.phaseTime = 0; }
function cue(c: Context, key: string, at: Vec2): void { c.h.emit('vehicle', `civic_${key}`, { x: at.x, z: at.z }); }
function carPoint(car: VehicleState, forward: number, right = 0): Vec2 {
  return { x: car.x + Math.sin(car.heading) * forward + Math.cos(car.heading) * right,
    z: car.z - Math.cos(car.heading) * forward + Math.sin(car.heading) * right };
}
function available(s: GameState): boolean {
  return crimeAvailable(s) && !s.noScript?.active && !s.venue && !s.industrial.active && !s.businesses.active && !s.racing.active
    && !s.rare.active && !s.rampage.active && !s.rail?.ride && !s.lottery.vacation.trip
    && s.wanted.phase === 'clear' && !s.trafficLaw?.stop && !s.street.scene && !s.street.ride && !s.street.aid;
}
function reservations(s: GameState, state: CivicState): Vec2[] {
  return [...state.scenes.map(scene => scene.origin), ...state.serviced.filter(site => site.until > s.time).map(site => site.at),
    ...(s.worldIncidents?.scene ? [s.worldIncidents.scene.origin] : []),
    ...(s.emergency?.incidents ?? []).filter(call => !['departing', 'withdrawn'].includes(call.phase)).map(call => call.position)];
}
function makeScene(state: CivicState, family: CivicFamily, road: IncidentRoad, origin: Vec2, stand: Vec2): CivicScene {
  return { id: state.serial + 1, family, phase: 'dispatch', phaseTime: 0, elapsed: 0, origin: point(origin), road: { ...road },
    stand: point(stand), approach: roadPoint(road, alongOf(road, stand) - road.direction * 22, road.side * 3),
    heading: travelHeading(road.axis, road.direction), vehicleId: null, crew: [], dispatchAt: 0, retryAt: 0,
    interrupted: false, reported: false, work: 0, lastCue: -99, cones: [] };
}

/** Reserve the whole prop footprint, including an open cabinet door. */
function propClear(s: GameState, at: Vec2, w: WorldDefinition, halfX: number, halfZ: number): boolean {
  const corners = [{ x: at.x - halfX, z: at.z - halfZ }, { x: at.x + halfX, z: at.z - halfZ },
    { x: at.x + halfX, z: at.z + halfZ }, { x: at.x - halfX, z: at.z + halfZ }];
  return footClear(s, at, w) && corners.every((corner, i) => footClear(s, corner, w)
    && clearFootSegment(corner, corners[(i + 1) % corners.length], w, .15));
}
function towardRoad(scene: CivicScene, at: Vec2, distance: number): Vec2 {
  return scene.road.axis === 'x' ? { x: at.x, z: at.z - scene.road.side * distance }
    : { x: at.x - scene.road.side * distance, z: at.z };
}

// Plan the whole round before allocating a visible actor or vehicle.
function sanitationSite(s: GameState, state: CivicState, w: WorldDefinition, view?: ViewBounds): CivicScene | undefined {
  const site = findRoadSite(s, state, w, view, 20, reservations(s, state));
  if (!site) return;
  const road = site.road, size = modelSize(CIVIC_MODELS.sanitation), stops: CivicCollection[] = [];
  for (let index = 0; index < 3; index++) {
    const along = road.along + road.direction * (index - 1) * 7.5;
    const stand = roadPoint(road, along, road.side * curbOffset(size.width));
    const bin = footSpot(s, road, along - road.direction * (size.length / 2 + 1.2), road.side * 8.1, w, stops);
    const binCenter = bin && roadPoint(road, alongOf(road, bin), offsetOf(road, bin) + road.side * .72);
    if (!bin || !binCenter || !propClear(s, binCenter, w, .46, .46) || !unseen(s, bin, view, w)
      || !poseClear(s, modelPose(CIVIC_MODELS.sanitation, stand, travelHeading(road.axis, road.direction)), w)) return;
    const bags = index === 1 ? 2 : 1;
    stops.push({ ...bin, bags, initialBags: bags, stand, collected: false });
  }
  const scene = makeScene(state, 'sanitation', road, roadPoint(road, road.along, road.side * 8.1), stops[0].stand);
  scene.collection = { stops, index: 0, loaded: 0, compact: 0 };
  return scene;
}
function signalSite(s: GameState, state: CivicState, w: WorldDefinition, view?: ViewBounds): CivicScene | undefined {
  const p = playerPosition(s), avoid = reservations(s, state);
  const options = trafficJunctions(w).filter(junction => junction.kind === 'signal' && districtAt(junction.x, junction.z)
    && gap(junction, p) >= 72 && gap(junction, p) <= 175 && unseen(s, junction, view, w)
    && !protectedPoint(junction, w, 38) && avoid.every(at => gap(at, junction) > 100));
  while (options.length) {
    const junction = choose(state, options); options.splice(options.indexOf(junction), 1);
    for (const axis of roll(state) < .5 ? ['x', 'z'] as const : ['z', 'x'] as const) for (const direction of [1, -1] as const) {
      const side = laneSide(axis, direction), along = (axis === 'x' ? junction.x : junction.z) - direction * 27;
      const road: IncidentRoad = { axis, line: axis === 'x' ? junction.z : junction.x, along, direction, side };
      const stand = roadPoint(road, along, side * curbOffset(modelSize(CIVIC_MODELS['signal-repair']).width));
      const cabinet = footSpot(s, road, along + direction * 15, side * 8.4, w);
      if (!cabinet || !propClear(s, cabinet, w, axis === 'x' ? 1.6 : 1.15, axis === 'x' ? 1.15 : 1.6)
        || !unseen(s, cabinet, view, w) || !poseClear(s, modelPose(CIVIC_MODELS['signal-repair'], stand, travelHeading(axis, direction)), w)) continue;
      const scene = makeScene(state, 'signal-repair', road, junction, stand);
      if (!footClear(s, towardRoad(scene, cabinet, 1.05), w)) continue;
      scene.dispatchAt = between(state, 5, 10);
      scene.signal = { junctionId: junction.id, state: 'failed', cabinet, clearance: 0 };
      return scene;
    }
  }
}

// ---- Staging and physical ownership ----
function trafficStopSite(s: GameState, state: CivicState, w: WorldDefinition, h: Hooks,
  view?: ViewBounds): CivicScene | undefined {
  const p = playerPosition(s), avoid = reservations(s, state);
  const candidates = s.vehicles.filter(car => /^traffic-\d+$/.test(car.id) && isAmbientTrafficDriver(car)
    && !retained(s, car) && !car.flight && !car.marine && car.health > 75 && !car.damage?.burning
    && (!car.traffic || car.traffic.mood === 'calm') && car.speed >= 2 && car.speed <= 12
    && vehicleSpec(car).length <= 6
    && gap(car, p) > 68 && gap(car, p) < 165 && car.route.length >= 2
    && districtAt(car.x, car.z) && avoid.every(at => gap(at, car) > 85));
  for (let attempt = 0; attempt < 12 && candidates.length; attempt++) {
    const subject = choose(state, candidates); candidates.splice(candidates.indexOf(subject), 1);
    const road = roadFrame(subject, w), d = road.direction, heading = travelHeading(road.axis, d);
    if (Math.abs(trafficAngle(subject.heading, heading)) > .12 || Math.abs(offsetOf(road, subject) - road.side * 3) > 1.2
      || junctionClearance(road, road.along, w) < 28 || junctionClearance(road, road.along + d * 14, w) < 25
      || junctionClearance(road, road.along - d * 14, w) < 16) continue;
    const model = CIVIC_MODELS['traffic-stop'], size = modelSize(model), length = vehicleSpec(subject).length;
    const subjectStand = roadPoint(road, road.along + d * 14, road.side * curbOffset(vehicleSpec(subject).width));
    const stand = roadPoint(road, road.along + d * (14 - length / 2 - size.length / 2 - 3.5), road.side * curbOffset(size.width));
    const spawn = roadPoint(road, road.along - d * 14, road.side * 3);
    if (protectedPoint(subjectStand, w, 30) || !unseen(s, spawn, view, w)
      || !poseClear(s, modelPose(subject.modelId, subjectStand, heading), w, [subject.id])
      || !poseClear(s, modelPose(model, stand, heading), w, [subject.id])
      || !poseClear(s, modelPose(model, spawn, heading), w)) continue;
    const window = carPoint({ ...subject, ...subjectStand, heading }, .55, vehicleSpec(subject).width / 2 + 1);
    if (!footClear(s, window, w)) continue;
    const scene = makeScene(state, 'traffic-stop', road, subjectStand, stand);
    const patrol = h.spawnVehicle({ id: `${CAR_PREFIX}${scene.id}`, modelId: model, position: spawn, heading,
      context: { source: 'emergency', service: 'police', tier: 1 } });
    if (!patrol) continue;
    scene.vehicleId = patrol.id;
    scene.stop = { vehicleId: subject.id, route: subject.route.map(point), routeIndex: subject.routeIndex,
      stand: subjectStand, released: false, stage: 'following', initialHealth: subject.health, stageTime: 0 };
    patrol.role = 'mission'; patrol.siren = false; patrol.beacons = true;
    subject.role = 'mission';
    addCrew(s, scene, patrol, 'officer', 1);
    startDrive(s, subject, [point(subject), roadPoint(road, road.along + d * 6, road.side * 4), subjectStand], 'arrive', w, 7);
    // Use the full approach to move curbward. With a long civilian car, the
    // old last two bends were only 0.1 m apart longitudinally: a sideways turn.
    startDrive(s, patrol, [point(patrol), roadPoint(road, alongOf(road, stand) - d * 10, road.side * 4.1),
      roadPoint(road, alongOf(road, stand) - d * 4, offsetOf(road, stand)), stand], 'arrive', w, 9);
    phase(scene, 'inbound');
    h.emit('vehicle', 'civic_stop_chirp', { x: patrol.x, z: patrol.z });
    return scene;
  }
}

/** A medical transit crosses a road near the player; it creates no invented
 * patient and never stops at an invisible destination. Both ends are routed. */
function ambulanceSite(s: GameState, state: CivicState, w: WorldDefinition): CivicScene | undefined {
  const p = playerPosition(s), roads: IncidentRoad[] = [];
  for (const [axis, lines] of [['x', w.roads.horizontal], ['z', w.roads.vertical]] as const) for (const line of lines) {
    if (Math.abs((axis === 'x' ? p.z : p.x) - line) > 40) continue;
    for (const direction of [1, -1] as const) roads.push({ axis, line, along: axis === 'x' ? p.x : p.z,
      direction, side: laneSide(axis, direction) });
  }
  while (roads.length) {
    const road = choose(state, roads); roads.splice(roads.indexOf(road), 1);
    const at = roadPoint(road, road.along + road.direction * 20, road.side * 3);
    if (!districtAt(at.x, at.z) || !poseClear(s, modelPose(CIVIC_MODELS.ambulance, at, travelHeading(road.axis, road.direction)), w)) continue;
    return makeScene(state, 'ambulance', road, at, at);
  }
}

function ride(actor: NpcState, car: VehicleState): void {
  actor.mode = 'riding'; actor.vehicleId = car.id; actor.x = car.x; actor.z = car.z; actor.heading = car.heading;
  actor.previous = { x: car.x, z: car.z, heading: car.heading }; actor.moving = false; actor.path = []; actor.pathIndex = 0;
}
function addCrew(s: GameState, scene: CivicScene, car: VehicleState, role: CivicCrew['role'], count: number): void {
  for (let i = 0; i < count; i++) {
    const actor = createActor(`${CREW_PREFIX}${scene.id}-${i}`, 'incident-local', car, car.heading);
    ride(actor, car); s.peds.push(actor);
    scene.crew.push({ id: actor.id, role, task: 'riding', timer: 0, home: point(car), carrying: false, working: false });
  }
}
function spawnService(c: Context): void {
  const { s, state, scene, w, h, view } = c;
  if (scene.vehicleId || scene.elapsed < scene.dispatchAt || scene.elapsed < scene.retryAt) return;
  scene.retryAt = scene.elapsed + 4;
  const model = CIVIC_MODELS[scene.family];
  const finish = [roadPoint(scene.road, alongOf(scene.road, scene.stand) - scene.road.direction * 8,
    scene.road.side * (scene.family === 'ambulance' ? 3 : 4.1)), scene.stand];
  const found = findApproach(s, state, w, view, model, scene.approach, finish);
  if (!found) return;
  const context: WorldIncidentSpawn['context'] = scene.family === 'ambulance'
    ? { source: 'emergency', service: 'medical', tier: 1 }
    : { source: 'mission', tag: scene.family === 'sanitation' ? 'sanitation' : 'utility' };
  const car = h.spawnVehicle({ id: `${CAR_PREFIX}${scene.id}`, modelId: model, position: found.at, heading: found.heading, context });
  if (!car) return;
  scene.vehicleId = car.id; car.role = scene.family === 'ambulance' ? 'emergency' : 'mission';
  car.siren = scene.family === 'ambulance'; car.beacons = scene.family !== 'ambulance';
  if (scene.family === 'signal-repair') car.color = 0x84909c;
  if (scene.family !== 'ambulance') addCrew(s, scene, car, scene.family === 'sanitation' ? 'sanitation' : 'technician', scene.family === 'sanitation' ? 1 : 2);
  const route = scene.family === 'ambulance'
    ? [...found.route, ...exitRoute(probeVehicle(model, scene.stand, scene.heading), scene.road, scene.road.direction, w).slice(1)]
    : found.route;
  startDrive(s, car, route, scene.family === 'ambulance' ? 'leave' : 'arrive', w, scene.family === 'ambulance' ? 16 : 9);
  phase(scene, 'inbound');
}

function clearExit(s: GameState, actor: NpcState, car: VehicleState, w: WorldDefinition, reserved: readonly Vec2[] = []): Vec2 | undefined {
  if (!stationary(car)) return;
  // Index 1 is the passenger/right side: the curb in right-hand traffic.
  const exits = vehicleExitPositions(car);
  return [exits[1], exits[0], exits[2], exits[3]].find(at => footClear(s, at, w, [car.id])
    && clearFootSegment(car, at, w, .3) && (s.player.vehicleId !== null || gap(at, s.player) > 1.1)
    && s.crowd.every(ped => ped.health <= 0 || gap(ped, at) > 1.1)
    && reserved.every(other => gap(other, at) > 1.3));
}
function exitAt(actor: NpcState, car: VehicleState, at: Vec2): void {
  actor.x = at.x; actor.z = at.z; actor.heading = car.heading;
  actor.previous = { x: at.x, z: at.z, heading: car.heading };
  actor.mode = actor.health > 0 ? 'waiting' : 'downed'; actor.vehicleId = null;
  actor.moving = false; actor.path = []; actor.pathIndex = 0; actor.repathTimer = 0;
}
function deploy(c: Context, car: VehicleState): boolean {
  const exits: { crew: CivicCrew; actor: NpcState; at: Vec2 }[] = [];
  for (const crew of c.scene.crew) {
    const actor = actorFor(c.s, crew);
    if (!actor || actor.mode !== 'riding') continue;
    const at = clearExit(c.s, actor, car, c.w, exits.map(exit => exit.at));
    if (!at) return false;
    exits.push({ crew, actor, at });
  }
  for (const { crew, actor, at } of exits) {
    exitAt(actor, car, at); crew.task = c.scene.collection ? 'to-bin' : 'to-work'; crew.home = point(at);
  }
  if (exits.length) cue(c, 'door', car);
  return true;
}
function syncRiders(s: GameState): void {
  for (const actor of s.peds) {
    if (!actor.id.startsWith(CREW_PREFIX) || actor.mode !== 'riding') continue;
    const car = s.vehicles.find(vehicle => vehicle.id === actor.vehicleId);
    if (!car) { actor.mode = actor.health > 0 ? 'waiting' : 'downed'; actor.vehicleId = null; continue; }
    actor.x = car.x; actor.z = car.z; actor.heading = car.heading;
    actor.previous = { x: car.x, z: car.z, heading: car.heading }; actor.moving = false;
  }
}

/** Restore the driver's own circuit, never a new owner's controls. The
 * borrowed civilian vehicle is never deleted by a service scene. */
function releaseSubject(s: GameState, scene: CivicScene): void {
  const stop = scene.stop;
  if (!stop || stop.released) return;
  const car = s.vehicles.find(vehicle => vehicle.id === stop.vehicleId);
  stop.released = true; stop.releasedAt = scene.elapsed;
  if (!car) return;
  forgetDrive(car);
  if (retained(s, car) || car.driver !== 'traffic' && car.driver !== null) return;
  car.route = stop.route.map(point); car.routeIndex = stop.routeIndex;
  car.stuckTimer = car.reverseTimer = 0;
  car.role = car.health > 0 ? 'traffic' : 'parked'; car.driver = car.health > 0 && !car.damage?.burning ? 'traffic' : null;
}
function credit(c: Context): void {
  if (c.scene.credited || c.scene.interrupted) return;
  c.scene.credited = true; c.state.completed = Math.min(999_999, c.state.completed + 1);
}
/** Interrupted loads fall where the worker is. Moving a bag out of a bin
 * never counts as collection; only the completed hopper cycle increments it. */
function dropLoad(s: GameState, scene: CivicScene, crew: CivicCrew): void {
  const actor = actorFor(s, crew), collection = scene.collection;
  const lifted = crew.task === 'lift' && 1 - crew.timer / T.pickupSeconds > .38;
  if ((crew.carrying || lifted) && actor && collection) {
    const stop = collection.stops[collection.index];
    if (stop && stop.bags > 0) {
      stop.bags--; stop.collected = false;
      (collection.dropped ??= []).push(point(actor));
    }
  }
  crew.carrying = false; crew.working = false;
  if (lifted) crew.task = 'return';
}
function beginBoarding(c: Context): void {
  phase(c.scene, 'boarding');
  if (c.scene.signal?.opened) {
    const lead = c.scene.crew[0] && actorFor(c.s, c.scene.crew[0]);
    if (able(c.s, lead) && gap(lead, c.scene.signal.cabinet) < 1.5) c.scene.signal.opened = false;
  }
  for (const crew of c.scene.crew) { dropLoad(c.s, c.scene, crew); if (crew.task !== 'flee') crew.task = 'to-car'; }
}
function depart(c: Context, car: VehicleState): void {
  if (c.scene.claimed || retained(c.s, car)) { phase(c.scene, 'cleared'); return; }
  car.siren = false; car.beacons = false; car.workLights = false; c.scene.cones = [];
  const road = roadFrame(car, c.w);
  if (!startDrive(c.s, car, exitRoute(car, road, road.direction, c.w), 'leave', c.w, 10)) car.driver = null;
  phase(c.scene, 'departing');
}
function flee(c: Context, crew: CivicCrew): void {
  const actor = actorFor(c.s, crew);
  dropLoad(c.s, c.scene, crew); crew.task = 'flee';
  if (!actor || actor.mode === 'riding') return;
  const along = alongOf(c.scene.road, actor), p = playerPosition(c.s);
  const direction = along >= alongOf(c.scene.road, p) ? 1 : -1;
  crew.home = roadPoint(c.scene.road, along + direction * 30, c.scene.road.side * 8.2);
}
function withdraw(c: Context): void {
  const { scene, s } = c;
  if (scene.interrupted) return;
  scene.interrupted = true;
  // An interrupted restart returns to a usable all-way stop, never a
  // permanent red hold after its technicians have withdrawn.
  if (scene.signal?.state === 'testing') { scene.signal.state = 'failed'; scene.signal.clearance = 0; }
  if (scene.collection) scene.collection.compact = 0;
  for (const crew of scene.crew) dropLoad(s, scene, crew);
  const car = carFor(s, scene);
  if (!car || scene.claimed || retained(s, car) || car.health <= 0 || car.damage?.burning) {
    if (car && !scene.claimed && !retained(s, car)) { forgetDrive(car); car.driver = null; car.siren = false; car.beacons = false; car.workLights = false; }
    for (const crew of scene.crew) flee(c, crew);
    releaseSubject(s, scene); phase(scene, 'cleared'); return;
  }
  if (scene.crew.every(crew => actorFor(s, crew)?.mode === 'riding')) {
    releaseSubject(s, scene); depart(c, car);
  } else beginBoarding(c);
}

// ---- Work stages ----
function stepCollection(c: Context, car: VehicleState): void {
  const { scene, s, w, dt } = c, collection = scene.collection!, crew = scene.crew[0];
  const actor = crew && actorFor(s, crew), stop = collection.stops[collection.index];
  if (!crew || !able(s, actor) || !stationary(car) || !stop) return;
  collection.compact = Math.max(0, collection.compact - dt);
  if (actor.mode === 'riding' && !deploy(c, car)) return;
  if (collection.compact > 0) { face(actor, car); return; }
  if (stop.bags <= 0) { stop.collected = true; beginBoarding(c); return; }
  // Keep the worker behind the actual opening. A curb-side diagonal throw
  // intersects the hopper side wall before its bag can enter the recess.
  const hopper = carPoint(car, -(vehicleSpec(car).length / 2 + 1), .45);
  if (crew.task === 'to-bin') {
    if (walk(actor, stop, 1.65, dt, s, w, .55)) { crew.task = 'lift'; crew.timer = T.pickupSeconds; cue(c, 'bin_lift', actor); }
  } else if (crew.task === 'lift') {
    if (gap(actor, stop) > .95) { crew.task = 'to-bin'; return; }
    face(actor, stop); crew.timer = Math.max(0, crew.timer - dt);
    if (crew.timer === 0) { crew.carrying = true; crew.task = 'to-hopper'; }
  } else if (crew.task === 'to-hopper') {
    if (walk(actor, hopper, 1.4, dt, s, w, .2)) { crew.task = 'load'; crew.timer = T.loadSeconds; }
  } else if (crew.task === 'load') {
    if (gap(actor, hopper) > .4) { crew.task = 'to-hopper'; return; }
    face(actor, car); crew.timer = Math.max(0, crew.timer - dt);
    if (crew.timer === 0 && crew.carrying) {
      stop.bags = Math.max(0, stop.bags - 1); collection.loaded++; crew.carrying = false; crew.task = 'to-bin';
      collection.compact = T.compactSeconds; cue(c, 'bin_load', actor); cue(c, 'compact', car);
      if (stop.bags === 0) stop.collected = true;
    }
  }
}

function junctionEmpty(s: GameState, scene: CivicScene, w: WorldDefinition): boolean {
  const junction = trafficJunctions(w).find(j => j.id === scene.signal?.junctionId);
  if (!junction) return false;
  if (trafficJunctionHasCommittedTraffic(s, junction)) return false;
  // Stop bars lie outside this box. A stopped queue cannot prevent restart;
  // full body bounds still count a long vehicle whose rear has not cleared.
  const half = junction.laneWidth + .65;
  if (s.vehicles.some(car => {
    if (car.flight && car.flight.altitude > 2 || car.marine) return false;
    const bounds = vehicleBounds(car, .15);
    return bounds.minX < junction.x + half && bounds.maxX > junction.x - half
      && bounds.minZ < junction.z + half && bounds.maxZ > junction.z - half;
  })) return false;
  const inside = (p: Vec2) => Math.abs(p.x - junction.x) < half + .5 && Math.abs(p.z - junction.z) < half + .5;
  return (s.player.vehicleId !== null || !inside(s.player))
    && !s.crowd.some(ped => ped.health > 0 && inside(ped))
    && !s.peds.some(actor => actor.health > 0 && actor.mode !== 'riding' && actor.mode !== 'safe' && inside(actor));
}
function signalSafeToRetire(c: Context, hidden: boolean): boolean {
  const signal = c.scene.signal;
  if (!signal || signal.state === 'restored') return true;
  if (!hidden) {
    if (signal.retireUntil !== undefined) {
      signal.state = 'failed'; signal.clearance = 0; signal.retireUntil = undefined; signal.retireAt = c.s.time + 12;
    }
    return false;
  }
  if (signal.retireUntil === undefined) {
    if (c.s.time < (signal.retireAt ?? 0)) return false;
    signal.state = 'testing'; signal.clearance = 0; signal.retireUntil = c.s.time + 12;
  }
  signal.clearance = junctionEmpty(c.s, c.scene, c.w) ? signal.clearance + c.dt : 0;
  if (signal.clearance >= T.restartClearance) { signal.state = 'restored'; return true; }
  // A stranded body must not leave every approach indefinitely red. Return
  // to the failed all-way stop and retry; ordinary queues never count as
  // occupation. This cleanup does not claim a technician completed a repair.
  if (c.s.time >= signal.retireUntil) {
    signal.state = 'failed'; signal.clearance = 0; signal.retireUntil = undefined; signal.retireAt = c.s.time + 12;
  }
  return false;
}
function stepSignal(c: Context, car: VehicleState): void {
  const { scene, s, w, dt } = c, signal = scene.signal!;
  if (!stationary(car)) { signal.clearance = 0; return; }
  if (scene.crew.some(crew => actorFor(s, crew)?.mode === 'riding') && !deploy(c, car)) { signal.clearance = 0; return; }
  let attended = scene.crew.length === 2;
  scene.crew.forEach((crew, index) => {
    const actor = actorFor(s, crew);
    if (!able(s, actor) || actor.mode === 'riding') { attended = false; return; }
    const target = index === 0 ? towardRoad(scene, signal.cabinet, 1.05)
      : roadPoint(scene.road, alongOf(scene.road, signal.cabinet) - scene.road.direction * 3.4,
        offsetOf(scene.road, signal.cabinet) - scene.road.side * .3);
    crew.home = target;
    const reached = walk(actor, target, 1.65, dt, s, w, index === 0 ? .12 : .35);
    if (!reached) { attended = false; crew.working = false; return; }
    crew.task = 'work'; crew.working = index === 0 && signal.state === 'failed';
    if (index === 0) signal.opened = true;
    face(actor, index === 0 ? signal.cabinet : scene.origin);
  });
  if (!attended) { signal.clearance = 0; return; }
  if (signal.state === 'failed') {
    scene.work += dt;
    if (scene.elapsed - scene.lastCue >= 5.5) { cue(c, 'tools', signal.cabinet); scene.lastCue = scene.elapsed; }
    if (scene.work >= T.repairSeconds) {
      signal.state = 'testing'; signal.clearance = 0;
      for (const crew of scene.crew) crew.working = false;
      cue(c, 'power_test', signal.cabinet);
    }
  } else if (signal.state === 'testing') {
    signal.clearance = junctionEmpty(s, scene, w) ? signal.clearance + dt : 0;
    if (signal.clearance >= T.restartClearance) {
      signal.state = 'restored'; cue(c, 'power_restored', signal.cabinet); credit(c); beginBoarding(c);
    }
  }
}

function stepStop(c: Context, patrol: VehicleState): void {
  const { scene, s, w, dt } = c, stop = scene.stop!, crew = scene.crew[0];
  const subject = s.vehicles.find(car => car.id === stop.vehicleId), actor = crew && actorFor(s, crew);
  if (!subject || stop.released || !crew || !able(s, actor) || !stationary(patrol) || !stationary(subject)) return;
  if (actor.mode === 'riding' && !deploy(c, patrol)) return;
  const targetCar = stop.stage === 'records' ? patrol : subject;
  const target = carPoint(targetCar, .55, vehicleSpec(targetCar).width / 2 + 1);
  crew.task = 'to-work'; crew.working = false;
  if (!walk(actor, target, 1.65, dt, s, w, .55)) { stop.stageTime = 0; return; }
  face(actor, targetCar); crew.task = 'work'; crew.working = true;
  stop.stageTime += dt;
  if (scene.elapsed - scene.lastCue >= 6) { cue(c, 'papers', actor); scene.lastCue = scene.elapsed; }
  if (stop.stage === 'contact' && stop.stageTime >= 9) { stop.stage = 'records'; stop.stageTime = 0; }
  else if (stop.stage === 'records' && stop.stageTime >= 6) { stop.stage = 'returning'; stop.stageTime = 0; }
  else if (stop.stage === 'returning' && stop.stageTime >= 3) { crew.working = false; beginBoarding(c); }
}

function stepBoarding(c: Context, car: VehicleState): void {
  const { scene, s, w, dt } = c;
  if (scene.claimed || retained(s, car) || !stationary(car)) return;
  let ready = true, boarded = 0;
  for (const crew of scene.crew) {
    const actor = actorFor(s, crew);
    if (!actor || actor.health <= 0 || crew.task === 'flee') continue;
    if (actor.mode === 'riding' && actor.vehicleId === car.id) { boarded++; continue; }
    if (!able(s, actor)) { ready = false; continue; }
    const door = vehicleExitPositions(car)[1];
    if (walk(actor, door, 1.8, dt, s, w, .6)) {
      ride(actor, car); crew.task = 'riding'; boarded++; cue(c, 'door', car);
    } else ready = false;
  }
  if (!ready) return;
  if (!boarded && scene.crew.length) { scene.interrupted = true; releaseSubject(s, scene); phase(scene, 'cleared'); return; }
  if (scene.collection && !scene.interrupted) {
    const collection = scene.collection;
    if (collection.stops[collection.index].collected && collection.index + 1 < collection.stops.length) {
      collection.index++; scene.stand = point(collection.stops[collection.index].stand);
      if (!startDrive(s, car, [point(car), scene.stand], 'arrive', w, 3.8)) { withdraw(c); return; }
      phase(scene, 'inbound'); return;
    }
    if (collection.stops.every(stop => stop.collected)) credit(c);
  }
  if (scene.stop) {
    if (!scene.stop.released) { releaseSubject(s, scene); credit(c); }
    if (scene.elapsed - (scene.stop.releasedAt ?? scene.elapsed) < 3) return;
  }
  depart(c, car);
}

function safeScene(c: Context): boolean {
  const { s, scene } = c;
  const car = carFor(s, scene);
  if (scene.vehicleId && !car) return false;
  if (car && (scene.claimed || retained(s, car) || car.health < 55 || car.damage?.burning
    || car.driver !== null && car.driver !== 'traffic')) return false;
  if (scene.crew.some(crew => {
    const actor = actorFor(s, crew);
    return !actor || actor.health < 60 || actor.stunTimer > 0 || !!actor.reaction;
  })) return false;
  const subject = scene.stop && s.vehicles.find(vehicle => vehicle.id === scene.stop!.vehicleId);
  if (scene.stop && !scene.stop.released && (!subject || retained(s, subject) || subject.health < scene.stop.initialHealth - 5
    || subject.damage?.burning || subject.driver !== null && subject.driver !== 'traffic')) return false;
  let safe = true;
  for (const event of s.events) {
    if (event.id <= (scene.seenEvent ?? s.eventSerial)) continue;
    const violent = !!event.shot || event.effect?.kind === 'explosion'
      || event.impact && (event.impact.source === 'firearm' || event.impact.fatal);
    if (violent && event.x !== undefined && event.z !== undefined && gap({ x: event.x, z: event.z }, scene.origin) < 35) safe = false;
  }
  scene.seenEvent = s.eventSerial;
  return safe;
}

/** Only player-attributed harm or a witnessed theft opens a report; ordinary
 * traffic mishaps and seeing an officer at work do not create a wanted level. */
export function civicImpact(s: GameState, impact: DamageImpact, w: WorldDefinition): void {
  if (impact.instigatorId !== 'player' && (!s.player.vehicleId || impact.instigatorId !== s.player.vehicleId)) return;
  const scene = s.civic?.scenes.find(scene => scene.crew.some(crew => crew.id === impact.targetId));
  if (!scene || scene.offenceReported) return;
  const actor = s.peds.find(actor => actor.id === impact.targetId);
  if (actor && !scene.offenceWitnesses?.length) {
    const subject = s.vehicles.find(car => car.id === s.player.vehicleId) ?? s.player;
    const at = actor.mode === 'riding' ? s.vehicles.find(car => car.id === actor.vehicleId) ?? actor : actor;
    scene.offence = point(actor);
    scene.offenceWitnesses = witnessesAt(s, scene, at, subject, w, impact.targetWasConscious ? actor.id : undefined);
    scene.offenceSuspect = scene.offenceWitnesses.length ? snapshotSuspect(s) : undefined;
  }
}
function witnessesAt(s: GameState, scene: CivicScene, at: Vec2, subject: Vec2, w: WorldDefinition,
  consciousVictim?: string): string[] {
  return scene.crew.filter(crew => {
    const actor = actorFor(s, crew);
    // Damage adds a stun before emitting its impact. Only that specific
    // previously conscious victim may remember the assault through the new
    // reaction; an already-stunned actor cannot acquire evidence.
    if (!actor || actor.health <= 0 || actor.mode === 'downed' || actor.mode === 'safe'
      || actor.id !== consciousVictim && (actor.mode === 'stunned' || actor.stunTimer > 0 || hasCombatStatus(s, actor.id, 'stun'))) return false;
    const observer = actor.mode === 'riding' ? s.vehicles.find(car => car.id === actor.vehicleId) : actor;
    if (!observer || gap(observer, at) > 22) return false;
    const distance = gap(observer, subject);
    if (distance > 22) return false;
    if (distance > 4 && ((subject.x - observer.x) * Math.sin(observer.heading)
      - (subject.z - observer.z) * Math.cos(observer.heading)) / distance < Math.cos(55 * Math.PI / 180)) return false;
    return streetLineOfSight(s, observer, at, w) && (subject === at || streetLineOfSight(s, observer, subject, w));
  }).map(crew => crew.id);
}
function reportOffence(c: Context): void {
  const { scene, s } = c;
  if (!scene.offence || scene.offenceReported) return;
  if (scene.offenceWitnesses?.some(id => able(s, s.peds.find(actor => actor.id === id)))) {
    scene.offenceReported = true; c.h.report(1, scene.offence, true, scene.offenceSuspect);
  }
  withdraw(c);
}

function stepScene(c: Context): void {
  const { scene, s, w, dt } = c;
  scene.elapsed += dt; scene.phaseTime += dt;
  for (const crew of scene.crew) crew.working = false;
  reportOffence(c);
  if (!scene.interrupted && (!available(s) || !safeScene(c) || scene.elapsed > T.lifetime)) withdraw(c);
  const car = carFor(s, scene);
  if (scene.phase === 'dispatch') {
    if (scene.elapsed > 38) { scene.interrupted = true; phase(scene, 'cleared'); }
    else spawnService(c);
  } else if (scene.phase === 'inbound' && car) {
    if (scene.family === 'ambulance') {
      if (gap(car, scene.origin) < 35) scene.reported = true;
      if (scene.reported && gap(car, scene.origin) > 45 && scene.phaseTime > 6) {
        credit(c); phase(scene, 'departing');
      } else if (scene.phaseTime > T.arrivalTimeout) withdraw(c);
    } else {
      if (driving(car)?.arrived && stationary(car) && gap(car, scene.stand) < 2.5) stopDrive(car);
      const subject = scene.stop && s.vehicles.find(vehicle => vehicle.id === scene.stop!.vehicleId);
      if (subject && driving(subject)?.arrived && stationary(subject) && gap(subject, scene.stop!.stand) < 2.5) stopDrive(subject);
      const arrived = !driving(car) && stationary(car) && gap(car, scene.stand) < 2.5
        && (!scene.stop || subject && !driving(subject) && stationary(subject) && gap(subject, scene.stop.stand) < 2.5);
      if (arrived) {
        car.workLights = true; car.beacons = true;
        if (scene.signal) {
          const length = vehicleSpec(car).length;
          scene.cones = [-length / 2 - 2.2, length / 2 + 2.2].map(along => carPoint(car, along, -vehicleSpec(car).width / 2 - .45));
        }
        if (scene.stop) scene.stop.stage = 'contact';
        phase(scene, 'working');
      } else if (scene.phaseTime > T.arrivalTimeout) withdraw(c);
    }
  } else if (scene.phase === 'working' && car && !scene.interrupted) {
    if (scene.collection) stepCollection(c, car);
    else if (scene.signal) stepSignal(c, car);
    else if (scene.stop) stepStop(c, car);
  } else if (scene.phase === 'boarding' && car) {
    stepBoarding(c, car);
    if (scene.phase === 'boarding' && scene.phaseTime > 40) {
      for (const crew of scene.crew) if (actorFor(s, crew)?.mode !== 'riding') flee(c, crew);
      scene.interrupted = true; releaseSubject(s, scene);
      if (scene.crew.some(crew => actorFor(s, crew)?.mode === 'riding')) depart(c, car);
      else phase(scene, 'cleared');
    }
  }
  if (!car && scene.phase !== 'dispatch' && scene.phase !== 'cleared') { releaseSubject(s, scene); phase(scene, 'cleared'); }
  if (scene.interrupted && car && (scene.claimed || car.health <= 0 || car.damage?.burning)) {
    for (const crew of scene.crew) {
      const actor = actorFor(s, crew);
      if (actor?.mode === 'riding' && stationary(car)) {
        const at = clearExit(s, actor, car, w);
        if (at) { exitAt(actor, car, at); flee(c, crew); }
      }
    }
  }
  for (const crew of scene.crew) {
    const actor = actorFor(s, crew);
    if (crew.task === 'flee' && able(s, actor) && actor.mode !== 'riding') walk(actor, crew.home, 2.8, dt, s, w, .7);
  }
  // An ambulance cannot reach this state merely by spawning off camera: the
  // inbound branch first records its passage through the nominated street.
  if (scene.phase === 'departing' && car && !scene.claimed && !retained(s, car)
    && gap(car, playerPosition(s)) > 100 && unseen(s, car, c.view, w, 100)) {
    removeOwnedCar(s, scene, car); phase(scene, 'cleared');
  }
  if (scene.phase === 'departing' && scene.phaseTime > 110) {
    if (car && !retained(s, car) && !scene.claimed) {
      forgetDrive(car); car.driver = null; car.siren = false; car.beacons = false; car.workLights = false;
    }
    scene.interrupted = true; phase(scene, 'cleared');
  }
  if (scene.phase === 'cleared') {
    const hidden = sceneInvisible(c);
    if (signalSafeToRetire(c, hidden) && hidden) disposeScene(s, scene);
  }
}

// ---- Cleanup and public lifecycle ----
function removeOwnedCar(s: GameState, scene: CivicScene, car: VehicleState): void {
  if (scene.claimed || retained(s, car)) return;
  forgetDrive(car);
  const riders = new Set(scene.crew.filter(crew => {
    const actor = actorFor(s, crew); return actor?.mode === 'riding' && actor.vehicleId === car.id;
  }).map(crew => crew.id));
  s.peds = s.peds.filter(actor => !riders.has(actor.id));
  s.combat.statuses = s.combat.statuses.filter(status => !riders.has(status.targetId));
  s.vehicles = s.vehicles.filter(vehicle => vehicle !== car); scene.vehicleId = null;
}
function sceneInvisible(c: Context): boolean {
  const { scene, s, w, view } = c, car = carFor(s, scene);
  const props = scene.collection ? [...scene.collection.stops, ...(scene.collection.dropped ?? [])]
    : scene.signal ? [scene.signal.cabinet, scene.origin] : [];
  return props.every(at => unseen(s, at, view, w, 90)) && scene.cones.every(at => unseen(s, at, view, w, 90))
    && (!car || scene.claimed || retained(s, car) || unseen(s, car, view, w, 100))
    && scene.crew.every(crew => {
      const actor = actorFor(s, crew); return !actor || actor.mode === 'riding' && !!car && !retained(s, car)
        || unseen(s, actor, view, w, 90);
    });
}
function disposeScene(s: GameState, scene: CivicScene): void {
  const state = s.civic;
  releaseSubject(s, scene);
  const car = carFor(s, scene), people = new Set(scene.crew.map(crew => crew.id));
  if (car) {
    if (!scene.claimed) forgetDrive(car);
    if (!scene.claimed && !retained(s, car)) s.vehicles = s.vehicles.filter(vehicle => vehicle !== car);
    else {
      // Later teardown must not undo a new owner's chosen siren or lights.
      if (!scene.claimed && !['player', 'mara', 'kian'].includes(car.driver ?? '')) {
        if (car.driver === 'traffic') car.driver = null;
        if (car.role === 'mission' || car.role === 'emergency') car.role = 'parked';
        car.siren = false; car.beacons = false; car.workLights = false;
      }
      // An explicit claim ends this director's ownership permanently. The
      // owner's later mission/parking state is not ours to interpret or retire.
      if (state && !scene.claimed && !state.strays.includes(car.id)) state.strays.push(car.id);
    }
  }
  s.peds = s.peds.filter(actor => !people.has(actor.id));
  s.combat.statuses = s.combat.statuses.filter(status => !people.has(status.targetId));
  if (scene.signal) scene.signal.state = 'restored';
  if (state) {
    state.scenes = state.scenes.filter(other => other !== scene);
    if (scene.family !== 'ambulance') {
      state.cooldown = Math.max(state.cooldown, between(state, ...T.serviceCooldown));
      state.serviced.push({ at: point(scene.origin), until: s.time + T.siteMemory });
      state.serviced = state.serviced.slice(-16);
    } else state.transitCooldown = Math.max(state.transitCooldown, between(state, ...T.ambulanceCooldown));
  }
}

/** Transition cleanup is explicit. Only director progress is saved; no actor,
 * outage ownership, route or dispatch can become a saved ghost. */
export function clearCivicServices(s: GameState): void {
  for (const scene of [...s.civic?.scenes ?? []]) disposeScene(s, scene);
  if (s.civic) { s.civic.cooldown = Math.max(s.civic.cooldown, T.firstGrace); s.civic.nextThink = s.time + 2; }
}

/** A blocked occupied exit changes nothing. All exits are proved before the
 * first occupant moves, and a successful claim permanently releases ownership. */
export function claimCivicVehicle(s: GameState, car: VehicleState, w: WorldDefinition): boolean {
  const scene = s.civic?.scenes.find(scene => !scene.claimed && scene.vehicleId === car.id
    || scene.stop?.vehicleId === car.id && !scene.stop.released);
  if (!scene) {
    // A former service car can be taken after its original scene has retired.
    // Re-entering a previously claimed car must not reset its lights or crew.
    if (s.civic) s.civic.strays = s.civic.strays.filter(id => id !== car.id);
    return true;
  }
  const exits: { actor: NpcState; at: Vec2 }[] = [];
  for (const crew of scene.crew) {
    const actor = actorFor(s, crew);
    if (!actor || actor.mode !== 'riding' || actor.vehicleId !== car.id) continue;
    const at = clearExit(s, actor, car, w, exits.map(exit => exit.at));
    if (!at) return false;
    exits.push({ actor, at });
  }
  for (const { actor, at } of exits) exitAt(actor, car, at);
  const witnesses = witnessesAt(s, scene, car, car, w);
  if (!scene.offenceReported && witnesses.length) {
    // The observer sees entry into this exact vehicle. Capture that witnessed
    // transfer without changing live control before the claim has returned.
    const perspective = { ...s, player: { ...s.player, x: car.x, z: car.z, vehicleId: car.id } };
    scene.offence = point(car); scene.offenceSuspect = snapshotSuspect(perspective); scene.offenceWitnesses = witnesses;
  }
  forgetDrive(car); scene.interrupted = true;
  if (s.civic) s.civic.strays = s.civic.strays.filter(id => id !== car.id);
  car.role = 'parked';
  if (scene.signal?.state === 'testing') { scene.signal.state = 'failed'; scene.signal.clearance = 0; }
  if (scene.collection) scene.collection.compact = 0;
  if (scene.vehicleId === car.id) { scene.claimed = true; releaseSubject(s, scene); }
  else if (scene.stop) { scene.stop.released = true; scene.stop.releasedAt = scene.elapsed; }
  car.siren = false; car.beacons = false; car.workLights = false;
  for (const crew of scene.crew) {
    const actor = actorFor(s, crew);
    dropLoad(s, scene, crew);
    if (actor && actor.mode !== 'riding') { crew.task = 'flee'; crew.home = roadPoint(scene.road,
      alongOf(scene.road, actor) - scene.road.direction * 25, scene.road.side * 8.2); }
  }
  if (scene.claimed) phase(scene, 'cleared'); else phase(scene, 'boarding');
  return true;
}

/** Service routes take priority over ordinary driver AI. Released subjects
 * immediately return to their saved ambient circuit. */
export function civicVehicleInput(s: GameState, car: VehicleState, dt: number, w: WorldDefinition): GameInput | undefined {
  const scene = s.civic?.scenes.find(scene => !scene.claimed && scene.vehicleId === car.id
    || scene.stop?.vehicleId === car.id && !scene.stop.released);
  if (!scene || retained(s, car)) return;
  return incidentDriveInput(s, car, dt, w) ?? { ...BRAKE };
}

export function stepCivicServices(s: GameState, dt: number, w: WorldDefinition, h: Hooks, view?: ViewBounds): void {
  const state = s.civic ??= createCivicState(s.seed);
  if (!Number.isFinite(dt) || dt <= 0) return;
  syncRiders(s);
  for (const scene of [...state.scenes]) stepScene({ s, state, scene, w, h, dt, view });
  if (!state.scenes.some(scene => scene.family !== 'ambulance')) state.cooldown = Math.max(0, state.cooldown - dt);
  if (!state.scenes.some(scene => scene.family === 'ambulance')) state.transitCooldown = Math.max(0, state.transitCooldown - dt);
  if (s.time < state.nextThink) return;
  state.nextThink = s.time + 1;
  state.serviced = state.serviced.filter(site => site.until > s.time).slice(-16);
  state.strays = state.strays.filter(id => {
    const car = s.vehicles.find(vehicle => vehicle.id === id);
    if (!car) return false;
    if (retained(s, car) || !unseen(s, car, view, w, 110) || gap(car, playerPosition(s)) < 120) return true;
    s.vehicles = s.vehicles.filter(vehicle => vehicle !== car); return false;
  }).slice(-32);
  const playerCar = s.vehicles.find(car => car.id === s.player.vehicleId);
  if (!available(s) || s.player.swimming || playerCar?.flight || playerCar?.marine || !w.streetFixtures || !w.roads.vertical.length || !w.roads.horizontal.length
    || !districtAt(playerPosition(s).x, playerPosition(s).z) || state.scenes.length >= T.maximumScenes || state.serial >= 999_999) return;
  while (s.vehicles.some(car => car.id === `${CAR_PREFIX}${state.serial + 1}`) && state.serial < 999_999) state.serial++;
  if (state.serial >= 999_999) return;
  let scene: CivicScene | undefined;
  if (state.cooldown <= 0 && !state.scenes.some(scene => scene.family !== 'ambulance')) {
    const families: CivicFamily[] = ['sanitation', 'signal-repair', 'traffic-stop'];
    while (families.length && !scene) {
      const family = weighted(state, families, family => (family === 'sanitation' ? 1.6 : family === 'traffic-stop' ? 1.1 : .8)
        * (state.recent.at(-1) === family ? .15 : state.recent.at(-2) === family ? .5 : 1))!;
      families.splice(families.indexOf(family), 1);
      scene = family === 'sanitation' ? sanitationSite(s, state, w, view) : family === 'signal-repair'
        ? signalSite(s, state, w, view) : trafficStopSite(s, state, w, h, view);
    }
    if (!scene) state.cooldown = T.retry;
  }
  if (!scene && state.transitCooldown <= 0 && !state.scenes.some(scene => scene.family === 'ambulance')
    && !(s.emergency?.incidents ?? []).some(call => ['responding', 'working'].includes(call.phase))) {
    scene = ambulanceSite(s, state, w); if (!scene) state.transitCooldown = T.retry;
  }
  if (scene) {
    scene.seenEvent = s.eventSerial; state.serial = scene.id;
    state.recent = [...state.recent, scene.family].slice(-4); state.scenes.push(scene);
  }
}
