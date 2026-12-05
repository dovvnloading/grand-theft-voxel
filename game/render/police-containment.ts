import * as THREE from 'three';
import type { GameState, Vec2 } from '../core/types';
import { CONTAINMENT, type ContainmentBlock } from '../police-containment';
import { ROAD_TOP } from './street-network';

interface StripRig {
  root: THREE.Group;
  steel: THREE.InstancedMesh;
  pivots: THREE.InstancedMesh;
  teeth: THREE.InstancedMesh;
  reflectors: THREE.InstancedMesh;
  sections: number;
  length: number;
  extension: number;
  raised: boolean;
}

interface ContainmentSet {
  root: THREE.Group;
  strip?: StripRig;
  geometryKey: string;
}

/**
 * Road-side equipment only: ordinary police vehicles are the real roadblock.
 * Every visible strip section ends at the simulation's current extension.
 * Cones and breakaway warning paddles sit behind the blocked half or at its
 * shoulder; there is no decorative solid barrier across the drivable gap.
 */
export function createPoliceContainment(scene: THREE.Scene) {
  const root = new THREE.Group();
  root.name = 'police-containment-equipment';
  root.visible = false;
  scene.add(root);

  const sets = new Map<string, ContainmentSet>();
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const spike = new THREE.ConeGeometry(.043, .145, 4, 1);
  spike.rotateY(Math.PI / 4);
  const signPlane = new THREE.PlaneGeometry(1, 1);
  const material = (color: number, roughness = .85, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const rubber = material(0x20282c, .96);
  const orange = material(0xc66c3c, .87);
  const bone = material(0xd6d5ba, .66);
  const navy = material(0x273844, .84);
  const steel = material(0x9da8a6, .44, .68);
  const darkSteel = material(0x4b565b, .61, .52);
  const reflector = new THREE.MeshStandardMaterial({ color: 0xe4b36a, roughness: .45,
    metalness: .10, emissive: 0xe4b36a, emissiveIntensity: .24 });
  const amber = new THREE.MeshStandardMaterial({ color: 0xe6a452, roughness: .34,
    emissive: 0xe6a452, emissiveIntensity: .55 });
  const materials: THREE.Material[] = [rubber, orange, bone, navy, steel, darkSteel, reflector, amber];

  // One reflective warning face is shared by every portable paddle.
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#d6d5ba'; context.fillRect(0, 0, 256, 128);
  context.fillStyle = '#263640'; context.fillRect(7, 7, 242, 114);
  context.fillStyle = '#e6d6b5'; context.font = '900 41px Arial, sans-serif';
  context.textAlign = 'center'; context.textBaseline = 'middle';
  context.fillText('POLICE', 128, 48);
  context.font = '700 24px Arial, sans-serif'; context.fillText('ROAD CHECK', 128, 90);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const signMaterial = new THREE.MeshStandardMaterial({ map: texture, roughness: .72,
    emissiveMap: texture, emissive: 0xffffff, emissiveIntensity: .13, side: THREE.DoubleSide });
  materials.push(signMaterial);

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  let disposed = false;

  function transform(x: number, y: number, z: number, width: number, height: number, depth: number, yaw = 0): THREE.Matrix4 {
    position.set(x, y, z); scale.set(width, height, depth);
    rotation.setFromAxisAngle(up, yaw);
    return matrix.compose(position, rotation, scale);
  }

  function instanced(parent: THREE.Group, geometry: THREE.BufferGeometry, ink: THREE.Material,
    count: number, name: string, dynamic = false): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geometry, ink, count);
    mesh.name = name; mesh.receiveShadow = true;
    // Small equipment does not need another shadow-map pass during a chase.
    mesh.castShadow = false;
    if (dynamic) mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parent.add(mesh); return mesh;
  }

  function finishInstances(mesh: THREE.InstancedMesh): void {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingBox(); mesh.computeBoundingSphere();
  }

  function makeRoadside(block: ContainmentBlock, parent: THREE.Group): void {
    const batches = new Map<THREE.Material, THREE.Matrix4[]>();
    const box = (ink: THREE.Material, x: number, y: number, z: number,
      width: number, height: number, depth: number, yaw = 0) => {
      let batch = batches.get(ink);
      if (!batch) { batch = []; batches.set(ink, batch); }
      batch.push(transform(x, y, z, width, height, depth, yaw).clone());
    };
    const side = -block.bypassSide;
    const shoulder = side * (block.roadWidth / 2 - .48);
    const cone = (x: number, z: number, tall = false) => {
      const size = tall ? 1 : .82;
      box(rubber, x, .055, z, .62 * size, .11, .62 * size);
      box(orange, x, .19 * size, z, .37 * size, .24 * size, .37 * size);
      box(bone, x, .35 * size, z, .28 * size, .12 * size, .28 * size);
      box(orange, x, .49 * size, z, .19 * size, .17 * size, .19 * size);
      box(bone, x, .60 * size, z, .12 * size, .06 * size, .12 * size);
    };
    cone(shoulder, 4.3, true);
    cone(shoulder, -3.3);
    cone(side * (block.roadWidth * .25), 2.5);

    // A weighted, breakaway warning paddle on the closed side. Its shallow
    // top repeats the reflective stripes for the overhead camera.
    box(rubber, shoulder, .055, 1.05, .62, .11, .70);
    box(darkSteel, shoulder, .58, 1.05, .055, 1.05, .055);
    box(navy, shoulder, 1.07, 1.05, 1.08, .49, .09);
    box(bone, shoulder, 1.33, 1.05, 1.08, .035, .19);
    for (const offset of [-.39, -.13, .13, .39])
      box(navy, shoulder + offset, 1.352, 1.05, .11, .015, .19);
    box(navy, shoulder, 1.43, 1.05, .28, .19, .22);
    box(amber, shoulder, 1.48, 1.05, .24, .14, .25);
    for (const facing of [-1, 1]) {
      const sign = new THREE.Mesh(signPlane, signMaterial);
      sign.name = 'police-road-check-paddle';
      sign.position.set(shoulder, 1.07, 1.05 + facing * .052);
      sign.rotation.y = facing < 0 ? Math.PI : 0;
      sign.scale.set(1.04, .45, 1); parent.add(sign);
    }

    // The closed equipment case stays beside the shoulder, outside the gap.
    box(navy, shoulder, .14, -1.5, .70, .27, .42);
    box(darkSteel, shoulder, .285, -1.5, .68, .035, .40);
    for (const offset of [-.23, .23]) box(steel, shoulder + offset, .16, -1.28, .07, .09, .025);
    box(rubber, shoulder, .33, -1.5, .24, .06, .08);

    let index = 0;
    for (const [ink, transforms] of batches) {
      const mesh = instanced(parent, cube, ink, transforms.length, 'containment-roadside-' + index++);
      transforms.forEach((value, instance) => mesh.setMatrixAt(instance, value));
      finishInstances(mesh);
    }
  }

  function makeStrip(block: ContainmentBlock, parent: THREE.Group): StripRig | undefined {
    const strip = block.spike;
    if (!strip) return;
    const length = Math.hypot(strip.b.x - strip.a.x, strip.b.z - strip.a.z);
    if (length < .01 || !Number.isFinite(length)) return;
    const stripRoot = new THREE.Group(); stripRoot.name = 'police-scissor-strip';
    stripRoot.position.set(strip.a.x, ROAD_TOP + .012, strip.a.z);
    stripRoot.rotation.y = -Math.atan2(strip.b.z - strip.a.z, strip.b.x - strip.a.x);
    parent.add(stripRoot);
    const sections = Math.max(2, Math.ceil(length / .56));
    return { root: stripRoot, length, sections, extension: -1, raised: false,
      steel: instanced(stripRoot, cube, steel, sections * 2, 'strip-scissor-links', true),
      pivots: instanced(stripRoot, cube, darkSteel, sections + 1, 'strip-hinge-pins', true),
      teeth: instanced(stripRoot, spike, steel, (sections + 1) * 2, 'strip-puncture-teeth', true),
      reflectors: instanced(stripRoot, cube, reflector, 4, 'strip-end-reflectors', true) };
  }

  function poseStrip(rig: StripRig, block: ContainmentBlock): void {
    const strip = block.spike!;
    const extension = Math.max(0, Math.min(1, strip.extension));
    const raised = strip.active;
    rig.root.visible = extension > .001;
    if (!rig.root.visible || Math.abs(rig.extension - extension) < .0001 && rig.raised === raised) return;
    rig.extension = extension; rig.raised = raised;
    const length = rig.length * extension, step = length / rig.sections;
    // The steel stays inside the core's 0.26 m footprint. Actual tire tread
    // width is handled by wheel contact in the simulation, not inflated art.
    const halfDepth = CONTAINMENT.stripWidth / 2 - .035;
    const linkLength = Math.hypot(step, halfDepth * 2);
    const angle = Math.atan2(halfDepth * 2, step);
    for (let section = 0; section < rig.sections; section++) {
      const x = (section + .5) * step;
      rig.steel.setMatrixAt(section * 2, transform(x, .033, 0, linkLength, .027, .035, angle));
      rig.steel.setMatrixAt(section * 2 + 1, transform(x, .058, 0, linkLength, .027, .035, -angle));
    }
    for (let hinge = 0; hinge <= rig.sections; hinge++) {
      const x = hinge * step;
      rig.pivots.setMatrixAt(hinge, transform(x, .078, 0, .065, .027, .065));
      for (let side = 0; side < 2; side++) {
        const height = raised ? 1 : .17;
        rig.teeth.setMatrixAt(hinge * 2 + side,
          transform(x, .072 + .0725 * height, (side ? 1 : -1) * .074, 1, height, 1));
      }
    }
    for (let end = 0; end < 2; end++) for (let side = 0; side < 2; side++) {
      const x = end ? Math.max(0, length - .065) : Math.min(.065, length / 2);
      rig.reflectors.setMatrixAt(end * 2 + side,
        transform(x, .077, (side ? 1 : -1) * .086, Math.min(.12, length / 2), .018, .045));
    }
    for (const mesh of [rig.steel, rig.pivots, rig.teeth, rig.reflectors]) finishInstances(mesh);
  }

  function key(block: ContainmentBlock): string {
    const strip = block.spike;
    return [block.position.x, block.position.z, block.heading, block.roadWidth, block.bypassSide,
      strip?.a.x, strip?.a.z, strip?.b.x, strip?.b.z].join('/');
  }

  function remove(set: ContainmentSet): void {
    set.root.removeFromParent();
    // Instance buffers belong to this deployment; geometry and inks are shared.
    set.root.traverse(object => { if (object instanceof THREE.InstancedMesh) object.dispose(); });
    set.root.clear();
  }

  return {
    update(state: GameState, _focus: Vec2, hidden: boolean, _reducedMotion = false, reducedFlashes = false): void {
      if (disposed) return;
      const blocks = state.containment?.blocks ?? [];
      const retained = new Set(blocks.map(block => block.id));
      for (const [id, set] of sets) if (!retained.has(id)) { remove(set); sets.delete(id); }
      root.visible = !hidden && blocks.length > 0 && !state.safehouse.inside && !state.venue &&
        !state.lottery.vacation.trip && !state.recoveryTimer;
      if (!root.visible) return;
      // Gentle amber output, not a high-contrast strobe. Reduced flashes is
      // entirely steady; deployment follows the real hazard in every mode.
      amber.emissiveIntensity = reducedFlashes ? .50 : .46 + .14 * Math.sin(state.time * Math.PI * 1.4);
      for (const block of blocks) {
        const geometryKey = key(block);
        let set = sets.get(block.id);
        if (set && set.geometryKey !== geometryKey) { remove(set); sets.delete(block.id); set = undefined; }
        if (!set) {
          const deployment = new THREE.Group(); deployment.name = 'containment-' + block.id;
          const roadside = new THREE.Group(); roadside.name = 'containment-closed-shoulder';
          roadside.position.set(block.position.x, ROAD_TOP, block.position.z);
          roadside.rotation.y = -block.heading;
          deployment.add(roadside); makeRoadside(block, roadside);
          set = { root: deployment, strip: makeStrip(block, deployment), geometryKey };
          sets.set(block.id, set); root.add(deployment);
        }
        // Let each batch's real bounds meet the camera frustum. A fixed radius
        // could hide a live strip at the edge of an ultrawide or zoomed-out view.
        if (set.strip && block.spike) poseStrip(set.strip, block);
      }
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      for (const set of sets.values()) remove(set);
      sets.clear(); root.removeFromParent(); root.clear();
      cube.dispose(); spike.dispose(); signPlane.dispose(); texture.dispose();
      for (const ink of materials) ink.dispose();
    },
  };
}
