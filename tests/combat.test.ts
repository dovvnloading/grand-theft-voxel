import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, EMPTY_INPUT, FIXED_STEP } from '../game/core/simulation';
import { createCombatState, hasMissingAmmo, refillCombat, restoreCombat, snapshotCombat, stepCombat, traceShot,
  type CombatEmit, type CombatHooks } from '../game/core/combat';
import type { GameEvent, GameInput, GameState, NpcState, VehicleState, WorldDefinition } from '../game/core/types';
import { WEAPON_CATALOG, WEAPONS, WEAPON_ORDER, type FirearmId } from '../game/weapon-catalog';
import { vehicleSpec } from '../game/vehicle-catalog';
import { WORLD } from '../game/world';

function actor(id: string, x: number, z: number): NpcState {
  return { id, x, z, heading: 0, role: 'guard', health: 100, mode: 'patrol', awareness: 0,
    attackCooldown: 0, actionTimer: 0, stunTimer: 0, searchTimer: 0, damageCooldown: 0, patrolIndex: 0,
    lastKnown: { x, z }, vehicleId: null, previous: { x, z, heading: 0 }, moving: false,
    path: [], pathIndex: 0, repathTimer: 0 };
}
function civilian(id: string, x: number, z: number): GameState['crowd'][number] {
  // Combat deliberately depends only on identity, position and living health.
  return { id, x, z, heading: 0, health: 100, mode: 'walk', vx: 0, vz: 0,
    previous: { x, z, heading: 0 } } as GameState['crowd'][number];
}
function fixture(seed = 734): {
  s: GameState; world: WorldDefinition; events: GameEvent[]; car: VehicleState;
  hits: { id: string; damage: number; strength?: number }[]; noise: number[];
  emit: CombatEmit; hooks: CombatHooks; step(input?: Partial<GameInput>, dt?: number): void;
  advance(seconds: number, input?: Partial<GameInput>, dt?: number): void;
} {
  const world = { ...WORLD, bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 }, obstacles: [] };
  const s = createGame(WORLD, seed), car = structuredClone(s.vehicles[0]);
  s.player = { ...s.player, x: 0, z: 0, heading: 0, vehicleId: null, health: 100 };
  s.foot.aimX = 0; s.foot.aimZ = -1; s.foot.dodgeTimer = 0;
  s.combat = createCombatState(seed); s.crowd = []; s.peds = []; s.vehicles = []; s.recoveryTimer = 0;
  const events: GameEvent[] = [], hits: { id: string; damage: number; strength?: number }[] = [], noise: number[] = [];
  const emit: CombatEmit = (type, key, extra) => events.push({ id: events.length + 1, type, key, ...extra });
  const hooks: CombatHooks = {
    damageNpc(ped, damage, _dx, _dz, strength) { hits.push({ id: ped.id, damage, strength }); ped.health = Math.max(0, ped.health - damage); },
    damageCivilian(ped, damage, _dx, _dz, strength) { hits.push({ id: ped.id, damage, strength }); ped.health = Math.max(0, ped.health - damage); },
    damageVehicle(car, damage) { hits.push({ id: car.id, damage }); car.health = Math.max(0, car.health - damage); },
    noise(_position, radius) { noise.push(radius); },
  };
  const step = (input: Partial<GameInput> = {}, dt = FIXED_STEP) => stepCombat(s, { ...EMPTY_INPUT, ...input }, dt, world, emit, hooks);
  const advance = (seconds: number, input: Partial<GameInput> = {}, dt = FIXED_STEP) => {
    for (let time = 0; time < seconds - 1e-8; time += dt) step(input, dt);
  };
  return { s, world, events, car, hits, noise, emit, hooks, step, advance };
}
const shots = (events: GameEvent[]) => events.filter(event => event.key === 'weapon_fired');

test('weapon tuning is immutable and combat inventories never alias each other or checkpoints', () => {
  assert.ok(Object.isFrozen(WEAPON_CATALOG) && Object.isFrozen(WEAPONS) && Object.isFrozen(WEAPON_ORDER));
  for (const weapon of WEAPON_CATALOG) {
    assert.ok(Object.isFrozen(weapon));
    assert.ok(weapon.magazineSize > 0 && weapon.maxReserve >= weapon.startingReserve);
    assert.ok(weapon.interval >= .05 && weapon.impactStrength > 0 && weapon.impactStrength <= 1);
  }
  const a = createCombatState(), b = createCombatState();
  a.ammo.sidearm.magazine--; a.equipped = 'sidearm'; a.reloadTimer = .8; a.attackHeld = true; a.muzzleTimer = .1;
  assert.equal(b.ammo.sidearm.magazine, WEAPONS.sidearm.magazineSize);
  const snapshot = snapshotCombat(a), restored = restoreCombat(snapshot, 4);
  snapshot.ammo.sidearm.reserve = 0;
  assert.notEqual(restored.ammo.sidearm.reserve, 0);
  restored.ammo.sidearm.magazine--;
  assert.equal(a.ammo.sidearm.magazine, WEAPONS.sidearm.magazineSize - 1);
  assert.equal(restored.equipped, 'sidearm'); assert.equal(restored.reloadTimer, 0);
  assert.equal(restored.attackHeld, false); assert.equal(restored.muzzleTimer, 0);
  assert.deepEqual(restoreCombat(undefined, 4), createCombatState(4));
});

