import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createGame, activeVehicle } from '../game/core/simulation';
import { WORLD } from '../game/world';
import { createVehicleMesh, disposeModel, poseGaragedVehicle, poseVehicle, poseVehicleSuspension, vehicleHeadlightStrength } from '../game/render/models';
import { createHeadlightCookie, headlightClearance, VEHICLE_LIGHT_LIMIT, VehicleLighting, vehicleIgnition } from '../game/render/vehicle-lighting';
import { VehicleSuspension } from '../game/render/vehicle-suspension';
import type { VehicleDamageState } from '../game/core/types';

const damage = (changes: Partial<VehicleDamageState> = {}): VehicleDamageState => ({
  front: 0, rear: 0, left: 0, right: 0, heat: 0, burning: false, fireTime: 0,
  exploded: false, suppression: 0, lastHealth: 100, ...changes,
});
const resting = { steering: 0, wheelSpin: 0, siren: false, brakeLight: false, health: 100 };
const lens = (model: THREE.Group, name = 'headlight') => model.getObjectByName(name) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

test('crash damage buckles the struck end, fractures windows and restores through repair', () => {
  const car = createVehicleMesh('sedan');
  const body = car.getObjectByName('voxel-body') as THREE.SkinnedMesh;
  const clean = new Float32Array(body.geometry.attributes.position.array);
  const glass = car.getObjectByName('vehicle-glass') as THREE.Mesh;
  const cleanGlass = new Float32Array(glass.geometry.attributes.position.array);
  poseVehicle(car, { ...resting, damage: damage({ front: .9 }) }, 0);
  const positions = body.geometry.attributes.position, joints = body.geometry.attributes.skinIndex;
  let frontDisplacement = 0, rearDisplacement = 0;
  for (let i = 0; i < positions.count; i++) {
    const delta = Math.hypot(positions.getX(i) - clean[i * 3], positions.getY(i) - clean[i * 3 + 1], positions.getZ(i) - clean[i * 3 + 2]);
    if (joints.getX(i) > 0) assert.equal(delta, 0, 'damage must not squash rolling wheel or rider geometry');
    else if (clean[i * 3 + 2] < -car.userData.length * .28) frontDisplacement = Math.max(frontDisplacement, delta);
    else if (clean[i * 3 + 2] > car.userData.length * .28) rearDisplacement = Math.max(rearDisplacement, delta);
  }
  assert.ok(frontDisplacement > .35, 'crumpling must read at gameplay zoom');
  assert.equal(rearDisplacement, 0, 'a front impact must leave the rear panel intact');
  assert.notDeepEqual(glass.geometry.attributes.position.array, cleanGlass);
  poseVehicle(car, resting, 0);
  assert.deepEqual(positions.array, clean);
  assert.deepEqual(glass.geometry.attributes.position.array, cleanGlass);
  assert.equal(lens(car).rotation.z, 0);
  disposeModel(car);
});

test('damaged corners independently extinguish real lenses and burned wrecks lose emergency lamps', () => {
  const car = createVehicleMesh('patrol');
  const state = { ...resting, damage: damage({ front: .5, left: .9 }) };
  poseVehicle(car, state, 0);
  assert.equal(vehicleHeadlightStrength(state, -1), 0);
  assert.equal(lens(car).material.emissiveIntensity, 0);
  assert.ok(lens(car, 'headlight-right').material.emissiveIntensity > 1);
  assert.equal(car.getObjectByName('headlight-beams'), undefined);
  poseVehicle(car, { ...resting, health: 0, siren: true, damage: damage({ exploded: true }) }, 0);
  for (const name of ['headlight', 'headlight-right', 'brake-light', 'side-marker', 'siren-red', 'siren-blue']) assert.equal(lens(car, name).material.emissiveIntensity, 0);
  car.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (material instanceof THREE.MeshStandardMaterial && material.emissive.getHex() !== 0)
        assert.equal(material.emissiveIntensity, 0, `${object.name}: a burned shell must not retain a glowing fixture`);
    }
  });
  disposeModel(car);
});

test('headlamp projectors reuse a fixed, shadowed pool and survive entering/exiting or despawning', () => {
  const state = createGame(WORLD, 19), car = activeVehicle(state)!;
  const scene = new THREE.Scene(), lighting = new VehicleLighting(scene);
  const model = createVehicleMesh(car.kind, car.color, car.modelId);
  model.position.set(20, .035, -10); model.rotation.y = -.7; scene.add(model);
  const actors = new Map([[car.id, model]]);
  state.vehicles = [car]; car.x = 20; car.z = -10;
  for (let frame = 0; frame < 10; frame++) lighting.update(state, actors, car, WORLD, 1 / 60, 'high');
  assert.equal(lighting.lights.length, VEHICLE_LIGHT_LIMIT);
  assert.equal(scene.children.filter(child => child instanceof THREE.SpotLight).length, VEHICLE_LIGHT_LIMIT);
  assert.ok(lighting.lights.slice(0, 2).every(light => light.intensity > 0 && light.castShadow));
  assert.equal(new Set(lighting.lights.map(light => light.map)).size, 1, 'one shared light-distribution texture');
  const expected = model.localToWorld(lens(model).position.clone().add(new THREE.Vector3(0, 0, -.13)));
  assert.ok(lighting.lights[0].position.distanceTo(expected) < 1e-6, 'light source follows the rendered lens, including body movement');
  car.damage = damage({ front: .5, left: .9 });
  lighting.update(state, actors, car, WORLD, 1 / 60, 'high');
  assert.equal(lighting.lights[0].intensity, 0); assert.ok(lighting.lights[1].intensity > 0);
  car.driver = null; state.player.vehicleId = null;
  assert.equal(vehicleIgnition(car), false);
  lighting.update(state, actors, car, WORLD, 1 / 60, 'high');
  assert.ok(lighting.lights.every(light => light.intensity === 0));
  let disposals = 0;
  lighting.lights[0].map!.addEventListener('dispose', () => disposals++);
  lighting.dispose(); lighting.dispose(); assert.equal(disposals, 1);
  assert.equal(scene.children.filter(child => child instanceof THREE.SpotLight).length, 0);
  disposeModel(model);
});

