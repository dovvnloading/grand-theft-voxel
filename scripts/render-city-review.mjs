/**
 * Reproducible CPU review of the production city's geometry.
 *
 * node --import tsx scripts/render-city-review.mjs --output /absolute/output
 *   [--source /absolute/checkout] [--label "Before"] [--scene rail-crossing]
 *
 * This does NOT start a browser or render WebGL. Material colours, vertex
 * profiles and object transforms come from createCity. Textures, shader
 * finishes, weather, gameplay and the production lighting are not evaluated.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateSync } from 'node:zlib';
import * as THREE from 'three';

const scriptPath = fileURLToPath(import.meta.url), checkout = resolve(dirname(scriptPath), '..');
const args = new Map();
for (let i = 2; i < process.argv.length; i += 2) {
  const key = process.argv[i], value = process.argv[i + 1];
  if (!['--source', '--output', '--label', '--scene'].includes(key) || !value) {
    throw new Error('Usage: node --import tsx scripts/render-city-review.mjs --output <directory> [--source <checkout>] [--label <label>] [--scene <id>]');
  }
  args.set(key, value);
}
const source = resolve(args.get('--source') ?? checkout);
const output = resolve(args.get('--output') ?? join(checkout, 'artifacts/city-review'));
const label = args.get('--label') ?? 'Current source';
const scenes = [
  { id: 'rail-crossing', title: 'Rail crossing', x: 320, z: -337.5, viewHeight: 60 },
  { id: 'switchyard', title: 'Switchyard streets', x: 400, z: -257.5, viewHeight: 115 },
  { id: 'rook-venn-driveway', title: 'Rook and Venn driveway', x: -80, z: 44, viewHeight: 72 },
  { id: 'harbor', title: 'Harbor access and piers', x: -83, z: 112, viewHeight: 85 },
  { id: 'blackglass', title: 'Blackglass streets', x: 320, z: -520, viewHeight: 120 },
  { id: 'low-ward', title: 'Low Ward streets', x: -80, z: -280, viewHeight: 120 },
  { id: 'crown-hill', title: 'Crown Hill gardens and terraces', x: -80, z: -640, viewHeight: 120 },
  { id: 'municipal-core', title: 'Municipal Core civic streets', x: -160, z: -480, viewHeight: 120 },
  { id: 'freighter', title: 'Harbor freighter and quay', x: -35, z: 157, viewHeight: 90 },
].filter(scene => !args.has('--scene') || scene.id === args.get('--scene'));
if (!scenes.length) throw new Error('Unknown --scene. Use rail-crossing, switchyard, rook-venn-driveway, harbor, blackglass, low-ward, crown-hill, municipal-core or freighter.');
mkdirSync(output, { recursive: true });

// The city constructs CanvasTextures for signs. These no-op drawing methods
// let construction finish; every textured mesh is omitted from the review.
const context = {
  beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, stroke() {}, bezierCurveTo() {}, arc() {}, ellipse() {}, fill() {}, rotate() {},
  fillRect() {}, strokeRect() {}, save() {}, restore() {}, translate() {}, scale() {}, fillText() {},
  measureText: value => ({ width: value.length * 50 }),
  createRadialGradient: () => ({ addColorStop() {} }),
};
const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
Object.defineProperty(globalThis, 'document', { configurable: true, value: {
  createElement: () => ({ width: 0, height: 0, getContext: () => context }),
} });
const { createCity } = await import(pathToFileURL(join(source, 'game/render/city.ts')).href);
const { cityUniforms } = await import(pathToFileURL(join(source, 'game/render/city-surfaces.ts')).href);
const scene = new THREE.Scene(), uniforms = cityUniforms();
uniforms.uBare.value = 0;
const city = createCity(scene, uniforms);
scene.updateMatrixWorld(true);
if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument);
else Reflect.deleteProperty(globalThis, 'document');

const records = [], skipped = { hiddenMeshes: 0, transparentMeshes: 0, texturedMeshes: 0, shaderMeshes: 0 };
const transforms = new THREE.Matrix4(), matrix = new THREE.Matrix4(), instanceColor = new THREE.Color();
let clippedProfiles = 0, roofProfiles = 0;
scene.traverse(object => {
  if (!object.isMesh) return;
  for (let parent = object; parent; parent = parent.parent) if (!parent.visible) { skipped.hiddenMeshes++; return; }
  const material = object.material;
  if (Array.isArray(material)) throw new Error(`Multi-material mesh is not supported: ${object.name}`);
  if (material.transparent) { skipped.transparentMeshes++; return; }
  if (material.isShaderMaterial) { skipped.shaderMeshes++; return; }
  if (material.map) { skipped.texturedMeshes++; return; }
  if (!material.color) throw new Error(`Mesh has no reviewable base colour: ${object.name}`);
  const geometry = object.geometry;
  geometry.computeBoundingBox();
  const extent = geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(.5);
  const localCenter = geometry.boundingBox.getCenter(new THREE.Vector3());
  const profile = geometry.getAttribute('cityProfile'), plan = geometry.getAttribute('cityPlan');
  const finish = geometry.getAttribute('cityFinish');
  for (let i = 0; i < (object.isInstancedMesh ? object.count : 1); i++) {
    if (object.isInstancedMesh) { object.getMatrixAt(i, transforms); matrix.multiplyMatrices(object.matrixWorld, transforms); }
    else matrix.copy(object.matrixWorld);
    const elements = matrix.toArray(), center = localCenter.clone().applyMatrix4(matrix);
    const rx = Math.abs(elements[0]) * extent.x + Math.abs(elements[4]) * extent.y + Math.abs(elements[8]) * extent.z;
    const ry = Math.abs(elements[1]) * extent.x + Math.abs(elements[5]) * extent.y + Math.abs(elements[9]) * extent.z;
    const rz = Math.abs(elements[2]) * extent.x + Math.abs(elements[6]) * extent.y + Math.abs(elements[10]) * extent.z;
    const color = material.color.clone();
    if (object.isInstancedMesh && object.instanceColor) { object.getColorAt(i, instanceColor); color.multiply(instanceColor); }
    const shape = profile ? [profile.getX(i), profile.getY(i), profile.getZ(i), profile.getW(i)] : null;
    const planAxis = plan?.getX(i) ?? 0;
    if (shape && (shape[0] !== 1 || shape[1] !== 1)) { if (Math.abs(planAxis) === 1) clippedProfiles++; else roofProfiles++; }
    records.push({
      id: records.length, geometry, elements, color: [color.r, color.g, color.b], emissive: material.emissiveIntensity ?? 0,
      castShadow: object.castShadow, shape, planAxis, bare: finish?.getX(i) === 8 ? uniforms.uBare.value : 0,
      minX: center.x - rx, maxX: center.x + rx, minY: center.y - ry, maxY: center.y + ry,
      minZ: center.z - rz, maxZ: center.z + rz,
    });
  }
});

// Exact CPU counterpart of shapeCityVertex, including normalized Int8 profile
// values. Reshaping before the instance/world matrices preserves clipped plans.
function vertex(record, index) {
  const positions = record.geometry.getAttribute('position');
  let x = positions.getX(index), y = positions.getY(index), z = positions.getZ(index);
  if (record.shape) {
    const [sx, sz, ox, oz] = record.shape;
    if (record.planAxis === 3) y = y * sz + z * oz;
    else if (record.planAxis === -3) z = z * sz + y * oz;
    else if (Math.abs(record.planAxis) === 1) {
      const t = z * record.planAxis + .5;
      x += (x * sx + ox * .5 - x) * t;
    } else {
      const t = y + .5;
      if (record.planAxis === 2) x *= z + .5;
      x += (x * sx + ox * .5 - x) * t;
      z += (z * sz + oz * .5 - z) * t;
    }
  }
  const bare = 1 - .86 * record.bare;
  x *= bare; y *= bare; z *= bare;
  const m = record.elements;
  return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
}

const imageWidth = 1200, imageHeight = 800, header = 72, footer = 36, viewPixels = imageHeight - header - footer;
const camera = new THREE.Vector3(0, 150, 64).normalize();
const cameraRight = new THREE.Vector3(1, 0, 0), cameraUp = new THREE.Vector3().crossVectors(camera, cameraRight).normalize();
const sun = new THREE.Vector3(-.55, 1, .35).normalize();
const sunRight = new THREE.Vector3(sun.z, 0, -sun.x).normalize();
const sunUp = new THREE.Vector3().crossVectors(sun, sunRight).normalize();
const shadowSize = 1536;
const dot = (v, axis) => v[0] * axis.x + v[1] * axis.y + v[2] * axis.z;
const srgb = value => Math.round(255 * Math.max(0, Math.min(1, value <= .0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - .055)));

function trianglesFor(selected) {
  const triangles = [];
  for (const record of selected) {
    const positions = record.geometry.getAttribute('position'), indices = record.geometry.index;
    const vertices = Array.from({ length: positions.count }, (_, i) => vertex(record, i));
    for (let i = 0, end = indices?.count ?? positions.count; i < end; i += 3) {
      const points = [0, 1, 2].map(j => vertices[indices ? indices.getX(i + j) : i + j]);
      const a = points[0], b = points[1], c = points[2];
      const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
      const length = Math.hypot(...n);
      if (length < 1e-10) continue;
      n[0] /= length; n[1] /= length; n[2] /= length;
      triangles.push({ points, normal: n, color: record.color, emissive: record.emissive, castShadow: record.castShadow, solidId: record.id });
    }
  }
  return triangles;
}

function rasterTriangle(points, width, height, pixel) {
  const [a, b, c] = points;
  const divisor = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
  if (Math.abs(divisor) < 1e-10) return false;
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(width - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
  const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(height - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
  if (x1 < x0 || y1 < y0) return false;
  const du = (b[1] - c[1]) / divisor, dv = (c[1] - a[1]) / divisor;
  for (let y = y0; y <= y1; y++) {
    let u = ((b[1] - c[1]) * (x0 + .5 - c[0]) + (c[0] - b[0]) * (y + .5 - c[1])) / divisor;
    let v = ((c[1] - a[1]) * (x0 + .5 - c[0]) + (a[0] - c[0]) * (y + .5 - c[1])) / divisor;
    for (let x = x0; x <= x1; x++, u += du, v += dv) {
      const w = 1 - u - v;
      if (u >= -.00001 && v >= -.00001 && w >= -.00001) pixel(x, y, u, v, w);
    }
  }
  return true;
}

function renderCrop(crop) {
  const viewWidth = crop.viewHeight * imageWidth / viewPixels, reach = crop.viewHeight / camera.y / 2 + 60;
  const selected = records.filter(r => r.maxX >= crop.x - viewWidth / 2 - 55 && r.minX <= crop.x + viewWidth / 2 + 55
    && r.maxZ >= crop.z - reach - 55 && r.minZ <= crop.z + reach + 55);
  const triangles = trianglesFor(selected);
  const focus = [crop.x, 0, crop.z], cameraFocus = dot(focus, camera), upFocus = dot(focus, cameraUp);
  const sunFocus = [dot(focus, sunRight), dot(focus, sunUp), dot(focus, sun)];
  const shadowRadius = Math.hypot(viewWidth, crop.viewHeight) * .65 + 60;
  const shadowScale = shadowSize / (shadowRadius * 2), scale = viewPixels / crop.viewHeight;
  const shadowDepth = new Float32Array(shadowSize * shadowSize).fill(-Infinity);
  const shadowSolid = new Int32Array(shadowSize * shadowSize).fill(-1);
  const shadowProject = p => [(dot(p, sunRight) - sunFocus[0]) * shadowScale + shadowSize / 2,
    (sunFocus[1] - dot(p, sunUp)) * shadowScale + shadowSize / 2, dot(p, sun) - sunFocus[2]];
  let shadowTriangles = 0;
  for (const triangle of triangles) {
    if (!triangle.castShadow || dot(triangle.normal, sun) < .0001) continue;
    const p = triangle.points.map(shadowProject);
    if (rasterTriangle(p, shadowSize, shadowSize, (x, y, u, v, w) => {
      const value = u * p[0][2] + v * p[1][2] + w * p[2][2], index = y * shadowSize + x;
      if (value > shadowDepth[index]) { shadowDepth[index] = value; shadowSolid[index] = triangle.solidId; }
    })) shadowTriangles++;
  }
  const pixels = new Uint8Array(imageWidth * imageHeight * 4);
  // Double precision and a sub-millimetre tie tolerance keep coplanar triangles
  // from producing CPU rounding patterns that could be mistaken for textures.
  const depth = new Float64Array(imageWidth * viewPixels).fill(-Infinity);
  for (let i = 0; i < pixels.length; i += 4) { pixels[i] = 31; pixels[i + 1] = 48; pixels[i + 2] = 57; pixels[i + 3] = 255; }
  let visibleTriangles = 0;
  for (const triangle of triangles) {
    if (dot(triangle.normal, camera) < .0001) continue;
    const p = triangle.points.map(v => [(v[0] - crop.x) * scale + imageWidth / 2,
      (upFocus - dot(v, cameraUp)) * scale + viewPixels / 2, dot(v, camera) - cameraFocus]);
    const light = Math.max(0, dot(triangle.normal, sun));
    const shadowPoints = triangle.points.map(shadowProject);
    const ambient = .42 + .11 * Math.max(0, triangle.normal[1]), direct = .39 * light;
    const glow = Math.min(.34, triangle.emissive * .18);
    if (rasterTriangle(p, imageWidth, viewPixels, (x, y, u, v, w) => {
      const index = y * imageWidth + x, value = u * p[0][2] + v * p[1][2] + w * p[2][2];
      if (value <= depth[index] + 1e-7) return;
      depth[index] = value;
      const sx = u * shadowPoints[0][0] + v * shadowPoints[1][0] + w * shadowPoints[2][0];
      const sy = u * shadowPoints[0][1] + v * shadowPoints[1][1] + w * shadowPoints[2][1];
      const sz = u * shadowPoints[0][2] + v * shadowPoints[1][2] + w * shadowPoints[2][2];
      let occluded = 0, samples = 0;
      if (triangle.emissive < .2 && sx > 1 && sy > 1 && sx < shadowSize - 2 && sy < shadowSize - 2) {
        const ix = Math.floor(sx), iy = Math.floor(sy);
        const bias = .04 + .75 / shadowScale * Math.sqrt(Math.max(0, 1 - light * light)) / Math.max(.15, light);
        for (let oy = 0; oy <= 1; oy++) for (let ox = 0; ox <= 1; ox++) {
          const shadowIndex = (iy + oy) * shadowSize + ix + ox;
          // Each instance is convex: a sun-facing surface cannot shadow itself.
          // This removes shadow-map texel patterns without inventing textures.
          if (shadowSolid[shadowIndex] !== triangle.solidId && shadowDepth[shadowIndex] > sz + bias) occluded++;
          samples++;
        }
      }
      const illumination = ambient + direct * (1 - .81 * (samples ? occluded / samples : 0)) + glow;
      const pixelIndex = ((y + header) * imageWidth + x) * 4;
      pixels[pixelIndex] = srgb(triangle.color[0] * illumination);
      pixels[pixelIndex + 1] = srgb(triangle.color[1] * illumination);
      pixels[pixelIndex + 2] = srgb(triangle.color[2] * illumination);
    })) visibleTriangles++;
  }
  rectangle(pixels, 0, 0, imageWidth, header, [13, 25, 30]);
  rectangle(pixels, 0, imageHeight - footer, imageWidth, footer, [13, 25, 30]);
  textPixels(pixels, 'OFFLINE GEOMETRY REVIEW', 22, 13, 3, [238, 225, 190]);
  textPixels(pixels, `${crop.title.toUpperCase()} / X ${crop.x} Z ${crop.z}`, 24, 46, 2, [177, 204, 204]);
  textPixels(pixels, 'PRODUCTION GEOMETRY. SIMPLIFIED CPU LIGHTING. NO WEBGL SHADERS OR GAMEPLAY.', 24, imageHeight - 24, 2, [177, 204, 204]);
  writeFileSync(join(output, crop.id + '.png'), png(pixels, imageWidth, imageHeight));
  const report = { ...crop, file: crop.id + '.png', width: imageWidth, height: imageHeight, selectedSolids: selected.length,
    inputTriangles: triangles.length, visibleTriangles, shadowTriangles };
  console.log(JSON.stringify(report));
  return report;
}

// Tiny embedded bitmap lettering keeps the PNG evidence labelled when it is
// viewed outside index.html. It introduces no fonts or renderer dependencies.
const font = {
  A:'01110/10001/10001/11111/10001/10001/10001', B:'11110/10001/10001/11110/10001/10001/11110', C:'01111/10000/10000/10000/10000/10000/01111',
  D:'11110/10001/10001/10001/10001/10001/11110', E:'11111/10000/10000/11110/10000/10000/11111', F:'11111/10000/10000/11110/10000/10000/10000',
  G:'01111/10000/10000/10111/10001/10001/01111', H:'10001/10001/10001/11111/10001/10001/10001', I:'11111/00100/00100/00100/00100/00100/11111',
  J:'00111/00010/00010/00010/00010/10010/01100', K:'10001/10010/10100/11000/10100/10010/10001', L:'10000/10000/10000/10000/10000/10000/11111',
  M:'10001/11011/10101/10101/10001/10001/10001', N:'10001/11001/10101/10011/10001/10001/10001', O:'01110/10001/10001/10001/10001/10001/01110',
  P:'11110/10001/10001/11110/10000/10000/10000', Q:'01110/10001/10001/10001/10101/10010/01101', R:'11110/10001/10001/11110/10100/10010/10001',
  S:'01111/10000/10000/01110/00001/00001/11110', T:'11111/00100/00100/00100/00100/00100/00100', U:'10001/10001/10001/10001/10001/10001/01110',
  V:'10001/10001/10001/10001/10001/01010/00100', W:'10001/10001/10001/10101/10101/10101/01010', X:'10001/10001/01010/00100/01010/10001/10001',
  Y:'10001/10001/01010/00100/00100/00100/00100', Z:'11111/00001/00010/00100/01000/10000/11111',
  0:'01110/10001/10011/10101/11001/10001/01110', 1:'00100/01100/00100/00100/00100/00100/01110', 2:'01110/10001/00001/00010/00100/01000/11111',
  3:'11110/00001/00001/01110/00001/00001/11110', 4:'00010/00110/01010/10010/11111/00010/00010', 5:'11111/10000/10000/11110/00001/00001/11110',
  6:'01110/10000/10000/11110/10001/10001/01110', 7:'11111/00001/00010/00100/01000/01000/01000', 8:'01110/10001/10001/01110/10001/10001/01110',
  9:'01110/10001/10001/01111/00001/00001/01110', '-':'00000/00000/00000/11111/00000/00000/00000',
  '/':'00001/00001/00010/00100/01000/10000/10000', '.':'00000/00000/00000/00000/00000/00110/00110',
};
function rectangle(pixels, x, y, width, height, color) {
  for (let py = y; py < y + height; py++) for (let px = x; px < x + width; px++) {
    if (px < 0 || py < 0 || px >= imageWidth || py >= imageHeight) continue;
    const index = (py * imageWidth + px) * 4;
    pixels[index] = color[0]; pixels[index + 1] = color[1]; pixels[index + 2] = color[2]; pixels[index + 3] = 255;
  }
}
function textPixels(pixels, value, x, y, scale, color) {
  for (const letter of value) {
    const rows = font[letter]?.split('/');
    rows?.forEach((row, ry) => [...row].forEach((bit, rx) => { if (bit === '1') rectangle(pixels, x + rx * scale, y + ry * scale, scale, scale, color); }));
    x += scale * 6;
  }
}
const crcTable = Array.from({ length: 256 }, (_, value) => {
  for (let i = 0; i < 8; i++) value = value & 1 ? 0xedb88320 ^ value >>> 1 : value >>> 1;
  return value >>> 0;
});
function pngChunk(type, data) {
  const name = Buffer.from(type), chunk = Buffer.alloc(data.length + 12);
  chunk.writeUInt32BE(data.length); name.copy(chunk, 4); data.copy(chunk, 8);
  let crc = 0xffffffff;
  for (const byte of Buffer.concat([name, data])) crc = crcTable[(crc ^ byte) & 255] ^ crc >>> 8;
  chunk.writeUInt32BE((crc ^ 0xffffffff) >>> 0, data.length + 8); return chunk;
}
function png(pixels, width, height) {
  const header = Buffer.alloc(13); header.writeUInt32BE(width); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6;
  const scan = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) Buffer.from(pixels.buffer, y * width * 4, width * 4).copy(scan, y * (width * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', header),
    pngChunk('tEXt', Buffer.from('Description\0Offline production geometry review. Simplified CPU lighting; not a gameplay or WebGL screenshot.')),
    pngChunk('IDAT', deflateSync(scan)), pngChunk('IEND', Buffer.alloc(0))]);
}

function sourceFiles(path) {
  return readdirSync(path, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? sourceFiles(join(path, entry.name)) : [join(path, entry.name)]).sort();
}
const sourceHash = createHash('sha256');
for (const path of [...sourceFiles(join(source, 'game')), join(source, 'package.json')].sort()) {
  sourceHash.update(path.slice(source.length + 1)); sourceHash.update(readFileSync(path));
}
function git(...args) { try { return execFileSync('git', ['-C', source, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } }
const reports = scenes.map(renderCrop);
const metadata = {
  kind: 'offline-production-geometry-review', label, source, sourceCommit: git('rev-parse', 'HEAD'),
  sourceDirtyPaths: git('status', '--porcelain')?.split('\n').filter(Boolean) ?? [], sourceSha256: sourceHash.digest('hex'),
  rendererSha256: createHash('sha256').update(readFileSync(scriptPath)).digest('hex'),
  nodeVersion: process.version, threeRevision: THREE.REVISION,
  cityStats: scene.getObjectByName('vesper-bay')?.userData.cityStats,
  opaqueSolids: records.length, roofProfiles, clippedProfiles, omittedMeshCounts: skipped,
  transform: 'Production cityProfile/cityPlan deformation, normalized attribute values, instance matrix, then matrixWorld.',
  camera: { direction: camera.toArray(), projection: 'orthographic', northUp: true },
  lighting: { type: 'simplified CPU directional face shading and depth-map shadows', direction: sun.toArray(), shadowMapSize: shadowSize },
  exclusions: ['WebGL and production shaders', 'Procedural material textures and weather', 'Canvas sign artwork and other mapped surfaces',
    'Transparent light pools', 'Shader-only water surface', 'Gameplay, vehicles and pedestrians', 'Production lighting and performance claims'],
  scenes: reports,
};
writeFileSync(join(output, 'metadata.json'), JSON.stringify(metadata, null, 2) + '\n');
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
writeFileSync(join(output, 'index.html'), `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Offline geometry review — ${escape(label)}</title>
<style>body{margin:0;background:#101e24;color:#e8e6d9;font:16px/1.5 system-ui,sans-serif}main{max-width:1280px;margin:auto;padding:36px 24px}h1{font-size:32px;line-height:1.15;margin:12px 0}h2{font-size:21px;margin:0 0 6px}p{max-width:1000px}.eyebrow{letter-spacing:.12em;color:#e2bd76;font-weight:700}.notice{padding:18px 22px;border:1px solid #bc9151;background:#2c302d;border-radius:8px}nav{display:flex;gap:8px;flex-wrap:wrap;margin:24px 0}a{color:#b8e5e0}nav a{padding:8px 12px;border:1px solid #3b565b;border-radius:6px;text-decoration:none}figure{margin:28px 0 44px}img{display:block;width:100%;height:auto;border:1px solid #3b565b}figcaption{margin:10px 0;color:#adc4c4}.meta{font-size:14px;color:#adc4c4;overflow-wrap:anywhere}code{color:#e5c58d}</style>
<main><div class="eyebrow">OFFLINE GEOMETRY REVIEW</div><h1>${escape(label)} · Vesper Bay</h1>
<p class="notice"><strong>Geometry evidence, not a gameplay screenshot.</strong> These images use the production <code>createCity</code> meshes, actual instance transforms and roof/plan profiles. A small CPU renderer supplies neutral face lighting and geometry shadows. WebGL shaders, material textures, sign artwork, water rendering, weather, gameplay and production lighting are not validated here.</p>
<p>${records.length.toLocaleString()} opaque solids · ${roofProfiles.toLocaleString()} pitched/tapered profiles · ${clippedProfiles.toLocaleString()} clipped plan profiles. All crops use the same deterministic projection and lighting.</p>
<nav>${reports.map(r => `<a href="#${r.id}">${escape(r.title)}</a>`).join('')}<a href="metadata.json">Review metadata</a></nav>
${reports.map(r => `<figure id="${r.id}"><h2>${escape(r.title)}</h2><img src="${r.file}" alt="Offline geometry review of ${escape(r.title.toLowerCase())}, centred on x ${r.x}, z ${r.z}"><figcaption>Centre (${r.x}, ${r.z}) · ${r.viewHeight} m vertical view · ${r.selectedSolids.toLocaleString()} nearby solids evaluated. <a href="${r.file}">Open full image</a></figcaption></figure>`).join('\n')}
<p class="meta">Source commit: ${escape(metadata.sourceCommit ?? 'not a Git checkout')}<br>Source content SHA-256: ${metadata.sourceSha256}<br>Renderer SHA-256: ${metadata.rendererSha256}</p>
<p class="meta">Reproduce: <code>node --import tsx scripts/render-city-review.mjs --output &lt;directory&gt; [--source &lt;checkout&gt;]</code>. Alternate source checkouts must have their dependencies available. Use <code>--scene</code> to render one crop.</p></main></html>\n`);
city.dispose();
console.log(`Offline review written to ${output}`);
