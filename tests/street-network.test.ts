import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD } from '../game/world';
import { railwayAt, railwayCrossings, RAIL_CROSSING_PANEL_HALF_WIDTH,
  RAIL_CROSSING_PANEL_HEAD_GAP, railwayCrossingHeadTop } from '../game/rail-network';
import { drivewayAt, STREET_ENTRANCES, streetSpans } from '../game/street-plan';
import { buildStreetNetwork, ROAD_TOP, SIDEWALK_TOP, CURB_TOP } from '../game/render/street-network';
import { buildRailway } from '../game/render/railway';
import { Finish } from '../game/render/city-surfaces';
import type { CityBox } from '../game/render/district-architecture';

type Part = Parameters<CityBox>;
const parts: Part[] = [];
buildStreetNetwork((...part) => parts.push(part));
const contains = (part: Part, x: number, z: number) => Math.abs(part[1] - x) < part[4] / 2 - .000001
  && Math.abs(part[3] - z) < part[6] / 2 - .000001;
const top = (part: Part) => part[2] + part[5] / 2;
const asphalt = parts.filter(part => part[0] === 0x33424c && part[9] === Finish.asphalt);
const sidewalk = parts.filter(part => part[9] === Finish.sidewalk);
const curbs = parts.filter(part => Math.abs(top(part) - CURB_TOP) < .000001);

/** Mirror CityBatch's signed-byte packing and normalized vertex attribute, then
 * shapeCityVertex's .5 offset scale. Author offsets use the full footprint. */
function surfaceHeight(part: Part, x: number, z: number): number | undefined {
  const yaw = part[8] ?? 0, dx = x - part[1], dz = z - part[3];
  const localX = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const localZ = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  if (Math.abs(localX) > part[4] / 2 + .000001 || Math.abs(localZ) > part[6] / 2 + .000001) return;
  let height = 1;
  const profile = part[10];
  const wedge = (position: number, half: number, peak: number) => Math.abs(position - peak) < .00000001 ? 1
    : position < peak ? (position + half) / (peak + half) : (half - position) / (half - peak);
  if (profile) {
    const packed = new Int8Array([Math.round(profile[0] * 127), Math.round(profile[1] * 127),
      Math.round(profile[2] * 254), Math.round(profile[3] * 254)]);
    const decoded = Array.from(packed, value => Math.max(-1, value / 127));
    if (decoded[0] === 0) height = wedge(localX, part[4] / 2, decoded[2] * .5 * part[4]);
    if (decoded[1] === 0) height = wedge(localZ, part[6] / 2, decoded[3] * .5 * part[6]);
  }
  return part[2] - part[5] / 2 + part[5] * height;
}

function highestSurface(candidates: readonly Part[], x: number, z: number): number {
  return Math.max(...candidates.map(part => surfaceHeight(part, x, z) ?? -Infinity));
}

test('interval subtraction merges nested cuts and retains every uncut edge', () => {
  assert.deepEqual(streetSpans(0, 100, [[35, 45], [-5, 4], [30, 50], [4, 9], [95, 200], [73, 73]]), [[9, 30], [50, 95]]);
  assert.deepEqual(streetSpans(-10, 10, [[-20, 20]]), []);
  assert.deepEqual(streetSpans(-10, 10, []), [[-10, 10]]);
});

test('all intersections and road ends share one continuous asphalt surface without double slabs', () => {
  for (const part of asphalt) assert.ok(Math.abs(top(part) - ROAD_TOP) < .000001);
  const points: [number, number][] = [];
  for (const x of WORLD.roads.vertical) for (const z of WORLD.roads.horizontal) {
    for (const dx of [-6.7, 0, 6.7]) for (const dz of [-6.7, 0, 6.7]) points.push([x + dx, z + dz]);
  }
  for (const x of WORLD.roads.vertical) for (const z of [WORLD.bounds.minZ + .1, WORLD.bounds.maxZ - .1]) points.push([x, z]);
  for (const z of WORLD.roads.horizontal) for (const x of [WORLD.bounds.minX + .1, WORLD.bounds.maxX - .1]) points.push([x, z]);
  for (const [x, z] of points) assert.equal(asphalt.filter(part => contains(part, x, z)).length, 1, `road surface at ${x},${z}`);
});

test('each street corner and outer street tail has a single connected pavement', () => {
  let surveyed = 0;
  for (const x of WORLD.roads.vertical) for (const z of WORLD.roads.horizontal) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const px = x + sx * 9, pz = z + sz * 9;
    if (railwayAt(px, pz, 2) || drivewayAt(px, pz, .1)) continue;
    assert.equal(sidewalk.filter(part => contains(part, px, pz)).length, 1, `overlapping or missing corner at ${px},${pz}`);
    surveyed++;
  }
  assert.ok(surveyed > 500);
  for (const x of WORLD.roads.vertical) for (const side of [-1, 1]) for (const z of [WORLD.bounds.minZ + .1, WORLD.bounds.maxZ - .1]) {
    const paving = sidewalk.filter(part => contains(part, x + side * 9, z));
    assert.equal(paving.length, 1, `pavement must reach the city edge at ${x},${z}`);
    assert.ok(Math.abs(top(paving[0]) - SIDEWALK_TOP) < .000001);
  }
});

