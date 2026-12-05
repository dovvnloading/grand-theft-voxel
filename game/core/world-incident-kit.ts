import { CITY_LANDMARKS, districtAt, type CityDistrictId } from '../city-content';
import { CITY_SERVICES } from '../city-activities';
import { CAMPAIGN_CONTACTS } from '../campaign-content';
import { HOME } from '../safehouse';
import { PLACES } from '../people-like-us';
import { DENNY_DESK, HARBOR_PHONE } from '../content';
import { BUSINESS_PROPERTIES, VESPER_HOSPITAL } from '../business-properties';
import { CITY_BLOCKS, type Collider as WorldCollider } from '../world';
import { namedFrontages } from '../urban-plan';
import { clearIndexedRouteSegment, worldCollisionIndex } from '../navigation';
import { vehicleDefinition, vehicleSpec } from '../vehicle-catalog';
import { WORLD_INCIDENT_TUNING as T } from '../world-incident-content';
import { walkTo as walkActorTo } from './actors';
import { hasCombatStatus } from './combat';
import { clearFootSegment } from './foot-navigation';
import { streetLineOfSight } from './street-senses';
import { releaseTrafficManeuver, reserveTrafficManeuver, senseTraffic, trafficManeuverClear, trafficManeuverPreempted,
  type TrafficManeuverPoint, type TrafficObservation } from './traffic-perception';
import { rememberTrafficPath, trafficControlDecision } from './traffic-controls';
import { buildTrafficPath, sampleTrafficPath, trafficAngle, trafficRoadRoute, type TrafficPath } from './traffic-routing';
import { vehicleDamageHandling } from './vehicle-damage';
import { pointVehicleContact, vehicleBounds, vehicleContact, vehicleObstacleContact, type VehiclePose } from './vehicle-footprint';
import type { IncidentRoad } from './world-incident-types';
import type { GameInput, GameState, NpcState, Vec2, VehicleKind, VehicleState, ViewBounds, WorldDefinition } from './types';

/** Shared geometry, sites, routing and driving for doc 53. Owns no scene state. */
export const ACTOR_PREFIX = 'incident-world-';
export const VEHICLE_PREFIX = 'world-incident-';
export const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
export const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
export const point = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
export const playerPosition = (s: GameState): Vec2 => s.vehicles.find(car => car.id === s.player.vehicleId) ?? s.player;

/** Only this stream is consumed; ambient services never perturb combat/story randomness. */
export interface IncidentRandom { rng: number }
export function roll(state: IncidentRandom): number {
  state.rng = (Math.imul(state.rng, 1664525) + 1013904223) >>> 0;
  return state.rng / 4294967296;
}
export const between = (state: IncidentRandom, low: number, high: number) => low + roll(state) * (high - low);
export function choose<T>(state: IncidentRandom, values: readonly T[]): T { return values[Math.floor(roll(state) * values.length)]; }
export function weighted<T>(state: IncidentRandom, values: readonly T[], weight: (value: T) => number): T | undefined {
  const weights = values.map(value => Math.max(0, weight(value))), total = weights.reduce((sum, n) => sum + n, 0);
  if (!total) return undefined;
  let cursor = roll(state) * total;
  for (let i = 0; i < values.length; i++) { cursor -= weights[i]; if (cursor <= 0) return values[i]; }
  return values.at(-1);
}

// ---- Road frame. Right-hand traffic: an eastbound car keeps to +z, a southbound car to -x. ----
export const travelHeading = (axis: 'x' | 'z', direction: 1 | -1) => axis === 'x' ? direction * Math.PI / 2 : direction > 0 ? Math.PI : 0;
export const laneSide = (axis: 'x' | 'z', direction: 1 | -1): 1 | -1 => axis === 'x' ? direction : direction > 0 ? -1 : 1;
export const roadPoint = (road: Pick<IncidentRoad, 'axis' | 'line'>, along: number, offset: number): Vec2 =>
  road.axis === 'x' ? { x: along, z: road.line + offset } : { x: road.line + offset, z: along };
export const alongOf = (road: Pick<IncidentRoad, 'axis'>, p: Vec2) => road.axis === 'x' ? p.x : p.z;
export const offsetOf = (road: Pick<IncidentRoad, 'axis' | 'line'>, p: Vec2) => road.axis === 'x' ? p.z - road.line : p.x - road.line;
export const forwardOf = (heading: number): Vec2 => ({ x: Math.sin(heading), z: -Math.cos(heading) });
export const headingTo = (from: Vec2, to: Vec2) => Math.atan2(to.x - from.x, from.z - to.z);

