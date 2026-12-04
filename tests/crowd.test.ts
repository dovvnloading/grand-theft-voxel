import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createActor, walkTo } from '../game/core/actors';
import { sidewalkDetour } from '../game/core/sidewalk-detour';
import { CROWD_BODY_SECONDS, CROWD_LIMIT, CROWD_VISIBLE_LIMIT, createCrowd, damageCivilian, panicCrowd, stepCrowd, streetActivity } from '../game/core/crowd';
import { sweptVehiclePedestrianContact } from '../game/core/pedestrian-impact';
import { pointVehicleContact } from '../game/core/vehicle-footprint';
import { clearFootSegment } from '../game/core/foot-navigation';
import { createGame, FIXED_STEP, resetCheckpoint } from '../game/core/simulation';
import type { GameEvent, GameState, VehicleState, WorldDefinition } from '../game/core/types';
import { CITY_DISTRICTS, districtAt } from '../game/city-content';
import { vehicleSpec, VEHICLE_CATALOG } from '../game/vehicle-catalog';
import { createStreetLife, MAX_CIVILIAN_PARTS } from '../game/render/street-life';
import { CIVILIAN_CAST } from '../game/civilian-cast';
import { WORLD } from '../game/world';
import { NIGHT_JOBS, nightPoint } from '../game/night-work';

function openWorld(): WorldDefinition {
  return { bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
    roads: { vertical: [-80, 0, 80], horizontal: [-80, 0, 80], width: 14 }, obstacles: [],
    locations: { yard: { x: -25, z: 25 }, starter: { x: -20, z: 25 }, target: { x: 20, z: 25 },
      repair: { x: -30, z: 30 }, sideJob: { x: -20, z: 30 }, sideDrop: { x: -30, z: 25 } } };
}
function fixture(world = openWorld()) {
  const state = createGame(world, 42), ped = state.crowd[0];
  state.crowd = [ped]; state.vehicles = []; state.peds = [];
  Object.assign(state.player, { x: 0, z: 0, vehicleId: null });
  Object.assign(ped, { x: 0, z: 0, heading: 0, previous: { x: 0, z: 0, heading: 0 },
    route: { a: { x: 0, z: -20 }, b: { x: 0, z: 20 }, length: 40 }, progress: 20, mode: 'idle', idleTimer: 100 });
  const events: GameEvent[] = [];
  const emit = (type: GameEvent['type'], key: string, extra?: Partial<GameEvent>) => events.push({ id: events.length + 1, type, key, ...extra });
  return { state, ped, world, events, emit };
}
function carFixture(): VehicleState { return createGame(openWorld(), 42).vehicles[0]; }
function advance(state: GameState, seconds: number, world: WorldDefinition, emit: (type: GameEvent['type'], key: string, extra?: Partial<GameEvent>) => void) {
  for (let tick = 0; tick < Math.ceil(seconds / FIXED_STEP); tick++) stepCrowd(state, FIXED_STEP, world, emit);
}

test('crowds are reproducible, bounded and distributed on clear sidewalks in every district', () => {
  const first = createCrowd(WORLD, 123), second = createCrowd(WORLD, 123);
  assert.deepEqual(first, second); assert.notDeepEqual(first, createCrowd(WORLD, 124));
  assert.ok(first.length >= 2800 && first.length <= CROWD_LIMIT);
  assert.equal(new Set(first.map(ped => ped.role)).size, Object.keys(CIVILIAN_CAST).length);
  assert.equal(new Set(first.map(ped => ped.id)).size, first.length);
  for (const district of CITY_DISTRICTS) {
    const local = first.filter(ped => districtAt(ped.x, ped.z)?.id === district.id);
    assert.ok(local.length >= 180, district.id);
    assert.ok(new Set(local.map(ped => ped.role)).size >= 10, district.id);
  }
  const seen = new Set(first.flatMap(p => p.itinerary.legs));
  for (const leg of seen) assert.ok(clearFootSegment(leg.a, leg.b, WORLD, .65));
  for (const market of [{ x: -40, z: -200 }, { x: 520, z: -680 }]) {
    const stalls = first.filter(p => Math.abs(p.x - market.x) < 17 && Math.abs(p.z - market.z) < 24);
    assert.equal(stalls.filter(p => p.post?.activity === 'sell').length, 6);
    assert.equal(stalls.filter(p => p.post?.activity === 'browse' && p.post.circuit).length, 12);
    assert.ok(stalls.filter(p => p.moving).length >= 24, 'shoppers circulate on both aisles');
  }
  for (const ped of first) {
    assert.ok(clearFootSegment(ped.route.a, ped.route.b, WORLD, .65), ped.id);
    assert.ok(clearFootSegment(ped, ped, WORLD, .48), ped.id);
    assert.equal(ped.health, 100);
    assert.equal(ped.mode, ped.post ? 'idle' : 'walk');
  }
});

