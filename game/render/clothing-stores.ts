import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CLOTHING_STORES, type ClothingStore } from '../clothing-stores';
import type { GameState, Vec2 } from '../core/types';
import { createCharacterMesh, disposeModel, poseCharacter } from './models';

interface Palette { wall: number; dark: number; timber: number; trim: number; floor: number; pale: number; light: number; stock: readonly number[] }
const palettes: Record<ClothingStore['style'], Palette> = {
  workwear: { wall: 0x876b58, dark: 0x314a43, timber: 0x8d6747, trim: 0xc9a575, floor: 0x777165,
    pale: 0xe1d4b5, light: 0xffdab1, stock: [0x4d6572, 0x867957, 0xa97748, 0x596c5c, 0xaaa18b] },
  streetwear: { wall: 0x524957, dark: 0x252b36, timber: 0x53535d, trim: 0xb49ac9, floor: 0x55525d,
    pale: 0xe0d8e1, light: 0xd7b8ff, stock: [0x383d4a, 0xa36078, 0x637f93, 0xb694bf, 0xd6c9ae] },
  tailoring: { wall: 0xb7ad95, dark: 0x304943, timber: 0x785945, trim: 0xc4ad72, floor: 0x9e9786,
    pale: 0xe9dfc4, light: 0xffe4bc, stock: [0x414c58, 0x8e8677, 0x61544d, 0x758181, 0xb9aa8c] },
};

/** Hundreds of small pieces become a few culled meshes, not a draw call per hanger. */
class Fixtures {
  private readonly pieces = new Map<number, THREE.BufferGeometry[]>();
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number,
    glow = 0, yaw = 0, roll = 0, pitch = 0): void {
    const shape = new THREE.BoxGeometry(w, h, d);
    if (roll) shape.rotateZ(roll); if (pitch) shape.rotateX(pitch); if (yaw) shape.rotateY(yaw);
    shape.translate(x, y, z);
    const tint = new THREE.Color(color), colors = new Float32Array(shape.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) { colors[i] = tint.r; colors[i + 1] = tint.g; colors[i + 2] = tint.b; }
    shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const pieces = this.pieces.get(glow) ?? []; pieces.push(shape); this.pieces.set(glow, pieces);
  }
  finish(group: THREE.Group, name: string): void {
    for (const [glow, pieces] of this.pieces) {
      const geometry = mergeGeometries(pieces, false); pieces.forEach(piece => piece.dispose());
      if (!geometry) continue;
      const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: glow ? .46 : .84,
        metalness: .08, emissive: glow, emissiveIntensity: glow ? .72 : 0 });
      const mesh = new THREE.Mesh(geometry, material); mesh.name = `${name}${glow ? '-light' : ''}`;
      mesh.castShadow = !glow; mesh.receiveShadow = true; group.add(mesh);
    }
    this.pieces.clear();
  }
}

