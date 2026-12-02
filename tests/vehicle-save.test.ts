import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCityExplorationState, createM03ChapterState } from '../game/core/chapter';
import { activeVehicle, captureCheckpoint, createGame, interact } from '../game/core/simulation';
import { restoreSave, serializeSave, SaveValidationError } from '../game/core/save';
import type { GameState, VehicleKind, VehicleState } from '../game/core/types';
import { CITY_CONTRACTS } from '../game/city-activities';
import { VEHICLE_CATALOG, defaultVehicleModel, vehicleDefinition, resolveVehicleModel, type VehicleDefinition } from '../game/vehicle-catalog';
import { WORLD } from '../game/world';
import { takeTarget } from './helpers/prologue';

// Golden saves captured by the unmodified captureCheckpoint + serializeSave at
// 8a5502f898bfe5019e1732af85206ed57cf62a1f. That commit's restoreSave accepts all
// four; the three 1% cases were rejected by PR head 680813c before this repair.
const legacyCrownFixtures = [
  { file: 'crown-player-floor-1', floor: 1, vehicle: 'crown' },
  { file: 'crown-courier-floor-1', floor: 1, vehicle: 'starter' },
  { file: 'crown-companion-floor-1', floor: 1, vehicle: 'crown' },
  { file: 'crown-player-floor-35', floor: 35, vehicle: 'crown' },
] as const;
const legacyCrownSave = (file: string): string => readFileSync(new URL(`./fixtures/vehicle-save-v1/${file}.json`, import.meta.url), 'utf8');

function useModel(car: VehicleState, model: VehicleDefinition): void {
  Object.assign(car, { modelId: model.id, kind: model.kind, name: model.name, color: 0x92a4b6, health: 73, speed: 0, vx: 0, vz: 0 });
}
function roundTrip(state: GameState): GameState {
  captureCheckpoint(state, WORLD);
  return restoreSave(serializeSave(state), WORLD);
}
function courierState(model: VehicleDefinition): GameState {
  const state = createCityExplorationState(WORLD), car = activeVehicle(state)!;
  const contract = CITY_CONTRACTS.find(item => item.kind === 'courier')!;
  useModel(car, model); Object.assign(car, contract.start); Object.assign(state.player, contract.start);
  state.city.trackedContractId = contract.id;
  interact(state, WORLD);
  assert.equal(state.city.active?.vehicleId, car.id, `${model.id}: courier can start with its actual transport`);
  return state;
}
function companionState(model: VehicleDefinition): GameState {
  const state = createM03ChapterState(WORLD); interact(state, WORLD);
  assert.equal(state.campaign.stage, 'm03_reach_worker');
  const car = state.vehicles.find(vehicle => vehicle.id === 'starter')!;
  useModel(car, model);
  Object.assign(car, { x: 160, z: 80, heading: Math.PI / 2, driver: 'player' });
  Object.assign(state.player, { x: car.x, z: car.z, heading: car.heading, vehicleId: car.id });
  Object.assign(state.campaign, { stage: 'm03_return', workerRecruited: true, m03Approach: 'quiet' });
  const worker = state.peds.find(actor => actor.role === 'worker')!;
  Object.assign(worker, { x: car.x, z: car.z, heading: car.heading, mode: 'riding', vehicleId: car.id });
  for (const guard of state.peds.filter(actor => actor.role === 'guard')) guard.mode = 'retreat';
  return state;
}

test('every model preserves identity, paint, condition, and derived name through a real checkpoint', () => {
  for (const model of VEHICLE_CATALOG) {
    for (const health of [.5, 73, 100]) {
      const state = createCityExplorationState(WORLD), car = activeVehicle(state)!;
      useModel(car, model); car.health = health;
      const restored = roundTrip(state), saved = activeVehicle(restored)!;
      assert.equal(saved.modelId, model.id, model.id);
      assert.equal(saved.kind, model.kind, model.id);
      assert.equal(saved.name, model.name, model.id);
      assert.equal(saved.health, Math.max(1, health), model.id);
      assert.equal(saved.color, 0x92a4b6, model.id);
      assert.equal(resolveVehicleModel(saved), model);
      assert.equal(restored.checkpoint.vehicle.modelId, model.id);
      assert.equal(car.health, health, 'checkpoint recovery floors do not repair the live vehicle');
    }
  }
});

