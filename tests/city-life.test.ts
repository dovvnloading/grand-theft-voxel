import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY_CONTRACTS, CITY_FINDS, CITY_SERVICES, cityContract } from '../game/city-activities';
import { CITY_DISTRICTS, districtAt } from '../game/city-content';
import { cancelCityContract, cityObjective, createCityState, interactCity, snapshotCity, stepCity, trackCityContract, type CityHooks } from '../game/core/city-life';
import { activeVehicle, captureCheckpoint, createGame, EMPTY_INPUT, FIXED_STEP, interact, objectiveFor, resetCheckpoint, stepGame, vehiclePopulationLimit } from '../game/core/simulation';
import { restoreSave, SaveValidationError, serializeSave } from '../game/core/save';
import { createCityExplorationState, createM03ChapterState } from '../game/core/chapter';
import { CHAPTER_SAVE_PREFIX, CITY_SAVE_PREFIX, SAVE_PREFIX, loadCheckpoint, storeCheckpoint, type SaveStorage } from '../game/storage';
import { clearRouteSegment, streetRoute } from '../game/navigation';
import type { GameInput, GameState, Vec2 } from '../game/core/types';
import { WORLD } from '../game/world';
import { M03_ENCOUNTER } from '../game/m03-content';

function fixture(id = 'dock-prescriptions', onFoot = false): GameState {
  const s = createGame(WORLD);
  s.city = createCityState(true);
  const start = cityContract(id)!.start, car = activeVehicle(s)!;
  Object.assign(car, start, { heading: Math.PI, speed: 0, vx: 0, vz: 0 });
  Object.assign(car.previous, start, { heading: Math.PI });
  Object.assign(s.player, start, { heading: Math.PI, vehicleId: onFoot ? null : car.id });
  if (onFoot) { car.x += 8; car.driver = null; }
  s.vehicles = s.vehicles.filter(vehicle => vehicle.id === car.id || vehicle.id === 'crown');
  return s;
}
function hooks(s: GameState, capture = true): CityHooks {
  return {
    emit(type, key, extra = {}) { s.events.push({ type, key, ...extra, id: ++s.eventSerial }); },
    reward(id, amount) { if (s.rewardLedger.includes(id)) return false; s.rewardLedger.push(id); s.player.cash += amount; return true; },
    capture() { if (capture) captureCheckpoint(s, WORLD); },
  };
}
function put(s: GameState, point: Vec2): void {
  const car = activeVehicle(s);
  if (car) Object.assign(car, point, { speed: 0, vx: 0, vz: 0 });
  Object.assign(s.player, point);
}

test('city jobs cover all districts with distinct loops and accessible physical pickup points', () => {
  assert.equal(CITY_CONTRACTS.length, 12);
  for (const kind of ['courier', 'taxi', 'circuit', 'salvage']) assert.equal(CITY_CONTRACTS.filter(item => item.kind === kind).length, 3);
  assert.equal(CITY_SERVICES.length, 6); assert.equal(CITY_FINDS.length, 12);
  for (const service of CITY_SERVICES) assert.equal(districtAt(service.position.x, service.position.z)?.id, service.districtId, service.id);
  assert.equal(new Set(CITY_CONTRACTS.map(item => item.id)).size, CITY_CONTRACTS.length);
  assert.equal(new Set(CITY_CONTRACTS.map(item => item.districtId)).size, CITY_DISTRICTS.length);
  const points = [...CITY_CONTRACTS.flatMap(item => [item.start, ...item.stops.map(stop => stop.position)]), ...CITY_SERVICES.map(item => item.position)];
  for (const point of points) {
    assert.ok(clearRouteSegment(point, point, WORLD, 2.9), `vehicle clearance at ${point.x},${point.z}`);
    assert.ok(streetRoute(WORLD.locations.starter, point).length > 1, `street access to ${point.x},${point.z}`);
  }
  for (const item of CITY_FINDS) assert.ok(clearRouteSegment(item.position, item.position, WORLD, .65), item.id);
});