const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
type SignKind = 'brand' | 'label' | 'poster';
function makeLettering(store: ClothingStore, lines: readonly string[], kind: SignKind): THREE.CanvasTexture {
  const p = palettes[store.style], canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = kind === 'poster' ? 1024 : 256;
  const ctx = canvas.getContext('2d')!, h = canvas.height, tailor = store.style === 'tailoring', street = store.style === 'streetwear';
  ctx.fillStyle = css(p.dark); ctx.fillRect(0, 0, 1024, h);
  ctx.strokeStyle = css(p.trim); ctx.lineWidth = tailor ? 3 : 5;
  if (!street) ctx.strokeRect(18, 18, 988, h - 36);
  else {
    ctx.fillStyle = css(p.trim); ctx.fillRect(0, 0, 16, h); ctx.fillRect(1008, 0, 16, h);
    for (let i = 0; i < 5; i++) ctx.fillRect(32 + i * 18, 28, 9, 36);
    for (let i = 0; i < 5; i++) ctx.fillRect(910 + i * 18, h - 64, 9, 36);
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (kind === 'poster') {
    ctx.fillStyle = css(p.trim); ctx.font = tailor ? '42px Georgia, serif' : '700 38px Arial, sans-serif';
    ctx.fillText(store.name.toUpperCase(), 512, 105, 870);
    // A graphic garment silhouette gives each printed campaign a readable shape.
    const coat = tailor || !street;
    ctx.fillStyle = css(p.stock[street ? 1 : 0]);
    ctx.beginPath(); ctx.moveTo(380, 265); ctx.lineTo(285, 310); ctx.lineTo(210, 570);
    ctx.lineTo(302, 600); ctx.lineTo(350, 442); ctx.lineTo(coat ? 320 : 352, 736);
    ctx.lineTo(coat ? 704 : 672, 736); ctx.lineTo(674, 442); ctx.lineTo(722, 600);
    ctx.lineTo(814, 570); ctx.lineTo(739, 310); ctx.lineTo(644, 265); ctx.closePath(); ctx.fill();
    ctx.fillStyle = css(p.pale); ctx.beginPath(); ctx.moveTo(449, 274); ctx.lineTo(512, 386); ctx.lineTo(574, 274); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = css(p.trim); ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(512, 384); ctx.lineTo(512, 730); ctx.stroke();
    if (street) { ctx.fillStyle = css(p.pale); ctx.fillRect(351, 488, 325, 32); }
    else for (const x of [378, 568]) { ctx.strokeStyle = css(p.trim); ctx.strokeRect(x, 487, 83, 78); }
    lines.forEach((line, i) => { ctx.fillStyle = css(p.pale); ctx.font = `${i ? 500 : 800} ${i ? 30 : 45}px ${tailor ? 'Georgia, serif' : 'Arial, sans-serif'}`;
      ctx.fillText(line, 512, 840 + i * 60, 860); });
  } else {
    lines.forEach((line, i) => {
      ctx.fillStyle = css(i ? p.trim : p.pale);
      const size = i ? 30 : kind === 'brand' ? tailor ? 90 : 104 : 74;
      ctx.font = `${tailor ? 400 : i ? 600 : 900} ${size}px ${tailor ? 'Georgia, serif' : 'Arial, sans-serif'}`;
      ctx.fillText(line, 512, lines.length === 1 ? 130 : i ? 198 : 100, 914);
    });
    if (kind === 'brand' && tailor) { ctx.fillStyle = css(p.trim); ctx.fillRect(365, 151, 294, 2); }
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return texture;
}

/** Text is cached by wording within this set; every texture belongs to its lifetime. */
function signage(store: ClothingStore, textures: THREE.Texture[]) {
  const cache = new Map<string, THREE.CanvasTexture>();
  return (group: THREE.Group, lines: readonly string[], kind: SignKind, x: number, y: number, z: number,
    width: number, height: number, pitch = 0, yaw = 0) => {
    const key = `${kind}:${lines.join('\n')}`;
    let map = cache.get(key);
    if (!map) { map = makeLettering(store, lines, kind); cache.set(key, map); textures.push(map); }
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, toneMapped: false }));
    plane.name = `${store.id}-lettering`; plane.position.set(x, y, z); plane.rotation.set(pitch, yaw, 0); group.add(plane); return plane;
  };
}

function folded(f: Fixtures, x: number, y: number, z: number, color: number, trim: number, count = 3): void {
  for (let layer = 0; layer < count; layer++) {
    const shift = layer % 2 ? .035 : -.035, h = y + layer * .105;
    f.box(x + shift, h, z, .88, .095, .69, color);
    f.box(x + shift, h + .052, z + .22, .84, .017, .04, trim);
    f.box(x + .23 + shift, h + .053, z - .22, .17, .018, .11, 0xe2d5b9);
  }
}

function hanging(f: Fixtures, x: number, z: number, color: number, p: Palette, style: ClothingStore['style']): void {
  // Side-facing garments hang along a real rail. Their shoulders and hem distinguish the cuts.
  f.box(x, 2.04, z, .045, .17, .045, p.trim);
  f.box(x, 1.93, z, .8, .045, .045, p.trim);
  f.box(x, 1.38, z, .64, style === 'tailoring' ? 1.02 : .84, .18, color);
  for (const side of [-1, 1]) f.box(x + side * .39, 1.51, z, .18, .65, .21, color, 0, 0, side * .15);
  f.box(x, 1.83, z + .105, .2, .14, .06, p.pale);
  f.box(x, 1.39, z + .106, .035, .78, .025, p.trim);
  if (style === 'streetwear') f.box(x, 1.32, z + .108, .62, .12, .028, p.trim);
  else for (const side of [-1, 1]) f.box(x + side * .19, 1.25, z + .11, .18, .17, .03, p.dark);
}

