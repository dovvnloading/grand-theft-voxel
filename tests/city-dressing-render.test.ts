import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CITY_DRESSING } from '../game/world';
import { STREET_DETAIL_DIMENSIONS, type StreetDetail, type StreetDetailKind } from '../game/city-dressing';
import { dressCityStreets } from '../game/render/city-dressing';
import type { CityBox } from '../game/render/district-architecture';

function mockCanvas(t: { after: (callback: () => void) => void }): void {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const context = {
    beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, stroke() {}, arc() {}, ellipse() {}, fill() {},
    rotate() {}, fillRect() {}, strokeRect() {}, save() {}, restore() {}, translate() {}, fillText() {},
  };
  Object.defineProperty(globalThis, 'document', { configurable: true,
    value: { createElement: () => ({ width: 0, height: 0, getContext: () => context }) } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else Reflect.deleteProperty(globalThis, 'document');
  });
}

function dispose(root: THREE.Group, texture: THREE.Texture): void {
  const materials = new Set<THREE.Material>();
  for (const child of root.children) if (child instanceof THREE.InstancedMesh) {
    child.geometry.dispose(); child.dispose();
    (Array.isArray(child.material) ? child.material : [child.material]).forEach(material => materials.add(material));
  }
  materials.forEach(material => material.dispose()); texture.dispose();
}

test('rendered furniture fits its gameplay footprint and only overhead parasols project beyond it', t => {
  mockCanvas(t);
  for (const kind of Object.keys(STREET_DETAIL_DIMENSIONS) as StreetDetailKind[]) {
    for (const yaw of [0, Math.PI / 2]) for (const seed of [0, 1, 7, 31]) {
      const [w, d, height] = STREET_DETAIL_DIMENSIONS[kind];
      // Outside the city so the unrelated flush ground inlays and hero posters
      // emitted by the same function cannot be mistaken for this specimen.
      const detail: StreetDetail = { id: 'specimen', kind: 'street-detail', detailKind: kind,
        x: 10_000, z: 10_000, width: yaw ? d : w, depth: yaw ? w : d, height,
        yaw, seed, districtId: 'low-ward', blockId: 'specimen' };
      const boxes: Parameters<CityBox>[] = [], root = new THREE.Group();
      const texture = dressCityStreets(root, (...part) => boxes.push(part), [detail]);
      let solids = 0, overhead = 0;
      for (const [, x, y, z, width, tall, depth, , angle = 0] of boxes) {
        if (Math.abs(x - detail.x) > 10 || Math.abs(z - detail.z) > 10) continue;
        assert.ok([x, y, z, width, tall, depth, angle].every(Number.isFinite), kind);
        assert.ok(width > 0 && tall > 0 && depth > 0, kind);
        if (y + tall / 2 <= .2) continue; // Flush receipts do not impede movement.
        const halfX = Math.abs(Math.cos(angle)) * width / 2 + Math.abs(Math.sin(angle)) * depth / 2;
        const halfZ = Math.abs(Math.sin(angle)) * width / 2 + Math.abs(Math.cos(angle)) * depth / 2;
        // One-centimetre trim is included in the tolerance, rather than turning
        // a thin noticeboard lamp lip into a wide invisible pedestrian wall.
        const contained = Math.abs(x - detail.x) + halfX <= detail.width / 2 + .015
          && Math.abs(z - detail.z) + halfZ <= detail.depth / 2 + .015;
        if (!contained) {
          assert.equal(kind, 'parasol-table', kind + ' projects outside its collider');
          assert.ok(y - tall / 2 >= 2.2, 'parasol overhang stays above heads');
          overhead++;
        } else solids++;
      }
      assert.ok(solids >= 8, kind + ' has a complete furniture model');
      assert.equal(overhead > 0, kind === 'parasol-table');
      dispose(root, texture);
    }
  }
});

test('all original street posters share one atlas and material in cullable spatial batches', t => {
  mockCanvas(t);
  const root = new THREE.Group(), texture = dressCityStreets(root, () => {}, CITY_DRESSING);
  assert.equal(texture.image.width, 1024); assert.equal(texture.image.height, 1024);
  const materials = new Set<THREE.Material>(), tiles = new Set<string>();
  let instances = 0;
  assert.ok(root.children.length > 1 && root.children.length <= 48, 'bounded spatial poster chunks');
  for (const child of root.children) {
    assert.ok(child instanceof THREE.InstancedMesh);
    assert.ok(child.name.startsWith('street-print:'));
    assert.equal(child.frustumCulled, true);
    assert.ok(child.geometry.boundingSphere && Number.isFinite(child.geometry.boundingSphere.radius));
    assert.equal((child.material as THREE.MeshStandardMaterial).map, texture);
    materials.add(child.material as THREE.Material);
    const cells = child.geometry.getAttribute('printCell');
    assert.equal(cells.count, child.count);
    for (let i = 0; i < cells.count; i++) {
      const x = cells.getX(i), y = cells.getY(i);
      assert.ok(Number.isInteger(x) && x >= 0 && x < 4 && (y === 0 || y === 1));
      tiles.add(x + ':' + y);
    }
    instances += child.count;
  }
  assert.equal(materials.size, 1);
  assert.ok(tiles.size >= 6, 'district notices use a varied selection of original designs');
  assert.ok(instances > 0 && instances <= 150, 'a practical atlas replaces per-notice textures');
  dispose(root, texture);
});
