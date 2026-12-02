import type { BuildingForm } from '../urban-plan';
import { Finish } from './city-surfaces';
import { BuildingKit, brick, concrete, copper, cross, frontCut, gable, glass, gold, grass, hip, iron, ivory,
  midnight, pyramid, shed, slate, tar, tile, water, whiteTile, wood, zinc } from './building-kit';

export const buildingDesigns = {
  'fish-hall'(k) {
    const bays = k.lot.w > 29 ? 4 : 3, pitch = .91 / bays;
    for (let i = 0; i < bays; i++) {
      const x = (i - (bays - 1) / 2) * pitch, depth = i % 2 ? .66 : .82;
      k.hall(x, -.45 + depth / 2, pitch - .012, depth, .56 + i % 2 * .06, .90 + i % 2 * .10, gable, i % 2 ? zinc : k.roof);
    }
    k.hall(0, .35, .89, .21, .42, .62, cross, copper);
    k.entry(-.16, .52, 'shop', copper);
  },
  'grain-elevator'(k) {
    const count = k.lot.w > 26 ? 3 : 2, step = .63 / count, diameter = Math.min(step * .98, .38 * k.lot.d / k.lot.w);
    const deep = diameter * k.lot.w / k.lot.d;
    for (let i = 0; i < count; i++) for (const z of [-.24, .12]) {
      const x = -.45 + (i + .5) * step, top = .78 + (i + (z > 0 ? 1 : 0)) % 2 * .10;
      k.drum(x, z, diameter, deep, k.base, top, concrete);
      k.drum(x, z, diameter * 1.04, deep * 1.04, top - .045, top + .015, gold);
      k.solid(x, z, diameter * .86, deep * .86, top, top + .14, zinc, pyramid, Math.PI / 4);
    }
    k.deck(.31, -.06, .25, .72, 1.13, brick);
    k.solid(.01, -.12, .72, .075, 1.00, 1.045, iron);
    k.hall(.30, .36, .28, .20, .48, .65, cross, zinc);
    k.entry(.27, .30, 'loading');
  },
  'pilot-house'(k) {
    k.hall(-.04, .19, .83, .39, .53, .77, cross, k.roof);
    k.drum(.20, -.20, .42, .40, k.base, .89, ivory);
    k.drum(.20, -.20, .48, .45, .86, .91, copper);
    k.drum(.20, -.20, .41, .39, .91, 1.08, glass);
    k.solid(.20, -.20, .37, .35, 1.08, 1.26, copper, pyramid, Math.PI / 4);
    k.solid(-.27, -.19, .022, .024, k.base, .99, wood);
    for (let i = 0; i < 3; i++) k.solid(-.22, -.19, .10, .014, .88 - i * .09, .95 - i * .09, i === 1 ? gold : ivory);
    k.entry(-.15, .36, 'porch');
  },
  'ice-plant'(k) {
    k.deck(-.10, -.13, .72, .64, .79, ivory, whiteTile);
    k.hall(.31, .16, .24, .59, .46, .64, shed, k.roof);
    const fans = k.lot.w > 25 ? 3 : 2;
    for (let i = 0; i < fans; i++) {
      const x = -.36 + (i + .5) * .53 / fans, w = Math.min(.19, .45 * k.lot.d / k.lot.w), d = w * k.lot.w / k.lot.d;
      k.drum(x, -.14, w, d, .81, .91, iron);
      k.drum(x, -.14, w * .79, d * .79, .91, .925, concrete);
      for (const yaw of [0, Math.PI / 3, -Math.PI / 3]) k.solid(x, -.14, w * .65, d * .12, .925, .951, iron, undefined, yaw);
    }
    k.solid(-.12, .20, .57, .032, .60, .67, copper);
    k.entry(-.1, .48, 'loading', zinc);
  },
  ropewalk(k) {
    // A long rope shed, a transverse winding house and an open drying deck.
    k.hall(-.23, -.02, .34, .90, .58, .97, gable, tile, brick);
    k.hall(.15, -.30, .50, .29, .69, .91, cross);
    for (const x of [.08, .30]) k.solid(x, .13, .025, .49, k.base, .42, wood);
    for (let j = 0; j < 6; j++) k.solid(.19, -.07 + j * .076, .30, .024, .42, .445, j % 2 ? ivory : wood);
    k.entry(-.22, .31, 'loading');
  },
  'marine-works'(k) {
    k.hall(-.28, -.025, .32, .87, .57, .82, shed, k.roof);
    k.deck(.29, -.21, .25, .41, .71, brick);
    k.solid(.09, .04, .21, .72, k.base + .012, k.base + .035, iron);
    for (const z of [-.24, .24]) {
      for (const x of [-.09, .26]) k.solid(x, z, .036, .052, k.base, .93, gold);
      k.solid(.085, z, .42, .073, .93, 1.04, gold);
    }
    k.solid(.08, 0, .040, .56, .95, 1.0, iron);
    k.entry(-.27, .31, 'loading');
  },
  roundhouse(k) {
    for (let i = -2; i <= 2; i++) {
      const yaw = i * .18, x = i * .156, z = -.13 + Math.abs(i) * .053;
      k.solid(x, z, .165, .51, k.base, .68, brick, undefined, yaw);
      k.solid(x, z, .172, .53, .68, .89, k.roof, gable, yaw);
    }
    k.drum(0, .29, .27, .25, k.base + .008, k.base + .052, iron);
    k.solid(0, .29, .235, .046, k.base + .052, k.base + .081, zinc, undefined, -.29);
    k.entry(.32, .26, 'loading');
  },
  'water-tower'(k) {
    k.hall(-.12, .22, .66, .40, .53, .74, cross, tile, brick);
    const x = .13, z = -.19, w = Math.min(.55, .54 * k.lot.d / k.lot.w), d = w * k.lot.w / k.lot.d;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.solid(x + sx * w * .27, z + sz * d * .27, .044, .046, k.base, .82, iron);
    k.drum(x, z, w * .72, d * .72, .67, .81, k.roof);
    k.drum(x, z, w, d, .81, 1.11, k.roof);
    for (const y of [.84, 1.06]) k.drum(x, z, w * 1.03, d * 1.03, y, y + .024, ivory);
    k.solid(x, z, w * .80, d * .80, 1.11, 1.24, zinc, pyramid, Math.PI / 4);
    k.entry(-.17, .42, 'loading', tile);
  },
  foundry(k) {
    k.hall(-.14, -.08, .61, .74, .68, .86, [.62, 1, .08, 0], zinc, brick);
    k.hall(.23, .28, .40, .32, .48, .70, cross, k.roof, brick);
    for (const [z, top] of [[-.30, 1.1], [-.035, .98]]) k.stack(.32, z, Math.min(.115, .18 * k.lot.d / k.lot.w), k.base, top);
    for (const z of [-.30, -.035]) k.solid(.17, z, .32, .047, .69, .75, copper);
    k.entry(-.17, .49, 'loading', iron);
  },
  substation(k) {
    k.deck(-.29, -.02, .32, .84, .85, brick);
    for (const x of [.065, .32]) for (const z of [-.24, .03, .30]) {
      k.solid(x, z, .15, .16, k.base, .41, concrete);
      for (let i = 0; i < 4; i++) k.drum(x, z, .083 - i * .009, .078 - i * .008, .41 + i * .061, .455 + i * .061, glass);
      k.solid(x, z, .025, .027, .41, .72, copper);
    }
    for (const z of [-.24, .30]) k.solid(.19, z, .31, .023, .70, .74, copper);
    k.hall(-.29, -.13, .22, .33, .87, .96, cross, k.roof, glass, .85);
    k.entry(-.26, .30, 'loading');
  },
  'coal-wharf'(k) {
    for (let i = 0; i < 3; i++) {
      const z = -.30 + i * .25;
      k.solid(-.19, z, .47, .235, k.base, .47, concrete);
      k.solid(-.19, z, .41, .20, .47, .69 + i % 2 * .10, tar, pyramid);
    }
    k.deck(.28, -.25, .25, .32, 1.04, brick);
    k.solid(.18, .05, .17, .65, .30, .97, iron, [1, .06, 0, -.46], -.20);
    k.solid(.27, -.26, .27, .36, 1.055, 1.16, zinc, cross);
    k.entry(.22, .34, 'loading', gold);
  },
  'signal-box'(k) {
    k.hall(-.21, -.02, .39, .82, .47, .67, gable, tile, brick);
    k.deck(.20, .04, .28, .54, .71, brick);
    k.solid(.20, .04, .39, .65, .71, .91, glass);
    k.solid(.20, .04, .43, .69, .91, 1.01, k.roof, [.57, .78, 0, 0]);
    for (let i = 0; i < 6; i++) k.solid(.39, -.33 + i * .079, .10, .083, k.base, .31 + i * .065, iron);
    k.entry(.18, .34, 'shop', zinc);
  },
  'corner-public-house'(k) {
    k.hall(-.13, -.18, .64, .56, .68, .93, cross, tile, brick);
    k.drum(.17, .16, .47, .48, k.base, .82, k.wall);
    k.drum(.17, .16, .50, .51, .79, .84, ivory);
    k.lantern(.17, .16, .35, .36, .84, 1.12, copper);
    k.solid(-.17, .24, .41, .24, k.base, .47, [0x486b56, Finish.weatherboard]);
    k.entry(.13, .43, 'shop', copper);
  },
  'parish-hall'(k) {
    k.hall(0, -.04, .31, .86, .65, 1.04, gable, slate, brick);
    k.hall(0, -.12, .81, .28, .62, .95, cross, slate, brick);
    k.drum(0, -.38, .32, .18, k.base, .69, brick);
    k.solid(.25, .23, .21, .24, k.base, .94, brick);
    k.solid(.25, .23, .19, .22, .94, 1.07, iron);
    k.solid(.25, .23, .24, .27, 1.07, 1.34, copper, pyramid);
    k.entry(0, .30, 'porch', slate);
  },
  'court-tenement'(k) {
    k.deck(0, -.33, .90, .25, .91, brick);
    for (const s of [-1, 1]) {
      const eave = s === 1 ? .86 : .68;
      k.hall(s * .34, .065, .22, .59, eave, eave + .12, shed, k.roof, brick);
      if (s > 0 || k.lot.w > 7.5) k.sideGallery(s * .23, .065, .53, -s, eave);
    }
    k.solid(0, .05, .22, .35, k.base, k.base + .04, grass);
    k.entry(-.29, .34, 'shop', brick);
  },
  washhouse(k) {
    k.vault(-.19, -.17, .50, .55, .54, .85, glass);
    k.hall(.25, -.11, .28, .61, .50, .69, gable, zinc, brick);
    k.stack(.29, -.32, Math.min(.125, .16 * k.lot.d / k.lot.w), .58, 1.18);
    for (const x of [-.32, .16]) k.solid(x, .28, .023, .025, k.base, .48, iron);
    k.solid(-.08, .28, .50, .012, .465, .48, iron);
    for (let i = 0; i < 6; i++) {
      k.solid(-.29 + i * .081, .28, .067, .012, .34 + i % 2 * .03, .47, i % 3 ? ivory : copper);
    }
    k.entry(.22, .34, 'shop', zinc);
  },
  'print-shop'(k) {
    k.deck(-.24, -.06, .40, .76, .83, brick);
    k.northlightHall(.185, -.17, .45, .51, .57, .76, brick);
    for (let i = 0; i < 4; i++) k.solid(-.24, .32, .43 - i * .085, .060, .77 + i * .066, .87 + i * .066, i % 2 ? brick : ivory);
    k.entry(-.21, .42, 'shop');
  },
  'market-arcade'(k) {
    k.vault(0, -.015, .30, .84, .48, .86, glass);
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      const z = -.31 + i * .30;
      k.solid(side * .29, z, .28, .24, k.base, .45, k.wall);
      k.solid(side * .31, z, .32, .255, .45, .64, i % 2 ? tile : copper, [0, 1, -side * .36, 0]);
      k.solid(side * .448, z, .019, .25, .44, .47, ivory);
    }
    k.entry(0, .30, 'stage', iron);
  },
  'corner-flats'(k) {
    k.solid(.08, .11, .72, .66, k.base, .88, k.wall, frontCut);
    k.solid(.08, .11, .74, .68, .88, .91, ivory, frontCut);
    k.solid(.11, .05, .59, .52, .91, 1.04, slate, [.70, .65, -.06, -.08]);
    k.deck(-.23, -.28, .39, .34, .57, brick);
    for (const y of [.38, .56, .73]) k.solid(.08, .40, .31, .08, y, y + .027, iron, frontCut);
    k.entry(.08, .37, 'shop', brick);
  },
  'boarding-house'(k) {
    k.hall(.15, -.03, .53, .83, .68, .86, [.54, 1, 0, 0], tile);
    k.solid(.15, -.03, .288, .844, .86, 1.01, tile, gable);
    k.hall(-.29, .15, .29, .46, .51, .75, cross, slate);
    k.sideGallery(-.115, -.264, .32, -1, .68, true);
    k.stack(.31, -.27, .057, .67, 1.07);
    k.entry(.15, .37, 'porch');
  },
  'picture-house'(k) {
    k.vault(-.06, .06, .62, .64, .58, .85, copper);
    k.deck(.07, -.33, .70, .23, 1.08, brick);
    k.solid(.32, .18, .125, .23, k.base, .96, ivory, frontCut);
    for (let i = 0; i < 3; i++) k.solid(.28 + i * .028, .21, .011, .18, .48, .99 - i * .086, gold);
    k.entry(-.07, .62, 'stage', copper);
  },
  'palm-house'(k) {
    k.vault(-.22, -.07, .31, .73, .47, .80, glass);
    k.vault(.22, -.07, .31, .73, .47, .80, glass);
    k.drum(0, .15, .39, .41, k.base, .66, ivory);
    k.lantern(0, .15, .43, .44, .66, 1.09, glass);
    k.entry(0, .34, 'porch', copper);
  },
  'garden-manor'(k) {
    k.hall(0, -.31, .86, .28, .72, .99, cross, slate);
    for (const s of [-1, 1]) k.hall(s * .33, .09, .23, s < 0 ? .69 : .47, s < 0 ? .65 : .57, s < 0 ? .89 : .79, hip, k.roof);
    k.solid(0, .10, .32, .33, k.base, k.base + .039, grass);
    k.drum(0, .08, .14, .12, k.base + .039, k.base + .069, whiteTile);
    k.drum(0, .08, .10, .083, k.base + .069, k.base + .076, water);
    k.entry(-.31, .27, 'porch');
  },
  belvedere(k) {
    k.hall(-.12, .14, .72, .44, .54, .82, [.03, .39, .02, 0], tile);
    k.solid(.23, -.18, .29, .31, k.base, .90, k.wall);
    k.solid(.23, -.18, .33, .35, .89, .93, ivory);
    for (const x of [.115, .345]) for (const z of [-.30, -.06]) k.solid(x, z, .046, .045, .93, 1.09, ivory);
    k.solid(.23, -.18, .38, .39, 1.09, 1.27, tile, pyramid);
    k.entry(-.14, .43, 'porch', tile);
  },
  'crescent-house'(k) {
    for (let i = -2; i <= 2; i++) {
      const x = i * .164, z = -.14 + i * i * .065, yaw = -i * .29;
      k.solid(x, z, .23, .38, k.base, .70 + (2 - Math.abs(i)) * .045, k.wall, undefined, yaw);
      const eave = .70 + (2 - Math.abs(i)) * .045;
      k.solid(x, z, .242, .39, eave, eave + .16, slate, [.70, .40, 0, 0], yaw);
    }
    k.solid(0, .25, .29, .18, k.base, k.base + .04, grass);
    k.entry(-.28, .25, 'porch', slate);
  },
  'timber-lodge'(k) {
    k.hall(-.11, -.15, .68, .50, .64, .94, cross, slate);
    for (const [x, w, top] of [[-.30, .24, .91], [.17, .37, 1.10]]) {
      k.hall(x, .18, w, .46, .64, top, gable, k.roof, ivory);
      for (const dx of [-.36, 0, .36]) k.solid(x + dx * w, .41, .017, .020, .39, .65, wood);
      k.solid(x, .413, w, .022, .52, .55, wood);
    }
    k.stack(-.24, -.27, .063, .67, 1.09);
    k.entry(-.17, .28, 'porch', wood);
  },
  'pool-house'(k) {
    k.deck(-.19, -.035, .48, .82, .71, ivory, whiteTile);
    k.deck(-.24, -.18, .33, .49, .95, glass, grass, .72);
    k.deck(.24, .21, .35, .36, .47, ivory, whiteTile);
    k.solid(.22, -.19, .28, .35, k.base, k.base + .061, ivory, frontCut);
    k.solid(.22, -.19, .24, .30, k.base + .061, k.base + .073, water, frontCut);
    for (let j = 0; j < 5; j++) k.solid(.06 + j * .062, .20, .025, .34, .65, .68, wood);
    for (const z of [.055, .345]) {
      k.solid(.185, z, .28, .02, .635, .65, wood);
      for (const x of [.06, .31]) k.solid(x, z, .023, .024, .47, .64, wood);
    }
    k.entry(-.24, .33, 'shop', ivory);
  },
  'carriage-mews'(k) {
    for (const x of [-.28, .28]) k.hall(x, -.10, .28, .68, .53, .76, hip, tile);
    k.hall(0, .24, .84, .26, .53, .69, cross, tile);
    k.solid(0, .22, .22, .23, .52, .89, k.wall);
    k.solid(0, .22, .27, .28, .89, 1.02, copper, pyramid);
    for (const x of [-.28, 0, .28]) k.solid(x, .38, .17, .025, k.base, .47, wood, frontCut);
    k.entry(0, .29, 'porch', tile);
  },
  'reading-room'(k) {
    k.hall(-.24, -.20, .37, .47, .54, .72, cross, slate);
    k.hall(.21, -.17, .31, .60, .56, .74, gable, slate);
    k.drum(0, .13, .59, .53, k.base, .72, k.wall);
    k.drum(0, .13, .62, .56, .72, .76, ivory);
    k.lantern(0, .13, .48, .43, .76, 1.12, copper);
    k.entry(0, .44, 'porch');
  },
  'fire-station'(k) {
    k.hall(-.095, .10, .70, .60, .54, .71, cross, tile, brick);
    k.hall(-.21, -.32, .45, .25, .67, .82, cross, tile, brick);
    k.solid(.32, -.22, .20, .24, k.base, 1.09, brick);
    k.solid(.32, -.22, .23, .27, 1.04, 1.10, ivory);
    k.solid(.32, -.22, .20, .24, 1.10, 1.17, slate, pyramid);
    for (let i = 0; i < 3; i++) {
      const x = -.33 + i * .22;
      k.solid(x, .404, .165, .025, k.base - .02, .47, [0xa65341, Finish.zinc]);
      k.solid(x, .422, .13, .018, .37, .41, glass);
    }
    k.entry(.30, .26, 'shop', tile);
  },
  'records-vault'(k) {
    k.deck(-.18, -.02, .47, .86, .91, concrete, zinc);
    k.deck(.19, .18, .39, .40, .64, k.wall);
    k.solid(.10, -.23, .085, .40, k.base, .98, glass);
    for (let i = 0; i < 5; i++) k.solid(-.19, -.34 + i * .16, .49, .033, .88, .97, ivory);
    k.solid(.24, .20, .24, .22, .66, .78, glass, [.73, .50, 0, 0]);
    k.entry(.23, .34, 'porch', concrete);
  },
  'transit-hall'(k) {
    k.vault(-.14, -.13, .60, .59, .62, .96, glass);
    k.deck(.30, -.04, .21, .71, .65, k.wall, copper);
    for (const x of [-.31, -.085, .14]) k.solid(x, .29, .20, .30, .40, .55, zinc, [1, 0, 0, -.48]);
    for (const x of [-.32, .13]) k.solid(x, .29, .034, .032, k.base, .50, iron);
    k.entry(.29, .31, 'loading', copper);
  },
  'council-chambers'(k) {
    k.solid(0, -.17, .83, .50, k.base, .74, k.wall, [.36, 1, .19, 0, 'back']);
    k.solid(0, -.17, .84, .51, .74, .77, ivory, [.36, 1, .19, 0, 'back']);
    k.solid(0, -.17, .829, .499, .77, .775, tar, [.36, 1, .19, 0, 'back']);
    k.drum(-.12, .18, .49, .41, k.base, .68, concrete);
    for (let i = 0; i < 3; i++) k.drum(-.12, .18, .53 - i * .09, .45 - i * .08, .68 + i * .06, .75 + i * .06, i % 2 ? glass : ivory);
    k.solid(.12, -.18, .27, .22, .77, 1, glass, [.59, .64, .10, 0]);
    k.entry(-.13, .48, 'porch', copper);
  },
  'terraced-office'(k) {
    for (let i = 0; i < 4; i++) {
      const d = .87 - i * .146, h = .47 + i * .165;
      k.deck(.01 - i * .017, -.44 + d / 2, .78 - i * .064, d, h, i % 2 ? glass : k.wall, whiteTile, i ? h - .18 : k.base);
      for (const s of [-1, 1]) k.solid(s * (.27 - i * .025), -.44 + d - .044, .16, .041, h + .025, h + .055, grass);
    }
    k.solid(-.39, -.17, .095, .38, k.base, .85, k.roof, frontCut);
    k.entry(.11, .40, 'shop', ivory);
  },
  'rooftop-lido'(k) {
    k.deck(0, -.045, .81, .79, .69, k.wall, whiteTile);
    k.drum(-.09, -.015, .40, .44, .717, .733, copper);
    k.drum(-.09, -.015, .36, .40, .733, .743, water);
    k.solid(-.10, -.20, .035, .13, .74, .765, ivory);
    for (let i = 0; i < 3; i++) {
      const z = -.25 + i * .19;
      k.solid(.255, z, .16, .14, .715, .82, midnight);
      k.solid(.255, z, .18, .15, .82, .90, i % 2 ? k.neon : ivory, shed);
    }
    k.hall(-.19, -.31, .34, .15, .86, .98, cross, k.roof, glass, .71);
    k.entry(-.16, .57, 'stage');
  },
  'jazz-club'(k) {
    k.hall(-.20, -.18, .44, .51, .55, .76, cross, tar, brick);
    k.drum(.15, .07, .56, .61, k.base, .77, midnight);
    k.drum(.15, .07, .59, .64, .77, .795, k.neon);
    k.drum(.15, .07, .49, .53, .795, .85, tar);
    // A record label and spindle sit on the roof of the circular bandstand.
    k.drum(.15, .07, .18, .20, .851, .864, tile);
    k.solid(.15, .07, .028, .028, .864, .90, ivory);
    k.solid(-.27, .26, .17, .12, k.base, .97, midnight, frontCut);
    k.solid(-.27, .30, .12, .036, .56, .98, k.neon, undefined, 0, .45);
    k.entry(.15, .41, 'stage', copper);
  },
  'motor-court'(k) {
    k.deck(0, -.35, .86, .20, .68, k.wall, k.roof);
    for (const s of [-1, 1]) {
      k.deck(s * .34, .055, .18, .62, s < 0 ? .63 : .52, k.wall);
      for (const y of [.36, .50]) k.solid(s * .225, .035, .064, .59, y, y + .022, ivory);
    }
    k.solid(0, -.04, .22, .26, k.base, k.base + .05, water, frontCut);
    k.solid(-.32, .36, .084, .075, k.base, .95, gold);
    k.solid(-.32, .36, .21, .070, .77, .92, k.neon, frontCut, 0, .45);
    k.entry(.30, .30, 'stage');
  },
  'roller-rink'(k) {
    k.vault(-.07, -.12, .70, .62, .47, .95, k.roof);
    k.deck(.04, .29, .73, .24, .48, midnight);
    for (let i = 0; i < 3; i++) {
      const x = -.15 + i * .095;
      k.solid(x, .31, .040, .17, .50, .87 - .075 * i, i === 1 ? gold : k.neon, undefined, -.26, .45);
    }
    k.entry(.05, .54, 'stage', k.neon);
  },
  flatiron(k) {
    const cut = [.09, 1, .21, 0, 'front'] as const;
    k.solid(0, -.02, .83, .86, k.base, .82, k.wall, cut);
    k.solid(0, -.02, .84, .87, .82, .85, gold, cut);
    k.solid(0, -.02, .829, .858, .85, .854, tar, cut);
    k.solid(.006, -.07, .66, .66, .85, 1.00, midnight, cut);
    k.solid(.006, -.07, .675, .67, 1.00, 1.027, k.neon, cut);
    k.solid(.006, -.07, .655, .655, 1.027, 1.033, tar, cut);
    k.solid(.09, -.14, .13, .25, 1.027, 1.14, zinc, hip);
    k.entry(.19, .30, 'stage');
  },
  'film-stage'(k) {
    k.deck(.17, -.23, .52, .36, 1.09, midnight);
    k.solid(.17, -.23, .41, .24, 1.115, 1.17, k.roof, [.77, .74, 0, 0]);
    k.hall(-.24, -.02, .33, .78, .55, .76, gable, zinc, brick);
    k.hall(.18, .17, .48, .35, .46, .65, cross, k.roof);
    for (const y of [.65, .82, .99]) k.solid(.17, -.045, .54, .022, y, y + .026, iron);
    k.entry(.13, .43, 'loading', gold);
  },
  'supper-club'(k) {
    k.drum(-.18, .03, .47, .66, k.base, .74, k.wall);
    k.drum(-.18, .03, .51, .70, .74, .77, gold);
    k.hall(.16, -.22, .48, .35, .72, .98, cross, k.roof, midnight);
    for (let i = 0; i < 4; i++) {
      const x = .04 + i * .093;
      k.solid(x, .19, .034, .38, k.base, .57, ivory);
      k.solid(x, .19, .064, .41, .57, .61, k.neon, undefined, 0, .1);
    }
    k.lantern(-.18, .03, .27, .32, .77, .95, copper);
    k.entry(-.16, .40, 'stage');
  },
} satisfies Partial<Record<BuildingForm, (kit: BuildingKit) => void>>;
