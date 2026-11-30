import test from 'node:test';
import assert from 'node:assert/strict';
import { createM03ChapterState } from '../game/core/chapter';
import { activeVehicle, captureCheckpoint, createGame, EMPTY_INPUT, FIXED_STEP, interact, stepGame } from '../game/core/simulation';
import { restoreSave, serializeSave, SaveValidationError } from '../game/core/save';
import type { GameState, VehicleSnapshot, VehicleState } from '../game/core/types';
import { CITY_CONTRACTS } from '../game/city-activities';
import { defaultVehicleModel, vehicleCandidates, vehicleDefinition, type VehicleDefinition } from '../game/vehicle-catalog';
import { WORLD } from '../game/world';

const snapshotFields = ['id', 'kind', 'modelId', 'x', 'z', 'heading', 'health', 'color'] as const;
const snapshot = (car: VehicleSnapshot | VehicleState) => Object.fromEntries(snapshotFields.map(key => [key, car[key]]));
function drive(state: GameState, car: VehicleState): void {
  const previous = activeVehicle(state);
  if (previous) previous.driver = null;
  car.driver = 'player';
  Object.assign(state.player, { vehicleId: car.id, x: car.x, z: car.z, heading: car.heading });
}
function changeModel(car: VehicleState, model: VehicleDefinition): void {
  Object.assign(car, { modelId: model.id, kind: model.kind, name: model.name, color: 0x735b92,
    x: 160, z: -25, heading: .43, health: 73, speed: 0, vx: 0, vz: 0 });
}
let committedPrologue: string | undefined;
function ticketState(freight = false): GameState {
  if (freight) return createM03ChapterState(WORLD);
  if (!committedPrologue) {
    const state = createGame(WORLD);
    Object.assign(activeVehicle(state)!, WORLD.locations.yard); Object.assign(state.player, WORLD.locations.yard);
    interact(state, WORLD); interact(state, WORLD);
    Object.assign(state.player, { x: WORLD.locations.target.x + 3, z: WORLD.locations.target.z });
    interact(state, WORLD);
    for (let tick = 0; tick < 6; tick++) stepGame(state, EMPTY_INPUT, FIXED_STEP, WORLD);
    state.vehicles = state.vehicles.filter(car => car.role !== 'police');
    for (let tick = 0; tick < 1500; tick++) stepGame(state, EMPTY_INPUT, FIXED_STEP, WORLD);
    assert.equal(state.mission.stage, 'return');
    Object.assign(activeVehicle(state)!, WORLD.locations.yard, { vx: 0, vz: 0, speed: 0 }); Object.assign(state.player, WORLD.locations.yard);
    interact(state, WORLD); assert.equal(state.mission.completed, true);
    committedPrologue = serializeSave(state);
  }
  return restoreSave(committedPrologue, WORLD);
}
function enterTicket(state: GameState): VehicleState {
  const car = state.vehicles.find(item => item.id === state.sideJob.carId)!;
  const previous = activeVehicle(state);
  if (previous) previous.driver = null;
  Object.assign(state.player, { vehicleId: null, x: car.x + 3, z: car.z });
  interact(state, WORLD);
  assert.equal(state.player.vehicleId, car.id);
  assert.equal(state.sideJob.active, true);
  return car;
}

test('ticket acceptance is committed and an unattended delivery pays only once across reloads', () => {
  for (const freight of [false, true]) {
    let state = ticketState(freight);
    const cash = state.player.cash, completedJobs = state.stats.completedJobs;
    const issued = enterTicket(state);
    assert.equal(state.checkpoint.sideJob!.active, true, 'acceptance itself commits the collection');
    assert.equal(state.checkpoint.sideVehicle!.modelId, issued.modelId);
    state = restoreSave(serializeSave(state), WORLD);
    assert.equal(state.sideJob.active, true);
    assert.equal(activeVehicle(state)!.id, issued.id);
    const collected = activeVehicle(state)!;
    Object.assign(collected, { x: 160, z: -25, heading: .43, health: 57, color: 0x735b92, vx: 0, vz: 0, speed: 0 });
    drive(state, state.vehicles.find(car => car.id === 'starter')!);
    captureCheckpoint(state, WORLD);
    const expected = snapshot(state.checkpoint.sideVehicle!);
    for (let retry = 0; retry < 3; retry++) {
      state = restoreSave(serializeSave(state), WORLD);
      assert.equal(state.sideJob.active, true);
      assert.equal(activeVehicle(state)!.id, 'starter');
      assert.deepEqual(snapshot(state.vehicles.find(car => car.id === issued.id)!), expected);
      assert.equal(state.player.cash, cash);
      captureCheckpoint(state, WORLD);
    }
    const delivery = enterTicket(state);
    // A healthy handover keeps the repeated interaction from purchasing the
    // separate repair service beside the yard while checking payment replay.
    Object.assign(delivery, WORLD.locations.yard, { health: 100, speed: 0, vx: 0, vz: 0 }); Object.assign(state.player, WORLD.locations.yard);
    interact(state, WORLD);
    assert.equal(state.sideJob.completed, 1);
    assert.equal(state.sideJob.active, false);
    assert.equal(state.player.cash, cash + 175);
    assert.equal(state.stats.completedJobs, completedJobs + 1);
    for (let retry = 0; retry < 3; retry++) {
      state = restoreSave(serializeSave(state), WORLD);
      interact(state, WORLD);
      assert.equal(state.player.cash, cash + 175);
      assert.equal(state.sideJob.completed, 1);
      assert.equal(state.sideJob.carId, 'side-1');
      assert.equal(state.rewardLedger.filter(id => id === 'repo_pay_0').length, 1);
      assert.equal(state.stats.completedJobs, completedJobs + 1);
    }
  }
});

