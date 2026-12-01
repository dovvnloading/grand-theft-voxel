import * as THREE from 'three';
import { WORLD } from '../world';
import { CITY_LANDMARKS, districtAt } from '../city-content';
import { clearFootSegment } from '../core/foot-navigation';
import type { GameState, Vec2, ViewBounds } from '../core/types';

interface Walk {
  x: number; z: number; axis: 'x' | 'z'; start: number; length: number;
  speed: number; phase: number; color: number; skin: number; fear: number; travel: number; direction: number;
}
const CLOTH = [0xa49069, 0x56757c, 0x8b5a49, 0x9d8c7b, 0x4d5c65, 0x604d61, 0x788063, 0xb78c59];
const SKIN = [0xc59a7d, 0x966a51, 0xd6b494, 0x725247];
const MAX_VISIBLE = 96, PARTS = 10;

/** Clearance-tested sidewalk paths and one shared animated voxel batch. */
export function createStreetLife(scene: THREE.Scene) {
  const walks: Walk[] = [];
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .91, metalness: .02 });
  const mesh = new THREE.InstancedMesh(geometry, material, MAX_VISIBLE * PARTS);
  mesh.name = 'vesper-sidewalk-crowd'; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true; mesh.count = 0;
  scene.add(mesh);
  const matrix = new THREE.Object3D(), color = new THREE.Color();
  function route(axis: Walk['axis'], road: number, from: number, to: number, side: number) {
    const cross = road + side * 9.6;
    const a = axis === 'z' ? { x: cross, z: from + 15 } : { x: from + 15, z: cross };
    const b = axis === 'z' ? { x: cross, z: to - 15 } : { x: to - 15, z: cross };
    if (!clearFootSegment(a, b, WORLD, .65)) return;
    for (let n = 0; n < 2; n++) {
      const i = walks.length;
      walks.push({ ...a, axis, start: axis === 'z' ? a.z : a.x, length: to - from - 30,
        speed: .65 + (i % 5) * .14, phase: (i * 17.31 + n * 23) % 100,
        color: districtAt(a.x, a.z)?.id === 'switchyard' && n === 0 ? 0xb98a41 : CLOTH[i % CLOTH.length],
        skin: SKIN[i % SKIN.length], fear: 0, travel: 0, direction: 1 });
    }
  }
  for (const x of WORLD.roads.vertical) for (let j = 0; j < WORLD.roads.horizontal.length - 1; j++) {
    for (const side of [-1, 1]) route('z', x, WORLD.roads.horizontal[j], WORLD.roads.horizontal[j + 1], side);
  }
  for (const site of CITY_LANDMARKS) if (site.site !== 'existing') {
    for (const side of [-1, 1]) route('x', site.position.z - side * 9.6, site.position.x + side * 18 - 22, site.position.x + side * 18 + 22, side);
  }
  function body(index: number, p: Vec2, heading: number, phase: number, cloth: number, skin: number, panic: boolean) {
    const stride = Math.sin(phase) * (panic ? .31 : .18), c = Math.cos(heading), s = Math.sin(heading);
    const part = (n: number, dx: number, y: number, dz: number, w: number, h: number, d: number, paint: number, swing = 0) => {
      matrix.position.set(p.x + dx * c - dz * s, y, p.z + dx * s + dz * c);
      matrix.rotation.set(swing, -heading, panic ? -.06 : 0, 'YXZ');
      matrix.scale.set(w, h, d); matrix.updateMatrix();
      mesh.setMatrixAt(index * PARTS + n, matrix.matrix); mesh.setColorAt(index * PARTS + n, color.setHex(paint));
    };
    part(0, 0, 1.12, 0, .66, .7, .42, cloth);
    part(1, 0, 1.69, -.025, .43, .44, .43, skin);
    part(2, 0, 1.92, .015, .47, .15, .47, 0x302b2a);
    part(3, -.18, .45, stride, .25, .67, .3, 0x28383e, stride);
    part(4, .18, .45, -stride, .25, .67, .3, 0x28383e, -stride);
    part(5, -.18, .1, stride - .06, .28, .17, .42, 0x182427);
    part(6, .18, .1, -stride - .06, .28, .17, .42, 0x182427);
    part(7, -.43, 1.08, -stride, .21, .61, .26, cloth, panic ? -.8 : -stride);
    part(8, .43, 1.08, stride, .21, .61, .26, cloth, panic ? -.8 : stride);
    part(9, -.42, .77, -stride, .19, .16, .2, skin);
  }
  let previousTime = -1;
  const localAlong = (w: Walk) => w.travel <= w.length ? w.travel : 2*w.length-w.travel;
  function frighten(w: Walk, source: number, duration: number): void {
    const relative = localAlong(w);
    const away = w.start + relative >= source ? 1 : -1;
    w.direction = away * (w.travel <= w.length ? 1 : -1);
    w.fear = Math.max(w.fear, duration);
  }
  return {
    population: walks.length,
    disturb(x:number,z:number,radius:number) {
      for(const walk of walks){
        const along=walk.start+localAlong(walk);
        const px=walk.axis==='x'?along:walk.x, pz=walk.axis==='z'?along:walk.z;
        if(Math.hypot(px-x,pz-z)<radius) frighten(walk,walk.axis==='x'?x:z,2.35);

      }
    },
    update(state: GameState, dt: number, focus: Vec2, view: ViewBounds) {
      const driving = state.vehicles.find(v => v.id === state.player.vehicleId);
      const visible: { walk: Walk; p: Vec2; heading: number; distance: number }[] = [];
      const reset = previousTime < 0 || state.time < previousTime;
      previousTime = state.time;
      for (const walk of walks) {
        const cycle = walk.length*2;
        if (reset) { walk.travel=(state.time*walk.speed+walk.phase)%cycle; walk.fear=0; walk.direction=1; }
        else walk.travel=(walk.travel+dt*walk.direction*(walk.fear>0 ? 3.9 : walk.speed)+cycle)%cycle;
        walk.fear=Math.max(0,walk.fear-dt);
        const travel = walk.travel, forward = travel < walk.length;
        const along = walk.start + (forward ? travel : walk.length * 2 - travel);
        const p = { x: walk.axis === 'x' ? along : walk.x, z: walk.axis === 'z' ? along : walk.z };
        const distance = Math.hypot(p.x - focus.x, p.z - focus.z);
        if (p.x < view.minX - 20 || p.x > view.maxX + 20 || p.z < view.minZ - 20 || p.z > view.maxZ + 20) continue;
        const danger = driving && driving.speed > 6 && Math.hypot(p.x - driving.x - driving.vx * .35, p.z - driving.z - driving.vz * .35) < 5.5;
        const strike = !driving && state.foot.attackTimer > 0 && Math.hypot(p.x - state.player.x, p.z - state.player.z) < 6;
        if (danger || strike) frighten(walk,walk.axis==='x' ? state.player.x : state.player.z,1.2);
        const headingForward = forward === (walk.direction>0);
        visible.push({ walk, p, heading: walk.axis === 'x' ? headingForward ? Math.PI / 2 : -Math.PI / 2 : headingForward ? Math.PI : 0, distance });
      }
      visible.sort((a, b) => a.distance - b.distance);
      const count = Math.min(MAX_VISIBLE, visible.length);
      for (let i = 0; i < count; i++) {
        const { walk, p, heading } = visible[i];
        body(i, p, heading, state.time * walk.speed * (walk.fear ? 12 : 8) + walk.phase, walk.color, walk.skin, walk.fear > 0);
      }
      mesh.count = count * PARTS; mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    dispose() { mesh.removeFromParent(); geometry.dispose(); material.dispose(); },
  };
}
