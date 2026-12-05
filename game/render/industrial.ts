import * as THREE from 'three';
import { INDUSTRIAL_CRANE } from '../industrial-world';
import type { IndustrialView } from '../industrial-types';
import type { Vec2 } from '../core/types';
import type { BloodIntensity } from './violence-effects';
import type { CityBox } from './district-architecture';
import type { Part } from './building-parts';
import { Finish } from './city-surfaces';
import { member, partsAt } from './structural-members';
import { octagonalBand } from './roof-sections';

type Sign = (text: string, x: number, y: number, z: number, w: number, h: number, color: string, background?: string, flat?: boolean) => unknown;
type Pool = (x: number, z: number, color: number, size?: number, strength?: number, stretch?: number, height?: number) => void;
const iron = 0x3c4c4e, zinc = 0x939f95, cream = 0xc8bf9d, ochre = 0xad7d43, rust = 0x83523b;
const pipeSkin = [0x747f77, Finish.zinc] as const, steelSkin = [iron, Finish.paint] as const;

function bolts(p: Part, x: number, z: number, width: number, depth: number, y: number): void {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(x + sx * width, z + sz * depth, .10, .10, y, y + .055, zinc, Finish.zinc);
}
function grille(p: Part, x: number, z: number, length: number, y = .17): void {
  p(x, z, .65, length, y - .035, y, iron, Finish.grime);
  for (const side of [-1, 1]) p(x + side * .35, z, .085, length + .2, y - .025, y + .035, zinc, Finish.zinc);
  for (let at = -length / 2 + .2; at < length / 2; at += .36) p(x, z + at, .66, .085, y, y + .025, 0x79877b, Finish.castIron);
}
function pipeRack(p: Part, x: number, z: number, width: number, depth: number, base = .18): void {
  for (const at of [-.38, .38]) {
    p(x + at * width, z, .25, depth + .24, base, base + .20, iron);
    for (const side of [-1, 1]) p(x + at * width, z + side * depth * .47, .18, .18, base + .18, base + 1.9, ochre);
  }
  for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) {
    const y = base + .5 + row * .69, at = z + (i - 1.5) * depth * .22;
    p(x, at, width - .2 - i * .11, .28, y, y + .28, i % 2 ? rust : zinc, Finish.zinc);
    for (const end of [-1, 1]) p(x + end * (width - .2 - i * .11) / 2, at, .055, .30, y - .01, y + .29, iron);
  }
}
function drum(p: Part, x: number, z: number, color: number, base = .16): void {
  octagonalBand(p, x, z, .67, base, base + .94, [color, Finish.paint]);
  for (const y of [.17, .73]) octagonalBand(p, x, z, .70, base + y, base + y + .06, steelSkin);
  p(x + .17, z + .12, .12, .12, base + .94, base + .97, zinc, Finish.zinc);
  p(x, z + .337, .28, .02, base + .34, base + .59, cream);
}
function console(p: Part, x: number, z: number): void {
  p(x, z, 1.2, .7, .14, 1.12, 0x567166, Finish.steel);
  p(x, z, 1.2, .7, 1.12, 1.25, zinc, Finish.zinc, [1, 1, 0, -.2]);
  p(x - .25, z + .13, .38, .25, 1.24, 1.28, 0x203a38);
  for (let i = 0; i < 3; i++) p(x + .12 + i * .15, z + .13, .075, .09, 1.25, 1.30, i === 0 ? 0x9e493d : i === 1 ? ochre : 0xa9c18f);
  p(x + .32, z - .10, .095, .095, 1.25, 1.49, iron);
  p(x + .32, z - .10, .18, .15, 1.47, 1.56, 0x303c3b);
  p(x, z + .36, .65, .025, .60, .86, 0xc9b784);
  p(x - .46, z + .37, .055, .04, .38, .87, iron);
}
function workLamp(p: Part, x: number, z: number, height: number, pool: Pool, worldX: number, worldZ: number): void {
  p(x, z, .48, .48, .12, .30, iron);
  p(x, z, .16, .16, .30, height, zinc, Finish.zinc);
  p(x, z + .38, .15, .84, height - .09, height + .09, iron);
  p(x, z + .69, .93, .51, height - .23, height + .10, iron);
  p(x, z + .69, .77, .40, height - .26, height - .22, 0xffd596, Finish.paint, undefined, .45);
  pool(worldX + x, worldZ + z + .7, 0xffcd90, 19, .29, .78, height);
}

