import assert from 'node:assert/strict';
import test from 'node:test';
import { WORLD } from '../game/world';
import { activeVehicle, createGame, EMPTY_INPUT, FIXED_STEP, hasLineOfSight, interact, interactionPrompt, objectiveFor, resetCheckpoint, routeTo, stepGame, VEHICLE_SPECS } from '../game/core/simulation';
import { restoreSave, SaveValidationError, serializeSave } from '../game/core/save';
import type { GameInput, GameState, Vec2, WorldDefinition } from '../game/core/types';

function advance(s: GameState, seconds: number, input: Partial<GameInput> = {}, world: WorldDefinition = WORLD) {
  for (let i = 0; i < Math.round(seconds / FIXED_STEP); i++) stepGame(s, { ...EMPTY_INPUT, ...input }, FIXED_STEP, world);
}
function placeCar(s: GameState, position: Vec2) {
  const car = activeVehicle(s)!;
  Object.assign(car, position, { vx: 0, vz: 0, speed: 0 }); Object.assign(s.player, position);
}
function delivered() {
  const s = createGame(WORLD); placeCar(s, WORLD.locations.yard); interact(s, WORLD); return s;
}
function takeTarget() {
  const s = delivered(); interact(s, WORLD);
  Object.assign(s.player, { x: WORLD.locations.target.x + 3, z: WORLD.locations.target.z });
  interact(s, WORLD); return s;
}
function finishP00() {
  const s = takeTarget(); advance(s, 0.1); s.vehicles = s.vehicles.filter(car => car.role !== 'police');
  advance(s, 25); assert.equal(s.mission.stage, 'return'); placeCar(s, WORLD.locations.yard); interact(s, WORLD); return s;
}
function openWorld(): WorldDefinition {
  return { ...WORLD, bounds: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 }, obstacles: [], locations: { ...WORLD.locations, starter: { x: 0, z: 500 } } };
}

test('a fixed input recording produces a deterministic simulation', () => {
  const a = createGame(WORLD, 42), b = createGame(WORLD, 42);
  for (let i = 0; i < 1200; i++) {
    const input = { ...EMPTY_INPUT, throttle: i % 360 < 250 ? 1 : -0.5, steer: Math.sin(i / 140) * 0.35, handbrake: i % 300 > 270 };
    stepGame(a, input, FIXED_STEP, WORLD); stepGame(b, input, FIXED_STEP, WORLD);
  }
  assert.deepEqual(a, b); assert.notDeepEqual(createGame(WORLD, 41).vehicles[4], createGame(WORLD, 42).vehicles[4]);
  assert.ok(a.events.length <= 80); assert.ok(a.vehicles.length <= 19);
});

test('vehicle classes accelerate distinctly; reverse first brakes forward motion', () => {
  const world = openWorld(), s = createGame(world); s.vehicles = [activeVehicle(s)!];
  advance(s, 2, { throttle: 1 }, world); const forwardSpeed = activeVehicle(s)!.speed;
  assert.ok(forwardSpeed > 15); assert.ok(activeVehicle(s)!.vz < 0);
  advance(s, 0.3, { throttle: -1 }, world); assert.ok(activeVehicle(s)!.speed < forwardSpeed);
  advance(s, 2, { throttle: -1 }, world); assert.ok(activeVehicle(s)!.vz > 0); assert.ok(activeVehicle(s)!.speed <= VEHICLE_SPECS.compact.reverseSpeed + 0.1);
  const coupe = createGame(world); coupe.vehicles = [activeVehicle(coupe)!]; activeVehicle(coupe)!.kind = 'coupe';
  advance(coupe, 2, { throttle: 1 }, world); assert.ok(activeVehicle(coupe)!.speed > forwardSpeed + 4);
});

