import test from 'node:test';
import assert from 'node:assert/strict';
import { createCityExplorationState, createM03ChapterState } from '../game/core/chapter';
import { createCombatState, snapshotCombat } from '../game/core/combat';
import { clearFootSegment } from '../game/core/foot-navigation';
import { captureCheckpoint, createGame, EMPTY_INPUT, FIXED_STEP, interact, interactionPrompt, resetCheckpoint, stepGame } from '../game/core/simulation';
import { restoreSave, SaveValidationError, serializeSave } from '../game/core/save';
import type { GameInput, GameState, NpcState, Vec2 } from '../game/core/types';
import { WEAPONS } from '../game/weapon-catalog';
import { vehicleSpec } from '../game/vehicle-catalog';
import { WORLD } from '../game/world';
import { beside, takeDispatch } from './helpers/prologue';
import { loadCheckpoint, storeCheckpoint } from '../game/storage';

const step = (s: GameState, input: Partial<GameInput> = {}) => stepGame(s, { ...EMPTY_INPUT, ...input }, FIXED_STEP, WORLD);
const advance = (s: GameState, seconds: number, input: Partial<GameInput> = {}) => {
  for (let i = 0; i < Math.ceil(seconds / FIXED_STEP); i++) step(s, input);
};
const aimAt = (s: GameState, target: Vec2) => {
  const dx = target.x - s.player.x, dz = target.z - s.player.z, length = Math.hypot(dx, dz);
  return { aimX: dx / length, aimZ: dz / length };
};
const guard = (s: GameState): NpcState => s.peds.find(ped => ped.id === 'm03-guard-1')!;
const worker = (s: GameState): NpcState => s.peds.find(ped => ped.role === 'worker')!;

function encounter(): GameState {
  const s = createM03ChapterState(WORLD);
  step(s, { interact: true }); step(s);
  assert.equal(s.campaign.stage, 'm03_reach_worker');
  // Isolate the authored encounter from randomly nearby traffic/witnesses. The
  // actual mission actors, geometry, fixed-step pipeline and damage hooks run.
  s.crowd = []; s.vehicles = s.vehicles.filter(car => car.driver !== 'traffic');
  s.events = [];
  return s;
}
function fireAt(s: GameState, target: Vec2): void {
  step(s, { attack: true, ...aimAt(s, target) });
}
function downGuard(s: GameState): NpcState {
  const target = guard(s);
  beside(s, { x: target.x, z: target.z + 5 });
  assert.ok(clearFootSegment(s.player, target, WORLD, 0));
  s.combat.equipped = 'sidearm';
  fireAt(s, target);
  advance(s, .32);
  fireAt(s, target);
  assert.equal(target.health, 0);
  return target;
}

test('actual firearm input wounds an authored guard once, alerts the encounter, and reports a flesh impact', () => {
  const s = encounter(), target = guard(s);
  beside(s, { x: target.x, z: target.z + 5 });
  step(s, { weaponSlot: 1 }); advance(s, .2);
  const before = target.health, ammo = s.combat.ammo.sidearm.magazine;
  fireAt(s, target);
  assert.ok(target.health < before && target.health > 0);
  assert.equal(s.combat.ammo.sidearm.magazine, ammo - 1);
  assert.equal(s.combat.equipped, 'sidearm'); assert.equal(target.mode, 'stunned');
  assert.equal(s.campaign.m03Approach, 'confront'); assert.equal(s.recoveryTimer, 0);
  const impacts = s.events.filter(event => event.impact?.targetId === target.id);
  assert.equal(impacts.length, 1); assert.equal(impacts[0].impact!.source, 'firearm');
  assert.equal(impacts[0].impact!.targetKind, 'npc'); assert.equal(impacts[0].impact!.fatal, false);
  assert.ok(Math.abs(impacts[0].impact!.damage - (before - target.health)) < 1e-8);
  assert.equal(s.events.filter(event => event.key === 'weapon_fired').length, 1);
  assert.equal(s.events.filter(event => event.key === 'player_strike').length, 0);
  assert.equal(s.events.filter(event => event.key === 'm03_alarm').length, 1);
});

