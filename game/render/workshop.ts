import * as THREE from 'three';
import type { GameState, Vec2 } from '../core/types';
import { workshopTravelReady } from '../core/workshop';
import { WORKSHOP_LOCATION } from '../workshop';
import { disposeModel } from './models';

/** Bell Auto's south apron uses its existing driveway; the service adds no new obstacle. */
export class WorkshopFrontage {
  readonly root = new THREE.Group();
  private readonly service = new THREE.MeshStandardMaterial({ color: 0xb9dbb7, emissive: 0xacc99f, emissiveIntensity: .8, roughness: .48 });
  private readonly textures: THREE.CanvasTexture[] = [];

  constructor(scene: THREE.Scene, light: (root: THREE.Group) => void) {
    this.root.name = 'Bell Auto personal garage';
    const metal = new THREE.MeshStandardMaterial({ color: 0x344b45, roughness: .83, metalness: .16 });
    const enamel = new THREE.MeshStandardMaterial({ color: 0xe0d1ae, roughness: .74, metalness: .08 });
    const ochre = new THREE.MeshStandardMaterial({ color: 0xb89a5b, roughness: .96 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x343933, roughness: 1 });
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const parts: {x: number; y: number; z: number; w: number; h: number; d: number; material: THREE.Material}[] = [];
    const box = (x: number, y: number, z: number, w: number, h: number, d: number, material: THREE.Material) =>
      parts.push({ x, y, z, w, h, d, material });
    const { counter, bay } = WORKSHOP_LOCATION;
    const facade = 56.22;
    // The personnel door is centered at -99.53. Use the wall pier to its west,
    // between that opening and the right garage shutter, never the glazed door.
    const deskX = counter.x - 1.9;

    // Everything upright stays on the existing garage wall, clear of the visitor and car bay.
    box(deskX, 2.95, facade, 3.0, 1.25, .19, metal);
    box(deskX, 3.62, facade + .13, 3.12, .10, .56, enamel);
    box(deskX, 1.24, facade + .12, 2.05, .085, .48, metal);
    box(deskX - 1.30, 2.07, facade + .055, .13, .36, .18, metal);
    box(deskX - 1.30, 2.07, facade + .17, .085, .25, .055, this.service);
    // Wall-mounted handover board, clip and paint sample rack.
    box(deskX + 1.14, 1.77, facade + .08, .61, .76, .08, rubber);
    box(deskX + 1.14, 1.78, facade + .13, .48, .61, .018, enamel);
    box(deskX + 1.14, 2.10, facade + .17, .22, .055, .05, metal);
    box(deskX - .91, 1.62, facade + .08, .40, .64, .11, metal);
    for (let index = 0; index < 4; index++) box(deskX - .91, 1.83 - index * .135, facade + .15, .29, .07, .015,
      index % 2 ? enamel : ochre);
    // Subtle chipped bay corners and wheel-guide strips sit on the apron paving.
    const ground = .191;
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        box(bay.x + side * 2.03, ground, bay.z + end * 4.0, .075, .012, 1.12, ochre);
        box(bay.x + side * 1.54, ground, bay.z + end * 4.51, 1.05, .012, .075, ochre);
      }
      for (let index = 0; index < 4; index++) box(bay.x + side * .79, ground, bay.z - 2.1 + index * 1.3, .043, .009, .71, enamel);
    }
    // A service mat identifies the place to stand without placing a physical barrier there.
    box(counter.x, ground - .006, counter.z, 2.05, .014, 1.45, rubber);
    for (const side of [-1, 1]) box(counter.x + side * .98, ground + .003, counter.z, .045, .01, 1.31, ochre);

    for (const material of [metal, enamel, ochre, rubber, this.service]) {
      const batch = parts.filter(part => part.material === material);
      const mesh = new THREE.InstancedMesh(geometry, material, batch.length);
      const transform = new THREE.Object3D();
      batch.forEach((part, index) => {
        transform.position.set(part.x, part.y, part.z);
        transform.scale.set(part.w, part.h, part.d); transform.updateMatrix();
        mesh.setMatrixAt(index, transform.matrix);
      });
      mesh.castShadow = material !== this.service && material !== ochre;
      mesh.receiveShadow = true; mesh.computeBoundingSphere(); this.root.add(mesh);
    }
    this.sign('BELL AUTO', 'PERSONAL GARAGE', deskX, 2.97, facade + .115, 2.80, 1.01, '#e6dabf', '#243c35');
    this.sign('TUNING · PAINT', 'COLLECTION & RECOVERY', deskX, 2.05, facade + .12, 2.12, .40, '#e2cc9b', '#344b45');
    this.sign('KEEP CLEAR', 'HANDOVER BAY', bay.x, ground + .012, bay.z + 3.72, 2.5, .62, '#c6b17a', undefined, true);
    scene.add(this.root); light(this.root);
  }

  private sign(heading: string, detail: string, x: number, y: number, z: number, width: number, height: number,
    ink: string, background?: string, flat = false): void {
    const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 256;
    const context = canvas.getContext('2d'); if (!context) return;
    if (background) { context.fillStyle = background; context.fillRect(0, 0, canvas.width, canvas.height); }
    context.fillStyle = ink; context.textAlign = 'center'; context.textBaseline = 'middle';
    context.font = '700 105px "Arial Narrow", Arial, sans-serif'; context.fillText(heading, 512, 94, 950);
    context.font = '600 44px "Arial Narrow", Arial, sans-serif'; context.fillText(detail, 512, 190, 945);
    if (background) { context.strokeStyle = ink; context.lineWidth = 3; context.strokeRect(14, 13, 996, 230); }
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4; this.textures.push(texture);
    const material = new THREE.MeshStandardMaterial({ map: texture, transparent: !background, roughness: .84,
      emissiveMap: background ? texture : null, emissive: background ? 0x8b744a : 0x000000, emissiveIntensity: .18,
      depthWrite: !!background, polygonOffset: flat, polygonOffsetFactor: -1 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.position.set(x, y, z); if (flat) mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true; this.root.add(mesh);
  }

  update(state: GameState, position: Vec2, title: boolean): void {
    const { bay } = WORKSHOP_LOCATION;
    this.root.visible = !title && Math.abs(position.x - bay.x) < 170 && Math.abs(position.z - bay.z) < 170;
    if (!this.root.visible) return;
    const ready = workshopTravelReady(state);
    this.service.color.setHex(ready ? 0xb9dbb7 : 0xcba362);
    this.service.emissive.setHex(ready ? 0xacc99f : 0xb08443);
    this.service.emissiveIntensity = ready ? .82 : .35;
  }

  dispose(): void {
    for (const texture of this.textures) texture.dispose();
    this.textures.length = 0;
    disposeModel(this.root);
  }
}
