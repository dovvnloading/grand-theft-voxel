import { satchelDrop } from '../game/core/prologue';
import { DENNY_DESK } from '../game/content';
import { acceptedOpening, beside, board, collectTicket, takeDispatch, takeTarget, openBag, afterP00 } from './helpers/prologue';
import assert from 'node:assert/strict';
import test from 'node:test';
import { WORLD } from '../game/world';
import { activeVehicle, captureCheckpoint, createGame, EMPTY_INPUT, FIXED_STEP, hasLineOfSight, interact, interactionPrompt, objectiveFor, resetCheckpoint, routeTo, stepGame, VEHICLE_SPECS, vehiclePopulationLimit } from '../game/core/simulation';
import { restoreSave, SaveValidationError, serializeSave } from '../game/core/save';
import type { GameInput, GameState, Vec2, WorldDefinition } from '../game/core/types';
import { clearRouteSegment } from '../game/navigation';
import { canSpawnVehicle, vehicleCandidates, vehicleDefinition } from '../game/vehicle-catalog';
import { vehicleBounds, vehicleObstacleContact } from '../game/core/vehicle-footprint';
import { createCityExplorationState, createM03ChapterState } from '../game/core/chapter';
import { CITY_CONTRACTS } from '../game/city-activities';
import { CAMPAIGN_CONTACTS, CAMPAIGN_LOCATIONS as LOC } from '../game/campaign-content';

function advance(s: GameState, seconds: number, input: Partial<GameInput> = {}, world: WorldDefinition = WORLD) {
  for (let i = 0; i < Math.round(seconds / FIXED_STEP); i++) stepGame(s, { ...EMPTY_INPUT, ...input }, FIXED_STEP, world);
}
function placeCar(s: GameState, position: Vec2) {
  const car = activeVehicle(s)!;
  Object.assign(car, position, { vx: 0, vz: 0, speed: 0 }); Object.assign(s.player, position);
}
function finishP00() {
  const s = afterP00(); board(s, 'starter'); return s;
}
function openWorld(): WorldDefinition {
  return { ...WORLD, bounds: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 }, obstacles: [], locations: { ...WORLD.locations, starter: { x: 0, z: 500 } } };
}

test('a fixed input recording produces a deterministic simulation', () => {
  const a = createGame(WORLD, 42), b = createGame(WORLD, 42);
  for (let i = 0; i < 1200; i++) {
    const input = { ...EMPTY_INPUT, throttle: i % 360 < 250 ? 1 : -0.5, steer: Math.sin(i / 140) * 0.35, handbrake: i % 300 > 270 };
    stepGame(a, input, FIXED_STEP, WORLD); stepGame(b, input, FIXED_STEP, WORLD);
  }
  assert.deepEqual(a, b); assert.notDeepEqual(createGame(WORLD, 41).vehicles[4], createGame(WORLD, 42).vehicles[4]);
  assert.ok(a.events.length <= 80); assert.ok(a.vehicles.length <= vehiclePopulationLimit(WORLD));
});

test('vehicle classes accelerate distinctly; reverse first brakes forward motion', () => {
  const world = openWorld(), s = createGame(world); s.vehicles = [activeVehicle(s)!];
  advance(s, 2, { throttle: 1 }, world); const forwardSpeed = activeVehicle(s)!.speed;
  assert.ok(forwardSpeed > 15); assert.ok(activeVehicle(s)!.vz < 0);
  advance(s, 0.3, { throttle: -1 }, world); assert.ok(activeVehicle(s)!.speed < forwardSpeed);
  advance(s, 2, { throttle: -1 }, world); assert.ok(activeVehicle(s)!.vz > 0); assert.ok(activeVehicle(s)!.speed <= VEHICLE_SPECS.compact.reverseSpeed + 0.1);
  const coupe = createGame(world); coupe.vehicles = [activeVehicle(coupe)!]; activeVehicle(coupe)!.kind = 'coupe';
  advance(coupe, 2, { throttle: 1 }, world); assert.ok(activeVehicle(coupe)!.speed > forwardSpeed + 4);
});

test('handbrake changes grip and yaw without non-finite physics', () => {
  const world = openWorld(), grip = createGame(world), drift = createGame(world);
  grip.vehicles = [activeVehicle(grip)!]; drift.vehicles = [activeVehicle(drift)!];
  advance(grip, 2, { throttle: 1 }, world); advance(drift, 2, { throttle: 1 }, world);
  advance(grip, 0.7, { throttle: 1, steer: 0.6 }, world); advance(drift, 0.7, { throttle: 1, steer: 0.6, handbrake: true }, world);
  assert.ok(Math.abs(activeVehicle(grip)!.x - activeVehicle(drift)!.x) > 0.2);
  for (const car of [activeVehicle(grip)!, activeVehicle(drift)!]) assert.ok([car.x, car.z, car.vx, car.vz, car.heading].every(Number.isFinite));
});

test('car collision stops penetration and produces bounded damage', () => {
  const world = openWorld(); world.locations.starter = { x: 0, z: 15 }; world.obstacles = [{ id: 'wall', x: 0, z: 0, width: 30, depth: 1, height: 4 }];
  const s = createGame(world); s.vehicles = [activeVehicle(s)!]; advance(s, 2, { throttle: 1 }, world);
  const car = activeVehicle(s)!; assert.ok(car.z > 2); assert.ok(car.health < 100 && car.health > 0); assert.ok(s.stats.collisions > 0);
});