test('equipping and attacking in the same tick never adds an unintended unarmed strike', () => {
  const s = encounter(), target = guard(s);
  beside(s, { x: target.x, z: target.z + 1.65 });
  const before = target.health;
  step(s, { weaponSlot: 1, attack: true, ...aimAt(s, target) });
  assert.equal(s.combat.equipped, 'sidearm'); assert.equal(target.health, before);
  assert.equal(s.events.some(event => event.key === 'player_strike'), false);
  assert.equal(s.events.some(event => event.key === 'weapon_fired'), false);
});

test('unarmed M03 confrontation keeps its nonlethal retreat outcome and the original three-strike damage', () => {
  const s = encounter(), target = guard(s);
  for (let hit = 0; hit < 3; hit++) {
    beside(s, { x: target.x, z: target.z + 1.65 });
    step(s, { attack: true, ...aimAt(s, target) });
    assert.equal(target.health, Math.max(0, 60 - (hit + 1) * 22));
    if (hit < 2) advance(s, .62);
  }
  assert.equal(target.mode, 'retreat'); assert.equal(s.combat.equipped, 'unarmed');
  assert.equal(s.events.filter(event => event.key === 'guard_retreat').length, 1);
  assert.equal(s.events.some(event => event.impact?.fatal), false);
  assert.equal(s.events.some(event => event.key === 'weapon_fired'), false);
  assert.equal(s.mission.failures, 0);
});

test('a firearm-downed guard remains down through extraction return instead of entering retreat AI', () => {
  const s = encounter(), target = downGuard(s);
  assert.equal(target.mode, 'downed');
  const lethal = s.events.find(event => event.impact?.targetId === target.id && event.impact.fatal);
  assert.ok(lethal); assert.equal(lethal.impact!.source, 'firearm');
  s.campaign.stage = 'm03_return'; s.campaign.workerRecruited = true;
  worker(s).mode = 'following';
  advance(s, .4);
  const resting = { x: target.x, z: target.z };
  advance(s, 1.5);
  assert.equal(target.health, 0); assert.equal(target.mode, 'downed'); assert.equal(target.moving, false);
  assert.deepEqual({ x: target.x, z: target.z }, resting);
  assert.equal(s.events.filter(event => event.key === 'guard_downed').length, 1);
});

test('a fatal vehicle contact uses actual vehicle integration and downs an authored guard', () => {
  const s = encounter(), target = guard(s), car = s.vehicles.find(vehicle => vehicle.id === 'starter')!;
  // A clear street isolates the contact calculation from yard walls.
  Object.assign(target, { x: 80, z: 30, previous: { x: 80, z: 30, heading: 0 }, mode: 'stunned', stunTimer: 2 });
  Object.assign(car, { x: 80, z: 36, heading: 0, previous: { x: 80, z: 36, heading: 0 },
    speed: 30, vx: 0, vz: -30, driver: 'player', health: 100 });
  Object.assign(s.player, { x: car.x, z: car.z, vehicleId: car.id });
  for (let i = 0; i < 30 && target.health > 0; i++) step(s, { throttle: 1 });
  assert.equal(target.health, 0); assert.equal(target.mode, 'downed');
  const impact = s.events.find(event => event.impact?.targetId === target.id && event.impact.source === 'vehicle');
  assert.ok(impact); assert.equal(impact.impact!.fatal, true);
  assert.equal(s.recoveryTimer, 0, 'the encounter can continue after the guard impact');
});

test('shooting Kian invokes protected checkpoint recovery and preserves evidence, cash and committed ammunition', () => {
  const s = encounter(), target = worker(s);
  beside(s, { x: target.x, z: target.z + 2 });
  s.combat.equipped = 'sidearm';
  captureCheckpoint(s, WORLD);
  const checkpoint = structuredClone(s.checkpoint), cash = s.player.cash, ledger = [...s.rewardLedger];
  for (let shot = 0; shot < 4 && target.health > 0; shot++) {
    fireAt(s, target);
    if (target.health > 0) advance(s, .32);
  }
  assert.equal(target.health, 0); assert.equal(target.mode, 'downed');
  assert.equal(s.recoveryReason, 'worker_downed'); assert.ok(s.recoveryTimer > 0);
  captureCheckpoint(s, WORLD); assert.deepEqual(s.checkpoint, checkpoint, 'a dying companion cannot replace the safe checkpoint');
  advance(s, 2);
  assert.equal(s.recoveryTimer, 0); assert.equal(worker(s).health, 100);
  assert.equal(s.campaign.stage, checkpoint.campaign!.stage);
  assert.equal(s.player.cash, cash); assert.deepEqual(s.rewardLedger, ledger);
  assert.equal(s.mission.evidence, true); assert.equal(s.mission.satchelRecovered, true);
  assert.equal(s.mission.failures, 1);
  assert.deepEqual(snapshotCombat(s.combat), checkpoint.combat);
  assert.equal(s.events.filter(event => event.key === 'worker_down').length, 1);
});