test('handbrake changes grip and yaw without non-finite physics', () => {
  const world = openWorld(), grip = createGame(world), drift = createGame(world);
  grip.vehicles = [activeVehicle(grip)!]; drift.vehicles = [activeVehicle(drift)!];
  advance(grip, 2, { throttle: 1 }, world); advance(drift, 2, { throttle: 1 }, world);
  advance(grip, 0.7, { throttle: 1, steer: 0.6 }, world); advance(drift, 0.7, { throttle: 1, steer: 0.6, handbrake: true }, world);
  assert.ok(Math.abs(activeVehicle(grip)!.x - activeVehicle(drift)!.x) > 0.2);
  for (const car of [activeVehicle(grip)!, activeVehicle(drift)!]) assert.ok([car.x, car.z, car.vx, car.vz, car.heading].every(Number.isFinite));
});

test('car collision stops penetration and produces bounded damage', () => {
  const world = openWorld(); world.locations.starter = { x: 0, z: 15 }; world.obstacles = [{ id: 'wall', x: 0, z: 0, width: 30, depth: 1, height: 4 }];
  const s = createGame(world); s.vehicles = [activeVehicle(s)!]; advance(s, 2, { throttle: 1 }, world);
  const car = activeVehicle(s)!; assert.ok(car.z > 2); assert.ok(car.health < 100 && car.health > 0); assert.ok(s.stats.collisions > 0);
});

test('on-foot diagonal input is normalized and interacting is edge-triggered', () => {
  const world = openWorld(), s = createGame(world); s.vehicles = [activeVehicle(s)!];
  stepGame(s, { ...EMPTY_INPUT, interact: true }, FIXED_STEP, world); assert.equal(s.player.vehicleId, null);
  advance(s, 0.5, { interact: true }, world); assert.equal(s.player.vehicleId, null);
  const p = { x: s.player.x, z: s.player.z }; advance(s, 1, { moveX: 1, moveZ: 1 }, world);
  assert.ok(Math.abs(Math.hypot(s.player.x - p.x, s.player.z - p.z) - 4.5) < 0.001);
});

test('P00 transitions through delivery, pursuit, return and one atomic reward', () => {
  const s = takeTarget(); assert.equal(s.player.cash, 330); assert.equal(s.mission.stage, 'escape'); assert.equal(s.wanted.phase, 'alert');
  advance(s, 0.1); const police = s.vehicles.filter(car => car.role === 'police'); assert.equal(police.length, 1);
  assert.ok(Math.hypot(police[0].x - s.player.x, police[0].z - s.player.z) > 90);
  s.vehicles = s.vehicles.filter(car => car.role !== 'police'); advance(s, 14); assert.equal(s.wanted.phase, 'search');
  advance(s, 12); assert.equal(s.wanted.phase, 'clear'); assert.equal(s.mission.stage, 'return');
  placeCar(s, WORLD.locations.yard); assert.equal(interactionPrompt(s, WORLD), 'Bring it inside'); interact(s, WORLD);
  assert.equal(s.mission.completed, true); assert.equal(s.mission.evidence, true); assert.equal(s.player.cash, 780);
  interact(s, WORLD); interact(s, WORLD); assert.equal(s.player.cash, 780);
  resetCheckpoint(s, WORLD); assert.equal(s.player.cash, 780); assert.equal(s.mission.completed, true); assert.equal(s.mission.evidence, true);
});

test('wrecked mission car has an on-foot recovery path and preserves the satchel on retry', () => {
  const s = takeTarget(), crown = activeVehicle(s)!; crown.health = 0; s.mission.targetWrecked = true;
  advance(s, 1.5); assert.equal(s.player.vehicleId, null); assert.equal(interactionPrompt(s, WORLD), 'Recover the satchel');
  interact(s, WORLD); assert.equal(s.mission.satchelRecovered, true); assert.equal(s.mission.evidence, true);
  resetCheckpoint(s, WORLD); assert.equal(s.mission.evidence, true); assert.equal(s.mission.stage, 'escape'); assert.equal(s.wanted.phase, 'alert');
  advance(s, 0.1); s.vehicles = s.vehicles.filter(car => car.role !== 'police'); advance(s, 25); placeCar(s, WORLD.locations.yard); interact(s, WORLD);
  assert.equal(s.mission.completed, true); assert.equal(s.player.cash, 780);
});

