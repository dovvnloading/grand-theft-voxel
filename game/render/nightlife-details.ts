import * as THREE from 'three';
import { BOARDWALK_SHOPS } from '../boardwalk';
import { CITY_LANDMARKS } from '../city-content';
import type { NightlifeEventKind, NightlifeSpotFrame } from '../nightlife-events';
import { WORLD } from '../world';
import { worldClock } from '../world-clock';

const INK = 0x282631, METAL = 0x9695a3, PAPER = 0xf0e5e9;
const PINK = 0xeaa3b5, BLUE = 0x94b1e9, PLUM = 0xa88bc8, TAU = Math.PI * 2;
type Piece = readonly [x: number, y: number, z: number, width: number, height: number, depth: number,
  color: number, pitch?: number, yaw?: number, roll?: number];
type Point = readonly [number, number, number];
export interface NightlifeDetailAnchor { x: number; z: number; left: number; right: number }
export interface NightlifeDetailFrame {
  time: number; amount: number; still: boolean; reducedFlashes: boolean;
  quality: 'high' | 'low'; wind: number; haze: number;
}

/** Stock and fittings share a batch; substantial objects fit existing solid footprints. */
function batch(root: THREE.Group, pieces: readonly Piece[], name: string, luminous = false): THREE.InstancedMesh | undefined {
  if (!pieces.length) return;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), luminous
    ? new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })
    : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .76, metalness: .16 }), pieces.length);
  const item = new THREE.Object3D(), color = new THREE.Color();
  for (let i = 0; i < pieces.length; i++) {
    const [x, y, z, w, h, d, paint, pitch = 0, yaw = 0, roll = 0] = pieces[i];
    item.position.set(x, y, z); item.scale.set(w, h, d); item.rotation.set(pitch, yaw, roll); item.updateMatrix();
    mesh.setMatrixAt(i, item.matrix); mesh.setColorAt(i, color.setHex(paint));
  }
  mesh.name = name; mesh.castShadow = false; mesh.receiveShadow = !luminous;
  mesh.computeBoundingSphere(); root.add(mesh); return mesh;
}

function ring(pieces: Piece[], x: number, y: number, z: number, radius: number, paint: number, depth = .06): void {
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    pieces.push([x + Math.cos(a) * radius, y + Math.sin(a) * radius, z, radius * .83, .065, depth, paint, 0, 0, a + Math.PI / 2]);
  }
}

interface Steam { mesh: THREE.InstancedMesh; origins: Point[]; matrix: THREE.Matrix4 }
interface Meter { x: number; y: number; z: number; axis: 'x' | 'z'; bars: number; color: number }
interface Reel { x: number; y: number; z: number; radius: number }
interface EventDetail { kind: NightlifeEventKind; root: THREE.Group }

/** Detail never owns a citizen, a light slot, a collider or a simulation clock. */
export class NightlifeDetails {
  private readonly root = new THREE.Group();
  private readonly eventDetails: EventDetail[] = [];
  private readonly lamps: THREE.InstancedMesh[] = [];
  private readonly meters: Meter[] = [];
  private readonly reels: Reel[] = [];
  private readonly clocks: Point[] = [];
  private steam?: Steam;
  private moving?: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  private projector?: THREE.Mesh<THREE.ConeGeometry, THREE.MeshBasicMaterial>;
  private readonly pose = new THREE.Object3D();
  private readonly color = new THREE.Color();