test('every recovery and freight ticket model preserves its issued snapshot independently of the driver', () => {
  for (const tag of ['recovery', 'freight']) {
    for (const model of vehicleCandidates({ source: 'mission', tag })) {
      for (const active of [false, true]) {
        let state = ticketState(tag === 'freight');
        const car = state.vehicles.find(item => item.id === state.sideJob.carId)!;
        changeModel(car, model); car.health = active ? .5 : 73;
        state.sideJob.active = active;
        drive(state, state.vehicles.find(item => item.id === 'starter')!);
        captureCheckpoint(state, WORLD);
        const expected = { ...snapshot(car), health: active ? 1 : 73 };
        assert.deepEqual(snapshot(state.checkpoint.sideVehicle!), expected, `${tag}: ${model.id}`);
        for (let retry = 0; retry < 2; retry++) {
          state = restoreSave(serializeSave(state), WORLD);
          assert.deepEqual(snapshot(state.vehicles.find(item => item.id === car.id)!), expected, `${tag}: ${model.id}`);
          assert.equal(activeVehicle(state)!.id, 'starter');
          assert.equal(state.sideJob.active, active);
          assert.equal(state.rewardLedger.some(id => id.startsWith('repo_pay_')), false);
          captureCheckpoint(state, WORLD);
        }
      }
    }
  }
});

test('a recovery vehicle saved after freight unlock is restored without selecting a different ticket', () => {
  const recovery = vehicleCandidates({ source: 'mission', tag: 'recovery' })
    .find(model => !model.availability.missions.includes('freight'))!;
  assert.ok(recovery, 'recovery and freight have distinct models');
  for (const active of [false, true]) {
    const state = ticketState(true), car = state.vehicles.find(item => item.id === state.sideJob.carId)!;
    changeModel(car, recovery); state.sideJob.active = active;
    drive(state, state.vehicles.find(item => item.id === 'starter')!);
    captureCheckpoint(state, WORLD);
    const restored = restoreSave(serializeSave(state), WORLD), retained = restored.vehicles.find(item => item.id === car.id)!;
    assert.equal(restored.campaign.freightUnlocked, true);
    assert.equal(restored.sideJob.active, active);
    assert.deepEqual(snapshot(retained), snapshot(car));
  }
});

test('legacy checkpoints without ticket fields retain their compatible deterministic fallback', () => {
  for (const freight of [false, true]) {
    const state = ticketState(freight); enterTicket(state);
    captureCheckpoint(state, WORLD);
    const data = JSON.parse(serializeSave(state)); delete data.checkpoint.sideJob; delete data.checkpoint.sideVehicle;
    const a = restoreSave(JSON.stringify(data), WORLD), b = restoreSave(JSON.stringify(data), WORLD);
    assert.equal(a.sideJob.completed, data.checkpoint.sideCompleted);
    assert.equal(a.sideJob.active, false, 'old saves did not record collection state');
    assert.equal(a.sideJob.carId, 'side-0');
    assert.equal(activeVehicle(a)!.modelId, data.checkpoint.vehicle.modelId, 'retained legacy transport still preserves its model');
    assert.deepEqual(snapshot(a.vehicles.find(car => car.id === a.sideJob.carId)!), snapshot(b.vehicles.find(car => car.id === b.sideJob.carId)!));
    captureCheckpoint(a, WORLD);
    assert.ok(a.checkpoint.sideJob && a.checkpoint.sideVehicle, 'next checkpoint adopts the additive fields');
    assert.doesNotThrow(() => restoreSave(serializeSave(a), WORLD));
  }
});

