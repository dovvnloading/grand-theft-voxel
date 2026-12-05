import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { vehicleLampStrength, vehicleWheelId } from '../core/vehicle-damage';
import type { VehicleDamageState, VehicleWheelDamage } from '../core/types';

export type VisibleVehicleDamage = Pick<VehicleDamageState, 'front' | 'rear' | 'left' | 'right'> & Partial<VehicleDamageState>;
type LampMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
const clamp = THREE.MathUtils.clamp;

/** Surface tags survive the fleet bake: tires and steel share its single skinned draw call. */
export const VEHICLE_SURFACE = { body: 0, tire: 1, rim: 2, tornRubber: 3 } as const;

export interface WheelDamageVisuals {
  geometry: THREE.BufferGeometry;
  original: { positions: Float32Array; colors: Float32Array };
  normals: Float32Array;
  wheels: {
    id: VehicleWheelDamage['id']; bone: THREE.Bone; origin: THREE.Vector3; radius: number;
    vertices: number[]; drop: number; changed: boolean;
  }[];
  pitch: number; roll: number; heave: number;
}

export function createWheelDamageVisuals(geometry: THREE.BufferGeometry, bones: THREE.Bone[], origins: THREE.Vector3[],
  radii: number[], length: number, axles: number, twoWheels: boolean): WheelDamageVisuals {
  const joints = geometry.getAttribute('skinIndex');
  const wheels = bones.map((bone, index) => ({
    id: vehicleWheelId(origins[index].x, origins[index].z / length, axles, twoWheels),
    bone, origin: origins[index], radius: radii[index], vertices: [] as number[], drop: 0, changed: true,
  }));
  for (let i = 0; i < joints.count; i++) {
    const wheel = wheels[joints.getX(i) - 1];
    if (wheel && wheel.bone.name !== 'wheel-track') wheel.vertices.push(i);
  }
  return { geometry, wheels, normals: new Float32Array(geometry.getAttribute('normal').array), original: {
    positions: new Float32Array(geometry.getAttribute('position').array),
    colors: new Float32Array(geometry.getAttribute('color').array),
  }, pitch: 0, roll: 0, heave: 0 };
}

