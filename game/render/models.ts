import * as THREE from 'three';
import type { ClothingOutfit } from '../clothing-catalog';
import type { CountyBedLoad } from '../county-businesses';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { resolveVehicleModel } from '../vehicle-catalog';
import { YARD } from '../m11-yard';
import { WEAPONS, type WeaponId } from '../weapon-catalog';
import { isDetailedWeapon, sampleWeaponPose, weaponMechanism, type WeaponPose, type ArsenalWeaponPose } from './weapon-presentation';
import { poseCharacterHeldWeapon } from './weapon-grip';
export { poseCharacterHeldWeapon } from './weapon-grip';
import { addRegionalVehicleDetails } from './regional-vehicle-details';
import { REFUSE_HOPPER } from './refuse-hopper';
import { PRIMERS, STREET_FINISHES, streetRoller, streetTrim, VEHICLE_GLASS, type StreetExtra } from '../vehicle-trim';
import { buildFarmVehicle } from './farm-vehicles';
import { buildPoliceVehicle, dressPoliceCharacter, policeUniformPalette } from './police-vehicles';
import type { PoliceAgency } from '../police-fleet';
import { createHelicopterMesh, poseHelicopter } from './helicopters';
import { createWatercraftMesh, poseWatercraft } from './watercraft';
import type { HelicopterState, MarineState, PoliceCrewState } from '../core/types';
import { vehicleLampStrength } from '../core/vehicle-damage';
import { applyVehicleFinish, bakeVehicleFinish } from './vehicle-reflections';
import type { GraffitiAtlas } from './graffiti-atlas';
import { addRoadGraffiti } from './road-graffiti';
import { BEACON_LENS_INTENSITY, vehicleBeaconPulse } from './vehicle-light-signals';
import { createLampDamageVisuals, createWheelDamageVisuals, poseLampDamage, poseWheelDamage, ribbedVehicleLens,
  VEHICLE_SURFACE, type LampDamageVisuals, type WheelDamageVisuals, type VisibleVehicleDamage } from './vehicle-damage-visuals';
import { deformVehicleBodyPoint, vehicleBreakupParts, vehicleDetachedPartsMask, vehiclePartDamage, type VehicleBreakupPart } from './vehicle-breakup';

export type VehicleMeshKind = 'compact' | 'sedan' | 'coupe' | 'van' | 'patrol';

interface VehicleRig {
  wheels: THREE.Bone[];
  wheelRadii: number[];
  wheelOrigins: THREE.Vector3[];
  wheelDamage: WheelDamageVisuals;
  lensDamage: LampDamageVisuals[];
  roofFixtures: THREE.Object3D[];
  chassis: THREE.Group;
  suspensionInverse: THREE.Quaternion;
  rider?: THREE.Bone;
  policeCrew?: { seat: number; bone: THREE.Bone }[];
  forkCarriage?: THREE.Bone;
  headerReel?: THREE.Bone;
  headerAuger?: THREE.Bone;
  refusePacker?: { blade: THREE.Bone; pistons: THREE.Bone[] };
  machineryPhase?: number;
  machineryTime?: number;
  brake: THREE.MeshStandardMaterial;
  marker?: THREE.MeshStandardMaterial;
  headlights: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[];
  lamps: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>; position: THREE.Vector3; rotation: THREE.Euler }[];
  body: THREE.BufferGeometry;
  breakup: readonly VehicleBreakupPart[];
  glass?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  glassOriginal?: Float32Array;
  /** Intact window colour, including any per-car tint. */
  glassColor: number;
  damageKey: string;
  /** Geometry-only part of the damage key; heat and grime alone never reshape the body. */
  shapeKey?: string;
  graffitiStrength?: { value: number };
  original?: { positions: Float32Array; colors: Float32Array };
  finishOriginal?: Uint8Array;
  red?: THREE.MeshStandardMaterial;
  blue?: THREE.MeshStandardMaterial;
}
interface CharacterRig {
  root: THREE.Bone;
  leftArm: THREE.Bone; rightArm: THREE.Bone;
  leftForearm: THREE.Bone; rightForearm: THREE.Bone;
  /** Hand origins are palm centers, matching the held equipment's grip sockets. */
  leftHand: THREE.Bone; rightHand: THREE.Bone;
  leftLeg: THREE.Bone; rightLeg: THREE.Bone;
}

export interface VehiclePoseState {
  steering: number; wheelSpin: number; brakeLight: boolean; siren: boolean; beacons?: boolean;
  health?: number; driver?: string | null;
  vx?: number; vz?: number; heading?: number;
  flight?: HelicopterState;
  marine?: MarineState;
  policeCrew?: PoliceCrewState;
  damage?: VisibleVehicleDamage;
}

/** Shared by real projected lamps and visible lenses: a crushed corner loses its own light. */
export function vehicleHeadlightStrength(state: Pick<VehiclePoseState, 'health' | 'damage'>, side: number): number {
  if ((state.health ?? 100) <= 0 || state.damage?.exploded) return 0;
  const damage = state.damage;
  if (!damage) return (state.health ?? 100) < 32 ? .55 : 1;
  return vehicleLampStrength(damage, true, side);
}

/** Permanent, directional crumpling is applied only when a damage bucket changes. */
function poseDamage(rig: VehicleRig, state: VehiclePoseState, length: number, width: number, height: number): void {
  const health = state.health ?? 100, wreck = health <= 0, burned = !!state.damage?.exploded;
  const fallback = THREE.MathUtils.clamp((100 - health) / 90, 0, 1);
  const damage = state.damage ?? { front: fallback, rear: fallback * .25, left: fallback * .2, right: fallback * .12 };
  const quantize = (value: number) => Math.round(THREE.MathUtils.clamp(value, 0, 1) * 24) / 24;
  const frontDamage = quantize(damage.front), rearDamage = quantize(damage.rear);
  const leftDamage = quantize(damage.left), rightDamage = quantize(damage.right);
  const heat = quantize(state.damage?.heat ?? 0);
  const grime = quantize(state.damage?.grime ?? 0);
  // Separation follows exact state even when a threshold lies between two dent buckets.
  const detached = vehicleDetachedPartsMask(rig.breakup, state.damage);
  const shape = `${frontDamage}/${rearDamage}/${leftDamage}/${rightDamage}/${wreck}/${burned}/${detached}`;
  const key = `${shape}/${heat}/${grime}`;
  if (rig.damageKey === key) return;
  rig.damageKey = key;
  if (rig.graffitiStrength) rig.graffitiStrength.value = burned ? .04 : wreck ? .26
    : .79 * (1 - heat * .40 - grime * .28 - Math.max(leftDamage, rightDamage, rearDamage) * .24);
  // A pristine, never-deformed rig already has its original geometry and colour:
  // no snapshot copies, vertex pass or normals. Originals are captured lazily below.
  if (!rig.original && shape === '0/0/0/0/false/false/0' && !heat && !grime) { rig.shapeKey = shape; return; }
  const reshape = rig.shapeKey !== shape;
  rig.shapeKey = shape;
  const positions = rig.body.getAttribute('position'), colors = rig.body.getAttribute('color');
  const joints = rig.body.getAttribute('skinIndex');
  const surfaces = rig.body.getAttribute('vehicleSurface');
  const finish = rig.body.getAttribute('vehicleFinish');
  if (finish) rig.finishOriginal ??= new Uint8Array(finish.array);
  const originalFinish = rig.finishOriginal;
  const partTags = rig.body.getAttribute('vehiclePart');
  const parts = new Map(rig.breakup.map(part => [part.id, part]));
  const bodyPose = { width, length, height, front: frontDamage, rear: rearDamage, left: leftDamage, right: rightDamage, wreck, burned };
  const point = { x: 0, y: 0, z: 0 };
  rig.original ??= { positions: new Float32Array(positions.array), colors: new Float32Array(colors.array) };
  const original = rig.original;
  for (let i = 0; i < positions.count; i++) {
    const j = i * 3, x = original.positions[j], y = original.positions[j + 1], z = original.positions[j + 2];
    // Leave the rigid wheel and rider joints intact; body panels buckle around them.
    const fixed = !joints || joints.getX(i) === 0;
    const part = partTags ? parts.get(partTags.getX(i)) : undefined;
    const front = THREE.MathUtils.smoothstep(-z / length, .10, .49) * frontDamage;
    const rear = THREE.MathUtils.smoothstep(z / length, .10, .49) * rearDamage;
    const side = THREE.MathUtils.smoothstep(Math.abs(x) / width, .12, .48) * (x < 0 ? leftDamage : rightDamage);
    const dent = Math.max(front, rear, side);
    if (reshape) {
      if (fixed) {
        point.x = x; point.y = y; point.z = z;
        if (part && (detached & 1 << part.id)) {
          // Collapse complete components, never individual faces of a shared block.
          point.x = part.x; point.y = .2; point.z = part.z;
        } else deformVehicleBodyPoint(point, bodyPose, part, part ? vehiclePartDamage(part, state.damage) : 0);
        positions.setXYZ(i, point.x, point.y, point.z);
      }
      else if (!surfaces || surfaces.getX(i) === VEHICLE_SURFACE.body) positions.setXYZ(i, x, y, z);
    }
    // Scraped bare metal and dark creases remain readable without painting an intact car black.
    const scrapeLines = Math.max(0, Math.sin(y * 57 + z * .7)) ** 12;
    const metalSkin = !originalFinish || originalFinish[j + 2] > 0 || originalFinish[j + 1] > 60;
    const scuff = fixed && metalSkin ? dent * Math.max(THREE.MathUtils.smoothstep(Math.sin(x * 17 + z * 12 + y * 5), .1, .8) * .54,
      scrapeLines * .86) : 0;
    const soot = burned ? .86 : wreck ? .48 : heat * .31 * Math.max(front, .18);
    const shade = Math.max(.07, 1 - soot - dent * .26);
    const roadFilm = fixed ? grime * (1 - THREE.MathUtils.smoothstep(y, .35, Math.max(1.3, height * .8)))
      * (.35 + Math.max(0, Math.sin(x * 19 + z * 7 + y * 31)) * .42) : 0;
    if (fixed && finish && originalFinish) {
      // Char and dirt kill the intact clearcoat; exposed gouges reflect like worn
      // steel. Preserve the original bytes so repairs restore every surface finish.
      const coating = Math.min(1, soot + roadFilm), wear = Math.max(scuff, coating);
      const roughness = originalFinish[j] / 255 * (1 - scuff) + .58 * scuff;
      const metalness = originalFinish[j + 1] / 255 * (1 - scuff) + .70 * scuff;
      finish.setXYZ(i, roughness * (1 - coating) + .96 * coating,
        metalness * (1 - coating * .92), burned ? 0 : originalFinish[j + 2] / 255 * (1 - wear));
    }
    if (fixed || !surfaces || surfaces.getX(i) === VEHICLE_SURFACE.body) colors.setXYZ(i,
      ((original.colors[j] * (1 - scuff) + .39 * scuff) * (1 - roadFilm) + .14 * roadFilm) * shade,
      ((original.colors[j + 1] * (1 - scuff) + .42 * scuff) * (1 - roadFilm) + .105 * roadFilm) * shade,
      ((original.colors[j + 2] * (1 - scuff) + .44 * scuff) * (1 - roadFilm) + .075 * roadFilm) * shade);
    if (fixed && burned) {
      // Blistered paint, oxidised folds and pale ash stay in the existing body draw.
      const ash = Math.max(0, Math.sin(x * 14 + z * 21 + y * 9)) ** 8;
      const edge = Math.max(0, Math.sin(y * 39 + z * 8)) ** 10;
      colors.setXYZ(i, colors.getX(i) + .038 * ash + .055 * edge,
        colors.getY(i) + .043 * ash + .021 * edge,
        colors.getZ(i) + .047 * ash + .009 * edge);
    }
  }
  colors.needsUpdate = true;
  if (finish) finish.needsUpdate = true;
  // Heat and grime only change surface finish; glass, lamps and normals follow shape changes.
  if (!reshape) return;
  for (const fixture of rig.roofFixtures) fixture.visible = !(detached & 1 << 11);
  positions.needsUpdate = true; rig.body.computeVertexNormals();
  if (rig.glass) {
    const glassPositions = rig.glass.geometry.getAttribute('position');
    const glassParts = rig.glass.geometry.getAttribute('vehiclePart');
    rig.glassOriginal ??= new Float32Array(glassPositions.array);
    const source = rig.glassOriginal;
    // Each pane is baked in short strips. Broken strips fold into irregular shards, exposing the cabin.
    for (let start = 0; start < glassPositions.count; start += 24) {
      let cx = 0, cy = 0, cz = 0;
      for (let v = start; v < Math.min(start + 24, glassPositions.count); v++) { cx += source[v * 3] / 24; cy += source[v * 3 + 1] / 24; cz += source[v * 3 + 2] / 24; }
      const end = cz < 0 ? frontDamage : rearDamage;
      const side = cx < 0 ? leftDamage : rightDamage;
      const amount = burned ? 1 : Math.max(end * .85, side * .95, wreck ? .72 : 0);
      const seed = (Math.sin(start * 1.37 + 2) + 1) * .5;
      const broken = amount > .34 + seed * .30;
      const partId = glassParts?.getX(start) ?? 0;
      const attachedPart = parts.get(partId);
      const detachedPane = partId > 0 && !!(detached & 1 << partId);
      for (let v = start; v < Math.min(start + 24, glassPositions.count); v++) {
        const j = v * 3, shard = detachedPane ? 0 : broken ? burned ? .04 : .17 + seed * .2 : 1;
        point.x = cx + (source[j] - cx) * shard;
        point.y = cy + (source[j + 1] - cy) * shard - (broken ? .10 + amount * .17 : 0);
        point.z = cz + (source[j + 2] - cz) * shard + (broken ? (cz < 0 ? .1 : -.1) : 0);
        // Glass shares its door's hinge and buckle, so a loose skin never leaves a floating pane.
        deformVehicleBodyPoint(point, bodyPose, attachedPart, attachedPart ? vehiclePartDamage(attachedPart, state.damage) : 0);
        glassPositions.setXYZ(v, point.x, point.y, point.z);
      }
    }
    glassPositions.needsUpdate = true;
    rig.glass.geometry.computeVertexNormals();
    rig.glass.material.color.setHex(burned ? 0x17191b : wreck ? 0x1e252c : rig.glassColor);
    rig.glass.material.emissiveIntensity = burned || wreck ? 0 : .4 * (1 - Math.max(frontDamage, leftDamage, rightDamage) * .75);
    rig.glass.material.roughness = .22 + Math.max(frontDamage, rearDamage, leftDamage, rightDamage) * .6;
  }
  for (const lamp of rig.lamps) {
    const rear = lamp.position.z > 0, side = lamp.position.x < 0 ? leftDamage : rightDamage;
    const damage = rear ? rearDamage : frontDamage;
    lamp.mesh.position.copy(lamp.position); lamp.mesh.rotation.copy(lamp.rotation);
    lamp.mesh.position.x *= 1 - side * .23;
    lamp.mesh.position.x += Math.sign(lamp.position.x) * (rear ? -rearDamage : frontDamage) * .075;
    lamp.mesh.position.z += (rear ? -1 : 1) * damage * Math.min(.4, length * .09);
    lamp.mesh.rotation.z += Math.sign(lamp.position.x) * Math.max(damage, side) * .22;
    lamp.mesh.position.y -= Math.max(damage, side) * .10;
  }
}

export function poseVehicle(model: THREE.Group, state: VehiclePoseState, time: number, reducedFlashes = false, ignition=true, reducedMotion = false): void {
  if (model.userData.helicopterRig) { poseHelicopter(model, state, time, reducedFlashes, reducedMotion); return; }
  if (model.userData.watercraftRig) { poseWatercraft(model, state, time, reducedFlashes, reducedMotion); return; }
  const rig = model.userData.vehicleRig as VehicleRig | undefined;
  if (!rig) return;
  poseRefusePacker(model, 0);
  for (const [index, wheel] of rig.wheels.entries()) wheel.rotation.set(-((state.wheelSpin * .36 / rig.wheelRadii[index]) % (Math.PI * 2)),
    wheel.name === 'wheel-front' ? -state.steering * .48 : wheel.name === 'wheel-rear-steer' ? state.steering * .48 : 0, 0, 'YXZ');
  if (rig.rider) rig.rider.scale.setScalar(state.driver ? 1 : 0);
  if (rig.policeCrew) for (const seat of rig.policeCrew) {
    const member = state.policeCrew?.members.find(member => member.seat === seat.seat);
    seat.bone.scale.setScalar(member?.state === 'aboard' && member.health > 0 && !state.damage?.exploded
      && !(seat.seat === 0 && state.driver === 'player') ? 1 : 0);
  }
  const health = state.health ?? 100;
  if (rig.headerReel) {
    const elapsed = Math.max(0, Math.min(.1, time - (rig.machineryTime ?? time)));
    const forward = state.vx !== undefined && state.vz !== undefined
      ? state.vx * Math.sin(state.heading ?? 0) - state.vz * Math.cos(state.heading ?? 0)
      : 0;
    const running = ignition && !!state.driver && health > 0 && !state.damage?.exploded && forward > 1.1;
    rig.machineryTime = time;
    rig.machineryPhase = ((rig.machineryPhase ?? 0) + (running ? elapsed * 3.8 : 0)) % (Math.PI * 2);
    rig.headerReel.rotation.x = rig.machineryPhase;
    if (rig.headerAuger) rig.headerAuger.rotation.x = -rig.machineryPhase * 2;
  }
  poseDamage(rig, state, model.userData.length, model.userData.width, model.userData.height);
  poseWheelDamage(rig.wheelDamage, state.damage, state.wheelSpin, Math.hypot(state.vx ?? 0, state.vz ?? 0), time, reducedMotion);
  for (const lamp of rig.lensDamage) poseLampDamage(lamp, state.damage, model.userData.length, !!state.damage?.exploded);
  for (let index = 0; index < rig.headlights.length; index++) {
    const lamp = rig.headlights[index], side = rig.headlights.length === 1 ? 0 : index === 0 ? -1 : 1;
    const integrity = vehicleHeadlightStrength(state, side), strength = ignition ? integrity : 0;
    lamp.material.emissiveIntensity = strength * 2.2;
    lamp.material.color.setHex(integrity > .05 ? 0xf4efbf : 0x26302c);
  }
  // Each rear corner has its own geometry color and electrical state in the shared material batch.
  const rearLampStrength = Math.max(vehicleLampStrength(state.damage, false, -1), vehicleLampStrength(state.damage, false, 1));
  rig.brake.emissiveIntensity = !ignition || health <= 0 || rearLampStrength <= 0 ? 0 : (state.brakeLight ? 5 : 1.3);
  rig.brake.color.setHex(state.damage?.exploded ? 0x272320 : 0xda4c38);
  if (rig.marker) {
    rig.marker.emissiveIntensity = ignition && health > 0 ? 1.4 : 0;
    rig.marker.color.setHex(state.damage?.exploded ? 0x272820 : 0xf1b341);
  }
  for (const [lamp, side] of [[rig.red, -1], [rig.blue, 1]] as const) {
    if (lamp) {
      lamp.emissiveIntensity = health <= 0 || !ignition || state.damage?.exploded ? 0 : state.siren || state.beacons
        ? BEACON_LENS_INTENSITY * vehicleBeaconPulse(time, side, reducedFlashes) : .5;
      if (state.damage?.exploded) lamp.color.setHex(0x252626); else lamp.color.copy(lamp.emissive);
    }
  }
}

/** Move the sprung body while counter-transforming wheel joints to keep every tire on the road. */
export function poseForkCarriage(model: THREE.Group, height: number): void {
  const carriage = (model.userData.vehicleRig as VehicleRig).forkCarriage;
  if (carriage) carriage.position.y = height;
}

/** The mechanism belongs to the vehicle, including after a service round ends. */
export function poseRefusePacker(model: THREE.Group, stroke: number): void {
  const packer = (model.userData.vehicleRig as VehicleRig | undefined)?.refusePacker;
  if (!packer) return;
  const height = Number(model.userData.height), length = Number(model.userData.length), width = Number(model.userData.width);
  const y = height * REFUSE_HOPPER.bladeY + stroke * REFUSE_HOPPER.bladeLift;
  const z = length * REFUSE_HOPPER.bladeZ - stroke * REFUSE_HOPPER.bladeTravel, angle = -stroke * .45;
  packer.blade.position.set(0, y, z); packer.blade.rotation.x = angle;
  const startY = height * .75, startZ = length * .36;
  const endY = y + .04 * Math.cos(angle) - .05 * Math.sin(angle);
  const endZ = z + .04 * Math.sin(angle) + .05 * Math.cos(angle);
  const rest = Math.hypot(height * REFUSE_HOPPER.bladeY + .04 - startY, length * REFUSE_HOPPER.bladeZ + .05 - startZ);
  packer.pistons.forEach((piston, index) => {
    piston.position.set((index ? 1 : -1) * width * .31, (startY + endY) / 2, (startZ + endZ) / 2);
    piston.rotation.x = Math.atan2(endZ - startZ, endY - startY);
    piston.scale.y = Math.hypot(endY - startY, endZ - startZ) / rest;
  });
}

