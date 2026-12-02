import * as THREE from 'three';
import { ARCHIVE_OVERPASS as O, besideOverpass } from '../archive-overpass';
import { Finish } from './city-surfaces';
import type { CityBox } from './district-architecture';

type CityPool = (x: number, z: number, color: number, size?: number, strength?: number, stretch?: number, height?: number) => void;

/** Ground-level parts join the static city batches: pillars, sodium lamps and the dry
 * shadow the deck keeps off the wet lot. */
export function buildOverpassFootings(box: CityBox, pool: CityPool): void {
  const half = O.pillarSize / 2;
  for (const x of O.pillars) {
    box(0x6f746d, x, .3, O.z, O.pillarSize + .5, .6, O.pillarSize + .5, 0, 0, Finish.paving);
    box(0x7b8079, x, O.clearance / 2, O.z, O.pillarSize, O.clearance, O.pillarSize, 0, 0, Finish.civicStone);
    // The capital flares to the bearing under the deck spine.
    box(0x858a82, x, O.clearance - .45, O.z, O.pillarSize + 1.3, .9, O.pillarSize + .5, 0, 0, Finish.civicStone);
    // Hazard banding at bumper height, worn by years of reversing vans.
    for (let i = 0; i < 4; i++) box(i % 2 ? 0x2c2f2d : 0xd2a54a, x, .9 + i * .16, O.z, O.pillarSize + .04, .16, O.pillarSize + .04);
    // A sodium lamp on the street face: the figures waiting here stand just outside its pool.
    box(0x3a4140, x, 4.6, O.z + half + .2, .18, .18, .4);
    box(0xffc979, x, 4.45, O.z + half + .42, .5, .14, .3, 1.4);
    pool(x, O.z + half + 3.2, 0xffb867, 9, .26, 1.3, 4.4);
    // Rain streaks the concrete below the deck's drip edge.
    box(0x5e635d, x, O.clearance - 1.6, O.z + half + .01, O.pillarSize * .7, 1.6, .02);
  }
  // The deck keeps a long dry band on the lot; puddles collect along its drip line.
  box(0x3b403f, O.x, .055, O.z, O.length - 1, .02, O.width - 1.2, 0, 0, Finish.asphalt);
  for (let x = O.x - O.length / 2 + 4; x < O.x + O.length / 2 - 3; x += 7.5) {
    box(0x24303a, x + (x % 3), .07, O.z + O.width / 2 + .7, 2.2 + (x % 2), .01, .8, 0, 0, Finish.asphalt);
  }
}

/** The deck itself is overhead scenery. It stays out of the static city batches so it can
 * thin out while Mara is beneath or behind it; otherwise the street camera loses her. */
export class ArchiveOverpassDeck {
  readonly root = new THREE.Group();
  private readonly materials: THREE.MeshStandardMaterial[] = [];
  private readonly geometry = new THREE.BoxGeometry(1, 1, 1);
  private opacity = 1;

  constructor() {
    this.root.name = 'archive-overpass-deck';
    const concrete = this.material(0x7b8079), edge = this.material(0x939689), soffit = this.material(0x5f645e);
    const asphalt = this.material(0x2c3133), paint = this.material(0xd8c88f), rebar = this.material(0x6a4632);
    const hazard = this.material(0xcf5a3c), white = this.material(0xe4dfcf);
    const box = (material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) => {
      const mesh = new THREE.Mesh(this.geometry, material);
      mesh.position.set(x, y, z); mesh.scale.set(w, h, d); mesh.receiveShadow = true;
      this.root.add(mesh);
    };
    const top = O.clearance + O.slab, left = O.x - O.length / 2, right = O.x + O.length / 2;
    box(concrete, O.x, O.clearance + O.slab / 2, O.z, O.length, O.slab, O.width);
    box(soffit, O.x, O.clearance - .3, O.z, O.length - 1, .6, O.width * .5);
    box(asphalt, O.x, top + .04, O.z, O.length - .3, .08, O.width - 1.1);
    for (const side of [-1, 1]) {
      box(edge, O.x, top + .55, O.z + side * (O.width / 2 - .22), O.length, 1.1, .44);
      box(soffit, O.x, O.clearance + .12, O.z + side * (O.width / 2 + .03), O.length, .24, .06);
    }
    for (let x = left + 4; x < right - 4; x += 6) box(paint, x, top + .09, O.z, 2.6, .02, .16);
    // Both ends stop in mid-air: barriers across the lanes and rebar where the next span should be.
    for (const end of [-1, 1]) {
      const ex = end < 0 ? left : right;
      for (let i = 0; i < 7; i++) box(i % 2 ? white : hazard, ex - end * 1.3, top + .62, O.z - 3.15 + i * 1.05, .2, .42, 1.05);
      for (const dz of [-3.4, 3.4]) box(edge, ex - end * 1.3, top + .35, O.z + dz, .25, .7, .25);
      for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) {
        const length = .7 + ((i * 7 + row * 3) % 5) * .16;
        box(rebar, ex + end * length / 2, O.clearance + .35 + row * .6, O.z - 3.8 + i * .95, length, .07, .07);
      }
    }
  }

  private material(color: number): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ color, roughness: .92, metalness: 0, transparent: true });
    this.materials.push(material);
    return material;
  }

  /** Fades the deck while the street camera's subject is under it or in its shadow. */
  update(focus: { x: number; z: number }, dt: number): void {
    const target = besideOverpass(focus.x, focus.z) ? .2 : 1;
    const next = this.opacity + (target - this.opacity) * Math.min(1, dt * 6);
    if (Math.abs(next - this.opacity) < 1e-4) return;
    this.opacity = next;
    for (const material of this.materials) { material.opacity = next; material.depthWrite = next > .98; }
  }

  dispose(): void {
    this.geometry.dispose();
    for (const material of this.materials) material.dispose();
  }
}
