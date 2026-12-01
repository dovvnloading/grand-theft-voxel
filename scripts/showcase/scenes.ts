import { DENNY_DESK, HARBOR_PHONE } from '../../game/content';
import { activeVehicle, createGame, EMPTY_INPUT, FIXED_STEP, stepGame } from '../../game/core/simulation';
import type { GameInput, GameState } from '../../game/core/types';
import { streetRoute } from '../../game/navigation';
import { WORLD } from '../../game/world';

/** Scenes replay ordinary inputs through the shipped simulation at 60 Hz. */
export interface ShowcaseScene {
  state: GameState;
  input(tick: number): Partial<GameInput>;
  title: string;
  description: string;
  /** Capture length in seconds. */
  duration: number;
  /** The same camera zoom available to the player. */
  zoom: number;
}

export type ShowcaseSceneName = 'night-drive' | 'street-life' | 'after-hours';
type Point = readonly [number, number];
const clamp = (value: number) => Math.max(-1, Math.min(1, value));

function step(state: GameState, input: Partial<GameInput> = {}): void {
  stepGame(state, { ...EMPTY_INPUT, ...input }, FIXED_STEP, WORLD);
}

/** Feedback steering from tests/playthrough.test.ts; no actor relocation. */
function steering(state: GameState, [x, z]: Point, limit: number, last: boolean): Partial<GameInput> {
  const car = activeVehicle(state);
  if (!car) throw new Error('The showcase route lost its player vehicle.');
  const distance = Math.hypot(x - car.x, z - car.z);
  const desiredHeading = Math.atan2(x - car.x, -(z - car.z));
  const turn = Math.atan2(Math.sin(desiredHeading - car.heading), Math.cos(desiredHeading - car.heading));
  const desiredSpeed = (last ? Math.min(limit, Math.max(6, distance)) : limit)
    * (Math.abs(turn) > 1 ? .5 : Math.abs(turn) > .5 ? .7 : 1);
  return {
    throttle: car.speed < desiredSpeed ? 1 : 0,
    brake: car.speed > desiredSpeed + 1 ? .5 : 0,
    steer: clamp(turn * 2),
  };
}

function routeDriver(state: GameState, points: readonly Point[], limit: number): () => Partial<GameInput> {
  let index = 0;
  return () => {
    const car = activeVehicle(state);
    if (!car) throw new Error('The showcase route lost its player vehicle.');
    while (index < points.length) {
      const [x, z] = points[index];
      const last = index === points.length - 1;
      if (Math.hypot(x - car.x, z - car.z) >= (last ? 6 : 12)) break;
      index++;
    }
    return index < points.length ? steering(state, points[index], limit, index === points.length - 1) : { brake: 1 };
  };
}

/** The tested opening playthrough, stopped immediately after taking the Crown. */
function reachTheWrongCar(): GameState {
  const state = createGame(WORLD, 1998);
  const interact = () => { step(state, { interact: true }); step(state); };
  const expect = (condition: boolean, message: string) => {
    if (!condition) throw new Error(`Showcase pre-roll: ${message}`);
  };

  function walkTo(x: number, z: number): void {
    for (let tick = 0; tick < 3600; tick++) {
      const dx = x - state.player.x, dz = z - state.player.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 1.5) return;
      step(state, { moveX: dx / distance, moveZ: dz / distance, sprint: true });
    }
    throw new Error(`Showcase pre-roll could not walk to ${x}, ${z}.`);
  }

  function board(id: string): void {
    const car = state.vehicles.find(vehicle => vehicle.id === id);
    if (!car) throw new Error(`Showcase pre-roll could not find ${id}.`);
    walkTo(car.x + 2, car.z);
    interact();
    expect(state.player.vehicleId === id, `could not enter ${id}`);
  }

  function drive(points: readonly Point[], limit: number): void {
    for (const [index, point] of points.entries()) {
      const last = index === points.length - 1;
      let arrived = false;
      for (let tick = 0; tick < 3600; tick++) {
        const car = activeVehicle(state)!;
        if (Math.hypot(point[0] - car.x, point[1] - car.z) < (last ? 6 : 12)) { arrived = true; break; }
        step(state, steering(state, point, limit, last));
      }
      expect(arrived, `could not drive to ${point.join(', ')}`);
    }
    for (let tick = 0; tick < 240 && activeVehicle(state)!.speed > .08; tick++) step(state, { brake: 1 });
  }

  interact();
  walkTo(HARBOR_PHONE.x, HARBOR_PHONE.z);
  interact();
  expect(state.mission.stage === 'delivery', 'the harbor call did not start');
  board('starter');
  drive([[-80, 45], [-45, 44]], 12);
  interact();
  expect(state.mission.stage === 'ticket', 'the first delivery did not finish');
  interact();
  walkTo(DENNY_DESK.x, DENNY_DESK.z);
  interact();
  expect(state.mission.stage === 'collect', 'Denny did not hand over the ticket');
  board('starter');
  for (let tick = 0; tick < 174; tick++) step(state, { throttle: -1 });
  for (let tick = 0; tick < 120 && activeVehicle(state)!.speed > .08; tick++) step(state, { brake: 1 });
  const route = streetRoute(activeVehicle(state)!, { x: 254, z: -580 });
  drive(route.slice(1).map(point => [point.x, point.z]), 17);
  interact();
  board('crown');
  expect(state.mission.stage === 'escape', 'taking the Crown did not start the pursuit');
  expect(state.vehicles.some(car => car.role === 'police'), 'the responding patrol is missing');
  return state;
}

