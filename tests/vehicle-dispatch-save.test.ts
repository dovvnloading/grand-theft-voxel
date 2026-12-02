import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { activeVehicle, captureCheckpoint, interact } from '../game/core/simulation';
import { restoreSave, serializeSave, SaveValidationError } from '../game/core/save';
import type { GameState } from '../game/core/types';
import { DENNY_DESK } from '../game/content';
import { TEST_CAR } from '../game/siren-test';
import { defaultVehicleModel } from '../game/vehicle-catalog';
import { WORLD } from '../game/world';
import { beside } from './helpers/prologue';

// Golden saves written by unmodified main at aa7dadb, before vehicle models.
const fixture = (file: string): string => readFileSync(new URL(`./fixtures/dispatch-save-v1/${file}.json`, import.meta.url), 'utf8');
const mutate = (file: string, change: (cp: any) => void): string => {
  const data = JSON.parse(fixture(file)); change(data.checkpoint); return JSON.stringify(data);
};
function reloads(raw: string, check: (state: GameState) => void): GameState {
  let state = restoreSave(raw, WORLD);
  for (let retry = 0; retry < 3; retry++) {
    check(state); captureCheckpoint(state, WORLD); state = restoreSave(serializeSave(state), WORLD);
  }
  check(state); return state;
}

test('dispatch-era accepted slips migrate to a model-aware active ticket and pay exactly once', () => {
  for (const file of ['dispatch-active-driving', 'dispatch-active-on-foot']) {
    const before = JSON.parse(fixture(file)).checkpoint, legacy = before.sideVehicle;
    assert.equal(Object.hasOwn(before, 'sideJob'), false, `${file}: genuine pre-ticket shape`);
    const state = reloads(fixture(file), restored => {
      assert.equal(restored.sideJob.active, true, file); assert.equal(restored.sideJob.carId, legacy.id, file);
      const side = restored.vehicles.find(car => car.id === legacy.id)!;
      assert.equal(side.modelId, defaultVehicleModel(legacy.kind).id, `${file}: legacy kind resolves to its original model`);
      for (const key of ['x', 'z', 'heading', 'health', 'color'] as const) assert.equal(side[key], legacy[key], `${file}: ${key}`);
      assert.equal(restored.player.cash, before.cash); assert.deepEqual(restored.rewardLedger, before.rewardLedger);
    });
    // The upgraded checkpoint carries explicit ticket state from now on.
    assert.equal(state.checkpoint.sideJob!.active, true); assert.equal(state.checkpoint.sideVehicle!.modelId, defaultVehicleModel(legacy.kind).id);
    // Finish the delivery: one payment, then the next ticket is issued.
    const side = state.vehicles.find(car => car.id === legacy.id)!;
    if (state.player.vehicleId !== side.id) { Object.assign(state.player, { vehicleId: null, x: side.x + 3, z: side.z }); interact(state, WORLD); }
    assert.equal(state.player.vehicleId, side.id, `${file}: the slip lets Mara collect the car`);
    Object.assign(side, WORLD.locations.yard, { health: 100, speed: 0, vx: 0, vz: 0 }); Object.assign(state.player, WORLD.locations.yard);
    interact(state, WORLD);
    assert.equal(state.sideJob.completed, 1); assert.equal(state.sideJob.active, false); assert.equal(state.player.cash, before.cash + 175);
    const again = restoreSave(serializeSave(state), WORLD); interact(again, WORLD);
    assert.equal(again.player.cash, before.cash + 175); assert.equal(again.rewardLedger.filter(id => id === 'repo_pay_0').length, 1);
  }
});

test('dispatch-era slips reject contradictory identities, modern shapes without ticket state and overlapping work', () => {
  const file = 'dispatch-active-driving';
  const cases: [string, (cp: any) => void, RegExp][] = [
    ['stale ticket number', cp => { cp.sideVehicle.id = 'side-3'; cp.vehicle.id = 'side-3'; cp.playerPose.vehicleId = 'side-3'; }, /dispatch vehicle is invalid/],
    ['model-aware vehicle without a ticket', cp => { cp.sideVehicle.modelId = defaultVehicleModel(cp.sideVehicle.kind).id; }, /no ticket state/],
    ['diverging copies of the same car', cp => { cp.sideVehicle.health = 40; }, /shared vehicle snapshots disagree/],
    ['open-city overlap', cp => { cp.city.freeRoam = true; }, /overlaps unavailable work/],
  ];
  for (const [label, change, message] of cases) {
    assert.throws(() => restoreSave(mutate(file, change), WORLD), (error: unknown) => error instanceof SaveValidationError && message.test(error.message), label);
  }
});

test('the dispatch-era Crown recovery floor migrates without a saved pose', () => {
  const before = JSON.parse(fixture('crown-escape-floor-1')).checkpoint;
  assert.equal(before.vehicle.health, 1); assert.ok(before.targetVehicle.health < 1); assert.equal(Object.hasOwn(before, 'playerPose'), false);
  reloads(fixture('crown-escape-floor-1'), state => {
    assert.equal(activeVehicle(state)!.id, 'crown'); assert.equal(activeVehicle(state)!.modelId, 'crown-regent');
    assert.equal(activeVehicle(state)!.health, 1); assert.equal(state.checkpoint.targetVehicle!.health, 1);
    assert.equal(state.mission.stage, 'escape');
  });
  // Only that exact historical floor migrates; other differences still reject.
  for (const change of [(cp: any) => { cp.vehicle.health = 2; }, (cp: any) => { cp.targetVehicle.x += .01; }]) {
    assert.throws(() => restoreSave(mutate('crown-escape-floor-1', change), WORLD), SaveValidationError);
  }
});

test('a dispatch-era pending signed ticket keeps the parked Aster and continues at Denny’s desk', () => {
  const before = JSON.parse(fixture('delivery-ticket-pending')).checkpoint;
  const state = reloads(fixture('delivery-ticket-pending'), restored => {
    assert.equal(restored.mission.stage, 'ticket');
    const starter = restored.vehicles.find(car => car.id === 'starter')!;
    assert.equal(starter.modelId, 'aster-hatch'); assert.equal(starter.x, before.deliveryVehicle.x); assert.equal(starter.z, before.deliveryVehicle.z);
  });
  beside(state, DENNY_DESK); interact(state, WORLD); assert.equal(state.mission.stage, 'collect');
  assert.equal(restoreSave(serializeSave(state), WORLD).mission.stage, 'collect');
});

test('a dispatch-era Siren Test keeps Tess’s coupe, and a pending ticket does not count as overlapping work', () => {
  const state = reloads(fixture('siren-test-in-progress'), restored => {
    assert.equal(restored.campaign.testGate, 0); assert.equal(restored.player.vehicleId, TEST_CAR);
    assert.equal(activeVehicle(restored)!.modelId, 'vandal-gt');
  });
  // The new writer records the issued-but-uncollected ticket alongside the test.
  captureCheckpoint(state, WORLD);
  assert.equal(state.checkpoint.sideJob!.active, false); assert.ok(state.checkpoint.sideVehicle, 'pending ticket is retained');
  assert.doesNotThrow(() => restoreSave(serializeSave(state), WORLD));
  // An accepted ticket during the test is contradictory.
  const raw = JSON.parse(serializeSave(state)); raw.checkpoint.sideJob.active = true;
  assert.throws(() => restoreSave(JSON.stringify(raw), WORLD), (error: unknown) => error instanceof SaveValidationError && /overlaps the circuit/.test(error.message));
});
