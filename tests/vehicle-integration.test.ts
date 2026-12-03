import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD } from '../game/world';
import { districtAt } from '../game/city-content';
import { VEHICLE_CATALOG, canSpawnVehicle, vehicleDefinition, type VehicleDefinition } from '../game/vehicle-catalog';
import { activeVehicle, createGame, EMPTY_INPUT, FIXED_STEP, interact, interactionPrompt, spawnReservedVehicle, stepGame, vehiclePopulationLimit, type ReservedVehicleRequest } from '../game/core/simulation';
import { pointVehicleContact, vehicleBounds, vehicleContact, vehicleExitPositions, vehicleObstacleContact } from '../game/core/vehicle-footprint';
import { createCityExplorationState } from '../game/core/chapter';
import { CITY_CONTRACTS, cityContactPoint } from '../game/city-activities';
import { companionExitVehicle, spawnM03Actors, stepActors } from '../game/core/actors';
import type { GameState, VehicleState, WorldDefinition } from '../game/core/types';

function emptyWorld(): WorldDefinition {
  return { ...WORLD, bounds: { minX: -250, maxX: 250, minZ: -250, maxZ: 250 }, roads: { vertical: [], horizontal: [], width: 14 }, obstacles: [],
    locations: { ...WORLD.locations, starter: { x: -200, z: -200 } } };
}
function emptyState(world: WorldDefinition): GameState {
  const state = createGame(world); state.vehicles = [activeVehicle(state)!]; return state;
}
function useModel(car: VehicleState, model: VehicleDefinition): void {
  Object.assign(car, { kind: model.kind, modelId: model.id, name: model.name, color: model.spec.color });
}
function requestFor(model: VehicleDefinition): ReservedVehicleRequest {
  const a = model.availability;
  const context: ReservedVehicleRequest['context'] = a.missions.length ? { source: 'mission', tag: a.missions[0] }
    : a.events.length ? { source: 'event', tag: a.events[0] }
      : { source: 'emergency', service: a.emergency!.service, tier: a.emergency!.minTier };
  return { id: 'authored-unit', modelId: model.id, context, position: { x: 20, z: 20 }, heading: .4 };
}
const reserved = () => VEHICLE_CATALOG.filter(model => model.availability.trafficWeight === 0 && model.availability.parkedWeight === 0);

function assertWorldClear(car: VehicleState, world: WorldDefinition, message: string): void {
  const bounds = vehicleBounds(car);
  assert.ok([car.x, car.z, car.heading, car.vx, car.vz, car.speed, car.health].every(Number.isFinite), `${message}: finite state`);
  assert.ok(bounds.minX >= world.bounds.minX - 1e-6 && bounds.maxX <= world.bounds.maxX + 1e-6
    && bounds.minZ >= world.bounds.minZ - 1e-6 && bounds.maxZ <= world.bounds.maxZ + 1e-6, `${message}: complete body stays in bounds`);
  for (const box of world.obstacles) assert.ok((vehicleObstacleContact(car, box)?.depth ?? 0) < 1e-6, `${message}: clear of ${box.id}`);
}

test('a small reserved vehicle accepted beside an edge wall keeps its clear pose on actual ticks', () => {
  const world = emptyWorld(); world.bounds = { minX: 0, maxX: 80, minZ: 0, maxZ: 80 };
  world.locations.starter = { x: 40, z: 40 };
  world.obstacles = [{ id: 'edge-wall', x: 5.65, z: 20, width: 5, depth: 10, height: 4 }];
  const state = emptyState(world), car = spawnReservedVehicle(state, world, {
    id: 'edge-forklift', modelId: 'quay-forklift', context: { source: 'mission', tag: 'construction' }, position: { x: 1, z: 20 },
  });
  assert.ok(car); assertWorldClear(car, world, 'accepted forklift');
  for (let frame = 0; frame < 120; frame++) {
    stepGame(state, EMPTY_INPUT, FIXED_STEP, world); assertWorldClear(car, world, `forklift tick ${frame}`);
    assert.equal(car.x, 1); assert.equal(car.z, 20);
  }
});

