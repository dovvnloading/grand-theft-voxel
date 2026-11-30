import * as THREE from 'three';
import { WORLD, type Collider } from '../world';
import { CAMPAIGN_LOCATIONS } from '../campaign-content';

export interface CityView {
  update(dt: number, time: number, reducedMotion: boolean, yardProtected?: boolean): void;
  dispose(): void;
}

type BoxSpec = [number, number, number, number, number, number, number?];

/** One instanced batch per shared material; detail never creates a voxel-per-object scene. */
class CityBatch {
  readonly geometry = new THREE.BoxGeometry(1, 1, 1);
  readonly batches = new Map<string, { material: THREE.MeshStandardMaterial; boxes: BoxSpec[] }>();
  box(color: number, x: number, y: number, z: number, w: number, h: number, d: number, emissive = 0, rotation = 0): void {
    const key = `${color}:${emissive}`;
    let batch = this.batches.get(key);
    if (!batch) {
      batch = { material: new THREE.MeshStandardMaterial({ color, roughness: emissive ? 0.5 : 0.82, metalness: 0.05, emissive: color, emissiveIntensity: emissive }), boxes: [] };
      this.batches.set(key, batch);
    }
    batch.boxes.push([x, y, z, w, h, d, rotation]);
  }
  build(parent: THREE.Group): void {
    const matrix = new THREE.Matrix4(); const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion(); const scale = new THREE.Vector3(); const axis = new THREE.Vector3(0, 1, 0);
    for (const batch of this.batches.values()) {
      const mesh = new THREE.InstancedMesh(this.geometry, batch.material, batch.boxes.length);
      batch.boxes.forEach((b, i) => {
        position.set(b[0], b[1], b[2]); scale.set(b[3], b[4], b[5]); rotation.setFromAxisAngle(axis, b[6] ?? 0);
        matrix.compose(position, rotation, scale); mesh.setMatrixAt(i, matrix);
      });
      mesh.castShadow = batch.material.emissiveIntensity === 0; mesh.receiveShadow = true;
      mesh.computeBoundingSphere(); parent.add(mesh);
    }
  }
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function tint(hex: number, factor: number): number {
  return new THREE.Color(hex).multiplyScalar(factor).getHex();
}

function signTexture(text: string, color: string, background: string, subtitle = ''): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = background; ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.strokeRect(14, 14, 996, 228);
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '700 88px "Arial Narrow", "Helvetica Neue", sans-serif';
  const factor = Math.min(1, 940 / ctx.measureText(text).width);
  ctx.save(); ctx.translate(512, subtitle ? 105 : 130); ctx.scale(factor, 1); ctx.fillText(text, 0, 0); ctx.restore();
  if (subtitle) { ctx.font = '25px monospace'; ctx.fillText(subtitle, 512, 197); }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function glowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,0.8)'); gradient.addColorStop(0.23, 'rgba(255,255,255,0.45)');
  gradient.addColorStop(0.65, 'rgba(255,255,255,0.10)'); gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

