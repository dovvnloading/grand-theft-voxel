import { CITY_DISTRICTS, districtAt, type CityDistrictId } from '../city-content';
import { clearIndexedRouteSegment, worldCollisionIndex } from '../navigation';
import { selectVehicleModel, vehicleCandidates, vehicleDefinition, vehicleSpec, type VehicleDefinition } from '../vehicle-catalog';
import type { GameState, Vec2, VehicleState, ViewBounds, WorldDefinition } from './types';

/** Vesper Bay's industrial, civic, luxury and nightlife districts have local motor pools.
 * Their stock is separate from the opening fleet and its saved numeric slots. */
const DISTRICTS = ['switchyard', 'municipal-core', 'crown-hill', 'blackglass'] as const;
const SLOTS_PER_DISTRICT = 3;
const SLOT_COUNT = DISTRICTS.length * SLOTS_PER_DISTRICT;
export const REGIONAL_TRAFFIC_LIMIT = SLOT_COUNT;
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const roll = (seed: number, slot: number, generation: number, salt: number) => {
  let n = (seed ^ Math.imul(slot + 1, 0x45d9f3b) ^ Math.imul(generation + 1, 0x119de1f3) ^ salt) >>> 0;
  n = Math.imul(n ^ n >>> 16, 0x21f0aaad);
  n = Math.imul(n ^ n >>> 15, 0x735a2d97);
  return ((n ^ n >>> 15) >>> 0) / 0x100000000;
};
const idFor = (slot: number, generation: number) => `traffic-${10000 + slot + generation * SLOT_COUNT}`;
type Slot = { generation: number; born: number; next: number };
type Fleet = { next: number; time: number; cursor: number; slots: Slot[] };
const fleets = new WeakMap<GameState, Fleet>();
const routes = new WeakMap<WorldDefinition, { signature: string; models: Map<string, Vec2[][]> }>();

export interface RegionalTrafficHooks {
  /** Return only after the usual exact footprint and population checks succeed. */
  spawn: (id: string, modelId: string, point: Vec2, heading: number, route: Vec2[], routeIndex: number) => VehicleState | undefined;
  capacity: number;
}

/** The entire ordinary route stays in one of a model's home districts.
 * Taking a car or provoking its driver never erects an invisible district wall. */
export function regionalRouteAllowed(modelId: string, route: readonly Vec2[]): boolean {
  const regional = vehicleDefinition(modelId)?.availability.regional;
  if (!regional) return true;
  return route.length > 1 && route.every(point => {
    const district = districtAt(point.x, point.z)?.id;
    return district !== undefined && (regional[district]?.traffic ?? 0) > 0;
  });
}

function retainedVehicles(s: GameState): Set<string | null | undefined> {
  const checkpoint = s.checkpoint;
  return new Set([
    s.player.vehicleId, s.safehouse.garage?.id, s.county.parked?.id, s.county.work?.vehicleId,
    s.city.active?.vehicleId, s.sideJob.carId, s.story.ride,
    s.businesses.active?.vehicleId, s.businesses.active?.serviceVehicleId,
    ...Object.values(s.protagonists.poses).map(pose => pose.vehicleId), ...s.peds.map(ped => ped.vehicleId),
    ...s.rare.vehicles.map(car => car.id), s.racing.active?.vehicleId,
    checkpoint?.vehicle.id, checkpoint?.targetVehicle?.id, checkpoint?.deliveryVehicle?.id,
    checkpoint?.companionVehicle?.id, checkpoint?.cityVehicle?.id, checkpoint?.storyVehicle?.id,
    checkpoint?.businessVehicle?.id, checkpoint?.businessServiceVehicle?.id, checkpoint?.sideVehicle?.id,
    checkpoint?.freightTruck?.id, checkpoint?.safehouse?.garage?.id,
    checkpoint?.county?.truck?.id, checkpoint?.county?.wagon?.id,
    checkpoint?.county?.parked?.id, checkpoint?.county?.workCar?.id,
    ...(checkpoint?.protagonistVehicles ?? []).map(car => car.id),
    ...(checkpoint?.campaignVehicles ?? []).map(car => car.id),
    ...(checkpoint?.rare?.vehicles ?? []).map(car => car.id),
    ...Object.values(checkpoint?.protagonists?.poses ?? {}).map(pose => pose.vehicleId),
  ]);
}