test('a trace chooses the nearest living target independent of NPC iteration order', () => {
  const { s, world } = fixture();
  const far = actor('far', 0, -18), near = actor('near', 0, -6);
  s.peds = [far, near];
  const hit = traceShot(s, s.player, 0, -9, 40, world);
  assert.equal(hit.id, 'near'); assert.equal(hit.kind, 'npc'); assert.equal(hit.z, -5.47);
  near.health = 0;
  assert.equal(traceShot(s, s.player, 0, -1, 40, world).id, 'far');
  s.crowd.push(civilian('pedestrian', 0, -3));
  assert.equal(traceShot(s, s.player, 0, -1, 40, world).id, 'pedestrian');
});

test('solid-height cover stops shots, low curbs do not, and firing inside cover cannot escape it', () => {
  const { s, world } = fixture();
  s.peds.push(actor('behind-wall', 0, -12));
  world.obstacles.push({ id: 'wall', x: 0, z: -5, width: 4, depth: 1, height: 3 });
  const hit = traceShot(s, s.player, 0, -1, 40, world);
  assert.equal(hit.kind, 'world'); assert.equal(hit.id, 'wall'); assert.equal(hit.z, -4.5);
  assert.equal(hit.normalX, 0); assert.equal(hit.normalZ, 1);
  world.obstacles[0].height = .3;
  assert.equal(traceShot(s, s.player, 0, -1, 40, world).id, 'behind-wall');
  world.obstacles[0].height = 3; world.obstacles[0].z = 0;
  assert.equal(traceShot(s, s.player, 0, -1, 40, world).distance, 0);
});

test('oriented vehicle bodies and disabled wrecks block shots before a victim', () => {
  const { s, world, car } = fixture();
  s.peds.push(actor('occluded', 0, -20));
  Object.assign(car, { x: 0, z: -8, heading: Math.PI / 2, health: 0 }); s.vehicles.push(car);
  const hit = traceShot(s, s.player, 0, -1, 40, world);
  assert.equal(hit.kind, 'vehicle'); assert.equal(hit.id, car.id);
  assert.ok(Math.abs(hit.distance - (8 - vehicleSpec(car).width / 2)) < 1e-8);
  car.heading = 0;
  assert.ok(Math.abs(traceShot(s, s.player, 0, -1, 40, world).distance - (8 - vehicleSpec(car).length / 2)) < 1e-8);
});

test('traces skip protected passengers and downed encounter actors, reject invalid aim, and end at city bounds', () => {
  const { s, world } = fixture();
  const protectedActor = actor('passenger', 0, -4); protectedActor.mode = 'riding'; protectedActor.vehicleId = 'car';
  const downed = actor('downed', 0, -8); downed.mode = 'downed';
  s.peds = [protectedActor, downed, actor('valid', 0, -14)];
  assert.equal(traceShot(s, s.player, 0, -1, 40, world).id, 'valid');
  assert.equal(traceShot(s, s.player, Number.NaN, 1, 40, world).distance, 0);
  assert.equal(traceShot(s, s.player, 0, 0, 40, world).kind, 'none');
  assert.equal(traceShot(s, s.player, 0, 1, 140, world).z, world.bounds.maxZ);
  assert.equal(traceShot(s, s.player, 0, -1, -4, world).distance, 0);
});

test('a miss spends one round and makes noise without a blood or damage event', () => {
  const { s, step, events, hits, noise } = fixture(); s.combat.equipped = 'sidearm';
  step({ attack: true });
  assert.equal(s.combat.ammo.sidearm.magazine, WEAPONS.sidearm.magazineSize - 1);
  assert.equal(shots(events).length, 1); assert.equal(shots(events)[0].shot?.hitKind, 'none');
  assert.deepEqual(hits, []); assert.equal(events.some(event => !!event.impact), false);
  assert.deepEqual(noise, [WEAPONS.sidearm.noiseRadius]); assert.equal(s.combat.hitMarker, 0);
});

