import type * as THREE from 'three';
import { segmentMeetsLot, type Region } from '../regions/atlas';
import { fixtures, type Fixture } from '../regions/streetscape';
import type { CityBatch } from './city';
import { Finish } from './city-surfaces';
import { member, partsAt } from './structural-members';
import { BOARDWALK_DECKS } from '../boardwalk';

type Draw = (batch: CityBatch, group: THREE.Group) => void;
type Add = (x: number, z: number, draw: Draw) => void;
type Patch = { x: number; z: number; width: number; depth: number };

const seedAt = (x: number, z: number) => (Math.imul(Math.round(x * 13), 73856093)
  ^ Math.imul(Math.round(z * 17), 19349663)) >>> 0;
const noise = (seed: number, index: number) => {
  let n = Math.imul(seed ^ Math.imul(index + 1, 374761393), 668265263);
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967295;
};
const intersects = (a: Patch, b: Patch, margin = 0) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 + margin
  && Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 + margin;

/** Surface stories stop at the same parcels and road edges used by the world.
 * They never manufacture another physical hedge, fence or pile in a shortcut. */
function clearGround(region: Region, furniture: readonly Fixture[], p: Patch): boolean {
  const bounds = region.bounds;
  return p.x - p.width / 2 > bounds.minX + 2 && p.x + p.width / 2 < bounds.maxX - 2
    && p.z - p.depth / 2 > bounds.minZ + 2 && p.z + p.depth / 2 < bounds.maxZ - 2
    && region.roads.every(road => road.nodes.slice(1).every((to, i) =>
      !segmentMeetsLot(road.nodes[i], to, p, road.width / 2 + 3.2)))
    && region.lots.every(lot => !intersects(p, lot, 2.3))
    && furniture.every(f => !intersects(p, f, 1.1));
}

function treeLife(batch: CityBatch, f: Fixture): void {
  const b = batch.box.bind(batch), part = partsAt(b, f.x, f.z);
  const seed = seedAt(f.x, f.z), h = f.height;
  // Ground litter stays flat; the only trunk remains the fixture's existing
  // 70 cm collision body. Boughs clear people and service vehicles.
  b(0x625a43, f.x, .025, f.z, 1.53, .045, 1.38, 0, 0, Finish.grime);
  for (let i = 0; i < 9; i++) {
    const angle = noise(seed, i) * Math.PI * 2, radius = .55 + noise(seed, i + 12) * 1.2;
    b(i % 3 ? 0x8b7850 : 0xa58c54, f.x + Math.cos(angle) * radius, .060,
      f.z + Math.sin(angle) * radius, .20 + noise(seed, i + 25) * .28, .025, .12,
      0, angle, Finish.foliage);
  }
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2 + (seed % 17) * .12;
    const x = Math.cos(angle) * f.width * .32, z = Math.sin(angle) * f.depth * .32;
    const y = Math.max(3.4, h * (.70 + noise(seed, i + 31) * .18));
    member(part, [0, Math.max(3.3, h * .46), 0], [x, y, z], .19, .23,
      [i % 2 ? 0x71634e : 0x675a48, Finish.weatherboard]);
    member(part, [x * .59, Math.max(3.1, y - .55), z * .59], [x * 1.27, y + h * .11, z * .83], .09, .11,
      [0x71634e, Finish.weatherboard]);
    b(f.ink, f.x + x * .75, h * (.91 + i % 2 * .05), f.z + z * .75,
      f.width * (.26 + noise(seed, i + 38) * .12), h * .20, f.depth * .30,
      0, angle * .2, Finish.foliage, [.53, .73, .05, 0]);
  }
  for (let i = 0; i < 4; i++) b(0x8a7b61, f.x + .253, .35 + i * h * .095, f.z,
    .018, .13 + i % 2 * .09, .16, 0, 0, Finish.weatherboard);
}

function hedgeLife(batch: CityBatch, f: Fixture): void {
  const b = batch.box.bind(batch), along = f.depth > f.width, length = Math.max(f.width, f.depth);
  const n = Math.max(2, Math.floor(length / 2.6));
  b(0x655e42, f.x, .018, f.z, f.width * .96, .04, f.depth * .96, 0, 0, Finish.grime);
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n - .5, x = f.x + (along ? 0 : t * length), z = f.z + (along ? t * length : 0);
    b(0x75694e, x, f.height * .35, z, .13, f.height * .64, .12);
    b(i % 3 ? f.ink : 0x7e8755, x, f.height * (.69 + i % 3 * .045), z,
      along ? f.width * .93 : length / n * .97, f.height * .76,
      along ? length / n * .97 : f.depth * .93, 0, 0, Finish.foliage, [.58, .76, 0, 0]);
  }
}

