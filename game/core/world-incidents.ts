import { CITY_LANDMARKS, districtAt, type CityDistrictId } from '../city-content';
import { CITY_SERVICES } from '../city-activities';
import { climateAt } from '../climate';
import { routeDistance } from '../navigation';
import { resolveVehicleModel, selectVehicleModel, vehicleSpec } from '../vehicle-catalog';
import { civilianPaint } from '../vehicle-paint';
import type { SuspectObservation } from '../police-identification';
import type { VehicleDefinition, VehicleSpawnContext } from '../vehicle-types';
import { ASSIST_DEEDS, CAST_NAMES, DEED_LABELS, INCIDENT_BARKS, INCIDENT_SHOP_NAMES, INCIDENT_TAKES, OUTCOME_LABELS, RESPONDER_NAMES,
  WORLD_INCIDENT_FAMILIES, WORLD_INCIDENT_TUNING as T, worldIncidentFamily } from '../world-incident-content';
import { createActor } from './actors';
import { crimeAvailable } from './city-crime';
import { applyPlayerDamage, combatOwns, hasCombatStatus } from './combat';
import { clearFootSegment, findFootRoute } from './foot-navigation';
import { streetLineOfSight } from './street-senses';
import { ensureVehicleDamage, recordVehicleDamage, repairVehicleDamage } from './vehicle-damage';
import { crossesVehicle, pointVehicleContact, vehicleExitPositions } from './vehicle-footprint';
import { ACTOR_PREFIX, VEHICLE_PREFIX, alongOf, between, choose, clamp, curbOffset, driving, exitRoute, face, findApproach,
  findRoadSite, findShopSite, footClear, footSpot, forgetDrive, forwardOf, gap, headingTo, incidentDriveInput, laneSide, modelPose,
  modelSize, offsetOf, placeName, playerPosition, point, poseClear, probeVehicle, protectedPoint, roadCrossings, roadFrame, roadPoint,
  roll, sees, startDrive, stopDrive, trailTowedCar, travelHeading, unseen, walk, weighted, type Pose } from './world-incident-kit';
import { worldIncidentJob, type FirePatch, type IncidentCast, type IncidentCastRole, type IncidentRoad,
  type IncidentVehicleRole, type ResponderService, type ResponderUnit, type WorldIncidentActorView, type WorldIncidentDeed,
  type WorldIncidentFamily, type WorldIncidentFire, type WorldIncidentOutcome, type WorldIncidentProgress, type WorldIncidentScene,
  type WorldIncidentState, type WorldIncidentStats, type WorldIncidentView } from './world-incident-types';
import type { DamageImpact, GameEvent, GameInput, GameState, NpcState, Objective, Vec2, VehicleState, ViewBounds, WorldDefinition } from './types';
import { creditCash } from './cash';

/**
 * Doc 53: the city has problems of its own. One scene at a time, three families
 * (collision, breakdown, shop fire), staged out of sight and served by physical
 * responders who drive in, work and drive away. Only the director's progress is saved.
 */
type Spawnable = Exclude<VehicleSpawnContext, { source: 'traffic' | 'parked' }>;
export interface WorldIncidentSpawn { id: string; modelId: string; context: Spawnable; position: Vec2; heading: number }
export interface WorldIncidentHooks {
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
  /** Writes director progress, street goodwill and cash into the checkpoint. */
  capture(): void;
  spawnVehicle(request: WorldIncidentSpawn): VehicleState | undefined;
  /** A civilian or responder calls the police about the player. */
  report(tier: number, at: Vec2, delayed: boolean, suspect?: SuspectObservation): void;
}
interface Ctx { s: GameState; state: WorldIncidentState; scene: WorldIncidentScene; w: WorldDefinition; h: WorldIncidentHooks; view?: ViewBounds; dt: number }

const CIVILIAN_CATEGORIES = new Set(['compact', 'sedan', 'estate', 'coupe', 'offroad']);
const RESPONDER_ROLES = new Set<IncidentVehicleRole>(['medical', 'recovery', 'roadside', 'fire']);
const DISTRICT_PACE: Partial<Record<CityDistrictId, number>> = { 'low-ward': 1.25, 'crown-hill': .7 };
const BRAKE: GameInput = { throttle: 0, steer: 0, brake: 1, handbrake: false, moveX: 0, moveZ: 0, sprint: false, interact: false };
const FIRE_OVERHAUL_SECONDS = 7;
const emptyStats = (): WorldIncidentStats => ({ witnessed: 0, assisted: 0, exploited: 0, cleared: 0, passed: 0, earned: 0 });

// ---- Lifecycle ----
export function createWorldIncidentState(seed: number, progress?: WorldIncidentProgress): WorldIncidentState {
  const base: WorldIncidentProgress = progress ? {
    rng: progress.rng >>> 0, serial: progress.serial, cooldown: progress.cooldown, recent: [...progress.recent],
    history: progress.history.map(record => ({ ...record, deeds: [...record.deeds] })), stats: { ...progress.stats },
  } : { rng: (Math.floor(seed) ^ 0x2f6b4d1b) >>> 0, serial: 0, cooldown: T.firstGrace, recent: [], history: [], stats: emptyStats() };
  // A loaded game never opens on a scene staged behind the loading screen.
  return { ...base, cooldown: Math.max(base.cooldown, T.firstGrace), scene: null, nextThink: 0, strays: [] };
}
export function snapshotWorldIncidents(state: WorldIncidentState): WorldIncidentProgress {
  return { rng: state.rng, serial: state.serial, cooldown: Math.max(0, state.cooldown), recent: [...state.recent],
    history: state.history.map(record => ({ ...record, deeds: [...record.deeds] })), stats: { ...state.stats } };
}
export const worldIncidentLive = (s: GameState) => s.worldIncidents?.scene?.phase === 'live';
export const worldIncidentPlayerBusy = (s: GameState) => !!worldIncidentJob(s.worldIncidents?.scene);

/** Removes every scene person and vehicle at once, except a car the player or a checkpoint still holds. */
export function clearWorldIncidents(s: GameState): void {
  const state = s.worldIncidents;
  if (!state) return;
  const people = new Set(s.peds.filter(actor => actor.id.startsWith(ACTOR_PREFIX)).map(actor => actor.id));
  const cars = new Set([...(state.scene?.vehicles ?? []).filter(entry => !entry.taken && !entry.claimed).map(entry => entry.id),
    ...state.strays.filter(id => id.startsWith(VEHICLE_PREFIX))]);
  s.peds = s.peds.filter(actor => !people.has(actor.id));
  s.combat.statuses = s.combat.statuses.filter(status => !people.has(status.targetId));
  for (const car of s.vehicles) if (cars.has(car.id)) {
    forgetDrive(car);
    if (kept(s, car.id)) { car.siren = false; car.beacons = false; if (car.driver === 'traffic') car.driver = null; }
  }
  s.vehicles = s.vehicles.filter(car => !cars.has(car.id) || kept(s, car.id));
  for (const car of s.vehicles) if (car.towedBy && (cars.has(car.id) || cars.has(car.towedBy))) car.towedBy = undefined;
  state.scene = null; state.strays = []; state.cooldown = Math.max(state.cooldown, 30);
}

export function stepWorldIncidents(s: GameState, dt: number, w: WorldDefinition, h: WorldIncidentHooks, view?: ViewBounds): void {
  const state = s.worldIncidents;
  if (!state) return;
  syncRiders(s);
  if (state.scene) stepScene({ s, state, scene: state.scene, w, h, view, dt });
  else state.cooldown = Math.max(0, state.cooldown - dt);
  if (s.time < state.nextThink) return;
  state.nextThink = s.time + 1;
  stepStrays(s, state, w, view);
  if (canStage(s, state, w)) stage(s, state, w, h, view);
}

/** Incident cars drive themselves; every other AI car is untouched. */
export function worldIncidentVehicleInput(s: GameState, car: VehicleState, dt: number, w: WorldDefinition): GameInput | undefined {
  if (!car.id.startsWith(VEHICLE_PREFIX)) return undefined;
  const state = s.worldIncidents, entry = state?.scene?.vehicles.find(entry => entry.id === car.id);
  if (entry?.claimed || entry?.taken || !entry && !state?.strays.includes(car.id)) return undefined;
  const input = incidentDriveInput(s, car, dt, w);
  if (input) return input;
  car.driver = null;
  return { ...BRAKE };
}

/** The player, on foot or at the wheel, hurt someone at the scene. */
export function worldIncidentImpact(s: GameState, impact: DamageImpact): void {
  const scene = s.worldIncidents?.scene;
  if (!scene || impact.instigatorId !== 'player' && (!s.player.vehicleId || impact.instigatorId !== s.player.vehicleId)) return;
  const cast = scene.cast.find(entry => entry.id === impact.targetId);
  if (!cast) return;
  addDeed(scene, 'harm'); scene.exploited = true; scene.witnessedExploit = true;
  if (cast.task !== 'aboard') { cast.task = 'panic'; cast.pose = undefined; }
}

// ---- Staging ----
function canStage(s: GameState, state: WorldIncidentState, w: WorldDefinition): boolean {
  if (s.noScript?.active || state.scene || state.cooldown > 0 || state.serial >= 999_999) return false;
  if (!crimeAvailable(s) || s.venue || s.industrial.active || s.businesses.active || s.racing.active || s.rare.active || s.rampage.active) return false;
  if (s.wanted.phase !== 'clear' || s.player.swimming || s.crime?.scenes.length || s.street.scene || s.street.ride || s.street.aid) return false;
  const p = playerPosition(s);
  return !!districtAt(p.x, p.z) && !protectedPoint(p, w);
}
function familyWeight(s: GameState, state: WorldIncidentState, family: WorldIncidentFamily): number {
  const weather = climateAt(s.time, s.city.freeRoam).weather;
  const wet = weather === 'rain' || weather === 'storm' || weather === 'superstorm';
  const climate = family === 'collision' ? wet || weather === 'fog' || weather === 'snow' || weather === 'blizzard' ? 1.6 : 1
    : family === 'breakdown' ? weather === 'snow' || weather === 'blizzard' ? 1.3 : 1 : wet ? .6 : 1;
  const repeat = family === state.recent.at(-1) ? .25 : family === state.recent.at(-2) ? .6 : 1;
  return worldIncidentFamily(family).weight * climate * repeat;
}
function stage(s: GameState, state: WorldIncidentState, w: WorldDefinition, h: WorldIncidentHooks, view?: ViewBounds): void {
  const families: WorldIncidentFamily[] = WORLD_INCIDENT_FAMILIES.map(family => family.id), id = state.serial + 1;
  while (families.length) {
    const family = weighted(state, families, option => familyWeight(s, state, option));
    if (!family) break;
    families.splice(families.indexOf(family), 1);
    const scene = family === 'collision' ? stageCollision(s, state, w, h, view, id)
      : family === 'breakdown' ? stageBreakdown(s, state, w, h, view, id) : stageShopFire(s, state, w, h, view, id);
    if (!scene) continue;
    state.serial = id; state.scene = scene; state.recent = [...state.recent, family].slice(-T.recent);
    h.capture();
    return;
  }
  state.cooldown = T.retry;
}
function newScene(s: GameState, id: number, family: WorldIncidentFamily, road: IncidentRoad, district: CityDistrictId, origin: Vec2): WorldIncidentScene {
  return { id, family, title: '', place: '', district, road, origin: point(origin), phase: 'live', elapsed: 0, discovered: false, lookTimer: 0,
    reportAt: 0, reported: false, cast: [], vehicles: [], units: [], deeds: [], cash: 0, exploited: false, witnessedExploit: false,
    watched: false, lastBark: -99, resolvedAt: 0, seenEvent: s.eventSerial, taken: {}, people: 0 };
}
function civilianModel(state: WorldIncidentState): VehicleDefinition | undefined {
  return selectVehicleModel({ source: 'mission', tag: 'recovery' }, roll(state), model => CIVILIAN_CATEGORIES.has(model.category)
    && model.kind !== 'patrol' && model.visual.lightbar === 'none' && model.visual.roof !== 'taxi' && model.spec.length <= 5.1 && model.seats >= 2);
}
function spawnSceneCar(s: GameState, h: WorldIncidentHooks, scene: WorldIncidentScene, model: VehicleDefinition, role: IncidentVehicleRole, pose: Pose): VehicleState | undefined {
  const car = h.spawnVehicle({ id: `${VEHICLE_PREFIX}${scene.id}-${role}`, modelId: model.id, context: { source: 'mission', tag: 'recovery' }, position: point(pose), heading: pose.heading });
  if (!car) return undefined;
  car.color = civilianPaint(car.id, model);
  scene.vehicles.push({ id: car.id, role, staged: { x: car.x, z: car.z, heading: car.heading }, taken: false, leaving: false, leftAt: 0 });
  return car;
}
/** Crumples the struck panel first, then sets the condition the scene calls for. */
function stageDamage(car: VehicleState, health: number, impulse: Vec2, engine: number): void {
  recordVehicleDamage(car, (100 - health) * .6, impulse.x, impulse.z, 'vehicle');
  const damage = ensureVehicleDamage(car);
  car.health = health; damage.engine = engine; damage.lastHealth = health; damage.heat = 0; damage.burning = false;
  car.workLights = true;
}
function addCast(s: GameState, scene: WorldIncidentScene, role: IncidentCastRole, at: Vec2, heading: number, pose?: IncidentCast['pose'], name = CAST_NAMES[role]): IncidentCast {
  const id = `${ACTOR_PREFIX}${scene.id}-${role}-${scene.people++}`;
  s.peds.push(createActor(id, 'incident-local', at, heading));
  const cast: IncidentCast = { id, role, name, pose, home: point(at), task: 'idle', timer: 0 };
  scene.cast.push(cast);
  return cast;
}
function discard(s: GameState, scene: WorldIncidentScene): undefined {
  const cars = new Set(scene.vehicles.map(entry => entry.id)), people = new Set(scene.cast.map(cast => cast.id));
  s.vehicles = s.vehicles.filter(car => !cars.has(car.id));
  s.peds = s.peds.filter(actor => !people.has(actor.id));
  return undefined;
}
function spotFinder(s: GameState, road: IncidentRoad, w: WorldDefinition, view?: ViewBounds) {
  const taken: Vec2[] = [];
  return (along: number, offset: number): Vec2 | undefined => {
    const at = footSpot(s, road, along, offset, w, taken);
    if (!at || !unseen(s, at, view, w)) return undefined;
    taken.push(at);
    return at;
  };
}

