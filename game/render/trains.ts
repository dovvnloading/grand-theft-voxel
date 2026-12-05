import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { railCars, type RailTransitState } from '../core/rail-transit';
import { TRANSIT_STATIONS, TRANSIT_ROUTE_LENGTH, sampleTransitPose, transitOffset } from '../rail-transit';
import type { Vec2 } from '../core/types';
import { addGraffiti, graffitiGeometry, type GraffitiAtlas, type GraffitiId } from './graffiti-atlas';

/** The Series 420 is an original, late-1990s three-car diesel-electric unit.
 * Authored parts are baked by finish, with doors, bogies and wheels on bones:
 * extra bolts and louvers never add individual draw calls to the train. */
const PAINT = {
  teal: 0x23646a, darkTeal: 0x16464d, cream: 0xe0d8b9, pale: 0xf0e6c9,
  gold: 0xd4a04e, dark: 0x263539, rubber: 0x1c2426, steel: 0x82918d,
  silver: 0xb6bcb0, grime: 0x625e4e, floor: 0x64736c, upholstery: 0x546d66,
};
const WHEEL_RADIUS = .49;
const BOGIE_CENTRE = 3.8;
const BODY_HALF = 6;

interface DoorRig { bone: THREE.Bone; z: number; side: number; slide: number }
interface CarRig {
  root: THREE.Group; skeleton: THREE.Skeleton; body: THREE.Bone;
  bogies: THREE.Bone[]; wheels: THREE.Bone[]; doors: DoorRig[];
  roof: THREE.Mesh; head: THREE.Mesh; tail: THREE.Mesh;
  doorLamps: THREE.Mesh[]; passengerLights: THREE.Mesh;
}
interface TrainRig {
  root: THREE.Group; cars: CarRig[]; couplers: THREE.Group[];
  lamp: THREE.SpotLight; target: THREE.Object3D;
}
interface TrainMaterials {
  paint: THREE.MeshStandardMaterial; metal: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial; glass: THREE.MeshStandardMaterial;
  signs: THREE.MeshStandardMaterial; cabin: THREE.MeshStandardMaterial;
  head: THREE.MeshStandardMaterial; tail: THREE.MeshStandardMaterial;
  amber: THREE.MeshStandardMaterial; bellows: THREE.MeshStandardMaterial;
}
export interface TrainRenderOptions {
  reducedMotion?: boolean; reducedFlashes?: boolean; quality?: 'high' | 'low';
}

class CarBatch {
  private readonly parts: THREE.BufferGeometry[] = [];
  private readonly tint = new THREE.Color();

  add(geometry: THREE.BufferGeometry, color: number, bone = 1): void {
    const count = geometry.getAttribute('position').count;
    const colors = new Float32Array(count * 3), skin = new Uint16Array(count * 4), weights = new Float32Array(count * 4);
    this.tint.setHex(color);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = this.tint.r; colors[i * 3 + 1] = this.tint.g; colors[i * 3 + 2] = this.tint.b;
      skin[i * 4] = bone; weights[i * 4] = 1;
    }
    if (!geometry.getAttribute('color')) geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skin, 4));
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
    this.parts.push(geometry);
  }

  box(color: number, x: number, y: number, z: number, width: number, height: number, length: number,
    bone = 1, rx = 0, ry = 0, rz = 0): void {
    this.add(new THREE.BoxGeometry(width, height, length).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), color, bone);
  }

  cylinder(color: number, x: number, y: number, z: number, radius: number, length: number,
    bone = 1, axle = false, segments = 12): void {
    const geometry = new THREE.CylinderGeometry(radius, radius, length, segments);
    if (axle) geometry.rotateZ(Math.PI / 2);
    this.add(geometry.translate(x, y, z), color, bone);
  }

  bar(color: number, from: number[], to: number[], width: number, bone = 1, depth = width): void {
    const a = new THREE.Vector3(from[0], from[1], from[2]), b = new THREE.Vector3(to[0], to[1], to[2]), delta = b.clone().sub(a);
    const geometry = new THREE.BoxGeometry(width, delta.length(), depth);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()));
    geometry.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    this.add(geometry, color, bone);
  }

  label(row: number, x: number, y: number, z: number, width: number, height: number,
    bone = 1, yaw = 0, pitch = 0): void {
    const geometry = new THREE.PlaneGeometry(width, height).rotateX(pitch).rotateY(yaw).translate(x, y, z);
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, .01 + uv.getX(i) * .98, 1 - (row + .04 + (1 - uv.getY(i)) * .92) / 8);
    this.add(geometry, 0xffffff, bone);
  }

  mesh(name: string, material: THREE.Material, root: THREE.Group, skeleton: THREE.Skeleton, skinned = true): THREE.Mesh {
    const expanded = this.parts.map(part => part.index ? part.toNonIndexed() : part);
    const geometry = expanded.length ? mergeGeometries(expanded)! : new THREE.BufferGeometry();
    for (const part of new Set([...this.parts, ...expanded])) part.dispose();
    const mesh = skinned ? new THREE.SkinnedMesh(geometry, material) : new THREE.Mesh(geometry, material);
    mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = true;
    // Fixed route culling below includes the full consist and avoids recalculating
    // dozens of animated bounding spheres every frame.
    mesh.frustumCulled = false;
    root.add(mesh);
    if (mesh instanceof THREE.SkinnedMesh) mesh.bind(skeleton);
    return mesh;
  }
}