function mannequin(f: Fixtures, x: number, z: number, p: Palette, style: ClothingStore['style'], variant: number): void {
  const y = .36, top = p.stock[variant % p.stock.length], pants = variant % 2 ? p.dark : p.stock[(variant + 2) % p.stock.length];
  f.box(x, y + .035, z, 1.28, .07, 1.15, p.trim);
  // Faceless ivory forms keep the merchandise distinct from living people.
  f.box(x, y + 2.02, z, .43, .47, .42, p.pale);
  f.box(x, y + 1.7, z, .18, .18, .2, p.pale);
  f.box(x, y + 1.3, z, .73, .76, .46, top);
  for (const side of [-1, 1]) {
    f.box(x + side * .2, y + .52, z, .28, .9, .33, pants);
    f.box(x + side * .2, y + .09, z + .105, .34, .19, .58, p.dark);
    f.box(x + side * .48, y + 1.25, z, .22, .76, .3, top, 0, 0, side * .09);
    f.box(x + side * .51, y + .81, z, .19, .19, .22, p.pale);
  }
  if (style === 'tailoring') {
    f.box(x, y + 1.54, z + .25, .27, .36, .035, p.pale);
    for (const side of [-1, 1]) f.box(x + side * .16, y + 1.47, z + .28, .13, .39, .045, pants, 0, 0, side * .28);
    f.box(x, y + 1.52, z + .28, .055, .34, .03, p.trim);
    if (variant % 2) f.box(x, y + .87, z, .77, .31, .48, top);
  } else if (style === 'workwear') {
    for (const side of [-1, 1]) {
      f.box(x + side * .19, y + 1.39, z + .25, .21, .2, .05, pants);
      f.box(x + side * .17, y + 1.7, z + .22, .17, .12, .09, p.trim, 0, 0, side * .24);
    }
    f.box(x, y + 1.23, z + .25, .04, .69, .04, p.trim);
    if (variant % 2) { f.box(x, y + 2.24, z, .49, .17, .46, pants); f.box(x, y + 2.16, z + .2, .5, .06, .33, pants); }
  } else {
    f.box(x, y + 1.3, z + .25, .73, .14, .045, p.trim);
    f.box(x, y + 1.74, z - .15, .58, .2, .28, pants);
    f.box(x, y + 1, z, .76, .08, .48, p.pale);
  }
}