test('every model survives as an unattended city contract transport', () => {
  for (const model of VEHICLE_CATALOG) {
    const state = courierState(model), car = activeVehicle(state)!;
    // The transport is retained independently when Mara continues on foot.
    state.player.vehicleId = null; state.player.x = car.x + model.spec.width / 2 + 2;
    car.driver = null;
    const restored = roundTrip(state), retained = restored.vehicles.find(item => item.id === car.id)!;
    assert.equal(restored.player.vehicleId, null, model.id);
    assert.equal(restored.city.active!.vehicleId, car.id, model.id);
    assert.equal(restored.checkpoint.cityVehicle!.modelId, model.id, model.id);
    assert.equal(retained.modelId, model.id, model.id);
    assert.equal(retained.health, 73, model.id);
    assert.equal(retained.name, model.name, model.id);
  }
});

test('every passenger-capable model preserves the riding companion and shared vehicle identity', () => {
  for (const model of VEHICLE_CATALOG.filter(item => item.seats >= 2)) {
    for (const health of [.5, 73]) {
      const state = companionState(model); activeVehicle(state)!.health = health;
      const restored = roundTrip(state);
      assert.equal(restored.peds.find(actor => actor.role === 'worker')!.vehicleId, 'starter', model.id);
      assert.equal(restored.checkpoint.companionVehicle!.modelId, model.id, model.id);
      assert.equal(activeVehicle(restored)!.modelId, model.id, model.id);
      assert.equal(activeVehicle(restored)!.health, Math.max(1, health), model.id);
    }
  }
});

test('all critically damaged courier models survive repeated saves while another vehicle is retained', () => {
  for (const model of VEHICLE_CATALOG) {
    let state = courierState(model);
    const cargo = activeVehicle(state)!, other = state.vehicles.find(car => car.id === 'parked-coupe')!;
    cargo.health = .5; cargo.driver = null; other.driver = 'player';
    Object.assign(state.player, { vehicleId: other.id, x: other.x, z: other.z, heading: other.heading });
    const expectedDamage = state.city.active!.damageTaken + state.city.active!.lastHealth - cargo.health;
    for (let retry = 0; retry < 3; retry++) {
      state = roundTrip(state);
      assert.equal(activeVehicle(state)!.id, other.id, model.id);
      assert.equal(state.city.active!.vehicleId, cargo.id, model.id);
      assert.equal(state.checkpoint.cityVehicle!.modelId, model.id, model.id);
      assert.equal(state.vehicles.find(car => car.id === cargo.id)!.health, 1, model.id);
      assert.equal(state.city.active!.lastHealth, 1, model.id);
      assert.equal(state.city.active!.damageTaken, expectedDamage, `${model.id}: no repeated damage from recovery floors`);
      assert.equal(state.city.totalEarned, 0);
    }
  }
});

test('legacy version-one saves normalize missing model IDs for all archetypes', () => {
  for (const kind of ['compact', 'sedan', 'coupe', 'van', 'patrol'] as VehicleKind[]) {
    const data = JSON.parse(serializeSave(createCityExplorationState(WORLD)));
    Object.assign(data.checkpoint.vehicle, { id: 'legacy-transport', kind, health: 46, color: 0x7d4a32 });
    data.checkpoint.playerPose.vehicleId = 'legacy-transport';
    for (const snapshot of [data.checkpoint.vehicle, data.checkpoint.targetVehicle, ...(data.checkpoint.campaignVehicles ?? [])]) if (snapshot) delete snapshot.modelId;
    const restored = restoreSave(JSON.stringify(data), WORLD), car = activeVehicle(restored)!;
    assert.equal(car.modelId, defaultVehicleModel(kind).id);
    assert.equal(car.name, defaultVehicleModel(kind).name);
    assert.equal(car.health, 46); assert.equal(car.color, 0x7d4a32);
    assert.equal(restored.checkpoint.targetVehicle!.modelId, 'crown-regent');
    assert.equal(restoreSave(serializeSave(restored), WORLD).checkpoint.vehicle.modelId, car.modelId, 'migrated saves remain readable');
  }
});

test('saved traffic entity IDs restore their saved model instead of a newly seeded ambient model', () => {
  const state = createCityExplorationState(WORLD), car = state.vehicles.find(item => item.role === 'traffic')!;
  const replacement = VEHICLE_CATALOG.find(model => model.id !== car.modelId && model.kind !== car.kind)!;
  activeVehicle(state)!.driver = null; useModel(car, replacement);
  car.driver = 'player'; car.role = 'parked';
  Object.assign(state.player, { vehicleId: car.id, x: car.x, z: car.z, heading: car.heading });
  const restored = roundTrip(state);
  assert.equal(activeVehicle(restored)!.id, car.id);
  assert.equal(activeVehicle(restored)!.modelId, replacement.id);
  assert.equal(activeVehicle(restored)!.name, replacement.name);
});

