import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createVehicleMesh, createCharacterMesh, disposeModel, poseCharacter, poseVehicle } from '../game/render/models';
import { VEHICLE_CATALOG, defaultVehicleModel } from '../game/vehicle-catalog';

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

function fixedVehicleBoxes(mesh: THREE.Mesh): THREE.Box3[] {
  const { position, skinIndex } = mesh.geometry.attributes;
  const boxes: THREE.Box3[] = [];
  const vertex = new THREE.Vector3();
  // The merged body buffer keeps each box's six four-vertex faces together.
  const verticesPerBox = 24;
  for (let start = 0; start < position.count; start += verticesPerBox) {
    if (skinIndex && skinIndex.getX(start) !== 0) continue;
    const bounds = new THREE.Box3();
    for (let index = start; index < start + verticesPerBox; index++) {
      bounds.expandByPoint(vertex.fromBufferAttribute(position, index));
    }
    boxes.push(bounds);
  }
  return boxes;
}

function lampBounds(model: THREE.Group, name: string): THREE.Box3 {
  const lamp = model.getObjectByName(name);
  assert.ok(lamp instanceof THREE.Mesh, `missing ${name}`);
  return new THREE.Box3().setFromObject(lamp).expandByScalar(1e-6);
}

test('motorcycle and scooter lights touch the fixed body', () => {
  for (const definition of VEHICLE_CATALOG.filter(item => ['motorcycle', 'scooter'].includes(item.visual.body))) {
    const model = createVehicleMesh(definition.kind, undefined, definition.id);
    const boxes = fixedVehicleBoxes(body(model));
    for (const name of ['headlight', 'brake-light']) {
      const bounds = lampBounds(model, name);
      assert.ok(boxes.some(box => box.intersectsBox(bounds)), `${definition.id}: floating ${name}`);
    }
    disposeModel(model);
  }
});

test('the Quay Forklift beacon base and side markers touch their mounts', () => {
  const model = createVehicleMesh('compact', undefined, 'quay-forklift');
  const boxes = fixedVehicleBoxes(body(model));
  for (const name of ['siren-red', 'siren-blue']) {
    const bounds = lampBounds(model, name);
    const base = boxes.find(box => box.intersectsBox(bounds));
    assert.ok(base, `${name}: missing beacon base`);
    assert.ok(boxes.some(box => box !== base && box.intersectsBox(base)), `${name}: floating beacon base`);
  }
  const markerMesh = model.getObjectByName('side-marker');
  assert.ok(markerMesh instanceof THREE.Mesh);
  const markers = fixedVehicleBoxes(markerMesh);
  assert.equal(markers.length, 2);
  for (const marker of markers) {
    assert.ok(boxes.some(box => box.intersectsBox(marker)), 'floating side marker');
  }
  disposeModel(model);
});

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


test('the complete fleet renders finite geometry within its physical footprint and material budget', () => {
  const styles = new Set<string>();
  for (const definition of VEHICLE_CATALOG) {
    const model = createVehicleMesh(definition.kind, definition.spec.color, definition.id);
    const bounds = new THREE.Box3();
    let meshes = 0, vertices = 0;
    model.updateMatrixWorld(true);
    model.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      meshes++;
      const positions = object.geometry.attributes.position;
      assert.ok(positions && positions.count > 0, `${definition.id}: empty geometry`);
      for (const value of positions.array) assert.ok(Number.isFinite(value), `${definition.id}: nonfinite vertex`);
      for (const value of object.geometry.attributes.normal?.array ?? []) assert.ok(Number.isFinite(value), `${definition.id}: nonfinite normal`);
      vertices += positions.count;
      if (object.name !== 'headlight-beams') {
        object.geometry.computeBoundingBox();
        bounds.union(object.geometry.boundingBox!.clone().applyMatrix4(object.matrixWorld));
      }
    });
    assert.ok(meshes <= (definition.visual.lightbar === 'none' ? 6 : 8), `${definition.id}: ${meshes} material batches`);
    assert.ok(vertices < 8000, `${definition.id}: unbounded voxel detail`);
    const size = bounds.getSize(new THREE.Vector3());
    assert.ok(size.x >= definition.spec.width * .7 && size.x <= definition.spec.width + .35,
      `${definition.id}: visual width ${size.x} mismatches physical width ${definition.spec.width}`);
    assert.ok(size.z >= definition.spec.length * .85 && size.z <= definition.spec.length + .3,
      `${definition.id}: visual length ${size.z} mismatches physical length ${definition.spec.length}`);
    assert.ok(bounds.min.y >= -.01 && size.y > .5 && size.y <= definition.visual.height + 1.1,
      `${definition.id}: invalid ground contact or height ${bounds.min.y}, ${size.y}`);
    assert.equal(model.userData.modelId, definition.id);
    assert.equal(model.userData.width, definition.spec.width);
    assert.equal(model.userData.length, definition.spec.length);
    const rig = body(model);
    const expectedWheels = definition.visual.body === 'tank' ? 12
      : ['motorcycle', 'scooter'].includes(definition.visual.body) ? 2 : definition.visual.axles * 2;
    assert.equal(rig.skeleton.bones.filter(bone => bone.name.startsWith('wheel-')).length, expectedWheels, `${definition.id}: incorrect running gear`);
    styles.add(definition.visual.body);
    disposeModel(model);
  }
  assert.equal(styles.size, 29, 'the fleet must exercise all authored body families');
});