test('contact separation cannot push a stationary long vehicle beyond the world boundary', () => {
  const world = openWorld(), s = createGame(world), attacker = activeVehicle(s)!;
  const model = vehicleDefinition('intercity-coach')!, victim = structuredClone(attacker);
  Object.assign(victim, { id: 'boundary-coach', kind: model.kind, modelId: model.id, role: 'parked', driver: null,
    x: 0, z: world.bounds.minZ + model.spec.length / 2, heading: 0, vx: 0, vz: 0, speed: 0 });
  Object.assign(attacker, { x: 0, z: victim.z + (model.spec.length + VEHICLE_SPECS.compact.length) / 2 - .2,
    heading: 0, vx: 0, vz: -20, speed: 20 });
  s.vehicles = [attacker, victim];
  stepGame(s, EMPTY_INPUT, FIXED_STEP, world);
  for (const car of s.vehicles) {
    const bounds = vehicleBounds(car);
    assert.ok(bounds.minX >= world.bounds.minX && bounds.maxX <= world.bounds.maxX);
    assert.ok(bounds.minZ >= world.bounds.minZ && bounds.maxZ <= world.bounds.maxZ, car.id);
  }
  assert.ok(victim.vz >= 0, 'the world edge reflects only outward collision momentum');
});

test('an unattended critical-condition Crown shares one recovery floor across city snapshots', () => {
  const state = createCityExplorationState(WORLD), starter = activeVehicle(state)!;
  const crown = state.vehicles.find(car => car.id === 'crown')!, job = CITY_CONTRACTS.find(contract => contract.kind === 'courier')!;
  starter.driver = null; crown.driver = 'player'; Object.assign(crown, job.start);
  Object.assign(state.player, { ...job.start, vehicleId: crown.id }); state.city.trackedContractId = job.id;
  interact(state, WORLD); assert.equal(state.city.active?.vehicleId, crown.id);
  crown.health = .5; crown.driver = null; starter.driver = 'player';
  Object.assign(state.player, { x: starter.x, z: starter.z, heading: starter.heading, vehicleId: starter.id });
  captureCheckpoint(state, WORLD);
  assert.equal(state.checkpoint.targetVehicle!.health, 1);
  assert.equal(state.checkpoint.cityVehicle!.health, 1);
  const restored = restoreSave(serializeSave(state), WORLD);
  assert.equal(restored.city.active?.vehicleId, crown.id);
  assert.equal(restored.vehicles.find(car => car.id === crown.id)!.health, 1);
  assert.equal(restored.player.vehicleId, starter.id);
});

test('on-foot diagonal input is normalized and interacting is edge-triggered', () => {
  const world = openWorld(), s = createGame(world); s.vehicles = [activeVehicle(s)!];
  stepGame(s, { ...EMPTY_INPUT, interact: true }, FIXED_STEP, world); assert.equal(s.player.vehicleId, null);
  advance(s, 0.5, { interact: true }, world); assert.equal(s.player.vehicleId, null);
  // Walk away from the west-side exit: crossing back through the parked car
  // measures physical collision response instead of diagonal input speed.
  const p = { x: s.player.x, z: s.player.z }; advance(s, 1, { moveX: -1, moveZ: 1 }, world);
  assert.ok(Math.abs(Math.hypot(s.player.x - p.x, s.player.z - p.z) - 4.5) < 0.001);
});

test('P00 transitions through delivery, pursuit, return and one atomic reward', () => {
  const s = takeTarget(); assert.equal(s.player.cash, 330); assert.equal(s.mission.stage, 'escape'); assert.equal(s.wanted.phase, 'alert');
  advance(s, 0.1); const police = s.vehicles.filter(car => car.role === 'police'); assert.equal(police.length, 1);
  assert.ok(Math.hypot(police[0].x - s.player.x, police[0].z - s.player.z) > 90);
  s.vehicles = s.vehicles.filter(car => car.role !== 'police'); advance(s, 14); assert.equal(s.wanted.phase, 'search');
  advance(s, 12); assert.equal(s.wanted.phase, 'clear'); assert.equal(s.mission.stage, 'return');
  placeCar(s, WORLD.locations.yard); assert.equal(interactionPrompt(s, WORLD), 'Bring the satchel inside'); openBag(s);
  assert.equal(s.mission.completed, true); assert.equal(s.mission.evidence, true); assert.equal(s.player.cash, 780);
  interact(s, WORLD); interact(s, WORLD); assert.equal(s.player.cash, 780);
  resetCheckpoint(s, WORLD); assert.equal(s.player.cash, 780); assert.equal(s.mission.completed, true); assert.equal(s.mission.evidence, true);
});

test('the opening repo requires its actual live, stopped Aster with Mara beside it', () => {
  const s = acceptedOpening(), starter = activeVehicle(s)!;
  interact(s, WORLD); Object.assign(s.player, WORLD.locations.yard); interact(s, WORLD);
  assert.equal(s.mission.stage, 'delivery'); assert.equal(s.player.cash, 250);
  assert.deepEqual(objectiveFor(s, WORLD).target, { x: starter.x, z: starter.z });
  const van = s.vehicles.find(car => car.id === 'parked-van')!;
  Object.assign(s.player, { x: van.x + 3, z: van.z }); interact(s, WORLD); placeCar(s, WORLD.locations.yard); interact(s, WORLD);
  assert.equal(s.mission.stage, 'delivery'); assert.equal(s.player.cash, 250, 'another car cannot satisfy the repo contract');
  Object.assign(starter, { x: WORLD.locations.yard.x - 6, z: WORLD.locations.yard.z, speed: 0, vx: 0, vz: 0 });
  Object.assign(s.player, { vehicleId: null, x: WORLD.locations.yard.x + 6, z: WORLD.locations.yard.z });
  interact(s, WORLD); assert.equal(s.mission.stage, 'delivery', 'Mara must be beside the delivered car');
  Object.assign(s.player, { x: starter.x - 3, z: starter.z }); starter.speed = 2;
  interact(s, WORLD); assert.equal(s.mission.stage, 'delivery', 'the delivery car must be stopped');
  starter.speed = 0; starter.driver = null;
  Object.assign(s.player, { vehicleId: null, x: starter.x - 3, z: starter.z });
  assert.equal(interactionPrompt(s, WORLD), 'Finish the delivery'); interact(s, WORLD);
  assert.equal(s.mission.stage, 'ticket'); assert.equal(s.player.cash, 330);
  assert.equal(s.rewardLedger.filter(id => id === 'delivery_pay').length, 1);

  const wreck = acceptedOpening(), disabled = activeVehicle(wreck)!;
  placeCar(wreck, WORLD.locations.yard); disabled.health = 0; disabled.driver = null;
  Object.assign(wreck.player, { vehicleId: null, x: disabled.x - 3, z: disabled.z });
  interact(wreck, WORLD); assert.equal(wreck.mission.stage, 'delivery'); assert.equal(wreck.player.cash, 250);
  assert.equal(objectiveFor(wreck, WORLD).title, 'The Aster is disabled');
  resetCheckpoint(wreck, WORLD);
  assert.equal(wreck.player.vehicleId, null); assert.equal(wreck.vehicles.find(v => v.id === 'starter')!.health, 100);
  assert.equal(wreck.mission.stage, 'delivery'); assert.equal(wreck.player.cash, 250);
});

