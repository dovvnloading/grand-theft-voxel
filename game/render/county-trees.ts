import * as THREE from 'three';
import { landNoise, type CountyPlant } from '../county-land';
import type { Season } from '../climate';

type Species = CountyPlant['kind'];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const around = (a: number, r: number, y: number) => V(Math.cos(a) * r, y, Math.sin(a) * r);
const TAU = Math.PI * 2;
const GOLDEN_ANGLE = 2.399963;

/** Species sprays, fissured bark and orchard blossom share one cutout material. */
function foliageAtlas(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 512;
  const c = canvas.getContext('2d')!;
  for (let cell = 0; cell < 5; cell++) {
    c.save(); c.translate((cell % 4) * 256, Math.floor(cell / 4) * 256);
    c.beginPath(); c.rect(6, 6, 244, 244); c.clip();
    const pine = cell === 1, willow = cell === 2, apple = cell === 3, hedge = cell === 4;
    const noise = (n: number) => landNoise(n + 17, cell + 42);
    const twig = (x: number, y: number, ex: number, ey: number, width: number) => {
      c.strokeStyle = pine ? '#958e70' : '#aba08a'; c.lineWidth = width;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + ex) * .5 + 3, (y + ey) * .5, ex, ey); c.stroke();
    };
    const leaf = (x: number, y: number, angle: number, length: number, width: number, n: number) => {
      c.save(); c.translate(x, y); c.rotate(angle);
      c.beginPath(); c.moveTo(0, 0);
      if (cell === 0) {
        // The lobed outline reads as oak instead of a fern stamped across a card.
        for (const side of [-1, 1]) {
          if (side === 1) c.lineTo(length, 0);
          const start = side === -1 ? 1 : 5, end = side === -1 ? 6 : 0;
          for (let j = start; j !== end; j += side === -1 ? 1 : -1) {
            const t = j / 6, lx = length * t, ly = side * width * Math.sin(Math.PI * t);
            c.quadraticCurveTo(lx - side * length * .08, ly * 1.35, lx, ly * .65);
          }
        }
      } else {
        c.quadraticCurveTo(length * .34, -width, length, 0);
        c.quadraticCurveTo(length * .53, width * .87, 0, 0);
      }
      c.closePath();
      c.fillStyle = ['#dce3c8', '#f1edcf', '#c1cfb2', '#e4e7ca', '#b7c5aa', '#d4dbba'][n % 6]; c.fill();
      if (!pine) {
        c.strokeStyle = '#a9b798'; c.lineWidth = .65;
        c.beginPath(); c.moveTo(1, 0); c.lineTo(length * .86, 0); c.stroke();
      }
      c.restore();
    };
    twig(128, 243, 125, 14, pine ? 3.1 : 2.4);
    const pairs = pine ? 11 : willow ? 8 : hedge ? 6 : 5;
    for (let i = 0; i < pairs; i++) for (const side of [-1, 1]) {
      const t = (i + .6) / pairs, cy = 229 - 195 * t + (side > 0 ? 9 : 0);
      const span = (pine ? 92 * (1 - t * .68) : 90 * Math.sin(Math.PI * (t * .78 + .09))) * (.86 + noise(i * 3 + side) * .21);
      const ex = 126 + side * span, ey = cy - (willow ? 29 : 40) - 10 * noise(i + 20);
      twig(127, cy, ex, ey, pine ? 1.5 : 1.2);
      const count = pine ? 11 : willow ? 6 : hedge ? 5 : 4;
      for (let j = 0; j < count; j++) {
        const f = (j + .42) / count, x = 127 + (ex - 127) * f, y = cy + (ey - cy) * f;
        for (const fork of [-1, 1]) {
          const n = i * 23 + j * 3 + (fork + 1), variation = .78 + noise(n) * .35;
          const a = Math.atan2(ey - cy, ex - 127) + fork * (.56 + .22 * f + noise(n + 9) * .19);
          leaf(x, y, a, (pine ? 18 : willow ? 31 : apple ? 30 : hedge ? 23 : 34) * variation,
            (pine ? 2.8 : willow ? 4.6 : apple ? 14 : hedge ? 11 : 15) * variation, n);
        }
      }
      if (!pine) leaf(ex, ey, Math.atan2(ey - cy, ex - 127), willow ? 29 : 26, willow ? 4 : 12, i + 2);
    }
    c.restore();
  }
  // Bark occupies an opaque cell; ring UVs follow the actual trunk and boughs.
  c.save(); c.translate(256, 256); c.fillStyle = '#b8b1a0'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 85; i++) {
    const x = landNoise(i, 81) * 256, y = landNoise(i, 53) * 256;
    c.strokeStyle = i % 3 ? '#989583' : '#d1c7af'; c.lineWidth = .6 + landNoise(i, 23) * 2.2;
    c.beginPath(); c.moveTo(x, y - 45); c.lineTo(x + 2.6, y - 13); c.lineTo(x - 1.8, y + 18); c.lineTo(x + 1.2, y + 49); c.stroke();
  }
  c.restore();
  c.save(); c.translate(512, 256);
  for (let i = 0; i < 7; i++) {
    const a = i * GOLDEN_ANGLE, r = 21 + i * 9, x = 128 + Math.cos(a) * r, y = 126 + Math.sin(a) * r;
    for (let petal = 0; petal < 5; petal++) {
      const p = petal * TAU / 5; c.fillStyle = petal % 2 ? '#fff1e3' : '#e3b8ac';
      c.beginPath(); c.ellipse(x + Math.cos(p) * 11, y + Math.sin(p) * 11, 12, 8, p, 0, TAU); c.fill();
    }
    c.fillStyle = '#ddc786'; c.beginPath(); c.arc(x, y, 4, 0, TAU); c.fill();
  }
  c.restore();
  c.fillStyle = '#fff'; c.fillRect(768, 256, 256, 256);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return map;
}

