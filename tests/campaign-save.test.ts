import test from 'node:test';
import assert from 'node:assert/strict';
import { createCampaign } from '../game/core/campaign';
import { createGame, interact, resetCheckpoint } from '../game/core/simulation';
import { restoreSave, serializeSave, SaveValidationError } from '../game/core/save';
import type { CampaignState, VehicleSnapshot } from '../game/core/types';
import { loadCheckpoint, storeCheckpoint, SAVE_PREFIX, type SaveStorage } from '../game/storage';
import { WORLD } from '../game/world';

const stages: CampaignState['stage'][] = ['m01_offer', 'm01_collect', 'm01_return', 'm02_offer', 'm02_collect', 'm02_drive', 'm02_choice', 'm02_assist', 'm02_deliver', 'complete'];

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
  campaign.m02Complete = stage === 'complete';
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
  cases.push(['m02_deliver', 'partner'], ['complete', 'partner']);
  for (const [stage, choice] of cases) {
    const raw = campaignSave(stage, choice), before = JSON.parse(raw);
    const restored = restoreSave(raw, WORLD);
    assert.deepEqual(restored.campaign, before.checkpoint.campaign, `${stage}/${choice} state`);
    assert.deepEqual(restored.checkpoint.campaignVehicles, before.checkpoint.campaignVehicles, `${stage}/${choice} cars`);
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
  for (const [stage, choice] of [['m02_offer', 'cargo'], ['complete', 'cargo'], ['complete', 'partner']] as const) {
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
  const valid = campaignSave('complete');
  const mutations: [string, (data: any) => void][] = [
    ['unknown stage', data => { data.checkpoint.campaign.stage = 'm03_offer'; }],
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
  const unreadable = altered(campaignSave('complete'), data => { data.checkpoint.campaign.m02Choice = 'unknown'; });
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
