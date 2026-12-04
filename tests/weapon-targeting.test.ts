import test from 'node:test';
import assert from 'node:assert/strict';
import { createCombatState, PROJECTILE_HEIGHT, stepCombat, type CombatHooks, type CombatProjectile } from '../game/core/combat';
import { createArsenal, stepArsenal } from '../game/core/weapons';
import { createVehicleDamage } from '../game/core/vehicle-damage';
import { SEEKER } from '../game/core/weapon-targeting';
import { createGame, EMPTY_INPUT, FIXED_STEP, VEHICLE_SPECS } from '../game/core/simulation';
import type { Flight, GameEvent, GameInput, VehicleState, WorldDefinition } from '../game/core/types';
import { WEAPONS as CATALOG } from '../game/weapon-catalog';
import { WEAPONS as STREET } from '../game/arsenal';
import { vehicleDefinition, vehicleSpec } from '../game/vehicle-catalog';
import { WORLD } from '../game/world';

type Arsenal = 'catalog' | 'street';
type Rocket = CombatProjectile | Flight;
const initial = createGame(WORLD, 713);
const aimed = { deliberateAim: true };

// Exercise each actual weapon step with stationary scene actors. Traffic motion
// is controlled explicitly so collision and guidance failures remain reproducible.
function arena(arsenal: Arsenal) {
  const s = structuredClone(initial);
  const world: WorldDefinition = { ...WORLD, streetFixtures: false,
    bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 }, obstacles: [] };
  Object.assign(s.player, { x: 0, z: 0, heading: Math.PI / 2, vehicleId: null, health: 100, damageCooldown: 0 });
  Object.assign(s.foot, { aimX: 1, aimZ: 0, dodgeTimer: 0 });
  s.vehicles = []; s.crowd = []; s.peds = []; s.recoveryTimer = 0;
  s.combat = createCombatState(713); s.arsenal = createArsenal();
  if (arsenal === 'catalog') s.combat.equipped = 'rocket-launcher';
  else {
    s.arsenal.owned.push('roman-candle'); s.arsenal.equipped = 'roman-candle';
    s.arsenal.loaded['roman-candle'] = STREET['roman-candle'].capacity;
  }
  const events: GameEvent[] = [];
  const emit: Parameters<typeof stepCombat>[4] = (type, key, extra) => events.push({ id: events.length + 1, type, key, ...extra });
  const hit = (target: { health: number }, damage: number) => { target.health = Math.max(0, target.health - damage); };
  const hooks: CombatHooks = { damageNpc: hit, damageCivilian: hit, damageVehicle: hit, noise() {} };
  const step = (input: Partial<GameInput> = {}, dt = FIXED_STEP) => {
    const controls = { ...EMPTY_INPUT, aimX: 1, aimZ: 0, ...input };
    s.foot.aimX = controls.aimX ?? 1; s.foot.aimZ = controls.aimZ ?? 0;
    if (arsenal === 'catalog') stepCombat(s, controls, dt, world, emit, hooks);
    else stepArsenal(s, controls, dt, world, { sizes: VEHICLE_SPECS, hitCar: hit, report() {}, emit });
  };
  const advance = (seconds: number, input: Partial<GameInput> = {}, dt = FIXED_STEP) => {
    for (let time = 0; time < seconds - 1e-8; time += dt) step(input, dt);
  };
  const car = (id = 'heat-source', x = 30, z = 0, modelId = 'aster-hatch') => {
    const model = vehicleDefinition(modelId)!;
    const target: VehicleState = { ...structuredClone(initial.vehicles[0]),
      id, x, z, modelId, kind: model.kind, heading: 0, role: 'parked', driver: 'traffic',
      health: 100, vx: 0, vz: 0, speed: 0, workLights: false, damage: createVehicleDamage(),
      previous: { x, z, heading: 0 } };
    s.vehicles.push(target); return target;
  };
  const lock = () => arsenal === 'catalog' ? s.combat.lock : s.arsenal.lock;
  const rockets = (): Rocket[] => arsenal === 'catalog' ? s.combat.projectiles : s.arsenal.flights;
  const rocket = () => { assert.equal(rockets().length, 1, 'exactly one launched rocket'); return rockets()[0]; };
  const blasts = () => events.filter(event => event.effect?.kind === 'explosion' || event.weaponFx?.kind === 'blast');
  const acquire = () => { advance(SEEKER.acquireTime + FIXED_STEP, aimed); assert.equal(lock().locked, true); };
  return { s, world, events, step, advance, car, lock, rockets, rocket, blasts, acquire,
    range: arsenal === 'catalog' ? CATALOG['rocket-launcher'].range : STREET['roman-candle'].range };
}