test('two-wheel, multi-axle and tracked running gear moves visible geometry without steering rear wheels', () => {
  for (const style of ['motorcycle', 'scooter', 'bus', 'fire-engine', 'tank', 'forklift', 'monster'] as const) {
    const definition = VEHICLE_CATALOG.find(item => item.visual.body === style)!;
    assert.ok(definition, `missing ${style} fixture`);
    const model = createVehicleMesh(definition.kind, undefined, definition.id), mesh = body(model);
    const joints = mesh.geometry.attributes.skinIndex;
    const index = Array.from({ length: joints.count }, (_, i) => i).find(i => joints.getX(i) === 1)!;
    const resting = posedVertex(mesh, index);
    poseVehicle(model, { steering: .8, wheelSpin: .7, brakeLight: true, siren: false }, 1);
    assert.ok(posedVertex(mesh, index).distanceTo(resting) > .03, `${style}: visible wheel must roll`);
    for (const bone of mesh.skeleton.bones) {
      if (bone.name === 'wheel-rear' || bone.name === 'wheel-track') assert.equal(bone.rotation.y, 0, `${style}: fixed axle steering`);
    }
    poseVehicle(model, { steering: 0, wheelSpin: 0, brakeLight: false, siren: false }, 1);
    assert.ok(posedVertex(mesh, index).distanceTo(resting) < 1e-6, `${style}: neutral pose must restore bind geometry`);
    disposeModel(model);
  }
});

test('every response and service lightbar honors siren state and reduced flashes', () => {
  for (const definition of VEHICLE_CATALOG.filter(item => item.visual.lightbar !== 'none')) {
    const model = createVehicleMesh(definition.kind, undefined, definition.id);
    const red = (model.getObjectByName('siren-red') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material;
    const blue = (model.getObjectByName('siren-blue') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material;
    assert.ok(red && blue, `${definition.id}: missing service lamps`);
    poseVehicle(model, { steering: 0, wheelSpin: 0, brakeLight: false, siren: true }, Math.PI / 18);
    assert.equal(red.emissiveIntensity, 5); assert.equal(blue.emissiveIntensity, .4);
    poseVehicle(model, { steering: 0, wheelSpin: 0, brakeLight: false, siren: true }, Math.PI / 6);
    assert.equal(red.emissiveIntensity, .4); assert.equal(blue.emissiveIntensity, 5);
    poseVehicle(model, { steering: 0, wheelSpin: 0, brakeLight: false, siren: true }, .2, true);
    assert.equal(red.emissiveIntensity, 5); assert.equal(blue.emissiveIntensity, 5);
    poseVehicle(model, { steering: 0, wheelSpin: 0, brakeLight: false, siren: false }, .2);
    assert.equal(red.emissiveIntensity, .5); assert.equal(blue.emissiveIntensity, .5);
    if (definition.visual.lightbar === 'red-blue') assert.notEqual(red.color.getHex(), blue.color.getHex());
    else assert.equal(red.color.getHex(), blue.color.getHex(), `${definition.id}: service color consistency`);
    disposeModel(model);
  }
});

test('model selection and geometry preserve legacy callers and distinguish every body family', () => {
  for (const kind of ['compact', 'sedan', 'coupe', 'van', 'patrol'] as const) {
    const model = createVehicleMesh(kind), unknown = createVehicleMesh(kind, undefined, 'future-model');
    assert.equal(model.userData.modelId, defaultVehicleModel(kind).id);
    assert.equal(unknown.userData.modelId, defaultVehicleModel(kind).id);
    disposeModel(model); disposeModel(unknown);
  }
  const signatures = new Set<string>();
  for (const style of new Set(VEHICLE_CATALOG.map(item => item.visual.body))) {
    const definition = VEHICLE_CATALOG.find(item => item.visual.body === style)!;
    const model = createVehicleMesh(definition.kind, undefined, definition.id);
    const geometry = body(model).geometry;
    // Compare actual position buffers; colors and labels cannot manufacture silhouette variety.
    const signature = Array.from(geometry.attributes.position.array).map(value => value.toFixed(3)).join(',');
    assert.ok(!signatures.has(signature), `${style}: duplicate body geometry`);
    signatures.add(signature); disposeModel(model);
  }
});

test('every fleet model owns disposable resources even when spawned from the same definition', () => {
  for (const definition of VEHICLE_CATALOG) {
    const first = createVehicleMesh(definition.kind, undefined, definition.id);
    const second = createVehicleMesh(definition.kind, undefined, definition.id);
    const resources = (model: THREE.Group) => {
      const owned = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
      model.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        owned.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) owned.add(material);
        if (object instanceof THREE.SkinnedMesh) {
          object.skeleton.computeBoneTexture(); if (object.skeleton.boneTexture) owned.add(object.skeleton.boneTexture);
        }
      });
      return owned;
    };
    const firstResources = resources(first), secondResources = resources(second);
    assert.ok([...firstResources].every(resource => !secondResources.has(resource)), `${definition.id}: shared owned resource`);
    let released = 0, survivorReleased = 0;
    for (const resource of firstResources) resource.addEventListener('dispose', () => released++);
    for (const resource of secondResources) resource.addEventListener('dispose', () => survivorReleased++);
    disposeModel(first); disposeModel(first);
    assert.equal(released, firstResources.size); assert.equal(survivorReleased, 0);
    disposeModel(second); assert.equal(survivorReleased, secondResources.size);
  }
});