/** Four reusable, asymmetric skeletons per species, with foliage attached to real forks. */
function specimen(kind: Species, variant: number): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], colors: number[] = [], indices: number[] = [], nature: number[] = [];
  const pine = kind === 'pine', willow = kind === 'willow', apple = kind === 'apple', hedge = kind === 'hedge';
  const h = pine ? 9.8 : willow ? 7.1 : apple ? 4.25 : hedge ? 1.8 : 7.5;
  const radius = pine ? 3.05 : willow ? 3.6 : apple ? 2.15 : hedge ? 1.55 : 3.45;
  const random = (n: number) => landNoise(n + 31, variant * 17 + (pine ? 8 : willow ? 16 : apple ? 24 : hedge ? 32 : 40));
  const phase = variant * 1.47 + random(5), lean = around(phase, h * (.018 + random(1) * .022), 0);
  const cell = pine ? 1 : willow ? 2 : apple ? 3 : hedge ? 4 : 0;
  const bark = new THREE.Color(pine ? 0x77694f : willow ? 0x716f5b : apple ? 0x796b59 : hedge ? 0x6e6651 : 0x7b715c);
  const palette = pine ? [0x658264, 0x7e996e, 0x97ad7b] : willow ? [0x95a777, 0xacbb88, 0xc0c99a]
    : apple ? [0x809451, 0x99a75d, 0xb1b56e] : hedge ? [0x7c904d, 0x94a65b, 0xa9b56e] : [0x85954f, 0xa1ae66, 0xb9be7d];
  const leafColors = palette.map(color => new THREE.Color(color));
  // part: 0 wood, 1 deciduous leaves, 2 evergreen needles, 3 fruit, 4 blossom.
  function vertex(p: THREE.Vector3, u: number, v: number, tint: THREE.Color, part = 0, flutter = 0): number {
    const index = positions.length / 3;
    positions.push(p.x, p.y, p.z); uvs.push(u, v); colors.push(tint.r, tint.g, tint.b);
    nature.push(part, Math.max(0, p.y / h) ** 2 * h * .022, flutter);
    return index;
  }
  function stem(a: THREE.Vector3, b: THREE.Vector3, baseRadius: number, tipRadius: number): void {
    const axis = b.clone().sub(a); if (axis.lengthSq() < .00001) return;
    axis.normalize();
    const across = (Math.abs(axis.z) > .93 ? V(1, 0, 0) : V(0, 0, 1)).cross(axis).normalize();
    const other = axis.clone().cross(across), base = positions.length / 3, sides = 7;
    for (let k = 0; k <= sides; k++) {
      const angle = k * TAU / sides, radial = across.clone().multiplyScalar(Math.cos(angle)).addScaledVector(other, Math.sin(angle));
      const tint = bark.clone().multiplyScalar(.89 + .14 * Math.sin(angle + .7));
      const u = .25 + .012 + k / sides * .226;
      vertex(a.clone().addScaledVector(radial, baseRadius), u, .025, tint);
      vertex(b.clone().addScaledVector(radial, tipRadius), u, .475, tint);
      if (k < sides) { const j = base + k * 2; indices.push(j, j + 2, j + 1, j + 2, j + 3, j + 1); }
    }
    const cap = vertex(b, .375, .25, bark);
    for (let k = 0; k < sides; k++) indices.push(cap, base + k * 2 + 1, base + (k + 1) * 2 + 1);
  }
  function spray(root: THREE.Vector3, a: number, length: number, width: number, rise: number, droop: number,
    tint: THREE.Color, roll = 0, atlasCell = cell, part = pine ? 2 : 1): void {
    const base = positions.length / 3, side = around(a + Math.PI / 2, width * .5, 0), dir = around(a, length, 0);
    const u = (atlasCell % 4) * .25, v = 1 - Math.floor(atlasCell / 4) * .5;
    for (let row = 0; row < 3; row++) {
      const t = row * .5, center = root.clone().addScaledVector(dir, t);
      center.y += rise * t - droop * t * t;
      for (let col = 0; col < 3; col++) {
        const sideT = col - 1, p = center.clone().addScaledVector(side, sideT);
        p.y += sideT * width * roll - Math.abs(sideT) * width * .10;
        vertex(p, u + .007 + .118 * col, v - .486 + .236 * row,
          tint.clone().multiplyScalar(.88 + .15 * t), part, t * .035 + Math.abs(sideT) * .008);
      }
    }
    for (const j of [0, 1, 3, 4]) indices.push(base + j, base + j + 1, base + j + 3, base + j + 1, base + j + 4, base + j + 3);
  }
  function cluster(root: THREE.Vector3, a: number, scale: number, seed: number): void {
    // Small overlapping sprays follow different pitched planes: no flat canopy discs.
    for (let side = -1; side <= 2; side++) {
      const angle = side === 2 ? a + Math.PI + .19 : a + side * (.79 + random(seed + 4) * .22);
      const len = scale * (.82 + random(seed + side + 21) * .35);
      spray(root, angle, len, len * (hedge ? .94 : .82), len * (.52 + random(seed + side) * .22),
        len * .30, leafColors[(seed + side + 6) % 3], side * .17);
    }
  }
  const trunkRadius = hedge ? .10 : apple ? .24 : pine ? .31 : .39;
  const trunk: THREE.Vector3[] = [V(0, 0, 0), lean.clone().multiplyScalar(.14).setY(h * .13),
    lean.clone().multiplyScalar(.55).setY(h * .34), lean.clone().setY(h * (pine ? .59 : .55))];
  if (pine) trunk.push(lean.clone().multiplyScalar(1.17).setY(h * .83), lean.clone().multiplyScalar(1.21).setY(h));
  for (let i = 1; i < trunk.length; i++) {
    const fraction = trunk[i].y / h;
    stem(trunk[i - 1], trunk[i], trunkRadius * (i === 1 ? 1.58 : 1.05 - trunk[i - 1].y / h * .88),
      trunkRadius * Math.max(.045, 1.05 - fraction * .98));
  }
  const trunkAt = (height: number): THREE.Vector3 => {
    const y = Math.min(height, trunk.at(-1)!.y);
    for (let i = 1; i < trunk.length; i++) if (y <= trunk[i].y) {
      return trunk[i - 1].clone().lerp(trunk[i], (y - trunk[i - 1].y) / (trunk[i].y - trunk[i - 1].y));
    }
    return trunk.at(-1)!.clone();
  };
  if (!hedge) for (let i = 0; i < 5; i++) {
    const a = phase + i * TAU / 5, root = around(a, trunkRadius * (2.3 + random(i) * 1.2), .025);
    stem(root, trunk[1].clone().multiplyScalar(.45).setY(h * .055), trunkRadius * .16, trunkRadius * .35);
  }
  function fruit(anchor: THREE.Vector3, n: number): void {
    const p = anchor.clone().add(V(.035, -.14, -.015)), s = .085 + random(n) * .035;
    stem(anchor, p, .009, .007);
    const base = positions.length / 3, tint = new THREE.Color(n % 3 ? 0xc46a45 : 0xcfa154);
    for (const [dx, dy, dz] of [[0, s, 0], [s, 0, 0], [0, 0, s], [-s, 0, 0], [0, 0, -s], [0, -s, 0]]) {
      vertex(p.clone().add(V(dx, dy, dz)), .875, .25, tint, 3);
    }
    for (let j = 0; j < 4; j++) { const next = (j + 1) % 4; indices.push(base, base + 1 + next, base + 1 + j, base + 5, base + 1 + j, base + 1 + next); }
    spray(anchor, n * GOLDEN_ANGLE, .40, .42, .16, .04, new THREE.Color(0xffffff), .1, 6, 4);
  }
  if (pine) {
    // Uneven whorls, rising tips and a slender leader preserve a conifer silhouette.
    for (let level = 0; level < 8; level++) {
      const count = level < 3 ? 7 : level < 6 ? 6 : 5;
      for (let i = 0; i < count; i++) {
        const n = level * 19 + i, a = phase + i * TAU / count + level * 1.91 + random(n) * .36;
        const y = h * (.24 + level * .09 + (random(n + 8) - .5) * .035);
        const reach = radius * (1 - level * .112) * (.80 + random(n + 40) * .25);
        const start = trunkAt(y), elbow = start.clone().add(around(a, reach * .55, -.10 - reach * .12));
        const end = start.clone().add(around(a, reach, -.04 + reach * .08));
        stem(start, elbow, .070 * (1 - level * .07), .035); stem(elbow, end, .035, .012);
        for (const side of [-1, 0, 1]) {
          const at = start.clone().lerp(end, side === 0 ? .34 : .53), angle = a + side * .56;
          spray(at, angle, reach * .80, reach * .63, reach * .23, reach * .30,
            leafColors[(level + i + side + 3) % 3], side * .14);
        }
      }
    }
    for (let i = 0; i < 3; i++) spray(trunkAt(h * .88), phase + i * TAU / 3, .55, .67, h * .13, .09, leafColors[2], .08);
    for (let i = 0; i < 3; i++) {
      const start = trunkAt(h * (.13 + i * .035)), end = start.clone().add(around(phase + i * 2.1, .48, -.13));
      stem(start, end, .035, .012);
    }
  } else if (willow) {
    // Crowns arch outward from a low split, then fine sprays hang below the boughs.
    for (let b = 0; b < 6; b++) {
      const a = phase + b * GOLDEN_ANGLE, start = trunkAt(h * (.28 + b * .037));
      const elbow = around(a, radius * (.34 + random(b) * .12), h * (.70 + random(b + 8) * .11)).add(V(lean.x, 0, lean.z));
      stem(start, elbow, .17 - b * .011, .065);
      cluster(elbow, a, radius * .39, b * 7);
      for (let j = -1; j <= 1; j++) {
        const angle = a + j * .52, end = elbow.clone().add(around(angle, radius * (.34 + random(b * 5 + j) * .13), -.18 + j * .17));
        stem(elbow, end, .06, .019);
        spray(elbow, angle, radius * .56, radius * .48, .55, .85, leafColors[(b + 3 + j) % 3], j * .11);
        for (let curtain = 0; curtain < 2; curtain++) {
          const origin = elbow.clone().lerp(end, .61 + curtain * .34), length = .34 + random(b * 9 + j + curtain) * .45;
          const drop = 1.9 + random(b * 13 + j + curtain) * 1.45;
          spray(origin, angle + (curtain ? .34 : -.25), length, .78 + random(b + j + 9) * .36, .15, drop,
            leafColors[(b + curtain + 1) % 3], curtain ? .22 : -.16);
        }
      }
    }
  } else if (hedge) {
    for (let b = 0; b < 7; b++) {
      const a = phase + b * GOLDEN_ANGLE, start = trunkAt(h * .18);
      const end = around(a, radius * (.42 + random(b) * .23), h * (.49 + random(b + 17) * .25));
      stem(start, end, .055, .014); cluster(end, a, radius * (.55 + random(b + 8) * .17), b * 6);
    }
    cluster(trunk.at(-1)!, phase, radius * .67, 57);
  } else {
    const count = apple ? 4 : 5;
    for (let b = 0; b < count; b++) {
      const a = phase + b * GOLDEN_ANGLE + random(b + 17) * .25, start = trunkAt(h * (.28 + b * .052));
      const elbow = around(a, radius * (.40 + random(b) * .14), h * (.55 + random(b + 8) * .12)).add(V(lean.x, 0, lean.z));
      stem(start, elbow, (apple ? .12 : .18) * (1 - b * .075), apple ? .055 : .078);
      cluster(elbow, a + .21, radius * .42, b * 9);
      for (let j = -1; j <= 1; j++) {
        const angle = a + j * (.54 + random(b * 5 + j + 20) * .23);
        const end = elbow.clone().add(around(angle, radius * (.35 + random(b * 7 + j + 22) * .20), h * (.11 + random(b * 4 + j + 28) * .12)));
        stem(elbow, end, apple ? .05 : .07, .021);
        cluster(end, angle, radius * (apple ? .49 : .48), b * 13 + j + 1);
        const twig = end.clone().add(around(angle + .18, radius * .23, h * .10));
        stem(end, twig, .020, .008);
        if (apple) { fruit(end, b * 7 + j + 1); fruit(end.clone().lerp(twig, .72), b * 9 + j + 8); }
      }
    }
    const leader = trunk.at(-1)!.clone().add(around(phase + 1.7, radius * .22, h * .26));
    stem(trunk.at(-1)!, leader, apple ? .070 : .11, .025);
    for (let j = 0; j < 3; j++) {
      const end = leader.clone().add(around(phase + j * TAU / 3, radius * .23, h * (.04 + random(j) * .06)));
      stem(leader, end, .025, .010); cluster(end, phase + j * TAU / 3, radius * .40, 60 + j * 6);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('countyNature', new THREE.Float32BufferAttribute(nature, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals(); geometry.computeBoundingSphere();
  // The GPU bends vertices; static frustum bounds must include the widest gust.
  geometry.boundingSphere!.radius += .65;
  return geometry;
}

export function countyGrove(plants: readonly CountyPlant[]) {
  const map = foliageAtlas();
  const material = new THREE.MeshLambertMaterial({ map, alphaTest: .36, vertexColors: true, side: THREE.DoubleSide });
  const depth = new THREE.MeshDepthMaterial({ map, alphaTest: .36, side: THREE.DoubleSide, depthPacking: THREE.RGBADepthPacking });
  const distance = new THREE.MeshDistanceMaterial({ map, alphaTest: .36, side: THREE.DoubleSide });
  const uniforms = { countyTime: { value: 0 }, countyWind: { value: .2 }, countySeason: { value: new THREE.Vector3(1, 0, 0) } };
  for (const m of [material, depth, distance]) {
    m.name = 'Bellwether living foliage';
    m.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = `attribute vec3 countyNature;
uniform float countyTime;
uniform float countyWind;
varying float vCountyPart;
varying float vCountyVariation;
` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
vec2 countyOrigin = vec2(0.0);
#ifdef USE_INSTANCING
  countyOrigin = instanceMatrix[3].xz;
#endif
float countyPhase = dot(countyOrigin, vec2(.071, .113));
float countyGust = sin(countyTime * .91 + countyPhase) + .32 * sin(countyTime * 1.73 + countyPhase * .73);
float countyFlutter = sin(countyTime * 3.1 + position.y * 1.4 + countyPhase);
transformed.x += countyWind * (countyGust * countyNature.y + countyFlutter * countyNature.z);
transformed.z += countyWind * (.47 * sin(countyTime * .77 + countyPhase + .8) * countyNature.y + countyFlutter * countyNature.z * .38);
vCountyPart = countyNature.x;
vCountyVariation = .5 + .5 * sin(countyPhase * 2.7);
`);
      shader.fragmentShader = `uniform vec3 countySeason;
varying float vCountyPart;
varying float vCountyVariation;
` + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', `
if (vCountyPart > .5 && vCountyPart < 1.5) diffuseColor.a *= 1.0 - countySeason.y;
if (vCountyPart > 2.5 && vCountyPart < 3.5) diffuseColor.a *= (1.0 - countySeason.y) * (1.0 - countySeason.z);
if (vCountyPart > 3.5) diffuseColor.a *= countySeason.z;
#include <alphatest_fragment>
`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
if (vCountyPart > .5 && vCountyPart < 1.5) {
  vec3 countyAutumn = mix(vec3(1.15, .96, .66), vec3(1.63, .72, .37), vCountyVariation);
  diffuseColor.rgb *= mix(vec3(1.0), countyAutumn, countySeason.x);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(.94, 1.10, .89), countySeason.z);
}
`);
    };
    m.customProgramCacheKey = () => 'bellwether-living-foliage-v2';
  }
  const group = new THREE.Group(), shapes = new Map<string, THREE.BufferGeometry>(), tiles = new Map<string, CountyPlant[]>();
  group.name = 'Bellwether tree crowns';
  for (const plant of plants) {
    const variant = Math.min(3, Math.floor(landNoise(plant.x + 19, plant.z - 23) * 4)), model = plant.kind + variant;
    if (!shapes.has(model)) shapes.set(model, specimen(plant.kind, variant));
    const tile = model + '/' + Math.floor(plant.x / 96) + '/' + Math.floor(plant.z / 96);
    const list = tiles.get(tile); if (list) list.push(plant); else tiles.set(tile, [plant]);
  }
  const transform = new THREE.Object3D(), tint = new THREE.Color(), meshes: THREE.InstancedMesh[] = [];
  for (const [key, list] of tiles) {
    const mesh = new THREE.InstancedMesh(shapes.get(key.split('/')[0])!, material, list.length);
    mesh.name = `county-foliage:${key}`;
    list.forEach((plant, i) => {
      const aspect = .94 + landNoise(plant.x + 7, plant.z) * .12;
      transform.position.set(plant.x, 0, plant.z); transform.rotation.y = landNoise(plant.z, plant.x) * TAU;
      transform.scale.set(plant.size * aspect, plant.size * (.92 + .15 * landNoise(plant.z, 31)), plant.size / aspect);
      transform.updateMatrix(); mesh.setMatrixAt(i, transform.matrix);
      mesh.setColorAt(i, tint.setRGB(1, 1, 1).multiplyScalar(.92 + landNoise(plant.x, plant.z + 55) * .14));
    });
    mesh.customDepthMaterial = depth; mesh.customDistanceMaterial = distance;
    mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere();
    group.add(mesh); meshes.push(mesh);
  }
  let lastTime: number | undefined;
  const targetSeason = new THREE.Vector3();
  return {
    group,
    update(time: number, wind: number, season: Season): void {
      uniforms.countyTime.value = time;
      uniforms.countyWind.value = Math.min(1.4, Math.max(0, wind));
      targetSeason.set(Number(season === 'autumn'), Number(season === 'winter'), Number(season === 'spring'));
      if (lastTime === undefined || time <= lastTime) uniforms.countySeason.value.copy(targetSeason);
      else uniforms.countySeason.value.lerp(targetSeason, 1 - Math.exp(-Math.min(1, time - lastTime) * 1.4));
      lastTime = time;
    },
    dispose(): void {
      for (const mesh of meshes) mesh.dispose(); for (const geometry of shapes.values()) geometry.dispose();
      material.dispose(); depth.dispose(); distance.dispose(); map.dispose();
    },
  };
}