/** Reflective paint on the moving steel. The pallet and mast can still occlude it. */
function paintYardTines(carriage: THREE.Bone, length: number): void {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const toe = -length * .495, halfWidth = YARD.tineWidth * .5 - .012;
  for (const side of [-1, 1]) {
    const x = side * YARD.tineHalfSpacing;
    for (const [start, end, color] of [[.006, .34, 0xffe14f], [.34, .47, 0x30291b], [.47, .74, 0xffdf54]]) {
      const i = positions.length / 3, near = toe + start, far = toe + end;
      positions.push(x - halfWidth, .237, near, x - halfWidth, .237, far,
        x + halfWidth, .237, far, x + halfWidth, .237, near);
      const ink = new THREE.Color(color);
      for (let j = 0; j < 4; j++) colors.push(ink.r, ink.g, ink.b);
      indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const paint = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  paint.name = 'working-fork-stripes';
  carriage.add(paint);
}

export function poseVehicleSuspension(model: THREE.Group, pitch: number, roll: number, heave: number): void {
  const rig = model.userData.vehicleRig as VehicleRig | undefined;
  if (!rig) return;
  rig.chassis.rotation.set(pitch + rig.wheelDamage.pitch, 0, roll + rig.wheelDamage.roll, 'YXZ');
  rig.chassis.position.y = heave + rig.wheelDamage.heave;
  rig.suspensionInverse.copy(rig.chassis.quaternion).invert();
  for (let i = 0; i < rig.wheels.length; i++) {
    const wheel = rig.wheels[i];
    wheel.position.copy(rig.wheelOrigins[i]); wheel.position.y -= rig.wheelDamage.wheels[i].drop;
    wheel.position.sub(rig.chassis.position).applyQuaternion(rig.suspensionInverse);
    // poseVehicle has already written this frame's roll/steer rotation.
    wheel.quaternion.premultiply(rig.suspensionInverse);
  }
}

/** A parked display keeps the road damage while its ignition and lamps are off. */
export function poseGaragedVehicle(model: THREE.Group, health: number, damage?: VehiclePoseState['damage']): void {
  poseVehicle(model, { steering: 0, wheelSpin: 0, brakeLight: false, siren: false, health, damage }, 0, false, false);
  poseVehicleSuspension(model, 0, 0, 0);
  const rig = model.userData.vehicleRig as VehicleRig;
  if (!rig) return;
  for (const lamp of [...rig.headlights.map(mesh => mesh.material), rig.brake, rig.marker, rig.red, rig.blue]) {
    if (lamp) lamp.emissiveIntensity = 0;
  }
}

/** Opposing shoulders and hips keep the gait readable without deforming the voxel shapes. */
export function poseCharacter(model: THREE.Group, phase: number, amount: number, sprinting = false): void {
  const rig = model.userData.characterRig as CharacterRig | undefined;
  if (!rig) return;
  model.userData.weaponPoseInterrupted = false;
  model.userData.coverWeaponLift = 0;
  model.userData.coverAimBlend = 1;
  const blend = THREE.MathUtils.clamp(amount, 0, 1);
  const stride = Math.sin(phase) * blend * (sprinting ? .75 : .52);
  for (const limb of [rig.leftArm, rig.rightArm, rig.leftLeg, rig.rightLeg,
    rig.leftForearm, rig.rightForearm, rig.leftHand, rig.rightHand]) limb.scale.setScalar(1);
  for (const joint of [rig.leftForearm, rig.rightForearm, rig.leftHand, rig.rightHand]) joint.rotation.set(0, 0, 0);
  rig.leftLeg.rotation.set(stride, 0, 0); rig.rightLeg.rotation.set(-stride, 0, 0);
  rig.leftArm.rotation.set(-stride * .72, 0, 0); rig.rightArm.rotation.set(stride * .72, 0, 0);
  rig.root.rotation.set(sprinting ? -.08 * blend : 0, 0, Math.sin(phase) * .025 * blend);
  rig.root.position.set(0, Math.abs(Math.sin(phase * 2)) * .035 * blend, 0);
}

/** Swimming retains the chosen protagonist and outfit. */
export function poseCharacterSwimming(model: THREE.Group, time: number, moving: boolean, sprinting: boolean, reducedMotion = false): void {
  const rig = model.userData.characterRig as CharacterRig | undefined; if (!rig) return;
  poseCharacter(model, 0, 0);
  const phase = reducedMotion ? .4 : time * (sprinting ? 5.5 : 3.8), stroke = Math.sin(phase);
  rig.root.rotation.set(moving ? -1.18 : -.30, 0, 0);
  rig.root.position.set(0, moving ? -.38 : -1.02, moving ? .56 : 0);
  rig.leftArm.rotation.set(.65 + stroke * .65, -.4, -.48 - stroke * .25);
  rig.rightArm.rotation.set(.65 + stroke * .65, .4, .48 + stroke * .25);
  rig.leftForearm.rotation.x = rig.rightForearm.rotation.x = -.5 + stroke * .3;
  rig.leftLeg.rotation.x = moving ? .18 + Math.sin(phase * 2) * .16 : -.15;
  rig.rightLeg.rotation.x = moving ? .18 - Math.sin(phase * 2) * .16 : .15;
}

export function poseCharacterHelm(model: THREE.Group, jetSki: boolean, steering: number): void {
  const rig = model.userData.characterRig as CharacterRig | undefined; if (!rig) return;
  poseCharacter(model, 0, 0);
  rig.root.rotation.set(jetSki ? -.12 : -.035, 0, jetSki ? -steering * .1 : 0);
  rig.leftLeg.rotation.set(jetSki ? .40 : 1.05, 0, jetSki ? -.3 : -.07);
  rig.rightLeg.rotation.set(jetSki ? .40 : 1.05, 0, jetSki ? .3 : .07);
  rig.leftLeg.scale.y = rig.rightLeg.scale.y = jetSki ? .78 : .65;
  rig.leftArm.rotation.set(1.10, -.06, -.08); rig.rightArm.rotation.set(1.10, .06, .08);
  rig.leftForearm.rotation.x = rig.rightForearm.rotation.x = -.25;
}

/** A seated two-wheel pose for the exact wardrobe rig; only the active rider uses it. */
export function poseCharacterRiding(model: THREE.Group, length: number, scooter: boolean): void {
  const rig = model.userData.characterRig as CharacterRig | undefined;
  if (!rig) return;
  poseCharacter(model, 0, 0);
  const lean = scooter ? .045 : .16;
  rig.root.rotation.set(-lean, 0, 0);
  // Lean around the hips so the rider stays on the saddle rather than moving through it.
  rig.root.position.set(0, .78 * (1 - Math.cos(lean)), .78 * Math.sin(lean));
  const reach = THREE.MathUtils.clamp(length / 2.35 * 1.45, 1.25, 1.65);
  for (const [arm, side] of [[rig.leftArm, -1], [rig.rightArm, 1]] as const) {
    arm.rotation.set(scooter ? 1.14 : 1.25, side * .045, side * -.04);
    // Handlebar reach was authored against the original .50 m palm distance.
    arm.scale.set(1, reach / 1.28, 1);
  }
  for (const [leg, side] of [[rig.leftLeg, -1], [rig.rightLeg, 1]] as const) {
    leg.rotation.set(scooter ? .31 : .20, 0, side * (scooter ? .20 : .34));
    leg.scale.set(1, .82, 1);
  }
}

/** Called after the ordinary vehicle pose when a full protagonist replaces its generic occupant. */
export function setVehicleRiderVisible(model: THREE.Group, visible: boolean): void {
  const rig = model.userData.vehicleRig as VehicleRig | undefined;
  rig?.rider?.scale.setScalar(visible ? 1 : 0);
}

/** Action silhouettes on the same rigid rig; call after the base gait. */
export function poseCharacterAction(model: THREE.Group, action: {
  strike?: number; dodge?: number; sneaking?: boolean; windup?: number;
  /** Physics owns the lean position; the rig only articulates the body at that position. */
  cover?: { low: boolean; exposure: number; peekSide: number; weaponLift?: number };
  stunned?: boolean; downed?: boolean; retreating?: boolean; searching?: boolean; circling?: boolean;
  tackling?: boolean; restraining?: boolean; subdued?: boolean;
  armed?: boolean; oneHanded?: boolean; recoil?: number; reloading?: boolean; weaponMode?: string; equipmentAction?: number;
  weaponPose?: WeaponPose | ArsenalWeaponPose;
}): void {
  const rig = model.userData.characterRig as CharacterRig | undefined;
  if (!rig) return;
  model.userData.weaponPoseInterrupted = !!(action.downed || action.subdued || action.stunned
    || action.tackling || action.restraining || (action.dodge ?? 0) > 0);
  if (action.downed) {
    rig.root.rotation.set(0, 0, Math.PI / 2); rig.root.position.y = .58;
    rig.leftArm.rotation.set(.35, 0, -.4); rig.rightArm.rotation.set(-.2, 0, .3); return;
  }
  if (action.subdued) {
    rig.root.position.y = -.33; rig.root.rotation.set(.28, 0, .12);
    rig.leftLeg.rotation.x = -.48; rig.rightLeg.rotation.x = .68;
    rig.leftArm.rotation.set(-.6, -.18, -.18); rig.rightArm.rotation.set(-.65, .18, .16); return;
  }
  if (action.tackling || action.restraining) {
    rig.root.rotation.x = action.tackling ? -.53 : -.17;
    rig.root.position.y -= action.tackling ? .19 : .1;
    rig.leftArm.rotation.set(1.46, .16, -.28); rig.rightArm.rotation.set(1.6, -.13, .28); return;
  }
  if (action.cover && !action.stunned && !(action.dodge ?? 0)) {
    const exposed = THREE.MathUtils.clamp(action.cover.exposure, 0, 1);
    const crouch = (action.cover.low ? .43 : .25) * (1 - exposed);
    // Rigid voxel legs shorten their vertical reach as the hips settle,
    // keeping the feet on the street instead of sinking them through it.
    rig.root.position.y -= crouch;
    rig.leftLeg.scale.y = rig.rightLeg.scale.y = Math.max(.42, 1 - crouch / .74);
    rig.leftLeg.rotation.x *= .42; rig.rightLeg.rotation.x *= .42;
    rig.root.rotation.x -= .06 * (1 - exposed);
    rig.root.rotation.z -= action.cover.peekSide * exposed * .12;
    rig.leftArm.rotation.x += .24 * (1 - exposed);
    rig.rightArm.rotation.x += .24 * (1 - exposed);
    model.userData.coverWeaponLift = action.cover.low ? action.cover.weaponLift ?? 0 : 0;
    model.userData.coverAimBlend = exposed;
  } else if (action.sneaking) {
    rig.root.position.y -= .18; rig.root.rotation.x -= .16;
    rig.leftArm.rotation.x += .28; rig.rightArm.rotation.x += .28;
  }
  if (action.searching) {
    rig.rightArm.rotation.set(2.35, .16, -.27);
    rig.root.rotation.x -= .06;
  } else if (action.circling) {
    rig.leftArm.rotation.x += .9; rig.rightArm.rotation.x += 1.12;
    rig.root.position.y -= .12;
  }
  if (action.stunned) {
    rig.root.rotation.z = -.22; rig.root.rotation.x = .18;
    rig.leftArm.rotation.set(.8, 0, -.2); rig.rightArm.rotation.set(.65, 0, .2);
  } else if ((action.dodge ?? 0) > 0) {
    rig.root.position.y -= .32; rig.root.rotation.x = -.65;
    rig.leftArm.rotation.set(.8, -.25, -.2); rig.rightArm.rotation.set(.95, .25, .2);
    rig.leftLeg.rotation.x += .5; rig.rightLeg.rotation.x -= .5;
  } else if (action.armed && action.weaponMode === undefined && !action.weaponPose) {
    // Street-supply arsenal pose. Catalog weapons pass a weaponMode or a detailed weaponPose and use the branches below.
    const kick=action.recoil ?? 0;
    rig.rightArm.rotation.set(action.reloading ? .67 : 1.20+kick*.20,-.10,-.07);
    if (!action.oneHanded || action.reloading) rig.leftArm.rotation.set(.99,.48,-.51);
    rig.root.rotation.y=-.055-kick*.07;
  } else if ((action.strike ?? 0) > 0) {
    const reach = Math.min(1, (action.strike ?? 0) * 2.5);
    rig.rightArm.rotation.set(1.65 * reach, -.24, -.18);
    rig.leftArm.rotation.set(.7, .15, .12); rig.root.rotation.y = -.18 * reach;
  } else if ((action.windup ?? 0) > 0) {
    rig.rightArm.rotation.set(-.65, -.25, -.3);
    rig.leftArm.rotation.set(.7, .1, .1); rig.root.rotation.y = .22;
  } else if (action.armed) {
    const movement = Math.sin(THREE.MathUtils.clamp(action.equipmentAction ?? 0, 0, 1) * Math.PI);
    if (action.weaponPose) {
      const pose = action.weaponPose, heavy = pose.grip === 'heavy';
      const lowered = pose.reload + (1 - pose.equip) * .7;
      // Hands are solved against the final animated sockets after mechanisms are posed.
      // Keep the ordinary gait here for the relaxed, unoccupied support arm.
      rig.root.rotation.x += pose.recoil * (heavy ? .045 : .025);
      rig.root.rotation.y -= lowered * .045;
      if (heavy) { rig.root.position.y -= .035; rig.leftLeg.rotation.x += .08; }
      if (pose.grip === 'thrown' && !action.reloading) {
        rig.root.rotation.y -= pose.action * .13;
      }
    } else if (action.reloading) {
      rig.rightArm.rotation.set(.9, -.2, -.2); rig.leftArm.rotation.set(.7, .6, -.15);
    } else if (action.weaponMode === 'melee') {
      rig.rightArm.rotation.set(.8 + movement * .8, -.8 + movement * 1.5, -.15);
      rig.leftArm.rotation.set(.55, .15, .12); rig.root.rotation.y = -.16 + movement * .32;
    } else if (action.weaponMode === 'throwable') {
      rig.rightArm.rotation.set(.55 + movement * 1.7, .05, -.12);
      rig.leftArm.rotation.set(.65, .15, .1);
    } else if (action.weaponMode === 'utility') {
      rig.rightArm.rotation.set(.8 + movement * .15, -.2, -.22);
      rig.leftArm.rotation.set(.8, .35, .15);
    } else {
      const recoil = THREE.MathUtils.clamp(action.recoil ?? 0, 0, 1);
      rig.rightArm.rotation.set(1.5 + recoil * .16, .05, -.05);
      rig.leftArm.rotation.set(1.25 + recoil * .08, -.38, .18);
      rig.root.rotation.x += recoil * .035;
    }
  } else if (action.retreating) {
    rig.leftArm.rotation.x = 1.1; rig.rightArm.rotation.x = 1.1;
  }
}

type CharacterWeapon = WeaponId;

interface WeaponRig {
  mechanism: THREE.Bone;
  magazine: THREE.Bone;
  shell: THREE.Bone;
  muzzleZ: number;
}

/** Authored contact points in the model's own space; -Z is the firing axis. */
function weaponSockets(group: THREE.Group, grip: readonly [number, number, number],
  support: readonly [number, number, number] | null, muzzle: readonly [number, number, number], supportJoint?: string,
  reload?: readonly [number, number, number], reloadJoint?: string): void {
  group.userData.weaponSockets = { grip: new THREE.Vector3(...grip),
    support: support ? new THREE.Vector3(...support) : null, muzzle: new THREE.Vector3(...muzzle), supportJoint,
    reload: reload ? new THREE.Vector3(...reload) : undefined, reloadJoint };
  group.userData.muzzle = group.userData.weaponSockets.muzzle;
  group.userData.carryScale = 1;
}

/** Original fictional mechanisms, rigidly articulated in one owned skinned draw call. */
function createDetailedWeapon(kind: 'sidearm' | 'automatic' | 'scattergun'): THREE.Group {
  const group = new THREE.Group(); group.name = `held-${kind}`;
  const steel = new THREE.MeshStandardMaterial({ color: 0x364850 });
  const edge = new THREE.MeshStandardMaterial({ color: 0x7b9194 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x142227 });
  const grip = new THREE.MeshStandardMaterial({ color: kind === 'scattergun' ? 0x8c6143 : 0x3f4440 });
  const warm = new THREE.MeshStandardMaterial({ color: 0xc59c61 });
  const sight = new THREE.MeshStandardMaterial({ color: 0xcdd7bc });
  const mechanism = new THREE.Group(); mechanism.name = kind === 'sidearm' ? 'weapon-slide' : kind === 'automatic' ? 'weapon-bolt' : 'weapon-pump';
  const magazine = new THREE.Group(); magazine.name = 'weapon-magazine';
  const shell = new THREE.Group(); shell.name = 'weapon-shell';
  group.add(mechanism, magazine, shell);
  const muzzleZ = kind === 'sidearm' ? -.325 : kind === 'automatic' ? -.54 : -.70;
  if (kind === 'sidearm') {
    box(group, dark, 0, -.025, -.055, .14, .09, .37);
    box(group, grip, 0, -.16, .075, .125, .23, .17);
    box(group, steel, 0, 0, -.16, .07, .065, .33);
    box(group, dark, 0, 0, muzzleZ - .001, .042, .039, .008);
    box(mechanism, steel, 0, .065, -.09, .153, .105, .44);
    box(mechanism, edge, 0, .119, -.09, .115, .014, .43);
    // Ejection recess, extractor, serrations and raised sight posts read from above.
    box(mechanism, dark, .075, .088, -.055, .009, .045, .10);
    box(mechanism, edge, .081, .06, -.02, .012, .017, .065);
    for (const x of [-.054, .054]) box(mechanism, sight, x, .143, .094, .025, .037, .038);
    box(mechanism, sight, 0, .146, -.255, .022, .042, .036);
    for (let i = 0; i < 4; i++) for (const x of [-.078, .078]) box(mechanism, edge, x, .066, .026 + i * .021, .008, .075, .008);
    for (const x of [-.065, .065]) {
      for (let i = 0; i < 3; i++) box(group, dark, x, -.1 - i * .047, .075, .007, .014, .12);
      box(group, steel, x, -.103, -.075, .025, .13, .028);
    }
    box(group, steel, 0, -.165, -.045, .145, .026, .135);
    box(group, warm, .077, -.017, .068, .015, .026, .04);
    box(magazine, dark, 0, -.185, .078, .095, .19, .13);
    box(magazine, edge, 0, -.287, .078, .14, .025, .18);
  } else if (kind === 'automatic') {
    box(group, steel, 0, .015, -.10, .205, .18, .44);
    box(group, dark, 0, .115, -.11, .145, .028, .45);
    box(group, edge, 0, .136, -.10, .075, .018, .34);
    box(group, steel, 0, .014, -.395, .092, .095, .29);
    box(group, dark, 0, .014, muzzleZ + .011, .115, .11, .035);
    box(group, edge, 0, .014, muzzleZ -.006, .07, .067, .009);
    box(group, dark, 0, .014, muzzleZ -.012, .045, .043, .005);
    box(group, grip, 0, -.075, -.295, .188, .10, .19);
    box(group, grip, 0, -.19, .068, .125, .23, .14);
    for (const x of [-.066, .066]) box(group, steel, x, .022, .173, .03, .055, .22);
    box(group, dark, 0, .015, .284, .17, .18, .045);
    box(group, sight, 0, .163, -.30, .024, .04, .03);
    for (const x of [-.054, .054]) box(group, sight, x, .163, .075, .024, .04, .03);
    for (let i = 0; i < 5; i++) {
      box(group, dark, 0, .152, -.255 + i * .052, .12, .015, .02);
      for (const x of [-.104, .104]) box(group, dark, x, .035, -.26 + i * .045, .006, .06, .022);
    }
    box(group, dark, .107, .033, -.07, .008, .06, .13);
    box(mechanism, edge, .112, .035, -.068, .014, .049, .11);
    box(mechanism, steel, .132, .07, -.016, .04, .035, .034);
    box(magazine, dark, 0, -.23, -.10, .12, .32, .155);
    box(magazine, steel, 0, -.397, -.10, .145, .025, .17);
    for (let i = 0; i < 3; i++) for (const x of [-.062, .062]) box(magazine, edge, x, -.16 - i * .075, -.10, .006, .018, .10);
    box(group, warm, -.108, -.02, .035, .01, .024, .055);
  } else {
    box(group, steel, 0, .016, -.052, .18, .17, .32);
    box(group, edge, 0, .107, -.055, .128, .014, .31);
    box(group, steel, 0, .024, -.44, .085, .085, .52);
    box(group, dark, 0, -.067, -.42, .072, .064, .43);
    box(group, dark, 0, .024, muzzleZ -.003, .056, .056, .012);
    box(group, sight, 0, .083, -.64, .035, .028, .035);
    box(group, grip, 0, -.047, .175, .135, .13, .20);
    box(group, grip, 0, -.06, .30, .16, .21, .19);
    box(group, dark, 0, -.06, .402, .168, .22, .025);
    box(group, steel, 0, -.15, -.014, .13, .026, .15);
    for (const x of [-.057, .057]) box(group, steel, x, -.105, -.067, .022, .10, .026);
    box(group, dark, .092, .018, -.054, .008, .075, .145);
    box(group, edge, .099, .014, -.01, .014, .05, .045);
    box(mechanism, grip, 0, -.068, -.365, .18, .13, .22);
    for (let i = 0; i < 6; i++) box(mechanism, dark, 0, -.068, -.458 + i * .034, .186, .137, .012);
    for (const x of [-.063, .063]) box(mechanism, edge, x, -.05, -.225, .017, .022, .17);
    // A single reload shell travels into the loading port and stays hidden when idle.
    box(shell, warm, -.025, -.15, -.04, .055, .055, .12);
    box(shell, dark, -.025, -.15, .026, .059, .059, .016);
    box(magazine, dark, 0, -.047, -.135, .018, .018, .02);
  }
  const [, mechanismBone, magazineBone, shellBone] = bakeModel(group, new Set(), [mechanism, magazine, shell]);
  const mesh = group.getObjectByName('voxel-body') as THREE.SkinnedMesh;
  const material = mesh.material as THREE.MeshStandardMaterial;
  material.roughness = .48; material.metalness = .38;
  // Art dimensions are independent of range, damage and the collision muzzle.
  // A handgun must stay a handgun when its gameplay tuning changes.
  const dimensions = kind === 'sidearm' ? new THREE.Vector3(.56, .70, .65)
    : kind === 'automatic' ? new THREE.Vector3(.68, .76, .78) : new THREE.Vector3(.72, .82, .90);
  mesh.geometry.scale(dimensions.x, dimensions.y, dimensions.z);
  mesh.geometry.computeBoundingBox(); mesh.geometry.computeBoundingSphere();
  mesh.boundingSphere = mesh.geometry.boundingSphere!.clone(); mesh.boundingSphere.radius += .4;
  const alignedMuzzle = mesh.geometry.boundingBox!.min.z;
  group.userData.weaponId = kind;
  group.userData.silhouette = WEAPONS[kind].silhouette;
  group.userData.weaponRig = { mechanism: mechanismBone, magazine: magazineBone, shell: shellBone, muzzleZ: alignedMuzzle } satisfies WeaponRig;
  const main = new THREE.Vector3(0, kind === 'scattergun' ? -.055 : -.15,
    kind === 'scattergun' ? .15 : .075).multiply(dimensions);
  const support = kind === 'sidearm' ? new THREE.Vector3(-.09, -.14, .065).multiply(dimensions)
    : new THREE.Vector3(0, kind === 'automatic' ? -.085 : -.09, kind === 'automatic' ? -.295 : -.337).multiply(dimensions);
  const reload = (kind === 'sidearm' ? new THREE.Vector3(-.055, -.185, .078)
    : kind === 'automatic' ? new THREE.Vector3(-.066, -.23, -.10) : new THREE.Vector3(-.055, -.13, -.04)).multiply(dimensions);
  weaponSockets(group, main.toArray() as [number, number, number], support.toArray() as [number, number, number],
    [0, kind === 'scattergun' ? .024 * dimensions.y : kind === 'automatic' ? .014 * dimensions.y : 0, alignedMuzzle],
    kind === 'scattergun' ? 'weapon-pump' : undefined, reload.toArray() as [number, number, number],
    kind === 'scattergun' ? undefined : 'weapon-magazine');
  shellBone.scale.setScalar(0);
  return group;
}

/** Meter-scale silhouettes and contact points, authored by identity rather than combat tuning. */
export function createCharacterWeapon(kind: Exclude<CharacterWeapon, 'unarmed'>): THREE.Group {
  if (kind === 'sidearm' || kind === 'automatic' || kind === 'scattergun') return createDetailedWeapon(kind);
  const definition = WEAPONS[kind];
  const group = new THREE.Group(); group.name = `held-${kind}`;
  group.userData.weaponId = kind; group.userData.silhouette = definition.silhouette;
  const steel = new THREE.MeshStandardMaterial({ color: 0x344047, roughness: .5, metalness: .35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1e2527, roughness: .73 });
  const grip = new THREE.MeshStandardMaterial({ color: 0x70513a, roughness: .85 });
  const accent = new THREE.MeshStandardMaterial({ color: definition.color, roughness: .55 });
  const edge = new THREE.MeshStandardMaterial({ color: 0x94a3a4, roughness: .4, metalness: .6 });
  const usedMaterials = new Set<THREE.Material>();
  const articulated = isDetailedWeapon(kind), mechanism = new THREE.Group(), magazine = new THREE.Group(), shell = new THREE.Group();
  mechanism.name = `weapon-${weaponMechanism(kind)}`; magazine.name = 'weapon-magazine'; shell.name = 'weapon-shell';
  if (articulated) group.add(mechanism, magazine, shell);
  const b = (material: THREE.MeshStandardMaterial, x: number, y: number, z: number, w: number, h: number, l: number, parent: THREE.Group = group) => {
    usedMaterials.add(material); return box(parent, material, x, y, z, w, h, l);
  };
  const cylinder = (material: THREE.MeshStandardMaterial, x: number, y: number, z: number, radius: number, length: number,
    axis: 'x' | 'y' | 'z' = 'z', parent: THREE.Group = group, endRadius = radius) => {
    usedMaterials.add(material);
    const geometry = new THREE.CylinderGeometry(endRadius, radius, length, 8, 1);
    if (axis === 'z') geometry.rotateX(Math.PI / 2);
    if (axis === 'x') geometry.rotateZ(Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); mesh.userData.fleetGeometry = true;
    parent.add(mesh); return mesh;
  };
  const guard = (z: number, y = -.06, width = .075, length = .105) => {
    b(steel, 0, y - .055, z, width, .018, length);
    b(steel, 0, y - .025, z - length * .46, .025, .065, .02);
    b(dark, 0, y - .025, z + .013, .018, .045, .025).rotation.x = -.22;
  };
  const sights = (front: number, rear: number, height: number, width = .07, parent: THREE.Group = group,
    frontBase = height - .016, frontParent = parent) => {
    const frontTop = height + .016;
    b(dark, 0, (frontTop + frontBase) * .5, front, .018, frontTop - frontBase, .025, frontParent);
    for (const x of [-width * .34, width * .34]) b(edge, x, height, rear, .016, .026, .022, parent);
  };
  const scope = (length: number, center: number, height = .15, radius = .034) => {
    for (const z of [center - length * .27, center + length * .27]) b(dark, 0, height * .5, z, .045, height, .035);
    cylinder(dark, 0, height, center, radius, length);
    cylinder(steel, 0, height, center - length * .48, radius * 1.4, .055);
    cylinder(accent, 0, height, center - length * .51 - .029, radius * 1.04, .004);
    cylinder(steel, 0, height, center + length * .47, radius * 1.2, .045);
  };
  type Point = readonly [number, number, number];
  let main: Point = [0, -.10, .025], support: Point | null = null, muzzle: Point = [0, 0, -.2], supportJoint: string | undefined;
  let reload: Point | undefined, reloadJoint: string | undefined;
  const shape = definition.silhouette;
  if (definition.mode === 'melee') {
    b(dark, 0, 0, .015, .065, .07, .17); main = [0, 0, .015];
    if (kind === 'knife' || kind === 'machete') {
      const blade = kind === 'machete' ? .47 : .23, width = kind === 'machete' ? .085 : .045;
      b(edge, 0, 0, -.08 - blade * .43, width, .018, blade * .86);
      const tip = b(edge, width * .15, 0, -.08 - blade * .92, width * .64, .018, blade * .18); tip.rotation.y = -.23;
      b(steel, 0, 0, -.075, kind === 'machete' ? .115 : .095, .035, .035);
      b(accent, 0, 0, .106, .073, .08, .022);
    } else if (kind === 'bat') {
      cylinder(grip, 0, 0, -.31, .045, .65, 'z', group, .074);
      cylinder(grip, 0, 0, -.67, .074, .08, 'z', group, .06);
      cylinder(grip, 0, 0, .11, .045, .025);
      for (const z of [-.04, .015, .07]) b(dark, 0, 0, z, .07, .075, .016);
    } else if (kind === 'crowbar') {
      b(steel, 0, 0, -.25, .034, .04, .58);
      b(steel, 0, -.04, -.54, .034, .11, .035).rotation.x = -.3;
      b(edge, 0, -.09, -.50, .05, .018, .11); b(edge, 0, 0, .14, .055, .018, .12).rotation.x = .17;
    } else if (kind === 'baton') {
      cylinder(dark, 0, 0, -.24, .038, .57); cylinder(dark, .08, 0, -.05, .032, .18, 'x'); cylinder(accent, 0, 0, -.53, .042, .025);
    } else if (kind === 'hammer') {
      b(grip, 0, 0, -.24, .065, .065, .64); b(steel, 0, 0, -.57, .31, .14, .14);
      for (const x of [-.175, .175]) b(edge, x, 0, -.57, .055, .17, .17);
      b(accent, 0, 0, -.13, .072, .075, .09); support = [0, 0, -.13];
    } else if (kind === 'hatchet') {
      b(grip, 0, 0, -.16, .055, .065, .43).rotation.x = .05;
      b(steel, .055, 0, -.39, .20, .08, .13); b(edge, .17, 0, -.40, .07, .09, .21).rotation.y = .1;
      b(steel, -.073, 0, -.39, .04, .09, .10);
    }
  } else if (shape === 'pistol' || shape === 'revolver') {
    const art = {
      'service-pistol': { nose: -.215, rear: .078, width: .083, slide: .081, handle: .17 },
      'pocket-pistol': { nose: -.159, rear: .063, width: .071, slide: .064, handle: .137 },
      'heavy-pistol': { nose: -.274, rear: .09, width: .098, slide: .097, handle: .19 },
      'burst-pistol': { nose: -.225, rear: .081, width: .086, slide: .082, handle: .174 },
      'machine-pistol': { nose: -.224, rear: .092, width: .104, slide: .119, handle: .176 },
      'stun-pistol': { nose: -.165, rear: .076, width: .117, slide: .091, handle: .16 },
      revolver: { nose: -.285, rear: .10, width: .079, slide: .075, handle: .185 },
    }[kind as 'service-pistol'];
    const height = .034, length = art.rear - art.nose;
    const handle = b(kind === 'revolver' ? grip : dark, 0, -.084, .034, .074, art.handle, .092); handle.rotation.x = -.16;
    main = [0, -.09, .035]; support = [-.057, -.092, .025]; muzzle = [0, height, art.nose - .0085];
    guard(-.054, -.028, .073, .112);
    if (kind === 'revolver') {
      b(steel, 0, -.018, .009, .085, .073, .148); cylinder(steel, 0, height, -.003, .071, .108, 'z', mechanism);
      for (let i = 0; i < 6; i++) { const angle = i * Math.PI / 3;
        b(dark, Math.cos(angle) * .062, height + Math.sin(angle) * .062, -.003, .021, .018, .08, mechanism).rotation.z = angle; }
      b(steel, 0, height, -.176, .063, .071, .22); b(steel, 0, .002, -.183, .055, .035, .19);
      b(edge, 0, .081, .074, .025, .055, .026).rotation.x = -.23;
      cylinder(dark, 0, height, art.nose - .005, .022, .007); cylinder(edge, 0, height, -.003, .052, .095, 'z', shell);
      sights(art.nose + .022, .067, .086);
      reload = [-.065, height, -.003]; reloadJoint = mechanism.name;
    } else if (kind === 'stun-pistol') {
      b(steel, 0, .017, -.025, .116, .106, .205); b(accent, 0, .025, -.125, .125, .09, .075, mechanism);
      for (const x of [-.038, .038]) b(edge, x, .036, -.17, .024, .026, .018);
      b(dark, 0, .077, -.033, .078, .02, .115); b(accent, .06, .025, -.015, .008, .065, .09);
      b(accent, 0, -.155, .035, .07, .07, .085, magazine); muzzle = [0, .036, -.179]; sights(-.115, .059, .089, .095);
      reload = [-.038, -.155, .035]; reloadJoint = magazine.name;
    } else {
      b(steel, 0, -.014, (art.nose + art.rear) * .5, art.width * .88, .055, length * .91);
      b(steel, 0, height, (art.nose + art.rear) * .5, art.width, art.slide, length, mechanism);
      b(edge, 0, height + art.slide * .5, (art.nose + art.rear) * .5, art.width * .63, .009, length * .94, mechanism);
      cylinder(dark, 0, height, art.nose - .004, art.width * .21, .009);
      b(dark, art.width * .51, height + .015, -.035, .007, .031, .062, mechanism);
      for (let i = 0; i < 3; i++) for (const x of [-1, 1]) b(edge, x * art.width * .51, height, art.rear - .025 - i * .018, .005, art.slide * .65, .006, mechanism);
      const extension = kind === 'machine-pistol' ? .095 : kind === 'burst-pistol' ? .055 : .015;
      b(dark, 0, -.08 - art.handle * .5 - extension * .38, .035, .065, .105 + extension, .078, magazine);
      b(edge, 0, -.09 - art.handle * .5 - extension, .035, .083, .017, .103, magazine);
      reload = [-.038, -.08 - art.handle * .5 - extension * .38, .035]; reloadJoint = magazine.name;
      sights(art.nose + .025, art.rear - .018, height + art.slide * .5 + .017, art.width, mechanism);
      if (kind === 'heavy-pistol') b(dark, 0, .094, art.nose + .027, .074, .012, .033, mechanism);
      if (kind === 'burst-pistol') b(accent, art.width * .51, -.015, .013, .012, .021, .041);
      if (kind === 'machine-pistol') { b(dark, 0, height - .027, art.nose + .03, .114, .049, .071); b(edge, -.071, .075, -.02, .043, .025, .028, mechanism); }
    }
  } else if (shape === 'grenade' || shape === 'canister' || shape === 'bottle') {
    main = [0, 0, 0];
    if (kind === 'molotov') {
      cylinder(accent, 0, -.045, 0, .058, .21, 'y', group, .052); cylinder(accent, 0, .086, 0, .052, .055, 'y', group, .023);
      cylinder(accent, 0, .138, 0, .023, .06, 'y'); b(grip, .011, .186, -.009, .026, .055, .032).rotation.z = -.3;
      b(dark, 0, -.012, 0, .117, .07, .119);
    } else if (kind === 'shock-charge') {
      b(dark, 0, 0, 0, .15, .10, .17); b(accent, 0, .055, 0, .135, .025, .15);
      for (const x of [-.071, .071]) for (const z of [-.06, .06]) b(edge, x, .069, z, .027, .036, .029);
      b(edge, 0, .07, 0, .045, .018, .055);
    } else {
      const canister = kind === 'smoke-grenade' || kind === 'flashbang';
      const radius = canister ? .043 : kind === 'impact-grenade' ? .058 : .065, length = canister ? .20 : .15;
      cylinder(canister ? steel : accent, 0, 0, 0, radius, length, 'y'); b(dark, 0, length * .5 + .025, 0, .05, .04, .045);
      b(edge, radius * .67, .025, 0, .025, length + .065, .037).rotation.z = -.14; b(edge, -.032, length * .5 + .025, 0, .07, .015, .02);
      if (kind === 'flashbang') for (const y of [-.07, 0, .07]) cylinder(dark, 0, y, 0, radius * 1.11, .018, 'y');
      else if (kind === 'smoke-grenade') cylinder(accent, 0, -.025, 0, radius * 1.02, .07, 'y');
      else if (kind === 'impact-grenade') { cylinder(edge, 0, -.07, 0, .061, .025, 'y'); b(edge, 0, .11, 0, .06, .025, .065); }
      else for (const y of [-.045, .015]) cylinder(dark, 0, y, 0, radius * 1.015, .013, 'y');
    }
  } else if (shape === 'medkit') {
    b(accent, 0, 0, 0, .30, .20, .23); b(dark, 0, -.088, 0, .31, .025, .24);
    b(dark, 0, .143, 0, .13, .025, .035); for (const x of [-.067, .067]) b(dark, x, .12, 0, .025, .055, .035);
    b(edge, 0, .015, -.118, .045, .13, .008); b(edge, 0, .015, -.118, .13, .045, .008);
    main = [0, .14, 0]; support = [-.13, -.04, 0];
  } else if (shape === 'armor') {
    b(steel, 0, 0, 0, .36, .38, .10); for (const x of [-.132, .132]) b(accent, x, .218, 0, .075, .13, .07);
    for (const y of [-.11, 0, .11]) b(accent, 0, y, -.061, .30, .055, .035);
    b(dark, 0, -.19, 0, .38, .04, .12); main = [.132, .225, 0]; support = [-.13, .10, 0];
  } else if (shape === 'toolkit') {
    b(accent, 0, 0, 0, .31, .17, .20);
    for (const x of [-.10, .10]) { b(dark, x, 0, 0, .035, .175, .207); b(edge, x, .01, -.108, .045, .055, .017); }
    b(dark, 0, .13, 0, .13, .025, .035); for (const x of [-.068, .068]) b(dark, x, .105, 0, .023, .06, .035);
    main = [0, .13, 0]; support = [-.13, -.04, 0];
  } else if (shape === 'extinguisher') {
    cylinder(accent, 0, -.10, .02, .085, .34, 'y'); cylinder(steel, 0, .105, .02, .039, .075, 'y');
    b(dark, 0, .158, -.005, .075, .03, .14); b(edge, 0, .18, -.003, .07, .015, .12);
    cylinder(dark, -.105, .035, .025, .018, .16, 'x'); cylinder(dark, -.18, -.009, -.06, .019, .17);
    cylinder(steel, -.18, -.009, -.173, .038, .09, 'z', group, .027);
    b(edge, 0, -.075, -.068, .065, .13, .007); main = [0, .158, -.005]; support = [-.18, -.009, -.06]; muzzle = [-.18, -.009, -.218];
  } else if (shape === 'launcher') {
    cylinder(accent, 0, .09, -.13, .116, .95); cylinder(dark, 0, .09, -.625, .137, .075);
    cylinder(dark, 0, .09, .36, .139, .07, 'z', mechanism);
    cylinder(steel, 0, .09, -.663, .112, .008); cylinder(dark, 0, .09, -.668, .091, .006);
    b(dark, 0, -.12, .06, .075, .23, .105); b(dark, 0, -.115, -.31, .077, .20, .10); b(dark, 0, -.025, .20, .18, .12, .25);
    b(steel, -.17, .18, -.13, .045, .19, .11); b(dark, -.17, .265, -.18, .075, .065, .19); b(accent, -.17, .265, -.281, .055, .042, .012);
    cylinder(accent, 0, .09, .245, .085, .23, 'z', magazine); main = [0, -.14, .06]; support = [0, -.13, -.31]; muzzle = [0, .09, -.671];
    reload = [0, .01, .28]; reloadJoint = magazine.name;
  } else if (shape === 'minigun') {
    b(steel, 0, .015, .055, .26, .25, .33); cylinder(steel, 0, .015, -.19, .16, .11, 'z', mechanism);
    for (let i = 0; i < 6; i++) { const angle = i * Math.PI / 3, x = Math.cos(angle) * .101, y = .015 + Math.sin(angle) * .101;
      cylinder(edge, x, y, -.50, .025, .63, 'z', mechanism); cylinder(dark, x, y, -.819, .018, .009, 'z', mechanism); }
    cylinder(steel, 0, .015, -.72, .145, .05, 'z', mechanism); b(dark, 0, .05, .25, .073, .19, .08);
    b(dark, 0, .25, -.12, .22, .055, .07); for (const x of [-.11, .11]) b(steel, x, .19, -.12, .03, .12, .045);
    b(accent, -.22, -.055, .04, .15, .28, .26, magazine); b(dark, -.14, .06, .02, .12, .05, .13);
    main = [0, .05, .25]; support = [0, .25, -.12]; muzzle = [0, .015, -.8235];
    reload = [-.29, -.065, .04]; reloadJoint = magazine.name;
  } else if (shape === 'flamethrower') {
    b(steel, 0, .015, -.13, .105, .11, .54); cylinder(steel, 0, .015, -.48, .045, .30); cylinder(dark, 0, .015, -.64, .071, .055, 'z', mechanism);
    cylinder(accent, 0, -.145, .075, .105, .24, 'z', magazine); b(dark, 0, -.105, -.065, .073, .20, .10); b(dark, 0, -.065, -.34, .085, .11, .19);
    cylinder(edge, .065, -.045, -.54, .015, .22); b(accent, .065, -.045, -.649, .024, .035, .034);
    b(dark, .104, -.095, -.09, .035, .08, .15); b(dark, .104, -.045, -.25, .035, .035, .20);
    main = [0, -.12, -.065]; support = [0, -.075, -.34]; muzzle = [0, .015, -.6675];
    reload = [-.10, -.145, .075]; reloadJoint = magazine.name;
  } else {
    // Each stock, barrel and receiver is intentional. Quietness, damage and magazine capacity never resize the mesh.
    const designs: Record<string, { nose: number; rear: number; receiver: number; fore: number; foreLength: number; width: number; wood?: boolean; scope?: number }> = {
      'micro-smg': { nose: -.32, rear: .13, receiver: .26, fore: -.205, foreLength: .13, width: .117 },
      'suppressed-smg': { nose: -.55, rear: .24, receiver: .32, fore: -.24, foreLength: .16, width: .115 },
      'drum-smg': { nose: -.56, rear: .28, receiver: .34, fore: -.29, foreLength: .20, width: .116, wood: true },
      carbine: { nose: -.63, rear: .28, receiver: .36, fore: -.34, foreLength: .25, width: .103 },
      'assault-rifle': { nose: -.69, rear: .31, receiver: .39, fore: -.34, foreLength: .23, width: .109, wood: true },
      'burst-rifle': { nose: -.65, rear: .29, receiver: .37, fore: -.35, foreLength: .25, width: .112 },
      bullpup: { nose: -.46, rear: .28, receiver: .52, fore: -.32, foreLength: .16, width: .135 },
      'battle-rifle': { nose: -.73, rear: .31, receiver: .41, fore: -.36, foreLength: .26, width: .114, wood: true },
      'sawn-off': { nose: -.46, rear: .12, receiver: .20, fore: -.25, foreLength: .17, width: .136, wood: true },
      'auto-shotgun': { nose: -.66, rear: .25, receiver: .36, fore: -.35, foreLength: .25, width: .125 },
      'slug-shotgun': { nose: -.73, rear: .31, receiver: .30, fore: -.37, foreLength: .24, width: .113, wood: true, scope: .20 },
      marksman: { nose: -.76, rear: .33, receiver: .38, fore: -.37, foreLength: .27, width: .110, scope: .29 },
      'scout-rifle': { nose: -.80, rear: .34, receiver: .36, fore: -.37, foreLength: .28, width: .105, wood: true, scope: .30 },
      'heavy-sniper': { nose: -.93, rear: .35, receiver: .45, fore: -.40, foreLength: .27, width: .135, scope: .35 },
      lmg: { nose: -.83, rear: .32, receiver: .44, fore: -.39, foreLength: .24, width: .153 },
    };
    const art = designs[kind], shotgun = shape === 'shotgun', short = kind === 'sawn-off', bullpup = kind === 'bullpup', micro = kind === 'micro-smg';
    const stock = art.wood ? grip : dark, height = .025;
    const gripZ = bullpup ? -.095 : short ? .045 : micro ? -.012 : .035;
    const gripPart = b(stock, 0, -.105, gripZ, .075, short ? .17 : .19, .108); gripPart.rotation.x = short ? -.28 : -.15;
    main = [0, -.115, gripZ]; support = [0, -.065, art.fore]; muzzle = [0, height, art.nose - (short ? .0055 : .006)];
    b(steel, 0, height, bullpup ? -.005 : -.075, art.width, kind === 'lmg' ? .18 : .132, art.receiver);
    b(dark, 0, .099, bullpup ? -.05 : -.08, art.width * .75, .022, art.receiver * .86); guard(gripZ - .085, -.035, .075, .115);
    if (!short && !micro) {
      const front = bullpup ? .12 : .09, stockLength = art.rear - front;
      if (kind === 'suppressed-smg') {
        for (const x of [-.04, .04]) b(steel, x, .023, (front + art.rear) * .5, .02, .025, stockLength);
        b(dark, 0, -.015, art.rear, .09, .17, .035);
      } else {
        b(stock, 0, -.008, (front + art.rear) * .5, bullpup ? .134 : .105, .135, stockLength);
        b(dark, 0, -.018, art.rear, bullpup ? .14 : .115, .19, .026);
        if (shape === 'sniper') b(stock, 0, .074, art.rear - .09, .11, .035, .17);
      }
    }
    const pump = kind === 'slug-shotgun';
    b(stock, 0, -.028, art.fore, shotgun ? .126 : .113, .106, art.foreLength, pump || short ? mechanism : group);
    if (pump || short) supportJoint = mechanism.name;
    const barrelRear = art.fore - art.foreLength * .18;
    if (short) {
      for (const x of [-.04, .04]) {
        cylinder(steel, x, height, (art.nose + barrelRear) * .5, .039, barrelRear - art.nose, 'z', mechanism);
        cylinder(dark, x, height, art.nose - .002, .027, .007, 'z', mechanism); cylinder(accent, x, height, barrelRear - .025, .027, .095, 'z', shell);
      }
      b(edge, 0, .095, -.05, .025, .027, .095); b(edge, .04, .10, .01, .045, .016, .025);
      reload = [0, height, barrelRear]; reloadJoint = mechanism.name;
    } else {
      const suppressor = kind === 'suppressed-smg', radius = shotgun ? .034 : kind === 'heavy-sniper' ? .032 : .024;
      cylinder(steel, 0, height, (barrelRear + art.nose) * .5, radius, barrelRear - art.nose);
      if (suppressor) cylinder(dark, 0, height, art.nose + .099, .047, .198);
      else if (kind === 'heavy-sniper') {
        b(steel, 0, height, art.nose + .05, .125, .074, .10);
        for (const z of [art.nose + .025, art.nose + .067]) for (const x of [-.063, .063]) b(dark, x, height, z, .004, .043, .023);
      } else cylinder(steel, 0, height, art.nose + .026, radius * 1.3, .052);
      cylinder(dark, 0, height, art.nose - .002, suppressor ? .027 : radius * .65, .008);
    }
    if (!shotgun || kind === 'auto-shotgun') {
      const magazineZ = bullpup ? .174 : micro ? -.012 : -.17;
      if (kind === 'drum-smg') {
        cylinder(dark, 0, -.15, magazineZ, .105, .133, 'x', magazine); cylinder(accent, -.069, -.15, magazineZ, .078, .009, 'x', magazine);
        reload = [-.074, -.15, magazineZ];
      } else if (kind === 'lmg') {
        b(accent, -.10, -.14, -.15, .20, .21, .19, magazine); b(dark, -.14, -.025, -.13, .14, .04, .14);
        reload = [-.20, -.15, -.15];
      } else {
        const magazineHeight = micro ? .20 : kind === 'battle-rifle' ? .125 : shape === 'sniper' ? .105 : .225;
        const mag = b(dark, 0, -.07 - magazineHeight * .5, magazineZ, .076, magazineHeight, kind === 'auto-shotgun' ? .145 : .105, magazine);
        if (kind === 'assault-rifle') mag.rotation.x = -.14;
        b(accent, 0, -.074 - magazineHeight, magazineZ + (kind === 'assault-rifle' ? .018 : 0), .085, .018, kind === 'auto-shotgun' ? .15 : .115, magazine);
        reload = [-.042, -.074 - magazineHeight * .55, magazineZ + (kind === 'assault-rifle' ? .002 : 0)];
      }
      reloadJoint = magazine.name;
    }
    if (pump) {
      cylinder(dark, 0, -.026, -.46, .024, .40);
      for (const z of [-.46, -.42, -.38, -.34, -.30]) b(dark, 0, -.025, z, .13, .112, .013, mechanism);
      cylinder(accent, -.025, -.10, -.075, .023, .085, 'z', shell);
      reload = [-.055, -.075, -.075];
    } else if (!short) {
      b(dark, art.width * .51, .033, -.085, .006, .053, .107); b(edge, art.width * .54, .033, -.075, .012, .031, .072, mechanism);
      b(steel, art.width * .70, .065, -.035, .04, .023, .025, mechanism);
    }
    if (art.scope) scope(art.scope, -.11, shape === 'sniper' ? .18 : .15, kind === 'heavy-sniper' ? .042 : .032);
    else if (kind === 'burst-rifle') {
      for (const z of [-.18, .01]) b(dark, 0, .145, z, .045, .09, .025);
      b(dark, 0, .189, -.085, .055, .023, .23); sights(-.43, .035, .115, .07, group, .039);
    } else sights(art.fore - art.foreLength * .45, .055, .115, art.width, group, .039, short ? mechanism : group);
    if (kind === 'lmg' || kind === 'heavy-sniper') {
      for (const x of [-.073, .073]) b(dark, x, -.048, art.fore - .13, .025, .03, .27);
      if (kind === 'lmg') { b(dark, .055, .18, -.16, .04, .045, .18); b(steel, .055, .13, -.25, .03, .10, .03); }
    }
    if (bullpup) b(accent, .069, .025, .10, .012, .09, .16);
    if (micro) b(edge, -.078, .095, -.015, .044, .025, .025, mechanism);
  }
  const bones = bakeModel(group, new Set(), articulated ? [mechanism, magazine, shell] : []);
  if (articulated) {
    const body = group.getObjectByName('voxel-body') as THREE.SkinnedMesh;
    (body.material as THREE.MeshStandardMaterial).roughness = .53; (body.material as THREE.MeshStandardMaterial).metalness = .33;
    group.userData.weaponRig = { mechanism: bones[1], magazine: bones[2], shell: bones[3], muzzleZ: muzzle[2] } satisfies WeaponRig;
    bones[3].scale.setScalar(0);
  }
  weaponSockets(group, main, support, muzzle, supportJoint, reload, reloadJoint);
  for (const material of [steel, dark, grip, accent, edge]) if (!usedMaterials.has(material)) material.dispose();
  return group;
}

/** Lazy ownership: NPCs do not pay for the player's arsenal and hidden equipment adds no draw calls. */
export function poseCharacterWeapon(model: THREE.Group, equipped: CharacterWeapon, recoil = 0, reloading = false, action: number | WeaponPose = 0, aimYaw = 0): void {
  let weapons = model.userData.heldWeapons as Map<CharacterWeapon, THREE.Group> | undefined;
  if (equipped === 'unarmed') model.userData.weaponPresentedId = undefined;
  if (!weapons && equipped === 'unarmed') return;
  if (!weapons) { weapons = new Map(); model.userData.heldWeapons = weapons; }
  let held = weapons.get(equipped);
  if (!held && equipped !== 'unarmed') { held = createCharacterWeapon(equipped); weapons.set(equipped, held); model.add(held); }
  for (const [kind, mesh] of weapons) mesh.visible = kind === equipped;
  if (held && equipped !== 'unarmed') {
    const weapon = WEAPONS[equipped];
    const pose = typeof action === 'number'
      ? sampleWeaponPose(equipped, 10, recoil, 1, reloading ? .5 : null, 0) : action;
    if (typeof action === 'number') pose.action = Math.sin(THREE.MathUtils.clamp(action, 0, 1) * Math.PI);
    if (isDetailedWeapon(equipped)) {
      const mechanismRig = held.userData.weaponRig as WeaponRig;
      const kick = pose?.recoil ?? THREE.MathUtils.clamp(recoil, 0, 1);
      const mechanism = pose?.mechanism ?? weaponMechanism(equipped);
      const cycle = pose.cycle, open = pose.open;
      const rack = pose?.chamber ?? 0, magazine = pose?.magazine ?? 0;
      mechanismRig.mechanism.position.set(0, 0, Math.max(cycle, rack) * (mechanism === 'slide' ? .04 : mechanism === 'pump' ? .10 : .05));
      mechanismRig.mechanism.rotation.set(0, 0, 0);
      mechanismRig.magazine.position.set(-magazine * .075, -magazine * .33, magazine * .10);
      mechanismRig.magazine.rotation.set(magazine * -.18, 0, magazine * -.18);
      if (mechanism === 'revolver') {
        mechanismRig.mechanism.position.set(-open * .11, 0, 0);
        mechanismRig.mechanism.rotation.z = cycle * Math.PI / 3;
      } else if (mechanism === 'break') {
        mechanismRig.mechanism.position.set(0, 0, 0);
        mechanismRig.mechanism.rotation.x = -open * .54;
      } else if (mechanism === 'rotary') {
        mechanismRig.mechanism.position.set(0, 0, 0);
        mechanismRig.mechanism.rotation.z = pose?.spin ?? kick * 2;
        mechanismRig.magazine.position.set(magazine * .18, -magazine * .31, magazine * .06);
      } else if (mechanism === 'launcher') {
        mechanismRig.mechanism.position.set(open * .16, 0, open * .13);
        mechanismRig.mechanism.rotation.y = open * 1.10;
        mechanismRig.magazine.position.set(0, -magazine * .13, magazine * .46);
        mechanismRig.magazine.rotation.set(0, 0, 0);
      } else if (weapon.silhouette === 'sniper' && weapon.interval >= .9) {
        mechanismRig.mechanism.rotation.z = -Math.max(cycle, rack) * .48;
        mechanismRig.mechanism.position.z = Math.max(cycle, rack) * .14;
      }
      const shellLoad = pose?.shell ?? 0;
      mechanismRig.shell.scale.setScalar(shellLoad && ['pump', 'break', 'revolver'].includes(mechanism) ? 1 : 0);
      mechanismRig.shell.position.set(-(1 - shellLoad) * .15 - (mechanism === 'revolver' ? open * .11 : 0),
        -(1 - shellLoad) * .13, mechanism === 'break' ? (1 - shellLoad) * .18 : 0);
      mechanismRig.shell.rotation.set(mechanism === 'break' ? mechanismRig.mechanism.rotation.x : 0, 0, -(1 - shellLoad) * .35);
      if (mechanism === 'break') mechanismRig.shell.position.applyQuaternion(mechanismRig.mechanism.quaternion);
    }
    poseCharacterHeldWeapon(model, held, pose, aimYaw);
  }
}

const cube = new THREE.BoxGeometry(1, 1, 1);
const rubber = new THREE.MeshStandardMaterial({ color: 0x111a20, roughness: 0.95 });
const trim = new THREE.MeshStandardMaterial({ color: 0x8caaa6, metalness: 0.65, roughness: 0.36 });
// Vehicle chrome, smoked glass and interiors stay neutral: no teal cast (AGENTS.md).
const vehicleTrim = new THREE.MeshStandardMaterial({ color: 0xa4a8ab, metalness: 0.65, roughness: 0.36 });
const glass = new THREE.MeshStandardMaterial({ color: VEHICLE_GLASS, emissive: 0x111b27, emissiveIntensity: 0.4, metalness: 0.55, roughness: 0.22 });
const cabin = new THREE.MeshStandardMaterial({ color: 0x2b2e31, roughness: 0.9 });
const headlight = new THREE.MeshStandardMaterial({ color: 0xf4efbf, emissive: 0xffe7a2, emissiveIntensity: 2 });
const taillight = new THREE.MeshStandardMaterial({ color: 0xda4c38, emissive: 0xcc3526, emissiveIntensity: 1.25 });
const amber = new THREE.MeshStandardMaterial({ color: 0xf1b341, emissive: 0xff9d2e, emissiveIntensity: 1.4 });
const white = new THREE.MeshStandardMaterial({ color: 0xc6cabc, roughness: 0.5 });
const logBark = new THREE.MeshStandardMaterial({ color: 0x795634, roughness: .94 });
const crateWood = new THREE.MeshStandardMaterial({ color: 0xb49a69, roughness: .94 });
const burlap = new THREE.MeshStandardMaterial({ color: 0xc6aa78, roughness: .92 });
const galvanized = new THREE.MeshStandardMaterial({ color: 0xb6c4bf, roughness: .8 });
// Construction palettes never escape into a returned model. Keep them reusable between spawns.
const paletteMaterials = new Set<THREE.Material>([rubber, trim, vehicleTrim, glass, cabin, headlight, taillight, amber, white, logBark, crateWood, burlap, galvanized]);

/** Per-car street variety lives in vehicle-trim.ts. Catalogue, mission and service vehicles keep their reference look. */
const DOORS: Partial<Record<string, number>> = { hatchback: 2, sedan: 2, wagon: 2, suv: 2, limousine: 2, coupe: 1, fastback: 1, pickup: 1, van: 1 };
const disposedModels = new WeakSet<THREE.Group>();

/** Bake boxes into a handful of material groups. Preserve lamps that animate independently. */
function bakeModel(group: THREE.Group, preserve: Set<string> = new Set(), pivots: THREE.Group[] = []): THREE.Bone[] {
  group.updateMatrixWorld(true);
  const neutral: THREE.BufferGeometry[] = [];
  const others = new Map<THREE.Material, { geometry: THREE.BufferGeometry[]; name: string }>();
  const remove: THREE.Mesh[] = [];
  const sourceMaterials = new Set<THREE.Material>();
  const sourceGeometries = new Set<THREE.BufferGeometry>();
  let flatShading = false;
  const jointIndices = new Map<THREE.Object3D, number>(pivots.map((pivot, index) => [pivot, index + 1]));
  const vehicleSurfaces = pivots.some(pivot => pivot.name.startsWith('wheel-'));
  group.traverse(object => {
    if (!(object instanceof THREE.Mesh) || object.geometry !== cube && object.userData.fleetGeometry !== true) return;
    const source = object.geometry;
    if (source !== cube) sourceGeometries.add(source);
    const material = object.material as THREE.MeshStandardMaterial;
    sourceMaterials.add(material);
    if (preserve.has(object.name)) {
      // Independently animated lamps also own their geometry; despawning a patrol must not
      // dispose the construction cube or any resource used by another live model.
      object.geometry = source.clone();
      if (paletteMaterials.has(material)) object.material = material.clone();
      return;
    }
    const geometry = source.clone(); geometry.applyMatrix4(object.matrixWorld);
    if (vehicleSurfaces) geometry.setAttribute('vehiclePart', new THREE.Uint8BufferAttribute(
      new Uint8Array(geometry.attributes.position.count).fill(object.userData.vehiclePart ?? 0), 1));
    if (material.emissiveIntensity === 0 || material.emissive.getHex() === 0) {
      // Indexed farm blocks share eight corners while preserving every crisp voxel face.
      flatShading ||= object.userData.fleetFlatShading === true;
      const colors = new Float32Array(geometry.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) { colors[i] = material.color.r; colors[i + 1] = material.color.g; colors[i + 2] = material.color.b; }
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3)); neutral.push(geometry);
      if (vehicleSurfaces) {
        geometry.setAttribute('vehicleSurface', new THREE.Uint8BufferAttribute(
          new Uint8Array(geometry.attributes.position.count).fill(object.userData.vehicleSurface ?? VEHICLE_SURFACE.body), 1));
        bakeVehicleFinish(geometry, material);
      }
      if (pivots.length) {
        let parent: THREE.Object3D | null = object.parent;
        while (parent && !jointIndices.has(parent)) parent = parent.parent;
        const joint = parent ? jointIndices.get(parent)! : 0;
        const indices = new Uint16Array(geometry.attributes.position.count * 4);
        const weights = new Float32Array(indices.length);
        for (let i = 0; i < indices.length; i += 4) { indices[i] = joint; weights[i] = 1; }
        geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
        geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
      }
    } else {
      const entry = others.get(material) ?? { geometry: [], name: object.name };
      entry.geometry.push(geometry); others.set(material, entry);
    }
    remove.push(object);
  });
  remove.forEach(mesh => mesh.removeFromParent());
  const bones: THREE.Bone[] = [];
  if (neutral.length) {
    const merged = mergeGeometries(neutral, false)!;
    neutral.forEach(geometry => geometry.dispose());
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.18, flatShading });
    if (vehicleSurfaces) applyVehicleFinish(material);
    let mesh: THREE.Mesh;
    if (pivots.length) {
      const root = new THREE.Bone(); root.name = 'body-root'; bones.push(root);
      const pivotBones = new Map<THREE.Group, THREE.Bone>();
      for (const pivot of pivots) {
        const bone = new THREE.Bone(); bone.name = pivot.name;
        pivotBones.set(pivot, bone); bones.push(bone);
      }
      for (const pivot of pivots) {
        const bone = pivotBones.get(pivot)!;
        let parent: THREE.Object3D | null = pivot.parent;
        while (parent && !pivotBones.has(parent as THREE.Group)) parent = parent.parent;
        const parentBone = parent ? pivotBones.get(parent as THREE.Group)! : root;
        const bind = pivot.matrixWorld.clone();
        if (parent) bind.premultiply(parent.matrixWorld.clone().invert());
        bind.decompose(bone.position, bone.quaternion, bone.scale);
        parentBone.add(bone);
      }
      const skinned = new THREE.SkinnedMesh(merged, material);
      skinned.add(root); skinned.bind(new THREE.Skeleton(bones));
      // Bounds must include the full animated stride/steering envelope, not only bind pose.
      merged.computeBoundingSphere();
      if (merged.boundingSphere) merged.boundingSphere.radius += .8;
      if (merged.boundingSphere) skinned.boundingSphere = merged.boundingSphere.clone();
      mesh = skinned;
    } else mesh = new THREE.Mesh(merged, material);
    mesh.name = 'voxel-body'; mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  }
  for (const [material, entry] of others) {
    const merged = mergeGeometries(entry.geometry, false)!; entry.geometry.forEach(geometry => geometry.dispose());
    const mesh = new THREE.Mesh(merged, material.clone()); mesh.name = entry.name; mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  }
  const retainedMaterials = new Set<THREE.Material>();
  group.traverse(object => {
    if (object instanceof THREE.Mesh) for (const material of Array.isArray(object.material) ? object.material : [object.material]) retainedMaterials.add(material);
  });
  for (const material of sourceMaterials) {
    if (!paletteMaterials.has(material) && !retainedMaterials.has(material)) material.dispose();
  }
  for (const geometry of sourceGeometries) geometry.dispose();
  // The geometry is baked. Remove empty construction pivots rather than expose animation
  // handles which no longer control visible wheels or limbs.
  const removeEmptyGroups = (parent: THREE.Object3D): void => {
    for (const child of [...parent.children]) {
      removeEmptyGroups(child);
      if (child instanceof THREE.Group && child.children.length === 0) parent.remove(child);
    }
  };
  removeEmptyGroups(group);
  return bones;
}

