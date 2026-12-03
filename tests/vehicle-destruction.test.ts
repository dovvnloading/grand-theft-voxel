import test from 'node:test';
import assert from 'node:assert/strict';
import { captureCheckpoint, createGame, EMPTY_INPUT, FIXED_STEP, stepGame } from '../game/core/simulation';
import { createVehicleDamage, ensureVehicleDamage, recordVehicleDamage, stepVehicleThermals, VEHICLE_FIRE_ESCAPE_TIME } from '../game/core/vehicle-damage';
import type { GameInput, VehicleState, WorldDefinition } from '../game/core/types';

function arena() {
  const world: WorldDefinition = { bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 },
    roads: { vertical: [0], horizontal: [0], width: 18 }, obstacles: [],
    locations: { starter: { x: 0, z: 0 }, yard: { x: 150, z: 150 }, target: { x: 150, z: -150 },
      repair: { x: -150, z: 150 }, sideJob: { x: -150, z: -150 }, sideDrop: { x: 150, z: 100 } } };
  const state = createGame(world, 93), car = state.vehicles[0];
  state.vehicles = [car]; state.crowd = []; state.peds = []; state.city.freeRoam = true;
  state.player.vehicleId = null; state.player.x = 60; state.player.z = 60; car.driver = null;
  state.events = []; state.eventSerial = 0;
  const step = (input: Partial<GameInput> = {}) => stepGame(state, { ...EMPTY_INPUT, ...input }, FIXED_STEP, world);
  const advance = (seconds: number, input: Partial<GameInput> = {}) => {
    for (let i = 0; i < Math.ceil(seconds / FIXED_STEP); i++) step(input);
  };
  return { state, car, world, step, advance };
}
function criticalHit(car: VehicleState, health = 18) {
  ensureVehicleDamage(car); const before = car.health; car.health = health;
  recordVehicleDamage(car, before - health, 0, 1, 'vehicle');
}

test('body damage follows the physical incoming face at every vehicle heading', () => {
  for (const heading of [0, Math.PI / 2, Math.PI, -Math.PI / 2, .7]) {
    const { car } = arena(); car.heading = heading;
    const fx = Math.sin(heading), fz = -Math.cos(heading), rx = -fz, rz = fx;
    for (const [face, dx, dz] of [['front', -fx, -fz], ['rear', fx, fz], ['left', rx, rz], ['right', -rx, -rz]] as const) {
      car.damage = createVehicleDamage(); car.health = 75;
      recordVehicleDamage(car, 25, dx, dz, 'vehicle');
      assert.ok(car.damage[face] > .45, `${face} takes a visible dent at ${heading}`);
      const opposite = face === 'front' ? 'rear' : face === 'rear' ? 'front' : face === 'left' ? 'right' : 'left';
      assert.ok(car.damage[opposite] < .01, 'the opposite panel does not crumple');
    }
  }
});

test('real wall impacts create directional damage and metal impact receipts', () => {
  const { state, car, world, advance } = arena();
  world.obstacles.push({ id: 'test-wall', x: 0, z: -5, width: 30, depth: 1, height: 4 });
  Object.assign(car, { vx: 0, vz: -22, speed: 22 });
  advance(.7);
  assert.ok(car.health < 75 && car.health > 0);
  assert.ok(car.damage && car.damage.front > .45 && car.damage.rear < .01);
  assert.ok(state.events.some(event => event.impact?.targetId === car.id && event.impact.source === 'vehicle'));
  assert.ok(car.z > -3, 'the dent never replaces physical contact with the wall');
});

test('a real weapon hit ignites a critical car, warns its driver, and explodes only once after escape time', () => {
  const { state, car, step, advance } = arena(); car.health = 25;
  Object.assign(state.player, { x: 0, z: 7, heading: 0 }); state.combat.equipped = 'heavy-pistol';
  step({ attack: true, aimX: 0, aimZ: -1 });
  assert.ok(car.damage?.burning, 'a ballistic hit under critical condition ignites the engine');
  assert.ok(state.events.some(event => event.key === 'vehicle_ignited' && event.ref === car.id));
  state.player.x = 60; state.player.z = 60;
  advance(VEHICLE_FIRE_ESCAPE_TIME - .15);
  assert.equal(car.damage.exploded, false, 'the full escape window is honored');
  advance(.2);
  assert.equal(car.damage.exploded, true); assert.equal(car.health, 0);
  const explosion = state.events.find(event => event.key === 'vehicle_exploded');
  assert.ok(explosion && explosion.value! > 7 && explosion.ref === car.id);
  advance(12);
  assert.equal(state.events.filter(event => event.key === 'vehicle_exploded' && event.ref === car.id).length, 1);
});

test('fire warns an occupant before secondary damage and lets them exit normally', () => {
  const { state, car, step } = arena();
  car.driver = 'player'; state.player.vehicleId = car.id; state.player.x = 0; state.player.z = 0;
  criticalHit(car, 20); step();
  assert.ok(state.events.find(event => event.key === 'vehicle_ignited')?.text?.includes('get out'));
  assert.equal(car.health, 20, 'ignition has a two-second secondary damage grace period');
  assert.equal(state.player.health, 100);
  step({ interact: true }); assert.equal(state.player.vehicleId, null);
  assert.ok(Math.hypot(state.player.x - car.x, state.player.z - car.z) > 1);
});