test('swept oriented footprints catch forward, reverse and lateral high-speed crossings', () => {
  const car = carFixture();
  for (const [heading, from, to, normal] of [
    [0, { x: 0, z: 6 }, { x: 0, z: -6 }, { x: 0, z: -1 }],
    [0, { x: 0, z: -6 }, { x: 0, z: 6 }, { x: 0, z: 1 }],
    [Math.PI / 2, { x: -6, z: 0 }, { x: 6, z: 0 }, { x: 1, z: 0 }],
  ] as const) {
    Object.assign(car, to, { heading, vx: (to.x - from.x) / FIXED_STEP, vz: (to.z - from.z) / FIXED_STEP,
      previous: { ...from, heading } });
    const hit = sweptVehiclePedestrianContact({ x: 0, z: 0 }, .5, car);
    assert.ok(hit); assert.ok(hit.time > 0 && hit.time < 1);
    assert.ok(hit.nx * normal.x + hit.nz * normal.z > .999);
    assert.ok(hit.closingSpeed > 700);
  }
});

test('a grazing corner is swept exactly and near misses outside the rounded footprint stay clear', () => {
  const car = carFixture(), halfWidth = vehicleSpec(car).width / 2;
  Object.assign(car, { x: 0, z: -6, heading: 0, vx: 0, vz: -30, previous: { x: 0, z: 6, heading: 0 } });
  const graze = sweptVehiclePedestrianContact({ x: halfWidth + .49999, z: 0 }, .5, car);
  assert.ok(graze, 'an almost-tangent rounded corner cannot fall between samples');
  assert.ok(graze.nx > .99); assert.ok(graze.closingSpeed > 0 && graze.closingSpeed < 10);
  assert.equal(sweptVehiclePedestrianContact({ x: halfWidth + .5001, z: 0 }, .5, car), null);
});

test('stationary and separating contacts have no injury speed; relative movement is respected', () => {
  const car = carFixture(), halfLength = vehicleSpec(car).length / 2;
  Object.assign(car, { x: 0, z: 0, heading: 0, vx: 0, vz: 0, previous: { x: 0, z: 0, heading: 0 } });
  const point = { x: 0, z: -halfLength - .3 };
  assert.equal(sweptVehiclePedestrianContact(point, .5, car)?.closingSpeed, 0);
  const walking = sweptVehiclePedestrianContact(point, .5, car, { x: 0, z: 8 });
  assert.ok(walking && walking.closingSpeed === 8);
  assert.equal(walking.vehicleClosingSpeed, 0, 'running into parked body is not vehicle-inflicted damage');
  car.vz = 12;
  assert.equal(sweptVehiclePedestrianContact(point, .5, car)?.closingSpeed, 0, 'moving away must not damage');
  assert.equal(sweptVehiclePedestrianContact(point, .5, car)?.vehicleClosingSpeed, -12);
  car.vz = -12;
  assert.equal(sweptVehiclePedestrianContact(point, .5, car, { x: 0, z: -12 })?.closingSpeed, 0, 'matching velocity is harmless');
});

test('rotating long vehicles use their actual body dimensions rather than a circular approximation', () => {
  const car = carFixture(), long = [...VEHICLE_CATALOG].sort((a, b) => b.spec.length - a.spec.length)[0];
  Object.assign(car, { modelId: long.id, kind: long.kind, x: 0, z: 0, heading: Math.PI / 2, vx: 0, vz: 0,
    previous: { x: 0, z: 0, heading: 0 } });
  const hit = sweptVehiclePedestrianContact({ x: long.spec.length / 2 - .25, z: 0 }, .5, car);
  assert.ok(hit); assert.ok(hit.time > 0 && hit.time < 1); assert.ok(hit.closingSpeed > 0);
  assert.equal(sweptVehiclePedestrianContact({ x: long.spec.length / 2 + 1, z: 0 }, .5, car), null);
});

