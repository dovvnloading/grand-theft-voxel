import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD } from '../game/world';
import { CAMPAIGN_CONTACTS, CAMPAIGN_LOCATIONS as LOC } from '../game/campaign-content';
import { createM03ChapterState } from '../game/core/chapter';
import { activeVehicle, captureCheckpoint, interact, spawnReservedVehicle, vehiclePopulationLimit } from '../game/core/simulation';
import { restoreSave, serializeSave } from '../game/core/save';
import type { GameState, Vec2, VehicleState } from '../game/core/types';
import { TEST_CAR } from '../game/siren-test';
import { afterP00 as completeOpening, beside } from './helpers/prologue';

const ambientId = (id: string) => /^(traffic|city-parked)-\d+$/.test(id);
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
function place(state: GameState, point: Vec2): void {
  Object.assign(activeVehicle(state)!, point, { vx: 0, vz: 0, speed: 0 }); Object.assign(state.player, point);
}
let openingSave: string | undefined;
function afterP00(): GameState {
  // The real voiced opening, committed once and reloaded for each fixture.
  if (!openingSave) { const state = completeOpening(); assert.equal(state.mission.completed, true); openingSave = serializeSave(state); }
  return restoreSave(openingSave, WORLD);
}
function afterM01(): GameState {
  const state = afterP00(); beside(state, CAMPAIGN_CONTACTS.tess); interact(state, WORLD);
  assert.equal(state.campaign.stage, 'm01_collect');
  Object.assign(state.player, { x: LOC.dockPickup.x + 3, z: LOC.dockPickup.z }); interact(state, WORLD);
  assert.equal(state.campaign.stage, 'm01_return'); place(state, WORLD.locations.yard); interact(state, WORLD);
  assert.equal(state.campaign.stage, 'm02_offer'); return state;
}
/** Complete M03 through its own interactions, leaving Siren Test available from Tess. */
function afterM03(): GameState {
  const state = createM03ChapterState(WORLD);
  interact(state, WORLD); Object.assign(state.player, { x: 218, z: 31 }); interact(state, WORLD);
  state.campaign.m03Approach = 'quiet'; state.campaign.stage = 'm03_return';
  Object.assign(state.peds.find(actor => actor.role === 'worker')!, { x: 35, z: 45 });
  Object.assign(state.player, { x: 34, z: 45 }); interact(state, WORLD);
  assert.equal(state.campaign.m03Complete, true); assert.equal(state.campaign.testGate, -1);
  return state;
}
/** Fill the public reserved API at real clear sites, keeping encounter bays free. */
function fillReserved(state: GameState): VehicleState[] {
  const created: VehicleState[] = [], limit = vehiclePopulationLimit(WORLD);
  const entrances = [...Object.values(WORLD.locations), ...Object.values(LOC)]; let serial = 0;
  for (const z of WORLD.roads.horizontal) for (let x = WORLD.bounds.minX + 12; x < WORLD.bounds.maxX - 12; x += 12) {
    if (state.vehicles.length >= limit) return created;
    const position = { x, z }; if (entrances.some(point => gap(point, position) < 30)) continue;
    const car = spawnReservedVehicle(state, WORLD, { id: `capacity-unit-${serial++}`, modelId: 'quay-forklift',
      context: { source: 'mission', tag: 'construction' }, position });
    if (car) created.push(car);
  }
  assert.equal(state.vehicles.length, limit, 'the fixture can fill the real reserved vehicle API'); return created;
}
function assertProtected(state: GameState, protectedCars: VehicleState[], snapshots: VehicleState[]): void {
  protectedCars.forEach((car, index) => {
    assert.equal(state.vehicles.find(current => current.id === car.id), car, `${car.id}: physical vehicle remains`);
    assert.deepEqual(car, snapshots[index], `${car.id}: protected state remains unchanged`);
  });
}