/** Authored working spaces share city instancing, finishes and weather. Every solid has a world footprint. */
export function buildIndustrialDistricts(box: CityBox, sign: Sign, pool: Pool): void {
  const brine = partsAt(box, 440, 40), rail = INDUSTRIAL_CRANE.railHeight;
  for (const at of INDUSTRIAL_CRANE.columns) {
    const x = at.x - 440, z = at.z - 40;
    brine(x, z, 1.8, 1.8, .10, .46, 0x8a8b7c, Finish.paving);
    brine(x, z, 1.12, 1.12, .46, .62, iron); bolts(brine, x, z, .43, .43, .62);
    brine(x, z, .76, .56, .62, rail, ochre, Finish.steel);
    for (const side of [-1, 1]) brine(x + side * .38, z, .14, .78, .62, rail, 0xc09253, Finish.zinc);
    for (let y = .8; y < 2.2; y += .34) brine(x, z + .399, .84, .035, y, y + .16, (Math.round(y * 10) & 1) ? cream : iron);
    member(brine, [x, rail - 2.1, z], [x, rail - .12, z + (z < 10 ? 2.1 : -2.1)], .23, .23, [ochre, Finish.paint]);
    brine(x, z + .44, .40, .025, 3.1, 3.5, cream);
  }
  for (const x of [-16, 16]) {
    brine(x, 12, .82, 23.4, rail - .20, rail + .46, ochre, Finish.steel);
    brine(x, 12, .25, 23.4, rail + .46, rail + .62, zinc, Finish.zinc);
    brine(x, 12, 1.08, 23.4, rail - .24, rail - .11, iron);
    for (const z of [.7, 23.3]) brine(x, z, 1.05, .35, rail + .5, rail + 1.08, rust);
    for (let i = 0; i < 7; i++) brine(x, 2 + i * 3, .12, 1.15, rail + .622, rail + .628, iron, Finish.grime);
  }
  for (let z = 2; z <= 22; z += 2) brine(-16.52, z, .16, .16, rail - .12, rail + .18, iron);
  brine(-16.54, 12, .08, 20, rail + .06, rail + .14, iron);
  for (const x of [-16.8, -16.2]) brine(x, 1.5, .09, .13, .4, rail + 1.3, zinc, Finish.zinc);
  for (let y = .65; y < rail + 1.3; y += .38) brine(-16.5, 1.5, .69, .12, y, y + .07, zinc, Finish.zinc);
  for (const x of [-16, 16]) for (let z = 4; z < 20; z += 1.7) brine(x - (x < 0 ? -.95 : .95), z, .21, .93, .164, .181, ochre, Finish.roadPaint, undefined, 0, -.55);
  for (const target of [INDUSTRIAL_CRANE.pickup, INDUSTRIAL_CRANE.drop]) {
    const x = target.x - 440, z = target.z - 40;
    for (const side of [-1, 1]) {
      brine(x + side * 2.4, z, .16, 4.2, .17, .19, cream, Finish.roadPaint);
      brine(x, z + side * 2.1, 4.96, .16, .17, .19, cream, Finish.roadPaint);
    }
    for (let i = 0; i < 3; i++) brine(x - .7 + i * .7, z, .19, 3.7, .17, .182, ochre, Finish.roadPaint, undefined, 0, -.42);
  }
  sign('PICKUP A', 431, .205, 45.1, 4.6, 1.1, '#c9be99');
  sign('RECEIVING B', 449, .205, 58.9, 5.8, 1.1, '#c9be99');
  brine(0, 2, 32, .66, rail - .18, rail + .52, ochre, Finish.steel);
  sign('BRINE • GANTRY 04 • 8 t', 440, rail + .90, 42.43, 16, 1.45, '#dec89c', '#3d4f4c', false);
  console(brine, -14, 24.3);
  for (const x of [-13, -11]) brine(x, 24.9, .15, .20, .16, 2.2, iron);
  brine(-12, 24.9, 2.4, .24, 1.05, 2.2, 0x5e6b5e, Finish.weatherboard);
  brine(-12, 24.9, 2.62, .6, 2.2, 2.32, zinc, Finish.zinc);
  for (let i = 0; i < 4; i++) {
    brine(-12.78 + i * .51, 25.04, .39, .025, 1.27, 1.87 - i % 2 * .14, i === 3 ? 0xc79564 : cream);
    brine(-12.78 + i * .51, 25.059, .26, .01, 1.61, 1.66, iron);
  }
  sign('SHIFT OFFICE', 428, 2.44, 64.9, 3.7, .66, '#dfc99b', '#384d48', false);
  // Keep the original four-metre service forecourt at (440, 65) clear.
  // Inspection fixtures sit behind the reachable marks, outside the lifting rectangle.
  for (const x of [4.85, 7.15]) for (const z of [22.2, 23.2]) brine(x, z, .13, .13, .16, 1.04, iron);
  brine(6, 22.7, 2.8, 1.2, 1.04, 1.15, 0x937b57, Finish.weatherboard);
  brine(5.3, 22.7, .62, .47, 1.15, 1.19, cream);
  brine(5.3, 22.7, .42, .035, 1.19, 1.20, iron);
  brine(6.55, 22.65, .68, .44, 1.15, 1.44, 0x566e66);
  brine(6.55, 22.90, .55, .025, 1.22, 1.37, iron);
  brine(7.02, 22.3, .035, .035, 1.44, 2.08, zinc);
  sign('MANIFEST / SIGN HERE', 446, .205, 65.8, 5.3, .75, '#c9be99');
  for (const x of [9.7, 12.3]) {
    brine(x, 22.7, .35, .8, .16, .29, iron);
    brine(x, 22.7, .14, .20, .29, 2.45, zinc, Finish.zinc);
  }
  brine(11, 22.7, 2.8, .28, 2.35, 2.55, iron);
  for (const x of [10.15, 10.95, 11.75]) {
    brine(x, 22.87, .10, .10, 2.19, 2.43, zinc);
    for (const side of [-1, 1]) brine(x + side * .16, 22.88, .09, .13, .71, 2.20, x < 11 ? 0xa69b73 : 0x785d43);
    brine(x, 22.88, .38, .13, .64, .78, x < 11 ? 0xa69b73 : 0x785d43);
    brine(x + .2, 22.97, .17, .035, 1.82, 2.02, cream);
  }
  sign('SLINGS / INSPECT DAILY', 451, 2.73, 62.93, 4.5, .58, '#dec79f', '#3f544c', false);
  sign('NO LOADS OVER CREW', 424, 3.95, 62.43, 3.8, .71, '#e5d1a9', '#695139', false);
  // Bottle caps, retaining chains and the lockable cage are visible from the south approach.
  const cage = partsAt(box, 416, 66);
  cage(0, 0, 5.3, 3.6, .1, .24, 0x6d7972, Finish.paving);
  for (const x of [-2.55, 2.55]) for (const z of [-1.7, 1.7]) cage(x, z, .12, .12, .24, 2.65, iron);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) cage(-2.5 + i * .455, side * 1.7, .055, .055, .24, 2.48, zinc);
    cage(0, side * 1.7, 5.3, .11, 2.48, 2.6, iron);
    cage(side * 2.55, 0, .11, 3.5, 2.48, 2.6, iron);
  }
  for (let i = 0; i < 6; i++) {
    const x = -1.85 + i * .72;
    octagonalBand(cage, x, -.6, .43, .24, 1.8, [i < 3 ? 0x58766b : 0x86564a, Finish.paint]);
    octagonalBand(cage, x, -.6, .30, 1.8, 2.0, pipeSkin);
    cage(x, -.6, .13, .13, 2, 2.12, iron); cage(x, -.6, .29, .065, 2.1, 2.16, ochre);
  }
  cage(0, -.34, 4.5, .075, 1.1, 1.18, zinc);
  sign('BOTTLES • CAPS ON', 416, 2.75, 67.7, 4.8, .60, '#dac39b', '#394d49', false);
  const weld = partsAt(box, 451, 40.2);
  for (const x of [-1.5, 1.5]) for (const z of [-.8, .8]) weld(x, z, .15, .15, .18, 1.04, iron);
  weld(0, 0, 3.4, 2, 1.04, 1.15, zinc, Finish.zinc);
  weld(-.9, .4, .58, .48, 1.15, 1.45, iron); weld(-.9, .4, .83, .18, 1.4, 1.53, rust);
  for (let i = 0; i < 5; i++) weld(.1 + i * .2, .1 - i * .09, .09, .5, 1.15, 1.18, 0xbabbb0, Finish.zinc);
  grille(brine, 12.2, 14, 16);
  for (let i = 0; i < 5; i++) brine(9 + i * .65, 23.1, .4, .17, .18, .193, 0x423e39, Finish.grime, undefined, 0, -.3);
  workLamp(brine, 16, 22, 5.1, pool, 440, 40); workLamp(brine, -16, 2, 5.6, pool, 440, 40);

  const freight = partsAt(box, 360, -360);
  // Dispatch occupies the outer apron before the railway clearance, with receiving lanes kept open.
  const bx = 15.5, bz = 12.5;
  freight(bx, bz, 4, 3.8, .10, .30, 0x7d8276, Finish.paving);
  freight(bx, bz, 4, 3.8, .30, 2.10, 0x657d70, Finish.weatherboard);
  freight(bx, bz, 3.87, 3.68, 2.10, 2.77, 0x426168, Finish.skylight);
  for (const x of [-1.82, 0, 1.82]) for (const z of [-1.75, 1.75]) freight(bx + x, bz + z, .12, .12, 2.06, 2.88, cream);
  freight(bx, bz, 4, 3.8, 2.77, 3.02, 0x637a6f, Finish.weatherboard);
  freight(bx, bz, 4.55, 4.2, 3.02, 3.2, iron, Finish.zinc);
  freight(bx - .75, bz + 1.93, 1.12, .11, .34, 2.54, 0x3d504c);
  freight(bx - .75, bz + 2.02, .82, .04, 1.55, 2.28, 0x859c91, Finish.glass);
  freight(bx - .37, bz + 2.06, .09, .04, 1.08, 1.22, cream);
  sign('RECEIVING / NO CASH', 375.5, 3.40, -345.5, 5.1, .78, '#e0cfa9', '#39544e', false);
  freight(-10, 13, .30, .33, .16, 1.28, iron);
  freight(-10, 13, 1.1, .5, 1.28, 2, 0x8e9b87, Finish.zinc);
  freight(-10, 13.27, .68, .025, 1.55, 1.85, 0x344f49);
  freight(-10, 13.30, .45, .025, 1.36, 1.41, iron);
  freight(-10, 13.32, .28, .02, 1.28, 1.48, cream);
  sign('CLOCK IN / CLOCK OUT', 350, 2.15, -346.72, 3.5, .65, '#d7c9a5', '#455b4f', false);
  grille(freight, 12, 4, 11);
  for (const at of [-24, 24]) {
    freight(at, 17.02, 2.8, .04, 1.3, 2.1, cream);
    for (let i = 0; i < 5; i++) freight(at - .95 + i * .46, 17.05, .13, .025, 1.52, 1.92, iron);
    for (const y of [.6, 2.8]) freight(at, 17.09, 6.4, .055, y, y + .10, ochre);
  }
  sign('BONDED / KEEP SEALS INTACT', 360, .204, -342.4, 15.5, 1.15, '#bcae85');
  sign('FREIGHT No. 3', 360, 5.9, -358.5, 14, 1.1, '#e0c79a', '#3a4e49', false);
  for (let i = 0; i < 4; i++) freight(7.6 + i * .36, 11.2, .19, .11, .16, .177, 0x3f4642, Finish.grime);
  pool(360, -349, 0xf1c88b, 24, .24, .7, 5.8);

  const scrap = partsAt(box, 520, -200);
  // The press has a throat, bed, ram, paired hydraulic cylinders and bolted cheeks.
  scrap(0, 1, 8, 4.2, .12, .53, 0x767c6f, Finish.paving);
  scrap(0, 1, 7.6, 3.9, .53, 1.10, iron, Finish.steel);
  for (const side of [-1, 1]) {
    scrap(side * 3.35, 1, .55, 3.6, 1.10, 3.9, ochre, Finish.steel);
    scrap(side * 3.35, 1, .83, 3.85, 3.9, 4.20, rust, Finish.steel);
    bolts(scrap, side * 3.35, 1, .25, 1.55, 4.20);
  }
  scrap(0, 1, 6.15, 2.85, 1.09, 1.28, zinc, Finish.zinc);
  scrap(0, 1, 6.2, 2.98, 3.55, 4.0, iron, Finish.steel);
  for (const x of [-2.1, 2.1]) {
    scrap(x, 1, .65, .65, 4, 4.6, 0x87724e, Finish.zinc);
    scrap(x, 1, .3, .3, 2.65, 3.56, zinc, Finish.zinc); scrap(x, 1, .5, .5, 2.5, 2.68, rust);
  }
  scrap(0, 1, 5.5, 2.5, 2.30, 2.52, ochre, Finish.steel);
  for (let i = 0; i < 8; i++) scrap(-2.7 + i * .77, 2.98, .37, .03, .65, 1.05, i % 2 ? ochre : cream);
  for (let i = 0; i < 7; i++) scrap(-2.4 + i * .72, 1 + Math.sin(i * 1.7) * .62, .61, 1.3, 1.3, 1.45 + (i % 3) * .17, i % 2 ? zinc : rust, Finish.zinc, undefined, 0, i * .27);
  for (const x of [-1.25, 1.25]) for (const z of [9.2, 10.2]) scrap(x, z, .12, .12, .16, 1.05, iron);
  scrap(0, 9.7, 3, 1.2, 1.05, 1.15, 0x927651, Finish.weatherboard);
  scrap(-.6, 9.7, .7, .55, 1.15, 1.23, 0x674e3f); scrap(-.6, 9.7, .65, .51, 1.23, 1.25, cream);
  scrap(.87, 9.43, .50, .30, 1.15, 1.52, iron); scrap(.87, 9.43, .04, .04, 1.52, 1.92, zinc);
  scrap(.2, 10, .16, .16, 1.15, 1.34, cream);
  for (const x of [-.1, .15]) scrap(x, 9.4, .17, .32, 1.15, 1.19, ochre, Finish.paint, undefined, 0, x);
  sign('QUINN / WEIGH • SORT • PAY', 520, 4.9, -197, 13, 1.1, '#d7c199', '#4d5145', false);
  sign('KEEP HANDS CLEAR', 520, 2.1, -196.99, 4.8, .66, '#dec9a0', '#73503a', false);
  sign('FERROUS', 497, 3.35, -195.9, 6.8, 1.15, '#e1cda2', '#4d5b4d', false);
  sign('RETURN STOCK', 543, 3.35, -195.9, 7.7, 1.15, '#d3c4a0', '#455e54', false);
  // These small fittings sit on existing stock, outside the central route and the rail apron.
  pipeRack(scrap, -23, 13, 6.5, 4.4, 3.05);
  drum(scrap, 21, 13, 0x795b41, 3.05); drum(scrap, 22.2, 13, 0x687f6c, 3.05);
  grille(scrap, 8, 7, 8);
  for (let i = 0; i < 6; i++) scrap(-3 + i * 1.05, 4.15 + (i % 2) * .3, .8, 1.1, .17, .183, 0x4e5046, Finish.grime, undefined, 0, -.14 * i);
  pool(520, -191, 0xe8bb7e, 24, .29, .75, 5.8);
}

