import assert from 'node:assert/strict';
import test from 'node:test';
import { CITY_BLOCKS, CITY_DRESSING, WORLD, type Collider } from '../game/world';
import { createCityDressing, STREET_DETAIL_DIMENSIONS } from '../game/city-dressing';
import { blockLanes } from '../game/urban-plan';
import { RAIL_CLEARANCE_HALF, railwayDistance } from '../game/rail-network';
import { STREET_ENTRANCES } from '../game/street-plan';
import { CITY_CONTRACTS, CITY_FINDS, CITY_SERVICES } from '../game/city-activities';
import { SUPPLY_SITES } from '../game/supplies';
import { createGame } from '../game/core/simulation';
import { vehicleObstacleContact } from '../game/core/vehicle-footprint';

const original = WORLD.obstacles.filter(obstacle => obstacle.kind !== 'street-detail');
type Footprint = Pick<Collider, 'x' | 'z' | 'width' | 'depth'>;
const overlaps = (a: Footprint, b: Footprint, gap = 0) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 + gap - 1e-7
  && Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 + gap - 1e-7;

test('street scenes keep stable addresses when world data is reordered or already dressed', () => {
  assert.deepEqual(createCityDressing([...CITY_BLOCKS].reverse(), [...original].reverse(), WORLD.roads), CITY_DRESSING);
  assert.deepEqual(createCityDressing(CITY_BLOCKS, WORLD.obstacles, WORLD.roads), CITY_DRESSING);
  assert.equal(new Set(CITY_DRESSING.map(piece => piece.id)).size, CITY_DRESSING.length);
  // 414 original pieces minus 14 for clothing, 5 for Breakwater Air, and 28 for lottery retailers.
  assert.equal(CITY_DRESSING.length, 367, 'composed scenes match the authored parcel reservations');
  assert.equal(new Set(CITY_DRESSING.map(piece => piece.districtId)).size, 6);
  assert.equal(new Set(CITY_DRESSING.map(piece => piece.detailKind)).size, Object.keys(STREET_DETAIL_DIMENSIONS).length);
});

test('furniture keeps the roads, sidewalks, central cross lanes and side courts clear', () => {
  for (const piece of CITY_DRESSING) {
    const block = CITY_BLOCKS.find(item => item.id === piece.blockId)!;
    assert.ok(WORLD.roads.vertical.every(x => Math.abs(piece.x - x) - piece.width / 2 >= 11), piece.id);
    assert.ok(WORLD.roads.horizontal.every(z => Math.abs(piece.z - z) - piece.depth / 2 >= 11), piece.id);
    assert.ok(Math.abs(piece.x - block.x) - piece.width / 2 >= 3, piece.id + ' north/south path');
    assert.ok(Math.abs(piece.z - block.z) - piece.depth / 2 >= 3, piece.id + ' east/west path');
    assert.ok(railwayDistance(piece.x, piece.z) > RAIL_CLEARANCE_HALF + Math.hypot(piece.width, piece.depth) / 2,
      piece.id + ' occupies the railway');
    for (const lane of blockLanes(block)) assert.equal(overlaps(piece, lane, .9), false, piece.id + ' blocks a service lane');
    for (const obstacle of original) {
      assert.equal(overlaps(piece, obstacle, 2), false, piece.id + ' beside ' + obstacle.id);
      if (obstacle.court) assert.equal(overlaps(piece, obstacle.court, .9), false, piece.id + ' blocks court ' + obstacle.id);
    }
  }
  for (let i = 0; i < CITY_DRESSING.length; i++) for (let j = 0; j < i; j++) {
    assert.equal(overlaps(CITY_DRESSING[i], CITY_DRESSING[j], .6), false, CITY_DRESSING[i].id + ' overlaps furniture');
  }
});

