import test from 'node:test';
import assert from 'node:assert/strict';
import { createCampaign } from '../game/core/campaign';
import { createM03ChapterState } from '../game/core/chapter';
import { actorSnapshots, damageGuard } from '../game/core/actors';
import { M03_ENCOUNTER } from '../game/m03-content';
import { captureCheckpoint, createGame, EMPTY_INPUT, FIXED_STEP, interact, resetCheckpoint, stepGame } from '../game/core/simulation';
import { restoreSave, serializeSave, SaveValidationError } from '../game/core/save';
import type { CampaignState, VehicleSnapshot } from '../game/core/types';
import { loadCheckpoint, storeCheckpoint, SAVE_PREFIX, type SaveStorage } from '../game/storage';
import { WORLD } from '../game/world';
import { defaultVehicleModel } from '../game/vehicle-catalog';

const stages: CampaignState['stage'][] = ['m01_offer', 'm01_collect', 'm01_return', 'm02_offer', 'm02_collect', 'm02_drive', 'm02_choice', 'm02_assist', 'm02_deliver', 'm03_offer'];

/** A pre-campaign v1 file: no new state or vehicle fields are present. */
function legacySave(prologueComplete = false): string {
  const data = JSON.parse(serializeSave(createGame(WORLD)));
  delete data.checkpoint.campaign;
  delete data.checkpoint.campaignVehicles;
  if (prologueComplete) {
    Object.assign(data.checkpoint.mission, {
      stage: 'complete', completed: true, deliveryRewarded: true, rewarded: true,
      evidence: true, satchelRecovered: true,
    });
    data.checkpoint.rewardLedger = ['delivery_pay', 'p00_pay'];
    data.checkpoint.cash = 780;
  }
  return JSON.stringify(data);
}

function campaignSave(stage: CampaignState['stage'], choice: 'cargo' | 'partner' = 'cargo'): string {
  const data = JSON.parse(legacySave(true)), index = stages.indexOf(stage);
  const campaign = createCampaign();
  campaign.stage = stage;
  campaign.m01Complete = index >= 3;
  campaign.m02Complete = stage === 'm03_offer';
  campaign.workshopUnlocked = campaign.m01Complete;
  campaign.freightUnlocked = campaign.m02Complete;
  campaign.distance = index >= 6 ? 120 : index === 5 ? 40 : 0;
  campaign.pressureTriggered = index >= 6;
  campaign.m02Choice = stage === 'm02_assist' ? 'partner' : index >= 8 ? choice : null;
  campaign.partnerRescued = index >= 8 && choice === 'partner';
  campaign.breakwaterTrust = campaign.m02Complete ? choice === 'partner' ? 3 : 1 : 0;
  campaign.lastPayout = campaign.m02Complete ? choice === 'cargo' ? 420 : 300 : campaign.m01Complete ? 300 : 0;
  const vehicles: VehicleSnapshot[] = [];
  if (index >= 1) vehicles.push({ id: 'm01-recovery', kind: 'compact', x: -80, z: 44, heading: .2, health: 60, color: 0x8faaa1 });
  if (index >= 4) vehicles.push({ id: 'm02-freight', kind: 'van', x: 80, z: 80, heading: -1.1, health: 74, color: 0x61776b });
  if (vehicles.length) data.checkpoint.vehicle = { ...vehicles.at(-1)! };
  data.checkpoint.campaign = campaign;
  data.checkpoint.campaignVehicles = vehicles;
  if (campaign.m01Complete) data.checkpoint.rewardLedger.push('m01_pay', 'm01_bonus');
  if (campaign.m02Complete) {
    data.checkpoint.rewardLedger.push('m02_pay');
    if (choice === 'cargo') data.checkpoint.rewardLedger.push('m02_cargo_bonus');
  }
  data.checkpoint.cash = 780 + (campaign.m01Complete ? 300 : 0) + (campaign.m02Complete ? campaign.lastPayout : 0);
  return JSON.stringify(data);
}

const altered = (raw: string, mutate: (data: any) => void): string => {
  const data = JSON.parse(raw); mutate(data); return JSON.stringify(data);
};

