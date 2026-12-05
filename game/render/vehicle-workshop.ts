import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { VehicleKind } from '../core/types';
import type { VehicleBuild } from '../workshop';
import { VEHICLE_SURFACE, type VisibleVehicleDamage, type WheelDamageVisuals } from './vehicle-damage-visuals';

/** Workshop details belong to the original vehicle rig, including its suspension and damage. */
export interface WorkshopVehicleAppearance {
  kind: VehicleKind;
  modelId?: string;
  workshop?: VehicleBuild;
  health?: number;
  damage?: VisibleVehicleDamage;
}

interface WorkshopRig {
  chassis: THREE.Group;
  body: THREE.BufferGeometry;
  original?: { positions: Float32Array; colors: Float32Array };
  wheelDamage: WheelDamageVisuals;
  damageKey: string;
}
interface FittedDetail {
  group: THREE.Group;
  front: boolean;
  position: THREE.Vector3;
}
interface WorkshopVisual {
  root: THREE.Group;
  rims: { index: number; red: number; green: number; blue: number }[];
  rimKey: string;
  reinforced: FittedDetail[];
  lightweight: FittedDetail[];
  metal: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
}

const fitted = new WeakMap<THREE.Group, WorkshopVisual>();
const clamp = THREE.MathUtils.clamp;

function makeDetails(model: THREE.Group, rig: WorkshopRig): WorkshopVisual {
  const root = new THREE.Group(); root.name = 'bell-auto-fitted-parts';
  const metal = new THREE.MeshStandardMaterial({ color: 0x87928c, roughness: .52, metalness: .58 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x293633, roughness: .8, metalness: .16 });
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const box = (parent: THREE.Group, material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z); part.scale.set(w, h, d);
    part.castShadow = true; part.receiveShadow = true; parent.add(part); return part;
  };
  const width = Number(model.userData.width), length = Number(model.userData.length);
  const reinforced: FittedDetail[] = [], lightweight: FittedDetail[] = [];
  for (const end of [-1, 1]) {
    const front = end < 0;
    const bumper = new THREE.Group(); bumper.name = front ? 'reinforced-front-valance' : 'reinforced-rear-valance';
    bumper.position.set(0, .48, end * length * .49);
    // The rail sits inside the original bumper envelope. It never extends the collision body.
    box(bumper, metal, 0, 0, 0, width * .70, .105, .065);
    for (const side of [-1, 1]) {
      box(bumper, dark, side * width * .27, .01, end * .017, width * .105, .17, .073);
      box(bumper, metal, side * width * .16, -.045, -end * .035, .06, .17, .11);
    }
    root.add(bumper); reinforced.push({ group: bumper, front, position: bumper.position.clone() });
    const lip = new THREE.Group(); lip.name = front ? 'lightweight-front-valance' : 'lightweight-rear-valance';
    lip.position.set(0, .35, end * length * .475);
    box(lip, dark, 0, 0, 0, width * .75, .048, .12);
    // Two visible, flush fasteners make the replacement panel read as fitted hardware.
    for (const side of [-1, 1]) box(lip, metal, side * width * .24, .027, end * .025, .034, .014, .034);
    root.add(lip); lightweight.push({ group: lip, front, position: lip.position.clone() });
  }
  // At most two draw calls per end, even on the reinforced assembly with its brackets.
  for (const detail of [...reinforced, ...lightweight]) {
    const meshes = detail.group.children.filter((child): child is THREE.Mesh => child instanceof THREE.Mesh);
    detail.group.clear();
    for (const material of [metal, dark]) {
      const pieces = meshes.filter(mesh => mesh.material === material).map(mesh => {
        mesh.updateMatrix(); return geometry.clone().applyMatrix4(mesh.matrix);
      });
      if (!pieces.length) continue;
      const merged = mergeGeometries(pieces)!;
      pieces.forEach(piece => piece.dispose());
      const mesh = new THREE.Mesh(merged, material); mesh.castShadow = mesh.receiveShadow = true;
      detail.group.add(mesh);
    }
  }
  geometry.dispose();
  rig.chassis.add(root);
  const surfaces = rig.body.getAttribute('vehicleSurface'), colors = rig.wheelDamage.original.colors;
  const rims: WorkshopVisual['rims'] = [];
  if (surfaces) for (let index = 0; index < surfaces.count; index++) {
    if (surfaces.getX(index) !== VEHICLE_SURFACE.rim) continue;
    const offset = index * 3;
    rims.push({ index, red: colors[offset], green: colors[offset + 1], blue: colors[offset + 2] });
  }
  const visual = { root, rims, rimKey: '', reinforced, lightweight, metal, dark };
  fitted.set(model, visual); return visual;
}

