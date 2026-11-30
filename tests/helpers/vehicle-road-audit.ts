import assert from 'node:assert/strict';
import { WORLD } from '../../game/world';
import { VEHICLE_CATALOG, type VehicleDefinition } from '../../game/vehicle-catalog';
import { activeVehicle, createGame, EMPTY_INPUT, FIXED_STEP, interact, stepGame } from '../../game/core/simulation';
import { pointVehicleContact, vehicleObstacleContact } from '../../game/core/vehicle-footprint';
import type { GameInput, GameState, VehicleState, WorldDefinition } from '../../game/core/types';

/** Behavioral road tests shared by node:test and the fleet QA report. */
export interface RoadAuditResult {
  modelId: string; forwardDistanceM: number; forwardSpeedMps: number;
  stoppingDistanceM: number; stoppingSeconds: number; reverseSpeedMps: number; exitHeadings: number;
  coastingSpeedMps: number; handbrakeSpeedMps: number; normalTurnSlipMps: number; handbrakeTurnSlipMps: number;
}
const round = (value: number) => Math.round(value * 1000) / 1000;
export function roadWorld(): WorldDefinition {
  return { ...WORLD, bounds: { minX: -2000, maxX: 2000, minZ: -2000, maxZ: 2000 },
    roads: { vertical: [], horizontal: [], width: 14 }, obstacles: [],
    locations: { ...WORLD.locations, starter: { x: 0, z: 0 }, yard: { x: 700, z: 700 }, target: { x: 800, z: 800 }, repair: { x: 900, z: 900 } } };
}
export function roadState(model: VehicleDefinition, world = roadWorld()): { state: GameState; car: VehicleState; world: WorldDefinition } {
  const state = createGame(world), car = activeVehicle(state)!;
  Object.assign(car, { id: 'qa-vehicle', kind: model.kind, modelId: model.id, name: model.name, color: model.spec.color });
  state.vehicles = [car]; state.player.vehicleId = car.id; state.city.freeRoam = true;
  return { state, car, world };
}
function finiteVehicle(car: VehicleState, model: VehicleDefinition): void {
  for (const key of ['x', 'z', 'vx', 'vz', 'heading', 'speed', 'health', 'wheelSpin', 'steering'] as const)
    assert.ok(Number.isFinite(car[key]), `${model.id}: finite ${key}`);
  assert.ok(Math.abs(car.speed - Math.hypot(car.vx, car.vz)) < 1e-8, `${model.id}: speed follows velocity`);
  assert.ok(car.speed < model.spec.topSpeed * 1.5 + 1, `${model.id}: no runaway speed`);
  assert.ok(Math.abs(car.heading) <= Math.PI + 1e-8, `${model.id}: normalized heading`);
  assert.equal(car.health, 100, `${model.id}: unobstructed driving causes no damage`);
}
export function auditRoadModel(model: VehicleDefinition): RoadAuditResult {
  const { state, car, world } = roadState(model);
  const drive = (frames: number, input: Partial<GameInput>) => {
    for (let frame = 0; frame < frames; frame++) {
      stepGame(state, { ...EMPTY_INPUT, ...input }, FIXED_STEP, world); finiteVehicle(car, model);
    }
  };
  drive(480, { throttle: 1 });
  const forwardDistanceM = -car.z, forwardSpeedMps = car.speed;
  assert.ok(forwardDistanceM > model.spec.length * 2, `${model.id}: travels forward`);
  assert.ok(forwardSpeedMps > Math.min(3, model.spec.topSpeed * .2), `${model.id}: usable forward motion`);
  assert.ok(forwardSpeedMps <= model.spec.topSpeed + 1e-8, `${model.id}: straight-line speed limit`);
  const brakeStart = { x: car.x, z: car.z };
  let brakingFrames = 0;
  while (car.speed > .05 && brakingFrames < 360) { drive(1, { brake: 1 }); brakingFrames++; }
  assert.ok(car.speed <= .05, `${model.id}: service brake stops within six seconds`);
  const stoppingDistanceM = Math.hypot(car.x - brakeStart.x, car.z - brakeStart.z);
  assert.ok(stoppingDistanceM < forwardSpeedMps * 6, `${model.id}: braking reduces travel`);
  drive(180, { throttle: -1 });
  const reverseSpeedMps = car.vz;
  assert.ok(reverseSpeedMps > .5, `${model.id}: reverse moves backward`);
  assert.ok(reverseSpeedMps <= model.spec.reverseSpeed + 1e-8, `${model.id}: reverse-speed limit`);
  drive(360, { brake: 1 });
  const rest = { x: car.x, z: car.z }; drive(120, {});
  assert.ok(Math.hypot(car.x - rest.x, car.z - rest.z) < .02, `${model.id}: no stopped creep`);
  for (const direction of [1, -1]) {
    const speed = Math.min(direction > 0 ? model.spec.topSpeed : model.spec.reverseSpeed, 8);
    Object.assign(car, { x: 0, z: 0, heading: 0, vx: 0, vz: -speed * direction, speed, steering: 0 });
    drive(60, { throttle: direction * .3, steer: .7 });
    assert.ok(car.heading * direction > .08, `${model.id}: steering sign in ${direction > 0 ? 'forward' : 'reverse'}`);
  }
  // Paired controls distinguish the handbrake from ordinary drag and steering.
  const handbrakeRun = (handbrake: boolean, steer: number, frames: number) => {
    const run = roadState(model);
    Object.assign(run.car, { vx: 0, vz: -8, speed: 8 });
    for (let frame = 0; frame < frames; frame++) {
      stepGame(run.state, { ...EMPTY_INPUT, steer, handbrake }, FIXED_STEP, run.world); finiteVehicle(run.car, model);
    }
    return { speed: run.car.speed, slip: Math.abs(run.car.vx * Math.cos(run.car.heading) + run.car.vz * Math.sin(run.car.heading)) };
  };
  const coasting = handbrakeRun(false, 0, 120), braking = handbrakeRun(true, 0, 120);
  assert.ok(braking.speed < coasting.speed * .7, `${model.id}: handbrake decelerates materially more than coasting`);
  const normalTurn = handbrakeRun(false, 1, 60), handbrakeTurn = handbrakeRun(true, 1, 60);
  assert.ok(handbrakeTurn.slip > normalTurn.slip * 1.25 + .05, `${model.id}: handbrake permits a controlled lateral slide`);
  for (let index = 0; index < 8; index++) {
    const heading = index * Math.PI / 4;
    Object.assign(car, { x: 0, z: 0, heading, vx: 0, vz: 0, speed: 0, steering: 0, driver: 'player' });
    Object.assign(state.player, { x: 0, z: 0, heading, vehicleId: car.id });
    interact(state, world);
    assert.equal(state.player.vehicleId, null, `${model.id}: exits at heading ${heading}`);
    assert.equal(pointVehicleContact(state.player, .65, car), null, `${model.id}: exit clears actual body`);
    interact(state, world);
    assert.equal(state.player.vehicleId, car.id, `${model.id}: re-enters at heading ${heading}`);
    assert.equal(car.driver, 'player');
  }
  return { modelId: model.id, forwardDistanceM: round(forwardDistanceM), forwardSpeedMps: round(forwardSpeedMps),
    stoppingDistanceM: round(stoppingDistanceM), stoppingSeconds: round(brakingFrames * FIXED_STEP),
    reverseSpeedMps: round(reverseSpeedMps), exitHeadings: 8, coastingSpeedMps: round(coasting.speed),
    handbrakeSpeedMps: round(braking.speed), normalTurnSlipMps: round(normalTurn.slip), handbrakeTurnSlipMps: round(handbrakeTurn.slip) };
}
export function auditWallImpact(model: VehicleDefinition, heading: number): { modelId: string; heading: number; health: number } {
  const world = roadWorld(), wall = { id: 'qa-wall', x: 0, z: -20, width: 80, depth: 1, height: 4 };
  world.obstacles.push(wall);
  const { state, car } = roadState(model, world);
  const extent = Math.abs(Math.sin(heading)) * model.spec.width / 2 + Math.abs(Math.cos(heading)) * model.spec.length / 2;
  Object.assign(car, { x: 0, z: wall.z + .5 + extent + 2, heading, vx: 0, vz: -15, speed: 15, driver: null });
  state.player.vehicleId = null; Object.assign(state.player, { x: 200, z: 200 });
  for (let frame = 0; frame < 120; frame++) {
    stepGame(state, EMPTY_INPUT, FIXED_STEP, world);
    assert.ok([car.x, car.z, car.vx, car.vz, car.speed, car.health].every(Number.isFinite), `${model.id}: finite impact`);
    assert.ok((vehicleObstacleContact(car, wall)?.depth ?? 0) < 1e-5, `${model.id}: body clear after impact at ${heading}`);
  }
  assert.ok(car.health > 0 && car.health < 100, `${model.id}: bounded impact damage at ${heading}`);
  return { modelId: model.id, heading: round(heading), health: round(car.health) };
}
export const ROAD_AUDIT_MODELS = VEHICLE_CATALOG;