export function outsideView(p: Vec2, view?: ViewBounds, margin = 3): boolean {
  return !view || p.x < view.minX - margin || p.x > view.maxX + margin || p.z < view.minZ - margin || p.z > view.maxZ + margin;
}
/** Out of the camera, or (without view bounds) at a distance where staging cannot be watched. */
export function unseen(s: GameState, p: Vec2, view: ViewBounds | undefined, w: WorldDefinition, distance: number = T.siteNear): boolean {
  const player = playerPosition(s);
  if (view) return outsideView(p, view, 6);
  return gap(p, player) >= distance || !streetLineOfSight(s, player, p, w);
}

// Built on first use so module order never matters.
let pads: readonly Vec2[] | undefined;
const safePads = () => pads ??= [HOME.keys, HOME.door, HOME.bay, DENNY_DESK, HARBOR_PHONE, VESPER_HOSPITAL.position,
  ...CITY_SERVICES.map(service => service.position), ...Object.values(CAMPAIGN_CONTACTS), ...Object.values(PLACES),
  ...BUSINESS_PROPERTIES.flatMap(site => [site.desk, site.bay])];
export function protectedPoint(p: Vec2, w: WorldDefinition, radius = 24): boolean {
  return gap(p, w.locations.yard) < radius + 1 || gap(p, w.locations.repair) < radius || safePads().some(pad => gap(p, pad) < radius);
}
export function footClear(s: GameState, p: Vec2, w: WorldDefinition, ignore: readonly string[] = []): boolean {
  return p.x > w.bounds.minX + 3 && p.x < w.bounds.maxX - 3 && p.z > w.bounds.minZ + 3 && p.z < w.bounds.maxZ - 3 &&
    clearFootSegment(p, p, w, .6) && !s.vehicles.some(car => !ignore.includes(car.id) && gap(car, p) < 9 && pointVehicleContact(p, .7, car)) &&
    !s.peds.some(actor => actor.health > 0 && actor.mode !== 'riding' && gap(actor, p) < 1.2);
}
/** Nearest clear standing point to an ideal spot, sliding along the street. */
export function footSpot(s: GameState, road: Pick<IncidentRoad, 'axis' | 'line'>, along: number, offset: number, w: WorldDefinition, taken: readonly Vec2[] = []): Vec2 | undefined {
  for (const shift of [0, 1.2, -1.2, 2.4, -2.4, 3.6, -3.6]) for (const lateral of [0, .6, -.6]) {
    const at = roadPoint(road, along + shift, offset + lateral);
    if (footClear(s, at, w) && taken.every(other => gap(other, at) > 1.3)) return at;
  }
}

// ---- Vehicle poses ----
export interface Pose extends Vec2 { heading: number }
export function modelPose(modelId: string, at: Vec2, heading: number): VehiclePose {
  const model = vehicleDefinition(modelId);
  return { kind: (model?.kind ?? 'sedan') as VehicleKind, modelId, x: at.x, z: at.z, heading };
}
export function modelSize(modelId: string): { length: number; width: number } {
  const model = vehicleDefinition(modelId), spec = vehicleSpec({ kind: (model?.kind ?? 'sedan') as VehicleKind, modelId });
  return { length: spec.length, width: spec.width };
}
/** The same placement rule the reserved spawn applies, without creating anything. */
export function poseClear(s: GameState, pose: VehiclePose, w: WorldDefinition, ignore: readonly string[] = []): boolean {
  const bounds = vehicleBounds(pose, .15);
  if (bounds.minX < w.bounds.minX || bounds.maxX > w.bounds.maxX || bounds.minZ < w.bounds.minZ || bounds.maxZ > w.bounds.maxZ) return false;
  if (!worldCollisionIndex(w).query(bounds.minX, bounds.minZ, bounds.maxX, bounds.maxZ).every(box => !vehicleObstacleContact(pose, box, .15))) return false;
  if (s.vehicles.some(other => !ignore.includes(other.id) && Math.abs(other.x - pose.x) < 14 && Math.abs(other.z - pose.z) < 14 && vehicleContact(pose, other, .4))) return false;
  if (!s.player.vehicleId && pointVehicleContact(s.player, .8, pose)) return false;
  return s.peds.every(ped => ped.mode === 'riding' || !pointVehicleContact(ped, .8, pose));
}
/** Curb offset that keeps a body on asphalt for routing and clear of the travel lane where it can. */
export const curbOffset = (width: number) => Math.min(T.curbOffset, 6.55 - width / 2);

