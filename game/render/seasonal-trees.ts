import { addressSeed } from '../urban-plan';
import { CITY_LANDMARKS } from '../city-content';
import { Finish } from './city-surfaces';
import type { CityBox } from './district-architecture';
import { member, partsAt } from './structural-members';

export interface TreeSite { x: number; z: number; height: number; species: 'maple' | 'cherry' | 'spruce' }
const gardens = CITY_LANDMARKS.find(site => site.id === 'highwater-gardens')!.block;

/** Each crown grows from the same fork that remains visible after leaf fall. */
export function plantStreetTree(box: CityBox, x: number, z: number, height: number): TreeSite {
  const seed = addressSeed(`tree/${x}/${z}`), h = height;
  const gardenAvenue = Math.abs(x - gardens.x) < 26 && Math.abs(z - gardens.z) < 26;
  const species = gardenAvenue ? 'cherry' : seed % 7 === 0 ? 'spruce' : seed % 3 === 0 ? 'cherry' : 'maple';
  const part = partsAt(box, x, z), twist = (seed % 360) * Math.PI / 180;
  part(0, 0, 3.2, 3.2, .12, .21, 0x55554b, Finish.setts);
  part(0, 0, 2.3, 2.3, .21, .23, 0x494137, Finish.paint);
  const bark = species === 'cherry' ? 0x674e48 : 0x655645;
  const wood = [bark, Finish.paint] as const;
  part(0, 0, .56, .54, .22, h * .61, bark, Finish.paint, [.64, .78, .04, 0]);
  if (species === 'spruce') {
    for (let tier = 0; tier < 5; tier++) {
      const span = h * (.77 - tier * .13);
      part(0, 0, span, span * .94, h * (.31 + .14 * tier), h * (.58 + .13 * tier),
        tier % 2 ? 0x476456 : 0x38554b, Finish.needles, [.17, .21, 0, 0], 0, twist + tier * .73);
    }
  } else {
    const cherry = species === 'cherry', finish = cherry ? Finish.blossom : Finish.foliage;
    const base = h * (cherry ? .31 : .41);
    for (let i = 0; i < 7; i++) {
      const angle = twist + i * 2.40, cs = Math.cos(angle), sn = Math.sin(angle);
      const tier = i / 7, reach = h * ((cherry ? .44 : .38) - tier * .21);
      const bx = cs * reach, bz = sn * reach, rise = h * (.64 + tier * .35);
      const crotch = [bx * .70, rise - h * .15, bz * .70] as const;
      member(part, [0, base + tier * h * .24, 0], crotch, .30, .32, wood);
      member(part, crotch, [bx, rise, bz], .20, .19, wood);
      for (const side of [-1, 1]) {
        const tx = bx + (cs * .05 - side * sn * .13) * h;
        const tz = bz + (sn * .05 + side * cs * .13) * h;
        const ty = rise + h * (.12 + .035 * side);
        member(part, [bx, rise, bz], [tx, ty, tz], .115, .13, wood);
        member(part, [tx, ty, tz], [tx + cs * h * .075, ty + h * .07, tz + sn * h * .075], .075, .08, wood);
        // Warm and cool individuals retain a coherent canopy color across all their lobes.
        const shade = (seed & 8) ? 0xd0ae7c : 0x86a876;
        const width = h * (.29 + .07 * Math.sin(i + twist));
        part(tx * .90, tz * .90, width, width * .94, ty - h * .14, ty + h * (cherry ? .11 : .18),
          shade, finish, [.69, .72, cs * .08, sn * .08], 0, angle + side * .25);
      }
      part(bx * .78, bz * .78, h * .40, h * .39, rise - h * .10, rise + h * .17,
        (seed & 8) ? 0xb99c65 : 0x82926b, finish, [.80, .73, 0, 0], 0, angle);
    }
  }
  return { x, z, height, species };
}