  constructor(parent: THREE.Group, spot: NightlifeSpotFrame, anchor?: NightlifeDetailAnchor) {
    this.root.name = `late-night-details:${spot.id}`; parent.add(this.root);
    const sources: Point[] = [], ordinary: Piece[] = [], lamps: Piece[] = [];
    if (spot.id === 'strand-pavilion') this.pavilion();
    if (spot.id === 'strand-pavilion' || spot.id === 'strand-promenade') {
      this.boardwalk(spot.id === 'strand-pavilion', ordinary, lamps, sources);
    } else if (spot.id === 'lantern-late' || spot.id === 'canal-supper') {
      this.market(spot.id === 'lantern-late', ordinary, lamps, sources);
    }
    if (anchor) this.frontage(spot, anchor, ordinary, lamps, sources);
    batch(this.root, ordinary, 'after-dark-stock-and-small-fittings');
    const light = batch(this.root, lamps, 'after-dark-local-detail-lamps', true);
    if (light) this.lamps.push(light);
    if (sources.length) {
      const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(),
        new THREE.MeshBasicMaterial({ color: 0xe8dfe9, transparent: true, opacity: .12, depthWrite: false }), sources.length * 7);
      mesh.name = 'supper-steam'; mesh.count = 0; mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.root.add(mesh);
      this.steam = { mesh, origins: sources, matrix: new THREE.Matrix4() };
    }
    const capacity = this.meters.reduce((sum, meter) => sum + meter.bars, 0) + this.reels.length * 12 + this.clocks.length * 2;
    if (capacity) {
      this.moving = new THREE.InstancedMesh(new THREE.BoxGeometry(),
        new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), capacity);
      this.moving.name = 'after-dark-meters-and-projector-reels'; this.moving.count = 0;
      this.moving.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.moving.frustumCulled = false;
      this.root.add(this.moving);
    }
  }

  update(spot: NightlifeSpotFrame, frame: NightlifeDetailFrame): void {
    const event = spot.event, live = !!event && (event.phase === 'live' || event.phase === 'ending') && event.intensity > .01;
    const running = live && event!.stage !== 'interval' && event!.stage !== 'doors' && event!.stage !== 'closing';
    for (const detail of this.eventDetails) detail.root.visible = live && event!.kind === detail.kind;
    for (const light of this.lamps) (light.material as THREE.MeshBasicMaterial).color.setScalar(frame.amount * .88);
    if (this.projector) this.projector.material.opacity = running && event!.kind === 'cinema'
      && frame.quality === 'high' && !frame.reducedFlashes ? frame.amount * (.013 + frame.haze * .012) : 0;
    if (this.steam) {
      const { mesh, origins, matrix } = this.steam;
      const count = frame.quality === 'low' ? 3 : 7;
      let written = 0;
      for (let source = 0; source < origins.length; source++) {
        const [x, y, z] = origins[source];
        for (let i = 0; i < count; i++) {
          const age = frame.still ? (i + .5) / count : ((frame.time * .23 + i / count + source * .37) % 1 + 1) % 1;
          const size = (.14 + age * .30) * Math.sin(age * Math.PI), drift = frame.still ? 0 : frame.wind * age * .27;
          matrix.makeScale(size, size * 1.18, size).setPosition(x + drift, y + age * 1.10, z + Math.sin(age * 6 + source) * .08);
          mesh.setMatrixAt(written++, matrix);
        }
      }
      mesh.count = written; mesh.visible = frame.amount > .12;
      (mesh.material as THREE.MeshBasicMaterial).opacity = .12 * frame.amount;
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (this.moving) {
      const mesh = this.moving;
      let written = 0;
      const set = (x: number, y: number, z: number, w: number, h: number, d: number, paint: number, roll = 0) => {
        this.pose.position.set(x, y, z); this.pose.scale.set(w, h, d); this.pose.rotation.set(0, 0, roll); this.pose.updateMatrix();
        mesh.setMatrixAt(written, this.pose.matrix); mesh.setColorAt(written++, this.color.setHex(paint).multiplyScalar(frame.amount));
      };
      for (const meter of this.meters) {
        if (spot.id === 'strand-pavilion' && (!live || event!.kind !== 'live-music')) continue;
        const on = !live || running;
        for (let i = 0; i < meter.bars; i++) {
          const level = on ? .10 + .15 * (frame.still ? .55 : .5 + .5 * Math.sin(frame.time * 1.4 + i * .93)) : .035;
          set(meter.x + (meter.axis === 'x' ? i * .17 : 0), meter.y + level / 2,
            meter.z + (meter.axis === 'z' ? i * .12 : 0), meter.axis === 'x' ? .10 : .025,
            level, meter.axis === 'x' ? .025 : .07, meter.color);
        }
      }
      if (live && event!.kind === 'cinema') for (const reel of this.reels) {
        const spin = frame.still || !running ? 0 : frame.time * .62;
        for (let i = 0; i < 8; i++) {
          const a = spin + i * TAU / 8;
          set(reel.x + Math.cos(a) * reel.radius, reel.y + Math.sin(a) * reel.radius, reel.z,
            reel.radius * .82, .045, .055, METAL, a + Math.PI / 2);
        }
        for (let i = 0; i < 4; i++) set(reel.x, reel.y, reel.z, reel.radius * 1.7, .027, .065, PAPER, spin + i * Math.PI / 4);
      }
      if (this.clocks.length) {
        const clock = worldClock(frame.time);
        for (const [x, y, z] of this.clocks) for (const [angle, length] of [[clock.hour / 12 * TAU, .28], [clock.minute / 60 * TAU, .41]]) {
          set(x + Math.sin(angle) * length / 2, y + Math.cos(angle) * length / 2, z, .045, length, .035, PAPER, -angle);
        }
      }
      mesh.count = written; mesh.visible = written > 0;
      if (written) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
    }
  }

  private event(kind: NightlifeEventKind, pieces: Piece[], lights: Piece[] = []): THREE.Group {
    const group = new THREE.Group(); group.name = `after-dark-equipment:${kind}`; group.visible = false;
    this.root.add(group); this.eventDetails.push({ kind, root: group });
    batch(group, pieces, `${kind}-equipment`);
    const glow = batch(group, lights, `${kind}-equipment-indicators`, true);
    if (glow) this.lamps.push(glow);
    return group;
  }

  private pavilion(): void {
    const p: Piece[] = [];
    // Permanent drums, speakers and lead mic occupy the east backline. New
    // equipment uses its spare x[1821,1823.9], z[903.1,912.9] collision footprint.
    p.push([1821.30, .205, 907.2, .45, .07, .45, INK], [1821.30, 1.2, 907.2, .055, 1.93, .055, METAL],
      [1821.27, 2.18, 907.2, .16, .085, .09, INK], [1821.19, 2.18, 907.2, .06, .10, .105, PAPER]);
    // Keyboard, individual keys, stand and a paper set list.
    p.push([1821.52, 1.25, 910.42, .61, .18, 1.46, INK], [1821.35, 1.35, 910.42, .28, .045, 1.33, PAPER],
      [1821.52, .72, 909.91, .07, 1.0, .07, METAL], [1821.52, .72, 910.93, .07, 1.0, .07, METAL],
      [1821.52, .20, 910.42, .53, .055, 1.25, INK], [1821.58, .198, 907.95, .48, .025, .54, PAPER]);
    for (let i = 0; i < 14; i++) {
      p.push([1821.34, 1.38, 909.80 + i * .094, .25, .012, .012, 0x5c566b]);
      if (i % 7 !== 2 && i % 7 !== 6) p.push([1821.44, 1.385, 909.845 + i * .094, .16, .055, .033, INK]);
    }
    for (let i = 0; i < 4; i++) p.push([1821.58, .214, 907.78 + i * .10, .31 - i % 2 * .08, .012, .022, 0x74667f]);
    // Spare electric guitar and amplifier behind the working microphone.
    p.push([1823.42, .59, 905.53, .67, .83, .84, INK], [1823.06, .62, 905.53, .035, .59, .66, 0x625b71],
      [1823.04, .91, 905.53, .04, .05, .58, PAPER], [1823.43, .205, 906.64, .49, .07, .66, INK],
      [1823.43, .37, 906.64, .065, .32, .065, INK],
      [1823.42, .70, 906.65, .18, .60, .50, PINK], [1823.42, 1.15, 906.65, .12, .45, .27, PINK],
      [1823.42, 1.70, 906.65, .09, .83, .10, 0x51404e], [1823.42, 2.15, 906.65, .13, .21, .15, METAL],
      [1823.315, .79, 906.65, .035, .29, .21, PAPER]);
    for (const z of [906.51, 906.79]) p.push([1823.42, 2.14, z, .16, .065, .06, METAL]);
    // Flight case, mixing desk, faders and tidy floor cable runs.
    p.push([1821.5, .53, 904.05, .68, .70, .77, 0x4c435a], [1821.5, .90, 904.05, .72, .07, .81, INK],
      [1821.5, .23, 904.05, .73, .055, .82, METAL], [1821.15, .53, 904.05, .03, .23, .24, METAL],
      [1821.13, .194, 907.6, .025, .023, 6.95, 0x514e66], [1821.7, .194, 904.58, 1.14, .023, .025, 0x514e66],
      [1821.56, .194, 911.05, .84, .023, .025, 0x514e66]);
    for (let i = 0; i < 5; i++) p.push([1821.43, .947, 903.80 + i * .12, .30, .018, .025, METAL],
      [1821.36 + i % 3 * .065, .968, 903.80 + i * .12, .07, .027, .06, i === 2 ? PINK : PAPER]);
    this.event('live-music', p, [[1821.79, 1.355, 910.95, .045, .035, .11, BLUE]]);
    this.meters.push({ x: 1821.135, y: .35, z: 903.78, axis: 'z', bars: 5, color: PINK });

    // Ceiling-mounted projector: nothing new stands in the audience or an aisle.
    const projector: Piece[] = [[1808.50, 4.61, 908, .075, .86, .075, METAL],
      [1808.50, 4.08, 908, .82, .54, .91, 0x504858], [1808.98, 4.04, 908, .25, .25, .30, INK],
      [1809.13, 4.04, 908, .065, .18, .22, PAPER], [1808.08, 4.02, 908, .055, .33, .71, INK]];
    for (const z of [907.60, 908.40]) {
      projector.push([1808.65, 4.68, z, .09, .09, .19, METAL]);
      this.reels.push({ x: 1808.65, y: 4.68, z, radius: .29 });
    }
    for (let i = 0; i < 4; i++) projector.push([1808.04, 3.92 + i * .085, 908, .035, .027, .57, METAL]);
    const group = this.event('cinema', projector);
    const start = new THREE.Vector3(1809.17, 4.04, 908), end = new THREE.Vector3(1820.90, 2.16, 908);
    const ray = end.clone().sub(start), length = ray.length();
    const geometry = new THREE.ConeGeometry(1.38, length, 8, 1, true); geometry.translate(0, -length / 2, 0);
    this.projector = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0xd4c9e6, transparent: true,
      opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    this.projector.name = 'picture-house-projector-beam'; this.projector.position.copy(start);
    this.projector.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), ray.normalize()); group.add(this.projector);
  }

  private boardwalk(south: boolean, p: Piece[], lamps: Piece[], steam: Point[]): void {
    for (const [index, shop] of BOARDWALK_SHOPS.entries()) {
      if ((shop.z > 800) !== south) continue;
      // Existing counters run along x=1814.08 and already contain tubs, fryers,
      // cabinets and magazines. These occupy their spare ledge/shelf sections.
      if (index === 0 || index === 1 || index === 4) {
        const z = shop.z - (index === 4 ? 4.05 : index === 1 ? 3.6 : 3.55);
        p.push([1814.08, 1.11, z + .34, .28, .04, 1.20, METAL]);
        for (let cup = 0; cup < 3; cup++) p.push([1814.08, 1.16 + cup * .055, z, .23, .055, .26, PAPER]);
        p.push([1814.08, 1.455, z + .38, .24, .65, .23, index === 1 ? PINK : BLUE],
          [1814.08, 1.81, z + .38, .18, .07, .18, PAPER]);
        for (let i = 0; i < 4; i++) p.push([1814.09, 1.15 + i * .04, z + .74, .27, .035, .32, i % 2 ? PAPER : 0xc6b1c4]);
        if (index === 1) steam.push([1814.08, 1.72, shop.z - 1.75]);
        if (index === 4) steam.push([1814.06, 1.95, shop.z - 1.8]);
      } else if (index === 3) {
        // Paper Moon's late shelf carries sleeve spines and a listening card.
        for (let i = 0; i < 8; i++) p.push([1814.04, 2.72, shop.z - 2.55 + i * .66, .16, .22, .55, i % 2 ? PLUM : BLUE],
          [1813.945, 2.72, shop.z - 2.55 + i * .66, .025, .11, .32, PAPER]);
      } else if (index === 2) {
        for (let i = 0; i < 4; i++) lamps.push([1813.91, 2.27, shop.z - 2.30 + i * 1.53, .025, .13, .35, i % 2 ? BLUE : PINK]);
      }
      // Service lighting belongs to the shelf, not a new freestanding kiosk.
      for (const end of [-1, 1]) {
        p.push([1814.06, 2.91, shop.z + end * 3.15, .19, .09, 1.05, INK]);
        lamps.push([1814.04, 2.85, shop.z + end * 3.15, .13, .035, .85, PAPER]);
      }
    }
  }

  private market(night: boolean, p: Piece[], lamps: Piece[], steam: Point[]): void {
    const court = CITY_LANDMARKS.find(site => site.id === (night ? 'lantern-court' : 'canal-market'));
    if (!court) return;
    const stalls = WORLD.obstacles.filter(o => o.kind === 'stall' && Math.abs(o.x - court.block.x) < 30 && Math.abs(o.z - court.block.z) < 28);
    const festival: Piece[] = [], glow: Piece[] = [];
    for (const [index, stall] of stalls.entries()) {
      const side = Math.sign(court.block.x - stall.x), front = stall.x + side * stall.width * .47;
      const counter = stall.x + side * stall.width * .3;
      if (night) {
        // Serve from the actual cutting-board area, clear of the two existing pots.
        p.push([counter, 1.555, stall.z + 1.94, 1.20, .055, .86, PAPER]);
        for (let i = 0; i < 6; i++) {
          const u = (i % 3 - 1) * .33, v = Math.floor(i / 3) * .31;
          p.push([counter + u, 1.64, stall.z + 1.76 + v, .25, .12, .21, index % 2 ? 0xd1b8bf : 0xe5d7d3]);
          if (index % 2) p.push([counter + u, 1.68, stall.z + 1.76 + v, .035, .025, .43, 0x796472]);
        }
        for (let i = 0; i < 3; i++) {
          const x = stall.x + side * 1.24, z = stall.z + 1.55 + i * .42;
          p.push([x, 1.57, z, .26, .46, .28, i % 2 ? PINK : INK], [x, 1.83, z, .18, .08, .18, PAPER]);
        }
        for (let i = 0; i < 3; i++) p.push([stall.x + side * 4.08, 1.39 + i * .065, stall.z + 1.42, .28, .06, .30, PAPER]);
        steam.push([counter, 2.02, stall.z - stall.depth * .20], [counter, 2.02, stall.z]);
      } else {
        // Fish/produce trays already exist: wrapping stock and price tabs fit
        // the counter and back corner without filling the public market aisle.
        for (let i = 0; i < 4; i++) p.push([stall.x - side * 2.9, .135 + i * .045, stall.z - 2.8, 1.12, .04, .91, PAPER]);
        for (const dz of [-2.1, 0, 2.1]) p.push([front + side * .035, 1.12, stall.z + dz, .05, .22, .51, INK],
          [front + side * .069, 1.12, stall.z + dz, .025, .11, .32, PAPER]);
      }
      for (let i = 0; i < 7; i++) {
        const z = stall.z - 3.0 + i;
        festival.push([front + side * .06, 3.12, z, .035, .29 + i % 2 * .08, .48, i % 3 ? PINK : PLUM]);
        glow.push([front + side * .08, 3.33, z, .075, .085, .10, PAPER]);
      }
      if (night) for (const dz of [-2.79, 0, 2.79]) lamps.push([front + side * .33, 2.58, stall.z + dz, .035, .25, .31, PINK]);
    }
    this.event(night ? 'night-market' : 'supper', festival, glow);
  }

  private frontage(spot: NightlifeSpotFrame, anchor: NightlifeDetailAnchor, p: Piece[], lamps: Piece[], steam: Point[]): void {
    const { x, z, left, right } = anchor;
    const side = right >= 7.3 ? 1 : left >= 7.3 ? -1 : 0;
    // Shallow wall displays stay beyond the existing door and OPEN/MENU plaque.
    // Narrow Union uses the wall above its program, keeping the threshold clear.
    const u = x + (side ? side * Math.min(side > 0 ? 7.1 : 9.25, (side > 0 ? right : left) - 2.05) : -2.75);
    const at = z + .10, small = !side;
    if (spot.kind === 'food' && side) {
      p.push([u, 1.57, at, 3.5, 1.05, .12, INK], [u, 1.05, at + .07, 3.66, .09, .23, METAL],
        [u, 2.10, at + .06, 3.66, .11, .25, 0x635368]);
      const fish = spot.id === 'quay-supper', shift = spot.id === 'dispatch-supper';
      for (let i = 0; i < 4; i++) {
        const px = u - 1.24 + i * .82;
        p.push([px, 1.18, at + .10, .62, .13, .19, PAPER]);
        if (shift) p.push([px, 1.51, at + .09, .26, .58, .17, i % 2 ? BLUE : PINK], [px, 1.83, at + .09, .29, .055, .19, METAL]);
        else {
          p.push([px, 1.37, at + .10, fish ? .53 : .41, fish ? .13 : .24, .18, fish ? 0xa9aec6 : 0xd7b9c4]);
          if (!fish) p.push([px, 1.50, at + .10, .45, .045, .19, PAPER]);
        }
      }
      lamps.push([u, 2.02, at + .14, 3.22, .04, .08, PAPER]);
      if (!fish && spot.id !== 'lantern-late') steam.push([u, 1.55, at + .24]);
    } else if ((spot.kind === 'arcade' || spot.id === 'blue-hour-late') && side) {
      const sleeves: Piece[] = [];
      p.push([u, 1.65, at, 3.6, 1.72, .12, INK]);
      for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) {
        const px = u - 1.29 + i * .86, y = 1.24 + row * .79;
        p.push([px, y, at + .09, .66, .66, .07, (i + row) % 2 ? PLUM : BLUE],
          [px, y, at + .14, .30, .30, .035, INK], [px, y, at + .165, .09, .09, .025, PAPER]);
        sleeves.push([px, .96 + row * .8, at + .18, .54, .065, .04, PAPER]);
      }
      for (const end of [-1, 1]) p.push([u + end * 1.77, 1.65, at + .03, .075, 1.88, .18, METAL]);
      this.event('records', sleeves); lamps.push([u, 2.60, at + .12, 3.42, .06, .09, spot.color]);
    } else if (spot.id === 'sutter-night-wash' && side) {
      p.push([u, 1.63, at, 3.92, 1.91, .13, INK]);
      for (let i = 0; i < 3; i++) {
        const px = u - 1.27 + i * 1.27;
        p.push([px, 1.52, at + .08, 1.10, 1.42, .09, 0xa69ea9], [px, 1.51, at + .15, .74, .74, .06, 0x35425e]);
        ring(p, px, 1.51, at + .20, .36, PAPER);
        p.push([px + .15, 2.15, at + .16, .15, .08, .06, PINK]);
      }
      for (let i = 0; i < 3; i++) p.push([u + .58, .75 + i * .09, at + .08, .68, .07, .25, i % 2 ? PINK : PAPER]);
      lamps.push([u, 2.64, at + .08, 3.68, .045, .09, PAPER]);
    } else if (spot.id === 'radio-night-window' && side) {
      p.push([u, 1.72, at, 3.66, 1.62, .12, INK]);
      for (let i = 0; i < 5; i++) {
        p.push([u - 1.37 + i * .68, 1.58 + i % 2 * .17, at + .10, .51, .54, .045, i % 2 ? PINK : PAPER]);
        for (let row = 0; row < 3; row++) p.push([u - 1.37 + i * .68, 1.43 + row * .10 + i % 2 * .17, at + .13, .35, .025, .02, 0x68596f]);
      }
      p.push([u, 2.69, at + .02, 2.91, .54, .17, INK]);
      lamps.push([u - .97, 2.69, at + .13, .36, .23, .035, PINK]);
      this.meters.push({ x: u - .48, y: 2.48, z: at + .13, axis: 'x', bars: 8, color: BLUE });
    } else if (spot.id === 'harbor-hotel-late' && side) {
      // Porter clock and room-key silhouettes, below the occupied balconies.
      p.push([u, 2.02, at, 3.55, 2.30, .12, 0x514655]); ring(p, u, 2.48, at + .10, .53, PAPER);
      this.clocks.push([u, 2.48, at + .16]);
      for (let i = 0; i < 5; i++) p.push([u - 1.18 + i * .59, 1.40, at + .11, .19, .42, .055, i % 2 ? METAL : PINK],
        [u - 1.18 + i * .59, 1.25, at + .15, .29, .09, .045, METAL]);
      lamps.push([u, 3.22, at + .12, 3.30, .045, .09, PAPER]);
    } else if (spot.id === 'ferry-last-light' && side) {
      p.push([u, 2.25, at, 3.40, 2.15, .11, 0x3c4359]); ring(p, u - .72, 2.35, at + .14, .64, PINK, .11);
      for (const s of [-1, 1]) p.push([u - .72 + s * .57, 2.35, at + .21, .21, .24, .055, PAPER]);
      for (let i = 0; i < 4; i++) p.push([u + .72, 1.65 + i * .32, at + .12, .86, .11, .035, i % 2 ? PAPER : BLUE]);
      lamps.push([u, 3.40, at + .12, 3.22, .045, .09, PAPER]);
    } else if (spot.kind === 'dance') {
      const px = x + Math.min(2.9, right - .6);
      p.push([px, 4.45, z + .35, .08, .08, .76, METAL], [px, 4.14, z + .70, .04, .55, .04, METAL]);
      for (let row = -2; row <= 2; row++) {
        const width = .65 - Math.abs(row) * .12;
        p.push([px, 3.66 + row * .13, z + .70, width, .12, width, row % 2 ? METAL : 0xb8aecb]);
      }
    } else {
      p.push([u, small ? 2.17 : 1.42, at, small ? 2.2 : 3.0, .40, .12, INK]);
      for (let i = 0; i < 4; i++) p.push([u - .81 + i * .54, small ? 2.17 : 1.42, at + .10, .36, .23, .055, i % 2 ? PAPER : spot.color]);
      lamps.push([u, small ? 2.44 : 1.69, at + .12, small ? 1.97 : 2.77, .035, .08, PAPER]);
    }
  }
}