test('low beams have an upper cutoff and performance mode stops at solid buildings', () => {
  const cookie = createHeadlightCookie(), data = cookie.image.data;
  const value = (x: number, y: number) => data[(y * 64 + x) * 4];
  assert.ok(value(32, 26) > 170); assert.equal(value(32, 48), 0);
  assert.equal(value(0, 26), 0);
  cookie.dispose();
  const world = { ...WORLD, obstacles: [{ id: 'wall', x: 0, z: -10, width: 8, depth: 2, height: 5 }] };
  assert.ok(headlightClearance({ x: 0, z: 0 }, 0, -1, world) < 9.2);
  assert.equal(headlightClearance({ x: 0, z: 0 }, 0, 1, world), 31);
  assert.equal(headlightClearance({ x: 9, z: 0 }, 0, -1, world), 31);
});

test('suspension moves the body and lamp mounts while tire contacts stay planted', () => {
  const model = createVehicleMesh('sedan');
  const body = model.getObjectByName('voxel-body') as THREE.SkinnedMesh;
  const positions = body.geometry.attributes.position, joints = body.geometry.attributes.skinIndex;
  const point = (index: number) => body.applyBoneTransform(index, new THREE.Vector3().fromBufferAttribute(positions, index)).applyMatrix4(body.matrixWorld);
  model.updateMatrixWorld(true);
  const wheels = Array.from({ length: positions.count }, (_, index) => index).filter(index => joints.getX(index) > 0);
  const before = wheels.map(point), lampBefore = lens(model).getWorldPosition(new THREE.Vector3());
  poseVehicle(model, resting, 0); poseVehicleSuspension(model, .06, .09, .04); model.updateMatrixWorld(true);
  wheels.forEach((index, i) => assert.ok(point(index).distanceTo(before[i]) < 1e-6, 'sprung-body movement must never push the tire through the road'));
  assert.ok(lens(model).getWorldPosition(new THREE.Vector3()).distanceTo(lampBefore) > .05);
  poseVehicle(model, resting, 0); poseVehicleSuspension(model, 0, 0, 0); model.updateMatrixWorld(true);
  wheels.forEach((index, i) => assert.ok(point(index).distanceTo(before[i]) < 1e-6));
  disposeModel(model);
});

test('acceleration pitches the chassis, brakes dive it, and reduced motion resets spring movement', () => {
  const game = createGame(WORLD, 25), car = activeVehicle(game)!;
  const model = createVehicleMesh(car.kind), suspension = new VehicleSuspension();
  const chassis = model.getObjectByName('sprung-chassis')!;
  car.vx = 0; car.vz = 0; car.heading = 0;
  const frame = (reduced = false) => { poseVehicle(model, car, 0); suspension.update(model, car, 1 / 60, reduced); };
  frame();
  for (let i = 0; i < 45; i++) { car.vz -= .18; frame(); }
  assert.ok(chassis.rotation.x > .015, 'longitudinal acceleration raises the nose');
  for (let i = 0; i < 45; i++) { car.vz += .18; frame(); }
  assert.ok(chassis.rotation.x < -.015, 'braking compresses the front suspension');
  frame(true); assert.equal(chassis.rotation.x, 0); assert.equal(chassis.rotation.z, 0); assert.equal(chassis.position.y, 0);
  disposeModel(model);
});

test('garaged cars retain directional damage with the ignition and all lamps off', () => {
  const garage = createVehicleMesh('sedan'), road = createVehicleMesh('sedan');
  const dent = damage({ right: .8, rear: .45, lastHealth: 64 });
  poseVehicle(road, { ...resting, health: 64, damage: dent }, 0);
  poseGaragedVehicle(garage, 64, dent);
  const shape = (model: THREE.Group) => (model.getObjectByName('voxel-body') as THREE.Mesh).geometry.attributes.position.array;
  assert.deepEqual(shape(garage), shape(road), 'parking must not replace the struck side with generic bonnet damage');
  for (const name of ['headlight', 'headlight-right', 'brake-light', 'side-marker']) assert.equal(lens(garage, name).material.emissiveIntensity, 0);
  disposeModel(garage); disposeModel(road);
});