test('tracking chooses a pickup without accepting remotely and cannot redirect an active job', () => {
  const s = fixture(), h = hooks(s, false);
  assert.equal(trackCityContract(s, 'saltline-run'), true);
  assert.equal(s.city.active, null);
  assert.deepEqual(cityObjective(s, WORLD)!.target, cityContract('saltline-run')!.start);
  assert.equal(trackCityContract(s, 'missing-contract'), false);
  trackCityContract(s, 'dock-prescriptions');
  assert.equal(interactCity(s, WORLD, h), true);
  assert.equal(s.city.active!.contractId, 'dock-prescriptions');
  assert.equal(trackCityContract(s, 'saltline-run'), false);
  assert.equal(trackCityContract(s, null), false);
  assert.equal(cancelCityContract(s, h), true);
  assert.equal(s.city.active, null);
  assert.equal(s.player.cash, 250);
});

test('delivery requires the original vehicle, a stopped handoff and clear pursuit; each repeat gets one payment', () => {
  const s = fixture(), h = hooks(s, false), contract = cityContract('dock-prescriptions')!;
  interactCity(s, WORLD, h);
  const car = activeVehicle(s)!;
  put(s, contract.stops[0].position);
  car.speed = 4;
  interactCity(s, WORLD, h); assert.ok(s.city.active); assert.equal(s.player.cash, 250);
  car.speed = 0; s.player.vehicleId = null;
  assert.equal(interactCity(s, WORLD, h), false); assert.ok(s.city.active);
  s.player.vehicleId = car.id; s.wanted.phase = 'search';
  interactCity(s, WORLD, h); assert.ok(s.city.active);
  s.wanted.phase = 'clear'; interactCity(s, WORLD, h);
  assert.equal(s.city.active, null); assert.equal(s.city.completed[contract.id], 1);
  assert.equal(s.player.cash, 250 + contract.payout + contract.bonus);
  const paid = s.player.cash;
  interactCity(s, WORLD, h); assert.equal(s.player.cash, paid);
  put(s, contract.start); interactCity(s, WORLD, h); put(s, contract.stops[0].position); interactCity(s, WORLD, h);
  assert.equal(s.city.completed[contract.id], 2);
  assert.equal(s.player.cash, 250 + 2 * (contract.payout + contract.bonus));
  assert.equal(s.rewardLedger.filter(id => id.startsWith('city_job_')).length, 2);
});

test('circuits only advance their next physical gate in the accepted car', () => {
  const s = fixture('civic-circuit'), h = hooks(s, false), contract = cityContract('civic-circuit')!;
  interactCity(s, WORLD, h);
  put(s, contract.stops[2].position); stepCity(s, .1, WORLD, h);
  assert.equal(s.city.active!.step, 0);
  for (const stop of contract.stops) { put(s, stop.position); stepCity(s, .1, WORLD, h); }
  assert.equal(s.city.active, null); assert.equal(s.city.completed[contract.id], 1);
});

test('salvage requires an on-foot pickup before its separate on-foot return', () => {
  const s = fixture('tenants-tools', true), h = hooks(s, false), contract = cityContract('tenants-tools')!;
  interactCity(s, WORLD, h); assert.equal(s.city.active!.vehicleId, null);
  put(s, contract.stops[1].position); interactCity(s, WORLD, h);
  assert.equal(s.city.active!.step, 0); assert.equal(s.player.cash, 250);
  s.player.vehicleId = 'starter'; put(s, contract.stops[0].position);
  assert.equal(interactCity(s, WORLD, h), false, 'E remains available to exit the car');
  assert.equal(s.city.active!.step, 0);
  s.player.vehicleId = null; put(s, contract.stops[0].position);
  interactCity(s, WORLD, h); assert.equal(s.city.active!.step, 1);
  assert.equal(s.player.cash, 250);
  put(s, contract.stops[1].position); interactCity(s, WORLD, h);
  assert.equal(s.city.active, null); assert.equal(s.city.completed[contract.id], 1);
  assert.equal(s.player.cash, 250 + contract.payout + contract.bonus);
});

test('a damaged fare and expired contract fail cleanly, preserve cash and can be retried', () => {
  const s = fixture('last-orders'), h = hooks(s, false), contract = cityContract('last-orders')!;
  interactCity(s, WORLD, h); activeVehicle(s)!.health = 54; stepCity(s, 1, WORLD, h);
  assert.equal(s.city.active, null); assert.equal(s.player.cash, 250); assert.deepEqual(s.city.completed, {});
  assert.equal(s.city.trackedContractId, contract.id);
  activeVehicle(s)!.health = 100; interactCity(s, WORLD, h);
  assert.ok(s.city.active);
  stepCity(s, contract.timeLimit, WORLD, h);
  assert.equal(s.city.active, null); assert.equal(s.player.cash, 250);
  assert.match(s.city.lastResult!, /Time expired/);
});