function hidden(point: Vec2, s: GameState, view: ViewBounds | undefined, model: VehicleDefinition, minimum = 105): boolean {
  const radius = Math.hypot(model.spec.width, model.spec.length) / 2 + 18;
  if (distance(point, s.player) < minimum + radius) return false;
  return !view || point.x + radius < view.minX || point.x - radius > view.maxX
    || point.z + radius < view.minZ || point.z - radius > view.maxZ;
}

function districtLoops(w: WorldDefinition, districtId: CityDistrictId, model: VehicleDefinition): Vec2[][] {
  const index = worldCollisionIndex(w), key = districtId + ':' + model.id;
  let cache = routes.get(w);
  if (!cache || cache.signature !== index.signature) {
    cache = { signature: index.signature, models: new Map() }; routes.set(w, cache);
  }
  const cached = cache.models.get(key); if (cached) return cached;
  const district = CITY_DISTRICTS.find(item => item.id === districtId)!;
  const xs = [...w.roads.vertical].sort((a, b) => a - b), zs = [...w.roads.horizontal].sort((a, b) => a - b);
  const loops: Vec2[][] = [], bounds = district.bounds, margin = model.spec.width / 2 + .4;
  const clearance = model.spec.width / 2 + .35;
  for (let x = 0; x < xs.length - 1; x++) for (let z = 0; z < zs.length - 1; z++) {
    const route = [{ x: xs[x] + 3, z: zs[z] + 3 }, { x: xs[x + 1] - 3, z: zs[z] + 3 },
      { x: xs[x + 1] - 3, z: zs[z + 1] - 3 }, { x: xs[x] + 3, z: zs[z + 1] - 3 }];
    if (!route.every(point => point.x - margin >= bounds.minX && point.x + margin < bounds.maxX
      && point.z - margin >= bounds.minZ && point.z + margin < bounds.maxZ)) continue;
    if (route.every((point, i) => clearIndexedRouteSegment(point, route[(i + 1) % route.length], w, index, clearance))) loops.push(route);
  }
  cache.models.set(key, loops); return loops;
}

/** Stock turns over only beyond the actual camera, with separate seeded rolls.
 * A stolen, occupied or retained vehicle is never repainted or recycled.
 * Claimed slots receive new identities, so returning a saved car cannot make a twin. */
