import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD, type Collider, type WorldPoint } from '../game/world';
import { streetRoute, routeDistance, NAVIGATION_CLEARANCE } from '../game/navigation';
import { VEHICLE_SPECS } from '../game/core/simulation';

/** Conservative swept clearance: the longest car can rotate inside this radius. */
const CAR_CLEARANCE = Math.max(...Object.values(VEHICLE_SPECS).map(v => Math.hypot(v.width, v.length) / 2)) + 0.05;

function segmentTouchesExpandedBox(a: WorldPoint, b: WorldPoint, box: Collider, clearance: number): boolean {
  let enter = 0, leave = 1;
  const axes = [
    [a.x, b.x - a.x, box.x - box.width / 2 - clearance, box.x + box.width / 2 + clearance],
    [a.z, b.z - a.z, box.z - box.depth / 2 - clearance, box.z + box.depth / 2 + clearance],
  ];
  for (const [origin, delta, min, max] of axes) {
    if (Math.abs(delta) < 1e-10) {
      if (origin < min || origin > max) return false;
    } else {
      const first = (min - origin) / delta, last = (max - origin) / delta;
      enter = Math.max(enter, Math.min(first, last));
      leave = Math.min(leave, Math.max(first, last));
      if (enter > leave) return false;
    }
  }
  return leave >= 0 && enter <= 1;
}

function assertDrivable(route: WorldPoint[], context: string, clearance = CAR_CLEARANCE): void {
  assert.ok(route.length >= 2, `${context}: route has both endpoints`);
  for (const point of route) {
    assert.ok(Number.isFinite(point.x) && Number.isFinite(point.z), `${context}: finite waypoint`);
    assert.ok(point.x >= WORLD.bounds.minX + clearance && point.x <= WORLD.bounds.maxX - clearance, `${context}: X stays inside the quay boundary`);
    assert.ok(point.z >= WORLD.bounds.minZ + clearance && point.z <= WORLD.bounds.maxZ - clearance, `${context}: Z stays inside the quay boundary`);
  }
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i];
    assert.ok(Math.abs(a.x - b.x) < 1e-8 || Math.abs(a.z - b.z) < 1e-8, `${context}: segment ${i} follows an authored axis`);
    for (const box of WORLD.obstacles) {
      assert.equal(segmentTouchesExpandedBox(a, b, box, clearance), false, `${context}: segment ${i} clears ${box.id} with vehicle clearance`);
    }
  }
}

test('authored collision data has unique, finite footprints inside the playable boundary', () => {
  assert.equal(new Set(WORLD.obstacles.map(box => box.id)).size, WORLD.obstacles.length);
  assert.ok(WORLD.roads.width >= 14, 'two-way street budget remains wide enough for the vehicle roster');
  for (const box of WORLD.obstacles) {
    assert.ok([box.x, box.z, box.width, box.depth, box.height].every(Number.isFinite), box.id);
    assert.ok(box.width > 0 && box.depth > 0 && box.height > 0, box.id);
    assert.ok(box.x - box.width / 2 >= WORLD.bounds.minX && box.x + box.width / 2 <= WORLD.bounds.maxX, box.id);
    assert.ok(box.z - box.depth / 2 >= WORLD.bounds.minZ && box.z + box.depth / 2 <= WORLD.bounds.maxZ, box.id);
  }
});

test('every authored mission/service position has room for the largest vehicle', () => {
  for (const [name, point] of Object.entries(WORLD.locations)) {
    for (const box of WORLD.obstacles) {
      assert.equal(segmentTouchesExpandedBox(point, point, box, CAR_CLEARANCE), false, `${name} overlaps ${box.id}`);
    }
    assert.ok(point.x - CAR_CLEARANCE >= WORLD.bounds.minX && point.x + CAR_CLEARANCE <= WORLD.bounds.maxX, name);
    assert.ok(point.z - CAR_CLEARANCE >= WORLD.bounds.minZ && point.z + CAR_CLEARANCE <= WORLD.bounds.maxZ, name);
  }
});

