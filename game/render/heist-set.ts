import * as THREE from 'three';
import type { GameState, Vec2 } from '../core/types';
import { armoredProps, type ArmoredPropView } from '../core/armored';
import { heistProps, type HeistPropView } from '../core/heist';
import { bodyShape } from '../nutrition';
import { applyBodyShape, createOutfitCharacter } from './clothing-models';
import { disposeModel, poseCharacter } from './models';

type Rig = { root: THREE.Bone; leftArm: THREE.Bone; rightArm: THREE.Bone; leftLeg: THREE.Bone; rightLeg: THREE.Bone };
const CUE = 0xe9ad60, LIVERY = 0xa4aa98, SCORCHED = 0x45473f, CANVAS = 0x6f735f, TAG = 0x2b2f33, LED = 0xd0463a;
const SHOW_WITHIN = 150, DENTS = 10;

/** Street presentation for Crown Armored runs and The Late Drop: cash bags, the truck's rear doors,
 * Augie's drum, Tally's payphone and drops, and Mara waiting at the loading door. */
export class HeistStreetSet {
  private readonly root = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly unit: THREE.BoxGeometry;
  private readonly bags: { group: THREE.Group; led: THREE.Mesh }[] = [];
  private readonly rings: THREE.Mesh[] = [];
  private readonly cueMaterial: THREE.MeshBasicMaterial;
  private readonly doors: { group: THREE.Group; left: THREE.Group; right: THREE.Group; leaves: THREE.MeshStandardMaterial;
    dents: THREE.Mesh[]; hold: THREE.Mesh; bar: THREE.Group; fill: THREE.Mesh };
  private readonly drum: THREE.Group;
  private readonly phone: { group: THREE.Group; lamp: THREE.MeshBasicMaterial };
  private readonly drops: THREE.Group[] = [];
  private readonly duffels: THREE.Group[] = [];
  private mara?: THREE.Group;
  private maraLook = '';
  private readonly facing = new THREE.Quaternion();

  constructor(scene: THREE.Scene) {
    this.root.name = 'crown-armored-and-late-drop'; scene.add(this.root);
    this.unit = this.geometry(new THREE.BoxGeometry());
    this.cueMaterial = this.material(new THREE.MeshBasicMaterial({ color: CUE, transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide }));
    this.doors = this.createDoors();
    this.drum = this.createDrum();
    this.phone = this.createPhone();
  }