test('vehicle impacts deal one closing-speed hit and persist a fatal body with attribution', () => {
  const { state, ped, world, events, emit } = fixture(), car = carFixture();
  Object.assign(car, { x: 0, z: -4, heading: 0, vx: 0, vz: -28, speed: 28,
    previous: { x: 0, z: 4, heading: 0 } }); state.vehicles = [car];
  stepCrowd(state, FIXED_STEP, world, emit);
  assert.equal(ped.health, 0); assert.equal(ped.mode, 'dead'); assert.ok(ped.vz < 0);
  assert.equal(events.length, 1); assert.equal(events[0].impact?.source, 'vehicle');
  assert.equal(events[0].impact?.fatal, true); assert.equal(events[0].impact?.instigatorId, car.id);
  car.previous = { x: car.x, z: car.z, heading: car.heading }; car.vz = 0; car.speed = 0;
  advance(state, 3, world, emit);
  assert.equal(events.length, 1); assert.equal(ped.health, 0); assert.equal(ped.mode, 'dead'); assert.ok(ped.bodyTimer > 2.9);
});

test('parking-speed nudges separate pedestrians without damage or blood events', () => {
  const { state, ped, world, events, emit } = fixture(), car = carFixture();
  const z = vehicleSpec(car).length / 2 + .2;
  Object.assign(car, { x: 0, z, heading: 0, vx: 0, vz: -2, speed: 2,
    previous: { x: 0, z: z + 2 * FIXED_STEP, heading: 0 } });
  state.vehicles = [car]; stepCrowd(state, FIXED_STEP, world, emit);
  assert.equal(ped.health, 100); assert.equal(events.length, 0); assert.ok(ped.z < -.25);
  assert.equal(ped.mode, 'panic');
});

test('offscreen walkers avoid parked vehicles exactly like visible walkers', () => {
  const { state, ped, world, emit } = fixture(), car = carFixture();
  Object.assign(ped, { x: 0, z: 10, progress: 10, walkSpeed: 1, direction: 1, mode: 'walk', idleTimer: 0,
    route: { a: { x: 0, z: 0 }, b: { x: 0, z: 50 }, length: 50 }, previous: { x: 0, z: 10, heading: Math.PI } });
  Object.assign(car, { x: 0, z: 14, heading: 0, previous: { x: 0, z: 14, heading: 0 }, vx: 0, vz: 0, speed: 0, driver: null });
  state.player.x = 400; state.player.z = 400; state.vehicles = [car];
  const visible = structuredClone(state);
  for (let tick = 0; tick < 180; tick++) {
    stepCrowd(state, FIXED_STEP, world, emit);
    stepCrowd(visible, FIXED_STEP, world, emit, { minX: -10, maxX: 10, minZ: 0, maxZ: 50 });
  }
  assert.deepEqual(state.crowd, visible.crowd);
  assert.equal(pointVehicleContact(ped, .48, car), null);
});

test('nonfatal hits interrupt locomotion, recover into panic and respect firearm cadence', () => {
  const { state, ped, world, events, emit } = fixture();
  assert.equal(damageCivilian(state, ped, 18, 'firearm', 1, 0, .45, emit), true);
  assert.equal(ped.mode, 'downed'); assert.equal(ped.health, 82);
  assert.equal(damageCivilian(state, ped, 18, 'firearm', 1, 0, .45, emit), false);
  advance(state, .1, world, emit);
  assert.equal(damageCivilian(state, ped, 18, 'firearm', 1, 0, .45, emit), true);
  assert.equal(ped.health, 64); assert.equal(events.length, 2);
  advance(state, 1.1, world, emit);
  assert.equal(ped.mode, 'panic'); assert.ok(ped.x > 0); assert.equal(ped.health, 64);
  assert.equal(damageCivilian(state, ped, NaN, 'firearm', 1, 0, .5, emit), false);
});

test('civilian panic flees visible danger, respects cover and returns physically to the route', () => {
  const world = openWorld(); world.obstacles = [{ id: 'wall', x: 2, z: 0, width: 1, depth: 30, height: 3 }];
  const { state, ped, emit } = fixture(world);
  state.player.z = -30; // The route is clear during the return from cover.
  panicCrowd(state, { x: -3, z: 0 }, 20);
  assert.equal(ped.mode, 'panic');
  advance(state, 2, world, emit);
  assert.ok(ped.x < 1.03, 'panic does not run through the wall');
  assert.ok(Math.hypot(ped.x + 3, ped.z) > 3.5, 'panic makes actual progress away from danger');
  assert.ok(clearFootSegment(ped, ped, world, .48));
  advance(state, 5, world, emit);
  assert.notEqual(ped.mode, 'panic'); assert.ok(Math.abs(ped.x) < .15, 'return uses continuous movement back to the clear sidewalk');
});

