import * as THREE from 'three';
import { BOARDWALK_PAVILION, BOARDWALK_SHOPS } from '../boardwalk';
import type { CityBatch } from './city';
import type { Part } from './building-parts';
import { Finish } from './city-surfaces';
import { member, partsAt } from './structural-members';

const cream = 0xe1d4ad, iron = 0x3d5b58, brass = 0xb39a61, dark = 0x293e40;
const stock = [0xd4b777, 0xc18573, 0x84a29a, 0xb4ba93, 0xb98857, 0xd3c9aa];
const shops = [
  { name: 'STRAND ICES', line: 'HAND SCOOPED · SINCE 1964', wall: 0xbc877b, roof: 0x728f87, stripe: 0xb9685d, ink: '#fff1ce', paper: '#89534d' },
  { name: 'SALT & BATTER', line: 'FRESH FISH · HOT CHIPS', wall: 0x6b8d8d, roof: 0x637d80, stripe: 0xc09b58, ink: '#f4e4b8', paper: '#365657' },
  { name: 'LUCKY TIDE', line: 'AMUSEMENTS · ONE MORE GO', wall: 0x668d86, roof: 0x8d777d, stripe: 0xb87370, ink: '#ffe1a0', paper: '#3e5c58' },
  { name: 'PAPER MOON', line: 'POSTCARDS · CURIOS · KEEPSAKES', wall: 0xb6b79b, roof: 0x7b9b94, stripe: 0x72928c, ink: '#f7e9c7', paper: '#5d7166' },
  { name: 'THE PEARL', line: 'COFFEE · CAKES · SEA AIR', wall: 0xa27d70, roof: 0x879383, stripe: 0x7d9890, ink: '#f8e5bf', paper: '#6d514c' },
  { name: 'GULL & LINE', line: 'BAIT · TACKLE · BOARDS', wall: 0x9b9c7a, roof: 0x6e8790, stripe: 0xc49c64, ink: '#eee3bc', paper: '#425b63' },
] as const;

/** Sign faces are modest, locally generated textures; the structure remains
 * real, weather-aware city geometry and uses the district's shared batches. */
function sign(group: THREE.Group, title: string, subtitle: string, x: number, y: number, z: number,
  width: number, ink: string, paper: string, yaw = -Math.PI / 2, pitch = .46): void {
  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = paper; ctx.fillRect(0, 0, 768, 192);
  ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.strokeRect(9, 9, 750, 174);
  ctx.globalAlpha = .36; ctx.strokeRect(15, 15, 738, 162); ctx.globalAlpha = 1;
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '800 72px "Arial Narrow", Arial, sans-serif'; ctx.fillText(title, 384, 82, 704);
  ctx.font = '500 22px Arial, sans-serif'; ctx.fillText(subtitle, 384, 143, 690);
  // Small end diamonds keep the old enamel plates coherent from shop to shop.
  for (const cx of [38, 730]) {
    ctx.save(); ctx.translate(cx, 145); ctx.rotate(Math.PI / 4); ctx.fillRect(-4, -4, 8, 8); ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), material);
  mesh.name = `boardwalk-sign:${title}`; mesh.rotation.order = 'YXZ'; mesh.rotation.y = yaw; mesh.rotation.x = -pitch;
  mesh.position.set(x, y, z); group.add(mesh);
}

function localPart(batch: CityBatch, x: number, z: number): Part {
  return (u, v, w, d, low, high, color, finish, profile, glow, yaw = 0) =>
    batch.box(color, x - v, (low + high) / 2, z + u, w, high - low, d, glow, yaw - Math.PI / 2, finish, profile);
}

function ribbon(p: Part, width: number, depth: number, y: number, height: number, color: number): void {
  for (const s of [-1, 1]) {
    p(s * width / 2, 0, .16, depth + .18, y, y + height, color);
    p(0, s * depth / 2, width + .18, .16, y, y + height, color);
  }
}