test('wrecked mission car has an on-foot recovery path and preserves the satchel on retry', () => {
  const s = takeTarget(), crown = activeVehicle(s)!; crown.health = 0; s.mission.targetWrecked = true;
  advance(s, 1.5); assert.equal(s.player.vehicleId, null);
  assert.deepEqual(objectiveFor(s, WORLD).target, satchelDrop(crown, WORLD));
  beside(s, satchelDrop(crown, WORLD)); assert.equal(interactionPrompt(s, WORLD), 'Recover the satchel');
  interact(s, WORLD); assert.equal(s.mission.satchelRecovered, true); assert.equal(s.mission.evidence, true);
  resetCheckpoint(s, WORLD); assert.equal(s.mission.evidence, true); assert.equal(s.mission.stage, 'escape'); assert.equal(s.wanted.phase, 'alert');
  advance(s, 0.1); s.vehicles = s.vehicles.filter(car => car.role !== 'police'); advance(s, 25); beside(s, DENNY_DESK); openBag(s);
  assert.equal(s.mission.completed, true); assert.equal(s.player.cash, 780);
});

test('pursuit sightlines respect building occlusion and road routes do not backtrack on one street', () => {
  const world = openWorld(); world.obstacles = [{ id: 'block', x: 0, z: 0, width: 10, depth: 10, height: 8 }];
  assert.equal(hasLineOfSight({ x: -20, z: 0 }, { x: 20, z: 0 }, world), false);
  assert.equal(hasLineOfSight({ x: -20, z: 20 }, { x: 20, z: 20 }, world), true);
  const route = routeTo({ x: 80, z: 50 }, { x: 47, z: -47 }, WORLD);
  assert.equal(route[0].x, 80); assert.ok(route[0].z < 50); assert.deepEqual(route.at(-1), { x: 47, z: -47 });
});

test('a real pursuit reaches and arrests a stationary target without teleporting', () => {
  const s = takeTarget();
  advance(s, 0.1); const police = s.vehicles.find(car => car.role === 'police')!;
  const spawn = { x: police.x, z: police.z };
  assert.ok(Math.hypot(spawn.x - s.player.x, spawn.z - s.player.z) > 95);
  advance(s, 30);
  assert.ok(s.events.some(event => event.key === 'arrested'));
  assert.equal(s.mission.stage, 'collect'); assert.equal(s.player.cash, 330);
  assert.equal(s.mission.failures, 1);
});

test('a responding patrol reaches the yard through the west gate instead of its southern fence', () => {
  const route = routeTo({ x: -80, z: 80 }, WORLD.locations.yard, WORLD);
  assert.deepEqual(route, [{ x: -80, z: 44 }, WORLD.locations.yard]);
  for (let i = 0; i < route.length; i++) assert.ok(clearRouteSegment(i ? route[i - 1] : { x: -80, z: 80 }, route[i], WORLD));
  const s = acceptedOpening(); collectTicket(s);
  const bay = { x: WORLD.locations.yard.x, z: WORLD.locations.yard.z - 6 };
  Object.assign(s.vehicles.find(car => car.id === 'crown')!, bay);
  board(s, 'crown');
  assert.deepEqual(s.wanted.lastKnown, bay);
  let enteredYard = false;
  for (let tick = 0; tick < 1800 && s.mission.failures === 0; tick++) {
    stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD);
    enteredYard ||= s.vehicles.some(car => car.role === 'police' && car.x > -71 && car.x < -11 && car.z > 28 && car.z < 68);
  }
  assert.equal(enteredYard, true, 'the actual AI must drive into the yard');
  assert.ok(s.events.some(event => event.key === 'arrested'), 'a stationary target cannot evade through the routing defect');
  assert.equal(s.mission.failures, 1); assert.equal(s.mission.stage, 'collect'); assert.equal(s.player.cash, 330);
});

test('a patrol dispatched to the docks keeps the original report when the car relocates unseen', () => {
  const s = takeTarget(), report = { ...s.wanted.lastKnown };
  assert.deepEqual(report, WORLD.locations.target);
  placeCar(s, WORLD.locations.yard);
  advance(s, 3.5);
  assert.equal(s.wanted.phase, 'pursuit');
  assert.deepEqual(s.wanted.lastKnown, report);
  const patrol = s.vehicles.find(car => car.role === 'police')!;
  assert.deepEqual(patrol.route.at(-1), report);
});

test('short pursuit approaches respect low physical obstacles as well as sight blockers', () => {
  const world = openWorld();
  world.obstacles = [{ id: 'low-barrier', x: 0, z: 20, width: 20, depth: 1, height: 1 }];
  const start = { x: 0, z: 30 }, target = { x: 0, z: 10 };
  assert.equal(hasLineOfSight(start, target, world), true);
  const route = routeTo(start, target, world);
  assert.ok(route.length > 1);
  for (let i = 0; i < route.length; i++) assert.ok(clearRouteSegment(i ? route[i - 1] : start, route[i], world));
});

