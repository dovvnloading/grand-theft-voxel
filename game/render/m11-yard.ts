import * as THREE from 'three';
import type { YardRehearsal } from '../core/m11-yard';
import type { Vec2 } from '../core/types';
import { SHORT_LINE, WIDE_LINE, YARD, YARD_RAILS } from '../m11-yard';

type Piece = [x: number, y: number, z: number, width: number, height: number, depth: number, color: number, yaw?: number];
const amber = 0xf1bd68, blue = 0x83d7e6, chalk = 0xf2e4bc;

/** All positions and dimensions are in metres, including the two open-ended fork pockets. */
export class CrownYardSet {
  readonly root = new THREE.Group();
  private readonly unit = new THREE.BoxGeometry(1, 1, 1);
  private readonly paint = new THREE.MeshStandardMaterial({ roughness: .63, metalness: .08, emissive: 0x393b34, emissiveIntensity: .22 });
  private readonly solids = new THREE.MeshStandardMaterial({ roughness: .79, metalness: .12 });
  private readonly lamps = new THREE.MeshBasicMaterial({ color: 0xffb661 });
  private readonly stamps: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly batches: THREE.InstancedMesh[] = [];
  private readonly pallet: THREE.InstancedMesh;
  private readonly signal: THREE.Mesh;

  constructor() {
    this.root.name = 'Crown loading apron';
    const ground: Piece[] = [], hardware: Piece[] = [];
    const lane = (points: readonly Vec2[], color: number, chevrons: boolean) => {
      // Continuous spacing through bends keeps the exit direction legible from either seat.
      let next = 1;
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
        const yaw = Math.atan2(dx, dz), rx = Math.cos(yaw), rz = -Math.sin(yaw);
        while (next < length) {
          const x = a.x + dx * next / length;
          // Keep the straight fork approach clear of route paint. The truck reads the cut along its edge.
          const inForkAisle = chevrons && x > 183 && x < 199 && Math.abs(b.z - YARD.pallet.z) < .1;
          const z = a.z + dz * next / length + (inForkAisle ? 2.05 : 0);
          for (const side of [-1, 1]) {
            ground.push([x + side * rx * .23, .188, z + side * rz * .23, .18, .024, .93, color, yaw - side * .55]);
          }
          if (!chevrons) ground.push([x - .6 * dx / length, .189, z - .6 * dz / length, .21, .024, 1.1, color, yaw]);
          next += chevrons ? 3.1 : 4;
        }
        next -= length;
      }
    };
    lane(WIDE_LINE, amber, false); lane(SHORT_LINE, blue, true);
    for (const x of [167.4, 168.3]) ground.push([x, .215, YARD.exit.z, .33, .025, 6.1, chalk]);
    const nose = YARD.stop.x - 3.25;
    for (const z of [46.95, 51.05]) ground.push([nose, .21, z, .4, .03, 1.6, chalk]);
    for (const [mark, color] of [[YARD.cradle, blue], [YARD.overflow, chalk], [YARD.pallet, blue]] as const) {
      for (const side of [-1, 1]) for (const end of [-1, 1]) {
        ground.push([mark.x + side * 1.27, .235, mark.z + end * 1.53, .19, .029, .89, color]);
        ground.push([mark.x + side * .86, .236, mark.z + end * 1.91, .95, .029, .18, color]);
      }
      if (mark !== YARD.pallet) for (let i = -2; i <= 2; i++)
        ground.push([mark.x, .235, mark.z + i * .56, .19, .018, 1.64, color, Math.PI * .3]);
    }
    // Polished strips from years of reversing the lift into receiving.
    for (const side of [-1, 1]) ground.push([201.9, .228, YARD.cradle.z + side * 1.64, 18.4, .012, .13, 0x829189]);
    for (const rail of YARD_RAILS) {
      const wide = rail.width > rail.depth, along = wide ? rail.width : rail.depth;
      hardware.push([rail.x, .25, rail.z, rail.width, .45, rail.depth, 0x817e69]);
      hardware.push([rail.x, rail.height - .1, rail.z, rail.width * .82, .23, rail.depth * .93, 0xc1a66c]);
      for (let i = -1; i <= 1; i++) {
        const x = rail.x + (wide ? i * along * .37 : 0), z = rail.z + (wide ? 0 : i * along * .37);
        hardware.push([x, rail.height * .63, z, wide ? .21 : rail.width * .7, rail.height * .66, wide ? rail.depth * .65 : .27, 0x464f49]);
        hardware.push([x, rail.height + .045, z, wide ? .22 : rail.width * .85, .09, wide ? rail.depth * .8 : .26, chalk]);
      }
    }
    hardware.push([YARD.pallet.x, 1.48, 34.05, .24, 1.48, .24, 0x4b5451]);
    hardware.push([YARD.pallet.x, 2.16, 34.05, .67, .54, .66, 0x343d3e]);
    this.root.add(this.batch(ground, this.paint, false), this.batch(hardware, this.solids, true));
    this.signal = new THREE.Mesh(this.unit, this.lamps);
    this.signal.position.set(YARD.pallet.x, 2.55, 34.05); this.signal.scale.set(.5, .27, .5);
    this.root.add(this.signal);
    this.stencil('WIDE', 194.4, 63.2, 5.7, 1.65, '#f0c587');
    this.stencil('CUT', 183.1, 34.4, 3.8, 1.45, '#b6e6e6');
    this.stencil('RECEIVING', 214, 40.15, 6.7, 1.15, '#bce9e9');
    this.stencil('SPARE', 219, 30, 3.7, 1.05, '#f1e4c7');
    this.stencil('HOLD', nose + 1.65, 53.05, 3.5, 1.05, '#f4e2b7');

