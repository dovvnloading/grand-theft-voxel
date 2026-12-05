import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NO_SCRIPT, NO_SCRIPT_VENUES, insideNoScriptVenue, noScriptActorDefinition, noScriptActorRecord,
  type NoScriptLoot, type NoScriptItemPhase, type NoScriptVenue } from '../no-script';
import type { GameState, NpcState, Vec2 } from '../core/types';
import type { Protagonist } from '../rare-types';
import type { StreetWardrobe } from './models';

type Rig = { root: THREE.Bone; leftArm: THREE.Bone; rightArm: THREE.Bone;
  leftForearm: THREE.Bone; rightForearm: THREE.Bone; leftHand: THREE.Bone; rightHand: THREE.Bone;
  leftLeg: THREE.Bone; rightLeg: THREE.Bone };
const smooth = (elapsed: number, duration: number) => THREE.MathUtils.smoothstep(elapsed, 0, duration);
export const noScriptFloorAt = (at: Vec2): number => NO_SCRIPT_VENUES.some(venue => insideNoScriptVenue(venue, at, .4)) ? .13 : 0;

/** Reuse the existing skinned adult rigs and their ordinary collision/damage bodies. */
export function noScriptActorLook(id: string): { color: number; skin: number; wardrobe: StreetWardrobe } | undefined {
  const actor = noScriptActorDefinition(id);
  if (!actor) return;
  return { color: actor.look.shirt, skin: actor.look.skin,
    wardrobe: actor.role === 'security' || actor.venueId === 'vale-row' ? 'suit'
      : actor.role === 'staff' ? actor.venueId === 'static' ? 'headphones' : 'apron'
      : actor.venueId === 'static' ? 'bomber' : 'coat' };
}

export function noScriptHandsBusy(state: GameState): boolean {
  const scene = state.noScript, incident = scene?.active;
  return !!incident?.hostage || (incident?.surrenderSeconds ?? 0) > 0
    || !!scene?.playerAction && state.time - scene.playerAction.since < .46;
}

/** Apply after ordinary locomotion and damage poses; never animate an injured body out of its reaction. */
export function poseNoScriptActor(model: THREE.Group, actor: NpcState, state: GameState, reducedMotion: boolean): void {
  const record = noScriptActorRecord(state, actor.id), rig = model.userData.characterRig as Rig | undefined;
  if (!record || !rig || actor.health <= 0 || actor.stunTimer > 0 || actor.reaction || actor.mode === 'downed') return;
  const elapsed = Math.max(0, state.time - record.since), blend = reducedMotion ? 1 : smooth(elapsed, .3);
  const tremor = reducedMotion ? 0 : Math.sin(state.time * 4.7 + actor.id.length) * .014;
  if (record.behavior === 'surrender' || record.behavior === 'freeze' || record.behavior === 'held') {
    const raised = record.behavior === 'freeze' ? 1.75 : record.behavior === 'held' ? 2.14 : 2.48;
    rig.leftArm.rotation.set(raised * blend + tremor, -.10 * blend, -.36 * blend);
    rig.rightArm.rotation.set((raised + .08) * blend - tremor, .10 * blend, .36 * blend);
    rig.leftForearm.rotation.x = rig.rightForearm.rotation.x = -.42 * blend;
    rig.leftHand.rotation.z = -.16 * blend; rig.rightHand.rotation.z = .16 * blend;
    rig.root.rotation.x = .025 * blend;
    if (record.behavior === 'held') {
      rig.root.rotation.z = -.035;
      rig.leftLeg.rotation.x *= .45; rig.rightLeg.rotation.x *= .45;
    }
  } else if (record.behavior === 'released') {
    const raised = reducedMotion ? .4 : 2.1 * (1 - smooth(elapsed, 1.1));
    rig.leftArm.rotation.set(raised, -.1, -.2); rig.rightArm.rotation.set(raised + .12, .1, .2);
    rig.leftForearm.rotation.x = rig.rightForearm.rotation.x = -.3;
  } else if (record.behavior === 'resist') {
    rig.leftArm.rotation.set(1.42, -.10, -.27); rig.rightArm.rotation.set(1.20, .1, .22);
    rig.leftForearm.rotation.x = -.62; rig.rightForearm.rotation.x = -.48;
    rig.root.rotation.x = -.035;
  } else if (record.behavior === 'flee') {
    rig.root.rotation.x -= .08;
    if (!actor.moving) { rig.leftArm.rotation.x = 1.4; rig.rightArm.rotation.x = 1.3; }
  } else if (record.behavior === 'recover') {
    const raised = reducedMotion ? 0 : 1 - smooth(elapsed, 1.4);
    rig.leftArm.rotation.x += raised * 1.45; rig.rightArm.rotation.x += raised * 1.3;
  } else if (record.behavior === 'ambient' && !actor.moving && noScriptActorDefinition(actor.id)?.role === 'staff') {
    rig.leftArm.rotation.x = .22; rig.rightArm.rotation.x = .38;
    rig.rightForearm.rotation.x = -.30;
  }
}