test('every routine patrol holds a stopped visible target instead of reversing before the arrest completes', () => {
  const models = [...new Map([1, 2].flatMap(tier => vehicleCandidates({ source: 'emergency', service: 'police', tier }))
    .map(model => [model.id, model])).values()];
  for (const model of models) {
    const world = openWorld(), state = createGame(world), target = activeVehicle(state)!;
    Object.assign(target, { x: 0, z: 0, vx: 0, vz: 0, speed: 0 }); Object.assign(state.player, { x: 0, z: 0 });
    const patrol = structuredClone(target), gap = (model.spec.length + vehicleDefinition(target.modelId)!.spec.length) / 2 + .35;
    assert.ok(gap < 5.8, `${model.id}: its complete body fits inside ordinary arrest range`);
    Object.assign(patrol, { id: 'containment-patrol', kind: model.kind, modelId: model.id, role: 'police', driver: 'police',
      x: 0, z: gap, heading: 0, route: [{ x: 0, z: 0 }], routeIndex: 0, stuckTimer: 2.35, reverseTimer: 0 });
    state.vehicles = [target, patrol];
    Object.assign(state.wanted, { phase: 'pursuit', tier: 1, spawned: true, lastKnown: { x: 0, z: 0 } });
    for (let tick = 0; tick < 210 && !state.events.some(event => event.key === 'arrested'); tick++) {
      stepGame(state, EMPTY_INPUT, FIXED_STEP, world);
      assert.equal(patrol.reverseTimer, 0, `${model.id}: containment is not a navigation stall`);
      assert.ok(Math.hypot(patrol.x - target.x, patrol.z - target.z) < 5.8, `${model.id}: the patrol keeps its position`);
    }
    assert.ok(state.events.some(event => event.key === 'arrested'), model.id);
    assert.ok(state.wanted.captureTimer >= 3.2, 'the ordinary uninterrupted arrest timer still applies');
    assert.equal(target.health, 100, `${model.id}: containment does not repeatedly ram the stationary target`);
  }
});

test('a nearby patrol separated by low or sight-blocking fences dismounts behind the barrier and cannot arrest through it', () => {
  for (const height of [1, 4]) {
    const world = openWorld(); world.obstacles = [{ id: 'containment-fence', x: 0, z: 2.55, width: 20, depth: .2, height }];
    const state = createGame(world), target = activeVehicle(state)!;
    Object.assign(target, { x: 0, z: 0, vx: 0, vz: 0, speed: 0 }); Object.assign(state.player, { x: 0, z: 0 });
    const patrol = structuredClone(target), model = vehicleDefinition('vesper-patrol')!;
    Object.assign(patrol, { id: 'blocked-patrol', kind: model.kind, modelId: model.id, role: 'police', driver: 'police',
      x: 0, z: 5.2, heading: 0, route: [{ x: 0, z: 0 }], routeIndex: 0, aiTimer: 100, stuckTimer: 2.41 });
    state.vehicles = [target, patrol];
    Object.assign(state.wanted, { phase: 'pursuit', tier: 1, spawned: true, lastKnown: { x: 0, z: 0 } });
    assert.equal(hasLineOfSight(patrol, target, world), height < 1.6);
    stepGame(state, EMPTY_INPUT, FIXED_STEP, world);
    assert.equal(patrol.driver, null, 'the blocked patrol deploys its officer from a clear door');
    const officer = state.peds.find(actor => actor.pursuit?.carId === patrol.id);
    assert.ok(officer && officer.z > 3.15, 'the officer must start on the patrol side of the physical fence');
    assert.equal(patrol.reverseTimer, 0, 'an empty patrol car does not attempt a reversing maneuver');
    assert.equal(state.wanted.captureTimer, 0); assert.equal(state.events.some(event => event.key === 'arrested'), false);
  }
});

test('police spawning respects a camera envelope and waits when every lane is visible', () => {
  const s = takeTarget(), wholeMap = { minX: WORLD.bounds.minX - 60, maxX: WORLD.bounds.maxX + 60, minZ: WORLD.bounds.minZ - 60, maxZ: WORLD.bounds.maxZ + 60 };
  for (let i = 0; i < 300; i++) stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD, wholeMap);
  assert.equal(s.vehicles.filter(car => car.role === 'police').length, 0);
  assert.equal(s.wanted.spawned, false); assert.equal(s.wanted.phase, 'alert');
  const widescreen = { minX: -132, maxX: 132, minZ: -110, maxZ: 30 };
  stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD, widescreen);
  const police = s.vehicles.filter(car => car.role === 'police'); assert.equal(police.length, 1);
  for (const car of police) assert.ok(car.x < widescreen.minX - 8 || car.x > widescreen.maxX + 8 || car.z < widescreen.minZ - 8 || car.z > widescreen.maxZ + 8);
  assert.equal(s.wanted.spawned, true);
});

function stagedImpact(s: GameState, world: WorldDefinition, strength: number, witness: 'driver' | 'none' | 'hidden' | 'officer', delay = 2) {
  const player = activeVehicle(s)!;
  const victim = structuredClone(s.vehicles.find(car => car.id !== player.id)!);
  Object.assign(player, { x: 0, z: 100, heading: 0, vx: 0, vz: -strength, speed: strength, health: 100, damageCooldown: 0, driver: 'player' });
  Object.assign(victim, { id: 'impact-target', x: 0, z: 96.8, heading: 0, vx: 0, vz: 0, speed: 0, health: 100, damageCooldown: 0, role: witness === 'driver' ? 'traffic' : 'parked', driver: witness === 'driver' ? 'traffic' : null, route: [] });
  s.vehicles = [player, victim];
  if (witness === 'officer') {
    const unit=structuredClone(victim);
    Object.assign(unit,{id:'observing-unit',x:12,z:100,driver:'police',role:'police'});
    s.vehicles.push(unit);
  } else s.crowd=[];
  if (witness === 'hidden') {
    const observer = structuredClone(victim);
    Object.assign(observer, { id: 'observer', x: 20, z: 99, driver: 'traffic', role: 'traffic' }); s.vehicles.push(observer);
  }
  s.player.health = 100; s.time += delay;
  // Keep all lanes visible so this test isolates incident escalation from incoming AI.
  stepGame(s, EMPTY_INPUT, FIXED_STEP, world, world.bounds);
}