test('unknown, malformed, mismatched, or substituted story model IDs are rejected', () => {
  const raw = serializeSave(createCityExplorationState(WORLD));
  for (const modelId of ['missing-model', 'constructor', '__proto__', null, 1, {}, 'union-panel']) {
    const data = JSON.parse(raw); data.checkpoint.vehicle.modelId = modelId;
    assert.throws(() => restoreSave(JSON.stringify(data), WORLD), SaveValidationError, `reject ${JSON.stringify(modelId)}`);
  }
  const sameKind = VEHICLE_CATALOG.find(model => model.kind === 'sedan' && !['crown-regent', 'crown-fleet'].includes(model.id))!;
  const data = JSON.parse(raw); data.checkpoint.targetVehicle.modelId = sameKind.id;
  assert.throws(() => restoreSave(JSON.stringify(data), WORLD), SaveValidationError, 'Crown identity cannot become another sedan');
  const chapter = JSON.parse(serializeSave(createM03ChapterState(WORLD)));
  chapter.checkpoint.campaignVehicles[0].modelId = VEHICLE_CATALOG.find(model => model.kind === 'compact' && !['aster-hatch', 'tess-hatch'].includes(model.id))!.id;
  assert.throws(() => restoreSave(JSON.stringify(chapter), WORLD), SaveValidationError, 'recovery identity cannot become another compact');
});

test('duplicate city and companion snapshots must agree on model identity after legacy normalization', () => {
  const alternate = VEHICLE_CATALOG.find(model => model.kind === 'compact' && model.id !== 'aster-hatch' && model.seats >= 2)!;
  for (const [state, field] of [[courierState(alternate), 'cityVehicle'], [companionState(alternate), 'companionVehicle']] as const) {
    captureCheckpoint(state, WORLD);
    const raw = serializeSave(state);
    for (const missing of ['vehicle', field]) {
      const data = JSON.parse(raw); delete data.checkpoint[missing].modelId;
      assert.throws(() => restoreSave(JSON.stringify(data), WORLD), SaveValidationError, `${field}: missing ID cannot conceal a conflicting model`);
    }
    const legacy = JSON.parse(raw);
    delete legacy.checkpoint.vehicle.modelId; delete legacy.checkpoint[field].modelId;
    assert.equal(restoreSave(JSON.stringify(legacy), WORLD).checkpoint.vehicle.modelId, 'aster-hatch', 'wholly legacy duplicates migrate consistently');
  }
});

test('Crown duplicates agree and one-seat vehicles cannot be restored with passengers', () => {
  const state = createCityExplorationState(WORLD), crown = state.vehicles.find(car => car.id === 'crown')!;
  activeVehicle(state)!.driver = null; crown.driver = 'player';
  Object.assign(state.player, { vehicleId: crown.id, x: crown.x, z: crown.z, heading: crown.heading });
  captureCheckpoint(state, WORLD);
  const data = JSON.parse(serializeSave(state));
  data.checkpoint.targetVehicle.modelId = data.checkpoint.vehicle.modelId === 'crown-fleet' ? 'crown-regent' : 'crown-fleet';
  assert.throws(() => restoreSave(JSON.stringify(data), WORLD), SaveValidationError);
  const single = VEHICLE_CATALOG.find(model => model.seats === 1)!;
  assert.ok(single, 'the fleet includes single-seat equipment');
  captureCheckpoint(state, WORLD);
  const carrying = companionState(single); captureCheckpoint(carrying, WORLD);
  assert.throws(() => restoreSave(serializeSave(carrying), WORLD), SaveValidationError);
});

