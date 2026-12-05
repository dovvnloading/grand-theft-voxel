import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import dimensions from '../art/graffiti/placement-sources.json';

// Slot order is also the input to the offline texture packer. The source PNGs
// remain full-size, while the game samples only this small shared texture.
export const GRAFFITI_IDS = [
  'throwups/brik', 'throwups/silt', 'throwups/raze', 'throwups/dusk', 'throwups/hush', 'throwups/drift', 'throwups/vane', 'throwups/rust',
  'handstyles/skip', 'handstyles/nix', 'handstyles/wake', 'handstyles/zip', 'handstyles/vek', 'handstyles/crux', 'handstyles/fenn', 'handstyles/mote',
  'pieces/dredge', 'pieces/tide', 'pieces/harbor', 'pieces/static', 'pieces/shift', 'pieces/yard', 'pieces/flood', 'pieces/night',
  'stencils/rent-strike', 'stencils/no-evictions', 'stencils/pay-the-crew', 'stencils/we-remember', 'stencils/rat-bolt', 'stencils/broken-chain',
  'harbor-icons/dock-rat', 'harbor-icons/gull', 'harbor-icons/anchor-rope', 'harbor-icons/winged-cassette', 'harbor-icons/fish-skeleton',
  'street-characters/hooded-pigeon', 'street-characters/angry-tv', 'street-characters/boxing-glove',
  'nightlife/dead-air', 'nightlife/frequency-88-1', 'nightlife/boombox', 'nightlife/moon-eye', 'nightlife/black-cat',
  'port-work/crossed-spanners', 'port-work/work-glove', 'port-work/rail-signal',
  'street-stencils/homes-not-hotels', 'street-stencils/fix-the-levee', 'street-stencils/bandaged-heart',
  'district-tags/low-ward', 'district-tags/quay', 'district-tags/blackglass', 'district-tags/switch',
  'markers/bolt', 'markers/crow', 'markers/rail',
  'rail-yard/coil', 'rail-yard/rift', 'rail-yard/echo', 'rail-yard/weld', 'rail-yard/scrap',
  'symbol-stencils/water-tower', 'crew-faces/raccoon', 'crew-faces/shark',
] as const;
export type GraffitiId = typeof GRAFFITI_IDS[number];

const CELL = 256;
const INSET = 12;
const SIZE = CELL * 8;
const slots = new Map(GRAFFITI_IDS.map((id, index) => {
  const [sourceWidth, sourceHeight] = dimensions[id];
  const scale = (CELL - 2 * INSET) / Math.max(sourceWidth, sourceHeight);
  const width = Math.round(sourceWidth * scale), height = Math.round(sourceHeight * scale);
  const x = (index % 8) * CELL + Math.floor((CELL - width) / 2);
  const y = Math.floor(index / 8) * CELL + Math.floor((CELL - height) / 2);
  return [id, { x, y, width, height, aspect: sourceWidth / sourceHeight }] as const;
}));

export interface GraffitiMark {
  art: GraffitiId;
  x: number; y: number; z: number;
  /** Maximum size of the paint, before fitting the artwork's aspect ratio. */
  width: number; height: number;
  yaw?: number; flat?: boolean; tilt?: number;
  opacity: number;
}

export class GraffitiAtlas {
  readonly texture: THREE.Texture;
  private disposed = false;

  constructor(anisotropy: number) {
    // Keep decals invisible until the RGBA image is ready, including on a
    // failed request. An uninitialized map must never show a solid rectangle.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.name = 'Vesper Bay aerosol paint';
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = Math.min(8, anisotropy);
    void this.packInMemory();
  }

  private async packInMemory(): Promise<void> {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const context = canvas.getContext('2d');
    if (!context) return;
    const loader = new THREE.ImageLoader();
    const base = import.meta.env.BASE_URL ?? './';
    for (let i = 0; i < GRAFFITI_IDS.length && !this.disposed; i += 8) {
      await Promise.all(GRAFFITI_IDS.slice(i, i + 8).map(async id => {
        const slot = slots.get(id)!;
        try {
          const image = await loader.loadAsync(base + `graffiti/decals/${id}.png`);
          if (!this.disposed) context.drawImage(image, slot.x, slot.y, slot.width, slot.height);
        } catch {
          // Leave missing paint transparent while the rest of the library loads.
        }
      }));
    }
    if (this.disposed) return;
    this.texture.image = canvas;
    this.texture.needsUpdate = true;
  }

  material(): THREE.MeshStandardMaterial {
    return new THREE.MeshStandardMaterial({
      map: this.texture, vertexColors: true, transparent: true, alphaTest: .02,
      depthWrite: false, roughness: .94, metalness: 0,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
  }

  dispose(): void { this.disposed = true; this.texture.dispose(); }
}

export function fitGraffiti(mark: GraffitiMark) {
  const slot = slots.get(mark.art)!;
  const width = Math.min(mark.width, mark.height * slot.aspect), height = width / slot.aspect;
  const uv = new THREE.Vector4(slot.x / SIZE, 1 - (slot.y + slot.height) / SIZE, slot.width / SIZE, slot.height / SIZE);
  return { width, height, uv };
}

export function graffitiGeometry(mark: GraffitiMark): THREE.BufferGeometry {
  const { width, height, uv: rect } = fitGraffiti(mark);
  const geometry = new THREE.PlaneGeometry(width, height);
  geometry.rotateZ(mark.tilt ?? 0);
  if (mark.flat) geometry.rotateX(-Math.PI / 2);
  geometry.rotateY(mark.yaw ?? 0).translate(mark.x, mark.y, mark.z);
  const uv = geometry.getAttribute('uv');
  const colors = new Float32Array(uv.count * 4);
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, rect.x + uv.getX(i) * rect.z, rect.y + uv.getY(i) * rect.w);
    colors.set([1, 1, 1, mark.opacity], i * 4);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  return geometry;
}

/** Each surface group contributes one draw using the same texture and finish. */
export function addGraffiti(parent: THREE.Object3D, material: THREE.MeshStandardMaterial,
  marks: readonly GraffitiMark[], name: string): THREE.Mesh {
  const parts = marks.map(graffitiGeometry);
  const combined = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  const mesh = new THREE.Mesh(combined, material);
  mesh.name = name;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
