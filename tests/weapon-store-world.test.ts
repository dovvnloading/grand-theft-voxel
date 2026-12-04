import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { countySurface, openCountyWorld } from '../game/bellwether';
import { CITY_DISTRICTS, districtAt } from '../game/city-content';
import { clearFootSegment } from '../game/core/foot-navigation';
import { createGame } from '../game/core/simulation';
import { clearRouteSegment, NAVIGATION_CLEARANCE, routeDistance } from '../game/navigation';
import { streetCameraDepth } from '../game/render/camera';
import { countyBanks } from '../game/render/county-banks';
import { createWeaponStores } from '../game/render/weapon-stores';
import { findWeaponStoreRoute } from '../game/weapon-store-navigation';
import { WEAPON_STORES, weaponStoreLotAt } from '../game/weapon-stores';
import { WORLD } from '../game/world';
import { bellwetherShift } from './helpers/bellwether-shift';

const world = openCountyWorld(WORLD);

test('every advertised branch has a clear drive, parking bays and walkable counter aisle', () => {
  assert.equal(WEAPON_STORES.length, 9);
  assert.deepEqual(new Set(WEAPON_STORES.filter(s => !s.county).map(s => districtAt(s.position.x, s.position.z)?.id)),
    new Set(CITY_DISTRICTS.map(d => d.id)));
  for (const store of WEAPON_STORES) {
    assert.deepEqual(store.approachPath[0], store.approach, store.name);
    assert.deepEqual(store.approachPath.at(-1), store.position, store.name);
    const origin = store.county ? { x: 606, z: -320 } : WORLD.locations.yard;
    for (const driving of [false, true]) {
      const route = findWeaponStoreRoute(origin, store, world, driving);
      assert.ok(route.length >= 2, `${store.name}: connected to the city on ${driving ? 'wheels' : 'foot'}`);
      assert.deepEqual(route[0], origin); assert.deepEqual(route.at(-1), store.position);
      for (let index = 1; index < route.length; index++) {
        assert.ok(clearRouteSegment(route[index - 1], route[index], world, 2.5), `${store.name}: arrival route segment ${index}`);
      }
    }
    assert.ok(clearFootSegment(store.position, store.counter, world), `${store.name}: unobstructed doorway-to-counter aisle`);
    for (const side of [-1, 1]) {
      const bay = { x: store.footprint.x + side * 9, z: store.footprint.z + 15.7 };
      assert.ok(clearRouteSegment(bay, bay, world, 2.5), `${store.name}: parking bay ${side}`);
      assert.ok(clearFootSegment(bay, store.position, world), `${store.name}: walk from parked vehicle ${side}`);
    }
  }
});

test('store guidance routes nearby feet and vehicles around walls without sending forecourt arrivals back to the road', () => {
  for (const store of WEAPON_STORES) {
    const f = store.footprint, forecourt = { x: f.x, z: f.z + 18 };
    const positions = { entry: store.position, counter: store.counter, road: store.approach, forecourt,
      east: { x: f.x + 17, z: f.z }, west: { x: f.x - 17, z: f.z }, back: { x: f.x, z: f.z - 15 },
      rearEast: { x: f.x + 17, z: f.z - 15 }, rearWest: { x: f.x - 17, z: f.z - 15 } };
    for (const driving of [false, true]) {
      const radius = driving ? NAVIGATION_CLEARANCE : .58;
      for (const [name, origin] of Object.entries(positions)) {
        // Only physically valid starts are exercised: a car cannot be spawned
        // inside a neighboring building or in the narrow counter standing pad.
        if (!clearFootSegment(origin, origin, world, radius)) continue;
        const route = findWeaponStoreRoute(origin, store, world, driving);
        const label = `${store.name}: ${driving ? 'vehicle' : 'foot'} from ${name}`;
        assert.ok(route.length, label); assert.deepEqual(route[0], origin); assert.deepEqual(route.at(-1), store.position);
        for (let index = 1; index < route.length; index++) {
          assert.ok(clearFootSegment(route[index - 1], route[index], world, radius), `${label}, segment ${index}`);
        }
        if (name === 'entry' || name === 'forecourt' || name === 'counter') {
          assert.ok(routeDistance(route) <= Math.hypot(origin.x - store.position.x, origin.z - store.position.z) + .001,
            `${label}: an arrival on the clear aisle must not be sent back to the road`);
        }
      }
    }
  }
});

test('cross-branch guidance exits the source showroom before joining the road network', () => {
  for (const source of WEAPON_STORES) for (const destination of WEAPON_STORES) {
    if (source === destination) continue;
    const route = findWeaponStoreRoute(source.counter, destination, world);
    const label = `${source.name} to ${destination.name}`;
    assert.ok(route.length, label); assert.deepEqual(route[0], source.counter); assert.deepEqual(route.at(-1), destination.position);
    for (let index = 1; index < route.length; index++) {
      assert.ok(clearFootSegment(route[index - 1], route[index], world), `${label}: segment ${index} crosses a wall`);
    }
  }
});