function fieldLife(batch: CityBatch, f: Fixture): void {
  const b = batch.box.bind(batch), seed = seedAt(f.x, f.z), pasture = noise(seed, 101) < .25;
  const w = f.width, d = f.depth, edge = 1.8;
  // Tractor headlands turn across the furrows. Crops stop before these tracks,
  // and the two sides of each parcel have a different uncut margin.
  for (const side of [-1, 1]) {
    b(pasture ? 0x7a8351 : 0x9a885e, f.x, .085, f.z + side * (d / 2 - edge),
      w - 1.2, .022, 1.42, 0, 0, Finish.lawn);
    for (const track of [-.43, .43]) b(0x796a4d, f.x, .101, f.z + side * (d / 2 - edge) + track,
      w - 3, .014, .20, 0, 0, Finish.grime);
    b(side > 0 ? 0x75804d : 0x8a8858, f.x + side * (w / 2 - .65), .087, f.z,
      .89, .028, d - 1.7, 0, 0, Finish.lawn);
  }
  for (let i = 0; i < 18; i++) {
    const x = f.x + (noise(seed, i) - .5) * (w - 5.5);
    const z = f.z + (noise(seed, i + 29) - .5) * (d - 6.5);
    const tall = .14 + noise(seed, i + 58) * .18, yaw = noise(seed, i + 87) * .7;
    if (pasture) {
      b(i % 4 ? 0x76834e : 0x9b9364, x, .096, z, 1.1 + i % 3 * .57, .025,
        .8 + i % 4 * .37, 0, yaw, Finish.lawn);
      b(0x8a905c, x + .24, .12 + tall / 2, z, .20, tall, .35,
        0, yaw, Finish.foliage, [.22, .64, 0, 0]);
    } else {
      b(i % 3 ? 0x9b885a : 0xb49e6d, x, .101, z, 1.32, .035, .61, 0, yaw, Finish.lawn);
      for (let stem = 0; stem < 3; stem++) b(stem % 2 ? 0xae9a68 : 0x958454,
        x + (stem - 1) * .32, .12 + tall / 2, z + stem % 2 * .18,
        .065, tall, .09, 0, yaw, Finish.weatherboard, [.38, .55, .03, 0]);
    }
  }
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1, x = f.x + side * (w / 2 - .8);
    const z = f.z - d / 2 + 3 + i * (d - 6) / 8;
    b(i % 3 ? 0x8b8959 : 0xa89567, x, .18, z, .38, .23, .55,
      0, .16 * i, Finish.foliage, [.22, .49, 0, 0]);
  }
}

function streamLife(batch: CityBatch, f: Fixture): void {
  const b = batch.box.bind(batch), seed = seedAt(f.x, f.z);
  // Reeds and riprap remain inside the existing impassable stream body.
  for (const side of [-1, 1]) {
    const x = f.x + side * (f.width / 2 - .7);
    b(side > 0 ? 0x626c55 : 0x777b5c, x, .11, f.z, .85, .075, f.depth * .92, 0, 0, Finish.lawn);
    for (let i = 0; i < 2; i++) {
      const z = f.z + (i ? .26 : -.29) * f.depth, stone = .38 + noise(seed, i + (side + 1) * 3) * .48;
      b(0x8d8a74, x - side * .32, .16, z, stone, .26, stone * .82,
        0, i * .8, Finish.setts, [.61, .72, .03, 0]);
      if ((seed + i) % 3 === 0) for (let stem = 0; stem < 3; stem++) {
        const h = .33 + noise(seed, stem + i * 7) * .40;
        b(stem % 2 ? 0xa49a69 : 0x8b8c5e, x + (stem - 1) * .17, .16 + h / 2,
          z + stem * .16, .07, h, .09, 0, 0, Finish.weatherboard, [.35, .5, .04, 0]);
        if (stem === 1) b(0x7a6549, x, .17 + h, z + .16, .105, .14, .13);
      }
    }
  }
  if (seed % 4 === 0) {
    b(0x8a9c8b, f.x - f.width * .15, .084, f.z, f.width * .26, .014, .12, 0, -.18);
    b(0x778f83, f.x + f.width * .17, .085, f.z + .42, f.width * .31, .015, .09, 0, .13);
  }
}