test('post-prologue hard witnessed impacts trigger tier one, then tier two within fixed budgets', () => {
  const s = finishP00(), world = openWorld();
  stagedImpact(s, world, 24, 'officer'); stagedImpact(s, world, 24, 'officer');
  assert.equal(s.wanted.phase, 'clear');
  stagedImpact(s, world, 24, 'officer'); assert.equal(s.wanted.phase, 'alert'); assert.equal(s.wanted.tier, 1);
  stagedImpact(s, world, 24, 'officer'); stagedImpact(s, world, 24, 'officer'); stagedImpact(s, world, 24, 'officer');
  assert.equal(s.wanted.tier, 2); assert.equal(s.wanted.spawned, false);
  while (s.vehicles.length < vehiclePopulationLimit(world)) {
    const parked = structuredClone(s.vehicles[1]);
    Object.assign(parked, { id: `parked-extra-${s.vehicles.length}`, role: 'parked', driver: null, x: -400 + s.vehicles.length * 8, z: -400 }); s.vehicles.push(parked);
  }
  // The capacity check runs when the scheduled backup is eligible to arrive.
  s.time = Math.max(s.time, s.wanted.nextDispatchAt ?? s.time);
  stepGame(s, EMPTY_INPUT, FIXED_STEP, world);
  assert.equal(s.vehicles.filter(car => car.role === 'police' && car.health > 0).length, 2);
  assert.ok(s.vehicles.length <= vehiclePopulationLimit(WORLD));
  const restored = restoreSave(serializeSave(s), WORLD);
  assert.equal(restored.wanted.phase, 'clear'); assert.deepEqual(restored.disturbance.incidents, []);
});

test('minor, unwitnessed, occluded and widely separated collisions never invent sandbox heat', () => {
  const world = openWorld();
  const minor = finishP00(), unwitnessed = finishP00(), separated = finishP00(), hidden = finishP00();
  const hiddenWorld = { ...world, obstacles: [{ id: 'sight-wall', x: 10, z: 99, width: 3, depth: 20, height: 6 }] };
  for (let i = 0; i < 5; i++) {
    stagedImpact(minor, world, 6, 'driver'); stagedImpact(unwitnessed, world, 24, 'none');
    stagedImpact(separated, world, 24, 'driver', 8); stagedImpact(hidden, hiddenWorld, 24, 'hidden');
  }
  for (const state of [minor, unwitnessed, separated, hidden]) assert.equal(state.wanted.phase, 'clear');
  assert.deepEqual(minor.disturbance.incidents, []); assert.deepEqual(unwitnessed.disturbance.incidents, []); assert.deepEqual(hidden.disturbance.incidents, []);
  const prologue = acceptedOpening();
  for (let i = 0; i < 4; i++) stagedImpact(prologue, world, 24, 'driver');
  assert.equal(prologue.wanted.phase, 'clear'); assert.equal(prologue.mission.stage, 'delivery');
});

test('repeatable repos pay exactly once and keep a fixed entity budget', () => {
  const s = finishP00();
  for (let i = 0; i < 24; i++) {
    takeDispatch(s); const car = s.vehicles.find(v => v.id === s.sideJob.carId)!;
    Object.assign(s.player, { x: car.x + 3, z: car.z }); interact(s, WORLD); assert.equal(s.sideJob.active, true);
    placeCar(s, WORLD.locations.yard); interact(s, WORLD); assert.equal(s.sideJob.completed, i + 1); assert.equal(s.player.cash, 780 + 175 * (i + 1));
    assert.ok(s.vehicles.length <= vehiclePopulationLimit(WORLD)); assert.ok(s.events.length <= 80);
  }
});

test('M02 completion replaces an uncollected recovery offer with an eligible persistent freight vehicle', () => {
  const s = finishP00(), recovery = s.vehicles.find(car => car.id === s.sideJob.carId)!;
  assert.equal(canSpawnVehicle(recovery.modelId, { source: 'mission', tag: 'freight' }), false);
  // Both jobs are accepted on foot from their contacts, as in play.
  beside(s, CAMPAIGN_CONTACTS.tess); interact(s, WORLD); assert.equal(s.campaign.stage, 'm01_collect');
  Object.assign(s.player, { x: LOC.dockPickup.x + 3, z: LOC.dockPickup.z }); interact(s, WORLD);
  placeCar(s, WORLD.locations.yard); interact(s, WORLD); assert.equal(s.campaign.stage, 'm02_offer');
  beside(s, CAMPAIGN_CONTACTS.vince); interact(s, WORLD); assert.equal(s.campaign.stage, 'm02_collect');
  const freight = s.vehicles.find(car => car.id === 'm02-freight')!;
  Object.assign(s.player, { x: freight.x + 3, z: freight.z }); interact(s, WORLD);
  for (let frame = 0; frame < 1800 && s.campaign.stage === 'm02_drive'; frame++) stepGame(s, { ...EMPTY_INPUT, throttle: .8 }, FIXED_STEP, WORLD);
  // Delivering at the cargo drop while the route is open commits the cargo choice.
  assert.equal(s.campaign.stage, 'm02_choice');
  placeCar(s, LOC.cargoDropoff); interact(s, WORLD); assert.equal(s.campaign.m02Choice, 'cargo');
  assert.equal(s.campaign.freightUnlocked, true); assert.equal(s.player.cash, 1500);
  const ticket = s.vehicles.find(car => car.id === s.sideJob.carId)!;
  assert.notEqual(ticket, recovery); assert.equal(ticket.id, recovery.id);
  assert.equal(canSpawnVehicle(ticket.modelId, { source: 'mission', tag: 'freight' }), true);
  assert.equal(ticket.name, 'Breakwater freight contract');
  for (const box of WORLD.obstacles) assert.equal(vehicleObstacleContact(ticket, box), null, `${ticket.modelId} fits its issued bay`);
  const snapshot = structuredClone(s.checkpoint.sideVehicle);
  const restored = restoreSave(serializeSave(s), WORLD), restoredTicket = restored.vehicles.find(car => car.id === ticket.id)!;
  for (const key of ['modelId', 'kind', 'x', 'z', 'heading', 'health', 'color'] as const) assert.equal(restoredTicket[key], ticket[key], key);
  assert.deepEqual(restored.checkpoint.sideVehicle, snapshot);
  interact(restored, WORLD); resetCheckpoint(restored, WORLD);
  assert.equal(restored.player.cash, 1500); assert.equal(restored.rewardLedger.filter(id => id === 'm02_pay').length, 1);
});

