import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rayVehicle } from '../core/combat';
import { clearCoverSight } from '../core/cover';
import type { GameState, NpcState, Vec2, WorldDefinition } from '../core/types';
import { EMERGENCY_RESPONSE, type EmergencyCrewMember, type EmergencyService } from '../emergency-response';
import { createCharacterMesh, disposeModel, poseCharacter, poseCharacterAction } from './models';

interface Rig {
  root: THREE.Bone;
  leftArm: THREE.Bone; rightArm: THREE.Bone;
  leftForearm: THREE.Bone; rightForearm: THREE.Bone;
  leftHand: THREE.Bone; rightHand: THREE.Bone;
  leftLeg: THREE.Bone; rightLeg: THREE.Bone;
}
interface CrewView {
  service: EmergencyService;
  actorId?: string;
  used: boolean;
  body: THREE.Group;
  rig: Rig;
  carriedBag: THREE.Group;
  groundBag: THREE.Group;
  nozzle: THREE.Group;
}
type Block = readonly [color: number, x: number, y: number, z: number, width: number, height: number, depth: number];
const TEAL = 0x345b5c, NAVY = 0x26363d, BONE = 0xd8ded0, LIME = 0xc8d682, TAN = 0x6f6853;
const crewCount = EMERGENCY_RESPONSE.maximumIncidents * EMERGENCY_RESPONSE.crewPerUnit;

/** Small costume parts become one draw per articulated attachment, not one draw per voxel. */
function blocks(parent: THREE.Object3D, parts: readonly Block[]): THREE.Mesh {
  const pieces = parts.map(([hex, x, y, z, width, height, depth]) => {
    const geometry = new THREE.BoxGeometry(width, height, depth); geometry.translate(x, y, z);
    const color = new THREE.Color(hex), count = geometry.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let index = 0; index < count; index++) color.toArray(colors, index * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geometry;
  });
  const geometry = mergeGeometries(pieces, false)!; pieces.forEach(piece => piece.dispose());
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 }));
  mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh;
}

function medicalBag(): THREE.Group {
  const bag = new THREE.Group(); bag.name = 'medical-response-bag';
  blocks(bag, [
    [TEAL, 0, .22, 0, .56, .4, .36], [NAVY, 0, .04, 0, .59, .08, .39],
    [BONE, 0, .24, -.188, .075, .23, .025], [BONE, 0, .24, -.19, .23, .075, .025],
    [NAVY, -.14, .46, 0, .06, .12, .06], [NAVY, .14, .46, 0, .06, .12, .06],
    [NAVY, 0, .515, 0, .34, .05, .06], [BONE, -.21, .4, 0, .035, .035, .34],
  ]);
  return bag;
}

function createCrew(service: EmergencyService, seat: number): CrewView {
  const body = createCharacterMesh(service === 'medical' ? TEAL : TAN, 'civilian', undefined, seat ? 0x956e53 : 0xc59a7d);
  body.name = `${service}-response-crew`;
  const rig = body.userData.characterRig as Rig;
  if (service === 'medical') {
    blocks(rig.root, [
      [NAVY, 0, .84, 0, .69, .1, .44], [BONE, 0, 1.03, -.214, .65, .07, .035],
      [BONE, 0, 1.03, .214, .65, .07, .035], [BONE, -.19, 1.31, -.22, .14, .17, .035],
      [TEAL, -.19, 1.31, -.242, .04, .12, .014], [TEAL, -.19, 1.31, -.244, .1, .04, .014],
      [NAVY, .2, 1.31, -.23, .13, .19, .07], [NAVY, .2, 1.46, -.23, .025, .16, .025],
      [TEAL, 0, 1.97, 0, .51, .12, .49], [TEAL, 0, 1.93, -.22, .5, .055, .25],
    ]);
  } else {
    blocks(rig.root, [
      [TAN, 0, 1.09, .01, .75, .75, .49], [NAVY, 0, .8, 0, .77, .1, .51],
      [LIME, 0, .96, -.245, .76, .11, .035], [LIME, 0, .96, .26, .76, .11, .035],
      [BONE, 0, .96, -.267, .76, .035, .018], [BONE, 0, .96, .282, .76, .035, .018],
      [NAVY, -.21, 1.27, -.26, .09, .36, .05], [NAVY, .21, 1.27, -.26, .09, .36, .05],
      [0xe8cb76, 0, 2.01, .025, .72, .09, .72], [0xe8cb76, 0, 2.12, .025, .52, .19, .51],
      [BONE, 0, 2.14, -.245, .16, .18, .035], [NAVY, 0, 2.13, -.267, .07, .08, .015],
      [NAVY, 0, 1.18, .39, .38, .62, .23], [BONE, 0, 1.18, .525, .24, .48, .08],
    ]);
  }
  for (const arm of [rig.leftArm, rig.rightArm]) blocks(arm, [
    [service === 'medical' ? BONE : LIME, 0, -.16, 0, .215, .075, .285],
  ]);
  if (service === 'fire') for (const leg of [rig.leftLeg, rig.rightLeg]) blocks(leg, [
    [TAN, 0, -.27, 0, .28, .53, .32], [LIME, 0, -.43, 0, .29, .09, .33],
  ]);
  const carriedBag = medicalBag(); carriedBag.position.set(0, -.52, .02); rig.leftHand.add(carriedBag);
  const groundBag = medicalBag();
  const nozzle = new THREE.Group(); nozzle.name = 'fire-hose-nozzle';
  blocks(nozzle, [
    [NAVY, 0, .19, 0, .14, .38, .14], [0xc4b586, 0, .4, 0, .18, .1, .18],
    [NAVY, .11, .13, 0, .075, .22, .075], [0xc4b586, 0, -.04, 0, .18, .1, .18],
  ]);
  return { service, used: false, body, rig, carriedBag, groundBag, nozzle };
}