function shoreLife(batch: CityBatch, f: Fixture, furniture: readonly Fixture[]): void {
  const b = batch.box.bind(batch), seed = seedAt(f.x, f.z), workingQuay = f.z < 430;
  if (f.kind === 'beach') {
    // Everything on walkable sand is a shallow stain, pebble or strand grass.
    // Keep the ice berth's carts, receiving canopy and the jetties legible.
    for (let i = 0; i < 7; i++) {
      const x = f.x + (noise(seed, i) - .5) * (f.width - 2);
      const z = f.z + (noise(seed, i + 17) - .5) * (f.depth - 2);
      const patch = { x, z, width: 2.7, depth: 1.1 };
      if (BOARDWALK_DECKS.some(deck => intersects(patch, deck, .35))) continue;
      if (furniture.some(other => !['beach', 'tide'].includes(other.kind) && intersects(patch, other, 1.3))) continue;
      b(workingQuay ? 0x757c6a : 0x9e956d, x, .027, z, 1.1 + noise(seed, i + 24) * 1.5,
        .025, .23 + noise(seed, i + 37) * .47, 0, .15 + noise(seed, i + 41), Finish.grime);
      if (!workingQuay && i % 2 === 0) {
        b(0x93896a, x + .21, .080, z, .32, .10, .23, 0, i, Finish.setts, [.62, .71, 0, 0]);
        if (x < f.x) for (let j = 0; j < 3; j++) b(0xa39c6b, x + j * .19, .14 + j * .024,
          z + j % 2 * .16, .085, .22 + j * .04, .09, 0, 0, Finish.foliage, [.2, .4, .05, 0]);
      }
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const x = f.x + (noise(seed, i) - .5) * Math.max(0, f.width - 6);
      const z = f.z + (noise(seed, i + 9) - .5) * (f.depth - 5);
      const width = 1.35 + noise(seed, i + 18) * 1.35;
      const patch = { x, z, width: width + 2, depth: width + 2 };
      if (BOARDWALK_DECKS.some(deck => intersects(patch, deck, .35))) continue;
      if (furniture.some(other => !['beach', 'tide'].includes(other.kind) && intersects(patch, other, 3))) continue;
      if (!workingQuay && (seed + i) % 3 !== 0) {
        b(0x7b8273, x, .19, z, width, .45 + noise(seed, i + 24) * .38, width * .75,
          0, i * .6, Finish.setts, [.48, .69, .04, 0]);
        b(0x9d9d81, x + width * .08, .39, z - width * .09, width * .57, .16,
          width * .46, 0, i * .6, Finish.setts, [.52, .80, 0, 0]);
      }
      b(0x91a79b, x + width * .12, .064, z + width * .50, width * 1.25, .018, .13, 0, .07);
      b(0x728f84, x - width * .2, .065, z - width * .52, width * .76, .017, .10, 0, -.16);
    }
  }
}

function yardSurface(batch: CityBatch, p: Patch, region: Region, seed: number): void {
  const b = batch.box.bind(batch), civic = region.id === 'charter', shore = region.id === 'saltmere';
  const { x, z, width: w, depth: d } = p;
  const stone = civic ? 0xa69d86 : shore ? 0xa1977e : region.id === 'upper' ? 0x8f8767 : 0x8a8779;
  b(stone, x, .026, z, w, .07, d, 0, 0, civic ? Finish.setts : Finish.paving);
  if (civic) {
    // Inlaid court paving, with planted strips kept below ankle height. These
    // remain usable service courts, rather than invisible fountain obstacles.
    for (const side of [-1, 1]) {
      b(0xc2b79b, x + side * (w / 2 - .27), .071, z, .22, .025, d - .3, 0, 0, Finish.limestone);
      b(0xc2b79b, x, .071, z + side * (d / 2 - .27), w - .55, .025, .22, 0, 0, Finish.limestone);
    }
    b(0x686f61, x, .071, z, Math.min(2.2, w * .22), .025, Math.min(2.2, d * .42),
      0, Math.PI / 4, Finish.setts);
    b(0xbfae89, x, .088, z, .74, .018, .74, 0, Math.PI / 4, Finish.limestone);
    for (const side of [-1, 1]) {
      const bx = x + side * w * .34;
      b(0x6e7755, bx, .074, z, Math.min(1.28, w * .12), .035, d * .52, 0, 0, Finish.lawn);
      for (let i = 0; i < 3; i++) b(i % 2 ? 0x7f875b : 0x979469, bx, .13,
        z + (i - 1) * d * .15, .47, .12, .52, 0, 0, Finish.foliage, [.42, .65, 0, 0]);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const px = x + (noise(seed, i) - .5) * w * .65, pz = z + (noise(seed, i + 9) - .5) * d * .62;
      b(shore ? 0xb1aa8a : 0x686b5b, px, .070, pz, 1.2 + i * .47, .017,
        .45 + noise(seed, i + 19) * .5, 0, .1 + i * .09, Finish.grime);
    }
    // Paired service tracks and one repaired slab reveal how this backland is used.
    for (const side of [-1, 1]) b(0x68675a, x + side * 1.05, .071, z,
      .24, .016, d * .85, 0, 0, Finish.grime);
    b(0x9a9684, x + w * .24, .073, z - d * .17, w * .20, .026, d * .32, 0, 0, Finish.paving);
    for (let i = 0; i < 5; i++) b(0x777d53, x - w / 2 + .27 + i * .24, .105,
      z + d * .32 - i * .16, .18, .13, .24, 0, i * .38, Finish.foliage, [.3, .5, 0, 0]);
  }
  const drainX = x + w / 2 - .73, drainZ = z - d / 2 + .7;
  b(0x555e57, drainX, .073, drainZ, .82, .027, .73, 0, 0, Finish.castIron);
  for (let i = 0; i < 4; i++) b(0x83877a, drainX - .25 + i * .16, .093, drainZ,
    .047, .014, .54, 0, 0, Finish.steel);
}