test('ticket validation rejects incomplete identities, inconsistent state, rewards and unavailable work', () => {
  const state = ticketState(); enterTicket(state);
  drive(state, state.vehicles.find(car => car.id === 'starter')!); captureCheckpoint(state, WORLD);
  const raw = serializeSave(state);
  const changes: [string, (cp: any) => void][] = [
    ['vehicle without state', cp => { delete cp.sideJob; }],
    ['state without vehicle', cp => { delete cp.sideVehicle; }],
    ['null state', cp => { cp.sideJob = null; }],
    ['null vehicle', cp => { cp.sideVehicle = null; }],
    ['partial state', cp => { delete cp.sideJob.active; }],
    ['unknown state', cp => { cp.sideJob.approved = true; }],
    ['invalid collection flag', cp => { cp.sideJob.active = 1; }],
    ['missing player position', cp => { delete cp.playerPose; }],
    ['missing issued identity', cp => { cp.sideJob.carId = null; }],
    ['different issued identity', cp => { cp.sideJob.carId = 'side-1'; }],
    ['different vehicle identity', cp => { cp.sideVehicle.id = 'starter'; }],
    ['inconsistent count', cp => { cp.sideJob.completed++; }],
    ['increased payment', cp => { cp.sideJob.payout++; }],
    ['negative payment', cp => { cp.sideJob.payout = -175; }],
    ['paid current ticket', cp => { cp.rewardLedger.push('repo_pay_0'); }],
    ['completed current ticket', cp => { cp.sideCompleted++; cp.rewardLedger.push('repo_pay_0'); }],
    ['active wreck', cp => { cp.sideVehicle.health = 0; }],
    ['unknown model', cp => { cp.sideVehicle.modelId = 'missing-ticket'; }],
    ['mismatched kind', cp => { cp.sideVehicle.kind = cp.sideVehicle.kind === 'van' ? 'compact' : 'van'; }],
    ['free roam collection', cp => { cp.city.freeRoam = true; }],
  ];
  for (const [label, change] of changes) {
    const data = JSON.parse(raw); change(data.checkpoint);
    assert.throws(() => restoreSave(JSON.stringify(data), WORLD), SaveValidationError, label);
  }
  const prologue = JSON.parse(serializeSave(createGame(WORLD)));
  const current = JSON.parse(raw).checkpoint;
  prologue.checkpoint.sideJob = current.sideJob; prologue.checkpoint.sideVehicle = current.sideVehicle;
  assert.throws(() => restoreSave(JSON.stringify(prologue), WORLD), SaveValidationError, 'tickets cannot precede P00');
  const extraction = createM03ChapterState(WORLD); interact(extraction, WORLD);
  assert.equal(extraction.campaign.stage, 'm03_reach_worker');
  const encounter = JSON.parse(serializeSave(extraction)); encounter.checkpoint.sideJob.active = true;
  assert.throws(() => restoreSave(JSON.stringify(encounter), WORLD), SaveValidationError, 'collected tickets cannot overlap the extraction');
});

function sharedTicketState(role: 'player' | 'city' | 'companion'): GameState {
  const state = ticketState(true);
  if (role === 'companion') interact(state, WORLD);
  const car = state.vehicles.find(item => item.id === state.sideJob.carId)!;
  changeModel(car, vehicleDefinition('breakwater-freight')!); drive(state, car);
  if (role === 'player') state.sideJob.active = true;
  if (role === 'city') {
    const contract = CITY_CONTRACTS.find(item => item.kind === 'courier')!;
    Object.assign(car, contract.start); Object.assign(state.player, contract.start);
    state.city.trackedContractId = contract.id; interact(state, WORLD);
    assert.equal(state.city.active!.vehicleId, car.id);
  }
  if (role === 'companion') {
    Object.assign(state.campaign, { stage: 'm03_return', workerRecruited: true, m03Approach: 'quiet' });
    const worker = state.peds.find(actor => actor.role === 'worker')!;
    Object.assign(worker, { x: car.x, z: car.z, heading: car.heading, mode: 'riding', vehicleId: car.id });
    for (const guard of state.peds.filter(actor => actor.role === 'guard')) guard.mode = 'retreat';
  }
  car.health = .5;
  if (role !== 'player') drive(state, state.vehicles.find(item => item.id === 'starter')!);
  captureCheckpoint(state, WORLD);
  return state;
}

