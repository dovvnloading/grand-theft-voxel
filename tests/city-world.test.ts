import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WORLD, CITY_BLOCKS } from '../game/world';
import { CITY_BOUNDS, CITY_DISTRICTS, CITY_LANDMARKS, districtAt } from '../game/city-content';
import { clearRouteSegment, streetRoute } from '../game/navigation';
import { createCity } from '../game/render/city';
import { frameCamera } from '../game/render/camera';
import { drivewayAt } from '../game/street-plan';
import { railwayAt } from '../game/rail-network';

test('six districts cover the expanded city and landmarks belong to their advertised districts', () => {
  assert.equal(CITY_DISTRICTS.length, 6);
  assert.equal(new Set(CITY_DISTRICTS.map(d => d.id)).size, 6);
  for (let x = CITY_BOUNDS.minX; x <= CITY_BOUNDS.maxX; x += 19) {
    for (let z = CITY_BOUNDS.minZ; z <= CITY_BOUNDS.maxZ; z += 19) assert.ok(districtAt(x, z), `${x},${z} has a district`);
  }
  assert.ok(districtAt(CITY_BOUNDS.maxX, CITY_BOUNDS.maxZ));
  assert.equal(districtAt(CITY_BOUNDS.minX - 1, 0), undefined);
  assert.equal(new Set(CITY_LANDMARKS.map(site => site.id)).size, CITY_LANDMARKS.length);
  for (const site of CITY_LANDMARKS) assert.equal(districtAt(site.position.x, site.position.z)?.id, site.districtId, site.name);
  assert.ok(CITY_BLOCKS.length >= 130, 'the new world includes complete districts instead of an empty perimeter');
});

test('new landmarks have vehicle-sized forecourts and clear links to the existing campaign', () => {
  for (const site of CITY_LANDMARKS) {
    assert.ok(clearRouteSegment(site.position, site.position, WORLD, 4), `${site.name}: a four-metre interaction pad`);
    if (site.site !== 'existing') {
      const street = { x: site.block.x, z: site.block.z + 40 };
      assert.ok(WORLD.roads.horizontal.includes(street.z));
      assert.ok(clearRouteSegment(site.position, street, WORLD, 4), `${site.name}: its forecourt opens onto the street`);
    }
    const route = streetRoute(WORLD.locations.yard, site.position);
    assert.ok(route.length >= 2 || site.id === 'rook-venn', `${site.name}: reachable from Rook & Venn`);
    for (let i = 1; i < route.length; i++) assert.ok(clearRouteSegment(route[i - 1], route[i], WORLD), site.name);
  }
});

test('expansion preserves the original encounter rectangle and full two-way carriageways', () => {
  for (const box of WORLD.obstacles.filter(item => item.id.startsWith('city-'))) {
    const entersOriginal = box.x + box.width / 2 > -132 && box.x - box.width / 2 < 292
      && box.z + box.depth / 2 > -132 && box.z - box.depth / 2 < 112;
    assert.equal(entersOriginal, false, `${box.id}: old saves and encounter routes remain untouched`);
    for (const x of WORLD.roads.vertical) assert.ok(Math.abs(box.x - x) - box.width / 2 >= WORLD.roads.width / 2 + 2, `${box.id}: vertical street and sidewalk clearance`);
    for (const z of WORLD.roads.horizontal) assert.ok(Math.abs(box.z - z) - box.depth / 2 >= WORLD.roads.width / 2 + 2, `${box.id}: horizontal street and sidewalk clearance`);
  }
  assert.ok(Object.isFrozen(WORLD) && Object.isFrozen(WORLD.bounds) && Object.isFrozen(WORLD.obstacles));
  assert.ok(WORLD.obstacles.every(Object.isFrozen), 'authored colliders can be safely spatially cached');
});

