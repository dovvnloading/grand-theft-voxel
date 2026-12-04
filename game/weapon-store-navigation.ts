import { clearFootSegment, findFootRoute } from './core/foot-navigation';
import type { Vec2, WorldDefinition } from './core/types';
import { findStreetRoute, NAVIGATION_CLEARANCE } from './navigation';

export interface RetailRouteDestination {
  readonly position: Readonly<Vec2>;
  readonly approach: Readonly<Vec2>;
  readonly approachPath: readonly Readonly<Vec2>[];
}

/** The road network reaches the driveway; the authored forecourt reaches the door. */
export function findRetailStoreRoute(from: Vec2, branch: RetailRouteDestination, world: WorldDefinition, driving = false): Vec2[] {
  const distance = Math.hypot(from.x - branch.position.x, from.z - branch.position.z);
  const radius = driving ? NAVIGATION_CLEARANCE : .58;
  if (distance <= 160) {
    const walk = findFootRoute(from, branch.position, world, radius);
    if (walk.length) return walk;
  }
  // Once on the premises, keep guiding forwards instead of returning to the
  // road anchor. Collision prevents shortcuts through a facade or bollard.
  if (distance <= 60) {
    for (let index = branch.approachPath.length - 1; index >= 0; index--) {
      const point = branch.approachPath[index];
      if (clearFootSegment(from, point, world, radius)) {
        return [{ ...from }, ...branch.approachPath.slice(index).map(p => ({ ...p }))];
      }
    }
  }
  const road = findStreetRoute(from, branch.approach, world);
  if (!road.length) return [];
  const proposed = [...road, ...branch.approachPath.slice(1)];
  const route: Vec2[] = [{ ...proposed[0] }];
  for (let index = 1; index < proposed.length; index++) {
    const from = proposed[index - 1], to = proposed[index];
    if (clearFootSegment(from, to, world, radius)) route.push({ ...to });
    else {
      // Rural lane projections can leave a source showroom through its wall.
      // Repair that local connector as well as the destination's driveway.
      const detour = findFootRoute(from, to, world, radius);
      if (detour.length < 2) return [];
      route.push(...detour.slice(1));
    }
  }
  return route;
}

/** Existing equipment routes share the same physical storefront navigation. */
export const findWeaponStoreRoute = findRetailStoreRoute;