test('explosions respect solid cover and chain reactions get a fresh escape window', () => {
  const { state, car, world, step, advance } = arena();
  const exposed = structuredClone(car), covered = structuredClone(car);
  Object.assign(exposed, { id: 'exposed-car', x: 3.4, z: 0, health: 35, previous: { x: 3.4, z: 0, heading: 0 } });
  Object.assign(covered, { id: 'covered-car', x: -5, z: 0, previous: { x: -5, z: 0, heading: 0 } });
  state.vehicles.push(exposed, covered);
  world.obstacles.push({ id: 'blast-wall', x: -2.5, z: 0, width: .5, depth: 20, height: 4 });
  criticalHit(car); car.damage!.burning = true; car.damage!.fireTime = VEHICLE_FIRE_ESCAPE_TIME - FIXED_STEP / 2;
  step();
  assert.ok(car.damage!.exploded);
  assert.ok(exposed.health < 35 && exposed.vx > 0, 'exposed car takes damage and an outward impulse');
  assert.equal(covered.health, 100); assert.equal(covered.vx, 0);
  assert.equal(exposed.damage!.exploded, false);
  step(); assert.ok(exposed.damage!.burning); assert.ok(exposed.damage!.fireTime < .04);
  advance(7.7); assert.equal(exposed.damage!.exploded, false);
  advance(.4); assert.ok(exposed.damage!.exploded);
  assert.equal(state.events.filter(event => event.key === 'vehicle_exploded').length, 2);
});

test('the real extinguisher cancels a vehicle countdown and repairs restore damaged panels', () => {
  const { state, car, step, advance } = arena(); criticalHit(car, 20);
  car.damage!.burning = true; car.damage!.fireTime = 6.5;
  Object.assign(state.player, { x: 3, z: 0, heading: -Math.PI / 2 });
  state.combat.equipped = 'extinguisher';
  const ammo = state.combat.ammo.extinguisher.magazine;
  step({ attack: true, aimX: -1, aimZ: 0 });
  assert.equal(car.damage!.burning, false); assert.equal(car.damage!.heat, 0);
  assert.equal(state.combat.ammo.extinguisher.magazine, ammo - 1);
  advance(13);
  assert.equal(car.health, 20); assert.equal(car.damage!.exploded, false);
  const panel = car.damage!.front;
  state.combat.equipped = 'repair-kit'; state.combat.cooldown = 0; state.combat.attackHeld = false;
  step({ attack: true, aimX: -1, aimZ: 0 });
  assert.equal(car.health, 65); assert.ok(car.damage!.front < panel);
  car.health = 100; step();
  assert.equal(car.damage!.front, 0); assert.equal(car.damage!.lastHealth, 100);
});

test('legacy low-health cars stay cold, run more slowly, and do not ignite merely by restoring', () => {
  const damaged = arena(), healthy = arena();
  for (const scene of [damaged, healthy]) { scene.car.driver = 'player'; scene.state.player.vehicleId = scene.car.id; }
  damaged.car.health = 10;
  damaged.advance(1.5, { throttle: 1 }); healthy.advance(1.5, { throttle: 1 });
  assert.ok(damaged.car.speed < healthy.car.speed * .65);
  assert.equal(damaged.car.health, 10); assert.equal(damaged.car.damage?.burning, undefined);
  const thermal = stepVehicleThermals(damaged.car, NaN); assert.equal(thermal.explode, false);
});

test('a burning delivery wreck finishes its explosion before safe mission recovery', () => {
  const { state, car, step, advance } = arena();
  state.city.freeRoam = false; state.mission.stage = 'delivery';
  criticalHit(car, 0); car.damage!.burning = true; car.damage!.fireTime = 6;
  step(); assert.equal(state.recoveryTimer, 0, 'mission recovery does not swallow the explosion');
  advance(2.1);
  assert.equal(car.damage!.exploded, true);
  assert.ok(state.events.some(event => event.key === 'vehicle_exploded'));
  assert.ok(state.recoveryTimer > 0, 'the original delivery recovery still follows the wreck');
});

test('an abandoned burning patrol cannot keep spotting and arresting the player', () => {
  const { state, car, step } = arena();
  Object.assign(car, { role: 'police', driver: 'police', siren: true });
  Object.assign(state.player, { x: 3.5, z: 0 });
  Object.assign(state.wanted, { phase: 'pursuit', tier: 1, spawned: true, elapsed: 5, captureTimer: 3.19 });
  criticalHit(car); step();
  assert.equal(car.driver, null); assert.equal(car.role, 'parked'); assert.equal(car.siren, false);
  assert.equal(state.recoveryTimer, 0); assert.ok(state.wanted.captureTimer < 3.19);
  assert.ok(state.wanted.lostTimer > 0, 'the burning empty patrol is no longer an observer');
});

test('failure recovery breaks a saved fire-and-blocked-exit loop without repairing the car', () => {
  const { state, car, world, advance } = arena();
  world.obstacles = [{ id: 'east', x: 2, z: 0, width: .5, depth: 8, height: 4 },
    { id: 'west', x: -2, z: 0, width: .5, depth: 8, height: 4 },
    { id: 'north', x: 0, z: -3, width: 5, depth: .5, height: 4 },
    { id: 'south', x: 0, z: 3, width: 5, depth: .5, height: 4 }];
  Object.assign(state.player, { x: 0, z: 0, vehicleId: car.id }); car.driver = 'player';
  criticalHit(car, 1); car.damage!.burning = true; car.damage!.fireTime = 7.9;
  captureCheckpoint(state, world);
  advance(10);
  const recovered = state.vehicles.find(vehicle => vehicle.id === car.id)!;
  assert.equal(state.events.filter(event => event.key === 'vehicle_exploded').length, 1);
  assert.equal(state.mission.failures, 1); assert.equal(state.recoveryTimer, 0);
  assert.equal(recovered.health, 1); assert.ok(recovered.damage!.front > .8);
  assert.equal(recovered.damage!.burning, false); assert.equal(state.checkpoint.vehicle.damage!.burning, false);
  assert.ok(state.events.find(event => event.key === 'checkpoint_recovered')?.text?.includes('fires are out'));
});
