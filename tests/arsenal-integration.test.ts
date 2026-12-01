import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPlayerDamage, COMBAT_LIMITS, hasCombatStatus, smokeBlocksSight, snapshotCombat } from '../game/core/combat';
import { createGame, EMPTY_INPUT, FIXED_STEP, captureCheckpoint, resetCheckpoint, stepGame } from '../game/core/simulation';
import { restoreSave, serializeSave, SaveValidationError } from '../game/core/save';
import { WEAPON_CATALOG, WEAPON_ORDER, WEAPONS, type FirearmId } from '../game/weapon-catalog';
import type { GameInput, GameState, NpcState, WorldDefinition } from '../game/core/types';
import { WORLD } from '../game/world';

// Exercise real fixed-step simulation and damage hooks in controlled scenes.
const initial = createGame(WORLD, 875);
function arena() {
  const s = structuredClone(initial), world: WorldDefinition = { ...WORLD, obstacles: [] };
  Object.assign(s.player, { x: 0, z: 0, vehicleId: null, heading: Math.PI / 2, health: 100, damageCooldown: 0 });
  s.city.freeRoam = true; s.city.active = null; s.vehicles = []; s.crowd = []; s.peds = [];
  s.events = []; s.eventSerial = 0; s.recoveryTimer = 0;
  const step = (input: Partial<GameInput> = {}) => stepGame(s, { ...EMPTY_INPUT, aimX: 1, aimZ: 0, ...input }, FIXED_STEP, world);
  const advance = (seconds: number, input: Partial<GameInput> = {}) => {
    for (let i = 0; i < Math.ceil(seconds / FIXED_STEP); i++) step(input);
  };
  const equip = (weapon: FirearmId) => { s.combat.equipped = weapon; s.combat.cooldown = 0; s.combat.attackHeld = false; s.combat.reloadTimer = 0; };
  return { s, world, step, advance, equip };
}
function actor(id: string, x: number, z: number, mode: NpcState['mode'] = 'stunned'): NpcState {
  return { id, x, z, heading: -Math.PI / 2, role: 'guard', health: 100, mode, awareness: 0,
    attackCooldown: 0, actionTimer: 0, stunTimer: mode === 'stunned' ? 30 : 0, searchTimer: 0, damageCooldown: 0,
    patrolIndex: 0, lastKnown: { x, z }, vehicleId: null, previous: { x, z, heading: -Math.PI / 2 }, moving: false,
    path: [], pathIndex: 0, repathTimer: 0 };
}
function putDetonation(s: GameState, weapon: FirearmId, x: number, z: number): void {
  s.combat.projectiles.push({ id: ++s.combat.entitySerial, weapon, x, z, y: .1,
    vx: 0, vz: 0, vy: 0, remaining: .001, travelled: 0, owner: 'player' });
}
function parked(s: GameState, x: number, z: number, health = 45) {
  const car = structuredClone(initial.vehicles[0]);
  Object.assign(car, { x, z, heading: 0, health, driver: null, vx: 0, vz: 0, speed: 0,
    previous: { x, z, heading: 0 } }); s.vehicles.push(car); return car;
}

test('every offensive catalog entry accepts real input, emits feedback and spends the appropriate resource', () => {
  assert.ok(WEAPON_CATALOG.length >= 40); assert.equal(new Set(WEAPON_ORDER).size, WEAPON_ORDER.length);
  for (const weapon of WEAPON_CATALOG.filter(w => w.mode !== 'utility')) {
    const { s, step, equip } = arena(); equip(weapon.id);
    const target = actor('range-target', weapon.mode === 'melee' ? 1.2 : 6, 0); s.peds.push(target);
    const before = s.combat.ammo[weapon.id].magazine; step({ attack: true });
    assert.ok(s.events.some(e => e.shot?.weapon === weapon.id || e.effect?.weapon === weapon.id), `${weapon.id}: missing feedback`);
    assert.equal(s.combat.ammo[weapon.id].magazine, before - (weapon.mode === 'melee' ? 0 : 1), `${weapon.id}: wrong resource use`);
    if (weapon.mode === 'melee' || weapon.mode === 'hitscan' || weapon.mode === 'beam')
      assert.ok(target.health < 100 || hasCombatStatus(s, target.id, 'stun'), `${weapon.id}: no target response`);
    else assert.ok(s.combat.projectiles.length > 0, `${weapon.id}: no physical projectile`);
  }
});