/** Terminal, idempotent cleanup. Returned models own every mesh geometry and material. */
export function disposeModel(group: THREE.Group): void {
  if (disposedModels.has(group)) return;
  disposedModels.add(group);
  group.removeFromParent();
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const skeletons = new Set<THREE.Skeleton>();
  group.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    if (object instanceof THREE.SkinnedMesh) skeletons.add(object.skeleton);
    geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
  skeletons.forEach(skeleton => skeleton.dispose());
  group.clear();
  group.userData = {};
}

function box(parent: THREE.Object3D, material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, name?: string): THREE.Mesh {
  const mesh = new THREE.Mesh(cube, material);
  mesh.position.set(x, y, z); mesh.scale.set(w, h, d);
  mesh.castShadow = true; mesh.receiveShadow = true;
  if (name) mesh.name = name;
  parent.add(mesh);
  return mesh;
}

/** Tag complete construction blocks before merging. Long trim/window strips are cut at
 * door seams so livery, handles and glass leave with their own skin, without more draws. */
function tagVehicleBreakup(group: THREE.Group, parts: readonly VehicleBreakupPart[], width: number, height: number): void {
  const byId = new Map(parts.map(part => [part.id, part]));
  const doors = parts.filter(part => part.kind === 'door');
  const meshes = group.children.filter((child): child is THREE.Mesh => child instanceof THREE.Mesh);
  const atDoor = (x: number, y: number, z: number) => doors.find(part => Math.sign(part.x) === Math.sign(x)
    && Math.abs(z - part.z) <= part.depth / 2 + .005 && y > part.y - part.height / 2 - .08 && y < height + .03);
  for (const mesh of meshes) {
    if (mesh.userData.vehiclePart !== undefined) continue;
    const { x, y, z } = mesh.position, sx = Math.abs(mesh.scale.x), sy = Math.abs(mesh.scale.y), sz = Math.abs(mesh.scale.z);
    if ((mesh.name === 'engine-bay' && byId.has(1) || mesh.name === 'separate-trunk' && byId.has(2))
      && !mesh.rotation.x && !mesh.rotation.y && !mesh.rotation.z) {
      // These authored service-car compartments have explicit names and dimensions.
      // Hollow just their covered volume; do not infer detachable armor or machinery.
      const wall = (px: number, py: number, pz: number, w: number, h: number, d: number,
        material = mesh.material, part = 0) => {
        const piece = mesh.clone(false);
        piece.position.set(px, py, pz); piece.scale.set(w, h, d);
        piece.material = material; piece.name = 'compartment-frame'; piece.userData.vehiclePart = part;
        group.add(piece);
      };
      wall(x, y - sy / 2 + .035, z, sx, .07, sz, cabin);
      for (const side of [-1, 1]) wall(x + side * (sx / 2 - .045), y, z, .09, sy, sz);
      for (const end of [-1, 1]) wall(x, y, z + end * (sz / 2 - .035), sx, sy, .07);
      if (mesh.name === 'engine-bay') {
        wall(x, y - .035, z, sx * .45, Math.min(.30, sy * .70), sz * .64, cabin, 18);
        for (const side of [-1, 1]) wall(x + side * sx * .14, y + sy * .24, z,
          sx * .16, .045, sz * .57, vehicleTrim, 18);
        for (let rib = -2; rib <= 2; rib++) wall(x + rib * sx * .13, y, z - sz / 2 + .055,
          .025, sy * .60, .03, vehicleTrim, byId.has(19) ? 19 : 0);
      }
      mesh.removeFromParent();
      continue;
    }
    const named = mesh.name === 'bonnet' ? 1 : mesh.name === 'front-bumper' ? 3 : mesh.name === 'rear-bumper' ? 4
      : mesh.name === 'service-cab-roof' ? 11 : mesh.name.includes('mirror') ? x < 0 ? 9 : 10 : 0;
    if (named && byId.has(named)) { mesh.userData.vehiclePart = named; continue; }
    const wing = byId.get(x < 0 ? 21 : 22);
    if (wing && mesh.name === 'wheel-arch' && z < 0) { mesh.userData.vehiclePart = wing.id; continue; }
    const mirror = byId.get(x < 0 ? 9 : 10);
    if (mirror && Math.abs(x) > width * .43 && Math.abs(z - mirror.z) < .16 && Math.abs(y - mirror.y) < .12
      && sx < .22 && sy < .23 && sz < .28) { mesh.userData.vehiclePart = mirror.id; continue; }
    const frontBumper = byId.get(3), rearBumper = byId.get(4);
    const bumper = z < 0 ? frontBumper : rearBumper;
    if (bumper && Math.abs(z - bumper.z) < .09 && Math.abs(y - bumper.y) < .11 && sy < .24
      && sz < .24) { mesh.userData.vehiclePart = bumper.id; continue; }
    const roof = byId.get(11);
    if (roof && y >= roof.y - .02 && Math.abs(z - roof.z) < roof.depth * .68
      && !mesh.name.startsWith('headlight')) { mesh.userData.vehiclePart = 11; continue; }
    const hatch = byId.get(2);
    if (hatch && hatch.depth < hatch.height && Math.abs(z - hatch.z) < .09 && Math.abs(x) < hatch.width * .51
      && sz < .15 && sx > .20) { mesh.userData.vehiclePart = 2; continue; }
    const cover = [byId.get(1), hatch].find(part => part && part.height < part.depth * .4
      && Math.abs(z - part.z) < part.depth / 2 + .04 && Math.abs(x) < part.width * .40
      && y >= part.y - .035 && y < part.y + .16 && sy < .20);
    if (cover) { mesh.userData.vehiclePart = cover.id; continue; }
    // Thin side trim and glazing only. Large structural boxes, wheel pivots and
    // special-fleet equipment are never classified by a centroid overlap.
    if (Math.abs(x) < width * .35 || sx > width * .18 || sz < .03 || sy > height * .8
      || sz < .13 && sy > .30 || mesh.name.includes('pillar') || mesh.name.includes('frame')
      || mesh.rotation.x || mesh.rotation.y || mesh.rotation.z) continue;
    const candidates = doors.filter(part => Math.sign(part.x) === Math.sign(x)
      && y > part.y - part.height / 2 - .08 && y < height + .03);
    if (!candidates.length) continue;
    const low = z - sz / 2, high = z + sz / 2;
    const cuts = [low, high, ...candidates.flatMap(part => [part.z - part.depth / 2, part.z + part.depth / 2])
      .filter(cut => cut > low + .005 && cut < high - .005)].sort((a, b) => a - b);
    if (cuts.length === 2) { mesh.userData.vehiclePart = atDoor(x, y, z)?.id ?? 0; continue; }
    for (let i = 0; i < cuts.length - 1; i++) {
      if (cuts[i + 1] - cuts[i] < .005) continue;
      const segment = mesh.clone(false);
      segment.position.z = (cuts[i] + cuts[i + 1]) / 2;
      segment.scale.z = cuts[i + 1] - cuts[i];
      segment.userData.vehiclePart = atDoor(x, y, segment.position.z)?.id ?? 0;
      group.add(segment);
    }
    mesh.removeFromParent();
  }
}