test('repair fees are exact and repairing does not erase damage to earn a clean-delivery bonus', () => {
  const s = fixture(), h = hooks(s, false), contract = cityContract('dock-prescriptions')!;
  interactCity(s, WORLD, h);
  const repair = CITY_SERVICES.find(item => item.kind === 'repair')!;
  activeVehicle(s)!.health = 70; put(s, repair.position);
  interactCity(s, WORLD, h);
  assert.equal(activeVehicle(s)!.health, 100); assert.equal(s.player.cash, 250 - repair.price);
  assert.equal(s.city.active!.damageTaken, 30);
  put(s, contract.stops[0].position); interactCity(s, WORLD, h);
  assert.equal(s.player.cash, 250 - repair.price + contract.payout);
  assert.equal(s.rewardLedger.some(id => id.startsWith('city_bonus_')), false);
  const poor = fixture(), ph = hooks(poor, false); poor.player.cash = 10; activeVehicle(poor)!.health = 35; put(poor, repair.position);
  interactCity(poor, WORLD, ph); assert.equal(activeVehicle(poor)!.health, 35); assert.equal(poor.player.cash, 10);
});

test('street finds require leaving the vehicle and cannot pay twice', () => {
  const s = fixture(), h = hooks(s, false), item = CITY_FINDS[0];
  put(s, item.position); interactCity(s, WORLD, h);
  assert.equal(s.city.found.length, 0);
  if (s.city.active) cancelCityContract(s, h);
  s.player.vehicleId = null; put(s, item.position);
  interactCity(s, WORLD, h);
  assert.deepEqual(s.city.found, [item.id]); assert.equal(s.player.cash, 250 + item.amount);
  interactCity(s, WORLD, h); assert.equal(s.player.cash, 250 + item.amount);
});

test('an actual courier run traverses the expanded streets through ordinary driving inputs', () => {
  const s = fixture(), contract = cityContract('dock-prescriptions')!;
  const step = (input: Partial<GameInput> = {}) => stepGame(s, { ...EMPTY_INPUT, ...input }, FIXED_STEP, WORLD);
  const press = () => { step({ interact: true }); step(); };
  press(); assert.equal(s.city.active!.contractId, contract.id);
  const clamp = (n: number) => Math.max(-1, Math.min(1, n));
  const points = [[-360, 80], [-400, 80], [-400, -240], [-360, -240], [-360, -255]];
  for (const [index, [x, z]] of points.entries()) {
    let arrived = false;
    for (let tick = 0; tick < 3600; tick++) {
      const car = activeVehicle(s)!; assert.ok(car && car.health > 0, 'the delivery vehicle stays driveable');
      const dx = x - car.x, dz = z - car.z, range = Math.hypot(dx, dz), last = index === points.length - 1;
      if (range < (last ? 3.5 : 6)) { arrived = true; break; }
      const heading = Math.atan2(dx, -dz), turn = Math.atan2(Math.sin(heading - car.heading), Math.cos(heading - car.heading));
      const speed = Math.min(14, Math.max(4, range * .6)) * (Math.abs(turn) > .8 ? .5 : 1);
      step({ throttle: car.speed < speed ? 1 : 0, brake: car.speed > speed + 1 ? .6 : 0, steer: clamp(turn * 2) });
    }
    assert.ok(arrived, `road waypoint ${x},${z}`);
  }
  for (let tick = 0; tick < 180 && activeVehicle(s)!.speed > .1; tick++) step({ brake: 1 });
  press();
  assert.equal(s.city.active, null); assert.equal(s.city.completed[contract.id], 1);
  assert.ok(s.stats.distance > 350, 'the player physically crossed the new city blocks');
  assert.equal(s.mission.stage, 'delivery', 'Explore City has not fabricated campaign progress');
  assert.ok(s.player.cash >= 250 + contract.payout);
});

