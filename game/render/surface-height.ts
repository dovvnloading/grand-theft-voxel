import { COUNTY_EDGE, countySurface } from '../bellwether';
import type { WorldDefinition } from '../core/types';

/** Ground the player can stand or drive on, as decals and settling effects see it. */
export type RenderSurface = 'road' | 'walk' | 'field' | 'gravel' | 'paved';

/**
 * One region-aware surface query for marks and settling effects (#104). East of the city edge
 * the county's authored roads decide; the city's road grid does not extend into the county.
 */
export function renderSurface(roads: WorldDefinition['roads'], x: number, z: number, roadHalf = roads.width / 2): RenderSurface {
  if (x > COUNTY_EDGE) return countySurface({ x, z });
  return roads.vertical.some(r => Math.abs(x - r) < roadHalf) || roads.horizontal.some(r => Math.abs(z - r) < roadHalf) ? 'road' : 'walk';
}

/** County ground sits at -.085; gravel and paved ribbons top out at .082 and .092. */
const COUNTY_TOPS = { field: -.085, gravel: .082, paved: .092 } as const;
/**
 * Height for a mark or settled effect. Each effect keeps its own tuned city heights
 * (`city` = [road, walk]); county surfaces use their authored top plus `clearance`.
 */
export function surfaceTop(surface: RenderSurface, city: readonly [number, number], clearance: number): number {
  return surface === 'road' ? city[0] : surface === 'walk' ? city[1] : COUNTY_TOPS[surface] + clearance;
}
