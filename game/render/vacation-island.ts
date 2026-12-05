import * as THREE from 'three';
import { ISLAND_ATTRACTIONS, ISLAND_BOUNDS, ISLAND_COAST, ISLAND_PALMS, ISLAND_SOLIDS, islandAttractionAt } from '../vacation-island';
import type { GameState, Vec2, WorldDefinition } from '../core/types';
import { activeProtagonist } from '../protagonists';
import { bodyShape } from '../nutrition';
import { applyBodyShape, createOutfitCharacter } from './clothing-models';
import { createCharacterMesh, disposeModel, poseCharacter, type StreetWardrobe } from './models';
import { frameCamera, streetCameraDepth } from './camera';
import { VenueBatch, disposeVenueGeometry, type RoomBox } from './venue-props';

const colors = { ocean: 0x367e8c, shallows: 0x65b9b3, sand: 0xd8cba2, grass: 0x829168, timber: 0x8b7858,
  trim: 0x3b756f, cream: 0xe6dfc7, dark: 0x304b4a, coral: 0xc38c76, brass: 0xbfa26c };
const cameraWorld: WorldDefinition = {
  bounds: { ...ISLAND_BOUNDS }, roads: { vertical: [], horizontal: [], width: 1 }, obstacles: ISLAND_SOLIDS.map(box => ({ ...box })),
  locations: { yard: { x: 0, z: 0 }, starter: { x: 0, z: 0 }, target: { x: 0, z: 0 }, repair: { x: 0, z: 0 }, sideJob: { x: 0, z: 0 }, sideDrop: { x: 0, z: 0 } },
};
const noise = (n: number) => { const value = Math.sin(n * 127.1 + 311.7) * 43758.5453; return value - Math.floor(value); };

function islandShape(scale: number, y: number, color: number, offsetX = 0, offsetZ = 0): THREE.Mesh {
  const shape = new THREE.Shape();
  ISLAND_COAST.forEach((point, i) => {
    const x = point.x * scale + offsetX, z = point.z * scale + offsetZ;
    if (i) shape.lineTo(x, -z); else shape.moveTo(x, -z);
  });
  shape.closePath();
  const geometry = new THREE.ShapeGeometry(shape); geometry.rotateX(-Math.PI / 2); geometry.translate(0, y, 0);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: .94, metalness: .015 }));
  mesh.receiveShadow = true; return mesh;
}

function coastlineBand(inner: number, outer: number, y: number, color: number, opacity = 1): THREE.Mesh {
  const positions: number[] = [], indices: number[] = [];
  for (const point of ISLAND_COAST) positions.push(point.x * inner, y, point.z * inner, point.x * outer, y, point.z * outer);
  for (let i = 0; i < ISLAND_COAST.length; i++) {
    const next = (i + 1) % ISLAND_COAST.length;
    indices.push(i * 2, next * 2, i * 2 + 1, i * 2 + 1, next * 2, next * 2 + 1);
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, side: THREE.DoubleSide }));
}

function localBox(kit: VenueBatch, x: number, z: number, yaw = 0): RoomBox {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return (dx, y, dz, w, h, d, color, turn = 0, finish = 'matte', lean = 0) =>
    kit.box(x + dx * c + dz * s, y, z - dx * s + dz * c, w, h, d, color, yaw + turn, finish, lean);
}

function railing(b: RoomBox, x: number, z: number, width: number): void {
  for (const y of [.62, 1.12]) b(x, y, z, width, .075, .09, colors.cream);
  const posts = Math.ceil(width / 1.7);
  for (let i = 0; i <= posts; i++) b(x - width / 2 + i * width / posts, .66, z, .10, 1.14, .10, colors.trim);
}

