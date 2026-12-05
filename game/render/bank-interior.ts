import * as THREE from 'three';
import type { VenueDefinition } from '../venue-types';
import type { HeistVenueScene } from '../core/heist';
import { BANK_LAYOUT } from '../heist';
import { vaultOpening, type VenueBatch } from './venue-props';

const steel = 0x8e969b, plate = 0x6b7176, dark = 0x2b2f33, canvas = 0x1f2224, webbing = 0x3b3f42, oxblood = 0x7d2f35;
/** Fully open, the strongroom door stands a little past square to the wall. */
const OPEN_ANGLE = 1.75, SWING_SECONDS = 1.8;
/** Filled duffels pile beside the strongroom door: three on the floor, two on those, one on top. */
const PILE: readonly (readonly [number, number, number, number])[] = [
  [4.45, -5.55, .12, 0], [4.5, -5.05, -.08, 0], [4.4, -4.55, .2, 0], [4.48, -5.3, -.15, 1], [4.42, -4.8, .1, 1], [4.47, -5.05, .05, 2],
];

/** Vesper Mutual's fixed security details are added to the room batch; the moving parts stay separate. */
export function dressBank(kit: VenueBatch, v: VenueDefinition): void {
  const w = v.width / 2;
  // Two cameras on wall brackets, both turned along the teller line.
  for (const [z, yaw] of [[-6.9, -.5], [2.7, .5]] as const) {
    kit.box(-w + .12, 2.86, z, .1, .1, .32, 0x3a3d3f, 0, 'metal');
    kit.box(-w + .36, 2.74, z, .42, .2, .22, 0x55595c, yaw, 'metal');
    kit.box(-w + .36 + Math.cos(yaw) * .22, 2.74, z - Math.sin(yaw) * .22, .03, .05, .05, 0xb5483b, yaw, 'light');
  }
  // The loading door past the vault: a steel leaf, push bar and a staff-only sign.
  const lx = w - .06, lz = BANK_LAYOUT.loading.z;
  kit.box(lx, 1.1, lz, .1, 2.2, 1.3, 0x5b6064, 0, 'metal');
  kit.box(lx - .02, 2.26, lz, .12, .12, 1.5, 0x3a3d3f, 0, 'metal');
  for (const side of [-1, 1]) kit.box(lx - .02, 1.13, lz + side * .7, .12, 2.26, .1, 0x3a3d3f, 0, 'metal');
  kit.box(lx - .1, 1.0, lz, .06, .06, 1.0, steel, 0, 'metal');
  kit.sign({ text: 'LOADING', sub: 'STAFF ONLY', x: lx - .08, y: 2.62, z: lz, w: 1.1, h: .28, turn: -Math.PI / 2, color: oxblood });
}

/** The strongroom door, the duffels and the job's floor cues. */
export class BankSet {
  private readonly hinge = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly objects: THREE.Object3D[] = [];
  private readonly duffels: THREE.Group[] = [];
  private readonly rings: THREE.Mesh[] = [];
  private readonly fillDisc: THREE.Mesh;
  private baseTurn = 0;
  private open = 0;
  private lastTime: number | undefined;

  /** Job cues and moving props must not be frozen into a persistent room reflection. */
  get reflectionExclusions(): readonly THREE.Object3D[] { return this.objects; }

  constructor(scene: THREE.Scene, v: VenueDefinition, ringGeometry: THREE.BufferGeometry, ringMaterial: THREE.Material) {
    const geometry = <T extends THREE.BufferGeometry>(item: T): T => { this.geometries.push(item); return item; };
    const material = <T extends THREE.Material>(item: T): T => { this.materials.push(item); return item; };
    const place = (object: THREE.Object3D) => { scene.add(object); this.objects.push(object); return object; };
    const metal = material(new THREE.MeshStandardMaterial({ color: steel, roughness: .34, metalness: .62 }));
    const face = material(new THREE.MeshStandardMaterial({ color: plate, roughness: .42, metalness: .55 }));
    const ink = material(new THREE.MeshStandardMaterial({ color: dark, roughness: .5, metalness: .4 }));

    const vault = v.props.find(prop => prop.kind === 'vault');
    if (vault) {
      const { dx, ow, sill } = vaultOpening(vault), turn = vault.rotation ?? 0, cs = Math.cos(turn), sn = Math.sin(turn);
      // The hinge stands at the west edge of the doorway, just proud of the casing.
      const hx = dx - ow / 2, hz = vault.d / 2 + .25, radius = ow / 2 + .06, cx = ow / 2, cy = sill + ow / 2;
      this.baseTurn = turn;
      this.hinge.position.set(vault.x + hx * cs + hz * sn, .065, vault.z - hx * sn + hz * cs);
      this.hinge.rotation.y = turn;
      const add = (shape: THREE.BufferGeometry, finish: THREE.Material, x: number, y: number, z: number, roll = 0) => {
        const mesh = new THREE.Mesh(shape, finish); mesh.position.set(x, y, z); mesh.rotation.z = roll;
        mesh.castShadow = true; mesh.receiveShadow = true; this.hinge.add(mesh);
      };
      add(geometry(new THREE.CylinderGeometry(radius, radius, .42, 24).rotateX(Math.PI / 2)), face, cx, cy, 0);
      add(geometry(new THREE.TorusGeometry(radius - .1, .05, 6, 24)), metal, cx, cy, .22);
      const spoke = geometry(new THREE.BoxGeometry(.08, radius * 1.15, .07));
      for (const roll of [0, Math.PI / 3, -Math.PI / 3]) add(spoke, metal, cx, cy, .3, roll);
      add(geometry(new THREE.CylinderGeometry(.16, .16, .16, 12).rotateX(Math.PI / 2)), ink, cx, cy, .3);
      const stud = geometry(new THREE.BoxGeometry(.09, .09, .06));
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(stud, metal, cx + Math.cos(a) * (radius - .22), cy + Math.sin(a) * (radius - .22), .23); }
      // Locking bolts show on the free edge once the door swings out.
      const bolt = geometry(new THREE.BoxGeometry(.24, .1, .1));
      for (const y of [-.5, 0, .5]) add(bolt, metal, cx + radius - .02, cy + y, -.05);
      const arm = geometry(new THREE.BoxGeometry(.5, .14, .14));
      for (const y of [-.55, .55]) add(arm, ink, .18, cy + y, -.02);
      add(geometry(new THREE.CylinderGeometry(.08, .08, ow * .8, 8)), ink, 0, cy, -.02);
      place(this.hinge);
    }