test('P00 navigation connects the west gate with the Grand Palace loading court in Blackglass', () => {
  const { starter, yard, target } = WORLD.locations;
  const delivery = streetRoute(starter, yard);
  const collection = streetRoute(yard, target);
  const returnTrip = streetRoute(target, yard);
  assertDrivable(delivery, 'starter → yard');
  assertDrivable(collection, 'yard → Crown');
  assertDrivable(returnTrip, 'Crown → yard');
  assert.deepEqual(delivery.at(-2), { x: -80, z: yard.z });
  assert.deepEqual(collection.at(-2), { x: 240, z: target.z });
  assert.deepEqual(returnTrip.at(-2), { x: -80, z: yard.z });
  for (const [route, a, b] of [[delivery, starter, yard], [collection, yard, target], [returnTrip, target, yard]] as const) {
    assert.deepEqual(route[0], a); assert.deepEqual(route.at(-1), b);
    assert.ok(routeDistance([...route]) >= Math.hypot(a.x - b.x, a.z - b.z));
  }
});

test('both the waterfront escape and northern escape remain physically open', () => {
  const { yard } = WORLD.locations, target = { x: 47, z: -47 };
  const waterfront = [target, { x: 80, z: target.z }, { x: 80, z: 80 }, { x: -80, z: 80 }, { x: -80, z: yard.z }, yard];
  const northern = [target, { x: 80, z: target.z }, { x: 80, z: -80 }, { x: -80, z: -80 }, { x: -80, z: yard.z }, yard];
  assertDrivable(waterfront, 'waterfront escape');
  assertDrivable(northern, 'northern escape');
  assert.notDeepEqual(waterfront, northern);
});

test('optional recovery contract is reachable from the yard and has a clear return', () => {
  assertDrivable(streetRoute(WORLD.locations.yard, WORLD.locations.sideJob), 'yard → optional repo');
  assertDrivable(streetRoute(WORLD.locations.sideJob, WORLD.locations.yard), 'optional repo → yard');
  assertDrivable(streetRoute(WORLD.locations.yard, WORLD.locations.sideDrop), 'yard → reserved future drop');
});

test('dynamic yard positions and abandoned mission cars route through the open west gate', () => {
  const positions = [{ x: -43, z: 63 }, { x: -43, z: 29 }, { x: -66, z: 63 }, { x: -20, z: 50 }];
  const gate = { x: -80, z: WORLD.locations.yard.z };
  for (const position of positions) {
    const departing = streetRoute(position, WORLD.locations.target);
    const recovering = streetRoute(WORLD.locations.sideJob, position);
    // The north position is reachable on foot or in a car aligned with the
    // garage. Test lateral clearance there rather than requiring room to spin.
    const clearance = position.z === 29 ? NAVIGATION_CLEARANCE : CAR_CLEARANCE;
    assertDrivable(departing, `depart yard ${position.x},${position.z}`, clearance);
    assertDrivable(recovering, `recover parked car ${position.x},${position.z}`, clearance);
    assert.ok(departing.some(p => p.x === gate.x && p.z === gate.z));
    assert.ok(recovering.some(p => p.x === gate.x && p.z === gate.z));
    assert.deepEqual(departing[0], position); assert.deepEqual(recovering.at(-1), position);
  }
});

test('moving around the original Saint Electric lot retains its clear east entrance', () => {
  const gate = { x: 80, z: -47 };
  for (const position of [{ x: 26, z: -55 }, { x: 40, z: -40 }, { x: 67, z: -52 }]) {
    for (const route of [streetRoute(WORLD.locations.yard, position), streetRoute(position, WORLD.locations.yard)]) {
      assertDrivable(route, `Crown lot ${position.x},${position.z}`, NAVIGATION_CLEARANCE);
      assert.ok(route.some(p => p.x === gate.x && p.z === gate.z));
    }
  }
});

test('navigation does not invent a route to an obstructed mission position', () => {
  assert.deepEqual(streetRoute(WORLD.locations.yard, { x: -44, z: 19 }), []);
});

test('a pedestrian beside the garage or either side of the fence can still reach the street', () => {
  for (const position of [{ x: -43, z: 27.2 }, { x: -69.6, z: 63 }, { x: -72, z: 63 }]) {
    const route = streetRoute(position, WORLD.locations.target);
    assertDrivable(route, `walk away from wall ${position.x},${position.z}`, .55);
    assert.deepEqual(route[0], position); assert.deepEqual(route.at(-1), WORLD.locations.target);
  }
});