function bungalow(kit: VenueBatch, x: number, z: number, width: number, depth: number, color: number, number: string, porch: boolean): void {
  const b = localBox(kit, x, z), height = 2.8;
  const wallTop = height + .2, eaveY = height + .18, ridgeY = height + 1.22;
  const roofRun = depth / 2 + .43, roofRise = ridgeY - eaveY, roofPitch = Math.atan2(roofRise, roofRun);
  const roofLength = Math.hypot(roofRun, roofRise), roofY = (eaveY + ridgeY) / 2, roofThickness = .16;
  b(0, .14, 0, width + .5, .28, depth + .5, 0xb5b1a0);
  b(0, height / 2 + .2, 0, width, height, depth, color);
  for (let y = .40; y < height + .2; y += .24) {
    b(0, y, depth / 2 + .013, width - .12, .025, .028, new THREE.Color(color).multiplyScalar(.78).getHex());
    for (const side of [-1, 1]) b(side * (width / 2 + .01), y, 0, .03, .025, depth, colors.cream);
  }
  // The stepped gable meets the underside of the same slope used by the roof.
  const gableSteps = Math.ceil(depth / .4), gableDepth = depth / gableSteps;
  for (let step = 0; step < gableSteps; step++) {
    const zz = -depth / 2 + (step + .5) * gableDepth;
    const top = ridgeY - (Math.abs(zz) + gableDepth / 2) * roofRise / roofRun - roofThickness / (2 * Math.cos(roofPitch));
    if (top > wallTop) b(0, (wallTop + top) / 2, zz, width, top - wallTop + .025, gableDepth + .01, color);
  }
  for (const side of [-1, 1]) {
    b(side * (width / 2 - .09), height / 2 + .2, depth / 2 + .03, .18, height, .11, colors.cream);
    b(0, roofY, side * roofRun / 2, width + 1, roofThickness, roofLength, colors.trim, 0, 'matte', side * roofPitch);
    for (let xx = -width / 2; xx <= width / 2; xx += .43)
      b(xx, roofY + .105 * Math.cos(roofPitch), side * (roofRun / 2 + .105 * Math.sin(roofPitch)),
        .035, .045, roofLength, 0x477b70, 0, 'metal', side * roofPitch);
    b(0, eaveY - .035, side * roofRun, width + 1.05, .18, .14, colors.cream);
  }
  b(0, ridgeY + .09, 0, width + 1.12, .18, .25, 0x45756c, 0, 'metal');
  const front = depth / 2 + .08;
  b(0, 1.35, front, 1.35, 2.30, .13, 0x765f46);
  for (const side of [-1, 1]) b(side * .75, 1.4, front + .045, .13, 2.5, .13, colors.cream);
  b(0, 2.65, front + .05, 1.62, .14, .15, colors.cream); b(.43, 1.3, front + .13, .075, .13, .06, colors.brass, 0, 'metal');
  for (const side of [-1, 1]) {
    const xx = side * width * .30;
    b(xx, 1.74, front, 2.25, 1.38, .13, colors.cream); b(xx, 1.74, front + .08, 2.04, 1.17, .04, 0x567e7e, 0, 'metal');
    b(xx, 1.74, front + .12, .065, 1.19, .04, colors.cream); b(xx, 1.74, front + .12, 2.04, .06, .04, colors.cream);
    for (const edge of [-1, 1]) {
      b(xx + edge * 1.43, 1.75, front + .035, .52, 1.5, .11, colors.trim);
      for (let slat = 0; slat < 8; slat++) b(xx + edge * 1.43, 1.12 + slat * .18, front + .105, .43, .055, .08, 0x628e7c);
    }
    b(xx, 1.02, front + .20, 2.53, .13, .44, colors.cream);
  }
  kit.sign({ text: number, x: x + 1.20, y: 2.22, z: z + front + .08, w: .62, h: .40, color: colors.trim });
  if (porch) {
    const deckZ = depth / 2 + 1.65;
    b(0, .10, deckZ, width + .7, .20, 3.3, colors.timber);
    for (let xx = -width / 2; xx < width / 2 + .3; xx += .24) b(xx, .208, deckZ, .025, .015, 3.3, 0x675e4d);
    for (const side of [-1, 1]) {
      b(side * (width / 2 + .2), 1.65, depth / 2 + 2.95, .14, 3.1, .14, colors.cream);
      railing(b, side * (width / 4 + .7), depth / 2 + 3.1, width / 2 - 1.2);
    }
    // Open rafters keep the player and the rest point readable from the overhead camera.
    for (let xx = -width / 2; xx <= width / 2; xx += .82)
      b(xx, 3.18, depth / 2 + 1.65, .12, .16, 3.75, 0x537e70, 0, 'matte', .05);
    b(0, 3.18, depth / 2 + 3.1, width + 1.05, .13, .18, colors.cream);
    for (const side of [-1, 1]) {
      const xx = side * 4.3, zz = depth / 2 + 1.7;
      b(xx, .62, zz, .85, .12, 1.15, colors.cream);
      b(xx, .98, zz - .50, .85, .65, .12, colors.trim, 0, 'matte', -.12);
      for (const edge of [-1, 1]) { b(xx + edge * .32, .40, zz, .09, .62, .95, colors.timber); b(xx + edge * .45, .86, zz, .09, .10, .95, colors.timber); }
    }
    b(0, .06, depth / 2 + 3.7, 2.3, .12, 1.2, 0xb4a385);
    kit.sign({ text: 'YOUR TIME IS YOUR OWN', sub: 'BUNGALOW 02 / REST & SAVE', x, y: 2.86, z: z + depth / 2 + 3.16, w: 5.5, h: .45, color: colors.trim });
  }
  b(width / 2 + .28, 1.2, -depth * .27, .48, 2.4, 1.3, 0x9da59a, 0, 'metal');
  for (let i = 0; i < 7; i++) b(width / 2 + .54, 1.5 + i * .08, -depth * .27, .035, .035, .9, 0x586d65);
}

