import * as THREE from 'three';
import { policeUnitProfile, type PoliceAgency } from '../police-fleet';
import type { VehicleDefinition } from '../vehicle-types';

type BoxBuilder = (parent: THREE.Object3D, material: THREE.Material, x: number, y: number, z: number,
  width: number, height: number, depth: number, name?: string) => THREE.Mesh;
interface PoliceVehicleMaterials {
  paint: THREE.Material; darker: THREE.Material; accent: THREE.Material; trim: THREE.Material;
  rubber: THREE.Material; cabin: THREE.Material; glass: THREE.Material;
  headlight: THREE.Material; brakeLamp: THREE.Material; amber: THREE.Material;
}
export interface PoliceVehicleParts {
  wheelPivots: THREE.Group[]; wheelRadii: number[]; crewPivots: THREE.Group[];
  roofY: number; roofZ: number;
  headlightY: number; headlightFront: number; headlightSide: number;
}
const policeModels = new Set([
  'vesper-patrol', 'regent-interceptor', 'fleetline-patrol', 'detective-unmarked',
  'county-cruiser', 'county-interceptor', 'county-trailwarden', 'harbor-patrol-suv', 'metro-patrol-suv',
  'swat-entry-van', 'swat-carrier', 'swat-command', 'tactical-rescue', 'federal-armored',
  'garrison-jeep', 'garrison-recon', 'garrison-command', 'recon-scout', 'garrison-transport',
]);

export const policeUniformPalette = (agency: PoliceAgency) => agency === 'county'
  ? { shirt: 0xb7a17a, trousers: 0x3d493c, armor: 0x454b3d, trim: 0xc8ad62, helmet: 0x877650 }
  : agency === 'military' ? { shirt: 0x737657, trousers: 0x5c6247, armor: 0x464c39, trim: 0xd8d6bd, helmet: 0x5b6548 }
    : agency === 'swat' ? { shirt: 0x30363d, trousers: 0x252c33, armor: 0x171e25, trim: 0xb2bac3, helmet: 0x252e34 }
      : { shirt: 0x33465c, trousers: 0x253345, armor: 0x283341, trim: 0xb8c4cc, helmet: 0x28394f };

/** Uniform equipment follows the existing limb pivots and joins the character's single batch. */
export function dressPoliceCharacter(group: THREE.Group, agency: PoliceAgency, pivots: THREE.Group[], box: BoxBuilder): void {
  const palette = policeUniformPalette(agency), materials = new Map<number, THREE.Material>();
  const ink = (color: number) => {
    let material = materials.get(color);
    if (!material) { material = new THREE.MeshStandardMaterial({ color, roughness: .9 }); materials.set(color, material); }
    return material;
  };
  const p = (color: number, x: number, y: number, z: number, w: number, h: number, d: number, name?: string) =>
    box(group, ink(color), x, y, z, w, h, d, name);
  const tactical = agency === 'military' || agency === 'swat';
  p(palette.armor, 0, .84, 0, .70, .10, .47, 'police-duty-belt');
  p(palette.trim, 0, .84, -.248, .12, .065, .025);
  for (const side of [-1, 1]) {
    p(palette.armor, side * .34, .85, -.035, .13, .20, .20);
    p(palette.armor, side * .19, .91, -.25, .13, .19, .085);
  }
  p(0x171e22, -.24, 1.33, -.24, .12, .19, .10, 'shoulder-radio');
  p(0x171e22, -.27, 1.49, -.21, .025, .23, .025);
  if (tactical) {
    p(palette.armor, 0, 1.13, .005, .73, .62, .49, 'ballistic-vest');
    p(palette.armor, 0, 1.48, .06, .49, .12, .45);
    for (const side of [-1, 1]) {
      p(palette.shirt, side * .25, 1.32, -.255, .075, .40, .055);
      p(palette.shirt, side * .20, 1.02, -.29, .18, .19, .11);
    }
    p(palette.trim, 0, 1.34, -.255, .30, .075, .025);
    p(palette.trim, 0, 1.32, .26, .42, .095, .025);
    p(palette.helmet, 0, 1.94, -.005, .55, .28, .53, 'ballistic-helmet');
    p(palette.helmet, 0, 2.10, .005, .43, .10, .44);
    p(palette.armor, 0, 1.91, -.29, .51, .055, .08);
    for (const side of [-1, 1]) p(palette.armor, side * .272, 1.78, .015, .075, .20, .19);
    if (agency === 'swat') {
      p(0x465762, 0, 1.77, -.263, .46, .14, .055, 'protective-goggles');
      p(0x1b242b, 0, 1.57, -.215, .40, .13, .10);
    } else {
      p(palette.trim, -.125, 1.95, -.28, .035, .075, .02);
      p(palette.trim, -.060, 1.95, -.28, .035, .075, .02);
      p(palette.trim, -.092, 1.97, -.28, .055, .025, .02);
      p(palette.trim, .070, 1.95, -.28, .035, .075, .02);
      p(palette.trim, .105, 1.975, -.28, .065, .025, .02);
    }
    for (const pivot of pivots) {
      if (pivot.name.endsWith('-leg')) box(pivot, ink(palette.armor), 0, -.30, -.17, .25, .24, .07, 'knee-pad');
      if (pivot.name.endsWith('-arm')) {
        box(pivot, ink(palette.armor), 0, -.24, .01, .23, .17, .30, 'elbow-pad');
        box(pivot, ink(palette.armor), 0, -.48, -.02, .205, .17, .22, 'tactical-glove');
        if (agency === 'military') {
          const side = pivot.name.startsWith('left') ? -1 : 1;
          box(pivot, ink(0x242b24), side * .11, -.045, 0, .025, .15, .28, 'military-police-armband');
          for (const z of [-.075, .035]) box(pivot, ink(palette.trim), side * .129, -.045, z, .02, .075, .045);
        }
      }
    }
  } else {
    p(palette.helmet, 0, agency === 'county' ? 2.04 : 2.035, -.015, agency === 'county' ? .45 : .59, .19, .46);
    p(palette.helmet, 0, 1.965, agency === 'county' ? -.02 : -.24, agency === 'county' ? .72 : .58, .055, agency === 'county' ? .66 : .31);
    p(palette.armor, 0, 2.005, -.015, agency === 'county' ? .46 : .60, .045, .47);
    p(palette.trim, -.20, 1.32, -.22, .12, .15, .03, 'police-badge');
    p(palette.trim, 0, 2.045, -.255, .12, .085, .025);
    p(palette.armor, .18, 1.19, -.215, .18, .13, .035);
    p(palette.trim, .18, 1.33, -.22, .18, .035, .025);
    for (const side of [-1, 1]) p(palette.armor, side * .23, 1.465, 0, .15, .035, .34);
  }
  group.userData.policeAgency = agency;
}

