import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD } from '../game/world';
import { clearRouteSegment } from '../game/navigation';
import { RAILWAYS, RAILWAY_TERMINALS, RAIL_GAUGE, RAIL_HEAD_TOP, RAIL_ROAD_HEAD_TOP, railwayCrossings } from '../game/rail-network';
import { buildRailway } from '../game/render/railway';
import type { CityBox } from '../game/render/district-architecture';

type Part = Parameters<CityBox>;
function contains(part: Part, x: number, z: number): boolean {
  const yaw = part[8] ?? 0, dx = x - part[1], dz = z - part[3];
  const localX = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const localZ = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  return Math.abs(localX) <= part[4] / 2 + 1e-5 && Math.abs(localZ) <= part[6] / 2 + 1e-5;
}
function extent(part: Part) {
  const yaw = part[8] ?? 0;
  return { x: part[1], z: part[3], halfX: (Math.abs(Math.cos(yaw)) * part[4] + Math.abs(Math.sin(yaw)) * part[6]) / 2,
    halfZ: (Math.abs(Math.sin(yaw)) * part[4] + Math.abs(Math.cos(yaw)) * part[6]) / 2 };
}

test('every siding reaches the common spine and the entire rail right of way is clear of occupied parcels', () => {
  const spine = RAILWAYS.find(path => path.id === 'east-spine')!;
  for (const siding of RAILWAYS.filter(path => path !== spine)) {
    const end = siding.points.at(-1)!;
    assert.ok(Math.abs(end.x - spine.points[0].x) < 1e-8, `${siding.id} joins the main track`);
    assert.ok(end.z > spine.points[0].z && end.z < spine.points[1].z, `${siding.id} joins inside the spine`);
  }
  for (const path of RAILWAYS) for (let i = 1; i < path.points.length; i++) {
    const a = path.points[i - 1], b = path.points[i], length = Math.hypot(b.x - a.x, b.z - a.z);
    assert.ok(length > .001, 'there are no degenerate pieces or disconnected decorative stubs');
    for (let n = 0; n <= Math.ceil(length * 2); n++) {
      const t = n / Math.ceil(length * 2), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      for (const obstacle of WORLD.obstacles) {
        if (obstacle.id.startsWith('railway-buffer-')) continue;
        const dx = Math.max(Math.abs(x - obstacle.x) - obstacle.width / 2, 0);
        const dz = Math.max(Math.abs(z - obstacle.z) - obstacle.depth / 2, 0);
        assert.ok(Math.hypot(dx, dz) >= 3 - 1e-6, `${path.id} must not run under ${obstacle.id} at ${x},${z}`);
      }
    }
  }
});

test('running rails remain visibly continuous through all seventeen street and sidewalk crossings', () => {
  const parts: Parameters<CityBox>[] = [];
  buildRailway((...part) => parts.push(part));
  const heads = parts.filter(part => part[0] === 0xa8b4ae);
  const crossings = railwayCrossings(WORLD.roads);
  assert.equal(crossings.length, 17);
  for (const crossing of crossings) {
    for (const side of [-1, 1]) {
      let previous = RAIL_HEAD_TOP;
      for (let along = -12; along <= 12; along += .125) {
        const x = crossing.x + (crossing.axis === 'x' ? along : side * RAIL_GAUGE / 2);
        const z = crossing.z + (crossing.axis === 'z' ? along : side * RAIL_GAUGE / 2);
        const covering = heads.filter(head => contains(head, x, z));
        assert.ok(covering.length, `${crossing.id}: both rails must continue across the carriageway and sidewalk`);
        const top = Math.max(...covering.map(head => head[2] + head[5] / 2));
        assert.ok(top >= RAIL_ROAD_HEAD_TOP - 1e-6 && top <= RAIL_HEAD_TOP + 1e-6);
        assert.ok(Math.abs(top - previous) <= .010001, `${crossing.id}: no rail-height step exceeds one centimetre`);
        if (Math.abs(along) < WORLD.roads.width / 2 - .001) {
          assert.ok(Math.abs(top - .080) < 1e-6, `${crossing.id}: road rails stay at the wheels, not yard-deck height`);
        }
        previous = top;
      }
    }
    const alongRoad = (offset: number) => ({ x: crossing.x + (crossing.axis === 'z' ? offset : 0),
      z: crossing.z + (crossing.axis === 'x' ? offset : 0) });
    assert.ok(clearRouteSegment(alongRoad(-8), alongRoad(8), WORLD, 3), `${crossing.id}: crossing stays drivable`);
  }
  for (const part of parts) {
    assert.ok(part.slice(1, 7).every(Number.isFinite));
    assert.ok(part[4] > 0 && part[5] > 0 && part[6] > 0);
    if (part[2] + part[5] / 2 <= .3) continue;
    // Crossing furniture and track-end beams must never stand in a traffic lane.
    const yaw = part[8] ?? 0;
    const halfX = (Math.abs(Math.cos(yaw)) * part[4] + Math.abs(Math.sin(yaw)) * part[6]) / 2;
    const halfZ = (Math.abs(Math.sin(yaw)) * part[4] + Math.abs(Math.cos(yaw)) * part[6]) / 2;
    assert.ok(WORLD.roads.vertical.every(x => Math.abs(x - part[1]) - halfX >= WORLD.roads.width / 2), 'upright rail detail clears vertical lanes');
    assert.ok(WORLD.roads.horizontal.every(z => Math.abs(z - part[3]) - halfZ >= WORLD.roads.width / 2), 'upright rail detail clears horizontal lanes');
  }
  for (const terminal of RAILWAY_TERMINALS) {
    const collider = WORLD.obstacles.find(obstacle => obstacle.id === terminal.id);
    assert.ok(collider && collider.height >= 1, 'visible buffer stops have physical collision');
    const reflectors = parts.filter(part => (part[0] === 0xd6c2a0 || part[0] === 0xb96c51)
      && Math.hypot(part[1] - terminal.x, part[3] - terminal.z) < 2);
    assert.equal(reflectors.length, 2, `${terminal.id}: two visible reflective panels`);
    for (const reflector of reflectors) {
      const towardTrack = terminal.axis === 'x' ? reflector[1] - terminal.x : reflector[3] - terminal.z;
      assert.ok(towardTrack * terminal.inward > .18, `${terminal.id}: reflector faces approaching rail traffic`);
    }
  }
});