function buildPalms(kit: VenueBatch): void {
  ISLAND_PALMS.forEach((palm, index) => {
    const b = kit.box, leanX = Math.sin(palm.turn) * .48, leanZ = Math.cos(palm.turn) * .48;
    for (let segment = 0; segment < 13; segment++) {
      const t = (segment + .5) / 13, width = .44 - t * .19;
      b(palm.x + leanX * t * t, palm.height * t, palm.z + leanZ * t * t, width, palm.height / 13 + .025, width,
        segment % 3 === 0 ? 0x8a7853 : 0x9d885f, palm.turn + .13 * segment);
      if (segment % 2 === 0) b(palm.x + leanX * t * t, palm.height * t - .13, palm.z + leanZ * t * t, width + .06, .075, width + .06, 0x6b6e47, palm.turn);
    }
    const topX = palm.x + leanX, topZ = palm.z + leanZ;
    b(topX, palm.height + .05, topZ, .65, .75, .65, 0x557a50, palm.turn);
    for (let frond = 0; frond < 8; frond++) {
      const turn = palm.turn + frond * Math.PI / 4, sx = Math.sin(turn), sz = Math.cos(turn);
      const length = 3.6 + noise(index * 17 + frond) * 1.1;
      for (let piece = 1; piece <= 5; piece++) {
        const r = piece / 5 * length, y = palm.height + .65 - Math.pow(r / length, 1.7) * 1.55;
        b(topX + sx * r, y, topZ + sz * r, .15, .08, length / 4.4, 0x4c7547, turn, 'matte', .14 + piece * .075);
        for (const side of [-1, 1]) {
          const reach = .38 + Math.sin(piece / 6 * Math.PI) * .42;
          b(topX + sx * r + Math.cos(turn) * side * reach * .54, y - .06, topZ + sz * r - Math.sin(turn) * side * reach * .54,
            .24, .045, reach * 1.8, [0x497d4d, 0x648e51, 0x779953][(frond + piece) % 3], turn + side * .95, 'matte', .32);
        }
      }
    }
    for (const side of [-1, 1]) b(topX + side * .28, palm.height - .18, topZ + .2, .25, .32, .28, 0x746b42, side * .3);
  });
}

function path(kit: VenueBatch, points: readonly Vec2[], width = 3.1): void {
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1], b = points[index], dx = b.x - a.x, dz = b.z - a.z;
    const length = Math.hypot(dx, dz), heading = Math.atan2(dx, dz);
    kit.box((a.x + b.x) / 2, .065, (a.z + b.z) / 2, width, .045, length + .2, 0xc5bc98, heading);
    for (let offset = 0; offset < length; offset += .8) {
      const t = offset / length;
      kit.box(a.x + dx * t, .092, a.z + dz * t, width - .18, .008, .024, 0xa49d7c, heading);
    }
  }
}

