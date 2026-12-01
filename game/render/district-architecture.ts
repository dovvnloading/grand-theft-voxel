import type { Collider } from '../world';
import type { CityDistrictId } from '../city-content';
import { Finish, type FinishId, type RoofProfile } from './city-surfaces';

export type CityBox = (color: number, x: number, y: number, z: number, w: number, h: number, d: number, glow?: number, yaw?: number, finish?: FinishId, profile?: RoofProfile) => void;

/** Features live on the existing roof or hang above the pavement. The forecourts are playable space. */
export function dressBuilding(box: CityBox, o: Collider, district: CityDistrictId, variant: number): void {
  const { width: w, depth: d, height: h } = o;
  const b: CityBox = (c, x, y, z, bw, bh, bd, e, r, f, profile) => box(c, o.x + x, y, o.z + z, bw, bh, bd, e, r, f, profile);
  const slate = [0x48586a, 0x664841, 0x495e64, 0x5c5a59][variant % 4];
  const copper = 0x568880, stone = 0xc1b59c, iron = 0x344653, glass = 0x73a7ad;

  function clock(x: number, y: number, z: number, size: number): void {
    b(0x344854, x, y, z, size + .48, size + .48, .42);
    b(0xffde9b, x, y, z + .25, size, size, .12, .45);
    for (const s of [-1, 1]) {
      b(iron, x + s * size * .39, y, z + .34, .23, .11, .06);
      b(iron, x, y + s * size * .39, z + .34, .11, .23, .06);
    }
    b(iron, x - .34, y + .24, z + .36, .78, .17, .08);
    b(iron, x + .14, y - .25, z + .38, .15, .79, .08);
  }

  if (o.id === 'city-civic-hall') {
    const cz = -d * .14;
    b(0x687a78, 0, h + .96, cz, w * .62, 1.52, d * .57);
    b(stone, 0, h + 2.65, cz, 13.8, 3.0, 13.8);
    // Stepped octagonal copper dome, drum, lantern and gilded finial.
    for (let tier = 0; tier < 6; tier++) {
      const radius = 7.7 - tier * .93, y = h + 4.68 + tier * .91;
      const metal = tier % 2 ? 0x61998d : copper;
      b(metal, 0, y, cz, radius * 2, .98, radius, 0, 0, Finish.copper);
      for (const side of [-1, 1]) b(metal, 0, y, cz + side * radius * .75, radius * 2, .98, radius * .5,
        0, 0, Finish.copper, [.5, 1, 0, 0, side > 0 ? 'front' : 'back']);
    }
    b(stone, 0, h + 10.6, cz, 2.5, 2.8, 2.5); b(0xe2bd74, 0, h + 13.2, cz, .38, 2.5, .38);
    const front = d / 2 + .52;
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const x = s * (4 + i * 4.4);
      b(0xa7aa98, x, 4.7, front, 1.15, 9.3, 1.2);
      b(stone, x, 9.25, front, 1.8, .6, 1.7);
    }
    for (let i = 0; i < 4; i++) b(stone, 0, 10 + i * .65, front, w * .70 - i * 5, .7, 2.6);
    clock(0, h + 2.55, cz + 7, 3.25);
    return;
  }
  if (o.id === 'city-ferry-terminal') {
    // Glazed train-shed barrel roof, raised seam ribs and an end clock.
    const z = -d * .10, length = w * .77;
    const spans = [.70, .65, .51, .27, .02], rises = [0, 1.64, 2.70, 3.40, 3.68];
    for (let tier = 0; tier < 4; tier++) {
      const depth = d * spans[tier], rise = rises[tier + 1] - rises[tier], y = h + .2 + rises[tier] + rise / 2;
      const profile: RoofProfile = [1, spans[tier + 1] / spans[tier], 0, 0];
      b(tier % 2 ? 0x699b9b : 0x4d8086, 0, y, z, length, rise, depth, .10, 0, Finish.skylight, profile);
      for (let x = -length / 2 + .7; x < length / 2; x += 4.1) b(0x2e5059, x, y + .07, z, .22, rise, depth + .18, 0, 0, Finish.paint, profile);
    }
    for (const s of [-1, 1]) b(stone, s * (length / 2 + .25), h + 1.55, z, 1.15, 3.25, d * .64);
    b(0x366769, 0, 4.55, d / 2 + .8, w * .84, .62, 2.7);
    b(0xe9bb74, 0, 4.32, d / 2 + 2.12, w * .79, .13, .13, .8);
    clock(w * .32, h + 2.25, d * .26, 3.35);
    return;
  }
  if (o.id === 'dock-office') {
    const center = -d * .20;
    b(iron, 0, h + .62, center, w * .66, 1, d * .48);
    b(0x749da3, 0, h + 1.75, center, w * .62, 1.58, d * .43, .12, 0, Finish.skylight);
    b(0x9db0a4, 0, h + 2.68, center, w * .70, .36, d * .53);
    for (let x = -w * .30; x <= w * .30; x += 2.4) b(iron, x, h + 1.78, center + d * .22, .15, 1.65, .16);
    const x = w * .20;
    b(0xd2c3a0, x, h + 5.1, center, .23, 4.8, .23);
    b(0x8fa09c, x, h + 6.4, center, 4, .12, .18);
    for (let i = 0; i < 3; i++) {
      b(i === 1 ? 0xd6b263 : 0xaf5f4b, x + 1 - i * .07, h + 5.73 - i * .47, center, 1.38, .48, .12);
      b(i === 1 ? 0x486b80 : 0xe0d4b5, x + 1.55 - i * .07, h + 5.73 - i * .47, center, .35, .48, .15);
    }
    return;
  }
  if (o.kind === 'warehouse' || o.kind === 'garage') {
    const z = -d * .16, cover = Math.min(d * .62, d - 10), base = h + .22;
    if (district === 'switchyard') {
      const count = Math.max(2, Math.round(w / 9)), pitch = w * .89 / count, rise = Math.min(pitch * .51, 4);
      for (let i = 0; i < count; i++) {
        const x = (i + .5 - count / 2) * pitch;
        b(i % 2 ? 0x798e93 : slate, x, base + rise / 2, z, pitch, rise, cover, 0, 0, Finish.zinc, [0, 1, .49, 0]);
        b(glass, x + pitch * .49, base + rise / 2, z, .15, rise - .28, cover - .36, .1, 0, Finish.skylight);
        b(iron, x + pitch * .49, base + rise, z, .30, .17, cover + .16);
      }
    } else {
      // Boat loft and lower lean-to leave a clear strip for the original roof sign.
      const width = w * .54, x = -w * .16, rise = Math.min(4.8, width * .26);
      b(0x6e7f80, x, base + rise * .32, z, width, rise * .64, cover, 0, 0, Finish.zinc, [.65, 1, 0, 0]);
      b(0x82918c, x, base + rise * .82, z, width * .65, rise * .36, cover, 0, 0, Finish.zinc, [0, 1, 0, 0]);
      b(0x8e6551, w * .265, base + rise * .24, z + cover * .09, w * .30, rise * .48, cover * .76, 0, 0, Finish.tile, [0, 1, -.49, 0]);
      b(iron, x, base + rise + .07, z, .32, .17, cover + .15);
    }
    if (district === 'switchyard' || o.id === 'city-ship-repair') {
      const z = -d * .32, x = -w * .36;
      b(0x54483f, x, h + 2.4, z, 1.45, 4.5, 1.45);
      b(0xac794d, x, h + 5.2, z, 1.22, 2.1, 1.22);
      b(0x383e40, x, h + 6.3, z, 1.5, .4, 1.5);
      for (let i = 0; i < 4; i++) b(0xecae53, -w * .37 + i * .68, 3.8, d / 2 + .24, .39, 1.5, .12);
    }
  } else if (o.kind === 'club') {
    const flagship = o.id === 'city-blackglass-palace', neon = flagship ? 0xff668b : 0x70c4db;
    const width = Math.min(w * .78, 30), front = d / 2 + .75;
    for (let step = 0; step < 3; step++) {
      b(step === 1 ? 0xd0a26c : 0x55455a, 0, 4.7 + step * .46, front, width - step * 1.6, .52, 3.8 - step * .45);
      b(step === 1 ? 0xffbd69 : neon, 0, 4.66 + step * .46, front + 1.92 - step * .225, width - step * 1.6, .12, .14, 1.4);
    }
    for (let x = -width / 2 + .6; x < width / 2; x += 1.1) b(0xffcf81, x, 4.47, front + 1.55, .28, .24, .28, 1.4);
    const bladeX = -w * .34, bladeZ = d * .28;
    for (let step = 0; step < 3; step++) {
      const rise = (flagship ? 9.4 : 5.2) - step * 1.5;
      b(0x495161, bladeX + step * 1.18, h + rise / 2, bladeZ, 1.2, rise, 2.2);
      b(step === 1 ? 0xffc172 : neon, bladeX + step * 1.18, h + rise / 2, bladeZ + 1.12, .28, rise - .25, .13, 1.7);
    }
    if (flagship) for (let step = 0; step < 4; step++) {
      const width = w * .63 - step * 5;
      b(0x6f4f65, 0, h + .7 + step * 1.22, -d * .18, width, 1.35, d * .51 - step * 2.7);
      const depth = d * .51 - step * 2.7;
      for (const s of [-1, 1]) {
        b(step % 2 ? 0xd5a076 : neon, 0, h + 1.3 + step * 1.22, -d * .18 + s * depth / 2, width + .15, .15, .18, step % 2 ? .1 : .9);
        b(step % 2 ? 0xd5a076 : neon, s * width / 2, h + 1.3 + step * 1.22, -d * .18, .18, .15, depth, step % 2 ? .1 : .9);
      }
    }
  } else if (o.kind === 'diner') {
    for (const s of [-1, 1]) {
      b(0x6e999d, s * (w / 2 - .65), h + .46, 0, .98, .68, d - .5);
      b(0xff9469, s * (w / 2 - .65), h + .85, 0, .65, .16, d - .55, 1.5);
    }
    b(0x5a9093, 0, h + .76, -d * .14, w * .76, 1.15, d * .23, 0, 0, Finish.skylight);
    b(0x9fc1af, 0, h + 1.36, -d * .14, w * .72, .15, d * .20);
    for (let dx = -w * .44; dx < w * .45; dx += 1.2) b(Math.round((dx + w * .44) / 1.2) % 2 ? 0x385255 : 0xd1cdc0, dx, 1.35, d / 2 + .85, 1.16, .55, .06);
    b(0xff7e58, 0, 4.98, d / 2 + 2.6, w, .17, .16, 1.5);
  } else if (district === 'crown-hill') {
    const length = d * .57, center = -d * .15;
    b(slate, 0, h + 1.79, center, w * .89, 3.18, length, 0, 0, Finish.slate, [.69, .61, 0, 0]);
    b(slate, 0, h + 3.89, center, w * .89 * .69, 1.02, length * .61, 0, 0, Finish.slate, [.81, .05, 0, 0]);
    for (const s of [-1, 1]) {
      b(stone, s * w * .27, h + 1.22, center + length * .40, 2.8, 2.25, 1.8);
      b(0x9bc0c4, s * w * .27, h + 1.37, center + length * .40 + .92, 1.7, 1.36, .08, .12);
      b(copper, s * w * .27, h + 2.69, center + length * .40, 3.25, .89, 2.25, 0, 0, Finish.copper, [0, 1, 0, 0]);
    }
    if (o.id === 'city-crown-headquarters') {
      for (let i = 0; i < 3; i++) b(i === 2 ? copper : stone, 0, h + 3.7 + i * 1.15, -d * .16, 14 - i * 3.6, 1.35, 13 - i * 3.2);
      b(0xddbc7a, 0, h + 9, -d * .16, .22, 4.6, .22);
    }
  } else if (o.kind === 'rowhouse') {
    const x = (variant % 2 ? 1 : -1) * w * .17, z = -d * .21;
    b(variant % 2 ? 0x875b4b : 0x696554, x, h + 1.36, z, w * .40, 2.6, d * .31, 0, 0, Finish.brick);
    b(slate, x, h + 3.44, z, w * .42, 1.72, d * .34, 0, 0, Finish.slate, [0, 1, 0, 0]);
    for (const s of [-1, 1]) {
      b(0x925b45, s * w * .34, h + 1.42, -d * .32, 1.05, 2.8, 1.3);
      b(0xba876a, s * w * .34, h + 2.87, -d * .32, 1.36, .28, 1.56);
    }
    const canopy = Math.min(w * .65, 9.4), fabric = [0x9c5045, 0x457b78, 0x687b91, 0xb38752][variant % 4];
    for (let i = 0; i < 7; i++) b(i % 2 ? 0xd0bd98 : fabric, (i - 3) * canopy / 7, 2.92, d / 2 + .92, canopy / 7, .34, 1.75);
  } else {
    const bw = w * .62, bd = d * .44, center = -d * .16;
    b(iron, 0, h + .5, center, bw + .5, .7, bd + .55);
    b(variant % 2 ? 0x587b82 : 0x769193, 0, h + 1.75, center, bw, 2.1, bd, 0, 0, Finish.glass);
    b(0x83908c, 0, h + 2.96, center, bw + .64, .3, bd + .65, 0, 0, Finish.roof);
    for (let x = -bw / 2 + .5; x < bw / 2; x += 3.4) b(iron, x, h + 1.77, center + bd / 2 + .04, .18, 2.2, .12);
    if (district === 'municipal-core') {
      for (let y = 4.4; y < h - .7; y += 6.5) b(0xa6ae9f, 0, y, 0, w + .26, .28, d + .26);
    }
  }
}
