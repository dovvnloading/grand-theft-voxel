import * as THREE from 'three';
import { trafficApproaches, trafficJunctions, trafficSignal, trafficSignalOutage, type TrafficApproach, type TrafficJunction } from '../traffic-controls';
import type { GameState, Vec2, ViewBounds, WorldDefinition } from '../core/types';
import { worldCollisionIndex } from '../navigation';
import { registerPracticalLights, unregisterPracticalLights, type PracticalLamp } from './practical-lighting';
import { SIGNAL_COLORS, SIGNAL_DIM, SIGNAL_LIT, TrafficSignalMaterials, type TrafficSignalEnvironment } from './traffic-signal-materials';

const CHUNK = 160;
const COLORS = { steel: 0x4b515a, zinc: 0xa6adb5, dark: 0x191d24, concrete: 0x999b97, paint: 0xe5e5df };
const ASPECTS = ['red', 'amber', 'green'] as const;
const unlit = new THREE.Color(0);
interface Instance { matrix: THREE.Matrix4; color: number }
interface Lamp { junction: TrafficJunction; axis: 'x' | 'z'; aspect: number; color: number }
interface SignalPool { junction: TrafficJunction; axis: 'x' | 'z'; color: number; light: PracticalLamp }
interface Chunk {
  root: THREE.Group; x: number; z: number; lamps?: THREE.InstancedMesh; halos?: THREE.InstancedMesh;
  spill?: THREE.InstancedMesh; aspects: Lamp[]; pools: SignalPool[];
}
interface Draft {
  solid: Instance[]; metal: Instance[]; ground: Instance[]; octagons: Instance[]; rings: Instance[];
  lenses: Instance[]; halos: Instance[]; spill: Instance[]; aspects: Lamp[]; pools: SignalPool[];
  vertices: number[]; normals: number[]; uv: number[];
}

/** Shared road authority drives every visible control. Simulation time owns
 * the light phases, so pausing cannot turn a red light green. */