test('civilian firearm damage is driven by stepGame and leaves a persistent wounded pedestrian', () => {
  const s = createCityExplorationState(WORLD);
  s.vehicles = s.vehicles.filter(car => car.driver !== 'traffic');
  const ped = s.crowd.find(person => clearFootSegment({ x: person.x, z: person.z + 4 }, person, WORLD, .65)
    && s.vehicles.every(car => Math.hypot(car.x - person.x, car.z - person.z) > 12));
  assert.ok(ped); s.crowd = [ped];
  beside(s, { x: ped.x, z: ped.z + 4 }); s.combat.equipped = 'sidearm'; s.events = [];
  fireAt(s, ped);
  assert.ok(ped.health < 100 && ped.health > 0); assert.equal(ped.mode, 'downed');
  const wounds = s.events.filter(event => event.impact?.targetId === ped.id);
  assert.equal(wounds.length, 1); assert.equal(wounds[0].impact!.targetKind, 'civilian');
  assert.equal(wounds[0].impact!.source, 'firearm'); assert.equal(wounds[0].impact!.instigatorId, 'player');
  const health = ped.health;
  advance(s, .1);
  assert.equal(s.crowd.find(person => person.id === ped.id)?.health, health);
  assert.ok(ped.panicTimer > 0); assert.ok(s.combat.ammo.sidearm.magazine < WEAPONS.sidearm.magazineSize);
});

test('combat checkpoints round-trip ammunition and equipment while discarding transient timers and input latches', () => {
  const s = createCityExplorationState(WORLD);
  s.combat.equipped = 'automatic'; s.combat.ammo.automatic = { magazine: 11, reserve: 42 };
  s.combat.ammo.sidearm = { magazine: 0, reserve: 3 };
  Object.assign(s.combat, { reloadTimer: .8, reloadWeapon: 'automatic', cooldown: .1,
    muzzleTimer: .06, hitMarker: .15, attackHeld: true, reloadHeld: true, cycleHeld: true });
  captureCheckpoint(s, WORLD);
  const expected = snapshotCombat(s.combat), raw = serializeSave(s), saved = JSON.parse(raw);
  assert.deepEqual(Object.keys(saved.checkpoint.combat).sort(), ['ammo', 'armor', 'equipped', 'owned', 'version']);
  assert.deepEqual(saved.checkpoint.combat.owned, expected.owned);
  assert.equal(saved.checkpoint.combat.version, 2);
  assert.equal('crowd' in saved.checkpoint, false);
  const loaded = restoreSave(raw, WORLD);
  assert.deepEqual(snapshotCombat(loaded.combat), expected);
  for (const key of ['reloadTimer', 'cooldown', 'muzzleTimer', 'hitMarker'] as const) assert.equal(loaded.combat[key], 0);
  for (const key of ['attackHeld', 'reloadHeld', 'cycleHeld'] as const) assert.equal(loaded.combat[key], false);
  assert.equal(loaded.combat.reloadWeapon, null);
  loaded.combat.ammo.automatic.magazine = 0;
  assert.equal(loaded.checkpoint.combat!.ammo.automatic.magazine, 11, 'live inventory cannot mutate its committed checkpoint');
  resetCheckpoint(loaded, WORLD); assert.deepEqual(snapshotCombat(loaded.combat), expected);
});

test('legacy saves without equipment gain the complete unarmed default loadout', () => {
  const data = JSON.parse(serializeSave(createGame(WORLD)));
  delete data.checkpoint.combat;
  const loaded = restoreSave(JSON.stringify(data), WORLD);
  assert.deepEqual(loaded.combat, createCombatState(loaded.seed));
  captureCheckpoint(loaded, WORLD);
  const again = restoreSave(serializeSave(loaded), WORLD);
  assert.deepEqual(snapshotCombat(again.combat), snapshotCombat(loaded.combat));
});