function makeSignAtlas(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const row = (i: number, text: string, ink: string, paper: string, size = 60) => {
    const top = i * 128; ctx.fillStyle = paper; ctx.fillRect(0, top, 1024, 128);
    ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 ${size}px ${i === 1 ? 'monospace' : 'sans-serif'}`;
    ctx.fillText(text, 512, top + 66, 990);
  };
  row(0, 'VESPER BAY TRANSIT', '#224e50', '#e0d8b9', 66);
  row(1, 'CIRCLE · ALL STATIONS', '#f2c971', '#172b2d', 58);
  row(2, 'BAYLINK  /  SERIES 420', '#e9dfbd', '#23646a', 58);
  row(3, 'MIND THE GAP', '#3a3c34', '#deb467', 63);
  row(4, '01  BREAKWATER  —  06  SWITCHYARD', '#dfdfbd', '#244a4a', 40);
  // A recognisable late-century enamel fleet plate, also visible on the roof.
  row(5, '4 2 0', '#e5ddc5', '#263a3d', 79);
  row(6, 'EMERGENCY  •  PULL TO OPEN', '#e4d8bf', '#874c3f', 44);
  row(7, 'NO STEP   /   HIGH VOLTAGE', '#d6cab0', '#4b5550', 47);
  ctx.strokeStyle = '#ceac66'; ctx.lineWidth = 3;
  for (const x of [21, 1003]) { ctx.beginPath(); ctx.moveTo(x, 14); ctx.lineTo(x, 114); ctx.stroke(); }
  const texture = new THREE.CanvasTexture(canvas); texture.name = 'Baylink enamel and amber destination lettering';
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return texture;
}

function makeMaterials(texture: THREE.Texture): TrainMaterials {
  const physical = (roughness: number, metalness: number) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness });
  return {
    paint: physical(.62, .18), metal: physical(.43, .62), roof: physical(.76, .28),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .19, metalness: .12,
      transparent: true, opacity: .34, depthWrite: false, side: THREE.DoubleSide }),
    signs: new THREE.MeshStandardMaterial({ map: texture, roughness: .78, metalness: .04,
      emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: .24, side: THREE.DoubleSide }),
    cabin: new THREE.MeshStandardMaterial({ color: 0xffe5ac, emissive: 0xffd99b, emissiveIntensity: .9, roughness: .8 }),
    head: new THREE.MeshStandardMaterial({ color: 0xffedc1, emissive: 0xffdc98, emissiveIntensity: 2.4, roughness: .24 }),
    tail: new THREE.MeshStandardMaterial({ color: 0xe66743, emissive: 0xef432b, emissiveIntensity: 1.35, roughness: .3 }),
    amber: new THREE.MeshStandardMaterial({ color: 0xe1a44e, emissive: 0xffb94c, emissiveIntensity: 1.15, roughness: .42 }),
    bellows: new THREE.MeshStandardMaterial({ color: 0x293839, roughness: .92, metalness: .08 }),
  };
}

const railPaint: readonly { left: GraffitiId; right: GraffitiId; roof: GraffitiId; tag: GraffitiId }[] = [
  { left: 'pieces/dredge', right: 'rail-yard/weld', roof: 'handstyles/crux', tag: 'markers/bolt' },
  { left: 'pieces/shift', right: 'rail-yard/rift', roof: 'rail-yard/scrap', tag: 'handstyles/nix' },
  { left: 'throwups/rust', right: 'pieces/tide', roof: 'handstyles/wake', tag: 'handstyles/vek' },
  { left: 'pieces/night', right: 'rail-yard/echo', roof: 'handstyles/zip', tag: 'markers/crow' },
  { left: 'pieces/static', right: 'pieces/yard', roof: 'throwups/raze', tag: 'handstyles/mote' },
  { left: 'pieces/flood', right: 'throwups/drift', roof: 'district-tags/switch', tag: 'handstyles/nix' },
];

function createCar(index: number, materials: TrainMaterials, scheme: number, graffiti?: THREE.MeshStandardMaterial): CarRig {
  const root = new THREE.Group(); root.name = `Baylink Series 420 · car ${index + 1}`;
  const paintwork = railPaint[scheme * 3 + index];
  const aerosol = new CarBatch();
  const bones: THREE.Bone[] = [];
  const bone = (name: string, x = 0, y = 0, z = 0, parent = 0) => {
    const result = new THREE.Bone(); result.name = name; result.position.set(x, y, z);
    if (bones.length) bones[parent].add(result); else root.add(result);
    bones.push(result); return bones.length - 1;
  };
  bone('rail-fixed-root'); const bodyBone = bone('air-sprung-carbody');
  const body = new CarBatch(), metal = new CarBatch(), glass = new CarBatch(), roof = new CarBatch(), signs = new CarBatch();
  const interiorLamps = new CarBatch(), headlights = new CarBatch(), taillights = new CarBatch();
  const doorLamps = [new CarBatch(), new CarBatch()];
  const bogieBones: THREE.Bone[] = [], wheelBones: THREE.Bone[] = [], doors: DoorRig[] = [];

  // Structural floor, longitudinal solebars, crossmembers and protected cable runs.
  body.box(PAINT.dark, 0, 1.13, 0, 3.08, .28, 11.92);
  body.box(PAINT.floor, 0, 1.32, 0, 2.99, .11, 11.64);
  for (const side of [-1, 1]) {
    metal.box(PAINT.dark, side * 1.36, .95, 0, .20, .25, 10.9);
    metal.box(PAINT.steel, side * 1.48, 1.13, 0, .08, .055, 11.8);
    metal.box(PAINT.grime, side * 1.20, .91, 0, .085, .09, 10.3);
  }
  for (let z = -5.5; z <= 5.5; z += 1.1) metal.box(PAINT.dark, 0, 1.01, z, 2.91, .14, .13);
  body.box(PAINT.darkTeal, -.30, .68, -.5, 1.86, .70, 3.6);
  body.box(PAINT.dark, .77, .79, 1.30, .78, .48, 1.72);
  for (const side of [-1, 1]) {
    metal.add(new THREE.CylinderGeometry(.27, .27, 1.45, 12).rotateX(Math.PI / 2)
      .translate(side * .64, .65, 1.80), PAINT.grime, bodyBone);
    for (const z of [-1.82, .80]) metal.box(PAINT.steel, side * .85, .68, z, .11, .64, .11);
  }
  // Lower equipment cabinets have vents, clasps, service plates and dirt at the sill.
  for (const side of [-1, 1]) {
    body.box(PAINT.dark, side * 1.10, .73, -.95, .43, .48, 2.18);
    for (let z = -1.90; z < .12; z += .16) metal.box(PAINT.grime, side * 1.327, .74, z, .025, .33, .045);
    for (const z of [-1.81, -.10, 1.62]) metal.box(PAINT.silver, side * 1.345, .84, z, .03, .08, .09);
  }

  for (const center of [-BOGIE_CENTRE, BOGIE_CENTRE]) {
    const bogie = bone(center < 0 ? 'leading-bogie' : 'trailing-bogie', 0, 0, center);
    bogieBones.push(bones[bogie]);
    metal.box(PAINT.dark, 0, .66, center, 2.56, .29, 2.27, bogie);
    metal.box(PAINT.steel, 0, .84, center, 2.45, .12, .67, bogie);
    for (const side of [-1, 1]) {
      metal.box(PAINT.dark, side * 1.34, .58, center, .22, .28, 2.41, bogie);
      metal.box(PAINT.grime, side * 1.46, .72, center, .08, .11, 1.18, bogie);
      for (const at of [-.43, .43]) {
        for (let turn = 0; turn < 4; turn++) metal.cylinder(turn % 2 ? PAINT.steel : PAINT.dark,
          side * 1.27, .78 + turn * .052, center + at, .15, .030, bogie, false, 8);
        metal.box(PAINT.silver, side * 1.43, .66, center + at, .055, .12, .16, bogie);
      }
    }
    for (const along of [-.77, .77]) {
      metal.cylinder(PAINT.dark, 0, .49, center + along, .10, 2.75, bogie, true, 8);
      for (const side of [-1, 1]) {
        const wheel = bone('wheel-and-brake-disc', side * 1.30, .49, along, bogie);
        wheelBones.push(bones[wheel]);
        metal.cylinder(PAINT.dark, side * 1.30, .49, center + along, WHEEL_RADIUS, .23, wheel, true);
        metal.cylinder(PAINT.steel, side * 1.30 + side * .124, .49, center + along, .385, .028, wheel, true);
        metal.cylinder(PAINT.dark, side * 1.30 + side * .145, .49, center + along, .29, .018, wheel, true);
        metal.cylinder(PAINT.grime, side * 1.30 - side * .12, .49, center + along, .515, .045, wheel, true);
        metal.cylinder(PAINT.silver, side * 1.30 + side * .162, .49, center + along, .116, .06, wheel, true, 8);
        for (const angle of [0, Math.PI / 3, Math.PI * 2 / 3]) metal.box(PAINT.steel,
          side * 1.30 + side * .16, .49, center + along, .025, .54, .045, wheel, angle);
        metal.box(PAINT.grime, side * 1.44, .49, center + along - .43, .11, .37, .13, bogie);
        metal.box(PAINT.steel, side * 1.46, .74, center + along, .13, .17, .22, bogie);
      }
    }
  }

  // True window and door openings: the interior can be seen through each pane.
  const wallSpans = [[-5.95, -5.05], [-3.45, 3.45], [5.05, 5.95]];
  for (const side of [-1, 1]) {
    const paintEnd = (index + scheme + (side > 0 ? 1 : 0)) % 2 ? 1 : -1;
    if (graffiti) aerosol.add(graffitiGeometry({ art: side < 0 ? paintwork.left : paintwork.right,
      x: side * 1.627, y: 1.78, z: paintEnd * 1.54, yaw: side * Math.PI / 2,
      width: 3.58, height: .72, opacity: .87 }), 0xffffff, bodyBone);
    for (const [a, b] of wallSpans) {
      body.box(PAINT.teal, side * 1.55, 1.80, (a + b) / 2, .14, .88, b - a);
      body.box(PAINT.cream, side * 1.55, 3.40, (a + b) / 2, .14, .26, b - a);
      body.box(PAINT.gold, side * 1.633, 2.15, (a + b) / 2, .025, .10, b - a);
      metal.box(PAINT.darkTeal, side * 1.63, 1.39, (a + b) / 2, .05, .10, b - a);
      for (const z of [a + .16, b - .16]) metal.box(PAINT.grime, side * 1.637, 1.49, z, .018, .055, .17);
    }
    body.box(PAINT.cream, side * 1.54, 3.60, 0, .15, .14, 11.76);
    metal.box(PAINT.silver, side * 1.635, 3.66, 0, .055, .065, 11.85);
    for (const z of [-3.37, -2.72, -1.36, 0, 1.36, 2.72, 3.37]) {
      body.box(PAINT.cream, side * 1.55, 2.73, z, .17, 1.10, .10);
      metal.box(PAINT.dark, side * 1.64, 2.76, z, .035, 1.01, .04);
    }
    for (const z of [-2.04, -.68, .68, 2.04]) {
      glass.box(0x87b4ac, side * 1.571, 2.77, z, .025, .91, 1.20);
      metal.box(PAINT.silver, side * 1.644, 2.31, z, .04, .055, 1.27);
      metal.box(PAINT.dark, side * 1.644, 3.22, z, .04, .045, 1.27);
      metal.box(PAINT.silver, side * 1.644, 2.99, z, .035, .025, 1.22);
      // Short upper hopper-window catches catch a specular highlight up close.
      metal.box(PAINT.steel, side * 1.667, 3.07, z + .35, .035, .045, .12);
    }
    for (const z of [-3.04, 3.04]) glass.box(0x87b4ac, side * 1.571, 2.77, z, .025, .91, .52);
    for (const z of [-5.54, 5.54]) {
      glass.box(0x7caaa6, side * 1.571, 2.77, z, .027, .91, .70);
      for (const dz of [-.38, .38]) metal.box(PAINT.dark, side * 1.64, 2.76, z + dz, .03, 1.01, .04);
      metal.box(PAINT.silver, side * 1.64, 2.28, z, .045, .07, .79);
    }

    // Two recessed, bi-parting sliding doors per side, each leaf on its own bone.
    for (const doorZ of [-4.25, 4.25]) {
      for (const edge of [-1, 1]) {
        metal.box(PAINT.dark, side * 1.56, 2.39, doorZ + edge * .84, .22, 2.18, .095);
        metal.box(PAINT.silver, side * 1.70, 2.31, doorZ + edge * .89, .055, 1.45, .055);
      }
      metal.box(PAINT.dark, side * 1.57, 3.49, doorZ, .21, .16, 1.77);
      metal.box(PAINT.silver, side * 1.61, 1.30, doorZ, .41, .07, 1.77);
      body.box(PAINT.gold, side * 1.62, 1.345, doorZ, .36, .022, 1.63);
      signs.label(3, side * 1.65, 1.352, doorZ, 1.50, .20, bodyBone, side * Math.PI / 2, -Math.PI / 2);
      doorLamps[side < 0 ? 0 : 1].box(0xffffff, side * 1.69, 3.51, doorZ, .045, .085, .37);
      for (const leaf of [-1, 1]) {
        const restZ = doorZ + leaf * .397;
        const joint = bone('sliding-passenger-door', side * 1.55, 0, restZ, bodyBone);
        doors.push({ bone: bones[joint], z: restZ, side, slide: leaf * .72 });
        body.box(PAINT.cream, side * 1.57, 1.87, restZ, .10, 1.04, .755, joint);
        body.box(PAINT.cream, side * 1.57, 3.32, restZ, .10, .18, .755, joint);
        for (const edge of [-1, 1]) body.box(PAINT.cream, side * 1.57, 2.82,
          restZ + edge * .32, .10, .87, .115, joint);
        body.box(PAINT.teal, side * 1.631, 1.75, restZ, .025, .73, .68, joint);
        body.box(PAINT.gold, side * 1.646, 2.15, restZ, .025, .10, .68, joint);
        if (graffiti && doorZ * paintEnd > 0 && leaf === -paintEnd) {
          aerosol.add(graffitiGeometry({ art: paintwork.tag, x: side * 1.65, y: 1.76, z: restZ,
            yaw: side * Math.PI / 2, width: .51, height: .32, tilt: -.08, opacity: .75 }), 0xffffff, joint);
        }
        for (const edge of [-1, 1]) {
          body.box(PAINT.dark, side * 1.638, 2.82, restZ + edge * .25, .027, .83, .055, joint);
          body.box(PAINT.dark, side * 1.638, 2.82 + edge * .39, restZ, .027, .055, .53, joint);
        }
        glass.box(0x759e96, side * 1.659, 2.82, restZ, .025, .69, .42, joint);
        metal.box(PAINT.dark, side * 1.64, 2.40, restZ - leaf * .35, .036, 1.94, .035, joint);
        metal.box(PAINT.silver, side * 1.67, 2.18, restZ - leaf * .20, .035, .20, .045, joint);
        for (const dz of [-.22, .22]) metal.box(PAINT.grime, side * 1.655, 1.46, restZ + dz, .018, .028, .09, joint);
      }
      // Interior grab poles and an emergency-door release remain visible when open.
      metal.box(PAINT.gold, side * 1.13, 2.28, doorZ + .82, .045, 1.91, .045);
      body.box(0x9b594b, side * 1.43, 2.88, doorZ + .96, .07, .25, .15);
    }
    // Long enamel lettering and individual service numbers follow the carbody.
    signs.label(0, side * 1.65, 1.87, graffiti ? -paintEnd * 1.68 : 0,
      graffiti ? 3.14 : 5.55, .40, bodyBone, side * Math.PI / 2);
    signs.label(2, side * 1.65, 3.41, 0, 3.10, .19, bodyBone, side * Math.PI / 2);
    signs.label(5, side * 1.65, 1.76, -5.56, .66, .29, bodyBone, side * Math.PI / 2);
    // Side fleet plates have actual numeral bars for the carriage suffix.
    for (let digit = 0; digit <= index; digit++) metal.box(PAINT.pale, side * 1.673, 1.52,
      -5.71 + digit * .12, .018, .11, .045);
  }

  // The two cab ends have stepped noses and corner windscreens; coach ends have gangways.
  const cabEnd = index === 0 ? -1 : index === 2 ? 1 : 0;
  for (const end of [-1, 1]) {
    if (end === cabEnd) {
      body.box(PAINT.teal, 0, 1.77, end * 5.91, 2.88, .87, .24);
      body.box(PAINT.darkTeal, 0, 1.40, end * 6.05, 2.53, .19, .25);
      body.box(PAINT.gold, 0, 2.16, end * 6.05, 2.83, .11, .04);
      body.box(PAINT.cream, 0, 3.43, end * 5.89, 2.93, .30, .23);
      for (const edge of [-1, 1]) {
        body.box(PAINT.dark, edge * 1.35, 2.80, end * 5.91, .10, 1.02, .12);
        body.box(PAINT.dark, 0, 2.80 + edge * .48, end * 5.91, 2.74, .07, .12);
      }
      for (const side of [-1, 1]) {
        glass.box(0x779b98, side * .71, 2.79, end * 5.99, 1.24, .85, .025);
        metal.box(PAINT.cream, side * 1.42, 2.76, end * 5.94, .11, 1.08, .13);
        metal.bar(PAINT.dark, [side * .31, 2.40, end * 6.017], [side * .63, 2.85, end * 6.022], .035);
        body.box(PAINT.dark, side * 1.06, 1.91, end * 6.08, .56, .29, .10);
        (end < 0 ? headlights : taillights).box(0xffffff, side * 1.06, 1.91, end * 6.14, .36, .17, .045);
        metal.box(PAINT.steel, side * 1.37, 1.64, end * 6.09, .08, .41, .09);
        // Corner steps, mirror stalk and the small convex rear-view mirror.
        metal.box(PAINT.dark, side * 1.48, 1.10, end * 5.55, .36, .09, .46);
        metal.box(PAINT.steel, side * 1.60, 2.88, end * 5.55, .32, .045, .045);
        metal.box(PAINT.dark, side * 1.78, 2.99, end * 5.52, .055, .29, .19);
        metal.box(PAINT.silver, side * 1.82, 2.99, end * 5.52, .015, .23, .14);
      }
      body.box(PAINT.cream, 0, 2.79, end * 6.01, .075, .99, .075);
      signs.label(1, 0, 3.42, end * 6.025, 2.55, .27, bodyBone, end < 0 ? Math.PI : 0);
      signs.label(5, 0, 1.79, end * 6.055, .60, .27, bodyBone, end < 0 ? Math.PI : 0);
      metal.box(PAINT.dark, 0, 1.06, end * 6.15, .40, .23, .39);
      metal.box(PAINT.grime, 0, .70, end * 6.01, 2.25, .21, .20);
      // Driver's controls: instrument binnacle, desk, steering/brake handles and seat.
      body.box(PAINT.darkTeal, 0, 2.10, end * 5.45, 2.40, .48, .55);
      for (const side of [-1, 1]) {
        body.box(0x93b28d, side * .64, 2.36, end * 5.47, .35, .025, .20);
        for (let n = 0; n < 3; n++) metal.box(n === 2 ? PAINT.gold : PAINT.dark,
          side * .64 + (n - 1) * .11, 2.39, end * 5.47, .055, .025, .045);
      }
      body.box(PAINT.dark, -.46, 1.80, end * 5.03, .57, .16, .57);
      body.box(PAINT.upholstery, -.46, 2.04, end * 4.85, .58, .52, .14);
      if (index === 0) {
        body.box(0x354c52, -.46, 2.23, end * 5.07, .38, .51, .28);
        body.box(0xb99473, -.46, 2.62, end * 5.11, .25, .29, .25);
        body.box(PAINT.dark, -.46, 2.79, end * 5.11, .29, .075, .29);
      }
    } else {
      body.box(PAINT.cream, 0, 2.43, end * 5.92, 3.02, 2.13, .16);
      body.box(PAINT.dark, 0, 2.29, end * 6.025, 1.38, 1.83, .10);
      body.box(PAINT.floor, 0, 1.38, end * 6.09, 1.29, .10, .24);
      for (const side of [-1, 1]) for (let fold = 0; fold < 4; fold++) metal.box(
        fold % 2 ? PAINT.grime : PAINT.dark, side * .75, 2.29, end * (5.98 + fold * .055), .12, 1.88, .035);
      metal.box(PAINT.dark, 0, 3.24, end * 6.11, 1.55, .12, .24);
      metal.box(PAINT.dark, 0, 1.00, end * 6.15, .37, .23, .42);
      metal.bar(PAINT.rubber, [-.42, .88, end * 5.94], [-.33, .61, end * 6.20], .08);
      metal.bar(PAINT.rubber, [.42, .88, end * 5.94], [.36, .68, end * 6.20], .07);
    }
  }

  // Visible saloon: paired seats, aisle, seatbacks, luggage rack, rails and commuters.
  for (const side of [-1, 1]) {
    metal.box(PAINT.silver, side * 1.29, 3.12, 0, .035, .035, 6.0);
    body.box(PAINT.cream, side * 1.21, 3.25, 0, .47, .055, 5.95);
    for (const z of [-2.7, -1.35, 0, 1.35, 2.7]) {
      metal.box(PAINT.dark, side * .95, 1.56, z, .08, .43, .30);
      body.box(PAINT.upholstery, side * .94, 1.78, z, .91, .15, .66);
      body.box(PAINT.upholstery, side * .94, 2.09, z + .27, .91, .62, .12);
      body.box(0x7e8b78, side * .94, 2.40, z + .27, .83, .08, .13);
      for (const x of [.53, 1.37]) metal.box(PAINT.dark, side * x, 1.99, z, .045, .035, .59);
      const row = Math.round((z + 2.7) / 1.35);
      // Keep the playable passenger's middle-car seat empty; distribute the
      // remaining commuters by row instead of repeating a whole occupied bank.
      if ((row + index * 2 + (side > 0 ? 1 : 0)) % 4 === 0 && !(index === 1 && side < 0 && row === 2)) {
        const coat = [0x8d6c53, 0x3c535c, 0x7f5044][(index + (side > 0 ? 1 : 0)) % 3];
        body.box(coat, side * .94, 2.12, z - .02, .37, .48, .30);
        body.box(index % 2 ? 0xba8c6e : 0xd0ac84, side * .94, 2.50, z - .01, .25, .27, .25);
        body.box(PAINT.dark, side * .94, 2.65, z + .02, .27, .08, .27);
        for (const leg of [-1, 1]) {
          body.box(PAINT.dark, side * .94 + leg * .12, 1.64, z - .30, .13, .39, .15);
          body.box(PAINT.rubber, side * .94 + leg * .12, 1.45, z - .35, .15, .12, .27);
        }
      }
    }
    for (const z of [-3.30, 3.30]) {
      metal.box(PAINT.gold, side * .48, 2.45, z, .04, 2.16, .04);
      metal.bar(PAINT.gold, [side * .48, 3.51, z], [side * 1.30, 3.51, z], .04);
    }
    interiorLamps.box(0xffffff, side * .64, 3.48, 0, .12, .035, 6.2);
    signs.label(4, side * 1.46, 3.17, 0, 3.0, .21, bodyBone, -side * Math.PI / 2);
  }

  // Layered steel roof, rain gutters, rivet rows and two fan-equipped HVAC packs.
  roof.box(PAINT.cream, 0, 3.66, 0, 3.24, .17, 11.97);
  roof.box(0x9da99e, 0, 3.79, 0, 2.99, .12, 11.79);
  roof.box(0xb5b9a6, 0, 3.89, 0, 2.64, .10, 11.58);
  for (const side of [-1, 1]) {
    roof.box(PAINT.dark, side * 1.56, 3.72, 0, .065, .065, 11.86);
    for (let z = -5.6; z <= 5.6; z += .4) roof.box(PAINT.silver, side * 1.32, 3.95, z, .045, .018, .045);
    for (const z of [-5.2, 0, 5.2]) roof.box(PAINT.grime, side * 1.17, 3.95, z, .10, .012, .24);
  }
  for (const z of [-2.1, 2.1]) {
    roof.box(PAINT.dark, 0, 3.99, z, 2.15, .12, 2.36);
    roof.box(0x9aa69b, 0, 4.17, z, 1.94, .29, 2.18);
    for (const at of [-.55, .55]) {
      roof.cylinder(PAINT.dark, 0, 4.33, z + at, .43, .055, bodyBone, false, 12);
      roof.cylinder(PAINT.steel, 0, 4.365, z + at, .12, .025, bodyBone, false, 8);
      for (let rib = -3; rib <= 3; rib++) roof.box(PAINT.steel, rib * .105, 4.37, z + at,
        .029, .022, .80 - Math.abs(rib) * .06);
    }
    for (const side of [-1, 1]) for (let slot = 0; slot < 12; slot++) roof.box(PAINT.dark,
      side * .982, 4.17, z - .92 + slot * .168, .022, .13, .050);
    for (const x of [-.84, .84]) for (const dz of [-.93, .93]) roof.box(PAINT.silver, x, 4.33, z + dz, .06, .025, .06);
  }
  roof.box(PAINT.darkTeal, 0, 4.02, 0, 1.47, .15, 1.18);
  for (let slat = -4; slat <= 4; slat++) roof.box(PAINT.steel, slat * .14, 4.11, 0, .048, .025, .99);
  for (const z of [-4.92, 4.92]) {
    roof.box(PAINT.dark, -.44, 3.98, z, .28, .08, .42);
    roof.box(PAINT.steel, -.44, 4.18, z, .045, .37, .045);
    roof.box(PAINT.dark, -.44, 4.38, z, .30, .055, .06);
    roof.box(PAINT.grime, .53, 3.95, z, .72, .022, .52);
    for (const dx of [-.29, .29]) roof.box(PAINT.silver, .53 + dx, 3.97, z, .045, .025, .40);
  }
  if (index !== 1) for (const x of [-.43, .43]) {
    roof.cylinder(PAINT.dark, x, 4.0, cabEnd * 4.44, .12, .36, bodyBone, false, 8);
    roof.box(PAINT.steel, x, 4.19, cabEnd * 4.44, .20, .06, .32);
  }

  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  body.mesh('Baked painted body, saloon and sliding doors', materials.paint, root, skeleton);
  metal.mesh('Baked underframe, sprung bogies and turning wheelsets', materials.metal, root, skeleton);
  const roofMesh = roof.mesh('Removable roof and ventilated HVAC packs', materials.roof, root, skeleton, false);
  if (graffiti) {
    const ink = aerosol.mesh('Baylink spray paint on sprung panels and door leaves', graffiti, root, skeleton);
    ink.castShadow = false;
    // Keep the smaller roof marks on accessible panels outside both HVAC packs.
    addGraffiti(roofMesh, graffiti, [{ art: paintwork.roof, x: .12, y: 3.947,
      z: index === 2 || index === 1 && scheme === 0 ? -4.23 : 4.23, flat: true, yaw: Math.PI / 2,
      width: 1.58, height: 1.39, tilt: .09, opacity: .69 }], 'Handstyle on Baylink roof');
  }
  const glassMesh = glass.mesh('Recessed glazing and door windows', materials.glass, root, skeleton);
  glassMesh.castShadow = false; glassMesh.renderOrder = 1;
  const signMesh = signs.mesh('Enamel identity and route lettering', materials.signs, root, skeleton); signMesh.castShadow = false;
  const cabinMesh = interiorLamps.mesh('Warm fluorescent saloon strips', materials.cabin, root, skeleton); cabinMesh.castShadow = false;
  const headMesh = headlights.mesh('Twin forward halogen lenses', materials.head, root, skeleton); headMesh.castShadow = false;
  const tailMesh = taillights.mesh('Rear red marker lamps', materials.tail, root, skeleton); tailMesh.castShadow = false;
  const warnings = doorLamps.map((batch, i) => {
    const mesh = batch.mesh(i ? 'Right door warning lamps' : 'Left door warning lamps', materials.amber, root, skeleton);
    mesh.castShadow = false; return mesh;
  });
  return { root, skeleton, body: bones[bodyBone], bogies: bogieBones, wheels: wheelBones, doors,
    roof: roofMesh, head: headMesh, tail: tailMesh, doorLamps: warnings, passengerLights: cabinMesh };
}

function createCoupler(materials: TrainMaterials): THREE.Group {
  const group = new THREE.Group(); group.name = 'Flexible gangway and drawgear';
  const solid = new THREE.Mesh(new THREE.BoxGeometry(1.44, 1.86, 1), materials.bellows);
  solid.position.y = 2.30; solid.castShadow = true; solid.receiveShadow = true; group.add(solid);
  const pieces: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const z = -.45 + i * .15;
    pieces.push(new THREE.BoxGeometry(1.54, .055, .045).translate(0, 3.25, z));
    for (const side of [-1, 1]) pieces.push(new THREE.BoxGeometry(.045, 1.94, .045).translate(side * .76, 2.30, z));
  }
  pieces.push(new THREE.BoxGeometry(.34, .22, 1).translate(0, 1.02, 0));
  pieces.push(new THREE.BoxGeometry(1.25, .09, 1).translate(0, 1.36, 0));
  const geometry = mergeGeometries(pieces)!; pieces.forEach(piece => piece.dispose());
  const folds = new THREE.Mesh(geometry, materials.bellows); folds.castShadow = true; group.add(folds);
  return group;
}

/** Runtime rendering is separate from the deterministic timetable and shared route.
 * Two bounded projector lights serve the whole railway; distant sets are culled. */
export class TrainFleet {
  readonly root = new THREE.Group();
  private readonly trains = new Map<string, TrainRig>();
  private readonly atlas = makeSignAtlas();
  private readonly materials = makeMaterials(this.atlas);
  private readonly signals = new THREE.InstancedMesh(new THREE.BoxGeometry(.19, .19, .055),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), TRANSIT_STATIONS.length);
  private readonly signalMatrix = new THREE.Object3D();
  private readonly signalColor = new THREE.Color();
  private readonly forward = new THREE.Vector3();
  private readonly back = new THREE.Vector3();
  private disposed = false;

  constructor(private readonly scene: THREE.Scene, private readonly applyLighting: (root: THREE.Object3D) => void = () => {},
    private readonly graffiti?: THREE.MeshStandardMaterial) {
    this.root.name = 'Baylink · operating passenger railway'; scene.add(this.root);
    this.signals.name = 'Automatic three-aspect railway block signals';
    this.signals.frustumCulled = false; this.signals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.root.add(this.signals);
  }

  setVisible(visible: boolean): void {
    this.root.visible = visible;
    if (!visible) for (const train of this.trains.values()) train.lamp.intensity = 0;
  }

  private create(id: string): TrainRig {
    const root = new THREE.Group(); root.name = id;
    const cars = [0, 1, 2].map(index => createCar(index, this.materials, id === 'baylink-102' ? 1 : 0, this.graffiti));
    for (const car of cars) root.add(car.root);
    const couplers = [createCoupler(this.materials), createCoupler(this.materials)];
    root.add(...couplers);
    const lamp = new THREE.SpotLight(0xffdca6, 0, 43, .39, .62, 1.5);
    lamp.name = 'Baylink leading cab dipped beam'; lamp.castShadow = false;
    const target = lamp.target; this.scene.add(lamp, target);
    this.root.add(root); this.applyLighting(root);
    const rig = { root, cars, couplers, lamp, target }; this.trains.set(id, rig); return rig;
  }

  update(transit: RailTransitState, focus: Vec2, time: number, alpha = 1, options: TrainRenderOptions = {}): void {
    if (this.disposed) return;
    const forwardDistance = (from: number, to: number) => ((to - from) % TRANSIT_ROUTE_LENGTH + TRANSIT_ROUTE_LENGTH) % TRANSIT_ROUTE_LENGTH;
    const blocks = TRANSIT_STATIONS.map((station, i) => {
      const start = station.distance - 68;
      const length = forwardDistance(start, TRANSIT_STATIONS[(i + 1) % TRANSIT_STATIONS.length].distance - 68);
      return transit.trains.some(train => forwardDistance(start, train.distance + 6) < length
        || forwardDistance(start, train.distance - 31.6) < length);
    });
    for (let i = 0; i < TRANSIT_STATIONS.length; i++) {
      const aspect = blocks[i] ? 0 : blocks[(i + 1) % blocks.length] ? 1 : 2;
      const pose = sampleTransitPose(TRANSIT_STATIONS[i].distance - 68), at = transitOffset(pose, -.19, 3.4);
      this.signalMatrix.position.set(at.x, pose.y + 2.7 + (1 - aspect) * .30, at.z);
      this.signalMatrix.rotation.set(0, -pose.heading, 0);
      this.signalMatrix.scale.setScalar(Math.hypot(at.x - focus.x, at.z - focus.z) < 245 ? 1 : 0);
      this.signalMatrix.updateMatrix(); this.signals.setMatrixAt(i, this.signalMatrix.matrix);
      this.signalColor.setHex(aspect === 0 ? 0xf15e40 : aspect === 1 ? 0xffc45b : 0x85e2af);
      this.signals.setColorAt(i, this.signalColor);
    }
    this.signals.instanceMatrix.needsUpdate = true;
    if (this.signals.instanceColor) this.signals.instanceColor.needsUpdate = true;
    const seen = new Set<string>();
    for (const train of transit.trains) {
      seen.add(train.id);
      const rig = this.trains.get(train.id) ?? this.create(train.id);
      const poses = railCars(train, alpha);
      const nearest = poses.reduce((best, pose) => Math.min(best, Math.hypot(pose.x - focus.x, pose.z - focus.z)), Infinity);
      const ridden = transit.ride?.trainId === train.id;
      const visible = ridden || nearest < 245;
      rig.root.visible = visible; rig.lamp.intensity = 0;
      if (!visible) continue;
      const opening = THREE.MathUtils.clamp(train.previousDoors + (train.doors - train.previousDoors) * alpha, 0, 1);
      const easedDoors = opening * opening * (3 - 2 * opening);
      const side = train.stationIndex === null ? 1 : TRANSIT_STATIONS[train.stationIndex].platformSide;
      const warning = train.phase === 'closing' || train.phase === 'opening';
      for (let i = 0; i < rig.cars.length; i++) {
        const car = rig.cars[i], pose = poses[i]; if (!pose) continue;
        car.root.position.set(pose.x, pose.y, pose.z); car.root.rotation.y = -pose.heading;
        const motion = options.reducedMotion ? 0 : Math.min(1, train.speed / 10);
        const sway = Math.sin(time * 2.4 + i * 1.9) * .006 * motion;
        car.body.position.y = Math.sin(time * 7.5 + i * 1.4) * .007 * motion;
        car.body.rotation.z = Math.max(-.022, Math.min(.022, (pose.bank ?? 0))) + sway;
        car.roof.position.y = car.body.position.y; car.roof.rotation.z = car.body.rotation.z;
        car.roof.visible = !(ridden && transit.ride?.carIndex === i);
        // Arc-length samples form a slightly shorter chord on a tight bend.
        // Match those actual rail points instead of leaving each truck 16 mm
        // beyond its sampled position on the minimum-radius city curves.
        const frontRail = sampleTransitPose(pose.distance + BOGIE_CENTRE);
        const rearRail = sampleTransitPose(pose.distance - BOGIE_CENTRE);
        const bogieHalfChord = Math.hypot(frontRail.x - rearRail.x, frontRail.z - rearRail.z) / 2;
        car.bogies[0].position.z = -bogieHalfChord;
        car.bogies[1].position.z = bogieHalfChord;
        car.bogies[0].rotation.y = -Math.atan2(Math.sin(pose.bogieFrontHeading - pose.heading), Math.cos(pose.bogieFrontHeading - pose.heading));
        car.bogies[1].rotation.y = -Math.atan2(Math.sin(pose.bogieRearHeading - pose.heading), Math.cos(pose.bogieRearHeading - pose.heading));
        for (const wheel of car.wheels) wheel.rotation.x = -pose.distance / WHEEL_RADIUS;
        for (const door of car.doors) {
          const open = door.side === side ? easedDoors : 0;
          door.bone.position.z = door.z + door.slide * open;
          door.bone.position.x = door.side * (1.55 + .075 * Math.min(1, open * 8));
        }
        car.head.visible = i === 0; car.tail.visible = i === 2;
        for (let j = 0; j < car.doorLamps.length; j++) car.doorLamps[j].visible =
          (j ? 1 : -1) === side && (opening > .02 || warning)
          && (!warning || options.reducedFlashes || Math.sin(time * 6) > -.2);
      }

      // Link the actual car ends, rather than rotating an entire rigid consist.
      for (let i = 0; i < rig.couplers.length; i++) {
        const ahead = poses[i], behind = poses[i + 1];
        this.forward.set(ahead.x - Math.sin(ahead.heading) * BODY_HALF, ahead.y,
          ahead.z + Math.cos(ahead.heading) * BODY_HALF);
        this.back.set(behind.x + Math.sin(behind.heading) * BODY_HALF, behind.y,
          behind.z - Math.cos(behind.heading) * BODY_HALF);
        const connector = rig.couplers[i];
        connector.position.copy(this.forward).add(this.back).multiplyScalar(.5);
        connector.lookAt(this.back.x, connector.position.y, this.back.z);
        connector.scale.z = Math.max(.12, this.forward.distanceTo(this.back));
      }
      const lead = poses[0];
      if (nearest < 135 && options.quality !== 'low') {
        const dx = Math.sin(lead.heading), dz = -Math.cos(lead.heading);
        rig.lamp.position.set(lead.x + dx * 6.15, lead.y + 1.90, lead.z + dz * 6.15);
        rig.target.position.set(lead.x + dx * 25, lead.y + .10, lead.z + dz * 25);
        rig.lamp.intensity = 245 * (1 - THREE.MathUtils.smoothstep(nearest, 95, 135));
      }
    }
    for (const [id, rig] of this.trains) if (!seen.has(id)) { rig.root.visible = false; rig.lamp.intensity = 0; }
  }

  dispose(): void {
    if (this.disposed) return; this.disposed = true;
    const geometries = new Set<THREE.BufferGeometry>();
    this.root.traverse(object => { if (object instanceof THREE.Mesh) geometries.add(object.geometry); });
    for (const geometry of geometries) geometry.dispose();
    for (const rig of this.trains.values()) {
      for (const car of rig.cars) car.skeleton.dispose();
      this.scene.remove(rig.lamp, rig.target); rig.lamp.dispose();
    }
    for (const material of Object.values(this.materials)) material.dispose();
    this.graffiti?.dispose();
    this.signals.material.dispose(); this.signals.dispose();
    this.atlas.dispose(); this.root.removeFromParent(); this.root.clear(); this.trains.clear();
  }
}
