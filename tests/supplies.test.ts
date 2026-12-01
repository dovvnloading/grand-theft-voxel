import test from 'node:test';
import assert from 'node:assert/strict';
import { AMMO, freshLoadout, WEAPONS, WEAPON_IDS } from '../game/arsenal';
import { CITY_CONTRACTS, CITY_FINDS, CITY_SERVICES } from '../game/city-activities';
import { districtAt } from '../game/city-content';
import { createCityExplorationState, createM03ChapterState } from '../game/core/chapter';
import { clearFootSegment, findFootRoute } from '../game/core/foot-navigation';
import { restoreSave, serializeSave } from '../game/core/save';
import { captureCheckpoint, createGame, EMPTY_INPUT, FIXED_STEP, interact, interactionPrompt, resetCheckpoint, stepGame } from '../game/core/simulation';
import type { GameInput, GameState, Vec2 } from '../game/core/types';
import { supplyLead, siteOffer, SUPPLY_SITES, WEAPON_SITES, weaponReleased } from '../game/supplies';
import { WORLD } from '../game/world';
import { streetRoute } from '../game/navigation';

const site = (id: string) => SUPPLY_SITES.find(p => p.id === id)!;
function tick(s: GameState, input: Partial<GameInput> = {}, frames = 1) {
  for (let i = 0; i < frames; i++) stepGame(s, { ...EMPTY_INPUT, ...input }, FIXED_STEP, WORLD);
}
function place(s: GameState, p: Vec2, driving = false) {
  const car = s.vehicles.find(v => v.id === 'starter')!;
  s.player.vehicleId = driving ? car.id : null;
  car.driver = driving ? 'player' : null;
  if (driving) Object.assign(car, { x: p.x, z: p.z, vx: 0, vz: 0, speed: 0 });
  Object.assign(s.player, { x: p.x, z: p.z });
}
const nearestRoad = (p: Vec2) => [...WORLD.roads.horizontal.map(z => ({ x: p.x, z })), ...WORLD.roads.vertical.map(x => ({ x, z: p.z }))]
  .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];

test('every supply address has foot access, room for its prop and a separate interaction from city business', () => {
  assert.equal(new Set(SUPPLY_SITES.map(p => p.id)).size, SUPPLY_SITES.length);
  assert.equal(new Set(SUPPLY_SITES.map(p => districtAt(p.x, p.z)?.id)).size, 6);
  assert.deepEqual(Object.keys(WEAPON_SITES).sort(), [...WEAPON_IDS].sort());
  const others = [...CITY_CONTRACTS.map(j => j.start), ...CITY_SERVICES.map(i => i.position), ...CITY_FINDS.map(i => i.position)];
  for (const p of SUPPLY_SITES) {
    assert.ok(clearFootSegment(p, p, WORLD, 1.3), p.id);
    assert.ok(findFootRoute(nearestRoad(p), p, WORLD).length >= 2, p.id);
    assert.ok(streetRoute(WORLD.locations.starter, p).length >= 2, p.id);
    for (const other of others) assert.ok(Math.hypot(p.x - other.x, p.z - other.z) > 6 + 2.8, p.id);
  }
});

test('locker directions follow earned availability, real stock and shared ammo capacity', () => {
  const s = createCityExplorationState(WORLD);
  assert.equal(supplyLead(s, 'kingfisher').site, WEAPON_SITES.kingfisher);
  assert.equal(supplyLead(s, 'eventide').site, undefined);
  place(s, WEAPON_SITES.kingfisher); tick(s);
  assert.equal(supplyLead(s, 'kingfisher').site?.id, 'tow-stores');
  place(s, site('tow-stores')); tick(s);
  const saved = restoreSave(serializeSave(s), WORLD);
  assert.equal(saved.player.vehicleId, null); assert.equal(saved.player.z, site('tow-stores').z);
  assert.notEqual(supplyLead(s, 'kingfisher').site?.id, 'tow-stores');
  s.arsenal.reserve.light = AMMO.light.cap;
  assert.equal(supplyLead(s, 'kingfisher').site, undefined);
  assert.match(supplyLead(s, 'kingfisher').text, /full/);
});

test('every new mode starts empty, hotkeys and passing cars cannot collect or equip a weapon', () => {
  for (const start of [createGame, createCityExplorationState, createM03ChapterState]) {
    const s = start(WORLD);
    assert.deepEqual(s.arsenal.owned, []);
    for (const id of WEAPON_IDS) tick(s, { equip: id });
    assert.equal(s.arsenal.equipped, 'unarmed');
    place(s, site('kingfisher'), true); tick(s);
    assert.deepEqual(s.arsenal.owned, []);
    assert.equal(siteOffer(s, WEAPON_SITES['roman-candle']), undefined);
    place(s, WEAPON_SITES.eventide); interact(s, WORLD);
    assert.equal(s.arsenal.owned.length, 0);
  }
});