test('existing v1 checkpoints keep prologue progress and offer M01 without inventing campaign payments', () => {
  for (const completed of [false, true]) {
    const restored = restoreSave(legacySave(completed), WORLD);
    assert.deepEqual(restored.campaign, createCampaign());
    assert.equal(restored.mission.completed, completed);
    assert.equal(restored.mission.evidence, completed);
    assert.equal(restored.player.cash, completed ? 780 : 250);
    assert.deepEqual(restored.rewardLedger, completed ? ['delivery_pay', 'p00_pay'] : []);
    const next = JSON.parse(serializeSave(restored));
    assert.equal(next.version, 1);
    assert.deepEqual(next.checkpoint.campaign, createCampaign());
    assert.deepEqual(next.checkpoint.campaignVehicles, []);
  }
});

test('every committed campaign stage and both harbor outcomes survive save and reload', () => {
  const cases: [CampaignState['stage'], 'cargo' | 'partner'][] = stages.map(stage => [stage, 'cargo']);
  cases.push(['m02_deliver', 'partner'], ['m03_offer', 'partner']);
  for (const [stage, choice] of cases) {
    const raw = campaignSave(stage, choice), before = JSON.parse(raw);
    const restored = restoreSave(raw, WORLD);
    assert.deepEqual(restored.campaign, before.checkpoint.campaign, `${stage}/${choice} state`);
    const expectedCars = before.checkpoint.campaignVehicles.map((car: VehicleSnapshot) => ({ ...car, modelId: defaultVehicleModel(car.kind).id }));
    assert.deepEqual(restored.checkpoint.campaignVehicles, expectedCars, `${stage}/${choice} cars`);
    assert.equal(restored.player.cash, before.checkpoint.cash);
    assert.deepEqual(restored.rewardLedger, before.checkpoint.rewardLedger);
    const again = restoreSave(serializeSave(restored), WORLD);
    assert.deepEqual(again.campaign, restored.campaign);
    assert.deepEqual(again.checkpoint.campaignVehicles, restored.checkpoint.campaignVehicles);
  }
});

test('abandoned campaign cars retain exact position and damage independently of the player checkpoint car', () => {
  const raw = altered(campaignSave('m02_drive'), data => {
    data.checkpoint.vehicle = JSON.parse(legacySave(true)).checkpoint.vehicle;
    Object.assign(data.checkpoint.campaignVehicles[0], { x: -80, z: -45, health: 0 });
    Object.assign(data.checkpoint.campaignVehicles[1], { x: 80, z: -20, health: 8 });
  });
  const restored = restoreSave(raw, WORLD);
  for (const snapshot of JSON.parse(raw).checkpoint.campaignVehicles as VehicleSnapshot[]) {
    const car = restored.vehicles.find(vehicle => vehicle.id === snapshot.id);
    assert.ok(car, `${snapshot.id} is retained`);
    assert.equal(car.x, snapshot.x); assert.equal(car.z, snapshot.z);
    assert.equal(car.health, snapshot.health); assert.equal(car.heading, snapshot.heading);
  }
  assert.equal(restored.player.vehicleId, 'starter');
  assert.equal(restored.campaign.stage, 'm02_drive');
  resetCheckpoint(restored, WORLD);
  assert.equal(restored.vehicles.find(car => car.id === 'm02-freight')!.health, 8);
  assert.equal(restored.vehicles.find(car => car.id === 'm01-recovery')!.health, 0);

  const driving = restoreSave(altered(campaignSave('m02_drive'), data => {
    data.checkpoint.vehicle.health = data.checkpoint.campaignVehicles[1].health = 8;
  }), WORLD);
  assert.equal(driving.vehicles.find(car => car.id === driving.player.vehicleId)!.health, 8, 'reload must not grant a 35% repair to the essential van');
});

