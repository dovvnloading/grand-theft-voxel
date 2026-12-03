import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VehicleEffects, VEHICLE_EFFECT_LIMITS } from '../game/render/vehicle-effects';
import type { GameEvent, GameState, VehicleState, WorldDefinition } from '../game/core/types';

const world: WorldDefinition = {
  bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 }, roads: { vertical: [0], horizontal: [0], width: 14 }, obstacles: [],
  locations: { yard: { x: 0, z: 0 }, starter: { x: 0, z: 0 }, target: { x: 0, z: 0 }, repair: { x: 0, z: 0 }, sideJob: { x: 0, z: 0 }, sideDrop: { x: 0, z: 0 } },
};
const view = { minX: -30, maxX: 30, minZ: -30, maxZ: 30 };
const options = { quality: 'high' as const, reducedMotion: false, reducedFlashes: false };
function car(id = 'test'): VehicleState {
  return { id, modelId: 'aster-hatch', kind: 'compact', role: 'parked', name: 'Aster', x: 0, z: 0, heading: 0,
    vx: 0, vz: 0, speed: 0, health: 10, previous: { x: 0, z: 0, heading: 0 }, color: 0x123456, steering: 0, wheelSpin: 0,
    brakeLight: false, siren: false, driver: null, route: [], routeIndex: 0, aiTimer: 0, stuckTimer: 0, reverseTimer: 0,
    damageCooldown: 0, wreckTimer: 0, damage: { front: .8, rear: .1, left: .2, right: .1, heat: 1, burning: true, fireTime: 3,
      exploded: false, suppression: 0, lastHealth: 10 } };
}
const state = (vehicles: VehicleState[] = []) => ({ time: 0, vehicles, player: { x: 0, z: 0, vehicleId: vehicles[0]?.id ?? null }, rng: 312 } as unknown as GameState);
const explosion = (id: number, x = 0): GameEvent => ({ id, type: 'vehicle', key: 'vehicle_exploded', x, z: 0, ref: 'test', value: 8 });
function meshes(fx: VehicleEffects): THREE.InstancedMesh[] {
  return fx.root.children.filter((object): object is THREE.InstancedMesh => object instanceof THREE.InstancedMesh);
}
function transforms(fx: VehicleEffects): number[][] {
  return meshes(fx).map(mesh => Array.from(mesh.instanceMatrix.array).slice(0, mesh.count * 16));
}

test('vehicle effects reproduce event receipts without changing gameplay or RNG', () => {
  const a = new VehicleEffects(new THREE.Scene(), world), b = new VehicleEffects(new THREE.Scene(), world), game = state([car()]);
  const before = JSON.stringify(game);
  try {
    for (const effects of [a, b]) { effects.event(explosion(4)); effects.update(game, .016, view); }
    assert.deepEqual(transforms(a), transforms(b));
    assert.equal(JSON.stringify(game), before);
    assert.ok(a.stats().fire > 0 && a.stats().smoke > 0 && a.stats().debris > 0);
    const prior = a.stats(); a.event(explosion(4)); assert.deepEqual(a.stats(), prior);
  } finally { a.dispose(); b.dispose(); }
});

test('pileups reuse fixed buffers and reducing quality trims every dynamic pool', () => {
  const effects = new VehicleEffects(new THREE.Scene(), world), buffers = meshes(effects).map(mesh => mesh.instanceMatrix.array);
  try {
    for (let i = 1; i <= 600; i++) effects.event(explosion(i));
    effects.update(state(Array.from({ length: 30 }, (_, i) => car(`car-${i}`))), .05, view);
    const high = effects.stats();
    for (const key of ['smoke', 'fire', 'sparks', 'debris', 'marks', 'waves', 'sources'] as const)
      assert.ok(high[key] <= VEHICLE_EFFECT_LIMITS.high[key], `${key} exceeds the high budget`);
    assert.ok(high.drawCalls <= 6 && high.lights <= 2);
    effects.configure({ ...options, quality: 'low' }); effects.update(state([car()]), 0, view);
    const low = effects.stats();
    for (const key of ['smoke', 'fire', 'sparks', 'debris', 'marks', 'waves', 'sources'] as const)
      assert.ok(low[key] <= VEHICLE_EFFECT_LIMITS.low[key], `${key} exceeds the low budget`);
    assert.ok(low.lights <= 1);
    meshes(effects).forEach((mesh, i) => assert.strictEqual(mesh.instanceMatrix.array, buffers[i]));
    for (const matrix of transforms(effects)) assert.ok(matrix.every(Number.isFinite));
  } finally { effects.dispose(); }
});

test('a paused burning car keeps exactly the same flames, particles, lights and tire marks', () => {
  const effects = new VehicleEffects(new THREE.Scene(), world), vehicle = car(), game = state([vehicle]);
  try {
    effects.event(explosion(1)); effects.update(game, .05, view);
    const before = transforms(effects), counts = effects.stats(), lights = effects.root.children.filter(object => object instanceof THREE.PointLight)
      .map(light => (light as THREE.PointLight).intensity);
    for (let i = 0; i < 8; i++) effects.update(game, 0, view);
    assert.deepEqual(transforms(effects), before); assert.deepEqual(effects.stats(), counts);
    assert.deepEqual(effects.root.children.filter(object => object instanceof THREE.PointLight).map(light => (light as THREE.PointLight).intensity), lights);
  } finally { effects.dispose(); }
});

