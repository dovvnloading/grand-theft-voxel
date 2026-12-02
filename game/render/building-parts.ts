import type { Collider } from '../world';
import type { BuildingForm } from '../urban-plan';
import { Finish, type FinishId, type RoofProfile } from './city-surfaces';
import type { WallSide } from './roof-sections';

// Plan coordinates are in metres. Elevations are measured from the pavement.
export type Part = (x: number, z: number, width: number, depth: number, bottom: number, top: number,
  color: number, finish?: FinishId, profile?: RoofProfile, glow?: number, yaw?: number) => void;
export type EntranceLight = (x: number, z: number, color: number, size: number, strength: number, height: number) => void;
export type FrontageLettering = (x: number, z: number, width: number, depth: number, y: number, yaw: number) => void;
export interface Lot {
  w: number; d: number; h: number; wall: number; seed: number; side: number; part: Part;
  form: BuildingForm; north?: WallSide; light?: EntranceLight; letter?: FrontageLettering; kind: Collider['kind'];
}

/** A shared outside stair landing. Each floor opens onto the deck and the
 * ladder passes through a break in the guard, outside the line of the decks. */
export function accessGallery(part: Part, x: number, z: number, yaw: number, width: number,
  ground: number, wallBottom: number, wallTop: number, timber = false): void {
  if (width < 2.4) return;
  const first = Math.ceil(Math.max(ground + 2.15, wallBottom + .02) / 3.2) * 3.2;
  const last = Math.floor((wallTop - 2.40) / 3.2) * 3.2;
  if (last < first) return;
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const p = (u: number, out: number, w: number, d: number, low: number, high: number, color: number) =>
    part(x + cs * u + sn * out, z - sn * u + cs * out, w, d, low, high, color, Finish.paint, undefined, 0, yaw);
  const iron = 0x3e514f, edge = timber ? 0x8e7254 : 0x637671, frame = timber ? 0xc3b593 : 0x748075;
  const access = width / 2 - .50, railEnd = access - .37, railStart = -width / 2 + .055;
  for (let floor = first; floor <= last + .01; floor += 3.2) {
    p(0, .48, width, 1.08, floor - .15, floor, edge);
    for (const side of [-1, 1]) p(access + side * .30, 1.015, .13, .22, floor - .13, floor - .04, iron);
    p((railStart + railEnd) / 2, .98, railEnd - railStart, .083, floor + .94, floor + 1.03, iron);
    const spans = Math.max(1, Math.ceil((railEnd - railStart) / .85));
    for (let i = 0; i <= spans; i++) p(railStart + (railEnd - railStart) * i / spans, .98, .073, .08, floor, floor + .98, iron);
    for (const side of [-1, 1]) {
      const u = side * (width / 2 - .05);
      p(u, .47, .09, 1.04, floor + .94, floor + 1.03, iron);
      p(u, .98, .08, .08, floor, floor + .97, iron);
      p(u * .82, .27, .13, .58, floor - .36, floor - .12, iron);
    }
    // The threshold opens directly onto the landing. A frame wide enough
    // for the old masonry opening covers the wall's modeled window bay.
    p(0, .035, 1.92, .13, floor, floor + 2.36, frame);
    p(0, .111, 1.15, .09, floor + .025, floor + 2.18, 0x566b65);
    p(0, .17, .83, .06, floor + 1.04, floor + 1.99, 0x839f99);
    p(.40, .205, .13, .09, floor + .91, floor + 1.01, 0xc9ba96);
  }
  // The sliding lower flight is held above head height when stowed.
  const foot = Math.min(first - .35, ground + 2.06), top = last + 1.01;
  for (const side of [-1, 1]) p(access + side * .30, 1.075, .077, .085, foot, top, iron);
  const rungs = Math.ceil((top - foot) / .32);
  for (let i = 0; i < rungs; i++) {
    const y = foot + .07 + i * (top - foot) / rungs;
    p(access, 1.072, .65, .09, y, y + .065, edge);
  }
}

export function glazedEntrance(part: Part, x: number, streetEdge: number, width: number, height: number, frame: number): void {
  // A shop's frontage is not a pair of seven-metre doors. Keep the opening at
  // human scale, with separate display bays and a transom above the door head.
  const doorWidth = Math.min(width, width < 2.5 ? 1.08 : 2.22);
  const leaves = doorWidth > 1.4 ? 2 : 1, leafWidth = doorWidth / leaves;
  const head = Math.min(2.42, height - .30), glass = 0x38555d, recess = 0x20343b;
  part(x, streetEdge + .06, width + .38, .20, .10, height + .22, frame);
  part(x, streetEdge + .17, width + .06, .12, .17, height + .04, recess);
  // The sill meets the paving; it is a shallow surface, never a new obstacle.
  part(x, streetEdge + .27, width + .34, .56, .135, .185, 0x9b9c8b, Finish.terrace);
  for (let i = 0; i < leaves; i++) {
    const cx = x - doorWidth / 2 + (i + .5) * leafWidth;
    part(cx, streetEdge + .25, leafWidth - .10, .09, .22, head, glass, Finish.skylight);
    part(cx, streetEdge + .31, leafWidth - .12, .055, .22, .46, frame);
    const handle = leaves === 2 ? x + (i ? .12 : -.12) : cx + leafWidth * .31;
    part(handle, streetEdge + .34, .065, .09, .99, 1.48, 0xc4ad80);
  }
  for (let i = 0; i <= leaves; i++) {
    part(x - doorWidth / 2 + i * leafWidth, streetEdge + .31, .10, .08, .19, head + .07, frame);
  }
  part(x, streetEdge + .31, doorWidth + .10, .08, head, head + .10, frame);
  const sideWidth = (width - doorWidth) / 2;
  if (sideWidth > .16) for (const side of [-1, 1]) {
    const count = Math.max(1, Math.ceil(sideWidth / 1.7)), pitch = sideWidth / count;
    for (let i = 0; i < count; i++) {
      const cx = x + side * (doorWidth / 2 + (i + .5) * pitch);
      part(cx, streetEdge + .25, pitch - .085, .09, .60, head, glass, Finish.skylight);
      part(cx, streetEdge + .31, pitch, .11, .49, .61, frame);
      if (i > 0) part(x + side * (doorWidth / 2 + i * pitch), streetEdge + .31, .085, .08, .59, head + .08, frame);
    }
  }
  const transoms = Math.max(1, Math.ceil(width / 1.7)), pitch = width / transoms;
  for (let i = 0; i < transoms; i++) {
    const cx = x - width / 2 + (i + .5) * pitch;
    part(cx, streetEdge + .25, pitch - .09, .085, head + .13, height - .015, 0xc4b28d, Finish.skylight, undefined, .10);
    if (i > 0) part(x - width / 2 + i * pitch, streetEdge + .31, .09, .08, head + .09, height + .04, frame);
  }
  part(x, streetEdge + .31, width, .08, head, head + .10, frame);
}
