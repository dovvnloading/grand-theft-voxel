import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CIVIC_TUNING } from '../civic-content';
import type { CivicCrew } from '../core/civic-types';
import type { GameState, NpcState, Vec2 } from '../core/types';
import type { crimeAppearance } from './crime-actors';
import { streetWorkGroundHeight } from './civic-ground';

export interface ServiceRig {
  root: THREE.Bone;
  leftArm: THREE.Bone; rightArm: THREE.Bone;
  leftForearm: THREE.Bone; rightForearm: THREE.Bone;
  leftHand: THREE.Bone; rightHand: THREE.Bone;
  leftLeg: THREE.Bone; rightLeg: THREE.Bone;
}
type Block = readonly [number, number, number, number, number, number, number];
const NAVY = 0x35425b, RUST = 0xb75e3e, WHITE = 0xe1e5e7, SILVER = 0xb9c1cc, DARK = 0x272b34;
const SKIN = [0x9f6e52, 0xc59a7d, 0x895d48, 0xd6a984, 0xb68868, 0x76513e];
const TOOL_REACH = .355;
const workGrip = new THREE.Vector3(), workDirection = new THREE.Vector3(), workPole = new THREE.Vector3();
const workElbow = new THREE.Vector3(), workRest = new THREE.Vector3(), workFore = new THREE.Vector3();
const workUpper = new THREE.Quaternion(), workLower = new THREE.Quaternion(), workInverse = new THREE.Quaternion();
const workWrist = new THREE.Quaternion(), workTwist = new THREE.Quaternion(), workUp = new THREE.Vector3(0, 1, 0);
const sprayDirection = new THREE.Vector3(), sprayGrip = new THREE.Vector3();

/** Character boots extend to .03 above their body origin. A forward lean
 * lowers the front toe, so leg shortening alone does not keep soles planted. */
function plantServiceFeet(rig: ServiceRig): void {
  const sole = .78 - .75 * rig.leftLeg.scale.y, pitch = rig.root.rotation.x;
  rig.root.position.y = .03 - (sole * Math.cos(pitch) + .295 * Math.sin(pitch));
}

/** Fixed-length arms meet the controller face; only the wrist turns the tool. */
function poseControllerTool(body: THREE.Group, rig: ServiceRig, actor: NpcState, cabinet: Vec2, time: number, reduced: boolean): void {
  rig.root.rotation.x = -.13;
  plantServiceFeet(rig);
  const distance = Math.max(.01, Math.hypot(cabinet.x - actor.x, cabinet.z - actor.z));
  workDirection.set((cabinet.x - actor.x) / distance, 0, (cabinet.z - actor.z) / distance);
  workGrip.set(cabinet.x, streetWorkGroundHeight(cabinet.x, cabinet.z) + 1.03, cabinet.z)
    .addScaledVector(workDirection, -.28 - TOOL_REACH);
  body.updateWorldMatrix(true, true);
  rig.root.worldToLocal(workGrip);
  rig.root.getWorldQuaternion(workInverse).invert();
  workDirection.applyQuaternion(workInverse);
  workWrist.setFromUnitVectors(workUp, workDirection);
  workTwist.setFromAxisAngle(workUp, reduced ? 0 : Math.sin(time * 3.3) * .16);
  workWrist.multiply(workTwist);
  reachServiceHand(rig.rightArm, rig.rightForearm, rig.rightHand, .62);
}

/** Solve in the root bone's space; the original two segment lengths remain rigid. */
function reachServiceHand(arm: THREE.Bone, forearm: THREE.Bone, hand: THREE.Bone, poleX: number): void {
  const upper = forearm.position.length(), lower = hand.position.length();
  workDirection.copy(workGrip).sub(arm.position);
  const reach = THREE.MathUtils.clamp(workDirection.length(), Math.abs(upper - lower) + .00001, upper + lower - .00001);
  workDirection.normalize();
  const along = (upper * upper - lower * lower + reach * reach) / (2 * reach);
  const bend = Math.sqrt(Math.max(0, upper * upper - along * along));
  workPole.set(poleX, -1, .16).addScaledVector(workDirection, -workPole.dot(workDirection)).normalize();
  workElbow.copy(arm.position).addScaledVector(workDirection, along).addScaledVector(workPole, bend);
  workRest.copy(forearm.position).normalize();
  workFore.copy(workElbow).sub(arm.position).normalize();
  workUpper.setFromUnitVectors(workRest, workFore);
  workFore.copy(arm.position).addScaledVector(workDirection, reach).sub(workElbow).normalize();
  workRest.copy(hand.position).normalize();
  workLower.setFromUnitVectors(workRest, workFore);
  arm.quaternion.copy(workUpper);
  forearm.quaternion.copy(workInverse.copy(workUpper).invert()).multiply(workLower);
  hand.quaternion.copy(workInverse.copy(workLower).invert()).multiply(workWrist);
}