test('a displaced walker takes a clear path around cover and physically rejoins the original leg', () => {
  const world = openWorld();
  world.obstacles.push({ id: 'kiosk', x: 3.5, z: 0, width: 3, depth: 5, height: 3 });
  const { ped, state, emit } = fixture(world);
  Object.assign(ped, { x: 7, z: 0, mode: 'panic', panicTimer: 0, walkSpeed: 1.4, idleTimer: 0 });
  state.player.z = -45;
  assert.equal(clearFootSegment(ped, { x: 0, z: 0 }, world, .48), false);
  const original = ped.route;
  let detour = 0;
  for (let tick = 0; tick < 720; tick++) {
    const previous = { x: ped.x, z: ped.z };
    stepCrowd(state, FIXED_STEP, world, emit);
    assert.ok(clearFootSegment(previous, ped, world, .48));
    assert.ok(Math.hypot(ped.x - previous.x, ped.z - previous.z) <= ped.walkSpeed * FIXED_STEP + .001);
    if (Math.abs(ped.x - 3.5) < 1) detour = Math.max(detour, Math.abs(ped.z));
  }
  assert.equal(ped.route, original);
  assert.ok(detour >= 2.98 && Math.abs(ped.x) < .02 && ped.z > 2);
});

test('the ferry serves passengers in order and the queue advances into vacated places', () => {
  const state = createGame(WORLD), lead = state.crowd.find(p => p.id === 'civilian-227')!;
  const circuit = lead.post!.circuit!;
  const job = NIGHT_JOBS.find(row => row.id === 'last-boat')!;
  const shutter = nightPoint(job, job.props.find(prop => prop.id === 'shutter')!);
  assert.ok(circuit.every(mark => Math.hypot(mark.x - shutter.x, mark.z - shutter.z) > 7), 'the ticket line clears the rescue');
  state.crowd = state.crowd.filter(p => p.post?.circuit === circuit);
  state.vehicles = [];
  Object.assign(state.player, { x: lead.x + 6, z: lead.z + 2, vehicleId: null });
  const served: string[] = [];
  for (let tick = 0; tick < 60 * 34; tick++) {
    const atWindow = state.crowd.filter(p => streetActivity(p) === 'pay');
    assert.ok(atWindow.length <= 1);
    if (atWindow[0] && !served.includes(atWindow[0].id)) served.push(atWindow[0].id);
    stepCrowd(state, FIXED_STEP, WORLD, () => {});
    for (const p of state.crowd) assert.ok(Math.hypot(p.x - p.previous.x, p.z - p.previous.z) <= p.walkSpeed * FIXED_STEP + .001);
  }
  assert.deepEqual(served.slice(0, 3), state.crowd.slice(0, 3).map(p => p.id));
});

test('each market shopper pauses at two different counters while the six sellers hold their positions', () => {
  for (const [x, z] of [[-40, -200], [520, -680]]) {
    const state = createGame(WORLD);
    state.crowd = state.crowd.filter(p => p.post && Math.abs(p.x - x) < 17 && Math.abs(p.z - z) < 24);
    state.vehicles = [];
    Object.assign(state.player, { x, z: z - 26, vehicleId: null });
    const shoppers = state.crowd.filter(p => p.post?.circuit), visited = new Set<string>();
    assert.equal(shoppers.length, 12);
    for (let tick = 0; tick < 60 * 59; tick++) {
      stepCrowd(state, FIXED_STEP, WORLD, () => {});
      for (const p of shoppers) {
        if (streetActivity(p) === 'browse' && Math.abs(p.z - p.post!.z) > 15) visited.add(p.id);
      }
    }
    assert.equal(visited.size, shoppers.length);
    assert.equal(state.crowd.filter(p => streetActivity(p) === 'sell').length, 6);
  }
});