test('every model stays clear through rotated edge and corner impacts, including after it stops', () => {
  for (const model of VEHICLE_CATALOG) for (const heading of [0, Math.PI / 4, Math.PI / 2]) {
    const world = emptyWorld(); world.bounds = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
    world.locations.starter = { x: 25, z: 25 };
    const state = emptyState(world), car = activeVehicle(state)!; useModel(car, model); car.heading = heading;
    const extents = vehicleBounds({ ...car, x: 0, z: 0 });
    car.x = world.bounds.minX + extents.maxX + .2; car.z = world.bounds.minZ + extents.maxZ + .2;
    world.obstacles.push(
      { id: 'corner-east', x: world.bounds.minX + 2 * extents.maxX + 2.4, z: -25, width: 4, depth: 50, height: 4 },
      { id: 'corner-south', x: -25, z: world.bounds.minZ + 2 * extents.maxZ + 2.4, width: 50, depth: 4, height: 4 },
    );
    Object.assign(car, { vx: 8, vz: 8, speed: Math.hypot(8, 8) });
    assertWorldClear(car, world, `${model.id}/${heading}: initial pose`);
    for (let frame = 0; frame < 60; frame++) {
      stepGame(state, EMPTY_INPUT, FIXED_STEP, world);
      assertWorldClear(car, world, `${model.id}/${heading}: tick ${frame}`);
    }
    Object.assign(car, { driver: null, vx: 0, vz: 0, speed: 0 });
    stepGame(state, EMPTY_INPUT, FIXED_STEP, world); assertWorldClear(car, world, `${model.id}/${heading}: parked`);
  }
});

test('a mixed-mass pileup cannot push parked vehicles into a wall during pair separation', () => {
  const world = emptyWorld(); world.obstacles = [{ id: 'pileup-wall', x: 8, z: 0, width: 1, depth: 40, height: 5 }];
  const state = emptyState(world), original = activeVehicle(state)!;
  const models = ['quay-forklift', 'intercity-coach', 'bulwark-tank'].map(id => vehicleDefinition(id)!);
  let front = 7.5;
  const cars = models.map((model, index) => {
    const car = structuredClone(original); useModel(car, model);
    Object.assign(car, { id: `pileup-${index}`, x: front - model.spec.length / 2 - .05, z: 0, heading: Math.PI / 2,
      driver: index === 2 ? 'player' : null, role: 'parked', vx: index === 2 ? 18 : 0, vz: 0, speed: index === 2 ? 18 : 0 });
    front = car.x - model.spec.length / 2; return car;
  });
  state.vehicles = cars; state.player.vehicleId = cars[2].id;
  let contactOccurred = false;
  for (let frame = 0; frame < 180; frame++) {
    stepGame(state, EMPTY_INPUT, FIXED_STEP, world);
    contactOccurred ||= cars[0].vx !== 0 || cars[1].vx !== 0;
    for (const car of cars) assertWorldClear(car, world, `${car.modelId}: pileup tick ${frame}`);
  }
  assert.ok(contactOccurred, 'the moving tank transfers momentum into the stopped queue');
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    assert.ok((vehicleContact(cars[i], cars[j])?.depth ?? 0) < .001, 'a released pileup settles without persistent body overlap');
  }
});

test('every model has finite driving physics and exits outside its complete rotated footprint', () => {
  const world = emptyWorld();
  for (const model of VEHICLE_CATALOG) {
    const state = emptyState(world), car = activeVehicle(state)!;
    useModel(car, model); Object.assign(car, { x: 0, z: 0 }); Object.assign(state.player, { x: 0, z: 0 });
    for (let frame = 0; frame < 120; frame++) stepGame(state, { ...EMPTY_INPUT, throttle: 1, steer: frame > 60 ? .4 : 0 }, FIXED_STEP, world);
    assert.ok([car.x, car.z, car.heading, car.speed, car.vx, car.vz, car.health].every(Number.isFinite), model.id);
    assert.ok(car.speed > 1 && car.speed <= model.spec.topSpeed + 1, `${model.id}: bounded moving speed`);
    for (const heading of [0, Math.PI / 2, Math.PI / 4]) {
      car.heading = heading;
      for (const point of vehicleExitPositions(car)) assert.equal(pointVehicleContact(point, .6, car), null, `${model.id}: exits clear the body`);
    }
  }
});

