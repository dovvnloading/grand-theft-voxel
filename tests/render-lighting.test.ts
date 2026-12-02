import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { bakeDistrictIrradiance } from '../game/render/district-irradiance';
import { frameCamera } from '../game/render/camera';
import { frameSun } from '../game/render/city-lighting';
import { cityUniforms, type RoofProfile } from '../game/render/city-surfaces';

test('sky visibility recovers above an alley and an intervening wall screens a colored lamp', () => {
  const field = bakeDistrictIrradiance({ minX: -32, minZ: -32, maxX: 32, maxZ: 32 }, [
    { id: 'wall', x: 0, z: 0, width: 4, depth: 28, height: 16 },
    { id: 'other-side', x: 10, z: 0, width: 4, depth: 28, height: 16 },
  ], [{ x: -6, z: 0, height: 4.5, color: 0xff4422, size: 28, strength: .36 }]);
  const image = field.texture.image, rows = image.height / 5;
  const sample = (x: number, z: number, level: number, channel: number) => {
    const col = Math.floor((x - field.bounds.x) * image.width / field.bounds.z);
    const row = Math.floor((z - field.bounds.y) * rows / field.bounds.w);
    return image.data[4 * ((level * rows + row) * image.width + col) + channel];
  };
  assert.ok(sample(5, 0, 0, 3) + 55 < sample(5, 0, 4, 3));
  assert.ok(sample(-24, -24, 0, 3) > 245);
  assert.ok(sample(-17, 0, 1, 0) > sample(5, 0, 1, 0) * 2.5);
  assert.ok(sample(-7, 0, 1, 0) > sample(-7, 0, 1, 2) * 4);
  field.texture.dispose();
});

test('the sky bake follows a rotated sawtooth and the missing corners of an octagonal roof', () => {
  const bounds = { minX: -33, minZ: -33, maxX: 33, maxZ: 33 };
  function sky(rotation: number, profile: RoofProfile | undefined, x: number, z: number) {
    const field = bakeDistrictIrradiance(bounds, [{ x: 0, z: 0, width: 20, depth: 20, base: 2, height: 20, rotation, profile }], []);
    const image = field.texture.image, rows = image.height / 5;
    const col = Math.floor((x - field.bounds.x) * image.width / field.bounds.z);
    const row = Math.floor((z - field.bounds.y) * rows / field.bounds.w);
    const visibility = image.data[4 * ((rows + row) * image.width + col) + 3];
    field.texture.dispose();
    return visibility;
  }
  const shed: RoofProfile = [0, 1, .5, 0];
  assert.ok(sky(0, shed, -13, 0) > sky(Math.PI, shed, -13, 0) + 45);
  assert.ok(sky(Math.PI, shed, 13, 0) > sky(0, shed, 13, 0) + 45);
  assert.ok(sky(0, [.2, 1, 0, 0, 'front'], 12, 8) > sky(0, undefined, 12, 8) + 20);
});

test('directional shadows stay on the same texels during a fractional pan and enclose ultrawide corners', () => {
  const light = new THREE.DirectionalLight(), camera = new THREE.OrthographicCamera(), uniforms = cityUniforms();
  const focus = new THREE.Vector3(), direction = uniforms.uKeyDirection.value;
  light.shadow.mapSize.set(3072, 3072);
  frameCamera(camera, focus, 3440, 1440, 92, 150, 78); frameSun(light, camera, focus, uniforms);
  const original = light.target.position.clone(), texel = (light.shadow.camera.right * 2) / light.shadow.mapSize.x;
  const transverse = new THREE.Vector3(direction.z, 0, -direction.x).normalize();
  const delta = transverse.clone().multiplyScalar(texel * .18);
  frameSun(light, camera, focus.clone().add(delta), uniforms);
  assert.ok(original.distanceTo(light.target.position) < 1e-9);
  frameSun(light, camera, focus.clone().addScaledVector(transverse, texel), uniforms);
  assert.ok(Math.abs(original.distanceTo(light.target.position) - texel) < 1e-9);
  frameCamera(camera, focus, 5120, 1440, 180, 150, 78); frameSun(light, camera, focus, uniforms);
  light.updateMatrixWorld(); light.target.updateMatrixWorld(); light.shadow.updateMatrices(light);
  const halfZ = camera.top / camera.matrixWorld.elements[9];
  for (const x of [-camera.right, camera.right]) for (const z of [-halfZ, halfZ]) for (const y of [0, 32]) {
    const uv = new THREE.Vector3(x, y, z).applyMatrix4(light.shadow.matrix);
    assert.ok(uv.x > 0 && uv.x < 1 && uv.y > 0 && uv.y < 1 && uv.z > 0 && uv.z < 1);
  }
});