test('city progress, timers and parked contract car persist without duplicate payouts', () => {
  const s = fixture(), h = hooks(s), contract = cityContract('dock-prescriptions')!;
  interactCity(s, WORLD, h); stepCity(s, 5, WORLD, h);
  s.player.vehicleId = null;
  s.vehicles.find(car => car.id === s.city.active!.vehicleId)!.driver = null;
  s.player.x += 3; captureCheckpoint(s, WORLD);
  const restored = restoreSave(serializeSave(s), WORLD);
  assert.deepEqual(restored.city, snapshotCity(s.city));
  assert.equal(restored.player.vehicleId, null);
  assert.equal(restored.checkpoint.cityVehicle!.id, s.city.active!.vehicleId);
  assert.equal(restored.city.active!.elapsed, 5);
  restored.player.vehicleId = restored.city.active!.vehicleId;
  put(restored, contract.stops[0].position); interactCity(restored, WORLD, hooks(restored));
  const paid = restored.player.cash;
  const again = restoreSave(serializeSave(restored), WORLD); resetCheckpoint(again, WORLD);
  interactCity(again, WORLD, hooks(again));
  assert.equal(again.player.cash, paid); assert.equal(again.city.completed[contract.id], 1);
});

test('legacy saves receive empty city progress and corrupt city states are rejected', () => {
  const original = createGame(WORLD), old = JSON.parse(serializeSave(original));
  delete old.checkpoint.city; delete old.checkpoint.cityVehicle;
  assert.deepEqual(restoreSave(JSON.stringify(old), WORLD).city, createCityState());
  const s = fixture(); interactCity(s, WORLD, hooks(s));
  const raw = serializeSave(s);
  const changes: ((data: any) => void)[] = [
    data => { data.checkpoint.city.active.contractId = 'unknown'; },
    data => { data.checkpoint.city.active.step = 99; },
    data => { data.checkpoint.city.active.elapsed = -1; },
    data => { data.checkpoint.city.active.elapsed = 115; },
    data => { data.checkpoint.city.active.vehicleId = 'missing-car'; },
    data => { data.checkpoint.city.active.lastHealth = 1; },
    data => { delete data.checkpoint.cityVehicle; },
    data => { data.checkpoint.cityVehicle.x = WORLD.bounds.maxX + 1; },
    data => { data.checkpoint.city.completed['dock-prescriptions'] = 1; },
    data => { data.checkpoint.city.found = ['ferry-token']; },
    data => { data.checkpoint.city.discovered = ['crown-hill', 'crown-hill']; },
    data => { data.checkpoint.city.totalEarned = 1; },
    data => { data.checkpoint.city.trackedContractId = 'saltline-run'; },
    data => { data.checkpoint.city.freeRoam = 'yes'; },
    data => { delete data.checkpoint.city.freeRoam; },
    data => { data.checkpoint.city.admin = true; },
  ];
  for (const change of changes) { const data = JSON.parse(raw); change(data); assert.throws(() => restoreSave(JSON.stringify(data), WORLD), SaveValidationError); }
});

test('Explore City saves remain independent of both the campaign and Everybody Eats chapter', () => {
  const values = new Map<string, string>();
  const storage: SaveStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); } };
  const campaign = createGame(WORLD), chapter = createM03ChapterState(WORLD), city = createCityExplorationState(WORLD);
  storeCheckpoint(storage, campaign, WORLD, SAVE_PREFIX);
  storeCheckpoint(storage, chapter, WORLD, CHAPTER_SAVE_PREFIX);
  const campaignBytes = values.get(SAVE_PREFIX + '0'), chapterBytes = values.get(CHAPTER_SAVE_PREFIX + '0');
  assert.equal(city.city.freeRoam, true);
  assert.equal(city.mission.completed, false); assert.equal(city.campaign.m03Complete, false);
  assert.deepEqual(city.rewardLedger, []);
  city.player.vehicleId = null; put(city, CITY_FINDS[0].position);
  interactCity(city, WORLD, hooks(city));
  storeCheckpoint(storage, city, WORLD, CITY_SAVE_PREFIX);
  assert.equal(values.get(SAVE_PREFIX + '0'), campaignBytes);
  assert.equal(values.get(CHAPTER_SAVE_PREFIX + '0'), chapterBytes);
  const restoredCity = loadCheckpoint(storage, WORLD, CITY_SAVE_PREFIX).state!;
  assert.equal(restoredCity.city.freeRoam, true); assert.equal(restoredCity.city.found.length, 1);
  assert.equal(restoredCity.player.cash, 310); assert.equal(restoredCity.mission.completed, false);
  assert.equal(loadCheckpoint(storage, WORLD, SAVE_PREFIX).state!.city.freeRoam, false);
  assert.equal(loadCheckpoint(storage, WORLD, CHAPTER_SAVE_PREFIX).state!.campaign.stage, 'm03_offer');
});

