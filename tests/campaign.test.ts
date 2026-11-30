import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMPAIGN_LOCATIONS as LOC } from '../game/campaign-content';
import { WORLD } from '../game/world';
import { activeVehicle, chooseHarborOutcome, createGame, EMPTY_INPUT, FIXED_STEP, interact, interactionPrompt, objectiveFor, resetCheckpoint, stepGame } from '../game/core/simulation';
import { restoreSave, serializeSave } from '../game/core/save';
import type { GameInput, GameState, Vec2 } from '../game/core/types';
function advance(s: GameState, seconds: number, input: Partial<GameInput> = {}) {
  for (let tick = 0; tick < Math.round(seconds / FIXED_STEP); tick++) stepGame(s, { ...EMPTY_INPUT, ...input }, FIXED_STEP, WORLD);
}
function placeCar(s: GameState, point: Vec2) {
  Object.assign(activeVehicle(s)!, point, { vx: 0, vz: 0, speed: 0 }); Object.assign(s.player, point);
}
/** P00 has its own input-only playthrough; these fixtures start at its committed ending. */
function afterP00(): GameState {
  const s = createGame(WORLD); placeCar(s, WORLD.locations.yard); interact(s, WORLD); interact(s, WORLD);
  Object.assign(s.player, { x: WORLD.locations.target.x + 3, z: WORLD.locations.target.z }); interact(s, WORLD);
  advance(s, .1); s.vehicles = s.vehicles.filter(car => car.role !== 'police'); advance(s, 25);
  placeCar(s, WORLD.locations.yard); interact(s, WORLD); assert.equal(s.mission.completed, true); return s;
}
function collectRecovery(): GameState {
  const s = afterP00(); placeCar(s, LOC.workshop); interact(s, WORLD);
  assert.equal(s.campaign.stage, 'm01_collect'); assert.equal(restoreSave(serializeSave(s), WORLD).campaign.stage, 'm01_collect');
  interact(s, WORLD); Object.assign(s.player, { x: LOC.dockPickup.x + 3, z: LOC.dockPickup.z }); interact(s, WORLD);
  assert.equal(s.campaign.stage, 'm01_return'); assert.equal(activeVehicle(s)!.health, 62); return s;
}
function finishRecovery(careful = true): GameState {
  const s = collectRecovery(); if (!careful) { activeVehicle(s)!.health = 50; advance(s, FIXED_STEP); }
  placeCar(s, WORLD.locations.yard); interact(s, WORLD); return s;
}
function collectFreight(): GameState {
  const s = finishRecovery(); placeCar(s, LOC.freightContact); interact(s, WORLD);
  assert.equal(s.campaign.stage, 'm02_collect');
  const van = s.vehicles.find(car => car.id === 'm02-freight')!;
  assert.ok(Math.hypot(van.x - s.player.x, van.z - s.player.z) > 8, 'van spawns away from player');
  interact(s, WORLD); Object.assign(s.player, { x: van.x + 3, z: van.z }); interact(s, WORLD);
  assert.equal(s.campaign.stage, 'm02_drive'); return s;
}
function reachPressure(): GameState {
  const s = collectFreight();
  for (let tick = 0; tick < 1800 && s.campaign.stage === 'm02_drive'; tick++) stepGame(s, { ...EMPTY_INPUT, throttle: .8 }, FIXED_STEP, WORLD);
  assert.equal(s.campaign.stage, 'm02_choice'); assert.ok(s.campaign.distance >= 85);
  assert.equal(s.events.filter(event => event.key === 'm02_pressure').length, 1);
  assert.equal(s.vehicles.find(car => car.id === 'm02-rival')!.driver, 'rival');
  assert.equal(restoreSave(serializeSave(s), WORLD).campaign.stage, 'm02_choice'); return s;
}

test('M01 pays once and unlocks a working cheaper workshop service', () => {
  const s = finishRecovery();
  assert.equal(s.campaign.stage, 'm02_offer'); assert.equal(s.campaign.m01Complete, true);
  assert.equal(s.player.cash, 1080); assert.equal(s.campaign.lastPayout, 300); assert.equal(s.campaign.workshopUnlocked, true);
  assert.ok(s.events.some(event => event.key === 'm01_stranger'));
  assert.deepEqual(s.rewardLedger.slice(-2), ['m01_pay', 'm01_bonus']);
  resetCheckpoint(s, WORLD); assert.equal(s.player.cash, 1080);
  assert.equal(s.rewardLedger.filter(id => id === 'm01_pay').length, 1);
  resetCheckpoint(s, WORLD); placeCar(s, LOC.workshop); activeVehicle(s)!.health = 40;
  assert.equal(interactionPrompt(s, WORLD), 'Tess’s repair · $35'); interact(s, WORLD);
  assert.equal(activeVehicle(s)!.health, 100); assert.equal(s.player.cash, 1045);
  assert.equal(restoreSave(serializeSave(s), WORLD).player.cash, 1045);
});