function stageCollision(s: GameState, state: WorldIncidentState, w: WorldDefinition, h: WorldIncidentHooks, view: ViewBounds | undefined, id: number): WorldIncidentScene | undefined {
  const site = findRoadSite(s, state, w, view, 26, s.civic?.scenes.map(scene => scene.origin));
  if (!site) return undefined;
  const { road } = site, d = road.direction, side = road.side, base = travelHeading(road.axis, d);
  const modelA = civilianModel(state), modelB = civilianModel(state);
  if (!modelA || !modelB) return undefined;
  const a = modelSize(modelA.id), b = modelSize(modelB.id);
  // The struck car was shoved nose-first toward the curb; the striking car stopped behind it, half in the lane.
  let poseA: Pose | undefined;
  for (const angle of [between(state, .25, .35), .2]) {
    const lateral = a.length / 2 * Math.sin(angle) + a.width / 2 * Math.cos(angle);
    for (const offset of [Math.min(T.curbOffset, 6.85 - lateral), 4.9]) {
      const at = roadPoint(road, road.along, side * offset);
      if (poseClear(s, modelPose(modelA.id, at, base + angle), w)) { poseA = { ...at, heading: base + angle }; break; }
    }
    if (poseA) break;
  }
  if (!poseA) return undefined;
  const scene = newScene(s, id, 'collision', road, site.district, roadPoint(road, road.along, side * 5.5));
  const carA = spawnSceneCar(s, h, scene, modelA, 'struck', poseA);
  if (!carA) return discard(s, scene);
  const alongA = alongOf(road, carA), rearA = alongA - d * a.length / 2 * Math.cos(poseA.heading - base);
  let carB: VehicleState | undefined;
  for (const spacing of [.5, 1.1, 1.8]) {
    const angle = between(state, .4, .55), at = roadPoint(road, rearA - d * (b.length / 2 * Math.cos(angle) + spacing), side * 2.4);
    if (!poseClear(s, modelPose(modelB.id, at, base + angle), w)) continue;
    carB = spawnSceneCar(s, h, scene, modelB, 'striking', { ...at, heading: base + angle });
    if (carB) break;
  }
  if (!carB) return discard(s, scene);
  stageDamage(carA, between(state, 36, 46), forwardOf(carA.heading), between(state, .12, .25));
  const fb = forwardOf(carB.heading);
  stageDamage(carB, between(state, 56, 68), { x: -fb.x, z: -fb.z }, between(state, .45, .55));
  const spot = spotFinder(s, road, w, view);
  const ownerAt = spot(rearA - d * .4, side * 7.9), otherAt = spot(rearA - d * 2, side * 7.9), patientAt = spot(alongA + d * .8, side * 8.8);
  if (!ownerAt || !otherAt || !patientAt) return discard(s, scene);
  addCast(s, scene, 'owner', ownerAt, headingTo(ownerAt, otherAt));
  addCast(s, scene, 'other-driver', otherAt, headingTo(otherAt, ownerAt));
  addCast(s, scene, 'patient', patientAt, headingTo(patientAt, roadPoint(road, alongOf(road, patientAt), 0)), 'sitting');
  scene.reportAt = between(state, 4, 8);
  scene.argument = { over: false, endAt: 50 };
  scene.patient = { stabilized: false, treated: false, aboard: false, done: false, comfortUntil: 0 };
  scene.lane = { blocked: true, byPlayer: false };
  scene.place = placeName(scene.origin); scene.title = `Crash ${scene.place}`;
  return scene;
}

function stageBreakdown(s: GameState, state: WorldIncidentState, w: WorldDefinition, h: WorldIncidentHooks, view: ViewBounds | undefined, id: number): WorldIncidentScene | undefined {
  const site = findRoadSite(s, state, w, view, 20, s.civic?.scenes.map(scene => scene.origin));
  if (!site) return undefined;
  const { road } = site, d = road.direction, side = road.side, base = travelHeading(road.axis, d);
  const model = civilianModel(state);
  if (!model) return undefined;
  const at = roadPoint(road, road.along, side * curbOffset(modelSize(model.id).width));
  if (!poseClear(s, modelPose(model.id, at, base), w)) return undefined;
  const scene = newScene(s, id, 'breakdown', road, site.district, at);
  const car = spawnSceneCar(s, h, scene, model, 'stranded', { ...at, heading: base });
  if (!car) return discard(s, scene);
  const damage = ensureVehicleDamage(car);
  car.health = between(state, 44, 54); damage.engine = between(state, .05, .14); damage.lastHealth = car.health; car.workLights = true;
  const driverAt = spotFinder(s, road, w, view)(road.along + d * .6, side * 8);
  if (!driverAt) return discard(s, scene);
  addCast(s, scene, 'stranded', driverAt, headingTo(driverAt, roadPoint(road, road.along - d * 20, side * 3)));
  scene.reportAt = between(state, 6, 12);
  scene.repair = { done: false, patchUntil: 0 };
  scene.wander = { out: false, until: between(state, 25, 35), target: driverAt };
  const options = CITY_LANDMARKS.map(landmark => ({ landmark, curb: curbNear(landmark.position, w) }))
    .filter(entry => entry.curb && gap(entry.curb, at) >= 220 && gap(entry.curb, at) <= 650);
  if (options.length) {
    const pick = choose(state, options);
    scene.lift = { offered: false, boarded: false, done: false, failed: false, destination: pick.curb!, name: pick.landmark.name,
      vehicleId: null, seatWarned: false, waiting: 0 };
  }
  scene.place = placeName(at); scene.title = `Breakdown ${scene.place}`;
  return scene;
}

function stageShopFire(s: GameState, state: WorldIncidentState, w: WorldDefinition, h: WorldIncidentHooks, view: ViewBounds | undefined, id: number): WorldIncidentScene | undefined {
  const site = findShopSite(s, state, w, view, s.civic?.scenes.map(scene => scene.origin));
  if (!site) return undefined;
  const { road, door, normal } = site, d = road.direction, side = road.side, tangent = { x: -normal.z, z: normal.x };
  const facade = { x: door.x - normal.x * 1.6, z: door.z - normal.z * 1.6 }, spread = Math.max(1.2, Math.min(3.2, site.facade / 2 - 1));
  const patch = (shift: number, heat: number): FirePatch => ({ x: facade.x + normal.x * .8 + tangent.x * shift, z: facade.z + normal.z * .8 + tangent.z * shift, heat });
  const scene = newScene(s, id, 'shop-fire', road, site.district, door), doorAlong = alongOf(road, door);
  const spot = spotFinder(s, road, w, view);
  const keeperAt = spot(doorAlong - d * 2, side * 7.8), customerAt = spot(doorAlong + d * 2.2, side * 7.8);
  const overcomeAt = [1.3, -1.3, 0].map(shift => ({ x: door.x + tangent.x * shift, z: door.z + tangent.z * shift }))
    .find(at => footClear(s, at, w) && unseen(s, at, view, w));
  if (!keeperAt || !customerAt || !overcomeAt) return undefined;
  addCast(s, scene, 'shopkeeper', keeperAt, headingTo(keeperAt, door));
  addCast(s, scene, 'customer', customerAt, headingTo(customerAt, door));
  addCast(s, scene, 'overcome', overcomeAt, headingTo(door, { x: door.x + normal.x, z: door.z + normal.z }), 'sitting');
  scene.fire = { patches: [patch(0, .65), patch(-spread, .45), patch(spread, .45)], door: point(door), normal: point(normal),
    removed: 0, player: 0, burnTick: 0, out: false, outAt: 0, overhaul: 0 };
  scene.evacuation = { rescued: false };
  scene.place = site.name ?? choose(state, INCIDENT_SHOP_NAMES[site.district]); scene.title = `Fire at ${scene.place}`;
  scene.reportAt = between(state, 3, 6);
  return scene;
}

/** A curb point on the nearest grid street, for drop-offs whose landmark sits inside a block. */
function curbNear(p: Vec2, w: WorldDefinition): Vec2 | undefined {
  let best: Vec2 | undefined, bestGap = Infinity;
  for (const axis of ['x', 'z'] as const) {
    const lines = roadCrossings({ axis: axis === 'x' ? 'z' : 'x' }, w), crossings = roadCrossings({ axis }, w);
    for (const line of lines) {
      const road = { axis, line }, along = clamp(alongOf(road, p), crossings[0] + 12, crossings[crossings.length - 1] - 12);
      const at = roadPoint(road, along, offsetOf(road, p) >= 0 ? 5.2 : -5.2), distance = gap(at, p);
      if (distance < bestGap) { best = at; bestGap = distance; }
    }
  }
  return bestGap < 70 ? best : undefined;
}

// ---- Scene step ----
function stepScene(c: Ctx): void {
  const { s, scene } = c;
  scene.elapsed += c.dt;
  for (const cast of scene.cast) {
    cast.spray = undefined;
    if (cast.role === 'firefighter') cast.pose = undefined;
  }
  readEvents(c);
  stepThefts(c);
  for (const unit of scene.units) stepUnit(c, unit);
  if (scene.family === 'shop-fire') stepFirePatches(c);
  if (scene.phase === 'live') {
    if (!scene.reported && scene.elapsed >= scene.reportAt) { scene.reported = true; dispatch(c); }
    discover(c);
    if (scene.family === 'collision') stepCollision(c);
    else if (scene.family === 'breakdown') stepBreakdown(c);
    else stepShopFire(c);
    if (scene.units.some(unit => unit.state === 'on-scene') && gap(playerPosition(s), scene.origin) < 60) scene.watched = true;
    if (scene.phase === 'live') closeCheck(c);
  }
  stepPeople(c);
  if (scene.phase === 'resolved') teardown(c);
}
function closeCheck(c: Ctx): void {
  const { s, scene } = c, job = worldIncidentJob(scene), far = gap(playerPosition(s), scene.origin) > T.closeDistance;
  if (!job && far) resolve(c, true);
  else if (scene.elapsed > (job ? T.lifetime * 2 : T.lifetime)) resolve(c, far);
}
function discover(c: Ctx): void {
  const { s, state, scene, w, h } = c;
  if (scene.discovered) return;
  scene.lookTimer -= c.dt;
  if (scene.lookTimer > 0) return;
  scene.lookTimer = .25;
  const p = playerPosition(s);
  const pieces: Vec2[] = [...scene.cast.map(cast => actorOf(s, cast.id)).filter((actor): actor is NpcState => !!actor && actor.mode !== 'riding'),
    ...scene.vehicles.map(entry => carOf(s, entry.id)).filter((car): car is VehicleState => !!car), ...scene.fire?.patches ?? []];
  const visible = pieces.some(piece => gap(piece, p) < T.discoverDistance && streetLineOfSight(s, p, piece, w));
  const heard = scene.units.some(unit => {
    const car = unit.state === 'inbound' ? carOf(s, unit.vehicleId) : undefined;
    return !!car && car.siren && gap(car, p) < T.sirenHearing;
  });
  if (!visible && !heard) return;
  scene.discovered = true; state.stats.witnessed++; h.capture();
  receipt(h, scene, 'incident_started', `${scene.title}. ${choose(state, worldIncidentFamily(scene.family).telegraph)}`);
  scene.lastBark = scene.elapsed;
}
function dispatch(c: Ctx): void {
  const { s, scene } = c, road = scene.road, d = road.direction;
  if (scene.family === 'collision') {
    const A = sceneCar(s, scene, 'struck');
    planUnit(c, 'medical', A ? alongOf(road, A) : road.along, { opposite: true });
  } else if (scene.family === 'breakdown') {
    const car = sceneCar(s, scene, 'stranded'), along = car ? alongOf(road, car) : road.along;
    const length = car ? vehicleSpec(car).length : 4.6, pickup = modelSize(RESPONDER_NAMES.roadside.model).length;
    planUnit(c, 'roadside', along - d * (length / 2 + pickup / 2 + 2.5), { shifts: [0, -3, -6, 3] });
  } else planUnit(c, 'fire', alongOf(road, scene.fire!.door) + d * 7);
}