/** The art pass is all original procedural geometry and paint, authored around shared collision. */
export function createCity(scene: THREE.Scene): CityView {
  const root = new THREE.Group(); root.name = 'vesper-bay'; scene.add(root);
  const batch = new CityBatch(); const rand = seededRandom(19981016);
  const { minX, maxX, minZ, maxZ } = WORLD.bounds;
  const width = maxX - minX, depth = maxZ - minZ, centerX = (minX + maxX) / 2, centerZ = (minZ + maxZ) / 2;
  const surfaces: THREE.Material[] = []; const textures: THREE.Texture[] = [];
  const glow = glowTexture(); textures.push(glow);
  const glowGeometry = new THREE.PlaneGeometry(1, 1);
  const signGeometry = new THREE.PlaneGeometry(1, 1);
  const neonMaterials: THREE.MeshBasicMaterial[] = [];

  function b(c: number, x: number, y: number, z: number, w: number, h: number, d: number, e = 0, r = 0): void {
    batch.box(c, x, y, z, w, h, d, e, r);
  }
  function pool(x: number, z: number, color: number, size = 15, strength = 0.3, stretch = 1): void {
    const material = new THREE.MeshBasicMaterial({ map: glow, color, transparent: true, opacity: strength, depthWrite: false, blending: THREE.AdditiveBlending });
    surfaces.push(material);
    const mesh = new THREE.Mesh(glowGeometry, material); mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.15, z); mesh.scale.set(size, size * stretch, 1); mesh.renderOrder = 1; root.add(mesh);
  }
  function sign(text: string, x: number, y: number, z: number, w: number, h: number, color: string, background = '#17292b', flat = true, subtitle = ''): THREE.Mesh {
    const tex = signTexture(text, color, background, subtitle); textures.push(tex);
    const material = new THREE.MeshBasicMaterial({ map: tex, color: 0xffffff, toneMapped: false }); surfaces.push(material);
    const mesh = new THREE.Mesh(signGeometry, material); mesh.position.set(x, y, z); mesh.scale.set(w, h, 1);
    if (flat) mesh.rotation.x = -Math.PI / 2;
    root.add(mesh); return mesh;
  }
  function stripe(x: number, z: number, w: number, d: number, color = 0xa5a591): void {
    const onRoad = WORLD.roads.vertical.some(road => Math.abs(road - x) < 7.1) || WORLD.roads.horizontal.some(road => Math.abs(road - z) < 7.1);
    b(color, x, onRoad ? 0.074 : 0.138, z, w, 0.012, d);
  }

  // A raised piece of city ends at the seawall. Its geometry makes the harbor boundary readable.
  b(0x213538, centerX, -1.2, centerZ, width, 2.2, depth);
  b(0x3b4b48, centerX, -0.22, centerZ, width, 0.42, depth);
  b(0x62685c, centerX, -0.2, maxZ + .4, width, 1.2, 1.4);
  b(0x414f4b, centerX, -0.9, maxZ + 1.3, width, 2.6, 0.5);
  b(0x746a54, centerX, 0.08, maxZ - .4, width, 0.18, 0.7);

  // Authored paving inside the four central blocks and the quay.
  for (const x of [-40, 40]) for (const z of [-40, 40]) b(0x4c5751, x, 0.01, z, 64, 0.12, 64);
  b(0x3c4c48, -43, 0.085, 43, 58, 0.07, 53);
  b(0x303d42, 49, 0.09, -46, 45, 0.05, 23);
  b(0x56615a, centerX, -0.015, maxZ - 12.5, width, 0.08, 25);

  // Road slabs, kerbs, gutters, centerline dashes and repairs.
  for (const x of WORLD.roads.vertical) {
    b(0x202f34, x, 0.015, centerZ, 14, 0.06, depth);
    b(0x17282e, x - 6.6, 0.042, centerZ, 0.65, 0.03, depth);
    b(0x17282e, x + 6.6, 0.042, centerZ, 0.65, 0.03, depth);
    for (const side of [-1, 1]) {
      for (let z = minZ + 3; z < maxZ - 2; z += 3) {
        if (WORLD.roads.horizontal.some(r => Math.abs(z - r) < 9)) continue;
        b((Math.round(z / 3) & 1) ? 0x697168 : 0x5b655f, x + side * 7.3, 0.16, z, 0.5, 0.3, 2.9);
      }
      for (let z = minZ + 9; z < maxZ - 4; z += 7) {
        if (WORLD.roads.horizontal.some(r => Math.abs(z - r) < 13)) continue;
        stripe(x + side * 0.13, z, 0.08, 3.4, 0x9d8b5f);
      }
    }
  }
  for (const z of WORLD.roads.horizontal) {
    b(0x202f34, centerX, 0.023, z, width, 0.06, 14);
    for (const side of [-1, 1]) {
      for (let x = minX + 3; x < maxX; x += 3) {
        if (WORLD.roads.vertical.some(r => Math.abs(x - r) < 9)) continue;
        b((Math.round(x / 3) & 1) ? 0x697168 : 0x5b655f, x, 0.16, z + side * 7.3, 2.9, 0.3, 0.5);
      }
      for (let x = minX + 6; x < maxX - 1; x += 7) {
        if (WORLD.roads.vertical.some(r => Math.abs(x - r) < 13)) continue;
        stripe(x, z + side * 0.13, 3.4, 0.08, 0x9d8b5f);
      }
    }
  }
  for (const x of WORLD.roads.vertical) for (const z of WORLD.roads.horizontal) {
    // Worn zebra crossings leave broad sightlines at every junction.
    for (let i = -5; i <= 5; i += 1.7) {
      for (const s of [-1, 1]) {
        stripe(x + i, z + s * 10.2, 0.88, 3.6, 0x98a396);
        stripe(x + s * 10.2, z + i, 3.6, 0.88, 0x98a396);
      }
    }
    for (const s of [-1, 1]) { stripe(x + 3.5 * s, z + s * 14, 5.5, 0.17); stripe(x + s * 14, z - 3.5 * s, 0.17, 5.5); }
    b(0x15282c, x + 4.8, 0.064, z + 4.5, 1.1, 0.022, 1.1);
    for (let grate = -0.4; grate <= 0.4; grate += 0.2) b(0x52615c, x + 4.8 + grate, 0.08, z + 4.5, 0.035, 0.018, 0.8);
  }
  // Asphalt repairs and specular puddles use a bounded, reproducible placement budget.
  for (let i = 0; i < 150; i++) {
    const vertical = i % 2 === 0, lanes = vertical ? WORLD.roads.vertical : WORLD.roads.horizontal;
    const lane = lanes[i % lanes.length];
    const along = (vertical ? minZ : minX) + 7 + rand() * ((vertical ? depth : width) - 14); const cross = (rand() - 0.5) * 10;
    const x = vertical ? lane + cross : along; const z = vertical ? along : lane + cross;
    b(i % 3 ? 0x293c40 : 0x1b2b30, x, 0.062, z, 1 + rand() * 3.6, 0.018, 0.7 + rand() * 3.8);
  }
  for (let i = 0; i < 60; i++) {
    const x = WORLD.roads.vertical[i % WORLD.roads.vertical.length] + (rand() - 0.5) * 10; const z = minZ + 12 + rand() * (depth - 20);
    b(0x3f5658, x, 0.071, z, 0.6 + rand() * 2, 0.012, 0.3 + rand() * 2.1);
  }

  function roofUnit(x: number, y: number, z: number, size = 3): void {
    b(0x283b3e, x, y + 0.12, z, size + 0.5, 0.25, size + 0.4);
    b(0x77817a, x, y + 0.75, z, size, 1.4, size * 0.8);
    b(0x455857, x, y + 1.48, z, size * 0.68, 0.05, size * 0.59);
    for (let i = -2; i <= 2; i++) b(0x9aa397, x + i * size * 0.115, y + 1.52, z, 0.12, 0.05, size * 0.63);
    b(0x5a6661, x + size / 2 + 1, y + 0.35, z, 2, 0.5, 0.7);
  }
  function waterTank(x: number, y: number, z: number): void {
    for (const dx of [-1.4, 1.4]) for (const dz of [-1.4, 1.4]) b(0x314143, x + dx, y + 1.2, z + dz, 0.25, 2.4, 0.25);
    b(0x756e57, x, y + 3.4, z, 3.7, 3.3, 3.7);
    b(0x535e58, x, y + 5.12, z, 4.1, 0.23, 4.1);
    for (const dy of [2.4, 4.3]) { b(0x394a49, x, y + dy, z, 3.85, 0.13, 3.85); }
    b(0x94947e, x, y + 5.35, z, 0.8, 0.24, 0.8);
  }
  function container(o: Collider): void {
    const c = o.color ?? 0x7c674d;
    b(tint(c, 0.75), o.x, o.height / 2 + 0.1, o.z, o.width, o.height, o.depth);
    b(c, o.x, o.height + 0.13, o.z, o.width, 0.2, o.depth);
    for (let x = -o.width / 2 + 0.6; x < o.width / 2; x += 0.8) {
      b(tint(c, 1.08), o.x + x, o.height / 2 + 0.1, o.z + o.depth / 2 + 0.015, 0.14, o.height - 0.3, 0.06);
      b(tint(c, 1.08), o.x + x, o.height + 0.25, o.z, 0.12, 0.1, o.depth - 0.3);
    }
    for (const side of [-1, 1]) for (const z of [-o.depth * 0.26, o.depth * 0.26]) b(0xa4a18a, o.x + side * (o.width / 2 + 0.025), o.height / 2, o.z + z, 0.06, o.height - 0.4, 0.1);
    sign('VB 98', o.x, o.height + 0.26, o.z, Math.min(6, o.width - 1), 2, '#d0c6a5', '#384a49');
  }
  function fence(o: Collider): void {
    b(0x4b5a55, o.x, o.height * .35, o.z, o.width, o.height * .7, o.depth);
    const alongX = o.width > o.depth; const length = alongX ? o.width : o.depth;
    for (let i = -length / 2; i <= length / 2; i += 3) {
      b(0x949b84, o.x + (alongX ? i : 0), o.height / 2, o.z + (alongX ? 0 : i), 0.14, o.height, 0.14);
    }
    b(0x9b9e84, o.x, o.height, o.z, alongX ? o.width : 0.08, 0.08, alongX ? 0.08 : o.depth);
  }
  function building(o: Collider): void {
    if (o.kind === 'container') { container(o); return; }
    if (o.kind === 'fence') { fence(o); return; }
    if (o.kind === 'wall' || o.kind === 'cover') {
      const color = o.color ?? 0x8c9586;
      b(color, o.x, o.height / 2, o.z, o.width, o.height, o.depth);
      b(tint(color, 1.13), o.x, o.height + .07, o.z, o.width + .05, .14, o.depth + .05);
      if (o.kind === 'wall') {
        b(0x687b76, o.x, .43, o.z, o.width + .03, .85, o.depth + .03);
        b(0xbca177, o.x, 1.35, o.z, o.width + .04, .12, o.depth + .04);
      } else if (o.id.includes('lockers')) {
        for (let dz = -2; dz <= 2; dz += 1) {
          b(0xa5b9a5, o.x - o.width / 2 - .03, 1.2, o.z + dz, .06, .22, .12);
          b(0x344e4e, o.x - o.width / 2 - .04, .9, o.z + dz - .45, .05, 1.75, .04);
        }
      }
      return;
    }
    if (o.kind === 'utility') {
      for (let x = -2.1; x <= 2.1; x += 2.1) for (let z = -1.7; z <= 1.7; z += 1.7) {
        const height = 0.7 + rand() * 1.4;
        b(0x796850, o.x + x, height / 2, o.z + z, 1.8, height, 1.45);
        b(0x9a825c, o.x + x, height + 0.04, o.z + z, 1.85, 0.08, 1.5);
        b(0x4a4e40, o.x + x, height / 2, o.z + z + 0.75, 0.12, height, 0.05);
      }
      return;
    }
    const { x, z, width: w, depth: d, height: h } = o;
    const c = o.color ?? 0x56665e; const accent = o.accent ?? 0xbbab7e;
    b(0x273b3e, x, 0.22, z, w + 0.8, 0.44, d + 0.8);
    b(c, x, h / 2, z, w, h, d);
    b(tint(c, 0.78), x, 0.9, z, w + 0.06, 1.7, d + 0.06);
    // The old flood line survives on every port building.
    b(0x837c60, x, 1.55, z, w + 0.12, 0.12, d + 0.12);
    b(tint(c, 1.18), x, h - 0.25, z, w + 0.24, 0.5, d + 0.24);
    b(0x26383b, x, h + 0.05, z, w - 0.65, 0.3, d - 0.65);
    for (const side of [-1, 1]) {
      b(tint(c, 0.94), x + side * (w / 2 - 0.17), h + 0.4, z, 0.35, 0.8, d);
      b(tint(c, 0.94), x, h + 0.4, z + side * (d / 2 - 0.17), w, 0.8, 0.35);
    }
    for (let px = -w / 2 + 1.5; px < w / 2; px += 5.5) {
      for (const side of [-1, 1]) b(tint(c, 0.84), x + px, h / 2, z + side * (d / 2 + 0.02), 0.28, h - 0.9, 0.12);
    }
    // Rooftop rhythm is the main readable architectural detail from the gameplay camera.
    if (o.kind === 'warehouse' || o.kind === 'garage') {
      for (let p = -w / 2 + 1; p < w / 2 - 0.5; p += 1.1) b(0x445651, x + p, h + 0.25, z, 0.13, 0.11, d - 1.4);
      for (let p = -w / 2 + 5; p < w / 2 - 3; p += 11) {
        b(0x152f35, x + p, h + 0.38, z - d * 0.1, 3.3, 0.25, Math.min(10, d * 0.45));
        b(0x698b86, x + p, h + 0.54, z - d * 0.1, 2.9, 0.05, Math.min(9.5, d * 0.42), 0.09);
      }
    }
    for (let floor = 3; floor < h - 1; floor += 3.2) {
      for (let px = -w / 2 + 2.7; px < w / 2 - 1.5; px += 4.8) {
        for (const side of [-1, 1]) {
          const lit = rand() > 0.34;
          b(0x183035, x + px, floor, z + side * (d / 2 + 0.05), 1.9, 1.55, 0.1);
          b(lit ? accent : 0x34545a, x + px, floor, z + side * (d / 2 + 0.12), 1.6, 1.25, 0.045, lit ? 0.35 : 0.03);
          b(tint(c, 1.15), x + px, floor - 0.9, z + side * (d / 2 + 0.16), 2.15, 0.16, 0.3);
        }
      }
      for (let pz = -d / 2 + 3; pz < d / 2 - 2; pz += 5.5) {
        for (const side of [-1, 1]) {
          const lit = rand() > 0.4;
          b(0x193237, x + side * (w / 2 + 0.05), floor, z + pz, 0.1, 1.55, 1.8);
          b(lit ? accent : 0x2d4d52, x + side * (w / 2 + 0.11), floor, z + pz, 0.04, 1.2, 1.5, lit ? 0.3 : 0.02);
        }
      }
    }
    roofUnit(x - w * 0.27, h + 0.2, z - d * 0.23, Math.min(3.8, w * 0.18));
    if (w > 25 && d > 20) roofUnit(x + w * 0.25, h + 0.2, z - d * 0.24, 3);
    if (o.kind === 'rowhouse') waterTank(x + w * 0.25, h + 0.2, z + d * 0.22);
    b(0x4a5650, x + w * 0.27, h + 1.4, z - d * 0.28, 1.9, 2.6, 1.9);
    b(0x868b77, x + w * 0.27, h + 2.8, z - d * 0.28, 2.4, 0.2, 2.4);
    // Drains, service pipes and paint wear follow the building, never the drivable footprint.
    b(0x89917c, x - w / 2 - 0.1, h * 0.48, z + d * 0.33, 0.17, h * 0.94, 0.17);
    for (let i = 0; i < 8; i++) {
      const px = x + (rand() - 0.5) * (w - 3); const pz = z + (rand() - 0.5) * (d - 3);
      b(i % 2 ? 0x324642 : 0x3b4d46, px, h + 0.24, pz, 0.4 + rand() * 1.7, 0.035, 0.3 + rand() * 1.9);
    }
    if (o.sign) {
      const titleWidth = Math.min(w - 2, o.sign.length > 10 ? 25 : 18);
      const bg = o.kind === 'club' ? '#232b39' : '#273b37';
      const fg = `#${accent.toString(16).padStart(6, '0')}`;
      const subtitle = o.id === 'rook-venn' ? 'RECOVERY · REPAIR · REPOSSESSION' : o.id === 'mercer' ? 'COFFEE · PIE · OPEN ALL NIGHT' : o.id === 'saint-electric' ? 'BLACKGLASS · EST. 1987' : o.id === 'bell-auto' ? 'BREAKWATER BAY · TESS BELL' : o.id === 'north-depot' ? 'NIGHT FREIGHT · LOCAL RUNS' : '';
      b(0x16292b, x, h + 0.5, z + d * 0.22, titleWidth + 0.5, 0.35, 4.8);
      sign(o.sign, x, h + 0.7, z + d * 0.22, titleWidth, 4.25, fg, bg, true, subtitle);
      sign(o.sign, x, h - 1.0, z + d / 2 + 0.16, titleWidth, 2.5, fg, bg, false);
    }
    if (o.kind === 'club') {
      b(accent, x, h + 0.9, z - d / 2 + 0.25, w, 0.08, 0.13, 1.6);
      for (const side of [-1, 1]) b(accent, x + side * (w / 2 - 0.25), h + 0.9, z, 0.13, 0.08, d, 1.4);
      b(accent, x, 2.2, z + d / 2 + 0.7, w - 3, 0.15, 1.5, 0.5);
      pool(x, z + d / 2 + 3, accent, w + 10, 0.22, 0.55);
    }
    if (o.kind === 'garage') {
      for (const dx of [-10, 2]) {
        b(0x21332f, x + dx, 2.5, z + d / 2 + 0.09, 8.6, 5, 0.12);
        for (let y = 0.3; y < 4.8; y += 0.4) b(0x7d806b, x + dx, y, z + d / 2 + 0.17, 8, 0.16, 0.05);
        b(0xf6c475, x + dx, 5.4, z + d / 2 + 0.5, 5.7, 0.16, 0.3, 0.9);
        pool(x + dx, z + d / 2 + 4, 0xffb85d, 16, 0.26);
      }
    }
    if (o.kind === 'diner') {
      b(0x485c54, x, 1.2, z + d / 2 + 0.3, w + 1, 0.35, 1);
      b(0xdaaa69, x, 3.3, z + d / 2 + 0.2, w - 2, 2.1, 0.15, 0.36);
      for (let dx = -w / 2 + 2; dx < w / 2; dx += 3.7) b(0xc0c1a6, x + dx, 3.3, z + d / 2 + 0.3, 0.15, 2.3, 0.1);
      for (let dx = -w / 2; dx < w / 2; dx += 2) b(Math.floor(dx) % 4 ? 0x9e5e47 : 0xc6bca0, x + dx + 1, 4.9, z + d / 2 + 1.2, 1.95, 0.25, 2.8);
      pool(x, z + d / 2 + 5, 0xffc17e, 30, 0.3, 0.55);
    }
  }
  for (const o of WORLD.obstacles) building(o);

  // Crown's service yard is a physical encounter space, including the usable
  // cutaway shelter. Low perimeter panels contrast with opaque cover stacks.
  b(0x56615a, 201.5, .08, 40, 61, .1, 58);
  for (let x = 174; x < 230; x += 7) for (let z = 14; z < 68; z += 9) {
    b((x + z) % 3 ? 0x4e5b55 : 0x5c655a, x, .14, z, 6.8, .015, 8.8);
  }
  for (const z of [24, 38]) {
    b(0x65746e, 170.6, 1.8, z, .8, 3.6, .8);
    b(0xd8a16e, 170.6, 3.65, z, .95, .16, .95, .25);
  }
  b(0x59685f, 170.6, 3.85, 31, .8, .38, 15);
  sign('CROWN SERVICE YARD', 187, .18, 35.4, 24, 3.2, '#e1d2ab', '#4a5650');
  sign('STAFF ONLY', 176.5, .18, 30.5, 9, 2.5, '#d6bd95', '#4c5b54');
  for (let z = 26; z <= 36; z += 2) stripe(169.5, z, 2.3, .5, 0xd1af72);
  for (const x of [212.4, 216.6]) {
    b(0x486e74, x, 1.15, 69.2, .35, 2.3, .35);
    b(0x9cc8bd, x, 2.35, 69.2, .5, .14, .5, .6);
  }
  sign('SERVICE EXIT', 214.5, .18, 72, 9.5, 1.8, '#adcabd', '#3d5551');
  // Worn maintenance marks lead behind the stack to the quieter east passage.
  for (const [x, z, w, d] of [[214.5, 65, 3, .14], [222, 65, 4, .14], [230.5, 64, .14, 3], [230.5, 56, .14, 3], [230.5, 48, .14, 3], [224, 45, 4, .14]]) stripe(x, z, w, d, 0xa2b8a4);
  for (const z of [47, 63]) {
    b(0x92bfb3, 231.45, .9, z, .16, .16, .7, .65);
    pool(230.3, z, 0x9ec7ba, 6, .14, 1.8);
  }
  b(0xc5c3a4, 217, .25, 42, 3.4, .1, 1.3);
  b(0xb5d5bc, 215.5, 2.55, 42, .18, .13, .18, .65);
  b(0xb5d5bc, 218.5, 2.55, 42, .18, .13, .18, .65);

  b(0x626e66, 217, .145, 30, 23, .1, 23);
  for (let x = 207; x < 228; x += 2.5) for (let z = 20; z < 41; z += 2.5) {
    b(((x + z) * 2) % 5 ? 0x8c9585 : 0x7b887e, x, .205, z, 2.44, .02, 2.44);
  }
  // A shallow canopy leaves Kian, both doors and all movement paths visible.
  b(0x3f5a5c, 217, 3.8, 19.3, 24.4, .3, 4.3);
  for (const x of [206, 228]) b(0x728c82, x, 3.4, 20.7, .22, .75, .22);
  sign('WORKER SHELTER', 217, 4.02, 19.4, 19, 2.8, '#d7d8b5', '#314d4e');
  b(0xf2dab0, 217, 2.85, 18.6, 8, .12, .12, .8);
  sign('CLOCKING OUT IS NOT A FAVOR', 211, .24, 24, 7.8, 2, '#c7cab1', '#596b62');
  for (const x of [222, 224.3, 226]) {
    b(0xd1c5a5, x, 1.11, 22, .33, .22, .33);
    b(0x9b7858, x, 1.24, 22, .25, .03, .25);
  }
  b(0xb7b69b, 224, 1.09, 21.3, 1.6, .035, .65);
  pool(217, 30, 0xe8d8a6, 22, .22, .85);
  const shelterLight = new THREE.PointLight(0xffddaa, 24, 20, 2);
  shelterLight.position.set(216, 3, 25); root.add(shelterLight);
  // Roadside pickup bays let an escort reach a stopped car without standing in traffic.
  b(0x465c56, 147.5, .08, 60, 9, .1, 17);
  for (const x of [143.5, 151.5]) stripe(x, 60, .16, 16, 0xc2c5a2);
  sign('PICK-UP', 147.5, .18, 68, 8, 2, '#c5cfb0', '#3c514c');
  sign('EAST QUAY', 200, .15, 87.9, 33, 3.2, '#b0beb2', '#334d4e');
  const protectionBanner = sign('BREAKWATER · ON CALL', -44, 2.8, 26.85, 13, 1.2, '#d7d6a7', '#36574f', false);
  const protectionBay = sign('CREW REPAIRS · $25', -43, .18, 33, 22, 2.8, '#c3d8b4', '#3c4c48');
  protectionBanner.visible = protectionBay.visible = false;

  // Parking paint makes the two mission spaces obvious even without the objective marker.
  for (let x = 34; x <= 65; x += 6) { stripe(x, -48, 0.12, 8, 0x8c9b92); stripe(x, -55, 0.12, 3, 0x8c9b92); }
  stripe(49, -44, 35, 0.13, 0x8c9b92);
  for (let x = -64; x <= -22; x += 7) { stripe(x, 57, 0.13, 12, 0x8c8e6a); }
  stripe(-43, 63, 43, 0.13, 0x8c8e6a);
  for (const z of [37, 51]) { stripe(-43, z, 17, 0.14, 0xbdb58b); }
  for (const x of [-51.5, -34.5]) stripe(x, 44, 0.14, 14, 0xbdb58b);
  sign('KEEP CLEAR', -43, 0.14, 44, 12, 2.8, '#a49e72', '#3c4c48');

  // Act I sites have their own painted bays and working identities. Raised props
  // stay inside the shared workshop/depot/container collision footprints.
  const sites = CAMPAIGN_LOCATIONS;
  b(0x405b51, -110, 0.095, 64.5, 29, 0.09, 15);
  for (const x of [-116, -104]) stripe(x, sites.workshop.z - 2, .16, 10, 0xd2c792);
  stripe(sites.workshop.x, 71, 12, .16, 0xd2c792);
  sign('SERVICE BAY', -110, .17, 60.5, 13, 2.2, '#ded4a6', '#405b51');
  sign('BELL AUTO', -110, .18, 73, 17, 2.2, '#efd6a4', '#314b43');
  pool(-110, 65, 0xf6c275, 27, .22, .65);
  // Tess's tool bench and stacked tires sit against the closed workshop wall.
  b(0x9d674a, -120, 1.1, 55.3, 4.8, 2.2, 1.2);
  b(0xc0b295, -120, 2.26, 55.3, 5, .12, 1.4);
  for (const x of [-124.3, -122.8]) for (const y of [.3, .9, 1.5]) b(0x263331, x, y, 54.9, 1.2, .55, 1.2);

  b(0x514d3f, -43, .092, -94.3, 55, .075, 12.8);
  for (const x of [-57, -49, -41, -33, -25]) stripe(x, -94, .14, 9, 0xcfb87a);
  stripe(-42, -89.5, 34, .14, 0xcfb87a);
  sign('LOCAL DESPATCH', -43, .16, -98.6, 21, 2.6, '#e2c797', '#514d3f');
  for (const x of [-61, -43, -25]) {
    b(0x263933, x, 2.1, -100.95, 10, 4.2, .14);
    for (let y = .35; y < 4; y += .45) b(0x918a70, x, y, -100.84, 9.5, .12, .06);
    b(0xf6c275, x, 4.65, -100.65, 5.6, .14, .35, .8);
  }
  pool(-43, -92, 0xf1b967, 35, .22, .43);

  b(0x415959, sites.dockPickup.x + 1, .10, 92.2, 17, .08, 11);
  for (const x of [91, 99]) stripe(x, 91, .15, 9, 0xbbb990);
  stripe(95, 95.4, 8, .15, 0xbbb990);
  sign('RECOVERY', 95, .17, 96.9, 10.5, 2, '#c9ccb5', '#344d4f');
  pool(95, 91, 0x8fc4c2, 20, .2, .75);

  b(0x4b5144, sites.cargoDropoff.x, .10, 64, 23, .08, 16);
  for (const x of [108, 119]) stripe(x, 65, .16, 10, 0xd1b77e);
  stripe(113.5, 70, 11, .16, 0xd1b77e);
  sign('RECEIVING', 113, .18, 56.6, 17, 2.8, '#dfc38a', '#424d42');
  pool(114, 66, 0xe7b46b, 27, .2, .7);
  sign('EAST SLIP', 92, .17, 71, 10, 2.1, '#d8caa2', '#3c4b47');
  // A small refuge beside Mercer reads as a passenger stop, not another garage.
  for (const x of [37, 49]) stripe(x, sites.partnerDropoff.z, .14, 9, 0xaecab9);
  sign('STAFF PICK-UP', 43, .17, 50.7, 15, 2, '#bbd2bc', '#41554b');

  // Lamps are geometric silhouettes and soft baked-style pools, with only three real point lights.
  function lamp(x: number, z: number, side: number, cool = false): void {
    const lightColor = cool ? 0x8fcbcf : 0xe9b46a;
    b(0x283c3c, x, 0.3, z, 0.9, 0.6, 0.9);
    b(0x68756a, x, 3.6, z, 0.2, 7.2, 0.2);
    b(0x68756a, x + side * 1.0, 7.1, z, 2.1, 0.16, 0.16);
    b(0x233639, x + side * 1.8, 6.95, z, 1.6, 0.3, 0.65);
    b(lightColor, x + side * 1.8, 6.77, z, 1.3, 0.1, 0.49, 1.9);
    pool(x + side * 2.4, z, lightColor, 18, 0.19, 1.2);
  }
  for (const x of WORLD.roads.vertical) {
    for (const z of [-111, -53, -18, 22, 57, 101]) lamp(x + 8.5, z, -1, x >= 0 && z < 0);
    for (const z of [-95, -34, 40, 93]) lamp(x - 8.5, z, 1);
  }
  for (const point of [{ x: -43, z: 33, c: 0xffbb6c }, { x: 43, z: 43, c: 0xffc382 }, { x: 26, z: -8, c: 0xc589bf }]) {
    const light = new THREE.PointLight(point.c, 40, 23, 2); light.position.set(point.x, 5.5, point.z); root.add(light);
  }

  function streetFurniture(x: number, z: number): void {
    // Familiar 1998 props: payphone hood, newspaper box, hydrant, cast-iron bin.
    b(0x556d67, x, 1.4, z, 0.75, 2.8, 0.75);
    b(0x28434a, x, 2.1, z - 0.05, 0.62, 1.1, 0.7);
    b(0xa8bca9, x, 2.2, z + 0.32, 0.43, 0.55, 0.06, 0.12);
    b(0xb9935c, x + 1.1, 0.6, z, 0.7, 1.2, 0.6);
    b(0x283e40, x + 1.1, 0.9, z + 0.31, 0.49, 0.39, 0.03);
    b(0x526359, x - 1.6, 0.6, z, 0.8, 1.2, 0.8);
    b(0x223d3d, x - 1.6, 1.22, z, 0.85, 0.08, 0.85);
    b(0xae7449, x - 3.1, 0.55, z + 0.1, 0.36, 1.1, 0.36);
    b(0x77583c, x - 3.1, 0.65, z + 0.1, 0.85, 0.18, 0.25);
  }
  streetFurniture(18, 10); streetFurniture(-59, 10); streetFurniture(18, -10); streetFurniture(-93, -12);
  // Street trees stay on sidewalk strips; chunky silhouettes and tiny ground shadows.
  for (const [x, z] of [[11, 47], [13, 63], [-91, 56], [-91, 22], [91, 60], [90, -65], [-62, -11]] as const) {
    b(0x4f4938, x, 1.9, z, 0.55, 3.8, 0.55);
    b(0x394f41, x, 4.4, z, 3.4, 2.2, 3.4);
    b(0x4a6045, x - 0.5, 5.5, z + 0.1, 2.8, 1.6, 2.7);
    b(0x61704b, x + 0.7, 5.6, z - 0.5, 1.8, 1.3, 2);
    b(0x283e38, x, 0.15, z, 3.8, 0.18, 3.8);
  }

  // A hand-built working harbor: timber piers, mooring posts, rusting crane and cargo vessel.
  for (const pierX of [-83, 5, 93, 238]) {
    b(0x4a5146, pierX, -0.1, 131, 15, 0.8, 38);
    for (let z = 114; z < 150; z += 1.2) b(z % 3 ? 0x746e54 : 0x69664f, pierX, 0.35, z, 14.5, 0.1, 0.9);
    for (const side of [-1, 1]) for (let z = 116; z <= 148; z += 7) {
      b(0x343f39, pierX + side * 7, -0.8, z, 1, 3.5, 1);
      b(0x676950, pierX + side * 7, 1.1, z, 1.3, 0.5, 1.3);
    }
  }
  function crane(x: number, z: number): void {
    b(0x44544a, x, 0.7, z, 12, 1.4, 12);
    for (const side of [-1, 1]) {
      b(0x936440, x + side * 4.5, 9, z, 1, 18, 1);
      b(0x6c5840, x + side * 4.5, 9, z + 4, 1, 18, 1);
      for (let y = 3; y <= 16; y += 4) b(0x9c7149, x, y, z + side * 2, 10, 0.45, 0.45);
    }
    b(0x986a43, x, 18, z + 2, 12, 1.6, 7);
    b(0x7a5a3b, x, 19.3, z + 16, 3, 1.1, 37);
    for (let dz = 1; dz <= 33; dz += 4) b(0xc19155, x, 20.2, z + dz, 3.1, 0.2, 0.2);
    b(0x424a3a, x, 9, z + 32, 0.12, 19, 0.12);
    b(0xb49858, x, 1.1, z + 32, 3, 1.5, 1);
    b(0x5b7974, x + 5, 17, z + 1, 4, 3, 4);
    b(0x98b9a5, x + 5, 17.3, z + 3.05, 3.2, 1.6, 0.1, 0.15);
  }
  crane(-123, 121); crane(123, 126);
  const ship = new THREE.Group(); ship.name = 'harbor-freighter'; root.add(ship);
  const shipBatch = new CityBatch();
  shipBatch.box(0x243d42, 0, -0.4, 0, 58, 3.5, 16);
  shipBatch.box(0x555e54, 0, 1.4, 0, 54, 0.5, 15);
  shipBatch.box(0x253c3d, -29.5, -0.4, 0, 6, 3.5, 11);
  shipBatch.box(0x253c3d, -33.2, -0.4, 0, 2.2, 3.5, 6);
  shipBatch.box(0x3c594f, 24, 4, 0, 9, 5, 12);
  shipBatch.box(0xa4aa90, 24, 7, 0, 10, 1, 13);
  shipBatch.box(0x273e42, 23, 7.9, 0, 7, 1, 11);
  shipBatch.box(0xbaba91, 23, 8.5, 0, 8, 0.3, 12);
  for (const side of [-1, 1]) for (let x = 20; x <= 26; x += 1.5) shipBatch.box(0xb5d6bf, x, 7.9, side * 5.55, 0.9, 0.65, 0.04, 0.4);
  const containerColors = [0x986843, 0x537a76, 0x8c895a, 0x6b5349];
  for (let x = -22; x <= 13; x += 11) for (const z of [-3.6, 3.6]) {
    const c = containerColors[Math.floor(rand() * containerColors.length)];
    shipBatch.box(c, x, 3.3, z, 10, 3.2, 6.3);
    for (let dx = -4; dx <= 4; dx += 1) shipBatch.box(tint(c, 1.15), x + dx, 4.95, z, 0.15, 0.1, 6.1);
  }
  shipBatch.box(0x694a36, 27, 10, 0, 2.4, 5, 3);
  shipBatch.box(0x1e363c, 27, 12.7, 0, 2.8, 0.6, 3.4);
  shipBatch.build(ship); ship.position.set(-35, 0, 169);

  // Water is a single shader surface with subtle moving bands and a quiet amber shore reflection.
  const waterMaterial = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec3 vPosition; void main(){vPosition=(modelMatrix*vec4(position,1.0)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vPosition,1.0);}',
    fragmentShader: `varying vec3 vPosition; uniform float uTime;
      void main(){
        float waves=sin(vPosition.z*1.5+sin(vPosition.x*.13+uTime*.22)*1.8+uTime*.38);
        float fine=step(.93,sin(vPosition.z*4.7+vPosition.x*.17+uTime*.36));
        float tide=.5+.5*sin(vPosition.x*.17-vPosition.z*.12+uTime*.17);
        vec3 col=mix(vec3(.055,.135,.153),vec3(.095,.205,.209),tide*.45+waves*.1);
        col+=vec3(.08,.13,.12)*fine*.19;
        float reflection=exp(-abs(vPosition.x+80.)*.035)*exp(-max(0.,vPosition.z-114.)*.033);
        col+=vec3(.25,.15,.05)*reflection*(.25+.3*max(0.,waves));
        gl_FragColor=vec4(col,1.0);
      }`,
  }); surfaces.push(waterMaterial);
  const waterGeo = new THREE.PlaneGeometry(1200, 1200);
  const water = new THREE.Mesh(waterGeo, waterMaterial); water.rotation.x = -Math.PI / 2; water.position.set(0, -1.25, 200); root.add(water);

  // Beyond the playable boundary, simple port silhouettes frame the miniature without false routes.
  for (const sideX of [minX - 40, minX - 68, maxX + 40, maxX + 68]) {
    b(0x283d3e, sideX, 4 + rand() * 5, minZ + 7 + rand() * (depth - 24), 22, 12 + rand() * 12, 30);
  }
  for (let x = minX - 28; x <= maxX + 28; x += 36) b(0x2a3f40, x, 6, minZ - 30, 29, 12 + rand() * 10, 35);
  b(0x26413e, centerX, -0.5, minZ - 38, width + 136, 0.8, 66);

  batch.build(root);

  return {
    update(dt, time, reducedMotion, yardProtected = false) {
      waterMaterial.uniforms.uTime.value = reducedMotion ? 0 : time;
      ship.position.y = reducedMotion ? 0 : Math.sin(time * 0.35) * 0.08;
      protectionBanner.visible = protectionBay.visible = yardProtected;
      for (const material of neonMaterials) material.opacity = reducedMotion ? 1 : 0.96 + Math.sin(time * 1.7) * 0.04;
    },
    dispose() {
      scene.remove(root);
      const geometries = new Set<THREE.BufferGeometry>(); const materials = new Set<THREE.Material>();
      root.traverse(object => {
        if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
          geometries.add(object.geometry);
          for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
        }
      });
      geometries.forEach(geometry => geometry.dispose()); materials.forEach(material => material.dispose());
      textures.forEach(texture => texture.dispose()); surfaces.forEach(material => material.dispose());
    },
  };
}
