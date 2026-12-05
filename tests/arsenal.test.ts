import test from 'node:test';
import assert from 'node:assert/strict';
import { AMMO, freshLoadout, WEAPON_AMMO, WEAPONS, WEAPON_IDS, type WeaponId } from '../game/arsenal';
import { spawnM03Actors } from '../game/core/actors';
import { createCityExplorationState, createM03ChapterState } from '../game/core/chapter';
import { restoreSave, serializeSave } from '../game/core/save';
import { activeVehicle, captureCheckpoint, createGame, EMPTY_INPUT, FIXED_STEP, stepGame } from '../game/core/simulation';
import type { Collider, GameInput, GameState, VehicleState, WorldDefinition } from '../game/core/types';
import { WORLD } from '../game/world';
import { createVehicleMesh, disposeModel, poseVehicle } from '../game/render/models';
import { Mesh, MeshStandardMaterial } from 'three';

test('a wreck crumples and loses its lights, and a repair restores its original paint and shape', () => {
  const car = createVehicleMesh('compact'), untouched = createVehicleMesh('compact');
  const geometry = (car.getObjectByName('voxel-body') as Mesh).geometry;
  const positions = geometry.getAttribute('position'), colors = geometry.getAttribute('color');
  const cleanShape = positions.array.slice(), cleanPaint = colors.array.slice();
  const parked = { steering: 0, wheelSpin: 0, brakeLight: false, siren: false };
  poseVehicle(car, { ...parked, health: 0 }, 0);
  const lamp = (model: ReturnType<typeof createVehicleMesh>) => (model.getObjectByName('headlight') as Mesh).material as MeshStandardMaterial;
  assert.equal(car.getObjectByName('headlight-beams'), undefined, 'lighting comes from real projectors, never a ground triangle');
  assert.equal(lamp(car).emissiveIntensity, 0);
  assert.ok(lamp(untouched).emissiveIntensity > 0);
  assert.notDeepEqual(positions.array, cleanShape); assert.notDeepEqual(colors.array, cleanPaint);
  poseVehicle(car, { ...parked, health: 100 }, 0);
  assert.ok(lamp(car).emissiveIntensity > 0);
  assert.deepEqual(positions.array, cleanShape); assert.deepEqual(colors.array, cleanPaint);
  disposeModel(car); disposeModel(untouched);
});

function lot(obstacles: Collider[] = []) {
  const world: WorldDefinition = { ...WORLD, obstacles };
  const state = createGame(world, 7);
  for (const id of WEAPON_IDS) {
    state.arsenal.owned.push(id);
    state.arsenal.loaded[id] = WEAPONS[id].capacity;
    const ammo = WEAPON_AMMO[id];
    state.arsenal.reserve[ammo] = AMMO[ammo].cap;
  }
  const car = structuredClone(activeVehicle(state)!);
  state.vehicles = [];
  Object.assign(state.player, { vehicleId: null, x: 0, z: 0, heading: 0 });
  function park(id: string, x: number, z: number, heading = 0): VehicleState {
    const v: VehicleState = {
      ...structuredClone(car),
      id,
      x,
      z,
      heading,
      role: 'parked',
      driver: null,
      speed: 0,
      vx: 0,
      vz: 0,
      health: 100,
    };
    state.vehicles.push(v);
    return v;
  }
  function run(ticks = 1, input: Partial<GameInput> = {}) {
    for (let i = 0; i < ticks; i++) stepGame(state, { ...EMPTY_INPUT, aimX: 1, aimZ: 0, ...input }, FIXED_STEP, world);
  }
  const fire = (equip: WeaponId, aimDistance = 15) => run(1, { equip, attack: true, aimDistance });
  return { state, world, park, run, fire };
}
const wall: Collider = { id: 'wall', x: 11, z: 0, width: 1, depth: 20, height: 8 };
const lastShot = (s: GameState) => s.events.filter((e) => e.weaponFx?.kind === 'shot').at(-1)!.weaponFx!;

