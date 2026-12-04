import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { countyOpen } from '../bellwether';
import type { GameState, Vec2 } from '../core/types';
import { railwayAt } from '../rail-network';
import { WEAPON_STORES, type WeaponStore } from '../weapon-stores';
import { createCharacterMesh, disposeModel, poseCharacter } from './models';
import { createHoldupAlarm, poseHoldupClerk } from './holdup-reactions';

const C = { iron: 0x293237, dark: 0x182326, steel: 0x84938e, brass: 0xc8a566, ivory: 0xddd6bd,
  wood: 0x80563b, glass: 0x517673, tile: 0x59615b, lamp: 0xffdba4, red: 0x9e5140 };

/** A pair of vertex-colored batches per branch keeps the dense showroom detail inexpensive. */
class Fixtures {
  private pieces: THREE.BufferGeometry[][] = [[], []];
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, glow = false, yaw = 0): void {
    const geometry = new THREE.BoxGeometry(w, h, d);
    geometry.rotateY(yaw); geometry.translate(x, y, z);
    const tint = new THREE.Color(color), colors = new Float32Array(geometry.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) { colors[i] = tint.r; colors[i + 1] = tint.g; colors[i + 2] = tint.b; }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3)); this.pieces[Number(glow)].push(geometry);
  }
  finish(group: THREE.Group): void {
    this.pieces.forEach((pieces, index) => {
      if (!pieces.length) return;
      const geometry = mergeGeometries(pieces, false); pieces.forEach(piece => piece.dispose());
      if (!geometry) return;
      const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: index ? .55 : .82,
        metalness: .08, emissive: index ? C.lamp : 0, emissiveIntensity: index ? .75 : 0 });
      const mesh = new THREE.Mesh(geometry, material); mesh.name = index ? 'shop-lit-fixtures' : 'shop-furniture';
      mesh.castShadow = !index; mesh.receiveShadow = true; group.add(mesh);
    });
    this.pieces = [[], []];
  }
}

const signCaches = new WeakMap<THREE.Texture[], Map<string, THREE.Texture>>();
function label(group: THREE.Group, textures: THREE.Texture[], lines: readonly string[], x: number, y: number, z: number,
  width: number, height: number, tilt = 0, light = false): THREE.Mesh {
  let cache = signCaches.get(textures);
  if (!cache) { cache = new Map(); signCaches.set(textures, cache); }
  const key = lines.join('\n');
  let texture = cache.get(key);
  if (!texture) {
    const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 320;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#1b292b'; ctx.fillRect(0, 0, 1024, 320);
    ctx.strokeStyle = '#bca06b'; ctx.lineWidth = 7; ctx.strokeRect(10, 10, 1004, 300);
    ctx.strokeStyle = '#4e554b'; ctx.lineWidth = 2; ctx.strokeRect(23, 23, 978, 274);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach((line, index) => {
      ctx.fillStyle = index ? '#c8bd9b' : '#f1e3bb';
      ctx.font = `${index ? 600 : 900} ${index ? 44 : lines.length === 1 ? 110 : 90}px "Arial Narrow", sans-serif`;
      ctx.fillText(line, 512, lines.length === 1 ? 164 : index ? 236 : 124, 938);
    });
    texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4; textures.push(texture); cache.set(key, texture);
  }
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: !light }));
  plane.position.set(x, y, z); plane.rotation.x = tilt; group.add(plane); return plane;
}

/** Readable display silhouettes built at retail scale, without actor-weapon rendering overhead. */
function displayGun(f: Fixtures, x: number, y: number, z: number, long: boolean, color = C.wood): void {
  if (long) {
    f.box(x - .62, y, z, .69, .22, .19, color);
    f.box(x - .1, y + .045, z, .5, .18, .17, C.iron);
    f.box(x + .62, y + .04, z, .95, .08, .09, C.steel);
    f.box(x + .36, y - .04, z, .5, .16, .17, color);
    f.box(x - .08, y - .22, z, .15, .32, .12, C.iron);
    f.box(x + .1, y + .2, z, .34, .08, .08, C.dark);
  } else {
    f.box(x, y + .07, z, .58, .16, .13, C.steel);
    f.box(x - .13, y - .15, z, .2, .34, .12, color);
    f.box(x + .27, y + .07, z, .12, .08, .1, C.dark);
    f.box(x + .01, y - .08, z, .16, .06, .13, C.iron);
  }
}

