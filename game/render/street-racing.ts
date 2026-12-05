import * as THREE from 'three';
import type { GameState, Vec2 } from '../core/types';
import { streetRaceDefinition } from '../street-racing-content';
import type { StreetRaceDefinition } from '../street-racing-types';
import { disposeModel } from './models';
import { ROAD_TOP } from './street-network';
import { GATE_POST_OFFSET } from '../core/street-racing';

function disposeScenery(group: THREE.Group): void {
  group.traverse(object => { if (object instanceof THREE.InstancedMesh) object.dispose(); });
  disposeModel(group);
}

/** Small, bounded road-side sets. All competing cars remain ordinary physical vehicles. */
function blockSet(name: string) {
  const root = new THREE.Group(); root.name = name;
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const materials = new Map<number, THREE.MeshStandardMaterial>();
  const batches = new Map<string, { material: THREE.MeshStandardMaterial; shadow: boolean; matrices: THREE.Matrix4[] }>();
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: number, glowing = false) => {
    const key = color + (glowing ? 0x1000000 : 0);
    let material = materials.get(key);
    if (!material) {
      material = new THREE.MeshStandardMaterial({ color, roughness: .88, emissive: glowing ? color : 0, emissiveIntensity: glowing ? .65 : 0 });
      materials.set(key, material);
    }
    const shadow = h > .2, batchKey = `${key}/${shadow}`;
    let batch = batches.get(batchKey);
    if (!batch) { batch = { material, shadow, matrices: [] }; batches.set(batchKey, batch); }
    batch.matrices.push(new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
  };
  const compile = () => {
    for (const [key, batch] of batches) {
      const mesh = new THREE.InstancedMesh(cube, batch.material, batch.matrices.length);
      mesh.name = `${name}-blocks-${key}`;
      batch.matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
      mesh.castShadow = batch.shadow; mesh.receiveShadow = true;
      mesh.computeBoundingSphere(); root.add(mesh);
    }
  };
  return { root, box, compile };
}

function cone(set: ReturnType<typeof blockSet>, x: number, z: number, accent = 0xc8814d): void {
  set.box(x, .075, z, .77, .13, .77, 0x24292c);
  set.box(x, .25, z, .45, .25, .45, accent);
  set.box(x, .45, z, .33, .15, .33, 0xd7d1b9);
  set.box(x, .62, z, .21, .20, .21, accent);
}

function createMeet(race: StreetRaceDefinition) {
  const set = blockSet('street-race-meet-' + race.id), { box, root } = set;
  root.position.set(race.start.x, ROAD_TOP, race.start.z); root.rotation.y = -race.heading;
  // Match the core's right-lane grid: centres 4, 11.5, 19 and 26.5 m back,
  // all 2.35 m right of the course. The opposing lane stays open and unmarked.
  const lane = 2.35;
  for (let row = 0; row < 2; row++) for (let cell = 0; cell < 6; cell++) {
    if ((row + cell) % 2) continue;
    box(lane - 1.75 + cell * .7, .03, -.34 + row * .7, .66, .018, .66, 0xc6c2b1);
  }
  for (let slot = 0; slot < 4; slot++) {
    const centre = 4 + slot * 7.5, front = centre - 2.4;
    box(lane, .03, front, 2.8, .02, .10, 0xbcb8a5);
    for (const edge of [-1, 1]) box(lane + edge * 1.35, .03, front + .7, .10, .02, 1.4, 0xbcb8a5);
  }
  for (const side of [-1, 1]) {
    for (const z of side > 0 ? [-3.5, 4, 11.5, 19, 26.5, 30] : [-3.5]) cone(set, side * 6.35, z);
    // Tungsten work lamps on tripods. No flashing light is used for discovery.
    const lx = side * 6.6, lz = side > 0 ? -6.5 : 21;
    box(lx, .1, lz, 1.1, .14, 1.1, 0x30353a);
    box(lx, 1.48, lz, .10, 2.9, .10, 0x9a9990);
    box(lx, 2.98, lz, 1.15, .55, .4, 0x514c3e);
    box(lx, 2.98, lz + .22, .92, .38, .06, 0xffd89a, true);
    const light = new THREE.PointLight(0xffcf91, 17, 20, 2); light.position.set(lx, 3, lz + .5); root.add(light);
  }
  // A battered folding table, cash tin, timing sheet, portable CB and a closed tool case.
  box(6.35, .9, 1, 1.1, .13, 2.15, 0x746a53);
  for (const dx of [-.38, .38]) for (const dz of [-.8, .8]) box(6.35 + dx, .46, 1 + dz, .08, .85, .08, 0x5a6061);
  box(6.32, 1.1, .43, .61, .26, .52, 0x3c5954);
  box(6.32, 1.24, .43, .54, .035, .44, 0xa8aaa1);
  box(6.31, 1.0, 1.35, .72, .025, .69, 0xcac4a8);
  for (let i = 0; i < 4; i++) box(6.32, 1.017, 1.15 + i * .12, .48, .008, .025, 0x44493f);
  box(6.3, 1.12, 1.86, .71, .31, .33, 0x2e3437);
  box(6.05, 1.53, 1.93, .025, .6, .025, 0xa8aba7);
  box(6.35, .21, 3.7, .92, .4, 1.25, 0x414746);
  box(6.35, .43, 3.7, .8, .07, 1.12, 0x5a6260);
  for (const z of [3.3, 4.1]) box(5.87, .3, z, .04, .14, .14, 0xafa28b);
  // The light board faces back along the grid. Top repeaters stay legible from
  // the overhead camera on both east- and west-facing courses.
  box(6.35, 1.65, -2, .12, 3.3, .12, 0x777d79);
  box(6.35, 3.2, -2, 1.95, .65, .5, 0x24292b);
  const lamps: THREE.MeshStandardMaterial[] = [];
  for (let index = 0; index < 3; index++) {
    const material = new THREE.MeshStandardMaterial({ color: 0x5b3029, emissive: 0xd9643d, emissiveIntensity: .05, roughness: .35 });
    const x = 5.8 + index * .55;
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(.31, .31, .09), material);
    lamp.position.set(x, 3.23, -1.7); root.add(lamp);
    const repeater = new THREE.Mesh(new THREE.BoxGeometry(.31, .035, .28), material);
    repeater.position.set(x, 3.55, -2); root.add(repeater); lamps.push(material);
  }
  set.compile();
  return { root, lamps };
}