function shopInterior(f: Fixtures, store: ClothingStore, p: Palette): void {
  const tailored = store.style === 'tailoring', street = store.style === 'streetwear';
  // The wide middle aisles connect the door, fitting space and customer side of the counter.
  f.box(0, .035, 0, 24.1, .1, 18.1, p.floor);
  if (tailored) {
    for (let x = -11; x <= 11; x += 1.1) {
      f.box(x, .093, 0, 1.06, .014, 17.7, x % 2 ? 0x9e876a : 0xa99274);
      for (const z of [-5.9, .1, 6.1]) f.box(x, .103, z + (Math.round(x) % 2) * .7, 1.06, .012, .035, p.timber);
    }
    f.box(3.25, .113, .2, 3.6, .024, 13.4, 0x56685e);
    for (const x of [1.55, 4.95]) f.box(x, .128, .2, .055, .012, 13.2, p.trim);
  } else if (street) {
    for (let x = -10; x <= 10; x += 2) for (let z = -7; z <= 7; z += 2)
      f.box(x, .093, z, 1.97, .014, 1.97, ((x + z + 19) / 2) % 2 ? 0x575360 : 0x6a6570);
    f.box(3.1, .108, 2.4, .16, .02, 11, p.trim);
  } else {
    for (let x = -11; x <= 11; x += 2) for (let z = -8; z <= 8; z += 2)
      f.box(x, .093, z, 1.97, .014, 1.97, (x + z) % 4 ? 0x878174 : 0x787568);
    f.box(0, .108, 6.5, 5.3, .02, 3.3, p.dark);
    for (const x of [-2.3, 2.3]) f.box(x, .123, 6.5, .065, .012, 3, p.trim);
  }
  // Clothing rail, shelf supports and garments are enclosed by shared collision footprints.
  for (const z of [-4.1, 4.4]) {
    f.box(-9.7, 1.12, z, .09, 2.12, .09, p.trim);
    f.box(-9.7, .14, z, 1.4, .12, .66, p.dark);
  }
  f.box(-9.7, 2.17, .15, .09, .09, 8.7, p.trim);
  for (let i = 0; i < (tailored ? 7 : 11); i++) hanging(f, -9.7, -3.6 + i * (tailored ? 1.19 : .77), p.stock[i % p.stock.length], p, store.style);
  f.box(10.62, 1.35, -.5, 1.15, 2.6, 7.2, p.dark);
  for (const z of [-3.25, -.8, 1.65]) for (const y of [.38, 1.12, 1.86]) {
    f.box(10.05, y, z, 1.1, .09, 2.2, p.timber);
    for (const dz of [-.65, .42]) folded(f, 10.04, y + .12, z + dz, p.stock[(Math.round(y * 4) + Math.round(z * 4) + 24) % p.stock.length], p.pale, 2);
  }
  // Low central display: stock and tickets remain readable from the overhead camera.
  for (const x of [-2.25, 1.45]) for (const z of [-.85, 1.25]) f.box(x, .46, z, .18, .82, .18, p.dark);
  f.box(-.4, .91, .2, 4.3, .16, 2.6, p.timber);
  for (let i = 0; i < 3; i++) folded(f, -1.65 + i * 1.2, 1.065, .05, p.stock[i + 1], p.pale, i === 1 ? 4 : 3);
  f.box(-.4, .57, .2, 3.95, .08, 2.3, p.dark);
  for (const x of [-1.5, .7]) { f.box(x, .7, .2, .96, .2, .74, p.pale); f.box(x, .815, .2, 1, .04, .78, p.trim); }
  f.box(-.4, 1.06, 1.38, 1.1, .25, .04, p.pale);
  // Window display stages are physical, low plinths; two very different silhouettes flank the door.
  for (const side of [-1, 1]) {
    f.box(side * 7.2, .19, 6.9, 5.4, .28, 2.1, p.dark);
    f.box(side * 7.2, .342, 6.9, 5.44, .025, 2.14, p.trim);
    mannequin(f, side * 7.2 - .7, 6.9, p, store.style, side < 0 ? 0 : 1);
    f.box(side * 7.2 + 1.42, .63, 6.9, .95, .56, .92, p.timber);
    folded(f, side * 7.2 + 1.42, .96, 6.9, p.stock[side < 0 ? 2 : 3], p.trim, 2);
  }
  // Fitting alcove, fabric curtains, mirror and a bench: open from the customer aisle.
  f.box(-4.35, 1.35, -6.45, .24, 2.7, 4.7, p.timber);
  f.box(-7.85, 2.72, -4.14, 6.9, .09, .11, p.trim);
  for (const [start, count] of [[-10.8, 7], [-5.43, 4]]) for (let i = 0; i < count; i++)
    f.box(start + i * .18, 1.52, -4.18 + (i % 2) * .055, .19, 2.26, .10, tailored ? 0x6d7a67 : street ? 0x765c81 : 0x9a8b6b);
  f.box(-7.5, .3, -7.5, 3.3, .5, .9, p.timber); f.box(-7.5, .57, -7.5, 3.36, .09, .95, p.dark);
  f.box(-7.4, 1.85, -8.68, 2.52, 3.1, .14, p.trim);
  f.box(-7.4, 1.85, -8.58, 2.25, 2.83, .045, 0xa9c0ba);
  f.box(-7.65, 1.9, -8.548, .15, 2.59, .015, 0xd9e0cc, 0, 0, -.18);
  f.box(-6.71, 1.72, -8.546, .3, 2.26, .015, 0x839f99, 0, 0, -.18);
  folded(f, -8.5, .69, -7.48, p.stock[2], p.pale, 2);
  // A timber till counter with a staffed service side and a paper receipt roll.
  f.box(5.7, .61, -4.8, 7, 1.12, 1.5, p.timber);
  f.box(5.7, 1.2, -4.8, 7.15, .10, 1.65, p.dark);
  for (const x of [2.5, 5.7, 8.9]) f.box(x, .64, -4.035, .065, .9, .045, p.trim);
  f.box(8, 1.45, -4.9, 1.01, .4, .79, p.dark);
  f.box(8, 1.66, -5.1, .84, .19, .38, 0x89988b);
  f.box(8, 1.75, -4.91, .7, .05, .17, 0x223d37);
  for (let i = 0; i < 5; i++) f.box(7.67 + i * .14, 1.64, -4.55, .08, .045, .09, p.pale);
  f.box(6.92, 1.275, -4.42, .72, .03, .52, p.pale);
  f.box(3.45, 1.28, -4.71, 1.35, .07, .81, p.stock[2]);
  f.box(3.45, 1.33, -4.71, .18, .04, .82, p.trim);
  for (let i = 0; i < 4; i++) {
    f.box(4.3 + i * 1.3, 1.7, -8.1, 1.1, .51, .64, p.pale);
    f.box(4.3 + i * 1.3, 1.98, -8.1, 1.16, .06, .69, p.trim);
    f.box(4.3 + i * 1.3, 1.73, -7.76, .26, .13, .025, p.dark);
  }
  f.box(6.2, 1.39, -8.1, 6.4, .12, .83, p.timber);
  if (store.style === 'workwear') {
    // A repaired machine and spools make the promise in the window tangible.
    f.box(-1.9, .82, -7.5, 3.2, .14, 1.8, p.timber);
    for (const x of [-3.1, -.7]) f.box(x, .43, -7.5, .13, .73, .13, p.dark);
    f.box(-1.8, 1, -7.5, 1.54, .14, .75, p.dark);
    f.box(-1.35, 1.3, -7.55, .4, .55, .52, p.dark);
    f.box(-1.83, 1.54, -7.55, 1.3, .21, .49, p.dark);
    f.box(-2.35, 1.35, -7.55, .16, .31, .18, p.trim);
    for (const [i, color] of p.stock.entries()) f.box(-2.7 + i * .28, 1.04, -8, .17, .28, .17, color);
  } else if (street) {
    f.box(-1.5, .71, -7.65, 3.6, 1.22, 1.5, p.dark);
    for (const x of [-2.72, -.28]) { f.box(x, 1.49, -7.65, .65, .4, .75, 0x31313b); f.box(x, 1.51, -7.23, .43, .26, .04, 0x8b7e99); }
    f.box(-1.5, 1.4, -7.65, 1.1, .18, .8, p.timber);
    f.box(-1.5, 1.51, -7.65, .62, .04, .62, p.dark); f.box(-1.5, 1.54, -7.65, .18, .025, .18, p.trim);
    for (let i = 0; i < 7; i++) f.box(-2.7 + i * .32, .8, -6.86, .22, .58, .12, p.stock[i % p.stock.length]);
  } else {
    f.box(-1.6, .85, -7.5, 3.5, .14, 1.7, p.timber);
    for (const x of [-3.05, -.15]) f.box(x, .46, -7.5, .14, .73, .14, p.trim);
    for (let i = 0; i < 5; i++) f.box(-2.8 + i * .55, .96, -7.4, .5, .05, .9, p.stock[i]);
    f.box(-1.2, 1.01, -7.48, .7, .025, .45, p.pale);
  }
}