// ---- Road sites ----
interface GridInfo { xs: number[]; zs: number[] }
const grids = new WeakMap<WorldDefinition, GridInfo>();
function grid(w: WorldDefinition): GridInfo {
  let info = grids.get(w);
  if (!info) { info = { xs: [...new Set(w.roads.vertical)].sort((a, b) => a - b), zs: [...new Set(w.roads.horizontal)].sort((a, b) => a - b) }; grids.set(w, info); }
  return info;
}
/** Junction centers crossing a road, and the road's own extent inside the grid. */
export function roadCrossings(road: Pick<IncidentRoad, 'axis'>, w: WorldDefinition): number[] {
  const g = grid(w); return road.axis === 'x' ? g.xs : g.zs;
}
export function junctionClearance(road: Pick<IncidentRoad, 'axis'>, along: number, w: WorldDefinition): number {
  const crossings = roadCrossings(road, w);
  if (along < crossings[0] || along > crossings[crossings.length - 1]) return -1;
  return Math.min(...crossings.map(c => Math.abs(c - along)));
}
export interface RoadSite { road: IncidentRoad; district: CityDistrictId }
/** A straight stretch between junctions, near the player, ahead of their travel when driving. */
export function findRoadSite(s: GameState, state: IncidentRandom, w: WorldDefinition, view: ViewBounds | undefined, span: number,
  avoid: readonly Vec2[] = []): RoadSite | undefined {
  const p = playerPosition(s), car = s.vehicles.find(v => v.id === s.player.vehicleId);
  const speed = car ? Math.hypot(car.vx, car.vz) : 0;
  const travel = car && speed > 2 ? { x: car.vx / speed, z: car.vz / speed } : forwardOf(s.player.heading);
  const g = grid(w), candidates: { axis: 'x' | 'z'; line: number; along: number; weight: number }[] = [];
  for (const [axis, lines] of [['x', g.zs], ['z', g.xs]] as const) for (const line of lines) {
    const crossings = axis === 'x' ? g.xs : g.zs;
    for (let along = crossings[0] + 30; along <= crossings[crossings.length - 1] - 30; along += 10) {
      const at = roadPoint({ axis, line }, along, 0), distance = gap(at, p);
      if (distance < T.siteNear || distance > T.siteFar) continue;
      if (junctionClearance({ axis }, along, w) < 26 + span / 2) continue;
      const ahead = ((at.x - p.x) * travel.x + (at.z - p.z) * travel.z) / Math.max(1, distance);
      candidates.push({ axis, line, along, weight: 1 + Math.max(0, ahead) * (car ? 3 : 1) });
    }
  }
  const index = worldCollisionIndex(w);
  for (let attempt = 0; attempt < 18 && candidates.length; attempt++) {
    const pick = weighted(state, candidates, candidate => candidate.weight);
    if (!pick) return;
    candidates.splice(candidates.indexOf(pick), 1);
    const direction: 1 | -1 = roll(state) < .5 ? 1 : -1, side = laneSide(pick.axis, direction);
    const road: IncidentRoad = { axis: pick.axis, line: pick.line, along: pick.along, direction, side };
    const curb = roadPoint(road, pick.along, side * T.curbOffset), district = districtAt(curb.x, curb.z);
    if (!district || protectedPoint(curb, w, 30) || avoid.some(other => gap(other, curb) < 60)) continue;
    const ends = [roadPoint(road, pick.along - direction * span / 2, side * 3), roadPoint(road, pick.along + direction * span / 2, side * 3)];
    if (![curb, ...ends].every(at => unseen(s, at, view, w))) continue;
    // The staged lane must be ordinary open street, with nobody about to run into it.
    if (!clearIndexedRouteSegment(roadPoint(road, pick.along - direction * (span / 2 + 18), side * 3), roadPoint(road, pick.along + direction * (span / 2 + 8), side * 3), w, index, 1.3)) continue;
    if (!clearIndexedRouteSegment(roadPoint(road, pick.along - direction * span / 2, side * T.curbOffset), roadPoint(road, pick.along + direction * span / 2, side * T.curbOffset), w, index, 1.1)) continue;
    const behind = s.vehicles.some(other => {
      const along = (alongOf(road, other) - pick.along) * direction, lateral = Math.abs(offsetOf(road, other) - side * 3);
      return lateral < 4.5 && along > -span / 2 - 24 && along < span / 2 + 6;
    });
    if (behind) continue;
    return { road, district: district.id };
  }
}