export function streamRegionalTraffic(s: GameState, w: WorldDefinition, view: ViewBounds | undefined, hooks: RegionalTrafficHooks): void {
  if (w.roads.width < 14 || s.safehouse.inside || s.yard || s.recoveryTimer > 0) return;
  let fleet = fleets.get(s);
  if (!fleet || s.time < fleet.time) {
    fleet = { next: 0, time: s.time, cursor: 0, slots: Array.from({ length: SLOT_COUNT }, () => ({ generation: 0, born: s.time, next: 0 })) };
    fleets.set(s, fleet);
  }
  fleet.time = s.time;
  if (s.time < fleet.next) return;
  fleet.next = s.time + .75;
  const retained = retainedVehicles(s);
  // Visit one slot per tick window: no district floods or wholesale fleet swaps.
  for (let tries = 0; tries < SLOT_COUNT; tries++) {
    const slotIndex = fleet.cursor++ % SLOT_COUNT, slot = fleet.slots[slotIndex];
    if (s.time < slot.next) continue;
    const zone = DISTRICTS[Math.floor(slotIndex / SLOTS_PER_DISTRICT)];
    let id = idFor(slotIndex, slot.generation), existing = s.vehicles.find(car => car.id === id);
    // A save can restore a car from a later generation than this transient pool.
    // Check every proposed identity against both live and retained snapshots.
    while (retained.has(id) || existing && (existing.driver !== 'traffic' || existing.role !== 'traffic')) {
      id = idFor(slotIndex, ++slot.generation);
      existing = s.vehicles.find(car => car.id === id);
    }
    if (existing) {
      const model = vehicleDefinition(existing.modelId);
      const age = s.time - slot.born, lifetime = 120 + roll(s.seed, slotIndex, slot.generation, 0x41d) * 90;
      // A badly damaged anonymous commuter stays in the world, but it stops owning
      // a renewable duty once it is cool, calm, past its lifetime and out of view.
      // It becomes an ordinary parked wreck and the slot takes a fresh identity;
      // the capacity check below still bounds the population.
      if (model && existing.health <= 35 && age >= lifetime && !existing.damage?.burning && (existing.damage?.heat ?? 0) <= .05
        && (!existing.traffic || existing.traffic.mood === 'calm') && hidden(existing, s, view, model, 165)) {
        existing.driver = null; existing.role = 'parked'; existing.traffic = undefined; existing.route = []; existing.routeIndex = 0;
        existing.vx = 0; existing.vz = 0; existing.speed = 0;
        slot.generation++; slot.next = s.time + 3;
        continue;
      }
      if (!model || age < lifetime || existing.health <= 35 || existing.damage?.burning || (existing.damage?.heat ?? 0) > .05
        || existing.traffic && existing.traffic.mood !== 'calm'
        || !hidden(existing, s, view, model, 165)) continue;
      // Ordinary scratches do not permanently freeze a duty. A roadworthy,
      // cool anonymous commuter retires only after a hidden replacement fits.
    }
    if (!existing && s.vehicles.length >= hooks.capacity - 12) return;
    const context = { source: 'traffic' as const, zone };
    const eligible = vehicleCandidates(context).filter(model => !!model.availability.regional);
    if (!eligible.length) continue;
    let generation = slot.generation + Number(!!existing), nextId = idFor(slotIndex, generation);
    while (s.vehicles.some(car => car.id === nextId) || retained.has(nextId)) nextId = idFor(slotIndex, ++generation);
    const choice = roll(s.seed, slotIndex, generation, 0x7153);
    const model = selectVehicleModel(context, choice, candidate => !!candidate.availability.regional);
    if (!model) continue;
    const loops = districtLoops(w, zone, model);
    if (!loops.length) continue;
    const first = Math.floor(roll(s.seed, slotIndex, generation, 0x4917) * loops.length);
    for (let n = 0; n < loops.length; n++) {
      const route = loops[(first + n) % loops.length];
      const leg = Math.floor(roll(s.seed, slotIndex, generation, 0x815 + n) * route.length);
      const a = route[leg], b = route[(leg + 1) % route.length];
      const along = .3 + roll(s.seed, slotIndex, generation, 0xa711 + n) * .4;
      const point = { x: a.x + (b.x - a.x) * along, z: a.z + (b.z - a.z) * along };
      if (!hidden(point, s, view, model)) continue;
      if (s.vehicles.some(car => car !== existing && distance(car, point) < (model.spec.length + vehicleSpec(car).length) / 2 + 8)) continue;
      const heading = Math.atan2(b.x - a.x, a.z - b.z);
      // Use a fresh generation even for anonymous turnover. Never mutate a
      // vehicle underneath references held by simulation/rendering systems.
      const car = hooks.spawn(nextId, model.id, point, heading, route, (leg + 1) % route.length);
      if (!car) continue;
      if (existing) {
        s.vehicles.splice(s.vehicles.indexOf(existing), 1);
      }
      slot.generation = generation;
      slot.born = s.time; slot.next = s.time + 8;
      return;
    }
    slot.next = s.time + 3;
  }
}