test('pursuit sightlines respect building occlusion and road routes do not backtrack on one street', () => {
  const world = openWorld(); world.obstacles = [{ id: 'block', x: 0, z: 0, width: 10, depth: 10, height: 8 }];
  assert.equal(hasLineOfSight({ x: -20, z: 0 }, { x: 20, z: 0 }, world), false);
  assert.equal(hasLineOfSight({ x: -20, z: 20 }, { x: 20, z: 20 }, world), true);
  const route = routeTo({ x: 80, z: 50 }, { x: 47, z: -47 }, WORLD);
  assert.equal(route[0].x, 80); assert.ok(route[0].z < 50); assert.deepEqual(route.at(-1), { x: 47, z: -47 });
});

test('a real pursuit reaches and arrests a stationary target without teleporting', () => {
  const s = takeTarget();
  advance(s, 0.1); const police = s.vehicles.find(car => car.role === 'police')!;
  const spawn = { x: police.x, z: police.z };
  assert.ok(Math.hypot(spawn.x - s.player.x, spawn.z - s.player.z) > 95);
  advance(s, 30);
  assert.ok(s.events.some(event => event.key === 'arrested'));
  assert.equal(s.mission.stage, 'collect'); assert.equal(s.player.cash, 330);
  assert.equal(s.mission.failures, 1);
});

test('police spawning respects a camera envelope and waits when every lane is visible', () => {
  const s = takeTarget(), wholeMap = { minX: -200, maxX: 200, minZ: -200, maxZ: 200 };
  for (let i = 0; i < 300; i++) stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD, wholeMap);
  assert.equal(s.vehicles.filter(car => car.role === 'police').length, 0);
  assert.equal(s.wanted.spawned, false); assert.equal(s.wanted.phase, 'alert');
  const widescreen = { minX: -132, maxX: 132, minZ: -110, maxZ: 30 };
  stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD, widescreen);
  const police = s.vehicles.filter(car => car.role === 'police'); assert.equal(police.length, 1);
  for (const car of police) assert.ok(car.x < widescreen.minX - 8 || car.x > widescreen.maxX + 8 || car.z < widescreen.minZ - 8 || car.z > widescreen.maxZ + 8);
  assert.equal(s.wanted.spawned, true);
});

function stagedImpact(s: GameState, world: WorldDefinition, strength: number, witness: 'driver' | 'none' | 'hidden', delay = 2) {
  const player = activeVehicle(s)!;
  const victim = structuredClone(s.vehicles.find(car => car.id !== player.id)!);
  Object.assign(player, { x: 0, z: 100, heading: 0, vx: 0, vz: -strength, speed: strength, health: 100, damageCooldown: 0, driver: 'player' });
  Object.assign(victim, { id: 'impact-target', x: 0, z: 96.8, heading: 0, vx: 0, vz: 0, speed: 0, health: 100, damageCooldown: 0, role: witness === 'driver' ? 'traffic' : 'parked', driver: witness === 'driver' ? 'traffic' : null, route: [] });
  s.vehicles = [player, victim];
  if (witness === 'hidden') {
    const observer = structuredClone(victim);
    Object.assign(observer, { id: 'observer', x: 20, z: 99, driver: 'traffic', role: 'traffic' }); s.vehicles.push(observer);
  }
  s.player.health = 100; s.time += delay;
  // Keep all lanes visible so this test isolates incident escalation from incoming AI.
  stepGame(s, EMPTY_INPUT, FIXED_STEP, world, world.bounds);
}

test('post-prologue hard witnessed impacts trigger tier one, then tier two within fixed budgets', () => {
  const s = finishP00(), world = openWorld();
  stagedImpact(s, world, 24, 'driver'); stagedImpact(s, world, 24, 'driver');
  assert.equal(s.wanted.phase, 'clear');
  stagedImpact(s, world, 24, 'driver'); assert.equal(s.wanted.phase, 'alert'); assert.equal(s.wanted.tier, 1);
  stagedImpact(s, world, 24, 'driver'); stagedImpact(s, world, 24, 'driver'); stagedImpact(s, world, 24, 'driver');
  assert.equal(s.wanted.tier, 2); assert.equal(s.wanted.spawned, false);
  while (s.vehicles.length < 19) {
    const parked = structuredClone(s.vehicles[1]);
    Object.assign(parked, { id: `parked-extra-${s.vehicles.length}`, role: 'parked', driver: null, x: -400 + s.vehicles.length * 8, z: -400 }); s.vehicles.push(parked);
  }
  stepGame(s, EMPTY_INPUT, FIXED_STEP, world);
  assert.equal(s.vehicles.filter(car => car.role === 'police' && car.health > 0).length, 2);
  assert.ok(s.vehicles.length <= 19);
  const restored = restoreSave(serializeSave(s), WORLD);
  assert.equal(restored.wanted.phase, 'clear'); assert.deepEqual(restored.disturbance.incidents, []);
});