test('burst weapons commit three rounds after release and never exceed remaining ammunition', () => {
  for (const id of ['burst-pistol', 'burst-rifle'] as const) {
    const { s, step, advance, equip } = arena(); equip(id);
    const before = s.combat.ammo[id].magazine; step({ attack: true }); advance(.35);
    assert.equal(s.combat.ammo[id].magazine, before - 3, id);
    assert.equal(s.events.filter(e => e.key === 'weapon_fired').length, 3, id);
    advance(1); s.combat.ammo[id].magazine = 2; s.events = []; step({ attack: true }); advance(.35);
    assert.equal(s.combat.ammo[id].magazine, 0); assert.equal(s.events.filter(e => e.key === 'weapon_fired').length, 2);
  }
});

test('weapon switching cancels a pending burst without bypassing shot recovery', () => {
  const { s, step, advance, equip } = arena(); equip('burst-rifle'); step({ attack: true });
  const remaining = s.combat.ammo['burst-rifle'].magazine;
  step({ weaponSlot: WEAPON_ORDER.indexOf('heavy-pistol'), attack: true }); advance(.2);
  assert.equal(s.combat.equipped, 'heavy-pistol'); assert.equal(s.combat.ammo['burst-rifle'].magazine, remaining);
  assert.equal(s.combat.ammo['heavy-pistol'].magazine, WEAPONS['heavy-pistol'].magazineSize);
});

test('the fastest melee weapon can damage a civilian at its authored cadence', () => {
  const { s, step, advance, equip } = arena(); equip('knife');
  const victim = structuredClone(initial.crowd[0]);
  Object.assign(victim, { x: 1.2, z: 0, health: 100, mode: 'idle', moving: false, damageCooldown: 0, idleTimer: 1000,
    route: { a: { x: 1.2, z: -4 }, b: { x: 1.2, z: 4 }, length: 8 }, progress: 4,
    previous: { x: 1.2, z: 0, heading: 0 }, vx: 0, vz: 0 });
  s.crowd = [victim]; step({ attack: true }); const afterFirst = victim.health;
  advance(WEAPONS.knife.interval + FIXED_STEP);
  // Keep the target in reach to isolate damage immunity from knockback distance.
  Object.assign(victim, { x: 1.2, z: 0, previous: { x: 1.2, z: 0, heading: 0 } });
  step({ attack: true }); assert.ok(victim.health < afterFirst, 'immunity swallowed the next valid knife strike');
});

test('rockets travel physically and cover stops contact and subsequent blast damage', () => {
  const { s, world, step, advance, equip } = arena(); equip('rocket-launcher'); s.player.x = -10;
  const target = actor('behind-cover', 3, 0); s.peds.push(target);
  world.obstacles.push({ id: 'blast-wall', x: 0, z: 0, width: 1, depth: 12, height: 3 });
  step({ attack: true }); assert.equal(target.health, 100); assert.equal(s.combat.projectiles.length, 1);
  advance(.6); assert.equal(s.combat.projectiles.length, 0); assert.equal(target.health, 100);
  assert.ok(s.events.some(e => e.effect?.kind === 'explosion'));
});