function buildCafe(kit: VenueBatch): void {
  const b = localBox(kit, 14, 5.5);
  b(0, .11, 0, 11.5, .22, 6.9, 0xc4b895); b(0, 1.8, -3, 11, 3.5, 1, 0xb9c2a2);
  for (const side of [-1, 1]) {
    b(side * 5.3, 1.8, .1, .4, 3.5, 5.6, colors.cream); b(side * 5.6, 3.72, .1, .12, .22, 7.1, colors.trim);
  }
  b(0, .6, 1.3, 9.4, 1.15, 1.4, colors.trim); b(0, 1.22, 1.3, 9.7, .14, 1.65, colors.cream);
  for (let x = -4.4; x < 4.6; x += .55) b(x, .60, 2.015, .035, .89, .035, 0x2c5d59);
  // A weatherproof rear canopy opens into rafters above the serving side so the
  // bartender, counter stock and player's approach remain visible from above.
  b(0, 3.7, -2.75, 11.7, .22, 1.8, 0xc2a67a);
  for (let x = -5.5; x <= 5.5; x += .55) b(x, 3.84, -2.75, .26, .07, 1.75, colors.cream);
  for (let rafter = 0; rafter < 14; rafter++) b((rafter - 6.5) * .83, 3.72, .9, .12, .20, 5.5, colors.cream);
  b(0, 3.42, 3.65, 11.7, .4, .08, colors.trim);
  kit.sign({ text: 'THE LOW TIDE CAFÉ', sub: 'WELCOME COOLER / COMPLIMENTARY', x: 14, y: 3.42, z: 9.21, w: 8.3, h: .45, color: colors.trim });
  b(-3.8, 1.68, -1.55, 1.6, 2.9, 1.3, 0xa8b7ac, 0, 'metal'); b(-3.8, 1.8, -.86, 1.35, 2.15, .06, 0x527b79, 0, 'metal');
  b(-3.12, 1.75, -.78, .05, .64, .05, colors.cream, 0, 'metal');
  for (const y of [1.2, 1.7, 2.2]) for (let x = -4.25; x < -3.2; x += .3) b(x, y, -.8, .14, .26, .10, y < 2 ? 0xbecb8d : 0xd8ac73);
  b(2.8, 1.15, -1.5, 3.2, .12, 1.35, colors.timber); b(2.8, .65, -1.5, 3, 1.0, 1.1, 0x6e9180);
  for (let i = 0; i < 6; i++) { b(1.7 + i * .4, 1.45, -1.5, .16, .5, .16, [0x5d845d, 0xbc8c5d, 0x5f8b84][i % 3], 0, 'metal'); b(1.7 + i * .4, 1.74, -1.5, .08, .12, .08, colors.cream); }
  for (const x of [-2.4, -.9, .7]) { b(x, 1.43, 1.45, .23, .28, .23, 0xdce0be, 0, 'metal'); b(x, 1.62, 1.45, .035, .3, .035, 0xbfa36a, .12); b(x + .1, 1.56, 1.45, .14, .06, .14, 0x8aab5c); }
  kit.sign({ text: 'NO APPOINTMENTS', sub: 'LIME / ICE / SEA BREEZE', x: 14, y: 2.45, z: 3.53, w: 3.8, h: .86, color: 0x304b45 });
  for (const x of [11, 17.8]) {
    const table = localBox(kit, x, 13.5);
    table(0, .97, 0, 2, .12, 1.8, colors.cream); table(0, .49, 0, .24, .92, .24, colors.trim);
    for (const side of [-1, 1]) { table(side * .72, .06, 0, .14, .12, 1.35, colors.trim); table(side * .72, .5, 0, .12, .9, .12, colors.trim); }
    table(.45, 1.14, -.25, .18, .22, .18, 0xcfb477); table(-.3, 1.055, .3, .45, .02, .32, colors.cream, .15);
  }
}

function buildLighthouse(kit: VenueBatch): void {
  const b = localBox(kit, 22, -16);
  b(0, .18, 0, 7.1, .36, 7.1, 0xa9aa98);
  for (let level = 0; level < 14; level++) {
    const width = 6.8 - level * .13;
    b(0, .5 + level * .69, 0, width, .7, width, level === 4 || level === 9 ? colors.coral : colors.cream);
    for (const side of [-1, 1]) b(side * (width / 2 - .15), .5 + level * .69, width / 2 + .012, .12, .69, .035, 0xbdb9a2);
  }
  b(0, 10.3, 0, 6.6, .3, 6.6, colors.trim); b(0, 11.55, 0, 4.6, 2.2, 4.6, 0x577e7d, 0, 'metal');
  for (const side of [-1, 1]) {
    for (const x of [-2.42, 0, 2.42]) b(x, 11.6, side * 2.42, .12, 2.4, .12, colors.cream);
    for (const z of [-2.42, 0, 2.42]) b(side * 2.42, 11.6, z, .12, 2.4, .12, colors.cream);
    for (const y of [10.4, 12.8]) b(0, y, side * 2.42, 4.95, .14, .16, colors.cream);
    for (const y of [10.4, 12.8]) b(side * 2.42, y, 0, .16, .14, 4.95, colors.cream);
    b(0, 11.6, side * 2.45, .42, 1.2, .035, 0xf4da9f, 0, 'light');
  }
  for (let ring = 0; ring < 5; ring++) b(0, 13.02 + ring * .25, 0, 5.7 - ring * .85, .28, 5.7 - ring * .85, colors.trim);
  b(0, 14.5, 0, .09, 1.3, .09, colors.brass, 0, 'metal'); b(.4, 14.7, 0, .9, .09, .08, colors.brass, 0, 'metal');
  b(0, 1.45, 3.44, 1.6, 2.45, .15, colors.trim); b(.51, 1.3, 3.54, .075, .14, .05, colors.brass, 0, 'metal');
  b(0, 5.8, 2.9, .74, 1.2, .14, 0x4a6868); b(0, 5.8, 3, .07, 1.2, .08, colors.cream);
  kit.sign({ text: 'OLD SALT LIGHT', sub: '1911 / KEEP THE LIGHT', x: 22, y: 2.7, z: -12.42, w: 3.6, h: .72, color: colors.trim });
  const shed = localBox(kit, 29, -17);
  shed(0, 1.55, 0, 6.2, 3.1, 6.2, 0xb9b89c); shed(0, 3.2, 0, 6.7, .22, 6.7, 0x778c78);
  shed(0, 1.35, 3.14, 1.6, 2.5, .12, colors.trim); for (const x of [-2.25, 2.25]) shed(x, 1.9, 3.16, 1, 1.05, .08, 0x526f6d);
}

