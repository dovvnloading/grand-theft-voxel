import * as THREE from 'three';
import { BOARDWALK_CAROUSEL, BOARDWALK_WHEEL } from '../boardwalk';
import type { CityBatch } from './city';
import { Finish } from './city-surfaces';
import { member, partsAt } from './structural-members';

type Piece = { transform: THREE.Matrix4; color: number };
type RideUpdate = (time: number, reducedMotion: boolean, night: number, steady?: boolean) => void;
const TAU = Math.PI * 2;
const cream = 0xe3d3ac, teal = 0x4c8985, deepTeal = 0x2e5759;
const coral = 0xb96e62, brass = 0xbd9a59, steel = 0x718b85, dark = 0x344947;

/** Rides use local-coordinate instance batches. The scenery tile owns every
 * geometry, material and sign texture, including the animated parts. */
function box(parts: Piece[], color: number, x: number, y: number, z: number,
  w: number, h: number, d: number, rx = 0, ry = 0, rz = 0): void {
  parts.push({ color, transform: new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(w, h, d)) });
}

function beam(parts: Piece[], color: number, a: THREE.Vector3, b: THREE.Vector3, width: number, depth = width): void {
  const direction = b.clone().sub(a), length = direction.length();
  parts.push({ color, transform: new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5),
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()),
    new THREE.Vector3(width, length, depth)) });
}

function instances(name: string, parts: readonly Piece[], parent: THREE.Group, luminous = false): THREE.InstancedMesh {
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: luminous ? .46 : .68,
    metalness: luminous ? .05 : .16, emissive: luminous ? 0xffffff : 0x000000, emissiveIntensity: luminous ? .35 : 0 });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, parts.length);
  mesh.name = name;
  const color = new THREE.Color();
  parts.forEach((part, index) => { mesh.setMatrixAt(index, part.transform); mesh.setColorAt(index, color.setHex(part.color)); });
  mesh.castShadow = !luminous; mesh.receiveShadow = true; mesh.computeBoundingSphere(); parent.add(mesh);
  return mesh;
}

function enamelSign(parent: THREE.Group, text: string, subline: string, width: number, height: number,
  x: number, y: number, z: number, background = '#315d5c'): void {
  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = background; ctx.fillRect(0, 0, 768, 256);
  ctx.strokeStyle = '#d7bc80'; ctx.lineWidth = 7; ctx.strokeRect(12, 12, 744, 232);
  ctx.lineWidth = 2; ctx.strokeRect(23, 23, 722, 210);
  ctx.fillStyle = '#f2dfb8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 99px Georgia, serif'; ctx.fillText(text, 384, 106, 682);
  ctx.font = '700 28px Arial, sans-serif'; ctx.fillText(subline, 384, 191, 650);
  for (const px of [40, 728]) for (const py of [40, 216]) { ctx.fillStyle = '#bea377'; ctx.fillRect(px - 3, py - 3, 6, 6); }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({
    map: texture, roughness: .63, emissive: 0xe7cf9c, emissiveMap: texture, emissiveIntensity: .13 }));
  face.name = text + ' enamel'; face.position.set(x, y, z); parent.add(face);
}