test('save validation rejects incomplete, unknown, nonintegral and out-of-range firearm inventories', () => {
  const valid = JSON.parse(serializeSave(createGame(WORLD)));
  const cases: { name: string; mutate: (data: any) => void }[] = [
    { name: 'missing weapon', mutate: data => { delete data.checkpoint.combat.ammo.sidearm; } },
    { name: 'missing equipped', mutate: data => { delete data.checkpoint.combat.equipped; } },
    { name: 'missing magazine', mutate: data => { delete data.checkpoint.combat.ammo.sidearm.magazine; } },
    { name: 'missing reserve', mutate: data => { delete data.checkpoint.combat.ammo.sidearm.reserve; } },
    { name: 'unknown weapon', mutate: data => { data.checkpoint.combat.equipped = 'rocket'; } },
    { name: 'extra inventory', mutate: data => { data.checkpoint.combat.ammo.rocket = { magazine: 1, reserve: 1 }; } },
    { name: 'extra ammo field', mutate: data => { data.checkpoint.combat.ammo.sidearm.infinite = true; } },
    { name: 'extra equipment field', mutate: data => { data.checkpoint.combat.cooldown = 0; } },
    { name: 'negative magazine', mutate: data => { data.checkpoint.combat.ammo.sidearm.magazine = -1; } },
    { name: 'oversized magazine', mutate: data => { data.checkpoint.combat.ammo.sidearm.magazine = WEAPONS.sidearm.magazineSize + 1; } },
    { name: 'oversized reserve', mutate: data => { data.checkpoint.combat.ammo.automatic.reserve = WEAPONS.automatic.maxReserve + 1; } },
    { name: 'fractional magazine', mutate: data => { data.checkpoint.combat.ammo.sidearm.magazine = 1.5; } },
    { name: 'fractional reserve', mutate: data => { data.checkpoint.combat.ammo.sidearm.reserve = 1.5; } },
    { name: 'string ammo', mutate: data => { data.checkpoint.combat.ammo.sidearm.reserve = '12'; } },
    { name: 'null ammo', mutate: data => { data.checkpoint.combat.ammo.sidearm = null; } },
    { name: 'null equipment', mutate: data => { data.checkpoint.combat = null; } },
  ];
  for (const item of cases) {
    const data = structuredClone(valid); item.mutate(data);
    assert.throws(() => restoreSave(JSON.stringify(data), WORLD), SaveValidationError, item.name);
  }
});

test('downed guard snapshots remain valid and never persist transient hit reactions', () => {
  const s = encounter(), target = downGuard(s);
  assert.ok(target.reaction);
  captureCheckpoint(s, WORLD);
  const raw = serializeSave(s), parsed = JSON.parse(raw);
  const saved = parsed.checkpoint.peds.find((ped: { id: string }) => ped.id === target.id);
  assert.equal(saved.mode, 'downed'); assert.equal(saved.health, 0);
  for (const transient of ['reaction', 'previous', 'moving', 'path', 'pathIndex', 'repathTimer']) assert.equal(transient in saved, false);
  const restored = restoreSave(raw, WORLD), restoredGuard = guard(restored);
  assert.equal(restoredGuard.mode, 'downed'); assert.equal(restoredGuard.health, 0); assert.equal(restoredGuard.reaction, undefined);
  assert.equal(restored.campaign.m03Approach, 'confront');
  const invalid = structuredClone(parsed);
  invalid.checkpoint.peds.find((ped: { id: string }) => ped.id === target.id).health = 10;
  assert.throws(() => restoreSave(JSON.stringify(invalid), WORLD), SaveValidationError);
});

test('walking or sprinting into a parked car cannot injure the player', () => {
  for (const sprint of [false, true]) {
    const s = createGame(WORLD), car = s.vehicles[0];
    s.vehicles = [car]; s.crowd = [];
    Object.assign(car, { x: 0, z: 0, heading: 0, previous: { x: 0, z: 0, heading: 0 }, driver: null, speed: 0, vx: 0, vz: 0 });
    Object.assign(s.player, { x: vehicleSpec(car).width / 2 + .55, z: 0, vehicleId: null });
    for (let i = 0; i < 40; i++) step(s, { moveX: -1, sprint });
    assert.equal(s.player.health, 100);
    assert.equal(s.events.some(event => event.impact?.targetId === 'player'), false);
  }
});