/** Sheet skins need internal edges to crease; lamps and glass keep their authored
 * 24-vertex strips. The extra vertices still join the one fleet body batch. */
function subdivideVehicleSkins(group: THREE.Group, parts: readonly VehicleBreakupPart[]): void {
  const byId = new Map(parts.map(part => [part.id, part]));
  for (const object of group.children) {
    if (!(object instanceof THREE.Mesh) || object.geometry !== cube) continue;
    const part = byId.get(object.userData.vehiclePart ?? 0);
    if (!part || !['panel', 'door', 'fender'].includes(part.kind)) continue;
    const material = object.material as THREE.MeshStandardMaterial;
    if (material.emissiveIntensity !== 0 && material.emissive.getHex() !== 0) continue;
    const sx = Math.abs(object.scale.x), sy = Math.abs(object.scale.y), sz = Math.abs(object.scale.z);
    const sideSkin = (part.kind === 'door' || part.kind === 'fender') && sx < .20 && sy > .20 && sz > .24;
    const lid = part.kind === 'panel' && sy < .20 && sx > .45 && sz > .35;
    if (!sideSkin && !lid) continue;
    const segments = (span: number) => Math.min(7, Math.max(1, Math.ceil(span / .28)));
    object.geometry = new THREE.BoxGeometry(1, 1, 1, lid ? segments(sx) : 1, sideSkin ? segments(sy) : 1, segments(sz));
    object.userData.fleetGeometry = true;
  }
}

/** Original, texture-free fleet; physical dimensions come directly from the catalogue.
 * A `variation` seed gives a civilian car its own finish, trim and accessories.
 * An explicit respray uses the exact palette color while retaining those seeded details. */