test('area explosions affect exposed actors, vehicles and player while respecting cover and mission modes', () => {
  const { s, world, step } = arena(); s.player.x = -2;
  const exposed = actor('exposed', 1, 0), covered = actor('covered', 4, 0), safe = actor('safe', 1, 2, 'safe'), riding = actor('riding', 0, 2, 'riding');
  s.peds = [exposed, covered, safe, riding]; world.obstacles.push({ id: 'cover', x: 2.5, z: 0, width: 1, depth: 6, height: 3 });
  const car = parked(s, -2, 3, 100); putDetonation(s, 'grenade', 0, 0); step();
  assert.ok(exposed.health < 100); assert.equal(covered.health, 100); assert.equal(safe.health, 100); assert.equal(riding.health, 100);
  assert.ok(s.player.health < 100); assert.ok(car.health < 100);
  assert.ok(s.events.some(e => e.impact?.source === 'explosion' && e.impact.targetKind === 'vehicle'));
});

test('flash area stun does not injure targets or change protected mission actor modes', () => {
  const { s, step } = arena(); s.player.x = -20;
  const target = actor('living', 1, 0), safe = actor('safe', 1, 2, 'safe'), riding = actor('riding', 0, 2, 'riding');
  safe.role = 'worker'; riding.role = 'worker'; riding.vehicleId = parked(s, 0, 2, 100).id;
  s.peds = [target, safe, riding]; putDetonation(s, 'flashbang', 0, 0); step();
  assert.equal(target.health, 100); assert.ok(hasCombatStatus(s, 'living', 'stun'));
  assert.equal(safe.mode, 'safe'); assert.equal(riding.mode, 'riding');
  assert.ok(!hasCombatStatus(s, 'safe', 'stun') && !hasCombatStatus(s, 'riding', 'stun'));
});

test('electric stun holds a living actor until the status expires', () => {
  const { s, step, advance, equip } = arena(); equip('stun-pistol');
  const target = actor('stun-target', 5, 0); target.stunTimer = 0; s.peds.push(target); step({ attack: true });
  assert.ok(hasCombatStatus(s, target.id, 'stun')); assert.equal(target.mode, 'stunned'); assert.ok(target.health >= 97);
  assert.ok(s.events.some(e => e.impact?.targetId === target.id && e.impact.source === 'electric'));
  advance(1); assert.equal(target.mode, 'stunned'); advance(4);
  assert.ok(!hasCombatStatus(s, target.id, 'stun')); assert.notEqual(target.mode, 'stunned');
});

test('a stunned player cannot animate walking, sprint, or gain dodge immunity from held controls', () => {
  const { s, step } = arena();
  s.combat.statuses.push({ targetId: 'player', targetKind: 'player', weapon: 'flashbang', kind: 'stun', remaining: 2, tickTimer: .5 });
  step({ moveX: 1, sprint: true, dodge: true, attack: true });
  assert.equal(s.player.x, 0); assert.equal(s.player.z, 0); assert.equal(s.player.moving, false);
  assert.equal(s.player.sprinting, false); assert.equal(s.foot.dodgeTimer, 0); assert.equal(s.player.damageCooldown, 0);
  assert.ok(!s.events.some(event => event.key === 'player_dodge' || event.key === 'player_strike'));
});

test('smoke blocks actual guard awareness and police reacquisition but remains permeable to bullets', () => {
  const { s, world, step } = arena(); Object.assign(s.player, { x: 178, z: 32, heading: 0 });
  const guard = actor('m03-guard-1', 178, 40, 'patrol'); guard.heading = 0; guard.awareness = .2; s.peds = [guard];
  s.combat.hazards.push({ id: 1, weapon: 'smoke-grenade', kind: 'smoke', x: 178, z: 36, radius: 3, remaining: 8, tickTimer: .5 });
  assert.ok(smokeBlocksSight(s, guard, s.player)); step(); assert.ok(guard.awareness <= .2, 'guard sees through smoke');
  const car = parked(s, 178, 44, 100); car.role = 'police';
  Object.assign(s.wanted, { phase: 'pursuit', spawned: true, elapsed: 12, lostTimer: 3, captureTimer: 0 });
  step(); assert.ok(s.wanted.lostTimer > 3, 'police reacquires through smoke');
  s.peds = [actor('bullet-target', 178, 39)]; s.vehicles = []; s.wanted.phase = 'clear';
  s.combat.equipped = 'sidearm'; s.combat.cooldown = 0; step({ attack: true, aimX: 0, aimZ: 1 });
  assert.ok(s.peds[0].health < 100, 'smoke became a bullet wall'); assert.equal(world.obstacles.length, 0);
});