function buildJetty(kit: VenueBatch): void {
  const b = kit.box;
  b(0, .06, 36, 6.2, .22, 22, colors.timber);
  for (let z = 25.1; z < 47; z += .34) {
    b(0, .18, z, 6.13, .035, .30, Math.round(z * 3) % 3 ? 0xaa9270 : 0x968365);
    for (const x of [-2.7, 2.7]) b(x, .205, z, .045, .015, .045, 0x5b6862, 0, 'metal');
  }
  for (const side of [-1, 1]) for (let z = 28; z <= 46; z += 3) {
    if (side > 0 && z >= 37) continue;
    b(side * 3.04, .6, z, .22, 1.6, .22, 0x756e54);
    if (z < 46) { b(side * 3.04, 1.08, z + 1.5, .045, .045, 2.85, 0xc3b898); b(side * 3.04, .72, z + 1.5, .035, .035, 2.85, 0xc3b898); }
  }
  const desk = localBox(kit, 3.5, 30.7);
  desk(0, .68, 0, 2.5, 1.3, 1.5, colors.trim); desk(0, 1.37, 0, 2.7, .12, 1.7, colors.cream);
  desk(.6, 1.6, 0, .35, .37, .25, 0x4b6660); desk(-.55, 1.45, .18, .65, .035, .38, colors.cream, .16);
  for (const side of [-1, 1]) b(side * 3.7, 2.1, 28, .16, 4.2, .16, colors.trim);
  b(0, 4.13, 28, 8.4, .18, .34, colors.trim);
  kit.sign({ text: 'SALTWIND CAY', sub: 'COME AS YOU ARE / LEAVE WHEN YOU LIKE', x: 0, y: 3.65, z: 28.2, w: 7.8, h: .78, color: colors.trim });
  b(-3.85, 1.38, 40, .14, 2.5, .14, colors.trim);
  kit.sign({ text: 'VESPER BAY', sub: 'RETURN LAUNCH / INCLUDED', x: -3.85, y: 2.1, z: 40.05, w: 3.3, h: .70, color: colors.trim });
  for (let i = 0; i < 3; i++) {
    const x = 4.6 + i * .65;
    b(x, .45, 27.4, .55, .9, .6, [0xa58662, 0x73958d, 0xc28a72][i]); b(x, .96, 27.4, .20, .11, .08, colors.dark);
    for (const side of [-1, 1]) b(x + side * .2, .45, 27.71, .035, .86, .025, colors.cream);
  }
}

function buildSunsetDeck(kit: VenueBatch): void {
  const b = localBox(kit, 34, 10);
  b(0, .09, 0, 11.6, .18, 8, 0xa18c68);
  for (let x = -5.6; x <= 5.6; x += .31) b(x, .19, 0, .027, .015, 7.9, 0x736b51);
  for (const x of [-5.1, 5.1]) for (const z of [-3.2, 3.2]) b(x, 1.7, z, .28, 3.3, .28, colors.cream);
  for (const z of [-3.2, 3.2]) b(0, 3.33, z, 10.8, .22, .26, colors.cream);
  for (let x = -5.3; x <= 5.3; x += .65) b(x, 3.48, 0, .13, .14, 7.1, colors.timber);
  railing(b, 0, -3.85, 11.5);
  kit.sign({ text: 'THE LONG VIEW', sub: 'THERE IS NO LAST SITTING', x: 34, y: 2.9, z: 13.35, w: 5, h: .45, color: colors.trim });
}