/** Service vehicles have hollow cabins, real working wheels and bone-bound occupied seats.
 * All opaque details share the body batch; lamps and breakable glass retain their rigs. */
export function buildPoliceVehicle(options: {
  group: THREE.Group; definition: VehicleDefinition; materials: PoliceVehicleMaterials; box: BoxBuilder;
}): PoliceVehicleParts | undefined {
  const { group: g, definition, materials: m, box: makeBox } = options;
  if (!policeModels.has(definition.id)) return undefined;
  const id = definition.id, w = definition.spec.width, l = definition.spec.length, h = definition.visual.height;
  const profile = policeUnitProfile(id), agency = profile.agency;
  const military = agency === 'military', tactical = agency === 'swat', county = agency === 'county';
  const transport = id === 'garrison-transport', jeep = id === 'garrison-jeep' || id === 'garrison-recon';
  const suv = definition.visual.body === 'suv', trail = id === 'county-trailwarden', unmarked = id === 'detective-unmarked';
  const armored = tactical && id !== 'swat-entry-van' && id !== 'swat-command';
  const wheelPivots: THREE.Group[] = [], wheelRadii: number[] = [], crewPivots: THREE.Group[] = [];
  // Indexed boxes retain flat voxel faces and keep crew plus six wheels below the fleet vertex budget.
  const compactCube = new THREE.BufferGeometry();
  compactCube.setAttribute('position', new THREE.Float32BufferAttribute([
    -.5, -.5, -.5, .5, -.5, -.5, .5, .5, -.5, -.5, .5, -.5,
    -.5, -.5, .5, .5, -.5, .5, .5, .5, .5, -.5, .5, .5,
  ], 3));
  compactCube.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
  compactCube.setIndex([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2]);
  compactCube.computeVertexNormals();
  const box: BoxBuilder = (parent, material, x, y, z, width, height, depth, name) => {
    const mesh = makeBox(parent, material, x, y, z, width, height, depth, name);
    const surface = material as THREE.MeshStandardMaterial;
    if (!surface.emissive || surface.emissiveIntensity === 0 || surface.emissive.getHex() === 0) {
      mesh.geometry = compactCube; mesh.userData.fleetGeometry = true; mesh.userData.fleetFlatShading = true;
    }
    return mesh;
  };
  const materialCache = new Map<number, THREE.Material>();
  const solid = (color: number) => {
    let material = materialCache.get(color);
    if (!material) { material = new THREE.MeshStandardMaterial({ color, roughness: .82 }); materialCache.set(color, material); }
    return material;
  };
  const p = (material: THREE.Material, x: number, y: number, z: number, width: number, height: number, depth: number, name?: string) =>
    box(g, material, x, y, z, width, height, depth, name);
  const cream = county ? solid(0xd7ccb0) : m.accent;
  const agencyInk = county ? solid(0x344a3c) : military ? solid(0xd7d4b6) : solid(0xd5d9d8);
  const fieldCanvas = military ? solid(0x858065) : m.darker, upholstery = solid(military ? 0x4c5340 : 0x30373c);
  const beam = (parent: THREE.Object3D, material: THREE.Material, a: number[], b: number[], width: number, depth = width) => {
    const from = new THREE.Vector3(a[0], a[1], a[2]), delta = new THREE.Vector3(b[0], b[1], b[2]).sub(from);
    const middle = from.addScaledVector(delta, .5);
    const mesh = box(parent, material, middle.x, middle.y, middle.z, width, delta.length(), depth);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    return mesh;
  };
  const pane = (x: number, y: number, z: number, width: number, height: number, depth: number) => {
    const across = width > depth, span = across ? width : depth, strips = Math.max(1, Math.ceil(span / .55));
    for (let i = 0; i < strips; i++) p(m.glass, x + (across ? (i - (strips - 1) / 2) * span / strips : 0), y,
      z + (across ? 0 : (i - (strips - 1) / 2) * span / strips), across ? width / strips : width,
      height, across ? depth : depth / strips, 'vehicle-glass');
  };
  const badge = (side: number, x: number, y: number, z: number, size: number) => {
    const gold = county ? solid(0xbc9a53) : agencyInk;
    p(gold, side * x, y, z, .025, size, size * .35, 'agency-door-badge');
    p(gold, side * (x + .006), y, z, .025, size * .35, size);
    if (county) for (const angle of [-Math.PI / 4, Math.PI / 4]) {
      const arm = p(gold, side * (x + .012), y, z, .02, size * .8, size * .22); arm.rotation.x = angle;
    }
  };
  const wheel = (side: number, z: number, radius: number, front: boolean) => {
    const pivot = new THREE.Group(); pivot.name = front ? 'wheel-front' : 'wheel-rear';
    const tireWidth = transport ? .36 : tactical ? .34 : suv || jeep ? .32 : .25;
    const envelope = front ? (tireWidth / 2 + .035) * Math.cos(.48) + radius * Math.sin(.48) : tireWidth / 2 + .035;
    pivot.position.set(side * Math.min(w * .405, w / 2 + .025 - envelope), radius + .035, z); g.add(pivot);
    const bands = 7, step = radius * 2 / bands;
    for (let i = 0; i < bands; i++) {
      const bandZ = -radius + step * (i + .5), edge = Math.abs(bandZ) + step / 2;
      box(pivot, m.rubber, 0, 0, bandZ, tireWidth, Math.sqrt(Math.max(.001, radius * radius - edge * edge)) * 2, step);
    }
    if (suv || military || tactical) for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      const tread = box(pivot, m.cabin, 0, Math.cos(angle) * (radius - .035), Math.sin(angle) * (radius - .035), tireWidth * 1.03, .035, .08);
      tread.rotation.x = angle;
    }
    const hubX = side * (tireWidth / 2 + .012), rim = military || tactical ? m.darker : m.trim;
    for (let band = -1; band <= 1; band++) {
      const rz = band * radius * .33;
      box(pivot, rim, hubX, 0, rz, .025, Math.sqrt((radius * .56) ** 2 - (Math.abs(rz) + radius * .165) ** 2) * 2, radius * .33);
    }
    box(pivot, m.cabin, hubX + side * .02, 0, 0, .022, radius * .25, radius * .25);
    for (let lug = 0; lug < 5; lug++) {
      const angle = lug * Math.PI * 2 / 5;
      box(pivot, m.trim, hubX + side * .03, Math.cos(angle) * radius * .28, Math.sin(angle) * radius * .28, .025, .035, .035);
    }
    wheelPivots.push(pivot); wheelRadii.push(radius);
  };
  const r = transport ? .54 : armored ? .48 : tactical ? .43 : trail || military ? .43 : suv ? .4 : .34;
  const floor = transport ? 1.05 : tactical ? .90 : trail || military ? .72 : suv ? .65 : .48;
  const waist = transport ? 1.80 : tactical ? h * (id === 'swat-command' ? .46 : .59) : trail || military ? 1.22 : suv ? 1.16 : .98;
  const axleZs = definition.visual.axles === 3 ? [-l * .32, l * .18, l * .35] : [-l * .32, l * .32];
  let roofY = h, roofZ = 0, lampY = waist - .18;
  const lampFront = l * .477, lampSide = w * .34;
  p(m.cabin, 0, floor - .17, 0, w * .66, .25, l * .9, 'ladder-frame');
  for (const side of [-1, 1]) {
    p(m.darker, side * w * .27, floor - .10, 0, .15, .20, l * .85);
    for (const axleZ of axleZs) {
      p(m.cabin, 0, r + .06, axleZ, w * .74, .14, .15);
      p(m.darker, side * w * .28, r + .09, axleZ, .10, .09, .65);
      wheel(side, axleZ, r, axleZ < 0);
    }
  }
  const seat = (x: number, y: number, z: number, rotation = 0, bench = false) => {
    const group = new THREE.Group(); group.position.set(x, y, z); group.rotation.y = rotation; g.add(group);
    box(group, upholstery, 0, -.06, .015, .52, .14, .50, 'crew-seat');
    box(group, upholstery, 0, .20, .21, .52, .48, .11);
    if (!bench) box(group, upholstery, 0, .52, .22, .26, .16, .12);
  };
  const crew = (index: number, x: number, y: number, z: number, rotation = 0) => {
    const pivot = new THREE.Group(); pivot.name = `police-crew-${index}`; pivot.position.set(x, y, z); pivot.rotation.y = rotation; g.add(pivot);
    const palette = policeUniformPalette(agency), cloth = solid(unmarked ? 0x495258 : palette.shirt), gear = solid(palette.armor);
    const skin = solid([0xb98d6b, 0x8c6349, 0xd5af8d, 0xa77754][index % 4]);
    const b = (material: THREE.Material, px: number, py: number, pz: number, width: number, height: number, depth: number) =>
      box(pivot, material, px, py, pz, width, height, depth);
    b(cloth, 0, .29, .02, .38, .45, .28); b(skin, 0, .66, -.015, .27, .29, .26);
    if (military || tactical) {
      b(gear, 0, .28, -.012, .41, .36, .32);
      for (const sx of [-.10, .10]) b(cloth, sx, .17, -.19, .15, .14, .075);
      b(solid(palette.helmet), 0, .80, -.005, .34, .18, .33);
      b(solid(palette.helmet), 0, .90, -.005, .26, .055, .26);
      b(solid(palette.trim), 0, .79, -.176, military ? .12 : .16, .045, .015);
    } else if (unmarked) {
      b(solid(0x302b2a), 0, .81, .01, .29, .095, .27);
      b(solid(0x8fa9c4), 0, .43, -.13, .10, .12, .025);
      b(solid(palette.trim), -.10, .09, -.13, .07, .05, .018);
    } else {
      b(solid(palette.helmet), 0, .83, .005, .32, .11, .29);
      b(solid(palette.helmet), 0, .79, -.065, county ? .43 : .32, .035, county ? .39 : .29);
      b(solid(palette.trim), -.10, .39, -.131, .07, .085, .015);
    }
    for (const side of [-1, 1]) {
      b(solid(palette.trousers), side * .115, .01, -.14, .17, .17, .40);
      b(solid(palette.trousers), side * .115, -.15, -.30, .16, .26, .17);
      b(m.rubber, side * .115, -.29, -.36, .19, .13, .29);
      b(cloth, side * .215, .30, -.11, .12, .15, .30);
      b(military || tactical ? gear : skin, side * .215, .28, -.27, .12, .10, .12);
    }
    crewPivots.push(pivot);
  };
  const cabinShell = (front: number, rear: number, top: number, width: number, rows = 1, roofMaterial: THREE.Material = m.paint) => {
    const center = (front + rear) / 2, length = rear - front, windowLow = waist + .08, windowHigh = top - .16;
    p(m.cabin, 0, floor, center, width, .14, length);
    p(m.paint, 0, waist - .20, rear, width, .46, .10);
    p(roofMaterial, 0, top - .035, center, width + .06, .13, length + .04, 'service-cab-roof');
    for (const side of [-1, 1]) {
      p(m.paint, side * (width / 2 - .055), (floor + waist) / 2, center, .12, waist - floor, length);
      for (const z of [front, rear]) p(roofMaterial, side * (width / 2 - .035), (waist + top) / 2, z, .09, top - waist, .10);
      pane(side * (width / 2 - .015), (windowLow + windowHigh) / 2, center, .025, windowHigh - windowLow, length - .16);
      for (let row = 0; row < rows; row++) {
        const z = front + length * (row + 1) / rows;
        if (row < rows - 1) p(roofMaterial, side * width / 2, (waist + top) / 2, z, .08, top - waist, .095);
        p(m.trim, side * (width / 2 + .02), waist - .07, z - .22, .035, .045, .18);
        p(m.darker, side * (width / 2 + .006), (floor + waist) / 2, z - .045, .015, waist - floor - .07, .018);
      }
      p(m.darker, side * w * .46, waist + .15, front + .10, .14, .14, .21, 'wing-mirror');
      p(m.trim, side * w * .462, waist + .15, front + .215, .09, .095, .012);
      beam(g, m.cabin, [side * width / 2, waist + .04, front + .11], [side * w * .46, waist + .14, front + .11], .04);
    }
    pane(0, (windowLow + windowHigh) / 2, front - .01, width - .14, windowHigh - windowLow, .025);
    pane(0, (windowLow + windowHigh) / 2, rear + .01, width - .14, windowHigh - windowLow, .025);
    p(m.cabin, 0, waist + .03, front + .17, width - .16, .17, .28, 'dashboard');
    for (const side of [-1, 1]) {
      const wiper = p(m.cabin, side * width * .22, windowLow + .11, front - .034, .025, .29, .018); wiper.rotation.z = -.55;
    }
    p(m.rubber, -width * .25, waist + .12, front + .36, .32, .055, .25, 'steering-wheel');
    p(m.trim, -width * .25, waist + .15, front + .36, .045, .025, .23);
    roofY = top + .025; roofZ = center;
  };
  const bonnet = (rear: number, top: number, front = -l * .455, width = w * .85) => {
    p(m.paint, 0, (floor + top) / 2, (front + rear) / 2, width, top - floor, rear - front, 'engine-bay');
    p(m.paint, 0, top + .025, (front + rear) / 2, width * .95, .08, rear - front - .07, 'bonnet');
    for (const side of [-1, 1]) p(m.darker, side * width * .41, top + .07, (front + rear) / 2, .018, .015, rear - front - .14);
  };
  const bumpers = (frontY: number, rearY = frontY, ram = false) => {
    for (const end of [-1, 1]) p(m.cabin, 0, end < 0 ? frontY : rearY, end * l * .475, w * .92, .19, .19, end < 0 ? 'front-bumper' : 'rear-bumper');
    if (ram) {
      for (const side of [-1, 1]) p(m.cabin, side * w * .24, frontY + .27, -l * .489, .08, .56, .08);
      p(m.cabin, 0, frontY + .50, -l * .489, w * .62, .075, .075, 'push-bar');
      p(m.darker, 0, frontY + .18, -l * .487, w * .54, .09, .11);
    }
    for (const side of [-1, 1]) p(m.trim, side * w * .28, frontY - .08, -l * .477, .07, .08, .14, 'recovery-eye');
  };
  const arches = (top: number, strong = false) => {
    for (const side of [-1, 1]) for (const z of axleZs) {
      const width = strong ? .20 : .13;
      p(m.darker, side * (w / 2 - width / 2 - .01), top, z, width, .13, r * 1.72, 'wheel-arch');
      for (const end of [-1, 1]) {
        const slope = p(m.darker, side * (w / 2 - width / 2 - .01), top - .12, z + end * r * .9, width, .34, .12); slope.rotation.x = end * -.38;
      }
    }
  };
  const rearSpare = (z: number, y: number, scale = 1) => {
    const radius = .40 * scale, width = .21;
    for (let band = -2; band <= 2; band++) {
      const x = band * radius * .35, edge = Math.abs(x) + radius * .175;
      p(m.rubber, x, y, z, radius * .35, Math.sqrt(radius * radius - edge * edge) * 2, width, 'rear-spare');
    }
    p(m.darker, 0, y, z + width * .53, .31 * scale, .31 * scale, .035);
    p(m.trim, 0, y, z + width * .66, .11 * scale, .11 * scale, .03);
  };

  if (transport) {
    const cabFront = -l * .305, cabRear = -l * .08, cabTop = h * .89;
    bonnet(cabFront, 1.77, -l * .453, w * .79);
    cabinShell(cabFront, cabRear, cabTop, w * .86);
    for (let index = 0; index < 2; index++) {
      const x = (index ? 1 : -1) * w * .22, z = -l * .174;
      seat(x, 1.55, z); crew(index, x, 1.55, z);
    }
    const bedFront = -l * .055, bedRear = l * .455, bedCenter = (bedFront + bedRear) / 2, bedLength = bedRear - bedFront, bedFloor = 1.28;
    p(m.darker, 0, bedFloor, bedCenter, w * .93, .20, bedLength, 'open-troop-bed');
    p(fieldCanvas, 0, bedFloor + .115, bedCenter, w * .87, .04, bedLength - .12);
    for (const side of [-1, 1]) {
      p(m.paint, side * w * .447, bedFloor + .31, bedCenter, .12, .56, bedLength);
      p(m.darker, side * w * .453, bedFloor + .62, bedCenter, .11, .08, bedLength);
      for (let rib = 0; rib < 4; rib++) p(m.darker, side * w * .474, bedFloor + .30, bedFront + .13 + rib * (bedLength - .26) / 3, .045, .57, .085);
      p(upholstery, side * w * .323, bedFloor + .48, bedCenter, .46, .13, bedLength - .40, 'troop-bench');
      p(upholstery, side * w * .405, bedFloor + .74, bedCenter, .10, .46, bedLength - .42);
      for (const z of [bedFront + .13, bedRear - .13]) {
        p(m.paint, side * w * .42, (h + bedFloor) / 2, z, .055, h - bedFloor, .065, 'canopy-bow');
        beam(g, m.paint, [side * w * .42, h, z], [side * w * .26, h + .12, z], .06);
      }
      // Canvas rolls leave every rear passenger visible from gameplay height.
      p(fieldCanvas, side * w * .427, h - .07, bedCenter, .16, .18, bedLength - .12, 'rolled-canvas');
      for (let row = 0; row < 3; row++) {
        const index = 2 + (side < 0 ? 0 : 3) + row;
        if (index < profile.crewSize) crew(index, side * w * .32, bedFloor + .56,
          bedFront + .67 + row * (bedLength - 1.34) / 2, side < 0 ? -Math.PI / 2 : Math.PI / 2);
      }
    }
    for (const z of [bedFront + .13, bedRear - .13]) p(m.paint, 0, h + .12, z, w * .52, .06, .065);
    p(m.paint, 0, bedFloor + .27, bedFront, w * .87, .54, .11);
    // Center gap and footholds coincide with the crew AI's two tailgate exit lanes.
    for (const side of [-1, 1]) {
      p(m.paint, side * w * .35, bedFloor + .28, bedRear, w * .22, .54, .10);
      p(m.trim, side * w * .23, .72, l * .472, .36, .065, .22, 'tailgate-step');
      p(m.darker, side * w * .33, .80, -l * .01, .42, .40, .76, 'underbed-locker');
      p(m.darker, side * w * .41, .36, l * .35 + r + .06, .33, .53, .045, 'mudflap');
    }
    p(m.darker, 0, .76, l * .472, w * .78, .12, .13);
    arches(1.28, true); bumpers(.76, .81, true);
    lampY = 1.51; roofY = cabTop + .025; roofZ = -l * .19;
  } else if (jeep) {
    const front = -l * .145, rear = l * .365, top = h - .06;
    bonnet(front, waist + .07, -l * .445, w * .74);
    p(m.cabin, 0, floor, (front + rear) / 2, w * .80, .15, rear - front);
    p(m.paint, 0, waist - .18, rear, w * .86, .48, .13);
    for (const side of [-1, 1]) {
      p(m.paint, side * w * .40, floor + .17, l * .12, .12, .37, l * .46);
      p(m.darker, side * w * .46, floor - .08, l * .06, .14, .07, l * .37, 'running-board');
      beam(g, m.paint, [side * w * .40, waist, front], [side * w * .40, top, front + .08], .075);
      beam(g, m.cabin, [side * w * .39, floor, l * .11], [side * w * .39, top, l * .11], .07);
      beam(g, m.cabin, [side * w * .39, top, l * .11], [side * w * .39, waist + .13, rear - .02], .07);
      p(m.paint, side * w * .465, waist + .16, front + .04, .13, .18, .09, 'field-mirror');
    }
    p(m.paint, 0, top, front + .08, w * .85, .075, .085, 'folding-windscreen');
    pane(0, (waist + top) / 2, front + .04, w * .74, top - waist - .12, .025);
    p(m.cabin, 0, top, l * .11, w * .80, .075, .075, 'roll-bar');
    if (id === 'garrison-recon') {
      p(fieldCanvas, 0, top + .045, l * .225, w * .83, .09, l * .30, 'scout-canvas');
      for (const side of [-1, 1]) p(fieldCanvas, side * w * .40, top - .10, l * .225, .06, .23, l * .30);
    }
    const seatY = floor + .24;
    g.userData.driverSeat = { x: -w * .215, y: seatY, z: -l * .015 };
    for (let index = 0; index < profile.crewSize; index++) {
      const x = (index % 2 ? 1 : -1) * w * .215, z = index < 2 ? -l * .015 : l * .25;
      seat(x, seatY, z); crew(index, x, seatY, z);
    }
    p(m.cabin, -w * .22, waist + .12, front + .30, .31, .055, .23, 'steering-wheel');
    rearSpare(l * .452, waist + .13, .91);
    p(fieldCanvas, -w * .31, waist, l * .43, .25, .42, .14, 'jerry-can');
    p(m.trim, -w * .31, waist + .24, l * .43, .15, .065, .055);
    beam(g, m.darker, [w * .44, waist - .18, .02], [w * .44, waist - .10, l * .27], .045);
    p(fieldCanvas, w * .39, waist + .09, l * .30, .22, .26, .36, 'field-pack');
    arches(r * 2 + .14, true); bumpers(floor - .04, floor + .02, true);
    roofY = top + .06; roofZ = l * .10;
  } else if (tactical) {
    const command = id === 'swat-command', entry = id === 'swat-entry-van';
    const front = -l * (entry ? .31 : command ? .34 : .29), rear = l * (command ? -.12 : .37), width = w * .88;
    bonnet(front, waist, -l * .458, w * .86);
    if (command) {
      cabinShell(front, rear, h * .75, width);
      p(m.paint, 0, h * .61, l * .18, w * .92, h * .71, l * .58, 'command-body');
      p(m.darker, 0, h - .03, l * .18, w * .94, .14, l * .58);
      for (const side of [-1, 1]) {
        p(m.cabin, side * w * .47, h * .64, l * .18, .035, .60, l * .21, 'equipment-locker');
        p(m.darker, side * w * .49, h * .64, l * .18, .025, .48, l * .18);
        p(agencyInk, side * w * .475, h * .76, l * .37, .03, .17, .34);
      }
      p(m.darker, 0, h + .13, l * .25, w * .40, .22, .66, 'radio-equipment');
      p(m.trim, w * .28, h + .38, l * .28, .035, .65, .035, 'radio-aerial');
      roofY = h * .75 + .03; roofZ = -l * .23;
    } else {
      cabinShell(front, rear, h - .08, width, entry ? 3 : 2);
      for (const side of [-1, 1]) {
        for (let panel = 0; panel < 3; panel++) {
          const z = -l * .12 + panel * l * .19;
          p(m.darker, side * w * .464, waist - .19, z, .08, .53, l * .16, 'ballistic-door-panel');
          p(m.trim, side * w * .49, waist + .12, z - l * .055, .025, .10, .065, 'external-door-hinge');
          p(m.cabin, side * w * .46, h * .78, z, .065, .07, l * .145);
        }
        if (armored) for (const z of [-l * .12, l * .14]) {
          p(m.paint, side * w * .455, h * .88, z, .08, .26, l * .20, 'upper-window-armor');
          p(m.paint, side * w * .455, h * .67, z, .08, .25, l * .20, 'lower-window-armor');
        }
      }
      p(m.darker, 0, h + .01, l * .15, w * .49, .15, l * .22, 'roof-hatch');
      for (const side of [-1, 1]) p(m.cabin, side * w * .37, h + .07, l * .13, .065, .16, l * .39, 'roof-rail');
      if (entry) {
        for (let rung = 0; rung < 5; rung++) p(m.trim, w * .33, floor + .26 + rung * .28, l * .392, .30, .045, .06);
        for (const side of [-1, 1]) p(m.trim, w * .33 + side * .15, h * .60, l * .392, .04, h * .62, .04);
        p(m.darker, 0, h + .17, l * .10, w * .48, .15, l * .28, 'entry-equipment-rack');
      }
      roofY = h + .02; roofZ = -l * .16;
    }
    for (let index = 0; index < profile.crewSize; index++) {
      const x = (index % 2 ? 1 : -1) * w * .22;
      const z = index < 2 ? -l * .18 : l * (.05 + Math.floor((index - 2) / 2) * .16);
      seat(x, floor + .33, z); crew(index, x, floor + .33, z);
    }
    for (const side of [-1, 1]) {
      p(m.cabin, side * w * .46, floor - .11, .05, .15, .09, l * .53, 'tactical-running-board');
      for (const z of [-l * .12, l * .15]) p(m.trim, side * w * .478, floor - .045, z, .10, .025, .35);
      p(m.cabin, side * w * .31, lampY, -l * .478, .035, .40, .08, 'lamp-guard');
      p(m.cabin, side * w * .42, lampY, -l * .478, .035, .40, .08);
      p(m.cabin, side * w * .365, lampY + .20, -l * .478, w * .16, .035, .08);
    }
    arches(r * 2 + .15, true); bumpers(floor - .12, floor - .08, true);
  } else if (suv) {
    const front = -l * (trail ? .16 : .23), rear = l * (trail || military ? .355 : .405), top = h - .06, width = w * (trail ? .85 : .88);
    bonnet(front, waist + .025, -l * .448, w * (trail || military ? .84 : .89));
    cabinShell(front, rear, top, width, trail ? 1 : 2, trail ? cream : military ? fieldCanvas : m.paint);
    if (trail) {
      for (const side of [-1, 1]) {
        p(cream, side * width / 2, (waist + top) / 2, l * .17, .10, top - waist, .22, 'hardtop-quarter-pillar');
        p(m.paint, side * w * .444, waist - .14, l * .06, .075, .46, l * .53);
        p(agencyInk, side * w * .483, waist - .22, l * .05, .02, .12, l * .51, 'sheriff-green-band');
        badge(side, w * .49, waist - .04, -l * .04, .25);
      }
      rearSpare(l * .456, waist + .12);
      p(m.darker, w * .29, top + .20, l * .30, .025, .57, .025, 'whip-aerial');
    } else {
      for (const side of [-1, 1]) {
        p(m.darker, side * w * .46, floor + .10, l * .06, .09, .20, l * .54);
        p(m.darker, side * w * .29, top + .08, l * .08, .065, .11, l * .49, 'roof-rail');
        if (!military) {
          p(agencyInk, side * w * .466, waist - .19, -.03, .02, .13, l * .53, 'police-side-band');
          badge(side, w * .48, waist - .015, -l * .10, .21);
        }
      }
      if (military) {
        rearSpare(l * .461, waist + .13, .95);
        p(fieldCanvas, w * .29, top + .18, l * .20, .37, .28, .54, 'field-kit');
        p(m.darker, -w * .28, top + .36, l * .27, .028, .68, .028, 'field-radio-aerial');
      }
    }
    for (let index = 0; index < profile.crewSize; index++) {
      const x = (index % 2 ? 1 : -1) * w * .215, z = index < 2 ? -l * .025 : l * .22;
      seat(x, floor + .22, z); crew(index, x, floor + .22, z);
    }
    for (const side of [-1, 1]) p(m.cabin, side * w * .46, floor - .10, .03, .15, .065, l * .36, 'side-step');
    arches(r * 2 + .16, true); bumpers(floor + .02, floor + .02, true);
  } else {
    const long = id === 'regent-interceptor' || id === 'county-interceptor', fleet = id === 'fleetline-patrol';
    const front = -l * (long ? .245 : fleet ? .21 : .225), rear = l * (long ? .27 : fleet ? .24 : .245);
    const top = h - (long ? .09 : .035), width = w * (long ? .81 : .85);
    bonnet(front, waist - (fleet ? .055 : .005), -l * .457, w * .91);
    cabinShell(front, rear, top, width, 2, county ? cream : m.paint);
    p(m.paint, 0, (floor + waist) / 2, (rear + l * .46) / 2, w * .91, waist - floor, l * .46 - rear, 'separate-trunk');
    p(m.paint, 0, waist + .025, l * .36, w * .87, .08, l * .22);
    for (const side of [-1, 1]) {
      p(m.paint, side * w * .455, (floor + waist) / 2, 0, .08, waist - floor, l * .86);
      if (!unmarked) {
        p(county ? cream : agencyInk, side * w * .481, waist - .21, -.02, .02, .39, l * .42, 'patrol-door-panel');
        p(county ? agencyInk : m.darker, side * w * .493, waist - .075, 0, .018, .065, l * .66);
        badge(side, w * .505, waist - .15, -l * .09, .19);
      }
      p(m.trim, side * w * .47, floor + .07, 0, .03, .055, l * .57);
    }
    for (let index = 0; index < profile.crewSize; index++) {
      const x = (index % 2 ? 1 : -1) * w * .21, z = index < 2 ? -l * .08 : l * .15;
      seat(x, floor + .20, z); crew(index, x, floor + .20, z);
    }
    if (long) p(m.darker, 0, waist + .09, l * .425, w * .75, .055, .16, 'interceptor-trunk-lip');
    if (!unmarked) {
      p(m.darker, -w * .38, waist + .38, front + .03, .17, .19, .18, 'driver-spotlight');
      p(m.trim, -w * .38, waist + .38, front - .075, .13, .14, .04);
    }
    p(m.cabin, -w * .31, top + .25, l * .31, .02, .57, .02, 'radio-aerial');
    arches(r * 2 + .14); bumpers(floor + .01, floor + .01, !unmarked && !fleet);
  }
  p(m.cabin, 0, lampY, -lampFront + .025, w * .49, .27, .07, 'recessed-grille');
  const verticalGrille = military || trail;
  for (let bar = 0; bar < (verticalGrille ? 7 : 4); bar++) p(military || tactical ? m.darker : m.trim,
    verticalGrille ? (bar - 3) * w * .055 : 0, lampY + (verticalGrille ? 0 : (bar - 1.5) * .052), -lampFront - .016,
    verticalGrille ? .035 : w * .43, verticalGrille ? .23 : .018, .022);
  p(m.accent, 0, lampY, -lampFront - .035, .10, .075, .018, 'fleet-maker-badge');
  for (const side of [-1, 1]) {
    p(m.cabin, side * lampSide, lampY, -lampFront + .025, w * .20, .27, .12);
    p(m.trim, side * lampSide, lampY, -lampFront - .038, w * .17, .21, .025);
    p(m.headlight, side * lampSide, lampY, -lampFront - .058, w * (military || trail ? .12 : .145), .15, .035, side < 0 ? 'headlight' : 'headlight-right');
    p(m.cabin, side * w * .36, lampY - .035, l * .474, .28, .30, .09);
    p(m.brakeLamp, side * w * .36, lampY - .015, l * .483, .22, .17, .045, 'brake-light');
    p(m.amber, side * w * .46, lampY - .03, -l * .38, .035, .085, .15, 'side-marker');
    if (military) {
      p(agencyInk, side * w * .46, waist - .12, -l * .09, .02, .15, .30, 'military-unit-mark');
      p(m.cabin, side * w * .38, lampY + .16, -lampFront - .03, .27, .045, .10, 'blackout-lamp-hood');
    }
  }
  p(solid(0xd9d5bf), 0, transport ? .83 : floor + .06, l * .486, .43, .14, .025, 'rear-plate');
  for (let digit = -2; digit <= 2; digit++) p(m.cabin, digit * .065, transport ? .83 : floor + .06, l * .501, .032, .065, .012);
  g.userData.policeAgency = agency;
  // Only attached construction colors enter bakeModel's ownership set.
  const attached = new Set<THREE.Material>();
  g.traverse(object => {
    if (object instanceof THREE.Mesh) for (const material of Array.isArray(object.material) ? object.material : [object.material]) attached.add(material);
  });
  for (const material of materialCache.values()) if (!attached.has(material)) material.dispose();
  return { wheelPivots, wheelRadii, crewPivots, roofY, roofZ, headlightY: lampY, headlightFront: lampFront + .058, headlightSide: lampSide };
}