test('world and vehicle shots report material impacts, while flesh effects are owned by damage hooks', () => {
  const f = fixture(); f.s.combat.equipped = 'sidearm';
  f.world.obstacles.push({ id: 'cover', x: 0, z: -5, width: 4, depth: 1, height: 3 });
  f.s.peds.push(actor('behind-cover', 0, -9)); f.step({ attack: true });
  assert.equal(f.hits.length, 0);
  assert.equal(shots(f.events)[0].shot?.hitKind, 'concrete');
  assert.equal(f.events.find(event => event.impact)?.impact?.targetKind, 'world');
  f.world.obstacles = []; f.events.length = 0; f.advance(.4); f.step({ attack: true });
  assert.equal(f.hits.length, 1); assert.equal(f.hits[0].id, 'behind-cover');
  assert.equal(shots(f.events)[0].shot?.hitKind, 'flesh');
  assert.equal(f.events.some(event => !!event.impact), false, 'the hook owns the one flesh impact');
  assert.ok(f.s.combat.hitMarker > 0);
  f.s.peds = []; f.events.length = 0; f.advance(.4);
  Object.assign(f.car, { x: 0, z: -6, heading: 0, health: 1 }); f.s.vehicles.push(f.car); f.step({ attack: true });
  const impact = f.events.find(event => event.impact)!.impact!;
  assert.equal(impact.targetKind, 'vehicle'); assert.equal(impact.fatal, true);
  assert.equal(impact.damage, 1); assert.equal(impact.instigatorId, 'player'); assert.equal(f.car.health, 0);
});

test('sidearm and scattergun require fresh trigger presses, and holding attack never repeats them', () => {
  for (const weapon of ['sidearm', 'scattergun'] as FirearmId[]) {
    const f = fixture(); f.s.combat.equipped = weapon;
    f.advance(2, { attack: true }); assert.equal(shots(f.events).length, 1, weapon);
    f.step(); f.step({ attack: true }); assert.equal(shots(f.events).length, 2, weapon);
    f.step(); f.step({ attack: true }); assert.equal(shots(f.events).length, 2, 'cooldown resists rapid presses');
  }
});

test('held automatic fire has a stable cadence at different fixed-step durations', () => {
  const counts: number[] = [];
  for (const dt of [1 / 120, 1 / 60, 1 / 30]) {
    const f = fixture(); f.s.combat.equipped = 'automatic'; f.advance(.95, { attack: true }, dt);
    const count = shots(f.events).length; counts.push(count);
    assert.ok(count >= 10 && count <= 11, `cadence ${count} at ${dt}`);
    assert.equal(f.s.combat.ammo.automatic.magazine, WEAPONS.automatic.magazineSize - count);
    assert.equal(f.noise.length, count);
  }
  assert.ok(Math.max(...counts) - Math.min(...counts) <= 1);
});

test('scattergun spends one shell, emits one report and combines all pellets hitting a victim', () => {
  const f = fixture(); f.s.combat.equipped = 'scattergun'; f.s.peds.push(actor('close-target', 0, -2));
  f.step({ attack: true });
  assert.equal(shots(f.events).length, 1); assert.equal(f.events.filter(event => event.shot).length, WEAPONS.scattergun.pellets);
  assert.equal(f.s.combat.ammo.scattergun.magazine, WEAPONS.scattergun.magazineSize - 1);
  assert.equal(f.noise.length, 1); assert.equal(f.hits.length, 1); assert.equal(f.hits[0].id, 'close-target');
  assert.ok(f.hits[0].damage > 90); assert.ok(f.hits[0].strength! <= 1); assert.equal(f.s.peds[0].health, 0);
});

test('reload conserves total rounds, respects limited reserve and never overfills', () => {
  const f = fixture(); f.s.combat.equipped = 'sidearm'; f.s.combat.ammo.sidearm = { magazine: 2, reserve: 3 };
  f.step({ reload: true }); assert.equal(f.s.combat.reloadTimer, WEAPONS.sidearm.reloadTime);
  f.advance(WEAPONS.sidearm.reloadTime + .1, { reload: true, attack: true });
  assert.deepEqual(f.s.combat.ammo.sidearm, { magazine: 5, reserve: 0 });
  assert.equal(f.s.combat.reloadTimer, 0); assert.equal(f.s.combat.reloadWeapon, null);
  assert.equal(f.events.filter(event => event.key === 'weapon_reload').length, 1);
  assert.equal(shots(f.events).length, 0, 'a held semiauto trigger cannot fire when reload ends');
  f.step(); f.step({ reload: true }); assert.equal(f.s.combat.reloadTimer, 0, 'empty reserve cannot reload');
});

