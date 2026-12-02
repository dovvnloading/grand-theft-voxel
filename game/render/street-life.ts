import * as THREE from 'three';
import { CROWD_VISIBLE_LIMIT, type CrowdPedestrian } from '../core/crowd';
import type { GameState, Vec2, ViewBounds } from '../core/types';

const PARTS = 12;
const angleLerp = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

/** One shared voxel batch renders the same physical crowd that gameplay hits. */
export function createStreetLife(scene: THREE.Scene) {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .91, metalness: .02 });
  const mesh = new THREE.InstancedMesh(geometry, material, CROWD_VISIBLE_LIMIT * PARTS);
  mesh.name = 'vesper-sidewalk-crowd'; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true; mesh.count = 0;
  scene.add(mesh);
  const root = new THREE.Object3D(), partTransform = new THREE.Object3D(), matrix = new THREE.Matrix4(), color = new THREE.Color();
  let population = 0;
  function body(index: number, ped: CrowdPedestrian, time: number, alpha: number) {
    const panic = ped.mode === 'panic', fallen = ped.mode === 'downed' || ped.mode === 'dead';
    const stride = !fallen && ped.moving ? Math.sin(time * ped.walkSpeed * (panic ? 12 : 8) + ped.phase) * (panic ? .31 : .18) : 0;
    const fall = fallen ? THREE.MathUtils.smoothstep(ped.downTime, 0, .18) : 0;
    const x = THREE.MathUtils.lerp(ped.previous.x, ped.x, alpha), z = THREE.MathUtils.lerp(ped.previous.z, ped.z, alpha);
    const heading = angleLerp(ped.previous.heading, ped.heading, alpha);
    root.position.set(x, fall * .27, z);
    root.rotation.set(-fall * Math.PI * .49, -heading, fallen ? Math.sin(ped.phase) * fall * .12 : 0, 'YXZ');
    root.scale.set(1, 1, 1); root.updateMatrix();
    const part = (n: number, dx: number, y: number, dz: number, w: number, h: number, d: number, paint: number, swing = 0, spread = 0) => {
      partTransform.position.set(dx, y, dz); partTransform.rotation.set(swing, 0, spread, 'YXZ');
      partTransform.scale.set(w, h, d); partTransform.updateMatrix(); matrix.multiplyMatrices(root.matrix, partTransform.matrix);
      mesh.setMatrixAt(index * PARTS + n, matrix); mesh.setColorAt(index * PARTS + n, color.setHex(paint));
    };
    part(0, 0, 1.12, 0, .66, .7, .42, ped.cloth);
    part(1, 0, 1.69, -.025, .43, .44, .43, ped.skin);
    part(2, 0, 1.92, .015, .47, .15, .47, 0x302b2a);
    part(3, -.18 - fall * .08, .45, stride, .25, .67, .3, 0x28383e, stride, fall * .12);
    part(4, .18 + fall * .08, .45, -stride, .25, .67, .3, 0x28383e, -stride, -fall * .12);
    part(5, -.18 - fall * .11, .1, stride - .06, .28, .17, .42, 0x182427);
    part(6, .18 + fall * .11, .1, -stride - .06, .28, .17, .42, 0x182427);
    const pose = !fallen && !panic ? ped.encounter?.pose : undefined;
    const raised = pose==='surrender', guard=pose==='guard' || pose==='swing', draw=pose==='draw';
    const lift=raised?.84:guard?.46:draw?.52:0;
    const reach=draw || pose==='swing'?.54:guard?.26:0;
    const arm = fallen ? -.14 : panic ? -.8 : 0;
    part(7, -.43 - fall * .1, 1.08 + lift*.55, -stride-reach*.35, .21, .61, .26, ped.cloth, arm - stride - lift*2, -fall * .38);
    part(8, .43 + fall * .1, 1.08 + lift*.55, stride-reach*.6, .21, .61, .26, ped.cloth, arm + stride - lift*2, fall * .38);
    part(9, -.43 - fall * .2, .77+lift*1.32, -stride-reach*.6, .19, .16, .2, ped.skin);
    part(10, .43 + fall * .2, .77+lift*1.32, stride-reach, .19, .16, .2, ped.skin);
    part(11,.43,1.50,-.74,draw?.14:0,draw?.17:0,draw?.43:0,0x33373b);
  }
  return {
    get population() { return population; },
    update(state: GameState, _dt: number, focus: Vec2, view: ViewBounds, alpha = 1) {
      population = state.crowd.length;
      const visible = state.crowd.filter(ped => ped.x >= view.minX - 20 && ped.x <= view.maxX + 20
        && ped.z >= view.minZ - 20 && ped.z <= view.maxZ + 20);
      visible.sort((a, b) => (a.x - focus.x) ** 2 + (a.z - focus.z) ** 2 - (b.x - focus.x) ** 2 - (b.z - focus.z) ** 2 || a.id.localeCompare(b.id));
      const count = Math.min(CROWD_VISIBLE_LIMIT, visible.length), blend = THREE.MathUtils.clamp(alpha, 0, 1);
      for (let i = 0; i < count; i++) body(i, visible[i], state.time, blend);
      mesh.count = count * PARTS; mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    dispose() { mesh.removeFromParent(); mesh.dispose(); geometry.dispose(); material.dispose(); },
  };
}