test('emitted outer rails and ballast cover every curved turnout joint', () => {
  const parts: Part[] = [];
  buildRailway((...part) => parts.push(part));
  const heads = parts.filter(part => part[0] === 0xa8b4ae);
  const ballast = parts.filter(part => part[0] === 0x6b6a5d);
  let surveyed = 0;
  for (const path of RAILWAYS.filter(path => path.id !== 'east-spine')) {
    for (let i = 1; i < path.points.length - 1; i++) {
      const before = path.points[i - 1], joint = path.points[i], after = path.points[i + 1];
      const incoming = Math.hypot(joint.x - before.x, joint.z - before.z);
      const outgoing = Math.hypot(after.x - joint.x, after.z - joint.z);
      const nx = -(joint.z - before.z) / incoming - (after.z - joint.z) / outgoing;
      const nz = (joint.x - before.x) / incoming + (after.x - joint.x) / outgoing;
      const normalLength = Math.hypot(nx, nz);
      for (const side of [-1, 1]) {
        const x = joint.x + nx / normalLength * side * RAIL_GAUGE / 2;
        const z = joint.z + nz / normalLength * side * RAIL_GAUGE / 2;
        assert.ok(heads.some(part => contains(part, x, z)), `${path.id} joint ${i}: emitted running edge cannot have an outer-curve gap`);
        const bx = joint.x + nx / normalLength * side * 2.70;
        const bz = joint.z + nz / normalLength * side * 2.70;
        assert.ok(ballast.some(part => contains(part, bx, bz)), `${path.id} joint ${i}: outer ballast shoulder remains joined`);
        surveyed++;
      }
    }
    const end = path.points.at(-1)!;
    for (const side of [-1, 1]) assert.ok(heads.some(part => contains(part, end.x + side * RAIL_GAUGE / 2, end.z)),
      `${path.id}: both running edges join the spine`);
  }
  assert.equal(surveyed, 144, 'both running edges are inspected at all 72 turnout joints');
});

test('crossing panels sit at asphalt height and approach markings and signals avoid zebra landings', () => {
  const parts: Part[] = [];
  buildRailway((...part) => parts.push(part));
  const panels = parts.filter(part => part[0] === 0x586165 || part[0] === 0x657071);
  for (const crossing of railwayCrossings(WORLD.roads)) {
    for (let along = -6.75; along <= 6.75; along += .5) for (const across of [-2.04, 0, 2.04]) {
      const x = crossing.x + (crossing.axis === 'x' ? along : across);
      const z = crossing.z + (crossing.axis === 'z' ? along : across);
      const covering = panels.filter(part => contains(part, x, z));
      assert.ok(covering.length, `${crossing.id}: flush panels span both traffic lanes`);
      assert.ok(covering.every(part => Math.abs(part[2] + part[5] / 2 - .068) < 1e-6),
        `${crossing.id}: panels must not clip the car's lower wheels`);
    }
  }
  const markings = parts.filter(part => part[0] === 0xc1baa0).map(extent);
  const bases = parts.filter(part => part[0] === 0x6f7973).map(extent);
  const overlaps = (a: ReturnType<typeof extent>, x: number, z: number, width: number, depth: number) =>
    Math.abs(a.x - x) < a.halfX + width / 2 && Math.abs(a.z - z) < a.halfZ + depth / 2;
  for (const x of WORLD.roads.vertical) for (const z of WORLD.roads.horizontal) for (const side of [-1, 1]) {
    for (const paint of markings) {
      assert.ok(!overlaps(paint, x, z + side * 10.2, 12, 3.6), 'rail stop lines must not cross a north/south zebra');
      assert.ok(!overlaps(paint, x + side * 10.2, z, 3.6, 12), 'rail stop lines must not cross an east/west zebra');
    }
    for (const end of [-1, 1]) for (const base of bases) {
      assert.ok(!overlaps(base, x + end * 8.7, z + side * 10.2, 2.35, 3.6), 'crossbuck bases clear zebra landings');
      assert.ok(!overlaps(base, x + side * 10.2, z + end * 8.7, 3.6, 2.35), 'crossbuck bases clear zebra landings');
    }
  }
});