test('reduced motion and flashes retain a readable static engine fire without blast flashes or flying debris', () => {
  const effects = new VehicleEffects(new THREE.Scene(), world);
  try {
    effects.configure({ ...options, reducedMotion: true, reducedFlashes: true });
    effects.event(explosion(1)); effects.update(state([car()]), .05, view);
    assert.equal(effects.stats().waves, 0); assert.equal(effects.stats().sparks, 0); assert.equal(effects.stats().debris, 0);
    const fire = effects.root.getObjectByName('vehicle-fire') as THREE.InstancedMesh;
    const smoke = effects.root.getObjectByName('vehicle-smoke') as THREE.InstancedMesh;
    assert.ok(fire.count >= 3 && smoke.count >= 3, 'comfort settings must preserve the fire warning');
    const before = transforms(effects); effects.update(state([car()]), .05, view);
    assert.deepEqual(transforms(effects).slice(1, 5), before.slice(1, 5));
  } finally { effects.dispose(); }
});

test('extinguishing removes flames immediately, wrecks smoke, and repaired cars stop emitting', () => {
  const effects = new VehicleEffects(new THREE.Scene(), world), vehicle = car(), game = state([vehicle]);
  try {
    effects.update(game, .1, view);
    const fire = effects.root.getObjectByName('vehicle-fire') as THREE.InstancedMesh;
    assert.ok(fire.count > 0 && effects.stats().lights > 0);
    vehicle.damage!.burning = false; effects.update(game, 0, view);
    assert.equal(fire.count, 0); assert.equal(effects.stats().lights, 0);
    vehicle.damage!.exploded = true; vehicle.health = 0;
    for (let i = 0; i < 10; i++) effects.update(game, .1, view);
    assert.ok(effects.stats().smoke > 0);
    vehicle.damage = undefined; vehicle.health = 100;
    for (let i = 0; i < 70; i++) effects.update(game, .1, view);
    assert.equal(effects.stats().smoke, 0); assert.equal(effects.stats().sources, 0);
  } finally { effects.dispose(); }
});

test('hard handbrake slides leave paired tire marks that expire, without idle tire spam', () => {
  const effects = new VehicleEffects(new THREE.Scene(), world), vehicle = car(), game = state([vehicle]);
  vehicle.damage = undefined; vehicle.health = 100; vehicle.vz = -12; vehicle.speed = 12;
  try {
    effects.update(game, .05, view, { handbrake: true });
    for (let i = 0; i < 10; i++) { vehicle.z -= .6; effects.update(game, .05, view, { handbrake: true }); }
    assert.ok(effects.stats().marks >= 10); assert.equal(effects.stats().marks % 2, 0);
    vehicle.speed = vehicle.vz = 0;
    const prior = effects.stats().marks;
    for (let i = 0; i < 10; i++) effects.update(game, .05, view, { handbrake: true });
    assert.equal(effects.stats().marks, prior);
    for (let i = 0; i < 300; i++) effects.update(game, .1, view);
    assert.equal(effects.stats().marks, 0);
  } finally { effects.dispose(); }
});

test('offscreen explosions do not consume presentation capacity and clear/dispose are complete', () => {
  const scene = new THREE.Scene(), effects = new VehicleEffects(scene, world);
  effects.update(state(), .01, view); effects.event(explosion(1, 300));
  assert.equal(effects.stats().fire, 0); assert.equal(effects.stats().marks, 0);
  effects.event(explosion(2)); effects.update(state(), .016, view);
  assert.ok(effects.stats().fire > 0);
  effects.clear(); assert.ok(Object.values(effects.stats()).every(value => value === 0));
  let disposals = 0;
  for (const mesh of meshes(effects)) {
    mesh.geometry.addEventListener('dispose', () => disposals++);
    (mesh.material as THREE.Material).addEventListener('dispose', () => disposals++);
  }
  effects.dispose(); effects.dispose(); assert.equal(disposals, 12); assert.equal(scene.children.length, 0);
});

test('nearby engine fires retain presentation slots when earlier fleet entries fill the smoke budget', () => {
  const effects = new VehicleEffects(new THREE.Scene(), world), healthy = car('player'), burning = car('fire');
  healthy.health = 100; healthy.damage = undefined; burning.x = 24;
  const smoke = Array.from({ length: 14 }, (_, i) => {
    const vehicle = car(`smoke-${i}`); vehicle.damage = undefined; vehicle.health = 40; vehicle.x = i + 1; return vehicle;
  });
  try {
    effects.configure({ ...options, quality: 'low' }); effects.update(state([healthy, ...smoke, burning]), .05, view);
    assert.equal(effects.stats().sources, VEHICLE_EFFECT_LIMITS.low.sources);
    assert.ok((effects.root.getObjectByName('vehicle-fire') as THREE.InstancedMesh).count > 0);
    assert.ok(effects.stats().lights > 0, 'a nearby danger must outrank ordinary engine smoke');
  } finally { effects.dispose(); }
});
