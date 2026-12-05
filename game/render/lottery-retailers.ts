import { LOTTERY_RETAILERS, type LotteryRetailer } from '../lottery-retailers';
import type { CityBox } from './district-architecture';
import { Finish, type FinishId } from './city-surfaces';

type Sign = (text: string, x: number, y: number, z: number, w: number, h: number,
  color: string, background?: string, flat?: boolean) => unknown;
type Pool = (x: number, z: number, color: number, size?: number, strength?: number, stretch?: number, height?: number) => void;
type LocalLabel = (text: string, x: number, y: number, z: number, w: number, h: number,
  color?: string, background?: string, flat?: boolean) => unknown;
const C = { ink: 0x293b3d, cream: 0xe1d8bd, steel: 0x9daaa3, asphalt: 0x424b49,
  glass: 0x587c79, rubber: 0x27332f, concrete: 0xa6a58d, gold: 0xd5b879, paper: 0xe9dfc6 };
const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

export interface LotteryCanopy {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly base: number;
  readonly height: number;
  readonly parts: readonly Parameters<CityBox>[];
}

/** Retailers share the city's spatial batches, weather finishes and light field.
 * Substantial fixtures use the data registry's matching physical footprints. */
export function buildLotteryRetailers(box: CityBox, structure: CityBox, sign: Sign, pool: Pool): readonly LotteryCanopy[] {
  const canopies: LotteryCanopy[] = [];
  for (const shop of LOTTERY_RETAILERS) {
    const { x, z } = shop.block, f = shop.footprint, roof = f.height;
    const b: CityBox = (color, dx, y, dz, w, h, d, glow, yaw, finish, profile) =>
      box(color, x + dx, y, z + dz, w, h, d, glow, yaw, finish, profile);
    const label: LocalLabel = (text, dx, y, dz, w, h, color = '#f0e2bf', background = hex(shop.color), flat = false) =>
      sign(text, x + dx, y, z + dz, w, h, color, background, flat);

    // The delivery bay is separate from the door, with room to turn toward the street.
    b(C.asphalt, 0, .108, 4.2, 56, .045, 49, 0, 0, Finish.asphalt);
    b(0x8c927f, 0, .14, -5.1, 29, .07, 5.8, 0, 0, Finish.paving);
    b(0xc8bf9d, 0, .181, -6.55, 4.2, .02, 1.35, 0, 0, Finish.paving);
    for (const dx of [-2.05, 2.05]) b(shop.accent, dx, .19, -6.55, .08, .025, 1.25, 0, 0, Finish.roadPaint);
    for (let dz = -2; dz < 28; dz += 3.1) for (const dx of [-2.4, 2.4])
      b(0xb3b395, dx, .15, dz, .08, .018, 1.1, 0, 0, Finish.roadPaint);
    for (const dx of [17.4, 24.6]) b(C.gold, dx, .15, 20, .13, .018, 11.8, 0, 0, Finish.roadPaint);
    b(C.gold, 21, .15, 14.15, 7.3, .018, .13, 0, 0, Finish.roadPaint);
    label('PRIZE HANDOVER', 21, .166, 25.2, 6.6, .77, '#d5c39b', '#424b49', true);
    label('KEEP CLEAR', 0, .167, 25.5, 4.2, .85, '#d5c39b', '#424b49', true);
    for (const dx of [-12, 0, 12]) b(0x343f3c, dx, .147, -5, .018, .008, 5.3, 0, 0, Finish.paving);
    for (const dz of [-1.4, 26.7]) {
      b(C.ink, -17.4, .137, dz, 2.8, .02, .42, 0, 0, Finish.steel);
      for (let slot = 0; slot < 13; slot++) b(C.steel, -18.65 + slot * .205, .153, dz, .035, .012, .34, 0, 0, Finish.steel);
    }

    // Glazing and the central doorway face the exact VenueDefinition threshold.
    structure(shop.color, f.x, roof / 2, f.z, f.width, roof, f.depth, 0, 0, Finish.brick);
    b(0xb9b39a, 0, .4, -16, 26.3, .8, 16.3, 0, 0, Finish.limestone);
    b(shop.color, 0, roof - .5, -16, 26.2, 1, 16.15, 0, 0, Finish.paint);
    structure(0x475950, f.x, roof + .12, f.z, 26.6, .26, 16.6, 0, 0, Finish.roof);
    for (const dx of [-13.15, 13.15]) b(C.cream, dx, roof + .35, -16, .24, .42, 16.65, 0, 0, Finish.limestone);
    for (const dz of [-24.15, -7.85]) b(C.cream, 0, roof + .35, dz, 26.55, .42, .24, 0, 0, Finish.limestone);
    for (const dx of [-12.65, 12.65]) {
      b(C.cream, dx, 2.1, -7.82, .48, 4.1, .35, 0, 0, Finish.limestone);
      b(0x5a655b, dx, .51, -7.63, .59, 1, .18, 0, 0, Finish.limestone);
    }
    for (const dx of [-7.7, 7.7]) {
      b(C.ink, dx, 2.2, -7.8, 8.7, 2.87, .20, 0, 0, Finish.steel);
      b(C.glass, dx, 2.22, -7.66, 8.35, 2.55, .10, .1, 0, Finish.glass);
      for (const mullion of [-2.75, 0, 2.75]) b(C.cream, dx + mullion, 2.2, -7.58, .10, 2.7, .10, 0, 0, Finish.zinc);
      b(C.cream, dx, 1.11, -7.51, 8.7, .11, .35, 0, 0, Finish.zinc);
      for (let shelf = 0; shelf < 2; shelf++) {
        b(0x899285, dx, 1.4 + shelf * .62, -7.5, 8.3, .075, .22, 0, 0, Finish.paint);
        for (let item = 0; item < 14; item++) {
          const sx = dx - 3.78 + item * .58, color = [shop.accent, 0x9e6759, 0x829b7b, 0xc0ad80][(item + shelf) % 4];
          b(color, sx, 1.66 + shelf * .62, -7.49, .30 + item % 2 * .06, .41, .18);
          b(C.paper, sx, 1.65 + shelf * .62, -7.389, .21, .09, .025);
        }
      }
      b(0xffdda1, dx, 3.49, -7.45, 7.7, .045, .08, .45);
    }
    b(C.ink, 0, 1.77, -7.77, 3.55, 3.35, .20, 0, 0, Finish.steel);
    for (const side of [-1, 1]) {
      b(0x92a99a, side * .83, 1.78, -7.64, 1.55, 3.05, .06, .1, 0, Finish.glass);
      b(C.cream, side * 1.7, 1.8, -7.5, .13, 3.45, .13, 0, 0, Finish.zinc);
      b(C.steel, side * .24, 1.43, -7.47, .07, .65, .13, 0, 0, Finish.steel);
    }
    b(C.cream, 0, 3.52, -7.51, 3.55, .15, .17, 0, 0, Finish.zinc);
    b(C.cream, 0, .20, -7.33, 3.64, .08, .70, 0, 0, Finish.paving);
    b(C.ink, 0, .26, -7.23, 2.94, .025, .48, 0, 0, Finish.paint);
    for (let bar = 0; bar < 16; bar++) b(C.steel, -1.35 + bar * .18, .28, -7.23, .025, .008, .43, 0, 0, Finish.steel);
    label('OPEN · LICENSED LOTTERY RETAILER', 0, 3.03, -7.49, 3, .27, '#dcd4b5', '#304b44');
    label(shop.name.toUpperCase(), 0, 4.43, -7.7, 22.5, .94, '#f2e6c7', hex(shop.color));
    b(shop.accent, 0, 3.83, -7.45, 25.8, .13, .28, .1, 0, Finish.paint);

    // Roof curbs, seams, ductwork and pipe elbows give the low buildings a complete silhouette.
    b(0x2f4540, -7.6, roof + .36, -18.7, 4.4, .39, 3.3, 0, 0, Finish.roof);
    b(0xa1a89a, -7.6, roof + 1.05, -18.7, 3.9, 1.2, 2.8, 0, 0, Finish.zinc);
    b(C.steel, -7.6, roof + 1.69, -18.7, 4.1, .12, 2.99, 0, 0, Finish.zinc);
    for (let vent = 0; vent < 9; vent++) b(C.ink, -9.18 + vent * .39, roof + 1.06, -17.28, .22, .83, .04, 0, 0, Finish.steel);
    b(0x7b877b, -4.95, roof + .60, -18.7, 1.6, .65, 1.1, 0, 0, Finish.zinc);
    for (const dx of [7.5, 9.1]) {
      b(C.steel, dx, roof + .73, -21, .32, 1.15, .32, 0, 0, Finish.zinc);
      b(C.steel, dx + .22, roof + 1.25, -21, .76, .22, .42, 0, 0, Finish.zinc);
      b(0x4b6256, dx, roof + .23, -21, .8, .16, .8, 0, 0, Finish.roof);
    }
    for (let seam = 0; seam < 6; seam++) b(0x5b6d5d, -10 + seam * 4, roof + .263, -16, .045, .015, 14.8, 0, 0, Finish.roof);
    deliveryClutter(b, shop);
    entranceBoard(b, label, shop);
    if (shop.kind === 'gas') canopies.push(fillingStation(b, label, pool, shop));
    else convenienceFrontage(b, label, shop);
    pool(x, f.z + f.depth / 2 + 2, 0xffd9a0, 11, .31, 1.4, 3.6);
    pool(x + 7, f.z + f.depth / 2 + 3, shop.accent, 7, .15, 1, 3.5);
  }
  return canopies;
}

