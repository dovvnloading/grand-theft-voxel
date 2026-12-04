import * as THREE from 'three';
import type { TreeSite } from './seasonal-trees';

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const radial = (a: number, r: number, y: number) => V(Math.cos(a) * r, y, Math.sin(a) * r);
function randomSequence(seed: number): () => number {
  let state = seed >>> 0;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
}

/** One atlas: maple shoots, flowering cherry shoots, spruce and solid wood.
 * Transparent gutters and mipmaps keep adjacent swatches out of distant leaf edges. */
export function cityLeafAtlas(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  for (let cell = 0; cell < 4; cell++) {
    const random = randomSequence(1799 + cell * 277), pine = cell === 2;
    ctx.save(); ctx.translate(cell % 2 * 512, Math.floor(cell / 2) * 512);
    const stroke = (x: number, y: number, ex: number, ey: number, width: number) => {
      ctx.strokeStyle = '#96927b'; ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
    };
    const leaf = (x: number, y: number, angle: number, length: number, width: number) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
      if (cell === 3) {
        for (let petal = 0; petal < 5; petal++) {
          const a = petal * TAU / 5;
          ctx.fillStyle = petal % 2 ? '#fff0e9' : '#eed3cd';
          ctx.beginPath(); ctx.ellipse(Math.cos(a) * 8, Math.sin(a) * 8, 9, 6, a, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = '#d9c098'; ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, TAU); ctx.fill();
        ctx.restore(); return;
      }
      ctx.fillStyle = ['#e6e8cf', '#c7d1af', '#f2efd9', '#d6debf', '#b6c6a1'][Math.floor(random() * 5)];
      ctx.beginPath(); ctx.moveTo(0, 0);
      if (cell === 0) {
        for (const [px, py] of [[.27, -.34], [.29, -.72], [.49, -.48], [.72, -.80], [.76, -.33], [1, 0], [.70, .27], [.66, .65], [.44, .40], [.24, .53]]) ctx.lineTo(px * length, py * width);
      } else {
        ctx.bezierCurveTo(length * .36, -width, length * .76, -width * .65, length, 0);
        ctx.bezierCurveTo(length * .69, width * .66, length * .29, width * .72, 0, 0);
      }
      ctx.closePath(); ctx.fill();
      if (!pine) { ctx.strokeStyle = 'rgba(87,107,62,.22)'; ctx.lineWidth = .9; ctx.beginPath(); ctx.moveTo(1, 0); ctx.lineTo(length * .80, 0); ctx.stroke(); }
      ctx.restore();
    };
    stroke(256, 482, 245, 53, pine ? 4.1 : 3.0);
    for (let shoot = 0; shoot < (pine ? 13 : 10); shoot++) for (const side of [-1, 1]) {
      const t = shoot / (pine ? 13 : 10), y = 449 - t * 350 + side * 7;
      const reach = (pine ? 177 * (1 - t * .74) : 164 * Math.sin((t * .76 + .12) * Math.PI)) * (.88 + random() * .20);
      const ex = 251 + side * reach, ey = y - 47 - random() * 32;
      stroke(251, y, ex, ey, pine ? 2.7 : 2.0);
      const pairs = pine ? 14 : 7;
      for (let j = 0; j < pairs; j++) {
        const f = (j + .55) / pairs, px = 251 + (ex - 251) * f, py = y + (ey - y) * f;
        for (const fork of [-1, 1]) {
          const a = Math.atan2(ey - y, ex - 251) + fork * (.46 + random() * .42);
          leaf(px, py, a, pine ? 26 + random() * 13 : 34 + random() * 15, pine ? 3.2 : 16 + random() * 7);
        }
      }
    }
    ctx.restore();
  }
  // Bark's constant UV samples this opaque texel outside the shoots' transparent gutter.
  ctx.fillStyle = '#ffffff'; ctx.fillRect(1016, 1016, 8, 8);
  const texture = new THREE.CanvasTexture(canvas);
  texture.name = 'Vesper maple, cherry and spruce leaf shoots';
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

/** A connected specimen normalized to a seven-metre reference. Low polygon bark and
 * folded shoots preserve the city's crafted angular character without solid canopy boxes. */
export function cityTreeModel(species: TreeSite['species'], variant: number): THREE.BufferGeometry {
  const random = randomSequence(431 + variant * 103 + (species === 'cherry' ? 738 : species === 'spruce' ? 1476 : 0));
  const pine = species === 'spruce', cherry = species === 'cherry', kind = pine ? 3 : cherry ? 2 : 1;
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], colors: number[] = [], detail: number[] = [], indices: number[] = [];
  const color = new THREE.Color(), bark = new THREE.Color(cherry ? 0x716055 : pine ? 0x6c6654 : 0x6b6354);
  function vertex(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, tint: THREE.Color, part: number, tone: number, fall: number, flutter = 0): void {
    positions.push(p.x, p.y, p.z); normals.push(n.x, n.y, n.z); uvs.push(u, v);
    colors.push(tint.r, tint.g, tint.b); detail.push(part, tone, fall, flutter);
  }
  function stem(a: THREE.Vector3, b: THREE.Vector3, radius: number, tip: number, sides = 6): void {
    const direction = b.clone().sub(a).normalize();
    const across = V(Math.abs(direction.y) > .92 ? 1 : 0, Math.abs(direction.y) > .92 ? 0 : 1, 0).cross(direction).normalize();
    const other = direction.clone().cross(across).normalize(), base = positions.length / 3;
    const slope = (radius - tip) / Math.max(.01, a.distanceTo(b));
    for (let k = 0; k <= sides; k++) {
      const angle = k * TAU / sides;
      const edge = across.clone().multiplyScalar(Math.cos(angle)).addScaledVector(other, Math.sin(angle));
      const n = edge.clone().addScaledVector(direction, slope).normalize();
      color.copy(bark).multiplyScalar(.83 + .18 * Math.sin(angle + .9) + .08 * random());
      vertex(a.clone().addScaledVector(edge, radius), n, .996, .004, color, 0, 0, 0);
      vertex(b.clone().addScaledVector(edge, tip), n, .996, .004, color, 0, 0, 0);
      if (k < sides) { const j = base + k * 2; indices.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); }
    }
    const cap = positions.length / 3;
    vertex(b, direction, .996, .004, bark, 0, 0, 0);
    for (let k = 0; k <= sides; k++) {
      const angle = k * TAU / sides;
      const p = b.clone().addScaledVector(across, Math.cos(angle) * tip).addScaledVector(other, Math.sin(angle) * tip);
      vertex(p, direction, .996, .004, bark, 0, 0, 0);
      if (k < sides) indices.push(cap, cap + k + 1, cap + k + 2);
    }
  }
  function shoot(root: THREE.Vector3, angle: number, length: number, width: number, rise: number, roll: number, light: number, part = kind): void {
    const base = positions.length / 3, phase = random(), tone = .25 + random() * .60;
    const across = radial(angle + Math.PI / 2, width / 2, 0), along = radial(angle, length, 0);
    const cell = part === 4 ? 3 : pine ? 2 : cherry ? 1 : 0, u = cell % 2 * .5, v = 1 - Math.floor(cell / 2) * .5;
    for (let row = 0; row < 3; row++) {
      const t = row * .5, center = root.clone().addScaledVector(along, t);
      center.y += rise * t + Math.sin(Math.PI * t) * length * .12;
      for (let col = 0; col < 3; col++) {
        const side = col - 1, p = center.clone().addScaledVector(across, side);
        p.y += side * width * roll - Math.abs(side) * width * .16;
        const n = V(p.x * .22, .72 + t * .38, p.z * .22).normalize();
        color.setScalar(light * (.88 + .12 * t));
        vertex(p, n, u + .012 + col * .238, v - .488 + row * .238, color, part, tone, phase, t);
      }
    }
    for (const j of [0, 1, 3, 4]) indices.push(base + j, base + j + 1, base + j + 3, base + j + 1, base + j + 4, base + j + 3);
  }
  const lean = (variant - 1) * .075;
  const trunk = [V(0, .22, 0), V(.025, .70, -.025), V(lean, 2.25, .055), V(lean * 1.6, pine ? 6.9 : 4.65, -.08)];
  for (let i = 0; i < trunk.length - 1; i++) stem(trunk[i], trunk[i + 1], [.28, .24, .18][i], [.24, .18, pine ? .018 : .09][i], 8);
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5 + variant * .62;
    stem(radial(a, .64 + random() * .15, .215), radial(a, .20, .62 + random() * .20), .09, .12, 5);
  }
  if (pine) {
    for (let tier = 0; tier < 7; tier++) {
      const y = 2.40 + tier * .58, spread = (2.30 - tier * .275) * (variant === 2 ? .88 : 1);
      const count = tier > 4 ? 5 : 6;
      for (let j = 0; j < count; j++) {
        const a = j * TAU / count + tier * 2.399 + random() * .25;
        const start = V(lean * y / 4.65, y, 0), bend = start.clone().add(radial(a, spread * .58, -.12));
        const tip = start.clone().add(radial(a, spread, -.24 + random() * .16));
        stem(start, bend, .070 - tier * .006, .035, 5); stem(bend, tip, .035, .008, 5);
        for (const side of [-1, 1]) shoot(bend, a + side * .37, spread * .76, spread * .61, -.17, side * .14, .67 + tier * .045 + random() * .10);
        shoot(tip, a, spread * .43, spread * .46, .25, -.08, .86 + tier * .02);
      }
    }
    for (let j = 0; j < 4; j++) shoot(V(lean, 6.40, 0), j * TAU / 4, .22, .44, .68, .08, 1.05);
  } else {
    const fork = trunk[2], crownWidth = cherry ? 2.35 : 2.12;
    for (let limb = 0; limb < 9; limb++) {
      const tier = Math.floor(limb / 3), a = limb * 2.399963 + variant * .73 + random() * .30;
      const reach = crownWidth * (1 - tier * .20) * (.90 + random() * .20);
      const rise = 3.55 + tier * .94 + random() * .28;
      const start = fork.clone().lerp(trunk[3], tier * .22);
      const elbow = radial(a, reach * .53, rise - .42), end = radial(a, reach, rise + .20);
      stem(start, elbow, .12 - tier * .016, .065, 6); stem(elbow, end, .065, .028, 5);
      for (let branch = -1; branch <= 1; branch++) {
        const ba = a + branch * (.43 + random() * .18), joint = elbow.clone().lerp(end, branch === 0 ? .73 : .48);
        const tip = joint.clone().add(radial(ba, .57 + random() * .30, .55 + random() * .18));
        stem(joint, tip, .032, .009, 5);
        const light = .70 + tier * .10 + random() * .16;
        for (let fan = -1; fan <= 1; fan++) {
          const sa = ba + fan * .78, length = .91 + random() * .32;
          const base = tip.clone().lerp(joint, fan === 0 ? .17 : .40);
          shoot(base, sa, length, .83 + random() * .28, cherry ? .16 : .36, fan * .18, light);
          if (cherry && fan === 0) shoot(base.clone().add(V(0, .09, 0)), sa + .18, length, 1.08, .26, -.12, light * 1.06, 4);
        }
      }
    }
    const leader = V(lean * 2 + .16, 6.26, -.18);
    stem(trunk[3], leader, .082, .012, 6);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.399 + variant, tip = leader.clone().add(radial(a, .47, -.24 + random() * .19));
      stem(leader.clone().add(V(0, -.34, 0)), tip, .020, .006, 4);
      shoot(tip, a, .78 + random() * .25, .88, .35, .12, 1.04 + random() * .08);
      if (cherry) shoot(tip.clone().add(V(0, .06, 0)), a + .28, .86, .94, .42, -.15, 1.10, 4);
    }
  }
  let top = 0; for (let i = 1; i < positions.length; i += 3) top = Math.max(top, positions[i]);
  const scaleY = (7 - .22) / (top - .22);
  for (let i = 1; i < positions.length; i += 3) positions[i] = .22 + (positions[i] - .22) * scaleY;
  for (let i = 0; i < normals.length; i += 3) {
    const n = V(normals[i], normals[i + 1] / scaleY, normals[i + 2]).normalize(); normals[i] = n.x; normals[i + 1] = n.y; normals[i + 2] = n.z;
  }
  const geometry = new THREE.BufferGeometry(); geometry.name = `${species} / specimen ${variant + 1}`;
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('treeDetail', new THREE.Float32BufferAttribute(detail, 4));
  geometry.setIndex(indices); geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  return geometry;
}
