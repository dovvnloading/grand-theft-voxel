import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { WORLD } from '../../game/world';
import { worldCollisionIndex } from '../../game/navigation';
import { VEHICLE_CATALOG, canSpawnVehicle } from '../../game/vehicle-catalog';
import { createGame, EMPTY_INPUT, FIXED_STEP, spawnReservedVehicle, stepGame, vehiclePopulationLimit, type ReservedVehicleRequest } from '../../game/core/simulation';
import { vehicleBounds, vehicleObstacleContact } from '../../game/core/vehicle-footprint';
import { roadState, roadWorld } from './vehicle-road-audit';

export function auditReservedBoundaries(): number {
  let cases = 0;
  for (const model of VEHICLE_CATALOG.filter(m => m.availability.trafficWeight === 0 && m.availability.parkedWeight === 0)) {
    const a = model.availability;
    const context: ReservedVehicleRequest['context'] = a.missions.length ? { source: 'mission', tag: a.missions[0] }
      : a.events.length ? { source: 'event', tag: a.events[0] }
        : { source: 'emergency', service: a.emergency!.service, tier: a.emergency!.minTier };
    for (const heading of [0, Math.PI / 4, Math.PI / 2, Math.PI * 3 / 4]) for (const edge of ['left', 'right', 'top', 'bottom']) {
      const world = roadWorld(); world.bounds = { minX: -64, maxX: 64, minZ: -64, maxZ: 64 };
      const shape = vehicleBounds({ x: 0, z: 0, kind: model.kind, modelId: model.id, heading });
      // The placement margin expands both body axes before rotation.
      const position = { x: 0, z: 0 }, clearance = .15 * (Math.abs(Math.sin(heading)) + Math.abs(Math.cos(heading))) + .01;
      if (edge === 'left') position.x = -64 - shape.minX + clearance;
      if (edge === 'right') position.x = 64 - shape.maxX - clearance;
      if (edge === 'top') position.z = -64 - shape.minZ + clearance;
      if (edge === 'bottom') position.z = 64 - shape.maxZ - clearance;
      const xEdge = edge === 'left' || edge === 'right', towardCenter = edge === 'left' || edge === 'top' ? 1 : -1;
      const wall = { id: 'boundary-wall', x: position.x, z: position.z, width: xEdge ? .5 : 30, depth: xEdge ? 30 : .5, height: 4 };
      if (xEdge) wall.x += towardCenter * (shape.maxX + .3 + .25);
      else wall.z += towardCenter * (shape.maxZ + .3 + .25);
      world.obstacles.push(wall);
      const { state } = roadState(VEHICLE_CATALOG[0], world);
      const car = spawnReservedVehicle(state, world, { id: 'qa-reserved', modelId: model.id, context, position, heading });
      assert.ok(car, `${model.id}/${edge}/${heading}: clear padded placement accepted`);
      for (let tick = 0; tick < 3; tick++) {
        stepGame(state, EMPTY_INPUT, FIXED_STEP, world);
        const b = vehicleBounds(car);
        assert.ok(b.minX >= -64 - 1e-8 && b.maxX <= 64 + 1e-8 && b.minZ >= -64 - 1e-8 && b.maxZ <= 64 + 1e-8, `${model.id}: boundary remains valid`);
        assert.equal(vehicleObstacleContact(car, wall), null, `${model.id}: accepted stationary placement stays clear`);
        assert.ok(Math.hypot(car.x - position.x, car.z - position.z) < 1e-7, `${model.id}: boundary policy does not move a valid parked vehicle`);
      }
      cases++;
    }
  }
  return cases;
}