test('committed campaign payments and choices cannot be repeated through reload or checkpoint recovery', () => {
  for (const [stage, choice] of [['m02_offer', 'cargo'], ['m03_offer', 'cargo'], ['m03_offer', 'partner']] as const) {
    const state = restoreSave(campaignSave(stage, choice), WORLD);
    const cash = state.player.cash, ledger = [...state.rewardLedger], campaign = structuredClone(state.campaign);
    for (let retry = 0; retry < 3; retry++) {
      resetCheckpoint(state, WORLD);
      interact(state, WORLD);
      assert.equal(state.player.cash, cash);
      assert.deepEqual(state.rewardLedger, ledger);
      assert.deepEqual(state.campaign, campaign);
      const continued = restoreSave(serializeSave(state), WORLD);
      assert.equal(continued.player.cash, cash);
      assert.deepEqual(continued.rewardLedger, ledger);
      assert.deepEqual(continued.campaign, campaign);
    }
  }
});

test('a lost careful-delivery bonus stays lost after repair and the reduced payment remains valid', () => {
  const repaired = restoreSave(altered(campaignSave('m01_return'), data => {
    data.checkpoint.campaign.carefulDelivery = false;
    data.checkpoint.vehicle.health = data.checkpoint.campaignVehicles[0].health = 100;
  }), WORLD);
  assert.equal(repaired.campaign.carefulDelivery, false);
  assert.equal(repaired.vehicles.find(car => car.id === 'm01-recovery')!.health, 100);
  const paid = restoreSave(altered(campaignSave('m02_offer'), data => {
    data.checkpoint.campaign.carefulDelivery = false;
    data.checkpoint.campaign.lastPayout = 220;
    data.checkpoint.rewardLedger = data.checkpoint.rewardLedger.filter((id: string) => id !== 'm01_bonus');
    data.checkpoint.cash -= 80;
  }), WORLD);
  assert.equal(paid.player.cash, 1000);
  assert.equal(paid.campaign.lastPayout, 220);
  assert.equal(paid.campaign.workshopUnlocked, true);
  assert.equal(paid.rewardLedger.includes('m01_bonus'), false);
  assert.deepEqual(restoreSave(serializeSave(paid), WORLD).campaign, paid.campaign);
});

test('save validation rejects impossible campaign stages, rewards, choices, services and vehicle records', () => {
  const valid = campaignSave('m03_offer');
  const mutations: [string, (data: any) => void][] = [
    ['unknown stage', data => { data.checkpoint.campaign.stage = 'm04_offer'; }],
    ['unknown choice', data => { data.checkpoint.campaign.m02Choice = 'both'; }],
    ['unknown state', data => { data.checkpoint.campaign.skipCampaign = true; }],
    ['partial state', data => { delete data.checkpoint.campaign.partnerRescued; }],
    ['null state', data => { data.checkpoint.campaign = null; }],
    ['missing milestone', data => { data.checkpoint.campaign.m01Complete = false; }],
    ['missing payment', data => { data.checkpoint.rewardLedger = data.checkpoint.rewardLedger.filter((id: string) => id !== 'm01_pay'); }],
    ['duplicate payment', data => { data.checkpoint.rewardLedger.push('m02_pay'); }],
    ['missing condition bonus', data => { data.checkpoint.rewardLedger = data.checkpoint.rewardLedger.filter((id: string) => id !== 'm01_bonus'); }],
    ['wrong payout', data => { data.checkpoint.campaign.lastPayout = 300; }],
    ['wrong trust', data => { data.checkpoint.campaign.breakwaterTrust = 3; }],
    ['missing workshop', data => { data.checkpoint.campaign.workshopUnlocked = false; }],
    ['missing freight access', data => { data.checkpoint.campaign.freightUnlocked = false; }],
    ['missing pressure event', data => { data.checkpoint.campaign.pressureTriggered = false; }],
    ['rescue on cargo path', data => { data.checkpoint.campaign.partnerRescued = true; }],
    ['invalid starting condition', data => { data.checkpoint.campaign.m01StartHealth = 100; }],
    ['invalid distance', data => { data.checkpoint.campaign.distance = null; }],
    ['new rewards without state', data => { delete data.checkpoint.campaign; }],
    ['missing essential vehicles', data => { delete data.checkpoint.campaignVehicles; }],
    ['null vehicle list', data => { data.checkpoint.campaignVehicles = null; }],
    ['duplicate essential vehicle', data => { data.checkpoint.campaignVehicles[1] = data.checkpoint.campaignVehicles[0]; }],
    ['unknown essential vehicle', data => { data.checkpoint.campaignVehicles[1].id = 'replacement-van'; }],
    ['wrong vehicle kind', data => { data.checkpoint.campaignVehicles[1].kind = 'coupe'; }],
    ['negative vehicle condition', data => { data.checkpoint.campaignVehicles[1].health = -1; }],
    ['vehicle outside world', data => { data.checkpoint.campaignVehicles[1].x = WORLD.bounds.maxX + 1; }],
    ['contradictory active vehicle', data => { data.checkpoint.vehicle.health = 100; }],
  ];
  for (const [label, mutate] of mutations) assert.throws(() => restoreSave(altered(valid, mutate), WORLD), SaveValidationError, label);
  assert.throws(() => restoreSave(altered(campaignSave('m01_collect'), data => {
    data.checkpoint.mission = JSON.parse(legacySave(false)).checkpoint.mission;
    data.checkpoint.rewardLedger = [];
  }), WORLD), SaveValidationError, 'M01 must not precede P00');
  assert.throws(() => restoreSave(altered(campaignSave('m01_collect'), data => {
    data.checkpoint.vehicle.health = data.checkpoint.campaignVehicles[0].health = 40;
  }), WORLD), SaveValidationError, 'damaged M01 cannot retain its careful bonus');
  assert.throws(() => restoreSave(altered(campaignSave('m02_collect'), data => {
    data.checkpoint.campaign.m02Choice = 'cargo';
  }), WORLD), SaveValidationError, 'an early harbor choice is invalid');
  assert.throws(() => restoreSave(altered(campaignSave('m02_assist'), data => {
    data.checkpoint.campaign.partnerRescued = true;
  }), WORLD), SaveValidationError, 'rescue cannot be claimed before the assistance stop');
});

