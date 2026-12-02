import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD } from '../game/world';
import { createGame, EMPTY_INPUT, FIXED_STEP, stepGame } from '../game/core/simulation';
import { vehicleSpec } from '../game/vehicle-catalog';

test('curb parking leaves real traffic room to pass and continue through a complete street loop', () => {
  for (const [trafficId, parkedId, modelId] of [
    ['traffic-14', 'city-parked-4', 'union-panel'],
    ['traffic-20', 'city-parked-8', 'ferry-connector'],
    ['traffic-25', 'city-parked-11', 'aster-hatch'],
  ]) {
    const state = createGame(WORLD, 1);
    state.city.freeRoam = true;
    const car = state.vehicles.find(vehicle => vehicle.id === trafficId)!;
    const parked = state.vehicles.find(vehicle => vehicle.id === parkedId)!;
    assert.ok(car && parked, 'the seeded city contains the regression pair');
    assert.equal(car.modelId, modelId);
    // Keep the authored models, street loop, scenery and curb position. Isolate
    // the obstruction so a queue or another district cannot obscure the result.
    state.vehicles = state.vehicles.filter(vehicle => vehicle === car || vehicle === parked || vehicle.id === state.player.vehicleId);
    const initialParked = { x: parked.x, z: parked.z };
    let routeIndex = car.routeIndex, waypoints = 0, passed = false;
    for (let frame = 0; frame < 60 * 60; frame++) {
      stepGame(state, EMPTY_INPUT, FIXED_STEP, WORLD);
      if (car.routeIndex !== routeIndex) { waypoints++; routeIndex = car.routeIndex; }
      if (car.z < parked.z - (vehicleSpec(car).length + vehicleSpec(parked).length) / 2) passed = true;
      assert.equal(car.health, 100, `${modelId}: passes without collision damage`);
      assert.ok(Math.hypot(parked.x - initialParked.x, parked.z - initialParked.z) < .01,
        `${modelId}: passes without pushing the parked car out of its way`);
    }
    assert.ok(passed, `${modelId}: physically clears the parked car`);
    assert.ok(waypoints >= 4, `${modelId}: continues through a complete street loop instead of oscillating`);
  }
});
