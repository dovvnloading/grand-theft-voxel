import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../game/core/simulation';
import { createVehicleDamage } from '../game/core/vehicle-damage';
import { nearestVehicleFire, vehicleFeedback } from '../game/vehicle-feedback';
import { VEHICLE_CATALOG } from '../game/vehicle-catalog';
import { WORLD } from '../game/world';

test('the entire fleet has bounded revs, real reverse, stopped engines and side-slip feedback', () => {
  const car = createGame(WORLD).vehicles[0];
  for (const model of VEHICLE_CATALOG) {
    Object.assign(car, { kind: model.kind, modelId: model.id, health: 100, driver: 'player', heading: 0, damage: undefined });
    for (const fraction of [0, .1, .22, .5, .8, 1]) {
      car.vx = 0; car.vz = -model.spec.topSpeed * fraction;
      const clean = vehicleFeedback(car, .8);
      assert.ok(clean.rpm > 0 && clean.rpm <= clean.redline, model.id);
      assert.equal(clean.tireSlip, 0, model.id);
    }
    car.vx = 5; car.vz = -12;
    assert.ok(vehicleFeedback(car).tireSlip > .5, `${model.id}: a real slide is audible without handbrake input`);
    car.vx = 0; car.vz = model.spec.reverseSpeed * .6;
    assert.equal(vehicleFeedback(car).gear, 'R', model.id);
    car.health = 0;
    assert.equal(vehicleFeedback(car).rpm, 0, `${model.id}: a wreck cannot keep revving`);
  }
});

test('automatic upshifts audibly drop revs and are independent of render frame rate', () => {
  const car = createGame(WORLD).vehicles[0], top = VEHICLE_CATALOG.find(model => model.id === car.modelId)!.spec.topSpeed;
  car.heading = 0; car.vx = 0; car.vz = -top * .189;
  const before = vehicleFeedback(car, 1);
  car.vz = -top * .191;
  const after = vehicleFeedback(car, 1);
  assert.equal(before.gear, '1'); assert.equal(after.gear, '2');
  assert.ok(after.rpm < before.rpm * .7);
  assert.deepEqual(vehicleFeedback(car, 1), after);
});

test('only the nearest audible vehicle fire is mixed and extinguishing immediately releases it', () => {
  const cars = createGame(WORLD).vehicles.slice(0, 3);
  cars.forEach((car, i) => { car.x = 5 + i * 7; car.z = 0; car.damage = createVehicleDamage(20); car.damage.burning = true; car.damage.heat = 1; });
  const listener = { x: 0, z: 0 };
  assert.equal(nearestVehicleFire(cars, listener)?.x, 5);
  cars[0].damage!.burning = false;
  assert.equal(nearestVehicleFire(cars, listener)?.x, 12);
  assert.equal(nearestVehicleFire(cars, { x: 500, z: 500 }), undefined);
  assert.equal(nearestVehicleFire([], listener), undefined);
});