test('the first twelve recovery and freight tickets have deterministic model diversity without consuming traffic RNG', () => {
  for (const [tag, state, minimum] of [['recovery', finishP00(), 6], ['freight', createM03ChapterState(WORLD), 4]] as const) {
    const seen = new Set<string>(), initialCash = state.player.cash, rng = state.rng;
    for (let completed = 0; completed < 12; completed++) {
      const car = state.vehicles.find(vehicle => vehicle.id === state.sideJob.carId)!;
      assert.equal(canSpawnVehicle(car.modelId, { source: 'mission', tag }), true);
      seen.add(car.modelId); captureCheckpoint(state, WORLD);
      const restored = restoreSave(serializeSave(state), WORLD);
      assert.equal(restored.vehicles.find(vehicle => vehicle.id === restored.sideJob.carId)!.modelId, car.modelId);
      // Tickets are issued at Denny's desk, then the marked car is collected.
      takeDispatch(state);
      Object.assign(state.player, { x: car.x + 3, z: car.z }); interact(state, WORLD);
      assert.equal(state.sideJob.active, true); assert.equal(state.player.vehicleId, car.id);
      placeCar(state, WORLD.locations.yard); interact(state, WORLD);
      assert.equal(state.sideJob.completed, completed + 1); assert.equal(state.player.cash, initialCash + 175 * (completed + 1));
      assert.ok(state.vehicles.length <= vehiclePopulationLimit(WORLD)); assert.equal(state.rng, rng);
    }
    assert.ok(seen.size >= minimum, `${tag}: ${seen.size} different models in twelve actual tickets`);
  }
});

test('a blocked next-ticket bay preserves the handover and retries safely after the obstruction clears', () => {
  const s = finishP00(); takeDispatch(s);
  const car = s.vehicles.find(vehicle => vehicle.id === s.sideJob.carId)!;
  Object.assign(s.player, { x: car.x + 3, z: car.z }); interact(s, WORLD); placeCar(s, WORLD.locations.yard);
  const blockedWorld: WorldDefinition = { ...WORLD, obstacles: [...WORLD.obstacles,
    { id: 'temporary-bay-closure', ...WORLD.locations.sideJob, width: 80, depth: 80, height: 4 }] };
  interact(s, blockedWorld);
  assert.equal(s.sideJob.completed, 1); assert.equal(s.sideJob.active, false); assert.equal(s.sideJob.carId, null);
  assert.equal(s.player.cash, 955); assert.equal(s.checkpoint.sideVehicle, undefined);
  const restored = restoreSave(serializeSave(s), blockedWorld);
  assert.equal(restored.sideJob.carId, null); assert.equal(restored.sideJob.completed, 1);
  advance(restored, 1.1, {}, WORLD);
  const next = restored.vehicles.find(vehicle => vehicle.id === restored.sideJob.carId)!;
  assert.ok(next); assert.equal(next.id, 'side-1'); assert.equal(restored.checkpoint.sideVehicle?.modelId, next.modelId);
  assert.equal(restored.player.cash, 955); assert.equal(restored.rewardLedger.filter(id => id === 'repo_pay_0').length, 1);
  assert.equal(canSpawnVehicle(next.modelId, { source: 'mission', tag: 'recovery' }), true);
  for (const box of WORLD.obstacles) assert.ok((vehicleObstacleContact(next, box)?.depth ?? 0) < 1e-6);
});

test('Denny never issues a dispatch slip without a placed ticket vehicle', () => {
  const s = finishP00(), blockedWorld: WorldDefinition = { ...WORLD, obstacles: [...WORLD.obstacles,
    { id: 'temporary-bay-closure', ...WORLD.locations.sideJob, width: 80, depth: 80, height: 4 }] };
  // No safe bay: the pending ticket cannot be placed.
  s.vehicles = s.vehicles.filter(car => car.id !== s.sideJob.carId); s.sideJob.carId = null;
  beside(s, DENNY_DESK); captureCheckpoint(s, WORLD);
  const checkpoint = structuredClone(s.checkpoint), cash = s.player.cash;
  interact(s, blockedWorld);
  assert.equal(s.sideJob.active, false); assert.equal(s.sideJob.carId, null); assert.equal(s.events.at(-1)!.key, 'dispatch_unavailable');
  assert.deepEqual(s.checkpoint, checkpoint); assert.equal(s.player.cash, cash);
  // Once a bay is clear, the same desk interaction issues the vehicle and the slip together.
  interact(s, WORLD);
  assert.equal(s.sideJob.active, true); assert.equal(s.sideJob.carId, 'side-0');
  assert.ok(s.vehicles.some(car => car.id === 'side-0' && car.health > 0)); assert.equal(s.checkpoint.sideJob!.active, true);
});