test('long vehicles collide beyond six metres and their middle cannot pass through obstacles', () => {
  const model = [...VEHICLE_CATALOG].sort((a, b) => b.spec.length - a.spec.length)[0];
  assert.ok(model.spec.length > 6.5);
  const world = emptyWorld(), state = emptyState(world), car = activeVehicle(state)!;
  useModel(car, model); Object.assign(car, { x: 15.8, z: 0, heading: 0, vx: 0, vz: -8, speed: 8 });
  const other = structuredClone(car);
  Object.assign(other, { id: 'long-neighbor', z: -model.spec.length + .3, vx: 0, vz: 0, speed: 0, driver: null });
  state.vehicles.push(other);
  assert.ok(Math.hypot(car.x - other.x, car.z - other.z) > 6); assert.ok(vehicleContact(car, other));
  stepGame(state, EMPTY_INPUT, FIXED_STEP, world);
  assert.ok((vehicleContact(car, other)?.depth ?? 0) < 1e-6, 'full lengths separate across spatial cells');
  assert.ok(other.vz < 0, 'the rear-ended vehicle receives momentum');
  const blockedWorld = emptyWorld(), blocked = emptyState(blockedWorld), truck = activeVehicle(blocked)!;
  useModel(truck, model); Object.assign(truck, { x: 0, z: 0, heading: 0, vx: 4, vz: 0, speed: 4 });
  const post = { id: 'midbody-post', x: 0, z: 0, width: .5, depth: .5, height: 2 };
  blockedWorld.obstacles.push(post); stepGame(blocked, EMPTY_INPUT, FIXED_STEP, blockedWorld);
  assert.ok((vehicleObstacleContact(truck, post)?.depth ?? 0) < 1e-6, 'the middle of a long vehicle is collision checked');
});

test('large rotated vehicles stay inside world boundaries and stopped exits remain usable', () => {
  const world = emptyWorld(), state = emptyState(world), car = activeVehicle(state)!;
  useModel(car, [...VEHICLE_CATALOG].sort((a, b) => b.spec.length - a.spec.length)[0]);
  Object.assign(car, { x: world.bounds.maxX - .1, z: world.bounds.maxZ - .1, heading: Math.PI / 4, vx: 2, vz: 2, speed: 3 });
  stepGame(state, EMPTY_INPUT, FIXED_STEP, world);
  const bounds = vehicleBounds(car);
  assert.ok(bounds.maxX <= world.bounds.maxX + 1e-6 && bounds.maxZ <= world.bounds.maxZ + 1e-6);
  Object.assign(car, { x: 0, z: 0, speed: 0, vx: 0, vz: 0 }); Object.assign(state.player, { x: 0, z: 0 });
  interact(state, world); assert.equal(state.player.vehicleId, null);
  assert.equal(pointVehicleContact(state.player, .6, car), null);
});

test('single-seat vehicles cannot accept taxi fares while passenger-capable models can', () => {
  const fare = CITY_CONTRACTS.find(contract => contract.kind === 'taxi')!;
  const single = VEHICLE_CATALOG.find(model => model.seats === 1)!;
  const state = createCityExplorationState(WORLD), car = activeVehicle(state)!;
  useModel(car, single); Object.assign(car, fare.start); Object.assign(state.player, fare.start); state.city.trackedContractId = fare.id;
  interact(state, WORLD); assert.equal(state.city.active, null);
  assert.equal(state.player.vehicleId, car.id, 'a rejected fare does not unexpectedly exit the car');
  useModel(car, VEHICLE_CATALOG.find(model => model.seats >= 4 && model.category === 'taxi')!);
  interact(state, WORLD);
  const active = (state as GameState).city.active;
  assert.equal(active?.contractId, fare.id); assert.equal(active?.vehicleId, car.id);
});

