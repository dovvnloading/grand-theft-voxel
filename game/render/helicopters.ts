import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Collider, GameState, VehicleDamageState, VehicleState, ViewBounds, WorldDefinition } from '../core/types';
import { helicopterCanSee, helicopterSearchFocus, HELICOPTER_ROTOR_HEIGHT } from '../core/helicopters';
import { policeIdentifies } from '../core/police-identification';
import { vehicleLampStrength } from '../core/vehicle-damage';
import type { VehicleDefinition } from '../vehicle-types';
import { worldCollisionIndex } from '../navigation';

type FlightPose = { flight?: VehicleState['flight']; health?: number; damage?: Partial<VehicleDamageState>; driver?: string | null; siren: boolean; speed?: number };
/** Interpolated airframe attitude between fixed simulation steps. */
export interface HelicopterAttitude { pitch: number; roll: number }
/** Centre of mass under the mast, in the root's frame: the airframe tilts about this point. */
const PIVOT_Y = 1.5, PIVOT_Z = -1.47;
interface HelicopterRig {
  /** Pivots at the rotor mast's centre of mass; carries pitch, roll, skid squash and hover bob. */
  attitude: THREE.Group;
  /** The rotor disc tilts slightly ahead of the airframe, toward the commanded attitude. */
  disc: THREE.Group;
  fuselage: THREE.Group; mainRotor: THREE.Group; tailRotor: THREE.Group;
  rotorBlur: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  tailBlur: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  paint: THREE.MeshStandardMaterial; glass: THREE.MeshStandardMaterial;
  lamps: THREE.MeshStandardMaterial[]; pilot: THREE.Group; searchlight: THREE.Mesh;
  phase: number; tailPhase: number; previousTime: number;
}

/** Parts are baked by finish: the detailed cabin costs two draws, not one per voxel. */
class AirframeBatch {
  readonly pieces: THREE.BufferGeometry[] = [];
  private color = new THREE.Color();
  add(geometry: THREE.BufferGeometry, color: number): void {
    const count = geometry.getAttribute('position').count;
    const colors = new Float32Array(count * 3); this.color.setHex(color);
    for (let i = 0; i < count; i++) colors.set([this.color.r, this.color.g, this.color.b], i * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3)); this.pieces.push(geometry);
  }
  box(color: number, x: number, y: number, z: number, width: number, height: number, depth: number, rx = 0, ry = 0, rz = 0): void {
    this.add(new THREE.BoxGeometry(width, height, depth).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), color);
  }
  bar(color: number, a: THREE.Vector3, b: THREE.Vector3, width: number, depth = width): void {
    const delta = b.clone().sub(a), middle = a.clone().add(b).multiplyScalar(.5), shape = new THREE.BoxGeometry(width, delta.length(), depth);
    shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()));
    shape.translate(middle.x, middle.y, middle.z); this.add(shape, color);
  }
  quad(color: number, a: number[], b: number[], c: number[], d: number[]): void {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
    shape.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
    shape.computeVertexNormals(); this.add(shape, color);
  }
  mesh(name: string, material: THREE.MeshStandardMaterial): THREE.Mesh {
    const pieces = this.pieces.map(geometry => geometry.index ? geometry.toNonIndexed() : geometry);
    const geometry = mergeGeometries(pieces)!;
    for (const part of new Set([...this.pieces, ...pieces])) part.dispose();
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
  }
}
const lettering: Record<string, string[]> = {
  P: ['1110', '1001', '1001', '1110', '1000', '1000'], O: ['0110', '1001', '1001', '1001', '1001', '0110'],
  L: ['1000', '1000', '1000', '1000', '1000', '1111'], I: ['111', '010', '010', '010', '010', '111'],
  C: ['0111', '1000', '1000', '1000', '1000', '0111'], E: ['1111', '1000', '1110', '1000', '1000', '1111'],
  V: ['1001', '1001', '1001', '1001', '0110', '0110'], B: ['1110', '1001', '1110', '1001', '1001', '1110'],
  '0': ['0110', '1001', '1011', '1101', '1001', '0110'], '7': ['1111', '0001', '0010', '0010', '0100', '0100'],
};
function stencil(batch: AirframeBatch, word: string, color: number, origin: THREE.Vector3, across: THREE.Vector3, up: THREE.Vector3, pixel: number): void {
  let cursor = 0;
  for (const letter of word) {
    const cells = lettering[letter]; if (!cells) { cursor += 3; continue; }
    for (let row = 0; row < cells.length; row++) for (let column = 0; column < cells[row].length; column++) if (cells[row][column] === '1') {
      const p = origin.clone().addScaledVector(across, (cursor + column) * pixel).addScaledVector(up, (5 - row) * pixel);
      batch.box(color, p.x, p.y, p.z, Math.abs(across.x + up.x) * pixel * .82 + .009,
        Math.abs(across.y + up.y) * pixel * .82 + .009, Math.abs(across.z + up.z) * pixel * .82 + .009);
    }
    cursor += cells[0].length + 1;
  }
}