test('corrupt campaign progress falls back to the old prologue save and preserves unreadable bytes', () => {
  const values = new Map<string, string>();
  const storage: SaveStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
  };
  const unreadable = altered(campaignSave('m03_offer'), data => { data.checkpoint.campaign.m02Choice = 'unknown'; });
  values.set(SAVE_PREFIX + '0', unreadable);
  values.set(SAVE_PREFIX + '1', legacySave(true));
  const loaded = loadCheckpoint(storage, WORLD);
  assert.ok(loaded.state); assert.equal(loaded.recovered, true); assert.equal(loaded.corrupt, true);
  assert.equal(loaded.state.player.cash, 780); assert.equal(loaded.state.mission.evidence, true);
  assert.equal(loaded.state.campaign.stage, 'm01_offer');
  storeCheckpoint(storage, loaded.state, WORLD);
  assert.ok([...values].some(([key, raw]) => key.startsWith('low-water:unreadable:') && raw === unreadable));
  assert.equal(loadCheckpoint(storage, WORLD).corrupt, false);
});

test('v0.2 harbor endings migrate to the M03 offer without changing either outcome', () => {
  for (const choice of ['cargo', 'partner'] as const) {
    const current = campaignSave('m03_offer', choice), expected = JSON.parse(current);
    const legacy = altered(current, data => {
      for (const key of ['m03Complete', 'workerRecruited', 'workerSafe', 'yardProtected', 'm03Approach']) delete data.checkpoint.campaign[key];
      data.checkpoint.campaign.stage = 'complete';
    });
    const restored = restoreSave(legacy, WORLD);
    assert.deepEqual(restored.campaign, expected.checkpoint.campaign);
    assert.deepEqual(restored.rewardLedger, expected.checkpoint.rewardLedger);
    assert.equal(restored.player.cash, expected.checkpoint.cash);
    const expectedCars = expected.checkpoint.campaignVehicles.map((car: VehicleSnapshot) => ({ ...car, modelId: defaultVehicleModel(car.kind).id }));
    assert.deepEqual(restored.checkpoint.campaignVehicles, expectedCars);
  }
  assert.throws(() => restoreSave(altered(campaignSave('m03_offer'), data => {
    delete data.checkpoint.campaign.workerSafe;
  }), WORLD), SaveValidationError, 'a partially missing new schema is not a legacy save');
});

function extractionFixture() {
  const state = createM03ChapterState(WORLD);
  interact(state, WORLD);
  assert.equal(state.campaign.stage, 'm03_reach_worker');
  assert.equal(state.peds.length, 3);
  return state;
}