export function createVehicleMesh(kind: VehicleMeshKind, color?: number, modelId?: string,bedLoad?:CountyBedLoad, operator?: 'mara' | 'kian', variation?: number, exactPaint = false,
  graffiti?: GraffitiAtlas): THREE.Group {
  const definition = resolveVehicleModel({ kind, modelId });
  if (definition.visual.body === 'helicopter') return createHelicopterMesh(definition, color);
  if (definition.visual.body === 'watercraft') return createWatercraftMesh(definition, color);
  const { spec, visual } = definition;
  const w = spec.width, l = spec.length, h = visual.height;
  const style = visual.body, variant = visual.variant;
  const breakup = vehicleBreakupParts({ kind, modelId: definition.id });
  const breakupPart = (id: number) => breakup.find(part => part.id === id);
  const trim = vehicleTrim;
  const g = new THREE.Group(); g.name = `vehicle-${definition.id}`;
  const street = variation !== undefined && visual.livery === 'none' && !operator;
  // The shared trim roll, so the Evening Register describes exactly the car the street draws.
  const streetLook = street && variation !== undefined ? streetTrim(variation, definition, !!bedLoad) : undefined;
  const roll = streetLook?.roll ?? streetRoller(0);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(roll() * items.length)];
  const solid = (hex: number) => new THREE.MeshStandardMaterial({ color: hex, roughness: .6 });
  const finish = streetLook?.finish ?? STREET_FINISHES[0];
  const paint = new THREE.MeshStandardMaterial({ color: color ?? spec.color, metalness: .32, roughness: .4 });
  paint.userData.vehiclePaint = true;
  // Two cars from one palette entry still differ slightly, as real paint and fading do.
  // A respray keeps the seeded draws, so every later trim and accessory choice stays identical.
  if (streetLook && !exactPaint) paint.color.offsetHSL(0, streetLook.saturation, streetLook.lightness);
  const darker = paint.clone(); darker.color.multiplyScalar(.68); darker.roughness = .55;
  darker.userData.vehiclePaint = false;
  const accent = new THREE.MeshStandardMaterial({ color: visual.accent, metalness: .2, roughness: .6 });
  const rimStyle = streetLook?.rimStyle ?? 'steel';
  const rim = rimStyle === 'chrome' ? solid(0xd4d7d9) : rimStyle === 'black' ? solid(0x26282b) : rimStyle === 'body' ? paint : trim;
  const roofPaint = streetLook && streetLook.roofTone !== null ? solid(streetLook.roofTone) : paint;
  const glassTint = streetLook?.glassTint ?? VEHICLE_GLASS;
  const extras = streetLook?.extras ?? new Set<StreetExtra>();
  const brakeLamp = taillight.clone();
  const wheelPivots: THREE.Group[] = [];
  const wheelRadii: number[] = [];
  let riderPivot: THREE.Group | undefined;
  let carriagePivot: THREE.Group | undefined;
  let refusePackerPivot: THREE.Group | undefined;
  const refusePistonPivots: THREE.Group[] = [];
  let bikeHeadlightMount: THREE.Mesh | undefined;
  let bikeBrakeMount: THREE.Mesh | undefined;
  const twoWheels = style === 'motorcycle' || style === 'scooter';
  const tracked = style === 'tank';
  const industrial = ['tank', 'tractor', 'combine', 'forklift', 'loader'].includes(style);
  const heavy = ['box-truck', 'flatbed', 'tanker', 'bus', 'tow-truck', 'garbage-truck', 'fire-engine', 'ambulance', 'armored', 'apc', 'loader'].includes(style);
  const radius = style === 'monster' ? .74 : style === 'tractor' ? .58 : style === 'forklift' ? .28 : twoWheels ? .33 : heavy ? .44 : .34;
  const deck = twoWheels ? .68 : style === 'monster' ? 1.46 : style === 'tractor' ? 1.02 : heavy ? 1.04 : .86;
  let roofY = h, roofZ = 0;
  // Recorded by cab() and cargoBox() for later detail. The casts keep control flow from narrowing them to undefined.
  let cabInfo = undefined as { z: number; length: number; width: number; top: number; center: number; height: number } | undefined;
  let cargoInfo = undefined as { z: number; length: number; top: number } | undefined;
  const part = (material: THREE.Material, x: number, y: number, z: number, width: number, height: number, depth: number, name?: string): THREE.Mesh => {
    if (material !== glass) return box(g, material, x, y, z, width, height, depth, name);
    // Short, flush panes share one material batch but can fracture independently after a collision.
    const alongX = width > depth, span = alongX ? width : depth;
    const strips = Math.min(4, Math.max(1, Math.ceil(span / .52)));
    let pane!: THREE.Mesh;
    for (let i = 0; i < strips; i++) pane = box(g, material,
      x + (alongX ? (i - (strips - 1) / 2) * span / strips : 0), y,
      z + (alongX ? 0 : (i - (strips - 1) / 2) * span / strips),
      alongX ? width / strips : width, height, alongX ? depth : depth / strips, 'vehicle-glass');
    return pane;
  };
  const cab = (z: number, length: number, top = h, width = w * .83, open = false, windows = 2) => {
    const height = Math.max(.32, top - deck), center = deck + height / 2;
    if (operator === 'mara') {
      part(cabin, 0, deck, z, width, .16, length);
      part(darker, 0, center, z + length * .47, width, height, .11);
      part(paint, 0, top, z, width + .07, .12, length);
      for (const side of [-1, 1]) {
        part(paint, side * width * .47, deck + .12, z, .12, .35, length);
        part(paint, side * width * .46, center, z - length * .45, .09, height, .1);
      }
      part(cabin, 0, deck + .23, z - length * .33, width * .9, .18, .25);
      roofY = top + .07; roofZ = z;
      return;
    }
    // A passenger compartment has a floor, seats and pillars. Broken glass and lost
    // doors expose those details instead of revealing another solid dark cuboid.
    part(cabin, 0, deck, z, width, .12, length);
    if (!open) {
      part(cabin, 0, deck + .18, z - length * .36, width * .90, .18, .24);
      for (const side of [-1, 1]) {
        part(cabin, side * width * .23, deck + .16, z + length * .05, width * .32, .18, length * .24);
        part(cabin, side * width * .23, deck + .32, z + length * .17, width * .32, .38, .11);
        for (const end of [-1, 1]) part(paint, side * width * .48, center,
          z + end * length * .47, .075, height, .085);
      }
      part(darker, 0, deck + .08, z + length * .47, width * .94, .22, .08);
      for (const end of [-1, 1]) part(trim, 0, top - .08, z + end * length * .45, width * .92, .045, .065);
    }
    part(glass, 0, center + .035, z - length / 2 - .018, width * .91, height * .68, .04);
    if (!open) {
      part(glass, 0, center + .035, z + length / 2 + .018, width * .91, height * .6, .04);
      part(roofPaint, 0, top, z, width + .045, .12, length * .94).userData.vehiclePart = breakupPart(11) ? 11 : 0;
      for (const side of [-1, 1]) {
        part(glass, side * (width / 2 + .012), center + .035, z, .035, height * .65, length * .86);
        for (let pillar = 1; pillar < windows; pillar++) part(paint, side * (width / 2 + .036), center + .035,
          z - length / 2 + length * pillar / windows, .045, height * .84, .085);
      }
      roofY = top + .07; roofZ = z;
      cabInfo ??= { z, length, width, top, center, height };
      // Wiper arms rest on the windscreen base.
      if (!industrial) for (const side of [-1, 1]) part(rubber, side * width * .2, center + .035 - height * .3, z - length / 2 - .055, width * .34, .025, .03);
    } else {
      const crossbar = part(paint, 0, top, z - length / 2, width, .075, .085);
      for (const side of [-1, 1]) {
        part(paint, side * width / 2, center, z - length / 2, .08, height, .08);
        part(accent, side * width * .25, deck + .18, z + length * .2, width * .35, .34, length * .3);
      }
      roofY = top + crossbar.scale.y / 2; roofZ = crossbar.position.z;
    }
  };
  const cargoBox = (z: number, length: number, top = h, material: THREE.Material = paint) => {
    const height = Math.max(.5, top - deck);
    cargoInfo ??= { z, length, top };
    part(material, 0, deck + height / 2, z, w * .95, height, length);
    part(darker, 0, top + .04, z, w * .97, .1, length + .04);
    for (const side of [-1, 1]) part(accent, side * w * .479, deck + height * .45, z, .035, .13, length * .93);
    const back = z + length / 2 + .025;
    part(trim, 0, deck + height / 2, back, .05, height * .9, .035);
    for (const side of [-1, 1]) part(trim, side * w * .24, deck + height * .4, back, .05, height * .65, .045);
  };
  const ladder = (y: number, z: number, length: number, width = w * .48) => {
    z = THREE.MathUtils.clamp(z, -l * .47 + length / 2, l * .47 - length / 2);
    for (const side of [-1, 1]) part(trim, side * width / 2, y, z, .09, .12, length);
    const rungs = Math.max(3, Math.ceil(length / .38));
    for (let i = 0; i <= rungs; i++) part(trim, 0, y, z - length / 2 + length * i / rungs, width, .085, .065);
  };
  const medicalCross = (y: number, z: number, size: number) => {
    for (const side of [-1, 1]) {
      part(accent, side * (w * .48 + .012), y, z, .04, size, size * .3);
      part(accent, side * (w * .48 + .016), y, z, .04, size * .3, size);
    }
  };
  const wheel = (x: number, z: number, r: number, front: boolean, track = false) => {
    const pivot = new THREE.Group(); pivot.name = track ? 'wheel-track' : front ? 'wheel-front' : 'wheel-rear';
    const width = twoWheels ? .2 : style === 'monster' ? .52 : track ? .21 : .28;
    // A square spinning tire sweeps sqrt(2) times its declared radius through the
    // road. Five stepped bands keep every tread corner inside the rolling circle.
    // The steering pivot also reserves the full front-wheel yaw envelope.
    const steerEnvelope = (width / 2 + .0425) * Math.cos(.48) + r * Math.sin(.48);
    const wheelX = front && !twoWheels ? Math.sign(x) * Math.min(Math.abs(x), w / 2 + .08 - steerEnvelope) : x;
    pivot.position.set(wheelX, r + .035, z);
    for (let band = -2; band <= 2; band++) {
      const bandZ = band * r * .36;
      const outerZ = Math.abs(bandZ) + r * .18;
      const halfHeight = Math.sqrt(r * r - outerZ * outerZ);
      box(pivot, rubber, 0, 0, bandZ, width, halfHeight * 2, r * .36);
    }
    for (const side of (twoWheels ? [-1, 1] : [Math.sign(x) || 1])) {
      // A circular steel wheel remains plausible when the surrounding tire is torn away.
      const rimRadius = r * .56;
      for (let band = -1; band <= 1; band++) {
        const bandZ = band * rimRadius * .60, edge = Math.abs(bandZ) + rimRadius * .30;
        box(pivot, rim, side * (width / 2 + .012), 0, bandZ, .025,
          Math.sqrt(rimRadius * rimRadius - edge * edge) * 2, rimRadius * .60);
      }
      box(pivot, darker, side * (width / 2 + .03), 0, 0, .025, r * .37, r * .37);
    }
    g.add(pivot); wheelPivots.push(pivot); wheelRadii.push(r);
  };
  const farm = buildFarmVehicle({ group: g, modelId: definition.id, width: w, length: l, height: h,
    materials: { paint, darker, accent, trim, rubber, cabin, glass, headlight, brakeLamp, amber }, box });
  const police = buildPoliceVehicle({ group: g, definition,
    materials: { paint, darker, accent, trim, rubber, cabin, glass, headlight, brakeLamp, amber }, box });
  if (farm) {
    wheelPivots.push(...farm.wheelPivots); wheelRadii.push(...farm.wheelRadii);
    riderPivot = farm.riderPivot; roofY = farm.roofY; roofZ = farm.roofZ;
  } else if (police) {
    wheelPivots.push(...police.wheelPivots); wheelRadii.push(...police.wheelRadii);
    roofY = police.roofY; roofZ = police.roofZ;
  } else if (twoWheels) {
    // Exposed engine, saddle, fork and handlebars give bikes a narrow silhouette.
    part(trim, 0, .57, 0, w * .22, .18, l * .57);
    part(paint, 0, .84, -l * .08, w * .55, .35, l * .31).userData.vehiclePart = 1;
    bikeBrakeMount = part(cabin, 0, .95, l * .17, w * .58, .15, l * .29);
    part(darker, 0, .48, l * .06, w * .48, .35, l * .25);
    for (const side of [-1, 1]) {
      part(trim, side * .12, .68, -l * .32, .065, .72, .08);
      part(trim, side * w * .36, .39, l * .18, .09, .1, l * .4);
    }
    part(trim, 0, 1.15, -l * .27, w * .93, .07, .08);
    for (const side of [-1, 1]) {
      part(trim, side * w * .4, 1.24, -l * .27, .03, .14, .03).userData.vehiclePart = side < 0 ? 9 : 10;
      part(darker, side * w * .4, 1.33, -l * .27, .1, .05, .07).userData.vehiclePart = side < 0 ? 9 : 10;
    }
    bikeHeadlightMount = part(accent, 0, 1.03, -l * .3, w * .45, .27, .16);
    if (style === 'scooter') {
      part(paint, 0, .74, -l * .24, w * .68, .62, l * .16);
      part(paint, 0, .48, l * .03, w * .7, .13, l * .58);
      bikeBrakeMount = part(paint, 0, .73, l * .27, w * .76, .45, l * .29);
    } else if (variant % 3 === 0) {
      bikeHeadlightMount = part(paint, 0, .93, -l * .26, w * .73, .55, l * .29);
      part(glass, 0, h, -l * .22, w * .51, .28, .055);
    } else if (variant % 3 === 1) {
      for (const side of [-1, 1]) part(accent, side * w * .35, .83, l * .28, w * .25, .36, l * .26);
    }
    wheel(0, -l * .35, radius, true); wheel(0, l * .35, radius, false);
    // One rigid rider bone shares the opaque body batch, and vanishes on empty bikes.
    riderPivot = new THREE.Group(); riderPivot.name = 'rider';
    box(riderPivot, cabin, 0, 1.28, l * .08, w * .48, .55, .34);
    box(riderPivot, accent, 0, 1.72, l * .015, w * .43, .35, .34);
    box(riderPivot, rubber, 0, 1.7, l * .015 - .18, w * .39, .13, .035);
    for (const side of [-1, 1]) {
      box(riderPivot, cabin, side * w * .34, .79, l * .1, .16, .45, .28);
      box(riderPivot, cabin, side * w * .3, 1.27, -l * .13, .14, .14, l * .25);
      box(riderPivot, rubber, side * w * .34, .57, .05, .19, .12, .33);
    }
    g.add(riderPivot);
    roofY = h; roofZ = l * .22;
  } else {
    const bodyWidth = style === 'tank' ? w * .76 : style === 'tractor' ? w * .62
      : style === 'forklift' ? w * .8 : style === 'loader' || style === 'buggy' ? w * .72 : w * .94;
    // Equipment has an actual short chassis, leaving forks, bucket and track ends exposed.
    const chassisLength = l * (style === 'forklift' ? .64 : style === 'loader' ? .58 : style === 'tractor' ? .74 : industrial ? .84 : .94);
    const chassisZ = l * (style === 'forklift' ? .12 : style === 'loader' ? .17 : style === 'tractor' ? .02 : 0);
    const doorParts = breakup.filter(piece => piece.kind === 'door');
    if (!industrial && doorParts.length) {
      // Rails remain after skins and engine leave, with daylight around the exhaust.
      for (const side of [-1, 1]) part(cabin, side * bodyWidth * .32, radius * .72, chassisZ,
        .13, .18, chassisLength, 'chassis-frame');
      for (const end of [-.34, 0, .32]) part(trim, 0, radius * .74, chassisZ + chassisLength * end,
        bodyWidth * .73, .09, .12, 'chassis-frame');
    } else part(rubber, 0, radius * .72, chassisZ, bodyWidth * .9, .25, chassisLength);
    if (!industrial && doorParts.length) {
      // Keep the load-bearing sill and crossmembers; separate thin skins can leave real
      // openings. Their silhouette is the same full-width shell when every part is intact.
      part(darker, 0, deck - .40, chassisZ, bodyWidth * .94, .13, chassisLength, 'floor-pan');
      for (const side of [-1, 1]) {
        const doors = doorParts.filter(piece => Math.sign(piece.x) === side);
        const cuts = [-chassisLength / 2 + chassisZ, chassisLength / 2 + chassisZ,
          ...doors.flatMap(piece => [piece.z - piece.depth / 2, piece.z + piece.depth / 2])]
          .filter(cut => cut >= -chassisLength / 2 + chassisZ && cut <= chassisLength / 2 + chassisZ)
          .sort((a, b) => a - b);
        for (let i = 0; i < cuts.length - 1; i++) {
          const depth = cuts[i + 1] - cuts[i]; if (depth < .005) continue;
          const z = (cuts[i] + cuts[i + 1]) / 2;
          const door = doors.find(piece => Math.abs(piece.z - z) <= piece.depth / 2 + .001);
          const wing = breakupPart(side < 0 ? 21 : 22);
          const isWing = !door && wing && Math.abs(z - wing.z) <= wing.depth / 2 + .001;
          if (isWing && wing) {
            // The fixed inner liner stays behind when all five pieces of a wing leave.
            const steps = 5, wheelZ = -l * .32, opening = radius + .075, top = deck + .01;
            for (let step = 0; step < steps; step++) {
              const sliceZ = cuts[i] + depth * (step + .5) / steps;
              const distance = Math.abs(sliceZ - wheelZ);
              const arch = distance < opening ? radius + .035 + Math.sqrt(opening * opening - distance * distance) : 0;
              const bottom = Math.min(top - .045, Math.max(deck - .47, arch));
              const skin = part(paint, side * (bodyWidth / 2 - .055), (top + bottom) / 2, sliceZ,
                .11, top - bottom, depth / steps);
              skin.userData.vehiclePart = wing.id;
              part(cabin, side * (bodyWidth / 2 - .12), bottom - .02, sliceZ,
                .045, .045, depth / steps, 'wheel-well-frame').userData.vehiclePart = 0;
            }
          } else {
            const skin = part(paint, side * (bodyWidth / 2 - .055), deck - .23, z, .11, .48, depth);
            skin.userData.vehiclePart = door?.id ?? 0;
          }
          if (door) {
            part(cabin, side * (bodyWidth / 2 - .12), deck - .20, z, .025, .36, depth * .94).userData.vehiclePart = door.id;
            for (const level of [-.12, .12]) part(trim, side * (bodyWidth / 2 - .14), deck - .21 + level,
              door.z - door.depth / 2 - .015, .035, .045, .065);
          }
        }
        part(darker, side * bodyWidth * .43, deck - .40, chassisZ, .10, .10, chassisLength);
      }
      for (const end of [-1, 1]) {
        const endZ = chassisZ + end * (chassisLength / 2 - .05), cooler = end < 0 ? breakupPart(19) : undefined;
        if (cooler) {
          const cheekWidth = (bodyWidth - cooler.width) / 2;
          for (const side of [-1, 1]) part(paint, side * (cooler.width + cheekWidth) / 2, deck - .23,
            endZ, cheekWidth, .48, .10).userData.vehiclePart = 0;
          part(trim, 0, deck - .44, endZ, bodyWidth * .91, .055, .10, 'radiator-support').userData.vehiclePart = 0;
        } else part(paint, 0, deck - .23, endZ, bodyWidth, .48, .10);
      }
      const hood = breakupPart(1), engine = breakupPart(18), rear = breakupPart(2);
      if (hood) {
        for (const side of [-1, 1]) part(paint, side * bodyWidth * .45, deck - .015, hood.z,
          bodyWidth * .10, .07, hood.depth).userData.vehiclePart = breakupPart(side < 0 ? 21 : 22)?.id ?? 0;
        part(darker, 0, deck - .03, hood.z + hood.depth / 2, bodyWidth * .9, .18, .10);
      }
      if (engine) {
        part(cabin, 0, engine.y, engine.z, engine.width, engine.height, engine.depth).userData.vehiclePart = engine.id;
        for (const side of [-1, 1]) {
          part(trim, side * engine.width * .29, engine.y + engine.height / 2, engine.z,
            engine.width * .30, .055, engine.depth * .88).userData.vehiclePart = engine.id;
          for (let runner = -1; runner <= 1; runner++) part(trim, side * engine.width * .33,
            engine.y - .025, engine.z + runner * engine.depth * .24,
            engine.width * .24, .055, .07).userData.vehiclePart = engine.id;
          part(rubber, side * bodyWidth * .27, deck - .14, engine.z, .055, .06, engine.depth * .8);
        }
        part(trim, 0, engine.y + .09, engine.z, engine.width * .18, .055, engine.depth * .65).userData.vehiclePart = engine.id;
        part(cabin, 0, engine.y - .13, engine.z, engine.width * .62, .10, engine.depth * .72).userData.vehiclePart = engine.id;
        part(cabin, -bodyWidth * .29, deck - .18, engine.z + engine.depth * .29, .22, .17, .22);
      }
      if (rear && rear.height < rear.depth * .4) {
        part(paint, rear.x, rear.y, rear.z, rear.width, rear.height, rear.depth).userData.vehiclePart = rear.id;
        part(cabin, 0, deck - .28, rear.z, rear.width * .82, .08, rear.depth * .86);
      }
    } else part(paint, 0, deck - .23, chassisZ, bodyWidth, .48, chassisLength, 'body');
    if (!industrial) {
      const hood = breakupPart(1);
      if (hood) part(darker, hood.x, hood.y, hood.z, hood.width, hood.height, hood.depth).userData.vehiclePart = hood.id;
      else part(darker, 0, deck + .02, -l * .32, bodyWidth * .91, .1, l * (.22 + variant % 3 * .025));
      for (const side of [-1, 1]) {
        part(trim, side * bodyWidth / 2, deck - .17, 0, .035, .055, l * .83);
        part(accent, side * bodyWidth / 2, deck - .08, l * .12, .045, .1, l * (.16 + variant % 4 * .04));
      }
      part(trim, 0, radius * 1.25, -l / 2 + .035, w * .91, .15, .13);
      part(trim, 0, radius * 1.25, l / 2 - .035, w * .91, .15, .13);
      part(rubber, 0, deck - .16, -l / 2 + .04, w * .42, .2, .055);
      for (let rib = 0; rib < 3 + variant % 4; rib++) part(trim, (rib - (2 + variant % 4) / 2) * w * .07,
        deck - .16, -l / 2 + .005, .035, .16, .04);
    }
    switch (style) {
      case 'hatchback': cab(l * .07, l * (.56 + variant % 3 * .025)); break;
      case 'sedan': cab(l * .025, l * (.46 + variant % 3 * .025)); break;
      case 'wagon': cab(l * .095, l * .68, h, w * .85, false, 3); break;
      case 'coupe': cab(l * .04, l * (.39 + variant % 3 * .025), h, w * .8); break;
      case 'fastback':
        cab(-l * .055, l * .43, h, w * .82);
        for (let step = 0; step < 4; step++) part(step < 3 ? glass : paint, 0, h - .13 - step * .115,
          l * (.19 + step * .055), w * (.8 - step * .025), .16, l * .065);
        break;
      case 'convertible':
        // A real open passenger well remains visible from the overhead camera.
        part(cabin, 0, deck, l * .03, w * .8, .12, l * .48);
        part(glass, 0, (deck + h) / 2, -l * .21, w * .76, h - deck, .05);
        for (const side of [-1, 1]) {
          part(paint, side * w * .4, (deck + h) / 2, -l * .21, .08, h - deck, .08);
          part(accent, side * w * .2, deck + .17, l * .08, w * .31, .33, l * .16);
        }
        part(trim, 0, h, -l * .21, w * .83, .07, .09);
        part(darker, 0, deck + .09, l * .31, w * .81, .15, l * .15);
        roofY = h; roofZ = -l * .21;
        break;
      case 'limousine': cab(l * .015, l * .71, h, w * .84, false, 4); break;
      case 'suv':
        cab(l * .08, l * .67, h, w * .88, false, 3);
        for (const side of [-1, 1]) part(rubber, side * w * .47, radius + .15, 0, .085, .12, l * .67);
        break;
      case 'pickup': case 'monster': {
        cab(-l * .17, l * (variant % 2 ? .4 : .32), h, w * .84);
        part(cabin, 0, deck + .04, l * .25, w * .8, .1, l * .37);
        for (const side of [-1, 1]) part(paint, side * w * .435, deck + .22, l * .25, w * .09, .42, l * .39);
        part(paint, 0, deck + .22, l * .44, w * .9, .42, .13);
        if (style === 'monster') {
          for (const side of [-1, 1]) part(accent, side * w * .29, .9, 0, .1, 1.08, l * .46);
          part(trim, 0, 1.1, 0, w * .84, .12, .15);
        }
        break;
      }
      case 'van':
        cab(-l * .29, l * .27, h, w * .88);
        cargoBox(l * .12, l * .65);
        if (variant % 3 === 1) for (const side of [-1, 1]) part(glass, side * w * .478, h * .73, l * .1, .04, h * .22, l * .47);
        roofY = h + .09; roofZ = l * .1;
        break;
      case 'bus': case 'minibus': {
        const base = Math.max(deck, h * .45);
        part(paint, 0, (base + h) / 2, 0, w * .93, h - base, l * .93);
        part(glass, 0, h * .74, -l * .473, w * .82, h * .29, .055);
        part(glass, 0, h * .73, l * .473, w * .8, h * .26, .055);
        const windows = style === 'bus' ? 7 : 4;
        for (const side of [-1, 1]) for (let i = 0; i < windows; i++) {
          const z = -l * .39 + i * l * .78 / (windows - 1);
          part(glass, side * w * .47, h * .74, z, .045, h * .27, l * .68 / windows);
        }
        part(accent, 0, h * .93, -l * .475, w * .62, h * .1, .05);
        for (const side of [-1, 1]) {
          part(trim, side * (w * .465 + .03), h * .66, -l * .455, .06, .05, .05);
          part(darker, side * (w * .465 + .08), h * .6, -l * .455, .07, .32, .1);
        }
        const school = definition.id === 'bellwether-school-bus';
        part(school ? white : darker, 0, h + .04, 0, w * .92, .1, l * .91);
        if (school) {
          for (const side of [-1, 1]) {
            part(rubber, side * w * .48, h * .57, 0, .055, .09, l * .88);
            part(rubber, side * w * .48, h * .39, 0, .055, .10, l * .88);
            for (const end of [-1, 1]) {
              part(taillight, side * w * .38, h * .93, end * l * .478, .16, .14, .09);
              part(amber, side * w * .27, h * .93, end * l * .478, .16, .14, .09);
            }
          }
        }
        for (let vent = -1; vent <= 1; vent++) part(accent, 0, h + .12, vent * l * .23, w * .48, .12, l * .1);
        roofY = h + .2;
        break;
      }
      case 'box-truck': case 'ambulance':
        cab(-l * .31, l * .28, h * .76, w * .85);
        cargoBox(l * .14, l * .62);
        if (style === 'ambulance') medicalCross(h * .66, l * .12, .7);
        roofY = h + .1; roofZ = l * .16;
        break;
      case 'flatbed': case 'tow-truck':
        cab(-l * .3, l * .3, h, w * .87);
        part(darker, 0, deck + .08, l * .14, w * .97, .15, l * .62);
        for (let rib = -3; rib <= 3; rib++) part(trim, 0, deck + .17, l * .14 + rib * l * .082, w * .92, .035, .045);
        if (style === 'tow-truck') {
          for (const side of [-1, 1]) part(accent, side * w * .22, deck + .51, l * .14, .17, 1.1, .22);
          part(accent, 0, deck + 1.01, l * .28, .25, .19, l * .37);
          part(trim, 0, deck + .65, l * .44, .07, .75, .07);
          part(rubber, 0, deck + .23, l * .44, w * .55, .11, .12);
        } else if (variant % 3 === 0) {
          for (const side of [-1, 1]) part(accent, side * w * .44, deck + .35, l * .14, .07, .48, l * .6);
        }
        break;
      case 'tanker':
        cab(-l * .32, l * .28, h * .88, w * .85);
        // Stepped octagonal voxel tank, bounded by the driving footprint.
        part(accent, 0, h * .64, l * .14, w * .87, h * .39, l * .61);
        part(accent, 0, h * .88, l * .14, w * .67, h * .13, l * .58);
        part(darker, 0, h * .41, l * .14, w * .68, h * .13, l * .58);
        for (const z of [-.05, .3]) part(trim, 0, h * .68, l * z, w * .9, h * .43, .07);
        part(darker, 0, h, l * .05, w * .26, .13, .34);
        ladder(h * .98, l * .22, l * .31, w * .25);
        if (visual.livery === 'police') {
          // Cosmetic water-monitor equipment; it has no firing or crowd-control simulation.
          part(darker, 0, h + .12, -l * .02, w * .29, .22, l * .12);
          part(paint, 0, h + .34, -l * .02, .24, .34, .24);
          part(accent, 0, h + .48, -l * .14, .15, .16, l * .28);
          part(rubber, 0, h + .48, -l * .285, .22, .22, .15);
        }
        break;
      case 'garbage-truck': {
        cab(-l * .33, l * .27, h * .8, w * .87);
        cargoBox(l * .08, l * .5, h, accent);
        // An actual recess leaves room for the bag and moving packer. A solid
        // black rear face would hide both as soon as they crossed the lip.
        const inside = l * REFUSE_HOPPER.inside, rear = l * REFUSE_HOPPER.rear;
        const floor = h * REFUSE_HOPPER.floor, ceiling = h * REFUSE_HOPPER.ceiling;
        const middle = (inside + rear) / 2, depth = rear - inside;
        for (const side of [-1, 1]) part(darker, side * w * .39, (floor + ceiling) / 2,
          middle, w * .12, ceiling - floor, depth);
        part(darker, 0, floor, middle, w * .78, .12, depth);
        part(darker, 0, ceiling + .16, middle, w * .90, .32, depth);
        part(rubber, 0, (floor + ceiling) / 2, inside - .01, w * .66, ceiling - floor, .045);
        part(trim, 0, floor + .04, rear - .03, w * .78, .16, .12);
        part(trim, 0, deck * .72, l * .46, w * .94, .15, l * .09);
        for (const side of [-1, 1]) part(trim, side * w * .38, h * .66, l * .31, .08, h * .5, .1);
        refusePackerPivot = new THREE.Group(); refusePackerPivot.name = 'refuse-packer';
        refusePackerPivot.position.set(0, h * REFUSE_HOPPER.bladeY, l * REFUSE_HOPPER.bladeZ);
        box(refusePackerPivot, trim, 0, 0, 0, w * .64, REFUSE_HOPPER.bladeHeight, REFUSE_HOPPER.bladeDepth);
        g.add(refusePackerPivot);
        const startY = h * .75, startZ = l * .36, endY = h * REFUSE_HOPPER.bladeY + .04, endZ = l * REFUSE_HOPPER.bladeZ + .05;
        for (const side of [-1, 1]) {
          const piston = new THREE.Group(); piston.name = `refuse-piston-${side}`;
          piston.position.set(side * w * .31, (startY + endY) / 2, (startZ + endZ) / 2);
          piston.rotation.x = Math.atan2(endZ - startZ, endY - startY);
          box(piston, rubber, 0, 0, 0, .065, Math.hypot(endY - startY, endZ - startZ), .065);
          g.add(piston); refusePistonPivots.push(piston);
        }
        break;
      }
      case 'fire-engine':
        cab(-l * .28, l * .37, h * .83, w * .87, false, 2);
        cargoBox(l * .19, l * .52, h * .74);
        for (const side of [-1, 1]) {
          for (let shutter = 0; shutter < 3; shutter++) part(trim, side * w * .48, h * .52, l * (.01 + shutter * .16), .04, h * .28, l * .12);
          for (let hose = 0; hose < 3; hose++) part(rubber, side * w * .3, h * .81, l * (.05 + hose * .1), w * .18, .14, l * .08);
          part(trim, side * (w / 2 + .04), .42, 0, .16, .18, .18);
          part(rubber, side * (w / 2 + .12), .42, 0, .025, .11, .11);
        }
        ladder(h * .96, l * .06, l * .8);
        roofY = h; roofZ = -l * .28;
        break;
      case 'armored': case 'apc':
        part(paint, 0, h * .6, 0, w * .91, h * .57, l * .83);
        part(darker, 0, h * .91, l * .03, w * .74, h * .12, l * .66);
        part(glass, 0, h * .76, -l * .422, w * .62, h * .12, .05);
        for (const side of [-1, 1]) {
          part(accent, side * w * .462, h * .53, 0, .045, .15, l * .68);
          for (let slit = 0; slit < 3; slit++) part(glass, side * w * .462, h * .78, l * (-.24 + slit * .22), .04, .13, l * .12);
          part(trim, side * w * .28, h * .57, l * .42, .07, h * .4, .06);
        }
        part(accent, 0, h, l * .08, w * .42, .17, l * .2);
        if (style === 'apc') {
          part(paint, 0, h + .14, -l * .1, w * .45, .26, l * .23);
          part(darker, 0, h + .2, -l * .3, .1, .1, l * .27);
        }
        roofY = h + (style === 'apc' ? .3 : .13);
        break;
      case 'tank':
        part(paint, 0, h * .43, 0, w * .76, h * .36, l * .83);
        part(darker, 0, h * .65, 0, w * .71, .2, l * .72);
        part(paint, 0, h * .81, l * .025, w * .57, h * .27, l * .35);
        part(accent, 0, h * .98, l * .06, w * .25, .12, l * .15);
        part(darker, 0, h * .85, -l * .29, .19, .2, l * .41);
        part(accent, 0, h * .85, -l * .485, .27, .26, .14);
        for (const side of [-1, 1]) {
          const x = side * w * .407;
          part(rubber, x, .49, 0, w * .18, .82, l * .87);
          part(paint, x, .98, 0, w * .21, .14, l * .88);
          for (let tread = 0; tread < 14; tread++) part(trim, x, .91, -l * .4 + tread * l * .8 / 13, w * .19, .065, .08);
          for (let axle = 0; axle < 6; axle++) wheel(x + side * w * .087, -l * .33 + axle * l * .66 / 5, .28, false, true);
        }
        break;
      case 'buggy':
        part(cabin, 0, deck + .02, 0, w * .65, .12, l * .6);
        for (const side of [-1, 1]) {
          part(accent, side * w * .22, deck + .21, l * .08, w * .22, .4, l * .19);
          part(trim, side * w * .35, (deck + h) / 2, -l * .16, .075, h - deck, .08);
          part(trim, side * w * .35, (deck + h) / 2, l * .22, .075, h - deck, .08);
          part(trim, side * w * .35, h, l * .03, .075, .08, l * .41);
        }
        part(trim, 0, h, -l * .16, w * .72, .08, .08);
        part(trim, 0, h, l * .22, w * .72, .08, .08);
        part(darker, 0, deck + .23, l * .33, w * .6, .3, l * .2);
        break;
      case 'tractor':
        part(paint, 0, 1.14, -l * .2, w * .5, .7, l * .48);
        part(rubber, 0, 1.14, -l * .445, w * .4, .5, .06);
        for (let vent = -2; vent <= 2; vent++) part(darker, vent * w * .065, 1.13, -l * .454, .035, .42, .035);
        cab(l * .21, l * .3, h, w * .64);
        for (const side of [-1, 1]) part(paint, side * w * .4, 1.4, l * .28, w * .26, .12, l * .39);
        part(darker, -w * .2, h * .76, -l * .22, .08, h * .65, .08);
        break;
      case 'forklift': {
        part(darker, 0, .41, -l * .245, w * .7, .21, l * .15);
        cab(l * .12, l * .32, h * .86, w * .67, true);
        const mastX = w * .29, mastZ = -l * .28;
        carriagePivot = new THREE.Group(); carriagePivot.name = 'fork-carriage'; g.add(carriagePivot);
        for (const side of [-1, 1]) {
          part(darker, side * mastX, h * .52, mastZ, .12, h, .13);
          part(amber, side * (mastX + .08), deck - .13, mastZ, .06, .1, .13, 'side-marker');
          const tineX = side * (modelId==='quay-forklift'||operator==='kian' ? YARD.tineHalfSpacing : w * .24);
          const tineWidth = modelId==='quay-forklift'||operator==='kian' ? YARD.tineWidth : .16;
          box(carriagePivot, trim, tineX, .17, -l * .38, tineWidth, .12, l * .23);
          if (operator !== 'kian') box(carriagePivot, accent, tineX, .17, -l * .485, .16, .105, .12);
          box(carriagePivot, darker, side * mastX, .55, mastZ - .09, .11, .82, .12);
        }
        part(accent, 0, h * .84, -l * .28, w * .68, .13, .15);
        box(carriagePivot, accent, 0, .39, mastZ - .09, w * .66, .16, .16);
        box(carriagePivot, trim, 0, .9, mastZ - .09, w * .66, .09, .1);
        part(paint, 0, .83, l * .35, w * .89, .57, l * .22);
        break;
      }
      case 'loader':
        part(darker, 0, .47, -l * .24, w * .76, .26, l * .19);
        cab(l * .14, l * .31, h, w * .68);
        part(darker, 0, deck + .24, l * .33, w * .7, .43, l * .22);
        for (const side of [-1, 1]) part(accent, side * w * .31, .91, -l * .17, .19, .3, l * .48);
        // Open bucket: back wall, cheeks, floor and cutting edge stay readable from the front.
        part(accent, 0, .26, -l * .4, w * .98, .12, l * .19);
        part(accent, 0, .58, -l * .31, w * .96, .65, .12);
        for (const side of [-1, 1]) part(accent, side * w * .45, .53, -l * .4, w * .09, .59, l * .19);
        part(darker, 0, .34, -l * .4, w * .78, .035, l * .14);
        part(trim, 0, .25, -l * .49, w, .09, .12);
        break;
    }
    if (!tracked) {
      const axles = visual.axles === 3 ? [-.34, .15, .35] : [-.32, .32];
      for (const side of [-1, 1]) for (const axle of axles) {
        const r = style === 'tractor' ? axle < 0 ? .37 : .66 : radius;
        wheel(side * (w / 2 - (style === 'monster' ? .27 : .14)), l * axle, r, axle < 0);
      }
    }
    const doors = cabInfo ? DOORS[style] : undefined;
    if (!industrial) for (const side of [-1, 1]) {
      part(darker, side * w * .48, deck + .22, -l * .21, .12, .14, .18);
      if (!doors) part(trim, side * w * .48, deck + .04, l * .03, .035, .055, .22);
    }
    const axleZs = (visual.axles === 3 ? [-.34, .15, .35] : [-.32, .32]).map(axle => axle * l);
    const frontAxle = axleZs[0], rearAxle = axleZs[axleZs.length - 1];
    const clearOfWheels = (z: number) => axleZs.every(axle => Math.abs(z - axle) > radius + .12);
    if (doors && cabInfo) {
      // Shut lines and one handle per door break up long flanks without adding a material.
      const front = cabInfo.z - cabInfo.length / 2, span = cabInfo.length * (doors === 1 ? .72 : .96);
      for (const side of [-1, 1]) for (let door = 0; door <= doors; door++) {
        const seam = front + span * door / doors;
        if (clearOfWheels(seam)) part(darker, side * (bodyWidth / 2 + .006), deck - .2, seam, .014, .4, .022);
        if (door > 0) part(trim, side * w * .48, deck + .04, seam - .2, .035, .055, .13);
      }
    }
    if (cabInfo && (style === 'flatbed' || style === 'tow-truck' || style === 'tanker')) {
      // A vertical exhaust stack stands just behind the cab.
      const stackZ = cabInfo.z + cabInfo.length / 2 + .06, base = deck + .15, top = cabInfo.top + .3;
      part(trim, w * .36, (base + top) / 2, stackZ, .11, top - base, .11);
      part(rubber, w * .36, top + .03, stackZ, .13, .06, .13);
    }
    if (street && finish.weathered && axleZs.length === 2) {
      // Road grime collects along the sills between the wheels.
      const length = rearAxle - frontAxle - 2 * radius - .3;
      if (length > .3) { const mud = solid(0x4a4036); for (const side of [-1, 1]) part(mud, side * (bodyWidth / 2 + .012), deck - .38, (frontAxle + rearAxle) / 2, .02, .16, length); }
    }
    if (extras.size) {
      const shade = paint.color.r * .3 + paint.color.g * .59 + paint.color.b * .11;
      const stripe = solid(pick(shade > .45 ? [0x1f2124, 0x2d3f63, 0x7a2a2e] : [0xe4e2da, 0xc9ccce, 0xb5603a]));
      const plastic = solid(0x2a2c2f), flank = bodyWidth / 2;
      for (const extra of extras) switch (extra) {
        case 'rack': case 'roof-box': case 'roof-lamps':
          for (const side of [-1, 1]) part(trim, side * w * .3, roofY + .08, roofZ, .065, .12, l * .34);
          for (const end of [-1, 1]) part(trim, 0, roofY + .14, roofZ + end * l * .13, w * .66, .07, .08);
          if (extra === 'roof-box') part(plastic, 0, roofY + .3, roofZ + l * .02, w * .5, .26, l * .27);
          if (extra === 'roof-lamps') {
            const lens = solid(0xe2ddcd);
            for (const side of [-1, 1]) {
              part(rubber, side * w * .16, roofY + .25, roofZ - l * .13 + .03, .24, .17, .07);
              part(lens, side * w * .16, roofY + .25, roofZ - l * .13 - .025, .19, .12, .04);
            }
          }
          break;
        case 'roof-ladder': ladder(roofY + .13, roofZ, l * .5, w * .34); break;
        case 'roof-spoiler':
          if (cabInfo) part(paint, 0, cabInfo.top + .085, cabInfo.z + cabInfo.length / 2 - .02, cabInfo.width * .92, .05, .22);
          break;
        case 'trunk-spoiler':
          for (const side of [-1, 1]) part(trim, side * w * .3, deck + .08, l * .42, .06, .14, .08);
          part(darker, 0, deck + .17, l * .42, w * .84, .05, l * .07);
          break;
        case 'stripes':
          for (const side of [-1, 1]) {
            part(stripe, side * w * .085, deck + .085, -l * .32, w * .07, .03, l * .22);
            if (cabInfo) part(stripe, side * w * .085, cabInfo.top + .075, cabInfo.z, w * .07, .03, cabInfo.length * .9);
          }
          break;
        case 'pinstripe': for (const side of [-1, 1]) part(stripe, side * (flank + .018), deck - .12, l * .02, .02, .045, l * .78); break;
        case 'band':
          if (style === 'bus' || style === 'minibus') for (const side of [-1, 1]) part(stripe, side * (w * .465 + .012), h * .52, 0, .02, .2, l * .86);
          else if (cargoInfo) for (const side of [-1, 1]) part(stripe, side * (w * .475 + .012), deck + (cargoInfo.top - deck) * .3, cargoInfo.z, .02, .26, cargoInfo.length * .9);
          break;
        case 'antenna': part(rubber, bodyWidth * .42, deck + .42, cabInfo ? cabInfo.z - cabInfo.length / 2 - .25 : -l * .25, .022, .8, .022); break;
        case 'primer':
          if (cabInfo) {
            // One replacement door still wears its primer.
            const start = Math.max(cabInfo.z - cabInfo.length / 2, frontAxle + radius + .14) + .02;
            const length = Math.min(cabInfo.length * (doors === 1 ? .62 : .44), rearAxle - radius - .14 - start);
            if (length > .4) part(solid(pick(PRIMERS)), (roll() < .5 ? -1 : 1) * (flank + .02), deck - .2, start + length / 2, .02, .38, length);
          }
          break;
        case 'visor': if (cabInfo) part(darker, 0, cabInfo.top + .02, cabInfo.z - cabInfo.length / 2 - .05, cabInfo.width * .94, .05, .16); break;
        case 'mud-flaps':
          for (const side of [-1, 1]) part(rubber, side * (w / 2 - .14), radius * .62, rearAxle + radius + .07, .26, radius * .95, .03);
          break;
        case 'bull-bar':
          for (const side of [-1, 1]) part(trim, side * w * .24, radius * 1.25 + .14, -l / 2 - .07, .07, .46, .07);
          part(trim, 0, radius * 1.25 + .36, -l / 2 - .07, w * .56, .06, .07);
          break;
        case 'side-steps':
          for (const side of [-1, 1]) part(trim, side * (w / 2 - .06), deck - .4, (frontAxle + rearAxle) / 2, .16, .05, Math.max(.4, rearAxle - frontAxle - 2 * radius - .5));
          break;
        case 'tonneau': part(plastic, 0, deck + .45, l * .255, w * .86, .04, l * .38); break;
        case 'bed-box': part(trim, 0, deck + .53, l * .065 + .14, w * .86, .2, .24); break;
      }
    }
  }
  if (operator && !farm) {
    riderPivot = new THREE.Group(); riderPivot.name = 'rider';
    const mara = operator === 'mara', seatX = mara ? -w * .22 : 0, seatZ = l * (mara ? -.29 : .13);
    const coat = new THREE.MeshStandardMaterial({ color: mara ? 0x99582e : 0x41787a });
    const skin = new THREE.MeshStandardMaterial({ color: mara ? 0xb87f5c : 0x976746 });
    box(riderPivot, coat, seatX, deck + .36, seatZ, .43, .48, .32);
    box(riderPivot, skin, seatX, deck + .74, seatZ - .04, .27, .29, .26);
    box(riderPivot, rubber, seatX, deck + .89, seatZ - .015, .31, .12, .29);
    if (mara) box(riderPivot, rubber, seatX, deck + .73, seatZ + .12, .28, .28, .1);
    else box(riderPivot, amber, seatX, deck + .4, seatZ - .17, .43, .09, .035);
    for (const side of [-1, 1]) {
      box(riderPivot, coat, seatX + side * .235, deck + .42, seatZ - .13, .13, .14, .32);
      box(riderPivot, skin, seatX + side * .235, deck + .42, seatZ - .31, .12, .12, .12);
    }
    g.add(riderPivot);
  } else if (!riderPivot && ['convertible', 'buggy', 'forklift'].includes(style)) {
    riderPivot = new THREE.Group(); riderPivot.name = 'rider';
    const seatX = style === 'forklift' ? 0 : -w * .19;
    const seatZ = style === 'forklift' ? l * .13 : l * .06;
    box(riderPivot, cabin, seatX, deck + .36, seatZ, .35, .4, .3);
    box(riderPivot, accent, seatX, deck + .69, seatZ - .045, .27, .27, .27);
    for (const side of [-1, 1]) box(riderPivot, cabin, seatX + side * .21, deck + .38, seatZ - .15, .12, .12, .3);
    g.add(riderPivot);
  }
  // Fleet marks use colored geometry, keeping every model offline and texture-free.
  g.userData.bedLoad=bedLoad;
  if(bedLoad && (style==='flatbed' || style==='pickup')){
    const floor=deck+(style==='flatbed'?.175:.12),centre=l*(style==='flatbed'?.145:.29),span=l*(style==='flatbed'?.57:.29);
    const timber=bedLoad==='sawlogs'?logBark:crateWood,face=bedLoad==='milk'?galvanized:burlap;
    if(bedLoad==='sawlogs'){
      for(let tier=0;tier<2;tier++)for(let j=0;j<4-tier;j++){
        const x=(j-(3-tier)/2)*w*.207,y=floor+.24+tier*.37,len=span*(1-.04*((j+tier)%3));
        part(timber,x,y,centre,w*.205,.42,len);
        part(face,x,y,centre+len/2,w*.17,.34,.035);
      }
      for(const side of [-1,1])for(const dz of [-.33,.33])part(accent,side*w*.44,floor+.52,centre+span*dz,.078,1.04,.095);
    }else if(bedLoad==='tools'){
      part(darker,0,floor+.22,centre-span*.28,w*.72,.44,span*.39);
      part(trim,0,floor+.46,centre-span*.28,w*.75,.06,span*.4);
      for(let j=0;j<4;j++)part(timber,(j-1.5)*w*.12,floor+.15,centre+span*.20,w*.1,.30,span*.49);
    }else{
      for(let j=0;j<4;j++){
        const x=(j%2-.5)*w*.34,z=centre+(Math.floor(j/2)-.5)*span*.48;
        part(bedLoad==='milk'?face:timber,x,floor+.23,z,w*.31,.46,span*.43);
        part(bedLoad==='fruit'?accent:face,x,floor+.49,z,w*.28,.09,span*.35);
      }
    }
    if(bedLoad!=='tools')for(const end of [-1,1])part(trim,0,floor+(bedLoad==='sawlogs'?.86:.54),centre+end*span*.29,w*.77,.06,.078);
  }
  if (!farm && !police && !twoWheels && visual.livery !== 'none') {
    if (!industrial) for (const side of [-1, 1]) {
      const x = side * w * .478;
      const y = visual.body === 'bus' ? h * .44 : deck - .03;
      part(accent, x, y, 0, .04, .17, l * .79);
      if (['police', 'sheriff', 'security'].includes(visual.livery)) {
        part(white, x + side * .015, deck - .01, 0, .035, .38, l * .34);
        part(accent, x + side * .037, deck + .03, 0, .035, .24, .23);
      }
      if (visual.livery === 'taxi') for (let check = 0; check < 7; check++) part(check % 2 ? white : rubber,
        x + side * .025, deck + .04, -l * .2 + check * l * .065, .035, .12, l * .064);
      if (visual.livery === 'racing') part(white, x + side * .025, deck - .01, 0, .04, .37, .55);
    }
    if (visual.livery === 'racing') for (const side of [-1, 1]) {
      part(accent, side * w * .13, deck + .085, -l * .34, w * .11, .035, l * .24);
      part(accent, side * w * .13, roofY + .008, roofZ, w * .11, .035, l * .25);
    }
    if (visual.livery === 'medical' && style !== 'ambulance') medicalCross(deck + .17, l * .14, .45);
    if (visual.livery === 'news') {
      part(trim, 0, roofY + .19, roofZ, .09, .36, .09);
      part(accent, 0, roofY + .39, roofZ, w * .51, .1, w * .45);
      part(trim, 0, roofY + .48, roofZ, w * .35, .08, w * .31);
    }
    if (visual.livery === 'military') for (let patch = 0; patch < 3; patch++) {
      part(accent, (patch % 2 ? -1 : 1) * w * .2, roofY + .015, roofZ + (patch - 1) * l * .1, w * .21, .035, l * .11);
    }
  }
  if (['coupe', 'fastback'].includes(style) || visual.livery === 'racing' && !twoWheels) {
    for (const side of [-1, 1]) part(trim, side * w * .3, deck + .16, l * .39, .07, .25, .12);
    part(darker, 0, deck + .3, l * .39, w * .91, .11, l * .07);
  }
  if (!police && visual.roof === 'rack') {
    for (const side of [-1, 1]) part(trim, side * w * .3, roofY + .08, roofZ, .065, .12, l * .34);
    for (const z of [-1, 1]) part(trim, 0, roofY + .14, roofZ + z * l * .13, w * .66, .07, .08);
  } else if (!police && visual.roof === 'taxi') {
    part(rubber, 0, roofY + .06, roofZ, w * .45, .08, .35);
    part(accent, 0, roofY + .19, roofZ, w * .38, .2, .26);
  } else if (!police && visual.roof === 'ladder' && style !== 'fire-engine') ladder(roofY + .13, roofZ, l * .61);
  else if (!police && visual.roof === 'spare') {
    part(rubber, 0, roofY + .16, roofZ + l * .12, w * .4, .24, w * .4);
    part(trim, 0, roofY + .29, roofZ + l * .12, w * .22, .035, w * .22);
  }
  const radiator = breakupPart(19);
  if (radiator) {
    const fitted = (material: THREE.Material, x: number, y: number, z: number, width: number, height: number, depth: number) => {
      const mesh = part(material, x, y, z, width, height, depth, 'radiator-assembly');
      mesh.userData.vehiclePart = radiator.id;
    };
    fitted(cabin, radiator.x, radiator.y, radiator.z, radiator.width, radiator.height, radiator.depth * .52);
    for (let fin = -4; fin <= 4; fin++) fitted(trim, radiator.x + fin * radiator.width * .10, radiator.y,
      radiator.z - radiator.depth * .32, .022, radiator.height * .82, .025);
    for (const side of [-1, 1]) {
      fitted(trim, radiator.x + side * radiator.width * .47, radiator.y, radiator.z,
        .055, radiator.height, radiator.depth);
      fitted(rubber, radiator.x + side * radiator.width * .35, radiator.y + side * .07,
        radiator.z + .075, .065, .065, .14);
    }
  }
  const exhaust = breakupPart(20);
  if (exhaust) {
    const fitted = (material: THREE.Material, x: number, y: number, z: number, width: number, height: number, depth: number) => {
      const mesh = part(material, x, y, z, width, height, depth, 'exhaust-assembly');
      mesh.userData.vehiclePart = exhaust.id;
    };
    fitted(trim, exhaust.x, exhaust.y, exhaust.z - exhaust.depth * .10, exhaust.width, exhaust.height * .78, exhaust.depth * .43);
    fitted(cabin, exhaust.x, exhaust.y, exhaust.z - exhaust.depth * .10, exhaust.width * 1.06, .025, exhaust.depth * .35);
    fitted(trim, exhaust.x, exhaust.y + .025, exhaust.z, .060, .060, exhaust.depth);
    fitted(cabin, exhaust.x, exhaust.y + .025, exhaust.z + exhaust.depth / 2 + .005, .045, .043, .012);
    for (const end of [-1, 1]) part(trim, exhaust.x, exhaust.y + .11,
      exhaust.z + end * exhaust.depth * .27, .035, .12, .045, 'exhaust-hanger').userData.vehiclePart = 0;
  }
  addRegionalVehicleDetails({ definition, part, paint, darker, accent, trim, rubber, cabin, glass, brakeLamp,
    deck, roofY, roofZ, bedLoad });
  // Lamps keep a fixed material budget, independent of fleet size or voxel count.
  const lampY = farm?.headlightY ?? police?.headlightY ?? (twoWheels ? 1.06 : style === 'tank' ? h * .58 : style === 'tractor' ? 1.3
    : style === 'forklift' ? h * .7 : style === 'loader' ? h * .65 : deck - .06);
  // Fit the bike lenses to their housing faces, with a small overlap at the mount.
  const lampFront = farm?.headlightFront ?? police?.headlightFront ?? (bikeHeadlightMount
    ? -bikeHeadlightMount.position.z + bikeHeadlightMount.scale.z / 2 + .02
    : l * (style === 'tank' ? .435 : style === 'tractor' ? .455 : style === 'forklift' ? .055 : style === 'loader' ? .035 : .5) - (industrial ? 0 : .025));
  const brakeY = bikeBrakeMount?.position.y ?? deck - .07;
  const brakeZ = bikeBrakeMount
    ? bikeBrakeMount.position.z + bikeBrakeMount.scale.z / 2 + .02
    : l * (industrial ? .44 : .5) - .025;
  const lampWidth = industrial ? .16 : twoWheels ? w * .36 : w * .21;
  const lampSide = farm?.headlightSide ?? police?.headlightSide ?? (industrial ? w * .25 : w * .33);
  for (const side of (farm || police ? [] : twoWheels ? [0] : [-1, 1])) {
    if (industrial) part(rubber, side * lampSide, lampY, -lampFront + .03, .25, .26, .13);
    part(headlight, side * lampSide, lampY, -lampFront - (industrial ? .045 : 0), lampWidth, industrial ? .14 : .19, .06, side > 0 ? 'headlight-right' : 'headlight');
    part(brakeLamp, side * w * (industrial ? .27 : .34), brakeY, brakeZ,
      industrial ? .15 : lampWidth, .17, .055, 'brake-light');
    if (style !== 'forklift') part(amber, side * w * .45, twoWheels ? .95 : deck - .13, -l * (industrial ? .22 : .38), .06, .1, .13, 'side-marker');
  }
  if (!police && !twoWheels && !industrial) {
    for (const end of [1, -1]) part(white, 0, radius * 1.23, end * (l / 2 + (end > 0 ? .025 : .03)), Math.min(.5, w * .3), .15, .025);
    if (!heavy && !exhaust) part(trim, -w * .3, radius * .78, l / 2 - .02, .09, .08, .16);
  }
  if (!farm && visual.lightbar !== 'none') {
    const redColor = visual.lightbar === 'amber' ? 0xffad35 : 0xff4039;
    const blueColor = visual.lightbar === 'red-blue' ? 0x3caaff : redColor;
    const red = new THREE.MeshStandardMaterial({ color: redColor, emissive: redColor, emissiveIntensity: .5 });
    const blue = new THREE.MeshStandardMaterial({ color: blueColor, emissive: blueColor, emissiveIntensity: .5 });
    const unmarked = definition.id === 'detective-unmarked';
    const barWidth = w * (unmarked ? .36 : twoWheels ? .7 : .63);
    const barBaseY = unmarked ? h * .64 : roofY + (style === 'forklift' ? .045 : .1);
    const barZ = unmarked ? -l * .19 : roofZ;
    part(rubber, 0, barBaseY, barZ, barWidth, .1, .27);
    const left = part(red, -barWidth * .32, barBaseY + .14, barZ, barWidth * .34, .18, .25, 'siren-red');
    const right = part(blue, barWidth * .32, barBaseY + .14, barZ, barWidth * .34, .18, .25, 'siren-blue');
    g.userData.sirenRed = left; g.userData.sirenBlue = right;
  }
  Object.assign(g.userData, { kind, modelId: definition.id, color: color ?? spec.color, variation, exactPaint, length: l, width: w, height: h, visualBody: style, cabin: cabInfo, lightbar: visual.lightbar, headlightY: lampY, headlightFront: lampFront, headlightSide: twoWheels ? 0 : lampSide });
  for (let i = 0; i < wheelPivots.length; i++) {
    const pivot = wheelPivots[i], r = wheelRadii[i];
    if (pivot.name === 'wheel-track') continue;
    let tireWidth = twoWheels ? .2 : .28;
    for (const child of [...pivot.children]) {
      if (!(child instanceof THREE.Mesh)) continue;
      const tire = child.material === rubber || child.material === cabin && Math.hypot(child.position.y, child.position.z) > r * .6;
      child.userData.vehicleSurface = tire ? VEHICLE_SURFACE.tire : VEHICLE_SURFACE.rim;
      if (child.material === rubber) tireWidth = Math.max(tireWidth, child.scale.x);
    }
    // Carcass ribbons are hidden inside the wheel until a blowout opens the tire.
    for (const side of [-1, 1]) {
      const strip = box(pivot, rubber, side * tireWidth * .22, r * .53, side * r * .18,
        tireWidth * .29, r * .50, .035);
      strip.rotation.x = side * .35;
      strip.userData.vehicleSurface = VEHICLE_SURFACE.tornRubber;
    }
  }
  const lensParts: THREE.Mesh[] = [];
  g.traverse(object => {
    if (object instanceof THREE.Mesh && ['headlight', 'headlight-right', 'brake-light'].includes(object.name)) lensParts.push(object);
  });
  for (const lens of lensParts) {
    const rear = lens.name === 'brake-light';
    // The recess and reflector become visible through the fractured lens.
    const socket = box(lens.parent!, cabin, lens.position.x, lens.position.y,
      lens.position.z + (rear ? -.035 : .035), lens.scale.x * .97, lens.scale.y * .94, .055);
    socket.rotation.copy(lens.rotation);
    ribbedVehicleLens(lens);
  }
  tagVehicleBreakup(g, breakup, w, h);
  subdivideVehicleSkins(g, breakup);
  const pivots = [...wheelPivots];
  if (refusePackerPivot) pivots.push(refusePackerPivot, ...refusePistonPivots);
  if (carriagePivot) pivots.push(carriagePivot);
  if (farm?.headerReel) pivots.push(farm.headerReel);
  if (farm?.headerAuger) pivots.push(farm.headerAuger);
  if (riderPivot) pivots.push(riderPivot);
  if (police) pivots.push(...police.crewPivots);
  const bones = bakeModel(g, new Set(['siren-red', 'siren-blue', 'headlight', 'headlight-right']), pivots);
  const forkCarriage = carriagePivot ? bones.find(bone => bone.name === carriagePivot.name) : undefined;
  const refusePacker = refusePackerPivot ? { blade: bones.find(bone => bone.name === refusePackerPivot.name)!,
    pistons: refusePistonPivots.map(pivot => bones.find(bone => bone.name === pivot.name)!) } : undefined;
  const headerReel = farm?.headerReel ? bones.find(bone => bone.name === farm.headerReel!.name) : undefined;
  const headerAuger = farm?.headerAuger ? bones.find(bone => bone.name === farm.headerAuger!.name) : undefined;
  if ((operator==='kian'||modelId==='quay-forklift') && forkCarriage) paintYardTines(forkCarriage, l);
  const lampMaterial = (name: string): THREE.MeshStandardMaterial | undefined => (g.getObjectByName(name) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined)?.material;
  const rider = riderPivot ? bones.find(bone => bone.name === riderPivot.name) : undefined;
  if (rider) rider.scale.setScalar(0);
  const policeCrew = police?.crewPivots.map(pivot => ({ seat: Number(pivot.name.slice('police-crew-'.length)),
    bone: bones.find(bone => bone.name === pivot.name)! }));
  policeCrew?.forEach(seat => seat.bone.scale.setScalar(0));
  const headlights = ['headlight', 'headlight-right'].map(name => g.getObjectByName(name))
    .filter((lamp): lamp is THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> => lamp instanceof THREE.Mesh);
  const body = g.getObjectByName('voxel-body') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  const fieldVehicle = police && (g.userData.policeAgency === 'military' || g.userData.policeAgency === 'swat');
  body.material.roughness = fieldVehicle ? .76 : finish.roughness; body.material.metalness = fieldVehicle ? .12 : finish.metalness;
  const graffitiStrength = graffiti && variation !== undefined && !exactPaint
    ? addRoadGraffiti(body, graffiti, definition.id, variation, w, h, l, deck, extras.has('band')) : undefined;
  const glassMesh = g.getObjectByName('vehicle-glass') as VehicleRig['glass'];
  glassMesh?.material.color.setHex(glassTint);
  if (police && glassMesh) {
    glassMesh.material.transparent = true; glassMesh.material.opacity = .43; glassMesh.material.depthWrite = false;
  }
  const chassis = new THREE.Group(); chassis.name = 'sprung-chassis';
  for (const child of [...g.children]) chassis.add(child);
  g.add(chassis);
  const wheels = bones.slice(1, 1 + wheelPivots.length);
  const wheelOrigins = wheels.map(wheel => wheel.position.clone());
  const wheelDamage = createWheelDamageVisuals(body.geometry, wheels, wheelOrigins, wheelRadii, l, visual.axles, twoWheels);
  const brakeMesh = g.getObjectByName('brake-light') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  brakeMesh.geometry.computeBoundingBox();
  const rearLensBounds = brakeMesh.geometry.boundingBox!;
  // Rear lenses share a baked draw. Preserve their actual anchor for the pooled rear projector.
  g.userData.rearLampPosition = new THREE.Vector3((rearLensBounds.min.x + rearLensBounds.max.x) * .5,
    (rearLensBounds.min.y + rearLensBounds.max.y) * .5, rearLensBounds.max.z + .09);
  const lensDamage = [...headlights.map(mesh => createLampDamageVisuals(mesh, true)), createLampDamageVisuals(brakeMesh, false)];
  poseWheelDamage(wheelDamage, undefined, 0, 0, 0);
  const roofFixtures = ['siren-red', 'siren-blue'].map(name => g.getObjectByName(name)).filter((item): item is THREE.Object3D => !!item);
  g.userData.vehicleRig = { wheels, wheelRadii, wheelOrigins, wheelDamage, lensDamage, roofFixtures, chassis, suspensionInverse: new THREE.Quaternion(), rider, policeCrew, forkCarriage, headerReel, headerAuger, refusePacker, brake: lampMaterial('brake-light')!, marker: lampMaterial('side-marker'), red: lampMaterial('siren-red'), blue: lampMaterial('siren-blue'),
    headlights, lamps: headlights.map(mesh => ({ mesh, position: mesh.position.clone(), rotation: mesh.rotation.clone() })),
    glass: glassMesh, glassColor: glassTint, body: body.geometry, breakup, original: wheelDamage.original, damageKey: '', graffitiStrength } satisfies VehicleRig;
  return g;
}

