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
    const activity = !panic && !fallen ? ped.glance ? ped.glance.wave ? 'beckon' : 'listen' : ped.activity?.pose : undefined;
    const brace = panic && !!ped.alarm && (ped.alarm.sheltered || ped.alarm.age < ped.alarm.startle);
    const kneel = activity === 'kneel', work = activity === 'work', talk = activity === 'talk';
    const beat = Math.sin(time * 3.7 + ped.phase);
    const drop = kneel ? .54 : brace ? .42 : work ? .16 : 0;
    const lean = kneel ? .19 : brace ? .14 : work ? .12 + beat * .045 : 0;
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
    const nod = activity === 'listen' ? .035 * Math.max(0, beat) : 0;
    part(0, 0, 1.12 - drop, -lean, .66, .7, .42, ped.cloth, -lean * 1.5);
    part(1, 0, 1.69 - drop - nod, -.025 - lean * 1.8, .43, .44, .43, ped.skin, -lean - nod * 2);
    part(2, 0, 1.92 - drop - nod, .015 - lean * 2, .47, .15, .47, 0x302b2a, -lean - nod * 2);
    part(3, -.18 - fall * .08, .45 - drop * .4, stride - drop * .23, .25, .67 - drop * .48, .3, 0x28383e, stride - drop, fall * .12);
    part(4, .18 + fall * .08, .45 - drop * .4, -stride + drop * .3, .25, .67 - drop * .48, .3, 0x28383e, -stride + drop, -fall * .12);
    part(5, -.18 - fall * .11, .1, stride - .06, .28, .17, .42, 0x182427);
    part(6, .18 + fall * .11, .1, -stride - .06, .28, .17, .42, 0x182427);
    const pose = !fallen && !panic ? ped.encounter?.pose : undefined;
    const raised = pose==='surrender', guard=pose==='guard' || pose==='swing', draw=pose==='draw';
    for (const side of [-1, 1] as const) {
      const right = side === 1;
      let pitch = stride * side * 2, spread = side * .09;
      if (fallen) { pitch = -.14; spread = side * .48; }
      else if (raised || brace) { pitch = raised ? 2.7 : 2.45; spread = side * (brace ? .4 : .6); }
      else if (draw || guard) pitch = right && (draw || pose === 'swing') ? 1.74 : 1.08;
      else if (panic) pitch = .68 + stride * side * 2.2;
      else if (talk) { pitch = right ? 1.25 + beat * .42 : .5; spread = side * (.3 + .19 * beat); }
      else if (activity === 'beckon' && right) { pitch = 2.8; spread = .55 + beat * .42; }
      else if (kneel || work) pitch = (right ? 1 : .82) + (work ? beat * .25 : 0);
      else if (activity === 'read' && right) pitch = 1.34;
      else if (activity === 'rest') { pitch = .62; spread = -side * .58; }
      const sx = side * .43, sy = 1.38 - drop, sz = -.07 - lean;
      const ax = Math.sin(spread), ay = -Math.cos(pitch) * Math.cos(spread), az = -Math.sin(pitch) * Math.cos(spread);
      part(right ? 8 : 7, sx + ax * .27, sy + ay * .27, sz + az * .27, .21, .58, .26, ped.cloth, pitch, spread);
      part(right ? 10 : 9, sx + ax * .59, sy + ay * .59, sz + az * .59, .19, .16, .2, ped.skin);
    }
    part(11,.47,1.50,-.77,draw?.14:0,draw?.17:0,draw?.43:0,0x33373b);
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
