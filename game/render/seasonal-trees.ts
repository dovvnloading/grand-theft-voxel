import { addressSeed } from '../urban-plan';
import { CITY_LANDMARKS } from '../city-content';
import { Finish } from './city-surfaces';
import type { CityBox } from './district-architecture';
import { partsAt } from './structural-members';

export interface TreeSite { x: number; z: number; height: number; species: 'maple' | 'cherry' | 'spruce' }
const gardens = CITY_LANDMARKS.find(site => site.id === 'highwater-gardens')!.block;

/** The pit belongs to the paving batch; the living tree has its own shared botanical mesh. */
export function plantStreetTree(box: CityBox, x: number, z: number, height: number): TreeSite {
  const seed = addressSeed(`tree/${x}/${z}`);
  const gardenAvenue = Math.abs(x - gardens.x) < 26 && Math.abs(z - gardens.z) < 26;
  const species = gardenAvenue ? 'cherry' : seed % 7 === 0 ? 'spruce' : seed % 3 === 0 ? 'cherry' : 'maple';
  const part = partsAt(box, x, z);
  part(0, 0, 2.68, 2.68, .12, .205, 0x494135, Finish.paint);
  for (const side of [-1, 1]) {
    part(side * 1.47, 0, .26, 3.2, .12, .27, 0x727568, Finish.setts);
    part(0, side * 1.47, 2.68, .26, .12, .27, 0x727568, Finish.setts);
  }
  if (!gardenAvenue && seed % 3 !== 0) {
    // Split iron grates leave breathing space around the root flare.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 9; i++) part(side * .94, -.99 + i * .25, .77, .072, .21, .235, 0x414e49, Finish.castIron);
      part(side * 1.30, 0, .075, 2.2, .21, .24, 0x46524c, Finish.castIron);
      part(side * .57, 0, .07, 2.2, .21, .24, 0x46524c, Finish.castIron);
    }
  } else {
    for (let i = 0; i < 14; i++) {
      const angle = i * 2.399 + seed * .01, r = .55 + (i % 4) * .19;
      part(Math.cos(angle) * r, Math.sin(angle) * r, .10 + i % 3 * .04, .045,
        .205, .222, i % 3 ? 0x6b5941 : 0x81704e, Finish.paint, undefined, 0, angle);
    }
  }
  return { x, z, height, species };
}