test('legacy restoration keeps a recovery ticket currently driven by the player after freight unlock', () => {
  const s = createM03ChapterState(WORLD), side = s.vehicles.find(car => car.id === s.sideJob.carId)!;
  const model = vehicleDefinition('aster-hatch')!;
  Object.assign(side, { modelId: model.id, kind: model.kind, health: 61, driver: 'player' });
  const previous = activeVehicle(s); if (previous && previous !== side) previous.driver = null;
  Object.assign(s.player, { vehicleId: side.id, x: side.x, z: side.z });
  captureCheckpoint(s, WORLD);
  delete s.checkpoint.sideJob; delete s.checkpoint.sideVehicle;
  const restored = restoreSave(serializeSave(s), WORLD), retained = activeVehicle(restored)!;
  assert.equal(retained.id, side.id); assert.equal(retained.modelId, model.id); assert.equal(retained.health, 61);
  assert.equal(retained.x, side.x); assert.equal(retained.z, side.z); assert.equal(retained.heading, side.heading);
  assert.equal(restored.sideJob.carId, side.id); assert.equal(retained.name, `Repo contract · ${model.name}`);
});

test('save round trip preserves committed rewards and checkpoint state, not transient pursuit', () => {
  const chase = takeTarget(), recovered = restoreSave(serializeSave(chase), WORLD);
  assert.equal(recovered.mission.stage, 'collect'); assert.equal(recovered.wanted.phase, 'clear'); assert.equal(recovered.player.cash, 330);
  const s = finishP00(), restored = restoreSave(serializeSave(s), WORLD);
  assert.equal(restored.mission.completed, true); assert.equal(restored.mission.evidence, true); assert.equal(restored.player.cash, 780);
  assert.equal(restored.mission.failures, 0); interact(restored, WORLD); assert.equal(restored.player.cash, 780);
});

test('save validation rejects damaged, future, contradictory and non-finite data', () => {
  const valid = serializeSave(finishP00());
  const altered = (mutate: (value: any) => void) => { const value = JSON.parse(valid); mutate(value); return JSON.stringify(value); };
  const bad = ['{', '{}', altered(v => { v.version = 2; }), altered(v => { v.checkpoint.cash = -1; }), altered(v => { v.checkpoint.vehicle.x = null; }), altered(v => { v.checkpoint.mission.evidence = false; }), altered(v => { v.checkpoint.rewardLedger.push('p00_pay'); }), altered(v => { v.checkpoint.mission.stage = 'missing'; }), altered(v => { v.checkpoint.targetVehicle.id = 'starter'; }), altered(v => { v.checkpoint.targetVehicle.health = -1; }), altered(v => { v.checkpoint.targetVehicle = null; })];
  for (const raw of bad) assert.throws(() => restoreSave(raw, WORLD), SaveValidationError);
});

test('an abandoned Crown stays discoverable and retains its checkpoint position', () => {
  const s = takeTarget(); placeCar(s, { x: -80, z: -40 }); interact(s, WORLD);
  const van = s.vehicles.find(car => car.id === 'parked-van')!;
  Object.assign(s.player, { x: van.x + 3, z: van.z }); interact(s, WORLD);
  assert.equal(s.player.vehicleId, van.id);
  advance(s, 0.1); s.vehicles = s.vehicles.filter(car => car.role !== 'police'); advance(s, 25);
  assert.equal(s.mission.stage, 'return');
  const crown = s.vehicles.find(car => car.id === 'crown')!;
  assert.deepEqual(objectiveFor(s, WORLD).target, { x: crown.x, z: crown.z });
  // Ambient traffic can nudge an unattended car after the pursuit checkpoint.
  // Reload restores its committed pose, while the live objective follows the car.
  const committedCrown = structuredClone(s.checkpoint.targetVehicle!);
  const restored = restoreSave(serializeSave(s), WORLD), recoveredCrown = restored.vehicles.find(car => car.id === 'crown')!;
  assert.equal(restored.player.vehicleId, van.id);
  assert.deepEqual({ x: recoveredCrown.x, z: recoveredCrown.z }, { x: committedCrown.x, z: committedCrown.z });
  assert.equal(recoveredCrown.health, committedCrown.health);
  assert.deepEqual(s.checkpoint.targetVehicle, committedCrown, 'serialization leaves the committed target snapshot unchanged');
  const legacy = JSON.parse(serializeSave(s)); delete legacy.checkpoint.targetVehicle;
  const restoredLegacy = restoreSave(JSON.stringify(legacy), WORLD);
  assert.equal(restoredLegacy.mission.stage, 'return'); assert.equal(restoredLegacy.player.cash, 330);
  assert.deepEqual(objectiveFor(restoredLegacy, WORLD).target, WORLD.locations.target);
});

test('a Crown wreck before pickup does not replace the opening objective or invalidate its checkpoint', () => {
  const s = acceptedOpening(), crown = s.vehicles.find(car => car.id === 'crown')!;
  crown.health = 0; s.mission.targetWrecked = true;
  assert.equal(objectiveFor(s, WORLD).title, 'One last delivery');
  collectTicket(s);
  assert.equal(objectiveFor(s, WORLD).title, 'Recover the satchel');
  const restored = restoreSave(serializeSave(s), WORLD);
  assert.equal(restored.mission.stage, 'collect'); assert.equal(restored.player.cash, 330);
  assert.equal(restored.vehicles.find(car => car.id === 'crown')!.health, 0);
});

test('contextual boarding respects walls and repair prompts match the action and actual price', () => {
  const world = openWorld(), s = createGame(world); s.vehicles = [activeVehicle(s)!];
  Object.assign(activeVehicle(s)!, { x: 0, z: 0 }); Object.assign(s.player, { vehicleId: null, x: 4, z: 0 }); s.vehicles[0].driver = null;
  world.obstacles = [{ id: 'boarding-wall', x: 2, z: 0, width: 0.5, depth: 10, height: 4 }];
  assert.equal(interactionPrompt(s, world), null); interact(s, world); assert.equal(s.player.vehicleId, null);
  const repaired = finishP00(); placeCar(repaired, WORLD.locations.repair);
  activeVehicle(repaired)!.health = 50; activeVehicle(repaired)!.speed = 5;
  assert.equal(interactionPrompt(repaired, WORLD), 'Exit vehicle');
  activeVehicle(repaired)!.speed = 0; repaired.player.cash = 35;
  assert.equal(interactionPrompt(repaired, WORLD), 'Repair vehicle · $35');
  interact(repaired, WORLD); assert.equal(repaired.player.cash, 0); assert.equal(activeVehicle(repaired)!.health, 100);
  assert.equal(repaired.events.at(-1)!.value, 35);
});

