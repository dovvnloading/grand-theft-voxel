import type { CityDistrictId } from '../city-content';
import { addressSeed } from '../urban-plan';
import type { Collider } from '../world';
import type { CityBox } from './district-architecture';
import { Finish } from './city-surfaces';
import { BuildingKit, brick, concrete, copper, cross, frontCut, gable, glass, gold, grass, iron,
  ivory, midnight, pyramid, shed, slate, tar, tile, water, whiteTile, wood, zinc } from './building-kit';

/** The addresses around the opening shift are seen together. Each roof describes what happens inside. */
const workshops: Record<string, (k: BuildingKit) => void> = {
  'bell-auto'(k) {
    k.vault(-.13, -.01, .67, .88, .63, 1.07, [0x789e9a, Finish.zinc]);
    k.deck(.32, -.21, .18, .46, .68, ivory, tar);
    for (let i = 0; i < 3; i++) {
      const x = .21 + i * .065;
      k.solid(x, .29, .04, .23, k.base, 1.27 - i * .17, i === 1 ? ivory : copper);
    }
  },
  'mercer-storage'(k) {
    k.deck(0, -.02, .90, .83, .82, concrete, whiteTile);
    for (const x of [-.29, -.06, .19]) {
      k.drum(x, -.10, .17, .53, .845, 1.01, iron);
      k.drum(x, -.10, .12, .39, 1.01, 1.035, zinc);
      k.solid(x, -.10, .11, .09, 1.034, 1.055, iron, undefined, -.3);
    }
    k.solid(.02, .26, .73, .042, .87, .91, copper);
  },
  union(k) {
    k.hall(-.19, .04, .51, .83, .79, 1.19, gable, tile, brick);
    k.hall(.27, .17, .31, .55, .65, .94, cross, zinc, brick);
    k.deck(.24, -.30, .26, .24, 1.08, brick);
    k.solid(.24, -.30, .28, .26, 1.08, 1.18, copper, pyramid);
  },
  'north-depot'(k) {
    for (let i = 0; i < 4; i++) k.hall(-.34 + i * .195, -.09, .19, .64, .72 + i * .045, 1.03 + i * .04, shed, i % 2 ? slate : zinc, brick);
    k.deck(.35, .19, .19, .45, .73, glass);
    k.solid(-.07, .29, .76, .12, .56, .61, gold);
  },
  'east-fishmarket'(k) {
    k.vault(0, -.19, .81, .49, .57, 1.02, glass);
    for (const x of [-.26, 0, .26]) k.hall(x, .23, .23, .35, .55, .81, gable, x === 0 ? ivory : copper);
  },
  'crown-depot'(k) {
    k.deck(-.23, 0, .39, .80, .87, concrete);
    k.deck(.22, .07, .38, .62, .59, concrete);
    k.solid(0, -.13, .62, .19, .86, .98, glass, [1, .70, 0, -.05]);
    for (const z of [-.31, .25]) k.solid(-.23, z, .41, .05, .89, .97, ivory);
  },
  'east-electric'(k) {
    k.hall(-.28, -.045, .31, .80, .83, 1.10, gable, zinc, brick);
    for (const x of [.06, .30]) for (const z of [-.29, 0, .29]) {
      k.solid(x, z, .18, .18, k.base, .49, concrete);
      for (let i = 0; i < 3; i++) k.drum(x, z, .105 - i * .012, .075, .49 + i * .095, .56 + i * .095, glass);
    }
    for (const x of [.06, .30]) k.solid(x, 0, .018, .65, .77, .80, copper);
  },
  'east-warehousing'(k) {
    k.hall(-.17, -.10, .52, .68, .73, .91, [.65, 1, -.10, 0], copper, brick);
    k.hall(.24, .15, .30, .54, .56, .90, cross, tile);
    for (const z of [-.32, -.08]) k.drum(.25, z, .19, .16, k.base, .78, zinc);
    k.solid(-.17, -.10, .24, .49, .90, 1.06, glass, gable);
  },
  'city-ship-repair'(k) {
    k.hall(-.29, 0, .27, .85, .72, 1.02, gable, tile, brick);
    k.solid(.11, .01, .35, .76, k.base + .01, .34, iron, frontCut);
    for (const z of [-.24, .22]) {
      for (const x of [-.09, .34]) k.solid(x, z, .045, .065, .30, 1.05, gold);
      k.solid(.125, z, .52, .105, 1.05, 1.15, gold);
    }
    k.solid(.15, 0, .036, .55, 1.07, 1.13, midnight);
  },
  'city-union-garage'(k) {
    for (const [x, width, ridge] of [[-.27, .31, .96], [.06, .30, 1.13]]) k.vault(x, 0, width, .85, .62, ridge, x < 0 ? tar : zinc);
    k.deck(.34, -.15, .17, .52, .86, brick);
    k.stack(.33, -.22, .055, .87, 1.08);
  },
  'city-scrapworks'(k) {
    k.hall(-.19, -.12, .51, .63, .56, .84, shed, tile);
    for (let i = 0; i < 4; i++) k.solid(.02 + i * .095, .19 - i * .12, .25, .22, k.base, .42 + i * .165, i % 2 ? gold : iron);
    k.drum(.30, -.24, .22, .27, .82, 1.06, copper);
  },
  'blackglass-motel'(k) {
    for (const x of [-.34, .34]) k.deck(x, .03, .23, .79, .84, midnight, tar);
    k.deck(0, -.28, .52, .20, .65, midnight);
    k.drum(-.03, .12, .28, .40, k.base + .01, k.base + .05, water);
    k.solid(.34, .27, .12, .13, .84, 1.22, [0xba8e90, Finish.paint], frontCut);
  },
  'blue-hour'(k) {
    k.drum(-.08, -.03, .66, .76, k.base, .86, midnight);
    k.drum(-.08, -.03, .70, .79, .86, .91, copper);
    k.drum(-.08, -.03, .57, .63, .91, .97, tar);
    k.drum(-.08, -.03, .20, .23, .97, .99, [0xc1898b, Finish.paint]);
    k.solid(.29, .13, .12, .47, k.base, .77, glass);
  },
  'north-hotel'(k) {
    k.deck(-.18, -.05, .49, .74, .81, brick);
    k.hall(-.18, -.10, .39, .53, .92, 1.11, [.56, .64, 0, 0], slate, k.wall, .82);
    k.deck(.25, .08, .28, .47, .57, k.wall);
    k.drum(.25, .06, .17, .25, .61, .86, wood);
    k.solid(.25, .06, .17, .24, .86, .93, iron, pyramid);
  },
  'saint-electric'(k) {
    k.solid(-.09, -.04, .66, .76, k.base, .86, midnight, frontCut);
    for (let i = 0; i < 3; i++) {
      const x = -.26 + i * .17;
      k.solid(x, -.12 + i * .08, .09, .45 - i * .06, .85, 1.09 - i * .07, i % 2 ? gold : glass, undefined, -.29);
    }
    k.solid(.32, .15, .13, .41, k.base, 1.16, midnight);
    k.solid(.32, .36, .072, .025, .62, 1.16, [0xd793ac, Finish.paint], undefined, 0, .45);
  },
  'east-theatre'(k) {
    k.vault(0, .09, .79, .54, .67, .93, [0x775f73, Finish.zinc]);
    k.deck(.07, -.31, .64, .22, 1.13, midnight);
    k.solid(-.32, .23, .10, .16, .63, 1.19, gold, frontCut);
  },
  'city-blue-hour-arcade'(k) {
    for (let i = -2; i <= 2; i++) {
      const yaw = i * .21;
      k.solid(i * .137, -.12 + i * i * .041, .145, .59, k.base, .71, midnight, undefined, yaw);
      k.solid(i * .137, -.12 + i * i * .041, .15, .60, .71, .93 - Math.abs(i) * .055, i % 2 ? glass : copper, gable, yaw);
    }
    k.deck(0, .31, .60, .15, .56, glass);
  },
  'city-lantern-court'(k) {
    for (const x of [-.30, 0, .30]) k.hall(x, .02, .26, .68, .54, .88 + (x === 0 ? .15 : 0), gable, x === 0 ? tile : copper);
    k.solid(0, -.30, .84, .10, .46, .53, wood);
  },
  'city-canal-market'(k) {
    k.vault(0, -.13, .38, .59, .66, 1.03, glass);
    for (const s of [-1, 1]) k.hall(s * .32, .08, .23, .67, .46, .74, [0, 1, -s * .47, 0], s < 0 ? tile : zinc);
  },
  'city-sutter-court'(k) {
    k.deck(-.28, -.02, .27, .77, .95, brick, tar);
    k.deck(.23, -.14, .38, .48, .77, brick, slate);
    for (const y of [.43, .62, .81]) k.solid(-.04, -.28, .26, .14, y, y + .055, glass);
  },
  'city-low-ward-clinic'(k) {
    k.deck(0, -.06, .30, .77, .88, k.wall, whiteTile);
    k.deck(0, -.05, .82, .28, .64, brick, whiteTile);
    k.solid(0, -.10, .22, .24, .905, 1.03, glass, [.62, .62, 0, 0]);
    k.solid(.26, -.05, .12, .028, .67, .68, copper);
    k.solid(.26, -.05, .027, .12, .67, .68, copper);
  },
  'crown-administration'(k) {
    for (let i = 0; i < 3; i++) k.deck(-.19 + i * .145, -.16 + i * .095, .43, .51, .68 + i * .15, i % 2 ? glass : k.wall, whiteTile);
    k.solid(.29, -.27, .12, .25, k.base, 1.06, concrete);
  },
  'city-dispatch-archive'(k) {
    k.deck(-.16, .04, .55, .71, .87, concrete);
    k.deck(.25, -.22, .25, .41, 1.02, k.wall);
    for (let i = 0; i < 5; i++) k.solid(-.16, -.25 + i * .14, .58, .032, .87, .94, ivory);
    k.solid(.16, .19, .12, .36, k.base, .68, glass);
  },
  'city-title-office'(k) {
    k.hall(-.14, -.20, .64, .37, .77, 1.0, cross, slate);
    k.drum(.16, .16, .46, .44, k.base, .78, k.wall);
    k.lantern(.16, .16, .36, .34, .78, 1.14, copper);
    k.hall(-.27, .16, .24, .32, .53, .78, gable, slate);
  },
};