// ---- People ----
const actorOf = (s: GameState, id: string | null | undefined) => id ? s.peds.find(actor => actor.id === id) : undefined;
const carOf = (s: GameState, id: string | null | undefined) => id ? s.vehicles.find(car => car.id === id) : undefined;
const castOf = (scene: WorldIncidentScene, role: IncidentCastRole) => scene.cast.find(cast => cast.role === role);
const entryOf = (scene: WorldIncidentScene, role: IncidentVehicleRole) => scene.vehicles.find(entry => entry.role === role);
const unitOf = (scene: WorldIncidentScene, service: ResponderService) => scene.units.find(unit => unit.service === service);
function sceneCar(s: GameState, scene: WorldIncidentScene, role: IncidentVehicleRole): VehicleState | undefined {
  const entry = entryOf(scene, role);
  return entry && !entry.taken ? carOf(s, entry.id) : undefined;
}
/** A scene person still able to take part: alive and neither fleeing nor walking off. */
function present(s: GameState, cast: IncidentCast | undefined): NpcState | undefined {
  const actor = cast && actorOf(s, cast.id);
  return actor && actor.health > 0 && actor.mode !== 'downed' && cast.task !== 'panic' && cast.task !== 'flee' && cast.task !== 'leave' ? actor : undefined;
}
function carPoint(car: Pose, along: number, lateral = 0): Vec2 {
  const f = forwardOf(car.heading);
  return { x: car.x + f.x * along - f.z * lateral, z: car.z + f.z * along + f.x * lateral };
}
const noseOf = (car: VehicleState) => carPoint(car, vehicleSpec(car).length / 2 + .8);
const tailOf = (car: VehicleState) => carPoint(car, -(vehicleSpec(car).length / 2 + .8));
const doorOf = (car: VehicleState, side: 1 | -1) => carPoint(car, .2, side * (vehicleSpec(car).width / 2 + .7));
function ride(actor: NpcState, car: VehicleState): void {
  actor.mode = 'riding'; actor.vehicleId = car.id; actor.x = car.x; actor.z = car.z; actor.heading = car.heading;
  actor.previous = { x: car.x, z: car.z, heading: car.heading }; actor.moving = false; actor.path = []; actor.pathIndex = 0;
}
function clearDismount(s: GameState, actor: NpcState, car: VehicleState, w: WorldDefinition, prefer = 1,
  reserved: readonly Vec2[] = []): Vec2 | undefined {
  if (Math.hypot(car.vx, car.vz) > .8) return undefined;
  const exits = vehicleExitPositions(car), order = [exits[prefer], ...exits.filter((_, index) => index !== prefer)];
  return order.find(at => footClear(s, at, w, [car.id]) && clearFootSegment(car, at, w, .2)
    && (s.player.vehicleId !== null || gap(at, s.player) > 1.1)
    && s.crowd.every(ped => ped.health <= 0 || gap(ped, at) > 1.1)
    && reserved.every(other => gap(other, at) > 1.3));
}
function exitAt(actor: NpcState, car: VehicleState, at: Vec2): void {
  actor.mode = actor.health > 0 ? 'waiting' : 'downed'; actor.vehicleId = null; actor.x = at.x; actor.z = at.z; actor.heading = car.heading;
  actor.previous = { x: at.x, z: at.z, heading: car.heading }; actor.moving = false; actor.path = []; actor.pathIndex = 0; actor.repathTimer = 0;
}
/** Occupants remain aboard when a door is blocked; callers retry without moving a body through scenery. */
function dismount(s: GameState, actor: NpcState, car: VehicleState, w: WorldDefinition, prefer = 1): boolean {
  const at = clearDismount(s, actor, car, w, prefer);
  if (!at) return false;
  exitAt(actor, car, at); return true;
}
/** Claiming a responder is atomic: all occupied exits are proved before any crew member moves. */
export function claimWorldIncidentVehicle(s: GameState, car: VehicleState, w: WorldDefinition): boolean {
  const state = s.worldIncidents, scene = state?.scene;
  const entry = scene?.vehicles.find(entry => entry.id === car.id);
  const unit = scene?.units.find(unit => unit.vehicleId === car.id && !['lost', 'gone'].includes(unit.state));
  if (!state || !entry && !unit && !state.strays.includes(car.id)) return true;
  if (entry?.claimed || entry?.taken) {
    state.strays = state.strays.filter(id => id !== car.id);
    return true;
  }
  const exits: { actor: NpcState; at: Vec2 }[] = [];
  for (const actor of s.peds) {
    if (actor.mode !== 'riding' || actor.vehicleId !== car.id || !actor.id.startsWith(ACTOR_PREFIX)) continue;
    const at = clearDismount(s, actor, car, w, exits.length % 2, exits.map(exit => exit.at));
    if (!at) return false;
    exits.push({ actor, at });
  }
  for (const { actor, at } of exits) {
    exitAt(actor, car, at);
    const cast = scene?.cast.find(cast => cast.id === actor.id);
    if (cast && !unit) { cast.task = 'panic'; cast.pose = undefined; }
  }
  if (entry) { entry.claimed = true; entry.leaving = false; }
  state.strays = state.strays.filter(id => id !== car.id);
  forgetDrive(car); car.role = 'parked'; car.towedBy = undefined;
  return true;
}
/** Riders travel inside their vehicle; a rider whose vehicle is gone leaves with it. */
function syncRiders(s: GameState): void {
  let orphaned = false;
  for (const actor of s.peds) {
    if (actor.mode !== 'riding' || !actor.id.startsWith(ACTOR_PREFIX)) continue;
    const car = carOf(s, actor.vehicleId);
    if (!car) { orphaned = true; actor.health = 0; continue; }
    actor.previous = { x: actor.x, z: actor.z, heading: actor.heading };
    actor.x = car.x; actor.z = car.z; actor.heading = car.heading;
  }
  if (orphaned) s.peds = s.peds.filter(actor => !(actor.mode === 'riding' && actor.id.startsWith(ACTOR_PREFIX) && !carOf(s, actor.vehicleId)));
}
/** Walks someone off the scene, away from the player; teardown removes them out of sight. */
function sendAway(c: Ctx, cast: IncidentCast, flee = false): void {
  const actor = actorOf(c.s, cast.id);
  if (!actor || actor.mode === 'riding') return;
  const p = playerPosition(c.s), dx = actor.x - p.x, dz = actor.z - p.z, length = Math.hypot(dx, dz) || 1;
  const along = alongOf(c.scene.road, actor), direction = (along - alongOf(c.scene.road, p)) >= 0 ? 1 : -1;
  const target = gap(actor, c.scene.origin) < 40 ? roadPoint(c.scene.road, along + direction * 40, c.scene.road.side * 8.6)
    : { x: actor.x + dx / length * 30, z: actor.z + dz / length * 30 };
  cast.task = flee ? 'flee' : 'leave'; cast.home = target; cast.pose = undefined;
}
function stepPeople(c: Ctx): void {
  const { s, scene, w, dt } = c;
  for (const cast of scene.cast) {
    const actor = actorOf(s, cast.id);
    if (!actor) continue;
    if (cast.task === 'exit' && actor.mode === 'riding') {
      const car = carOf(s, actor.vehicleId);
      if (car && dismount(s, actor, car, w)) {
        if (actor.health > 0) sendAway(c, cast); else { cast.task = 'idle'; cast.pose = undefined; }
      }
    }
    if (actor.health <= 0) continue;
    if (actor.mode === 'riding') continue;
    if (cast.task === 'panic') sendAway(c, cast, true);
    if (cast.task === 'flee') walk(actor, cast.home, 3.4, dt, s, w, .8);
    else if (cast.task === 'leave') walk(actor, cast.home, 1.4, dt, s, w, .8);
  }
}

// ---- Receipts, barks and deeds ----
function receipt(h: WorldIncidentHooks, scene: WorldIncidentScene, key: string, text: string): void {
  h.emit('mission', key, { ref: scene.family, x: scene.origin.x, z: scene.origin.z, text });
}
function say(c: Ctx, cast: IncidentCast | undefined, line: string, force = false): void {
  const actor = cast && actorOf(c.s, cast.id);
  if (!actor || actor.health <= 0 || gap(actor, playerPosition(c.s)) > 30) return;
  if (!force && c.scene.elapsed - c.scene.lastBark < 8) return;
  c.scene.lastBark = c.scene.elapsed;
  c.h.emit('dialogue', 'incident_bark', { ref: cast.role, x: actor.x, z: actor.z, text: line, speaker: cast.name });
}
/** The lines recorded in this person's voice, or every line when none of them is. */
function linesFor(cast: IncidentCast | undefined, lines: readonly string[]): readonly string[] {
  const own = cast ? lines.filter(line => INCIDENT_TAKES.some(take => take.role === cast.role && take.text === line)) : [];
  return own.length ? own : lines;
}
function addDeed(scene: WorldIncidentScene, deed: WorldIncidentDeed): void { if (!scene.deeds.includes(deed)) scene.deeds.push(deed); }
function pay(s: GameState, scene: WorldIncidentScene, amount: number): number {
  const cash = creditCash(s, Math.max(0, Math.round(amount)));
  scene.cash += cash;
  return cash;
}
function charges(s: GameState, id: 'medkit' | 'repair-kit'): number {
  const ammo = s.combat.ammo[id];
  return combatOwns(s.combat, id) && ammo ? ammo.magazine + ammo.reserve : 0;
}
function spend(s: GameState, id: 'medkit' | 'repair-kit'): void {
  const ammo = s.combat.ammo[id];
  if (ammo.magazine > 0) ammo.magazine--; else ammo.reserve = Math.max(0, ammo.reserve - 1);
}
/** Anyone at the scene who sees the player take advantage reports it. */
function exploit(c: Ctx, deed: WorldIncidentDeed, amount: number, text: string): void {
  const { s, state, scene, w, h } = c;
  addDeed(scene, deed); scene.exploited = true;
  const paid = pay(s, scene, amount);
  const witness = scene.cast.find(cast => { const actor = present(s, cast); return !!actor && sees(s, actor, s.player, w); });
  if (witness) {
    scene.witnessedExploit = true;
    say(c, witness, choose(state, linesFor(witness, INCIDENT_BARKS.witnessed)), true);
    h.report(1, point(s.player), true);
  }
  receipt(h, scene, 'incident_deed', `${text}${paid ? ` +$${paid}.` : ''}${witness ? ' Someone saw you.' : ''}`);
}
function thank(c: Ctx, cast: IncidentCast | undefined): void { say(c, cast, choose(c.state, linesFor(cast, INCIDENT_BARKS.thanks)), true); }
function ambientBark(c: Ctx, cast: IncidentCast | undefined, lines: readonly string[]): void {
  if (!c.scene.discovered || c.scene.elapsed - c.scene.lastBark < 11 || !present(c.s, cast)) return;
  say(c, cast, choose(c.state, lines));
}

// ---- Event reading: extinguisher sprays and repair kits used from the weapon wheel ----
function readEvents(c: Ctx): void {
  const { s, scene } = c;
  for (const event of s.events) {
    if (event.id <= scene.seenEvent || !event.effect || event.x === undefined || event.z === undefined) continue;
    if (event.effect.kind === 'extinguish' && !event.effect.instigatorId && scene.fire && scene.phase === 'live') sprayFire(c, event);
    else if (event.effect.kind === 'repair' && scene.repair && !scene.repair.done && scene.phase === 'live') {
      const car = sceneCar(s, scene, 'stranded');
      if (car && Math.hypot(event.x - car.x, event.z - car.z) < .5) finishPlayerRepair(c, car, 'repair');
    }
  }
  scene.seenEvent = s.eventSerial;
}
function sprayFire(c: Ctx, event: GameEvent): void {
  const fire = c.scene.fire!, effect = event.effect!;
  let hit = false;
  for (const patch of fire.patches) {
    if (patch.heat <= 0) continue;
    const dx = patch.x - event.x!, dz = patch.z - event.z!, distance = Math.hypot(dx, dz);
    const aimed = distance < 1 || ((effect.directionX ?? 0) * dx + (effect.directionZ ?? -1) * dz) / distance > .35;
    if (distance > effect.radius + .8 || !aimed || !clearFireLine(c.s, { x: event.x!, z: event.z! }, patch, c.w)) continue;
    const removed = Math.min(patch.heat, .065);
    patch.heat -= removed; fire.removed += removed; fire.player += removed; hit = true;
  }
  // A spray that changed nothing else in combat was free; one that reached the fire spends a charge.
  const ammo = c.s.combat.ammo.extinguisher;
  if (hit && effect.duration < .3 && ammo && ammo.magazine > 0) ammo.magazine--;
}

