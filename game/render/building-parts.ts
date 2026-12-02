import type { Collider } from '../world';
import type { BuildingForm } from '../urban-plan';
import { Finish, type FinishId, type RoofProfile } from './city-surfaces';

// Plan coordinates are in metres. Elevations are measured from the pavement.
export type Part = (x: number, z: number, width: number, depth: number, bottom: number, top: number,
  color: number, finish?: FinishId, profile?: RoofProfile, glow?: number, yaw?: number) => void;
export type EntranceLight = (x: number, z: number, color: number, size: number, strength: number, height: number) => void;
export type FrontageLettering = (x: number, z: number, width: number, depth: number, y: number, yaw: number) => void;
export interface Lot {
  w: number; d: number; h: number; wall: number; seed: number; side: number; part: Part;
  form: BuildingForm; light?: EntranceLight; letter?: FrontageLettering; kind: Collider['kind'];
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