function counterDisplayGun(f: Fixtures, x: number, z: number, long: boolean, color: number): void {
  // Raise the full silhouette above the glass instead of burying the grip in
  // the countertop. Small cradles explain why the display stays upright.
  displayGun(f, x, 1.76, z, long, color);
  if (long) {
    for (const dx of [-.62, .36]) {
      f.box(x + dx, 1.365, z, .38, .04, .35, C.iron);
      f.box(x + dx, 1.515, z, .06, .27, .19, C.steel);
    }
  } else f.box(x - .13, 1.395, z, .4, .09, .38, C.iron);
}

function glassCase(f: Fixtures, x: number, z: number, width: number): void {
  f.box(x, .4, z, width, .7, 1.75, C.wood);
  f.box(x, .82, z + .86, width, .1, .08, C.brass);
  f.box(x, 1.06, z + .86, width - .15, .41, .04, C.glass);
  f.box(x, 1.3, z, width + .1, .06, 1.85, C.steel);
  f.box(x, 1.335, z, width - .12, .02, 1.58, 0x78928a);
  for (let part = -width / 2 + .15; part < width / 2; part += 2.15) {
    f.box(x + part, 1.04, z + .88, .06, .52, .06, C.brass);
    f.box(x + part + .8, 1.35, z + .56, .36, .018, .18, C.ivory);
  }
}

