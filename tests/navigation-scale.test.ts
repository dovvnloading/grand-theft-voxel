import assert from 'node:assert/strict';
import test from 'node:test';
import { WORLD } from '../game/world';
import { clearRouteSegment, findStreetRoute, routeDistance, worldCollisionIndex } from '../game/navigation';
import { actorLineOfSight, clearFootSegment, findFootRoute } from '../game/core/foot-navigation';
import { activeVehicle, createGame, EMPTY_INPUT, FIXED_STEP, stepGame, vehiclePopulationLimit } from '../game/core/simulation';
import type { Vec2, WorldDefinition } from '../game/core/types';

function mutableGrid(): WorldDefinition {
  return { ...WORLD, bounds: { minX: -120, maxX: 120, minZ: -120, maxZ: 120 },
    roads: { vertical: [-80, 0, 80], horizontal: [-80, 0, 80], width: 14 }, obstacles: [] };
}
function assertClearPath(route: Vec2[], world: WorldDefinition, foot = false) {
  assert.ok(route.length >= 2, 'both destinations must be reachable');
  for (let i = 1; i < route.length; i++) assert.ok(foot ? clearFootSegment(route[i - 1], route[i], world)
    : clearRouteSegment(route[i - 1], route[i], world), `segment ${i} crosses a real footprint`);
}

test('traffic and usable parked cars populate the expanded city within a fixed population budget', () => {
  const state = createGame(WORLD, 1998);
  const traffic = state.vehicles.filter(car => car.role === 'traffic'), parked = state.vehicles.filter(car => car.id.startsWith('city-parked-'));
  assert.ok(traffic.length >= 130 && traffic.length <= 161, 'city populates a denser moving fleet within its budget');
  assert.ok(parked.length >= 24 && parked.length <= 30, 'outer districts have parked rides');
  assert.ok(state.vehicles.length <= vehiclePopulationLimit(WORLD));
  assert.equal(new Set(state.vehicles.map(car => car.id)).size, state.vehicles.length);
  const xs = traffic.map(car => car.x), zs = traffic.map(car => car.z);
  assert.ok(Math.min(...xs) < -350 && Math.max(...xs) > 480, 'traffic reaches both sides of the city');
  assert.ok(Math.min(...zs) < -650 && Math.max(...zs) > 50, 'traffic reaches the north and waterfront');
  for (const car of traffic) {
    assert.ok(clearRouteSegment(car, car, WORLD, 1.1), `${car.id} starts clear of buildings`);
    assertClearPath([...car.route, car.route[0]], WORLD);
  }
  for (const car of parked) {
    assert.ok(clearRouteSegment(car, car, WORLD, 2.7), `${car.id} leaves enough room to enter and turn`);
    assert.ok(state.vehicles.every(other => other === car || Math.hypot(car.x - other.x, car.z - other.z) >= 8), `${car.id} is not placed on another vehicle`);
  }
});

test('cached city routing connects opposite districts without crossing footprints', () => {
  const destinations = [{ x: -400, z: -720 }, { x: 560, z: -720 }, { x: -400, z: 80 }, { x: 560, z: 80 }];
  for (const destination of destinations) {
    const route = findStreetRoute(WORLD.locations.yard, destination, WORLD);
    assertClearPath(route, WORLD);
    assert.deepEqual(route[0], WORLD.locations.yard); assert.deepEqual(route.at(-1), destination);
    assert.ok(routeDistance(route) < 2200, 'cross-city guidance does not orbit the map');
    assert.deepEqual(findStreetRoute(WORLD.locations.yard, destination, WORLD), route, 'cache reuse keeps the route deterministic');
  }
});

test('static graph and spatial index invalidate when a custom world changes geometry or roads', () => {
  const world = mutableGrid(), from = { x: -80, z: 0 }, to = { x: 80, z: 0 };
  assert.deepEqual(findStreetRoute(from, to, world), [from, to]);
  const oldIndex = worldCollisionIndex(world);
  world.obstacles.push({ id: 'road-block', x: 0, z: 0, width: 16, depth: 30, height: 1 });
  assert.notEqual(worldCollisionIndex(world), oldIndex);
  assert.equal(clearRouteSegment(from, to, world), false);
  const detour = findStreetRoute(from, to, world); assertClearPath(detour, world);
  assert.ok(detour.some(point => Math.abs(point.z) === 80));
  assert.equal(actorLineOfSight(from, to, world), true, 'low physical barriers do not become visual walls');
  world.obstacles[0].height = 4;
  assert.equal(actorLineOfSight(from, to, world), false, 'height mutations invalidate sight queries');
  world.roads.horizontal = [0];
  assert.deepEqual(findStreetRoute(from, to, world), [], 'removing the detour must not retain a stale cached road');
  world.obstacles[0].z = 80;
  assert.deepEqual(findStreetRoute(from, to, world), [from, to], 'moving the blocker reopens the original road');
});

test('long pedestrian routes leave the real shelter doorway before joining distant streets', () => {
  const from = { x: 218, z: 29 }, to = { x: -400, z: -720 };
  const path = findFootRoute(from, to, WORLD); assertClearPath(path, WORLD, true);
  assert.deepEqual(path[0], from); assert.deepEqual(path.at(-1), to);
  assert.ok(path.length < 60, 'local visibility routing and the city backbone produce a usable route');
  assert.deepEqual(findFootRoute(from, to, WORLD), path);
  assert.deepEqual(findFootRoute(from, { x: -44, z: 19 }, WORLD), [], 'an interior of a solid building stays unreachable');
});

test('local pedestrian routing notices a changed narrow passage instead of following a stale path', () => {
  const world = mutableGrid();
  world.obstacles.push({ id: 'middle', x: 0, z: 0, width: 30, depth: 40, height: 5 });
  const from = { x: -25, z: 0 }, to = { x: 25, z: 0 };
  const first = findFootRoute(from, to, world); assertClearPath(first, world, true);
  world.obstacles[0].depth = 90;
  const second = findFootRoute(from, to, world); assertClearPath(second, world, true);
  assert.ok(routeDistance(second) > routeDistance(first) + 30, 'the widened obstruction requires a real longer detour');
});

test('vehicle contacts straddling spatial buckets still separate and exchange momentum', () => {
  const world = mutableGrid(), state = createGame(world), player = activeVehicle(state)!;
  const other = structuredClone(player);
  Object.assign(player, { x: 15.7, z: 20, heading: Math.PI / 2, vx: 8, vz: 0, speed: 8 });
  Object.assign(other, { id: 'boundary-car', role: 'parked', driver: null, x: 17.3, z: 20, vx: 0, vz: 0, speed: 0 });
  state.vehicles = [player, other];
  stepGame(state, EMPTY_INPUT, FIXED_STEP, world);
  assert.ok(other.x - player.x > 1.6, 'cars on either side of a cell edge are still collision candidates');
  assert.ok(other.vx > 0, 'contact transfers momentum into the parked car');
  assert.ok([player.x, player.z, other.x, other.z, player.speed, other.speed].every(Number.isFinite));
});
