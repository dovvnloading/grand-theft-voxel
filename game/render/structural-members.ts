import type { Surface } from './building-kit';
import type { Part } from './building-parts';
import type { CityBox } from './district-architecture';

type Point = readonly [x: number, y: number, z: number];

export function partsAt(box: CityBox, x: number, z: number): Part {
  return (u, v, w, d, bottom, top, color, finish, profile, glow, yaw) =>
    box(color, x + u, (bottom + top) / 2, z + v, w, top - bottom, d, glow, yaw, finish, profile);
}

/** A prismatic member between two joints. Shallow rafters have plumb end
 * cuts; steep struts have level seats. Both fit the normal city instance batch. */
export function member(part: Part, a: Point, b: Point, width: number, gauge: number, skin: Surface, glow = 0): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const run = Math.hypot(dx, dz), rise = Math.abs(dy);
  const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, z = (a[2] + b[2]) / 2;
  const yaw = Math.atan2(dx, dz);
  if (run < .001) {
    if (rise > .001) part(x, z, width, gauge, y - rise / 2, y + rise / 2, ...skin, undefined, glow);
    return;
  }
  if (rise < .001) {
    part(x, z, width, run, y - gauge / 2, y + gauge / 2, ...skin, undefined, glow, yaw);
    return;
  }
  const steep = rise > run, section = gauge * Math.hypot(run, rise) / Math.max(run, rise);
  const extent = (steep ? run : rise) + section;
  const fraction = Math.max(1, Math.round(127 * section / extent)) / 127;
  const height = steep ? rise : extent;
  part(x, z, width, steep ? extent : run, y - height / 2, y + height / 2,
    ...skin, [1, fraction, 0, Math.sign(dy) * (1 - fraction) / 2, steep ? 'strut' : 'rafter'], glow, yaw);
}