    const load: Piece[] = [];
    const { width: w, length: l } = YARD.pallet;
    // Runners go fore-and-aft, with a real gap below the deck on both sides of the centre runner.
    for (const x of [-w * .44, 0, w * .44]) load.push([x, .14, 0, .19, .28, l, 0xa98053]);
    for (let i = -2; i <= 2; i++) load.push([0, .31, i * .29, w, .13, .245, i % 2 ? 0xbb9366 : 0xcaa579]);
    for (const side of [-1, 1]) {
      const x = side * .735;
      load.push([x, 1.02, 0, 1.4, 1.27, 1.36, side < 0 ? 0x424e52 : 0x515c5f]);
      for (const z of [-.656, .656]) {
        load.push([x, 1.03, z, 1.32, 1.16, .06, 0x676e68]);
        for (let i = 0; i < 4; i++) load.push([x, .75 + i * .17, z * 1.044, .82, .064, .024, 0x323c40]);
      }
      load.push([x, 1.67, 0, 1.43, .1, 1.38, 0x848981]);
      load.push([x + .39, 1.39, -.699, .33, .18, .025, chalk]);
      load.push([x - .27, 1.735, 0, .105, .035, 1.42, 0xc1884e]);
      for (const end of [-1, 1]) load.push([x - .27, 1.04, end * .712, .105, 1.4, .038, 0xc1884e]);
      // Two witness marks above each entry face identify the fork pockets from the high street camera.
      for (const end of [-1, 1]) {
        const pocket = side * YARD.tineHalfSpacing;
        load.push([pocket, 1.747, end * .55, .40, .025, .29, 0x363e3e]);
        load.push([pocket, 1.767, end * .55, .25, .023, .25, 0xffefc5]);
      }
    }
    this.pallet = this.batch(load, this.solids, true);
    this.root.add(this.pallet);
  }

  private batch(parts: Piece[], material: THREE.Material, casts: boolean): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(this.unit, material, parts.length);
    const pose = new THREE.Object3D(), color = new THREE.Color();
    parts.forEach(([x, y, z, w, h, d, tint, yaw = 0], i) => {
      pose.position.set(x, y, z); pose.scale.set(w, h, d); pose.rotation.y = yaw; pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix); mesh.setColorAt(i, color.setHex(tint));
    });
    mesh.castShadow = casts; mesh.receiveShadow = true;
    this.batches.push(mesh); return mesh;
  }

  private stencil(word: string, x: number, z: number, w: number, d: number, ink: string) {
    const canvas = document.createElement('canvas'); canvas.width = 384; canvas.height = 80;
    const ctx = canvas.getContext('2d')!;
    ctx.font = 'bold 65px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = ink;
    ctx.fillText(word, 192, 43, 365);
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: .82 }));
    mark.rotation.x = -Math.PI / 2; mark.position.set(x, .25, z);
    this.stamps.push(mark); this.root.add(mark);
  }

  update(yard: YardRehearsal, alpha: number) {
    const p = yard.pallet, prev = p.previous, lerp = THREE.MathUtils.lerp;
    const delta = p.heading - prev.heading;
    this.place(lerp(prev.x,p.x,alpha),lerp(prev.z,p.z,alpha),prev.heading+Math.atan2(Math.sin(delta),Math.cos(delta))*alpha,
      lerp(prev.height,p.height,alpha),yard.clear);
  }

  place(x:number,z:number,heading:number,height:number,clear:boolean) {
    this.pallet.position.set(x,.155+height,z);
    this.pallet.rotation.y=-heading;
    this.lamps.color.setHex(clear?0x8becb5:0xffb661);
  }

  dispose() {
    this.root.removeFromParent();
    for (const mesh of this.batches) mesh.dispose();
    for (const mark of this.stamps) { mark.material.map?.dispose(); mark.material.dispose(); mark.geometry.dispose(); }
    this.unit.dispose(); this.paint.dispose(); this.solids.dispose(); this.lamps.dispose();
  }
}