test('ticket snapshots agree exactly with shared player, courier and companion transports', () => {
  for (const role of ['player', 'city', 'companion'] as const) {
    const state = sharedTicketState(role), raw = serializeSave(state);
    const restored = restoreSave(raw, WORLD), expected = state.checkpoint.sideVehicle!;
    assert.deepEqual(snapshot(restored.vehicles.find(car => car.id === expected.id)!), snapshot(expected), role);
    assert.equal(restored.sideJob.active, role === 'player');
    const changes: [string, (cp: any) => void][] = [
      ['pose X', cp => { cp.sideVehicle.x += .01; }],
      ['pose Z', cp => { cp.sideVehicle.z += .01; }],
      ['heading', cp => { cp.sideVehicle.heading += .01; }],
      ['paint', cp => { cp.sideVehicle.color ^= 1; }],
      ['condition', cp => { cp.sideVehicle.health += .01; }],
      ['model', cp => { cp.sideVehicle.modelId = defaultVehicleModel('van').id; }],
      ['missing model', cp => { delete cp.sideVehicle.modelId; }],
    ];
    for (const [label, change] of changes) {
      const data = JSON.parse(raw); change(data.checkpoint);
      assert.throws(() => restoreSave(JSON.stringify(data), WORLD), SaveValidationError, `${role}: ${label}`);
    }
    const unissued = JSON.parse(raw);
    unissued.checkpoint.sideJob.active = false; unissued.checkpoint.sideJob.carId = null; delete unissued.checkpoint.sideVehicle;
    assert.throws(() => restoreSave(JSON.stringify(unissued), WORLD), SaveValidationError, `${role}: an unissued ticket cannot already have a retained transport`);
    if (role === 'city') {
      const overlap = JSON.parse(raw); overlap.checkpoint.sideJob.active = true;
      assert.throws(() => restoreSave(JSON.stringify(overlap), WORLD), SaveValidationError, 'a collected ticket cannot overlap a city contract');
    }
  }
});

test('pending ticket wrecks persist while broken active tickets cannot replace the recovery checkpoint', () => {
  const pending = ticketState(), car = pending.vehicles.find(item => item.id === pending.sideJob.carId)!;
  car.health = 0; captureCheckpoint(pending, WORLD);
  const restored = restoreSave(serializeSave(pending), WORLD);
  assert.equal(restored.sideJob.active, false);
  assert.equal(restored.vehicles.find(item => item.id === car.id)!.health, 0);
  for (const missing of [false, true]) {
    const active = ticketState(), issued = enterTicket(active), before = structuredClone(active.checkpoint);
    if (missing) active.vehicles = active.vehicles.filter(item => item.id !== issued.id);
    else issued.health = 0;
    captureCheckpoint(active, WORLD);
    assert.deepEqual(active.checkpoint, before, missing ? 'missing active ticket' : 'wrecked active ticket');
    const recovered = restoreSave(serializeSave(active), WORLD);
    assert.equal(recovered.sideJob.active, true);
    assert.ok(recovered.vehicles.find(item => item.id === issued.id)!.health > 0);
  }
});

test('an unissued inactive ticket can be saved after P00 when no safe spawn is available', () => {
  const state = ticketState(), raw = JSON.parse(serializeSave(state));
  raw.checkpoint.sideJob.active = false; raw.checkpoint.sideJob.carId = null; delete raw.checkpoint.sideVehicle;
  const restored = restoreSave(JSON.stringify(raw), WORLD);
  assert.equal(restored.sideJob.active, false);
  assert.equal(restored.sideJob.completed, 0);
  assert.equal(restored.player.cash, state.player.cash);
  assert.equal(restored.rewardLedger.some(id => id.startsWith('repo_pay_')), false);
});

test('an active ticket saves the player on foot without attaching them to the recovery transport', () => {
  let state = ticketState(true);
  const car = enterTicket(state);
  Object.assign(car, { x: 160, z: -25, heading: .43, health: .5, speed: 0, vx: 0, vz: 0 });
  Object.assign(state.player, { x: car.x, z: car.z, heading: car.heading });
  interact(state, WORLD);
  assert.equal(state.player.vehicleId, null);
  assert.equal(state.sideJob.active, true);
  const pose = { x: state.player.x, z: state.player.z, heading: state.player.heading, vehicleId: null };
  captureCheckpoint(state, WORLD);
  assert.deepEqual(state.checkpoint.playerPose, pose);
  for (let retry = 0; retry < 3; retry++) {
    state = restoreSave(serializeSave(state), WORLD);
    assert.equal(state.sideJob.active, true);
    assert.equal(state.player.vehicleId, null);
    assert.deepEqual({ x: state.player.x, z: state.player.z, heading: state.player.heading, vehicleId: state.player.vehicleId }, pose);
    assert.equal(state.vehicles.find(item => item.id === car.id)!.health, 1);
    captureCheckpoint(state, WORLD);
  }
});