function deliveryClutter(b: CityBox, shop: LotteryRetailer): void {
  for (const side of [-1, 1]) for (let level = 0; level < 2; level++) {
    const dx = -15.7 + side * .60, y = .38 + level * .48;
    b(0x8f7650, dx, y, -17.8, 1.08, .44, 1.8, 0, 0, Finish.weatherboard);
    for (const dz of [-.71, .71]) b(0xbaa179, dx, y, -17.8 + dz, 1.11, .07, .09, 0, 0, Finish.weatherboard);
    for (let bottle = 0; bottle < 3; bottle++) {
      b(0x719284, dx, y + .21, -18.28 + bottle * .48, .19, .27, .19, 0, 0, Finish.glass);
      b(0xa8ac8b, dx, y + .38, -18.28 + bottle * .48, .09, .08, .09, 0, 0, Finish.zinc);
    }
  }
  b(0x455e50, -15.7, .70, -13.7, 1.15, 1.2, 1.15, 0, 0, Finish.paint);
  b(0x728578, -15.7, 1.34, -13.7, 1.2, .12, 1.2, 0, 0, Finish.paint);
  b(C.ink, -15.7, 1.11, -13.09, .77, .15, .045);
  for (const dx of [-16.08, -15.32]) b(C.rubber, dx, .18, -14.08, .19, .30, .16, 0, 0, Finish.paint);
  b(0x879383, 10.7, 1.65, -24.02, 1.9, 1.9, .30, 0, 0, Finish.zinc);
  b(C.steel, 9.5, 2.25, -24.09, .12, 3.4, .12, 0, 0, Finish.zinc);
  b(shop.accent, 10.7, 1.92, -24.20, .40, .30, .03);
}