test('no raised kerb blocks a zebra landing, authored driveway or the rail corridor', () => {
  for (const entry of STREET_ENTRANCES) {
    const across = entry.road + entry.side * 7.25;
    const x = entry.axis === 'z' ? across : entry.along, z = entry.axis === 'x' ? across : entry.along;
    assert.ok(!curbs.some(part => contains(part, x, z)), entry.id);
  }
  for (const x of WORLD.roads.vertical) for (const z of WORLD.roads.horizontal) for (const side of [-1, 1]) for (const approach of [-1, 1]) {
    assert.ok(!curbs.some(part => contains(part, x + side * 7.25, z + approach * 10.2)), 'vertical crosswalk landing');
    assert.ok(!curbs.some(part => contains(part, x + approach * 10.2, z + side * 7.25)), 'horizontal crosswalk landing');
  }
  for (const part of curbs) for (const sx of [-1, 0, 1]) for (const sz of [-1, 0, 1]) {
    assert.ok(!railwayAt(part[1] + sx * part[4] / 2, part[3] + sz * part[6] / 2), `kerb crosses rail at ${part[1]},${part[3]}`);
  }
});

test('generated aprons align with real open alleys rather than ending inside collision geometry', () => {
  const generated = STREET_ENTRANCES.filter(entry => entry.id.startsWith('block-'));
  assert.ok(generated.length > 70);
  for (const entry of generated) {
    const across = entry.road + entry.side * 10.75;
    const x = entry.axis === 'z' ? across : entry.along, z = entry.axis === 'x' ? across : entry.along;
    const width = entry.axis === 'z' ? 7.5 : entry.width, depth = entry.axis === 'x' ? 7.5 : entry.width;
    assert.ok(!WORLD.obstacles.some(o => Math.abs(o.x - x) < (o.width + width) / 2
      && Math.abs(o.z - z) < (o.depth + depth) / 2), entry.id);
  }
});

test('driveway and zebra ramps rise all the way to their adjoining surface', () => {
  for (const id of ['rook-venn-gate', 'bell-auto-bay']) {
    const entry = STREET_ENTRANCES.find(item => item.id === id)!;
    const point = (distance: number) => entry.axis === 'z'
      ? [entry.road + entry.side * distance, entry.along] as const
      : [entry.along, entry.road + entry.side * distance] as const;
    assert.ok(Math.abs(highestSurface(parts, ...point(7.0001)) - ROAD_TOP) < .0001, `${id} meets asphalt`);
    assert.ok(Math.abs(highestSurface(parts, ...point(10.4999)) - .102) < .0001, `${id} reaches the alley`);
  }
  assert.ok(Math.abs(highestSurface(sidewalk, -391, -707.9999) - .075) < .0001, 'zebra ramp meets low landing');
  assert.ok(Math.abs(highestSurface(sidewalk, -391, -706.5001) - SIDEWALK_TOP) < .0001, 'zebra ramp meets upper pavement');
});

test('every rail crossing has continuous footway approaches matching its shoulder panels', () => {
  const railParts: Part[] = [];
  buildRailway((...part) => railParts.push(part));
  const crossings = railwayCrossings(WORLD.roads);
  assert.equal(crossings.length, 17);
  const ground = [...sidewalk, ...railParts.filter(part => top(part) <= SIDEWALK_TOP)];
  for (const crossing of crossings) {
    const nearby = ground.filter(part => {
      const yaw = part[8] ?? 0;
      const halfX = Math.abs(Math.cos(yaw)) * part[4] / 2 + Math.abs(Math.sin(yaw)) * part[6] / 2;
      const halfZ = Math.abs(Math.sin(yaw)) * part[4] / 2 + Math.abs(Math.cos(yaw)) * part[6] / 2;
      return Math.abs(part[1] - crossing.x) < halfX + 12 && Math.abs(part[3] - crossing.z) < halfZ + 12;
    });
    for (const side of [-1, 1]) for (const across of [7.75, 8.25, 8.75, 9.25, 9.75, 10.25]) {
      const point = (along: number) => crossing.axis === 'x'
        ? [crossing.x + side * across, crossing.z + along] as const
        : [crossing.x + along, crossing.z + side * across] as const;
      const height = (along: number) => highestSurface(nearby, ...point(along));
      const panelTop = railwayCrossingHeadTop(across, WORLD.roads.width) - RAIL_CROSSING_PANEL_HEAD_GAP;
      const location = `${crossing.id}, sidewalk ${side}, band ${across}`;
      for (let i = -49; i <= 49; i++) {
        const along = i * .12;
        // Small functional flangeways stay open beside each rail head.
        if (Math.abs(along) > 1.10 && Math.abs(along) < 1.44) continue;
        assert.ok(Number.isFinite(height(along)), `missing walking surface: ${location}, along ${along}`);
        assert.ok(height(along) <= SIDEWALK_TOP + .000001, `raised obstacle: ${location}`);
      }
      for (const direction of [-1, 1]) {
        const atPanel = height(direction * (RAIL_CROSSING_PANEL_HALF_WIDTH + .0001));
        const insidePanel = height(direction * (RAIL_CROSSING_PANEL_HALF_WIDTH - .0001));
        assert.ok(Math.abs(atPanel - insidePanel) < .0001, `ramp/panel step: ${location}`);
        assert.ok(Math.abs(atPanel - panelTop) < .0001, `ramp uses a different shoulder elevation: ${location}`);
        assert.ok(Math.abs(height(direction * 3.9999) - height(direction * 4.0001)) < .0001,
          `ramp/pavement step: ${location}`);
        const [x, z] = point(direction * 1.3);
        assert.equal(highestSurface(sidewalk, x, z), -Infinity, `pavement hides a rail head: ${location}`);
      }
    }
  }
});