  private geometry<T extends THREE.BufferGeometry>(item: T): T { this.geometries.push(item); return item; }
  private material<T extends THREE.Material>(item: T): T { this.materials.push(item); return item; }
  private standard(color: number, roughness = .8, metalness = .1): THREE.MeshStandardMaterial {
    return this.material(new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  }
  private block(parent: THREE.Object3D, finish: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0): THREE.Mesh {
    const mesh = new THREE.Mesh(this.unit, finish); mesh.position.set(x, y, z); mesh.scale.set(w, h, d); mesh.rotation.y = yaw;
    mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  }

  private createDoors() {
    const group = new THREE.Group(); group.visible = false; this.root.add(group);
    const leaves = this.standard(LIVERY, .5, .45), frame = this.standard(0x3a3d3f, .45, .5), dark = this.standard(0x15181a, .9, .05);
    const shelf = this.standard(0x8e969b, .35, .6), dent = this.standard(0x2f312c, .7, .3);
    // The cargo hold: only drawn once the doors are open.
    const hold = this.block(group, dark, 0, 1.12, .016, 2.12, 1.86, .03);
    this.block(hold, shelf, 0, -.08, .6, .96, .02, 12);
    const leaf = (side: -1 | 1) => {
      const pivot = new THREE.Group(); pivot.position.set(side * 1.2, 0, .05); group.add(pivot);
      this.block(pivot, leaves, -side * .58, 1.14, 0, 1.15, 1.9, .08);
      this.block(pivot, frame, -side * 1.08, 1.14, .05, .05, 1.7, .05);
      for (const y of [.55, 1.75]) this.block(pivot, frame, -side * .02, y, .03, .1, .22, .1);
      this.block(pivot, frame, -side * .58, 1.62, .05, .5, .24, .02);
      return pivot;
    };
    const left = leaf(-1), right = leaf(1);
    const dents: THREE.Mesh[] = [];
    for (let i = 0; i < DENTS * 2; i++) {
      const parent = i % 2 ? right : left, side = i % 2 ? 1 : -1;
      const mesh = this.block(parent, dent, -side * (.2 + (i * .37) % .8), .45 + (i * .61) % 1.4, .045, .16 + (i % 3) * .05, .1 + (i % 4) * .04, .02, (i % 5 - 2) * .2);
      mesh.visible = false; dents.push(mesh);
    }
    // Integrity bar over the doors, turned toward the camera every frame.
    const bar = new THREE.Group(); bar.position.y = 3.25; group.add(bar);
    const overlay = (color: number) => this.material(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .95, depthTest: false, depthWrite: false }));
    const back = new THREE.Mesh(this.geometry(new THREE.PlaneGeometry(2.3, .2)), overlay(0x211f1e)); back.renderOrder = 9; bar.add(back);
    const fill = new THREE.Mesh(this.geometry(new THREE.PlaneGeometry(2.2, .12).translate(1.1, 0, 0)), overlay(0xd8d0bd)); fill.position.set(-1.1, 0, .01); fill.renderOrder = 10; bar.add(fill);
    return { group, left, right, leaves, dents, hold, bar, fill };
  }

  private createDrum(): THREE.Group {
    const group = new THREE.Group(); group.visible = false; this.root.add(group);
    const drum = new THREE.Mesh(this.geometry(new THREE.CylinderGeometry(.34, .34, .92, 14)), this.standard(0x4a5560, .7, .35));
    drum.position.y = .46; drum.castShadow = true; group.add(drum);
    for (const y of [.16, .46, .76]) { const hoop = new THREE.Mesh(this.geometry(new THREE.TorusGeometry(.345, .025, 4, 14)), this.standard(0x7a4a32, .8, .2)); hoop.rotation.x = Math.PI / 2; hoop.position.y = y; group.add(hoop); }
    const chalk = this.standard(0xe8e2d2, .95, 0);
    this.block(group, chalk, 0, .52, .345, .05, .3, .01); this.block(group, chalk, -.05, .4, .345, .12, .04, .01); this.block(group, chalk, -.05, .58, .345, .12, .04, .01);
    group.add(this.cueRing(1.3));
    return group;
  }

  private createPhone() {
    const group = new THREE.Group(); group.visible = false; this.root.add(group);
    const pole = this.standard(0x3a3f42, .5, .5), box = this.standard(0x5a6064, .45, .5), handset = this.standard(0x1e2022, .6, .2);
    this.block(group, pole, 0, 1.0, 0, .1, 2.0, .1);
    this.block(group, box, 0, 1.45, .12, .42, .62, .2);
    this.block(group, handset, -.16, 1.48, .24, .07, .32, .07);
    this.block(group, this.standard(0xd8d0bd, .9, 0), .04, 1.66, .23, .26, .08, .01);
    const lamp = this.material(new THREE.MeshBasicMaterial({ color: LED }));
    const light = new THREE.Mesh(this.unit, lamp); light.position.set(.13, 1.82, .2); light.scale.set(.07, .07, .04); group.add(light);
    group.add(this.cueRing(1.5));
    return { group, lamp };
  }

  private cueRing(scale: number): THREE.Mesh {
    const ring = new THREE.Mesh(this.geometry(new THREE.RingGeometry(.86, 1, 28)), this.cueMaterial);
    ring.rotation.x = -Math.PI / 2; ring.position.y = .06; ring.scale.setScalar(scale); ring.name = 'job-cue';
    return ring;
  }

  private bag(i: number) {
    while (this.bags.length <= i) {
      const group = new THREE.Group(); group.visible = false; this.root.add(group);
      const sack = this.standard(CANVAS, .9, .02), tag = this.standard(TAG, .6, .2);
      this.block(group, sack, 0, .22, 0, .52, .4, .36, .15);
      this.block(group, sack, 0, .47, 0, .2, .12, .16, .15);
      this.block(group, tag, .18, .3, .16, .12, .16, .02, .15);
      const led = new THREE.Mesh(this.unit, this.material(new THREE.MeshBasicMaterial({ color: LED })));
      led.position.set(-.16, .4, .17); led.scale.set(.05, .05, .03); group.add(led);
      this.bags.push({ group, led });
    }
    return this.bags[i];
  }

  private drop(i: number): THREE.Group {
    while (this.drops.length <= i) {
      const group = new THREE.Group(); group.visible = false; this.root.add(group);
      // A dry-cleaning bag folded over a bundle, with a claim ticket.
      this.block(group, this.standard(0xd8d4c8, .35, .05), 0, .12, 0, .5, .2, .34, .3);
      this.block(group, this.standard(0x9a8f7a, .9, 0), .1, .23, .06, .12, .02, .08, .3);
      group.add(this.cueRing(1.1));
      this.drops.push(group);
    }
    return this.drops[i];
  }

  private duffel(i: number): THREE.Group {
    while (this.duffels.length <= i) {
      const group = new THREE.Group(); group.visible = false; this.root.add(group);
      this.block(group, this.standard(0x1f2224, .84, .02), 0, .17, 0, .78, .34, .38);
      for (const x of [-.2, .2]) this.block(group, this.standard(0x3b3f42, .7, .05), x, .18, 0, .08, .36, .4);
      this.duffels.push(group);
    }
    return this.duffels[i];
  }

  private ring(i: number): THREE.Mesh {
    while (this.rings.length <= i) { const ring = this.cueRing(1); ring.visible = false; this.root.add(ring); this.rings.push(ring); }
    return this.rings[i];
  }

  update(state: GameState, focus: Vec2, hidden: boolean, reducedMotion: boolean, camera: THREE.Camera): void {
    this.root.visible = !hidden && !state.venue && !state.safehouse.inside;
    if (!this.root.visible) return;
    const near = (p: Vec2) => Math.hypot(p.x - focus.x, p.z - focus.z) < SHOW_WITHIN;
    const t = state.time, pulse = reducedMotion ? 0 : Math.sin(t * 3.4);
    const armored = armoredProps(state), heist = heistProps(state);
    let bagIndex = 0, dropIndex = 0, ringIndex = 0;
    this.doors.group.visible = this.drum.visible = this.phone.group.visible = false;
    for (const view of armored) {
      if (!near(view)) continue;
      if (view.kind === 'bag') this.placeBag(this.bag(bagIndex++), view, t, reducedMotion);
      else if (view.kind === 'drum') { this.drum.visible = true; this.drum.position.set(view.x, 0, view.z); this.pulse(this.drum, pulse); }
      else this.placeDoors(view, t, reducedMotion, camera);
    }
    let door: HeistPropView | undefined;
    for (const view of heist) {
      if (!near(view)) continue;
      if (view.kind === 'payphone') {
        this.phone.group.visible = true; this.phone.group.position.set(view.x, 0, view.z); this.pulse(this.phone.group, pulse);
        // It rings in bursts: two seconds on, two off.
        this.phone.lamp.color.setHex(reducedMotion || t % 4 < 2 && t % .5 < .3 ? LED : 0x4a2a28);
      } else if (view.kind === 'drop') {
        const group = this.drop(dropIndex++); group.visible = true; group.position.set(view.x, 0, view.z); this.pulse(group, pulse);
      } else { door = view; const ring = this.ring(ringIndex++); ring.visible = true; ring.position.set(view.x, .06, view.z); ring.scale.setScalar(2.2 + pulse * .15); }
    }
    for (let i = bagIndex; i < this.bags.length; i++) this.bags[i].group.visible = false;
    for (let i = dropIndex; i < this.drops.length; i++) this.drops[i].visible = false;
    for (let i = ringIndex; i < this.rings.length; i++) this.rings[i].visible = false;
    this.placeMara(state, door, reducedMotion);
  }

  private pulse(group: THREE.Group, pulse: number): void {
    const ring = group.getObjectByName('job-cue'); if (ring) ring.scale.setScalar((ring.userData.base ??= ring.scale.x) * (1 + pulse * .06));
  }

  private placeBag(bag: { group: THREE.Group; led: THREE.Mesh }, view: ArmoredPropView, t: number, reducedMotion: boolean): void {
    bag.group.visible = true; bag.group.position.set(view.x, 0, view.z);
    bag.group.rotation.y = view.id.charCodeAt(view.id.length - 1) * .7 % Math.PI;
    // A live transponder blinks once a second until it is cut out.
    bag.led.visible = !!view.tracker && (reducedMotion || t % 1 < .18);
  }

  private placeDoors(view: ArmoredPropView, t: number, reducedMotion: boolean, camera: THREE.Camera): void {
    const d = this.doors;
    d.group.visible = true; d.group.position.set(view.x, 0, view.z); d.group.rotation.y = -view.heading;
    const open = view.status >= 1;
    const damage = Math.min(1, view.status);
    // Beaten doors darken and spring a gap; open doors swing back along the body, one hanging crooked.
    d.leaves.color.setHex(LIVERY).lerp(new THREE.Color(SCORCHED), damage * .55);
    const ajar = open ? 0 : damage * .07 + (reducedMotion ? 0 : Math.max(0, Math.sin(t * 9)) * damage * .015);
    d.left.rotation.set(0, open ? -2.75 : -ajar, 0);
    d.right.rotation.set(0, open ? 2.2 : ajar, open ? .1 : 0);
    const shown = open ? DENTS : Math.floor(damage * DENTS);
    d.dents.forEach((dent, i) => { dent.visible = Math.floor(i / 2) < shown; });
    d.hold.visible = open;
    d.bar.visible = !open;
    d.fill.scale.x = Math.max(.001, 1 - damage);
    d.bar.quaternion.copy(camera.quaternion).premultiply(this.facing.copy(d.group.quaternion).invert());
  }

  private placeMara(state: GameState, door: HeistPropView | undefined, reducedMotion: boolean): void {
    const waiting = !!door && state.heist.stage === 'handoff';
    for (let i = 0; i < Math.max(this.duffels.length, waiting ? state.heist.duffels : 0); i++) {
      const bag = this.duffel(i); bag.visible = waiting && i < state.heist.duffels;
      if (!bag.visible || !door) continue;
      const row = Math.floor(i / 3), col = i % 3;
      bag.position.set(door.x - .9 + col * .05 + row * .1, row * .34, door.z + .55 - col * .48); bag.rotation.y = .1 * (col - 1);
    }
    if (!waiting || !door) { if (this.mara) this.mara.visible = false; return; }
    const look = `mara/${state.wardrobe.equipped.mara}`;
    if (!this.mara || look !== this.maraLook) {
      if (this.mara) disposeModel(this.mara);
      this.mara = createOutfitCharacter('mara', state.wardrobe.equipped.mara); this.mara.name = 'late-drop-mara'; this.maraLook = look; this.root.add(this.mara);
    }
    const mara = this.mara;
    applyBodyShape(mara, bodyShape(state, 'mara'));
    mara.visible = true; mara.position.set(door.x, 0, door.z);
    const car = state.vehicles.find(item => item.id === state.player.vehicleId);
    const heading = car ? Math.atan2(car.x - door.x, -(car.z - door.z)) : Math.PI;
    mara.rotation.y = -heading; poseCharacter(mara, 0, 0);
    // Past half a minute she stops waiting quietly.
    const rig = mara.userData.characterRig as Rig | undefined;
    if (rig && state.heist.stageTime > 32) {
      const wave = reducedMotion ? 1 : .5 + .5 * Math.sin(state.time * 6);
      rig.rightArm.rotation.set(2.3 + .35 * wave, 0, .25);
    } else if (rig) rig.rightArm.rotation.set(.3, 0, .08);
  }

  dispose(): void {
    if (this.mara) disposeModel(this.mara);
    this.root.removeFromParent();
    for (const item of this.geometries) item.dispose();
    for (const item of this.materials) item.dispose();
  }
}