function workingFixture(batch: CityBatch, f: Fixture): void {
  const b = batch.box.bind(batch), { x, z, width: w, depth: d, height: h } = f;
  if (f.kind === 'boiler') {
    // Tank access and gauges sit within the existing solid plant footprint.
    const face = z + d / 2 - .10, ladder = x - w * .30;
    for (const side of [-1, 1]) b(0x6c756c, ladder + side * .44, h * .51, face,
      .09, h * .94, .11, 0, 0, Finish.steel);
    for (let y = .72; y < h * .94; y += .47) b(0x9d9d84, ladder, y, face + .07,
      .91, .08, .13, 0, 0, Finish.steel);
    b(0x555d54, x + w * .29, h * .64, face, .25, h * .47, .23, 0, 0, Finish.steel);
    b(0xaeb0a0, x + w * .29, h * .54, face + .14, .48, .48, .13, 0, 0, Finish.paint);
    b(0x424f48, x + w * .31, h * .57, face + .22, .07, .20, .04);
    b(0x939786, x, h + .89, z, w * .22, .23, d * .27, 0, 0, Finish.steel);
    b(0x5b665c, x, h + 1.04, z, w * .18, .09, d * .21, 0, 0, Finish.steel);
    for (let i = 0; i < 3; i++) b(0x8d624b, x + w * (.05 + i * .11), h * .39,
      face + .024, .15 + i * .04, h * (.37 - i * .045), .045, 0, 0, Finish.grime);
  } else if (f.kind === 'pumpjack') {
    b(0x4c6158, x - w * .27, .93, z, w * .23, .78, d * .39, 0, 0, Finish.steel);
    for (let i = 0; i < 5; i++) b(0x9a9a7e, x - w * .27 + (i - 2) * .21, 1.34,
      z, .075, .12, d * .41, 0, 0, Finish.steel);
    b(0x687567, x, .85, z + d * .32, w * .78, .21, .25, 0, 0, Finish.steel);
    for (const side of [-1, 1]) {
      b(0x899a86, x + side * w * .33, 1.04, z + d * .32, .31, .62, .35, 0, 0, Finish.steel);
      b(0xa27d4a, x + side * w * .33, 1.37, z + d * .32, .74, .12, .16);
      b(0xa27d4a, x + side * w * .33, 1.37, z + d * .32, .15, .12, .66);
    }
    b(0xc2baa0, x - w * .31, .66, z + d * .43, .62, .27, .06);
    b(0x5c6557, x - w * .31, .66, z + d * .44, .35, .07, .04);
  } else if (f.kind === 'pen') {
    b(0x817759, x, .025, z, w - 1, .05, d - 1, 0, 0, Finish.lawn);
    const seed = seedAt(x, z);
    for (let i = 0; i < 9; i++) {
      const px = x + (noise(seed, i) - .5) * (w - 3), pz = z + (noise(seed, i + 10) - .5) * (d - 3);
      b(0x6e674e, px, .059, pz, .8 + i % 3 * .42, .025, .47 + i % 2 * .36,
        0, i * .51, Finish.grime);
    }
    for (const side of [-1, 1]) b(0xa79a7c, x + side * w / 2, .7, z,
      .23, .46, .26, 0, 0, Finish.steel);
  } else if (f.kind === 'crate') {
    for (const side of [-1, 1]) {
      b(0x536b61, x + side * w * .25, h + .055, z, .13, .045, d * .94, 0, 0, Finish.steel);
      b(0x536b61, x + side * w * .25, h * .52, z + d / 2 - .025, .13, h * .92, .07, 0, 0, Finish.steel);
    }
    b(0xc5b797, x, h * .65, z + d / 2 + .015, Math.min(1, w * .35), .37, .035);
    for (let i = 0; i < 3; i++) b(0x52675d, x - .19 + i * .18, h * .65,
      z + d / 2 + .04, .055, .23, .018);
  } else if (f.kind === 'oil-tank') {
    b(0x687c6c, x - w * .29, 1.42, z, .13, .37, .13, 0, 0, Finish.steel);
    b(0xbeb293, x + w * .28, .95, z + d * .49, .24, .43, .045);
    b(0x5c6859, x + w * .28, .92, z + d * .52, .08, .24, .025);
    b(0x5e5e45, x, .019, z, w * .81, .035, d * .92, 0, 0, Finish.grime);
  }
}

