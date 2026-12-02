import { CIVILIAN_CAST } from '../civilian-cast';
import type { CrowdPedestrian } from '../core/crowd';

export type VoxelPart = (x: number, y: number, z: number, width: number, height: number, depth: number,
  color: number, pitch?: number, roll?: number) => void;
type Outfit = (typeof CIVILIAN_CAST)[CrowdPedestrian['role']];
const ink = 0x30353a, canvas = 0xbc976a, paper = 0xe2d8bd;

export function headwear(part: VoxelPart, ped: CrowdPedestrian, outfit: Outfit, y: number) {
  const cap = outfit.head, trim = outfit.trim;
  part(0, y + .04, -.036, .43, .43, .42, ped.skin);
  part(0, y + .015, -.263, .125, .115, .085, ped.skin);
  for (const side of [-1, 1]) {
    part(side * .108, y + .093, -.251, .059, .038, .032, ink);
    part(side * .218, y + .045, .012, .058, .113, .105, ped.skin);
  }
  if (ped.features === 0 || ped.features === 4) {
    part(0, y + .109, -.27, .384, .033, .053, ink);
    for (const s of [-1, 1]) part(s * .112, y + .083, -.267, .129, .067, .037, 0x545a57);
  } else if (ped.features === 1) {
    part(0, y - .057, -.248, .175, .041, .052, ped.hair);
  }
  part(0, y + .24, .002, ped.haircut === 3 ? .54 : .47, ped.haircut === 3 ? .2 : .14, .46, ped.hair);
  if (cap === 'hair' && ped.haircut !== 0) {
    part(-.125, y + .19, -.182, .245, .105, .17, ped.hair);
    part(-.203, y + .096, .025, .104, .27, .27, ped.hair);
    if (ped.haircut === 3) part(.182, y + .085, .06, .16, .29, .31, ped.hair);
  }
  if (ped.haircut === 1 || ped.haircut === 2) {
    part(0, y + .09, .17, .45, .28, .14, ped.hair);
    if (ped.haircut === 2) part(0, y + .08, .27, .23, .29, .22, ped.hair);
  }
  switch (cap) {
    case 'helmet':
      part(0, y + .30, 0, .54, .22, .51, 0xe6b548);
      part(0, y + .22, -.02, .64, .065, .63, 0xf2cb66);
      part(0, y + .423, 0, .095, .04, .41, 0xffdb83); break;
    case 'cap':
      part(0, y + .29, .01, .49, .17, .47, ped.cloth);
      part(0, y + .222, -.255, .49, .06, .32, trim); break;
    case 'knit':
      part(0, y + .29, .015, .49, .21, .48, trim);
      part(0, y + .203, 0, .53, .10, .51, trim); break;
    case 'brim':
      part(0, y + .30, 0, .43, .22, .43, canvas);
      part(0, y + .235, 0, .46, .075, .46, ink);
      part(0, y + .19, -.015, .74, .07, .68, canvas); break;
    case 'toque':
      part(0, y + .27, 0, .47, .17, .45, 0xe2dcca);
      part(0, y + .413, .02, .58, .18, .53, 0xf2ecda);
      for (const s of [-1, 1]) part(s * .145, y + .50, -.01, .23, .094, .39, 0xf4efdd); break;
    case 'phones':
      part(0, y + .33, -.012, .5, .06, .12, ink);
      for (const side of [-1, 1]) part(side * .24, y + .14, -.012, .1, .24, .17, ink);
  }
}

export function outerwear(part: VoxelPart, ped: CrowdPedestrian, outfit: Outfit, waist: number) {
  const trim = outfit.trim, top = waist + .51;
  switch (outfit.garment) {
    case 'vest':
      for (const s of [-1, 1]) part(s * .175, top - .17, -.22, .13, .55, .05, trim);
      part(0, waist + .12, 0, .68, .095, .45, trim);
      part(0, waist + .41, .216, .59, .10, .055, trim); break;
    case 'overall':
      part(0, waist + .19, -.218, .49, .4, .06, trim);
      for (const s of [-1, 1]) part(s * .19, top, -.207, .088, .31, .07, trim);
      part(0, waist + .2, -.264, .245, .15, .034, ped.cloth); break;
    case 'apron':
      part(0, waist + .29, -.226, .40, .47, .07, trim);
      part(0, waist - .08, -.19, .68, .43, .13, trim);
      part(.11, waist + .04, -.264, .22, .14, .034, ped.cloth); break;
    case 'suit':
      part(0, top - .07, -.228, .24, .38, .055, paper);
      part(0, top - .08, -.267, .065, .31, .035, trim);
      for (const s of [-1, 1]) part(s * .115, top - .07, -.261, .105, .36, .048, ped.cloth, 0, -s * .38); break;
    case 'coat':
      part(0, waist - .055, .015, .72, .35, .46, ped.cloth);
      part(0, waist + .09, 0, .69, .075, .45, trim);
      part(-.12, top, -.219, .13, .36, .083, trim, 0, -.20); break;
    case 'dress':
      part(0, waist - .07, 0, .79, .42, .49, ped.cloth);
      part(0, waist + .12, 0, .67, .08, .45, trim); break;
    case 'hood':
      part(0, top + .1, .17, .57, .23, .31, trim);
      part(0, waist + .15, -.224, .39, .16, .059, trim); break;
    case 'jersey':
      for (const s of [-1, 1]) part(s * .25, top + .11, -.02, .108, .095, .44, trim); break;
    case 'jacket':
      part(0, waist + .035, 0, .67, .10, .44, trim);
      part(-.165, top - .05, -.235, .16, .11, .045, trim);
      if (ped.role === 'cook') {
        for (const s of [-1, 1]) for (const dy of [.17, .32]) part(s * .12, waist + dy, -.226, .048, .048, .044, ink);
      }
      break;
  }
}