test('fatal vehicle knockback cannot carry a body through an obstacle or world edge', () => {
  const world = openWorld(); world.obstacles = [{ id: 'wall', x: 2, z: 0, width: 1, depth: 30, height: 3 }];
  const { state, ped, emit } = fixture(world);
  damageCivilian(state, ped, 100, 'vehicle', 1, 0, 1, emit);
  advance(state, 2, world, emit);
  assert.equal(ped.mode, 'dead'); assert.ok(ped.x > 0 && ped.x < 1.03);
  assert.ok(clearFootSegment(ped, ped, world, .48));
  const edge = fixture(); edge.ped.x = edge.world.bounds.maxX - .6;
  damageCivilian(edge.state, edge.ped, 100, 'vehicle', 1, 0, 1, edge.emit);
  advance(edge.state, 2, edge.world, edge.emit);
  assert.ok(edge.ped.x <= edge.world.bounds.maxX - .48);
  assert.equal(edge.ped.mode, 'dead');
});

test('bodies remain in view indefinitely and are recycled only after time and distance gates', () => {
  const { state, ped, world, emit } = fixture();
  damageCivilian(state, ped, 100, 'firearm', 0, -1, .5, emit);
  ped.vx = 0; ped.vz = 0; ped.bodyTimer = CROWD_BODY_SECONDS + 1;
  state.player.x = 500; state.player.z = 500;
  const view = { minX: -30, maxX: 30, minZ: -30, maxZ: 30 };
  stepCrowd(state, FIXED_STEP, world, emit, view);
  assert.equal(ped.mode, 'dead'); assert.equal(ped.generation, 0);
  stepCrowd(state, FIXED_STEP, world, emit, { minX: 450, maxX: 550, minZ: 450, maxZ: 550 });
  assert.equal(ped.mode, 'walk'); assert.equal(ped.health, 100); assert.equal(ped.generation, 1);
});

test('checkpoint recovery resets ephemeral injuries without changing population or mission actor saves', () => {
  const state = createGame(WORLD, 42), expected = createCrowd(WORLD, 42);
  damageCivilian(state, state.crowd[0], 100, 'vehicle', 1, 0, 1, () => {});
  resetCheckpoint(state, WORLD);
  assert.deepEqual(state.crowd, expected);
  assert.equal(state.checkpoint.peds, undefined);
  assert.equal('crowd' in state.checkpoint, false);
});

test('a walker passes the player on foot and rejoins the same pavement', () => {
  const { state, ped, world, emit } = fixture();
  Object.assign(ped, { z: -3, progress: 17, direction: 1, walkSpeed: 1.2, mode: 'walk', idleTimer: 0 });
  let closest = Infinity;
  for (let tick = 0; tick < 540; tick++) {
    stepCrowd(state, FIXED_STEP, world, emit);
    closest = Math.min(closest, Math.hypot(ped.x, ped.z));
  }
  assert.ok(closest > 1.1 && ped.z > 2 && Math.abs(ped.x) < .05);
});

test('a seated resident leaves the bench during panic and returns to the same seat', () => {
  const { state, ped, world, emit } = fixture();
  Object.assign(ped, { post: { x: 0, z: 0, heading: Math.PI, activity: 'sit' }, seated: 1, idleTimer: 0 });
  state.player.x = 50;
  panicCrowd(state, { x: 0, z: -3 }, 8);
  advance(state, ped.alarm!.startle + 1, world, emit);
  assert.equal(ped.seated, 0); assert.equal(ped.mode, 'panic'); assert.ok(ped.z > 3);
  advance(state, 40, world, emit);
  assert.equal(ped.mode, 'idle'); assert.equal(ped.seated, 1); assert.equal(ped.heading, Math.PI);
  assert.ok(Math.hypot(ped.x, ped.z) < .02);
});

test('a fright on a busy pavement sends residents along the kerb', () => {
  const { state, ped, world, emit } = fixture();
  Object.assign(ped, { x: 40, z: 11 });
  panicCrowd(state, { x: 40, z: 16 }, 20);
  for (let tick = 0; tick < 180; tick++) {
    stepCrowd(state, FIXED_STEP, world, emit);
    assert.ok(ped.z >= world.roads.width / 2 + .65);
  }
  assert.ok(Math.abs(ped.x - 40) > 2, 'the resident continues to flee along the clear pavement');
});