export function civicCrew(state: GameState, id: string): CivicCrew | undefined {
  if (!id.startsWith('civic-crew-')) return undefined;
  for (const scene of state.civic?.scenes ?? []) {
    const member = scene.crew.find(member => member.id === id);
    if (member) return member;
  }
  return undefined;
}

export function civicActorLook(state: GameState, id: string): (ReturnType<typeof crimeAppearance> & { color: number }) | undefined {
  const member = civicCrew(state, id);
  if (!member) return undefined;
  const seed = Array.from(id).reduce((hash, letter) => Math.imul(hash, 31) + letter.charCodeAt(0) >>> 0, 17);
  // Own uniforms avoid borrowing a mission NPC's costume, weapon or allegiance.
  return { variant: 'civilian', wardrobe: undefined, color: NAVY, skin: SKIN[seed % SKIN.length] };
}

/** An articulated attachment is one draw, regardless of the number of tailored panels. */
function blocks(parent: THREE.Object3D, parts: readonly Block[]): THREE.Mesh {
  const pieces = parts.map(([color, x, y, z, w, h, d]) => {
    const geometry = new THREE.BoxGeometry(w, h, d); geometry.translate(x, y, z);
    const count = geometry.getAttribute('position').count, colors = new Float32Array(count * 3), tint = new THREE.Color(color);
    for (let i = 0; i < count; i++) tint.toArray(colors, i * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geometry;
  });
  const geometry = mergeGeometries(pieces, false)!;
  for (const piece of pieces) piece.dispose();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86 }));
  mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh;
}

export function dressCivicActor(body: THREE.Group, member: CivicCrew): void {
  const rig = body.userData.characterRig as ServiceRig | undefined;
  if (!rig || body.userData.civicEquipment) return;
  const officer = member.role === 'officer';
  blocks(rig.root, officer ? [
    [DARK, 0, .84, 0, .69, .10, .44], [SILVER, -.18, 1.31, -.225, .12, .15, .035],
    [SILVER, .17, 1.32, -.225, .17, .035, .03], [DARK, .24, .9, -.23, .12, .22, .10],
    [DARK, -.22, 1.12, -.24, .13, .22, .08], [DARK, -.22, 1.31, -.24, .025, .19, .025],
    [NAVY, 0, 2.01, -.015, .54, .16, .51], [DARK, 0, 1.96, -.24, .55, .055, .24],
    [SILVER, 0, 2.02, -.278, .10, .11, .025],
  ] : [
    [RUST, 0, 1.13, .01, .72, .67, .46], [NAVY, 0, 1.16, -.245, .08, .59, .025],
    [WHITE, 0, 1.01, -.246, .73, .085, .035], [WHITE, 0, 1.01, .254, .73, .085, .035],
    [WHITE, -.20, 1.28, -.246, .08, .39, .035], [WHITE, .20, 1.28, -.246, .08, .39, .035],
    [WHITE, -.20, 1.28, .254, .08, .39, .035], [WHITE, .20, 1.28, .254, .08, .39, .035],
    [NAVY, 0, .82, 0, .72, .10, .46], [DARK, .25, .83, .06, .15, .22, .25],
    [member.role === 'technician' ? WHITE : NAVY, 0, 2.01, -.015, .59, .09, .59],
    [member.role === 'technician' ? WHITE : NAVY, 0, 2.10, .01, .47, .16, .46],
  ]);
  for (const leg of [rig.leftLeg, rig.rightLeg]) blocks(leg, [[NAVY, 0, -.30, .01, .26, .61, .32]]);
  const tool = new THREE.Group(), papers = new THREE.Group();
  tool.name = 'civic-hand-tool'; papers.name = 'traffic-stop-clipboard';
  if (member.role === 'technician') blocks(tool, [[RUST, 0, -.025, 0, .09, .18, .09], [SILVER, 0, .21, 0, .035, .29, .035]]);
  if (officer) blocks(papers, [[DARK, 0, .02, -.08, .32, .035, .44], [WHITE, 0, .045, -.08, .28, .012, .37], [SILVER, 0, .055, -.23, .10, .025, .04]]);
  rig.rightHand.add(tool); rig.leftHand.add(papers);
  body.userData.civicEquipment = { tool, papers };
}

