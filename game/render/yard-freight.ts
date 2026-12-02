import { districtAt } from '../city-content';
import { addressSeed } from '../urban-plan';
import type { Collider } from '../world';
import { Finish, type RoofProfile } from './city-surfaces';
import type { CityBox } from './district-architecture';

/** Pallet pockets, loads and return stacks occupy the existing yard collider. */
export function buildYardFreight(box: CityBox, o: Collider, random: () => number): void {
  const { width: w, depth: d, height: h } = o, seed = addressSeed(o.id);
  const timber = [0x887458, 0xa68d67, 0x79674e, 0x978461, 0xa28e71, 0x82694c];
  const boards = Array.from({ length: 9 }, () => timber[Math.floor(random() * timber.length)]);
  const p = (x: number, z: number, width: number, depth: number, bottom: number, top: number, color: number,
    shape?: RoofProfile) => box(color, o.x + x, (bottom + top) / 2, o.z + z,
    width, top - bottom, depth, 0, 0, Finish.paint, shape);
  const pallet = (x: number, z: number, width: number, depth: number, level: number, row: number) => {
    for (let i = 0; i < 3; i++) p(x + (i - 1) * width * .40, z, .16, depth,
      level, level + .16, boards[(row + i) % boards.length]);
    const slats = Math.max(4, Math.round(depth / .42)), pitch = depth / slats;
    for (let i = 0; i < slats; i++) p(x, z + (i + .5 - slats / 2) * pitch, width, pitch - .055,
      level + .16, level + .235, boards[(row + i) % boards.length]);
    return level + .235;
  };
  const band = 0x454f4b, label = 0xc8bda0, ground = .095;
  const hand = (seed & 1) ? 1 : -1;
  const mainW = w * .51, mainD = d * .89, x = -hand * w * .215, z = (seed & 4 ? 1 : -1) * d * .018;
  const base = pallet(x, z, mainW, mainD, ground, 0);
  const covered = o.id === 'yard-pallets' || (o.id !== 'freight-pallets' && seed % 4 === 1);
  const steel = !covered && o.id !== 'freight-pallets' && (o.width >= 8.5 || districtAt(o.x, o.z)?.id === 'switchyard');
  const loadW = mainW - .21, loadD = mainD - .22;
  if (covered) {
    const shoulder = h * .73, peak = h - .05;
    const canvas = o.id === 'yard-pallets' ? 0x596e70 : 0x77806a;
    p(x, z, loadW - .12, loadD - .12, base, shoulder, 0x87735b);
    p(x, z, loadW, loadD, shoulder - .38, shoulder, canvas);
    const folds: RoofProfile = [.56, .81, -.035, .01];
    p(x, z, loadW, loadD, shoulder, peak, canvas, folds);
    for (const end of [-1, 1]) {
      const bz = z + end * loadD * .27;
      p(x, bz, loadW + .025, .105, shoulder + .011, peak + .022, 0x918771, [.56, 1, -.035, 0]);
      for (const s of [-1, 1]) p(x + s * loadW / 2, bz, .057, .105, base, shoulder + .029, 0x827b65);
    }
    // A weighted hem lies against the crate, with short lashings to the skid.
    for (const end of [-1, 1]) {
      p(x, z + end * (loadD / 2 - .03), loadW, .09, shoulder - .40, shoulder - .32, 0x485b58);
      for (const side of [-1, 1]) p(x + side * loadW * .37, z + end * (loadD / 2 - .025),
        .085, .072, base, shoulder - .35, 0xab9673);
    }
  } else if (steel) {
    const stacks = 3, pitch = loadW / stacks, flange = pitch * .88;
    const layers = o.width >= 8.5 ? 3 : 2, lift = (h - base - .10) / layers;
    for (let j = 0; j < layers; j++) for (let i = 0; i < stacks; i++) {
      const bx = x + (i - 1) * pitch, low = base + j * lift;
      const length = loadD - ((seed >>> (i + j)) % 3) * .17, color = (i + j) % 3 === 0 ? 0x986e51 : 0x6d7471;
      p(bx, z, flange, length, low, low + .105, color);
      p(bx, z, .13, length, low + .105, low + lift - .105, 0x5c5d56);
      p(bx, z, flange, length, low + lift - .105, low + lift, color);
    }
    for (const end of [-1, 1]) {
      const bz = z + end * loadD * .30, packed = 2 * pitch + flange;
      p(x, bz, packed + .05, .14, h - .10, h - .06, band);
      for (const side of [-1, 1]) p(x + side * packed / 2, bz, .055, .14, base, h - .065, band);
    }
  } else {
    // Freight is stacked in bonded courses, with a torn manifest on one lid.
    const pitch = loadD / 3, half = loadW / 2, middle = (base + h - .10) / 2;
    for (let i = 0; i < 3; i++) {
      const bz = z + (i - 1) * pitch;
      for (const side of [-1, 1]) p(x + side * half / 2, bz, half - .035, pitch - .035,
        base, middle, boards[(i + 2) % 9]);
      const lid = h - .09;
      const bx = i === 2 ? x - hand * half / 2 : x, topWidth = i === 2 ? half : loadW;
      p(bx, bz, topWidth - .045, pitch - .05, middle, lid, boards[(i + 5) % 9]);
      p(bx, bz, topWidth - .065, .13, lid, lid + .016, 0xb9a070);
      if (i === 0) p(bx + half * .22, bz - pitch * .19, .32, .43, lid, lid + .021, label);
    }
  }
  // Empty skids await collection beside a smaller closed consignment.
  const sx = hand * w * .292, sideW = w * .36, sideD = d * .41, step = d * .237;
  let level = ground;
  const returns = 2 + ((seed >>> 4) % 3);
  for (let n = 0; n < returns; n++) level = pallet(sx + (n % 2) * .07, z - step, sideW, sideD, level, 2 + n);
  const front = z + step, skid = pallet(sx, front, sideW, sideD, ground, 6);
  const crateW = sideW - .13, crateD = sideD - .16, lid = h * .68;
  p(sx, front, crateW, crateD, skid, lid, boards[3]);
  for (const s of [-1, 1]) {
    const bx = sx + s * crateW * .29;
    p(bx, front, .105, crateD + .06, lid, lid + .038, band);
    for (const end of [-1, 1]) p(bx, front + end * crateD / 2, .105, .065, skid, lid + .015, band);
  }
  p(sx + crateW * .17, front - crateD * .15, .26, .36, lid, lid + .016, label);
}