test('M01 acceptance at the full vehicle cap allocates one ambient slot and preserves the player and all reserved units', () => {
  const state = afterP00(), driver = state.vehicles.find(car => ambientId(car.id))!;
  // Mara arrives at Bell Auto in an ambient car, then speaks to Tess on foot.
  driver.driver = 'player'; driver.role = 'parked'; state.player.vehicleId = driver.id;
  place(state, { x: CAMPAIGN_CONTACTS.tess.x + 4, z: CAMPAIGN_CONTACTS.tess.z }); beside(state, CAMPAIGN_CONTACTS.tess);
  captureCheckpoint(state, WORLD); assert.equal(state.checkpoint.vehicle.id, driver.id);
  const reserved = fillReserved(state), before = [...state.vehicles], limit = vehiclePopulationLimit(WORLD);
  assert.equal(state.vehicles.length, limit); assert.ok(reserved.length > 0);
  const protectedCars = before.filter(car => !ambientId(car.id) || car === driver), snapshots = structuredClone(protectedCars);
  const cash = state.player.cash, ledger = [...state.rewardLedger]; interact(state, WORLD);
  assert.equal(state.campaign.stage, 'm01_collect'); assert.equal(state.vehicles.length, limit);
  const removed = before.filter(car => !state.vehicles.includes(car));
  assert.equal(removed.length, 1); assert.ok(ambientId(removed[0].id)); assert.ok(gap(removed[0], driver) > 70);
  assertProtected(state, protectedCars, snapshots);
  assert.equal(state.vehicles.find(car => car.id === 'm01-recovery')!.modelId, 'tess-hatch');
  assert.equal(state.player.cash, cash); assert.deepEqual(state.rewardLedger, ledger);
  assert.equal(state.checkpoint.campaign!.stage, 'm01_collect');
  const restored = restoreSave(serializeSave(state), WORLD);
  assert.equal(restored.campaign.stage, 'm01_collect'); assert.ok(restored.vehicles.length <= limit);
});

test('M02 acceptance at the full cap reserves its freight, rival and partner together', () => {
  const state = afterM01(); beside(state, CAMPAIGN_CONTACTS.vince); captureCheckpoint(state, WORLD);
  fillReserved(state); const before = [...state.vehicles], limit = vehiclePopulationLimit(WORLD);
  const protectedCars = before.filter(car => !ambientId(car.id)), snapshots = structuredClone(protectedCars);
  const cash = state.player.cash, ledger = [...state.rewardLedger]; interact(state, WORLD);
  assert.equal(state.campaign.stage, 'm02_collect'); assert.equal(state.vehicles.length, limit);
  const removed = before.filter(car => !state.vehicles.includes(car));
  assert.equal(removed.length, 3);
  for (const car of removed) { assert.ok(ambientId(car.id)); assert.ok(gap(car, state.player) > 70); }
  assertProtected(state, protectedCars, snapshots);
  for (const [id, modelId] of [['m02-freight', 'breakwater-freight'], ['m02-rival', 'rival-courier'], ['m02-partner', 'lou-panel']]) {
    assert.equal(state.vehicles.filter(car => car.id === id).length, 1); assert.equal(state.vehicles.find(car => car.id === id)!.modelId, modelId);
  }
  assert.equal(state.player.cash, cash); assert.deepEqual(state.rewardLedger, ledger);
  const restored = restoreSave(serializeSave(state), WORLD);
  assert.equal(restored.campaign.stage, 'm02_collect'); assert.ok(restored.vehicles.length <= limit);
});

test('campaign acceptance is atomic with fully protected capacity or too few disposable ambient cars', () => {
  for (const [mission, ambientCount, needed] of [['M01', 0, 1], ['M02', 0, 3], ['M02', 2, 3]] as const) {
    const state = mission === 'M01' ? afterP00() : afterM01();
    beside(state, mission === 'M01' ? CAMPAIGN_CONTACTS.tess : CAMPAIGN_CONTACTS.vince);
    const ambient = state.vehicles.filter(car => ambientId(car.id) && gap(car, state.player) > 100).slice(0, ambientCount);
    assert.equal(ambient.length, ambientCount);
    state.vehicles = state.vehicles.filter(car => !ambientId(car.id) || ambient.includes(car));
    const reserved = fillReserved(state); assert.equal(state.vehicles.length, vehiclePopulationLimit(WORLD));
    // An authored unit remains protected even if later event logic parks it.
    reserved[0].role = 'parked';
    captureCheckpoint(state, WORLD);
    const before = structuredClone({ vehicles: state.vehicles, campaign: state.campaign, mission: state.mission,
      checkpoint: state.checkpoint, player: state.player, ledger: state.rewardLedger, stats: state.stats });
    const events = state.events.length; interact(state, WORLD);
    assert.deepEqual({ vehicles: state.vehicles, campaign: state.campaign, mission: state.mission,
      checkpoint: state.checkpoint, player: state.player, ledger: state.rewardLedger, stats: state.stats }, before, `${mission}/${ambientCount}: no partial acceptance`);
    assert.equal(state.events.length, events + 1); assert.equal(state.events.at(-1)!.key, 'campaign_capacity_blocked');
    assert.match(state.events.at(-1)!.text!, /No room.*Try again/);
    assert.equal(state.events.filter(event => event.key === (mission === 'M01' ? 'm01_started' : 'm02_started')).length, 0);
    // Once external event logic releases the authored units, the same offer can
    // be accepted normally without a reload or a lost reward/checkpoint.
    const released = new Set(reserved.slice(0, needed).map(car => car.id));
    state.vehicles = state.vehicles.filter(car => !released.has(car.id)); interact(state, WORLD);
    assert.equal(state.campaign.stage, mission === 'M01' ? 'm01_collect' : 'm02_collect');
    assert.equal(state.vehicles.length, vehiclePopulationLimit(WORLD));
    assert.equal(state.player.cash, before.player.cash); assert.deepEqual(state.rewardLedger, before.ledger);
  }
});