export function createShowcaseScene(name: ShowcaseSceneName): ShowcaseScene {
  if (name === 'night-drive') {
    const state = createGame(WORLD, 1998);
    const drive = routeDriver(state, [[-80, 0], [0, 0], [0, -80]], 18);
    return {
      state, input: drive, duration: 10, zoom: .93,
      title: 'The long way home',
      description: 'The starting Aster accelerates up Breakwater’s freight road and turns through live traffic.',
    };
  }

  if (name === 'street-life') {
    const state = createGame(WORLD, 1998);
    let phase: 'exit' | 'approach' | 'call' | 'return' | 'drive' = 'exit';
    let callTick = 0;
    // Walk around the back of the parked car instead of through its bodywork.
    const approach: readonly Point[] = [[-82.5, 97], [-72, 97], [HARBOR_PHONE.x, HARBOR_PHONE.z]];
    let approachIndex = 0;
    return {
      state, duration: 9, zoom: .84,
      title: 'Answer the call',
      description: 'Mara leaves the Aster, walks to the ringing harbor payphone, answers Denny and gets back behind the wheel.',
      input(tick) {
        if (phase === 'exit') {
          if (tick < 24) return {};
          phase = 'approach';
          return { interact: true };
        }
        if (phase === 'approach') {
          while (approachIndex < approach.length) {
            const [x, z] = approach[approachIndex];
            const dx = x - state.player.x, dz = z - state.player.z;
            const distance = Math.hypot(dx, dz);
            if (distance >= 1.2) return { moveX: dx / distance, moveZ: dz / distance, sprint: true };
            approachIndex++;
          }
          phase = 'call'; callTick = tick;
          return { interact: true };
        }
        if (phase === 'call') {
          if (tick - callTick < 120) return {};
          phase = 'return';
        }
        if (phase === 'return') {
          const starter = state.vehicles.find(car => car.id === 'starter')!;
          const dx = starter.x + 2 - state.player.x, dz = starter.z - state.player.z;
          const distance = Math.hypot(dx, dz);
          if (distance >= 1.5) return { moveX: dx / distance, moveZ: dz / distance, sprint: false };
          phase = 'drive';
          return { interact: true };
        }
        return { throttle: 1 };
      },
    };
  }

  const state = reachTheWrongCar();
  // Let the naturally spawned responder approach before pulling away. This is
  // three seconds of ordinary idle simulation, not a relocated patrol or a cut.
  for (let tick = 0; tick < 180; tick++) step(state);
  const drive = routeDriver(state, [[280, -580], [280, -560], [320, -560], [320, -320]], 23);
  return {
    state, input: drive, duration: 9, zoom: 1.02,
    title: 'Lose the tail',
    description: 'The Crown Regent turns through Blackglass while a real patrol pursues it, then breaks contact at the next block.',
  };
}