function buildShop(store: ClothingStore, textures: THREE.Texture[]) {
  const p = palettes[store.style], group = new THREE.Group(); group.name = `clothing-store:${store.id}`;
  group.position.set(store.footprint.x, .025, store.footprint.z);
  const roof = new THREE.Group(), canopy = new THREE.Group(), glazing = new THREE.Group();
  roof.name = 'clothing-roof'; canopy.name = 'clothing-fascia'; glazing.name = 'clothing-display-glass'; group.add(roof, canopy, glazing);
  const f = new Fixtures(), hood = new Fixtures(), r = new Fixtures(), label = signage(store, textures);
  shopInterior(f, store, p);
  f.box(0, 2.6, -9, 24, 5.2, .5, p.wall);
  for (const side of [-1, 1]) {
    f.box(side * 11.78, 2.45, 0, .45, 4.9, 18, p.wall);
    f.box(side * 11.5, .25, 0, .09, .37, 17.5, p.dark);
    f.box(side * 11.5, 3.3, 0, .08, .11, 17.5, p.trim);
    f.box(side * 7.8, .35, 8.8, 8.1, .7, .35, p.dark);
    f.box(side * 7.8, 3.63, 8.8, 8.1, .32, .42, p.dark);
    for (const dx of [-4.0, 0, 4.0]) f.box(side * 7.8 + dx, 2, 8.85, .095, 3.2, .16, p.trim);
    for (const y of [.73, 3.42]) f.box(side * 7.8, y, 8.94, 8.05, .08, .1, p.trim);
    f.box(side * 3.61, 1.85, 8.82, .15, 3.7, .43, p.dark);
    f.box(side * 3.38, 1.12, 8.97, .045, .52, .05, p.trim);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(7.9, 2.62), new THREE.MeshStandardMaterial({ color: store.style === 'streetwear' ? 0x9c83ad : 0xb1c9bd,
      roughness: .22, metalness: .2, transparent: true, opacity: .18, side: THREE.DoubleSide, depthWrite: false }));
    glass.position.set(side * 7.8, 2.04, 8.92); glazing.add(glass);
    f.box(side * 12.9, .46, 10.7, 1.8, .85, 1.8, p.dark);
    f.box(side * 12.9, .91, 10.7, 1.85, .09, 1.85, p.trim);
    f.box(side * 12.9, .95, 10.7, 1.54, .045, 1.54, 0x4b493a);
    f.box(side * 12.9, 1.27, 10.7, 1.27, .62, 1.2, store.style === 'tailoring' ? 0x6b805d : 0x7b8b68);
    f.box(side * 12.9 + .15, 1.61, 10.62, .76, .3, .81, 0x8c9c72);
  }
  f.box(0, .08, 14.7, 29.6, .05, 11.2, store.style === 'tailoring' ? 0x969181 : 0x686c64);
  for (const z of [10.1, 13.5, 16.9, 20.2]) f.box(0, .112, z, 29.5, .014, .05, p.dark);
  f.box(0, .121, 11, 5.8, .025, 2.7, p.dark);
  label(group, [store.name.toUpperCase()], 'label', 0, .141, 11, 5.5, 1.85, -Math.PI / 2);
  // A small sandwich board stays to one side of the actual approach.
  f.box(-5.2, .78, 12.5, .9, 1.45, .16, p.dark, 0, 0, 0, -.12);
  f.box(-5.2, .75, 12.8, .8, 1.4, .09, p.timber, 0, 0, 0, .16);
  label(group, [store.style === 'tailoring' ? 'TAILORED' : store.style === 'streetwear' ? 'NEW DROP' : 'GOOD AGAIN', 'COME ON IN'],
    'label', -5.2, .87, 12.66, .86, .65, -.12);
  const openSign = label(group, ['OPEN', 'BROWSE INSIDE'], 'label', 5.3, 2.44, 9.01, 2.1, .73, -.1);
  const closedSign = label(group, ['BACK SOON', 'STREET MUST BE CLEAR'], 'label', 5.3, 2.44, 9.013, 2.1, .73, -.1);
  closedSign.visible = false;
  const strap = store.style === 'workwear' ? 'CLOTHES / REPAIRS / EVERYDAY' : store.style === 'streetwear' ? 'BLACKGLASS / AFTER DARK' : 'TAILORING & READY TO WEAR';
  label(canopy, [store.name.toUpperCase(), strap], 'brand', 0, 4.38, 9.17, 18.9, 1.3, -.16);
  label(group, [store.name.toUpperCase(), store.tagline.toUpperCase()], 'brand', 2, 3.68, -8.71, 16, 1.28, -.1);
  label(group, ['FITTING ROOM'], 'label', -7.8, 3.09, -4.13, 3.5, .52, -.12);
  label(group, [store.style === 'workwear' ? 'MADE TO GO AGAIN' : store.style === 'streetwear' ? 'AFTER THE LAST TRAIN' : 'THE EVERYDAY, CONSIDERED',
    store.style === 'workwear' ? 'REPAIRS TAKEN AT THE COUNTER' : store.style === 'streetwear' ? 'THE LIGHTS ARE STILL ON' : 'VALE & ROW / CROWN HILL'],
    'poster', 11.48, 2.64, 4.17, 2.3, 3, -.04, -Math.PI / 2);
  label(group, [store.style === 'workwear' ? 'REPAIR & REWEAR' : store.style === 'streetwear' ? 'LISTENING CORNER' : 'CLOTH & CUT'],
    'label', -1.55, 2.49, -8.68, 4.3, .68, -.12);
  hood.box(0, 4.43, 8.8, 24.5, 1.47, .66, p.dark);
  hood.box(0, 5.18, 8.83, 24.85, .12, .98, p.trim);
  if (store.style === 'workwear') {
    // Faded striped canvas, stitched edge and visible brackets distinguish the repaired shopfront.
    for (let i = 0; i < 16; i++) {
      hood.box(-11.63 + i * 1.55, 3.75, 9.75, 1.53, .12, 1.82, i % 2 ? p.pale : p.dark, 0, 0, 0, -.14);
      hood.box(-11.63 + i * 1.55, 3.52, 10.62, 1.53, .35, .10, i % 2 ? p.pale : p.dark);
    }
    for (const x of [-10.9, -5.5, 5.5, 10.9]) hood.box(x, 3.47, 9.65, .1, .1, 1.75, p.trim, 0, 0, 0, -.27);
    for (const side of [-1, 1]) for (const y of [.7, 1.45, 2.2, 2.95, 3.7, 4.45])
      f.box(side * 12.02, y, 0, .035, .055, 17.4, 0x6e594c);
    r.box(0, 5.12, -.2, 24.4, .24, 18.3, 0x5b6964);
    for (let x = -11.5; x <= 11.5; x += .8) r.box(x, 5.27, -.2, .065, .065, 18, 0x78837a);
    r.box(-7.2, 5.32, -4.7, 3.9, .11, 4.5, 0x716e59);
    r.box(8.7, 5.88, -5.9, 1.2, 1.4, 1.2, p.wall); r.box(8.7, 6.61, -5.9, 1.48, .12, 1.48, p.pale);
  } else if (store.style === 'streetwear') {
    hood.box(0, 3.7, 9.5, 24.9, .2, 1.75, p.dark);
    hood.box(0, 3.55, 10.38, 23.8, .075, .08, p.trim, p.light);
    for (const side of [-1, 1]) {
      hood.box(side * 11.5, 4.4, 9.29, .12, 1.6, .1, p.trim, p.light);
      for (let z = -7.8; z < 8; z += 1.3) f.box(side * 12.02, 2.48, z, .06, 4.26, .1, 0x34343d);
    }
    hood.box(11.2, 5.83, 9.2, 1.3, 3, .47, p.dark);
    label(canopy, ['S', '98'], 'brand', 11.2, 5.92, 9.46, 1.13, 2.48, -.09);
    r.box(0, 5.13, -.2, 24.45, .24, 18.3, 0x3a414c);
    for (const x of [-8, 8]) r.box(x, 5.38, -.2, .14, .27, 17.9, p.trim);
    r.box(4.9, 5.72, -3.4, 3.1, .95, 2.7, 0x72757d);
    for (let i = 0; i < 6; i++) r.box(4.9, 5.34 + i * .13, -2, 2.7, .055, .045, p.dark);
  } else {
    hood.box(0, 5.45, 8.7, 25.25, .42, 1.35, p.wall);
    hood.box(0, 5.69, 8.7, 25.65, .09, 1.6, p.pale);
    hood.box(0, 3.61, 9, 24.4, .2, .85, p.trim);
    for (const side of [-1, 1]) {
      f.box(side * 11.78, 2.6, 9.02, .7, 5.2, .78, p.wall);
      f.box(side * 11.78, .29, 9.05, .95, .52, 1.03, p.pale);
      f.box(side * 11.78, 4.92, 9.05, .94, .3, 1.05, p.pale);
      for (const y of [.8, 1.6, 2.4, 3.2, 4]) f.box(side * 12.02, y, 0, .035, .045, 17.5, 0x968d7a);
    }
    r.box(0, 5.13, -.2, 24, .24, 18, 0x61706b);
    for (const side of [-1, 1]) r.box(side * 11.8, 5.47, -.15, .5, .8, 18.2, p.wall);
    r.box(0, 5.47, -8.91, 24, .8, .5, p.wall);
    r.box(-2.8, 5.39, -2.7, 6.8, .34, 5.4, p.dark);
    r.box(-2.8, 5.61, -2.7, 6.35, .11, 4.96, 0x839e96);
    for (const x of [-5.88, -2.8, .28]) r.box(x, 5.7, -2.7, .09, .08, 5.05, p.trim);
    r.box(-2.8, 5.7, -2.7, 6.4, .08, .09, p.trim);
  }
  for (const x of [-7.5, 0, 7.5]) {
    f.box(x, 4.42, 2.4, 1.9, .15, .42, p.dark);
    f.box(x, 4.32, 2.4, 1.65, .045, .29, p.light, p.light);
  }
  for (let z = 20; z <= 43.8; z += 1.7) f.box(0, .083, z, 8.2, .025, 1.71, store.style === 'tailoring' ? 0x969181 : 0x686c64);
  f.finish(group, `${store.id}-fixtures`); hood.finish(canopy, `${store.id}-frontage`); r.finish(roof, `${store.id}-roof`);
  const clerk = createCharacterMesh(store.style === 'streetwear' ? 0x866b91 : store.style === 'tailoring' ? 0x3f5650 : 0x849078,
    'civilian', store.style === 'streetwear' ? 'headphones' : store.style === 'tailoring' ? 'suit' : 'apron');
  clerk.name = store.clerk; clerk.position.set(5.8, .12, -6.8); clerk.rotation.y = Math.PI; group.add(clerk);
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!, gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, `${css(p.light)}38`); gradient.addColorStop(.55, `${css(p.light)}19`); gradient.addColorStop(1, `${css(p.light)}00`);
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; textures.push(map);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(21, 22), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(0, .145, 2.8); group.add(pool);
  return { store, group, roof, canopy, glazing, clerk, openSign, closedSign };
}