test('tracking and district discovery preserve an on-foot player before the first paid city activity', () => {
  const tracked = createM03ChapterState(WORLD);
  Object.assign(tracked.player, { x: -360, z: -415, vehicleId: null });
  trackCityContract(tracked, 'saltline-run'); captureCheckpoint(tracked, WORLD);
  const continued = restoreSave(serializeSave(tracked), WORLD);
  assert.equal(continued.player.vehicleId, null); assert.equal(continued.player.x, -360); assert.equal(continued.player.z, -415);
  assert.equal(continued.campaign.stage, 'm03_offer');
  const exploring = createM03ChapterState(WORLD);
  Object.assign(exploring.player, { x: -360, z: -415, vehicleId: null });
  stepGame(exploring, EMPTY_INPUT, FIXED_STEP, WORLD);
  const discovered = restoreSave(serializeSave(exploring), WORLD);
  assert.equal(discovered.player.vehicleId, null); assert.equal(discovered.player.x, -360);
  assert.ok(discovered.city.discovered.includes('municipal-core'));
  const story = createGame(WORLD), originalPosition = { x: story.checkpoint.vehicle.x, z: story.checkpoint.vehicle.z };
  put(story, { x: -320, z: -480 }); stepGame(story, EMPTY_INPUT, FIXED_STEP, WORLD);
  assert.deepEqual({ x: story.checkpoint.vehicle.x, z: story.checkpoint.vehicle.z }, originalPosition, 'discovery does not replace an active story checkpoint');
  assert.ok(restoreSave(serializeSave(story), WORLD).city.discovered.includes('municipal-core'));
});

test('saving a critical contract car does not repeatedly count the same damage', () => {
  const s = fixture(); interactCity(s, WORLD, hooks(s));
  activeVehicle(s)!.health = .5;
  captureCheckpoint(s, WORLD);
  assert.equal(s.city.active!.damageTaken, 99.5); assert.equal(s.city.active!.lastHealth, .5);
  assert.equal(s.checkpoint.city!.active!.lastHealth, 1); assert.equal(s.checkpoint.cityVehicle!.health, 1);
  for (let i = 0; i < 3; i++) captureCheckpoint(s, WORLD);
  stepCity(s, .1, WORLD, hooks(s));
  assert.equal(s.city.active!.damageTaken, 99.5);
  const restored = restoreSave(serializeSave(s), WORLD);
  assert.equal(restored.city.active!.damageTaken, 99.5); assert.equal(activeVehicle(restored)!.health, 1);
});

test('a paused map capture cannot replace a valid checkpoint with a wrecked active contract', () => {
  const s = fixture(); interactCity(s, WORLD, hooks(s));
  const safe = serializeSave(s); activeVehicle(s)!.health = 0;
  trackCityContract(s, s.city.active!.contractId); captureCheckpoint(s, WORLD);
  assert.equal(serializeSave(s), safe);
  stepCity(s, .1, WORLD, hooks(s));
  assert.equal(s.city.active, null);
  const restored = restoreSave(serializeSave(s), WORLD);
  assert.equal(restored.city.active, null); assert.equal(restored.player.vehicleId, null);
  assert.equal(restored.city.trackedContractId, 'dock-prescriptions');
});

test('the original yard repair preserves city damage and an active city job cannot start a second repo', () => {
  const s = fixture(), contract = cityContract('dock-prescriptions')!;
  interact(s, WORLD); activeVehicle(s)!.health = 70; put(s, WORLD.locations.yard); interact(s, WORLD);
  assert.equal(activeVehicle(s)!.health, 100); assert.equal(s.city.active!.damageTaken, 30);
  put(s, contract.stops[0].position); interact(s, WORLD);
  assert.equal(s.player.cash, 250 - 60 + contract.payout);
  assert.equal(s.rewardLedger.some(id => id.startsWith('city_bonus_')), false);
  const campaign = createM03ChapterState(WORLD);
  campaign.player.vehicleId = 'starter'; campaign.vehicles.find(car => car.id === 'starter')!.driver = 'player';
  put(campaign, contract.start); interact(campaign, WORLD);
  assert.ok(campaign.city.active);
  const repo = campaign.vehicles.find(car => car.id === campaign.sideJob.carId)!;
  campaign.player.vehicleId = null; Object.assign(campaign.player, { x: repo.x + 3, z: repo.z });
  interact(campaign, WORLD);
  assert.equal(campaign.player.vehicleId, repo.id); assert.equal(campaign.sideJob.active, false);
  assert.equal(campaign.city.active!.vehicleId, 'starter');
});

