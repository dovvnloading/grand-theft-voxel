import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createVehicleMesh, createCharacterMesh, disposeModel, poseCharacter, poseVehicle } from '../game/render/models';

test('evicting actors releases owned GPU resources without invalidating surviving actors', () => {
  const actors = [createVehicleMesh('sedan'), createVehicleMesh('sedan'), createVehicleMesh('patrol'), createCharacterMesh()];
  const resources = actors.map(actor => {
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    actor.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      geometries.add(object.geometry);
      (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => materials.add(material));
      if (object instanceof THREE.SkinnedMesh) {
        object.skeleton.computeBoneTexture();
        if (object.skeleton.boneTexture) textures.add(object.skeleton.boneTexture);
      }
    });
    return [...geometries, ...materials, ...textures];
  });
  for (let i = 0; i < resources.length; i++) for (let j = i + 1; j < resources.length; j++) assert.ok(resources[i].every(resource => !resources[j].includes(resource)), 'actors must not share disposable resources');
  let removed = 0, surviving = 0;
  resources[0].forEach(resource => resource.addEventListener('dispose', () => removed++));
  resources.slice(1).flat().forEach(resource => resource.addEventListener('dispose', () => surviving++));
  disposeModel(actors[0]); disposeModel(actors[0]);
  assert.equal(removed, resources[0].length); assert.equal(surviving, 0);
  assert.equal(actors[0].children.length, 0);
  actors.slice(1).forEach(disposeModel);
});

function body(model: THREE.Group): THREE.SkinnedMesh {
  const mesh = model.getObjectByName('voxel-body');
  assert.ok(mesh instanceof THREE.SkinnedMesh);
  return mesh;
}

function posedVertex(mesh: THREE.SkinnedMesh, index: number): THREE.Vector3 {
  mesh.updateMatrixWorld(true);
  return mesh.applyBoneTransform(index, new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position, index));
}

test('the walking rig preserves the bind silhouette, moves real limbs, and remains one mesh', () => {
  const model = createCharacterMesh(); const mesh = body(model);
  let meshCount = 0; model.traverse(object => { if (object instanceof THREE.Mesh) meshCount++; });
  assert.equal(meshCount, 1, 'the gait must not add a draw call for each limb');
  const joints = mesh.geometry.attributes.skinIndex;
  const positions = mesh.geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    assert.ok(posedVertex(mesh, i).distanceTo(new THREE.Vector3().fromBufferAttribute(positions, i)) < 1e-6, 'binding must preserve authored scale and position');
  }
  const legIndex = Array.from({ length: joints.count }, (_, index) => index)
    .filter(index => joints.getX(index) === 2).sort((a, b) => positions.getY(a) - positions.getY(b))[0];
  const resting = posedVertex(mesh, legIndex);
  poseCharacter(model, Math.PI / 2, 1, true);
  assert.ok(posedVertex(mesh, legIndex).distanceTo(resting) > .15, 'a visible leg must move, not an empty construction pivot');
  const skeleton = mesh.skeleton;
  assert.equal(skeleton.getBoneByName('left-leg')!.rotation.x, -skeleton.getBoneByName('right-leg')!.rotation.x);
  assert.ok(skeleton.getBoneByName('left-arm')!.rotation.x * skeleton.getBoneByName('left-leg')!.rotation.x < 0);
  poseCharacter(model, 10, 0);
  assert.ok(posedVertex(mesh, legIndex).distanceTo(resting) < 1e-6);
  disposeModel(model);
});

test('vehicle wheels deform visible geometry and lamps follow simulation braking and siren state', () => {
  for (const kind of ['compact', 'sedan', 'coupe', 'van', 'patrol'] as const) {
    const model = createVehicleMesh(kind); const mesh = body(model);
    let meshCount = 0; model.traverse(object => { if (object instanceof THREE.Mesh) meshCount++; });
    assert.ok(meshCount <= (kind === 'patrol' ? 8 : 6), 'wheel articulation must preserve the material batch budget');
    const joints = mesh.geometry.attributes.skinIndex;
    const wheelIndex = Array.from({ length: joints.count }, (_, index) => index).find(index => joints.getX(index) === 1)!;
    const resting = posedVertex(mesh, wheelIndex);
    poseVehicle(model, { steering: 1, wheelSpin: .7, brakeLight: true, siren: true }, .2);
    assert.ok(posedVertex(mesh, wheelIndex).distanceTo(resting) > .05);
    const lamps = model.getObjectByName('brake-light') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    assert.equal(lamps.material.emissiveIntensity, 5, 'brake state applies to AI and controllers as well as keyboard input');
    for (const bone of mesh.skeleton.bones) if (bone.name === 'wheel-rear') assert.equal(bone.rotation.y, 0);
    poseVehicle(model, { steering: 0, wheelSpin: 0, brakeLight: false, siren: false }, .2);
    assert.equal(lamps.material.emissiveIntensity, 1.3);
    assert.ok(posedVertex(mesh, wheelIndex).distanceTo(resting) < 1e-6);
    if (kind === 'patrol') {
      const red = (model.getObjectByName('siren-red') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material;
      const blue = (model.getObjectByName('siren-blue') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material;
      assert.equal(red.emissiveIntensity, .5); assert.equal(blue.emissiveIntensity, .5);
      poseVehicle(model, { steering: 0, wheelSpin: 0, brakeLight: false, siren: true }, .2, true);
      assert.equal(red.emissiveIntensity, 5); assert.equal(blue.emissiveIntensity, 5, 'reduced flashes keeps both active lamps steady');
    }
    disposeModel(model);
  }
});
