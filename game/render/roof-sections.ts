import type { Part } from './building-parts';
import type { Surface } from './building-kit';
import { Finish, type RoofProfile } from './city-surfaces';

export type WallSide = 'left' | 'right' | 'front' | 'back';
const glazing: Surface = [0x86a8a7, Finish.skylight];
const glazingBar = 0x435a5b;

type RoofBay = { x: number; z: number; width: number; depth: number; yaw: number };

/** Fit each rotated eave inside its support and keep neighboring bays apart. */
export function fitRoofBays<T extends RoofBay>(bays: readonly T[], width: number, depth: number): T[] {
  // Keep the splay from consuming the whole frontage on deep, narrow lots.
  const splay = Math.min(1, width / depth);
  const plans = bays.map(bay => ({ ...bay, yaw: Math.atan(Math.tan(bay.yaw) * splay) }));
  return plans.map(bay => {
    const fit = (axis: number, space: number) => {
      const angle = bay.yaw - axis;
      const span = bay.width * Math.abs(Math.cos(angle)) + bay.depth * Math.abs(Math.sin(angle));
      return (space - Math.min(.30, space * .15)) / span;
    };
    let scale = Math.min(1, fit(0, width - 2 * Math.abs(bay.x)), fit(Math.PI / 2, depth - 2 * Math.abs(bay.z)));
    for (const neighbor of plans) {
      if (neighbor === bay) continue;
      const dx = neighbor.x - bay.x, dz = neighbor.z - bay.z;
      const axis = (bay.yaw + neighbor.yaw) / 2;
      // Both roofs stay on their side of the same plane through the midpoint.
      const space = Math.abs(dx * Math.cos(axis) - dz * Math.sin(axis));
      scale = Math.min(scale, space < Math.abs(dx) / 2 ? fit(0, Math.abs(dx)) : fit(axis, space));
    }
    return { ...bay, width: bay.width * scale, depth: bay.depth * scale };
  });
}

/** One weather-tight run, with opaque south slopes and glazing on the upright faces. */
export function sawtoothRoof(part: Part, x: number, z: number, width: number, depth: number,
  eave: number, maxRise: number, north: WallSide, skin: Surface): void {
  const acrossX = north === 'left' || north === 'right';
  const sign = north === 'right' || north === 'front' ? 1 : -1;
  const span = acrossX ? width : depth, length = acrossX ? depth : width;
  const bays = Math.max(1, Math.round(span / 5.8)), pitch = span / bays;
  const rise = Math.min(maxRise, pitch * .52), peak = eave + rise;
  const profile: RoofProfile = acrossX ? [0, 1, sign * .5, 0] : [1, 0, 0, sign * .5];
  const member = (u: number, v: number, thickness: number, run: number, low: number, high: number,
    color: number, finish: Surface[1] = Finish.paint, shape?: RoofProfile) =>
    part(x + (acrossX ? u : v), z + (acrossX ? v : u), acrossX ? thickness : run,
      acrossX ? run : thickness, low, high, color, finish, shape);
  for (let i = 0; i < bays; i++) {
    const u = (i + .5 - bays / 2) * pitch, highFace = u + sign * pitch / 2;
    member(u, 0, pitch, length, eave, peak, ...skin, profile);
    // The outer glass sits proud of the roof's solid end. The next sheet
    // starts down at the sill, so it cannot bury the lights between bays.
    member(highFace + sign * .038, 0, .095, length - .18, eave + .13, peak - .085, ...glazing);
    member(highFace + sign * .065, 0, .20, length, eave + .055, eave + .18, glazingBar);
    member(highFace, 0, .23, length + .075, peak - .086, peak + .058, glazingBar);
    const panes = Math.max(1, Math.ceil((length - .22) / 2.25));
    for (let j = 0; j <= panes; j++) {
      member(highFace + sign * .095, (j / panes - .5) * (length - .20), .085, .082,
        eave + .16, peak - .063, glazingBar);
    }
  }
}

const corner = Math.SQRT2 - 1;

export function octagonalBand(part: Part, x: number, z: number, width: number, low: number, high: number, skin: Surface, depth = width): void {
  const end = depth * (1 - corner) / 2;
  part(x, z, width, depth * corner, low, high, ...skin);
  for (const side of [-1, 1]) {
    part(x, z + side * (depth - end) / 2, width, end, low, high, ...skin,
      [corner, 1, 0, 0, side > 0 ? 'front' : 'back']);
  }
}

/** Eight radial gores meet edge to edge. Fit each upper ring to the actual
 * quantized crown of the course below, including in the shadow pass. */
export function facetedCap(part: Part, x: number, z: number, diameter: number, low: number, high: number,
  skin: Surface, rounded = false): void {
  const widths = rounded ? [1, .955, .82, .58, .22] : [1, .075];
  const levels = rounded ? [0, .29, .58, .83, 1] : [0, 1];
  let radius = diameter / 2;
  for (let i = 0; i < widths.length - 1; i++) {
    const ratio = Math.round(diameter / 2 * widths[i + 1] / radius * 127) / 127;
    for (let facet = 0; facet < 8; facet++) {
      const yaw = facet * Math.PI / 4;
      part(x + Math.sin(yaw) * radius / 2, z + Math.cos(yaw) * radius / 2,
        radius * 2 * corner, radius, low + (high - low) * levels[i], low + (high - low) * levels[i + 1],
        ...skin, [ratio, ratio, 0, (ratio - 1) / 2, 'sector'], 0, yaw);
    }
    radius *= ratio;
  }
}