/** Contact patches stay beneath a rolling carcass; metal rims retain their own silhouette. */
export function poseWheelDamage(visual: WheelDamageVisuals, damage: VisibleVehicleDamage | undefined,
  wheelSpin: number, speed: number, time: number, reducedMotion = false): void {
  const position = visual.geometry.getAttribute('position'), color = visual.geometry.getAttribute('color');
  const normal = visual.geometry.getAttribute('normal');
  const surface = visual.geometry.getAttribute('vehicleSurface'), source = visual.original;
  let dirty = false, front = 0, rear = 0, left = 0, right = 0, nf = 0, nr = 0, nl = 0, nright = 0, total = 0;
  let frontZ = 0, rearZ = 0, halfTrack = 0, count = 0;
  for (const wheel of visual.wheels) {
    const detached = !!damage?.exploded && wheel.vertices.length > 0;
    // Road wheels are separate blast fragments. Hiding the real joint prevents a
    // second intact wheel remaining on the burned chassis; repair restores it.
    wheel.bone.scale.setScalar(detached ? 0 : 1);
    const condition = damage?.wheels?.find(item => item.id === wheel.id);
    const pressure = clamp(condition?.pressure ?? 1, 0, 1), rubber = clamp(condition?.rubber ?? 1, 0, 1);
    const rim = clamp(condition?.rim ?? 1, 0, 1), suspension = clamp(condition?.suspension ?? 1, 0, 1);
    const tread = clamp(condition?.tread ?? 1, 0, 1), blown = condition?.blown === true;
    const damaged = pressure < .995 || rubber < .995 || rim < .995 || suspension < .995 || tread < .98 || !!damage?.exploded;
    const rollingScale = Math.max(.56, 1 - (1 - pressure) * .28 - (1 - rubber) * .16);
    wheel.drop = wheel.vertices.length ? wheel.radius * (detached ? .64 : 1 - rollingScale) : 0;
    const axleDrop = wheel.drop + (1 - suspension) * Math.min(.12, wheel.radius * .22);
    const sign = Math.sign(wheel.origin.x);
    if (wheel.vertices.length) {
      count++; total += axleDrop;
      if (wheel.origin.z < 0) { front += axleDrop; nf++; frontZ += wheel.origin.z; }
      else { rear += axleDrop; nr++; rearZ += wheel.origin.z; }
      if (sign < 0) { left += axleDrop; nl++; } else if (sign > 0) { right += axleDrop; nright++; }
      halfTrack = Math.max(halfTrack, Math.abs(wheel.origin.x));
    }
    const angle = -((wheelSpin * .36 / wheel.radius) % (Math.PI * 2)), c = Math.cos(angle), s = Math.sin(angle);
    const wobble = reducedMotion ? 0 : Math.sin(angle * 1.03 + wheel.origin.z) * (1 - rim) * .10 * Math.min(1, speed / 4);
    wheel.bone.rotation.z += sign * (1 - suspension) * .17 + wobble;
    wheel.bone.rotation.y += sign * (1 - suspension) * .10;
    wheel.bone.position.copy(wheel.origin); wheel.bone.position.y -= wheel.drop;
    if (!surface || !wheel.vertices.length) continue;
    // Undamaged tires stop rewriting geometry after their hidden tear strips are initialized.
    if (!damaged && !wheel.changed) continue;
    dirty = true;
    for (const i of wheel.vertices) {
      const j = i * 3, kind = surface.getX(i);
      let x = source.positions[j] - wheel.origin.x;
      let y = source.positions[j + 1] - wheel.origin.y, z = source.positions[j + 2] - wheel.origin.z;
      let red = source.colors[j], green = source.colors[j + 1], blue = source.colors[j + 2];
      if (kind === VEHICLE_SURFACE.tornRubber) {
        const visible = blown ? Math.min(1, (1 - rubber) * 9 + .12) * Math.min(1, rubber * 5) : 0;
        const flutter = reducedMotion ? .15 : Math.sin(time * (16 + speed) + i * .023) * .22 * Math.min(1, speed / 3);
        x *= visible; y *= visible; z = (z + y * flutter) * visible;
      } else if (kind === VEHICLE_SURFACE.tire) {
        // Torn-away bands expose the steel barrel underneath the remaining rubber.
        const seed = (Math.sin(Math.floor(i / 24) * 1.71) + 1) * .5;
        const stripped = blown && rubber < .80 && seed > rubber;
        const scale = stripped ? .56 : 1 - (1 - rubber) * .25;
        y *= scale; z *= scale;
        let vertical = y * c - z * s, longitudinal = y * s + z * c;
        const bulge = Math.max(0, -vertical / wheel.radius) * (1 - pressure) * .13;
        x *= 1 + bulge;
        vertical = Math.max(-wheel.radius * rollingScale, vertical);
        y = vertical * c + longitudinal * s; z = -vertical * s + longitudinal * c;
        const faded = (1 - tread) * .075;
        if (stripped) { red = .23; green = .25; blue = .27; }
        else { red += faded; green += faded; blue += faded; }
      } else if (kind === VEHICLE_SURFACE.rim && rim < .999) {
        const theta = Math.atan2(z, y), distortion = 1 + Math.sin(theta * 3 + .4) * (1 - rim) * .10;
        y *= distortion; z *= distortion;
        const gouge = Math.max(0, Math.sin(theta * 13 + wheel.origin.z)) * (1 - rim) * .5;
        red = red * (1 - gouge) + .62 * gouge;
        green = green * (1 - gouge) + .65 * gouge;
        blue = blue * (1 - gouge) + .67 * gouge;
      }
      if (kind === VEHICLE_SURFACE.rim || kind === VEHICLE_SURFACE.tornRubber) {
        // Rims and loose ribbons also meet the road instead of passing through it.
        const vertical = Math.max(-wheel.radius * rollingScale, y * c - z * s), longitudinal = y * s + z * c;
        y = vertical * c + longitudinal * s; z = -vertical * s + longitudinal * c;
      }
      const soot = damage?.exploded ? .16 : 1;
      position.setXYZ(i, wheel.origin.x + x, wheel.origin.y + y, wheel.origin.z + z);
      color.setXYZ(i, red * soot, green * soot, blue * soot);
      // Hidden carcass faces have degenerate normals after body crumpling recomputes them.
      if (kind === VEHICLE_SURFACE.tornRubber) normal.setXYZ(i, visual.normals[j], visual.normals[j + 1], visual.normals[j + 2]);
    }
    wheel.changed = damaged;
  }
  visual.heave = count ? -total / count : 0;
  const wheelbase = nr && nf ? rearZ / nr - frontZ / nf : 1;
  visual.pitch = clamp(((nr ? rear / nr : 0) - (nf ? front / nf : 0)) / Math.max(1, wheelbase), -.12, .12);
  visual.roll = clamp(((nl ? left / nl : 0) - (nright ? right / nright : 0)) / Math.max(.8, halfTrack * 2), -.14, .14);
  if (dirty) { position.needsUpdate = true; color.needsUpdate = true; normal.needsUpdate = true; }
}

