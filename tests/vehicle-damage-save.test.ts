import test from 'node:test';
import assert from 'node:assert/strict';
import { activeVehicle, captureCheckpoint, interact } from '../game/core/simulation';
import { createCityExplorationState } from '../game/core/chapter';
import { restoreSave, SaveValidationError, serializeSave } from '../game/core/save';
import { createVehicleDamage, recordVehicleDamage, stepVehicleThermals } from '../game/core/vehicle-damage';
import { WORLD } from '../game/world';
import { rememberParked } from '../game/core/bellwether';
import { bellwetherShift } from './helpers/bellwether-shift';
import { HOME } from '../game/safehouse';

test('directional dents survive save and restore without sharing mutable checkpoint state', () => {
  const state = createCityExplorationState(WORLD), car = activeVehicle(state)!;
  car.damage = createVehicleDamage(); car.health = 58;
  recordVehicleDamage(car, 42, 1, 0, 'vehicle');
  captureCheckpoint(state, WORLD);
  const restored = restoreSave(serializeSave(state), WORLD), saved = activeVehicle(restored)!;
  assert.deepEqual(saved.damage, car.damage);
  assert.notEqual(saved.damage, restored.checkpoint.vehicle.damage);
  saved.damage!.front = 1;
  assert.notEqual(saved.damage!.front, restored.checkpoint.vehicle.damage!.front);
});

test('saving a burning car preserves its remaining escape time rather than restarting the fuse', () => {
  const state = createCityExplorationState(WORLD), car = activeVehicle(state)!;
  car.damage = createVehicleDamage(); car.health = 23;
  recordVehicleDamage(car, 77, 0, 1, 'vehicle');
  stepVehicleThermals(car, 2);
  assert.ok(car.damage.burning);
  captureCheckpoint(state, WORLD);
  const restored = activeVehicle(restoreSave(serializeSave(state), WORLD))!;
  assert.equal(restored.damage?.burning, true);
  assert.equal(restored.damage?.fireTime, 2);
  assert.equal(restored.damage?.heat, 1);
  assert.equal(stepVehicleThermals(restored, 1).explode, false);
  assert.equal(restored.damage?.fireTime, 3);
});

test('malformed vehicle damage is rejected instead of poisoning geometry and thermal timers', () => {
  const state = createCityExplorationState(WORLD), car = activeVehicle(state)!;
  car.damage = createVehicleDamage(); captureCheckpoint(state, WORLD);
  const raw = JSON.parse(serializeSave(state));
  for (const [key, invalid] of [['front', 2], ['heat', -1], ['fireTime', -10], ['suppression', 100], ['lastHealth', 7], ['burning', 'yes'], ['exploded', true]] as const) {
    const corrupted = structuredClone(raw);
    corrupted.checkpoint.vehicle.damage[key] = invalid;
    assert.throws(() => restoreSave(JSON.stringify(corrupted), WORLD), SaveValidationError, key);
  }
});

test('county parking retains the same damaged panels as the street vehicle after reloading', () => {
  const state = bellwetherShift(), car = state.vehicles.find(vehicle => vehicle.id === 'starter')!;
  car.damage = createVehicleDamage(); car.health = 64;
  recordVehicleDamage(car, 36, -1, 0, 'vehicle');
  rememberParked(state, car); captureCheckpoint(state, WORLD);
  const restored = restoreSave(serializeSave(state), WORLD);
  assert.deepEqual(restored.county.parked?.damage, car.damage);
  assert.deepEqual(restored.vehicles.find(vehicle => vehicle.id === car.id)?.damage, car.damage);
});

test('garage entry cannot remove a burning car from the active fire simulation', () => {
  const state = createCityExplorationState(WORLD), car = activeVehicle(state)!;
  state.safehouse.stage = 'home';
  Object.assign(car, HOME.bay, { heading: Math.PI, health: 23, speed: 0, vx: 0, vz: 0, damage: createVehicleDamage(23) });
  Object.assign(state.player, HOME.bay);
  car.damage!.heat = 1; car.damage!.burning = true;
  interact(state, WORLD);
  assert.equal(state.safehouse.garage, null);
  assert.equal(state.safehouse.inside, null);
  assert.ok(state.vehicles.includes(car));
  assert.equal(car.damage!.burning, true);
});