test('every open vehicle shows actual rider geometry only while it has a driver', () => {
  for (const definition of VEHICLE_CATALOG.filter(model => ['motorcycle', 'scooter', 'convertible', 'buggy', 'forklift'].includes(model.visual.body))) {
    const model = createVehicleMesh(definition.kind, undefined, definition.id), mesh = body(model);
    const rider = mesh.skeleton.getBoneByName('rider')!;
    assert.ok(rider); assert.equal(rider.scale.x, 0);
    const joint = mesh.skeleton.bones.indexOf(rider), indices = mesh.geometry.attributes.skinIndex;
    const vertex = Array.from({ length: indices.count }, (_, i) => i).find(i => indices.getX(i) === joint)!;
    assert.ok(posedVertex(mesh, vertex).length() < 1e-6, `${definition.id}: an unoccupied seat has no visible rider`);
    for (const driver of ['player', 'traffic', 'police', 'rival']) {
      poseVehicle(model, { steering: 0, wheelSpin: 0, brakeLight: false, siren: false, driver }, 0);
      assert.equal(rider.scale.x, 1); assert.ok(posedVertex(mesh, vertex).y > .5, `${definition.id}: show the occupied seat`);
    }
    poseVehicle(model, { steering: 0, wheelSpin: 0, brakeLight: false, siren: false, driver: null }, 0);
    assert.equal(rider.scale.x, 0); assert.ok(posedVertex(mesh, vertex).length() < 1e-6);
    disposeModel(model);
  }
});

test('every articulated vehicle stays above the road and inside its collision and culling envelopes', () => {
  const point = new THREE.Vector3();
  for (const definition of VEHICLE_CATALOG) {
    const model = createVehicleMesh(definition.kind, undefined, definition.id), mesh = body(model);
    const positions = mesh.geometry.attributes.position;
    for (const steering of [-1, 0, 1]) for (const wheelSpin of [0, .45, .9, 1.5, 2.1, 3.8]) {
      poseVehicle(model, { steering, wheelSpin, brakeLight: false, siren: false, driver: 'player' }, .2);
      model.updateMatrixWorld(true);
      for (let index = 0; index < positions.count; index++) {
        point.fromBufferAttribute(positions, index); mesh.applyBoneTransform(index, point);
        assert.ok(Number.isFinite(point.x + point.y + point.z), `${definition.id}: finite articulated geometry`);
        assert.ok(point.y >= -.005, `${definition.id}: a rotating wheel penetrates the road at ${point.y}m`);
        assert.ok(Math.abs(point.x) <= definition.spec.width / 2 + .18, `${definition.id}: steering exceeds the collision width`);
        assert.ok(Math.abs(point.z) <= definition.spec.length / 2 + .18, `${definition.id}: rolling exceeds the collision length`);
        assert.ok(point.distanceTo(mesh.boundingSphere!.center) <= mesh.boundingSphere!.radius + 1e-5, `${definition.id}: animation escapes the cached culling sphere`);
      }
    }
    disposeModel(model);
  }
});