test('opposing walkers make space on a shared frontage without stopping permanently', () => {
  const { state, ped, world, emit } = fixture();
  state.player.x = 10;
  Object.assign(ped, { z: -4, direction: 1, heading: Math.PI, walkSpeed: 1.3, mode: 'walk', idleTimer: 0 });
  const opposite = { ...structuredClone(ped), id: 'other-walker', z: 4, direction: -1 as const, heading: 0 };
  state.crowd.push(opposite);
  let closest = Infinity;
  for (let tick = 0; tick < 650; tick++) {
    stepCrowd(state, FIXED_STEP, world, emit);
    closest = Math.min(closest, Math.hypot(opposite.x - ped.x, opposite.z - ped.z));
  }
  assert.ok(closest > .85, String(closest));
  assert.ok(ped.z > 3 && opposite.z < -3);
});

test('two streams pass a standing resident and each other without queueing on the same point', () => {
  const {state,ped,world,emit}=fixture();
  Object.assign(state.player,{x:35,z:35});
  const route={a:{x:18,z:-45},b:{x:18,z:45},length:90};
  const standing={...structuredClone(ped),id:'reader',x:18,z:23,post:{x:18,z:23,heading:0,activity:'browse' as const}};
  const walkers=Array.from({length:8},(_,i)=>{
    const direction=i<4 ? 1 as const : -1 as const;
    const z=23-direction*(2.8+(i%4)*1.55);
    return {...structuredClone(ped),id:'lane-'+i,x:18,z,route,itinerary:{legs:[route],closed:false,slots:8},
      heading:direction===1 ? Math.PI : 0,direction,mode:'walk' as const,idleTimer:0,
      walkSpeed:1.25+.05*(i%4),routineAfter:1000};
  });
  state.crowd=[standing,...walkers];
  let closest=Infinity;
  for(let frame=0;frame<60*22;frame++) {
    stepCrowd(state,FIXED_STEP,world,emit);
    for (let i=1;i<state.crowd.length;i++) {
      const a=state.crowd[i];
      assert.ok(Math.hypot(a.x-a.previous.x,a.z-a.previous.z)<.075,'continuous local steps');
      for (let j=0;j<i;j++) closest=Math.min(closest,Math.hypot(a.x-state.crowd[j].x,a.z-state.crowd[j].z));
    }
  }
  assert.ok(closest>.88,'minimum center separation '+closest);
  assert.ok(walkers.every((p,i)=>(p.z-23)*(i<4?1:-1)>4),'all eight must clear the reader: '+walkers.map(p=>p.z.toFixed(1)));
  console.log('Bidirectional crowd: eight passed, closest spacing '+closest.toFixed(2)+' m');
});

test('walkers abandon a blocked dead end instead of collecting behind a parked vehicle', () => {
  const {state,ped,world,emit}=fixture(), car=carFixture();
  const route={a:{x:20,z:10},b:{x:20,z:30},length:20};
  Object.assign(ped,{x:20,z:24,route,itinerary:{legs:[route],closed:false,slots:1},direction:1,
    mode:'walk',walkSpeed:1.3,idleTimer:0,routineAfter:1000});
  Object.assign(car,{x:20,z:30,heading:0,previous:{x:20,z:30,heading:0},speed:0,vx:0,vz:0,driver:null});
  state.vehicles=[car];state.player.x=45;
  for(let i=0;i<60*12;i++) {
    stepCrowd(state,FIXED_STEP,world,emit);
    assert.equal(pointVehicleContact(ped,.48,car),null);
  }
  assert.ok(ped.z<23 && ped.direction===-1,'took the open way out: '+ped.z);
});

test('an overlapping group separates gradually when its block becomes active', () => {
  const {state,ped,world,emit}=fixture();
  Object.assign(state.player,{x:35,z:25});
  state.crowd=Array.from({length:8},(_,i)=>({...structuredClone(ped),id:'arriving-'+i,
    x:20,z:25,phase:i*.73,routineAfter:1000,idleTimer:100}));
  for(let tick=0;tick<300;tick++) {
    stepCrowd(state,FIXED_STEP,world,emit);
    for(const p of state.crowd) assert.ok(Math.hypot(p.x-p.previous.x,p.z-p.previous.z)<=2.4*FIXED_STEP+.0001);
  }
  for(const a of state.crowd) for(const b of state.crowd) if(a!==b)
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.90,'room to stand');
});