/** Only nearby shops render. Roof and street-facing fascia clear independently for the normal camera. */
export function createClothingStores(scene: THREE.Scene) {
  const root = new THREE.Group(); root.name = 'clothing-retail'; scene.add(root);
  const textures: THREE.Texture[] = [], shops = CLOTHING_STORES.map(store => buildShop(store, textures));
  shops.forEach(shop => root.add(shop.group));
  return {
    update(state: GameState, focus: Vec2, title: boolean): void {
      root.visible = !title; if (title) return;
      for (const shop of shops) {
        shop.group.visible = Math.hypot(shop.store.position.x - focus.x, shop.store.position.z - focus.z) < 185;
        if (!shop.group.visible) continue;
        const player = state.player, f = shop.store.footprint;
        shop.roof.visible = Math.hypot(shop.store.position.x - player.x, shop.store.position.z - player.z) >= 34;
        const inside = Math.abs(player.x - f.x) < f.width / 2 + 1 && player.z > f.z - f.depth / 2 - 1 && player.z < f.z + f.depth / 2 + 2;
        shop.canopy.visible = !inside; shop.glazing.visible = !inside;
        shop.openSign.visible = state.wanted.phase === 'clear'; shop.closedSign.visible = !shop.openSign.visible;
        poseCharacter(shop.clerk, state.time * .38, .014);
      }
    },
    dispose(): void { disposeModel(root); textures.forEach(texture => texture.dispose()); },
  };
}
