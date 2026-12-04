/** Deterministic offline geometry review, not a WebGL/gameplay screenshot.
 * Run with: node --import tsx scripts/render-vehicle-sheet.mjs
 * Uses the production mesh builders and rigid bone transforms, with simple
 * orthographic projection and face lighting. No browser or downloaded assets. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import * as THREE from 'three';
import { VEHICLE_CATALOG } from '../game/vehicle-catalog.ts';
import { createVehicleMesh, disposeModel, poseVehicle } from '../game/render/models.ts';

const representatives = [...new Set(VEHICLE_CATALOG.map(model => model.visual.body))]
  .map(body => VEHICLE_CATALOG.find(model => model.visual.body === body));
const columns = 5, tileW = 320, tileH = 260, margin = 32, header = 128;
const width = columns * tileW + margin * 2;
const height = Math.ceil(representatives.length / columns) * tileH + header + margin + 44;
const camera = new THREE.Vector3(8, 7, -11).normalize();
const right = new THREE.Vector3(camera.z, 0, -camera.x).normalize();
const up = new THREE.Vector3().crossVectors(camera, right).normalize();
const light = new THREE.Vector3(-.45, 1, .7).normalize();
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
// Depth buffering handles intersecting cabin/body boxes correctly. PNG encoding
// uses Node's standard library so reproducing this sheet adds no dependencies.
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
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', header), pngChunk('IDAT', deflateSync(scan)), pngChunk('IEND', Buffer.alloc(0))]);
}
function rasterize(faces, scale, minX, maxX, minY, maxY) {
  const width = 600, height = 330, sample = 2;
  const pixels = new Uint8Array(width * height * 4), depth = new Float64Array(width * height).fill(-Infinity);
  const offsetX = width / 2 - (maxX + minX) / 2 * scale * sample;
  const offsetY = height / 2 - (maxY + minY) / 2 * scale * sample;
  for (const face of faces) {
    const p = face.points.map(v => ({ x: offsetX + v.x * scale * sample, y: offsetY + v.y * scale * sample, z: v.depth }));
    const [a, b, c] = p, denominator = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
    if (Math.abs(denominator) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(...p.map(v => v.x)))), x1 = Math.min(width - 1, Math.ceil(Math.max(...p.map(v => v.x))));
    const y0 = Math.max(0, Math.floor(Math.min(...p.map(v => v.y)))), y1 = Math.min(height - 1, Math.ceil(Math.max(...p.map(v => v.y))));
    const color = Number.parseInt(face.color.slice(1), 16);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = ((b.y - c.y) * (x + .5 - c.x) + (c.x - b.x) * (y + .5 - c.y)) / denominator;
      const v = ((c.y - a.y) * (x + .5 - c.x) + (a.x - c.x) * (y + .5 - c.y)) / denominator;
      const w = 1 - u - v;
      if (u < -.00001 || v < -.00001 || w < -.00001) continue;
      const z = u * a.z + v * b.z + w * c.z, index = y * width + x;
      if (z <= depth[index]) continue;
      depth[index] = z; pixels[index * 4] = color >> 16; pixels[index * 4 + 1] = color >> 8 & 255;
      pixels[index * 4 + 2] = color & 255; pixels[index * 4 + 3] = 255;
    }
  }
  return png(pixels, width, height).toString('base64');
}
const svg = [
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
  `<title>LOW WATER vehicle fleet: ${representatives.length} body families</title>`,
  '<desc>Offline orthographic projections of production vehicle meshes, one representative per body family. This is geometry evidence, not a gameplay screenshot.</desc>',
  `<rect width="${width}" height="${height}" fill="#101e22"/>`,
  '<style>text{font-family:Arial,Helvetica,sans-serif}.over{font-size:12px;letter-spacing:2px;fill:#b8a272}.title{font-size:36px;font-weight:700;fill:#e8e5d2}.sub{font-size:14px;fill:#9cb2ae}.name{font-size:16px;font-weight:700;fill:#e1e4d5}.body{font-size:11px;letter-spacing:1px;fill:#8da9a3}.badge{font-size:9px;letter-spacing:.8px}.stats{font-size:11px;fill:#a7b7b0}</style>',
  `<text x="${margin}" y="30" class="over">LOW WATER / VESPER BAY, 1998</text>`,
  `<text x="${margin}" y="73" class="title">A city’s worth of wheels.</text>`,
  `<text x="${margin}" y="101" class="sub">${VEHICLE_CATALOG.length} authored models · ${representatives.length} body families · Production geometry, rendered offline for review</text>`,
];

for (const [index, definition] of representatives.entries()) {
  const mesh = createVehicleMesh(definition.kind, definition.spec.color, definition.id);
  poseVehicle(mesh, { steering: 0, wheelSpin: 0, brakeLight: false, siren: false, driver: null }, 0, true);
  mesh.updateMatrixWorld(true);
  const faces = [];
  mesh.traverse(object => {
    if (!(object instanceof THREE.Mesh) || object.name.includes('beam') || !object.visible) return;
    const geometry = object.geometry, positions = geometry.getAttribute('position'), colors = geometry.getAttribute('color');
    const material = object.material;
    if (Array.isArray(material)) throw new Error('Unexpected multi-material mesh in vehicle sheet.');
    if (material.transparent && material.opacity < .1) return;
    const indexBuffer = geometry.index;
    const count = indexBuffer ? indexBuffer.count : positions.count;
    const vertex = i => {
      const v = new THREE.Vector3().fromBufferAttribute(positions, i);
      if (object instanceof THREE.SkinnedMesh) object.applyBoneTransform(i, v);
      return v.applyMatrix4(object.matrixWorld);
    };
    for (let i = 0; i < count; i += 3) {
      const indices = [0, 1, 2].map(offset => indexBuffer ? indexBuffer.getX(i + offset) : i + offset);
      const points = indices.map(vertex);
      const normal = new THREE.Vector3().subVectors(points[1], points[0])
        .cross(new THREE.Vector3().subVectors(points[2], points[0])).normalize();
      if (normal.dot(camera) < .001) continue;
      const color = material.color.clone();
      if (material.vertexColors && colors) color.multiply(new THREE.Color().fromBufferAttribute(colors, indices[0]));
      const emissive = material.emissive && material.emissive.getHex() !== 0;
      color.multiplyScalar(emissive ? .94 : .42 + Math.max(0, normal.dot(light)) * .65);
      const projected = points.map(v => ({ x: v.dot(right), y: -v.dot(up), depth: v.dot(camera) }));
      faces.push({ points: projected, depth: projected.reduce((sum, p) => sum + p.depth, 0) / 3, color: `#${color.getHexString()}` });
    }
  });
  const all = faces.flatMap(face => face.points);
  const minX = Math.min(...all.map(v => v.x)), maxX = Math.max(...all.map(v => v.x));
  const minY = Math.min(...all.map(v => v.y)), maxY = Math.max(...all.map(v => v.y));
  const scale = Math.min(265 / (maxX - minX), 145 / (maxY - minY), 39);
  const x = margin + index % columns * tileW, y = header + Math.floor(index / columns) * tileH;
  const centerX = x + tileW / 2, centerY = y + 102;
  const regional = Object.values(definition.availability.regional ?? {}).some(weights => weights.traffic > 0 || weights.parked > 0);
  const ambient = regional || definition.availability.trafficWeight > 0 || definition.availability.parkedWeight > 0;
  svg.push(`<rect x="${x + 5}" y="${y + 5}" width="${tileW - 10}" height="${tileH - 10}" rx="8" fill="#172b2e" stroke="#294043"/>`);
  svg.push(`<text x="${x + 20}" y="${y + 27}" class="body">${escape(definition.visual.body.toUpperCase().replaceAll('-', ' '))}</text>`);
  svg.push(`<ellipse cx="${centerX}" cy="${y + 160}" rx="${Math.min(118, (maxX - minX) * scale * .39)}" ry="14" fill="#0b181b" opacity=".7"/>`);
  svg.push(`<image x="${centerX - 150}" y="${centerY - 82.5}" width="300" height="165" href="data:image/png;base64,${rasterize(faces, scale, minX, maxX, minY, maxY)}"/>`);
  svg.push(`<text x="${x + 20}" y="${y + 202}" class="name">${escape(definition.name)}</text>`);
  svg.push(`<text x="${x + 20}" y="${y + 222}" class="stats">${definition.spec.length.toFixed(2)} × ${definition.spec.width.toFixed(2)} m · ${Math.round(definition.spec.topSpeed * 3.6)} km/h · ${definition.seats} seats</text>`);
  svg.push(`<text x="${x + 20}" y="${y + 240}" class="badge" fill="${ambient ? '#80bda5' : '#d4b16c'}">${regional ? 'REGIONAL TRAFFIC' : ambient ? 'CIVILIAN POOL' : 'RESERVED / AUTHORED ACCESS'}</text>`);
  disposeModel(mesh);
}
svg.push(`<text x="${margin}" y="${height - 24}" class="sub">Scale fitted per tile. Regional availability, handling and working machinery use the production catalogue and simulation.</text></svg>`);
mkdirSync(new URL('../docs/screenshots/', import.meta.url), { recursive: true });
writeFileSync(new URL('../docs/screenshots/vehicle-fleet.svg', import.meta.url), svg.join('\n') + '\n');
console.log(`Rendered ${representatives.length} production body families to docs/screenshots/vehicle-fleet.svg`);