// ---- Shop sites ----
export interface ShopSite { id: string; road: IncidentRoad; door: Vec2; normal: Vec2; facade: number; name?: string; district: CityDistrictId }
const shopCache = new WeakMap<WorldDefinition, ShopSite[]>();
const SHOP_KINDS = new Set(['rowhouse', 'diner', 'club', 'office']);
const titleCase = (text: string) => text.toLowerCase().replace(/(^|[\s&.-])(\p{L})/gu, (_, lead: string, letter: string) => lead + letter.toUpperCase());
function shopSites(w: WorldDefinition): ShopSite[] {
  const cached = shopCache.get(w);
  if (cached) return cached;
  const obstacles = w.obstacles as readonly WorldCollider[], g = grid(w), names = namedFrontages(obstacles), result: ShopSite[] = [];
  for (const o of obstacles) {
    if (!o.kind || !SHOP_KINDS.has(o.kind) || o.sign || o.height < 4) continue;
    const block = CITY_BLOCKS.find(b => Math.abs(o.x - b.x) <= b.width / 2 && Math.abs(o.z - b.z) <= b.depth / 2);
    if (!block || block.landmarkId) continue;
    const faces: { axis: 'x' | 'z'; face: number; length: number; mid: number; sign: 1 | -1 }[] = [
      { axis: 'x', face: o.z + o.depth / 2, length: o.width, mid: o.x, sign: 1 }, { axis: 'x', face: o.z - o.depth / 2, length: o.width, mid: o.x, sign: -1 },
      { axis: 'z', face: o.x + o.width / 2, length: o.depth, mid: o.z, sign: 1 }, { axis: 'z', face: o.x - o.width / 2, length: o.depth, mid: o.z, sign: -1 }];
    let best: ShopSite | undefined, bestGap = Infinity;
    for (const face of faces) {
      if (face.length < 9) continue;
      const lines = face.axis === 'x' ? g.zs : g.xs, crossings = face.axis === 'x' ? g.xs : g.zs;
      for (const line of lines) {
        const setback = (line - face.face) * face.sign;
        if (setback < 10.5 || setback > 15 || setback >= bestGap) continue;
        if (face.mid < crossings[0] + 24 || face.mid > crossings[crossings.length - 1] - 24 || Math.min(...crossings.map(c => Math.abs(c - face.mid))) < 22) continue;
        const normal = face.axis === 'x' ? { x: 0, z: face.sign } : { x: face.sign, z: 0 };
        const door = face.axis === 'x' ? { x: face.mid, z: face.face + face.sign * 1.6 } : { x: face.face + face.sign * 1.6, z: face.mid };
        // The shop's curb is on the door's side of the centerline; its lane runs with traffic on that side.
        const side: 1 | -1 = offsetOf({ axis: face.axis, line }, door) > 0 ? 1 : -1;
        const direction: 1 | -1 = face.axis === 'x' ? side : side > 0 ? -1 : 1;
        const district = districtAt(door.x, door.z);
        if (!district) continue;
        best = { id: o.id, road: { axis: face.axis, line, along: face.mid, direction, side }, door, normal, facade: face.length,
          name: names.has(o.id) ? titleCase(names.get(o.id)!) : undefined, district: district.id };
        bestGap = setback;
      }
    }
    if (best) result.push(best);
  }
  shopCache.set(w, result);
  return result;
}
export function findShopSite(s: GameState, state: IncidentRandom, w: WorldDefinition, view: ViewBounds | undefined, avoid: readonly Vec2[] = []): ShopSite | undefined {
  const p = playerPosition(s);
  const options = shopSites(w).filter(site => {
    const distance = gap(site.door, p);
    return distance >= T.siteNear && distance <= T.siteFar + 20 && !protectedPoint(site.door, w, 30) && avoid.every(other => gap(other, site.door) > 60);
  });
  for (let attempt = 0; attempt < 10 && options.length; attempt++) {
    const site = choose(state, options);
    options.splice(options.indexOf(site), 1);
    const reach = [-4, 0, 4].map(shift => site.road.axis === 'x' ? { x: site.door.x + shift, z: site.door.z } : { x: site.door.x, z: site.door.z + shift });
    if (reach.every(at => unseen(s, at, view, w))) return site;
  }
}

/** Nearby named place for titles: "near Sutter Court", or the district. */
export function placeName(at: Vec2): string {
  const site = CITY_LANDMARKS.map(landmark => ({ landmark, distance: gap(landmark.position, at) }))
    .filter(entry => entry.distance < 130).sort((a, b) => a.distance - b.distance)[0];
  if (site) return `near ${site.landmark.name}`;
  const district = districtAt(at.x, at.z);
  return district ? `in ${district.name}` : 'on the street';
}

