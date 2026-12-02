import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD } from '../game/world';
import { districtAt } from '../game/city-content';
import { railwayAt } from '../game/rail-network';
import { drivewayAt } from '../game/street-plan';
import type { CityBox } from '../game/render/district-architecture';
import { buildStreetDetails, streetDetailPlan } from '../game/render/street-details';

test('street utility castings remain flush, entirely in asphalt and clear of pedestrian crossings', () => {
  const parts: Parameters<CityBox>[] = [];
  buildStreetDetails((...part) => parts.push(part), () => {});
  const flat = parts.filter(([, , y, , , h]) => y + h / 2 < .2);
  assert.ok(flat.length > 2000, 'audit the actual instanced detail geometry throughout the city');
  for (const [, x, y, z, w, h, d] of flat) {
    assert.ok([x, y, z, w, h, d].every(Number.isFinite));
    assert.ok(w > 0 && h > 0 && d > 0);
    assert.ok(y + h / 2 <= .09, 'ground metal cannot become a raised road obstacle');
    const inRoad = WORLD.roads.vertical.some(road => Math.abs(x - road) + w / 2 < WORLD.roads.width / 2)
      || WORLD.roads.horizontal.some(road => Math.abs(z - road) + d / 2 < WORLD.roads.width / 2);
    assert.ok(inRoad, `detail at ${x},${z} protrudes into the curb or walking strip`);
  }
  for (const drain of streetDetailPlan().drains) {
    const crossStreets = drain.sideways ? WORLD.roads.vertical : WORLD.roads.horizontal;
    const along = drain.sideways ? drain.x : drain.z;
    assert.ok(crossStreets.every(street => Math.abs(street - along) > 16), 'grates sit beyond all zebra crossings and stop lines');
  }
});

test('district blades share existing lamp locations and their lettered faces sit just outside supporting enamel', () => {
  const plan = streetDetailPlan();
  for (const blade of plan.blades) {
    assert.equal(districtAt(blade.x, blade.z)?.id, blade.district);
    const isOriginalLamp = [-111, -53, -18, 22, 57, 101].includes(blade.z)
      && WORLD.roads.vertical.some(road => Math.abs(road + 8.5 - blade.x) < .0001);
    const isExpansionLamp = Number.isInteger((blade.z + 697) / 80)
      && WORLD.roads.vertical.some(road => Math.abs(road + 8.6 - blade.x) < .0001);
    assert.ok(isOriginalLamp || isExpansionLamp, 'a district nameplate must have an existing physical support');
  }
  const parts: Parameters<CityBox>[] = [];
  buildStreetDetails((...part) => parts.push(part), (_text, x, y, z, width, height, _fg, _bg, flat) => {
    assert.equal(flat, false, 'signs are physical enamel blades rather than floating ground labels');
    const supportingFace = parts.some(([, px, py, pz, w, h, d]) => Math.abs(px - x) < .001
      && w > width && h > height && Math.abs(py - y) < .04 && z > pz + d / 2 && z < pz + d / 2 + .03);
    assert.ok(supportingFace, 'lettering stays in front of, and within, its sign plate');
  });
  assert.ok(parts.filter(([, , y, , , h]) => y > .2).every(([, , y, , , h]) => y - h / 2 > 3.4),
    'signage adds no extra ground footprints or walking obstructions');
});

test('street utilities leave railway crossings and driveway cuts unobstructed', () => {
  const parts: Parameters<CityBox>[] = [];
  const excluded = (x: number, z: number, margin: number) => railwayAt(x, z, margin) || drivewayAt(x, z, margin);
  buildStreetDetails((...part) => parts.push(part), () => {}, excluded);
  for (const [, x, y, z, w, h, d] of parts) {
    if (y + h / 2 > .2) continue;
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 0, 1]) {
      assert.ok(!excluded(x + sx * w / 2, z + sz * d / 2, 0), `utility detail overlaps a crossing or entrance at ${x},${z}`);
    }
  }
});