test('all eight slots fire once through normal gameplay input and can be holstered', () => {
  for (const id of WEAPON_IDS) {
    const { state, fire, run } = lot();
    fire(id);
    assert.equal(state.arsenal.loaded[id], WEAPONS[id].capacity - 1, id);
    assert.equal(lastShot(state).weapon, id);
    run(1, { equip: 'unarmed', attack: true });
    assert.equal(state.events.at(-1)?.key, 'player_strike');
  }
  assert.equal(createGame(WORLD).arsenal.equipped, 'unarmed');
  assert.equal(createCityExplorationState(WORLD).arsenal.equipped, 'unarmed');
});

test('hits stop on the first rotated car or wall and pellets aggregate on impact', () => {
  const a = lot([wall]);
  const front = a.park('front', 7, 1.55),
    back = a.park('back', 16, 0);
  a.fire('kingfisher');
  assert.equal(lastShot(a.state).traces![0].surface, 'metal');
  assert.equal(front.health, 75);
  assert.equal(back.health, 100);
  front.heading = Math.PI / 2;
  a.run(24);
  a.fire('kingfisher');
  assert.equal(front.health, 75);
  assert.equal(back.health, 100);
  assert.equal(lastShot(a.state).traces![0].to.x, 10.5);
  assert.equal(lastShot(a.state).traces![0].surface, 'stone');
  const b = lot();
  const car = b.park('broadside', 5, 0, Math.PI / 2);
  b.fire('coachlight');
  assert.equal(lastShot(b.state).traces?.length, 7);
  assert.equal(car.health, 100 - 7 * WEAPONS.coachlight.damage);
});

test('automatic cadence, manual reload, interrupted reload and empty auto-reload share one magazine', () => {
  const { state, fire, run } = lot();
  fire('switchback');
  run(25, { attack: true });
  assert.equal(state.arsenal.shots, 5);
  run(1, { reload: true });
  assert.ok(state.arsenal.reloadLeft > 0);
  run(20, { attack: true });
  assert.equal(state.arsenal.shots, 5);
  run(1, { equip: 'kingfisher' });
  run(1, { equip: 'switchback' });
  assert.equal(state.arsenal.reloadLeft, 0);
  assert.equal(state.arsenal.loaded.switchback, 19);
  run(1, { reload: true });
  run(90);
  assert.equal(state.arsenal.loaded.switchback, 24);
  fire('coachlight');
  run(24);
  fire('coachlight');
  run(28);
  assert.ok(state.arsenal.reloadLeft > 0);
  run(90);
  assert.equal(state.arsenal.loaded.coachlight, 2);
});

test('Third Rail chains only to distinct targets in reach and clear of cover', () => {
  const a = lot([{ ...wall, x: 10, z: 7, depth: 1, width: 16 }]);
  const first = a.park('first', 11, 0),
    second = a.park('second', 15, 4),
    third = a.park('third', 21, 4),
    hidden = a.park('hidden', 14, 10);
  a.fire('relay');
  assert.equal(lastShot(a.state).traces?.length, 3);
  assert.ok(first.health < second.health && second.health < third.health && third.health < 100);
  assert.equal(hidden.health, 100);
});

test('a disc rebounds off a wall, hits behind the player and expires within its travel budget', () => {
  const a = lot([wall]),
    back = a.park('behind', -6, 0);
  a.fire('dead-letter');
  a.run(25);
  assert.ok(a.state.arsenal.flights[0].dx < 0);
  a.run(120);
  assert.ok(back.health < 100);
  assert.equal(a.state.arsenal.flights.length, 0);
});

test('rocket bursts respect solid cover, affect nearby cars and preserve the Crown salvage route', () => {
  const a = lot([wall]),
    crown = a.park('crown', 7, 0),
    covered = a.park('sheltered', 13.1, 0);
  a.park('adjacent', 7, 4);
  crown.health = 40;
  a.state.mission.stage = 'collect';
  a.fire('roman-candle');
  a.run(28);
  assert.equal(crown.health, 0);
  assert.equal(a.state.mission.targetWrecked, true);
  assert.ok(a.state.events.some((e) => e.key === 'target_wrecked'));
  assert.equal(covered.health, 100);
  assert.ok(a.state.vehicles.find((v) => v.id === 'adjacent')!.health < 100);
  assert.ok(a.state.player.health < 100);
});