function hatch(p: Part, u: number, width: number, wall: number, index: number): void {
  // An actual shallow alcove: a dark back, two returns, and visible stock.
  p(u, 4.73, width, .19, 1.0, 2.93, dark);
  p(u, 4.92, width + .18, .18, .84, 1.08, cream, Finish.weatherboard);
  for (const side of [-1, 1]) p(u + side * (width / 2 + .08), 4.91, .16, .25, 1.02, 3.09, cream);
  p(u, 4.92, width + .32, .19, 2.96, 3.12, cream);
  p(u, 4.97, width - .15, .08, 2.71, 2.88, wall);
  for (let i = 0; i < 5; i++) {
    const xx = u + (i - 2) * (width - .65) / 5;
    const height = .19 + ((i + index) % 3) * .06;
    p(xx, 4.89, .29, .18, 1.09, 1.09 + height, stock[(i + index) % stock.length]);
    p(xx, 4.99, .19, .04, 1.1, 1.18, cream);
  }
  p(u, 4.89, width - .38, .12, 2.54, 2.60, brass, Finish.zinc);
}

function awning(p: Part, width: number, paint: number, y: number, scalloped = true): void {
  const count = 12, pitch = width / count;
  // A pitched, striped canvas extends only above head height into the walk.
  for (let i = 0; i < count; i++) {
    const u = (i + .5 - count / 2) * pitch;
    p(u, 5.05, pitch + .012, 1.80, y, y + .66, i % 2 ? cream : paint,
      Finish.paint, [1, .06, 0, -.47]);
    p(u, 5.89, pitch + .008, .12, y - (scalloped && i % 2 ? .31 : .22), y + .10,
      i % 2 ? cream : paint);
  }
  p(0, 5.93, width + .12, .13, y + .07, y + .19, cream);
  for (const side of [-1, 1]) {
    member(p, [side * (width / 2 - .2), y - .65, 4.93], [side * (width / 2 - .2), y + .06, 5.77], .075, .075, [iron, Finish.castIron]);
  }
}

function vents(p: Part, x: number, z: number, base: number, width: number, height: number): void {
  p(x, z, width, .12, base, base + height, iron);
  for (let i = 0; i < 4; i++) p(x, z + .08, width + .13, .17, base + .06 + i * height / 4,
    base + .13 + i * height / 4, 0xa9afa0, Finish.zinc);
}

/** A small dimensional sign, deliberately chunky enough to read from the
 * gameplay camera rather than disappearing into a photorealistic texture. */
