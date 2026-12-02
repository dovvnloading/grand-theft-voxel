import assert from 'node:assert/strict';
import test from 'node:test';
import { DENNY_DESK, HARBOR_PHONE } from '../game/content';
import { CAMPAIGN_CONTACTS } from '../game/campaign-content';
import { createGame, activeVehicle, EMPTY_INPUT, FIXED_STEP, interact, interactionPrompt, stepGame } from '../game/core/simulation';
import { restoreSave, serializeSave } from '../game/core/save';
import { missionJournal } from '../game/mission-journal';
import { markup } from '../game/ui-markup';
import { WORLD } from '../game/world';
import { createCityExplorationState, createM03ChapterState } from '../game/core/chapter';
import { loadCurrentShift, storeCheckpoint, SAVE_PREFIX, CITY_SAVE_PREFIX, CHAPTER_SAVE_PREFIX } from '../game/storage';
import { acceptedOpening, afterP00, beside, board, collectTicket, placeCar, takeTarget } from './helpers/prologue';
import { cityContactPoint, CITY_CONTRACTS } from '../game/city-activities';
import { districtAt } from '../game/city-content';

test('new game stays off duty until Mara answers the physical phone on foot with a fresh input', () => {
  const s = createGame(WORLD);
  for (let i = 0; i < 480; i++) stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD);
  assert.equal(s.mission.elapsed, 0); assert.equal(s.mission.stage, 'offer');
  assert.ok(s.events.some(e => e.key === 'harbor_phone_ring')); assert.deepEqual(missionJournal(s).entries, []);
  placeCar(s, HARBOR_PHONE);
  stepGame(s, { ...EMPTY_INPUT, interact: true }, FIXED_STEP, WORLD);
  assert.equal(s.mission.stage, 'offer'); assert.equal(s.player.vehicleId, null);
  beside(s, HARBOR_PHONE);
  for (let i = 0; i < 18; i++) stepGame(s, { ...EMPTY_INPUT, interact: true }, FIXED_STEP, WORLD);
  assert.equal(s.mission.stage, 'offer');
  stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD);
  stepGame(s, { ...EMPTY_INPUT, interact: true }, FIXED_STEP, WORLD);
  assert.equal(s.mission.stage, 'delivery'); assert.equal(s.player.cash, 250);
  assert.deepEqual(missionJournal(s).entries.map(e => e.status), ['DONE', 'CURRENT']);
  const loaded = restoreSave(serializeSave(s), WORLD);
  assert.equal(loaded.player.vehicleId, null); assert.equal(loaded.mission.stage, 'delivery');
  assert.equal(loaded.vehicles.find(v => v.id === 'starter')!.x, HARBOR_PHONE.x);
});

test('Denny hands over the paper at the desk, and the paid bay cannot issue another ticket', () => {
  const s = acceptedOpening();
  beside(s, WORLD.locations.target); interact(s, WORLD); assert.equal(s.player.vehicleId, null);
  board(s, 'starter'); placeCar(s, WORLD.locations.yard); interact(s, WORLD);
  const saved = restoreSave(serializeSave(s), WORLD);
  assert.equal(saved.mission.stage, 'ticket'); assert.equal(saved.player.cash, 330);
  placeCar(saved, DENNY_DESK); interact(saved, WORLD); assert.equal(saved.mission.stage, 'ticket');
  beside(saved, { x: DENNY_DESK.x, z: DENNY_DESK.z + 8 }); interact(saved, WORLD);
  assert.equal(saved.mission.stage, 'ticket'); beside(saved, DENNY_DESK); interact(saved, WORLD);
  assert.equal(saved.mission.stage, 'collect');
  assert.equal(saved.rewardLedger.filter(x => x === 'delivery_pay').length, 1);
  assert.equal(districtAt(WORLD.locations.target.x, WORLD.locations.target.z)?.id, 'blackglass');
});

test('a disabled delivery car restores the call checkpoint and an arrest retries at the Palace', () => {
  const s = acceptedOpening(); activeVehicle(s)!.health = 0;
  for (let i = 0; i < 130; i++) stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD);
  assert.equal(s.mission.stage, 'delivery'); assert.equal(s.player.cash, 250); assert.equal(s.mission.failures, 1);
  assert.equal(s.vehicles.find(v => v.id === 'starter')!.health, 100);
  const chase = takeTarget(), safe = restoreSave(serializeSave(chase), WORLD);
  assert.equal(safe.mission.stage, 'collect'); assert.equal(safe.player.vehicleId, null);
  assert.ok(Math.hypot(safe.player.x - WORLD.locations.target.x, safe.player.z - WORLD.locations.target.z) < 4);
  assert.equal(safe.player.cash, 330);
});