test('rural paving excludes actual generated grass and stones from showrooms and access paths', () => {
  for (const store of WEAPON_STORES.filter(s => s.county)) {
    assert.equal(countySurface(store.counter), 'gravel', `${store.name}: interior ground reservation`);
    for (let index = 1; index < store.approachPath.length; index++) {
      const a = store.approachPath[index - 1], b = store.approachPath[index];
      for (let step = 0; step <= 10; step++) {
        const p = { x: a.x + (b.x - a.x) * step / 10, z: a.z + (b.z - a.z) * step / 10 };
        assert.notEqual(countySurface(p), 'field', `${store.name}: paved access step ${step}`);
      }
    }
  }
  const banks = countyBanks(), matrix = new THREE.Matrix4();
  try {
    banks.group.traverse(object => {
      if (!(object instanceof THREE.InstancedMesh)) return;
      for (let index = 0; index < object.count; index++) {
        object.getMatrixAt(index, matrix);
        const p = { x: matrix.elements[12], z: matrix.elements[14] };
        assert.equal(weaponStoreLotAt(p), false, `grass or stone enters a shop parcel at ${p.x},${p.z}`);
      }
    });
  } finally { banks.dispose(); }
});

test('the normal camera sees the entrance aisle after cutaway, with bounded visible geometry and complete disposal', t => {
  // Canvas supplies texture storage only. Geometry rays and resource counts
  // are real Three objects; this does not claim browser visual acceptance.
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const context = { fillRect() {}, strokeRect() {}, fillText() {}, createRadialGradient: () => ({ addColorStop() {} }) };
  Object.defineProperty(globalThis, 'document', { configurable: true,
    value: { createElement: () => ({ width: 0, height: 0, getContext: () => context }) } });
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document'); });
  const scene = new THREE.Scene(), shops = createWeaponStores(scene), state = bellwetherShift();
  const root = scene.getObjectByName('brass-and-iron')!;
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(), textures = new Set<THREE.Texture>();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material);
      if ('map' in material && material.map instanceof THREE.Texture) textures.add(material.map);
    }
  });
  for (const store of WEAPON_STORES) {
    for (const dx of [-3, 0, 3]) for (const dz of [5.5, 6.5, 7, 7.5, 8.5]) {
      const p = { x: store.footprint.x + dx, z: store.footprint.z + dz };
      Object.assign(state.player, p); shops.update(state, p, false); scene.updateMatrixWorld(true);
      const depth = streetCameraDepth(p, world, 150, 78), target = new THREE.Vector3(p.x, 1.4, p.z);
      const back = new THREE.Vector3(0, 150, depth), origin = target.clone().add(back);
      const ray = new THREE.Raycaster(origin, back.normalize().negate(), 0, origin.distanceTo(target) - .05);
      const hits = ray.intersectObject(root, true).filter(hit => {
        for (let node: THREE.Object3D | null = hit.object; node; node = node.parent) if (!node.visible) return false;
        return true;
      });
      assert.equal(hits.length, 0, `${store.name}: avatar hidden in entrance aisle ${dx},${dz}`);
    }
    let meshes = 0, triangles = 0;
    root.traverseVisible(object => {
      if (!(object instanceof THREE.Mesh)) return;
      meshes++; triangles += (object.geometry.index?.count ?? object.geometry.getAttribute('position').count) / 3;
    });
    assert.ok(meshes < 80, `${store.name}: ${meshes} store meshes in the active scene`);
    assert.ok(triangles < 100_000, `${store.name}: ${triangles} active store triangles`);
    Object.assign(state.player, store.approach); shops.update(state, store.approach, false);
    assert.equal(root.getObjectByName(`brass-and-iron:${store.id}`)!.getObjectByName('store-entrance-canopy')!.visible, true,
      `${store.name}: branding remains visible from the street`);
  }
  const locked = createGame(WORLD), rural = WEAPON_STORES.find(s => s.county)!;
  Object.assign(locked.player, rural.position); shops.update(locked, rural.position, false);
  assert.equal(root.getObjectByName(`brass-and-iron:${rural.id}`)!.visible, false, 'county showrooms obey the county pass');
  shops.update(state, state.player, true); assert.equal(root.visible, false, 'store meshes do not overlay the title scene');
  let geometryDisposals = 0, materialDisposals = 0, textureDisposals = 0;
  geometries.forEach(value => value.addEventListener('dispose', () => geometryDisposals++));
  materials.forEach(value => value.addEventListener('dispose', () => materialDisposals++));
  textures.forEach(value => value.addEventListener('dispose', () => textureDisposals++));
  shops.dispose();
  assert.equal(scene.getObjectByName('brass-and-iron'), undefined);
  assert.equal(geometryDisposals, geometries.size);
  assert.equal(materialDisposals, materials.size);
  assert.equal(textureDisposals, textures.size);
});