// ---- Thefts ----
function stepThefts(c: Ctx): void {
  const { s, state, scene, h } = c, driven = s.player.vehicleId;
  if (!driven) return;
  for (const unit of scene.units) if (unit.vehicleId === driven && unit.state !== 'lost' && unit.state !== 'gone') loseUnit(c, unit, true);
  const entry = scene.vehicles.find(item => item.id === driven && !item.taken && !RESPONDER_ROLES.has(item.role));
  if (!entry || entry.role === 'struck' && scene.recovery?.active) return;
  const car = carOf(s, driven);
  if (!car) return;
  if (gap(car, entry.staged) <= 30) { if (entry.role === 'striking' && scene.lane) scene.lane.byPlayer = true; return; }
  entry.taken = true; forgetDrive(car); car.workLights = false;
  addDeed(scene, 'vehicle-theft'); scene.exploited = true;
  state.strays = state.strays.filter(id => id !== car.id);
  h.report(1, point(car), true);
  receipt(h, scene, 'incident_deed', 'You drove off in a car from the scene.');
  if (entry.role === 'struck') { const tow = unitOf(scene, 'recovery'); if (tow) recallUnit(c, tow); }
  const left = castOf(scene, entry.role === 'struck' ? 'owner' : entry.role === 'striking' ? 'other-driver' : 'stranded');
  if (left && present(s, left)) sendAway(c, left);
}
function loseUnit(c: Ctx, unit: ResponderUnit, stolen: boolean): void {
  const { s, state, scene, w, h } = c, car = carOf(s, unit.vehicleId);
  unit.state = 'lost'; unit.carrying = [];
  if (!car) return;
  forgetDrive(car); car.siren = false; car.beacons = false; car.workLights = false;
  for (const actor of s.peds) if (actor.mode === 'riding' && actor.vehicleId === car.id && actor.id.startsWith(ACTOR_PREFIX)) {
    if (!dismount(s, actor, car, w)) { const cast = scene.cast.find(cast => cast.id === actor.id); if (cast) cast.task = 'exit'; }
  }
  for (const other of s.vehicles) if (other.towedBy === car.id) other.towedBy = undefined;
  scene.vehicles = scene.vehicles.filter(entry => entry.id !== car.id);
  if (stolen) state.strays = state.strays.filter(id => id !== car.id);
  else if (!state.strays.includes(car.id)) state.strays.push(car.id);
  for (const id of unit.crew) { const cast = scene.cast.find(entry => entry.id === id); if (cast && present(s, cast)) sendAway(c, cast); }
  if (!stolen) return;
  addDeed(scene, 'vehicle-theft'); scene.exploited = true;
  h.report(2, point(car), false);
  receipt(h, scene, 'incident_deed', `You took the ${RESPONDER_NAMES[unit.service].vehicle}.`);
}

// ---- Responders ----
interface UnitPlan { opposite?: boolean; shifts?: readonly number[]; dispatchAt?: number; route?: (stand: Vec2) => { approach: Vec2; finish: Vec2[] } }
function planUnit(c: Ctx, service: ResponderService, along: number, plan: UnitPlan = {}): ResponderUnit {
  const { s, scene, w } = c, road = scene.road, direction: 1 | -1 = plan.opposite ? road.direction > 0 ? -1 : 1 : road.direction;
  const side = laneSide(road.axis, direction), heading = travelHeading(road.axis, direction), model = RESPONDER_NAMES[service].model;
  const offset = side * curbOffset(modelSize(model).width);
  let standAlong = along;
  for (const shift of plan.shifts ?? [0, 3, -3, 6, -6, 9]) {
    const candidate = along + direction * shift;
    if (poseClear(s, modelPose(model, roadPoint(road, candidate, offset), heading), w)) { standAlong = candidate; break; }
  }
  const stand = roadPoint(road, standAlong, offset);
  const route = plan.route?.(stand) ?? { approach: roadPoint(road, standAlong - direction * 13, side * T.laneOffset),
    finish: [roadPoint(road, standAlong - direction * 6, side * 4.2), stand] };
  const unit: ResponderUnit = { service, vehicleId: null, crew: [], state: 'dispatched', stand, approach: route.approach, heading, direction,
    finish: route.finish, dispatchAt: plan.dispatchAt ?? scene.elapsed, nextTry: 0, spawnedAt: 0, arrivedAt: 0, departAt: 0, recalled: false, carrying: [] };
  scene.units.push(unit);
  return unit;
}
const emergency = (unit: ResponderUnit) => unit.service === 'medical' || unit.service === 'fire';
const cruiseFor = (unit: ResponderUnit) => emergency(unit) && !unit.recalled ? 13 : 10;
function unitContext(service: ResponderService): Spawnable {
  return service === 'medical' ? { source: 'emergency', service: 'medical', tier: 1 } : service === 'fire' ? { source: 'emergency', service: 'fire', tier: 1 }
    : service === 'recovery' ? { source: 'mission', tag: 'recovery-truck' } : { source: 'mission', tag: 'utility' };
}
function spawnUnit(c: Ctx, unit: ResponderUnit): void {
  const { s, state, scene, w, h, view } = c;
  if (scene.elapsed < unit.nextTry) return;
  unit.nextTry = scene.elapsed + 3;
  const names = RESPONDER_NAMES[unit.service];
  const found = findApproach(s, state, w, view, names.model, unit.approach, unit.finish);
  if (!found) return;
  const car = h.spawnVehicle({ id: `${VEHICLE_PREFIX}${scene.id}-${unit.service}`, modelId: names.model, context: unitContext(unit.service), position: found.at, heading: found.heading });
  if (!car) return;
  car.role = emergency(unit) ? 'emergency' : 'mission';
  car.siren = emergency(unit); car.beacons = false; car.workLights = false;
  scene.vehicles.push({ id: car.id, role: unit.service, staged: { x: car.x, z: car.z, heading: car.heading }, taken: false, leaving: false, leftAt: 0 });
  unit.vehicleId = car.id; unit.crew = [];
  for (let index = 0; index < names.count; index++) {
    const cast = addCast(s, scene, names.crew, car, car.heading, undefined, names.crewName);
    ride(actorOf(s, cast.id)!, car);
    unit.crew.push(cast.id);
  }
  startDrive(s, car, found.route, 'arrive', w, cruiseFor(unit));
  unit.state = 'inbound'; unit.spawnedAt = scene.elapsed;
}
function stepUnit(c: Ctx, unit: ResponderUnit): void {
  const { s, scene, w } = c;
  if (unit.state === 'dispatched') { if (scene.elapsed >= unit.dispatchAt) spawnUnit(c, unit); return; }
  if (unit.state === 'gone' || unit.state === 'lost') return;
  const car = carOf(s, unit.vehicleId);
  if (!car) { unit.state = 'gone'; return; }
  if (car.health <= 0 || car.damage?.burning) { stopDrive(car); loseUnit(c, unit, false); return; }
  if (unit.service === 'fire' && unit.crew.length && unit.crew.every(id => !present(s, scene.cast.find(cast => cast.id === id)))) {
    // A dead or fleeing crew cannot leave an empty pumper reported on scene
    // until the incident's lifetime expires. Temporary stuns remain recoverable.
    stopDrive(car); loseUnit(c, unit, false); return;
  }
  if (unit.state === 'inbound') {
    const drive = driving(car);
    if (drive?.arrived || gap(car, unit.stand) < 9 && car.speed < .3 && (drive?.waiting ?? 0) > 2.5) arriveUnit(c, unit, car);
    else if (scene.elapsed - unit.spawnedAt > T.unitBudget) rescueUnit(c, unit, car);
    return;
  }
  if (unit.state === 'on-scene') {
    unit.crew.forEach((id, index) => {
      const actor = actorOf(s, id), cast = scene.cast.find(cast => cast.id === id);
      if (!actor || !cast || actor.health <= 0 || actor.mode !== 'riding' || cast.task !== 'deploy') return;
      if (dismount(s, actor, car, w, index % 2 === 0 ? 1 : 0)) { cast.task = 'idle'; cast.home = point(actor); }
    });
    return;
  }
  if (unit.state === 'boarding') {
    if (Math.hypot(car.vx, car.vz) > .8) return;
    towAlong(s, car, 1);
    let ready = true;
    [...unit.crew, ...unit.carrying].forEach((id, index) => {
      const actor = actorOf(s, id), cast = scene.cast.find(entry => entry.id === id), carried = index >= unit.crew.length;
      if (!actor || actor.health <= 0 || actor.mode === 'riding' || !cast || cast.task === 'flee' || cast.task === 'panic' || cast.task === 'leave') return;
      if (unit.service === 'fire' && !capableFirefighter(s, cast, actor)) { ready = false; return; }
      const door = carried ? unit.service === 'medical' ? tailOf(car) : doorOf(car, 1) : doorOf(car, index % 2 === 0 ? -1 : 1);
      const late = scene.elapsed - unit.departAt > 25;
      const reached = walk(actor, door, carried ? 1.3 : 2.2, c.dt, s, w, .5) || gap(actor, door) < 1.3;
      const clear = unit.service !== 'fire' || clearFireLine(s, actor, door, w);
      if (reached && clear || unit.service !== 'fire' && late && unseen(s, actor, c.view, w)) {
        ride(actor, car); cast.task = 'aboard'; cast.pose = undefined;
      } else if (unit.service === 'fire' && late && unseen(s, actor, c.view, w)) sendAway(c, cast);
      else ready = false;
    });
    if (ready) {
      if (unit.service === 'fire' && !unit.crew.some(id => {
        const actor = actorOf(s, id); return actor?.mode === 'riding' && actor.vehicleId === car.id;
      })) { stopDrive(car); loseUnit(c, unit, false); }
      else departUnit(c, unit, car);
    }
    return;
  }
  if (unit.state === 'outbound') {
    towAlong(s, car, 1);
    const far = gap(car, playerPosition(s)) > 90, late = scene.elapsed - unit.departAt > T.unitLeaveTimeout;
    if ((far || late) && unseen(s, car, c.view, w, 90)) { removeVehicle(s, car, scene); unit.state = 'gone'; }
  }
}
function towAlong(s: GameState, truck: VehicleState, blend: number): void {
  for (const towed of s.vehicles) if (towed.towedBy === truck.id) trailTowedCar(truck, towed, blend);
}
function arriveUnit(c: Ctx, unit: ResponderUnit, car: VehicleState): void {
  const { s, scene, w, h } = c;
  stopDrive(car); car.siren = false; car.beacons = true; car.workLights = true;
  unit.state = 'on-scene'; unit.arrivedAt = scene.elapsed;
  unit.crew.forEach((id, index) => {
    const actor = actorOf(s, id), cast = scene.cast.find(entry => entry.id === id);
    const deployed = !actor || actor.mode !== 'riding' || dismount(s, actor, car, w, index % 2 === 0 ? 1 : 0);
    if (cast) { cast.task = deployed ? 'idle' : 'deploy'; cast.home = actor ? point(actor) : cast.home; }
  });
  if (scene.discovered && scene.phase === 'live') receipt(h, scene, 'incident_arrived', `${RESPONDER_NAMES[unit.service].service} on scene.`);
}
/** A unit that cannot thread traffic is moved, out of sight, to its approach point and tries again. */
function rescueUnit(c: Ctx, unit: ResponderUnit, car: VehicleState): void {
  const { s, scene, w, view } = c;
  unit.spawnedAt = scene.elapsed - T.unitBudget + 5;
  if (!unseen(s, car, view, w, 90) || !unseen(s, unit.approach, view, w, 90)) return;
  if (!poseClear(s, modelPose(car.modelId, unit.approach, unit.heading), w, [car.id])) return;
  Object.assign(car, { x: unit.approach.x, z: unit.approach.z, heading: unit.heading, vx: 0, vz: 0, speed: 0 });
  car.previous = { x: car.x, z: car.z, heading: car.heading };
  startDrive(s, car, [point(unit.approach), ...unit.finish], 'arrive', w, cruiseFor(unit));
  unit.spawnedAt = scene.elapsed;
}
function beginBoarding(c: Ctx, unit: ResponderUnit): void {
  if (unit.state !== 'on-scene') return;
  unit.state = 'boarding'; unit.departAt = c.scene.elapsed;
  for (const id of unit.crew) { const cast = c.scene.cast.find(entry => entry.id === id); if (cast && cast.task !== 'flee' && cast.task !== 'leave') { cast.task = 'board'; cast.pose = undefined; } }
}
function departUnit(c: Ctx, unit: ResponderUnit, car: VehicleState): void {
  const { s, scene, w } = c;
  unit.state = 'outbound'; unit.departAt = scene.elapsed;
  car.beacons = false; car.workLights = unit.service === 'recovery' && s.vehicles.some(other => other.towedBy === car.id);
  car.siren = unit.service === 'medical' && unit.carrying.some(id => actorOf(s, id)?.mode === 'riding');
  startDrive(s, car, exitRoute(car, scene.road, unit.direction, w), 'leave', w, cruiseFor(unit));
}
/** A unit that is no longer needed still drives away physically. */
function recallUnit(c: Ctx, unit: ResponderUnit): void {
  const { s, scene, w } = c;
  unit.recalled = true;
  if (unit.state === 'dispatched') { unit.state = 'gone'; return; }
  const car = carOf(s, unit.vehicleId);
  if (!car) { if (unit.state !== 'lost') unit.state = 'gone'; return; }
  if (unit.state === 'inbound') {
    const road = roadFrame(car, w);
    unit.state = 'outbound'; unit.departAt = scene.elapsed; car.siren = false;
    startDrive(s, car, exitRoute(car, road, road.direction, w), 'leave', w, cruiseFor(unit));
  } else if (unit.state === 'on-scene') beginBoarding(c, unit);
}
function crewOf(s: GameState, scene: WorldIncidentScene, unit: ResponderUnit): { cast: IncidentCast; actor: NpcState }[] {
  return unit.crew.map(id => scene.cast.find(entry => entry.id === id)).filter((cast): cast is IncidentCast => !!cast)
    .map(cast => ({ cast, actor: present(s, cast)! })).filter(entry => !!entry.actor && entry.actor.mode !== 'riding');
}