export function poseCivicActor(body: THREE.Group, actor: NpcState, member: CivicCrew, time: number, reduced: boolean, cabinet?: Vec2): void {
  const rig = body.userData.characterRig as ServiceRig | undefined;
  const equipment = body.userData.civicEquipment as { tool: THREE.Group; papers: THREE.Group } | undefined;
  if (!rig || !equipment) return;
  const able = actor.health > 0 && actor.mode !== 'riding' && actor.mode !== 'downed' && actor.stunTimer <= 0 && !actor.reaction;
  equipment.tool.visible = able && member.role === 'technician' && member.working;
  equipment.papers.visible = able && member.role === 'officer' && member.working;
  if (!able) return;
  if (member.task === 'lift') {
    const progress = THREE.MathUtils.clamp(1 - member.timer / CIVIC_TUNING.pickupSeconds, 0, 1), bend = Math.sin(progress * Math.PI);
    rig.root.rotation.x = -.22 * bend;
    rig.leftLeg.scale.y = rig.rightLeg.scale.y = 1 - .3 * bend;
    plantServiceFeet(rig);
    rig.rightArm.rotation.set(.35 + .55 * bend, 0, -.13); rig.rightForearm.rotation.x = -.12;
  } else if (member.carrying) {
    const load = member.task === 'load' ? THREE.MathUtils.smoothstep(1 - member.timer / CIVIC_TUNING.loadSeconds, 0, .7) : 0;
    rig.rightArm.rotation.set(.28 + 1.1 * load, -.05, -.12); rig.rightForearm.rotation.x = -.14 - load * .28;
    if (load > 0) { rig.leftArm.rotation.x = .55 + load * .7; rig.leftForearm.rotation.x = -.3; }
  } else if (member.working) {
    const beat = reduced ? 0 : Math.sin(time * 3.3) * .055;
    rig.leftArm.rotation.set(.85, .12, -.10); rig.leftForearm.rotation.x = -.36;
    rig.rightArm.rotation.set(1.02 + beat, -.12, .10); rig.rightForearm.rotation.x = -.34 - beat;
    rig.root.rotation.x = member.role === 'technician' ? -.08 : -.025;
    plantServiceFeet(rig);
    if (member.role === 'technician' && cabinet) poseControllerTool(body, rig, actor, cabinet, time, reduced);
  }
}

/** The same actor remains in the simulation; only protective clothing is added. */
export function dressIncidentFirefighter(body: THREE.Group): void {
  const rig = body.userData.characterRig as ServiceRig | undefined;
  if (!rig || body.userData.incidentFireKit) return;
  body.userData.incidentFireKit = true;
  blocks(rig.root, [
    [DARK, 0, 1.1, .02, .74, .73, .49], [RUST, 0, .98, -.24, .75, .12, .035],
    [WHITE, 0, .98, -.262, .75, .035, .018], [RUST, 0, .98, .27, .75, .12, .035],
    [WHITE, 0, .98, .292, .75, .035, .018], [RUST, 0, 2.04, .025, .70, .085, .69],
    [RUST, 0, 2.14, .025, .51, .18, .50], [WHITE, 0, 2.16, -.24, .14, .15, .03],
    [DARK, 0, 1.20, .39, .40, .65, .23], [SILVER, 0, 1.20, .52, .26, .53, .11],
    [SILVER, -.22, 1.30, -.25, .065, .33, .04], [SILVER, .22, 1.30, -.25, .065, .33, .04],
  ]);
  for (const arm of [rig.leftArm, rig.rightArm]) blocks(arm, [[RUST, 0, -.18, 0, .22, .095, .28], [WHITE, 0, -.18, -.15, .23, .03, .025]]);
}

export function poseIncidentSpray(body: THREE.Group, target: Vec2): void {
  const rig = body.userData.characterRig as ServiceRig | undefined;
  if (!rig) return;
  rig.root.rotation.x = -.07;
  rig.leftLeg.scale.y = rig.rightLeg.scale.y = .9;
  plantServiceFeet(rig);
  body.updateWorldMatrix(true, true);
  workGrip.set(-.035, 1.18, -.28);
  rig.root.localToWorld(sprayGrip.copy(workGrip));
  sprayDirection.set(target.x, .65, target.z).sub(sprayGrip).normalize();
  rig.root.getWorldQuaternion(workInverse).invert(); sprayDirection.applyQuaternion(workInverse);
  workWrist.setFromUnitVectors(workUp, sprayDirection);
  reachServiceHand(rig.rightArm, rig.rightForearm, rig.rightHand, .62);
  // The supporting palm holds the same nozzle, 15cm ahead of the trigger hand.
  workGrip.addScaledVector(sprayDirection, .15);
  reachServiceHand(rig.leftArm, rig.leftForearm, rig.leftHand, -.62);
}