// ---- Responder approach and exits ----
/** A stand-in for route planning from a pose no real car occupies yet. */
export function probeVehicle(modelId: string, at: Vec2, heading: number): VehicleState {
  const pose = modelPose(modelId, at, heading);
  return { ...pose, id: 'incident-probe', speed: 0, vx: 0, vz: 0 } as unknown as VehicleState;
}
/** The grid road a car is driving along, from its heading and the nearest centerline. */
export function roadFrame(car: Pose, w: WorldDefinition): IncidentRoad {
  const axis: 'x' | 'z' = Math.abs(Math.sin(car.heading)) > Math.abs(Math.cos(car.heading)) ? 'x' : 'z';
  const lines = axis === 'x' ? grid(w).zs : grid(w).xs, across = axis === 'x' ? car.z : car.x;
  const line = lines.reduce((best, value) => Math.abs(value - across) < Math.abs(best - across) ? value : best, lines[0]);
  const direction: 1 | -1 = axis === 'x' ? Math.sin(car.heading) >= 0 ? 1 : -1 : Math.cos(car.heading) < 0 ? 1 : -1;
  return { axis, line, along: axis === 'x' ? car.x : car.z, direction, side: laneSide(axis, direction) };
}
export interface Approach { at: Vec2; heading: number; route: Vec2[] }
/** A lane-correct start out of sight whose route reaches `approach` heading into the stand. */
export function findApproach(s: GameState, state: IncidentRandom, w: WorldDefinition, view: ViewBounds | undefined,
  modelId: string, approach: Vec2, finish: readonly Vec2[]): Approach | undefined {
  const g = grid(w), player = playerPosition(s), candidates: { at: Vec2; heading: number; score: number }[] = [];
  for (const [axis, lines] of [['x', g.zs], ['z', g.xs]] as const) for (const line of lines) {
    const crossings = axis === 'x' ? g.xs : g.zs;
    for (let along = crossings[0] + 8; along <= crossings[crossings.length - 1] - 8; along += 20) {
      if (junctionClearance({ axis }, along, w) < 14) continue;
      for (const direction of [1, -1] as const) {
        const at = roadPoint({ axis, line }, along, laneSide(axis, direction) * T.laneOffset), distance = gap(at, approach);
        if (distance < T.unitSpawnNear || distance > T.unitSpawnFar || gap(at, player) < T.unitPlayerClearance || !unseen(s, at, view, w, 90)) continue;
        candidates.push({ at, heading: travelHeading(axis, direction), score: Math.abs(distance - 150) + roll(state) * 40 });
      }
    }
  }
  candidates.sort((a, b) => a.score - b.score);
  let attempts = 0;
  for (const candidate of candidates) {
    if (attempts >= 8) break;
    if (!poseClear(s, modelPose(modelId, candidate.at, candidate.heading), w)) continue;
    attempts++;
    const route = trafficRoadRoute(probeVehicle(modelId, candidate.at, candidate.heading), approach, w);
    if (route.length < 2 || gap(route[route.length - 1], approach) > 4.5) continue;
    return { at: candidate.at, heading: candidate.heading, route: [...route, ...finish.map(point)] };
  }
}
/** Drive on ahead and out of the area; a straight run is the fallback at the edge of the grid. */
export function exitRoute(car: VehicleState, road: Pick<IncidentRoad, 'axis' | 'line'>, direction: 1 | -1, w: WorldDefinition): Vec2[] {
  const side = laneSide(road.axis, direction), along = alongOf(road, car), crossings = roadCrossings(road, w);
  const targets: Vec2[] = [];
  for (const distance of [120, 80]) {
    const ahead = along + direction * distance;
    if (ahead > crossings[0] + 10 && ahead < crossings[crossings.length - 1] - 10) targets.push(roadPoint(road, ahead, side * T.laneOffset));
  }
  const next = crossings.filter(c => (c - along) * direction > 16).sort((a, b) => (a - along) * direction - (b - along) * direction)[0];
  if (next !== undefined) {
    const cross = road.axis === 'x' ? { axis: 'z' as const, line: next } : { axis: 'x' as const, line: next };
    for (const turn of [1, -1] as const) targets.push(roadPoint(cross, road.line + turn * 70, laneSide(cross.axis, turn) * T.laneOffset));
  }
  for (const target of targets) {
    const route = trafficRoadRoute(car, target, w);
    if (route.length > 1) return route;
  }
  const forward = forwardOf(car.heading);
  return [point(car), roadPoint(road, along + direction * 14, side * T.laneOffset), roadPoint(road, along + direction * 60, side * T.laneOffset)]
    .filter((p, i) => i === 0 || (p.x - car.x) * forward.x + (p.z - car.z) * forward.z > 0);
}

// ---- Driving ----
type ReverseRecovery = { phase: 'centering'; until: number }
  | { phase: 'backing' | 'braking'; from: TrafficManeuverPoint; rear: TrafficManeuverPoint; tick: number; until: number };