// ---- Collision ----
function stepCollision(c: Ctx): void {
  const { s, state, scene, w, dt } = c, road = scene.road, d = road.direction, side = road.side;
  const A = sceneCar(s, scene, 'struck'), B = sceneCar(s, scene, 'striking'), entryB = entryOf(scene, 'striking');
  const owner = castOf(scene, 'owner'), other = castOf(scene, 'other-driver'), patient = castOf(scene, 'patient');
  const ownerA = present(s, owner), otherA = present(s, other), patientA = present(s, patient);
  const argument = scene.argument!, care = scene.patient!, lane = scene.lane!;
  const medical = unitOf(scene, 'medical'), recovery = unitOf(scene, 'recovery');

  // The drivers argue until someone calms them, the medics are busy, or they tire of it.
  if (!argument.over && (scene.elapsed >= argument.endAt || !ownerA || !otherA)) argument.over = true;
  if (!argument.over && ownerA && otherA) {
    for (const [cast, actor, rival] of [[owner!, ownerA, otherA], [other!, otherA, ownerA]] as const)
      if (gap(actor, cast.home) > 1 ? !walk(actor, cast.home, 1.4, dt, s, w, .5) : true) face(actor, rival);
    if (scene.elapsed - scene.lastBark >= 9) {
      const speaker = scene.elapsed % 2 < 1 ? owner : other;
      say(c, speaker, choose(state, linesFor(speaker, INCIDENT_BARKS.argument)));
    }
  } else if (!care.treated) ambientBark(c, patient, INCIDENT_BARKS.patient);

  // The other driver backs out and drives on once the argument is over.
  if (argument.over && other && otherA && B && entryB && !entryB.claimed && !entryB.leaving && s.player.vehicleId !== B.id) {
    const door = doorOf(B, -1);
    if (walk(otherA, door, 1.5, dt, s, w, .5) || gap(otherA, door) < 1.3) {
      ride(otherA, B); other.task = 'aboard';
      const alongA = A ? alongOf(road, A) : alongOf(road, entryOf(scene, 'struck')!.staged), lengthA = A ? vehicleSpec(A).length : 4.6;
      const probe = probeVehicle(B.modelId, roadPoint(road, alongA + d * (lengthA / 2 + 9), side * T.laneOffset), travelHeading(road.axis, d));
      if (startDrive(s, B, [point(B), roadPoint(road, alongA - d * 1.5, side * 1.9), ...exitRoute(probe, road, d, w)], 'leave', w, 9)) {
        B.reverseTimer = 1; B.workLights = false; entryB.leaving = true; entryB.leftAt = scene.elapsed;
      }
    }
  }
  if (lane.blocked && entryB) {
    const shifted = B ? Math.abs(alongOf(road, B) - alongOf(road, entryB.staged)) > 18 : true;
    if (!B || B.health <= 0 || shifted || offsetOf(road, B) * side >= 4.4 || argument.over && !otherA && !entryB.leaving) {
      lane.blocked = false;
      if (lane.byPlayer && !entryB.taken && !scene.deeds.includes('lane')) {
        addDeed(scene, 'lane'); receipt(c.h, scene, 'incident_deed', 'You moved the car out of the lane.');
      }
    }
  }

  // Comfort holds only while the player stays beside the passenger.
  if (care.comfortUntil > 0) {
    if (!patientA || s.player.vehicleId || gap(s.player, patientA) > 3) care.comfortUntil = 0;
    else if (scene.elapsed >= care.comfortUntil) {
      care.comfortUntil = 0; addDeed(scene, 'comfort'); thank(c, patient);
      receipt(c.h, scene, 'incident_deed', 'You stayed with the injured passenger.');
    }
  }

  // Beacon Medical treats the passenger at the curb, then takes them in.
  if (medical?.state === 'on-scene') {
    const crew = crewOf(s, scene, medical);
    if (!patientA || care.treated) {
      if (!care.treated && patientA === undefined) beginBoarding(c, medical);
    } else {
      const lateral = forwardOf(travelHeading(road.axis, d));
      crew.forEach(({ cast, actor }, index) => {
        const sideSpot = { x: patientA.x + lateral.x * (index ? -1.1 : 1.1), z: patientA.z + lateral.z * (index ? -1.1 : 1.1) };
        if (cast.task === 'idle' && (walk(actor, sideSpot, 2.4, dt, s, w, .5) || gap(actor, sideSpot) < .8)) {
          cast.task = 'treat'; cast.pose = 'working'; cast.timer = care.stabilized ? 4 : 8;
          argument.endAt = Math.min(argument.endAt, scene.elapsed + 6);
        }
        if (cast.task === 'treat') { face(actor, patientA); cast.timer -= dt; }
      });
      const treating = crew.filter(entry => entry.cast.task === 'treat');
      if (treating.length && treating.every(entry => entry.cast.timer <= 0)) {
        care.treated = true; patient!.pose = undefined; patient!.task = 'board';
        medical.carrying = [patient!.id]; beginBoarding(c, medical);
      }
    }
  }
  if (patientA?.mode === 'riding') care.aboard = true;
  const medicalDone = !medical || medical.state === 'outbound' || medical.state === 'gone' || medical.state === 'lost';
  care.done = !patientA && !care.aboard || care.aboard && medicalDone || medical?.state === 'lost' || medical?.state === 'gone';

  // Rook & Venn take the struck car once the lane is clear, unless the player is driving it in.
  const job = scene.recovery;
  if (!lane.blocked && A && A.health > 0 && !A.towedBy && !entryOf(scene, 'struck')?.claimed && !job?.active && !recovery && scene.reported) {
    const lengthA = vehicleSpec(A).length, alongA = alongOf(road, A), truck = modelSize(RESPONDER_NAMES.recovery.model).length;
    planUnit(c, 'recovery', alongA + d * (lengthA / 2 + truck / 2 + 9), { shifts: [0, 3, 6], dispatchAt: scene.elapsed + 2,
      route: stand => ({ approach: roadPoint(road, alongA - d * 16, side * T.laneOffset),
        finish: [roadPoint(road, alongA, side * 1.35), roadPoint(road, alongA + d * (lengthA / 2 + 4), side * 2.6), stand] }) });
  }
  if (recovery?.state === 'on-scene') stepTow(c, recovery, A, owner, ownerA);
  if (job?.active && !job.done && !job.failed && !job.lapsed) stepRecoveryJob(c, A);

  const laneDone = !lane.blocked;
  if (care.done && laneDone && wreckSettled(c, A, recovery)) resolve(c, false);
}
function stepTow(c: Ctx, unit: ResponderUnit, A: VehicleState | undefined, owner: IncidentCast | undefined, ownerA: NpcState | undefined): void {
  const { s, scene, w, dt } = c, truck = carOf(s, unit.vehicleId), operator = crewOf(s, scene, unit)[0];
  if (!truck || !operator) { beginBoarding(c, unit); return; }
  const { cast, actor } = operator;
  if (!A || A.health <= 0 || entryOf(scene, 'struck')?.claimed || gap(A, truck) > 30) { beginBoarding(c, unit); return; }
  if (cast.task === 'idle') {
    const nose = noseOf(A);
    if (walk(actor, nose, 1.8, dt, s, w, .5) || gap(actor, nose) < .9) { cast.task = 'hook'; cast.pose = 'working'; cast.timer = 2.5; }
  } else if (cast.task === 'hook') {
    face(actor, A); cast.timer -= dt;
    if (cast.timer <= 0) {
      A.towedBy = truck.id; A.workLights = false; cast.task = 'winch'; cast.pose = undefined; cast.timer = 4.5;
      cast.home = carPoint(truck, -(vehicleSpec(truck).length / 2 - .6), vehicleSpec(truck).width / 2 + 1.4);
      if (owner && ownerA) { unit.carrying = [owner.id]; owner.task = 'board'; }
    }
  } else if (cast.task === 'winch') {
    walk(actor, cast.home, 1.6, dt, s, w, .4);
    trailTowedCar(truck, A, dt / Math.max(dt, cast.timer));
    cast.timer -= dt;
    if (cast.timer <= 0) beginBoarding(c, unit);
  }
}
function wreckSettled(c: Ctx, A: VehicleState | undefined, tow: ResponderUnit | undefined): boolean {
  const job = c.scene.recovery;
  if (job?.active) return job.done || job.failed || job.lapsed;
  const entry = entryOf(c.scene, 'struck');
  if (!A || !entry || entry.taken || entry.claimed || A.health <= 0) return true;
  return !!tow && (tow.state === 'outbound' || tow.state === 'gone' || tow.state === 'lost');
}
function nearestGarage(at: Vec2) {
  return CITY_SERVICES.filter(service => service.kind === 'repair').sort((a, b) => gap(a.position, at) - gap(b.position, at))[0];
}
function stepRecoveryJob(c: Ctx, A: VehicleState | undefined): void {
  const { s, scene, w, h, dt } = c, job = scene.recovery!;
  if (!A || A.health <= 0) {
    job.failed = true; receipt(h, scene, 'incident_job', 'The car is wrecked. The recovery is off.');
    return;
  }
  const curb = curbNear(job.garage, w);
  if ((gap(A, job.garage) < 14 || curb && gap(A, curb) < 9) && Math.hypot(A.vx, A.vz) < 1.5) {
    job.done = true; job.fee = pay(s, scene, between(c.state, 60, 110)); addDeed(scene, 'recovery');
    receipt(h, scene, 'incident_job', `You delivered the car to ${job.garageName}. +$${job.fee}.`);
    return;
  }
  job.away = s.player.vehicleId !== A.id && gap(playerPosition(s), A) > 140 ? job.away + dt : 0;
  if (job.away > 45) { job.lapsed = true; receipt(h, scene, 'incident_job', 'You left the car behind. The recovery is off.'); }
}

