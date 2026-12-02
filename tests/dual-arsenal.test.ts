import test from 'node:test';
import assert from 'node:assert/strict';
import { AMMO, WEAPON_AMMO, WEAPONS, WEAPON_IDS } from '../game/arsenal';
import { spawnM03Actors } from '../game/core/actors';
import { createM03ChapterState } from '../game/core/chapter';
import { restoreSave, serializeSave } from '../game/core/save';
import { captureCheckpoint, EMPTY_INPUT, FIXED_STEP, stepGame } from '../game/core/simulation';
import type { GameEvent, GameInput, GameState } from '../game/core/types';
import { WORLD } from '../game/world';

/** The street-supply locker (eight weapons) and the catalog (45 items) run side by side. */
function arena(keepVehicles = false): { state: GameState; run: (ticks?: number, input?: Partial<GameInput>) => GameEvent[] } {
  const state = createM03ChapterState(WORLD);
  for (const id of WEAPON_IDS) {
    state.arsenal.owned.push(id);
    state.arsenal.loaded[id] = WEAPONS[id].capacity;
    state.arsenal.reserve[WEAPON_AMMO[id]] = AMMO[WEAPON_AMMO[id]].cap;
  }
  state.crowd = [];
  if (!keepVehicles) {
    state.vehicles = [];
    Object.assign(state.player, { vehicleId: null, x: 0, z: 0, heading: Math.PI / 2 });
  }
  const run = (ticks = 1, input: Partial<GameInput> = {}) => {
    const from = state.eventSerial;
    for (let i = 0; i < ticks; i++) stepGame(state, { ...EMPTY_INPUT, aimX: 1, aimZ: 0, aimDistance: 14, ...input }, FIXED_STEP, WORLD);
    return state.events.filter(event => event.id > from);
  };
  return { state, run };
}
const streetShots = (events: GameEvent[]) => events.filter(event => event.weaponFx?.kind === 'shot');
const catalogShots = (events: GameEvent[]) => events.filter(event => event.key === 'weapon_fired');

test('drawing from either arsenal holsters the other, so one trigger fires exactly one weapon', () => {
  const { state, run } = arena();
  run(1, { weaponSlot: 1 });
  assert.equal(state.combat.equipped, 'sidearm');
  run(1, { equip: 'kingfisher' });
  assert.equal(state.arsenal.equipped, 'kingfisher');
  assert.equal(state.combat.equipped, 'unarmed', 'a street weapon holsters the catalog sidearm');
  const street = run(1, { attack: true });
  assert.equal(streetShots(street).length, 1);
  assert.equal(catalogShots(street).length, 0);

  run(1, { weaponSlot: 1 });
  assert.equal(state.combat.equipped, 'sidearm');
  assert.equal(state.arsenal.equipped, 'unarmed', 'a catalog slot holsters the street weapon');
  run(40);
  const catalog = run(1, { attack: true });
  assert.equal(catalogShots(catalog).length, 1);
  assert.equal(streetShots(catalog).length, 0);

  run(1, { equip: 'switchback' }); run(1, { weaponSlot: 0 });
  assert.equal(state.arsenal.equipped, 'unarmed', 'the catalog unarmed slot also puts a street weapon away');
  run(1, { equip: 'switchback' }); run(1, { weaponCycle: true });
  assert.equal(state.arsenal.equipped, 'unarmed');
  assert.notEqual(state.combat.equipped, 'unarmed');
  run(1, { equip: 'unarmed' });
  assert.equal(state.arsenal.equipped, 'unarmed');
  assert.equal(state.combat.equipped, 'unarmed', '0 holsters everything');
});

test('street gunfire uses the shared reaction path: crowd panic, injury events and guard alarm', () => {
  const { state, run } = arena();
  state.campaign.stage = 'm03_reach_worker';
  spawnM03Actors(state);
  const [target, other] = state.peds.filter(ped => ped.role === 'guard');
  Object.assign(target, { x: 9, z: 0 });
  Object.assign(other, { x: 14, z: 7 });
  const events = run(1, { equip: 'kingfisher', attack: true });
  const injury = events.find(event => event.key === 'damage_impact');
  assert.ok(injury?.impact, 'arsenal hits emit the same impact event the blood and hit reactions read');
  assert.equal(injury.impact.targetKind, 'npc');
  assert.equal(injury.impact.source, 'firearm');
  assert.ok(target.health < 100);
  assert.equal(other.mode, 'chase');
  assert.equal(state.campaign.m03Approach, 'confront');
});

test('a checkpoint keeps both inventories and restores the drawn street weapon without a catalog weapon', () => {
  const state = createM03ChapterState(WORLD);
  state.arsenal.owned.push('dead-letter');
  state.arsenal.loaded['dead-letter'] = WEAPONS['dead-letter'].capacity;
  const step = (input: Partial<GameInput>) => stepGame(state, { ...EMPTY_INPUT, ...input }, FIXED_STEP, WORLD);
  step({ weaponSlot: 2 });
  assert.equal(state.combat.equipped, 'automatic');
  step({ equip: 'dead-letter' });
  captureCheckpoint(state, WORLD);
  const restored = restoreSave(serializeSave(state), WORLD);
  assert.equal(restored.arsenal.equipped, 'dead-letter');
  assert.equal(restored.combat.equipped, 'unarmed', 'only one arsenal is drawn after a restore');
  assert.deepEqual(restored.arsenal.owned, state.arsenal.owned);
  assert.deepEqual(restored.combat.ammo, state.combat.ammo);
});