const heading = (rocket: Rocket) => 'vx' in rocket ? Math.atan2(rocket.vz, rocket.vx) : Math.atan2(rocket.dz, rocket.dx);
const travelled = (rocket: Rocket) => 'travelled' in rocket ? rocket.travelled : rocket.travel;
const angleBetween = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

for (const arsenal of ['catalog', 'street'] as const) {
  test(`${arsenal}: a launched missile permanently drops invalid or occluded guidance without snapping`, () => {
    for (const loss of ['removed', 'destroyed', 'cooled', 'cover', 'behind'] as const) {
      const f = arena(arsenal), target = f.car('launched-target', 35); f.acquire();
      f.step({ ...aimed, attack: true }); f.advance(.15);
      const launchHeading = heading(f.rocket());
      if (loss === 'removed') f.s.vehicles = [];
      if (loss === 'destroyed') target.health = 0;
      if (loss === 'cooled') target.driver = null;
      if (loss === 'cover') f.world.obstacles.push({ id: 'guidance-wall', x: 15, z: 0, width: .1, depth: 20, height: 3 });
      if (loss === 'behind') target.x = f.rocket().x - 10;
      f.step({}, .05);
      assert.equal(f.rocket().targetId, undefined, loss);
      assert.ok(Math.abs(angleBetween(heading(f.rocket()), launchHeading)) < 1e-10, `${loss}: loss must preserve momentum`);
      f.s.vehicles = [target]; f.world.obstacles.length = 0;
      Object.assign(target, { x: 35, z: 4, health: 100, driver: 'traffic', vx: 0, vz: 5 });
      f.advance(.2);
      assert.equal(f.rocket().targetId, undefined, `${loss}: lost missiles must not acquire a new target`);
      assert.ok(Math.abs(angleBetween(heading(f.rocket()), launchHeading)) < 1e-10, loss);
    }
  });

  test(`${arsenal}: ignition delays steering and guided flight leads a crossing target within its turn budget`, () => {
    for (const dt of [FIXED_STEP, .05]) {
      const f = arena(arsenal), target = f.car('crossing', 35); f.acquire();
      f.step({ ...aimed, attack: true }); target.vz = 8;
      f.advance(.1, {}, dt);
      assert.ok(Math.abs(heading(f.rocket())) < 1e-10, 'ignition must not immediately snap to predicted lead');
      for (let i = 0; i < Math.ceil(.4 / dt); i++) {
        const before = heading(f.rocket()); target.z += target.vz * dt; f.step({}, dt);
        const rocket = f.rocket();
        assert.equal(rocket.targetId, target.id);
        assert.ok(Math.abs(angleBetween(heading(rocket), before)) <= SEEKER.turnRate * dt + 1e-10);
        assert.ok([rocket.x, rocket.z, rocket.y, heading(rocket)].every(Number.isFinite));
      }
      const rocket = f.rocket(), lineToTarget = Math.atan2(target.z - rocket.z, target.x - rocket.x);
      assert.ok(rocket.z > .1, 'guided rocket must visibly curve');
      assert.ok(heading(rocket) > lineToTarget, 'lead must aim ahead of the moving target');
    }
  });

  test(`${arsenal}: curved rockets expire once at their travel limit for fine and coarse timesteps`, () => {
    for (const dt of [FIXED_STEP, .05]) {
      const f = arena(arsenal), target = f.car('escaping', 35); f.acquire();
      f.step({ ...aimed, attack: true }); target.vz = 8; f.advance(.3, {}, dt);
      const rocket = f.rocket(); assert.ok(Math.abs(heading(rocket)) > .01); f.s.vehicles = [];
      let previous = travelled(rocket);
      for (let i = 0; i < Math.ceil((f.range / 28 + 1) / dt) && f.rockets().length; i++) {
        f.step({}, dt);
        assert.ok(Number.isFinite(rocket.x + rocket.z + travelled(rocket)));
        assert.ok(travelled(rocket) >= previous && travelled(rocket) <= f.range + 1e-8);
        previous = travelled(rocket);
      }
      assert.equal(f.rockets().length, 0, 'range exhaustion must not leave a stationary immortal projectile');
      assert.ok(Math.abs(travelled(rocket) - f.range) < 1e-7);
      assert.equal(f.blasts().length, 1); f.advance(.5); assert.equal(f.blasts().length, 1);
    }
  });

  test(`${arsenal}: near and enclosing cover cannot be bypassed by nozzle placement`, () => {
    for (const x of [.18, 0]) {
      const f = arena(arsenal), target = f.car('sheltered', 20);
      f.world.obstacles.push({ id: 'near-wall', x, z: 0, width: .06, depth: 10, height: 3 });
      f.step({ attack: true });
      assert.ok(f.rocket().x <= Math.max(0, x - .03));
      if (arsenal === 'street') {
        const clearance = f.events.find(event => event.weaponFx?.kind === 'shot')!.weaponFx!.muzzleClearance!;
        assert.ok(Math.abs(clearance - Math.max(0, x - .03)) < 1e-8);
      }
      f.step({}, .05);
      assert.equal(f.rockets().length, 0); assert.equal(target.health, 100);
      assert.equal(f.blasts().length, 1); assert.ok(f.blasts()[0].x! <= Math.max(0, x - .03) + 1e-8);
    }
  });

  test(`${arsenal}: lock visibility and rocket height agree over low cover and at the blocking threshold`, () => {
    for (const height of [1.1, PROJECTILE_HEIGHT]) {
      const f = arena(arsenal), target = f.car('beyond-low-cover', 18);
      f.world.obstacles.push({ id: 'low-cover', x: 3, z: 0, width: .2, depth: 20, height });
      f.advance(.8, aimed); assert.equal(f.lock().locked, height < PROJECTILE_HEIGHT);
      f.step({ ...aimed, attack: true }); f.advance(.8);
      assert.equal(f.rockets().length, 0); assert.equal(f.blasts().length, 1);
      if (height < PROJECTILE_HEIGHT) {
        assert.ok(f.blasts()[0].x! > 3); assert.ok(target.health < 100);
      } else {
        assert.ok(f.blasts()[0].x! < 3); assert.equal(target.health, 100);
      }
    }
  });

  test(`${arsenal}: a curved guided rocket hits thin cover without tunnelling at a coarse timestep`, () => {
    const f = arena(arsenal), target = f.car('beyond-thin-wall', 35); f.acquire();
    f.step({ ...aimed, attack: true }); target.vz = 8; f.advance(.3);
    const rocket = f.rocket(), beforeX = rocket.x;
    assert.equal(rocket.targetId, target.id); assert.ok(heading(rocket) > .01);
    const wallX = rocket.x + .4;
    f.world.obstacles.push({ id: 'thin-wall', x: wallX, z: rocket.z, width: .02, depth: 20, height: 3 });
    f.step({}, .05);
    assert.equal(f.rockets().length, 0); assert.equal(f.blasts().length, 1);
    assert.ok(f.blasts()[0].x! >= beforeX && f.blasts()[0].x! < wallX);
    assert.equal(target.health, 100, 'a blocked missile must not damage the distant target');
  });

  test(`${arsenal}: guided collision sees a long coach nose even when its center is beyond the old broadphase`, () => {
    const f = arena(arsenal), target = f.car('long-coach', 0, 0, 'intercity-coach');
    target.heading = Math.PI / 2; target.x = vehicleSpec(target).length / 2 + .3; f.acquire();
    f.step({ ...aimed, attack: true }); assert.equal(f.rocket().targetId, target.id);
    f.advance(.025, {}, 1 / 120);
    assert.equal(f.rockets().length, 0); assert.equal(f.blasts().length, 1);
    assert.ok(f.blasts()[0].x! > .15 && f.blasts()[0].x! < .31, 'collision must follow the visible coach nose');
    assert.ok(target.health < 100);
  });

  test(`${arsenal}: a narrow motorcycle does not inherit its compact archetype's wider collider`, () => {
    const f = arena(arsenal), target = f.car('motorcycle', 8, .7, 'sparrow-250');
    target.heading = Math.PI / 2; f.step({ attack: true }); f.advance(.5);
    assert.equal(target.health, 100); assert.equal(f.blasts().length, 0);
    assert.ok(f.rocket().x > target.x + vehicleSpec(target).length / 2);
  });
}

