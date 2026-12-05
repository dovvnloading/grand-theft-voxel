import { clearCoverSight, playerTargetHeight } from './cover';
import { rayVehicle, smokeBlocksSight } from './combat';
import { actorLineOfSight } from './foot-navigation';
import { vehicleVerticalSpan } from './vehicle-footprint';
import type { GameState, Vec2, VehicleState, WorldDefinition } from './types';

/** Eye height of a standing person; ground sightlines run below it (#81). */
export const SIGHT_EYE_HEIGHT = 1.7;
/** Whether a vehicle's body reaches into ground-level sightlines. A helicopter overhead does not. */
export const vehicleScreensSight = (car: VehicleState): boolean => vehicleVerticalSpan(car).base < SIGHT_EYE_HEIGHT;

/** A passenger and their own car are a single visual target. Other cars can screen them. */
export function streetLineOfSight(s: GameState, a: Vec2, b: Vec2, world: WorldDefinition): boolean {
  if (s.foot.cover?.low && (a === s.player || b === s.player))
    return !smokeBlocksSight(s, a, b) && clearCoverSight(s, a, b, world,
      a === s.player ? playerTargetHeight(s) : 1.25, b === s.player ? playerTargetHeight(s) : 1.25);
  if (!actorLineOfSight(a, b, world) || smokeBlocksSight(s, a, b)) return false;
  const dx = b.x - a.x, dz = b.z - a.z, range = Math.hypot(dx, dz);
  if (range < .02) return true;
  return !s.vehicles.some(car => car !== a && car !== b && vehicleScreensSight(car) &&
    !(car.id === s.player.vehicleId && (a === s.player || b === s.player)) &&
    Math.abs(car.x - a.x) < range + 8 && Math.abs(car.z - a.z) < range + 8 &&
    rayVehicle(a, dx / range, dz / range, car, range));
}

export function hearsAt(listener: Vec2, source: Vec2, radius: number, world: WorldDefinition): boolean {
  const range = Math.hypot(listener.x - source.x, listener.z - source.z);
  // Close sounds carry through a wall. Across the block, masonry muffles them.
  return range < radius && (range < radius * .48 || actorLineOfSight(listener, source, world));
}