function observationWheel(batch: CityBatch, tile: THREE.Group): RideUpdate {
  const { x, z, radius, hubY } = BOARDWALK_WHEEL, b = batch.box.bind(batch), part = partsAt(b, x, z);
  const root = new THREE.Group(); root.name = 'Palace observation wheel'; root.position.set(x, hubY, z); tile.add(root);
  const rotor = new THREE.Group(); rotor.name = 'Wheel rims and spokes'; root.add(rotor);

  // Four bolted feet, two triangulated frames and a braced axle housing make
  // the load path legible from both the boardwalk and the end of the pier.
  for (const side of [-1, 1]) for (const face of [-1, 1]) {
    const footX = side * 8.5, footZ = face * 4.1;
    part(footX, footZ, 2.8, 2.3, .04, .45, 0x9f9c83, Finish.limestone);
    part(footX, footZ, 2.15, 1.75, .45, .64, deepTeal, Finish.steel);
    for (const dx of [-.77, .77]) for (const dz of [-.56, .56])
      part(footX + dx, footZ + dz, .15, .15, .64, .80, brass, Finish.steel);
    member(part, [footX, .64, footZ], [0, hubY, face * 1.6], .72, .64, [cream, Finish.steel]);
    member(part, [footX * .86, 2.8, footZ * .95], [-footX * .13, hubY - 1.65, face * 1.65], .20, .22, [steel, Finish.steel]);
    part(footX * .37, face * 2.54, 1.17, .86, hubY * .64 - .22, hubY * .64 + .22, teal, Finish.steel);
  }
  for (const face of [-1, 1]) {
    member(part, [-5.07, 7.2, face * 3.0], [5.07, 7.2, face * 3.0], .28, .34, [teal, Finish.steel]);
    member(part, [-5.07, 7.2, face * 3.0], [0, 13.5, face * 2.06], .18, .20, [steel, Finish.steel]);
    member(part, [5.07, 7.2, face * 3.0], [0, 13.5, face * 2.06], .18, .20, [steel, Finish.steel]);
    part(0, face * 1.77, 2.05, .58, hubY - .77, hubY + .77, deepTeal, Finish.steel);
  }
  part(0, 0, .86, 4.35, hubY - .43, hubY + .43, brass, Finish.steel);

  const metal: Piece[] = [], bulbs: Piece[] = [], segments = 48;
  const rimPoint = (angle: number, r: number, depth: number) => new THREE.Vector3(Math.cos(angle) * r, Math.sin(angle) * r, depth);
  for (const face of [-1, 1]) {
    for (let i = 0; i < segments; i++) {
      const a = TAU * i / segments, next = TAU * (i + 1) / segments;
      beam(metal, cream, rimPoint(a, radius, face * 1.15), rimPoint(next, radius, face * 1.15), .25, .25);
      beam(metal, teal, rimPoint(a, radius - .62, face * 1.15), rimPoint(next, radius - .62, face * 1.15), .14, .14);
      const point = rimPoint(a, radius + .035, face * 1.31);
      box(bulbs, i % 4 === 0 ? 0xf5c994 : 0xf8e4bb, point.x, point.y, point.z, .145, .145, .16);
      if (i % 4 === 0) {
        beam(metal, steel, rimPoint(a, 1.18, face * .68), rimPoint(a, radius - .20, face * 1.15), .22, .22);
        beam(metal, brass, rimPoint(a + .045, 2.3, face * .68), rimPoint(a + .11, radius - .65, face * 1.15), .085, .085);
        if (face === 1) beam(metal, deepTeal, rimPoint(a, radius, -1.28), rimPoint(a, radius, 1.28), .21, .21);
      }
      if (i % 2 === 0) beam(metal, teal, rimPoint(a, radius - .62, face * 1.15), rimPoint(next, radius, face * 1.15), .09, .09);
    }
  }
  // The central sunburst continues the radial steelwork rather than hiding
  // the entire mechanism behind a solid wheel-shaped disc.
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    beam(metal, coral, rimPoint(a, .64, 1.38), rimPoint(a, 2.05, 1.38), .29, .16);
  }
  instances('Wheel steelwork', metal, rotor);
  const lamps = instances('Wheel rim festoons', bulbs, rotor, true);
  const lampMaterial = lamps.material as THREE.MeshStandardMaterial;

  const cabins: Piece[] = [], cabinRanges: Array<{ start: number; end: number }> = [];
  for (let cabin = 0; cabin < 12; cabin++) {
    const start = cabins.length, paint = [coral, teal, 0xc4a46a, 0x8eaaa1][cabin % 4];
    box(cabins, brass, 0, 0, 0, .48, .31, 2.76);
    for (const side of [-1, 1]) {
      box(cabins, steel, side * .91, -.48, 0, .13, .96, .16);
      box(cabins, cream, side * 1.05, -1.67, -.97, .10, 1.26, .10);
      box(cabins, cream, side * 1.05, -1.67, .97, .10, 1.26, .10);
      box(cabins, paint, side * 1.07, -2.12, 0, .13, .57, 2.02);
      box(cabins, brass, side * 1.09, -1.80, 0, .10, .09, 2.06);
      box(cabins, dark, 0, -1.96, side * .64, 1.88, .14, .39);
    }
    box(cabins, deepTeal, 0, -2.43, 0, 2.38, .23, 2.21);
    box(cabins, paint, 0, -2.15, -.99, 2.13, .53, .12);
    box(cabins, paint, 0, -2.15, .99, 2.13, .53, .12);
    box(cabins, cream, 0, -1.81, 1.01, 2.19, .10, .13);
    box(cabins, brass, 0, -2.18, 1.07, .44, .27, .055);
    box(cabins, paint, 0, -.89, 0, 2.61, .27, 2.48);
    box(cabins, cream, 0, -1.07, 0, 2.70, .11, 2.55);
    box(cabins, cream, 0, -.71, 0, 1.81, .13, 1.70);
    // A few occupied cabins give the ride scale without generating actors
    // or adding a new simulation population at the edge of the district.
    if (cabin % 3 !== 0) for (const side of [-1, 1]) {
      box(cabins, [0x827b8b, 0x9b7052, 0x6d8990][cabin % 3], side * .47, -1.74, -.38, .37, .52, .34);
      box(cabins, [0xb98c6d, 0x9a6b52, 0xd1ad87][(cabin + side + 1) % 3], side * .47, -1.38, -.37, .28, .28, .28);
    }
    cabinRanges.push({ start, end: cabins.length });
  }
  const cabinMesh = instances('Twelve suspended observation cabins', cabins, root);
  cabinMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // The anchors travel through the full wheel volume; their per-instance
  // local template begins at the origin, so use the ride's swept bounds.
  cabinMesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -1.25, 0), radius + 3.4);

  const hubParts: Piece[] = [];
  box(hubParts, deepTeal, 0, 0, 2.18, 4.80, 2.13, .37);
  box(hubParts, brass, 0, 0, 2.42, 5.12, 2.35, .14);
  box(hubParts, deepTeal, 0, 0, 2.51, 4.88, 2.11, .08);
  instances('Wheel fixed enamel hub surround', hubParts, root);
  enamelSign(root, 'PALACE', 'EST. 1928  ·  SALTMERE', 4.74, 1.99, 0, 0, 2.56);

  // Loading deck, gate and the little original operator's cabin all stay
  // within the wheel's shared physical enclosure.
  part(0, 2.48, 6.3, 3.1, .04, .33, 0xa69674, Finish.weatherboard);
  for (const side of [-1, 1]) {
    part(side * 2.95, 3.9, .12, .12, .33, 1.35, deepTeal, Finish.steel);
    part(side * 2.95, 2.48, .12, 2.95, 1.22, 1.34, brass, Finish.steel);
  }
  part(-12.25, -1.55, 3.35, 3.35, .04, 3.16, 0x809c8f, Finish.weatherboard);
  part(-12.25, -1.55, 3.75, 3.68, 3.16, 3.45, deepTeal, Finish.zinc);
  part(-12.25, .16, 2.76, .10, 1.35, 2.71, 0x466563, Finish.glass);
  part(-12.25, .24, .09, .09, 1.35, 2.72, cream, Finish.paint);
  part(-12.25, .28, 3.05, .30, 1.24, 1.37, cream, Finish.paint);
  enamelSign(tile, 'WHEEL', 'PLEASE WAIT AT THE GATE', 3.00, .95, x - 12.25, 3.82, z + .28);

  let previousTime = NaN, previousNight = NaN, previousChase = -1, phase = .06;
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  return (time, reducedMotion, night, steady = false) => {
    if (!tile.visible || !root.visible) return;
    const light = Math.max(0, Math.min(1, night));
    if (Math.abs(light - previousNight) > .01 || !Number.isFinite(previousNight)) {
      lampMaterial.emissiveIntensity = .22 + light * 1.65; previousNight = light;
    }
    // Freezing the already-presented angle avoids a jump when the player
    // enables reduced motion while a cabin is halfway around the rim.
    if (reducedMotion && Number.isFinite(previousTime)) return;
    if (time === previousTime) return;
    if (!reducedMotion) phase = time * .030 + .06;
    rotor.rotation.z = phase;
    for (let cabin = 0; cabin < cabinRanges.length; cabin++) {
      const angle = cabin / 12 * TAU + phase, px = Math.cos(angle) * radius, py = Math.sin(angle) * radius;
      const range = cabinRanges[cabin];
      // Cabins are a sibling of the turning frame: translating the anchor
      // without inheriting its rotation is exact upright counterrotation.
      for (let i = range.start; i < range.end; i++) {
        matrix.copy(cabins[i].transform); matrix.elements[12] += px; matrix.elements[13] += py; cabinMesh.setMatrixAt(i, matrix);
      }
    }
    cabinMesh.instanceMatrix.needsUpdate = true;
    if (!reducedMotion && !steady) {
      const chase = Math.floor(time * 2) % 12;
      if (chase !== previousChase) {
        bulbs.forEach((p, i) => {
          const bright = Math.floor((i % segments) / 4) === chase;
          lamps.setColorAt(i, tint.setHex(p.color).multiplyScalar(bright ? 1.12 : .76));
        });
        lamps.instanceColor!.needsUpdate = true; previousChase = chase;
      }
    }
    previousTime = time;
  };
}