interface Drive { path: TrafficPath; cursor?: number; mode: 'arrive' | 'leave'; cruise: number; nextSense: number; hazard?: TrafficObservation;
  waiting: number; recoverAfter: number; arrived: boolean; started: number; finish: Vec2[]; arrivalRepathAt: number;
  state: GameState; recovery?: ReverseRecovery }
const drives = new WeakMap<VehicleState, Drive>();
const idle = (): GameInput => ({ throttle: 0, steer: 0, brake: 0, handbrake: false, moveX: 0, moveZ: 0, sprint: false, interact: false });
export function startDrive(s: GameState, car: VehicleState, route: readonly Vec2[], mode: Drive['mode'], w: WorldDefinition, cruise = 11): boolean {
  if (route.length < 2) return false;
  const target = route[route.length - 1];
  let finishAt = route.length - 2;
  while (finishAt > 0 && gap(route[finishAt], target) < 12) finishAt--;
  forgetDrive(car);
  // A borrowed ambient car may also have a pass or pull-over reservation.
  releaseTrafficManeuver(s, car.id);
  drives.set(car, { path: buildTrafficPath(car, route.map(point), false, w), mode, cruise, nextSense: 0, waiting: 0, recoverAfter: 0,
    arrived: false, started: s.time, finish: route.slice(finishAt).map(point), arrivalRepathAt: 0, state: s });
  car.driver = 'traffic'; car.route = []; car.routeIndex = 0; car.stuckTimer = 0; car.reverseTimer = 0;
  return true;
}
export type IncidentDrive = Drive;
export const driving = (car: VehicleState): IncidentDrive | undefined => drives.get(car);
/** Parks the car where it stands, with nobody at the wheel. */
export function stopDrive(car: VehicleState): void {
  forgetDrive(car); car.driver = null; car.vx = 0; car.vz = 0; car.speed = 0; car.stuckTimer = 0; car.reverseTimer = 0;
}
/** Releases the route without touching the car: the player may already be driving it. */
export function forgetDrive(car: VehicleState): void {
  const drive = drives.get(car);
  if (drive) releaseTrafficManeuver(drive.state, car.id);
  drives.delete(car);
}
function cancelRecovery(car: VehicleState, drive: Drive): void {
  if (drive.recovery) releaseTrafficManeuver(drive.state, car.id);
  drive.recovery = undefined; drive.nextSense = 0; drive.hazard = undefined;
  car.reverseTimer = 0;
}
/** The published sweep and actual reverse are both straight. Centre the wheels
 * at rest first, then keep the fixed rear target instead of extending the
 * reservation behind a moving vehicle. No trailer body is assumed to fit it. */
function recoveryInput(s: GameState, car: VehicleState, drive: Drive, dt: number, w: WorldDefinition): GameInput | undefined {
  const recovery = drive.recovery;
  if (!recovery) return;
  const controls = { ...idle(), brake: 1 };
  if (s.time >= recovery.until || car.towedBy || s.vehicles.some(other => other.towedBy === car.id)) {
    cancelRecovery(car, drive); return controls;
  }
  if (recovery.phase === 'centering') {
    if (Math.hypot(car.vx, car.vz) > .12 || Math.abs(car.steering) > .025) return controls;
    const from = { ...point(car), heading: car.heading };
    const rear = { x: car.x - Math.sin(car.heading) * 4.5, z: car.z + Math.cos(car.heading) * 4.5, heading: car.heading };
    if (!trafficManeuverClear(s, car, w, rear, 2)) { cancelRecovery(car, drive); return controls; }
    reserveTrafficManeuver(s, car, [rear], 6);
    drive.recovery = { phase: 'backing', from, rear, tick: s.tick, until: s.time + 6 };
    car.reverseTimer = 1.1;
    // Let all drivers publish before moving. A higher-priority same-tick
    // commitment can then preempt this recovery before its first reverse step.
    return controls;
  }
  const fx = Math.sin(recovery.from.heading), fz = -Math.cos(recovery.from.heading);
  const dx = car.x - recovery.from.x, dz = car.z - recovery.from.z;
  const progress = -(dx * fx + dz * fz), spec = vehicleSpec(car);
  const deviation = Math.abs(dx * -fz + dz * fx)
    + Math.abs(trafficAngle(car.heading, recovery.from.heading)) * Math.hypot(spec.width, spec.length) / 2;
  if (trafficManeuverPreempted(s, car) || progress < -.15 || progress > 4.5 || deviation > .12
    || !trafficManeuverClear(s, car, w, recovery.rear, Math.max(.5, car.reverseTimer + .7))) {
    cancelRecovery(car, drive); return controls;
  }
  if (s.tick === recovery.tick) return controls;
  if (recovery.phase === 'backing') {
    car.reverseTimer = Math.max(0, car.reverseTimer - dt);
    if (car.reverseTimer === 0 || progress >= 3) recovery.phase = 'braking';
    else {
      const forward = car.vx * Math.sin(car.heading) - car.vz * Math.cos(car.heading);
      if (forward < -2) controls.brake = .35;
      else { controls.throttle = -.48; controls.brake = 0; }
    }
  }
  // Keep the reservation during the stop, then release it before normal
  // forward routing resumes. Collisions or a new obstacle cancel immediately.
  if (recovery.phase === 'braking' && Math.hypot(car.vx, car.vz) < .12) cancelRecovery(car, drive);
  return controls;
}
/** A collision can put a stopped car beyond the last path projection without
 * delivering it to the stand. Rejoin its approach through the road network;
 * never latch arrival remotely or ask it to turn around against the curb. */
