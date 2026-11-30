import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createVehicleMesh, createCharacterMesh, disposeModel } from '../game/render/models';

test('evicting actors releases owned GPU resources without invalidating surviving actors', () => {
  const actors = [createVehicleMesh('sedan'), createVehicleMesh('sedan'), createVehicleMesh('patrol'), createCharacterMesh()];
  const resources = actors.map(actor => {
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
    actor.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      geometries.add(object.geometry);
      (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => materials.add(material));
    });
    return [...geometries, ...materials];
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