// ---- Breakdown ----
function stepBreakdown(c: Ctx): void {
  const { s, state, scene, w, h, dt } = c, road = scene.road, d = road.direction, side = road.side;
  const car = sceneCar(s, scene, 'stranded'), entry = entryOf(scene, 'stranded');
  const driver = castOf(scene, 'stranded'), driverA = present(s, driver), repair = scene.repair!, lift = scene.lift;
  const roadside = unitOf(scene, 'roadside');

  if (repair.patchUntil > 0) {
    if (!car || s.player.vehicleId || gap(s.player, noseOf(car)) > 2.6) repair.patchUntil = 0;
    else if (scene.elapsed >= repair.patchUntil) { repair.patchUntil = 0; finishPlayerRepair(c, car, 'patch'); }
  }

  // Patchwork's mechanic works at the hood; the pickup leaves after the car does.
  if (roadside?.state === 'on-scene') {
    const mechanic = crewOf(s, scene, roadside)[0];
    if (!car || !mechanic) beginBoarding(c, roadside);
    else if (!repair.done) {
      const { cast, actor } = mechanic, nose = noseOf(car);
      if (cast.task === 'idle' && (walk(actor, nose, 1.8, dt, s, w, .5) || gap(actor, nose) < .9)) { cast.task = 'work'; cast.pose = 'working'; cast.timer = 9; }
      if (cast.task === 'work') {
        face(actor, car); cast.timer -= dt;
        if (cast.timer <= 0) {
          const before = car.health;
          car.health = Math.min(100, car.health + 30); repairVehicleDamage(car, Math.max(car.health - before, 30));
          const damage = ensureVehicleDamage(car); damage.engine = Math.max(damage.engine ?? 1, .75);
          repair.done = true; repair.by = 'mechanic'; cast.task = 'idle'; cast.pose = undefined;
          if (lift?.offered && !lift.boarded) lift.offered = false;
        }
      }
    } else {
      const { cast, actor } = mechanic;
      if (cast.pose) cast.pose = undefined;
      walk(actor, doorOf(carOf(s, roadside.vehicleId) ?? car, 1), 1.4, dt, s, w, .8);
      if (!driverA || entry?.leaving && scene.elapsed - entry.leftAt > 2) beginBoarding(c, roadside);
    }
  }

  if (driver && driverA) {
    if (lift?.offered && !lift.boarded && !lift.failed && !lift.done) followForLift(c, driver, driverA);
    else if (repair.done && car && entry && !entry.claimed && !entry.leaving && driver.task !== 'aboard' && s.player.vehicleId !== car.id) {
      const door = doorOf(car, -1);
      if (walk(driverA, door, 1.5, dt, s, w, .5) || gap(driverA, door) < 1.3) {
        ride(driverA, car); driver.task = 'aboard'; car.workLights = false;
        if (startDrive(s, car, exitRoute(car, road, d, w), 'leave', w, 9)) { entry.leaving = true; entry.leftAt = scene.elapsed; }
      }
    } else if (!repair.done && !lift?.offered) wanderForHelp(c, driver, driverA, roadside);
  }
  if (lift?.boarded && !lift.done && !lift.failed) stepLift(c, driver);

  const settled = worldIncidentJob(scene) ? false : !driverA && !(driver && actorOf(s, driver.id)?.mode === 'riding')
    || !!lift?.done || !!lift?.failed || !car || !!entry?.taken || repair.done && !!entry?.leaving
    || roadside?.state === 'lost' && !repair.done;
  if (settled) resolve(c, false);
  else if (!repair.done) ambientBark(c, driver, INCIDENT_BARKS.stranded);
  void side; void state;
}
function wanderForHelp(c: Ctx, cast: IncidentCast, actor: NpcState, roadside: ResponderUnit | undefined): void {
  const { s, scene, w, dt } = c, road = scene.road, wander = scene.wander!, helped = roadside?.state === 'on-scene';
  if (cast.task === 'idle' && !helped && scene.elapsed >= wander.until) {
    wander.out = true; wander.target = roadPoint(road, alongOf(road, cast.home) - road.direction * between(c.state, 10, 14), road.side * 7.9);
    cast.task = 'out';
  }
  if (cast.task === 'out' && (helped || walk(actor, wander.target, 1.3, dt, s, w, .6))) { cast.task = helped ? 'back' : 'flag'; cast.timer = 6; }
  if (cast.task === 'flag') {
    face(actor, roadPoint(road, alongOf(road, actor) - road.direction * 20, road.side * 3)); cast.timer -= dt;
    if (cast.timer <= 0 || helped) cast.task = 'back';
  }
  if (cast.task === 'back' && walk(actor, cast.home, 1.3, dt, s, w, .6)) {
    cast.task = 'idle'; wander.out = false; wander.until = scene.elapsed + between(c.state, 25, 35);
  }
  if (cast.task === 'idle' && gap(actor, cast.home) < 1) face(actor, roadPoint(road, alongOf(road, actor) - road.direction * 20, road.side * 3));
}
function finishPlayerRepair(c: Ctx, car: VehicleState, deed: 'repair' | 'patch'): void {
  const { s, state, scene, h } = c, repair = scene.repair!;
  if (repair.done) return;
  if (deed === 'patch') { const damage = ensureVehicleDamage(car); damage.engine = Math.max(damage.engine ?? 1, .45); car.health = Math.min(100, car.health + 8); }
  repair.done = true; repair.by = 'player'; addDeed(scene, deed);
  const tip = pay(s, scene, deed === 'repair' ? between(state, 10, 25) : between(state, 5, 12));
  const roadside = unitOf(scene, 'roadside');
  if (roadside) recallUnit(c, roadside);
  if (scene.lift?.offered && !scene.lift.boarded) scene.lift.offered = false;
  const driver = castOf(scene, 'stranded');
  if (driver && present(s, driver)) { driver.task = 'idle'; scene.wander!.out = false; }
  thank(c, driver);
  receipt(h, scene, 'incident_deed', `${deed === 'repair' ? 'You fixed the engine.' : 'You got the engine running.'}${tip ? ` +$${tip} tip.` : ''}`);
}
function followForLift(c: Ctx, cast: IncidentCast, actor: NpcState): void {
  const { s, scene, w, h, dt } = c, lift = scene.lift!, car = carOf(s, s.player.vehicleId);
  if (car && !scene.vehicles.some(entry => entry.id === car.id)) {
    if (resolveVehicleModel(car).seats < 2) {
      if (!lift.seatWarned) { lift.seatWarned = true; receipt(h, scene, 'incident_job', 'There is no passenger seat on this vehicle.'); }
      walk(actor, car, 1.5, dt, s, w, 3);
    } else {
      const door = doorOf(car, 1);
      if ((walk(actor, door, 2.2, dt, s, w, .5) || gap(actor, door) < 1.3) && Math.hypot(car.vx, car.vz) < .6) {
        ride(actor, car); cast.task = 'aboard'; lift.boarded = true; lift.vehicleId = car.id; lift.waiting = 0;
        const roadside = unitOf(scene, 'roadside');
        if (roadside) recallUnit(c, roadside);
        receipt(h, scene, 'incident_job', `${cast.name} is in. Drive to ${lift.name}.`);
        return;
      }
    }
  } else walk(actor, s.player, 1.6, dt, s, w, 2.4);
  lift.waiting = gap(playerPosition(s), actor) > 90 ? lift.waiting + dt : 0;
  if (lift.waiting > 30) {
    lift.failed = true; sendAway(c, cast);
    receipt(h, scene, 'incident_job', 'The stranded driver gave up waiting for you.');
  }
}
function stepLift(c: Ctx, cast: IncidentCast | undefined): void {
  const { s, scene, w, h } = c, lift = scene.lift!, car = carOf(s, lift.vehicleId), passenger = cast && actorOf(s, cast.id);
  const fail = (text: string) => {
    lift.failed = true;
    if (passenger && car && passenger.mode === 'riding' && !dismount(s, passenger, car, w)) {
      if (cast) cast.task = 'exit';
      receipt(h, scene, 'incident_job', 'The ride is over. Your passenger is waiting for a clear door.'); return;
    }
    if (cast) sendAway(c, cast);
    receipt(h, scene, 'incident_job', text);
  };
  if (!passenger || passenger.health <= 0 || !cast) { lift.failed = true; return; }
  if (!car || car.health <= 0) return fail('The ride is over. Your passenger got out.');
  if (s.player.vehicleId !== car.id && gap(s.player, car) > 40) return fail('You left your passenger behind. They got out.');
  if (gap(car, lift.destination) < 14 && Math.hypot(car.vx, car.vz) < 1.5) {
    if (!dismount(s, passenger, car, w)) return;
    lift.done = true;
    const staged = entryOf(scene, 'stranded')?.staged ?? scene.origin;
    const fare = pay(s, scene, Math.min(70, 20 + .06 * gap(staged, lift.destination)));
    addDeed(scene, 'lift'); cast.task = 'idle'; thank(c, cast); sendAway(c, cast);
    receipt(h, scene, 'incident_job', `You dropped your passenger at ${lift.name}. +$${fare}.`);
  }
}

// ---- Shop fire ----
function capableFirefighter(s: GameState, cast: IncidentCast, actor: NpcState): boolean {
  if (!present(s, cast) || actor.mode === 'riding' || actor.mode === 'safe' || actor.stunTimer > 0
    || actor.damageCooldown > 0 || actor.reaction || hasCombatStatus(s, actor.id, 'stun')) return false;
  // The shared actor step expires incident-local stun timers without changing
  // their mode. Recover here before the capability gate can lock out walk().
  if (actor.mode === 'stunned') actor.mode = 'waiting';
  return true;
}
function clearFireLine(s: GameState, from: Vec2, to: Vec2, w: WorldDefinition, ignore?: VehicleState): boolean {
  return clearFootSegment(from, to, w, .08)
    && !s.vehicles.some(car => car !== ignore && (!car.flight || car.flight.altitude < 2) && crossesVehicle(from, to, car, .12));
}
interface FireWorkPosition { target: Vec2; kind: 'spray' | 'inspect'; lateral: number; nextPlanAt: number; at?: Vec2 }
const firefighterPositions = new WeakMap<NpcState, FireWorkPosition>();
function clearFirePosition(s: GameState, at: Vec2, w: WorldDefinition): boolean {
  return clearFootSegment(at, at, w, .62)
    && !s.vehicles.some(car => (!car.flight || car.flight.altitude < 2) && pointVehicleContact(at, .7, car));
}
/** A nominal hose stand can lie inside the pumper on shallow storefronts.
 * Choose a reachable body-sized position, keeping both the operator and the
 * stream clear of scenery and vehicles. Failed searches retry at a bounded rate. */