/** A fixed pool renders only the real director-owned bodies and deployed equipment. */
export class EmergencyResponseSet {
  private readonly root = new THREE.Group();
  private readonly crew: CrewView[] = [];
  private readonly hose: THREE.InstancedMesh;
  private readonly water: THREE.InstancedMesh;
  private readonly drops: THREE.InstancedMesh;
  private readonly cones: THREE.InstancedMesh;
  private readonly coneBands: THREE.InstancedMesh;
  private readonly coneBases: THREE.InstancedMesh;
  private readonly waterMaterial = new THREE.MeshBasicMaterial({ color: 0xc5e3df, transparent: true, opacity: .64, depthWrite: false });
  private readonly mistMaterial = new THREE.MeshBasicMaterial({ color: 0xdbe9e3, transparent: true, opacity: .36, depthWrite: false });
  private readonly matrix = new THREE.Matrix4();
  private readonly rotation = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly midpoint = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly hand = new THREE.Vector3();
  private readonly tip = new THREE.Vector3();
  private disposed = false;

  constructor(scene: THREE.Scene, private readonly world: WorldDefinition, applyLighting: (object: THREE.Object3D) => void) {
    this.root.name = 'city-emergency-response'; this.root.visible = false; scene.add(this.root);
    for (const service of ['medical', 'fire'] as const) for (let seat = 0; seat < EMERGENCY_RESPONSE.crewPerUnit; seat++) {
      const view = createCrew(service, seat); this.crew.push(view); this.root.add(view.body, view.groundBag, view.nozzle);
    }
    this.hose = this.instances(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshStandardMaterial({ color: 0xb5a06b, roughness: .95 }), crewCount * 64);
    this.water = this.instances(new THREE.CylinderGeometry(1, 1, 1, 5), this.waterMaterial, crewCount * 8);
    this.drops = this.instances(new THREE.BoxGeometry(1, 1, 1), this.mistMaterial, crewCount * 18);
    const coneCapacity = EMERGENCY_RESPONSE.maximumIncidents * 4;
    this.cones = this.instances(new THREE.CylinderGeometry(.055, .29, .62, 4), new THREE.MeshStandardMaterial({ color: 0xd97a48, roughness: .86 }), coneCapacity);
    this.coneBands = this.instances(new THREE.CylinderGeometry(.13, .19, .15, 4), new THREE.MeshStandardMaterial({ color: BONE, roughness: .6 }), coneCapacity);
    this.coneBases = this.instances(new THREE.BoxGeometry(.64, .07, .64), new THREE.MeshStandardMaterial({ color: NAVY, roughness: .94 }), coneCapacity);
    applyLighting(this.root);
  }

