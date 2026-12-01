import assert from 'node:assert/strict';
import { DENNY_DESK, HARBOR_PHONE } from '../../game/content';
import { activeVehicle, createGame, EMPTY_INPUT, FIXED_STEP, interact, stepGame } from '../../game/core/simulation';
import type { GameState, Vec2 } from '../../game/core/types';
import { WORLD } from '../../game/world';

/** Transition fixtures use real interactions. The input-only playthrough separately drives the whole route. */
export function beside(s: GameState, p: Vec2) {
  const car = activeVehicle(s); if (car) car.driver = null;
  Object.assign(s.player, p, { vehicleId: null });
}
export function board(s: GameState, id: string) {
  const car = s.vehicles.find(v => v.id === id)!;
  beside(s, { x: car.x + 2.7, z: car.z });
  interact(s, WORLD); assert.equal(s.player.vehicleId, id);
}
export function acceptedOpening() {
  const s = createGame(WORLD);
  beside(s, HARBOR_PHONE); interact(s, WORLD); assert.equal(s.mission.stage, 'delivery');
  board(s, 'starter'); return s;
}
export function placeCar(s: GameState, point: Vec2) {
  Object.assign(activeVehicle(s)!, point, { speed: 0, vx: 0, vz: 0 }); Object.assign(s.player, point);
}
export function collectTicket(s: GameState) {
  placeCar(s, WORLD.locations.yard); interact(s, WORLD); assert.equal(s.mission.stage, 'ticket');
  beside(s, DENNY_DESK); interact(s, WORLD); assert.equal(s.mission.stage, 'collect');
}
export function takeTarget() {
  const s = acceptedOpening(); collectTicket(s); board(s, 'crown'); return s;
}
export function openBag(s: GameState) {
  interact(s, WORLD); assert.equal(s.mission.stage, 'debrief');
  beside(s, DENNY_DESK); interact(s, WORLD); assert.equal(s.mission.stage, 'complete');
}
export function afterP00() {
  const s = takeTarget();
  for (let i = 0; i < 6; i++) stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD);
  s.vehicles = s.vehicles.filter(v => v.role !== 'police');
  for (let i = 0; i < 25 / FIXED_STEP; i++) stepGame(s, EMPTY_INPUT, FIXED_STEP, WORLD);
  // The delivered Aster already occupies the bay centre. Park the Crown in a
  // clear part of the bay (still inside its 10 m radius) rather than on top of it.
  assert.equal(s.mission.stage, 'return'); placeCar(s, { x: WORLD.locations.yard.x, z: WORLD.locations.yard.z - 6 }); openBag(s);
  return s;
}
export function takeDispatch(s: GameState) {
  beside(s, DENNY_DESK); interact(s, WORLD); assert.equal(s.sideJob.active, true);
}