test('the local bypass threads staggered obstacles and rejects an impassable barrier', () => {
  const world=openWorld(), start={x:24,z:17}, goal={x:24,z:31};
  world.obstacles.push({id:'left-stall',x:21.9,z:21,width:5.6,depth:2,height:2},
    {id:'right-stall',x:26.2,z:27,width:5.7,depth:2,height:2});
  const clear=(a:typeof start,b:typeof goal)=>clearFootSegment(a,b,world,.48);
  assert.equal(clear(start,goal),false);
  const path=sidewalkDetour(start,goal,clear);
  assert.ok(path && path.length>1);
  assert.deepEqual(path.at(-1),goal);
  for (let i=0;i<path.length;i++) assert.ok(clear(i ? path[i-1] : start,path[i]));
  const sealed={...world,obstacles:[...world.obstacles,{id:'fence',x:24,z:25,width:22,depth:1,height:2}]};
  assert.equal(sidewalkDetour(start,goal,(a,b)=>clearFootSegment(a,b,sealed,.48)),undefined);
});

test('a mission actor passes an occupied sidewalk on the way to its waypoint', () => {
  const {state,ped,world,emit}=fixture();
  Object.assign(state.player,{x:45,z:32});
  Object.assign(ped,{x:21,z:23,post:{x:21,z:23,heading:0,activity:'browse'}});
  const actor=createActor('passing-worker','worker',{x:21,z:18},Math.PI);
  state.peds=[actor];
  let closest=Infinity;
  for(let i=0;i<600;i++){
    stepCrowd(state,FIXED_STEP,world,emit);
    actor.previous={x:actor.x,z:actor.z,heading:actor.heading};
    walkTo(actor,{x:21,z:29},1.5,FIXED_STEP,state,world);
    closest=Math.min(closest,Math.hypot(actor.x-ped.x,actor.z-ped.z));
  }
  assert.ok(closest>.93 && actor.z>28.5,'clearance '+closest+' endpoint '+actor.z);
});

test('a passenger escapes an occupied arrival and physically reaches the car door', () => {
  const {state,ped,world,emit}=fixture(), car=carFixture();
  // The two stationary residents reproduce Kit's crowded M07 arrival, translated
  // into the small world so this regression survives future city layout changes.
  const standing=[{x:19.37577121621575,z:21.02},{x:20.4482486220313,z:19.65}];
  state.crowd=standing.map((p,i)=>Object.assign(structuredClone(ped),p,{
    id:'door-resident-'+i,previous:{...p,heading:0},moving:false,routineAfter:1000,
    post:{...p,heading:0,activity:'browse' as const},idleTimer:100,
  }));
  Object.assign(car,{x:20.7936482170725,z:25.5,heading:Math.PI/2,vx:0,vz:0,speed:0});
  car.previous={x:car.x,z:car.z,heading:car.heading};
  state.vehicles=[car];
  Object.assign(state.player,{x:car.x,z:car.z,vehicleId:car.id});
  const actor=createActor('boarding-passenger','incident-local',{x:20,z:20},0);
  actor.mode='following'; state.peds=[actor];
  const door={x:car.x,z:car.z-vehicleSpec(car).width/2-.88}, speed=4.2;
  for(let tick=0;tick<480;tick++) {
    stepCrowd(state,FIXED_STEP,world,emit);
    const from={x:actor.x,z:actor.z};
    const gaps=state.crowd.map(p=>Math.hypot(actor.x-p.x,actor.z-p.z));
    actor.previous={...from,heading:actor.heading};
    walkTo(actor,door,speed,FIXED_STEP,state,world,.45);
    const dx=actor.x-from.x,dz=actor.z-from.z;
    assert.ok(Math.hypot(dx,dz)<=speed*FIXED_STEP+1e-6,'escape keeps ordinary walking speed');
    assert.ok(clearFootSegment(from,actor,world),'escape stays in walkable space');
    assert.equal(pointVehicleContact(actor,.6,car),null,'passenger cannot clip through the car');
    state.crowd.forEach((p,i)=>assert.ok(Math.hypot(actor.x-p.x,actor.z-p.z)>=Math.min(.98,gaps[i])-1e-5,
      'escape cannot deepen an existing body overlap or push through a resident'));
  }
  assert.ok(Math.hypot(actor.x-door.x,actor.z-door.z)<.5,'passenger physically reaches the door');
  assert.deepEqual(state.crowd.map(({x,z})=>({x,z})),standing,'residents retain their occupied marks');
});