function woodlandEdge(region: Region, add: Add): void {
  // The western woodlot is beyond Upper Bellwether's playable bank, on its
  // existing lowered backdrop. No new trunks occupy accessible grass or roads.
  const { minX, minZ, maxZ } = region.bounds;
  for (let z = minZ + 61; z < maxZ - 65; z += 48) {
    const seed = seedAt(minX, z), x = minX - 25;
    add(x, z, batch => {
      const b = batch.box.bind(batch), ground = -2.35;
      b(0x69734f, x - 5, -2.23, z, 38, .35, 42, 0, 0, Finish.lawn);
      for (let i = 0; i < 3; i++) {
        const tx = x - i * 9 + noise(seed, i) * 5, tz = z - 14 + i * 13 + noise(seed, i + 4) * 4;
        const h = 7.1 + noise(seed, i + 8) * 4.3, part = partsAt(b, tx, tz);
        b(0x665b44, tx, ground + h * .31, tz, .52, h * .62, .55, 0, 0, Finish.weatherboard);
        if ((seed + i) % 3 === 0) {
          for (let tier = 0; tier < 4; tier++) {
            const width = 4.9 - tier * .95;
            b(tier % 2 ? 0x586e4c : 0x64764f, tx, ground + h * (.43 + tier * .16), tz,
              width, h * .34, width * .93, 0, i * .17, Finish.needles, [.07, .08, 0, 0]);
          }
        } else {
          for (let arm = 0; arm < 3; arm++) {
            const angle = arm * 2.09 + i, dx = Math.cos(angle) * 1.9, dz = Math.sin(angle) * 1.9;
            member(part, [0, ground + h * .43, 0], [dx, ground + h * .78, dz], .18, .23,
              [0x78684b, Finish.weatherboard]);
            b(arm % 2 ? 0x7d8153 : 0x8e8657, tx + dx * .69, ground + h * (.79 + arm % 2 * .08), tz + dz * .69,
              3.9, h * .39, 3.7, 0, angle * .2, Finish.foliage, [.55, .67, .03, 0]);
          }
        }
      }
    });
  }
}

/** Register local details in the regional renderer's existing streaming tiles.
 * Most additions are ground-level; tall dressing belongs only to existing
 * solid vegetation, impassable water, or the unplayable woodland backdrop. */
export function addRegionalLandscape(region: Region, add: Add): void {
  const furniture = fixtures(region);
  for (const f of furniture) {
    if (f.kind === 'tree') add(f.x, f.z, batch => treeLife(batch, f));
    else if (f.kind === 'hedge') add(f.x, f.z, batch => hedgeLife(batch, f));
    else if (f.kind === 'field') add(f.x, f.z, batch => fieldLife(batch, f));
    else if (f.kind === 'stream') add(f.x, f.z, batch => streamLife(batch, f));
    else if (f.kind === 'beach' || f.kind === 'tide') add(f.x, f.z, batch => shoreLife(batch, f, furniture));
    else if (['boiler', 'pumpjack', 'pen', 'crate', 'oil-tank'].includes(f.kind))
      add(f.x, f.z, batch => workingFixture(batch, f));
  }
  const yards: Patch[] = [];
  for (const lot of region.lots) {
    if (lot.variant % 3 !== 1) continue;
    const p = { x: lot.x, z: lot.z - lot.front * (lot.depth / 2 + 8.5),
      width: Math.min(18, lot.width * .68), depth: 6.3 };
    if (!clearGround(region, furniture, p) || yards.some(other => intersects(p, other, 2))) continue;
    yards.push(p);
    add(p.x, p.z, batch => yardSurface(batch, p, region, lot.variant));
  }
  if (region.id === 'upper') woodlandEdge(region, add);
}