test('an on-foot taxi acceptance uses the nearby car that can actually seat the passenger', () => {
  const fare = CITY_CONTRACTS.find(contract => contract.kind === 'taxi')!;
  const state = createCityExplorationState(WORLD), contact = cityContactPoint(fare);
  const [single, seated] = state.vehicles.filter(car => /^(traffic|city-parked)-\d+$/.test(car.id)).slice(0, 2);
  state.vehicles = [single, seated];
  for (const car of state.vehicles) Object.assign(car, { driver: null, role: 'parked', speed: 0, vx: 0, vz: 0, health: 100 });
  useModel(single, VEHICLE_CATALOG.find(model => model.seats === 1)!);
  useModel(seated, VEHICLE_CATALOG.find(model => model.seats >= 4 && model.category === 'taxi')!);
  Object.assign(state.player, { ...contact, vehicleId: null });
  // Only a one-seat ride is close: the fare is refused with the reason.
  Object.assign(single, { x: contact.x + 4, z: contact.z }); Object.assign(seated, { x: contact.x + 400, z: contact.z });
  assert.equal(interactionPrompt(state, WORLD), 'Bring a vehicle with a passenger seat for this fare');
  interact(state, WORLD); assert.equal(state.city.active, null);
  // A passenger-capable car within reach is chosen even though the bike is nearer.
  Object.assign(seated, { x: contact.x + 8, z: contact.z });
  interact(state, WORLD);
  const active = (state as GameState).city.active;
  assert.equal(active?.contractId, fare.id); assert.equal(active?.vehicleId, seated.id);
});

test('the physical companion waits for a passenger seat and can board and leave a large transport', () => {
  const world = emptyWorld(), state = emptyState(world), car = activeVehicle(state)!;
  Object.assign(car, { x: 0, z: 0 }); Object.assign(state.player, { x: 0, z: 0 });
  // This fixture relocates directly, bypassing integrateCar's pose capture.
  // A teleport is not a physical sweep through the companion.
  car.previous = { x: car.x, z: car.z, heading: car.heading };
  useModel(car, VEHICLE_CATALOG.find(model => model.seats === 1)!);
  spawnM03Actors(state); state.peds = state.peds.filter(actor => actor.role === 'worker');
  const worker = state.peds[0]; Object.assign(worker, { ...vehicleExitPositions(car, 2.8, 4)[0], mode: 'following' });
  state.campaign.workerRecruited = true; const notices: string[] = [];
  stepActors(state, FIXED_STEP, world, (_type, key) => { notices.push(key); });
  assert.equal(worker.mode, 'following'); assert.equal(worker.vehicleId, null);
  assert.ok(notices.includes('worker_needs_seat'));
  useModel(car, VEHICLE_CATALOG.find(model => model.visual.body === 'bus')!);
  Object.assign(worker, vehicleExitPositions(car, 2.8, 4)[0]);
  stepActors(state, FIXED_STEP, world, () => {});
  assert.equal(worker.mode, 'riding'); assert.equal(worker.vehicleId, car.id);
  Object.assign(state.player, { ...vehicleExitPositions(car)[0], vehicleId: null });
  assert.equal(companionExitVehicle(state, car, world), true);
  assert.equal(worker.mode, 'following'); assert.equal(worker.vehicleId, null);
  assert.equal(pointVehicleContact(worker, .6, car), null, 'the companion stands outside the full bus body');
});

