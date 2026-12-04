import * as THREE from 'three';
import { worldCollisionIndex } from '../navigation';
import type { Vec2, WorldDefinition } from '../core/types';

const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const ray = new THREE.Raycaster();
const corner = new THREE.Vector2();
const intersection = new THREE.Vector3();

/** A north-up view can show the façades until a south-side roof would hide the player. */
export function streetCameraDepth(p: Vec2, world: WorldDefinition, elevation: number, preferred: number): number {
  let depth = preferred;
  for (const box of worldCollisionIndex(world).query(p.x - 1.2, p.z, p.x + 1.2, p.z + 32)) {
    const gap = box.z - box.depth / 2 - p.z;
    if (gap < 0 || box.height < 2.4) continue;
    depth = Math.min(depth, elevation * Math.max(.15, gap - .9) / (box.height + 2.8));
  }
  return depth;
}

/** Commit a complete camera frame before simulation can ask where the player can see. */
export function frameCamera(camera: THREE.OrthographicCamera, focus: THREE.Vector3, width: number, height: number, viewHeight: number, elevation: number, depth: number, shakeX = 0): void {
  const aspect = Math.max(1, width) / Math.max(1, height);
  camera.position.set(focus.x + shakeX, focus.y + elevation, focus.z + depth);
  camera.lookAt(focus);
  camera.left = -viewHeight * aspect / 2; camera.right = viewHeight * aspect / 2;
  camera.top = viewHeight / 2; camera.bottom = -viewHeight / 2;
  camera.near = .5; camera.far = 600;
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
}

export function groundViewBounds(camera: THREE.OrthographicCamera): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  camera.updateMatrixWorld();
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    corner.set(x, y); ray.setFromCamera(corner, camera);
    if (!ray.ray.intersectPlane(ground, intersection)) return { minX: -1e6, maxX: 1e6, minZ: -1e6, maxZ: 1e6 };
    bounds.minX = Math.min(bounds.minX, intersection.x); bounds.maxX = Math.max(bounds.maxX, intersection.x);
    bounds.minZ = Math.min(bounds.minZ, intersection.z); bounds.maxZ = Math.max(bounds.maxZ, intersection.z);
  }
  return bounds;
}