/**
 * Call before poseVehicle/poseGaragedVehicle so the normal wheel-damage pass consumes
 * the fitted rim finish. This changes only this model's baked baseline colors; the
 * catalogue, tire carcasses, rim gouges, broken lamps and body dents remain intact.
 * Returns true when materials were created and should receive the scene's lighting.
 */
export function applyVehicleWorkshop(model: THREE.Group, car: WorkshopVehicleAppearance): boolean {
  const rig = model.userData.vehicleRig as WorkshopRig | undefined;
  if (!rig || model.userData.helicopterRig || model.userData.watercraftRig) return false;
  let visual = fitted.get(model);
  if (!visual && !car.workshop) return false;
  const created = !visual;
  visual ??= makeDetails(model, rig);
  const build = car.workshop;
  const rimKey = build?.handling ?? 'stock';
  if (visual.rimKey !== rimKey) {
    visual.rimKey = rimKey;
    const finish = rimKey === 'grip' ? new THREE.Color(0x485250) : rimKey === 'drift' ? new THREE.Color(0xb49a6c) : undefined;
    const source = rig.wheelDamage.original.colors;
    for (const rim of visual.rims) {
      const offset = rim.index * 3;
      // Preserve the original face shading rather than flattening every wheel surface.
      const shade = clamp((rim.red + rim.green + rim.blue) / 1.20, .52, 1.14);
      source[offset] = finish ? finish.r * shade : rim.red;
      source[offset + 1] = finish ? finish.g * shade : rim.green;
      source[offset + 2] = finish ? finish.b * shade : rim.blue;
    }
    if (rig.original && rig.original.colors !== source) {
      for (const rim of visual.rims) {
        const offset = rim.index * 3;
        rig.original.colors.set(source.subarray(offset, offset + 3), offset);
      }
    }
    for (const wheel of rig.wheelDamage.wheels) wheel.changed = true;
    rig.damageKey = '';
  }
  const destroyed = (car.health ?? 100) <= 0 || !!car.damage?.exploded;
  const body = build?.body ?? 'stock';
  visual.root.visible = !!build && !destroyed;
  for (const [details, enabled] of [[visual.reinforced, body === 'reinforced'], [visual.lightweight, body === 'lightweight']] as const) {
    for (const detail of details) {
      const damage = clamp((detail.front ? car.damage?.front : car.damage?.rear) ?? 0, 0, 1);
      detail.group.visible = enabled && damage < .82;
      detail.group.position.copy(detail.position);
      // Hardware follows the same inward crush direction as the parent shell.
      detail.group.position.z += (detail.front ? 1 : -1) * damage * Math.min(.46, Number(model.userData.length) * .1);
      detail.group.position.y -= damage * .065;
      detail.group.scale.set(1 - damage * .14, 1 - damage * .24, 1);
      detail.group.rotation.z = ((car.damage?.right ?? 0) - (car.damage?.left ?? 0)) * .08;
    }
  }
  const grime = clamp(car.damage?.grime ?? 0, 0, 1);
  visual.metal.color.setHex(0x87928c).multiplyScalar(1 - grime * .30);
  visual.dark.color.setHex(0x293633).multiplyScalar(1 - grime * .16);
  return created;
}