export function buildLandmarkShell(box: CityBox, o: Collider, district: CityDistrictId): boolean {
  const build = workshops[o.id];
  if (!build) return false;
  const { x, z, width: w, depth: d, height: h } = o;
  const fore = Math.max(5.4, Math.min(d * .26, 8.2)), rear = d - fore, skin = o.color ?? 0x68756f;
  const finish = o.kind === 'rowhouse' ? Finish.brick : o.kind === 'club' ? Finish.deco : o.kind === 'office' ? Finish.civicStone : Finish.steel;
  box(skin, x, h * .135, z, w, h * .27, d, 0, 0, finish);
  box(0x69716e, x, h * .27 + .055, z, w - .12, .11, d - .12, 0, 0, Finish.roof);
  // The front wing carries both original signs. The rear volumes and courts can rise or fall independently.
  const street = z + rear / 2;
  box(skin, x, h / 2, street, w, h, fore, 0, 0, finish);
  box(0x9c9c88, x, h - .14, street, w + .15, .30, fore + .13);
  box(0x576871, x, h + .06, street, w - .18, .14, fore - .12, 0, 0, Finish.zinc);
  const kit = new BuildingKit({ w: w - .30, d: rear - .15, h: h + 1.75, side: 1, seed: addressSeed(o.id),
    part: (dx, dz, width, depth, bottom, top, c, f, shape, glow, yaw) =>
      box(c, x + dx, (bottom + top) / 2, z - fore / 2 + dz, width, top - bottom, depth, glow, yaw, f, shape) }, district);
  build(kit);
  return true;
}
