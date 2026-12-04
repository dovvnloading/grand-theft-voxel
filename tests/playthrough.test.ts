import test from 'node:test';
import assert from 'node:assert/strict';
import { activeVehicle, createGame, EMPTY_INPUT, FIXED_STEP, stepGame } from '../game/core/simulation';
import { restoreSave, serializeSave } from '../game/core/save';
import type { GameInput } from '../game/core/types';
import { clearFootSegment, FOOT_RADIUS } from '../game/core/foot-navigation';
import { crossesVehicle, vehicleExitPositions } from '../game/core/vehicle-footprint';
import { DENNY_DESK, HARBOR_PHONE } from '../game/content';
import { streetRoute } from '../game/navigation';
import { WORLD } from '../game/world';

test('P00 is completable through driving, walking and interaction inputs without relocating actors', () => {
  const state = createGame(WORLD, 1998);
  const step = (input: Partial<GameInput> = {}) => stepGame(state, { ...EMPTY_INPUT, ...input }, FIXED_STEP, WORLD);
  const pressInteract = () => { step({ interact: true }); step(); };
  const clamp = (n: number) => Math.max(-1, Math.min(1, n));

  // A feedback driver follows a real street circuit. It uses only the public
  // simulation input contract; actor positions and mission flags are never set.
  function drive(points: [number, number][], limit: number) {
    let from: [number, number] = [activeVehicle(state)!.x, activeVehicle(state)!.z];
    for (const [index, [x, z]] of points.entries()) {
      let arrived = false;
      // Follow the street segment itself (pure pursuit), not a diagonal to its
      // end: an early arrival radius must not cut the car across a kerb line.
      const sx = x - from[0], sz = z - from[1], length = Math.hypot(sx, sz) || 1;
      for (let tick = 0; tick < 3600; tick++) {
        const car = activeVehicle(state);
        assert.ok(car, 'the player must retain a driveable car');
        const dx = x - car.x, dz = z - car.z, distance = Math.hypot(dx, dz);
        const last = index === points.length - 1;
        if (distance < (last ? 6 : 12)) { arrived = true; break; }
        const along = Math.min(length, Math.max(0, ((car.x - from[0]) * sx + (car.z - from[1]) * sz) / length) + 10);
        const aim = along >= length ? [x, z] : [from[0] + sx / length * along, from[1] + sz / length * along];
        const desiredHeading = Math.atan2(aim[0] - car.x, -(aim[1] - car.z));
        const turn = Math.atan2(Math.sin(desiredHeading - car.heading), Math.cos(desiredHeading - car.heading));
        const desiredSpeed = (last ? Math.min(limit, Math.max(6, distance)) : limit)
          * (Math.abs(turn) > 1 ? .5 : Math.abs(turn) > .5 ? .7 : 1);
        step({ throttle: car.speed < desiredSpeed ? 1 : 0, brake: car.speed > desiredSpeed + 1 ? .5 : 0, steer: clamp(turn * 2) });
      }
      from = [x, z];
      assert.ok(arrived, `street waypoint ${x}, ${z} from ${JSON.stringify([activeVehicle(state)?.x,activeVehicle(state)?.z,state.mission.stage,state.wanted.phase])} must be reachable`);
    }
    for (let tick = 0; tick < 240 && activeVehicle(state)!.speed > .08; tick++) step({ brake: 1 });
  }

  function walk(points: [number, number][]) {
    for (const [x, z] of points) {
      let arrived = false;
      for (let tick = 0; tick < 3600; tick++) {
        const dx = x - state.player.x, dz = z - state.player.z, distance = Math.hypot(dx, dz);
        if (distance < 1.5) { arrived = true; break; }
        step({ moveX: dx / distance, moveZ: dz / distance, sprint: true });
      }
      assert.ok(arrived, `walking waypoint ${x}, ${z} must be reachable`);
    }
  }

  const walkTo = (p: { x: number; z: number }) => walk([[p.x, p.z]]);
  const board = (id: string) => {
    const car = state.vehicles.find(v => v.id === id)!;
    // Use a clear side door in the vehicle's own orientation. A world-space
    // x offset can land inside a car parked east–west, across its solid body.
    const door = vehicleExitPositions(car).slice(0, 2)
      .filter(p => clearFootSegment(state.player, p, WORLD)
        && state.vehicles.every(other => !crossesVehicle(state.player, p, other, FOOT_RADIUS)))
      .sort((a, b) => Math.hypot(a.x - state.player.x, a.z - state.player.z)
        - Math.hypot(b.x - state.player.x, b.z - state.player.z))[0];
    assert.ok(door, `${id} must have a physically clear side-door approach`);
    walkTo(door); pressInteract(); assert.equal(state.player.vehicleId, id);
  };
  assert.equal(state.mission.stage, 'offer'); pressInteract(); walkTo(HARBOR_PHONE);
  pressInteract(); assert.equal(state.mission.stage, 'delivery'); board('starter');
  drive([[-80, 45], [-45, 44]], 12); pressInteract();
  assert.equal(state.mission.stage, 'ticket'); assert.equal(state.player.cash, 330);
  pressInteract(); walkTo(DENNY_DESK); pressInteract(); assert.equal(state.mission.stage, 'collect');
  board('starter');
  const park = { x: 254, z: -580 };
  // Reverse out of the bay before turning onto the main road.
  for (let i = 0; i < 174; i++) step({ throttle: -1 });
  for (let i = 0; i < 120 && activeVehicle(state)!.speed > .08; i++) step({ brake: 1 });
  const route = streetRoute(activeVehicle(state)!, park);
  drive(route.slice(1).map(p => [p.x, p.z]), 17);
  pressInteract(); board('crown'); assert.equal(state.mission.stage, 'escape');
  assert.ok(state.vehicles.some(car => car.role === 'police'), 'the route must face a real responding patrol');

  drive([[280, -580], [280, -560], [320, -560], [320, -320], [240, -320], [240, 0], [-80, 0], [-80, 44], [-43, 44]], 23);
  for (let tick = 0; tick < 2400 && state.wanted.phase !== 'clear'; tick++) step({ brake: 1 });
  assert.equal(state.wanted.phase, 'clear'); assert.equal(state.mission.stage, 'return');
  pressInteract();
  assert.equal(state.mission.stage, 'debrief'); pressInteract();
  if (activeVehicle(state)) pressInteract(); // A damaged car can use the adjacent service bay.
  walkTo(DENNY_DESK); pressInteract();
  assert.equal(state.mission.stage, 'complete'); assert.equal(state.mission.evidence, true);
  assert.equal(state.mission.failures, 0); assert.equal(state.player.cash, 780);
  assert.ok(state.stats.pursuitsEscaped >= 1);
  assert.ok(state.stats.distance > 1800, 'the route actually traverses the district');
  assert.ok(state.time < 290, 'a known route remains practical');
  assert.equal(state.events.filter(event => event.key === 'p00_pay').length, 1);
  assert.equal(state.player.vehicleId, null);

  const continued = restoreSave(serializeSave(state), WORLD);
  assert.equal(continued.mission.stage, 'complete'); assert.equal(continued.player.cash, 780);
  assert.equal(continued.mission.evidence, true);
  assert.deepEqual(continued.rewardLedger, ['delivery_pay', 'p00_pay']);
});