/** Three separate lens ribs fracture without adding a material or a scene object. */
export function ribbedVehicleLens(mesh: THREE.Mesh): void {
  const ribs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const rib = new THREE.BoxGeometry(.328, 1, 1);
    rib.translate((i - 1) / 3, 0, 0); ribs.push(rib);
  }
  mesh.geometry = mergeGeometries(ribs, false)!;
  ribs.forEach(rib => rib.dispose());
  mesh.userData.fleetGeometry = true;
}

export interface LampDamageVisuals {
  mesh: LampMesh; front: boolean; original: Float32Array; key: string;
}

export function createLampDamageVisuals(mesh: LampMesh, front: boolean): LampDamageVisuals {
  if (!front) {
    const colors = new Float32Array(mesh.geometry.getAttribute('position').count * 3).fill(1);
    mesh.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    mesh.material.vertexColors = true;
    // The rear batch's per-vertex color also carries each corner's electrical state.
    mesh.material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance *= clamp((vColor.r - 0.16) / 0.84, 0.0, 1.0);');
    };
    mesh.material.customProgramCacheKey = () => 'vehicle-rear-lens-integrity-v1';
    mesh.material.needsUpdate = true;
  }
  return { mesh, front, original: new Float32Array(mesh.geometry.getAttribute('position').array), key: '' };
}

export function poseLampDamage(lamp: LampDamageVisuals, damage: VisibleVehicleDamage | undefined, length: number,
  dead: boolean): void {
  const sideOf = (x: number) => Math.abs(x) < .05 ? 0 : x < 0 ? -1 : 1;
  const a = damage ? vehicleLampStrength(damage, lamp.front, -1) : 1;
  const b = damage ? vehicleLampStrength(damage, lamp.front, 1) : 1;
  const end = lamp.front ? damage?.front ?? 0 : damage?.rear ?? 0;
  const key = `${Math.round(a * 32)}/${Math.round(b * 32)}/${Math.round(end * 24)}/${Math.round((damage?.left ?? 0) * 24)}/${Math.round((damage?.right ?? 0) * 24)}/${dead}`;
  if (lamp.key === key) return;
  lamp.key = key;
  const position = lamp.mesh.geometry.getAttribute('position'), colors = lamp.mesh.geometry.getAttribute('color');
  for (let start = 0; start < position.count; start += 24) {
    const count = Math.min(24, position.count - start);
    let cx = 0, cy = 0, cz = 0;
    for (let i = start; i < start + count; i++) {
      cx += lamp.original[i * 3] / count; cy += lamp.original[i * 3 + 1] / count; cz += lamp.original[i * 3 + 2] / count;
    }
    const side = sideOf(lamp.front ? lamp.mesh.position.x : cx);
    const flank = side < 0 ? damage?.left ?? 0 : damage?.right ?? 0;
    const integrity = dead ? 0 : damage ? vehicleLampStrength(damage, lamp.front, side) : 1;
    const noise = Math.sin((start / 24 + 1) * 12.9898 + (lamp.front ? lamp.mesh.position.x * 5 : 0)) * 43758.5453;
    const seed = noise - Math.floor(noise);
    const broken = integrity < .48, missing = broken && seed < .48 + (1 - integrity) * .28;
    const shard = missing ? .015 : broken ? .28 + seed * .21 : 1;
    for (let i = start; i < start + count; i++) {
      const j = i * 3;
      const edge = broken && lamp.original[j + 1] > cy ? .58 : 1;
      const x = cx + (lamp.original[j] - cx) * shard * edge;
      const y = cy + (lamp.original[j + 1] - cy) * shard - (broken ? (lamp.front ? .16 : .032) : 0);
      const z = cz + (lamp.original[j + 2] - cz) * shard + (broken ? (lamp.front ? .15 : -.02) : 0);
      position.setXYZ(i, x - (lamp.front ? 0 : cx * flank * .23 + Math.sign(cx) * end * .075),
        y - (lamp.front ? 0 : Math.max(end, flank) * .10), z - (lamp.front ? 0 : end * Math.min(.4, length * .09)));
      if (colors) { const light = dead ? .16 : .16 + integrity * .84; colors.setXYZ(i, light, light, light); }
    }
  }
  position.needsUpdate = true;
  if (colors) colors.needsUpdate = true;
  lamp.mesh.geometry.computeVertexNormals();
}