function recoverArrival(s: GameState, car: VehicleState, drive: Drive, w: WorldDefinition): boolean {
  if (s.time < drive.arrivalRepathAt) return false;
  drive.arrivalRepathAt = s.time + 2;
  let finish = drive.finish;
  const target = finish[finish.length - 1];
  if (gap(finish[0], target) < 12) {
    const previous = finish[finish.length - 2];
    const road = roadFrame({ ...target, heading: headingTo(previous, target) }, w);
    finish = [roadPoint(road, alongOf(road, target) - road.direction * 18, road.side * T.laneOffset),
      roadPoint(road, alongOf(road, target) - road.direction * 8, road.side * 4.1), target];
  }
  const route = trafficRoadRoute(car, finish[0], w);
  if (route.length < 2 || gap(route[route.length - 1], finish[0]) > 4.5) return false;
  cancelRecovery(car, drive);
  drive.path = buildTrafficPath(car, [...route, ...finish.map(point)], false, w);
  drive.cursor = undefined; drive.arrived = false; drive.hazard = undefined; drive.nextSense = 0; drive.waiting = 0;
  car.stuckTimer = car.reverseTimer = 0;
  return true;
}
/** Steering and speed match the ambient driver; the shared sensor brakes for cars, people and walls. */
export function incidentDriveInput(s: GameState, car: VehicleState, dt: number, w: WorldDefinition): GameInput | undefined {
  const drive = drives.get(car);
  if (!drive) return undefined;
  const controls = idle();
  if (car.health <= 0 || car.damage?.burning) { cancelRecovery(car, drive); controls.brake = 1; return controls; }
  const target = drive.finish[drive.finish.length - 1], atStand = gap(car, target) < 2.2;
  if (drive.arrived && atStand) { cancelRecovery(car, drive); controls.brake = 1; return controls; }
  if (drive.arrived) drive.arrived = false;
  const lookahead = clamp(3.1 + car.speed * .48, 3.4, 9.5);
  let sample = sampleTrafficPath(drive.path, car, drive.cursor, lookahead, 1);
  if (sample && sample.distanceFromPath > 9) sample = sampleTrafficPath(drive.path, car, undefined, lookahead, 1);
  if (drive.mode === 'arrive' && sample && sample.remaining < 1.1 && !atStand && recoverArrival(s, car, drive, w)) {
    sample = sampleTrafficPath(drive.path, car, undefined, lookahead, 1);
  }
  if (!sample) { cancelRecovery(car, drive); controls.brake = 1; return controls; }
  drive.cursor = sample.cursor;
  rememberTrafficPath(s, car, drive.path, sample.cursor);
  const spec = vehicleSpec(car), condition = vehicleDamageHandling(car, s.time);
  let desired = Math.min(drive.cruise, spec.topSpeed * .62, sample.cornerSpeed) * Math.max(.22, Math.min(condition.grip, condition.topSpeed));
  if (sample.distanceFromPath > 3) desired = Math.min(desired, 5.5);
  const aim = sample.aim, turn = trafficAngle(Math.atan2(aim.x - car.x, car.z - aim.z), car.heading);
  controls.steer = clamp(turn * 1.9, -1, 1);
  desired = Math.min(desired, Math.max(3.3, desired * clamp(1 - Math.abs(turn) * .55, .24, 1)));
  if (drive.mode === 'arrive') {
    desired = Math.min(desired, Math.sqrt(2 * 3.2 * Math.max(0, sample.remaining - .5)));
    if (sample.remaining < 1.1 && atStand && car.speed < .8) {
      cancelRecovery(car, drive); drive.arrived = true; controls.brake = 1; return controls;
    }
  } else if (sample.remaining < 8) desired = Math.min(desired, Math.sqrt(2 * 3.2 * Math.max(0, sample.remaining - 1)));
  // The public road authority also owns municipal work routes and returning
  // responders. An active siren bypasses the lamps, never body-contact sensing.
  const authority = car.siren ? undefined : trafficControlDecision(s, car, w, dt);
  if (authority?.holding && drive.recovery) {
    cancelRecovery(car, drive); controls.steer = 0; controls.brake = 1; return controls;
  }
  desired = Math.min(desired, authority?.speedLimit ?? Infinity);
  if (!drive.hazard || s.time >= drive.nextSense) {
    drive.nextSense = s.time + .12;
    drive.hazard = senseTraffic(s, car, w, { desiredSpeed: desired, headway: .95, minGap: 1.5, comfortableBrake: 4.2, reactionTime: .3, intent: aim });
  }
  const hazard = drive.hazard;
  desired = Math.min(desired, hazard.speedLimit);
  drive.waiting = desired < 1 ? drive.waiting + dt : Math.max(0, drive.waiting - dt * 2);
  const forward = car.vx * Math.sin(car.heading) - car.vz * Math.cos(car.heading), error = desired - forward;
  if (desired < .15) controls.brake = 1;
  else if (error < -.2) controls.brake = clamp(-error * .38, .08, 1);
  else if (error > .05) controls.throttle = clamp(error * .25 + .07, 0, .9);
  if (hazard.emergency) { controls.throttle = 0; controls.brake = 1; }
  const unintended = !authority?.holding && car.speed < .45
    && (desired > 2 && hazard.reason === 'clear' || hazard.reason === 'obstacle' && drive.waiting > 6);
  car.stuckTimer = unintended ? car.stuckTimer + dt : 0;
  if (car.stuckTimer > 3 && s.time >= drive.recoverAfter && !drive.recovery) {
    car.stuckTimer = 0; drive.recoverAfter = s.time + 5; drive.cursor = undefined;
    drive.recovery = { phase: 'centering', until: s.time + 1.5 };
  }
  const reverse = recoveryInput(s, car, drive, dt, w);
  if (reverse) return reverse;
  if (authority?.holding && authority.speedLimit < .35) {
    controls.throttle = 0; controls.brake = 1; controls.handbrake = true;
  }
  return controls;
}