test('medkits and armor apply real effects and preserve charges for full players', () => {
  const { s, step, advance, equip } = arena(); equip('medkit');
  step({ attack: true }); assert.equal(s.combat.ammo.medkit.magazine, 1); assert.equal(s.player.health, 100);
  advance(1.2); s.player.health = 40; step({ attack: true }); assert.equal(s.player.health, 85); assert.equal(s.combat.ammo.medkit.magazine, 0);
  advance(1.2); equip('armor-kit'); step({ attack: true }); assert.equal(s.combat.armor, 75); assert.equal(s.combat.ammo['armor-kit'].magazine, 0);
  advance(1.2); s.combat.armor = 100; s.combat.ammo['armor-kit'].magazine = 1; step({ attack: true }); assert.equal(s.combat.ammo['armor-kit'].magazine, 1);
});

test('armor absorbs finite real guard injury and rejects invalid damage', () => {
  const { s, step } = arena(); Object.assign(s.player, { x: 178, z: 38, heading: 0 }); s.combat.armor = 75;
  const guard = actor('m03-guard-1', 178, 39.5, 'windup'); guard.heading = 0; guard.actionTimer = 0; s.peds = [guard];
  step(); assert.ok(s.player.health > 86 && s.player.health < 100); assert.ok(s.combat.armor < 75);
  const hp = s.player.health, armor = s.combat.armor;
  for (const amount of [NaN, Infinity, -100, 0]) assert.equal(applyPlayerDamage(s, amount), 0);
  assert.equal(s.player.health, hp); assert.equal(s.combat.armor, armor);
  applyPlayerDamage(s, 10000); assert.equal(s.player.health, 0); assert.equal(s.combat.armor, 0);
});

test('repair kits affect nearby damage without reviving wrecks or reaching through cover', () => {
  const { s, world, step, advance, equip } = arena(); equip('repair-kit'); const car = parked(s, 3, 0, 35);
  step({ attack: true }); assert.equal(car.health, 80); assert.equal(s.combat.ammo['repair-kit'].magazine, 0);
  advance(1.2); s.combat.ammo['repair-kit'].magazine = 1; car.health = 0; step({ attack: true });
  assert.equal(car.health, 0); assert.equal(s.combat.ammo['repair-kit'].magazine, 1);
  advance(1.2); car.health = 35; world.obstacles.push({ id: 'tool-wall', x: 1.5, z: 0, width: .5, depth: 10, height: 3 });
  step({ attack: true }); assert.equal(car.health, 35); assert.equal(s.combat.ammo['repair-kit'].magazine, 1);
});

test('repair and extinguishing preserve resources when there is no valid use', () => {
  const { s, step, advance, equip } = arena(); equip('repair-kit');
  const car = parked(s, 3, 0, 35); car.vx = -5; car.speed = 5;
  step({ attack: true }); assert.equal(s.combat.ammo['repair-kit'].magazine, 1); assert.equal(car.health, 35);
  advance(1.2); s.vehicles = []; equip('extinguisher');
  const rounds = s.combat.ammo.extinguisher.magazine; step({ attack: true });
  assert.equal(s.combat.ammo.extinguisher.magazine, rounds);
  assert.ok(s.events.some(e => e.effect?.kind === 'extinguish'), 'an empty spray still gives visual feedback');
});