interface MaraGarmentFit {
  shoulder: number; waist: number; hip: number; depth: number; arm: number; leg: number;
}

/** Cut is part of the garment: a loose flight jacket should never fit like a suit. */
function maraGarmentFit(outfit?: ClothingOutfit): MaraGarmentFit {
  switch (outfit?.silhouette) {
    case 'hoodie': case 'varsity': case 'flight': case 'colorblock': case 'overcoat':
    case 'rugby': case 'coach': case 'car-coat':
      return { shoulder: .93, waist: .91, hip: .98, depth: .98, arm: .95, leg: .98 };
    case 'utility': case 'shearling': case 'waxed': case 'fisherman':
    case 'overshirt': case 'coverall': case 'pea-coat': case 'cardigan-dress':
      return { shoulder: .91, waist: .87, hip: .97, depth: .96, arm: .92, leg: .96 };
    case 'tailored': case 'turtleneck': case 'double-breasted': case 'evening':
    case 'wrap-dress': case 'skirt-suit': case 'satin-dress': case 'waistcoat': case 'knit-polo':
      return { shoulder: .88, waist: .77, hip: .95, depth: .92, arm: .86, leg: .94 };
    case 'trench':
      return { shoulder: .90, waist: .82, hip: .97, depth: .95, arm: .90, leg: .96 };
    default:
      return { shoulder: .89, waist: .82, hip: .95, depth: .94, arm: .88, leg: .95 };
  }
}

function maraTorsoWidth(y: number, fit: MaraGarmentFit): number {
  if (y < 1.06) return THREE.MathUtils.lerp(fit.hip, fit.waist, THREE.MathUtils.clamp((y - .82) / .24, 0, 1));
  return THREE.MathUtils.lerp(fit.waist, fit.shoulder, THREE.MathUtils.clamp((y - 1.06) / .27, 0, 1));
}