test('city progress does not block the next story briefing and free roam never starts P00', () => {
  const story = createM03ChapterState(WORLD);
  story.player.vehicleId = null; put(story, CITY_FINDS[0].position); interact(story, WORLD);
  assert.equal(story.city.found.length, 1);
  trackCityContract(story, 'all-city'); put(story, M03_ENCOUNTER.contact); interact(story, WORLD);
  assert.equal(story.campaign.stage, 'm03_reach_worker'); assert.equal(cityObjective(story, WORLD), null);
  assert.ok(story.peds.length > 0); assert.notEqual(objectiveFor(story, WORLD).title, 'All City, One Night');
  const free = createCityExplorationState(WORLD);
  free.vehicles = free.vehicles.filter(car => car.id === 'starter' || car.id === 'crown');
  put(free, WORLD.locations.yard); interact(free, WORLD);
  assert.equal(free.player.vehicleId, null); assert.equal(free.mission.stage, 'delivery');
  const crown = free.vehicles.find(car => car.id === 'crown')!;
  Object.assign(free.player, { x: crown.x + 3, z: crown.z }); interact(free, WORLD);
  assert.equal(free.player.vehicleId, 'crown'); assert.equal(free.mission.stage, 'delivery');
  assert.deepEqual(free.rewardLedger, []);
});

test('Explore City responds to repeated witnessed collisions without requiring campaign completion', () => {
  const world = { ...WORLD, obstacles: [] }, s = createCityExplorationState(world);
  const player = activeVehicle(s)!, template = structuredClone(s.vehicles.find(car => car.id !== player.id)!);
  for (let i = 0; i < 3; i++) {
    Object.assign(player, { x: 0, z: 100, heading: 0, vx: 0, vz: -24, speed: 24, health: 100, damageCooldown: 0, driver: 'player' });
    const witness = structuredClone(template);
    Object.assign(witness, { id: 'city-witness', x: 0, z: 96.8, heading: 0, vx: 0, vz: 0, speed: 0, health: 100, damageCooldown: 0, role: 'traffic', driver: 'traffic', route: [] });
    s.vehicles = [player, witness]; s.player.health = 100; s.time += 2;
    stepGame(s, EMPTY_INPUT, FIXED_STEP, world, world.bounds);
  }
  assert.equal(s.wanted.phase, 'alert'); assert.equal(s.wanted.tier, 1);
  assert.equal(s.mission.completed, false); assert.equal(s.mission.stage, 'delivery');
});

test('responding patrols never evict the parked vehicle required by an active city contract', () => {
  const s = fixture(); interact(s, WORLD);
  const required = activeVehicle(s)!;
  s.player.vehicleId = null; required.driver = null;
  Object.assign(s.player, { x: 0, z: 0 });
  s.vehicles = [required, s.vehicles.find(car => car.id === 'crown')!];
  while (s.vehicles.length < vehiclePopulationLimit(WORLD)) {
    const index = s.vehicles.length, filler = structuredClone(required);
    Object.assign(filler, { id: `city-budget-${index}`, x: -400 + index % 12 * 7, z: -720 + Math.floor(index / 12) * 9, driver: null, role: 'parked' });
    s.vehicles.push(filler);
  }
  Object.assign(s.wanted, { phase: 'alert', tier: 1, spawned: false, timer: 3.25, lastKnown: { x: 0, z: 0 } });
  stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD, { minX: -40, maxX: 40, minZ: -40, maxZ: 40 });
  assert.ok(s.vehicles.some(car => car.role === 'police'), 'a real patrol was added at the population limit');
  assert.ok(s.vehicles.some(car => car.id === required.id));
  assert.equal(s.city.active!.vehicleId, required.id);
});

test('menu checkpoint capture cannot commit a downed companion during pending recovery', () => {
  const s = createM03ChapterState(WORLD); interact(s, WORLD);
  assert.equal(s.campaign.stage, 'm03_reach_worker');
  const safe = serializeSave(s), worker = s.peds.find(ped => ped.role === 'worker')!;
  worker.health = 0; worker.mode = 'downed'; s.recoveryTimer = 1;
  captureCheckpoint(s, WORLD);
  assert.equal(serializeSave(s), safe);
  const restored = restoreSave(serializeSave(s), WORLD);
  assert.equal(restored.peds.find(ped => ped.role === 'worker')!.health, 100);
});