test('the cast fits the batch in all body shapes and resumes the clear sidewalk around a corner', () => {
  const state = createGame(WORLD), scene = new THREE.Scene(), view = createStreetLife(scene);
  const mesh = scene.getObjectByName('vesper-sidewalk-crowd') as THREE.InstancedMesh;
  const resident = state.crowd.find(p => p.itinerary.closed)!;
  const first = resident.route;
  Object.assign(resident, first.b, { progress: first.length, direction: 1 });
  state.vehicles = []; state.crowd = [resident];
  stepCrowd(state, FIXED_STEP, WORLD, () => {});
  assert.notEqual(resident.route, first); assert.deepEqual(resident.route.a, first.b);
  for (const role of Object.keys(CIVILIAN_CAST) as (keyof typeof CIVILIAN_CAST)[]) {
    resident.role = role; resident.haircut = 2; resident.features = 4;
    view.update(state, FIXED_STEP, resident, WORLD.bounds);
    assert.ok(mesh.count <= MAX_CIVILIAN_PARTS && mesh.count >= 18, role);
  }
  view.dispose();
});

test('rain cover and encounter poses use the same limb rig and stay inside the instance budget', () => {
  const { state, ped } = fixture(), scene = new THREE.Scene(), view = createStreetLife(scene);
  const mesh = scene.getObjectByName('vesper-sidewalk-crowd') as THREE.InstancedMesh;
  Object.assign(ped, { role: 'shopper', features: 1, post: undefined, mode: 'walk' });
  const draw = (rain: number) => {
    view.update(state, FIXED_STEP, ped, { minX: -10, maxX: 10, minZ: -10, maxZ: 10 }, 1, rain);
    assert.ok(mesh.count <= MAX_CIVILIAN_PARTS);
    return mesh.count;
  };
  const dry = draw(0);
  assert.ok(draw(.62) > dry);
  ped.mode = 'panic'; assert.equal(draw(.62), dry);
  ped.mode = 'idle'; ped.engaged = true;
  ped.encounter = { pose: 'surrender', touches: 0, touching: false, until: 20, covered: true, aim: 1,
    nextHit: 0, fighting: false, shots: 0, said: new Set() };
  const surrender = draw(.62);
  assert.ok(surrender < dry, 'an open hand releases the shopping bag');
  ped.encounter.pose = 'draw'; assert.equal(draw(.62), surrender + 1);
  view.dispose();
});

test('street-life rendering is read-only, uses bounded instancing and keeps fallen bodies prone', () => {
  const { state, ped } = fixture(), scene = new THREE.Scene(), view = createStreetLife(scene);
  state.crowd = Array.from({ length: CROWD_VISIBLE_LIMIT + 20 }, (_, index) => ({ ...structuredClone(ped), id: `render-${index}`, x: index * .01 }));
  const before = structuredClone(state.crowd);
  view.update(state, .016, { x: 0, z: 0 }, { minX: -50, maxX: 50, minZ: -50, maxZ: 50 }, .5);
  assert.deepEqual(state.crowd, before);
  const mesh = scene.getObjectByName('vesper-sidewalk-crowd') as THREE.InstancedMesh;
  let instanceBuffersReleased = false;
  mesh.addEventListener('dispose', () => { instanceBuffersReleased = true; });
  const batchParts = mesh.count;
  assert.equal(view.population, state.crowd.length);
  assert.ok(batchParts <= CROWD_VISIBLE_LIMIT * MAX_CIVILIAN_PARTS);
  state.crowd = [ped]; view.update(state, .016, ped, { minX: -50, maxX: 50, minZ: -50, maxZ: 50 });
  assert.ok(mesh.count >= 18);
  assert.equal(batchParts, CROWD_VISIBLE_LIMIT * mesh.count);
  state.crowd = [ped]; ped.mode = 'dead'; ped.health = 0; ped.downTime = 1;
  view.update(state, .016, ped, { minX: -50, maxX: 50, minZ: -50, maxZ: 50 });
  const matrix = new THREE.Matrix4(); mesh.getMatrixAt(0, matrix);
  const position = new THREE.Vector3().setFromMatrixPosition(matrix);
  assert.ok(position.y < .6, 'torso stays on the street');
  assert.ok(matrix.elements.every(Number.isFinite));
  view.dispose(); assert.equal(scene.children.length, 0); assert.equal(instanceBuffersReleased, true);
});