  private instances(geometry: THREE.BufferGeometry, material: THREE.Material, capacity: number): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0;
    mesh.receiveShadow = true; this.root.add(mesh); return mesh;
  }

  private segment(mesh: THREE.InstancedMesh, from: THREE.Vector3, to: THREE.Vector3, radius: number): void {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    this.direction.subVectors(to, from); const length = this.direction.length(); if (length < .001) return;
    this.rotation.setFromUnitVectors(this.up, this.direction.divideScalar(length));
    this.midpoint.addVectors(from, to).multiplyScalar(.5); this.scale.set(radius, length, radius);
    this.matrix.compose(this.midpoint, this.rotation, this.scale); mesh.setMatrixAt(mesh.count++, this.matrix);
  }

  private pose(view: CrewView, actor: NpcState, member: EmergencyCrewMember, time: number, reducedMotion: boolean): void {
    const { body, rig } = view, medical = member.service === 'medical';
    poseCharacter(body, time * 7.7 + member.seat * 2, actor.moving ? 1 : 0);
    const incapacitated = actor.health <= 0 || actor.mode === 'downed';
    const interrupted = incapacitated || actor.stunTimer > 0 || !!actor.reaction;
    if (interrupted) poseCharacterAction(body, { downed: incapacitated, stunned: !incapacitated });
    else if (member.action === 'treat' || member.action === 'assess') {
      rig.root.position.y = -.39; rig.root.rotation.x = -.16;
      rig.leftLeg.scale.y = rig.rightLeg.scale.y = .5;
      rig.leftLeg.rotation.x = .12; rig.rightLeg.rotation.x = -.12;
      const rhythm = reducedMotion ? 0 : Math.sin(time * 3.5 + member.seat) * .045;
      rig.leftArm.rotation.set(.72 + rhythm, .12, -.1); rig.rightArm.rotation.set(.82 - rhythm, -.12, .1);
      rig.leftForearm.rotation.x = rig.rightForearm.rotation.x = -.3;
    } else if (member.action === 'spray') {
      rig.root.position.y = -.09; rig.root.rotation.x = -.08;
      rig.leftLeg.scale.y = rig.rightLeg.scale.y = .88;
      rig.leftLeg.rotation.x = -.12; rig.rightLeg.rotation.x = .12;
      rig.rightArm.rotation.set(1.25, -.08, -.08); rig.leftArm.rotation.set(1.12, .36, -.22);
      rig.leftForearm.rotation.x = rig.rightForearm.rotation.x = -.28;
    }
    view.carriedBag.visible = medical && !interrupted && member.action !== 'treat' && member.action !== 'assess';
    view.groundBag.visible = medical && !interrupted && (member.action === 'treat' || member.action === 'assess');
    if (view.groundBag.visible) {
      const yaw = actor.heading;
      view.groundBag.position.set(body.position.x + Math.cos(yaw) * .7, .035, body.position.z + Math.sin(yaw) * .7);
      view.groundBag.rotation.y = -yaw;
    }
  }

  private spray(state: GameState, view: CrewView, member: EmergencyCrewMember, targetId: string, reducedMotion: boolean): void {
    const car = state.vehicles.find(car => car.id === targetId);
    if (!car?.damage?.burning || !member.sprayTarget || !member.hosePath?.length) return;
    view.body.updateMatrixWorld(true); view.rig.rightHand.getWorldPosition(this.hand);
    const dx = car.x - this.hand.x, dz = car.z - this.hand.z, distance = Math.hypot(dx, dz);
    if (distance < .5 || !clearCoverSight(state, this.hand, car, this.world, this.hand.y, .8)) return;
    const hit = rayVehicle(this.hand, dx / distance, dz / distance, car, distance);
    const reach = Math.max(.3, hit?.distance ?? distance);
    this.to.set(this.hand.x + dx / distance * reach, .8, this.hand.z + dz / distance * reach);
    this.direction.subVectors(this.to, this.hand).normalize();
    view.nozzle.visible = true; view.nozzle.position.copy(this.hand);
    view.nozzle.quaternion.setFromUnitVectors(this.up, this.direction);
    this.tip.copy(this.hand).addScaledVector(this.direction, .46);
    const path = member.hosePath;
    for (let index = 1; index < path.length; index++) {
      this.from.set(path[index - 1].x, index === 1 ? .42 : .1, path[index - 1].z);
      this.midpoint.set(path[index].x, .1, path[index].z);
      this.segment(this.hose, this.from, this.midpoint, .045);
    }
    this.from.set(path.at(-1)!.x, .1, path.at(-1)!.z); this.segment(this.hose, this.from, this.hand, .045);
    // Short joined segments give the pressurised stream a shallow arc. It ends
    // at the real hull, while droplets disperse only on the near side of impact.
    const end = this.to.clone();
    for (let index = 0; index < 8; index++) {
      const a = index / 8, b = (index + 1) / 8;
      this.from.lerpVectors(this.tip, end, a); this.from.y += Math.sin(a * Math.PI) * .16;
      this.to.lerpVectors(this.tip, end, b); this.to.y += Math.sin(b * Math.PI) * .16;
      this.segment(this.water, this.from, this.to, .022 + a * .04);
    }
    const phase = reducedMotion ? .35 : state.time * 2.8;
    for (let index = 0; index < 18; index++) {
      const fraction = (phase + index / 18) % 1, spread = fraction * .27;
      const angle = index * 2.39996;
      this.midpoint.lerpVectors(this.tip, end, fraction);
      this.midpoint.x += Math.cos(angle) * spread; this.midpoint.z += Math.sin(angle) * spread;
      this.midpoint.y += Math.sin(fraction * Math.PI) * .16 + Math.sin(angle) * spread * .5;
      this.rotation.identity(); this.scale.setScalar(.035 + fraction * .065);
      this.matrix.compose(this.midpoint, this.rotation, this.scale); this.drops.setMatrixAt(this.drops.count++, this.matrix);
    }
  }

  update(state: GameState, alpha: number, focus: Vec2, hidden = false, reducedMotion = false, reducedFlashes = false): void {
    const calls = state.emergency?.incidents ?? [];
    this.root.visible = !hidden && calls.length > 0;
    for (const view of this.crew) { view.used = false; view.body.visible = view.groundBag.visible = view.nozzle.visible = false; }
    const batches = [this.hose, this.water, this.drops, this.cones, this.coneBands, this.coneBases];
    for (const mesh of batches) mesh.count = 0;
    if (!this.root.visible) return;
    this.waterMaterial.opacity = reducedFlashes ? .48 : .64; this.mistMaterial.opacity = reducedFlashes ? .24 : .36;
    const blend = THREE.MathUtils.clamp(alpha, 0, 1);
    for (const call of calls) {
      for (const at of call.cones ?? []) {
        if (Math.hypot(at.x - focus.x, at.z - focus.z) > 160) continue;
        this.rotation.identity(); this.scale.setScalar(1);
        for (const [mesh, height] of [[this.cones, .38], [this.coneBands, .4], [this.coneBases, .055]] as const) {
          if (mesh.count >= mesh.instanceMatrix.count) continue;
          this.midpoint.set(at.x, height, at.z); this.matrix.compose(this.midpoint, this.rotation, this.scale);
          mesh.setMatrixAt(mesh.count++, this.matrix);
        }
      }
      for (const member of call.crew) {
        const actor = state.peds.find(actor => actor.id === member.actorId);
        if (!actor || actor.mode === 'riding' || member.action === 'aboard' || Math.hypot(actor.x - focus.x, actor.z - focus.z) > 160) continue;
        const view = this.crew.find(view => !view.used && view.service === member.service && view.actorId === actor.id)
          ?? this.crew.find(view => !view.used && view.service === member.service);
        if (!view) continue;
        view.used = true; view.actorId = actor.id; view.body.visible = true;
        view.body.position.set(THREE.MathUtils.lerp(actor.previous.x, actor.x, blend), 0, THREE.MathUtils.lerp(actor.previous.z, actor.z, blend));
        const turn = Math.atan2(Math.sin(actor.heading - actor.previous.heading), Math.cos(actor.heading - actor.previous.heading));
        view.body.rotation.y = -(actor.previous.heading + turn * blend);
        this.pose(view, actor, member, state.time, reducedMotion);
        if (member.action === 'spray' && actor.health > 0 && actor.stunTimer <= 0 && !actor.reaction) this.spray(state, view, member, call.targetId, reducedMotion);
      }
    }
    for (const mesh of batches) mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    if (this.disposed) return; this.disposed = true;
    this.root.removeFromParent();
    for (const view of this.crew) { disposeModel(view.body); disposeModel(view.groundBag); disposeModel(view.nozzle); }
    for (const mesh of [this.hose, this.water, this.drops, this.cones, this.coneBands, this.coneBases]) {
      mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.dispose();
    }
    this.root.clear(); this.crew.length = 0;
  }
}