function fireWorkPosition(s: GameState, actor: NpcState, target: Vec2, normal: Vec2, lateral: number,
  kind: FireWorkPosition['kind'], w: WorldDefinition): Vec2 | undefined {
  let cached = firefighterPositions.get(actor);
  if (cached && cached.target === target && cached.kind === kind && cached.lateral === lateral) {
    if (cached.at && clearFirePosition(s, cached.at, w) && clearFireLine(s, cached.at, target, w)) return cached.at;
    if (s.time < cached.nextPlanAt) return undefined;
  }
  cached = { target, kind, lateral, nextPlanAt: s.time + .6 }; firefighterPositions.set(actor, cached);
  const distances = kind === 'spray' ? [4.5, 3.4, 2.4, 5] : [2.5, 2, 3.5];
  for (const distance of distances) for (const shift of [lateral, lateral - 1.3, lateral + 1.3]) {
    const at = { x: target.x + normal.x * distance - normal.z * shift,
      z: target.z + normal.z * distance + normal.x * shift };
    if (gap(at, target) > 5.6 || !clearFirePosition(s, at, w) || !clearFireLine(s, at, target, w)) continue;
    const route = findFootRoute(actor, at, w);
    if (route.length < 2 || routeDistance(route) > 50) continue;
    cached.at = at; return at;
  }
}
interface FireHoseRoute {
  engine: VehicleState;
  engineAt: Pose;
  operatorAt: Vec2;
  nextPlanAt: number;
  side: 1 | -1;
  path?: Vec2[];
}
/** Actor and vehicle identities belong to this live scene, never to saved IDs. */
const fireHoseRoutes = new WeakMap<NpcState, FireHoseRoute>();
/** Stable assignments prevent equal-temperature patches swapping operators every frame. */
const firefighterTargets = new WeakMap<NpcState, FirePatch>();
function hoseClear(s: GameState, hose: readonly Vec2[], engine: VehicleState, w: WorldDefinition): boolean {
  let length = 0;
  for (let index = 1; index < hose.length; index++) {
    length += gap(hose[index - 1], hose[index]);
    if (length > 39 || !clearFireLine(s, hose[index - 1], hose[index], w, index === 1 ? engine : undefined)) return false;
  }
  return hose.length >= 3;
}
/** Both ends are physical: the pumper's side outlet, a clear hose route, and the operator. */
function fireHose(s: GameState, engine: VehicleState, actor: NpcState, w: WorldDefinition): Vec2[] | undefined {
  if (engine.health <= 0 || engine.damage?.burning || Math.hypot(engine.vx, engine.vz) > .5) return undefined;
  const { width, length } = vehicleSpec(engine);
  let cached = fireHoseRoutes.get(actor);
  if (!cached || cached.engine !== engine || s.time < cached.nextPlanAt - .55) {
    cached = { engine, engineAt: { ...point(engine), heading: engine.heading }, operatorAt: point(actor),
      nextPlanAt: 0, side: 1 };
    fireHoseRoutes.set(actor, cached);
  }
  const moved = gap(actor, cached.operatorAt) > .75 || gap(engine, cached.engineAt) > .35
    || Math.abs(Math.atan2(Math.sin(engine.heading - cached.engineAt.heading), Math.cos(engine.heading - cached.engineAt.heading))) > .08;
  if (cached.path && !moved) {
    // Endpoints follow the physical bodies even between route plans. A newly
    // obstructing vehicle stops the stream in this tick, not at the next retry.
    cached.path[0] = carPoint(engine, 0, cached.side * (width / 2 + .08));
    cached.path[1] = carPoint(engine, 0, cached.side * (width / 2 + .95));
    cached.path[cached.path.length - 1] = point(actor);
    if (hoseClear(s, cached.path, engine, w)) return cached.path;
  }
  if (!moved && s.time < cached.nextPlanAt) return undefined;
  cached.nextPlanAt = s.time + .55;
  cached.engineAt = { ...point(engine), heading: engine.heading }; cached.operatorAt = point(actor); cached.path = undefined;
  const sides = ([-1, 1] as const).map(side => ({ side,
    socket: carPoint(engine, 0, side * (width / 2 + .08)),
    shoulder: carPoint(engine, 0, side * (width / 2 + .95)),
  })).sort((a, b) => gap(a.shoulder, actor) - gap(b.shoulder, actor));
  for (const { side, socket, shoulder } of sides) {
    if (!clearFireLine(s, socket, shoulder, w, engine)) continue;
    // Static foot routing does not include vehicle bodies. When the operator
    // stands behind the pumper, a direct outlet diagonal cuts its rear corner.
    // Offer the real front/rear corners before the static route, checking every
    // resulting segment against the pumper and all other vehicles as usual.
    const around = ([-1, 1] as const).flatMap(end => {
      const near = carPoint(engine, end * (length / 2 + .65), side * (width / 2 + .95));
      const far = carPoint(engine, end * (length / 2 + .65), -side * (width / 2 + .95));
      return [[shoulder, near], [shoulder, near, far]];
    }).sort((a, b) => routeDistance(a) + gap(a[a.length - 1], actor) - routeDistance(b) - gap(b[b.length - 1], actor));
    for (const prefix of [[shoulder], ...around]) {
      const path = findFootRoute(prefix[prefix.length - 1], actor, w, .12);
      if (path.length < 2 || path.length > 24 || routeDistance(path) > 38) continue;
      const hose = [socket, ...prefix, ...path.slice(1)];
      if (!hoseClear(s, hose, engine, w)) continue;
      cached.side = side; cached.path = hose; return hose;
    }
  }
}
function stepFirePatches(c: Ctx): void {
  const { s, scene, h, dt } = c, fire = scene.fire!, live = scene.phase === 'live', pumper = unitOf(scene, 'fire');
  const growing = live && pumper?.state !== 'lost';
  for (const patch of fire.patches) {
    if (patch.heat <= 0) continue;
    patch.heat = growing ? Math.min(1, patch.heat + .008 * dt) : Math.max(0, patch.heat - .02 * dt);
  }
  fire.burnTick -= dt;
  if (fire.burnTick > 0) return;
  fire.burnTick = .5;
  if (s.player.vehicleId || s.player.health <= 0) return;
  const patch = fire.patches.find(entry => entry.heat > 0 && gap(s.player, entry) < 1.2 + 1.4 * entry.heat);
  if (!patch) return;
  const dealt = applyPlayerDamage(s, 3 * patch.heat), dx = s.player.x - patch.x, dz = s.player.z - patch.z, length = Math.hypot(dx, dz) || 1;
  h.emit('combat', 'damage_impact', { x: s.player.x, z: s.player.z, impact: { source: 'fire', targetId: 'player', targetKind: 'player',
    directionX: dx / length, directionZ: dz / length, damage: dealt, fatal: s.player.health <= 0, strength: .3 } });
}
function stepShopFire(c: Ctx): void {
  const { s, state, scene, w, h, dt } = c, fire = scene.fire!, evacuation = scene.evacuation!, pumper = unitOf(scene, 'fire');
  const keeper = castOf(scene, 'shopkeeper'), customer = castOf(scene, 'customer'), overcome = castOf(scene, 'overcome');
  const overcomeA = present(s, overcome);

  if (overcomeA && overcomeA.health > 25 && !evacuation.rescued && fire.patches[0].heat > .75)
    overcomeA.health = Math.max(25, overcomeA.health - 1.5 * dt);
  if (overcome && overcomeA && evacuation.rescued && overcome.task === 'to-curb') {
    const curb = roadPoint(scene.road, alongOf(scene.road, overcome.home), scene.road.side * 7.6);
    if (walk(overcomeA, curb, 1.1, dt, s, w, .6)) { overcome.task = 'safe'; overcome.home = curb; }
  }

  let inspecting = false;
  if (pumper?.state === 'on-scene') {
    const engine = carOf(s, pumper.vehicleId);
    const crew = crewOf(s, scene, pumper).filter(({ cast, actor }) => capableFirefighter(s, cast, actor));
    for (const id of pumper.crew) {
      const actor = actorOf(s, id);
      if (actor && !crew.some(entry => entry.actor === actor)) firefighterTargets.delete(actor);
    }
    const burning = fire.patches.filter(patch => patch.heat > 0).sort((a, b) => b.heat - a.heat);
    const assigned = new Set<FirePatch>();
    for (const { actor } of crew) {
      const previous = firefighterTargets.get(actor);
      if (previous && fire.patches.includes(previous) && previous.heat > 0 && !assigned.has(previous)) assigned.add(previous);
      else firefighterTargets.delete(actor);
    }
    crew.forEach(({ cast, actor }, index) => {
      cast.pose = undefined;
      if (index === 0 && overcomeA && !evacuation.rescued) {
        const previous = firefighterTargets.get(actor); if (previous) assigned.delete(previous);
        firefighterTargets.delete(actor);
        if ((walk(actor, overcomeA, 2.6, dt, s, w, 1.1) || gap(actor, overcomeA) < 1.3)
          && clearFireLine(s, actor, overcomeA, w)) rescue(c, 'crew');
        return;
      }
      if (fire.out) {
        const inspection = fireWorkPosition(s, actor, fire.door, fire.normal, index ? 1.2 : -1.2, 'inspect', w);
        if (!inspection) return;
        if (walk(actor, inspection, 1.5, dt, s, w, .5) && clearFireLine(s, actor, fire.door, w)) {
          face(actor, fire.door); cast.pose = 'working'; inspecting = true;
        }
        return;
      }
      let patch = firefighterTargets.get(actor);
      if (!patch) {
        patch = burning.find(candidate => candidate.heat > 0 && !assigned.has(candidate));
        if (patch) { firefighterTargets.set(actor, patch); assigned.add(patch); }
      }
      if (!patch || !engine) return;
      const spot = fireWorkPosition(s, actor, patch, fire.normal, index ? .55 : -.55, 'spray', w);
      if (!spot) return;
      if (!walk(actor, spot, 2.6, dt, s, w, .6) && gap(actor, spot) > 1.2) return;
      if (gap(actor, patch) > 5.8 || !clearFireLine(s, actor, patch, w)) return;
      const hose = fireHose(s, engine, actor, w); if (!hose) return;
      face(actor, patch);
      cast.pose = 'working'; cast.spray = { target: point(patch), hose };
      const removed = Math.min(patch.heat, .09 * dt);
      patch.heat -= removed; fire.removed += removed;
    });
  }

  if (!fire.out && fire.patches.every(patch => patch.heat <= 0)) {
    fire.out = true; fire.outAt = scene.elapsed; fire.overhaul = 0;
    for (const cast of scene.cast) {
      cast.spray = undefined;
      const actor = actorOf(s, cast.id); if (actor) firefighterTargets.delete(actor);
    }
    if (fire.player > 0) {
      addDeed(scene, fire.player >= fire.removed / 2 ? 'extinguished' : 'helped-fire');
      receipt(h, scene, 'incident_deed', fire.player >= fire.removed / 2 ? 'You put the fire out.' : 'You helped fight the fire.');
    }
    if (keeper && present(s, keeper)) thank(c, keeper);
    if (customer && present(s, customer)) sendAway(c, customer);
  }
  if (fire.out && !evacuation.rescued && overcome && overcomeA && scene.elapsed - fire.outAt > 3) {
    evacuation.rescued = true; overcome.pose = undefined; overcome.task = 'to-curb';
  }
  const keeperA = present(s, keeper);
  if (keeper && keeperA) {
    if (keeper.task === 'return') { if (walk(keeperA, fire.door, 1.2, dt, s, w, .6)) face(keeperA, roadPoint(scene.road, alongOf(scene.road, fire.door), 0)); }
    else { if (gap(keeperA, keeper.home) > 1) walk(keeperA, keeper.home, 1.4, dt, s, w, .5); else face(keeperA, fire.door); }
  }
  const customerA = present(s, customer);
  if (customer && customerA && !fire.out) { if (gap(customerA, customer.home) > 1) walk(customerA, customer.home, 1.4, dt, s, w, .5); else face(customerA, fire.door); }
  if (!fire.out) ambientBark(c, keeper, INCIDENT_BARKS.shopkeeper);

  const customerSafe = evacuation.rescued || !overcomeA;
  if (fire.out) {
    fire.overhaul = (fire.overhaul ?? 0) + (inspecting ? dt : 0);
    const inspected = fire.overhaul >= FIRE_OVERHAUL_SECONDS;
    const serviceLost = !pumper || pumper.state === 'lost' || pumper.state === 'gone';
    if (customerSafe && (inspected || serviceLost && scene.elapsed - fire.outAt >= FIRE_OVERHAUL_SECONDS)) {
      if (inspected && keeper && present(s, keeper)) keeper.task = 'return';
      resolve(c, false);
    }
  }
  void state;
}
function rescue(c: Ctx, by: 'player' | 'crew'): void {
  const { scene, h } = c, evacuation = scene.evacuation!, overcome = castOf(scene, 'overcome');
  if (evacuation.rescued) return;
  evacuation.rescued = true; evacuation.by = by;
  if (overcome) { overcome.pose = undefined; overcome.task = 'to-curb'; }
  if (by === 'player') {
    addDeed(scene, 'evacuation'); thank(c, overcome);
    receipt(h, scene, 'incident_deed', 'You helped the customer away from the smoke.');
  }
}

// ---- Player actions ----
interface IncidentAction { prompt: string; distance: number; run(c: Ctx): void }
function incidentAction(s: GameState, w: WorldDefinition): IncidentAction | undefined {
  const state = s.worldIncidents, scene = state?.scene;
  if (!state || !scene || scene.phase !== 'live' || s.player.vehicleId || s.player.health <= 0) return undefined;
  const actions: IncidentAction[] = [];
  const near = (target: Vec2, reach: number, prompt: string, run: (c: Ctx) => void) => {
    const distance = gap(s.player, target);
    if (distance <= reach) actions.push({ prompt, distance, run });
  };
  if (scene.family === 'collision') {
    const care = scene.patient!, argument = scene.argument!, lane = scene.lane!, patient = castOf(scene, 'patient'), patientA = present(s, patient);
    const medicsBusy = crewOf(s, scene, unitOf(scene, 'medical') ?? ({ crew: [] } as unknown as ResponderUnit)).some(entry => entry.cast.task === 'treat');
    if (patient && patientA && patientA.mode !== 'riding' && !care.treated && !medicsBusy) {
      if (!care.stabilized && charges(s, 'medkit') > 0) near(patientA, 2.6, 'Give first aid · uses 1 medkit', c => {
        spend(s, 'medkit'); care.stabilized = true; addDeed(c.scene, 'first-aid'); thank(c, patient);
        receipt(c.h, c.scene, 'incident_deed', 'You gave the passenger first aid.');
      });
      else if (care.comfortUntil === 0 && !scene.deeds.includes('comfort')) near(patientA, 2.6, 'Stay with the passenger', c => {
        care.comfortUntil = c.scene.elapsed + 5;
      });
    }
    const other = castOf(scene, 'other-driver'), owner = castOf(scene, 'owner'), otherA = present(s, other), ownerA = present(s, owner);
    if (!argument.over && lane.blocked) for (const actor of [otherA, ownerA]) if (actor) near(actor, 3, 'Calm the drivers · get the lane moving', c => {
      argument.over = true; argument.endAt = c.scene.elapsed; addDeed(c.scene, 'lane');
      say(c, other, choose(c.state, INCIDENT_BARKS.calmed), true);
      receipt(c.h, c.scene, 'incident_deed', 'You calmed the drivers. The lane is clearing.');
    });
    const A = sceneCar(s, scene, 'struck'), job = scene.recovery;
    if (A && owner && ownerA && A.health > 0 && !A.damage?.burning && !A.towedBy && !job) {
      const garage = nearestGarage(A);
      if (garage) near(ownerA, 3, `Offer to drive the car to ${garage.title}`, c => {
        c.scene.recovery = { active: true, garage: point(garage.position), garageName: garage.title, away: 0, done: false, failed: false, lapsed: false, fee: 0 };
        A.workLights = false;
        const tow = unitOf(c.scene, 'recovery');
        if (tow) recallUnit(c, tow);
        thank(c, owner); sendAway(c, owner);
        receipt(c.h, c.scene, 'incident_job', `Drive the car to ${garage.title}.`);
      });
    }
    if (A && !A.towedBy && !job?.active && !scene.taken.glovebox) near(doorOf(A, 1), 2.2, 'Go through the glovebox', c => {
      c.scene.taken.glovebox = true; exploit(c, 'glovebox', between(c.state, 25, 70), 'You went through the glovebox.');
    });
  } else if (scene.family === 'breakdown') {
    const car = sceneCar(s, scene, 'stranded'), repair = scene.repair!, lift = scene.lift, driver = castOf(scene, 'stranded'), driverA = present(s, driver);
    const mechanicOnScene = unitOf(scene, 'roadside')?.state === 'on-scene';
    if (car && !repair.done && !mechanicOnScene) {
      if (charges(s, 'repair-kit') > 0) near(noseOf(car), 2.6, 'Fix the engine · uses 1 repair kit', c => {
        spend(s, 'repair-kit');
        const before = car.health;
        car.health = Math.min(100, car.health + 45); repairVehicleDamage(car, Math.max(car.health - before, 45));
        c.h.emit('combat', 'weapon_repair', { x: car.x, z: car.z, effect: { kind: 'repair', weapon: 'repair-kit', radius: 5, duration: .55 } });
        finishPlayerRepair(c, car, 'repair');
      });
      else if (repair.patchUntil === 0) near(noseOf(car), 2.6, 'Look under the hood', c => { repair.patchUntil = c.scene.elapsed + 6; });
    }
    if (driver && driverA && driverA.mode !== 'riding' && lift && !lift.offered && !lift.failed && !repair.done && !mechanicOnScene)
      near(driverA, 3, `Offer a lift to ${lift.name}`, c => {
        lift.offered = true; lift.waiting = 0; driver.task = 'follow'; c.scene.wander!.out = false;
        say(c, driver, INCIDENT_BARKS.lift[0], true);
        receipt(c.h, c.scene, 'incident_job', `Get in a car. The driver will join you for the ride to ${lift.name}.`);
      });
    if (car && !scene.taken.toolRoll) near(tailOf(car), 2.2, 'Lift the tool roll from the trunk', c => {
      c.scene.taken.toolRoll = true; exploit(c, 'tool-roll', between(c.state, 30, 70), 'You took the tool roll from the trunk.');
    });
  } else {
    const fire = scene.fire!, overcome = castOf(scene, 'overcome'), overcomeA = present(s, overcome);
    if (overcome && overcomeA && !scene.evacuation!.rescued) near(overcomeA, 2.6, 'Help the customer away from the smoke', c => rescue(c, 'player'));
    if (!scene.taken.till && fire.patches[0].heat < .3) near(fire.door, 2.4, 'Empty the cash drawer', c => {
      c.scene.taken.till = true; exploit(c, 'till', between(c.state, 60, 160), 'You emptied the cash drawer.');
    });
  }
  return actions.sort((a, b) => a.distance - b.distance)[0];
}
export function worldIncidentPrompt(s: GameState, w: WorldDefinition): string | null { return incidentAction(s, w)?.prompt ?? null; }
export function interactWorldIncident(s: GameState, w: WorldDefinition, h: WorldIncidentHooks): boolean {
  const action = incidentAction(s, w);
  if (!action) return false;
  action.run({ s, state: s.worldIncidents!, scene: s.worldIncidents!.scene!, w, h, dt: 0 });
  return true;
}