/** Radial canvas gores have shared edges and flat normals; the stepped crown
 * and skirt remain a clear striped silhouette at the overhead camera. */
function stripedCanopy(radius: number): THREE.Mesh {
  const positions: number[] = [], colors: number[] = [], color = new THREE.Color();
  const rings = [[radius, 4.67], [radius * .75, 5.55], [1.16, 6.69], [.55, 6.94]];
  const vertex = (angle: number, r: number, y: number) => positions.push(Math.cos(angle) * r, y, Math.sin(angle) * r);
  for (let side = 0; side < 16; side++) {
    const a = side / 16 * TAU, next = (side + 1) / 16 * TAU;
    color.setHex(side % 2 ? cream : coral);
    for (let ring = 0; ring < rings.length - 1; ring++) {
      const [r0, y0] = rings[ring], [r1, y1] = rings[ring + 1];
      vertex(a, r0, y0); vertex(next, r0, y0); vertex(a, r1, y1);
      vertex(next, r0, y0); vertex(next, r1, y1); vertex(a, r1, y1);
      for (let i = 0; i < 6; i++) colors.push(color.r, color.g, color.b);
    }
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, side: THREE.DoubleSide }));
  mesh.name = 'Sixteen striped canvas roof gores'; mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}

function carousel(batch: CityBatch, tile: THREE.Group): RideUpdate {
  const { x, z, radius } = BOARDWALK_CAROUSEL, b = batch.box.bind(batch), part = partsAt(b, x, z);
  const root = new THREE.Group(); root.name = 'Saltwind carousel'; root.position.set(x, .035, z); tile.add(root);
  const moving = new THREE.Group(); moving.name = 'Carousel turntable'; root.add(moving);
  const trim: Piece[] = [], floor: Piece[] = [], lights: Piece[] = [];
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, .32, 16),
    new THREE.MeshStandardMaterial({ color: deepTeal, roughness: .66, metalness: .15 }));
  platform.name = 'Carousel stationary plinth'; platform.position.y = .18; platform.castShadow = true; platform.receiveShadow = true; root.add(platform);
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(radius - .23, radius - .23, .12, 16),
    new THREE.MeshStandardMaterial({ color: 0xbda67b, roughness: .8 }));
  stage.name = 'Rotating timber stage'; stage.position.y = .40; stage.receiveShadow = true; moving.add(stage);

  for (let i = 0; i < 16; i++) {
    const angle = (i + .5) / 16 * TAU, yaw = Math.PI / 2 - angle, span = 2 * radius * Math.sin(Math.PI / 16);
    const cx = Math.cos(angle), cz = Math.sin(angle), edge = radius * Math.cos(Math.PI / 16);
    box(trim, brass, cx * edge, .35, cz * edge, span, .09, .10, 0, yaw);
    box(trim, deepTeal, cx * edge, 4.53, cz * edge, span, .52, .16, 0, yaw);
    box(trim, cream, cx * (edge + .08), 4.76, cz * (edge + .08), span + .08, .12, .16, 0, yaw);
    box(trim, brass, cx * (edge + .09), 4.31, cz * (edge + .09), span + .06, .11, .14, 0, yaw);
    box(trim, coral, cx * (edge + .12), 4.53, cz * (edge + .12), span * .56, .25, .09, 0, yaw);
    box(trim, cream, cx * (edge + .17), 4.52, cz * (edge + .17), .27, .27, .07, 0, yaw, Math.PI / 4);
    beam(floor, 0xd1ba8e, new THREE.Vector3(cx * 1.34, .472, cz * 1.34), new THREE.Vector3(cx * 6.55, .472, cz * 6.55), .09, .022);
    for (let lamp = 0; lamp < 4; lamp++) {
      const a = (i + (lamp + .5) / 4) / 16 * TAU;
      box(lights, 0xffdeb1, Math.cos(a) * (radius + .04), 4.76, Math.sin(a) * (radius + .04), .13, .13, .13);
    }
    if (i % 2 === 0) {
      const supportRadius = radius - .52;
      box(trim, cream, cx * supportRadius, 2.45, cz * supportRadius, .19, 4.04, .19);
      box(trim, brass, cx * supportRadius, 1.19, cz * supportRadius, .26, .11, .26);
      box(trim, brass, cx * supportRadius, 3.68, cz * supportRadius, .29, .16, .29);
      box(trim, teal, cx * supportRadius, .66, cz * supportRadius, .34, .49, .34);
    }
    // Fine seams keep the fabric roof crafted without competing with its
    // sixteen broad stripes when the ride is seen from the promenade.
    const a = i / 16 * TAU;
    const seam = [[radius, 4.70], [radius * .75, 5.58], [1.16, 6.72], [.55, 6.97]];
    for (let section = 1; section < seam.length; section++) {
      const [r0, y0] = seam[section - 1], [r1, y1] = seam[section];
      beam(trim, cream, new THREE.Vector3(Math.cos(a) * r0, y0, Math.sin(a) * r0),
        new THREE.Vector3(Math.cos(a) * r1, y1, Math.sin(a) * r1), .075, .065);
    }
  }
  // Mirrors and gilded panels wrap the central organ cabinet.
  for (let i = 0; i < 8; i++) {
    const angle = i * TAU / 8, cx = Math.cos(angle), cz = Math.sin(angle), yaw = Math.PI / 2 - angle;
    box(trim, teal, cx * 1.35, 2.23, cz * 1.35, 1.12, 3.49, .22, 0, yaw);
    box(trim, brass, cx * 1.50, 2.39, cz * 1.50, .89, 2.62, .10, 0, yaw);
    box(trim, 0x91b0ab, cx * 1.56, 2.40, cz * 1.56, .69, 2.36, .06, 0, yaw);
    box(trim, cream, cx * 1.61, 3.45, cz * 1.61, .72, .13, .07, 0, yaw);
  }
  box(trim, brass, 0, 7.13, 0, .60, .57, .60);
  box(trim, cream, 0, 7.45, 0, .32, .19, .32, 0, Math.PI / 4);
  box(trim, brass, 0, 8.0, 0, .095, 1.14, .095);
  box(trim, coral, .58, 8.15, 0, 1.18, .48, .055);
  box(trim, cream, .12, 8.15, .035, .11, .49, .055);
  root.add(stripedCanopy(radius));
  instances('Carousel columns, valance and organ', trim, root);
  instances('Carousel radial timber inlay', floor, moving);
  const lamps = instances('Carousel warm marquee bulbs', lights, root, true);
  const lampMaterial = lamps.material as THREE.MeshStandardMaterial;

  const mounts: Piece[] = [], poles: Piece[] = [], horseRanges: Array<{ start: number; end: number; angle: number }> = [];
  for (let horse = 0; horse < 10; horse++) {
    const start = mounts.length, angle = horse * TAU / 10, c = [0xd8c8a1, 0x91b0a4, 0xc99b7b, 0xbeb3a0][horse % 4];
    // Hand-carved gallopers: offset bent legs, raised heads, manes, bridles,
    // painted saddles and gilt side panels all survive the oblique view.
    box(mounts, c, 0, 1.50, 0, .62, .52, 1.49);
    box(mounts, c, 0, 1.87, .56, .43, .85, .45, -.27);
    box(mounts, c, 0, 2.28, .89, .45, .43, .76, -.16);
    box(mounts, c, 0, 2.12, 1.30, .39, .27, .37);
    for (const side of [-1, 1]) {
      box(mounts, c, side * .15, 2.59, .69, .12, .35, .15, -.17);
      box(mounts, dark, side * .232, 2.35, .99, .04, .07, .085);
      box(mounts, coral, side * .238, 2.16, 1.24, .055, .09, .31);
      box(mounts, c, side * .23, 1.05, .65, .20, .68, .22, -.55 * side);
      box(mounts, c, side * .23, .75, .65 + side * .16, .18, .49, .20, .38 * side);
      box(mounts, c, side * .23, 1.03, -.55, .21, .68, .23, .43 * side);
      box(mounts, dark, side * .23, .57, -.56 - side * .11, .24, .19, .27);
      box(mounts, brass, side * .34, 1.54, -.10, .055, .33, .54);
      box(mounts, deepTeal, side * .37, 1.54, -.10, .035, .20, .32);
    }
    box(mounts, deepTeal, 0, 2.02, .33, .49, .66, .16, -.27);
    box(mounts, deepTeal, 0, 1.38, -.93, .20, .91, .23, -.44);
    box(mounts, coral, 0, 1.81, -.10, .77, .15, .75);
    box(mounts, brass, 0, 1.91, -.23, .66, .09, .27);
    const distance = horse % 2 ? 4.38 : 4.93;
    box(poles, brass, Math.cos(angle) * distance, 2.42, Math.sin(angle) * distance, .11, 3.88, .11);
    box(poles, cream, Math.cos(angle) * distance, 3.79, Math.sin(angle) * distance, .19, .16, .19);
    horseRanges.push({ start, end: mounts.length, angle });
  }
  instances('Ten carousel brass poles', poles, moving);
  const horses = instances('Ten painted carousel gallopers', mounts, moving); horses.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  horses.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.1, 0), radius + .4);

  // The name is mounted outside the roof fascia, clear of the gold skirt.
  enamelSign(root, 'SALTWIND', 'THE SEASIDE CAROUSEL', 5.90, 1.40, 0, 4.43, radius + .20, '#87564d');
  for (const side of [-1, 1]) part(side * 3.3, radius + .02, .17, .17, .08, 1.19, deepTeal, Finish.steel);

  const transform = new THREE.Matrix4(), matrix = new THREE.Matrix4(), quaternion = new THREE.Quaternion(), position = new THREE.Vector3();
  const axis = new THREE.Vector3(0, 1, 0), unitScale = new THREE.Vector3(1, 1, 1);
  let previousTime = NaN, previousNight = NaN, phase = .10;
  return (time, reducedMotion, night) => {
    if (!tile.visible || !root.visible) return;
    const light = Math.max(0, Math.min(1, night));
    if (Math.abs(light - previousNight) > .01 || !Number.isFinite(previousNight)) { lampMaterial.emissiveIntensity = .18 + light * 1.25; previousNight = light; }
    if (reducedMotion && Number.isFinite(previousTime)) return;
    if (time === previousTime) return;
    if (!reducedMotion) phase = time * .075 + .10;
    moving.rotation.y = phase;
    horseRanges.forEach((horse, index) => {
      const distance = index % 2 ? 4.38 : 4.93;
      position.set(Math.cos(horse.angle) * distance, reducedMotion ? 0 : Math.sin(time * .85 + index * 1.7) * .17,
        Math.sin(horse.angle) * distance);
      quaternion.setFromAxisAngle(axis, -horse.angle);
      transform.compose(position, quaternion, unitScale);
      for (let i = horse.start; i < horse.end; i++) { matrix.multiplyMatrices(transform, mounts[i].transform); horses.setMatrixAt(i, matrix); }
    });
    horses.instanceMatrix.needsUpdate = true; previousTime = time;
  };
}

/** Two named attractions share the pier tile's lifetime and consume no
 * simulation actors or real-time point-light slots. */
export function buildBoardwalkAttractions(batch: CityBatch, group: THREE.Group): RideUpdate {
  const wheel = observationWheel(batch, group), roundabout = carousel(batch, group);
  return (time, reducedMotion, night, steady = false) => {
    wheel(time, reducedMotion, night, steady);
    roundabout(time, reducedMotion, night);
  };
}