function buildShop(store: WeaponStore, textures: THREE.Texture[]) {
  const group = new THREE.Group(); group.name = `brass-and-iron:${store.id}`;
  group.position.set(store.footprint.x, .025, store.footprint.z);
  const f = new Fixtures(), accent = store.color;
  const brick = store.style === 'dock' ? 0x735649 : store.style === 'rural' ? 0x787e63 : store.id === 'crown-hill' ? 0xaaa18a : 0x82796b;
  const roof = new THREE.Group(); roof.name = 'store-roof'; group.add(roof);
  const canopy = new THREE.Group(); canopy.name = 'store-entrance-canopy'; group.add(canopy);
  // Main structural shell agrees with weaponStoreObstacles. The middle remains walkable.
  f.box(0, .035, 0, 24.15, .12, 18.2, C.tile);
  f.box(0, .095, 14.4, 29.7, .04, 10.6, store.county ? 0x89857a : 0x585d58);
  f.box(0, .12, 8.95, 8, .04, .34, C.brass);
  // Tile indices, rather than the odd/even world coordinates, determine the pattern.
  for (let col = 0; col < 11; col++) for (let row = 0; row < 8; row++)
    f.box(-10 + col * 2, .104, -7 + row * 2, 1.96, .015, 1.96, (col + row) % 2 ? 0x5c625a : 0x6c7064);
  f.box(0, 2.55, -9, 24, 5.1, .55, brick);
  f.box(-11.78, 2.45, 0, .45, 4.9, 18, brick); f.box(11.78, 2.45, 0, .45, 4.9, 18, brick);
  f.box(0, .32, -8.68, 23.3, .43, .12, C.iron);
  // Regional cladding keeps the franchise recognizable without flattening its neighborhoods.
  for (const side of [-1, 1]) {
    if (store.style === 'rural') {
      for (let y = .75; y < 4.7; y += .38) f.box(side * 12.025, y, -.2, .06, .075, 17.1, 0x5b624c);
    } else if (store.style === 'dock') {
      for (let z = -8.3; z < 8.3; z += .65) f.box(side * 12.025, 2.4, z, .06, 3.5, .09, 0x645447);
    } else {
      for (const y of [.7, 1.6, 3.1, 4.55]) f.box(side * 12.025, y, -.2, .065, .07, 17.1, 0x68675d);
    }
  }
  for (const side of [-1, 1]) {
    f.box(side * 11.51, .32, 0, .12, .43, 17.5, C.iron);
    f.box(side * 11.5, 4.35, -.4, .12, .13, 16.6, C.brass);
    f.box(side * 11.76, 5.0, 0, .66, .26, 18.5, C.iron);
    f.box(side * 8, .51, 8.8, 7.5, 1.02, .4, brick);
    f.box(side * 8, 2.23, 8.8, 7.5, 2.42, .16, 0x334c4d);
    f.box(side * 8, 2.2, 8.68, 6.94, 2.14, .05, 0x66827c);
    for (const dx of [-3.57, 0, 3.57]) f.box(side * 8 + dx, 2.3, 8.96, .08, 2.72, .09, C.iron);
    f.box(side * 8, 1.12, 8.98, 7.6, .11, .12, C.brass);
    f.box(side * 8, 3.65, 8.8, 7.6, .4, .5, C.iron);
    f.box(side * 4.1, 2.2, 8.8, .14, 4.4, .5, C.brass);
    f.box(side * 10.65, 1.1, 5.3, .8, 2.1, 1.2, C.dark);
    f.box(side * 10.65, 2.22, 5.3, 1, .16, 1.4, C.steel);
    for (const y of [.5, .95, 1.4, 1.85]) f.box(side * 10.2, y, 5.3, .07, .045, 1.1, C.brass);
  }
  // The road-facing fascia cuts away independently when entering: a hidden
  // roof alone still leaves this high strip across the normal camera's ray.
  const hood = new Fixtures();
  hood.box(0, 4.53, 8.8, 24.5, 1.1, .7, C.iron);
  hood.box(0, 5.14, 8.9, 24.8, .16, 1.05, accent);
  hood.box(0, 4.06, 8.82, 24.3, .13, .9, C.brass);
  hood.box(0, 3.94, 9.16, 21.7, .085, .15, C.lamp, true);
  label(canopy, textures, ['BRASS & IRON', 'ARMS  /  AMMUNITION  /  FIELD GEAR'], 0, 4.56, 9.18, 17.4, .92, -.22, true);
  hood.finish(canopy);
  label(group, textures, [store.name.toUpperCase()], 0, .129, 11.3, 6.8, 1.4, -Math.PI / 2);
  const openSign = label(group, textures, ['OPEN', 'ASK AT THE COUNTER'], -8, 2.2, 9.02, 4.1, 1.2, -.16, true);
  const closedSign = label(group, textures, ['COUNTER CLOSED', 'POLICE IN THE AREA'], -8, 2.2, 9.02, 4.1, 1.2, -.16);
  closedSign.visible = false;
  label(group, textures, ['AMMO & GEAR', 'SAME PRICES · EVERY BRANCH'], 8, 2.2, 9.02, 5.6, 1.35, -.16);
  // Pegboard, generous silhouette spacing and individual brass price tickets.
  f.box(-1.1, 2.5, -8.63, 17.8, 3.2, .12, 0x625b48);
  for (let x = -9; x < 8; x += .5) for (let y = 1.15; y < 3.9; y += .45) f.box(x, y, -8.55, .035, .035, .025, C.iron);
  for (let i = 0; i < 6; i++) {
    const x = -7.6 + i * 2.7;
    displayGun(f, x, 2.82, -8.34, true, i % 2 ? C.wood : C.iron);
    displayGun(f, x, 1.72, -8.34, false, i % 2 ? C.iron : C.wood);
    f.box(x, 1.18, -8.42, .65, .21, .04, C.ivory);
  }
  label(group, textures, ['THE RIGHT TOOL', 'RELIABLE STOCK. LOCAL KNOWLEDGE.'], -.8, 4.5, -8.65, 11, .76, -.16);
  f.box(10.5, 3.9, -8.64, .38, .51, .18, C.iron);
  f.box(10.5, 3.9, -8.535, .29, .32, .045, C.steel);
  const alarm = createHoldupAlarm(group, 10.5, 3.9, -8.475);
  glassCase(f, -.4, -3.5, 13.6);
  for (const x of [-5.4, -2.8, 0, 2.8]) counterDisplayGun(f, x, -3.38, x < -1, x > 0 ? C.iron : C.wood);
  f.box(5.5, 1.53, -3.7, 1.08, .37, .83, C.iron);
  f.box(5.5, 1.8, -3.88, .9, .2, .49, C.steel);
  f.box(5.5, 1.89, -3.63, .72, .035, .25, C.dark);
  for (let i = 0; i < 5; i++) f.box(5.22 + i * .13, 1.8, -3.45, .08, .04, .1, C.ivory);
  f.box(4.3, 1.36, -3.2, .61, .03, .46, C.ivory);
  for (const side of [-1, 1]) {
    for (const z of [-5.7, -2.6, .5, 3.6]) {
      // The backing belongs along the side wall; a transverse slab through the
      // middle of the bay used to intersect the cartons and leave shelves unsupported.
      f.box(side * 11.02, 1.4, z, .08, 2.8, 3.05, C.iron);
      for (const end of [-1, 1]) for (const edge of [-1, 1])
        f.box(side * 10.5 + edge * .51, 1.4, z + end * 1.46, .08, 2.8, .08, C.steel);
      for (const y of [.2, 1, 1.8, 2.6]) {
        f.box(side * 10.5, y, z + .01, 1.15, .09, 3.05, C.wood);
        for (let n = 0; n < 4; n++) {
          const color = [0x8e8457, 0x526c63, 0xa0774e, 0x77797a][(n + Math.round(y * 5)) % 4];
          f.box(side * 10.5, y + .26, z - 1.06 + n * .66, .72, .43, .52, color);
          f.box(side * 10.13, y + .26, z - 1.06 + n * .66, .025, .16, .27, C.ivory);
        }
        f.box(side * 9.94, y + .045, z + .01, .045, .10, 3.0, C.brass);
      }
    }
  }
  f.box(8.45, 1.3, -7.8, 2.6, 2.6, 1.7, C.iron);
  f.box(8.45, 1.35, -6.94, 2.29, 2.21, .07, 0x56635e);
  f.box(9.09, 1.4, -6.87, .08, .63, .1, C.brass);
  f.box(8.06, 1.55, -6.87, .42, .42, .08, C.dark);
  f.box(-7.9, 1.9, 3.65, .78, 1.02, .28, 0x697560);
  f.box(-7.9, 2.47, 3.65, .35, .2, .24, 0x697560);
  for (const x of [-8.19, -7.61]) f.box(x, 1.89, 3.84, .24, .39, .1, C.iron);
  f.box(-7.9, .66, 3.65, .08, 1.2, .08, C.steel); f.box(-7.9, .12, 3.65, 1.05, .13, .7, C.iron);
  f.box(7.9, .6, 4.9, .43, .91, .43, C.red); f.box(7.9, 1.1, 4.9, .19, .18, .22, C.iron);
  f.box(8.17, .97, 4.9, .06, .53, .07, C.dark);
  for (const x of [-7, 0, 7]) {
    f.box(x, 4.5, -1.7, 2.8, .12, .37, C.iron);
    f.box(x, 4.42, -1.7, 2.56, .06, .26, C.lamp, true);
  }
  // Roadside totem is real street furniture, readable even while the roof is closed.
  f.box(13.8, 3.2, 11.3, .45, 6.4, .45, C.iron);
  f.box(13.8, 5.25, 11.3, 3.25, 2.25, .32, C.iron);
  label(group, textures, ['B & I', 'ARMS · AMMO'], 13.8, 5.3, 11.48, 3.04, 1.93, -.22, true);
  f.box(13.8, 6.48, 11.3, 3.52, .14, .55, accent);
  for (const x of [-4.4, 4.4]) { f.box(x, .48, 12, .35, .95, .35, C.iron); f.box(x, .76, 12, .37, .16, .37, C.brass); }
  for (const side of [-1, 1]) {
    const x = side * 9;
    for (const edge of [-2.25, 2.25]) f.box(x + edge, .126, 15.7, .11, .018, 6.3, 0xbbb59c);
    f.box(x, .126, 12.5, 4.6, .018, .12, 0xbbb59c);
    f.box(x, .25, 12.9, 3.6, .24, .35, C.steel);
  }
  f.finish(group);
  const r = new Fixtures();
  r.box(0, 5.0, -.25, 23.65, .28, 17.5, 0x485455);
  for (let x = -11; x <= 11; x += 1.1) r.box(x, 5.17, -.25, .06, .05, 17.2, 0x65716d);
  r.box(-6.7, 5.64, -4.7, 3.1, 1, 2.6, 0x7f8980);
  for (let i = 0; i < 5; i++) r.box(-6.7, 5.34 + i * .14, -3.38, 2.6, .055, .025, C.iron);
  r.box(7.5, 5.52, -5.6, 2.2, .7, 2.2, 0x606c68);
  r.box(7.5, 5.91, -5.6, 2.45, .12, 2.45, C.steel); r.finish(roof);
  const clerk = createCharacterMesh(store.style === 'rural' ? 0x8d7956 : accent, 'civilian', 'overalls');
  clerk.name = store.clerk; clerk.position.set(1.7, .12, -5.8); clerk.rotation.y = Math.PI; group.add(clerk);
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!, gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,211,145,.3)'); gradient.addColorStop(.5, 'rgba(239,174,86,.12)'); gradient.addColorStop(1, 'rgba(239,174,86,0)');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128);
  const glowTexture = new THREE.CanvasTexture(canvas); glowTexture.colorSpace = THREE.SRGBColorSpace; textures.push(glowTexture);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(20, 22), new THREE.MeshBasicMaterial({ map: glowTexture, transparent: true, depthWrite: false, toneMapped: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.set(0, .143, 3.1); group.add(glow);
  const apron = new Fixtures();
  for (let segment = 1; segment < store.approachPath.length; segment++) {
    const from = store.approachPath[segment - 1], to = store.approachPath[segment];
    const dx = to.x - from.x, dz = to.z - from.z, length = Math.hypot(dx, dz), sections = Math.ceil(length / 1.5);
    for (let i = 0; i < sections; i++) {
      const t = (i + .5) / sections, x = from.x + dx * t, z = from.z + dz * t;
      // Leave the Switchyard siding's existing ballast and rails exposed through this foot crossing.
      if (!store.county && railwayAt(x, z, 1.2)) continue;
      apron.box(x - store.footprint.x, .087, z - store.footprint.z, 8.5, .025, length / sections + .02,
        store.county ? 0x89857a : 0x656b62, false, Math.atan2(dx, dz));
    }
  }
  apron.finish(group);
  return { store, group, roof, canopy, clerk, alarm, openSign, closedSign };
}

/** Branches share permanent map addresses. Only nearby showrooms render and animate. */
export function createWeaponStores(scene: THREE.Scene) {
  const root = new THREE.Group(); root.name = 'brass-and-iron'; scene.add(root);
  const textures: THREE.Texture[] = [], branches = WEAPON_STORES.map(store => buildShop(store, textures));
  branches.forEach(branch => root.add(branch.group));
  return {
    update(state: GameState, focus: Vec2, title: boolean, reducedMotion = false, reducedFlashes = false): void {
      root.visible = !title; if (title) return;
      const ruralOpen = countyOpen(state);
      for (const branch of branches) {
        const distance = Math.hypot(branch.store.position.x - focus.x, branch.store.position.z - focus.z);
        branch.group.visible = distance < 185 && (!branch.store.county || ruralOpen);
        if (!branch.group.visible) continue;
        branch.roof.visible = Math.hypot(branch.store.position.x - state.player.x, branch.store.position.z - state.player.z) >= 34;
        const f = branch.store.footprint, player = state.player;
        branch.canopy.visible = !(Math.abs(player.x - f.x) < f.width / 2 + 1
          && player.z > f.z - f.depth / 2 - 1 && player.z < f.z + f.depth / 2 + 1);
        branch.openSign.visible = state.wanted.phase === 'clear'; branch.closedSign.visible = !branch.openSign.visible;
        poseCharacter(branch.clerk, state.time * .45, .018);
        const targetId = `weapon:${branch.store.id}`;
        const attempt = state.holdups.active?.targetId === targetId ? state.holdups.active : null;
        const report = state.holdups.pending?.targetId === targetId;
        if (attempt || report) poseHoldupClerk(branch.clerk, reducedMotion ? 0 : state.time, attempt?.elapsed ?? 1);
        branch.alarm.update(state.time, report || !!attempt?.reported, reducedFlashes || reducedMotion);
      }
    },
    dispose(): void { disposeModel(root); textures.forEach(texture => texture.dispose()); },
  };
}