// ---- Resolution and teardown ----
function resolve(c: Ctx, closing: boolean): void {
  const { s, state, scene, w, h, view } = c;
  if (scene.phase !== 'live') return;
  scene.phase = 'resolved'; scene.resolvedAt = scene.elapsed;
  const lift = scene.lift;
  if (lift?.offered && !lift.done && !lift.failed) {
    lift.failed = true;
    const driver = castOf(scene, 'stranded'), passenger = driver && actorOf(s, driver.id), car = carOf(s, lift.vehicleId);
    if (passenger?.mode === 'riding' && car && passenger.vehicleId === car.id && !dismount(s, passenger, car, w)) {
      if (driver) driver.task = 'exit';
    } else if (driver) sendAway(c, driver);
  }
  if (scene.recovery?.active && !scene.recovery.done && !scene.recovery.failed) scene.recovery.lapsed = true;
  for (const unit of scene.units) {
    if (unit.state === 'dispatched' || unit.state === 'inbound' || unit.state === 'on-scene') recallUnit(c, unit);
    const car = carOf(s, unit.vehicleId);
    if (closing && car && unit.state !== 'lost' && unit.state !== 'gone' && unseen(s, car, view, w, 90)) { removeVehicle(s, car, scene); unit.state = 'gone'; }
  }
  const pace = DISTRICT_PACE[scene.district] ?? 1;
  if (!scene.discovered) {
    scene.outcome = 'unseen';
    state.cooldown = between(state, T.unseenCooldown[0], T.unseenCooldown[1]) / pace;
    return;
  }
  const assisted = scene.deeds.some(deed => ASSIST_DEEDS.includes(deed));
  const serviceCompleted = !scene.fire || scene.fire.out && (scene.fire.overhaul ?? 0) >= FIRE_OVERHAUL_SECONDS;
  const outcome: WorldIncidentOutcome = scene.exploited ? 'exploited' : assisted ? 'assisted' : scene.watched && serviceCompleted ? 'cleared' : 'passed';
  scene.outcome = outcome;
  if (s.crime) {
    let delta = outcome === 'assisted' ? 3 + (scene.deeds.some(deed => deed === 'first-aid' || deed === 'evacuation' || deed === 'extinguished') ? 1 : 0) : 0;
    if (scene.witnessedExploit) delta -= 6;
    if (scene.recovery?.failed) delta -= 4;
    s.crime.communityGoodwill = clamp(s.crime.communityGoodwill + delta, -100, 100);
  }
  state.stats[outcome]++; state.stats.earned += scene.cash;
  state.history = [...state.history, { serial: scene.id, family: scene.family, title: scene.title, district: scene.district, outcome,
    deeds: [...scene.deeds], cash: scene.cash, at: Math.round(s.time) }].slice(-T.history);
  state.cooldown = between(state, T.seenCooldown[0], T.seenCooldown[1]) / pace;
  h.capture();
  const deeds = scene.deeds.map(deed => DEED_LABELS[deed]).join(', ');
  receipt(h, scene, 'incident_resolved', `${scene.title} · ${OUTCOME_LABELS[outcome]}${deeds ? ` · ${deeds}` : ''}${scene.cash ? ` · +$${scene.cash}` : ''}`);
}
function teardown(c: Ctx): void {
  const { s, state, scene, w, view } = c;
  const activeCrew = new Set(scene.units.filter(unit => unit.state === 'on-scene' || unit.state === 'boarding').flatMap(unit => [...unit.crew, ...unit.carrying]));
  for (const cast of [...scene.cast]) {
    const actor = actorOf(s, cast.id);
    if (!actor) { scene.cast = scene.cast.filter(entry => entry !== cast); continue; }
    if (actor.mode === 'riding' || activeCrew.has(cast.id)) continue;
    if (cast.task !== 'leave' && cast.task !== 'flee' && actor.health > 0) sendAway(c, cast);
    if (unseen(s, actor, view, w, 70)) removePeople(s, scene, [cast.id]);
  }
  for (const entry of [...scene.vehicles]) {
    if (RESPONDER_ROLES.has(entry.role)) continue;
    const car = carOf(s, entry.id);
    if (!car) { scene.vehicles = scene.vehicles.filter(item => item !== entry); continue; }
    if (entry.taken || entry.claimed) {
      state.strays = state.strays.filter(id => id !== car.id);
      scene.vehicles = scene.vehicles.filter(item => item !== entry);
      continue;
    }
    if (kept(s, car.id)) {
      if (!state.strays.includes(car.id)) state.strays.push(car.id);
      scene.vehicles = scene.vehicles.filter(item => item !== entry);
      continue;
    }
    if (car.towedBy) continue;
    const leaving = entry.leaving && !!driving(car);
    const gone = leaving ? (gap(car, playerPosition(s)) > 90 || scene.elapsed - entry.leftAt > T.unitLeaveTimeout) && unseen(s, car, view, w, 90)
      : unseen(s, car, view, w, 70);
    if (gone) removeVehicle(s, car, scene);
  }
  const busy = scene.units.some(unit => unit.state !== 'gone' && unit.state !== 'lost');
  if (busy) return;
  // A retained passenger still waiting for a safe door needs the retry above;
  // dropping its cast record would strand that person in the car permanently.
  if (scene.cast.some(cast => cast.task === 'exit' && actorOf(s, cast.id)?.mode === 'riding')) return;
  const leftovers = scene.vehicles.length + scene.cast.length;
  if (leftovers && scene.elapsed - scene.resolvedAt < 150) return;
  // Anything still in view after a long while is handed to the stray sweep.
  for (const entry of scene.vehicles) if (!entry.taken && !entry.claimed && !state.strays.includes(entry.id)) state.strays.push(entry.id);
  for (const cast of scene.cast) if (!state.strays.includes(cast.id)) state.strays.push(cast.id);
  state.scene = null;
}
function removePeople(s: GameState, scene: WorldIncidentScene | null, ids: readonly string[]): void {
  const gone = new Set(ids);
  s.peds = s.peds.filter(actor => !gone.has(actor.id));
  s.combat.statuses = s.combat.statuses.filter(status => !gone.has(status.targetId));
  if (scene) scene.cast = scene.cast.filter(cast => !gone.has(cast.id));
}
/** Removes a car with whoever rides in it and anything it tows. Cars the player or a checkpoint holds stay. */
function removeVehicle(s: GameState, car: VehicleState, scene: WorldIncidentScene | null): void {
  const towed = s.vehicles.filter(other => other.towedBy === car.id);
  const cars = new Set([car.id, ...towed.filter(other => other.id.startsWith(VEHICLE_PREFIX) && !kept(s, other.id)).map(other => other.id)]);
  for (const other of towed) other.towedBy = undefined;
  for (const id of cars) { const other = carOf(s, id); if (other) forgetDrive(other); }
  const riders = s.peds.filter(actor => actor.mode === 'riding' && actor.id.startsWith(ACTOR_PREFIX) && !!actor.vehicleId && cars.has(actor.vehicleId)).map(actor => actor.id);
  s.vehicles = s.vehicles.filter(other => !cars.has(other.id) || kept(s, other.id));
  s.combat.statuses = s.combat.statuses.filter(status => !cars.has(status.targetId));
  removePeople(s, scene, riders);
  if (scene) scene.vehicles = scene.vehicles.filter(entry => !cars.has(entry.id));
}
function kept(s: GameState, id: string): boolean {
  const car = carOf(s, id);
  return !!s.worldIncidents?.scene?.vehicles.some(entry => entry.id === id && (entry.taken || entry.claimed))
    || id === s.player.vehicleId || ['player', 'mara', 'kian'].includes(car?.driver ?? '')
    || id === s.checkpoint?.vehicle?.id || !!s.checkpoint?.protagonistVehicles?.some(vehicle => vehicle.id === id)
    || id === s.safehouse.garage?.id || id === s.crownAccess?.stored?.id || s.workshop.cars.some(vehicle => vehicle.id === id)
    || Object.values(s.protagonists.poses).some(pose => pose.vehicleId === id);
}
function stepStrays(s: GameState, state: WorldIncidentState, w: WorldDefinition, view?: ViewBounds): void {
  const p = playerPosition(s);
  state.strays = state.strays.filter(id => {
    if (id.startsWith(ACTOR_PREFIX)) {
      const actor = actorOf(s, id);
      if (!actor) return false;
      if (actor.mode === 'riding') return true;
      if (gap(actor, p) > 180 && unseen(s, actor, view, w, 180)) { removePeople(s, null, [id]); return false; }
      return true;
    }
    const car = carOf(s, id);
    if (!car) return false;
    if (kept(s, id) || car.towedBy) return true;
    if (driving(car) && car.driver === 'traffic' && gap(car, p) <= 180) return true;
    if (gap(car, p) > 180 && unseen(s, car, view, w, 180)) { removeVehicle(s, car, null); return false; }
    return true;
  });
}

// ---- Presentation ----
function guidance(s: GameState, scene: WorldIncidentScene): { hint: string; target: Vec2; secondsLeft?: number } {
  const job = worldIncidentJob(scene), lift = scene.lift, recovery = scene.recovery;
  if (job === 'recovery' && recovery) return { hint: `Drive the car to ${recovery.garageName} and stop outside.`, target: recovery.garage };
  if (job === 'lift' && lift) {
    if (lift.boarded) return { hint: `Drop your passenger at ${lift.name}.`, target: lift.destination };
    const driver = castOf(scene, 'stranded'), actor = driver && actorOf(s, driver.id);
    return { hint: 'Get in a car with a passenger seat. The driver will climb in.', target: actor ? point(actor) : scene.origin };
  }
  if (scene.patient && scene.patient.comfortUntil > 0) return { hint: 'Stay beside the passenger.', target: scene.origin, secondsLeft: Math.max(0, scene.patient.comfortUntil - scene.elapsed) };
  if (scene.repair && scene.repair.patchUntil > 0) return { hint: 'Keep working under the hood.', target: scene.origin, secondsLeft: Math.max(0, scene.repair.patchUntil - scene.elapsed) };
  const hint = scene.family === 'collision' ? 'A passenger is hurt and a lane is blocked. Stop to help, or drive on.'
    : scene.family === 'breakdown' ? 'The driver is stranded. Fix the engine, offer a lift, or drive on.'
      : 'Get the customer clear of the smoke. An extinguisher helps.';
  return { hint, target: scene.origin };
}
export function worldIncidentView(s: GameState): WorldIncidentView | null {
  const scene = s.worldIncidents?.scene;
  if (!scene || !scene.discovered) return null;
  const job = worldIncidentJob(scene), p = playerPosition(s);
  if (!job && (scene.phase !== 'live' || gap(p, scene.origin) > 160)) return null;
  const units = scene.units;
  const phase = scene.fire?.out ? units.some(unit => unit.service === 'fire' && unit.state === 'on-scene')
    ? 'Fire out · checking for hot spots' : 'Fire out · awaiting inspection' : units.some(unit => unit.state === 'on-scene') ? 'Services on scene'
    : units.some(unit => unit.state === 'dispatched' || unit.state === 'inbound') ? 'Services en route'
      : units.some(unit => unit.state === 'boarding' || unit.state === 'outbound') ? 'Clearing' : 'Unfolding';
  const services = units.filter(unit => unit.state === 'dispatched' || unit.state === 'inbound' || unit.state === 'on-scene').map(unit => {
    const name = RESPONDER_NAMES[unit.service].service;
    if (unit.state === 'on-scene') return `${name} on scene`;
    const car = carOf(s, unit.vehicleId);
    return `${name} · ~${Math.max(5, Math.round((car ? gap(car, unit.stand) : 150) / 9))} s`;
  }).join(' · ');
  const { hint, target, secondsLeft } = guidance(s, scene), family = worldIncidentFamily(scene.family);
  return { id: scene.id, family: scene.family, label: family.label, title: scene.title, phase, detail: family.description, hint, services,
    target: point(target), distance: gap(p, target), involved: !!job || scene.deeds.length > 0, secondsLeft };
}
export function worldIncidentObjective(s: GameState): Objective | null {
  const scene = s.worldIncidents?.scene;
  if (!worldIncidentJob(scene)) return null;
  const view = worldIncidentView(s);
  return view ? { incident: view.id, title: view.title, detail: view.hint, target: view.target, label: 'CITY INCIDENT', progress: 0 } : null;
}
export function worldIncidentFires(s: GameState): WorldIncidentFire[] {
  const scene = s.worldIncidents?.scene;
  return scene?.fire ? scene.fire.patches.filter(patch => patch.heat > 0).map((patch, index) => ({ x: patch.x, z: patch.z, heat: patch.heat, seed: scene.id * 7 + index })) : [];
}
const CAST_ID = /^incident-world-\d+-([a-z-]+)-\d+$/;
export function worldIncidentActor(s: GameState, id: string): WorldIncidentActorView | undefined {
  const cast = s.worldIncidents?.scene?.cast.find(entry => entry.id === id);
  if (cast) return { role: cast.role, name: cast.name, pose: cast.pose };
  const role = CAST_ID.exec(id)?.[1] as IncidentCastRole | undefined;
  return role && role in CAST_NAMES ? { role, name: CAST_NAMES[role] } : undefined;
}
