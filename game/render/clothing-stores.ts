import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CLOTHING_STORES, type ClothingStore } from '../clothing-stores';
import { CLOTHING_OUTFITS, type ClothingOutfit } from '../clothing-catalog';
import type { GameState, Vec2 } from '../core/types';
import { clothierEmblems, garmentArt } from '../clothing-sign';
import { interfaceArt, signPlate } from '../ui-art';
import { createCharacterMesh, disposeModel, poseCharacter } from './models';
import { createHoldupAlarm, poseHoldupClerk } from './holdup-reactions';
import { noScriptVenue } from '../no-script';

interface Palette { wall: number; dark: number; timber: number; trim: number; floor: number; pale: number; light: number; stock: readonly number[] }
const palettes: Record<ClothingStore['style'], Palette> = {
  workwear: { wall: 0x8b7870, dark: 0x39363a, timber: 0x866951, trim: 0xab5466, floor: 0x797472,
    pale: 0xded9d3, light: 0xfff1e7, stock: [0x4d6572, 0x867957, 0xa97748, 0x596c5c, 0xaaa18b] },
  streetwear: { wall: 0x514e58, dark: 0x25232b, timber: 0x56525b, trim: 0xbe5772, floor: 0x59555e,
    pale: 0xe5dfe4, light: 0xf7e6ec, stock: [0x383d4a, 0xa36078, 0x637f93, 0xb694bf, 0xd6c9ae] },
  tailoring: { wall: 0xbab4af, dark: 0x373037, timber: 0x795d50, trim: 0xa49da5, floor: 0xa19b98,
    pale: 0xeae5e4, light: 0xfff7f5, stock: [0x414c58, 0x8e8677, 0x61544d, 0x758181, 0xb9aa8c] },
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
type SignKind = 'brand' | 'label' | 'women' | 'men';

function addPrint(texture: THREE.CanvasTexture, url: string, draw: (image: HTMLImageElement) => void): void {
  const image = new Image();
  const release = () => {
    image.onload = null;
    image.onerror = null;
    texture.removeEventListener('dispose', release);
  };
  image.onload = () => { draw(image); texture.needsUpdate = true; release(); };
  image.onerror = release;
  texture.addEventListener('dispose', release);
  image.src = url;
}

function makeLettering(store: ClothingStore, lines: readonly string[], kind: SignKind, aspect: number): THREE.CanvasTexture {
  // Match the sign's physical proportions so the maker's seal stays round on both fascia and blade.
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(1024 * Math.min(1, aspect));
  canvas.height = Math.round(1024 * Math.min(1, 1 / aspect));
  const ctx = canvas.getContext('2d')!, w = canvas.width, h = canvas.height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const tailor = store.style === 'tailoring', street = store.style === 'streetwear';
  const face = tailor ? 'Georgia, serif' : 'Arial, sans-serif';
  const ink = street ? '#19181e' : tailor ? '#2a282f' : '#312c31';
  const paper = '#f2f1f3', silver = '#d0ccd2', crimson = '#be435f';
  const edge = Math.max(2, Math.round(Math.min(w, h) * .025));

  ctx.fillStyle = ink; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = tailor ? silver : crimson;
  ctx.lineWidth = Math.max(1, edge * (tailor ? .23 : .45));
  if (store.style === 'workwear') ctx.setLineDash([edge * 1.6, edge * .8]);
  if (!street) ctx.strokeRect(edge, edge, w - edge * 2, h - edge * 2);
  else { ctx.fillStyle = crimson; ctx.fillRect(0, 0, edge, h); ctx.fillRect(w - edge, 0, edge, h); }
  ctx.setLineDash([]);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

  if (kind === 'women' || kind === 'men') {
    const featured = windowLook(store, kind === 'women' ? 'mara' : 'kian');
    ctx.font = `${tailor ? 400 : 800} ${h * .061}px ${face}`; ctx.fillStyle = paper;
    ctx.fillText(store.name.toUpperCase(), w / 2, h * .091, w * .88);
    const mountY = Math.round(h * .164), mountH = Math.round(h * .557);
    const size = Math.min(mountH, Math.floor(w * .86));
    ctx.fillStyle = '#fff'; ctx.fillRect(w * .055, mountY, w * .89, mountH);
    if (featured && featured.silhouette !== 'original') {
      addPrint(texture, garmentArt(featured.silhouette), image => {
        ctx.drawImage(image, (w - size) / 2, mountY + (mountH - size) / 2, size, size);
      });
    }
    lines.forEach((line, i) => {
      ctx.fillStyle = i ? silver : paper;
      ctx.font = `${i ? 600 : tailor ? 400 : 800} ${h * (i ? .031 : .056)}px ${i ? 'monospace' : face}`;
      ctx.fillText(line, w / 2, h * (i ? .89 : .815), w * .88);
    });
    return texture;
  }

  const brand = kind === 'brand', blade = brand && aspect < 1;
  const titleSize = blade ? w * .52 : h * (brand ? .52 : .43);
  ctx.font = `${tailor ? 400 : 900} ${titleSize}px ${face}`;
  const markSize = blade ? w * .74 : h * .72;
  const gutter = h * .19;
  const textLimit = brand && !blade ? w * .9 - markSize - gutter : w * .86;
  const titleWidth = Math.min(textLimit, ctx.measureText(lines[0]).width);
  const center = brand && !blade ? (w + markSize + gutter) / 2 : w / 2;
  ctx.fillStyle = paper;
  ctx.fillText(lines[0], center, h * (blade ? .4 : lines.length > 1 ? .41 : .5), textLimit);
  if (lines[1]) {
    ctx.fillStyle = silver;
    ctx.font = `600 ${blade ? w * .28 : h * .20}px ${tailor ? face : 'monospace'}`;
    ctx.fillText(lines[1], center, h * (blade ? .76 : .79), textLimit);
  }
  if (brand) {
    const plate = signPlate(clothierEmblems[store.id]);
    const left = blade ? (w - markSize) / 2 : center - titleWidth / 2 - gutter - markSize;
    const top = blade ? h * .4 - markSize / 2 : (h - markSize) / 2;
    addPrint(texture, interfaceArt(plate.file), image => {
      if (blade) { ctx.fillStyle = ink; ctx.fillRect(edge, top - edge, w - edge * 2, markSize + edge * 2); }
      const cellSize = image.naturalWidth / 4;
      ctx.drawImage(image, plate.cell % 4 * cellSize, Math.floor(plate.cell / 4) * cellSize, cellSize, cellSize, left, top, markSize, markSize);
    });
  }
  return texture;
}

function windowLook(store: ClothingStore, edit: 'mara' | 'kian'): ClothingOutfit | undefined {
  return CLOTHING_OUTFITS.find(outfit => outfit.storeId === store.id && outfit.edit === edit);
}

/** Text is cached by wording within this set; every texture belongs to its lifetime. */
function signage(store: ClothingStore, textures: THREE.Texture[]) {
  const cache = new Map<string, THREE.CanvasTexture>();
  return (group: THREE.Group, lines: readonly string[], kind: SignKind, x: number, y: number, z: number,
    width: number, height: number, pitch = 0, yaw = 0) => {
    const aspect = width / height;
    const key = `${kind}:${aspect}:${lines.join('\n')}`;
    let map = cache.get(key);
    if (!map) { map = makeLettering(store, lines, kind, aspect); cache.set(key, map); textures.push(map); }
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

function hanging(f: Fixtures, x: number, z: number, color: number, p: Palette, style: ClothingStore['style'], feminine = false): void {
  // Side-facing garments hang along a real rail. Their shoulders and hem distinguish the cuts.
  f.box(x, 2.04, z, .045, .17, .045, p.trim);
  f.box(x, 1.93, z, .8, .045, .045, p.trim);
  f.box(x, 1.38, z, .64, style === 'tailoring' ? 1.02 : .84, .18, color);
  for (const side of [-1, 1]) f.box(x + side * .39, 1.51, z, .18, .65, .21, color, 0, 0, side * .15);
  f.box(x, 1.83, z + .105, .2, .14, .06, p.pale);
  f.box(x, 1.39, z + .106, .035, .78, .025, p.trim);
  if (style === 'streetwear') f.box(x, 1.32, z + .108, .62, .12, .028, p.trim);
  else for (const side of [-1, 1]) f.box(x + side * .19, 1.25, z + .11, .18, .17, .03, p.dark);
  if (feminine && style !== 'streetwear') {
    f.box(x, .96, z, .71, .3, .2, color);
    f.box(x, .73, z, .82, .2, .22, color);
    f.box(x, 1.14, z + .12, .65, .045, .025, p.trim);
  }
}

function footwearDisplay(f: Fixtures, x: number, y: number, z: number, color: number, sole: number, boots = false): void {
  for (const side of [-1, 1]) {
    f.box(x + side * .22, y + .06, z, .31, .10, .65, sole);
    f.box(x + side * .22, y + .18, z - .035, .29, .18, .57, color);
    if (boots) f.box(x + side * .22, y + .33, z - .15, .27, .3, .28, color);
    for (let i = 0; i < 3; i++) f.box(x + side * .22, y + .28, z - .13 + i * .1, .15, .02, .035, sole);
  }
}

function displayBag(f: Fixtures, x: number, y: number, z: number, p: Palette, paper = false): void {
  const color = paper ? p.pale : p.dark;
  f.box(x, y + .27, z, .62, .52, .3, color);
  f.box(x, y + .49, z, .65, .07, .33, p.trim);
  for (const side of [-1, 1]) f.box(x + side * .17, y + .67, z, .045, .35, .05, p.trim);
  f.box(x, y + .84, z, .37, .045, .05, p.trim);
  f.box(x, y + .32, z + .16, .19, .13, .025, paper ? p.dark : p.trim);
}

function mannequin(f: Fixtures, x: number, z: number, p: Palette, style: ClothingStore['style'],
  feminine: boolean, outfit?: ClothingOutfit): void {
  const y = .36, top = outfit?.colors.top ?? p.stock[feminine ? 0 : 1];
  const pants = outfit?.colors.trousers ?? p.dark, trim = outfit?.colors.trim ?? p.trim;
  const shoes = outfit?.colors.shoes ?? p.dark, skirt = feminine && style !== 'streetwear';
  const shoulder = feminine ? .65 : .79, waist = feminine ? .55 : .72;
  f.box(x, y + .035, z, 1.28, .07, 1.15, p.trim);
  // Faceless ivory forms display both cuts without being mistaken for another customer.
  f.box(x, y + 2.02, z, feminine ? .4 : .44, .46, .4, p.pale);
  f.box(x, y + 1.72, z, .18, .18, .2, p.pale);
  f.box(x, y + 1.4, z, shoulder, .58, .43, top);
  f.box(x, y + 1.04, z, waist, .23, .41, top);
  for (const side of [-1, 1]) {
    f.box(x + side * .2, y + .52, z, feminine ? .25 : .29, .87, .31, skirt ? p.pale : pants);
    f.box(x + side * .2, y + .105, z + .1, .32, .19, .58, shoes);
    f.box(x + side * .2, y + .03, z + .1, .33, .05, .6, style === 'streetwear' ? p.pale : p.dark);
    f.box(x + side * (feminine ? .43 : .51), y + 1.29, z, .21, .73, .28,
      feminine && style === 'workwear' ? trim : top, 0, 0, side * .09);
    f.box(x + side * (feminine ? .46 : .54), y + .86, z, .18, .18, .21, p.pale);
  }
  if (skirt) {
    // Three authored hem widths retain an A-line at the normal overhead game camera.
    for (let panel = 0; panel < 3; panel++) {
      const h = y + .99 - panel * .18, width = .65 + panel * .12;
      f.box(x, h, z, width, .19, .47 + panel * .025, top);
      for (const side of [-1, 1]) f.box(x + side * (width / 2 - .1), h, z + .27, .025, .18, .015, trim);
    }
    f.box(x, y + 1.12, z, .64, .055, .46, trim);
    f.box(x + .09, y + 1.12, z + .245, .12, .075, .035, p.pale);
    if (style === 'workwear') {
      // Canal Day: oatmeal shirt beneath a rust pinafore, straps and a useful bib pocket.
      f.box(x, y + 1.58, z + .236, .5, .27, .025, trim);
      f.box(x, y + 1.35, z + .26, .44, .37, .035, top);
      for (const side of [-1, 1]) {
        f.box(x + side * .19, y + 1.57, z + .27, .075, .35, .04, top);
        f.box(x + side * .19, y + 1.45, z + .295, .04, .04, .025, p.pale);
        f.box(x + side * .21, y + .86, z + .29, .17, .17, .03, pants);
        f.box(x + side * .2, y + .25, z, .3, .33, .32, shoes);
      }
      f.box(x, y + 1.31, z + .29, .23, .17, .035, pants);
    } else {
      // Last Light: a crossed wrap front and diagonal skirt seam, with quiet gold hardware.
      f.box(x, y + 1.59, z + .23, .2, .25, .025, p.pale);
      f.box(x + .055, y + 1.43, z + .26, .055, .48, .04, trim, 0, 0, -.48);
      f.box(x + .04, y + .87, z + .29, .035, .48, .025, trim, 0, 0, .28);
      f.box(x + .37, y + 1.06, z, .13, .11, .15, trim);
    }
  } else if (style === 'streetwear') {
    if (feminine) {
      // Shortwave: cropped zip track jacket, high waistband, pale trainers and side stripes.
      f.box(x, y + 1.13, z, .67, .08, .45, trim);
      f.box(x, y + 1.44, z + .24, .66, .11, .035, trim);
      f.box(x, y + 1.4, z + .266, .035, .52, .02, p.pale);
      for (const side of [-1, 1]) f.box(x + side * .32, y + .52, z, .03, .82, .23, trim);
    } else {
      // Touchline: broad rugby band, contrast collar and a short button placket.
      f.box(x, y + 1.4, z, .81, .22, .46, trim);
      for (const side of [-1, 1]) f.box(x + side * .13, y + 1.69, z + .23, .2, .12, .06, trim, 0, 0, side * .23);
      f.box(x, y + 1.56, z + .26, .065, .24, .035, p.pale);
    }
  } else if (style === 'workwear') {
    // Union Check: an oversized checked overshirt with contrast pockets and cuffs.
    f.box(x, y + 1.04, z, .8, .2, .46, top);
    for (const dx of [-.3, -.1, .1, .3]) f.box(x + dx, y + 1.35, z + .242, .027, .76, .018, trim);
    for (const dy of [1.11, 1.32, 1.53]) f.box(x, y + dy, z + .255, .76, .025, .02, trim);
    for (const side of [-1, 1]) {
      f.box(x + side * .22, y + 1.45, z + .28, .22, .19, .035, pants);
      f.box(x + side * .15, y + 1.7, z + .23, .18, .12, .07, trim, 0, 0, side * .24);
      f.box(x + side * .2, y + .25, z, .3, .33, .32, shoes);
    }
    f.box(x, y + 1.35, z + .29, .035, .76, .02, p.pale);
  } else {
    // Off Record: a fine-gauge polo, three buttons, pressed trousers and dark loafers.
    for (const side of [-1, 1]) {
      f.box(x + side * .14, y + 1.69, z + .23, .19, .14, .07, pants, 0, 0, side * .25);
      f.box(x + side * .2, y + .52, z + .164, .025, .75, .015, trim);
    }
    f.box(x, y + 1.51, z + .23, .065, .3, .035, pants);
    for (const h of [1.42, 1.51, 1.6]) f.box(x, y + h, z + .255, .035, .035, .025, p.pale);
    f.box(x, y + .95, z, .75, .055, .46, pants);
  }
}

function shopInterior(f: Fixtures, store: ClothingStore, p: Palette): void {
  const tailored = store.style === 'tailoring', street = store.style === 'streetwear';
  const physicalStock = !!noScriptVenue(store.id);
  // The wide middle aisles connect the door, fitting space and customer side of the counter.
  f.box(0, .035, 0, 24.1, .1, 18.1, p.floor);
  if (tailored) {
    const grain = [0x9e876a, 0xa28b6e, 0xa99274, 0xa08a6d];
    for (let col = 0; col < 21; col++) {
      const x = -11 + col * 1.1;
      f.box(x, .093, 0, 1.06, .014, 17.7, grain[col % grain.length]);
      for (const z of [-5.9, .1, 6.1]) f.box(x, .103, z + (col % 3) * .7, 1.06, .012, .035, p.timber);
    }
    f.box(3.25, .113, .2, 3.6, .024, 13.4, 0x56685e);
    for (const x of [1.55, 4.95]) f.box(x, .128, .2, .055, .012, 13.2, p.trim);
  } else if (street) {
    for (let x = -10; x <= 10; x += 2) for (let z = -7; z <= 7; z += 2)
      f.box(x, .093, z, 1.97, .014, 1.97, ((x + z + 19) / 2) % 2 ? 0x575360 : 0x6a6570);
    f.box(3.1, .108, 2.4, .16, .02, 11, p.trim);
  } else {
    for (let col = 0; col < 12; col++) for (let row = 0; row < 9; row++)
      f.box(-11 + col * 2, .093, -8 + row * 2, 1.97, .014, 1.97, (col + row) % 2 ? 0x878174 : 0x787568);
    f.box(0, .108, 6.5, 5.3, .02, 3.3, p.dark);
    for (const x of [-2.3, 2.3]) f.box(x, .123, 6.5, .065, .012, 3, p.trim);
  }
  // Clothing rail, shelf supports and garments are enclosed by shared collision footprints.
  for (const z of [-4.1, 4.4]) {
    f.box(-9.7, 1.12, z, .09, 2.12, .09, p.trim);
    f.box(-9.7, .14, z, 1.4, .12, .66, p.dark);
  }
  f.box(-9.7, 2.17, .15, .09, .09, 8.7, p.trim);
  for (let i = 0; i < (tailored ? 7 : 11); i++) {
    const feminine = i < (tailored ? 3 : 5), outfit = windowLook(store, feminine ? 'mara' : 'kian');
    hanging(f, -9.7, -3.6 + i * (tailored ? 1.19 : .77), i % 2 ? p.stock[i % p.stock.length] : outfit?.colors.top ?? p.stock[0], p, store.style, feminine);
  }
  // Open joinery keeps the shoes, folds and bags in front of the backing.
  // The former full-depth block swallowed the rear half of every display.
  f.box(11.11, 1.35, -.6, .12, 2.6, 7.6, p.dark);
  f.box(10.3, .17, -.6, 1.72, .23, 7.6, p.dark);
  for (const z of [-4.36, -2.04, .42, 3.16])
    f.box(10.3, 1.46, z, 1.72, 2.39, .08, p.dark);
  for (const y of [.38, 1.12, 1.86]) {
    f.box(10.3, y, -.6, 1.72, .09, 7.6, p.timber);
    f.box(9.45, y + .045, -.6, .045, .10, 7.6, p.trim);
  }
  for (const z of [-3.25, -.8, 1.65]) for (const y of [.38, 1.12, 1.86]) {
    const surface = y + .045;
    // NO SCRIPT owns the removable case in this middle shelf bay. The shelf,
    // supports and all unrelated stock keep their existing authored geometry.
    if (physicalStock && z === 1.65 && y === 1.12) continue;
    if (y < .5) footwearDisplay(f, 10.04, surface - .01, z, p.dark, tailored ? p.trim : p.pale, store.style === 'workwear');
    else if (y > 1.5 && z > 0) displayBag(f, 10.04, surface - .01, z, p);
    else for (const dz of [-.65, .42]) folded(f, 10.04, surface + .0475, z + dz, p.stock[(Math.round(y * 4) + Math.round(z * 4) + 24) % p.stock.length], p.pale, 2);
  }
  // Low central display: stock and tickets remain readable from the overhead camera.
  for (const x of [-2.25, 1.45]) for (const z of [-.85, 1.25]) f.box(x, .46, z, .18, .82, .18, p.dark);
  f.box(-.4, .91, .2, 4.3, .16, 2.6, p.timber);
  if (!physicalStock) for (let i = 0; i < 3; i++) folded(f, -1.65 + i * 1.2, 1.065, .05, p.stock[i + 1], p.pale, i === 1 ? 4 : 3);
  f.box(-.4, .57, .2, 3.95, .08, 2.3, p.dark);
  for (const x of [-1.5, .7]) { f.box(x, .7, .2, .96, .2, .74, p.pale); f.box(x, .815, .2, 1, .04, .78, p.trim); }
  f.box(-.4, 1.06, 1.38, 1.1, .25, .04, p.pale);
  // Window display stages are physical, low plinths; two very different silhouettes flank the door.
  for (const side of [-1, 1]) {
    f.box(side * 7.2, .19, 6.9, 5.4, .28, 2.1, p.dark);
    f.box(side * 7.2, .342, 6.9, 5.44, .025, 2.14, p.trim);
    const outfit = windowLook(store, side < 0 ? 'mara' : 'kian');
    mannequin(f, side * 7.2 - .7, 6.9, p, store.style, side < 0, outfit);
    f.box(side * 7.2 + 1.42, .63, 6.9, .95, .56, .92, p.timber);
    if (side < 0) displayBag(f, side * 7.2 + 1.42, .93, 6.9, p);
    else footwearDisplay(f, side * 7.2 + 1.42, .93, 6.9, outfit?.colors.shoes ?? p.dark, p.pale, store.style === 'workwear');
    // Paper product tickets are tilted toward the street and echo the actual catalog.
    f.box(side * 7.2, .49, 7.73, 2.45, .035, .53, p.pale, 0, 0, 0, -.24);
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
  // Hooks, a handed-back garment and a numbered mat keep the alcove recognizably in use.
  f.box(-4.53, 2.03, -6.25, .12, .11, 1.95, p.trim);
  for (const z of [-6.9, -6.2, -5.5]) {
    f.box(-4.67, 1.98, z, .28, .045, .05, p.trim);
    f.box(-4.79, 2.03, z, .045, .12, .05, p.trim);
  }
  f.box(-4.65, 1.48, -6.85, .14, .83, .55, p.stock[3]);
  f.box(-7.4, .125, -5.8, 2.65, .035, 1.92, p.dark);
  for (const x of [-8.6, -6.2]) f.box(x, .148, -5.8, .035, .01, 1.65, p.trim);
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
  if (!physicalStock) {
    displayBag(f, 5.65, 1.26, -5.05, p, true);
    displayBag(f, 6.42, 1.26, -5.05, p, true);
  }
  for (let i = 0; i < 4; i++) {
    f.box(4.3 + i * 1.3, 1.7, -8.1, 1.1, .51, .64, p.pale);
    f.box(4.3 + i * 1.3, 1.98, -8.1, 1.16, .06, .69, p.trim);
    f.box(4.3 + i * 1.3, 1.73, -7.76, .26, .13, .025, p.dark);
  }
  f.box(6.2, 1.39, -8.1, 6.4, .12, .83, p.timber);
  if (store.style === 'workwear') {
    // A repaired machine and spools make the promise in the window tangible.
    f.box(-1.9, .82, -7.5, 3.2, .14, 1.8, p.timber);
    for (const x of [-3.1, -.7]) {
      for (const z of [-8.18, -6.82]) f.box(x, .43, z, .13, .73, .13, p.dark);
      f.box(x, .3, -7.5, .10, .10, 1.46, p.dark);
    }
    f.box(-1.8, 1, -7.5, 1.54, .14, .75, p.dark);
    f.box(-1.35, 1.3, -7.55, .4, .55, .52, p.dark);
    f.box(-1.83, 1.54, -7.55, 1.3, .21, .49, p.dark);
    f.box(-2.35, 1.35, -7.55, .16, .31, .18, p.trim);
    for (const [i, color] of p.stock.entries()) f.box(-2.7 + i * .28, 1.04, -8, .17, .28, .17, color);
    // A half-finished repair, a little drawer of patches and a chalked measuring edge.
    f.box(-2.7, .92, -7.23, .8, .025, .64, 0x587082);
    f.box(-2.64, .94, -7.19, .3, .015, .25, 0xa97953);
    for (const dx of [-.12, 0, .12]) f.box(-2.64 + dx, .951, -7.19, .018, .01, .23, p.pale);
    f.box(-.62, 1.01, -7.6, .55, .25, .6, p.pale);
    for (let i = 0; i < 4; i++) f.box(-.8 + i * .13, 1.16, -7.6, .11, .07, .47, p.stock[i]);
    for (let i = 0; i < 12; i++) f.box(-3.2 + i * .23, .9, -6.71, .015, .015, i % 3 ? .1 : .19, p.pale);
    f.box(-1.06, 1.33, -7.55, .055, .34, .055, p.trim);
  } else if (street) {
    f.box(-1.5, .71, -7.65, 3.6, 1.22, 1.5, p.dark);
    for (const x of [-2.72, -.28]) { f.box(x, 1.49, -7.65, .65, .4, .75, 0x31313b); f.box(x, 1.51, -7.23, .43, .26, .04, 0x8b7e99); }
    f.box(-1.5, 1.4, -7.65, 1.1, .18, .8, p.timber);
    f.box(-1.5, 1.51, -7.65, .62, .04, .62, p.dark); f.box(-1.5, 1.54, -7.65, .18, .025, .18, p.trim);
    for (let i = 0; i < 7; i++) f.box(-2.7 + i * .32, .8, -6.86, .22, .58, .12, p.stock[i % p.stock.length]);
    // Turntable arm, headphones and handwritten cassette labels locate STATIC in 1998.
    f.box(-1.18, 1.56, -7.75, .055, .035, .51, p.trim, 0, -.25);
    f.box(-1.22, 1.56, -7.48, .14, .06, .12, p.pale);
    for (const x of [-2.73, -2.24]) f.box(x, 1.4, -7.1, .17, .18, .19, p.trim);
    f.box(-2.49, 1.49, -7.1, .46, .055, .08, p.dark);
    for (let i = 0; i < 4; i++) {
      f.box(-.2 + i * .12, 1.38 + i * .04, -7.1, .55, .035, .36, p.stock[i]);
      f.box(-.2 + i * .12, 1.401 + i * .04, -7.1, .35, .01, .1, p.pale);
    }
  } else {
    f.box(-1.6, .85, -7.5, 3.5, .14, 1.7, p.timber);
    for (const x of [-3.05, -.15]) {
      for (const z of [-8.14, -6.86]) f.box(x, .46, z, .14, .73, .14, p.trim);
      f.box(x, .3, -7.5, .10, .10, 1.4, p.trim);
    }
    for (let i = 0; i < 5; i++) f.box(-2.8 + i * .55, .96, -7.4, .5, .05, .9, p.stock[i]);
    f.box(-1.2, 1.01, -7.48, .7, .025, .45, p.pale);
    // Open cloth book, brass shears, a pin cushion and the tailor's tape.
    f.box(-2.37, 1.035, -7.42, .47, .055, .77, p.pale, 0, 0, -.11);
    f.box(-1.89, 1.035, -7.42, .47, .055, .77, p.stock[0], 0, 0, .11);
    f.box(-.47, 1.015, -7.32, .07, .025, .64, p.trim, 0, -.32);
    f.box(-.38, 1.015, -7.32, .07, .025, .64, p.trim, 0, .32);
    f.box(-.7, 1.02, -8.01, .29, .13, .24, 0x795149);
    for (const dx of [-.07, .04, .11]) { f.box(-.7 + dx, 1.13, -8.01, .015, .18, .015, p.trim); f.box(-.7 + dx, 1.23, -8.01, .045, .035, .045, p.pale); }
    f.box(-1.27, 1.045, -7.94, .86, .025, .11, p.pale);
    f.box(-.84, .83, -8, .11, .43, .025, p.pale);
    for (let i = 0; i < 8; i++) f.box(-1.64 + i * .1, 1.06, -7.94, .012, .01, .08, p.dark);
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
  label(group, [store.style === 'tailoring' ? 'COME INSIDE' : store.style === 'streetwear' ? 'NEW DROP' : 'GOOD AGAIN', 'WOMEN / MEN'],
    'label', -5.2, .87, 12.66, .86, .65, -.12);
  const openSign = label(group, ['OPEN', 'BROWSE INSIDE'], 'label', 10.55, 2.24, 9.01, 1.9, .73, -.1);
  const closedSign = label(group, ['BACK SOON', 'STREET MUST BE CLEAR'], 'label', 10.55, 2.24, 9.013, 1.9, .73, -.1);
  closedSign.visible = false;
  const strap = store.style === 'workwear' ? 'WOMEN / MEN / REPAIR & REWEAR' : store.style === 'streetwear' ? 'WOMEN / MEN / BLACKGLASS 98' : 'WOMENSWEAR & MENSWEAR';
  label(canopy, [store.name.toUpperCase(), strap], 'brand', 0, 4.38, 9.17, 18.9, 1.3, -.16);
  label(group, [store.name.toUpperCase(), store.tagline.toUpperCase()], 'brand', 2, 3.68, -8.71, 16, 1.28, -.1);
  f.box(10.75, 3.7, -8.66, .38, .51, .18, p.dark);
  f.box(10.75, 3.7, -8.555, .29, .32, .045, p.trim);
  const alarm = createHoldupAlarm(group, 10.75, 3.7, -8.495);
  label(group, ['FITTING ROOM', 'TRY ON / CHANGE / WEAR'], 'label', -7.8, 3.09, -4.13, 5.3, .72, -.12);
  label(group, ['01', 'FITTING'], 'label', -7.4, .155, -5.8, 2.1, 1.18, -Math.PI / 2);
  label(group, ['BROWSE BOTH EDITS', 'WOMEN / MEN / EVERYDAY'], 'label', -11.45, 2.95, .25, 5.9, .7, -.06, Math.PI / 2);
  for (const side of [-1, 1]) {
    const feminine = side < 0, outfit = windowLook(store, feminine ? 'mara' : 'kian');
    const edit = feminine ? 'WOMENSWEAR' : 'MENSWEAR';
    label(group, [edit, feminine ? 'THE MARA EDIT' : 'THE KIAN EDIT'], 'label', side * 7.2, 3.02, 9.015, 5.15, .65, -.16);
    label(group, [outfit?.name.toUpperCase() ?? edit, outfit ? `${edit} / $${outfit.price}` : 'TRY IT ON INSIDE'],
      'label', side * 7.2, .52, 7.73, 2.36, .49, -Math.PI / 2 - .24);
    label(group, [outfit?.name.toUpperCase() ?? edit, edit + ' / AUTUMN 98'], feminine ? 'women' : 'men',
      side * 11.48, 2.55, 4.15, 2.3, 3, -.04, side < 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  label(group, [store.style === 'workwear' ? 'REPAIR & REWEAR' : store.style === 'streetwear' ? 'LISTENING CORNER' : 'CLOTH & CUT'],
    'label', -1.55, 2.49, -8.68, 4.3, .68, -.12);
  label(group, [store.clerk.toUpperCase(), store.style === 'workwear' ? 'REPAIRS AT THE COUNTER' : store.style === 'streetwear' ? 'ASK WHAT IS PLAYING' : 'A PERSONAL FIT'],
    'label', 5.7, 1.03, -3.969, 3.25, .47, -.12);
  label(group, [store.style === 'workwear' ? 'PATCHED / PRESSED / READY' : store.style === 'streetwear' ? 'A SIDE / B SIDE' : 'CLOTH NOTES / AUTUMN 98'],
    'label', -.4, 1.09, 1.413, 1.05, .23, -.12);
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
  return { store, group, roof, canopy, glazing, clerk, alarm, openSign, closedSign };
}

/** Only nearby shops render. Roof and street-facing fascia clear independently for the normal camera. */
export function createClothingStores(scene: THREE.Scene) {
  const root = new THREE.Group(); root.name = 'clothing-retail'; scene.add(root);
  const textures: THREE.Texture[] = [], shops = CLOTHING_STORES.map(store => buildShop(store, textures));
  shops.forEach(shop => root.add(shop.group));
  return {
    update(state: GameState, focus: Vec2, title: boolean, reducedMotion = false, reducedFlashes = false): void {
      root.visible = !title; if (title) return;
      for (const shop of shops) {
        shop.group.visible = Math.hypot(shop.store.position.x - focus.x, shop.store.position.z - focus.z) < 185;
        if (!shop.group.visible) continue;
        const player = state.player, f = shop.store.footprint;
        shop.roof.visible = Math.hypot(shop.store.position.x - player.x, shop.store.position.z - player.z) >= 34;
        const inside = Math.abs(player.x - f.x) < f.width / 2 + 1 && player.z > f.z - f.depth / 2 - 1 && player.z < f.z + f.depth / 2 + 2;
        shop.canopy.visible = !inside; shop.glazing.visible = !inside;
        const incident = state.noScript?.active?.venueId === shop.store.id ? state.noScript.active : null;
        const record = state.noScript?.records[shop.store.id];
        shop.openSign.visible = state.wanted.phase === 'clear' && !incident && (record?.cooldownUntil ?? 0) <= state.time;
        shop.closedSign.visible = !shop.openSign.visible;
        const staffId = `incident-no-script-${shop.store.id}-staff`;
        shop.clerk.visible = !state.peds.some(actor => actor.id === staffId)
          && !(record && record.cooldownUntil > state.time && record.actors.some(actor => actor.id === staffId && actor.health <= 0));
        if (shop.clerk.visible) poseCharacter(shop.clerk, reducedMotion ? 0 : state.time * .38, reducedMotion ? 0 : .014);
        const targetId = `clothing:${shop.store.id}`;
        const attempt = state.holdups.active?.targetId === targetId ? state.holdups.active : null;
        const report = state.holdups.pending?.targetId === targetId;
        if (attempt || report) poseHoldupClerk(shop.clerk, reducedMotion ? 0 : state.time, attempt?.elapsed ?? 1);
        shop.alarm.update(state.time, report || !!attempt?.reported || incident?.report === 'reported', reducedFlashes || reducedMotion);
      }
    },
    dispose(): void { disposeModel(root); textures.forEach(texture => texture.dispose()); },
  };
}