test('M01 damage loses only its bonus and a wreck safely retries the contract', () => {
  const damaged = finishRecovery(false);
  assert.equal(damaged.player.cash, 1000); assert.equal(damaged.campaign.carefulDelivery, false);
  assert.equal(damaged.rewardLedger.includes('m01_bonus'), false); assert.equal(damaged.campaign.workshopUnlocked, true);
  assert.equal(restoreSave(serializeSave(damaged), WORLD).campaign.stage, 'm02_offer');
  const wrecked = collectRecovery(); activeVehicle(wrecked)!.health = 0; advance(wrecked, 2.2);
  assert.equal(wrecked.campaign.stage, 'm01_return'); assert.equal(activeVehicle(wrecked)!.id, 'm01-recovery');
  assert.equal(activeVehicle(wrecked)!.health, 62); assert.equal(wrecked.player.cash, 780);
  assert.equal(wrecked.events.filter(event => event.key === 'campaign_vehicle_wrecked').length, 1);
  assert.equal(wrecked.mission.evidence, true);
});

test('Harbor Rate cargo route provides real rival pressure, its bonus and freight work', () => {
  const s = reachPressure(), rival = s.vehicles.find(car => car.id === 'm02-rival')!;
  const start = { x: rival.x, z: rival.z }; advance(s, 2);
  assert.ok(Math.hypot(rival.x - start.x, rival.z - start.z) > 2, 'rival actually drives');
  assert.equal(chooseHarborOutcome(s, 'cargo', WORLD), true); assert.equal(chooseHarborOutcome(s, 'partner', WORLD), false);
  assert.equal(s.player.cash, 1080, 'choosing a route is not a payout');
  placeCar(s, LOC.cargoDropoff); interact(s, WORLD);
  assert.equal(s.campaign.stage, 'm03_offer'); assert.equal(s.campaign.m02Complete, true); assert.equal(s.campaign.lastPayout, 420);
  assert.equal(s.campaign.breakwaterTrust, 1); assert.equal(s.campaign.partnerRescued, false); assert.equal(s.player.cash, 1500);
  assert.equal(s.campaign.freightUnlocked, true); assert.equal(s.vehicles.find(car => car.id === s.sideJob.carId)!.name, 'Breakwater freight contract');
  const restored = restoreSave(serializeSave(s), WORLD); interact(restored, WORLD); resetCheckpoint(restored, WORLD);
  assert.equal(restored.player.cash, 1500); assert.equal(restored.rewardLedger.filter(id => id === 'm02_pay').length, 1);
});

test('Harbor Rate partner route survives a wreck and requires rescue before its final delivery', () => {
  const s = reachPressure(); assert.equal(chooseHarborOutcome(s, 'partner', WORLD), true);
  activeVehicle(s)!.health = 0; advance(s, 2.2);
  assert.equal(s.campaign.stage, 'm02_assist'); assert.equal(s.campaign.m02Choice, 'partner'); assert.ok(activeVehicle(s)!.health > 0);
  placeCar(s, LOC.partnerDropoff); interact(s, WORLD); assert.equal(s.campaign.m02Complete, false);
  if (!activeVehicle(s)) interact(s, WORLD);
  placeCar(s, { x: LOC.partner.x - 6, z: LOC.partner.z }); interact(s, WORLD);
  assert.equal(s.campaign.partnerRescued, true); assert.equal(s.campaign.stage, 'm02_deliver');
  assert.equal(s.player.cash, 1080); assert.equal(restoreSave(serializeSave(s), WORLD).campaign.partnerRescued, true);
  placeCar(s, LOC.partnerDropoff); interact(s, WORLD);
  assert.equal(s.campaign.lastPayout, 300); assert.equal(s.player.cash, 1380); assert.equal(s.campaign.breakwaterTrust, 3);
  assert.equal(s.rewardLedger.includes('m02_cargo_bonus'), false); assert.equal(s.campaign.stage, 'm03_offer');
});

test('campaign jobs require P00 and the actual mission car at delivery', () => {
  const prologue = createGame(WORLD); placeCar(prologue, LOC.workshop); interact(prologue, WORLD);
  assert.equal(prologue.campaign.stage, 'm01_offer'); assert.equal(prologue.vehicles.some(car => car.id === 'm01-recovery'), false);
  const s = collectRecovery(); interact(s, WORLD); Object.assign(s.player, WORLD.locations.yard); interact(s, WORLD);
  assert.equal(s.campaign.m01Complete, false); assert.equal(s.player.cash, 780);
  assert.equal(objectiveFor(s, WORLD).title, 'Retrieve Tess’s recovery car');
});