test('loose pickups require a clear path and respect a deliberate holster and the current weapon', () => {
  const s = createCityExplorationState(WORLD), p = WEAPON_SITES.kingfisher;
  place(s, { x: p.x - 1.55, z: p.z });
  const wall = { id: 'partition', x: p.x - .76, z: p.z, width: .1, depth: 6, height: 4 };
  stepGame(s, EMPTY_INPUT, FIXED_STEP, { ...WORLD, obstacles: [...WORLD.obstacles, wall] });
  assert.equal(s.arsenal.equipped, 'unarmed'); tick(s);
  assert.deepEqual(s.arsenal.owned, ['kingfisher']); assert.equal(s.arsenal.loaded.kingfisher, 9);
  assert.equal(s.arsenal.equipped, 'kingfisher'); tick(s, { equip: 'unarmed' });
  place(s, site('coachlight')); tick(s, {}, 2);
  assert.deepEqual(s.arsenal.owned, ['kingfisher', 'coachlight']); assert.equal(s.arsenal.equipped, 'unarmed');
  place(s, p); tick(s); assert.equal(s.events.filter(e => e.key === 'supply_weapon').length, 2);
});

test('ammo caps, partial pickups, staying on a tin, travel, and persistent resupply clocks', () => {
  const s = createCityExplorationState(WORLD), p = site('tow-stores');
  place(s, p); s.arsenal.reserve.light = AMMO.light.cap; tick(s);
  assert.equal(siteOffer(s, p), 'ammo'); assert.equal(s.arsenal.restockAt[p.id], undefined);
  s.arsenal.reserve.light -= 3; tick(s);
  assert.equal(s.arsenal.reserve.light, AMMO.light.cap); assert.match(s.events.at(-1)!.text!, /\+3 /);
  assert.equal(s.arsenal.partialPacks[p.id],15); assert.equal(s.arsenal.restockAt[p.id],undefined);
  assert.equal(restoreSave(serializeSave(s), WORLD).arsenal.partialPacks[p.id],15);
  s.arsenal.reserve.light = 0; tick(s);
  assert.equal(s.arsenal.reserve.light,15); assert.equal(s.arsenal.partialPacks[p.id],undefined);
  const due = s.arsenal.restockAt[p.id]; assert.ok(due > s.time);
  s.arsenal.reserve.light = 0; captureCheckpoint(s, WORLD);
  const restored = restoreSave(serializeSave(s), WORLD);
  assert.equal(restored.arsenal.restockAt[p.id], due);
  restored.time = due + 1; tick(restored); assert.equal(restored.arsenal.reserve.light, 0);
  place(restored, { x: p.x + 32, z: p.z }, true); tick(restored);
  place(restored, p); tick(restored); assert.equal(restored.arsenal.reserve.light, 18);
});

test('finite shared reserve survives reload cancellation, partial reload, firing, retry and continue', () => {
  const s = createM03ChapterState(WORLD);
  place(s, site('kingfisher')); tick(s); place(s, site('switchback')); tick(s);
  tick(s, { equip: 'switchback' }); s.arsenal.reserve.light = 2;
  tick(s, { reload: true }); tick(s, { equip: 'kingfisher' });
  assert.equal(s.arsenal.reserve.light, 2); assert.equal(s.arsenal.loaded.switchback, 18);
  s.arsenal.loaded.kingfisher = 0; tick(s, {}, 100);
  assert.equal(s.arsenal.loaded.kingfisher, 2); assert.equal(s.arsenal.reserve.light, 0);
  tick(s, { attack: true }, 48); tick(s, { reload: true }, 30);
  assert.equal(s.arsenal.loaded.kingfisher, 0); assert.equal(s.arsenal.reloadLeft, 0);
  assert.equal(s.arsenal.shots, 2);
  const notices = s.events.filter(e => e.key === 'weapon_empty').length;
  tick(s, { attack: true }, 90);
  assert.equal(s.events.filter(e => e.key === 'weapon_empty').length, notices + 1);
  resetCheckpoint(s, WORLD); assert.equal(s.arsenal.loaded.kingfisher, 0); assert.equal(s.arsenal.loaded.switchback, 18);
  const saved = restoreSave(serializeSave(s), WORLD);
  assert.deepEqual(saved.arsenal.owned, ['kingfisher', 'switchback']); assert.equal(saved.arsenal.reserve.light, 0);
});

test('campaign milestones release the matching tier and the prototype also needs city records', () => {
  const s = createGame(WORLD);
  const released = () => WEAPON_IDS.filter(id => weaponReleased(s, id));
  assert.deepEqual(released(), ['kingfisher','coachlight']);
  s.mission.completed = true; assert.equal(released().length, 4);
  s.campaign.m01Complete = true; assert.equal(released().length, 6);
  s.campaign.m02Complete = true; assert.equal(released().length, 6);
  s.campaign.m03Complete = true; assert.equal(released().length, 7);
  s.city.found.push(...CITY_FINDS.slice(0, 3).map(f => f.id)); assert.equal(released().length, 8);
  assert.deepEqual(s.arsenal.owned, []);
});