function roofEmblem(p: Part, index: number, base: number): void {
  const u = 0, v = 2.4;
  p(u, v, 2.0, 1.25, base, base + .24, iron, Finish.castIron);
  p(u, v, .22, .24, base + .14, base + 1.12, brass, Finish.zinc);
  if (index === 0) {
    for (let tier = 0; tier < 4; tier++) p(u, v, .27 + tier * .21, .25 + tier * .18,
      base + .42 + tier * .29, base + .73 + tier * .29, 0xc49b63);
    p(u, v, 1.65, 1.35, base + 1.52, base + 2.43, 0xe8d6ab, Finish.paint, [.72, .72, 0, 0]);
    p(u - .27, v + .03, 1.10, 1.25, base + 2.19, base + 2.87, 0xc9878a, Finish.paint, [.50, .65, 0, 0]);
    p(u + .36, v + .08, .26, .30, base + 2.79, base + 3.02, 0xb65d5a);
  } else if (index === 1) {
    p(u, v, 2.60, .58, base + 1.16, base + 2.05, 0xd3c994, Finish.paint, [.63, .80, .15, 0]);
    p(u - 1.48, v, .80, .60, base + 1.00, base + 2.25, 0x8faaa1, Finish.paint, [.3, .84, .35, 0]);
    p(u + 1.00, v + .31, .14, .07, base + 1.66, base + 1.80, dark);
    p(u, v, .82, .28, base + 2.03, base + 2.36, 0xa4b2a0, Finish.paint, [.08, .8, -.25, 0]);
  } else if (index === 2) {
    p(u, v, 2.1, .65, base + .72, base + 2.46, 0xbb7b65, Finish.paint, [.70, 1, 0, 0], .1);
    p(u, v + .36, 1.44, .10, base + 1.05, base + 2.18, 0xe3bf75, Finish.paint, [.18, 1, 0, 0], .45);
    for (const s of [-1, 1]) p(u + s * 1.13, v, .60, .53, base + 1.37, base + 1.87, 0xe3bf75, Finish.paint, undefined, .1);
    p(u, v, .35, .58, base + 2.44, base + 2.86, 0xe3bf75, Finish.paint, undefined, .1);
  } else if (index === 3) {
    for (let i = 0; i < 3; i++) {
      const tilt = (i - 1) * .13;
      p((i - 1) * .49, v - i * .04, 1.38, .16, base + 1.02 + i * .16, base + 2.43 + i * .16,
        [0xbb8a70, 0xa9b8a0, cream][i], Finish.paint, undefined, 0, tilt);
      p((i - 1) * .49, v + .10 - i * .04, .98, .03, base + 1.39 + i * .16, base + 2.17 + i * .16,
        [0x729c9d, 0xbda36e, 0x7b9990][i], Finish.paint, undefined, 0, tilt);
    }
  } else if (index === 4) {
    p(u, v, 2.1, 1.4, base + .80, base + 1.04, cream);
    p(u, v, 1.43, 1.17, base + 1.02, base + 2.16, cream, Finish.paint, [.87, .87, 0, 0]);
    p(u, v, 1.20, .96, base + 2.15, base + 2.21, 0x594b3c);
    p(u + .94, v, .52, .36, base + 1.24, base + 1.96, cream);
    p(u + .95, v, .18, .39, base + 1.43, base + 1.78, dark);
    for (let i = 0; i < 3; i++) p(u + (i % 2 ? .18 : -.05), v, .12, .12, base + 2.43 + i * .27, base + 2.64 + i * .27, 0xc8c5ad);
  } else {
    for (const side of [-1, 1]) {
      p(u + side * .50, v, .60, .36, base + .71, base + 3.04, side > 0 ? cream : 0xd1a66d,
        Finish.paint, [.23, .7, 0, 0], 0, side * .14);
      p(u + side * .50, v + .21, .14, .055, base + 1.23, base + 2.68, 0x688d8b, Finish.paint, undefined, 0, side * .14);
    }
  }
}