function entranceBoard(b: CityBox, label: LocalLabel, shop: LotteryRetailer): void {
  for (const side of [-1, 1]) b(0x6b6650, -5.1 + side * .49, .84, -4.3, .10, 1.62, .64, 0, 0, Finish.weatherboard);
  b(shop.color, -5.1, 1.0, -3.96, .98, 1.22, .09, 0, 0, Finish.paint);
  label('LOTTERY', -5.1, 1.28, -3.90, .83, .21);
  label('FORTUNE + ESCAPES', -5.1, .91, -3.90, .84, .15);
  label('TERMINAL INSIDE', -5.1, .64, -3.90, .84, .13);
}

function fillingStation(b: CityBox, label: LocalLabel, pool: Pool, shop: LotteryRetailer): LotteryCanopy {
  const { x, z } = shop.block;
  const parts: Parameters<CityBox>[] = [];
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    b(C.concrete, side * 16.2, .28, 7 + end * 7.5, .72, .35, .72, 0, 0, Finish.limestone);
    b(C.cream, side * 16.2, 2.65, 7 + end * 7.5, .48, 4.9, .48, 0, 0, Finish.steel);
    b(shop.color, side * 16.2, 1.08, 7 + end * 7.5, .50, 1.4, .50, 0, 0, Finish.paint);
  }
  // Only the broad roof panels lift from the view. Fascia, roof edging and
  // structural members remain in the normal city batch around the open canopy.
  const roofLayer = (color: number, y: number, w: number, h: number, d: number, finish: FinishId) => {
    const border = .55;
    for (const side of [-1, 1]) {
      b(color, 0, y, 7 + side * (d - border) / 2, w, h, border, 0, 0, finish);
      b(color, side * (w - border) / 2, y, 7, border, h, d - border * 2, 0, 0, finish);
    }
    parts.push([color, x, y, z + 7, w - border * 2, h, d - border * 2, 0, 0, finish]);
  };
  roofLayer(shop.color, 5.18, 37, .45, 18.6, Finish.paint);
  roofLayer(C.cream, 4.91, 36.3, .15, 18.1, Finish.zinc);
  roofLayer(C.cream, 5.45, 37.2, .12, 18.8, Finish.zinc);
  for (const side of [-1, 1]) b(C.cream, side * 16.2, 4.93, 7, .18, .16, 18.1, 0, 0, Finish.steel);
  for (const offset of [-7.5, 0, 7.5]) b(C.cream, 0, 4.93, 7 + offset, 36.3, .16, .18, 0, 0, Finish.steel);
  for (const end of [-1, 1]) {
    b(shop.accent, 0, 5.10, 7 + end * 9.33, 36.5, .11, .075, .1, 0, Finish.paint);
    if (end > 0) label(shop.name.toUpperCase(), 0, 5.23, 16.36, 24, .28, '#efe2c2', hex(shop.color));
  }
  for (const dx of [-9, 9]) {
    b(0xffd9a0, dx, 4.81, 7, 3.1, .055, .47, .45);
    pool(x + dx, z + 7, 0xffd9a0, 14, .25, 1.5, 4.8);
    b(0xb9b9a5, dx, .24, 7, 2.1, .27, 5.6, 0, 0, Finish.limestone);
    b(0x737d6c, dx, .39, 7, 1.84, .045, 5.32, 0, 0, Finish.paving);
    b(shop.color, dx, 1.01, 7, 1.17, 1.20, 1.17, 0, 0, Finish.paint);
    b(C.cream, dx, 1.89, 7, 1.46, .62, 1.18, 0, 0, Finish.paint);
    b(C.steel, dx, 2.27, 7, 1.51, .13, 1.24, 0, 0, Finish.zinc);
    for (const face of [-1, 1]) {
      b(C.ink, dx, 1.92, 7 + face * .61, 1.04, .34, .045, 0, 0, Finish.glass);
      for (let digit = 0; digit < 4; digit++) {
        b(0xb5d7a1, dx - .34 + digit * .22, 1.96, 7 + face * .64, .12, .025, .018, .45);
        b(0xb5d7a1, dx - .30 + digit * .22, 1.89, 7 + face * .64, .025, .14, .018, .45);
      }
      b(C.ink, dx - .28, 1.42, 7 + face * .61, .33, .06, .035);
      for (const button of [-.12, .20, .46]) b(button < 0 ? 0xbca05b : 0x6f9c78, dx + button, 1.19, 7 + face * .61, .18, .15, .04, 0, 0, Finish.paint);
    }
    // Explicit hose loops, cradles and nozzles stay within the island footprint.
    for (const side of [-1, 1]) {
      b(C.rubber, dx + side * .83, 1.30, 6.7, .10, 1.68, .10, 0, 0, Finish.paint);
      b(C.rubber, dx + side * .92, .49, 7.02, .10, .15, .66, 0, 0, Finish.paint);
      b(C.rubber, dx + side * .90, .94, 7.31, .10, .91, .10, 0, 0, Finish.paint);
      b(shop.accent, dx + side * .77, 1.48, 7.32, .20, .46, .20, 0, 0, Finish.paint);
      b(C.steel, dx + side * .64, 1.78, 7.32, .36, .12, .12, 0, 0, Finish.steel);
      b(C.ink, dx + side * .69, 1.49, 7.32, .10, .23, .25, 0, 0, Finish.paint);
    }
    for (const end of [-1, 1]) {
      b(shop.accent, dx, .59, 7 + end * 3.6, .32, .88, .32, 0, 0, Finish.paint);
      b(C.ink, dx, .74, 7 + end * 3.6, .34, .13, .34, 0, 0, Finish.paint);
    }
    for (const edge of [-1, 1]) b(0xd0c4a0, dx + edge * 2.55, .15, 7, .09, .018, 10.4, 0, 0, Finish.roadPaint);
  }
  b(C.steel, -18.2, .78, -3.4, 2.35, 1.2, 1.25, 0, 0, Finish.zinc);
  b(C.ink, -18.2, 1.39, -3.4, 2.42, .08, 1.30, 0, 0, Finish.paint);
  b(0x749d8d, -18.75, 1.20, -2.73, .69, .35, .07, 0, 0, Finish.paint);
  b(C.cream, -17.65, 1.21, -2.72, .72, .18, .09);
  label('AIR / WATER', -18.2, 1.0, -2.70, 1.95, .18, '#ede2c5', '#4d635b');
  b(C.concrete, -22.7, .30, 19.8, 1.25, .4, .65, 0, 0, Finish.limestone);
  b(C.cream, -22.7, 3.38, 19.8, .42, 6.1, .42, 0, 0, Finish.steel);
  b(shop.color, -22.7, 5.08, 19.8, 5.4, 2.7, .44, 0, 0, Finish.paint);
  b(C.cream, -22.7, 6.5, 19.8, 5.65, .15, .55, 0, 0, Finish.zinc);
  label('FUEL / OPEN', -22.7, 5.99, 20.05, 4.85, .36);
  label('REGULAR  1.49', -22.7, 5.33, 20.05, 4.75, .38, '#e8d7a4', '#2d4440');
  label('PREMIUM  1.69', -22.7, 4.70, 20.05, 4.75, .38, '#e8d7a4', '#2d4440');
  label('LOTTERY INSIDE', -22.7, 4.04, 20.05, 4.75, .29);
  return { id: shop.id, x, z: z + 7, width: 37.2, depth: 18.8, base: 4.835, height: .675, parts };
}