test('a guard downed by gunfire stays on the pavement through checkpoint restore', () => {
  const state = extractionFixture(), guard = state.peds.find(actor => actor.role === 'guard')!;
  damageGuard(state, guard, guard.health, () => {}, true);
  assert.equal(guard.mode, 'downed');
  captureCheckpoint(state, WORLD);
  const restored = restoreSave(serializeSave(state), WORLD);
  const actor = restored.peds.find(npc => npc.id === guard.id)!;
  const position = [actor.x, actor.z];
  for (let i=0; i<120; i++) stepGame(restored, EMPTY_INPUT, FIXED_STEP, WORLD);
  assert.equal(actor.mode, 'downed');
  assert.equal(actor.health, 0);
  assert.deepEqual([actor.x, actor.z], position);
});

test('standalone chapter starts at the real briefing and on-foot encounter snapshots retain actors and the parked car', () => {
  const chapter = restoreSave(serializeSave(createM03ChapterState(WORLD)), WORLD);
  assert.equal(chapter.campaign.stage, 'm03_offer');
  assert.equal(chapter.player.vehicleId, null);
  assert.equal(chapter.player.cash, 1380);
  assert.equal(chapter.campaign.m02Choice, 'partner');
  assert.equal(chapter.campaign.m03Complete, false);
  assert.equal(chapter.peds.length, 0);
  assert.equal(chapter.rewardLedger.includes('m03_pay'), false);

  const state = extractionFixture(), worker = state.peds.find(actor => actor.role === 'worker')!;
  const guard = state.peds.find(actor => actor.role === 'guard')!, parked = state.vehicles.find(car => car.id === 'starter')!;
  Object.assign(state.campaign, { stage: 'm03_escort', workerRecruited: true, m03Approach: 'confront' });
  Object.assign(state.player, { x: 216, z: 38, heading: .7, vehicleId: null });
  Object.assign(worker, { x: 218, z: 35, health: 72, mode: 'following' });
  Object.assign(guard, { health: 38, mode: 'stunned', awareness: 1, stunTimer: .35, actionTimer: 0 });
  Object.assign(parked, { x: 214.5, z: 76, health: 8, driver: null });
  captureCheckpoint(state, WORLD);
  const actors = actorSnapshots(state), pose = structuredClone(state.checkpoint.playerPose);
  for (let retry = 0; retry < 2; retry++) {
    const restored = restoreSave(serializeSave(state), WORLD);
    assert.deepEqual(actorSnapshots(restored), actors);
    assert.deepEqual(restored.checkpoint.playerPose, pose);
    assert.equal(restored.player.vehicleId, null);
    assert.equal(restored.player.x, 216);
    assert.equal(restored.player.z, 38);
    assert.equal(restored.vehicles.find(car => car.id === 'starter')!.health, 8);
    assert.equal(restored.vehicles.find(car => car.id === 'starter')!.x, 214.5);
    resetCheckpoint(state, WORLD);
  }
});