test('on-foot yard ammunition restock costs $35 once and commits its cash and inventory together', () => {
  const s = createCityExplorationState(WORLD);
  beside(s, WORLD.locations.repair); s.combat.equipped = 'automatic';
  for (const ammo of Object.values(s.combat.ammo)) { ammo.magazine = 0; ammo.reserve = 0; }
  s.combat.reloadTimer = .5; s.combat.reloadWeapon = 'automatic';
  const cash = s.player.cash;
  assert.equal(interactionPrompt(s, WORLD), 'Restock ammunition at the yard · $35');
  step(s, { interact: true }); step(s, { interact: true });
  assert.equal(s.player.cash, cash - 35); assert.equal(s.checkpoint.cash, cash - 35);
  for (const weapon of Object.values(WEAPONS)) assert.deepEqual(s.combat.ammo[weapon.id],
    { magazine: weapon.magazineSize, reserve: weapon.startingReserve });
  assert.deepEqual(s.checkpoint.combat, snapshotCombat(s.combat));
  assert.equal(s.combat.reloadTimer, 0); assert.equal(s.combat.reloadWeapon, null);
  assert.equal(s.events.filter(event => event.key === 'supply_ammo').length, 1);
  const loaded = restoreSave(serializeSave(s), WORLD);
  assert.equal(loaded.player.cash, cash - 35); assert.deepEqual(snapshotCombat(loaded.combat), snapshotCombat(s.combat));
  step(s); step(s, { interact: true });
  assert.equal(s.player.cash, cash - 35, 'a full loadout cannot be charged for another refill');
});

test('the yard cannot supply ammunition during pursuit or without the full restock price', () => {
  for (const blocked of ['cash', 'wanted'] as const) {
    const s = createCityExplorationState(WORLD);
    beside(s, WORLD.locations.repair); s.combat.ammo.sidearm = { magazine: 0, reserve: 0 };
    if (blocked === 'cash') s.player.cash = 34;
    captureCheckpoint(s, WORLD);
    if (blocked === 'wanted') { s.wanted.phase = 'pursuit'; s.wanted.tier = 1; }
    const cash = s.player.cash, ammo = snapshotCombat(s.combat), checkpoint = structuredClone(s.checkpoint);
    if (blocked === 'cash') assert.equal(interactionPrompt(s, WORLD), 'Ammunition restock · need $35');
    else assert.doesNotMatch(interactionPrompt(s, WORLD) ?? '', /restock/i);
    interact(s, WORLD);
    assert.equal(s.player.cash, cash, blocked); assert.deepEqual(snapshotCombat(s.combat), ammo, blocked);
    assert.deepEqual(s.checkpoint, checkpoint, 'a rejected purchase cannot create a partial transaction');
    assert.equal(s.events.some(event => event.key === 'supply_ammo'), false);
    if (blocked === 'cash') assert.ok(s.events.some(event => event.key === 'supply_empty'));
  }
});

