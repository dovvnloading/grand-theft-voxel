import * as THREE from 'three';
import { CIVIC_TUNING } from '../civic-content';
import type { CivicCollection, CivicScene } from '../core/civic-types';
import type { GameState, Vec2 } from '../core/types';
import type { ServiceRig } from './civic-actors';

const PAINT = { bin: 0x525966, lid: 0x363b47, bag: 0x30343d, fold: 0x454852, white: 0xe1e5e7,
  orange: 0xc46b43, silver: 0xabb4c0, navy: 0x343e53, cabinet: 0x929aa4, dark: 0x252b34 };
type Bodies = ReadonlyMap<string, { body: THREE.Group }>;

/** A bounded draw pool for actual street work. Nothing here advances a job. */
export class CivicServiceSet {
  private readonly root = new THREE.Group();
  private readonly box = new THREE.BoxGeometry(1, 1, 1);
  private readonly material = new THREE.MeshStandardMaterial({ roughness: .86, metalness: .07 });
  private readonly props = new THREE.InstancedMesh(this.box, this.material, 512);
  private readonly hose: THREE.InstancedMesh;
  private readonly water: THREE.InstancedMesh;
  private readonly mist: THREE.InstancedMesh;
  private readonly waterMaterial = new THREE.MeshBasicMaterial({ color: 0xc6d7ef, transparent: true, opacity: .60, depthWrite: false });
  private readonly mistMaterial = new THREE.MeshBasicMaterial({ color: 0xe4e9f0, transparent: true, opacity: .32, depthWrite: false });
  private readonly shape = new THREE.Object3D();
  private readonly frame = new THREE.Object3D();
  private readonly matrix = new THREE.Matrix4();
  private readonly color = new THREE.Color();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly rotation = new THREE.Quaternion();
  private readonly direction = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly hand = new THREE.Vector3();
  private readonly point = new THREE.Vector3();
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly tip = new THREE.Vector3();
  private readonly end = new THREE.Vector3();
  private readonly midpoint = new THREE.Vector3();
  private disposed = false;