test('every visible furniture group has a tight rotated collider inside its ordinary block', () => {
  const counts = new Map<string, number>();
  for (const piece of CITY_DRESSING) {
    const block = CITY_BLOCKS.find(item => item.id === piece.blockId)!;
    assert.equal(block.landmarkId, undefined);
    assert.ok(block.width > 50 && block.depth > 50);
    assert.ok(piece.yaw === 0 || piece.yaw === Math.PI / 2);
    const [w, d, height] = STREET_DETAIL_DIMENSIONS[piece.detailKind];
    assert.deepEqual([piece.width, piece.depth, piece.height], piece.yaw ? [d, w, height] : [w, d, height]);
    assert.ok(WORLD.obstacles.includes(piece), 'render and gameplay share ' + piece.id);
    assert.ok(Math.abs(piece.x - block.x) + piece.width / 2 <= block.width / 2 - 2);
    assert.ok(Math.abs(piece.z - block.z) + piece.depth / 2 <= block.depth / 2 - 2);
    assert.ok(piece.x - piece.width / 2 >= WORLD.bounds.minX && piece.x + piece.width / 2 <= WORLD.bounds.maxX);
    assert.ok(piece.z - piece.depth / 2 >= WORLD.bounds.minZ && piece.z + piece.depth / 2 <= WORLD.bounds.maxZ);
    counts.set(block.id, (counts.get(block.id) ?? 0) + 1);
  }
  for (const count of counts.values()) assert.ok(count >= 2 && count <= 10, 'complete, limited street scenes');
});

test('campaign blocks, landmarks and the weighbridge remain untouched', () => {
  const reserved = CITY_BLOCKS.filter(block => !!block.landmarkId || block.width <= 50 || block.depth <= 50
    || block.x === -200 && block.z === 40);
  assert.deepEqual(createCityDressing(reserved, [], WORLD.roads), []);
  assert.deepEqual(createCityDressing([{ id: 'campaign', x: 40, z: 40, width: 59, depth: 59,
    districtId: 'breakwater', layout: 0 }], [], WORLD.roads), []);
  const points = [...Object.values(WORLD.locations), ...CITY_SERVICES.map(site => site.position),
    ...CITY_FINDS.map(site => site.position), ...SUPPLY_SITES,
    ...CITY_CONTRACTS.flatMap(contract => [contract.start, ...contract.stops.map(stop => stop.position)])];
  for (const point of points) for (const piece of CITY_DRESSING) {
    assert.equal(overlaps({ ...point, width: 4, depth: 4 }, piece), false, piece.id + ' blocks an interaction');
  }
});

test('default traffic and parked cars keep their saved spawn positions', () => {
  const undressed = { ...WORLD, obstacles: original };
  for (const seed of [1998, 83, 7001]) {
    const before = createGame(undressed, seed).vehicles;
    const after = createGame(WORLD, seed).vehicles;
    const positions = (vehicles: typeof before) => vehicles.map(car => [car.id, car.modelId, car.x, car.z, car.heading]);
    assert.deepEqual(positions(after), positions(before));
    for (const car of before) for (const piece of CITY_DRESSING) {
      assert.equal(vehicleObstacleContact(car, piece, .4), null, car.id + ' beside ' + piece.id);
    }
  }
});

test('every kerb opening leads into a paved lane, and no street scene stands in one', () => {
  // Openings from the neighborhood plan must match the lanes createCity paves, so
  // the kerb gap, the paving and the furniture clearance cannot drift apart.
  for (const entrance of STREET_ENTRANCES.filter(item => /-(lane|court|spur)-/.test(item.id))) {
    const block = CITY_BLOCKS.find(item => entrance.id.startsWith(item.id + '-'))!;
    assert.ok(block, entrance.id);
    const along = entrance.along;
    assert.ok(blockLanes(block).some(lane => entrance.axis === 'x'
      ? Math.abs(lane.x - along) < 1e-6 && Math.abs(lane.width - entrance.width) < 1e-6
      : Math.abs(lane.z - along) < 1e-6 && Math.abs(lane.depth - entrance.width) < 1e-6), entrance.id + ' has no paved lane');
  }
  for (const entrance of STREET_ENTRANCES) {
    // The apron and the first four metres inside the lot stay open.
    const inner = 14.5, outer = WORLD.roads.width / 2;
    const across = entrance.road + entrance.side * (inner + outer) / 2;
    const zone = entrance.axis === 'z'
      ? { x: across, z: entrance.along, width: inner - outer, depth: entrance.width }
      : { x: entrance.along, z: across, width: entrance.width, depth: inner - outer };
    for (const piece of CITY_DRESSING) assert.equal(overlaps(piece, zone), false, `${piece.id} blocks ${entrance.id}`);
  }
});