test('witnessed traffic injuries identify the actual driver and only player-driven strikes create player heat', () => {
  for (const drivenByPlayer of [false, true]) {
    const s = createCityExplorationState(WORLD), car = s.vehicles[0];
    const [victim, witness] = s.crowd;
    for (const [ped, x] of [[victim, 80], [witness, 85]] as const) {
      Object.assign(ped, { x, z: -4, previous: { x, z: -4, heading: 0 }, heading: 0,
        route: { a: { x, z: -20 }, b: { x, z: 20 }, length: 40 }, progress: 16,
        mode: 'idle', idleTimer: 10, walkSpeed: 0, panicTimer: 0, damageCooldown: 0 });
    }
    Object.assign(car, { x: 80, z: 0, previous: { x: 80, z: 0, heading: 0 }, heading: 0,
      speed: 12, vx: 0, vz: -12, health: 100, driver: drivenByPlayer ? 'player' : 'traffic', role: 'traffic',
      route: [{ x: 80, z: -80 }, { x: 80, z: 0 }], routeIndex: 0 });
    s.vehicles = [car]; s.crowd = [victim, witness]; s.events = [];
    Object.assign(s.player, { x: drivenByPlayer ? 80 : 100, z: 0, vehicleId: drivenByPlayer ? car.id : null });
    for (let i = 0; i < 40 && victim.health === 100; i++) step(s, drivenByPlayer ? { throttle: 1 } : {});
    const injury = s.events.find(event => event.impact?.targetId === victim.id && event.impact.source === 'vehicle');
    assert.ok(injury, `a real ${drivenByPlayer ? 'player' : 'traffic'} vehicle strikes the pedestrian`);
    assert.equal(injury.impact!.instigatorId, car.id); assert.ok(victim.health < 100);
    if (drivenByPlayer) {
      assert.equal(s.wanted.phase, 'clear');
      assert.equal(s.disturbance.call?.witness,witness.id);
      assert.ok(!s.events.some(event => event.key === 'disturbance_reported'));
    } else {
      assert.equal(s.wanted.phase, 'clear'); assert.equal(s.wanted.tier, 0);
      assert.equal(s.disturbance.incidents.length, 0);
      assert.equal(s.events.some(event => event.key === 'disturbance_reported'), false);
    }
  }
});

test('a prior collision cannot suppress the first witnessed shot and its hit and noise count as one violent report', () => {
  const s = createCityExplorationState(WORLD), [victim, witness] = s.crowd;
  for (const [ped, x] of [[victim, 80], [witness, 85]] as const) {
    Object.assign(ped, { x, z: -5, previous: { x, z: -5, heading: 0 }, heading: 0,
      route: { a: { x, z: -20 }, b: { x, z: 20 }, length: 40 }, progress: 15,
      mode: 'idle', idleTimer: 10, walkSpeed: 0, panicTimer: 0, damageCooldown: 0 });
  }
  s.vehicles = []; s.crowd = [victim, witness]; s.events = [];
  Object.assign(s.player, { x: 80, z: 0, vehicleId: null }); s.combat.equipped = 'sidearm';
  s.time = 5; s.disturbance.lastIncidentAt = s.time; s.disturbance.incidents = [s.time];
  assert.equal(s.wanted.phase, 'clear');
  fireAt(s, victim);
  assert.ok(victim.health < 100, 'the real shot must hit a living pedestrian');
  assert.equal(s.wanted.phase,'clear'); assert.ok(s.disturbance.call);
  assert.equal(s.events.filter(event => event.key === 'disturbance_reported').length, 0);
  assert.equal(s.events.some(event => event.key === 'pursuit_escalated'), false);
  assert.equal(s.disturbance.incidents.length, 2, 'retain the earlier collision plus exactly one report for this shot');
  assert.equal(s.disturbance.lastIncidentAt, s.time);
});

test('a wrecked or missing dispatch vehicle blocks restock before changing cash, ammunition or reload state', () => {
  for (const failure of ['wrecked', 'missing'] as const) {
    const s = createM03ChapterState(WORLD);
    takeDispatch(s);
    beside(s, WORLD.locations.repair);
    s.combat.equipped = 'automatic';
    s.combat.ammo.automatic = { magazine: 0, reserve: 3 };
    captureCheckpoint(s, WORLD);
    const saved = structuredClone(s.checkpoint);
    const car = s.vehicles.find(v => v.id === s.sideJob.carId)!;
    assert.ok(car && car.health > 0);
    if (failure === 'wrecked') car.health = 0;
    else s.vehicles = s.vehicles.filter(v => v !== car);
    s.combat.reloadTimer = .5; s.combat.reloadWeapon = 'automatic';
    const cash = s.player.cash, combat = structuredClone(s.combat);
    s.events = [];
    assert.match(interactionPrompt(s, WORLD) ?? '', /restock unavailable/i);
    interact(s, WORLD);
    assert.equal(s.player.cash, cash);
    assert.deepEqual(s.combat, combat);
    assert.deepEqual(s.checkpoint, saved);
    assert.equal(s.events.some(e => e.key === 'supply_ammo'), false);
    assert.equal(s.events.filter(e => e.key === 'supply_empty').length, 1);
    const values = new Map<string, string>();
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
    storeCheckpoint(storage, s, WORLD);
    const loaded = loadCheckpoint(storage, WORLD).state!;
    assert.ok(loaded);
    assert.equal(loaded.player.cash, cash);
    assert.deepEqual(snapshotCombat(loaded.combat), saved.combat);
    assert.ok(loaded.vehicles.some(v => v.id === loaded.sideJob.carId && v.health > 0));
    beside(loaded, WORLD.locations.repair);
    assert.equal(interactionPrompt(loaded, WORLD), 'Restock ammunition at the yard · $35');
    interact(loaded, WORLD);
    assert.equal(loaded.player.cash, cash - 35);
    assert.deepEqual(loaded.checkpoint.combat, snapshotCombat(loaded.combat));
    storeCheckpoint(storage, loaded, WORLD);
    const reloaded = loadCheckpoint(storage, WORLD).state!;
    assert.equal(reloaded.player.cash, cash - 35);
    assert.deepEqual(snapshotCombat(reloaded.combat), snapshotCombat(loaded.combat));
  }
});