/** Hands-up, collection and restraint poses share the protagonist's existing rig. */
export function poseNoScriptPlayer(model: THREE.Group, state: GameState, reducedMotion: boolean): void {
  const scene = state.noScript, incident = scene?.active, rig = model.userData.characterRig as Rig | undefined;
  if (!scene || !rig || state.player.vehicleId || state.player.health <= 0 || state.recoveryTimer > 0
    || state.combat.statuses.some(status => status.targetKind === 'player' && status.kind === 'stun')) return;
  if ((incident?.surrenderSeconds ?? 0) > 0) {
    const raised = reducedMotion ? 1 : smooth(incident!.surrenderSeconds, .28);
    rig.leftArm.rotation.set(2.45 * raised, -.1, -.35); rig.rightArm.rotation.set(2.50 * raised, .1, .35);
    rig.leftForearm.rotation.x = rig.rightForearm.rotation.x = -.5 * raised;
    return;
  }
  const hold = incident?.hostage;
  if (hold) {
    const elapsed = Math.max(0, state.time - hold.since);
    const amount = reducedMotion ? hold.phase === 'releasing' ? 0 : 1
      : hold.phase === 'grabbing' ? smooth(elapsed, NO_SCRIPT.grabSeconds)
      : hold.phase === 'releasing' ? 1 - smooth(elapsed, NO_SCRIPT.releaseSeconds) : 1;
    // The companion body is .72 m ahead. Reach across the upper torso with the
    // left arm; the simulation owns both feet and checks the entire shared move.
    rig.leftArm.rotation.set(1.59 * amount, -.08 * amount, -.31 * amount);
    rig.leftForearm.rotation.set(-.16 * amount, -.24 * amount, -.15 * amount);
    rig.rightArm.rotation.set(.74 * amount, .08 * amount, .18 * amount);
    rig.rightForearm.rotation.x = -.35 * amount;
    rig.root.rotation.x = -.035 * amount;
    rig.leftLeg.rotation.x *= .55; rig.rightLeg.rotation.x *= .55;
    return;
  }
  const action = scene.playerAction;
  if (!action || state.time - action.since > .46) return;
  const elapsed = Math.max(0, state.time - action.since);
  const reach = reducedMotion ? .45 : Math.sin(Math.min(1, elapsed / .46) * Math.PI);
  if (action.kind === 'collect') {
    rig.root.rotation.x = -.12 * reach;
    rig.rightArm.rotation.set(1.24 * reach, -.12 * reach, -.12 * reach);
    rig.leftArm.rotation.set(.46 * reach, 0, -.14 * reach);
    rig.rightForearm.rotation.x = -.35 * reach;
  } else if (action.kind === 'break') {
    rig.rightArm.rotation.set((reducedMotion ? .9 : 2.15 - elapsed * 3.6) * reach, .12, .08);
    rig.leftArm.rotation.set(.9 * reach, -.10, -.3);
    rig.root.rotation.y = -.10 * reach;
  }
}

/** A clear open palm distinguishes a waiting officer from a firing animation. */
export function poseNoScriptOfficer(model: THREE.Group, actor: NpcState): void {
  if (actor.health <= 0 || actor.stunTimer > 0 || actor.reaction) return;
  const action = actor.pursuit?.action;
  if (action !== 'contain' && action !== 'surrender') return;
  const rig = model.userData.characterRig as Rig | undefined;
  if (!rig) return;
  rig.leftArm.rotation.set(action === 'contain' ? 1.55 : 1.15, -.12, -.24);
  rig.leftForearm.rotation.x = -.5; rig.leftHand.rotation.z = -.18;
}

interface Prop {
  venue: NoScriptVenue; item: NoScriptLoot; root: THREE.Group; goods: THREE.Group;
  glass: THREE.Mesh | null; fragments: THREE.InstancedMesh | null;
  phase: NoScriptItemPhase | null; brokenAt: number; lastScatter: number;
  takenAt: number; pickupTarget: THREE.Vector3;
}