  constructor(scene: THREE.Scene, applyLighting: (object: THREE.Object3D) => void) {
    this.root.name = 'civic-street-services'; scene.add(this.root);
    this.props.name = 'civic-work-props'; this.props.castShadow = this.props.receiveShadow = true;
    this.props.setColorAt(0, this.color.setHex(PAINT.white));
    this.props.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.hose = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6),
      new THREE.MeshStandardMaterial({ color: 0x777a82, roughness: .96 }), 160);
    this.water = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5), this.waterMaterial, 24);
    this.mist = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.mistMaterial, 48);
    for (const mesh of [this.props, this.hose, this.water, this.mist]) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0; this.root.add(mesh);
    }
    this.hose.receiveShadow = true; applyLighting(this.root);
  }

  private origin(x: number, y: number, z: number, heading = 0): void {
    this.frame.position.set(x, y, z); this.frame.rotation.set(0, -heading, 0); this.frame.scale.setScalar(1); this.frame.updateMatrix();
  }

  private block(color: number, x: number, y: number, z: number, w: number, h: number, d: number, pitch = 0, yaw = 0, roll = 0): void {
    if (this.props.count >= this.props.instanceMatrix.count) return;
    this.shape.position.set(x, y, z); this.shape.scale.set(w, h, d); this.shape.rotation.set(pitch, yaw, roll); this.shape.updateMatrix();
    this.matrix.multiplyMatrices(this.frame.matrix, this.shape.matrix);
    this.props.setMatrixAt(this.props.count, this.matrix); this.props.setColorAt(this.props.count++, this.color.setHex(color));
  }

  private bag(x: number, y: number, z: number, size = 1): void {
    this.origin(x, y, z);
    this.block(PAINT.bag, 0, 0, 0, .48 * size, .51 * size, .44 * size, 0, .16);
    this.block(PAINT.fold, -.045 * size, .04 * size, .02 * size, .37 * size, .43 * size, .46 * size, 0, -.13);
    this.block(PAINT.bag, .02 * size, .29 * size, 0, .16 * size, .10 * size, .14 * size);
    this.block(PAINT.white, .02 * size, .34 * size, 0, .17 * size, .035 * size, .065 * size, 0, .3);
  }

  private bagPosition(scene: CivicScene, stop: CivicCollection, index: number, target: THREE.Vector3): THREE.Vector3 {
    const along = (index - (stop.initialBags - 1) / 2) * .55;
    return target.set(stop.x + (scene.road.axis === 'x' ? along : 0), .29,
      stop.z + (scene.road.axis === 'z' ? along : 0));
  }

  private collection(state: GameState, scene: CivicScene, vehicles: ReadonlyMap<string, THREE.Group>, bodies: Bodies, focus: Vec2, reduced: boolean): void {
    const collection = scene.collection!;
    const member = scene.crew.find(member => member.role === 'sanitation');
    const actor = member && state.peds.find(actor => actor.id === member.id);
    const able = !!actor && actor.health > 0 && actor.stunTimer <= 0 && !actor.reaction && actor.mode !== 'riding' && actor.mode !== 'downed';
    const handled = !!member && (member.carrying || able && member.task === 'lift');
    const binHeading = scene.road.axis === 'x' ? (scene.road.side > 0 ? 0 : Math.PI) : -scene.road.side * Math.PI / 2;
    for (let index = 0; index < collection.stops.length; index++) {
      const stop = collection.stops[index];
      if (Math.hypot(stop.x - focus.x, stop.z - focus.z) > 150) continue;
      // Bins remain after their bags have been loaded; a cleared stop stays visibly empty.
      this.origin(stop.x + (scene.road.axis === 'z' ? scene.road.side * .72 : 0), 0,
        stop.z + (scene.road.axis === 'x' ? scene.road.side * .72 : 0), binHeading);
      this.block(PAINT.bin, 0, .49, 0, .65, .83, .62);
      this.block(PAINT.dark, 0, .92, 0, .59, .035, .56);
      this.block(PAINT.lid, 0, .95, .035, .72, .075, .68);
      this.block(PAINT.silver, .27, .81, .30, .09, .07, .14);
      this.block(PAINT.white, -.13, .65, -.317, .18, .17, .013);
      this.block(PAINT.dark, -.27, .13, .24, .14, .21, .19); this.block(PAINT.dark, .27, .13, .24, .14, .21, .19);
      const bags = Math.max(0, stop.bags - (index === collection.index && handled ? 1 : 0));
      for (let bag = 0; bag < bags; bag++) { this.bagPosition(scene, stop, bag, this.point); this.bag(this.point.x, this.point.y, this.point.z); }
    }
    const stop = collection.stops[collection.index], body = member && bodies.get(member.id)?.body;
    const rig = body?.userData.characterRig as ServiceRig | undefined;
    const truck = scene.vehicleId ? vehicles.get(scene.vehicleId) : undefined;
    if (handled && member && stop && body && rig && body.visible) {
      body.updateMatrixWorld(true); rig.rightHand.getWorldPosition(this.hand); this.hand.y -= .32;
      if (member.task === 'lift') {
        this.bagPosition(scene, stop, Math.max(0, stop.bags - 1), this.point);
        this.point.lerp(this.hand, THREE.MathUtils.smoothstep(1 - member.timer / CIVIC_TUNING.pickupSeconds, .38, 1));
      } else this.point.copy(this.hand);
      let size = 1;
      if (member.task === 'load' && truck) {
        truck.updateMatrixWorld(true);
        this.to.set(0, Number(truck.userData.height) * .57, Number(truck.userData.length) * .445); truck.localToWorld(this.to);
        const progress = THREE.MathUtils.smoothstep(1 - member.timer / CIVIC_TUNING.loadSeconds, .34, 1);
        this.point.lerp(this.to, progress); this.point.y += Math.sin(progress * Math.PI) * .34;
        size = 1 - THREE.MathUtils.smoothstep(progress, .75, 1) * .75;
      }
      this.bag(this.point.x, this.point.y, this.point.z, size);
    }
    for (const dropped of collection.dropped ?? []) {
      if (Math.hypot(dropped.x - focus.x, dropped.z - focus.z) < 150) this.bag(dropped.x, .29, dropped.z);
    }
    if (truck && Math.hypot(truck.position.x - focus.x, truck.position.z - focus.z) < 150) {
      truck.updateMatrixWorld(true); this.frame.matrix.copy(truck.matrixWorld);
      const width = Number(truck.userData.width), length = Number(truck.userData.length), height = Number(truck.userData.height);
      // A rear packer moves only during the simulation's compacting interval.
      const progress = THREE.MathUtils.clamp(1 - collection.compact / CIVIC_TUNING.compactSeconds, 0, 1);
      const car = state.vehicles.find(car => car.id === scene.vehicleId);
      const packing = scene.phase === 'working' && !scene.interrupted && collection.compact > 0
        && !!car && Math.hypot(car.vx, car.vz) < .35;
      const stroke = packing ? reduced ? .45 : Math.sin(progress * Math.PI) : 0;
      this.block(PAINT.silver, 0, height * .53 + stroke * .29, length * .44 - stroke * .18, width * .64, .13, .42, -stroke * .45);
      for (const side of [-1, 1]) this.block(PAINT.dark, side * width * .34, height * .59, length * .40, .065, .49 + stroke * .12, .065, -.22);
    }
  }

  private cabinet(scene: CivicScene): void {
    const signal = scene.signal!, heading = scene.road.axis === 'x' ? (scene.road.side > 0 ? 0 : Math.PI) : -scene.road.side * Math.PI / 2;
    this.origin(signal.cabinet.x, 0, signal.cabinet.z, heading);
    this.block(PAINT.dark, 0, .08, 0, .92, .14, .67);
    this.block(PAINT.cabinet, 0, .78, .02, .73, 1.27, .48);
    this.block(PAINT.dark, 0, .80, -.227, .62, 1.10, .035);
    const open = !!signal.opened;
    if (open) {
      this.block(PAINT.cabinet, -.58, .80, -.54, .70, 1.16, .055, 0, -1.1);
      this.block(PAINT.navy, 0, 1.03, -.254, .48, .28, .06);
      this.block(PAINT.silver, 0, .57, -.257, .47, .17, .06);
      for (const x of [-.17, -.07, .03, .13]) this.block(PAINT.orange, x, .80, -.273, .025, .18, .024);
    } else {
      this.block(PAINT.cabinet, 0, .80, -.255, .70, 1.16, .05);
      this.block(PAINT.dark, .26, .82, -.29, .045, .17, .03);
      for (const y of [.36, .42, .48]) this.block(PAINT.dark, -.06, y, -.284, .39, .015, .017);
    }
    this.block(signal.state === 'restored' ? 0x8aa76f : signal.state === 'testing' ? PAINT.white : 0xb9584c, .21, 1.27, -.29, .055, .055, .025);
    if (open) {
      this.block(PAINT.navy, 1, .12, -.2, .64, .20, .42);
      this.block(PAINT.dark, 1, .24, .01, .64, .065, .43, -.95);
      this.block(PAINT.silver, .88, .25, -.23, .035, .035, .31);
      this.block(PAINT.orange, 1.09, .26, -.22, .08, .07, .22);
    }
  }

  private cone(at: Vec2): void {
    this.origin(at.x, 0, at.z);
    this.block(PAINT.dark, 0, .055, 0, .64, .09, .64);
    this.block(PAINT.orange, 0, .17, 0, .40, .15, .40);
    this.block(PAINT.orange, 0, .32, 0, .30, .15, .30);
    this.block(PAINT.white, 0, .44, 0, .24, .09, .24);
    this.block(PAINT.orange, 0, .57, 0, .15, .17, .15);
  }

  private segment(mesh: THREE.InstancedMesh, from: THREE.Vector3, to: THREE.Vector3, radius: number): void {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    this.direction.subVectors(to, from); const length = this.direction.length(); if (length < .001) return;
    this.rotation.setFromUnitVectors(this.up, this.direction.divideScalar(length));
    this.midpoint.addVectors(from, to).multiplyScalar(.5); this.scale.set(radius, length, radius);
    this.matrix.compose(this.midpoint, this.rotation, this.scale); mesh.setMatrixAt(mesh.count++, this.matrix);
  }

  private suppression(state: GameState, bodies: Bodies, focus: Vec2, reduced: boolean): void {
    for (const cast of state.worldIncidents?.scene?.cast ?? []) {
      const spray = cast.spray; if (!spray || !spray.hose.length) continue;
      const actor = state.peds.find(actor => actor.id === cast.id), body = bodies.get(cast.id)?.body;
      const rig = body?.userData.characterRig as ServiceRig | undefined;
      if (!actor || actor.health <= 0 || actor.stunTimer > 0 || actor.reaction || actor.mode === 'riding' || !body?.visible || !rig
        || Math.hypot(actor.x - focus.x, actor.z - focus.z) > 150) continue;
      body.updateMatrixWorld(true); rig.rightHand.getWorldPosition(this.hand);
      this.end.set(spray.target.x, .65, spray.target.z);
      this.direction.subVectors(this.end, this.hand).normalize(); this.tip.copy(this.hand).addScaledVector(this.direction, .40);
      this.segment(this.hose, this.hand, this.tip, .085);
      for (let i = 1; i < spray.hose.length; i++) {
        this.from.set(spray.hose[i - 1].x, i === 1 ? .42 : .105, spray.hose[i - 1].z);
        this.to.set(spray.hose[i].x, .105, spray.hose[i].z); this.segment(this.hose, this.from, this.to, .048);
      }
      const last = spray.hose.at(-1)!;
      this.from.set(last.x, .105, last.z); this.segment(this.hose, this.from, this.hand, .048);
      for (let i = 0; i < 8; i++) {
        const a = i / 8, b = (i + 1) / 8;
        this.from.lerpVectors(this.tip, this.end, a); this.to.lerpVectors(this.tip, this.end, b);
        this.from.y += Math.sin(a * Math.PI) * .17; this.to.y += Math.sin(b * Math.PI) * .17;
        this.segment(this.water, this.from, this.to, .024 + a * .026);
      }
      for (let i = 0; i < 18 && this.mist.count < this.mist.instanceMatrix.count; i++) {
        const t = ((reduced ? .35 : state.time * 2.7) + i / 18) % 1, spread = .04 + t * .22, angle = i * 2.39996;
        this.point.lerpVectors(this.tip, this.end, t);
        this.point.x += Math.cos(angle) * spread; this.point.z += Math.sin(angle) * spread;
        this.point.y += Math.sin(t * Math.PI) * .17 + Math.cos(angle) * spread * .4;
        this.rotation.identity(); this.scale.setScalar(.035 + t * .06); this.matrix.compose(this.point, this.rotation, this.scale);
        this.mist.setMatrixAt(this.mist.count++, this.matrix);
      }
    }
  }

  update(state: GameState, vehicles: ReadonlyMap<string, THREE.Group>, bodies: Bodies, focus: Vec2,
    hidden = false, reducedMotion = false, reducedFlashes = false): void {
    this.root.visible = !hidden;
    for (const mesh of [this.props, this.hose, this.water, this.mist]) mesh.count = 0;
    if (hidden) return;
    for (const scene of state.civic?.scenes ?? []) {
      for (const cone of scene.cones) if (Math.hypot(cone.x - focus.x, cone.z - focus.z) < 150) this.cone(cone);
      if (scene.collection) this.collection(state, scene, vehicles, bodies, focus, reducedMotion);
      if (scene.signal && Math.hypot(scene.signal.cabinet.x - focus.x, scene.signal.cabinet.z - focus.z) < 150) this.cabinet(scene);
    }
    this.waterMaterial.opacity = reducedFlashes ? .43 : .60; this.mistMaterial.opacity = reducedFlashes ? .22 : .32;
    this.suppression(state, bodies, focus, reducedMotion);
    for (const mesh of [this.props, this.hose, this.water, this.mist]) if (mesh.count) {
      mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16); mesh.instanceMatrix.needsUpdate = true;
    }
    if (this.props.instanceColor && this.props.count) {
      this.props.instanceColor.clearUpdateRanges(); this.props.instanceColor.addUpdateRange(0, this.props.count * 3); this.props.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    if (this.disposed) return; this.disposed = true; this.root.removeFromParent();
    for (const mesh of [this.props, this.hose, this.water, this.mist]) {
      mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.dispose();
    }
    this.root.clear();
  }
}
