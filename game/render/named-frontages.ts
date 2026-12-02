import type { Collider } from '../world';
import { glazedEntrance, type Part } from './building-parts';
import { Finish } from './city-surfaces';
import type { CityBox } from './district-architecture';

/** Keep the original vehicle bays and their matching lamps at their addresses. */
export function garageDoorOffsets(site: Collider): readonly number[] {
  return site.id.startsWith('city-') ? site.width < 24 ? [0] : [-site.width * .25, site.width * .25] : [-10, 2];
}

/** Named places need the same legible, grounded entrances as ordinary shops.
 * The geometry is shallow facade detail, not a new inaccessible vestibule. */
export function namedDoorway(site: Collider) {
  const w = site.width;
  const industrial = site.kind === 'warehouse' || site.kind === 'garage';
  // Crown's existing columns are six metres apart; use the middle of a bay.
  const offset = site.id === 'city-crown-headquarters' ? -1.8
    : site.kind === 'garage' ? site.id.startsWith('city-') ? 0 : w * .37
    : site.kind === 'warehouse' ? w * .32 : 0;
  const opening = industrial ? 1.22 : site.kind === 'club' ? 4.2 : site.kind === 'rowhouse' ? 3 : 3.4;
  return { industrial, offset, opening };
}

export function dressNamedEntrance(box: CityBox, site: Collider): void {
  const { x, z, width: w, depth: d, height: h } = site, front = z + d / 2;
  const { industrial, offset, opening } = namedDoorway(site);
  const part: Part = (px, pz, width, depth, bottom, top, color, finish, profile, glow, yaw) =>
    box(color, px, (bottom + top) / 2, pz, width, top - bottom, depth, glow, yaw, finish, profile);
  glazedEntrance(part, x + offset, front, Math.min(opening, w - 1), Math.min(3.15, h - .85),
    site.kind === 'club' ? site.accent ?? 0xc6a578 : industrial ? 0x87948b : 0xbcb49a);
  if (site.kind !== 'garage') return;
  const doorWidth = Math.min(8.6, w * .65);
  for (const dx of garageDoorOffsets(site)) {
    for (const side of [-1, 1]) box(0x929b8d, x + dx + side * (doorWidth / 2 + .06), 2.63, front + .26, .16, 4.98, .18);
    box(0x788b82, x + dx, 5.10, front + .24, doorWidth + .30, .20, .20);
    box(0x9a9d8c, x + dx, .16, front + .24, doorWidth + .32, .05, .58, 0, 0, Finish.terrace);
  }
}