function displayDetails(p: Part, index: number): void {
  if (index === 0) {
    // Stainless gelato case and pastel tubs sit inside the serving hatch.
    p(0, 4.81, 4.55, .42, 1.14, 1.29, 0xa4b2a8, Finish.zinc);
    for (let i = 0; i < 6; i++) p((i - 2.5) * .67, 4.94, .55, .20, 1.29, 1.47,
      [0xe3c3aa, 0xb9c7a2, 0xb49b86, 0xd09a9c, 0xd3c09d, 0xb1bdbb][i]);
    p(3.65, 4.93, .78, .17, 1.16, 2.60, 0xd6caa9);
    for (let i = 0; i < 3; i++) p(3.65, 5.04, .51, .05, 1.35 + i * .35, 1.49 + i * .35, stock[i]);
  } else if (index === 1) {
    p(-1.7, 4.89, 1.5, .3, 1.17, 1.65, 0x7b9691, Finish.zinc);
    for (let i = 0; i < 5; i++) p(-.05 + i * .48, 4.92, .29, .16, 1.18, 1.45, 0xd8c38d,
      Finish.paint, [.6, .5, 0, 0]);
    p(3.6, 4.9, 1.2, .18, 1.25, 2.5, dark);
    for (let i = 0; i < 5; i++) p(3.5, 5.02, .74 - i % 2 * .14, .04, 1.49 + i * .18, 1.53 + i * .18, cream);
  } else if (index === 2) {
    for (let i = 0; i < 4; i++) {
      const u = (i - 1.5) * 1.53;
      p(u, 4.79, 1.15, .28, .16, 1.75, [0x996c6f, 0x698d98, 0xa69765, 0x799585][i]);
      p(u, 4.97, .79, .07, 1.03, 1.59, 0x203e49);
      p(u, 5.02, .56, .04, 1.19, 1.43, [0x7fb6ae, 0xd6b678, 0xc49092, 0x98b5a0][i], Finish.paint, undefined, .45);
      p(u, 4.98, 1.13, .18, .81, .97, dark);
      p(u, 5.00, .79, .09, 1.76, 2.04, 0xd9c28d, Finish.paint, undefined, .1);
      for (const s of [-1, 1]) p(u + s * .26, 5.08, .12, .08, .98, 1.06, s > 0 ? 0xbb7870 : 0x7bab9e);
    }
  } else if (index === 3) {
    for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) {
      const u = (i - 3) * .68;
      p(u, 4.94, .51, .075, 1.21 + row * .45, 1.55 + row * .45, stock[(row + i) % stock.length]);
      p(u, 4.99, .36, .025, 1.27 + row * .45, 1.43 + row * .45, row % 2 ? 0x668f91 : 0xa8996e);
    }
    for (const s of [-1, 1]) p(s * 3.5, 4.94, .78, .15, 1.18, 2.72, 0xb6aa88, Finish.weatherboard);
  } else if (index === 4) {
    p(-1.8, 4.86, 1.9, .27, 1.16, 1.91, 0xa5aca0, Finish.zinc);
    p(-1.8, 5.03, 1.68, .065, 1.36, 1.56, dark);
    for (const s of [-1, 1]) {
      p(-1.8 + s * .52, 5.08, .19, .12, 1.19, 1.32, cream);
      p(-1.8 + s * .52, 5.09, .10, .08, 1.60, 1.70, brass);
    }
    for (let i = 0; i < 4; i++) p(.35 + i * .69, 4.91, .44, .26, 1.16, 1.36 + i % 2 * .15, stock[i]);
    p(3.7, 4.92, .71, .18, 1.20, 2.61, dark);
    for (let i = 0; i < 5; i++) p(3.7, 5.03, .45, .04, 1.42 + i * .19, 1.47 + i * .19, cream);
  } else {
    for (let i = 0; i < 3; i++) {
      const u = (i - 1) * 1.38;
      p(u, 4.87, .65, .17, .45, 2.69, [cream, 0xcba774, 0x81a49b][i], Finish.paint, [.36, .65, 0, 0]);
      p(u, 4.98, .11, .05, .82, 2.29, 0xb97562);
    }
    for (let i = 0; i < 4; i++) p(3.0 + i * .28, 4.9, .075, .08, .93, 2.83 + i % 2 * .17, brass, Finish.zinc);
  }
}