test('a status burst hitting a crowded scene respects the explicit live status cap', () => {
  const { s, step } = arena(); s.player.x = -20;
  s.peds = Array.from({ length: 80 }, (_, i) => actor(`crowded-${i}`, Math.cos(i) * 2, Math.sin(i) * 2));
  putDetonation(s, 'flashbang', 0, 0); step();
  assert.equal(s.combat.statuses.length, COMBAT_LIMITS.statuses);
  assert.ok(s.combat.statuses.every(status => status.kind === 'stun' && Number.isFinite(status.remaining)));
});

test('fire persists, damages over time, and can be extinguished on ground and actors', () => {
  const { s, step, advance, equip } = arena(); s.player.x = -12; const target = actor('fire-target', 1, 0); s.peds.push(target);
  putDetonation(s, 'molotov', 0, 0); step(); assert.ok(s.combat.hazards.some(h => h.kind === 'fire')); assert.ok(hasCombatStatus(s, target.id, 'burn'));
  const afterImpact = target.health; advance(.7); assert.ok(target.health < afterImpact);
  s.player.x = -3; equip('extinguisher'); step({ attack: true });
  assert.ok(!s.combat.hazards.some(h => h.kind === 'fire')); assert.ok(!hasCombatStatus(s, target.id, 'burn'));
  assert.ok(s.events.some(e => e.effect?.kind === 'extinguish'));
});

test('consecutive flame attacks damage an NPC at the authored stream cadence', () => {
  const { s, step, advance, equip } = arena(); equip('flamethrower');
  const target = actor('flame-cadence-target', 4, 0); s.peds.push(target);
  step({ attack: true }); const afterFirst = target.health;
  advance(WEAPONS.flamethrower.interval + FIXED_STEP, { attack: true });
  assert.equal(s.combat.shotSerial, 2, 'the held stream must emit its second authored attack');
  assert.equal(s.events.filter(event => event.impact?.targetId === target.id && event.impact.source === 'fire').length, 2,
    'fire immunity swallowed a valid follow-up stream attack');
  assert.ok(target.health < afterFirst);
});

test('a recovered civilian starts a fresh fall reaction when stunned again without injury', () => {
  const { s, step, advance } = arena(); s.player.x = -20;
  const target = structuredClone(initial.crowd[0]);
  Object.assign(target, { x: 0, z: 0, health: 100, mode: 'idle', moving: false, idleTimer: 1000,
    route: { a: { x: 0, z: -4 }, b: { x: 0, z: 4 }, length: 8 }, progress: 4,
    previous: { x: 0, z: 0, heading: 0 }, vx: 0, vz: 0, downTime: 0, damageCooldown: 0 });
  s.crowd = [target]; putDetonation(s, 'flashbang', target.x, target.z); step();
  assert.equal(target.mode, 'downed'); assert.equal(target.health, 100);
  advance(.3); assert.ok(target.downTime > .25, 'persistent stun must let the fall animation progress');
  advance((WEAPONS.flashbang.effectDuration ?? 3) + .2);
  assert.notEqual(target.mode, 'downed'); assert.ok(target.downTime > 1);
  putDetonation(s, 'flashbang', target.x, target.z); step();
  assert.equal(target.mode, 'downed'); assert.equal(target.health, 100);
  assert.ok(target.downTime <= FIXED_STEP * 2, 'a new stun reused the previous fall animation time');
  assert.ok(hasCombatStatus(s, target.id, 'stun'));
});

test('existing projectiles resolve after entering a vehicle while further attacks remain blocked', () => {
  const { s, step, advance, equip } = arena(); equip('grenade'); step({ attack: true }); assert.equal(s.combat.projectiles.length, 1);
  const car = parked(s, -12, 0, 100); car.driver = 'player'; s.player.vehicleId = car.id;
  const ammo = s.combat.ammo.grenade.magazine; advance(3, { attack: true });
  assert.equal(s.combat.projectiles.length, 0); assert.equal(s.combat.ammo.grenade.magazine, ammo);
  assert.ok(s.events.some(e => e.effect?.kind === 'explosion'));
});