function convenienceFrontage(b: CityBox, label: LocalLabel, shop: LotteryRetailer): void {
  for (const side of [-1, 1]) {
    b(C.cream, side * 7.7, 3.80, -6.85, 8.9, .15, 2, 0, 0, Finish.paint);
    for (let stripe = 0; stripe < 9; stripe++) {
      const dx = side * 7.7 - 3.95 + stripe * .98;
      b(stripe % 2 ? C.cream : shop.color, dx, 3.88, -6.85, .96, .045, 1.99, 0, 0, Finish.paint);
      b(stripe % 2 ? C.cream : shop.color, dx, 3.64, -5.85, .96, .35, .07, 0, 0, Finish.paint);
    }
    for (const dx of [-3.85, 3.85]) b(C.steel, side * 7.7 + dx, 3.65, -6.75, .07, .07, 2, 0, 0, Finish.steel);
  }
  b(C.steel, -9.2, .78, -5.9, 2.1, 1.4, .8, 0, 0, Finish.steel);
  b(C.ink, -9.2, 1.05, -5.46, 1.92, .66, .04);
  for (let paper = 0; paper < 4; paper++) {
    b(C.paper, -9.89 + paper * .46, 1.07, -5.42, .40, .52, .035);
    b(0x738b79, -9.89 + paper * .46, 1.19, -5.39, .31, .10, .01);
    for (let line = 0; line < 3; line++) b(0x7d7b68, -9.89 + paper * .46, .99 + line * .045, -5.39, .30, .012, .01);
  }
  label('THE BAY / TODAY', -9.2, 1.43, -5.40, 1.81, .17, '#dfd6b9', '#415b52');
  for (const side of [-1, 1]) {
    const dx = 10.5 + side * .52;
    b(0x8e7654, dx, .40, -5.9, .95, .55, 1.05, 0, 0, Finish.weatherboard);
    for (let stem = 0; stem < 6; stem++) {
      const sx = dx - .34 + stem % 3 * .31, dz = -6.16 + Math.floor(stem / 3) * .48;
      b(0x6d865d, sx, .78, dz, .045, .65, .045);
      b(stem % 2 ? shop.accent : 0xb78381, sx, 1.05, dz, .25, .18, .25);
      b(0x80965f, sx + .09, .81, dz, .22, .035, .12, 0, .35);
    }
  }
  for (const side of [-1, 1]) b(C.ink, -15.3 + side * 1.25, .4, 1.1, .18, .66, .75, 0, 0, Finish.steel);
  for (let slat = 0; slat < 4; slat++) {
    b(0x99845e, -15.3, .72, .78 + slat * .21, 3.3, .10, .17, 0, 0, Finish.weatherboard);
    b(0x99845e, -15.3, .91 + slat * .045, .65, 3.3, .06, .10, 0, 0, Finish.weatherboard);
  }
  b(C.cream, -22.7, 1.77, 19.8, .24, 3.2, .24, 0, 0, Finish.steel);
  b(shop.color, -22.7, 2.67, 19.8, 3, 1.38, .35, 0, 0, Finish.paint);
  label('STATE OF FORTUNE', -22.7, 2.97, 20, 2.73, .24);
  label('LOTTERY / ESCAPES', -22.7, 2.55, 20, 2.73, .22);
  label('COUNTER INSIDE', -22.7, 2.19, 20, 2.73, .17);
  // The forecourt reads as a working lot: marked bays with wheel stops, planters at the
  // walk's edge, and a bin and bike hoops beside the door.
  // Bays flank the centre aisle and nose in toward the shopfront; the prize handover box stays clear.
  for (const x of [-20, -17, -14, -11, -8, -5, 5, 8, 11, 14]) b(0xd8d2bf, x, .125, 5.5, .14, .02, 5.4, 0, 0, Finish.paint);
  for (const [from, to] of [[-20, -5], [5, 14]]) b(0xd8d2bf, (from + to) / 2, .125, 8.2, to - from + .14, .02, .14, 0, 0, Finish.paint);
  for (const x of [-18.5, -15.5, -12.5, -9.5, -6.5, 6.5, 9.5, 12.5]) b(0xb8b2a2, x, .08, 3.3, 1.6, .14, .22, 0, 0, Finish.paving);
  for (const side of [-1, 1]) {
    b(0x7d6f5c, side * 13.6, .3, -3.2, 3.2, .6, 1.0, 0, 0, Finish.limestone);
    b(0x4d6b3f, side * 13.6, .7, -3.2, 2.9, .34, .78, 0, 0, Finish.foliage);
  }
  b(0x3f4a47, 3.0, .48, -3.4, .62, .95, .62, 0, 0, Finish.steel);
  for (let hoop = 0; hoop < 3; hoop++) b(C.steel, 4.4 + hoop * .75, .45, -3.4, .06, .85, .62, 0, 0, Finish.steel);
}