function createGate(next: boolean) {
  const set = blockSet(next ? 'street-race-next-gate' : 'street-race-following-gate');
  const accent = next ? 0xe9bf78 : 0x97a79f;
  for (const side of [-1, 1]) {
    // The posts mark the scoring line exactly (core/street-racing crossesGate).
    const post = side * GATE_POST_OFFSET, sign = side * (GATE_POST_OFFSET - .45);
    cone(set, post, 0, accent);
    set.box(post, 1.25, 0, .08, 1.3, .08, 0x797f7c);
    set.box(sign, 1.65, 0, .87, .46, .065, accent, next);
    // Two face-on contrasting bars keep the marker readable without relying on color.
    for (const dx of [-.20, .20]) set.box(sign + dx, 1.65, -.045, .13, .39, .025, 0x242b2b);
  }
  const paint = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: next ? .75 : .25, depthWrite: false });
  const stripe = new THREE.BoxGeometry(1, 1, 1);
  for (let index = 0; index < 9; index++) {
    const mesh = new THREE.Mesh(stripe, paint); mesh.scale.set(.85, .018, .12); mesh.position.set(-4.4 + index * 1.1, .035, 0); set.root.add(mesh);
  }
  for (const side of [-1, 1]) {
    const mesh = new THREE.Mesh(stripe, paint); mesh.scale.set(1.5, .02, .23); mesh.rotation.y = -side * .65;
    mesh.position.set(side * .58, .04, 2.7); set.root.add(mesh);
  }
  set.compile();
  return set.root;
}

export class StreetRacingSet {
  private readonly root = new THREE.Group();
  private readonly next = createGate(true);
  private readonly following = createGate(false);
  private meet: ReturnType<typeof createMeet> | null = null;
  private raceId = '';

  constructor(scene: THREE.Scene) {
    this.root.name = 'after-hours-racing'; this.root.add(this.next, this.following); scene.add(this.root);
    this.next.visible = this.following.visible = false;
  }

  update(state: GameState, focus: Vec2, hidden: boolean): void {
    const racing = state.racing, run = racing?.active;
    const id = run?.raceId ?? racing?.meet?.raceId;
    const definition = id && streetRaceDefinition(id);
    this.root.visible = !hidden && !!definition && !state.safehouse.inside && !state.recoveryTimer;
    if (!definition) {
      if (this.meet) { disposeScenery(this.meet.root); this.meet = null; this.raceId = ''; }
      this.next.visible = this.following.visible = false; return;
    }
    if (definition.id !== this.raceId) {
      if (this.meet) disposeScenery(this.meet.root);
      this.meet = createMeet(definition); this.root.add(this.meet.root); this.raceId = definition.id;
    }
    if (!this.root.visible) return;
    if (this.meet) {
      this.meet.root.visible = Math.hypot(focus.x - definition.start.x, focus.z - definition.start.z) < 150;
      const countdown = run?.phase === 'countdown' ? Math.ceil(run.countdown) : 0;
      const started = !!run && run.phase === 'racing' && run.elapsed < 4;
      this.meet.lamps.forEach((material, index) => {
        const lit = started || countdown > 0 && index >= 3 - Math.min(3, countdown);
        material.color.setHex(started ? 0x8bbd8b : lit ? 0xe7a45e : 0x563c31);
        material.emissive.setHex(started ? 0x6bbd7c : 0xe89a47);
        material.emissiveIntensity = lit ? .9 : .03;
      });
    }
    const live = !!run && (run.phase === 'racing' || run.phase === 'countdown');
    this.next.visible = this.following.visible = live;
    if (!run || !live) return;
    const gate = run.gate % definition.route.length;
    this.positionGate(this.next, definition, gate, focus);
    if (run.passed + 1 < definition.route.length * definition.laps) this.positionGate(this.following, definition, (gate + 1) % definition.route.length, focus);
    else this.following.visible = false;
  }

  private positionGate(group: THREE.Group, race: StreetRaceDefinition, index: number, focus: Vec2): void {
    const position = race.route[index], previous = race.route[(index + race.route.length - 1) % race.route.length];
    group.position.set(position.x, ROAD_TOP, position.z);
    group.rotation.y = -Math.atan2(position.x - previous.x, previous.z - position.z);
    group.visible = Math.hypot(focus.x - position.x, focus.z - position.z) < 165;
  }

  dispose(): void { disposeScenery(this.root); this.meet = null; }
}