test('legacy damaged Crown recovery preserves the old 35-percent occupied-vehicle floor', () => {
  // Reach the Crown through the real opening, then reproduce the 8a5502f writer's
  // pose-less P00 record: player copy floored to 35%, target at live condition.
  const state = takeTarget(); assert.equal(activeVehicle(state)!.id, 'crown');
  activeVehicle(state)!.health = 17; captureCheckpoint(state, WORLD);
  const data = JSON.parse(serializeSave(state));
  delete data.checkpoint.vehicle.modelId; delete data.checkpoint.targetVehicle.modelId; delete data.checkpoint.playerPose;
  data.checkpoint.vehicle.health = 35; data.checkpoint.targetVehicle.health = 17;
  const restored = restoreSave(JSON.stringify(data), WORLD);
  assert.equal(activeVehicle(restored)!.modelId, 'crown-regent');
  assert.equal(activeVehicle(restored)!.health, 35); assert.equal(restored.checkpoint.targetVehicle!.health, 35);
  assert.doesNotThrow(() => restoreSave(serializeSave(restored), WORLD));
});

test('actual old-serializer Crown player, unattended courier, and companion saves retain their recovery floors', () => {
  for (const fixture of legacyCrownFixtures) {
    const raw = legacyCrownSave(fixture.file), before = JSON.parse(raw).checkpoint;
    assert.ok(before.targetVehicle.health < fixture.floor, `${fixture.file}: genuine differing recovery copies`);
    for (const car of [before.vehicle, before.targetVehicle, before.cityVehicle, before.companionVehicle]) {
      if (car) assert.equal(Object.hasOwn(car, 'modelId'), false, `${fixture.file}: pre-model snapshot`);
    }
    let restored = restoreSave(raw, WORLD);
    for (let retry = 0; retry < 3; retry++) {
      assert.equal(activeVehicle(restored)!.id, fixture.vehicle, fixture.file);
      const crown = restored.vehicles.find(car => car.id === 'crown')!;
      assert.equal(crown.modelId, 'crown-regent', fixture.file);
      assert.equal(crown.health, fixture.floor, fixture.file);
      assert.equal(restored.checkpoint.targetVehicle!.health, fixture.floor);
      for (const field of ['x', 'z', 'heading', 'color'] as const) assert.equal(crown[field], before.targetVehicle[field], `${fixture.file}: ${field}`);
      assert.equal(restored.player.cash, before.cash);
      assert.deepEqual(restored.rewardLedger, before.rewardLedger);
      // Pre-Siren Test campaigns gain only the untouched defaults of the chapters after them.
      assert.deepEqual(restored.campaign, { ...before.campaign, testGate: -1, testTime: 0, testBest: 0, testSport: false, courtesy: 'locked' });
      if (before.cityVehicle) {
        assert.equal(restored.city.active!.vehicleId, 'crown');
        assert.equal(restored.city.active!.lastHealth, 1);
        assert.equal(restored.city.active!.damageTaken, before.city.active.damageTaken);
      }
      if (before.companionVehicle) assert.equal(restored.peds.find(actor => actor.role === 'worker')!.vehicleId, 'crown');
      captureCheckpoint(restored, WORLD);
      restored = restoreSave(serializeSave(restored), WORLD);
    }
  }
});

test('legacy recovery migration rejects contradictory model, pose, paint, wreck and non-floor health records', () => {
  for (const fixture of legacyCrownFixtures) {
    const raw = legacyCrownSave(fixture.file);
    const changes: [string, (cp: any) => void][] = [
      ['X', cp => { cp.targetVehicle.x += .01; }],
      ['Z', cp => { cp.targetVehicle.z += .01; }],
      ['heading', cp => { cp.targetVehicle.heading += .01; }],
      ['paint', cp => { cp.targetVehicle.color ^= 1; }],
      ['model', cp => { cp.targetVehicle.modelId = 'crown-fleet'; }],
      ['wreck', cp => { cp.targetVehicle.health = 0; }],
      ['higher target condition', cp => { cp.targetVehicle.health = fixture.floor + 1; }],
      ['non-floor recovery', cp => {
        const condition = fixture.floor === 1 ? 2 : 34;
        for (const car of [cp.vehicle, cp.cityVehicle, cp.companionVehicle]) if (car?.id === 'crown') car.health = condition;
        if (cp.cityVehicle) cp.city.active.lastHealth = condition;
      }],
      ['current-schema damage mismatch', cp => {
        for (const car of [cp.vehicle, cp.targetVehicle, cp.cityVehicle, cp.companionVehicle]) if (car?.id === 'crown') car.modelId = 'crown-regent';
      }],
    ];
    for (const [label, mutate] of changes) {
      const data = JSON.parse(raw); mutate(data.checkpoint);
      assert.throws(() => restoreSave(JSON.stringify(data), WORLD), SaveValidationError, `${fixture.file}: ${label}`);
    }
  }
});