test('an active pursuit blocks repo handover without consuming the car or payout', () => {
  const s = finishP00(); takeDispatch(s);
  const side = s.vehicles.find(car => car.id === s.sideJob.carId)!;
  Object.assign(s.player, { x: side.x + 3, z: side.z }); interact(s, WORLD); placeCar(s, WORLD.locations.yard);
  s.wanted.phase = 'pursuit'; s.wanted.tier = 1;
  assert.equal(interactionPrompt(s, WORLD), 'Lose the tail before handover');
  interact(s, WORLD); assert.equal(s.sideJob.active, true); assert.equal(s.sideJob.completed, 0); assert.equal(s.player.cash, 780); assert.equal(s.player.vehicleId, side.id);
  s.wanted.phase = 'clear'; s.wanted.tier = 0; interact(s, WORLD);
  assert.equal(s.sideJob.completed, 1); assert.equal(s.player.cash, 955);
});

test('accepted dispatch slips survive a retry and keep the assigned vehicle marked', () => {
  const s = finishP00(); takeDispatch(s);
  const side = s.vehicles.find(car => car.id === s.sideJob.carId)!;
  Object.assign(s.player, { x: side.x + 3, z: side.z }); interact(s, WORLD); placeCar(s, { x: -80, z: -40 }); interact(s, WORLD);
  assert.equal(s.sideJob.active, true); assert.equal(s.player.vehicleId, null);
  assert.deepEqual(objectiveFor(s, WORLD).target, { x: side.x, z: side.z });
  captureCheckpoint(s, WORLD); resetCheckpoint(s, WORLD);
  assert.equal(s.sideJob.active, true); assert.equal(s.player.vehicleId, null);
  assert.deepEqual(objectiveFor(s, WORLD).target, { x: side.x, z: side.z });
  s.vehicles.find(car => car.id === s.sideJob.carId)!.health = 0;
  assert.equal(s.sideJob.active, true); assert.equal(objectiveFor(s, WORLD).title, 'Repo vehicle disabled');
  resetCheckpoint(s, WORLD); assert.equal(objectiveFor(s, WORLD).title, 'Retrieve the repo');
  assert.ok(s.vehicles.find(car => car.id === s.sideJob.carId)!.health > 0); assert.equal(s.sideJob.active, true);
  assert.equal(s.player.cash, 780); assert.equal(s.sideJob.completed, 0);
});

test('clearing a pursuit in a fresh wreck preserves the satchel recovery route after reload', () => {
  const s = takeTarget(), crown = activeVehicle(s)!;
  crown.health = 0; s.mission.targetWrecked = true; s.wanted.phase = 'cooldown'; s.wanted.timer = FIXED_STEP / 2;
  stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD);
  assert.equal(s.mission.stage, 'return'); assert.equal(s.player.vehicleId, 'crown');
  const restored = restoreSave(serializeSave(s), WORLD);
  assert.notEqual(restored.player.vehicleId, 'crown'); assert.equal(restored.vehicles.find(car => car.id === 'crown')!.health, 0);
  assert.equal(objectiveFor(restored, WORLD).title, 'Recover the satchel');
});

test('cleared responders remain while visible and retire only outside the camera', () => {
  const s = finishP00(), patrol = structuredClone(activeVehicle(s)!);
  Object.assign(patrol, { id: 'cleared-patrol', kind: 'patrol', role: 'police', driver: 'police', x: -80, z: -90 }); s.vehicles.push(patrol);
  stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD, WORLD.bounds);
  assert.ok(s.vehicles.some(car => car.id === patrol.id));
  stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD, { minX: -65, maxX: -20, minZ: 25, maxZ: 60 });
  assert.equal(s.vehicles.some(car => car.id === patrol.id), false);
});

test('a wreck offers a front escape and a fully trapped wreck recovers without event spam', () => {
  const world = openWorld();
  world.obstacles = [
    { id: 'left', x: -2.5, z: 0, width: 1, depth: 5, height: 4 },
    { id: 'right', x: 2.5, z: 0, width: 1, depth: 5, height: 4 },
    { id: 'rear', x: 0, z: 3.8, width: 6, depth: 1, height: 4 },
  ];
  const s = createGame(world); s.vehicles = [activeVehicle(s)!]; placeCar(s, { x: 0, z: 0 }); activeVehicle(s)!.health = 0;
  advance(s, 1.5, {}, world); assert.equal(s.player.vehicleId, null); assert.ok(s.player.z < -3);
  const trappedWorld = { ...world, obstacles: [...world.obstacles, { id: 'front', x: 0, z: -3.8, width: 6, depth: 1, height: 4 }] };
  const trapped = createGame(trappedWorld); trapped.vehicles = [activeVehicle(trapped)!]; placeCar(trapped, { x: 0, z: 0 }); activeVehicle(trapped)!.health = 0;
  advance(trapped, 6, {}, trappedWorld);
  assert.equal(trapped.mission.failures, 1); assert.ok(activeVehicle(trapped)!.health > 0);
  assert.ok(Math.abs(activeVehicle(trapped)!.z - trappedWorld.locations.starter.z) < 0.1);
  assert.equal(trapped.events.filter(event => event.key === 'vehicle_stranded').length, 1);
  assert.equal(trapped.events.filter(event => event.key === 'exit_blocked').length, 0);
});
