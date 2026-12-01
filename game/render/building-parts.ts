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
  part(x, streetEdge + .06, width + .38, .17, .06, height + .25, frame);
  part(x, streetEdge + .16, width, .12, .10, height, 0x284551);
  part(x, streetEdge + .24, .12, .09, .10, height, frame);
  part(x, streetEdge + .24, width, .09, height * .71, height * .78, frame);
  part(x, streetEdge + .22, width * .91, .10, height * .81, height - .09, 0xd0ac78, Finish.paint, undefined, .10);
}
