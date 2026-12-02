import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { frameCamera, groundViewBounds, streetCameraDepth } from '../game/render/camera';
import { WORLD } from '../game/world';

test('camera snaps expose the gameplay footprint before the first render', () => {
  const camera = new THREE.OrthographicCamera();
  frameCamera(camera, new THREE.Vector3(11, 0, 5), 1280, 720, 180, 145, 82);
  const title = groundViewBounds(camera);
  const focus = new THREE.Vector3(47, 0, -47);
  frameCamera(camera, focus, 1280, 720, 96, 150, 33);
  const gameplay = groundViewBounds(camera);
  assert.ok(Math.abs((gameplay.minX + gameplay.maxX) / 2 - focus.x) < 1e-6);
  assert.ok(Math.abs((gameplay.minZ + gameplay.maxZ) / 2 - focus.z) < 1e-6);
  assert.ok(gameplay.maxX - gameplay.minX < title.maxX - title.minX);
  const projectedFocus = focus.clone().project(camera);
  assert.ok(Math.abs(projectedFocus.x) < 1e-6 && Math.abs(projectedFocus.y) < 1e-6, 'projection matrices must be current without invoking WebGLRenderer');
  for (const x of [gameplay.minX, gameplay.maxX]) for (const z of [gameplay.minZ, gameplay.maxZ]) {
    const projected = new THREE.Vector3(x, 0, z).project(camera);
    assert.ok(Math.abs(Math.abs(projected.x) - 1) < 1e-6 && Math.abs(Math.abs(projected.y) - 1) < 1e-6, 'spawn exclusions must cover the entire tilted ground viewport');
  }
});

test('camera resize updates narrow and wide viewport exclusions and survives collapsed containers', () => {
  const camera = new THREE.OrthographicCamera();
  for (const [width, height] of [[3440, 1440], [390, 844], [0, 0]]) {
    frameCamera(camera, new THREE.Vector3(-80, 0, 92), width, height, 94, 150, 33);
    const bounds = groundViewBounds(camera);
    assert.ok(Object.values(bounds).every(Number.isFinite));
    assert.ok(Math.abs(bounds.maxX - bounds.minX - 94 * Math.max(width, 1) / Math.max(height, 1)) < 1e-6);
    assert.ok(bounds.minX < -80 && bounds.maxX > -80 && bounds.minZ < 92 && bounds.maxZ > 92);
  }
});

test('street view steepens behind a tall south façade and opens back up on a clear road', () => {
  const wall = { id: 'tower', x: 0, z: 13, width: 20, depth: 20, height: 25 };
  const world = { ...WORLD, obstacles: [wall] };
  const near = streetCameraDepth({ x: 0, z: 0 }, world, 150, 78);
  assert.ok(near > 0 && near < 20);
  assert.equal(streetCameraDepth({ x: 18, z: 0 }, world, 150, 78), 78);
  assert.equal(streetCameraDepth({ x: 0, z: 30 }, world, 150, 78), 78);
});
