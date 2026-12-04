import type { CityDistrictId } from '../city-content';
import type { Collider } from '../world';
import { addressSeed } from '../urban-plan';
import { Finish, type FinishId } from './city-surfaces';
import type { CityBox } from './district-architecture';
import type { Part } from './building-parts';
import { mulchBed, perennialFlowers, plantedShrub, sedgeTuft } from './planting-details';

/** Flush surfaces occupy the bay that was taken out of this particular building. */
export function dressCourt(box: CityBox, site: Collider, district: CityDistrictId): void {
  const court = site.court;
  if (!court) return;
  const sideways = court.width < court.depth, long = Math.max(court.width, court.depth) - .32;
  const short = Math.min(court.width, court.depth) - .32, seed = addressSeed(site.id);
  function inlay(x: number, z: number, width: number, depth: number, top: number, color: number, finish: FinishId, angle = 0): void {
    // Measure the inlay after rotation so its corners stay within the paving.
    const cos = Math.abs(Math.cos(angle)), sin = Math.abs(Math.sin(angle));
    const span = width * cos + depth * sin, run = width * sin + depth * cos;
    const fit = Math.min(1, long / span, short / run);
    const maxX = Math.max(0, (long - span * fit) / 2), maxZ = Math.max(0, (short - run * fit) / 2);
    const u = Math.max(-maxX, Math.min(maxX, x)), v = Math.max(-maxZ, Math.min(maxZ, z));
    box(color, court!.x + (sideways ? v : u), top - .009, court!.z + (sideways ? -u : v),
      width * fit, .018, depth * fit, 0, (sideways ? Math.PI / 2 : 0) + angle, finish);
  }
  const offset = (seed & 1 ? 1 : -1) * short * .24;
  if (district === 'crown-hill') {
    const lawn = (seed & 4) === 0;
    inlay(0, 0, long, short, .138, lawn ? 0x778660 : 0x9b947e, lawn ? Finish.lawn : Finish.setts);
    inlay(-long * .12, 0, 1.45, short, .165, 0xaa9c81, Finish.terrace);
    if (!lawn) {
      inlay(long * .19, offset, long * .48, short * .33, .155, 0x657852, Finish.lawn);
      inlay(-long * .31, -offset, long * .29, short * .36, .155, 0x778564, Finish.lawn);
    }
  } else if (district === 'blackglass') {
    inlay(0, 0, long, short, .14, seed & 8 ? 0x62585d : 0x5d6268, Finish.terrace);
    // A pair of stepped brass inlays lead from the sidewalk to a small tessellated dance floor.
    for (const s of [-1, 1]) {
      inlay(-long * .19, s * short * .32, long * .54, .15, .162, 0xc5a375, Finish.copper);
      inlay(long * .08, s * short * .21, .15, short * .25, .163, 0xc5a375, Finish.copper);
    }
    const tile = Math.min(short * .62, long * .23 * Math.SQRT2);
    inlay(long * .27, 0, tile, tile, .159, 0xc5ac8d, Finish.terrace, Math.PI / 4);
    inlay(long * .27, 0, tile * .65, tile * .65, .181, 0x627577, Finish.terrace, Math.PI / 4);
  } else if (district === 'municipal-core') {
    inlay(0, 0, long, short, .141, 0xa6a795, Finish.terrace);
    for (const s of [-1, 1]) inlay(0, s * short * .33, long * .95, .22, .164, 0x677d7c, Finish.setts);
    for (const x of [-.24, .18]) inlay(long * x, 0, .52, short, .171, 0xb8b5a3, Finish.limestone);
  } else if (district === 'low-ward') {
    inlay(0, 0, long, short, .142, seed & 8 ? 0x936b57 : 0x807a6c, Finish.setts);
    inlay(0, offset, long, .27, .166, 0x565c58, Finish.terrace);
    if (seed % 3 === 0) {
      inlay(-long * .19, -offset * .53, long * .29, short * .39, .160, 0xb7a17c, Finish.terrace);
      inlay(-long * .19, -offset * .53, long * .25, short * .28, .181, 0x916350, Finish.tile);
    }
  } else {
    inlay(0, 0, long, short, .138, seed & 8 ? 0x706d61 : 0x66716b, Finish.setts);
    if (district === 'switchyard') {
      // Courtyard drainage is a single slotted channel. Paired shiny strips looked like disconnected railways.
      inlay(0, offset, long, .32, .160, 0x354842, Finish.paint);
      for (let x = -long / 2 + .18; x < long / 2; x += .8) inlay(x, offset, .075, .27, .170, 0x7a8778, Finish.paint);
    } else {
      const length = Math.min(2.5, short * .61);
      for (let i = 0; i < 4; i++) inlay(long * .28 - i * .92, 0, .35, length, .165, 0xb49d6d, Finish.paint, -.44);
    }
  }
  // Street-side courts have a sheltered edge. Put material left over from
  // deliveries and repairs there, keeping the working centre of the court open.
  const edge = short*.34, along = ((seed>>>10)%2 ? .22 : -.22)*long;
  if (district === 'crown-hill') {
    if ((seed&3)===0) inlay(along,edge,1.64,.75,.173,0x8a8b76,Finish.terrace);
  } else if (district === 'switchyard' || district === 'breakwater') {
    inlay(along,edge,3.15,Math.min(1.65,short*.32),.176,0x4b4b43,Finish.grime,-.065);
    inlay(along-.55,edge-.16,1.45,.48,.186,0x555449,Finish.grime,.19);
    // Abraded pallet runners, unequal lengths from dragging a loaded skid.
    for (const side of [-1,1]) inlay(along+1.7,edge+side*.31,side>0?2.3:1.72,.09,.186,0x9a8a71,Finish.roadPaint,-.09);
  } else if (district === 'low-ward' || district === 'blackglass') {
    inlay(along,edge,2.32,Math.min(1.15,short*.28),.171,0x665e53,Finish.grime,-.17);
    const card = district==='low-ward';
    inlay(along-.33,edge,.95,.66,.19,card?0xa88b64:0x8e8688,Finish.paint,.16);
    inlay(along-.33,edge,.13,.62,.205,card?0xc2ae87:0xb5a3a0,Finish.paint,.16);
    inlay(along+.34,edge+.07,.51,.35,.19,0xb1ab99,Finish.paint,-.36);
    inlay(along+.34,edge+.07,.34,.07,.201,0x677472,Finish.paint,-.36);
    if (seed&8) inlay(along+1.22,edge-.25,.22,.32,.185,0x918060,Finish.paint,.62);
  } else {
    // One cut and reinstated section of civic paving, with a saw-cut joint.
    inlay(along,edge,2.35,.76,.176,0x747e76,Finish.terrace);
    inlay(along+1.11,edge,.075,.76,.187,0x666d66,Finish.paint);
  }
}