function buildSmallThings(kit: VenueBatch): void {
  const b = kit.box;
  for (const [x, z, w, d, height] of [[-43, -12, 4.1, 4.4, 1.5], [-35, -22, 5, 3, 1.2], [-44, -5, 3.4, 2.8, .8]]) {
    b(x, height * .45, z, w, height * .9, d, 0x8e9987, .025);
    b(x - .2, height * .88, z - .25, w * .79, height * .34, d * .76, 0xa5ac93, -.02);
    for (let i = 0; i < 5; i++) b(x - w * .35 + i * w * .15, .08, z + d * .46, .28, .12, .19, 0xd0cab0, i);
  }
  for (const [x, z] of [[-20, 18.7], [29, 19.2]]) {
    const seat = localBox(kit, x, z);
    seat(0, .57, 0, 3.4, .14, 1.05, colors.timber);
    for (const xx of [-1.3, 1.3]) seat(xx, .29, 0, .18, .56, .8, colors.trim);
    for (const y of [.88, 1.13]) seat(0, y, -.48, 3.4, .16, .09, colors.timber);
  }
  path(kit, [{ x: 0, z: 28 }, { x: 0, z: 16 }, { x: -9, z: 12 }, { x: -22, z: 12 }]);
  path(kit, [{ x: -22, z: 12 }, { x: -22, z: 8.8 }], 2);
  path(kit, [{ x: 0, z: 16 }, { x: 14, z: 18 }, { x: 24, z: 13 }, { x: 34, z: 10 }]);
  path(kit, [{ x: 4, z: 15 }, { x: 4, z: 0 }, { x: 10, z: -7 }, { x: 22, z: -10 }], 2.7);
  path(kit, [{ x: -10, z: 12 }, { x: -13, z: -3 }, { x: -18, z: -20 }, { x: -29, z: -21 }, { x: -38.5, z: -14.5 }], 2.6);
  path(kit, [{ x: -18, z: -20 }, { x: 0, z: -15 }, { x: 12, z: -10 }], 2.3);
  for (let i = 0; i < 85; i++) {
    const angle = noise(i + 42) * Math.PI * 2, r = .83 + noise(i + 500) * .11;
    const x = Math.cos(angle) * 50 * r, z = Math.sin(angle) * 33 * r;
    if (Math.abs(x) < 7 && z > 20) continue;
    b(x, .09, z, .13 + noise(i) * .24, .12, .09 + noise(i + 1) * .17, i % 3 ? 0xc5b99b : 0xe8debf, angle);
  }
  for (const [x, z] of [[-11, 22], [24, 23], [3, -25], [-31, 20], [41, 2]]) {
    for (let i = 0; i < 9; i++) { const turn = i * 2.4; b(x + Math.sin(turn) * .65, .28, z + Math.cos(turn) * .65, .06, .55 + noise(i) * .25, .08, 0x8b9862, turn, 'matte', .2); }
  }
  for (const [x, z, label, sub] of [[-8, 10, 'BUNGALOWS', 'REST / WEST PATH'], [6, 19, 'LOW TIDE CAFÉ', 'WELCOME COOLER / THIS WAY'], [-32, -17, 'GLASSWATER POOLS', 'LEAVE EVERY SHELL'], [12, -9, 'OLD SALT LIGHT', 'KEEP THE LIGHT']] as const) {
    b(x, 1.0, z, .12, 2.0, .12, colors.timber);
    kit.sign({ text: label, sub, x, y: 1.72, z: z + .07, w: 3.1, h: .56, color: colors.trim });
  }
}

function buildLaunch(): THREE.Group {
  const root = new THREE.Group(), kit = new VenueBatch(), b = kit.box;
  b(0, .08, 0, 3.7, .65, 9.2, 0x3c7778); b(0, .5, .15, 3.9, .42, 8.4, colors.cream);
  b(0, .35, -4.55, 2.9, .5, 1.4, colors.cream); b(0, .3, -5.35, 1.7, .4, .8, colors.cream);
  b(0, .77, 1.1, 3.25, .12, 5.8, colors.timber); b(0, 1.5, -1.8, 2.8, 1.55, 2.5, colors.cream);
  for (const side of [-1, 1]) { b(side * 1.42, 1.72, -1.85, .06, .75, 1.85, 0x5a8587, 0, 'metal'); b(side * 1.85, .9, 1.35, .08, .45, 5.2, colors.trim); }
  b(0, 1.8, -3.08, 2.52, .84, .06, 0x5a8587, 0, 'metal'); b(0, 2.35, -1.8, 3.15, .16, 2.9, colors.trim);
  for (const z of [.1, 2, 3.7]) { b(0, 1.06, z, 2.8, .18, .52, 0xa68c62); b(0, 1.4, z + .28, 2.8, .56, .10, 0xa68c62); }
  for (const z of [-2, .6, 3.6]) { b(-2.03, .6, z, .3, .75, .46, 0x41585a); b(-1.93, 1.0, z, .07, .4, .06, colors.cream); }
  b(0, 3.0, -1.8, .07, 1.2, .07, colors.cream, 0, 'metal');
  kit.sign({ text: 'SALTWIND / 02', x: -2.02, y: .62, z: .4, w: 3.4, h: .32, turn: -Math.PI / 2, color: colors.trim });
  kit.finish(root); root.position.set(6.1, -.05, 41.2); return root;
}