export class TrafficControlSet {
  readonly root = new THREE.Group();
  private world?: WorldDefinition;
  private junctions: readonly TrafficJunction[] = [];
  private chunks: Chunk[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private readonly box = new THREE.BoxGeometry(1, 1, 1);
  private readonly octagon = new THREE.CylinderGeometry(1, 1, 1, 8, 1, false, Math.PI / 8);
  private readonly lens = new THREE.CircleGeometry(1, 24);
  private readonly ring = new THREE.TorusGeometry(1, .13, 6, 24);
  private readonly plane = new THREE.PlaneGeometry(1, 1);
  private readonly structure = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .61, metalness: .24 });
  private readonly metal = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .29, metalness: .76 });
  private readonly paint = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95, metalness: 0 });
  private readonly optics = new TrafficSignalMaterials();
  private readonly atlas: THREE.CanvasTexture;
  private readonly signMaterial: THREE.MeshStandardMaterial;
  private readonly labels = new Map<string, number>();
  private readonly canvas: HTMLCanvasElement;
  private readonly brush: CanvasRenderingContext2D;
  private readonly dummy = new THREE.Object3D();
  private readonly point = new THREE.Vector3();
  private readonly normal = new THREE.Vector3();
  private readonly color = new THREE.Color();

  constructor(private scene: THREE.Scene, applyLighting: (root: THREE.Object3D) => void) {
    this.root.name = 'traffic-controls'; this.scene.add(this.root);
    this.canvas = document.createElement('canvas'); this.canvas.width = 2048; this.canvas.height = 1024;
    this.brush = this.canvas.getContext('2d')!;
    this.atlas = new THREE.CanvasTexture(this.canvas); this.atlas.colorSpace = THREE.SRGBColorSpace; this.atlas.anisotropy = 4;
    this.signMaterial = new THREE.MeshStandardMaterial({ map: this.atlas, roughness: .72, metalness: .02,
      alphaTest: .25, side: THREE.FrontSide, emissive: 0xffffff, emissiveMap: this.atlas, emissiveIntensity: .1 });
    const materials = new THREE.Group();
    for (const material of [this.structure, this.metal, this.paint, this.signMaterial]) materials.add(new THREE.Mesh(this.box, material));
    applyLighting(materials);
  }

  update(world: WorldDefinition, time: number, view: ViewBounds, hidden: boolean, environment: TrafficSignalEnvironment = {},
    state?: Pick<GameState, 'civic'>): void {
    this.root.visible = !hidden;
    if (hidden) return;
    this.optics.update(environment);
    const darkness = THREE.MathUtils.clamp(environment.darkness ?? 1, 0, 1);
    if (world !== this.world) {
      this.world = world;
      const junctions = trafficJunctions(world);
      // Weather wrappers do not require rebuilding an unchanged road network.
      if (junctions.length !== this.junctions.length || junctions.some((j, i) => {
        const old = this.junctions[i];
        return j.id !== old.id || j.kind !== old.kind || j.speedLimit !== old.speedLimit;
      })) this.build(junctions, world);
    }
    for (const chunk of this.chunks) {
      chunk.root.visible = chunk.x + CHUNK >= view.minX - 25 && chunk.x <= view.maxX + 25
        && chunk.z + CHUNK >= view.minZ - 25 && chunk.z <= view.maxZ + 25;
      if (!chunk.root.visible || !chunk.lamps) continue;
      let changed = false, poolsChanged = false;
      for (let index = 0; index < chunk.aspects.length; index++) {
        const lamp = chunk.aspects[index];
        const outage = trafficSignalOutage(state, lamp.junction.id);
        const on = outage === 'failed' ? false : outage === 'testing' ? lamp.aspect === 0
          : trafficSignal(lamp.junction, lamp.axis, time) === ASPECTS[lamp.aspect];
        const key = on ? 1 : 0;
        if (lamp.color === key) continue;
        lamp.color = key;
        chunk.lamps.setColorAt(index, on ? SIGNAL_LIT[lamp.aspect] : SIGNAL_DIM[lamp.aspect]);
        chunk.halos?.setColorAt(index, on ? SIGNAL_LIT[lamp.aspect] : unlit);
        changed = true;
      }
      if (changed && chunk.lamps.instanceColor) chunk.lamps.instanceColor.needsUpdate = true;
      if (changed && chunk.halos?.instanceColor) chunk.halos.instanceColor.needsUpdate = true;
      for (let index = 0; index < chunk.pools.length; index++) {
        const pool = chunk.pools[index], outage = trafficSignalOutage(state, pool.junction.id);
        const aspect = outage === 'failed' ? -1 : outage === 'testing' ? 0
          : ASPECTS.indexOf(trafficSignal(pool.junction, pool.axis, time));
        // Mutable sources reuse the city's fixed practical-light pool. Color
        // switches with the lens, including the all-red clearance interval.
        pool.light.strength = aspect < 0 ? 0 : .038 + darkness * .17;
        if (pool.color === aspect) continue;
        const color = aspect < 0 ? 0 : SIGNAL_COLORS[aspect];
        pool.color = aspect; pool.light.color = color;
        chunk.spill?.setColorAt(index, this.color.setHex(color)); poolsChanged = true;
      }
      if (poolsChanged && chunk.spill?.instanceColor) chunk.spill.instanceColor.needsUpdate = true;
    }
  }

  private build(junctions: readonly TrafficJunction[], world: WorldDefinition): void {
    this.clear(); this.junctions = junctions;
    const drafts = new Map<string, Draft>();
    const bucket = (p: Vec2): Draft => {
      const key = `${Math.floor(p.x / CHUNK)}:${Math.floor(p.z / CHUNK)}`;
      let draft = drafts.get(key);
      if (!draft) {
        draft = { solid: [], metal: [], ground: [], octagons: [], rings: [], lenses: [], halos: [], spill: [],
          aspects: [], pools: [], vertices: [], normals: [], uv: [] };
        drafts.set(key, draft);
      }
      return draft;
    };
    const index = worldCollisionIndex(world);
    const clearPost = (p: Vec2, clearance = .38): boolean => !index.query(p.x - clearance, p.z - clearance,
      p.x + clearance, p.z + clearance).some(o => o.height > .25);
    for (const junction of junctions) for (const approach of trafficApproaches(junction)) {
      const draft = bucket(approach.stopLine); this.buildStopLine(draft, approach);
      // Keep narrow curb installations behind the crossing, outside the lane.
      let post: Vec2 | undefined;
      for (const verge of [.78, .33, 1.35, 2.0]) {
        for (const along of [1.05, .1, -1.1, -2.3, -3.4, -4.6, -5.8]) {
          const candidate = this.at(approach, along, approach.laneWidth / 2 + verge);
          if (clearPost(candidate, verge === .33 ? .14 : .38)) { post = candidate; break; }
        }
        if (post) break;
      }
      // An unusually crowded authored curb still receives its visible control.
      // This slim curb-face location leaves both the normal lane and walk clear;
      // never silently enforce a control merely because its first pole was blocked.
      post ??= this.at(approach, -.1, approach.laneWidth / 2 + .22);
      if (junction.kind === 'signal') this.buildSignal(draft, approach, post);
      else this.buildStopSign(draft, approach, post);
      const signDistance = Math.min(22, approach.approachLength - junction.stopDistance - 5);
      if (signDistance > 7) {
        const limitPost = this.at(approach, -signDistance, approach.laneWidth / 2 + .78);
        if (clearPost(limitPost)) this.buildSpeedSign(bucket(limitPost), approach, limitPost);
      }
    }
    for (const [key, draft] of drafts) {
      const [cx, cz] = key.split(':').map(Number);
      const root = new THREE.Group(); root.name = `traffic-control-block:${key}`;
      const chunk: Chunk = { root, x: cx * CHUNK, z: cz * CHUNK, aspects: draft.aspects, pools: draft.pools };
      const solid = this.instances(this.box, this.structure, draft.solid, true);
      const metal = this.instances(this.box, this.metal, draft.metal, true);
      const ground = this.instances(this.box, this.paint, draft.ground, false);
      const signs = this.instances(this.octagon, this.structure, draft.octagons, true);
      const rings = this.instances(this.ring, this.metal, draft.rings, true);
      const lamps = this.instances(this.lens, this.optics.lens, draft.lenses, false);
      const halos = this.instances(this.plane, this.optics.halo, draft.halos, false);
      const spill = this.instances(this.plane, this.optics.spill, draft.spill, false);
      for (const mesh of [solid, metal, ground, signs, rings, lamps, halos, spill]) if (mesh) root.add(mesh);
      if (lamps) chunk.lamps = lamps;
      if (halos) { chunk.halos = halos; halos.renderOrder = 2; }
      if (spill) { chunk.spill = spill; spill.renderOrder = 1; }
      for (const mesh of [lamps, halos, spill]) if (mesh?.instanceColor) mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      if (draft.vertices.length) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(draft.vertices, 3));
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(draft.normals, 3));
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(draft.uv, 2));
        geometry.computeBoundingBox(); geometry.computeBoundingSphere(); this.geometries.push(geometry);
        const labels = new THREE.Mesh(geometry, this.signMaterial); labels.receiveShadow = true; root.add(labels);
      }
      this.root.add(root); this.chunks.push(chunk);
      if (draft.pools.length) registerPracticalLights(this.scene, root, draft.pools.map(pool => pool.light));
    }
    this.atlas.needsUpdate = true;
  }

  private at(a: TrafficApproach, along: number, across: number): Vec2 {
    return { x: a.stopLine.x + a.forward.x * along + a.right.x * across,
      z: a.stopLine.z + a.forward.z * along + a.right.z * across };
  }
  private transform(p: Vec2, y: number, w: number, h: number, d: number, yaw = 0, pitch = 0): THREE.Matrix4 {
    this.dummy.position.set(p.x, y, p.z); this.dummy.scale.set(w, h, d);
    this.dummy.rotation.set(pitch, yaw, 0, 'YXZ'); this.dummy.updateMatrix(); return this.dummy.matrix.clone();
  }
  private part(draft: Draft, p: Vec2, y: number, w: number, h: number, d: number,
    color: number, yaw = 0, ground = false, pitch = 0, metal = false): void {
    (ground ? draft.ground : metal ? draft.metal : draft.solid).push({ matrix: this.transform(p, y, w, h, d, yaw, pitch), color });
  }
  private buildStopLine(draft: Draft, a: TrafficApproach): void {
    // Cover the old narrow .080-high painted line without z-fighting.
    const width = Math.max(1.8, a.laneWidth - .55);
    const top = a.junction.id.startsWith('vesper:') ? .088 : a.junction.id.startsWith('bellwether:') ? .108 : .138;
    this.part(draft, a.stopLine, top, width, .012, .42, COLORS.paint, -a.heading, true);
    if (a.junction.kind === 'stop') this.label(draft, 'road-stop', this.at(a, -4.2, 0), top + .008,
      Math.min(3.7, width - .15), 1.8, -a.heading, -Math.PI / 2);
  }
  private post(draft: Draft, a: TrafficApproach, p: Vec2, height: number, hefty: boolean): void {
    const width = hefty ? .23 : .13;
    const ground = a.junction.id.startsWith('vesper:') ? .18 : a.junction.id.startsWith('bellwether:') ? .039 : .07;
    this.part(draft, p, ground + .095, hefty ? .50 : .28, .19, hefty ? .50 : .28, COLORS.concrete, -a.heading);
    this.part(draft, p, ground + .20, hefty ? .38 : .20, .075, hefty ? .38 : .20, COLORS.zinc, -a.heading);
    this.part(draft, p, ground + .02 + height / 2, width, height, width, COLORS.steel, -a.heading);
    this.part(draft, p, ground + height + .05, width + .055, .07, width + .055, COLORS.zinc, -a.heading);
    if (hefty) {
      for (const side of [-1, 1]) for (const end of [-1, 1]) {
        const bolt = { x: p.x + a.right.x * .145 * side + a.forward.x * .145 * end,
          z: p.z + a.right.z * .145 * side + a.forward.z * .145 * end };
        this.part(draft, bolt, ground + .26, .065, .065, .065, COLORS.dark, -a.heading);
      }
      const front = { x: p.x - a.forward.x * .125, z: p.z - a.forward.z * .125 };
      this.part(draft, front, .90, .15, .36, .025, COLORS.zinc, -a.heading);
      this.part(draft, p, 1.31, .245, .15, .245, COLORS.paint, -a.heading);
    }
  }

  private buildSignal(draft: Draft, a: TrafficApproach, post: Vec2): void {
    this.post(draft, a, post, 6.15, true);
    const reach = Math.max(2.25, Math.min(4.6, a.laneWidth / 2 + .65));
    const center = { x: post.x - a.right.x * reach, z: post.z - a.right.z * reach };
    const arm = { x: post.x - a.right.x * reach / 2, z: post.z - a.right.z * reach / 2 };
    const yaw = -a.heading;
    this.part(draft, arm, 6.2, reach + .24, .20, .23, COLORS.steel, yaw, false, 0, true);
    this.part(draft, arm, 6.31, reach + .24, .038, .24, COLORS.zinc, yaw, false, 0, true);
    this.part(draft, post, 6.13, .39, .50, .34, COLORS.dark, yaw);
    this.part(draft, post, 6.25, .42, .055, .38, COLORS.zinc, yaw, false, 0, true);
    for (const side of [-1, 1]) {
      const hanger = { x: center.x + a.right.x * side * .87, z: center.z + a.right.z * side * .87 };
      this.part(draft, hanger, 5.97, .10, .47, .13, COLORS.steel, yaw, false, 0, true);
      this.part(draft, hanger, 6.20, .21, .28, .27, COLORS.dark, yaw);
    }
    // The upward-facing mast optics remain readable from both camera-facing
    // and far approaches. The vertical curb repeater still faces the driver.
    const housing = this.transform(center, 5.65, 1, 1, 1, yaw, -Math.PI * .28);
    const localPart = (frame: THREE.Matrix4, x: number, y: number, z: number,
      w: number, h: number, depth: number, color: number, metal = false): void => {
      (metal ? draft.metal : draft.solid).push({ matrix: this.localTransform(frame, x, y, z, w, h, depth), color });
    };
    // Graphite powder coat, a pale reflective edge, stepped backplate,
    // service seams and steel hinge fasteners keep the fixture legible unlit.
    localPart(housing, 0, 0, -.22, 3.04, 1.22, .075, COLORS.zinc, true);
    localPart(housing, 0, 0, -.165, 2.93, 1.11, .08, COLORS.dark);
    localPart(housing, 0, 0, .01, 2.67, .97, .37, COLORS.dark);
    localPart(housing, 0, -.025, -.285, 2.43, .80, .06, COLORS.steel);
    localPart(housing, 0, .49, .08, 2.79, .07, .44, COLORS.steel);
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      localPart(housing, side * 1.43, end * .51, -.11, .065, .065, .045, COLORS.zinc, true);
    }
    for (let aspect = 0; aspect < 3; aspect++) {
      const x = (aspect - 1) * .82;
      localPart(housing, x, 0, .235, .75, .82, .105, 0x0c1017);
      this.opticalFace(draft, a, housing, x, 0, .335, .278, aspect);
      // Individual cutoff hoods leave three separate wells instead of one
      // neon slab. Their short lips preserve the overhead camera sightline.
      localPart(housing, x, .375, .31, .75, .055, .20, COLORS.dark);
      localPart(housing, x - .35, .10, .32, .05, .49, .21, COLORS.dark);
      localPart(housing, x + .35, .10, .32, .05, .49, .21, COLORS.dark);
      localPart(housing, x, -.385, .29, .73, .05, .17, COLORS.steel);
    }

    const repeater = { x: post.x - a.forward.x * .14, z: post.z - a.forward.z * .14 };
    const curb = this.transform(repeater, 3.39, 1, 1, 1, yaw);
    localPart(curb, 0, 0, 0, .72, 1.99, .35, COLORS.dark);
    localPart(curb, 0, 0, -.20, .80, 2.10, .055, COLORS.zinc, true);
    for (const y of [-.77, .77]) localPart(curb, 0, y, -.29, .17, .15, .24, COLORS.steel, true);
    for (let aspect = 0; aspect < 3; aspect++) {
      const y = .59 - aspect * .59;
      localPart(curb, 0, y, .185, .58, .54, .055, 0x0c1017);
      this.opticalFace(draft, a, curb, 0, y, .255, .208, aspect);
      localPart(curb, 0, y + .265, .30, .61, .045, .33, COLORS.dark);
    }

    const surface = a.junction.id.startsWith('vesper:') ? .098 : a.junction.id.startsWith('bellwether:') ? .118 : .148;
    const pool = this.at(a, -2.4, 0);
    // Keep the pooled projector beyond the face and below its lower rim.
    // A pole moved back along a crowded curb must also clear its own housing
    // when the road pool lies ahead of it, rather than behind the stop bar.
    this.point.set(0, -.67, .46).applyMatrix4(housing);
    draft.spill.push({ matrix: this.transform(pool, surface, Math.min(a.laneWidth - .5, 4.8), 8.5, 1, yaw, -Math.PI / 2), color: 0 });
    draft.pools.push({ junction: a.junction, axis: a.axis, color: -1,
      light: { x: this.point.x, z: this.point.z, height: this.point.y, color: SIGNAL_COLORS[0], size: 8.2, strength: 0,
        target: { x: pool.x, y: surface, z: pool.z } } });
  }

  private localTransform(frame: THREE.Matrix4, x: number, y: number, z: number,
    width: number, height: number, depth: number): THREE.Matrix4 {
    return new THREE.Matrix4().makeTranslation(x, y, z).scale(new THREE.Vector3(width, height, depth)).premultiply(frame);
  }

  private opticalFace(draft: Draft, a: TrafficApproach, frame: THREE.Matrix4,
    x: number, y: number, z: number, radius: number, aspect: number): void {
    draft.rings.push({ matrix: this.localTransform(frame, x, y, z - .026, radius * 1.12, radius * 1.12, .22), color: COLORS.steel });
    // Opaque optical discs write real depth, so the road's existing reflection
    // ray can hit a bright source instead of an empty transparent billboard.
    draft.lenses.push({ matrix: this.localTransform(frame, x, y, z + .008, radius, radius, 1), color: SIGNAL_DIM[aspect].getHex() });
    draft.halos.push({ matrix: this.localTransform(frame, x, y, z + .014, radius * 4.8, radius * 4.8, 1), color: 0 });
    draft.aspects.push({ junction: a.junction, axis: a.axis, aspect, color: -1 });
  }

  private buildStopSign(draft: Draft, a: TrafficApproach, post: Vec2): void {
    this.post(draft, a, post, 3.2, false);
    const front = { x: post.x - a.forward.x * .095, z: post.z - a.forward.z * .095 };
    draft.octagons.push({ matrix: this.transform(front, 2.60, .87, .075, .87, -a.heading, Math.PI / 2), color: COLORS.zinc });
    const face = { x: front.x - a.forward.x * .05, z: front.z - a.forward.z * .05 };
    this.label(draft, 'stop', face, 2.60, 1.71, 1.71, -a.heading);
    const plaque = { x: post.x - a.forward.x * .10, z: post.z - a.forward.z * .10 };
    this.part(draft, plaque, 1.53, 1.02, .34, .055, COLORS.zinc, -a.heading);
    const plaqueFace = { x: plaque.x - a.forward.x * .04, z: plaque.z - a.forward.z * .04 };
    this.label(draft, 'all-way', plaqueFace, 1.53, 1, .32, -a.heading);
  }

  private buildSpeedSign(draft: Draft, a: TrafficApproach, post: Vec2): void {
    this.post(draft, a, post, 3.03, false);
    const back = { x: post.x - a.forward.x * .105, z: post.z - a.forward.z * .105 };
    this.part(draft, back, 2.51, 1.12, 1.46, .07, COLORS.zinc, -a.heading);
    const front = { x: back.x - a.forward.x * .045, z: back.z - a.forward.z * .045 };
    this.label(draft, `speed-${a.speedLimitKph}`, front, 2.51, 1.09, 1.43, -a.heading);
  }

  private label(draft: Draft, text: string, p: Vec2, y: number, width: number, height: number, yaw: number, pitch = 0): void {
    const index = this.labelSlot(text), col = index % 8, row = Math.floor(index / 8);
    const u0 = (col * 256 + 1) / this.canvas.width, u1 = (col * 256 + 255) / this.canvas.width;
    const v0 = 1 - (row * 256 + 255) / this.canvas.height, v1 = 1 - (row * 256 + 1) / this.canvas.height;
    const transform = this.transform(p, y, width, height, 1, yaw, pitch);
    this.normal.set(0, 0, 1).transformDirection(transform);
    for (const [x, z, u, v] of [[-.5, -.5, u0, v0], [.5, -.5, u1, v0], [.5, .5, u1, v1],
      [-.5, -.5, u0, v0], [.5, .5, u1, v1], [-.5, .5, u0, v1]]) {
      this.point.set(x, z, 0).applyMatrix4(transform);
      draft.vertices.push(this.point.x, this.point.y, this.point.z);
      draft.normals.push(this.normal.x, this.normal.y, this.normal.z); draft.uv.push(u, v);
    }
  }

  private labelSlot(text: string): number {
    const known = this.labels.get(text); if (known !== undefined) return known;
    const slot = this.labels.size;
    if (slot >= 32) throw new Error('Traffic sign atlas is full');
    this.labels.set(text, slot);
    const brush = this.brush;
    brush.save(); brush.translate((slot % 8) * 256, Math.floor(slot / 8) * 256);
    brush.clearRect(0, 0, 256, 256); brush.textAlign = 'center'; brush.textBaseline = 'middle';
    if (text === 'stop') {
      const octagon = (radius: number): void => {
        brush.beginPath();
        for (let i = 0; i < 8; i++) {
          const angle = Math.PI / 8 + i * Math.PI / 4;
          const x = 128 + Math.cos(angle) * radius, y = 128 + Math.sin(angle) * radius;
          if (!i) brush.moveTo(x, y); else brush.lineTo(x, y);
        }
        brush.closePath(); brush.fill();
      };
      brush.fillStyle = '#f5ead0'; octagon(131);
      brush.fillStyle = '#ad3028'; octagon(120);
      brush.fillStyle = '#fff4de'; brush.font = '900 65px Arial, sans-serif'; brush.fillText('STOP', 128, 130);
    } else if (text === 'all-way') {
      brush.fillStyle = '#eee8cf'; brush.fillRect(0, 0, 256, 256);
      brush.fillStyle = '#9e2e25'; brush.fillRect(5, 13, 246, 230);
      brush.fillStyle = '#fff5da'; brush.font = '800 48px Arial, sans-serif';
      brush.save(); brush.translate(128, 128); brush.scale(1, 3.3); brush.fillText('ALL WAY', 0, 0); brush.restore();
    } else if (text === 'road-stop') {
      brush.fillStyle = '#e6e2c4'; brush.font = '900 89px Arial, sans-serif';
      brush.save(); brush.translate(128, 128); brush.scale(.91, 2.0); brush.fillText('STOP', 0, 0); brush.restore();
    } else {
      const speed = text.slice('speed-'.length);
      brush.fillStyle = '#eee9d3'; brush.fillRect(0, 0, 256, 256);
      brush.strokeStyle = '#29352f'; brush.lineWidth = 5; brush.strokeRect(10, 9, 236, 238);
      brush.fillStyle = '#29352f'; brush.font = '800 29px Arial, sans-serif';
      brush.fillText('SPEED', 128, 39); brush.fillText('LIMIT', 128, 71);
      brush.font = '800 111px Arial, sans-serif'; brush.fillText(speed, 128, 145);
      brush.font = '700 25px Arial, sans-serif'; brush.fillText('km/h', 128, 223);
    }
    brush.restore(); this.atlas.needsUpdate = true; return slot;
  }

  private instances(geometry: THREE.BufferGeometry, material: THREE.Material, data: Instance[], shadow: boolean): THREE.InstancedMesh | undefined {
    if (!data.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, data.length);
    data.forEach((part, index) => { mesh.setMatrixAt(index, part.matrix); mesh.setColorAt(index, this.color.setHex(part.color)); });
    mesh.castShadow = shadow; mesh.receiveShadow = material instanceof THREE.MeshStandardMaterial;
    mesh.computeBoundingBox(); mesh.computeBoundingSphere(); return mesh;
  }
  private clear(): void {
    for (const chunk of this.chunks) {
      unregisterPracticalLights(this.scene, chunk.root);
      chunk.root.traverse(object => { if (object instanceof THREE.InstancedMesh) object.dispose(); });
      this.root.remove(chunk.root);
    }
    this.chunks = [];
    for (const geometry of this.geometries) geometry.dispose();
    this.geometries = [];
  }
  dispose(): void {
    this.clear(); this.scene.remove(this.root);
    this.box.dispose(); this.octagon.dispose(); this.lens.dispose(); this.ring.dispose(); this.plane.dispose();
    this.structure.dispose(); this.metal.dispose(); this.paint.dispose(); this.optics.dispose(); this.signMaterial.dispose(); this.atlas.dispose();
  }
}