export function buildBoardwalkShop(batch: CityBatch, group: THREE.Group, index: number): void {
  const lot = BOARDWALK_SHOPS[index], theme = shops[index];
  if (!lot || !theme) return;
  const { x, z } = lot, p = localPart(batch, x, z), arcade = index === 2;
  const facadeWidth = lot.depth, depth = lot.width, eave = lot.height;
  // The counter is closed to walking, but the rendering has a genuine recess
  // instead of a glowing window stamped over a featureless solid cube.
  p(0, -.12, facadeWidth - .3, depth - .3, .04, eave, theme.wall, Finish.weatherboard);
  p(0, 4.83, facadeWidth - .62, .26, .08, arcade ? .29 : .92, theme.wall, Finish.weatherboard);
  p(0, 4.88, facadeWidth - .30, .24, 3.08, eave + .02, theme.wall);
  // Interior shadow plane is set in front of the body; stock is fully inside
  // the original collision footprint, including its projecting sill.
  p(0, 4.88, 8.70, .08, arcade ? .28 : .94, 3.08, dark);
  for (const end of [-1, 1]) {
    p(end * (facadeWidth / 2 - .18), 0, .25, depth + .03, .05, eave + .14, cream, Finish.weatherboard);
    p(end * (facadeWidth / 2 - .18), 4.91, .31, .14, .06, eave + .16, cream);
    p(end * (facadeWidth / 2 - .44), -4.95, .14, .13, .22, eave + .10, iron, Finish.zinc);
  }
  ribbon(p, facadeWidth + .06, depth + .1, .12, .17, 0x758477);
  ribbon(p, facadeWidth + .12, depth + .15, eave -.12, .20, cream);
  if (arcade) {
    for (const u of [-4.46, 4.46]) p(u, 4.95, .20, .13, .08, 3.07, brass);
  } else hatch(p, -.50, 6.94, theme.wall, index);
  displayDetails(p, index);
  // Painted side shutters, electrical conduit and a rear service door make
  // every approach read as an inhabited building, not a one-sided stage flat.
  for (const side of [-1, 1]) {
    p(side * (facadeWidth / 2 + .025), -.85, .13, 2.0, 1.43, 2.78, iron);
    for (let slat = 0; slat < 7; slat++) p(side * (facadeWidth / 2 + .10), -.85, .09, 1.81,
      1.50 + slat * .17, 1.58 + slat * .17, 0xaeb6a1, Finish.zinc);
  }
  p(2.67, -4.96, 1.30, .13, .08, 2.57, iron);
  p(2.67, -5.035, 1.04, .06, .21, 2.40, 0x7d958a, Finish.weatherboard);
  p(3.06, -5.08, .11, .04, 1.04, 1.23, brass, Finish.zinc);
  p(-4.9, -4.96, .11, .14, .27, eave + .12, 0xaeb4a4, Finish.zinc);
  p(-4.4, -5.0, .62, .18, 1.03, 1.77, iron, Finish.zinc);
  for (let i = 0; i < 3; i++) p(-4.4, -5.11, .37, .04, 1.18 + i * .15, 1.22 + i * .15, brass);

  if (index === 2 || index === 3) {
    // Arcade stepped parapets; a lower drainable zinc roof sits behind them.
    p(0, -.35, facadeWidth + .24, depth + .30, eave + .02, eave + .28, theme.roof, Finish.zinc);
    for (const side of [-1, 1]) p(side * (facadeWidth / 2 + .06), 0, .29, depth + .5, eave + .18, eave + .58, cream);
    p(0, 4.78, facadeWidth + .48, .42, eave + .08, eave + .94, theme.wall, Finish.deco);
    p(0, 4.78, facadeWidth *.65, .42, eave + .94, eave + 1.32, cream);
    p(0, 4.78, facadeWidth *.38, .42, eave + 1.32, eave + 1.60, theme.stripe);
    p(0, 4.99, facadeWidth + .54, .10, eave + .70, eave + .83, brass, Finish.zinc);
    for (let i = -5; i <= 5; i++) p(i * .99, 4.99, .14, .09, eave + .29, eave + .45, cream, Finish.paint, undefined, .45);
  } else {
    // A real ridge, shaped hips and seams distinguish the roof against the
    // repeated paving grid at the usual high camera angle.
    p(0, 0, facadeWidth + .55, depth + .45, eave + .06, eave + 1.55, theme.roof,
      Finish.zinc, [.78, .08, 0, 0]);
    p(0, 0, facadeWidth * .79, .24, eave + 1.49, eave + 1.69, cream, Finish.zinc);
    for (const side of [-1, 1]) p(0, side * (depth / 2 + .19), facadeWidth + .63, .19,
      eave - .01, eave + .22, cream, Finish.weatherboard);
    const seamCount = 7;
    for (let i = 0; i < seamCount; i++) {
      const u = (i - (seamCount - 1) / 2) * 1.35;
      for (const s of [-1, 1]) member(p, [u, eave + 1.59, 0], [u, eave + .18, s * (depth / 2 + .12)], .065, .065, [0xaab5a1, Finish.zinc]);
    }
  }
  if (index === 1 || index === 4) {
    p(-3.9, -1.5, 1.45, 1.42, eave + 1.05, eave + 2.11, 0x9baba1, Finish.zinc);
    p(-3.9, -1.5, 1.81, 1.72, eave + 2.09, eave + 2.29, iron, Finish.zinc);
    vents(p, -3.9, -.77, eave + 1.22, 1.02, .64);
  }
  awning(p, facadeWidth - .16, theme.stripe, 3.20, index !== 2);
  // Thin bulbs along the soffit have no independent point-light cost.
  for (let i = 0; i < 9; i++) p((i - 4) * 1.17, 5.72, .13, .14, 3.07, 3.21,
    index === 2 && i % 3 === 0 ? 0xc7908d : 0xe4c48a, Finish.paint, undefined, .45);
  const fasciaY = index === 2 || index === 3 ? eave + .55 : eave + .02;
  sign(group, theme.name, theme.line, x - 5.08, fasciaY, z, 10.65, theme.ink, theme.paper);
  roofEmblem(p, index, eave + (index === 2 || index === 3 ? .30 : 1.55));
  // The smaller roof enamel faces the game's north-up camera. Its real tray
  // and mounting shoes sit above the pitched sheets without z-fighting.
  for (const v of [-3.55, 3.55]) p(3.0, v, 1.98, .15, eave + .39, eave + 1.76, iron, Finish.zinc);
  p(3.0, 0, 2.22, 8.59, eave + 1.73, eave + 1.81, cream, Finish.zinc);
  sign(group, theme.name, index === 2 ? 'SKEE BALL · PINBALL · PRIZES' : 'PALACE BOARDWALK',
    x, eave + 1.823, z + 3.0, 8.4, '#e2d8b6', theme.paper, 0, Math.PI / 2);
}