/** Fit construction panels before baking, keeping pockets, seams and plackets on the cloth. */
function maraPanel(g: THREE.Group, fit: MaraGarmentFit, material: THREE.Material,
  x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0, name?: string): THREE.Mesh {
  // Caps retain their authored volume around Mara's short hair.
  if (y > 1.62) { const mesh = box(g, material, x, y, z, w, h, d, name); mesh.rotation.z = tilt; return mesh; }
  const add = (center: number, height: number) => {
    const width = maraTorsoWidth(center, fit);
    const mesh = box(g, material, x * width, center, z * fit.depth, w * width, height, d * fit.depth, name);
    mesh.rotation.z = tilt; return mesh;
  };
  // Broad coat bodies have a shoulder, waist and hip instead of hiding the fit inside one cuboid.
  if (w >= .48 && h >= .30 && Math.abs(x) < .08 && !tilt && y + h / 2 < 1.63) {
    const low = y - h / 2, high = y + h / 2;
    const cuts = [low, ...[.94, 1.19].filter(cut => cut > low && cut < high), high];
    let mesh!: THREE.Mesh;
    for (let i = 1; i < cuts.length; i++) mesh = add((cuts[i - 1] + cuts[i]) / 2, cuts[i] - cuts[i - 1]);
    return mesh;
  }
  return add(y, h);
}

/** The authored portrait: adult angular face, short swept dark bob, exposed right ear. */
function createMaraHead(g: THREE.Group, skin: THREE.MeshStandardMaterial, hair: THREE.MeshStandardMaterial): void {
  const faceShadow = new THREE.MeshStandardMaterial({ color: new THREE.Color(skin.color).multiplyScalar(.77), roughness: .95 });
  const eyes = new THREE.MeshStandardMaterial({ color: 0x292a28, roughness: .9 });
  const hairPlane = new THREE.MeshStandardMaterial({ color: 0x403632, roughness: .96 });
  box(g, skin, 0, 1.49, .015, .205, .18, .225, 'mara-neck');
  box(g, skin, 0, 1.735, -.015, .385, .285, .375, 'mara-face');
  box(g, skin, 0, 1.585, -.03, .315, .17, .335, 'mara-jaw');
  box(g, skin, 0, 1.51, -.035, .245, .075, .285, 'mara-chin');
  for (const side of [-1, 1]) {
    box(g, skin, side * .15, 1.655, -.19, .07, .075, .045, 'mara-cheek');
    box(g, skin, side * .205, 1.69, .005, .055, .105, .085, 'mara-ear');
    box(g, eyes, side * .085, 1.748, -.211, .043, .023, .015, 'mara-eye');
    box(g, hair, side * .086, 1.787, -.213, .068, .015, .017, 'mara-brow').rotation.z = side * .09;
  }
  box(g, skin, 0, 1.692, -.237, .065, .105, .085, 'mara-nose');
  box(g, faceShadow, 0, 1.582, -.204, .082, .016, .012, 'mara-mouth');
  box(g, faceShadow, 0, 1.535, -.187, .065, .012, .012, 'mara-chin-plane');
  // Broken planes across the crown and forelock read from the street and the front fitting view.
  box(g, hair, -.005, 1.904, .035, .445, .15, .445, 'mara-crown');
  box(g, hair, -.08, 1.95, .025, .28, .075, .39, 'mara-crown-layer').rotation.z = -.09;
  box(g, hair, -.03, 1.855, -.192, .30, .12, .105, 'mara-swept-fringe').rotation.z = -.18;
  box(g, hair, .135, 1.85, -.183, .16, .12, .11, 'mara-forelock').rotation.z = .22;
  box(g, hair, -.21, 1.742, .045, .105, .32, .325, 'mara-bob-left').rotation.z = -.055;
  box(g, hair, .215, 1.805, .06, .09, .18, .29, 'mara-tucked-temple');
  box(g, hair, 0, 1.72, .185, .43, .29, .17, 'mara-bob-back');
  box(g, hair, .145, 1.59, .155, .18, .12, .21, 'mara-nape-right').rotation.z = -.13;
  box(g, hair, -.12, 1.585, .17, .19, .10, .20, 'mara-nape-left').rotation.z = .13;
  box(g, hairPlane, -.105, 1.981, -.025, .18, .018, .25, 'mara-crown-plane').rotation.z = -.09;
  box(g, hairPlane, -.075, 1.905, -.247, .17, .018, .012, 'mara-fringe-plane').rotation.z = -.18;
}

/** Retain Kian's established worker head proportions under every retail outfit. */
function createKianHead(g: THREE.Group, skin: THREE.MeshStandardMaterial, hair: THREE.MeshStandardMaterial): void {
  const faceDetail = new THREE.MeshStandardMaterial({ color: 0x493d36, roughness: .95 });
  box(g, skin, 0, 1.69, -.025, .43, .44, .43, 'kian-face');
  box(g, hair, 0, 1.89, .02, .47, .16, .46, 'kian-hair');
  box(g, skin, 0, 1.67, -.26, .15, .12, .10, 'kian-nose');
  for (const side of [-1, 1]) {
    box(g, faceDetail, side * .095, 1.746, -.248, .044, .022, .016, 'kian-eye');
    box(g, hair, side * .10, 1.789, -.248, .074, .018, .018, 'kian-brow');
  }
  box(g, faceDetail, 0, 1.565, -.248, .11, .015, .016, 'kian-mouth');
}

function dressMaraWorkwear(g: THREE.Group, fit: MaraGarmentFit, pivots: THREE.Group[],
  cloth: THREE.MeshStandardMaterial, shoes: THREE.MeshStandardMaterial): void {
  const shirt = new THREE.MeshStandardMaterial({ color: 0x929897, roughness: .95 });
  const seam = new THREE.MeshStandardMaterial({ color: 0x626969, roughness: .95 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x30383a, roughness: .96 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x9d9d8c, roughness: .68 });
  const p = (material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) =>
    maraPanel(g, fit, material, x, y, z, w, h, d, tilt);
  p(shirt, 0, 1.32, -.215, .24, .28, .04);
  for (const side of [-1, 1]) {
    p(cloth, side * .16, 1.41, -.235, .20, .16, .065, side * .30);
    p(dark, side * .21, 1.23, -.215, .19, .19, .035);
    p(cloth, side * .21, 1.30, -.239, .20, .055, .035);
    p(metal, side * .21, 1.29, -.26, .027, .025, .015);
    p(seam, side * .205, .96, -.217, .18, .022, .025, side * .13);
  }
  p(dark, .035, 1.09, -.215, .05, .54, .035);
  p(metal, .027, 1.085, -.239, .018, .52, .017);
  p(dark, 0, .795, 0, .68, .075, .42);
  for (const index of [0, 2]) box(pivots[index], dark, 0, -.405, 0, .22, .09, .29);
  for (const index of [1, 3]) {
    const leg = pivots[index];
    box(leg, shoes, 0, -.55, .005, .27, .23, .32);
    box(leg, dark, 0, -.746, -.075, .285, .028, .445);
    box(leg, seam, 0, -.635, -.264, .20, .027, .023);
    for (let i = 0; i < 3; i++) box(leg, metal, 0, -.49 - i * .04, -.161, .105, .012, .017);
  }
}

/** Skirt fabric has its own silhouette while the underlayer stays narrow at the knees. */
const skirtSilhouettes = new Set<ClothingOutfit['silhouette']>([
  'pinafore', 'wrap-skirt', 'cardigan-dress', 'club-skirt', 'slip-dress', 'wrap-dress', 'skirt-suit', 'satin-dress',
]);

/** Garment seams and panels are baked into the original rig, including moving cuffs and coat tails. */
function dressRetailOutfit(g: THREE.Group, outfit: ClothingOutfit, pivots: THREE.Group[],
  cloth: THREE.MeshStandardMaterial, trousers: THREE.MeshStandardMaterial, shoes: THREE.MeshStandardMaterial, maraFit?: MaraGarmentFit): void {
  const accent = new THREE.MeshStandardMaterial({ color: outfit.colors.trim, roughness: .88 });
  const shade = new THREE.MeshStandardMaterial({ color: new THREE.Color(outfit.colors.top).multiplyScalar(.68), roughness: .95 });
  const stitch = new THREE.MeshStandardMaterial({ color: new THREE.Color(outfit.colors.top).lerp(new THREE.Color(0xf3e4c9), .38), roughness: .95 });
  const ivory = new THREE.MeshStandardMaterial({ color: 0xdfdac8, roughness: .92 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xb6ac91, roughness: .6 });
  const [leftArm, leftLeg, rightArm, rightLeg] = pivots;
  const arms = [leftArm, rightArm], legs = [leftLeg, rightLeg];
  const p = (material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) => {
    if (maraFit) return maraPanel(g, maraFit, material, x, y, z, w, h, d, tilt);
    const part = box(g, material, x, y, z, w, h, d); part.rotation.z = tilt; return part;
  };
  const collar = (material: THREE.Material, width = .19, height = .13) => {
    p(material, -.15, 1.43, -.225, width, height, .075, -.26);
    p(material, .15, 1.43, -.225, width, height, .075, .26);
    p(material, 0, 1.455, .09, .48, .12, .31);
  };
  const cuffs = (material: THREE.Material, height = .10, width = .22) => {
    for (const arm of arms) box(arm, material, 0, -.405, 0, width, height, .29);
  };
  const pocket = (x: number, y: number, width = .18, height = .17, material: THREE.Material = cloth) => {
    p(material, x, y, -.235, width, height, .065);
    p(stitch, x, y + height / 2 - .016, -.274, width, .024, .014);
  };
  const placket = (material: THREE.Material = shade) => p(material, 0, 1.12, -.225, .047, .58, .035);
  const buttons = (x = .015, count = 3, y = 1.31, material: THREE.Material = metal) => {
    for (let i = 0; i < count; i++) p(material, x, y - i * .13, -.27, .035, .035, .025);
  };
  const hem = (material: THREE.Material, y = .82, h = .09, width = .70) => p(material, 0, y, 0, width, h, .43);
  const lapels = (material: THREE.Material, wide = .17, length = .30, open = .12) => {
    for (const side of [-1, 1]) p(material, side * open, 1.29, -.255, wide, length, .065, side * .35);
  };
  const tails = (length: number, width = .34) => {
    // One panel per hip keeps the walking vent open through every existing gait pose.
    for (const leg of legs) {
      box(leg, cloth, 0, -.03 - length / 2, -.015, width, length, .49);
      box(leg, shade, 0, -.03 - length, -.015, width, .025, .49);
    }
  };
  const sideStripe = (material: THREE.Material, width = .025) => {
    legs.forEach((leg, i) => box(leg, material, i === 0 ? -.135 : .135, -.32, 0, width, .58, .10));
  };
  const skirt = (material: THREE.Material, length: number, flare = .05, pleated = false) => {
    // A continuous waistband joins articulated panels. The hem follows each hip through walking,
    // running and the existing seated pose, instead of a rigid skirt swallowing the moving legs.
    p(material, 0, .805, 0, .71, .18, .46);
    for (const [index, leg] of legs.entries()) {
      for (let tier = 0; tier < 3; tier++) {
        const width = .37 + flare * (tier + 1) / 3;
        box(leg, material, 0, -.035 - length * (tier + .5) / 3, .005, width, length / 3 + .014, .47 + tier * .012);
        if (pleated) {
          for (const x of [-.12, .105]) box(leg, shade, x, -.035 - length * (tier + .5) / 3, -.237 - tier * .006,
            .024, length / 3 + .012, .018);
        }
      }
      box(leg, material, 0, -.035 - length, .005, .37 + flare, .028, .50);
      // A stitched outer edge identifies the walking overlap at ordinary gameplay scale.
      box(leg, stitch, index === 0 ? -.13 : .13, -.04 - length / 2, -.252, .018, length - .03, .018);
    }
  };
  const checked = (material: THREE.Material, y: number, height: number, z: number, width = .65) => {
    for (const x of [-.24, -.08, .08, .24]) p(material, x, y, z, .025, height, .018);
    for (let line = 0; line < 4; line++) p(material, 0, y - height / 2 + .055 + line * (height - .11) / 3, z - .005, width, .022, .018);
  };
  const belt = (material: THREE.Material, y = .84) => {
    p(material, 0, y, 0, .70, .06, .44);
    p(metal, -.015, y, -.246, .10, .075, .025);
  };
  const sole = outfit.storeId === 'vale-row' ? .025 : .045;
  for (const leg of legs) {
    box(leg, shade, 0, -.735, -.075, .285, sole, .45);
    // Toe seams and a heel make footwear read as footwear in the fitting room.
    box(leg, shoes, 0, -.64, -.255, .25, .045, .065);
    if (outfit.storeId === 'second-shift') {
      box(leg, shoes, 0, -.53, 0, .27, .23, .33);
      for (let i = 0; i < 3; i++) {
        box(leg, accent, 0, -.49 - i * .045, -.172, .12, .017, .018);
        box(leg, shade, 0, -.758, -.22 + i * .145, .285, .025, .085);
      }
    }
  }
  switch (outfit.silhouette) {
    case 'chore':
      collar(accent); placket(); buttons();
      pocket(-.19, 1.29, .20, .17); pocket(-.20, .96, .23, .20); pocket(.20, .96, .23, .20);
      p(accent, 0, 1.40, -.22, .14, .13, .035); cuffs(accent, .09);
      hem(shade, .805, .04);
      break;
    case 'denim':
      collar(cloth); placket(stitch); buttons(0, 4, 1.36);
      p(stitch, 0, 1.35, -.215, .65, .025, .025);
      p(stitch, 0, 1.34, .215, .65, .025, .025);
      for (const x of [-.18, .18]) {
        pocket(x, 1.22, .18, .18);
        p(accent, x, 1.29, -.278, .18, .055, .025, x < 0 ? -.08 : .08);
        p(stitch, x, 1.02, -.216, .022, .24, .025);
      }
      hem(shade); cuffs(stitch, .08);
      for (const leg of legs) box(leg, stitch, 0, -.57, 0, .26, .10, .31);
      break;
    case 'fisherman':
      p(cloth, 0, 1.48, 0, .46, .19, .39); p(accent, 0, 1.53, -.205, .47, .045, .045);
      for (const x of [-.24, -.12, 0, .12, .24]) p(stitch, x, 1.13, -.211, .022, .47, .025);
      for (const arm of arms) {
        box(arm, stitch, 0, .015, 0, .215, .085, .28);
        box(arm, accent, 0, -.40, 0, .225, .13, .29);
      }
      hem(accent, .82, .11);
      p(cloth, 0, 1.995, .015, .51, .20, .49);
      p(accent, 0, 1.935, .015, .53, .08, .51);
      p(cloth, 0, 2.115, .025, .40, .07, .39);
      break;
    case 'utility':
      p(cloth, 0, 1.10, -.01, .72, .73, .46); collar(shade, .15, .09); placket(accent);
      for (const x of [-.22, .22]) {
        pocket(x, 1.27, .23, .20, shade); pocket(x, .95, .25, .22);
        p(accent, x, 1.36, -.278, .23, .035, .035);
      }
      legs.forEach((leg, index) => {
        box(leg, trousers, index === 0 ? -.17 : .17, -.22, .02, .10, .23, .28);
        box(leg, accent, index === 0 ? -.18 : .18, -.13, -.01, .12, .045, .29);
      });
      cuffs(shade, .06); hem(shade, .77, .055, .73);
      break;
    case 'shearling':
      collar(accent, .25, .20);
      p(accent, 0, 1.09, -.221, .075, .55, .05); buttons(.015, 3);
      cuffs(accent, .14, .24); hem(accent, .81, .13);
      for (const side of [-1, 1]) p(shade, side * .21, 1.03, -.225, .16, .035, .045, side * .35);
      break;
    case 'waxed':
      collar(accent, .20, .13); tails(.19); placket(cloth); buttons();
      p(shade, .16, 1.31, -.23, .32, .24, .065);
      p(shade, 0, 1.32, .245, .69, .22, .05);
      for (const x of [-.21, .21]) { pocket(x, .93, .24, .22); p(accent, x, 1.035, -.277, .24, .045, .035); }
      cuffs(accent, .08); p(metal, .25, 1.36, -.279, .07, .035, .02);
      break;
    case 'track':
      p(cloth, 0, 1.48, 0, .43, .17, .37); placket(ivory); hem(accent, .82, .075);
      arms.forEach((arm, index) => {
        box(arm, accent, index === 0 ? -.105 : .105, -.18, 0, .045, .47, .28);
        box(arm, ivory, index === 0 ? -.129 : .129, -.18, .055, .018, .47, .045);
      });
      sideStripe(accent, .035); cuffs(accent, .08);
      p(ivory, -.18, 1.31, -.219, .13, .055, .025);
      break;
    case 'varsity':
      p(cloth, 0, 1.13, .012, .73, .70, .45); collar(shade, .15, .10);
      hem(shade, .82, .13, .74); hem(accent, .83, .028, .75);
      cuffs(shade, .13, .235); for (const arm of arms) box(arm, accent, 0, -.41, 0, .24, .025, .30);
      placket(accent); buttons(0, 4, 1.35, ivory);
      // An embroidered S built from three bars remains readable without a decal texture.
      for (const y of [1.34, 1.26, 1.18]) p(accent, -.21, y, -.248, .15, .037, .025);
      p(accent, -.267, 1.30, -.248, .035, .08, .025); p(accent, -.153, 1.22, -.248, .035, .08, .025);
      break;
    case 'hoodie':
      p(cloth, 0, 1.12, .015, .76, .79, .48);
      p(shade, 0, 1.49, .19, .61, .24, .30); p(cloth, 0, 1.53, .20, .54, .25, .26);
      for (const x of [-.12, .12]) { p(accent, x, 1.35, -.255, .027, .29, .025); p(ivory, x, 1.19, -.256, .036, .055, .029); }
      for (const side of [-1, 1]) p(shade, side * .12, .95, -.253, .22, .18, .07, side * -.07);
      p(accent, 0, 1.24, -.255, .21, .065, .02); hem(shade, .735, .085, .76); cuffs(shade, .13, .245);
      break;
    case 'biker':
      p(cloth, 0, 1.12, 0, .70, .69, .45);
      p(shade, -.07, 1.19, -.242, .33, .49, .045, -.20);
      p(accent, .065, 1.16, -.277, .026, .57, .022, -.27);
      lapels(shade, .21, .30, .16); collar(cloth, .20, .12);
      for (const side of [-1, 1]) { p(accent, side * .21, .99, -.26, .17, .024, .025, side * .30); p(accent, side * .23, 1.37, -.282, .045, .045, .025); }
      hem(shade, .81, .095); p(accent, -.12, .81, -.235, .12, .09, .035); cuffs(shade, .085);
      break;
    case 'colorblock':
      p(cloth, 0, 1.12, .015, .73, .73, .47);
      p(ivory, 0, 1.19, -.239, .73, .13, .025); p(ivory, 0, 1.19, .254, .73, .13, .025);
      p(accent, -.18, 1.34, -.239, .37, .16, .025); p(accent, -.18, 1.34, .254, .37, .16, .025);
      p(cloth, 0, 1.49, 0, .46, .19, .39); p(ivory, 0, 1.39, -.246, .035, .24, .025);
      arms.forEach((arm, index) => box(arm, index === 0 ? accent : ivory, 0, -.14, -.005, .225, .18, .285));
      p(shade, 0, .98, -.25, .45, .035, .035); cuffs(shade, .09); hem(shade, .78, .08, .74);
      for (const leg of legs) { box(leg, trousers, 0, -.26, -.165, .20, .19, .06); box(leg, ivory, 0, -.64, -.20, .28, .065, .12); }
      break;
    case 'flight':
      p(cloth, 0, 1.16, .02, .75, .65, .49); p(shade, 0, 1.46, .04, .56, .14, .43);
      hem(shade, .83, .14, .75); cuffs(shade, .14, .24); placket(accent);
      for (const x of [-.23, .23]) p(shade, x, 1.02, -.242, .17, .035, .045, x < 0 ? -.3 : .3);
      box(leftArm, shade, -.135, -.11, 0, .09, .23, .23); box(leftArm, accent, -.184, -.11, 0, .025, .18, .03);
      p(accent, -.2, 1.31, -.241, .16, .11, .025); p(ivory, -.2, 1.31, -.257, .10, .025, .015);
      for (const leg of legs) { box(leg, shoes, 0, -.54, 0, .27, .19, .33); box(leg, accent, 0, -.52, -.173, .12, .025, .02); }
      break;
    case 'tailored':
      p(accent, 0, 1.25, -.218, .29, .43, .035); lapels(cloth, .15, .34, .15);
      p(shade, 0, 1.25, -.257, .052, .28, .025); p(shade, 0, 1.40, -.257, .075, .065, .035);
      p(accent, -.23, 1.30, -.25, .11, .035, .025); buttons(.045, 2, 1.06, shade);
      for (const x of [-.23, .23]) p(shade, x, .94, -.22, .15, .025, .03);
      tails(.10); cuffs(cloth, .08);
      for (const arm of arms) box(arm, accent, 0, -.455, -.01, .205, .04, .28);
      break;
    case 'trench':
      tails(.40, .35); collar(cloth, .25, .15); lapels(cloth, .20, .30, .15);
      p(shade, .16, 1.31, -.24, .34, .23, .065); p(shade, 0, 1.31, .25, .72, .23, .055);
      p(accent, 0, .97, 0, .71, .075, .47); p(metal, .025, .97, -.255, .115, .095, .025);
      for (const side of [-1, 1]) {
        buttons(side * .12, 2, 1.24, shade); p(shade, side * .23, .82, -.25, .17, .028, .035, side * .18);
        box(arms[side < 0 ? 0 : 1], accent, 0, .055, 0, .22, .045, .29);
      }
      cuffs(accent, .075);
      break;
    case 'turtleneck':
      p(accent, 0, 1.21, -.22, .31, .48, .045); p(accent, 0, 1.49, 0, .36, .17, .34);
      lapels(cloth, .17, .36, .19); tails(.13); cuffs(cloth, .07);
      for (const x of [-.25, .25]) p(shade, x, .94, -.232, .13, .035, .035);
      p(ivory, -.23, 1.30, -.25, .10, .028, .025);
      for (const leg of legs) box(leg, accent, 0, -.64, -.23, .25, .035, .07);
      break;
    case 'double-breasted':
      p(cloth, 0, 1.10, -.015, .73, .75, .45); p(shade, .07, 1.08, -.245, .37, .56, .035);
      p(ivory, 0, 1.38, -.24, .19, .18, .035); lapels(cloth, .22, .34, .15);
      for (const side of [-1, 1]) {
        buttons(side * .125, 3, 1.19, accent);
        p(cloth, side * .22, 1.43, -.265, .17, .10, .07, side * -.30);
      }
      p(accent, -.25, 1.30, -.27, .09, .029, .025); tails(.13, .35); cuffs(cloth, .09);
      break;
    case 'evening':
      p(accent, 0, 1.22, -.221, .28, .46, .035); lapels(trousers, .17, .39, .16);
      p(trousers, 0, .94, -.222, .54, .105, .045);
      for (const side of [-1, 1]) p(trousers, side * .064, 1.40, -.27, .12, .065, .035, side * .14);
      p(shoes, 0, 1.40, -.29, .045, .055, .03);
      buttons(0, 3, 1.29, trousers); sideStripe(shoes, .035);
      for (const arm of arms) { box(arm, accent, 0, -.448, 0, .21, .05, .285); box(arm, metal, .105, -.44, -.06, .025, .035, .035); }
      tails(.08);
      break;
    case 'overcoat':
      p(cloth, 0, 1.10, .015, .76, .79, .49); tails(.48, .37);
      collar(shade, .25, .22); lapels(cloth, .23, .37, .19);
      p(accent, 0, 1.47, -.02, .47, .11, .43);
      p(accent, -.095, 1.12, -.283, .16, .59, .055);
      p(accent, .12, 1.22, -.279, .135, .39, .05);
      for (const x of [-.14, -.09, -.04]) p(shade, x, .81, -.284, .025, .065, .055);
      for (const side of [-1, 1]) p(shade, side * .27, .91, -.257, .14, .035, .035, side * .24);
      cuffs(shade, .08, .235); p(shade, 0, .94, .265, .54, .05, .03);
      break;
    case 'pinafore':
      p(accent, 0, 1.29, 0, .65, .38, .42);
      p(accent, 0, 1.47, 0, .34, .12, .34);
      p(cloth, 0, 1.14, -.238, .45, .43, .055);
      p(cloth, 0, 1.13, .23, .46, .42, .05);
      for (const x of [-.205, .205]) {
        p(cloth, x, 1.37, -.22, .085, .25, .05);
        p(cloth, x, 1.40, .22, .085, .22, .05);
        p(metal, x, 1.30, -.258, .046, .05, .025);
      }
      pocket(0, 1.075, .29, .18, shade);
      for (const x of [-.14, -.07, 0, .07, .14]) p(stitch, x, 1.16, -.275, .014, .34, .012);
      skirt(cloth, .39, .12); belt(shade, .89); cuffs(accent, .09);
      break;
    case 'wrap-skirt':
      collar(cloth, .18, .12); placket(stitch); buttons(0, 3, 1.31);
      pocket(-.19, 1.25, .18, .16); cuffs(stitch, .18, .235);
      skirt(trousers, .40, .065); belt(shade, .91);
      p(metal, -.24, .91, -.254, .10, .075, .035);
      for (const [index, leg] of legs.entries()) {
        box(leg, trousers, index === 0 ? -.12 : .12, -.15, -.26, .18, .20, .065);
        box(leg, accent, index === 0 ? -.12 : .12, -.08, -.299, .18, .035, .018);
      }
      p(cloth, -.09, .95, -.255, .15, .12, .055, -.28);
      p(cloth, .08, .94, -.255, .13, .15, .055, .23);
      break;
    case 'cardigan-dress':
      p(trousers, 0, 1.17, -.218, .34, .59, .045);
      p(trousers, 0, 1.43, -.19, .25, .09, .045);
      for (const side of [-1, 1]) {
        p(cloth, side * .245, 1.10, -.235, .19, .70, .075);
        p(accent, side * .148, 1.14, -.278, .036, .62, .03, side * -.08);
        pocket(side * .24, .94, .17, .19);
      }
      buttons(0, 4, 1.32, accent); skirt(trousers, .46, .11, true); cuffs(shade, .13);
      break;
    case 'overshirt':
      collar(cloth); checked(accent, 1.14, .57, -.218); checked(accent, 1.13, .55, .216);
      p(ivory, 0, 1.37, -.227, .18, .20, .035); placket(shade); buttons(0, 4, 1.30);
      for (const x of [-.20, .20]) { pocket(x, 1.25, .20, .18); p(accent, x, 1.30, -.279, .20, .035, .02); }
      for (const arm of arms) {
        box(arm, shade, 0, -.25, .144, .17, .20, .045);
        for (const y of [-.08, -.22, -.36]) box(arm, accent, 0, y, -.14, .205, .026, .025);
      }
      cuffs(shade, .095);
      for (const leg of legs) box(leg, accent, 0, -.57, 0, .27, .10, .32);
      break;
    case 'coverall':
      collar(cloth); placket(accent); belt(shade, .84); cuffs(accent, .17, .23);
      p(shade, 0, 1.40, -.223, .17, .17, .035);
      for (const x of [-.19, .19]) pocket(x, 1.23, .20, .19);
      p(accent, -.19, 1.34, -.277, .20, .05, .02);
      p(shade, -.19, 1.34, -.29, .12, .018, .012);
      for (const [index, leg] of legs.entries()) {
        box(leg, shade, 0, -.36, -.158, .22, .18, .045);
        box(leg, stitch, index === 0 ? -.13 : .13, -.26, -.03, .025, .49, .18);
      }
      box(rightLeg, accent, .15, -.12, .04, .045, .18, .16);
      box(rightLeg, accent, .17, -.20, .04, .07, .025, .16);
      break;
    case 'pea-coat':
      p(cloth, 0, 1.10, .012, .74, .75, .48); tails(.18, .355);
      collar(cloth, .27, .19); lapels(cloth, .24, .31, .17);
      p(accent, 0, 1.43, -.02, .38, .12, .38);
      p(accent, -.055, 1.25, -.279, .16, .31, .035);
      for (const x of [-.145, .145]) buttons(x, 3, 1.18, shade);
      for (const side of [-1, 1]) p(shade, side * .25, 1.02, -.26, .15, .035, .025, side * .47);
      cuffs(shade, .10, .235);
      break;
    case 'cropped-track':
      p(cloth, 0, 1.22, .01, .71, .49, .46); hem(shade, .96, .10, .71);
      p(accent, 0, 1.46, 0, .44, .13, .38); p(ivory, 0, 1.22, -.24, .035, .45, .025);
      p(accent, 0, 1.36, -.24, .70, .13, .025); p(accent, 0, 1.36, .25, .70, .13, .025);
      p(trousers, 0, .85, 0, .69, .22, .43); belt(trousers, .91); cuffs(shade, .12, .235); sideStripe(accent, .045);
      for (const [index, arm] of arms.entries()) box(arm, ivory, index ? .115 : -.115, -.18, 0, .035, .48, .27);
      for (const leg of legs) box(leg, ivory, 0, -.65, -.21, .29, .055, .16);
      break;
    case 'club-skirt':
      p(cloth, 0, 1.23, 0, .70, .49, .45); lapels(shade, .19, .27, .15);
      p(accent, .045, 1.21, -.259, .025, .44, .025, -.25);
      hem(shade, .98, .08); cuffs(shade, .09); skirt(trousers, .31, .10, true); p(trousers, 0, .895, 0, .69, .14, .43); belt(shade, .92);
      for (const [index, leg] of legs.entries()) {
        for (const y of [-.10, -.21, -.30]) box(leg, accent, 0, y, -.267, .40, .019, .014);
        for (const x of [-.10, .10]) box(leg, accent, x, -.19, -.270, .018, .29, .014);
        box(leg, shoes, 0, -.53, 0, .28, .24, .33);
        box(leg, accent, index ? .14 : -.14, -.51, -.02, .032, .075, .10);
      }
      break;
    case 'slip-dress':
      p(accent, 0, 1.39, 0, .65, .16, .41);
      p(cloth, 0, 1.13, -.025, .66, .55, .45);
      for (const x of [-.22, .22]) { p(cloth, x, 1.39, -.23, .065, .24, .045); p(cloth, x, 1.40, .21, .065, .22, .045); }
      p(stitch, 0, 1.365, -.258, .43, .022, .025);
      skirt(cloth, .44, .045); belt(shade, .91);
      p(metal, -.23, .91, -.245, .075, .07, .025);
      for (let i = 0; i < 3; i++) box(leftLeg, metal, -.12, -.10 - i * .09, -.27, .025, .025, .018);
      break;
    case 'rugby':
      p(cloth, 0, 1.12, .01, .73, .72, .46); collar(accent, .22, .15);
      p(accent, 0, 1.15, -.235, .73, .16, .025); p(accent, 0, 1.15, .247, .73, .16, .025);
      p(shade, 0, 1.28, -.235, .055, .26, .025); buttons(0, 2, 1.37, ivory);
      p(shade, -.22, 1.33, -.235, .145, .16, .035);
      for (const y of [1.38, 1.33, 1.28]) p(accent, -.22, y, -.259, .075, .018, .02);
      for (const x of [-.258, -.182]) p(accent, x, 1.33, -.259, .017, .10, .02);
      for (const arm of arms) box(arm, accent, 0, -.19, 0, .22, .15, .285);
      hem(shade, .785, .055); cuffs(shade, .10);
      break;
    case 'coach':
      p(cloth, 0, 1.11, .012, .74, .74, .47); collar(cloth, .21, .14);
      placket(shade); buttons(0, 4, 1.35, ivory); hem(shade, .76, .055, .74); cuffs(shade, .08);
      for (const side of [-1, 1]) {
        p(shade, side * .235, .99, -.245, .18, .033, .025, side * .28);
        p(accent, side * .25, .75, -.258, .025, .16, .025, side * .13);
        p(ivory, side * .265, .665, -.258, .035, .045, .028);
      }
      p(accent, -.20, 1.30, -.245, .18, .055, .025);
      // Three stitched bars are the shop's original radio-wave mark, repeated on the back.
      for (const [index, width] of [.42, .54, .35].entries()) p(accent, 0, 1.30 - index * .09, .255, width, .035, .025);
      legs.forEach((leg, index) => { box(leg, trousers, index ? .15 : -.15, -.23, .015, .08, .22, .27); box(leg, shoes, 0, -.54, 0, .27, .19, .33); });
      break;
    case 'bowling':
      collar(cloth, .23, .16);
      for (const x of [-.19, .19]) { p(accent, x, 1.12, -.217, .14, .62, .035); p(stitch, x - .075, 1.12, -.24, .016, .62, .02); }
      placket(shade); buttons(0, 4, 1.30, accent); pocket(-.19, 1.25, .17, .16, accent);
      p(cloth, -.19, 1.30, -.277, .17, .027, .018); hem(shade, .80, .035);
      for (const arm of arms) box(arm, accent, 0, -.16, 0, .22, .04, .285);
      for (const leg of legs) { box(leg, accent, 0, -.636, -.18, .24, .07, .20); box(leg, shade, 0, -.634, -.255, .25, .055, .055); }
      break;
    case 'wrap-dress':
      p(shade, 0, 1.40, -.219, .18, .15, .03);
      p(cloth, -.075, 1.21, -.23, .43, .43, .065, -.12);
      p(accent, .005, 1.25, -.275, .025, .40, .02, -.43);
      skirt(cloth, .45, .055); belt(shade, .985);
      p(accent, -.21, .985, -.255, .13, .065, .035);
      p(accent, -.255, .88, -.27, .055, .23, .025, -.14);
      p(accent, -.17, .89, -.27, .055, .20, .025, .16);
      for (const arm of arms) box(arm, shade, 0, -.25, 0, .215, .055, .285);
      break;
    case 'skirt-suit':
      p(accent, 0, 1.27, -.219, .26, .37, .035); lapels(cloth, .15, .30, .15);
      for (const x of [-.23, .23]) p(shade, x, 1.01, -.235, .15, .025, .03);
      buttons(.025, 2, 1.10, metal); skirt(trousers, .40, .01);
      p(accent, 0, 1.45, 0, .35, .09, .34);
      p(accent, -.055, 1.34, -.255, .12, .18, .04, -.25);
      p(ivory, .055, 1.35, -.257, .09, .17, .045, .25);
      cuffs(cloth, .085); for (const arm of arms) box(arm, accent, 0, -.45, 0, .205, .045, .28);
      break;
    case 'satin-dress':
      p(cloth, 0, 1.19, 0, .66, .57, .42);
      p(stitch, 0, 1.465, -.22, .60, .028, .03);
      skirt(cloth, .55, .12); belt(shade, 1.01);
      p(accent, -.08, 1.01, -.25, .15, .07, .035); p(metal, -.08, 1.01, -.274, .055, .065, .025);
      p(accent, 0, 1.39, .225, .78, .17, .09);
      for (const [index, arm] of arms.entries()) {
        box(arm, accent, 0, -.01, .045, .27, .17, .32);
        box(arm, accent, index ? .03 : -.03, -.16, .15, .22, .30, .10);
      }
      box(leftArm, metal, 0, -.405, 0, .205, .035, .235);
      break;
    case 'knit-polo':
      collar(cloth, .18, .12); p(shade, 0, 1.32, -.221, .065, .25, .035); buttons(0, 3, 1.42, accent);
      for (const x of [-.25, -.15, .15, .25]) p(stitch, x, 1.10, -.215, .014, .47, .018);
      belt(shoes, .82); hem(shade, .87, .045, .67);
      for (const arm of arms) box(arm, shade, 0, -.16, 0, .22, .045, .285);
      for (const leg of legs) {
        for (const x of [-.06, .06]) box(leg, shade, x, -.16, -.158, .02, .28, .018);
        box(leg, accent, 0, -.635, -.18, .25, .04, .10); box(leg, shade, 0, -.636, -.18, .09, .042, .04);
      }
      break;
    case 'waistcoat':
      p(accent, 0, 1.26, -.22, .32, .43, .04); collar(accent, .19, .13);
      p(new THREE.MeshStandardMaterial({ color: 0x74434b, roughness: .84 }), 0, 1.28, -.259, .06, .33, .03);
      for (const side of [-1, 1]) {
        p(cloth, side * .225, 1.13, -.24, .23, .60, .075);
        p(cloth, side * .12, 1.27, -.256, .18, .30, .07, side * .29);
        p(cloth, side * .13, .86, -.24, .24, .17, .065, side * .10);
        p(shade, side * .21, 1.03, -.285, .15, .025, .025);
      }
      buttons(.015, 5, 1.29, metal); belt(shoes, .79); cuffs(accent, .13, .23);
      for (let i = 0; i < 5; i++) p(metal, .06 + i * .04, 1.02 - Math.sin(i / 4 * Math.PI) * .055, -.294, .045, .018, .018);
      p(shade, 0, 1.25, .221, .60, .025, .025);
      break;
    case 'car-coat':
      p(cloth, 0, 1.10, .012, .75, .78, .48); tails(.29, .36); collar(shade, .26, .19);
      p(shade, 0, 1.12, -.252, .065, .58, .035);
      p(cloth, .055, 1.10, -.277, .085, .60, .025);
      for (const side of [-1, 1]) p(shade, side * .25, .99, -.25, .18, .035, .03, side * .25);
      p(accent, -.06, 1.39, -.28, .18, .40, .055);
      for (let i = 0; i < 4; i++) p(shade, -.06, 1.53 - i * .09, -.315, .18, .022, .018);
      p(shade, -.07, 1.39, -.315, .025, .40, .018); cuffs(shoes, .15, .23);
      for (const arm of arms) box(arm, shoes, 0, -.50, -.02, .20, .16, .215);
      p(shade, 0, 1.00, .261, .67, .055, .025);
      break;
  }
  // Construction-only materials without a used panel have no baked owner.
  const used = new Set<THREE.Material>();
  g.traverse(object => { if (object instanceof THREE.Mesh) used.add(object.material as THREE.Material); });
  for (const material of [accent, shade, stitch, ivory, metal, trousers]) if (!used.has(material)) material.dispose();
}

