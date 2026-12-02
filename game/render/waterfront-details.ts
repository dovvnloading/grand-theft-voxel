import type { CityBox } from './district-architecture';
import { Finish } from './city-surfaces';

/** Working details stay beyond the playable quay edge, where the existing boundary already blocks travel. */
export function buildWaterfrontDetails(box: CityBox, piers: readonly number[], bounds: { minX: number; maxX: number; maxZ: number }): void {
  const edge = bounds.maxZ;
  // Rubber fenders and their galvanized brackets sit on the wet face of the seawall.
  for (let x = bounds.minX + 9; x < bounds.maxX - 5; x += 14) {
    if (piers.some(pier => Math.abs(pier - x) < 10)) continue;
    box(0x8b8773, x, .11, edge + 1.63, 2.1, .24, .32);
    for (const dx of [-.59, 0, .59]) box(0x1e3032, x + dx, -.83, edge + 1.86, .48, 1.92, .38);
    box(0x4f605d, x, -1.46, edge + 1.97, 2, .16, .16);
  }
  for (const x of piers) {
    // Steel transition plates visibly join the quay cap to the first timber deck boards.
    box(0x6d7c79, x, .414, edge + 1.35, 14.45, .028, 1.3);
    for (const dx of [-6.3, -3.1, 0, 3.1, 6.3]) box(0xb0ad91, x + dx, .436, edge + 1.35, .14, .018, .14);
    for (const side of [-1, 1]) {
      for (const z of [121, 138]) {
        // A squat mooring cleat, fixed to its plate, with two short horns.
        box(0x485a57, x + side * 5.85, .45, z, 1.35, .10, .72);
        for (const dx of [-.36, .36]) box(0x5f6d61, x + side * 5.85 + dx, .63, z, .23, .34, .24);
        box(0x8b8b70, x + side * 5.85, .81, z, 1.25, .17, .28);
      }
      // Repeated small fasteners follow the actual board pitch, not a floating texture.
      for (let z = 114; z < 150; z += 2.4) {
        for (const dx of [-.14, .14]) box(0x373f39, x + side * 5.3 + dx, .409, z, .075, .018, .075);
      }
      // Fender beams protect the pier pilings at the waterline.
      box(0x293e3d, x + side * 7.19, -.32, 132, .28, .55, 31);
      box(0x8a8063, x + side * 7.23, -.05, 132, .14, .11, 30.8);
    }
  }
  // Harbor escape ladders are mounted to the wall; their submerged rungs continue below the tide.
  for (const x of [-409, -191, 31, 318, 486]) {
    if (piers.some(pier => Math.abs(pier - x) < 9)) continue;
    for (const side of [-1, 1]) box(0xa19a76, x + side * .42, -.73, edge + 1.96, .12, 2.9, .14);
    for (let y = -1.96; y < .65; y += .34) box(0x8a967d, x, y, edge + 2.03, .91, .095, .16);
    box(0x273d3f, x + 1.3, -.42, edge + 1.59, .55, 2.6, .08);
    for (let i = 0; i < 9; i++) box(i % 3 ? 0xa7b8a3 : 0xe0cc92, x + 1.3, .66 - i * .26, edge + 1.65, i % 3 ? .25 : .44, .075, .045);
  }
}

/** Freighter fittings use the same local coordinates as its existing hull and container deck. */
export function dressFreighter(box: CityBox): void {
  for (const side of [-1, 1]) {
    box(0x9c7350, 0, -.84, side * 8.035, 57.8, .34, .07);
    box(0x738578, 0, 1.73, side * 7.36, 54, .16, .15);
    for (let x = -26; x <= 27; x += 3.5) box(0x6f8176, x, 2.15, side * 7.36, .10, 1, .10);
    box(0x95a18c, 0, 2.63, side * 7.36, 54, .09, .10);
    for (const x of [-27, 15]) {
      box(0x394c48, x, 1.8, side * 5.6, 1.4, .3, 1);
      for (const dx of [-.42, .42]) box(0x9b9b7d, x + dx, 2.1, side * 5.6, .25, .55, .28);
    }
    // Port and starboard navigation lamps, modest enough to remain fittings rather than beacons.
    box(0x243e43, 23, 8.57, side * 6.25, .68, .3, .56);
    box(side > 0 ? 0xc8644e : 0x77ad90, 23, 8.76, side * 6.25, .39, .13, .36, .45);
  }
  box(0x889987, 23, 10.3, -2.8, .16, 3.5, .16);
  box(0x889987, 23, 11.8, -2.8, 3.1, .12, .14);
  box(0xdbcfa5, 23, 12.15, -2.8, .24, .32, .24, .45);
  for (const z of [-1.8, 1.8]) box(0x5c7067, 24, 7.57, z, 5.8, .12, .15);
  box(0x405750, 28, 8.04, 0, 1.5, .10, 2.1, 0, 0, Finish.paint);
}