test('combat replays deterministically and transient effects stay bounded and expire', () => {
  const one = arena(), two = arena();
  for (let i = 0; i < 80; i++) for (const f of [one, two]) {
    f.equip(i % 2 ? 'molotov' : 'smoke-grenade'); f.s.combat.ammo[f.s.combat.equipped as FirearmId].magazine = 1;
    f.step({ attack: true, aimX: Math.cos(i), aimZ: Math.sin(i) }); f.advance(.12);
    assert.ok(f.s.combat.projectiles.length <= COMBAT_LIMITS.projectiles);
    assert.ok(f.s.combat.hazards.length <= COMBAT_LIMITS.hazards); assert.ok(f.s.combat.statuses.length <= COMBAT_LIMITS.statuses);
  }
  assert.deepEqual(one.s.combat, two.s.combat); assert.deepEqual(one.s.events, two.s.events);
  one.s.player.x = -100; one.s.player.z = -100; one.advance(16);
  assert.equal(one.s.combat.projectiles.length, 0); assert.equal(one.s.combat.hazards.length, 0); assert.equal(one.s.combat.statuses.length, 0);
});

test('legacy three-weapon saves migrate additively while invalid modern ammunition is rejected', () => {
  const baseline = createGame(WORLD, 72), old = JSON.parse(serializeSave(baseline));
  old.checkpoint.combat = { equipped: 'automatic', ammo: { sidearm: { magazine: 3, reserve: 12 }, automatic: { magazine: 7, reserve: 20 }, scattergun: { magazine: 2, reserve: 6 } } };
  const loaded = restoreSave(JSON.stringify(old), WORLD);
  assert.equal(loaded.combat.equipped, 'automatic'); assert.deepEqual(loaded.combat.ammo.automatic, { magazine: 7, reserve: 20 });
  assert.equal(Object.keys(loaded.combat.ammo).length, WEAPON_CATALOG.length);
  assert.equal(loaded.combat.ammo['rocket-launcher'].magazine, WEAPONS['rocket-launcher'].magazineSize); assert.equal(loaded.combat.armor, 0);
  const modern = JSON.parse(serializeSave(baseline)); modern.checkpoint.combat.ammo['rocket-launcher'].magazine = -1;
  assert.throws(() => restoreSave(JSON.stringify(modern), WORLD), SaveValidationError);
});

test('checkpoint restoration preserves equipment and armor while clearing transient combat state', () => {
  const s = createGame(WORLD, 72); s.combat.equipped = 'heavy-sniper'; s.combat.ammo['heavy-sniper'].magazine = 2; s.combat.armor = 37;
  captureCheckpoint(s, WORLD); const expected = snapshotCombat(s.combat);
  putDetonation(s, 'grenade', 0, 0); s.combat.hazards.push({ id: 99, weapon: 'molotov', kind: 'fire', x: 0, z: 0, radius: 4, remaining: 6, tickTimer: .5 });
  s.combat.statuses.push({ targetId: 'player', targetKind: 'player', weapon: 'stun-pistol', kind: 'stun', remaining: 4, tickTimer: .5 });
  s.combat.attackHeld = true; s.combat.actionTimer = 1; resetCheckpoint(s, WORLD);
  assert.deepEqual(snapshotCombat(s.combat), expected); assert.equal(s.combat.projectiles.length, 0); assert.equal(s.combat.hazards.length, 0);
  assert.equal(s.combat.statuses.length, 0); assert.equal(s.combat.actionTimer, 0); assert.equal(s.combat.attackHeld, false);
  assert.deepEqual(snapshotCombat(restoreSave(serializeSave(s), WORLD).combat), expected);
});