export function buildBoardwalkPavilion(batch: CityBatch, group: THREE.Group): void {
  const { x, z, width, depth } = BOARDWALK_PAVILION;
  const p = partsAt(batch.box.bind(batch), x, z), eave = 5.0;
  const wood = 0x9f8b68, teal = 0x5f8179;
  // Patterned floor is flush with the promenade. The west third is a clear
  // walking route; the music equipment lives against the east balustrade.
  p(0, 0, width - .25, depth - .25, -.03, .036, wood, Finish.weatherboard);
  for (const side of [-1, 1]) {
    p(side * (width / 2 - .39), 0, .13, depth - .45, .037, .051, cream);
    p(0, side * (depth / 2 - .39), width - .45, .13, .037, .051, cream);
  }
  for (let i = -3; i <= 3; i++) {
    p(0, i * 2.1, width - .95, .055, .037, .047, 0x716f59);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const px = sx * (width / 2 - .4), pz = sz * (depth / 2 - .4);
    p(px, pz, .74, .74, .04, .33, iron, Finish.castIron);
    p(px, pz, .43, .43, .30, eave -.32, teal, Finish.weatherboard);
    p(px, pz, .66, .66, .36, .51, cream);
    p(px, pz, .67, .67, eave -.49, eave -.17, cream);
    member(p, [px, eave - 1.14, pz], [px - sx * 1.66, eave -.11, pz], .17, .20, [cream, Finish.weatherboard]);
    member(p, [px, eave - 1.14, pz], [px, eave -.11, pz - sz * 1.66], .17, .20, [cream, Finish.weatherboard]);
  }
  for (const s of [-1, 1]) {
    p(s * width / 2, 0, .33, depth + .75, eave -.25, eave + .16, cream);
    p(0, s * depth / 2, width + .75, .33, eave -.25, eave + .16, cream);
    // Roof has chamfered corners and a clerestory lantern, with its rafters
    // visible from under the canopy through the open sides.
    member(p, [-width / 2, eave + .06, s * depth / 2], [0, eave + 2.35, s * depth / 2], .20, .20, [cream, Finish.weatherboard]);
    member(p, [width / 2, eave + .06, s * depth / 2], [0, eave + 2.35, s * depth / 2], .20, .20, [cream, Finish.weatherboard]);
  }
  p(0, 0, width + 1.25, depth + 1.25, eave + .04, eave + 2.42, teal, Finish.copper, [.13, .78, 0, 0]);
  p(0, 0, 2.25, depth *.80, eave + 2.39, eave + 2.58, cream, Finish.zinc);
  p(0, 0, 2.2, depth *.55, eave + 2.56, eave + 3.47, 0x9fb5a6, Finish.skylight);
  p(0, 0, 3.03, depth *.62, eave + 3.42, eave + 4.16, teal, Finish.copper, [.07, .88, 0, 0]);
  p(0, 0, .19, depth *.63, eave + 4.12, eave + 4.27, brass, Finish.zinc);
  for (const s of [-1, 1]) {
    for (let i = -3; i <= 3; i++) p(s * 1.13, i * 1.41, .12, .12, eave + 2.57, eave + 3.45, cream);
  }
  // Standing seams follow the roof slope, including the return hips.
  for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) {
    member(p, [s * (width / 2 + .56), eave + .17, i * 1.9],
      [s * .95, eave + 2.46, i * 1.49], .065, .07, [0xa7b4a0, Finish.zinc]);
  }
  // Small suspended festival lamps and restrained scalloped trim.
  for (const s of [-1, 1]) for (let i = -5; i <= 5; i++) {
    p(s * (width / 2 + .10), i * 1.65, .12, .12, eave -.67, eave -.21, iron);
    p(s * (width / 2 + .10), i * 1.65, .24, .24, eave -.80, eave -.58, 0xe5c98d, Finish.paint, undefined, .45);
    p(s * (width / 2 + .19), i * 1.65, .15, .41, eave -.34, eave -.15, cream);
  }
  sign(group, 'PALACE PAVILION', 'LIVE AT THE STRAND · EVERY SUMMER',
    x - width / 2 -.27, eave + .18, z, 12.8, '#f2e5be', '#496e66', -Math.PI / 2, .52);
  // East-side backline: one consolidated collision footprint is supplied by
  // the layout, leaving the rest of the pavilion freely walkable.
  const stageX = width / 2 - 1.4;
  p(stageX, 0, 2.25, 9.0, .04, .17, 0x657165, Finish.weatherboard);
  for (const s of [-1, 1]) {
    p(stageX, s * 3.9, 1.11, 1.27, .17, 1.73, dark);
    p(stageX -.59, s * 3.9, .08, 1.05, .35, 1.53, 0x566b62, Finish.castIron);
    for (let i = 0; i < 5; i++) p(stageX -.64, s * 3.9, .035, .86, .44 + i * .21, .49 + i * .21, iron);
    p(stageX -.63, s * 3.9, .04, .25, 1.56, 1.66, brass);
  }
  // Voxel drum kit: rings, skin, cymbals and stands are deliberately clear.
  p(stageX -.1, .5, 1.0, 1.38, .18, 1.36, 0xa57b62);
  p(stageX -.64, .5, .11, 1.11, .29, 1.25, cream);
  p(stageX -.71, .5, .045, .86, .42, 1.12, 0x7f8e7f);
  for (const s of [-1, 1]) {
    p(stageX + .05, .5 + s *.98, .68, .65, .98, 1.65, 0x9c6b5c);
    p(stageX + .05, .5 + s *.98, .72, .68, 1.63, 1.72, cream);
    p(stageX -.28, .5 + s *1.68, .08, .08, .20, 2.08, iron);
    p(stageX -.28, .5 + s *1.68, .88, .88, 2.08, 2.16, brass, Finish.zinc, [.78, .78, 0, 0]);
  }
  p(stageX -.75, -2.15, .09, .09, .18, 2.39, iron);
  member(p, [stageX -.75, 2.39, -2.15], [stageX -1.10, 2.61, -1.61], .07, .08, [iron, Finish.castIron]);
  p(stageX -1.10, -1.61, .15, .28, 2.56, 2.70, 0xaaa991, Finish.zinc);
}