    const bag = geometry(new THREE.BoxGeometry(.78, .34, .38)), strap = geometry(new THREE.BoxGeometry(.08, .36, .4)), handle = geometry(new THREE.BoxGeometry(.3, .06, .05));
    const bagFinish = material(new THREE.MeshStandardMaterial({ color: canvas, roughness: .84 })), strapFinish = material(new THREE.MeshStandardMaterial({ color: webbing, roughness: .7 }));
    for (const [x, z, yaw, layer] of PILE) {
      const duffel = new THREE.Group();
      const body = new THREE.Mesh(bag, bagFinish); body.castShadow = true; duffel.add(body);
      for (const sx of [-.2, .2]) { const band = new THREE.Mesh(strap, strapFinish); band.position.x = sx; duffel.add(band); }
      const grip = new THREE.Mesh(handle, strapFinish); grip.position.y = .2; duffel.add(grip);
      duffel.position.set(x, .065 + .17 + layer * .32, z); duffel.rotation.y = yaw; duffel.visible = false;
      this.duffels.push(duffel); place(duffel);
    }
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(ringGeometry, ringMaterial); ring.name = `bank-job-cue-${i}`;
      ring.rotation.x = -Math.PI / 2; ring.visible = false; this.rings.push(ring); place(ring);
    }
    const disc = material(new THREE.MeshBasicMaterial({ color: 0xe9ad60, transparent: true, opacity: .42, depthWrite: false }));
    this.fillDisc = new THREE.Mesh(geometry(new THREE.CircleGeometry(.4, 24)), disc);
    this.fillDisc.rotation.x = -Math.PI / 2; this.fillDisc.position.set(BANK_LAYOUT.fill.x, .095, BANK_LAYOUT.fill.z); this.fillDisc.visible = false;
    place(this.fillDisc);
  }

  update(time: number, scene: HeistVenueScene | undefined, reducedMotion: boolean): void {
    const dt = this.lastTime === undefined ? 0 : THREE.MathUtils.clamp(time - this.lastTime, 0, .1);
    this.lastTime = time;
    const target = scene?.vaultOpen ? 1 : 0;
    this.open = reducedMotion ? target : THREE.MathUtils.clamp(this.open + Math.sign(target - this.open) * dt / SWING_SECONDS, 0, 1);
    const eased = this.open * this.open * (3 - 2 * this.open);
    this.hinge.rotation.y = this.baseTurn - eased * OPEN_ANGLE;
    const count = scene?.duffels ?? 0;
    this.duffels.forEach((duffel, i) => { duffel.visible = i < count; });
    const targets = scene?.targets ?? [];
    this.rings.forEach((ring, i) => {
      const at = targets[i]; ring.visible = !!at; if (!at) return;
      ring.position.set(at.x, .1, at.z); ring.scale.setScalar(1.35 + (reducedMotion ? 0 : Math.sin(time * 3.2 + i * 1.7) * .1));
    });
    const fill = scene?.filling ?? 0;
    this.fillDisc.visible = fill > 0; this.fillDisc.scale.setScalar(Math.max(.01, fill));
  }

  dispose(): void {
    for (const object of this.objects) object.removeFromParent();
    this.hinge.clear();
    for (const item of this.geometries) item.dispose();
    for (const item of this.materials) item.dispose();
  }
}