/** Kestrel utility airframe. Nose is -Z; skids sit on local zero, matching flight altitude. */
export function createHelicopterMesh(definition: VehicleDefinition, color?: number): THREE.Group {
  const root = new THREE.Group(); root.name = `vehicle-${definition.id}`;
  const attitude = new THREE.Group(); attitude.name = 'helicopter-attitude'; attitude.position.set(0, PIVOT_Y, PIVOT_Z); root.add(attitude);
  const fuselage = new THREE.Group(); fuselage.name = 'helicopter-airframe'; attitude.add(fuselage);
  const police = definition.visual.livery === 'police', hull = color ?? definition.spec.color;
  const cream = police ? 0xe2e7e2 : 0xe5d9b7, dark = police ? 0x172c3c : 0x314547;
  const steel = 0x778a8b, rubber = 0x1a2429, stripe = police ? 0xa9bdc0 : 0x334f51;
  fuselage.scale.set(definition.spec.width / 3.1, 1, definition.spec.length / 10.2);
  // Center the asymmetric cabin and long tail on the hull collision footprint.
  fuselage.position.set(0, -PIVOT_Y, -1.45 - PIVOT_Z);
  const body = new AirframeBatch(), windows = new AirframeBatch();
  body.box(hull, 0, 1.02, -.65, 2.34, .74, 4.16);
  body.box(hull, 0, 1.33, -2.42, 1.94, .53, .75, -.16);
  body.box(cream, 0, .69, -.62, 1.99, .22, 3.83);
  body.box(dark, 0, 1.69, -.54, 2.30, .97, 3.63);
  body.box(hull, 0, 2.32, -.43, 2.32, .20, 3.26);
  body.box(cream, 0, 2.45, -.12, 2.13, .10, 2.74);
  body.box(hull, 0, 1.49, 1.34, 1.78, 1.15, .85);
  body.box(hull, 0, 1.67, 2.08, 1.03, .64, 1.03, -.12);
  body.box(dark, 0, 2.54, .61, 1.31, .28, 1.65);
  body.box(cream, 0, 2.74, .72, 1.15, .24, 1.44);
  for (const side of [-1, 1]) {
    // Air intakes, turbine exhausts, access panels and door framing.
    body.box(rubber, side * .65, 2.58, .64, .10, .24, .85);
    for (let i = 0; i < 5; i++) body.box(steel, side * .711, 2.59, .31 + i * .16, .035, .19, .039);
    body.box(steel, side * .49, 2.55, 1.53, .35, .31, .50);
    body.box(rubber, side * .49, 2.55, 1.797, .25, .20, .035);
    body.box(cream, side * 1.181, 1.34, -.63, .035, .28, 3.66);
    body.box(stripe, side * 1.205, 1.10, -.58, .024, .10, 3.50);
    body.box(hull, side * 1.207, 1.75, -.61, .049, 1.02, .065);
    body.box(hull, side * 1.20, 1.75, .87, .055, .98, .10);
    body.box(steel, side * 1.243, 1.48, -.84, .07, .06, .29);
    body.box(steel, side * 1.242, 1.47, .65, .06, .06, .23);
    body.box(dark, side * 1.215, 1.42, -.48, .022, .055, .37);
    windows.box(0x54828b, side * 1.18, 1.92, -1.48, .055, .64, 1.49);
    windows.box(0x426b78, side * 1.181, 1.92, .13, .055, .64, 1.25);
    windows.quad(0x517e88, [side * .075, 1.48, -2.94], [side * 1.00, 1.48, -2.72], [side * 1.06, 2.28, -2.10], [side * .075, 2.30, -2.22]);
    body.bar(cream, new THREE.Vector3(side * 1.02, 1.47, -2.76), new THREE.Vector3(side * 1.13, 2.32, -2.09), .09);
    body.bar(dark, new THREE.Vector3(side * .43, 1.52, -2.87), new THREE.Vector3(side * .62, 1.79, -2.64), .035);
    // Skids have angled toe shoes and both supporting cross tubes.
    body.box(steel, side * 1.37, .12, -.18, .17, .20, 4.90);
    body.box(rubber, side * 1.37, .055, -.16, .18, .05, 3.30);
    body.bar(steel, new THREE.Vector3(side * 1.37, .12, -2.54), new THREE.Vector3(side * 1.37, .35, -2.94), .15);
    for (const z of [-1.52, .98]) body.bar(steel, new THREE.Vector3(side * .73, .79, z), new THREE.Vector3(side * 1.37, .20, z + .18), .14);
    body.box(dark, side * .81, .56, -.85, .22, .14, .24);
    // Connected steps, grab handles, service-panel seams and fasteners catch
    // the light without adding a material or a draw call to the airframe.
    body.box(rubber, side * 1.37, .24, -.72, .24, .045, .83);
    body.bar(steel, new THREE.Vector3(side * 1.24, 1.24, .94), new THREE.Vector3(side * 1.24, 1.70, .94), .045);
    for (const y of [1.24, 1.70]) body.box(steel, side * 1.195, y, .94, .12, .045, .045);
    body.box(dark, side * .903, 1.53, 1.36, .022, .49, .52);
    body.box(hull, side * .92, 1.53, 1.36, .022, .43, .46);
    for (const z of [1.16, 1.56]) for (const y of [1.35, 1.71]) body.box(steel, side * .936, y, z, .018, .035, .035);
    for (const z of [-2.16, -.70, .82]) body.box(steel, side * 1.213, 1.25, z, .035, .045, .09);
    body.box(steel, side * .49, 2.55, 1.72, .38, .34, .045);
  }
  body.bar(cream, new THREE.Vector3(0, 1.46, -2.98), new THREE.Vector3(0, 2.35, -2.21), .095);
  body.box(hull, 0, 1.89, 3.06, .72, .55, 1.44, -.09);
  body.box(hull, 0, 2.04, 4.18, .49, .43, 1.16, -.08);
  body.box(cream, 0, 2.16, 5.18, .31, .31, 1.12, -.08);
  body.box(hull, 0, 2.26, 5.90, .23, .28, .52);
  body.box(cream, 0, 2.16, 4.66, 2.65, .11, .53, 0, .08);
  for (const side of [-1, 1]) body.box(hull, side * 1.28, 2.19, 4.76, .13, .18, .54);
  body.box(hull, 0, 2.76, 5.62, .16, 1.29, .72, -.23);
  body.box(cream, 0, 3.34, 5.74, .18, .14, .74, -.23);
  body.box(dark, 0, 1.98, 5.80, .20, .45, .47, .30);
  body.box(steel, 0, 2.95, -.02, .20, .50, .20);
  body.box(dark, 0, 2.93, -.02, .49, .12, .49);
  body.box(cream, 0, 3.25, -.02, .42, .15, .42);
  for (const side of [-1, 1]) {
    body.bar(steel, new THREE.Vector3(side * .10, 2.94, -.18), new THREE.Vector3(side * .24, 3.23, -.08), .045);
    body.box(dark, side * .089, 2.80, 5.65, .018, .45, .37, -.23);
    for (let i = 0; i < 3; i++) body.box(cream, side * .107, 2.64 + i * .14, 5.63 + i * .03, .018, .065, .34, -.23);
  }
  body.box(steel, 0, 2.53, -1.55, .045, .43, .045, -.32);
  body.box(steel, 0, .57, 1.18, .045, .49, .045, -.25);
  if (police) {
    for (const side of [-1, 1]) {
      body.box(dark, side * 1.225, 1.30, -.10, .027, .36, 1.69);
      stencil(body, 'POLICE', 0xe8eee7, new THREE.Vector3(side * 1.249, 1.20, side < 0 ? -.84 : .58), new THREE.Vector3(0, 0, -side), new THREE.Vector3(0, 1, 0), .047);
      body.box(0xc9b67a, side * 1.244, 1.31, -1.46, .025, .24, .20);
      body.box(0xc9b67a, side * 1.246, 1.31, -1.46, .025, .14, .29);
      body.box(dark, side * 1.43, .97, -.47, .15, .16, 1.28);
      body.box(steel, side * 1.43, .97, -1.23, .085, .085, .34);
    }
    stencil(body, 'POLICE', dark, new THREE.Vector3(-.84, 2.515, -.20), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), .057);
    stencil(body, '07', dark, new THREE.Vector3(-.22, 2.875, .90), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), .07);
    body.box(dark, .64, .79, -2.07, .46, .43, .49, .48);
  } else {
    stencil(body, 'VB', dark, new THREE.Vector3(-.46, 2.515, -.18), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), .105);
    body.box(cream, -.259, 2.09, 4.19, .025, .24, .60); body.box(cream, .259, 2.09, 4.19, .025, .24, .60);
  }
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .49, metalness: .30, flatShading: true });
  const glass = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xa6c9cc, roughness: .17, metalness: .60, side: THREE.DoubleSide });
  fuselage.add(body.mesh('helicopter-fuselage', paint), windows.mesh('helicopter-canopy', glass));
  const pilot = new THREE.Group(); pilot.name = 'helicopter-occupant';
  const pilotBatch = new AirframeBatch();
  pilotBatch.box(dark, -.51, 1.39, -1.48, .37, .42, .30);
  pilotBatch.box(police ? 0x273a46 : 0x545e53, -.51, 1.73, -1.55, .29, .28, .27);
  pilotBatch.box(0xbb9676, -.51, 1.70, -1.706, .20, .14, .025);
  pilot.add(pilotBatch.mesh('helicopter-pilot', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }))); fuselage.add(pilot);
  const rotorPaint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .25 });
  const disc = new THREE.Group(); disc.name = 'main-rotor-disc'; disc.position.set(0, HELICOPTER_ROTOR_HEIGHT - .18, -.02); fuselage.add(disc);
  const mainRotor = new THREE.Group(); mainRotor.name = 'main-rotor';
  const blades = new AirframeBatch();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    blades.box(0x263438, Math.sin(a) * 2.63, 0, Math.cos(a) * 2.63, .27, .055, 4.53, 0, a);
    blades.box(0xe0c891, Math.sin(a) * 4.83, 0, Math.cos(a) * 4.83, .28, .065, .20, 0, a);
    blades.box(0x7d8984, Math.sin(a) * .47, .02, Math.cos(a) * .47, .13, .09, .69, 0, a);
  }
  mainRotor.add(blades.mesh('main-rotor-blades', rotorPaint)); disc.add(mainRotor);
  const rotorBlur = new THREE.Mesh(new THREE.RingGeometry(.58, 4.97, 64), new THREE.MeshBasicMaterial({ color: 0xb1c1ba, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  rotorBlur.name = 'main-rotor-motion'; rotorBlur.rotation.x = -Math.PI / 2; disc.add(rotorBlur);
  const tailRotor = new THREE.Group(); tailRotor.name = 'tail-rotor'; tailRotor.position.set(-.27, 2.56, 5.65);
  const tail = new AirframeBatch();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    tail.box(0x263438, 0, Math.sin(a) * .45, Math.cos(a) * .45, .07, .15, .86, -a);
    tail.box(cream, 0, Math.sin(a) * .83, Math.cos(a) * .83, .08, .16, .13, -a);
  }
  tailRotor.add(tail.mesh('tail-rotor-blades', rotorPaint)); fuselage.add(tailRotor);
  const tailBlur = new THREE.Mesh(new THREE.RingGeometry(.15, .92, 32), new THREE.MeshBasicMaterial({ color: 0xc5d1c7, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  tailBlur.name = 'tail-rotor-motion'; tailBlur.rotation.y = Math.PI / 2; tailBlur.position.copy(tailRotor.position); fuselage.add(tailBlur);
  const lamps: THREE.MeshStandardMaterial[] = [];
  let searchlight!: THREE.Mesh;
  for (const [x, y, z, tint] of [[-1.28, 2.25, .76, 0xff4b32], [1.28, 2.25, .76, 0x54e7a0], [0, 3.43, 5.73, 0xff5c3c], [0, 2.21, 6.15, 0xdce8db], [.64, .65, -2.19, 0xfff1c4]]) {
    const material = new THREE.MeshStandardMaterial({ color: tint, emissive: tint, emissiveIntensity: .1 }); lamps.push(material);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(z < 0 ? .27 : .12, z < 0 ? .17 : .10, .11), material);
    lens.position.set(x, y, z); lens.name = z < 0 ? 'helicopter-searchlight' : 'helicopter-navigation-light'; fuselage.add(lens);
    if (z < 0) searchlight = lens;
    if (z < 0 && !police) lens.visible = false;
  }
  Object.assign(root.userData, { kind: definition.kind, modelId: definition.id, color: color ?? definition.spec.color,
    length: definition.spec.length, width: definition.spec.width, height: definition.visual.height, visualBody: 'helicopter', lightbar: 'none', bedLoad: undefined,
    helicopterRig: { attitude, disc, fuselage, mainRotor, tailRotor, rotorBlur, tailBlur, paint, glass, lamps, pilot, searchlight, phase: 0, tailPhase: 0, previousTime: -1 } satisfies HelicopterRig });
  return root;
}

export function poseHelicopter(model: THREE.Group, state: FlightPose, time: number, reducedFlashes: boolean, reducedMotion = false, attitude?: HelicopterAttitude): void {
  const rig = model.userData.helicopterRig as HelicopterRig | undefined; if (!rig) return;
  const flight = state.flight, rotor = flight?.rotor ?? 0, destroyed = !!state.damage?.exploded;
  const dt = rig.previousTime < 0 ? 0 : Math.max(0, Math.min(.1, time - rig.previousTime)); rig.previousTime = time;
  const load = flight?.load ?? 0;
  // Turbine governors hold rotor speed; heavy demand shows as a slight droop, not a spin-up.
  const spin = dt * rotor * (1 - load * .05) * (reducedMotion ? 8 : 44);
  rig.phase = (rig.phase + spin) % (Math.PI * 2);
  // Each rotor wraps its own angle. Multiplying a wrapped main-rotor angle
  // by a noninteger ratio made the tail rotor jump every revolution.
  rig.tailPhase = (rig.tailPhase + spin * 1.71) % (Math.PI * 2);
  rig.mainRotor.rotation.y = -rig.phase; rig.tailRotor.rotation.x = rig.tailPhase;
  rig.rotorBlur.material.opacity = destroyed ? 0 : THREE.MathUtils.smoothstep(rotor, .38, .90) * (reducedMotion ? .10 : .15 + load * .05);
  rig.tailBlur.material.opacity = destroyed ? 0 : THREE.MathUtils.smoothstep(rotor, .25, .85) * .21;
  rig.rotorBlur.visible = rig.rotorBlur.material.opacity > .001; rig.tailBlur.visible = rig.tailBlur.material.opacity > .001;
  // Simulation pitch is nose-down positive and roll is right-bank positive. The nose faces -Z.
  const pitch = attitude?.pitch ?? flight?.pitch ?? 0, roll = attitude?.roll ?? flight?.roll ?? 0;
  const airborne = !!flight && !flight.grounded && !destroyed;
  let bob = 0, shudderPitch = 0, shudderRoll = 0, discPitch = 0, discRoll = 0;
  if (!reducedMotion && airborne) {
    // A hover is never perfectly still: a slow bob and settle that fades out with forward speed.
    const hover = rotor * (1 - THREE.MathUtils.smoothstep(state.speed ?? 0, 3, 18)), offset = model.id * 1.7;
    bob = Math.sin(time * 1.7 + offset) * .045 * hover + Math.sin(time * 2.9 + 1.3 + offset) * .018 * hover;
    shudderPitch = Math.sin(time * 1.3 + .6 + offset) * .012 * hover;
    shudderRoll = Math.sin(time * 1.1 + 2.1 + offset) * .016 * hover;
    // Translational lift and hard manoeuvres put a fine vibration through the airframe.
    const buffet = THREE.MathUtils.smoothstep(state.speed ?? 0, 6, 16) * (1 - THREE.MathUtils.smoothstep(state.speed ?? 0, 16, 26)) * .5 + load * .5;
    shudderPitch += Math.sin(time * 31) * .008 * buffet; shudderRoll += Math.sin(time * 27 + 1) * .009 * buffet;
    // The disc leads the airframe toward where the cyclic is taking it.
    discPitch = THREE.MathUtils.clamp((flight.pitchRate ?? 0) * .05, -.07, .07);
    discRoll = THREE.MathUtils.clamp((flight.rollRate ?? 0) * .05, -.07, .07);
  }
  rig.attitude.rotation.set(reducedMotion ? 0 : -(pitch + shudderPitch), 0, reducedMotion ? 0 : -(roll + shudderRoll), 'YXZ');
  rig.attitude.position.y = PIVOT_Y + bob + (reducedMotion ? 0 : flight?.squash ?? 0);
  rig.disc.rotation.set(-discPitch, 0, -discRoll, 'YXZ');
  rig.pilot.visible = !!state.driver && !destroyed;
  const health = state.health ?? 100, damage = THREE.MathUtils.clamp((100 - health) / 100, 0, 1);
  rig.paint.color.setScalar(destroyed ? .19 : 1 - damage * .26 - (state.damage?.grime ?? 0) * .11);
  rig.paint.roughness = .49 + (state.damage?.grime ?? 0) * .25;
  rig.glass.color.setHex(destroyed ? 0x1c2528 : health < 30 ? 0x687d7c : 0xa6c9cc); rig.glass.roughness = .17 + damage * .43;
  rig.mainRotor.rotation.z = destroyed ? .14 : 0;
  const lampDamage = state.damage ? { front: state.damage.front ?? 0, rear: state.damage.rear ?? 0,
    left: state.damage.left ?? 0, right: state.damage.right ?? 0, lamps: state.damage.lamps, exploded: destroyed } : undefined;
  for (let i = 0; i < rig.lamps.length; i++) {
    const pulse = reducedFlashes || i < 2 || i === 4 ? 1 : Math.sin(time * 3.4 + i) > .62 ? 1 : .12;
    const strength = vehicleLampStrength(lampDamage, i === 4, i === 0 ? -1 : i === 1 || i === 4 ? 1 : 0);
    rig.lamps[i].emissiveIntensity = health > 0 && !destroyed && rotor > .05
      ? (i === 4 ? state.siren ? 3.5 : .25 : 2.2 * pulse) * strength : 0;
    rig.lamps[i].color.copy(rig.lamps[i].emissive).multiplyScalar(.18 + strength * .82);
  }
}

interface AirEffectSlot {
  root: THREE.Group;
  wash: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  beam: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  pool: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
}
const up = new THREE.Vector3(0, 1, 0);
function groundMaterial(shadow = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    uniforms: { strength: { value: 0 }, time: { value: 0 }, still: { value: 0 }, receiver: { value: new THREE.Vector4(-1e6, -1e6, 1e6, 1e6) } },
    vertexShader: 'varying vec2 q,worldXZ; void main(){q=uv*2.-1.;worldXZ=(modelMatrix*vec4(position,1.)).xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 q,worldXZ;uniform vec4 receiver;uniform float strength,time,still;void main(){if(worldXZ.x<receiver.x||worldXZ.y<receiver.y||worldXZ.x>receiver.z||worldXZ.y>receiver.w)discard;float r=length(q);${shadow
      ? 'float a=(1.-smoothstep(.10,1.,r))*.28;gl_FragColor=vec4(.06,.09,.10,a*strength);'
      : 'float phase=mix(fract(time*.78),.52,still);float ring=1.-smoothstep(.035,.18,abs(r-(.22+phase*.65)));float grain=.64+.36*sin(atan(q.y,q.x)*17.+r*23.-time*2.);float a=ring*grain*sin(phase*3.14159)*(1.-smoothstep(.75,1.,r));gl_FragColor=vec4(.69,.66,.54,a*strength*.26);'}
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
}

/** A fixed six-slot pool supplies contact shadows, wash and two shared search projectors. */
export class HelicopterEffects {
  readonly root = new THREE.Group();
  private slots: AirEffectSlot[] = [];
  private lights: THREE.SpotLight[] = [];
  private aircraft: VehicleState[] = [];
  private lightAircraft: (string | undefined)[] = [];
  private source = new THREE.Vector3();
  private target = new THREE.Vector3();
  private direction = new THREE.Vector3();
  private beamReceiver?: Collider;
  private time = 0;
  private shadowClock = 0;
  private disposed = false;
  constructor(scene: THREE.Scene, shadowed = true) {
    this.root.name = 'helicopter-air-and-ground-effects'; scene.add(this.root);
    for (let i = 0; i < 6; i++) {
      const root = new THREE.Group(); root.visible = false; this.root.add(root);
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), groundMaterial(true)); shadow.rotation.x = -Math.PI / 2;
      const wash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), groundMaterial()); wash.rotation.x = -Math.PI / 2;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(.018, 1, 1, 24, 1, true), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { strength: { value: 0 }, warning: { value: 0 } },
        vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 v;uniform float strength,warning;void main(){float a=pow(max(0.,sin(v.y*3.14159)),.7)*(.3+.7*v.y)*strength;gl_FragColor=vec4(mix(vec3(.77,.86,.78),vec3(.95,.61,.32),warning),a*.075);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      }));
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2,
        uniforms: { strength: { value: 0 }, warning: { value: 0 }, receiver: { value: new THREE.Vector4(-1e6, -1e6, 1e6, 1e6) } },
        vertexShader: 'varying vec2 q,worldXZ;void main(){q=uv*2.-1.;worldXZ=(modelMatrix*vec4(position,1.)).xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 q,worldXZ;uniform vec4 receiver;uniform float strength,warning;void main(){if(worldXZ.x<receiver.x||worldXZ.y<receiver.y||worldXZ.x>receiver.z||worldXZ.y>receiver.w)discard;float r=length(q);float a=pow(1.-smoothstep(.05,1.,r),1.7);float rim=(1.-smoothstep(.015,.055,abs(r-.72)))*warning;gl_FragColor=vec4(mix(vec3(.78,.86,.72),vec3(.98,.49,.16),warning),(a*.21+rim*.23)*strength);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      })); pool.rotation.x = -Math.PI / 2;
      root.add(shadow, wash, beam, pool); this.slots.push({ root, shadow, wash, beam, pool });
    }
    for (let i = 0; i < 2; i++) {
      const lamp = new THREE.SpotLight(0xe2eedc, 0, 145, .13, .7, 1.6);
      lamp.name = `Police airborne search projector ${i + 1}`;
      // Two shared projectors cap both light and shadow cost, regardless of fleet size.
      // Constrained GPUs retain the CPU-clipped beam/pool without extra shadow samplers.
      lamp.castShadow = shadowed; lamp.shadow.mapSize.set(512, 512);
      lamp.shadow.camera.near = .2; lamp.shadow.camera.far = 160;
      lamp.shadow.bias = -.0003; lamp.shadow.normalBias = .04;
      lamp.shadow.autoUpdate = false; lamp.shadow.needsUpdate = false;
      lamp.visible = false;
      this.root.add(lamp, lamp.target); this.lights.push(lamp);
    }
  }
  private surfaceAt(x: number, z: number, ceiling: number, world: WorldDefinition): Collider | undefined {
    let surface: Collider | undefined;
    for (const box of worldCollisionIndex(world).query(x - .1, z - .1, x + .1, z + .1)) {
      if (Math.abs(x - box.x) <= box.width / 2 && Math.abs(z - box.z) <= box.depth / 2 && box.height <= ceiling + .3 && box.height > (surface?.height ?? .14)) surface = box;
    }
    return surface;
  }
  private surfaceHeight(x: number, z: number, ceiling: number, world: WorldDefinition): number {
    return Math.max(.18, (this.surfaceAt(x, z, ceiling, world)?.height ?? 0) + .04);
  }
  private setReceiver(material: THREE.ShaderMaterial, surface?: Collider): void {
    const bounds = material.uniforms.receiver.value as THREE.Vector4;
    if (surface) bounds.set(surface.x - surface.width / 2, surface.z - surface.depth / 2, surface.x + surface.width / 2, surface.z + surface.depth / 2);
    else bounds.set(-1e6, -1e6, 1e6, 1e6);
  }
  private clipBeam(world: WorldDefinition): 'none' | 'roof' | 'wall' {
    const delta = this.direction.subVectors(this.target, this.source); let first = 1, contact: 'none' | 'roof' | 'wall' = 'none';
    this.beamReceiver = undefined;
    for (const box of worldCollisionIndex(world).query(Math.min(this.source.x, this.target.x), Math.min(this.source.z, this.target.z), Math.max(this.source.x, this.target.x), Math.max(this.source.z, this.target.z))) {
      let near = 0, far = first;
      for (const [origin, step, lo, hi] of [[this.source.x, delta.x, box.x - box.width / 2, box.x + box.width / 2], [this.source.z, delta.z, box.z - box.depth / 2, box.z + box.depth / 2], [this.source.y, delta.y, 0, box.height]]) {
        if (Math.abs(step) < .00001) { if (origin < lo || origin > hi) { near = 2; break; } }
        else { const a = (lo - origin) / step, b = (hi - origin) / step; near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b)); }
      }
      if (near <= far && near > .001 && near < first) {
        first = near; contact = Math.abs(this.source.y + delta.y * near - box.height) < .15 ? 'roof' : 'wall';
        this.beamReceiver = contact === 'roof' ? box : undefined;
      }
    }
    if (contact !== 'none') this.target.copy(this.source).addScaledVector(delta, Math.max(0, first - .001));
    return contact;
  }
  update(state: GameState, actors: ReadonlyMap<string, THREE.Group>, world: WorldDefinition, view: ViewBounds, dt: number, reducedMotion: boolean, quality: 'high' | 'low', titleMode: boolean, camera?: THREE.Camera): void {
    if (this.disposed) return; this.time += Math.max(0, dt); this.shadowClock += Math.max(0, dt);
    const refreshShadows = this.shadowClock >= 1 / 24;
    if (refreshShadows) this.shadowClock %= 1 / 24;
    this.root.visible = !titleMode;
    this.slots.forEach(slot => { slot.root.visible = false; });
    // Three includes visible lights in shader/shadow work even at zero intensity.
    this.lights.forEach(light => { light.visible = false; light.intensity = 0; light.shadow.needsUpdate = false; });
    if (titleMode) { this.lightAircraft.length = 0; return; }
    const aircraft = this.aircraft; aircraft.length = 0;
    for (const car of state.vehicles) if (car.flight && actors.get(car.id)?.visible) aircraft.push(car);
    const priority = (car: VehicleState) => car.id === state.player.vehicleId ? 0 : car.driver === 'police' && car.health > 0 && !car.flight?.retiring ? 1 : car.health > 0 ? 2 : 3;
    aircraft.sort((a, b) => priority(a) - priority(b));
    const suspectCar = state.player.vehicleId ? state.vehicles.find(car => car.id === state.player.vehicleId) : undefined;
    const suspect = suspectCar ?? state.player, suspectModel = actors.get(suspectCar?.id ?? 'player');
    let lightIndex = 0;
    for (let index = 0; index < Math.min(this.slots.length, aircraft.length); index++) {
      const car = aircraft[index], flight = car.flight!, model = actors.get(car.id)!, slot = this.slots[index];
      const altitude = Math.max(0, model.position.y - .18);
      const receiver = this.surfaceAt(model.position.x, model.position.z, altitude, world);
      const height = Math.max(.18, (receiver?.height ?? 0) + .04), gap = Math.max(0, altitude - height);
      const margin = 16 + gap * .2;
      const groundVisible = model.position.x >= view.minX - margin && model.position.x <= view.maxX + margin && model.position.z >= view.minZ - margin && model.position.z <= view.maxZ + margin;
      slot.root.visible = true;
      slot.shadow.visible = groundVisible; this.setReceiver(slot.shadow.material, receiver); this.setReceiver(slot.wash.material, receiver);
      slot.shadow.position.set(model.position.x, height + .025, model.position.z); slot.shadow.rotation.z = -model.rotation.y;
      slot.shadow.scale.set(5.8 + gap * .10, 8.1 + gap * .14, 1); slot.shadow.material.uniforms.strength.value = 1 / (1 + gap * .038);
      slot.wash.visible = groundVisible && flight.rotor > .25 && gap < 16 && car.health > 0;
      slot.wash.position.set(model.position.x, height + .04, model.position.z); slot.wash.scale.setScalar(13 + gap * .48 + (flight.load ?? 0) * 3);
      slot.wash.material.uniforms.time.value = reducedMotion ? 0 : this.time + index * .36; slot.wash.material.uniforms.still.value = reducedMotion ? 1 : 0;
      // Pulling collective close to a surface drives a harder, wider downwash ring.
      slot.wash.material.uniforms.strength.value = flight.rotor * Math.max(0, 1 - gap / 16) * (.7 + (flight.load ?? 0) * .6);
      const lampStrength = vehicleLampStrength(car.damage, true, 1);
      const searching = car.driver === 'police' && car.siren && car.health > 0 && lampStrength > .01 && !flight.retiring && state.wanted.phase !== 'clear' && state.wanted.phase !== 'cooldown' && gap > 3 && flight.rotor > .45;
      slot.beam.visible = slot.pool.visible = searching; if (!searching) continue;
      const lens = (model.userData.helicopterRig as HelicopterRig | undefined)?.searchlight;
      if (lens) lens.getWorldPosition(this.source);
      else this.source.copy(model.position).setY(model.position.y + .65);
      const identified = policeIdentifies(state, car.id);
      const aiming = identified && flight.burstRemaining > 0 && !!car.route[0];
      const seen = !aiming && identified && helicopterCanSee(state, car, world);
      const p = aiming ? car.route[0] : seen ? suspectModel?.position ?? suspect : helicopterSearchFocus(state, car);
      const sweep = !aiming && !seen && state.wanted.phase === 'search' && !reducedMotion ? Math.sin(this.time * .45 + index * 2) * 7 : 0;
      const surfaceY = this.surfaceHeight(p.x + sweep, p.z, altitude, world);
      const aimY = aiming ? flight.aimAltitude ?? surfaceY : seen && suspectCar?.flight ? (suspectModel ? suspectModel.position.y - .18 : suspectCar.flight.altitude) + 1.45 : surfaceY;
      const airTarget = aimY > surfaceY + 2;
      this.target.set(p.x + sweep, airTarget ? aimY : surfaceY, p.z);
      const distance = this.source.distanceTo(this.target);
      const rangeClipped = distance > 140;
      if (rangeClipped) this.target.lerp(this.source, 1 - 140 / distance);
      const contact = this.clipBeam(world), onSurface = contact === 'roof' || contact === 'none' && !airTarget && !rangeClipped;
      const airborneWarning = contact === 'none' && airTarget && !rangeClipped && aiming;
      slot.pool.visible = onSurface || airborneWarning;
      const length = this.source.distanceTo(this.target), radius = Math.max(2.7, length * .075);
      if (length < .1) { slot.beam.visible = slot.pool.visible = false; continue; }
      slot.beam.position.copy(this.source).add(this.target).multiplyScalar(.5);
      slot.beam.quaternion.setFromUnitVectors(up, this.direction.subVectors(this.source, this.target).normalize());
      slot.beam.scale.set(radius, length, radius); slot.beam.material.uniforms.strength.value = (quality === 'low' ? .55 : 1) * lampStrength;
      slot.pool.position.copy(this.target);
      if (airborneWarning) {
        if (camera) slot.pool.quaternion.copy(camera.quaternion); else slot.pool.rotation.set(0, 0, 0);
        slot.pool.scale.setScalar(5.5); this.setReceiver(slot.pool.material);
      } else {
        const poolReceiver = this.beamReceiver ?? this.surfaceAt(this.target.x, this.target.z, this.target.y, world);
        slot.pool.rotation.set(-Math.PI / 2, 0, 0); slot.pool.position.y = Math.max(.18, (poolReceiver?.height ?? 0) + .04) + .05; slot.pool.scale.setScalar(radius * 2);
        this.setReceiver(slot.pool.material, poolReceiver);
      }
      slot.pool.material.uniforms.strength.value = lampStrength;
      slot.beam.material.uniforms.warning.value = slot.pool.material.uniforms.warning.value = aiming ? 1 : 0;
      // Without the shadow map a narrow beam could continue beyond the clipped wall.
      // The existing receiver-clipped pool is the constrained-device fallback.
      if (lightIndex < this.lights.length && quality === 'high' && this.lights[lightIndex].castShadow) {
        const light = this.lights[lightIndex], changedAircraft = this.lightAircraft[lightIndex] !== car.id;
        this.lightAircraft[lightIndex++] = car.id; light.visible = true; light.position.copy(this.source); light.target.position.copy(this.target);
        light.distance = length + 14; light.angle = Math.atan2(radius, length); light.intensity = Math.min(1500, 160 + length * 13) * lampStrength;
        light.shadow.needsUpdate = light.castShadow && (refreshShadows || changedAircraft || !light.shadow.map);
      }
    }
    this.lightAircraft.length = lightIndex;
  }
  clear(): void {
    this.slots.forEach(slot => { slot.root.visible = false; }); this.lights.forEach(light => { light.visible = false; light.intensity = 0; });
    this.aircraft.length = 0; this.lightAircraft.length = 0;
  }
  dispose(): void {
    if (this.disposed) return; this.disposed = true;
    this.clear();
    this.root.traverse(object => { if (object instanceof THREE.Mesh) { object.geometry.dispose(); (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => material.dispose()); } });
    this.lights.forEach(light => light.dispose()); this.root.removeFromParent(); this.root.clear();
  }
}