test('Denny, Tess and street contacts only issue their own job when approached', () => {
  const s = afterP00(); beside(s, {x: CAMPAIGN_CONTACTS.tess.x + 9, z: CAMPAIGN_CONTACTS.tess.z}); interact(s, WORLD);
  assert.equal(s.campaign.stage, 'm01_offer'); beside(s, CAMPAIGN_CONTACTS.tess); interact(s, WORLD); assert.equal(s.campaign.stage, 'm01_collect');
  const city = createGame(WORLD), curb = cityContactPoint(CITY_CONTRACTS[0]); placeCar(city, {x: curb.x + 9,z: curb.z});
  beside(city, curb); assert.match(interactionPrompt(city, WORLD)!, /Ferry dispatcher/); interact(city, WORLD);
  assert.equal(city.city.active?.contractId, CITY_CONTRACTS[0].id); assert.equal(city.mission.stage, 'offer');
  assert.equal(restoreSave(serializeSave(city), WORLD).city.active?.vehicleId, 'starter');
  beside(city, HARBOR_PHONE); interact(city, WORLD); assert.equal(city.mission.stage, 'offer');
});

test('one Continue preserves old chapter and city saves, including a city job in progress', () => {
  const data = new Map<string,string>();
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string,v: string) => {data.set(k,v);} };
  const chapter = createM03ChapterState(WORLD); data.set(CHAPTER_SAVE_PREFIX + '0', serializeSave(chapter));
  assert.equal(loadCurrentShift(storage, WORLD).state!.campaign.stage, 'm03_offer');
  const city = createCityExplorationState(WORLD); placeCar(city, CITY_CONTRACTS[0].start); interact(city,WORLD);
  const old = JSON.parse(serializeSave(city)); old.checkpoint.mission.stage = 'delivery';
  data.set(CITY_SAVE_PREFIX+'0', JSON.stringify(old));
  const legacy = loadCurrentShift(storage,WORLD);
  assert.equal(legacy.prefix,CITY_SAVE_PREFIX); assert.equal(legacy.state!.mission.stage,'offer'); assert.equal(legacy.state!.city.freeRoam,false);
  assert.equal(legacy.state!.city.active?.contractId,CITY_CONTRACTS[0].id);
  storeCheckpoint(storage, legacy.state!, WORLD, legacy.prefix);
  const fresh = acceptedOpening(); collectTicket(fresh); storeCheckpoint(storage,fresh,WORLD,SAVE_PREFIX);
  assert.equal(loadCurrentShift(storage,WORLD).state!.mission.stage,'collect');
  assert.ok(data.has(CHAPTER_SAVE_PREFIX+'0') && data.has(CITY_SAVE_PREFIX+'0'));
});

test('the title opens the city and the pause notebook exposes only navigation', () => {
  const section = (id: string) => markup.split('id="' + id + '"')[1].split('</section>')[0];
  const actions = (html: string) => [...html.matchAll(/data-action="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(actions(section('title-screen')), ['continue', 'start', 'guide', 'settings']);
  assert.match(markup, /role="tab" id="pause-journal-tab"[^>]+aria-controls="campaign-screen"/);
  assert.match(markup, /id="campaign-screen"[^>]+role="tabpanel"/);
  const journal = markup.slice(markup.indexOf('id="campaign-screen"'), markup.indexOf('</button>', markup.indexOf('id="night-record"')));
  assert.deepEqual(actions(journal), ['close']);
  assert.ok(!actions(section('map-screen')).some(a => /mission|chapter|city-track/.test(a)));
});

test('the evidence handoff survives reload at the bench and pays exactly once', () => {
  const s = takeTarget();
  stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD); s.vehicles = s.vehicles.filter(v => v.role !== 'police');
  for (let i = 0; i < 1800; i++) stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD);
  assert.equal(s.mission.stage, 'return'); placeCar(s, WORLD.locations.yard); interact(s, WORLD);
  const saved = restoreSave(serializeSave(s), WORLD);
  assert.equal(saved.mission.stage, 'debrief'); assert.equal(saved.player.cash, 330); assert.equal(saved.mission.evidence, true);
  beside(saved, {x: DENNY_DESK.x + 12, z: DENNY_DESK.z}); interact(saved, WORLD);
  assert.equal(saved.mission.completed, false);
  beside(saved, DENNY_DESK); interact(saved, WORLD);
  const paid = restoreSave(serializeSave(saved), WORLD);
  assert.equal(paid.player.cash, 780); assert.equal(paid.rewardLedger.filter(id => id === 'p00_pay').length, 1);
  assert.equal(paid.campaign.stage, 'm01_offer');
});

test('a wall blocks the handset even within interaction range', () => {
  const s = createGame(WORLD);
  const blocked = { ...WORLD, obstacles: [...WORLD.obstacles, { id: 'phone-wall', x: HARBOR_PHONE.x - 1, z: HARBOR_PHONE.z, width: .25, depth: 3, height: 3 }] };
  beside(s, { x: HARBOR_PHONE.x - 2, z: HARBOR_PHONE.z }); interact(s, blocked);
  assert.equal(s.mission.stage, 'offer');
});