/** A small, bounded street set: three real shops, nine removable stock groups, two carried bags. */
export class NoScriptSet {
  private readonly root = new THREE.Group();
  private readonly unit = new THREE.BoxGeometry();
  private readonly solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .77, metalness: .10 });
  private readonly glass = new THREE.MeshStandardMaterial({ color: 0xd9d8e4, roughness: .18, metalness: .1,
    transparent: true, opacity: .22, depthWrite: false });
  private readonly shards = new THREE.MeshStandardMaterial({ color: 0xbfc1ce, roughness: .28, metalness: .18 });
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly props: Prop[] = [];
  private readonly bags = new Map<Protagonist, THREE.Group>();
  private readonly transform = new THREE.Object3D();
  private readonly bagPosition = new THREE.Vector3();
  private readonly bagRotation = new THREE.Quaternion();
  private readonly tint = new THREE.Color();
  private progress: GameState['noScript'];

  constructor(scene: THREE.Scene, shade?: (model: THREE.Object3D) => void) {
    this.root.name = 'no-script-physical-valuables'; scene.add(this.root);
    for (const venue of NO_SCRIPT_VENUES) for (const item of venue.loot) this.props.push(this.createProp(venue, item));
    for (const lead of ['mara', 'kian'] as const) this.bags.set(lead, this.createBag(lead));
    shade?.(this.root);
  }

  private box(parts: THREE.BufferGeometry[], x: number, y: number, z: number,
    width: number, height: number, depth: number, color: number, yaw = 0, roll = 0): void {
    const shape = this.unit.clone(); shape.scale(width, height, depth);
    if (yaw) shape.rotateY(yaw); if (roll) shape.rotateZ(roll); shape.translate(x, y, z);
    this.tint.setHex(color);
    const colors = new Float32Array(shape.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) { colors[i] = this.tint.r; colors[i + 1] = this.tint.g; colors[i + 2] = this.tint.b; }
    shape.setAttribute('color', new THREE.BufferAttribute(colors, 3)); parts.push(shape);
  }

  private finish(parts: THREE.BufferGeometry[], parent: THREE.Object3D, name: string, material: THREE.Material = this.solid): THREE.Mesh {
    const geometry = mergeGeometries(parts, false)!; parts.forEach(part => part.dispose());
    this.geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name; mesh.castShadow = material === this.solid;
    mesh.receiveShadow = true; parent.add(mesh); return mesh;
  }

  private createProp(venue: NoScriptVenue, item: NoScriptLoot): Prop {
    const root = new THREE.Group(), goods = new THREE.Group();
    root.name = `no-script:${venue.id}:${item.id}`; goods.name = `${root.name}:stock`;
    root.position.set(item.position.x, item.height + (item.kind === 'till' ? .06 : 0), item.position.z);
    this.root.add(root); root.add(goods);
    const body: THREE.BufferGeometry[] = [], stock: THREE.BufferGeometry[] = [];
    const luxury = venue.id === 'vale-row', night = venue.id === 'static';
    const ink = 0x39333e, paper = 0xe8e1db, trim = 0xc3bbc9;
    let glass: THREE.Mesh | null = null, fragments: THREE.InstancedMesh | null = null;
    if (item.kind === 'till') {
      // The register remains on the right side of the counter. This removable
      // cash tray sits on its clear customer edge, separate from that register.
      this.box(body, 0, .025, 0, 1.08, .05, .58, ink);
      for (const x of [-.53, .53]) this.box(body, x, .075, 0, .035, .10, .58, trim);
      for (const z of [-.28, .28]) this.box(body, 0, .075, z, 1.06, .10, .035, trim);
      for (const x of [-.18, .18]) this.box(body, x, .07, 0, .025, .09, .52, ink);
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * .35;
        this.box(stock, x, .08, -.02, .28, .07 + i * .014, .39, paper);
        this.box(stock, x, .122 + i * .014, -.02, .09, .012, .40, 0x82718c);
        this.box(stock, x + .075, .124 + i * .014, -.02, .035, .013, .13, 0x665a70);
      }
    } else if (item.kind === 'bundle') {
      this.box(body, 0, .015, 0, 2.80, .03, 1.55, luxury ? 0x7e6d78 : 0x6f6474);
      for (let index = 0; index < 3; index++) {
        const x = (index - 1) * .88, color = [0x595e70, 0x937584, 0xb2a5b6][index];
        if (luxury) {
          this.box(stock, x, .14, 0, .78, .24, 1.12, ink);
          this.box(stock, x, .28, 0, .82, .055, 1.16, color);
          this.box(stock, x, .314, 0, .09, .016, 1.18, trim);
          this.box(stock, x + .22, .32, .3, .22, .02, .21, paper);
        } else {
          for (let layer = 0; layer < 3; layer++) {
            const y = .075 + layer * .09;
            this.box(stock, x, y, 0, .78 - layer * .02, .085, 1.1 - layer * .04, color);
            this.box(stock, x, y + .044, -.18, .28, .018, .12, paper);
            if (night) this.box(stock, x + .19, y + .046, .23, .045, .018, .38, 0xe1d5de);
          }
          if (!night) this.box(stock, x, .321, 0, .075, .016, 1.13, paper);
        }
      }
    } else {
      this.box(body, 0, .03, 0, 1.26, .06, 1.08, ink);
      this.box(body, 0, .075, 0, 1.17, .035, .99, luxury ? 0x77647f : 0x695b72);
      for (const x of [-.61, .61]) for (const z of [-.52, .52])
        this.box(body, x, .25, z, .035, .45, .035, trim);
      for (const x of [-.62, .62]) this.box(body, x, .475, 0, .035, .035, 1.08, trim);
      for (const z of [-.53, .53]) this.box(body, 0, .475, z, 1.26, .035, .035, trim);
      const panes: THREE.BufferGeometry[] = [];
      this.box(panes, 0, .47, 0, 1.22, .018, 1.04, 0xffffff);
      for (const x of [-.61, .61]) this.box(panes, x, .27, 0, .015, .40, 1.04, 0xffffff);
      for (const z of [-.52, .52]) this.box(panes, 0, .27, z, 1.22, .40, .015, 0xffffff);
      glass = this.finish(panes, root, 'breakable-display-glass', this.glass);
      if (luxury) for (let index = 0; index < 3; index++) {
        const x = (index - 1) * .38;
        this.box(stock, x, .13, 0, .30, .075, .72, 0x5b4e67);
        this.box(stock, x, .18, 0, .17, .06, .49, trim);
        this.box(stock, x, .23, -.04, .24, .055, .26, 0x6b6474);
        this.box(stock, x, .263, -.04, .18, .012, .20, 0xf3eef3);
        this.box(stock, x + .035, .271, -.04, .02, .008, .11, ink);
      } else if (night) {
        for (let index = 0; index < 5; index++) {
          const x = -.37 + index * .18;
          this.box(stock, x, .14, .02, .14, .10, .70, [0x574760, 0x78515d, 0x4b5268][index % 3]);
          this.box(stock, x, .2, .02, .125, .018, .53, paper);
          this.box(stock, x, .213, -.09, .08, .009, .025, ink);
        }
      } else {
        for (let index = 0; index < 3; index++) {
          const x = (index - 1) * .36;
          this.box(stock, x, .17, 0, .30, .16, .63, index % 2 ? 0x856a69 : 0x554650);
          this.box(stock, x, .26, .10, .31, .035, .33, index % 2 ? 0x987c78 : 0x685565);
          this.box(stock, x, .282, .22, .07, .016, .065, trim);
        }
      }
      fragments = new THREE.InstancedMesh(this.unit, this.shards, 10);
      fragments.name = 'display-glass-debris'; fragments.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      fragments.frustumCulled = false; fragments.visible = false; this.root.add(fragments);
    }
    this.finish(body, root, 'retained-fixture'); this.finish(stock, goods, 'removable-merchandise');
    return { venue, item, root, goods, glass, fragments, phase: null, brokenAt: -1, lastScatter: -1,
      takenAt: -1, pickupTarget: new THREE.Vector3() };
  }

  private createBag(lead: Protagonist): THREE.Group {
    const group = new THREE.Group(), parts: THREE.BufferGeometry[] = [];
    group.name = `no-script-loot-${lead}`; group.visible = false; this.root.add(group);
    this.box(parts, .57, .85, .08, .40, .54, .61, 0x3b3443);
    this.box(parts, .58, 1.12, .08, .40, .055, .61, 0x61576b);
    for (const z of [-.14, .28]) this.box(parts, .58, .86, z, .42, .57, .055, 0x817188);
    this.box(parts, .57, 1.23, .08, .08, .19, .40, 0x817188);
    this.box(parts, .79, .92, -.02, .018, .18, .17, 0xd4c9d7);
    // A diagonal canvas strap frees both hands for release and surrender.
    this.box(parts, .10, 1.18, -.25, .07, .98, .035, 0x817188, 0, -.47);
    this.finish(parts, group, 'carried-canvas-bag'); return group;
  }

  update(state: GameState, focus: Vec2, hidden: boolean, reducedMotion: boolean): void {
    this.root.visible = !hidden;
    if (hidden) return;
    const restored = this.progress !== state.noScript;
    this.progress = state.noScript;
    for (const prop of this.props) {
      const phase = state.noScript?.records[prop.venue.id]?.items[prop.item.id] ?? 'available';
      const visible = Math.hypot(prop.item.position.x - focus.x, prop.item.position.z - focus.z) < NO_SCRIPT.unloadDistance;
      prop.root.visible = visible;
      if (restored) { prop.brokenAt = -1; prop.lastScatter = -1; prop.takenAt = -1; }
      if (!restored && prop.phase === 'available' && (phase === 'exposed' || phase === 'destroyed')) prop.brokenAt = state.time;
      if (!restored && phase === 'taken' && prop.phase !== null && prop.phase !== 'taken') {
        prop.takenAt = state.time;
        prop.pickupTarget.set(state.player.x - prop.root.position.x, 1.18 - prop.root.position.y,
          state.player.z - prop.root.position.z);
      }
      prop.phase = phase;
      const collecting = !reducedMotion && phase === 'taken' && prop.takenAt >= 0 && state.time - prop.takenAt < .28;
      prop.goods.visible = phase === 'available' || phase === 'exposed' || collecting;
      if (collecting) {
        const progress = smooth(Math.max(0, state.time - prop.takenAt), .28);
        prop.goods.position.copy(prop.pickupTarget).multiplyScalar(progress);
        prop.goods.position.y += Math.sin(progress * Math.PI) * .18;
        prop.goods.scale.setScalar(1 - progress * .75);
      } else { prop.goods.position.set(0, 0, 0); prop.goods.scale.setScalar(1); }
      if (prop.glass) prop.glass.visible = phase === 'available';
      if (!prop.fragments) continue;
      prop.fragments.visible = visible && phase !== 'available';
      if (!prop.fragments.visible) continue;
      const scatter = reducedMotion || prop.brokenAt < 0 ? 1 : Math.min(1, Math.max(0, (state.time - prop.brokenAt) / .65));
      if (scatter === prop.lastScatter) continue;
      prop.lastScatter = scatter;
      for (let i = 0; i < 10; i++) {
        const spread = .35 + (i % 4) * .35;
        const dx = -.25 - spread * scatter, dz = Math.sin(i * 2.4) * (.25 + scatter * .65);
        const y = .145 + (prop.item.height + .2 - .145) * (1 - scatter) + Math.sin(scatter * Math.PI) * .18;
        this.transform.position.set(prop.item.position.x + dx, y, prop.item.position.z + dz);
        this.transform.rotation.set(scatter < 1 ? scatter * (i + 1) : 0, i * .8, scatter < 1 ? scatter * 2.2 : 0);
        this.transform.scale.set(.07 + (i % 3) * .045, .015, .06 + (i % 4) * .025);
        this.transform.updateMatrix(); prop.fragments.setMatrixAt(i, this.transform.matrix);
      }
      prop.fragments.instanceMatrix.needsUpdate = true;
    }
  }

  /** Keep each bag on its real carrier across a character switch. No model is reparented. */
  updateCarriers(state: GameState, player: THREE.Group, mara: THREE.Group | undefined,
    kian: THREE.Group | undefined, hidden: boolean, reducedMotion: boolean): void {
    const incident = state.noScript?.active;
    for (const lead of ['mara', 'kian'] as const) {
      const bag = this.bags.get(lead)!;
      const active = state.protagonists.active === lead;
      const model = active ? player : lead === 'mara' ? mara : kian;
      const actor = active ? null : state.peds.find(ped => ped.id === `partner-${lead}`);
      const riding = active ? !!state.player.vehicleId : !!actor?.vehicleId;
      bag.visible = !hidden && !!model?.visible && !riding && (incident?.carriers[lead] ?? 0) > 0;
      if (!bag.visible || !model) continue;
      const anchor = (model.userData.characterRig as Rig | undefined)?.root ?? model;
      anchor.updateWorldMatrix(true, false);
      anchor.getWorldPosition(this.bagPosition); anchor.getWorldQuaternion(this.bagRotation);
      bag.position.copy(this.bagPosition); bag.quaternion.copy(this.bagRotation);
      if (!reducedMotion && (active ? state.player.moving : actor?.moving))
        bag.rotation.z += Math.sin(state.time * 9) * .025;
    }
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const prop of this.props) prop.fragments?.dispose();
    this.geometries.forEach(geometry => geometry.dispose());
    this.unit.dispose(); this.solid.dispose(); this.glass.dispose(); this.shards.dispose();
    this.root.clear(); this.props.length = 0; this.bags.clear();
  }
}