export function gardenFeature(box: CityBox, o: Collider): void {
  const { x, z, width: w, depth: d, height: h } = o;
  const bx = Math.floor(x / 80), bz = Math.floor(z / 80);
  const side = x < bx * 80 + 40 ? 0 : 1;
  const seed = addressSeed(bx + '/' + bz) + side * 2, style = seed % 5;
  const piece: Part = (dx, dz, width, depth, bottom, top, color, finish = Finish.paint, profile, glow = 0, yaw = 0) =>
    box(color, x + dx, (top + bottom) / 2, z + dz, width, top - bottom, depth, glow, yaw, finish, profile);
  function raisedBed(color: number, finish: FinishId): number {
    // Planting has a real soil level below its coping. Returning this level
    // keeps stems, mulch and stonework in contact on the taller troughs.
    const edge = .23, ground = h - .08;
    piece(0, 0, w - .08, d - .08, .05, .16, 0x6c7564, Finish.curb);
    for (const sign of [-1, 1]) {
      piece(0, sign * (d / 2 - edge / 2), w, edge, .15, h, color, finish);
      piece(sign * (w / 2 - edge / 2), 0, edge, d - edge * 2, .15, h, color, finish);
      piece(0, sign * (d / 2 - .145), w, .29, h, h + .10, 0xb6ad91, Finish.curb);
      piece(sign * (w / 2 - .145), 0, .29, d - .58, h, h + .10, 0xb6ad91, Finish.curb);
    }
    mulchBed(piece, 0, 0, w - edge * 2, d - edge * 2, ground, seed);
    return ground;
  }
  if (style === 0) {
    // An octagonal reflecting trough with a lip and a submerged central spillway.
    const basin = (scale: number, bottom: number, top: number, color: number, finish: FinishId) => {
      piece(0, 0, w * scale, d * .44 * scale, bottom, top, color, finish);
      for (const s of [-1, 1]) piece(0, s * d * .36 * scale, w * scale, d * .28 * scale, bottom, top, color, finish,
        [.62, 1, 0, 0, s > 0 ? 'front' : 'back']);
    };
    basin(1, .05, h, 0xb9b49b, Finish.limestone);
    basin(.86, h, h + .06, 0x4c8180, Finish.copper);
    piece(0, 0, w * .12, d * .55, h + .04, h + .40, 0x819a8f, Finish.copper);
  } else if (style === 1 || style === 3) {
    const ground = raisedBed(style === 1 ? 0x947562 : 0xa5a28c, style === 1 ? Finish.brick : Finish.limestone);
    if (style === 1) {
      for (let i = 0; i < 5; i++) {
        const dx = (i - 2) * w * .155, dz = (i % 2 ? -.16 : .16) * d;
        const radius = Math.min(w * .09, d * .19), plantSeed = seed + i * 59;
        plantedShrub(piece, dx, dz, ground, radius, .47 + i % 2 * .13, plantSeed);
        perennialFlowers(piece, dx, dz, ground + .04, radius * .72, .72 + i % 2 * .17,
          plantSeed, [0xb99787, 0xc7b38b, 0xa39bac][i % 3]);
      }
      for (const sign of [-1, 1]) sedgeTuft(piece, sign * w * .30, -sign * d * .22, ground,
        Math.min(w * .10, d * .13), .61, seed + sign * 31);
    } else {
      for (const sign of [-1, 1]) {
        plantedShrub(piece, sign * w * .23, -sign * d * .055, ground,
          Math.min(w * .18, d * .30), sign < 0 ? 1.65 : 2.15, seed + sign * 71, true);
        sedgeTuft(piece, sign * w * .29, d * .30, ground, Math.min(.55, d * .12), .65, seed + sign * 41);
      }
    }
  } else if (style === 2) {
    piece(0, 0, w, d, .05, Math.min(.38, h), 0x9e9c84, Finish.setts);
    for (const s of [-1, 1]) piece(s * w * .30, 0, w * .11, d * .38, .36, h + .24, 0x747e72);
    piece(0, 0, w * .85, d * .44, h + .22, h + .56, 0xaaa997, Finish.limestone);
    piece(0, -d * .15, w * .85, d * .09, h + .55, h + 1.12, 0x927962, Finish.weatherboard);
  } else {
    const ground = raisedBed(0x949888, Finish.limestone);
    // Faceted stones settle into mulch, with shaded basal fragments and plants
    // around their feet. Roof-slate material previously put tile seams on rocks.
    piece(-w * .22, d * .04, w * .31, d * .43, ground - .035, ground + .72,
      0x7d8675, Finish.paint, [.46, .62, .14, 0], 0, -.14);
    piece(w * .13, -d * .08, w * .28, d * .37, ground - .035, ground + 1.28,
      0x92958b, Finish.paint, [.52, .43, -.14, .09], 0, .16);
    piece(w * .22, d * .14, w * .16, d * .20, ground - .025, ground + .43,
      0x737c6c, Finish.paint, [.69, .53, -.09, .03], 0, -.25);
    for (const sign of [-1, 1]) {
      sedgeTuft(piece, sign * w * .30, -sign * d * .28, ground,
        Math.min(.58, d * .13), sign < 0 ? .73 : .57, seed + sign * 31);
      plantedShrub(piece, sign * w * .11, sign * d * .30, ground,
        Math.min(.52, d * .12), .39, seed + sign * 17, true);
    }
  }
}