/** Six seeded runs use this same real-city audit; wall-clock time is not an FPS claim. */
export function auditCitySoak(seed: number, seconds = 180) {
  const state = createGame(WORLD, seed), index = worldCollisionIndex(WORLD), limit = vehiclePopulationLimit(WORLD);
  state.city.freeRoam = true;
  const initialTraffic = state.vehicles.filter(car => car.role === 'traffic').length;
  assert.ok(initialTraffic >= 40, `${seed}: expected nonempty civilian traffic population`);
  const movement = new Map<string, { x: number; z: number; routeIndex: number; distance: number; recent: number; recentWaypoints: number }>();
  for (const car of state.vehicles) movement.set(car.id, { x: car.x, z: car.z, routeIndex: car.routeIndex, distance: 0, recent: 0, recentWaypoints: 0 });
  let samples = 0, peakVehicles = state.vehicles.length;
  const frames = Math.round(seconds / FIXED_STEP);
  for (let frame = 0; frame < frames; frame++) {
    stepGame(state, EMPTY_INPUT, FIXED_STEP, WORLD);
    peakVehicles = Math.max(peakVehicles, state.vehicles.length);
    assert.ok(state.vehicles.length <= limit, `${seed}: active vehicle budget`);
    assert.equal(new Set(state.vehicles.map(v => v.id)).size, state.vehicles.length, `${seed}: unique live IDs`);
    for (const car of state.vehicles) {
      assert.ok([car.x, car.z, car.vx, car.vz, car.heading, car.speed, car.health].every(Number.isFinite), `${seed}/${car.id}: finite state`);
      assert.ok(car.health >= 0 && car.health <= 100, `${seed}/${car.id}: normalized condition`);
      assert.ok(Math.abs(car.speed - Math.hypot(car.vx, car.vz)) < 1e-7, `${seed}/${car.id}: published speed`);
      if (car.role === 'traffic') {
        assert.ok(canSpawnVehicle(car.modelId, { source: 'traffic' }), `${seed}/${car.id}: no reserved traffic`);
        const progress = movement.get(car.id) ?? { x: car.x, z: car.z, routeIndex: car.routeIndex, distance: 0, recent: 0, recentWaypoints: 0 };
        const distance = Math.hypot(car.x - progress.x, car.z - progress.z);
        progress.distance += distance;
        if (frame >= frames - 3600) {
          progress.recent += distance;
          if (car.routeIndex !== progress.routeIndex) progress.recentWaypoints++;
        }
        Object.assign(progress, { x: car.x, z: car.z, routeIndex: car.routeIndex }); movement.set(car.id, progress);
      }
      if (car.id.startsWith('city-parked-')) assert.ok(canSpawnVehicle(car.modelId, { source: 'parked' }), `${seed}/${car.id}: eligible parking`);
      if (frame % 30 !== 0) continue;
      samples++;
      const b = vehicleBounds(car), w = WORLD.bounds;
      assert.ok(b.minX >= w.minX - 1e-5 && b.maxX <= w.maxX + 1e-5 && b.minZ >= w.minZ - 1e-5 && b.maxZ <= w.maxZ + 1e-5, `${seed}/${car.id}: complete body inside world`);
      for (const box of index.query(b.minX, b.minZ, b.maxX, b.maxZ))
        assert.ok((vehicleObstacleContact(car, box)?.depth ?? 0) < 1e-5, `${seed}/${car.id}/${box.id}: no persistent obstacle penetration`);
    }
  }
  const traffic = state.vehicles.filter(v => v.role === 'traffic');
  assert.ok(traffic.length >= Math.ceil(initialTraffic * .9), `${seed}: civilian traffic population remains present`);
  const liveProgress = traffic.map(car => movement.get(car.id)!);
  const travelled20m = liveProgress.filter(item => item.distance > 20).length;
  const movingInFinalMinute = liveProgress.filter(item => item.recent > 15).length;
  const advancingRouteInFinalMinute = liveProgress.filter(item => item.recent > 15 && item.recentWaypoints > 0).length;
  // Use observed movement and route progress of live IDs, excluding retired cars.
  // Permit local queues while detecting widespread inactivity or oscillation.
  assert.ok(travelled20m >= Math.ceil(traffic.length * .9), `${seed}: at least 90% of traffic traverses the city`);
  const stalled = traffic.filter(car => { const p = movement.get(car.id)!; return p.recent <= 15 || p.recentWaypoints === 0; })
    .map(car => `${car.id}/${car.modelId}`).join(', ');
  assert.ok(advancingRouteInFinalMinute >= Math.ceil(traffic.length * .9), `${seed}: route progress ${advancingRouteInFinalMinute}/${traffic.length}, needs 90%; stalled: ${stalled}`);
  return { seed, simulatedSeconds: seconds, frames, poseSamples: samples, peakVehicles, populationLimit: limit,
    trafficVehicles: traffic.length, trafficTravelling20m: travelled20m,
    trafficMovingInFinalMinute: movingInFinalMinute,
    trafficAdvancingRouteInFinalMinute: advancingRouteInFinalMinute,
    uniqueModels: new Set(state.vehicles.map(v => v.modelId)).size,
    fingerprint: createHash('sha256').update(JSON.stringify(state)).digest('hex') };
}