test('minor, unwitnessed, occluded and widely separated collisions never invent sandbox heat', () => {
  const world = openWorld();
  const minor = finishP00(), unwitnessed = finishP00(), separated = finishP00(), hidden = finishP00();
  const hiddenWorld = { ...world, obstacles: [{ id: 'sight-wall', x: 10, z: 99, width: 3, depth: 20, height: 6 }] };
  for (let i = 0; i < 5; i++) {
    stagedImpact(minor, world, 6, 'driver'); stagedImpact(unwitnessed, world, 24, 'none');
    stagedImpact(separated, world, 24, 'driver', 8); stagedImpact(hidden, hiddenWorld, 24, 'hidden');
  }
  for (const state of [minor, unwitnessed, separated, hidden]) assert.equal(state.wanted.phase, 'clear');
  assert.deepEqual(minor.disturbance.incidents, []); assert.deepEqual(unwitnessed.disturbance.incidents, []); assert.deepEqual(hidden.disturbance.incidents, []);
  const prologue = createGame(world);
  for (let i = 0; i < 4; i++) stagedImpact(prologue, world, 24, 'driver');
  assert.equal(prologue.wanted.phase, 'clear'); assert.equal(prologue.mission.stage, 'delivery');
});

test('repeatable repos pay exactly once and keep a fixed entity budget', () => {
  const s = finishP00();
  for (let i = 0; i < 24; i++) {
    interact(s, WORLD); const car = s.vehicles.find(v => v.id === s.sideJob.carId)!;
    Object.assign(s.player, { x: car.x + 3, z: car.z }); interact(s, WORLD); assert.equal(s.sideJob.active, true);
    placeCar(s, WORLD.locations.yard); interact(s, WORLD); assert.equal(s.sideJob.completed, i + 1); assert.equal(s.player.cash, 780 + 175 * (i + 1));
    assert.ok(s.vehicles.length <= 19); assert.ok(s.events.length <= 80);
  }
});

test('save round trip preserves committed rewards and checkpoint state, not transient pursuit', () => {
  const chase = takeTarget(), recovered = restoreSave(serializeSave(chase), WORLD);
  assert.equal(recovered.mission.stage, 'collect'); assert.equal(recovered.wanted.phase, 'clear'); assert.equal(recovered.player.cash, 330);
  const s = finishP00(), restored = restoreSave(serializeSave(s), WORLD);
  assert.equal(restored.mission.completed, true); assert.equal(restored.mission.evidence, true); assert.equal(restored.player.cash, 780);
  assert.equal(restored.mission.failures, 0); interact(restored, WORLD); assert.equal(restored.player.cash, 780);
});

test('save validation rejects damaged, future, contradictory and non-finite data', () => {
  const valid = serializeSave(finishP00());
  const altered = (mutate: (value: any) => void) => { const value = JSON.parse(valid); mutate(value); return JSON.stringify(value); };
  const bad = ['{', '{}', altered(v => { v.version = 2; }), altered(v => { v.checkpoint.cash = -1; }), altered(v => { v.checkpoint.vehicle.x = null; }), altered(v => { v.checkpoint.mission.evidence = false; }), altered(v => { v.checkpoint.rewardLedger.push('p00_pay'); }), altered(v => { v.checkpoint.mission.stage = 'missing'; })];
  for (const raw of bad) assert.throws(() => restoreSave(raw, WORLD), SaveValidationError);
});