test('street: an exposed direct hull impact keeps its damage when the vehicle center is sheltered from splash', () => {
  const f = arena('street'), target = f.car('sheltered-coach', 8, 0, 'intercity-coach');
  target.heading = Math.PI / 2;
  f.world.obstacles.push({ id: 'center-cover', x: 5, z: 0, width: .1, depth: 20, height: 3 });
  f.step({ attack: true }); f.advance(.25);
  assert.equal(f.rockets().length, 0); assert.equal(f.blasts().length, 1);
  assert.equal(target.health, 78, 'the direct hit survives center-based splash occlusion');
});

for (const arsenal of ['catalog', 'street'] as const) {
  test(`${arsenal}: deliberate aim acquires once, copies the target on launch and clears launcher lock`, () => {
    const f = arena(arsenal), target = f.car();
    f.advance(1); assert.equal(f.lock().targetId, null, 'ordinary pointer aim must not acquire');
    f.advance(.35, aimed);
    assert.equal(f.lock().targetId, target.id); assert.equal(f.lock().locked, false);
    assert.ok(f.lock().progress > 0 && f.lock().progress < 1);
    f.advance(.4, aimed); assert.equal(f.lock().locked, true);
    f.advance(.3, aimed);
    assert.equal(f.events.filter(event => event.key === 'weapon_lock_acquired').length, 1, 'held lock must not spam cues');
    f.step({ ...aimed, attack: true });
    assert.equal(f.rocket().targetId, target.id); assert.equal(f.rocket().y, PROJECTILE_HEIGHT);
    assert.equal(f.lock().targetId, null); assert.equal(f.lock().progress, 0);
    assert.equal(f.events.filter(event => event.key === 'weapon_lock_lost').length, 0, 'launch is not signal loss');
    assert.equal(arsenal === 'catalog' ? f.s.combat.ammo['rocket-launcher'].magazine : f.s.arsenal.loaded['roman-candle'], 0);
  });

  test(`${arsenal}: firing before acquisition stays unguided even beside a valid heat source`, () => {
    const f = arena(arsenal), target = f.car();
    f.advance(.2, aimed); f.step({ ...aimed, attack: true });
    assert.equal(f.rocket().targetId, undefined);
    target.z = 5; target.vz = 8;
    const launchHeading = heading(f.rocket()); f.advance(.5, aimed);
    assert.equal(f.rocket().targetId, undefined);
    assert.ok(Math.abs(angleBetween(heading(f.rocket()), launchHeading)) < 1e-10);
  });

  test(`${arsenal}: seekers distinguish engine heat, motion and fire from cold lamps and wrecks`, () => {
    const cases: { name: string; valid: boolean; change: (car: VehicleState) => void }[] = [
      { name: 'running engine', valid: true, change() {} },
      { name: 'cold parked', valid: false, change(car) { car.driver = null; } },
      { name: 'work lights only', valid: false, change(car) { car.driver = null; car.workLights = true; } },
      { name: 'coasting', valid: true, change(car) { car.driver = null; car.vx = 2; } },
      { name: 'residual heat', valid: true, change(car) { car.driver = null; car.damage!.heat = .4; } },
      { name: 'burning body', valid: true, change(car) { car.driver = null; car.damage!.burning = true; } },
      { name: 'wreck', valid: false, change(car) { car.health = 0; car.damage!.heat = 1; } },
      { name: 'exploded body', valid: false, change(car) { car.damage!.exploded = true; } },
      { name: 'inside arming distance', valid: false, change(car) { car.x = 3; } },
      { name: 'outside aim cone', valid: false, change(car) { car.z = 15; } },
    ];
    for (const scenario of cases) {
      const f = arena(arsenal), target = f.car(); scenario.change(target);
      f.advance(.8, aimed);
      assert.equal(f.lock().locked, scenario.valid, scenario.name);
      assert.equal(f.lock().targetId, scenario.valid ? target.id : null, scenario.name);
    }
    const occupied = arena(arsenal), ownCar = occupied.car(); occupied.s.player.vehicleId = ownCar.id;
    occupied.advance(.8, aimed); assert.equal(occupied.lock().targetId, null, 'occupied car cannot be targeted');
    const far = arena(arsenal); far.car('too-far', far.range + 2);
    far.advance(.8, aimed); assert.equal(far.lock().targetId, null, 'acquisition respects weapon range');
  });

  test(`${arsenal}: a retained target resists aim-edge jitter and a better-aligned passing vehicle`, () => {
    const f = arena(arsenal), target = f.car('retained', 30, 2); f.acquire();
    const passing = f.car('passing', 20, 0); f.step(aimed);
    assert.equal(f.lock().targetId, target.id); assert.equal(f.lock().locked, true);
    target.z = 7.2; f.step(aimed);
    assert.equal(f.lock().targetId, target.id, 'tracking cone is wider than acquisition cone');
    assert.equal(f.lock().locked, true);
    target.z = 12; f.step(aimed);
    assert.equal(f.lock().targetId, passing.id); assert.equal(f.lock().locked, false);
    assert.ok(f.lock().progress > 0 && f.lock().progress < .1, 'new target must earn its own lock');
  });

  test(`${arsenal}: brief cover holds only the last visible point and prolonged cover requires reacquisition`, () => {
    const f = arena(arsenal), target = f.car(); f.acquire();
    const wall = { id: 'occluder', x: 15, z: 0, width: .2, depth: 20, height: 3 };
    f.world.obstacles.push(wall); f.advance(.1, aimed);
    assert.equal(f.lock().targetId, target.id); assert.equal(f.lock().locked, false); assert.equal(f.lock().occluded, true);
    assert.ok(f.lock().progress > .7 && f.lock().progress < 1);
    target.x = 29; target.z = 2; f.step(aimed);
    assert.deepEqual({ x: f.lock().x, z: f.lock().z }, { x: 30, z: 0 }, 'hidden motion must not leak through cover');
    const retainedProgress = f.lock().progress;
    f.world.obstacles.length = 0; f.step(aimed);
    assert.equal(f.lock().occluded, false); assert.equal(f.lock().lostTime, 0);
    assert.ok(f.lock().progress > retainedProgress); assert.equal(f.lock().x, target.x);
    f.advance(.1, aimed); assert.equal(f.lock().locked, true, 'short occlusion preserves useful acquisition progress');
    f.world.obstacles.push(wall); f.advance(SEEKER.occlusionGrace + .05, aimed);
    assert.equal(f.lock().targetId, null); assert.equal(f.lock().progress, 0);
    f.world.obstacles.length = 0; f.step(aimed);
    assert.equal(f.lock().targetId, target.id); assert.equal(f.lock().locked, false);
    assert.ok(f.lock().progress > 0 && f.lock().progress < .1, 'expired hold cannot restore a complete lock');
    assert.equal(f.events.filter(event => event.key === 'weapon_lock_lost').length, 2);
  });

  test(`${arsenal}: disappearing, destroyed, cooled and out-of-range targets immediately invalidate a lock`, () => {
    for (const loss of ['removed', 'destroyed', 'cooled', 'range'] as const) {
      const f = arena(arsenal), target = f.car(); f.acquire();
      if (loss === 'removed') f.s.vehicles = [];
      if (loss === 'destroyed') target.health = 0;
      if (loss === 'cooled') target.driver = null;
      if (loss === 'range') {
        target.x = f.range * 1.03; f.step(aimed); assert.equal(f.lock().locked, true, 'range edge has a small retention margin');
        target.x = f.range * 1.08;
      }
      f.step(aimed);
      assert.equal(f.lock().targetId, null, loss); assert.equal(f.lock().locked, false, loss);
      assert.equal(f.events.filter(event => event.key === 'weapon_lock_lost').length, 1, loss);
    }
  });
}