test('empty automatic starts one reload and resumes held fire only after the magazine is ready', () => {
  const f = fixture(); f.s.combat.equipped = 'automatic'; f.s.combat.ammo.automatic = { magazine: 0, reserve: 3 };
  f.step({ attack: true }); assert.equal(f.s.combat.reloadTimer, WEAPONS.automatic.reloadTime);
  f.advance(WEAPONS.automatic.reloadTime - .05, { attack: true }); assert.equal(shots(f.events).length, 0);
  f.advance(.5, { attack: true }); assert.equal(shots(f.events).length, 3);
  assert.deepEqual(f.s.combat.ammo.automatic, { magazine: 0, reserve: 0 });
  assert.equal(f.events.filter(event => event.key === 'weapon_reload').length, 1);
  assert.equal(f.events.filter(event => event.key === 'weapon_empty').length, 1, 'dry holding does not spam clicks');
});

test('switching cancels reload without transferring rounds, and never bypasses shot cooldown', () => {
  const f = fixture(); f.s.combat.equipped = 'sidearm'; f.s.combat.ammo.sidearm = { magazine: 1, reserve: 20 };
  f.step({ reload: true }); f.advance(.3); f.step({ weaponSlot: 2 });
  assert.equal(f.s.combat.equipped, 'automatic'); assert.equal(f.s.combat.reloadTimer, 0);
  f.advance(2); assert.deepEqual(f.s.combat.ammo.sidearm, { magazine: 1, reserve: 20 });
  f.step({ weaponSlot: 3 }); f.advance(.3); f.step({ attack: true });
  const cooldown = f.s.combat.cooldown; assert.ok(cooldown > .7);
  f.step({ weaponSlot: 2 }); f.step({ attack: true });
  assert.equal(shots(f.events).length, 1); assert.ok(f.s.combat.cooldown > .6);
  f.step({ weaponSlot: 99 }); assert.equal(f.s.combat.equipped, 'automatic');
});

test('cycle controls use press edges and remain inert while driving or recovering', () => {
  const f = fixture(); f.step({ weaponCycle: true }); assert.equal(f.s.combat.equipped, 'sidearm');
  f.advance(.3, { weaponCycle: true }); assert.equal(f.s.combat.equipped, 'sidearm');
  f.step(); f.step({ weaponCycle: true }); assert.equal(f.s.combat.equipped, 'automatic');
  f.s.player.vehicleId = 'car'; f.step(); f.step({ weaponSlot: 3, attack: true, reload: true });
  assert.equal(f.s.combat.equipped, 'automatic'); assert.equal(shots(f.events).length, 0);
  f.s.player.vehicleId = null; f.s.recoveryTimer = 1; f.step({ weaponSlot: 1, attack: true });
  assert.equal(f.s.combat.equipped, 'automatic'); assert.equal(shots(f.events).length, 0);
  f.s.recoveryTimer = 0; f.s.player.health = 0; f.step({ attack: true }); assert.equal(shots(f.events).length, 0);
});

test('dodging blocks attacks and bad timesteps do not mutate combat', () => {
  const f = fixture(); f.s.combat.equipped = 'automatic'; f.s.foot.dodgeTimer = .2;
  f.step({ attack: true }); assert.equal(shots(f.events).length, 0);
  const before = structuredClone(f.s.combat);
  for (const dt of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) f.step({ attack: true }, dt);
  assert.deepEqual(f.s.combat, before);
});

test('spread replays deterministically without consuming city randomness', () => {
  const a = fixture(77), b = fixture(77), c = fixture(78);
  const rng = a.s.rng;
  for (const f of [a, b, c]) { f.s.combat.equipped = 'automatic'; f.advance(.8, { attack: true }); }
  const paths = (f: ReturnType<typeof fixture>) => f.events.filter(event => event.shot).map(event => event.shot);
  assert.deepEqual(paths(a), paths(b)); assert.notDeepEqual(paths(a), paths(c)); assert.equal(a.s.rng, rng);
});

test('service refill restores the starting loadout without deleting surplus reserve ammo', () => {
  const combat = createCombatState(); assert.equal(hasMissingAmmo(combat), false);
  combat.ammo.sidearm.magazine = 0; combat.ammo.automatic.reserve = 1;
  combat.ammo.scattergun.reserve = WEAPONS.scattergun.maxReserve;
  combat.reloadTimer = 1; combat.reloadWeapon = 'sidearm';
  assert.equal(hasMissingAmmo(combat), true); refillCombat(combat);
  assert.equal(hasMissingAmmo(combat), false);
  assert.equal(combat.ammo.sidearm.magazine, WEAPONS.sidearm.magazineSize);
  assert.equal(combat.ammo.automatic.reserve, WEAPONS.automatic.startingReserve);
  assert.equal(combat.ammo.scattergun.reserve, WEAPONS.scattergun.maxReserve);
  assert.equal(combat.reloadTimer, 0); assert.equal(combat.reloadWeapon, null);
});