export type StreetWardrobe = 'slicker' | 'clinic' | 'fighter' | 'headphones' | 'coat' | 'overalls' | 'apron' | 'suit' | 'bomber' | 'hood';

/** Segment finished sleeves, trims and gloves together before baking them.
 * Preserve the original four limb indices and keep every voxel panel rigid.
 * Arm proportions provide .32 m per segment without enlarging the hands. */
function articulateCharacterArms(pivots: THREE.Group[]): void {
  const armLengthScale = 1.28, elbowY = -.25, palmY = -.50;
  for (const index of [0, 2]) {
    const arm = pivots[index], side = index === 0 ? 'left' : 'right';
    const parts = arm.children.filter((part): part is THREE.Mesh => part instanceof THREE.Mesh);
    const palmZ = parts.find(part => Math.abs(part.position.y - palmY) < .001)?.position.z ?? -.02;
    const forearm = new THREE.Group(); forearm.name = `${side}-forearm`; forearm.position.y = elbowY * armLengthScale;
    const hand = new THREE.Group(); hand.name = `${side}-hand`; hand.position.set(0, (palmY - elbowY) * armLengthScale, palmZ);
    arm.add(forearm); forearm.add(hand); pivots.push(forearm, hand);
    for (const part of parts) {
      const { x, y, z } = part.position;
      // Palms and gloves keep their volume and turn around the grip center.
      if (y <= -.485) {
        hand.add(part); part.position.set(x, (y - palmY) * armLengthScale, z - palmZ);
        continue;
      }
      // All authored sleeve panels are axis-aligned construction cubes. Keep
      // future custom accessories rigid instead of clipping arbitrary geometry.
      if (part.geometry !== cube || part.rotation.x || part.rotation.y || part.rotation.z) {
        if (y < elbowY) {
          forearm.add(part); part.position.set(x, (y - elbowY) * armLengthScale, z);
        } else part.position.y *= armLengthScale;
        continue;
      }
      const bottom = y - part.scale.y / 2, top = y + part.scale.y / 2;
      const addSegment = (low: number, high: number, lower: boolean) => {
        if (high - low < 1e-6) return;
        const segment = part.clone(false);
        segment.scale.y = (high - low) * armLengthScale;
        segment.position.set(x, ((high + low) / 2 - (lower ? elbowY : 0)) * armLengthScale, z);
        (lower ? forearm : arm).add(segment);
      };
      addSegment(bottom, Math.min(top, elbowY), true);
      addSegment(Math.max(bottom, elbowY), top, false);
      part.removeFromParent();
    }
  }
}

/** Identity is explicit: legacy contacts also use the default costume variant. */
export function createCharacterMesh(color = 0xbda16b, variant: 'mara' | 'guard' | 'officer' | 'patrol' | 'worker' | 'civilian' = 'mara', wardrobe?: StreetWardrobe, skinTone = 0xc59a7d, outfit?: ClothingOutfit, identity?: 'mara' | 'kian', policeAgency?: PoliceAgency): THREE.Group {
  const g = new THREE.Group(); g.name = 'character';
  const maraFit = identity === 'mara' ? maraGarmentFit(outfit) : undefined;
  const uniformAgency = variant === 'patrol' ? policeAgency ?? 'city' : undefined;
  const uniform = uniformAgency ? policeUniformPalette(uniformAgency) : undefined;
  const cloth = new THREE.MeshStandardMaterial({ color: uniform?.shirt ?? outfit?.colors.top ?? color, roughness: 0.92 });
  const trousers = new THREE.MeshStandardMaterial({ color: uniform?.trousers ?? outfit?.colors.trousers ?? (maraFit ? 0x2a3337 : 0x273b40), roughness: 0.9 });
  const footwear = outfit || maraFit ? new THREE.MeshStandardMaterial({ color: outfit?.colors.shoes ?? 0x302c29, roughness: .8 }) : rubber;
  const sleeve = outfit && ['utility', 'varsity', 'pinafore', 'slip-dress', 'waistcoat'].includes(outfit.silhouette)
    ? new THREE.MeshStandardMaterial({ color: outfit.colors.trim, roughness: .9 }) : cloth;
  const skin = new THREE.MeshStandardMaterial({ color: skinTone, roughness: 0.94 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x302b2a, roughness: 0.95 });
  const pivots: THREE.Group[] = [];
  const skirted = !!outfit && skirtSilhouettes.has(outfit.silhouette);
  const cropped = outfit?.silhouette === 'cropped-track' || outfit?.silhouette === 'club-skirt';
  const legCloth = skirted ? new THREE.MeshStandardMaterial({ color: 0x303038, roughness: .94 }) : trousers;
  const torsoBottom = cropped ? .95 : .77;
  if (maraFit) {
    maraPanel(g, maraFit, cloth, 0, (1.47 + torsoBottom) / 2, 0, .66, 1.47 - torsoBottom, .4, 0, 'torso');
    createMaraHead(g, skin, hair);
  } else {
    box(g, cloth, 0, (1.47 + torsoBottom) / 2, 0, .66, 1.47 - torsoBottom, .4, 'torso');
    if (identity === 'kian') createKianHead(g, skin, hair);
    else {
      box(g, skin, 0, 1.69, -0.025, 0.43, 0.44, 0.43);
      box(g, hair, 0, 1.89, 0.02, 0.47, 0.16, 0.46);
      if (variant === 'mara') {
        box(g, hair, 0, 1.68, 0.2, 0.44, 0.36, 0.12);
        box(g, hair, 0, 1.48, 0.26, 0.22, 0.24, 0.17);
      }
      box(g, skin, 0, 1.67, -0.26, 0.15, 0.12, 0.1);
    }
  }
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(side * .42 * (maraFit?.shoulder ?? 1), 1.32, 0); arm.name = side < 0 ? 'left-arm' : 'right-arm';
    const shortSleeve = !!outfit && ['bowling', 'knit-polo', 'slip-dress', 'wrap-dress'].includes(outfit.silhouette);
    if (outfit?.silhouette === 'satin-dress') box(arm, skin, 0, -.20, 0, .20, .53, .25);
    else if (shortSleeve) {
      box(arm, skin, 0, -.30, 0, .19, .35, .24);
      const length = outfit?.silhouette === 'wrap-dress' ? .38 : .29;
      box(arm, sleeve, 0, .065 - length / 2, 0, .215, length, .28);
    } else box(arm, sleeve, 0, -.20, 0, outfit?.silhouette === 'hoodie' ? .23 : .20, .53, .27);
    box(arm, skin, 0, -0.5, -0.02, 0.19, 0.15, 0.2); g.add(arm);
    if (wardrobe === 'fighter') {
      const wrap = new THREE.MeshStandardMaterial({color:0xdbcba9,roughness:.95});
      box(arm,wrap,0,-.44,-.02,.218,.17,.22);
      box(arm,skin,0,-.265,-.002,.205,.19,.27);
    }
    pivots.push(arm);
    const leg = new THREE.Group(); leg.position.set(side * (maraFit ? .17 : .18), .78, 0); leg.name = side < 0 ? 'left-leg' : 'right-leg';
    if (skirted) {
      box(leg, legCloth, 0, -.32, 0, .205, .62, .255);
    } else if (maraFit) {
      const loose = outfit && ['hoodie', 'utility', 'cropped-track', 'rugby', 'coach'].includes(outfit.silhouette);
      box(leg, trousers, 0, -.17, 0, loose ? .32 : .285, .32, .31);
      box(leg, trousers, 0, -.47, 0, loose ? .29 : .245, .32, .29);
    } else box(leg, trousers, 0, -.32, 0, outfit && ['hoodie', 'cropped-track', 'rugby'].includes(outfit.silhouette) ? .30 : outfit && ['utility', 'coach'].includes(outfit.silhouette) ? .28 : .25, .62, .30);
    box(leg, footwear, 0, -0.67, -0.075, 0.28, 0.16, 0.44); g.add(leg);
    pivots.push(leg);
  }
  if (maraFit && !outfit) dressMaraWorkwear(g, maraFit, pivots, cloth, footwear);
  if (variant === 'mara') {
    const bag = new THREE.MeshStandardMaterial({ color: 0x61483c, roughness: 0.9 });
    box(g, bag, maraFit ? .39 : outfit ? .43 : .4, .88, .09, .26, .4, .42);
    if (maraFit) {
      box(g, bag, .025, 1.15, outfit ? -.29 : -.25, .055, .84, .04).rotation.z = .54;
      const fob = new THREE.MeshStandardMaterial({ color: 0xb9473b, roughness: .9 });
      const key = new THREE.MeshStandardMaterial({ color: 0xb3ad92, roughness: .65 });
      box(g, key, -.257, .899, -.239, .045, .013, .019);
      box(g, key, -.274, .877, -.239, .011, .045, .019);
      box(g, key, -.240, .877, -.239, .011, .045, .019);
      box(g, fob, -.265, .813, -.245, .065, .125, .028, 'mara-red-key-fob').rotation.z = -.1;
      box(g, key, -.22, .798, -.251, .023, .115, .019);
      box(g, key, -.207, .764, -.251, .025, .025, .019);
    } else if (outfit) box(g, bag, .025, 1.15, -.32, .065, .88, .04).rotation.z = .58;
    else box(g, bag, .13, 1.18, -.212, .08, .66, .045);
  } else if (variant === 'guard') {
    const vest = new THREE.MeshStandardMaterial({ color: 0x253a45, roughness: .9 });
    const badge = new THREE.MeshStandardMaterial({ color: 0xd8bd75, roughness: .65 });
    box(g, vest, 0, 1.14, -.025, .7, .6, .47);
    box(g, vest, 0, 2.01, -.04, .53, .17, .52);
    box(g, vest, 0, 1.96, -.25, .55, .06, .24);
    box(g, badge, -.19, 1.3, -.27, .13, .16, .035);
    box(g, badge, 0, .84, -.235, .13, .09, .045);
  } else if (variant === 'patrol') {
    dressPoliceCharacter(g, uniformAgency!, pivots, box);
  } else if (variant === 'officer') {
    // Blue Room plain clothes: a rain coat over a municipal-blue shirt, the badge on the belt.
    const coat = new THREE.MeshStandardMaterial({ color, roughness: .86 });
    const shirt = new THREE.MeshStandardMaterial({ color: 0x8fa9c4, roughness: .8 });
    const badge = new THREE.MeshStandardMaterial({ color: 0xc9d1d6, roughness: .45, metalness: .6 });
    box(g, coat, 0, 1.1, .005, .72, .74, .47);
    box(g, coat, -.2, 1.42, -.2, .2, .12, .1);
    box(g, coat, .2, 1.42, -.2, .2, .12, .1);
    box(g, shirt, 0, 1.4, -.235, .17, .16, .035);
    box(g, badge, .17, .84, -.245, .1, .09, .03);
  } else if (variant === 'worker') {
    const vest = new THREE.MeshStandardMaterial({ color: 0xcf9c44, roughness: .92 });
    const reflector = new THREE.MeshStandardMaterial({ color: 0xd4e4c3, roughness: .55 });
    box(g, vest, 0, 1.14, -.025, .7, .61, .48);
    box(g, reflector, 0, 1.02, -.28, .69, .1, .025);
    box(g, reflector, 0, 1.02, .225, .69, .1, .025);
    box(g, reflector, -.2, 1.28, -.28, .09, .38, .025);
    box(g, reflector, .2, 1.28, -.28, .09, .38, .025);
    box(g, vest, 0, 2.01, -.03, .59, .1, .59);
    box(g, vest, 0, 2.11, 0, .45, .2, .44);
  }
  if (wardrobe) {
    const trim = new THREE.MeshStandardMaterial({color:0xd9cfad,roughness:.84});
    if (wardrobe === 'slicker' || wardrobe === 'overalls') {
      box(g,cloth,0,2.005,0,.54,.17,.50); box(g,cloth,0,1.952,-.20,.55,.069,.34);
      const bands = wardrobe === 'slicker' ? trim : trousers;
      for (const x of [-.20,.20]) box(g,bands,x,1.28,-.212,.08,.37,.043);
      box(g,bands,0,.99,-.214,.63,.12,.05);
    } else if (wardrobe === 'clinic') {
      box(g,trim,0,1.10,-.211,.62,.60,.05); box(g,trousers,.18,1.25,-.246,.13,.14,.026);
      box(g,cloth,0,1.95,0,.49,.13,.47);
    } else if (wardrobe === 'headphones') {
      for(const x of [-.246,.246]) { box(g,trousers,x,1.72,0,.12,.25,.23); box(g,trim,x,1.74,0,.132,.08,.17); }
      box(g,trousers,0,1.994,0,.49,.067,.095);
    } else if (wardrobe === 'coat') {
      box(g,cloth,0,.86,.015,.71,.31,.46);
      for(const x of [-.18,.18]) box(g,trim,x,1.40,-.215,.19,.11,.07);
      box(g,trim,.24,1.17,-.213,.135,.03,.033);
    } else if (wardrobe === 'suit') {
      box(g, trim, 0, 1.28, -.214, .24, .4, .04);
      box(g, trousers, 0, 1.24, -.245, .065, .31, .035);
      for (const x of [-.15, .15]) box(g, cloth, x, 1.31, -.235, .13, .31, .08);
      box(g, trim, -.21, 1.32, -.28, .11, .035, .03);
      box(g, trousers, 0, .83, 0, .68, .08, .43);
    } else if (wardrobe === 'bomber') {
      box(g, cloth, 0, 1.13, .025, .72, .67, .46);
      box(g, trousers, 0, .82, .01, .72, .12, .46);
      box(g, trousers, 0, 1.46, .045, .55, .12, .43);
      box(g, trim, 0, 1.15, -.219, .035, .48, .03);
      box(g, trim, -.2, 1.29, -.222, .13, .085, .025);
    } else if (wardrobe === 'hood') {
      box(g, cloth, 0, 1.71, .19, .56, .43, .22);
      box(g, cloth, 0, 1.99, .04, .54, .16, .51);
      for (const x of [-.255, .255]) box(g, cloth, x, 1.77, -.015, .075, .34, .40);
      for (const x of [-.1, .1]) box(g, trim, x, 1.35, -.219, .025, .23, .025);
      box(g, trousers, 0, 1.02, -.226, .36, .14, .035);
    } else if (wardrobe === 'apron') {
      box(g,trim,0,1.01,-.218,.56,.73,.052); box(g,cloth,0,.94,-.25,.33,.14,.024);
    } else {
      box(g,trim,0,.86,0,.68,.115,.41); box(g,cloth,-.18,.83,-.225,.095,.14,.04);
    }
  }
  if (outfit) dressRetailOutfit(g, outfit, pivots, cloth, trousers, footwear, maraFit);
  if (maraFit) {
    // Adapt each attached cuff, pocket, shoe and coat tail with its limb before making the bones.
    // The rig itself stays at unit scale, so walking, weapon and seated poses share one contract.
    for (let index = 0; index < pivots.length; index++) {
      const width = index % 2 === 0 ? maraFit.arm : maraFit.leg;
      for (const child of pivots[index].children) if (child instanceof THREE.Mesh) {
        child.position.x *= width; child.scale.x *= width;
        child.position.z *= maraFit.depth; child.scale.z *= maraFit.depth;
      }
    }
  }
  if (identity) g.userData.characterIdentity = identity;
  articulateCharacterArms(pivots);
  const [root, leftArm, leftLeg, rightArm, rightLeg, leftForearm, leftHand, rightForearm, rightHand] = bakeModel(g, new Set(), pivots);
  g.userData.characterRig = { root, leftArm, rightArm, leftForearm, rightForearm, leftHand, rightHand, leftLeg, rightLeg } satisfies CharacterRig;
  return g;
}