/** Hand luggage follows the carrying wrist. Worn bags, straps and the guitar
 * stay attached to the torso while the other arm is free to gesture. */
export function belongings(part: VoxelPart, outfit: Outfit, waist: number, x: number, y: number, z: number, performing: boolean) {
  switch (outfit.carry) {
    case 'pail':
      part(x + .07, y - .15, z, .08, .29, .09, ink);
      part(x + .08, y - .33, z, .34, .28, .36, 0x86958a);
      part(x + .08, y - .21, z, .37, .056, .39, paper); break;
    case 'toolbox': case 'folio':
      part(x + .05, y - .09, z, .08, .18, .2, ink);
      part(x + .08, y - .28, z, .24, .34, .62, outfit.carry === 'toolbox' ? 0xb86043 : 0x6e503d);
      part(x + .08, y - .16, z, .26, .055, .63, outfit.carry === 'toolbox' ? 0xd69d74 : canvas); break;
    case 'parcel':
      part(0, waist + .24, -.38, .68, .43, .40, canvas);
      part(-.09, waist + .245, -.385, .10, .45, .412, paper); break;
    case 'satchel':
      part(-.04, waist + .33, -.234, .10, .75, .052, canvas, 0, -.65);
      part(.35, waist + .02, .09, .24, .43, .51, 0x755540);
      part(.46, waist + .12, .09, .05, .16, .49, canvas); break;
    case 'tote':
      part(x + .10, y - .14, z, .065, .28, .22, canvas);
      part(x + .10, y - .39, z, .31, .43, .48, 0xd4b085);
      part(x + .13, y - .14, z - .1, .115, .24, .13, 0x718450); break;
    case 'paper':
      part(0, waist + .35, -.41, .69, .05, .41, paper, -.32);
      part(-.13, waist + .39, -.43, .20, .035, .17, 0x69746f, -.32); break;
    case 'camera':
      part(0, waist + .39, -.27, .37, .23, .17, ink);
      part(-.04, waist + .38, -.385, .15, .15, .105, 0x879a9a); break;
    case 'record':
      part(x + .065, y + .01, z, .09, .55, .55, 0x516f81);
      part(x + .118, y + .02, z, .026, .25, .25, outfit.trim); break;
    case 'guitar':
      if (performing) {
        part(.13, waist + .23, -.35, .51, .49, .19, 0xc99053, 0, -.19);
        part(-.22, waist + .44, -.35, .68, .105, .13, 0x7e543c, 0, -.45);
        part(.06, waist + .28, -.46, .14, .14, .035, ink);
      } else {
        part(.04, waist + .20, .31, .57, .56, .22, 0xb47b4f, 0, -.35);
        part(-.20, waist + .78, .31, .14, .78, .16, canvas, 0, .34);
      }
      break;
    case 'cane':
      part(x + .07, y / 2, z - .025, .077, y, .081, 0x836349);
      part(x + .04, y - .02, z - .05, .16, .075, .11, ink); break;
    case 'radio':
      part(x, y + .055, z - .055, .16, .27, .13, ink);
      part(x + .04, y + .24, z - .055, .035, .17, .04, ink); break;
    case 'cup':
      part(x + .01, y + .065, z - .105, .16, .21, .16, 0xc8a27e);
      part(x + .01, y + .182, z - .105, .18, .045, .18, paper); break;
  }
}

const canopyColors = [[0x87485a, 0xae6976], [0x527c7b, 0x78a29a], [0xb38a53, 0xd7b47d],
  [0x63728d, 0x8a9db1], [0xbfaa83, 0xe1cda1]];

/** A stepped, eight-sided canopy reads from the overhead camera. The shaft meets the left hand. */
export function umbrella(part: VoxelPart, ped: CrowdPedestrian, x: number, y: number, z: number, openness: number) {
  const [paint, crownPaint] = canopyColors[ped.haircut + (ped.features % 2)], width = .24 + openness * 1.16;
  const crown = y + .94, mid = x + .12, front = z + .12;
  part(x, y + .42, z, .055, .91, .055, 0x594c42);
  for (let row = -2; row <= 2; row++) {
    const edge = Math.abs(row);
    part(mid, crown - edge * .068, front + row * width * .193, width * (1 - edge * edge * .084),
      .09 + (2 - edge) * .03, width * .215, paint);
  }
  part(mid, crown + .085, front, .48 * width, .085, .45 * width, crownPaint);
  part(mid, crown + .153, front, .072, .09, .072, 0xb9a585);
}