/** A hooked car trails the truck's tow point like a trailer. Called after vehicles integrate. */
export function trailTowedCar(truck: VehicleState, towed: VehicleState, blend = 1): void {
  const truckLength = vehicleSpec(truck).length, towedLength = vehicleSpec(towed).length;
  const tf = forwardOf(truck.heading), hitch = { x: truck.x - tf.x * (truckLength / 2 + .45), z: truck.z - tf.z * (truckLength / 2 + .45) };
  const pull = headingTo(towed, hitch), heading = towed.heading + trafficAngle(pull, towed.heading) * clamp(blend, 0, 1);
  const f = forwardOf(heading), target = { x: hitch.x - f.x * (towedLength / 2 + .35), z: hitch.z - f.z * (towedLength / 2 + .35) };
  towed.x += (target.x - towed.x) * clamp(blend, 0, 1); towed.z += (target.z - towed.z) * clamp(blend, 0, 1);
  towed.heading = heading; towed.vx = 0; towed.vz = 0; towed.speed = 0;
}

// ---- People ----
export const standing = (actor: NpcState) => actor.health > 0 && actor.mode !== 'downed' && actor.mode !== 'safe' && actor.mode !== 'riding';
export function face(actor: NpcState, target: Vec2): void { actor.heading = headingTo(actor, target); actor.moving = false; }
export function walk(actor: NpcState, target: Vec2, speed: number, dt: number, s: GameState, w: WorldDefinition, stop = .4): boolean {
  if (!standing(actor) || hasCombatStatus(s, actor.id, 'stun')) return false;
  if (actor.stunTimer > 0) { actor.mode = 'stunned'; return false; }
  if (actor.mode === 'stunned') actor.mode = 'waiting';
  if (gap(actor, target) <= stop) { actor.moving = false; return true; }
  walkActorTo(actor, target, speed, dt, s, w, stop);
  return gap(actor, target) <= stop;
}
/** People notice what is in front of them; anyone within arm's reach notices regardless. */
export function sees(s: GameState, actor: NpcState, target: Vec2, w: WorldDefinition): boolean {
  if (!standing(actor)) return false;
  const distance = gap(actor, target);
  if (distance > T.witnessRange) return false;
  if (distance > T.witnessClose) {
    const forward = forwardOf(actor.heading), dx = (target.x - actor.x) / distance, dz = (target.z - actor.z) / distance;
    if (Math.acos(clamp(forward.x * dx + forward.z * dz, -1, 1)) > T.witnessCone / 2) return false;
  }
  return streetLineOfSight(s, actor, target, w);
}