type Piece = [x: number, y: number, z: number, w: number, h: number, d: number, color: number, yaw?: number];

/** Moving gear and staged evidence use exactly the positions used by the simulated work. */
export function createIndustrialSet(scene: THREE.Scene, light: (root: THREE.Object3D) => void = () => {}) {
  const root = new THREE.Group(); root.name = 'industrial-work'; scene.add(root);
  const unit = new THREE.BoxGeometry(1, 1, 1), matrix = new THREE.Object3D(), color = new THREE.Color();
  const metal = new THREE.MeshStandardMaterial({ roughness: .76, metalness: .18 });
  const targetPaint = new THREE.MeshBasicMaterial({ transparent: true, opacity: .84, depthWrite: false });
  const batches = new Set<THREE.InstancedMesh>();
  function batch(parts: Piece[], group: THREE.Group = root, material: THREE.Material = metal): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(unit, material, parts.length);
    for (const [i, [x, y, z, w, h, d, tint, yaw = 0]] of parts.entries()) {
      matrix.position.set(x, y, z); matrix.scale.set(w, h, d); matrix.rotation.set(0, yaw, 0); matrix.updateMatrix();
      mesh.setMatrixAt(i, matrix.matrix); mesh.setColorAt(i, color.setHex(tint));
    }
    mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); batches.add(mesh); group.add(mesh); return mesh;
  }
  const crane = new THREE.Group(); crane.name = 'brine-operating-gantry'; root.add(crane);
  const bridge = new THREE.Group(); crane.add(bridge);
  const bridgeParts: Piece[] = [];
  for (const end of [-1, 1]) {
    const x = 440 + end * 16;
    bridgeParts.push([x, 11.20, 0, 1.55, .64, 2.8, iron]);
    for (const z of [-.98, .98]) bridgeParts.push([x, 11.04, z, .72, .62, .38, 0x5b6762]);
  }
  for (const z of [-.73, .73]) {
    bridgeParts.push([440, 11.72, z, 33.6, .65, .40, ochre], [440, 12.08, z, 33.8, .12, .53, zinc]);
    for (let x = 424; x < 457; x += 2) bridgeParts.push([x, 11.74, z + .22, .11, .41, .04, rust]);
  }
  bridgeParts.push([440, 11.47, 0, 33.6, .12, 1.9, iron]); batch(bridgeParts, bridge);
  const trolley = new THREE.Group(); crane.add(trolley);
  batch([[0, 12.22, 0, 2.35, .38, 2.15, iron], [0, 12.54, 0, 1.62, .40, 1.35, 0x55746a],
    [-.7, 12.4, .66, .4, .50, .27, ochre], [.7, 12.4, .66, .4, .50, .27, ochre],
    [0, 12.15, 0, .85, .3, .62, zinc]], trolley);
  const cableMaterial = new THREE.MeshStandardMaterial({ color: 0x3a4140, roughness: .55, metalness: .55 });
  const cable = new THREE.Mesh(unit, cableMaterial); crane.add(cable);
  const hook = new THREE.Group(); crane.add(hook);
  batch([[0, .46, 0, .54, .27, .38, ochre], [0, .26, .02, .12, .22, .16, iron],
    [.11, .15, .02, .30, .09, .16, iron], [.22, .22, .02, .08, .18, .16, iron]], hook);
  const cargo = new THREE.Group(); cargo.name = 'industrial-hanging-load'; root.add(cargo);
  const loadParts: Piece[] = [];
  for (const x of [-.98, 0, .98]) loadParts.push([x, .08, 0, .18, .16, 1.76, 0x8b7250]);
  for (let z = -.76; z < .8; z += .30) loadParts.push([0, .21, z, 2.6, .12, .24, 0xab916b]);
  loadParts.push([0, .43, 0, 2.35, .36, 1.6, 0x607768], [0, .63, 0, 2.4, .06, 1.65, 0x7d8f77]);
  for (const x of [-.8, .8]) {
    loadParts.push([x, .67, 0, .09, .025, 1.68, iron]);
    for (const z of [-.82, .82]) loadParts.push([x, .43, z, .09, .45, .035, iron]);
  }
  loadParts.push([.52, .68, .2, .57, .014, .39, cream], [-.47, .68, -.2, .32, .014, .27, ochre]); batch(loadParts, cargo);
  const shadowMaterial = new THREE.MeshBasicMaterial({ color: 0x233637, transparent: true, opacity: .20, depthWrite: false });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2), shadowMaterial); shadow.rotation.x = -Math.PI / 2; root.add(shadow);
  const rings = new Map<string, THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>>();
  const props = new Map<string, { group: THREE.Group; blood?: THREE.Object3D }>();
  const ringGeometry = new THREE.RingGeometry(1.03, 1.13, 32);
  function prop(kind: IndustrialView['props'][number]['kind']) {
    const group = new THREE.Group(); group.name = `industrial-${kind}`; root.add(group);
    let blood: THREE.Object3D | undefined;
    if (kind === 'body') {
      // Covered remains, boots and a work badge establish the murder scene. Blood follows the existing setting.
      batch([[0, .24, 0, .66, .28, 1.35, 0x737a71], [0, .24, -.65, .43, .26, .47, 0x81867b],
        [0, .35, .12, .63, .16, .77, 0x83887b], [-.18, .15, .89, .21, .20, .43, 0x363d3b],
        [.18, .15, .86, .21, .20, .43, 0x363d3b], [.77, .19, -.35, .31, .09, .24, 0xc0aa77]], group);
      const stain = new THREE.Group(); group.add(stain); blood = stain;
      batch([[.32, .164, -.48, .77, .012, .60, 0x612f2a, .27], [.66, .165, -.14, .28, .012, .33, 0x69392f, -.3],
        [.46, .166, .24, .14, .012, .25, 0x5c3029, .2]], stain);
    } else if (kind === 'evidence') {
      batch([[0, .19, 0, .58, .12, .43, 0x675340], [0, .259, 0, .53, .018, .38, cream],
        [0, .27, -.05, .36, .012, .035, iron], [.17, .28, .12, .11, .02, .10, ochre]], group);
    } else if (kind === 'marker') {
      const corners: Piece[] = [];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        corners.push([sx * 2.35, .208, sz * 1.5, .16, .018, 1.16, 0xbce2c4]);
        corners.push([sx * 1.85, .209, sz * 2, 1.16, .018, .16, 0xbce2c4]);
      }
      corners.push([0, .21, 0, .95, .018, .14, 0xbce2c4], [0, .21, 0, .14, .018, .95, 0xbce2c4]);
      const outline = batch(corners, group, targetPaint); outline.castShadow = outline.receiveShadow = false;
    } else if (kind === 'crate') {
      batch([[0, .31, 0, .78, .39, .57, 0x72856c], [0, .52, 0, .80, .06, .59, zinc],
        [-.2, .31, 0, .07, .43, .6, iron], [.2, .31, 0, .07, .43, .6, iron], [0, .555, .07, .30, .015, .22, cream]], group);
    }
    light(group); return { group, blood };
  }
  const up = new THREE.Vector3(0, 1, 0), direction = new THREE.Vector3(), axis = new THREE.Vector3();
  light(root);
  return {
    update(view: IndustrialView | null, focus: Vec2, blood: BloodIntensity, reducedMotion: boolean, titleMode = false): void {
      root.visible = !titleMode;
      const active = view?.crane, at = active ?? { x: 431, z: 48, height: 5, swayX: 0, swayZ: 0 };
      crane.visible = Math.hypot(focus.x - 440, focus.z - 52) < 170;
      bridge.position.z = at.z; trolley.position.set(at.x, 0, at.z);
      const hx = at.x + at.swayX, hz = at.z + at.swayZ, hy = at.height + .16, top = 12.11;
      hook.position.set(hx, hy, hz); direction.set(hx - at.x, hy + .62 - top, hz - at.z);
      cable.position.set((at.x + hx) / 2, (top + hy + .62) / 2, (at.z + hz) / 2);
      cable.quaternion.setFromUnitVectors(up, axis.copy(direction).normalize()); cable.scale.set(.055, Math.max(.1, direction.length()), .055);
      cargo.visible = !!active && crane.visible; shadow.visible = cargo.visible;
      if (active) {
        cargo.position.set(active.cargo.x, .16 + active.cargo.height, active.cargo.z);
        cargo.scale.set((active.cargo.width ?? 2.8) / 2.6, 1, (active.cargo.depth ?? 1.8) / 1.76);
        cargo.rotation.set(reducedMotion || !active.cargo.attached ? 0 : active.swayZ * .025, 0, reducedMotion || !active.cargo.attached ? 0 : -active.swayX * .025);
        shadow.position.set(active.cargo.x, .195, active.cargo.z); shadowMaterial.opacity = .20 / (1 + active.cargo.height * .1);
      }
      const seen = new Set<string>(), seenRings = new Set<string>();
      for (const item of view?.props ?? []) {
        if (item.kind === 'control') continue;
        const key = `${item.id}:${item.kind}`; seen.add(key);
        const model = props.get(key) ?? prop(item.kind); props.set(key, model);
        model.group.position.set(item.x, item.height ?? 0, item.z);
        model.group.visible = item.active && Math.hypot(item.x - focus.x, item.z - focus.z) < 120;
        if (model.blood) {
          model.blood.visible = blood !== 'off';
          const scale = blood === 'reduced' ? .48 : 1;
          model.blood.scale.set(scale, 1, scale);
        }
      }
      for (const [key, model] of props) if (!seen.has(key)) model.group.visible = false;
      for (const target of view?.targets ?? []) {
        if (target.status === 'spent') continue;
        seenRings.add(target.id);
        let ring = rings.get(target.id);
        if (!ring) {
          ring = new THREE.Mesh(ringGeometry, new THREE.MeshBasicMaterial({ color: 0xe4bb6e, transparent: true, opacity: .76, side: THREE.DoubleSide, depthWrite: false }));
          ring.rotation.x = -Math.PI / 2; rings.set(target.id, ring); root.add(ring);
        }
        ring.position.set(target.x, .22, target.z); ring.visible = Math.hypot(target.x - focus.x, target.z - focus.z) < 170;
        ring.material.color.setHex(target.status === 'choice' ? 0x91bfc0 : 0xe4bb6e);
      }
      for (const [id, ring] of rings) if (!seenRings.has(id)) ring.visible = false;
    },
    dispose(): void {
      root.removeFromParent(); for (const mesh of batches) mesh.dispose();
      for (const ring of rings.values()) ring.material.dispose();
      ringGeometry.dispose(); unit.dispose(); metal.dispose(); targetPaint.dispose(); cableMaterial.dispose(); shadowMaterial.dispose(); shadow.geometry.dispose();
    },
  };
}