test('seeded city traffic uses district-eligible models without spawning the reserve catalogue', () => {
  const seen = new Set<string>();
  for (const seed of [1, 42, 1998, 2026, 0x7fffffff, 0xffffffff]) {
    const state = createGame(WORLD, seed);
    assert.deepEqual(state.vehicles, createGame(WORLD, seed).vehicles, `seed ${seed}: deterministic placement`);
    assert.ok(state.vehicles.length <= vehiclePopulationLimit(WORLD));
    assert.equal(new Set(state.vehicles.map(car => car.id)).size, state.vehicles.length);
    const traffic = state.vehicles.filter(car => car.role === 'traffic');
    const parked = state.vehicles.filter(car => car.id.startsWith('city-parked-'));
    assert.ok(traffic.length >= 130 && traffic.length <= 161, `seed ${seed}: moving population`);
    assert.ok(parked.length >= 20 && parked.length <= 30, `seed ${seed}: parked rides`);
    for (const car of [...traffic, ...parked]) {
      const source = car.role === 'traffic' ? 'traffic' : 'parked';
      assert.ok(canSpawnVehicle(car.modelId, { source, district: districtAt(car.x, car.z)?.id }), `${car.id}/${car.modelId}: actual district eligibility`);
      seen.add(car.modelId);
      for (const box of WORLD.obstacles) assert.equal(vehicleObstacleContact(car, box), null, `${car.id}/${car.modelId}: full body starts clear`);
    }
  }
  assert.ok(seen.size >= 80, `${seen.size} different civilian models across seeded shifts`);
});

test('every reserved model can be explicitly placed without silently starting a pursuit', () => {
  const world = emptyWorld();
  assert.ok(reserved().length >= 20);
  for (const model of reserved()) {
    const state = emptyState(world), car = spawnReservedVehicle(state, world, requestFor(model));
    assert.ok(car, `${model.id}: eligible authored placement`);
    assert.equal(car.modelId, model.id); assert.equal(car.kind, model.kind); assert.equal(car.name, model.name);
    assert.equal(car.driver, null); assert.notEqual(car.role, 'traffic');
    assert.equal(state.wanted.phase, 'clear'); assert.equal(state.vehicles.length, 2);
  }
});

test('invalid, ineligible, blocked and over-budget reserved requests leave state unchanged', () => {
  const world = emptyWorld(), model = reserved().find(item => item.visual.body === 'tank')!;
  assert.ok(model); const valid = requestFor(model);
  const invalid: ReservedVehicleRequest[] = [
    { ...valid, modelId: 'missing-model' }, { ...valid, id: 'bad id' }, { ...valid, id: 'starter' },
    { ...valid, id: 'm02-freight' }, { ...valid, id: 'traffic-999' },
    { ...valid, context: { source: 'mission', tag: 'unknown-mission' } },
    { ...valid, context: { source: 'emergency', service: 'police', tier: 1 } },
    { ...valid, context: { source: 'traffic' } as unknown as ReservedVehicleRequest['context'] },
    { ...valid, position: { x: NaN, z: 20 } }, { ...valid, heading: Infinity },
    { ...valid, position: { x: world.bounds.maxX - .1, z: 20 }, heading: Math.PI / 4 },
    { ...valid, position: world.locations.starter },
  ];
  for (const request of invalid) {
    const state = emptyState(world), before = structuredClone(state);
    assert.equal(spawnReservedVehicle(state, world, request), undefined);
    assert.deepEqual(state, before, `atomic rejection: ${JSON.stringify(request)}`);
  }
  for (const obstruction of ['building', 'pedestrian', 'population'] as const) {
    const blockedWorld = emptyWorld(), state = emptyState(blockedWorld);
    if (obstruction === 'building') blockedWorld.obstacles.push({ id: 'middle-post', ...valid.position, width: .4, depth: .4, height: 1 });
    if (obstruction === 'pedestrian') Object.assign(state.player, { ...valid.position, vehicleId: null });
    if (obstruction === 'population') {
      const original = activeVehicle(state)!;
      while (state.vehicles.length < vehiclePopulationLimit(blockedWorld)) state.vehicles.push({ ...structuredClone(original), id: `budget-${state.vehicles.length}` });
    }
    const before = structuredClone(state);
    assert.equal(spawnReservedVehicle(state, blockedWorld, valid), undefined, obstruction);
    assert.deepEqual(state, before);
  }
});
