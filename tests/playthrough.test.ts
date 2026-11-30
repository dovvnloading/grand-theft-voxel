import test from 'node:test';
import assert from 'node:assert/strict';
import { activeVehicle, createGame, EMPTY_INPUT, FIXED_STEP, stepGame } from '../game/core/simulation';
import { restoreSave, serializeSave } from '../game/core/save';
import type { GameInput } from '../game/core/types';
import { WORLD } from '../game/world';

test('P00 is completable through driving, walking and interaction inputs without relocating actors', () => {
  const state = createGame(WORLD, 1998);
  const step = (input: Partial<GameInput> = {}) => stepGame(state, { ...EMPTY_INPUT, ...input }, FIXED_STEP, WORLD);
  const pressInteract = () => { step({ interact: true }); step(); };
  const clamp = (n: number) => Math.max(-1, Math.min(1, n));

  // A feedback driver follows a real street circuit. It uses only the public
  // simulation input contract; actor positions and mission flags are never set.
  function drive(points: [number, number][], limit: number) {
    for (const [index, [x, z]] of points.entries()) {
      let arrived = false;
      for (let tick = 0; tick < 3600; tick++) {
        const car = activeVehicle(state);
        assert.ok(car, 'the player must retain a driveable car');
        const dx = x - car.x, dz = z - car.z, distance = Math.hypot(dx, dz);
        const last = index === points.length - 1;
        if (distance < (last ? 6 : 12)) { arrived = true; break; }
        const desiredHeading = Math.atan2(dx, -dz);
        const turn = Math.atan2(Math.sin(desiredHeading - car.heading), Math.cos(desiredHeading - car.heading));
        const desiredSpeed = (last ? Math.min(limit, Math.max(6, distance)) : limit)
          * (Math.abs(turn) > 1 ? .5 : Math.abs(turn) > .5 ? .7 : 1);
        step({ throttle: car.speed < desiredSpeed ? 1 : 0, brake: car.speed > desiredSpeed + 1 ? .5 : 0, steer: clamp(turn * 2) });
      }
      assert.ok(arrived, `street waypoint ${x}, ${z} must be reachable`);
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

  drive([[-80, 45], [-45, 44]], 12);
  pressInteract();
  assert.equal(state.mission.stage, 'collect'); assert.equal(state.player.cash, 330);
  pressInteract();
  assert.equal(state.player.vehicleId, null);
  walk([[-80, 44], [-80, 0], [80, 0], [80, -47], [50, -47]]);
  pressInteract();
  assert.equal(state.player.vehicleId, 'crown'); assert.equal(state.mission.stage, 'escape');
  assert.ok(state.vehicles.some(car => car.role === 'police'), 'the route must face a real responding patrol');

  drive([[80, -47], [80, 0], [0, 0], [0, -80], [-80, -80], [-80, 0], [0, 0], [0, 80], [-80, 80], [-80, 44], [-45, 44]], 30);
  for (let tick = 0; tick < 2400 && state.wanted.phase !== 'clear'; tick++) step({ brake: 1 });
  assert.equal(state.wanted.phase, 'clear'); assert.equal(state.mission.stage, 'return');
  pressInteract();
  assert.equal(state.mission.stage, 'complete'); assert.equal(state.mission.evidence, true);
  assert.equal(state.mission.failures, 0); assert.equal(state.player.cash, 780);
  assert.ok(state.stats.pursuitsEscaped >= 1);
  assert.ok(state.stats.distance > 800, 'the route actually traverses the district');
  assert.ok(state.time < 180, 'a known route remains practical');
  assert.equal(state.events.filter(event => event.key === 'p00_pay').length, 1);
  assert.ok(activeVehicle(state)!.health > 0);

  const continued = restoreSave(serializeSave(state), WORLD);
  assert.equal(continued.mission.stage, 'complete'); assert.equal(continued.player.cash, 780);
  assert.equal(continued.mission.evidence, true);
  assert.deepEqual(continued.rewardLedger, ['delivery_pay', 'p00_pay']);
});