test('actual contract handoffs and records release the restricted stores in a fresh city shift', () => {
  const s = createCityExplorationState(WORLD);
  function finish(index: number) {
    const job = CITY_CONTRACTS[index], driving = job.kind !== 'salvage';
    place(s, job.start, driving); interact(s, WORLD);
    assert.equal(s.city.active?.contractId, job.id);
    for (const stop of job.stops) {
      place(s, stop.position, driving);
      if (job.kind === 'circuit') tick(s); else interact(s, WORLD);
    }
    assert.equal(s.city.active, null); assert.ok(s.city.completed[job.id]);
  }
  finish(0); finish(0);
  assert.equal(weaponReleased(s, 'switchback'), false);
  for (let i = 1; i < 6; i++) finish(i);
  assert.equal(weaponReleased(s, 'roman-candle'), true); assert.equal(weaponReleased(s, 'eventide'), false);
  const depot = WEAPON_SITES['roman-candle'];
  place(s, depot, true); tick(s); assert.equal(s.arsenal.owned.length, 0);
  place(s, depot); tick(s); assert.equal(s.arsenal.owned.length, 0);
  assert.match(interactionPrompt(s, WORLD)!, /Claim Marlowe R4/); interact(s, WORLD);
  assert.equal(s.arsenal.loaded['roman-candle'], 1); assert.equal(s.arsenal.reserve.rockets, 0);
  interact(s, WORLD); assert.equal(s.arsenal.reserve.rockets, 0); assert.match(supplyLead(s, 'roman-candle').text, /resupplies in/);
  for (let i = 6; i < 9; i++) finish(i);
  assert.equal(weaponReleased(s, 'eventide'), false);
  for (const f of CITY_FINDS.slice(0,3)) { place(s, f.position); interact(s, WORLD); }
  assert.equal(weaponReleased(s, 'eventide'), true);
  place(s, WEAPON_SITES.eventide); tick(s); assert.deepEqual(s.arsenal.owned, ['roman-candle']);
  interact(s, WORLD); assert.equal(s.arsenal.loaded.eventide, 1);
  assert.equal(s.arsenal.equipped, 'roman-candle');
  const restored = restoreSave(serializeSave(s), WORLD);
  assert.deepEqual(restored.arsenal.owned, ['roman-candle', 'eventide']);
  restored.time = restored.arsenal.restockAt[depot.id] + 1; tick(restored);
  place(restored, depot); assert.match(interactionPrompt(restored, WORLD)!, /Draw 1 rocket/); interact(restored, WORLD);
  assert.equal(restored.arsenal.reserve.rockets, 1); interact(restored, WORLD); assert.equal(restored.arsenal.reserve.rockets, 1);
});

test('legacy magazines are migrated by earned access and invalid modern inventories are rejected', () => {
  const raw = JSON.parse(serializeSave(createCityExplorationState(WORLD)));
  const mags = Object.fromEntries(WEAPON_IDS.map(id => [id, WEAPONS[id].capacity]));
  raw.checkpoint.loadout = { equipped: 'kingfisher', loaded: { ...mags, kingfisher: 3 } };
  let migrated = restoreSave(JSON.stringify(raw), WORLD);
  assert.deepEqual(migrated.arsenal.owned, ['kingfisher']); assert.equal(migrated.arsenal.loaded.kingfisher, 3);
  assert.deepEqual(migrated.arsenal.reserve, freshLoadout().reserve); assert.equal(migrated.arsenal.loaded.eventide, 0);
  raw.checkpoint.loadout.equipped = 'eventide'; migrated = restoreSave(JSON.stringify(raw), WORLD);
  assert.deepEqual(migrated.arsenal.owned, []); assert.equal(migrated.arsenal.equipped, 'unarmed');
  for (const bad of [
    { equipped: 'eventide' }, { owned: ['kingfisher','kingfisher'] }, { owned: ['eventide'] }, { reserve: { ...freshLoadout().reserve, cores: .5 } },
    { loaded: { ...freshLoadout().loaded, switchback: 4 } }, { restockAt: { ghost: 10 } }, { restockAt: { 'tow-stores': 500 } },
    { partialPacks: { 'tow-stores': 19 } }, { partialPacks: { 'tow-stores': 2 }, restockAt: { 'tow-stores': 20 } },
  ]) {
    raw.checkpoint.loadout = { ...freshLoadout(), ...bad };
    assert.throws(() => restoreSave(JSON.stringify(raw), WORLD));
  }
});