test('shots witnessed by an officer reactivate search or cooldown at either tier without double-counting damage and noise', () => {
  for (const phase of ['search', 'cooldown'] as const) for (const tier of [1, 2]) {
    const s = createCityExplorationState(WORLD), [victim, witness] = s.crowd;
    for (const [ped, x] of [[victim, 80], [witness, 85]] as const) {
      Object.assign(ped, { x, z: -5, previous: { x, z: -5, heading: 0 }, heading: 0,
        route: { a: { x, z: -20 }, b: { x, z: 20 }, length: 40 }, progress: 15,
        mode: 'idle', idleTimer: 10, walkSpeed: 0, panicTimer: 0, damageCooldown: 0 });
    }
    s.vehicles = []; s.crowd = [victim, witness]; s.events = [];
    beside(s, { x: 80, z: 0 }); s.combat.equipped = 'sidearm'; s.time = 30;
    Object.assign(s.wanted, { phase, tier, timer: FIXED_STEP / 2, elapsed: 25,
      lostTimer: 15, captureTimer: 1, lastKnown: { x: -80, z: 0 }, spawned: true });
    // Even a recent collision must not suppress a report restarting a search.
    s.disturbance.lastIncidentAt = s.time; s.disturbance.incidents = [s.time];
    const escapes = s.stats.pursuitsEscaped;
    const observer=structuredClone(createGame(WORLD).vehicles[0]);
    Object.assign(observer,{id:'observing-unit',role:'police',driver:'police',x:87,z:0,health:100});
    s.vehicles.push(observer);
    fireAt(s, victim);
    assert.ok(victim.health < 100);
    assert.equal(s.wanted.phase, 'pursuit');
    assert.equal(s.wanted.tier, tier);
    assert.equal(s.wanted.timer, 0);
    assert.deepEqual(s.wanted.lastKnown, { x: 80, z: 0 });
    assert.ok(s.wanted.lostTimer <= FIXED_STEP);
    assert.equal(s.wanted.captureTimer, 0);
    assert.equal(s.stats.pursuitsEscaped, escapes);
    assert.equal(s.events.filter(e => e.key === 'pursuit_reacquired').length, 1);
    assert.equal(s.events.some(e => e.key === 'pursuit_cleared' || e.key === 'pursuit_escalated'), false);
    assert.equal(s.disturbance.incidents.length, 2);
  }
});

test('a shot with no witnesses does not restart a cooldown', () => {
  const s = createCityExplorationState(WORLD);
  s.vehicles = []; s.crowd = []; s.events = [];
  beside(s, { x: 80, z: 0 }); s.combat.equipped = 'sidearm';
  Object.assign(s.wanted, { phase: 'cooldown', tier: 2, timer: FIXED_STEP / 2, elapsed: 25,
    lostTimer: 15, lastKnown: { x: -80, z: 0 }, spawned: true });
  const escapes = s.stats.pursuitsEscaped;
  step(s, { attack: true, aimX: 0, aimZ: -1 });
  assert.ok(s.events.some(e => e.key === 'weapon_fired'));
  assert.equal(s.wanted.phase, 'clear');
  assert.equal(s.stats.pursuitsEscaped, escapes + 1);
  assert.equal(s.events.some(e => e.key === 'pursuit_reacquired'), false);
});
