import * as THREE from 'three';
import { CIVILIAN_CAST } from '../civilian-cast';
import { CROWD_VISIBLE_LIMIT, type CrowdPedestrian } from '../core/crowd';
import type { GameState, Vec2, ViewBounds } from '../core/types';
import { belongings, headwear, outerwear, type VoxelPart } from './civilian-costume';

export const MAX_CIVILIAN_PARTS = 42;
const angleLerp = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

/** Free limbs, tailoring, headwear and carried objects all go into one shared draw. */
export function createStreetLife(scene: THREE.Scene) {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .91, metalness: .02 });
  const mesh = new THREE.InstancedMesh(geometry, material, CROWD_VISIBLE_LIMIT * MAX_CIVILIAN_PARTS);
  mesh.name = 'vesper-sidewalk-crowd'; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true; mesh.count = 0;
  scene.add(mesh);
  const root = new THREE.Object3D(), shape = new THREE.Object3D(), matrix = new THREE.Matrix4(), color = new THREE.Color();
  const visible: CrowdPedestrian[] = [];
  let population = 0, written = 0;
  const part: VoxelPart = (x, y, z, w, h, d, paint, pitch = 0, roll = 0) => {
    shape.position.set(x, y, z); shape.rotation.set(pitch, 0, roll, 'YXZ');
    shape.scale.set(w, h, d); shape.updateMatrix(); matrix.multiplyMatrices(root.matrix, shape.matrix);
    mesh.setMatrixAt(written, matrix); mesh.setColorAt(written++, color.setHex(paint));
  };

  function body(ped: CrowdPedestrian, time: number, alpha: number) {
    const outfit = CIVILIAN_CAST[ped.role], activity = ped.mode === 'idle' ? ped.post?.activity : undefined;
    const panic = ped.mode === 'panic', fallen = ped.mode === 'downed' || ped.mode === 'dead';
    const gait = time * ped.walkSpeed * (panic ? 10.5 : 6.2) + ped.phase;
    const stride = ped.moving && !fallen ? Math.sin(gait) * (panic ? .92 : .51) : 0;
    const beat = Math.sin(time * 1.8 + ped.phase), gesture = (.5 + .5 * beat) ** 3;
    const seated = ped.seated, sit = seated > .5, perform = activity === 'play';
    const fall = fallen ? THREE.MathUtils.smoothstep(ped.downTime, 0, .18) : 0;
    const x = THREE.MathUtils.lerp(ped.previous.x, ped.x, alpha), z = THREE.MathUtils.lerp(ped.previous.z, ped.z, alpha);
    const heading = angleLerp(ped.previous.heading, ped.heading, alpha);
    const sway = activity === 'listen' || perform ? beat * .048 : stride * .027;
    const seatOffset = seated * .99, seatHeading = ped.post?.heading ?? heading;
    root.position.set(x - seatOffset * Math.sin(seatHeading), .095 + fall * .28, z + seatOffset * Math.cos(seatHeading));
    root.rotation.set(-fall * 1.53 - (panic ? .12 : 0), -heading, fallen ? Math.sin(ped.phase) * fall * .12 : sway, 'YXZ');
    root.scale.set(ped.build, ped.stature, .94 + ped.build * .06); root.updateMatrix();
    const waist = THREE.MathUtils.lerp(.84 + Math.abs(stride) * .05, .61 / ped.stature, seated);
    part(0, waist + .30, 0, .66, .70, .42, ped.cloth);
    headwear(part, ped, outfit, waist + .82);
    outerwear(part, ped, outfit, waist);

    for (const side of [-1, 1]) {
      const dx = side * (.17 + fall * .065);
      const hip = THREE.MathUtils.lerp(stride * side - fall * .09, 1.38, seated);
      const shin = THREE.MathUtils.lerp(Math.min(0, side * stride) * 1.32 + Math.max(0, side * stride) * .55, .06, seated);
      const kneeY = waist - Math.cos(hip) * .37, kneeZ = -Math.sin(hip) * .37;
      part(dx, (waist + kneeY) / 2, kneeZ / 2, .245, .41, .29, ped.pants, hip);
      const bootY = kneeY - Math.cos(shin) * .37, bootZ = kneeZ - Math.sin(shin) * .37;
      const runningKit = outfit.garment === 'jersey';
      part(dx, (kneeY + bootY) / 2, (kneeZ + bootZ) / 2, .22, .38, .24, runningKit ? ped.skin : ped.pants, shin);
      part(dx, bootY + .015, bootZ - .055, .265, .16, .40, runningKit ? outfit.trim : 0x302e30, shin * .38);
    }
    // Bent elbows keep the hands on the parcel, paper or instrument as the actor moves.
    const holding = outfit.carry === 'parcel' || outfit.carry === 'paper';
    let handX = 0, handY = 0, handZ = 0;
    for (const side of [-1, 1]) {
      let shoulder = -stride * side * .68, elbow = shoulder + .13;
      if (panic) { shoulder = -.15 - stride * side * .74; elbow = shoulder + 1.05; }
      else if (perform) { shoulder = side > 0 ? .41 + beat * .24 : .77; elbow = 1.20 + side * beat * .16; }
      else if (holding) { shoulder = .39; elbow = 1.29; }
      else if (activity === 'talk' && side > 0) { shoulder = .12 + gesture * .71; elbow = .35 + gesture * 1.1; }
      else if (activity === 'browse' || sit) { shoulder = .20; elbow = .73 + gesture * .31; }
      else if (activity === 'queue' && side < 0) { shoulder = gesture * .43; elbow = .2 + gesture * .82; }
      else if (side > 0 && outfit.carry !== 'none') { shoulder *= .28; elbow = shoulder + (outfit.carry === 'cup' ? 1.15 : .16); }
      if (fallen) { shoulder = -.18; elbow = -.12; }
      const dx = side * (.406 + fall * .12), shoulderY = waist + .54;
      const elbowY = shoulderY - Math.cos(shoulder) * .3, elbowZ = -Math.sin(shoulder) * .3;
      part(dx, (shoulderY + elbowY) / 2, elbowZ / 2, .22, .34, .26, ped.cloth, shoulder, side * fall * .3);
      handX = dx; handY = elbowY - Math.cos(elbow) * .27; handZ = elbowZ - Math.sin(elbow) * .27;
      part(dx, (elbowY + handY) / 2, (elbowZ + handZ) / 2, .188, .29, .22,
        outfit.garment === 'jersey' || outfit.garment === 'dress' || ped.role === 'cook' ? ped.skin : ped.cloth, elbow);
      part(dx, handY, handZ, .174, .16, .19, ped.skin, elbow);
    }
    belongings(part, outfit, waist, handX, handY, handZ, perform);
  }
  return {
    get population() { return population; },
    update(state: GameState, _dt: number, focus: Vec2, view: ViewBounds, alpha = 1) {
      population = state.crowd.length; visible.length = 0; written = 0;
      for (const ped of state.crowd) if (ped.x >= view.minX - 4 && ped.x <= view.maxX + 4
        && ped.z >= view.minZ - 4 && ped.z <= view.maxZ + 4) visible.push(ped);
      if (visible.length > CROWD_VISIBLE_LIMIT) visible.sort((a, b) =>
        (a.x - focus.x) ** 2 + (a.z - focus.z) ** 2 - (b.x - focus.x) ** 2 - (b.z - focus.z) ** 2);
      const count = Math.min(CROWD_VISIBLE_LIMIT, visible.length), blend = THREE.MathUtils.clamp(alpha, 0, 1);
      for (let i = 0; i < count; i++) body(visible[i], state.time, blend);
      mesh.count = written;
      if (written && mesh.instanceColor) {
        mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, written * 16);
        mesh.instanceColor.clearUpdateRanges(); mesh.instanceColor.addUpdateRange(0, written * 3);
        mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
      }
    },
    dispose() { mesh.removeFromParent(); mesh.dispose(); geometry.dispose(); material.dispose(); },
  };
}