test('dense city geometry stays spatially cullable with a bounded material and texture budget', t => {
  // This verifies GPU resource layout, not browser rendering or sign artwork.
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const context = {
    beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, stroke() {}, bezierCurveTo() {}, arc() {}, ellipse() {}, fill() {}, rotate() {},
    fillRect() {}, strokeRect() {}, save() {}, restore() {}, translate() {}, scale() {}, fillText() {},
    measureText: (value: string) => ({ width: value.length * 50 }),
    createRadialGradient: () => ({ addColorStop() {} }),
  };
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => context }) } });
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document'); });
  const scene = new THREE.Scene(), city = createCity(scene);
  const root = scene.getObjectByName('vesper-bay')!;
  const stats = root.userData.cityStats;
  assert.equal(stats.sharedBoxMaterials, 4);
  assert.ok(stats.signTextures <= 96, `authored signs use ${stats.signTextures} textures`);
  assert.ok(stats.geometryBatches <= 240, `the whole city uses ${stats.geometryBatches} geometry batches`);
  assert.ok(stats.boxInstances > 35_000, 'density is real geometry rather than a larger empty floor');
  const shadowMaterials = new Set<THREE.Material>();
  const streetPartMatrix = new THREE.Matrix4(), streetPartColor = new THREE.Color();
  let checkedStreetFurniture = 0;
  let pitched = 0, clipped = 0;
  for (const object of root.children) {
    if (!(object instanceof THREE.InstancedMesh) || !object.name.startsWith('city-chunk:')) continue;
    const profile = object.geometry.getAttribute('cityProfile'), plan = object.geometry.getAttribute('cityPlan');
    assert.equal(profile.count, object.count);
    assert.equal(profile.normalized, true);
    for (let i = 0; i < object.count; i++) {
      object.getMatrixAt(i, streetPartMatrix);
      const e = streetPartMatrix.elements;
      const lampBase = Math.abs(e[0] - .9) < .0001 && Math.abs(e[5] - .6) < .0001 && Math.abs(e[10] - .9) < .0001;
      const bollard = Math.abs(e[0] - .4) < .0001 && Math.abs(e[5] - 1.1) < .0001 && Math.abs(e[10] - .4) < .0001;
      const bin = Math.abs(e[0] - .7) < .0001 && Math.abs(e[5] - 1.4) < .0001 && Math.abs(e[10] - .7) < .0001;
      if (lampBase || bollard || bin) {
        object.getColorAt(i, streetPartColor);
        const color = streetPartColor.getHex();
        if (color === 0x283c3c || color === 0xac8255 || color === 0x5c756a) {
          const margin = lampBase ? .45 : bin ? .35 : .2;
          assert.ok(!drivewayAt(e[12], e[14], margin) && !railwayAt(e[12], e[14], margin),
            `street furniture obstructs an open approach at ${e[12]},${e[14]}`);
          checkedStreetFurniture++;
        }
      }
      if (profile.getX(i) === 1 && profile.getY(i) === 1) continue;
      if (plan.getX(i) !== 0) clipped++;
      else pitched++;
      if (object.castShadow) {
        assert.ok(object.customDepthMaterial instanceof THREE.MeshDepthMaterial, object.name);
        shadowMaterials.add(object.customDepthMaterial);
      }
    }
  }
  assert.ok(checkedStreetFurniture > 400, 'the production city checks actual lamp bases, bins and bollards');
  assert.ok(pitched > 400 && clipped > 150, 'ordinary city blocks reach the GPU with real roof and plan profiles');
  assert.equal(shadowMaterials.size, 1, 'a shared depth shader casts all roof profiles into sun and streetlamp maps');
  const camera = new THREE.OrthographicCamera(), frustum = new THREE.Frustum(), matrix = new THREE.Matrix4();
  for (const site of CITY_LANDMARKS.filter(item => item.site !== 'existing')) {
    frameCamera(camera, new THREE.Vector3(site.position.x, 0, site.position.z), 1280, 720, 120, 150, 33);
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const visible = root.children.filter(object => object instanceof THREE.InstancedMesh && object.name.startsWith('city-chunk:') && frustum.intersectsObject(object));
    assert.ok(visible.length <= 64, `${site.name}: ${visible.length} nearby city batches`);
    assert.ok(visible.length < stats.geometryBatches / 2, `${site.name}: distant districts are culled`);
  }
  city.update(1 / 60, 1, false);
  city.dispose();
  assert.equal(scene.getObjectByName('vesper-bay'), undefined);
});
