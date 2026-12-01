import test from 'node:test';
import assert from 'node:assert/strict';
import { createM03ChapterState } from '../game/core/chapter';
import { captureCheckpoint, interact, resetCheckpoint } from '../game/core/simulation';
import { restoreSave, serializeSave } from '../game/core/save';
import { vehicleBounds } from '../game/core/vehicle-footprint';
import { canSpawnVehicle, defaultVehicleModel, resolveVehicleModel, vehicleDefinition, vehicleSpec } from '../game/vehicle-catalog';
import type { GameState, VehicleSnapshot } from '../game/core/types';
import { WORLD } from '../game/world';

const chapterFleet = [
  ['crown', 'crown-fleet'], ['m01-recovery', 'tess-hatch'], ['m02-freight', 'breakwater-freight'],
] as const;
function assertAuthoredFleet(state: GameState): void {
  for (const [entityId, modelId] of chapterFleet) {
    const car = state.vehicles.find(vehicle => vehicle.id === entityId)!;
    const model = vehicleDefinition(modelId)!;
    assert.equal(car.modelId, modelId, `${entityId}: use the authored chapter model`);
    assert.equal(car.name, model.name, `${entityId}: derive the authored display name`);
    assert.equal(car.kind, model.kind);
    assert.equal(car.color, model.spec.color);
    assert.equal(car.role, 'mission', `${entityId}: identity must not change the mission role`);
    assert.equal(car.driver, null); assert.equal(car.siren, false);
    assert.equal(vehicleSpec(car), model.spec, `${entityId}: physics resolves through its model`);
    assert.equal(resolveVehicleModel(car).damageResistance, model.damageResistance);
    const bounds = vehicleBounds({ ...car, heading: 0 });
    assert.ok(Math.abs(bounds.maxX - bounds.minX - model.spec.width) < 1e-9);
    assert.ok(Math.abs(bounds.maxZ - bounds.minZ - model.spec.length) < 1e-9);
    assert.equal(canSpawnVehicle(modelId, { source: 'traffic' }), false);
    assert.equal(canSpawnVehicle(modelId, { source: 'parked' }), false);
  }
  const snapshots = [state.checkpoint.targetVehicle, ...(state.checkpoint.campaignVehicles ?? [])];
  for (const [entityId, modelId] of chapterFleet) assert.equal(snapshots.find(car => car?.id === entityId)?.modelId, modelId);
}

test('a fresh M03 chapter authors the Crown, Tess and freight models before restoring its checkpoint', () => {
  const state = createM03ChapterState(WORLD);
  assertAuthoredFleet(state);
  assert.equal(state.checkpoint.vehicle.modelId, defaultVehicleModel('compact').id);
  assert.equal(state.campaign.stage, 'm03_offer');
  assert.equal(state.vehicles.find(car => car.id === 'm01-recovery')!.health, 62);
  assert.equal(state.player.vehicleId, null);
  assert.equal(state.vehicles.some(car => car.driver === 'rival'), false, 'the completed harbor chapter does not restart its interception');
});

test('chapter checkpoint retries, serialization and the M03 briefing retain authored vehicle identities', () => {
  let state = createM03ChapterState(WORLD);
  const originalCash = state.player.cash, originalLedger = [...state.rewardLedger];
  state = restoreSave(serializeSave(state), WORLD);
  assertAuthoredFleet(state);
  resetCheckpoint(state, WORLD); assertAuthoredFleet(state);
  interact(state, WORLD); assert.equal(state.campaign.stage, 'm03_reach_worker');
  captureCheckpoint(state, WORLD);
  state = restoreSave(serializeSave(state), WORLD);
  assertAuthoredFleet(state);
  assert.equal(state.campaign.stage, 'm03_reach_worker');
  assert.equal(state.player.cash, originalCash); assert.deepEqual(state.rewardLedger, originalLedger);
});

test('actual older chapter snapshots without model identity still migrate to the original archetypes', () => {
  const data = JSON.parse(serializeSave(createM03ChapterState(WORLD)));
  const snapshots: VehicleSnapshot[] = [data.checkpoint.vehicle, data.checkpoint.targetVehicle, ...data.checkpoint.campaignVehicles];
  for (const snapshot of snapshots) delete snapshot.modelId;
  let restored = restoreSave(JSON.stringify(data), WORLD);
  for (let round = 0; round < 2; round++) {
    for (const [entityId] of chapterFleet) {
      const car = restored.vehicles.find(vehicle => vehicle.id === entityId)!;
      const legacy = defaultVehicleModel(car.kind);
      assert.equal(car.modelId, legacy.id, `${entityId}: a genuine legacy save retains its migration`);
      assert.equal(car.name, legacy.name); assert.equal(vehicleSpec(car), legacy.spec);
      assert.equal(car.role, 'mission'); assert.equal(car.driver, null);
    }
    assert.equal(restored.campaign.stage, 'm03_offer');
    restored = restoreSave(serializeSave(restored), WORLD);
  }
});