test('a riding worker retains the actual damaged transport and unloading commits an on-foot checkpoint', () => {
  const state = extractionFixture(), worker = state.peds.find(actor => actor.role === 'worker')!;
  const car = state.vehicles.find(vehicle => vehicle.id === 'starter')!;
  Object.assign(state.campaign, { stage: 'm03_return', workerRecruited: true, m03Approach: 'quiet' });
  Object.assign(car, { x: 160, z: 80, health: 8, heading: Math.PI / 2, driver: 'player', speed: 0, vx: 0, vz: 0 });
  Object.assign(state.player, { x: car.x, z: car.z, heading: car.heading, vehicleId: car.id });
  Object.assign(worker, { x: car.x, z: car.z, heading: car.heading, mode: 'riding', vehicleId: car.id });
  for (const guard of state.peds.filter(actor => actor.role === 'guard')) guard.mode = 'retreat';
  captureCheckpoint(state, WORLD);
  const raw = serializeSave(state), restored = restoreSave(raw, WORLD);
  assert.equal(restored.peds.find(actor => actor.role === 'worker')!.vehicleId, 'starter');
  assert.equal(restored.checkpoint.companionVehicle!.health, 8);
  assert.equal(restored.vehicles.find(vehicle => vehicle.id === 'starter')!.health, 8);
  for (const mutate of [
    (data: any) => { delete data.checkpoint.companionVehicle; },
    (data: any) => { data.checkpoint.companionVehicle.id = 'missing-car'; },
    (data: any) => { data.checkpoint.companionVehicle.health = 100; },
    (data: any) => { data.checkpoint.peds.find((actor: any) => actor.role === 'worker').vehicleId = 'another-car'; },
    (data: any) => { data.checkpoint.playerPose.vehicleId = 'another-car'; },
  ]) assert.throws(() => restoreSave(altered(raw, mutate), WORLD), SaveValidationError);

  interact(restored, WORLD);
  stepGame(restored, EMPTY_INPUT, FIXED_STEP, WORLD);
  assert.equal(restored.player.vehicleId, null);
  assert.equal(restored.peds.find(actor => actor.role === 'worker')!.mode, 'following');
  assert.equal(restored.checkpoint.playerPose!.vehicleId, null);
  assert.equal(restored.checkpoint.companionVehicle, undefined);
  const walking = restoreSave(serializeSave(restored), WORLD);
  assert.equal(walking.player.vehicleId, null);
  assert.deepEqual(actorSnapshots(walking), restored.checkpoint.peds);
  assert.equal(walking.vehicles.find(vehicle => vehicle.id === 'starter')!.health, 8);
});

test('physical Mercer handoff commits payment and protection once and rejects contradictory actor saves', () => {
  const state = extractionFixture(), worker = state.peds.find(actor => actor.role === 'worker')!;
  Object.assign(state.campaign, { stage: 'm03_return', workerRecruited: true, m03Approach: 'quiet' });
  Object.assign(worker, { x: M03_ENCOUNTER.contact.x + 2, z: M03_ENCOUNTER.contact.z + 2, mode: 'following' });
  for (const guard of state.peds.filter(actor => actor.role === 'guard')) guard.mode = 'retreat';
  captureCheckpoint(state, WORLD);
  const cash = state.player.cash, trust = state.campaign.breakwaterTrust;
  interact(state, WORLD);
  assert.equal(state.campaign.stage, 'complete');
  assert.equal(state.player.cash, cash + 400);
  assert.equal(state.campaign.breakwaterTrust, trust + 4);
  assert.equal(state.campaign.yardProtected, true);
  assert.equal(state.campaign.workerSafe, true);
  assert.equal(worker.mode, 'safe');
  assert.equal(state.campaign.m02Choice, 'partner');
  assert.equal(state.mission.evidence, true);
  const raw = serializeSave(state);
  for (let retry = 0; retry < 3; retry++) {
    const restored = restoreSave(raw, WORLD);
    resetCheckpoint(restored, WORLD); interact(restored, WORLD);
    assert.equal(restored.player.cash, cash + 400);
    assert.equal(restored.campaign.breakwaterTrust, trust + 4);
    assert.equal(restored.rewardLedger.filter(id => id === 'm03_pay').length, 1);
  }
  for (const mutate of [
    (data: any) => { delete data.checkpoint.peds; },
    (data: any) => { delete data.checkpoint.playerPose; },
    (data: any) => { data.checkpoint.peds[0].role = 'worker'; },
    (data: any) => { data.checkpoint.peds[0].mode = 'following'; },
    (data: any) => { data.checkpoint.peds[0].awareness = 2; },
    (data: any) => { data.checkpoint.peds[0].x = null; },
    (data: any) => { data.checkpoint.peds[0].debug = true; },
    (data: any) => { data.checkpoint.peds[1] = data.checkpoint.peds[0]; },
    (data: any) => { data.checkpoint.campaign.yardProtected = false; },
    (data: any) => { data.checkpoint.campaign.breakwaterTrust = trust; },
    (data: any) => { data.checkpoint.rewardLedger.push('m03_pay'); },
    (data: any) => { data.checkpoint.peds.find((actor: any) => actor.role === 'worker').x = M03_ENCOUNTER.worker.x; },
  ]) assert.throws(() => restoreSave(altered(raw, mutate), WORLD), SaveValidationError);
});