test('Dock Charge lands at cursor range, waits, then damages the area once', () => {
  const a = lot(),
    car = a.park('next-to-bell', 9, 4);
  a.fire('depth-charge', 9);
  a.run(41);
  const f = a.state.arsenal.flights[0];
  assert.equal(f.phase, 'waiting');
  assert.ok(Math.abs(f.x - 9) < 0.05);
  assert.equal(car.health, 100);
  a.run(60);
  assert.ok(car.health < 100);
  assert.equal(a.state.events.filter((e) => e.weaponFx?.kind === 'blast').length, 1);
});

test('Undertow attracts visible cars before the final pulse and ignores a nonfinite cursor range', () => {
  const a = lot(),
    car = a.park('mutable', 15, 5);
  a.fire('eventide', 15);
  a.run(55);
  assert.equal(a.state.arsenal.flights[0].phase, 'well');
  assert.ok(car.vz < 0);
  assert.equal(car.health, 100);
  a.run(100);
  assert.ok(car.health < 100);
  assert.equal(a.state.arsenal.flights.length, 0);
  a.fire('eventide', NaN);
  assert.equal(a.state.arsenal.flights[0].limit, WEAPONS.eventide.range);
});

test('only one-handed weapons fire from a car and a passing motorist cannot instantly alert police', () => {
  const a = lot(),
    driver = a.park('mine', 0, 0),
    passerby = a.park('witness', 6, 12);
  driver.driver = 'player';
  a.state.player.vehicleId = driver.id;
  passerby.driver = 'traffic';
  passerby.route = [
    { x: 6, z: 12 },
    { x: 6, z: 40 },
  ];
  a.state.city.freeRoam = true;
  a.fire('coachlight');
  assert.equal(a.state.arsenal.shots, 0);
  a.fire('kingfisher');
  assert.equal(a.state.arsenal.shots, 1);
  assert.equal(driver.health, 100);
  assert.equal(a.state.wanted.tier, 0);
  assert.ok(!a.state.events.some(e=>e.key==='disturbance_reported'));
  a.run(25);
  a.fire('switchback');
  assert.equal(a.state.arsenal.shots, 2);
});

test('shooting a guard alerts the others and counts as confrontation during extraction', () => {
  const a = lot();
  a.state.campaign.stage = 'm03_reach_worker';
  spawnM03Actors(a.state);
  const guards = a.state.peds.filter((p) => p.role === 'guard');
  Object.assign(guards[0], { x: 9, z: 0 });
  Object.assign(guards[1], { x: 13, z: 6 });
  a.fire('kingfisher');
  assert.equal(guards[0].health, 35);
  assert.equal(lastShot(a.state).traces![0].surface, 'actor');
  assert.equal(a.state.events.filter(e => e.key === 'weapon_wound').length, 1);
  assert.equal(a.state.campaign.m03Approach, 'confront');
  assert.equal(guards[1].mode, 'chase');
});

test('checkpoints round-trip magazines without live projectiles and accept legacy equipment', () => {
  const s = createM03ChapterState(WORLD);
  s.arsenal.owned.push('dead-letter');
  s.arsenal.loaded['dead-letter'] = WEAPONS['dead-letter'].capacity;
  stepGame(s, { ...EMPTY_INPUT, equip: 'dead-letter', attack: true }, FIXED_STEP, WORLD);
  assert.equal(s.arsenal.flights.length, 1);
  captureCheckpoint(s, WORLD);
  const raw = serializeSave(s),
    saved = restoreSave(raw, WORLD);
  assert.equal(saved.arsenal.equipped, 'dead-letter');
  assert.equal(saved.arsenal.loaded['dead-letter'], 4);
  assert.equal(saved.arsenal.flights.length, 0);
  assert.equal(saved.arsenal.reloadLeft, 0);
  const json = JSON.parse(raw);
  json.checkpoint.loadout.loaded.relay = 20;
  assert.throws(() => restoreSave(JSON.stringify(json), WORLD));
  delete json.checkpoint.loadout;
  assert.deepEqual(restoreSave(JSON.stringify(json), WORLD).arsenal.loaded, freshLoadout().loaded);
});