test('M04 acceptance is atomic with no disposable slot, then issues the authored test coupe', () => {
  const state = afterM03(); beside(state, CAMPAIGN_CONTACTS.tess);
  // Every ambient slot is gone and authored units fill the cap.
  state.vehicles = state.vehicles.filter(car => !ambientId(car.id));
  const reserved = fillReserved(state), limit = vehiclePopulationLimit(WORLD);
  captureCheckpoint(state, WORLD);
  const before = structuredClone({ vehicles: state.vehicles, campaign: state.campaign, checkpoint: state.checkpoint,
    player: state.player, ledger: state.rewardLedger, stats: state.stats });
  const events = state.events.length; interact(state, WORLD);
  assert.deepEqual({ vehicles: state.vehicles, campaign: state.campaign, checkpoint: state.checkpoint,
    player: state.player, ledger: state.rewardLedger, stats: state.stats }, before, 'no partial M04 acceptance');
  assert.equal(state.events.length, events + 1); assert.equal(state.events.at(-1)!.key, 'campaign_capacity_blocked');
  assert.equal(state.events.filter(event => event.key === 'm04_started').length, 0);
  // Once event logic releases one authored unit, the same offer is accepted.
  state.vehicles = state.vehicles.filter(car => car !== reserved[0]); interact(state, WORLD);
  assert.equal(state.campaign.testGate, 0); assert.equal(state.vehicles.length, limit);
  const coupe = state.vehicles.filter(car => car.id === TEST_CAR);
  assert.equal(coupe.length, 1); assert.equal(coupe[0].modelId, 'vandal-gt'); assert.equal(coupe[0].name, 'Bell Vandal GT');
  const restored = restoreSave(serializeSave(state), WORLD);
  assert.equal(restored.campaign.testGate, 0);
  assert.equal(restored.vehicles.find(car => car.id === TEST_CAR)!.modelId, 'vandal-gt');
  // The coupe is an authored identity: the reserved placement API cannot claim it.
  assert.equal(spawnReservedVehicle(restored, WORLD, { id: TEST_CAR, modelId: 'quay-forklift',
    context: { source: 'mission', tag: 'construction' }, position: { x: 0, z: 0 } }), undefined);
});

test('M04 acceptance releases only a distant ambient slot and protects every authored and reserved unit', () => {
  const state = afterM03(); beside(state, CAMPAIGN_CONTACTS.tess); captureCheckpoint(state, WORLD);
  fillReserved(state); const before = [...state.vehicles], limit = vehiclePopulationLimit(WORLD);
  const protectedCars = before.filter(car => !ambientId(car.id)), snapshots = structuredClone(protectedCars);
  const cash = state.player.cash; interact(state, WORLD);
  assert.equal(state.campaign.testGate, 0); assert.equal(state.vehicles.length, limit);
  const removed = before.filter(car => !state.vehicles.includes(car));
  assert.equal(removed.length, 1); assert.ok(ambientId(removed[0].id)); assert.ok(gap(removed[0], state.player) > 70);
  assertProtected(state, protectedCars, snapshots); assert.equal(state.player.cash, cash);
});