/** A complete outdoor scene; the mainland render and simulation remain untouched. */
export class VacationIsland {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera();
  private readonly focus = new THREE.Vector3();
  private cameraDepth: number | undefined;
  private readonly terrain = new THREE.Group();
  private readonly buildings = new THREE.Group();
  private readonly launch = buildLaunch();
  private readonly sun = new THREE.DirectionalLight(0xffe9bd, 2.05);
  private readonly ambient = new THREE.HemisphereLight(0xb5e0dc, 0x9c9977, 1.35);
  private actor = createOutfitCharacter('mara');
  private look = '';
  private readonly guests: { body: THREE.Group; phase: number; heading: number }[] = [];
  private readonly waves: THREE.Mesh[] = [];
  private readonly cues: THREE.Mesh[] = [];
  private readonly cueGeometry = new THREE.RingGeometry(.38, .46, 32);
  private readonly cueMaterial = new THREE.MeshBasicMaterial({ color: 0xf6d990, transparent: true, opacity: .85, depthWrite: false, side: THREE.DoubleSide });
  private readonly glints: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly pennant: THREE.Mesh;

  constructor() {
    this.scene.background = new THREE.Color(colors.ocean);
    this.scene.add(this.terrain, this.buildings, this.launch, this.actor, this.sun, this.sun.target, this.ambient);
    this.sun.position.set(-35, 70, 28); this.sun.target.position.set(0, 0, 0); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); Object.assign(this.sun.shadow.camera, { left: -70, right: 70, top: 65, bottom: -65, near: 1, far: 160 });
    this.sun.shadow.normalBias = .06; this.sun.shadow.bias = -.0001;
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), new THREE.MeshStandardMaterial({ color: colors.ocean, roughness: .42, metalness: .12 }));
    ocean.rotation.x = -Math.PI / 2; ocean.position.y = -.14; ocean.receiveShadow = true; this.terrain.add(ocean);
    this.terrain.add(coastlineBand(.99, 1.55, -.10, 0x4d9f9e), coastlineBand(.99, 1.20, -.075, colors.shallows),
      islandShape(1.015, -.03, 0xb6bb9a), islandShape(1, .025, colors.sand), islandShape(.65, .045, colors.grass, 1, -2));
    for (const [x, z, rx, rz] of [[-40, -18.5, 2.7, 1.25], [-43, -9, 1.4, .7], [-37.5, -20, 1.25, .7]]) {
      const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 16), new THREE.MeshStandardMaterial({ color: 0x77b3a4, roughness: .27, metalness: .15 }));
      pool.rotation.x = -Math.PI / 2; pool.scale.set(rx, rz, 1); pool.position.set(x, .043, z); this.terrain.add(pool);
    }
    for (let index = 0; index < 3; index++) {
      const wave = coastlineBand(1.035 + index * .07, 1.043 + index * .07, -.045 + index * .001, 0xd2e9d5, .26 - index * .05);
      wave.name = 'saltwind-surf'; this.waves.push(wave); this.terrain.add(wave);
    }
    const kit = new VenueBatch();
    bungalow(kit, -22, 1, 13, 10, 0xd2c9a5, '02', true);
    bungalow(kit, -29, -11.5, 10, 8, 0xd4b39c, '01', false);
    buildCafe(kit); buildLighthouse(kit); buildJetty(kit); buildSunsetDeck(kit); buildPalms(kit); buildSmallThings(kit);
    kit.finish(this.buildings);
    this.pennant = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .7), new THREE.MeshStandardMaterial({ color: colors.coral, side: THREE.DoubleSide, roughness: 1 }));
    this.pennant.position.set(7.1, 2.9, 39.4); this.scene.add(this.pennant);
    const glintGeometry = new THREE.PlaneGeometry(1, 1); glintGeometry.rotateX(-Math.PI / 2);
    this.glints = new THREE.InstancedMesh(glintGeometry, new THREE.MeshBasicMaterial({ color: 0xa9d9d0, transparent: true, opacity: .26, depthWrite: false }), 160);
    const pose = new THREE.Object3D();
    for (let index = 0; index < 160; index++) {
      const angle = noise(index * 3) * Math.PI * 2, radius = 1.55 + noise(index * 3 + 1) * 1.7;
      pose.position.set(Math.cos(angle) * 51 * radius, -.045, Math.sin(angle) * 34 * radius);
      pose.rotation.y = noise(index + 1000) * .45; pose.scale.set(.5 + noise(index + 300) * 2.5, 1, .035 + noise(index + 600) * .10);
      pose.updateMatrix(); this.glints.setMatrixAt(index, pose.matrix);
    }
    this.glints.computeBoundingSphere(); this.terrain.add(this.glints);
    for (const attraction of ISLAND_ATTRACTIONS) {
      const cue = new THREE.Mesh(this.cueGeometry, this.cueMaterial); cue.rotation.x = -Math.PI / 2;
      cue.position.set(attraction.x, this.floorHeight(attraction) + .027, attraction.z); this.cues.push(cue); this.scene.add(cue);
    }
    this.addGuest(4.1, 29.2, Math.PI, 0x6a9289, 'apron', 0xad795b);
    this.addGuest(14, 4.7, Math.PI, 0xd3c9a3, 'apron', 0x986e51);
    this.addGuest(-16.1, 13.2, -.7, 0xba8b72, 'bomber', 0xd6aa89);
    this.addGuest(31.4, 8.5, 1.2, 0x7c9298, 'bomber', 0x815b43);
    this.addGuest(-34.7, -15.5, -1.3, 0xbcb58d, 'coat', 0xc69a79);
  }

  private floorHeight(point: Vec2): number {
    if (Math.abs(point.x) <= 3.15 && point.z >= 25) return .22;
    if (Math.abs(point.x + 22) <= 6.9 && point.z >= 6 && point.z <= 9.5) return .23;
    if (Math.abs(point.x - 34) <= 5.8 && Math.abs(point.z - 10) <= 4) return .22;
    if (Math.abs(point.x - 14) <= 5.75 && Math.abs(point.z - 5.5) <= 3.45) return .25;
    return .10;
  }

  private addGuest(x: number, z: number, heading: number, color: number, wardrobe: StreetWardrobe, skin: number): void {
    const body = createCharacterMesh(color, 'civilian', wardrobe, skin); body.position.set(x, this.floorHeight({ x, z }), z); body.rotation.y = -heading;
    this.scene.add(body); this.guests.push({ body, heading, phase: noise(x + z) * 9 });
  }

  draw(renderer: THREE.WebGLRenderer, s: GameState, width: number, height: number, zoom: number, dt: number,
    reducedMotion = false, reducedFlashes = false, quality: 'low' | 'medium' | 'high' = 'high'): void {
    const trip = s.lottery.vacation.trip; if (!trip) return;
    const protagonist = activeProtagonist(s), outfit = s.wardrobe.equipped[protagonist], look = `${protagonist}/${outfit}`;
    if (look !== this.look) { disposeModel(this.actor); this.actor = createOutfitCharacter(protagonist, outfit); this.look = look; this.scene.add(this.actor); }
    applyBodyShape(this.actor, bodyShape(s, protagonist));
    this.actor.position.set(trip.x, this.floorHeight(trip), trip.z); this.actor.rotation.y = -trip.heading;
    poseCharacter(this.actor, s.time * (s.player.sprinting ? 11 : 8), s.player.moving ? 1 : 0, s.player.sprinting);
    this.sun.castShadow = quality !== 'low';
    const time = reducedMotion ? 0 : s.time;
    this.launch.position.y = -.05 + Math.sin(time * .85) * .04; this.launch.rotation.z = Math.sin(time * .55) * .012;
    this.pennant.rotation.y = reducedMotion ? -.15 : -.15 + Math.sin(time * 1.4) * .22;
    this.glints.material.opacity = reducedFlashes || reducedMotion ? .20 : .20 + Math.sin(time * .31) * .035;
    this.waves.forEach((wave, index) => {
      const size = 1 + (reducedMotion ? 0 : Math.sin(time * .4 - index * .9) * .012); wave.scale.set(size, 1, size);
    });
    const selected = islandAttractionAt(trip);
    this.cues.forEach((cue, index) => {
      const attraction = ISLAND_ATTRACTIONS[index];
      cue.visible = Math.hypot(trip.x - attraction.x, trip.z - attraction.z) < 8;
      cue.scale.setScalar(selected?.id === attraction.id ? 1.18 : 1);
    });
    for (const guest of this.guests) {
      poseCharacter(guest.body, time * .4 + guest.phase, 0);
      guest.body.rotation.y = -guest.heading + (reducedMotion ? 0 : Math.sin(time * .16 + guest.phase) * .045);
    }
    const span = (width < 720 ? 44 : 53) * zoom;
    this.focus.set(trip.x, .6, trip.z - 1.6);
    const targetDepth = streetCameraDepth(trip, cameraWorld, 72, 49);
    this.cameraDepth ??= targetDepth;
    // Clear an approaching roof immediately; restore the ordinary angle gently
    // when its collider leaves the view, matching the mainland camera's behavior.
    this.cameraDepth = Math.min(targetDepth, THREE.MathUtils.lerp(this.cameraDepth, targetDepth, 1 - Math.exp(-2.2 * dt)));
    frameCamera(this.camera, this.focus, width, height, span, 72, this.cameraDepth);
    renderer.setRenderTarget(null); renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    disposeModel(this.actor);
    for (const guest of this.guests) disposeModel(guest.body);
    for (const cue of this.cues) cue.removeFromParent();
    this.cueGeometry.dispose(); this.cueMaterial.dispose();
    disposeVenueGeometry(this.terrain); disposeVenueGeometry(this.buildings); disposeVenueGeometry(this.launch); disposeVenueGeometry(this.pennant);
    this.sun.shadow.dispose(); this.scene.clear();
  }
}
