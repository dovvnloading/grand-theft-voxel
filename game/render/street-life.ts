import * as THREE from 'three';
import { CIVILIAN_CAST } from '../civilian-cast';
import { buskerPulse } from '../busker';
import { FIXED_STEP } from '../core/simulation';
import { harvesterIntake } from '../core/farm-machinery';
import { CROWD_VISIBLE_LIMIT, streetActivity, type CrowdPedestrian } from '../core/crowd';
import type { GameState, Vec2, ViewBounds } from '../core/types';
import { belongings, headwear, outerwear, umbrella, type VoxelPart } from './civilian-costume';

export const MAX_CIVILIAN_PARTS = 52;
const angleLerp = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

/** Free limbs, tailoring, headwear and carried objects all go into one shared draw. */
export function createStreetLife(scene: THREE.Scene) {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .91, metalness: .02 });
  const mesh = new THREE.InstancedMesh(geometry, material, CROWD_VISIBLE_LIMIT * MAX_CIVILIAN_PARTS);
  mesh.name = 'vesper-sidewalk-crowd'; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true; mesh.count = 0;
  scene.add(mesh);
  const property = new THREE.InstancedMesh(geometry, material, 5);
  property.name = 'lost-pay-envelope-or-keys'; property.visible = false; property.frustumCulled = false;
  scene.add(property);
  type Piece = [number,number,number,number,number,number,number];
  const envelope: Piece[] = [[0,0,0,.88,.10,.56,0xcfa777],[0,.061,.08,.67,.035,.16,0xe4c799],[-.19,.08,-.08,.19,.025,.14,0x87534b]];
  const keys: Piece[] = [[-.16,0,0,.46,.12,.29,0x47968b],[.14,0,0,.32,.08,.12,0xc8cbd0],
    [.36,0,.08,.27,.085,.09,0xe6ce91],[.41,0,.15,.12,.085,.12,0xe6ce91],[.16,0,-.16,.09,.085,.25,0xc8cbd0]];
  const root = new THREE.Object3D(), shape = new THREE.Object3D(), matrix = new THREE.Matrix4();
  const palette = new Map<number, THREE.Color>();
  const visible: CrowdPedestrian[] = [];
  let population = 0, written = 0;
  const part: VoxelPart = (x, y, z, w, h, d, paint, pitch = 0, roll = 0) => {
    shape.position.set(x, y, z); shape.rotation.set(pitch, 0, roll, 'YXZ');
    shape.scale.set(w, h, d); shape.updateMatrix(); matrix.multiplyMatrices(root.matrix, shape.matrix);
    let color = palette.get(paint);
    if (!color) { color = new THREE.Color(paint); palette.set(paint, color); }
    mesh.setMatrixAt(written, matrix); mesh.setColorAt(written++, color);
  };

  const gaits = new WeakMap<CrowdPedestrian, { x:number; z:number; time:number; phase:number; weight:number }>();
  function body(ped: CrowdPedestrian, time: number, alpha: number, rain: number, reducedMotion: boolean, calling: boolean) {
    const intake = harvesterIntake(ped, time);
    if (intake && (intake.progress >= 1 || reducedMotion)) return;
    const outfit = CIVILIAN_CAST[ped.role], activity = streetActivity(ped);
    const panic = ped.mode === 'panic', fallen = ped.mode === 'downed' || ped.mode === 'dead';
    const x = THREE.MathUtils.lerp(ped.previous.x, ped.x, alpha), z = THREE.MathUtils.lerp(ped.previous.z, ped.z, alpha);
    let gait = gaits.get(ped);
    if (!gait || time < gait.time || time - gait.time > .35) {
      gait = {x,z,time,phase:ped.phase,weight:0}; gaits.set(ped,gait);
    }
    const elapsed = Math.max(0,time-gait.time);
    const traveled = Math.min(Math.hypot(x-gait.x,z-gait.z),elapsed*(panic ? 6 : 3));
    const pace = ped.moving && elapsed>0 ? Math.min(1,traveled/(elapsed*ped.walkSpeed)) : 0;
    if (ped.moving) gait.phase += traveled*(panic ? 3.4 : 6.2);
    gait.weight += (pace-gait.weight)*(1-Math.exp(-12*elapsed));
    gait.x=x; gait.z=z; gait.time=time;
    const stride = fallen ? 0 : Math.sin(gait.phase)*gait.weight*(panic ? .92 : .51);
    const beat = Math.sin(time * 1.8 + ped.phase), gesture = (.5 + .5 * beat) ** 3;
    const seated = ped.seated, sit = seated > .5, perform = activity === 'play';
    const pose = !panic && !fallen ? ped.streetPose ?? (ped.engaged ? ped.encounter?.pose : undefined) : undefined;
    const dancing = activity === 'dance' && !panic && !fallen && !sit && !ped.moving && !ped.engaged && !pose;
    const leisurely = !panic && !fallen && !ped.moving && !ped.engaged && !pose && !calling && !ped.glance && !ped.activity?.pose;
    const photograph = leisurely && activity === 'photograph', applauding = leisurely && activity === 'applaud';
    const eating = leisurely && activity === 'eat', handActivity = photograph || applauding || eating;
    const actionTime = reducedMotion ? ped.phase : time + ped.phase;
    const clapOpen = reducedMotion ? .15 : .5 + .5 * Math.sin(actionTime * 4.4);
    const bite = reducedMotion ? .18 : (.5 + .5 * Math.sin(actionTime * 1.45)) ** 3;
    // A dancer keeps both feet near their actual collision body. Different phases
    // and arm styles make a gathering feel social rather than a synchronized loop.
    const danceTime = reducedMotion ? ped.phase : time * 2.6 + ped.phase;
    const danceBeat = Math.sin(danceTime), danceStep = Math.sin(danceTime * .5);
    const keepsake = !fallen && !panic && ped.glance?.keepsake;
    const social = !fallen && !panic && !ped.engaged
      ? ped.streetPose ?? (ped.glance ? (ped.glance.wave ? 'beckon' : 'listen') : ped.activity?.pose) : undefined;
    const brace = panic && !!ped.alarm && (ped.alarm.sheltered || ped.alarm.age < ped.alarm.startle);
    const kneel = social === 'kneel', work = social === 'work';
    const handsBusy = calling || handActivity || (pose && pose !== 'watch') || brace || kneel || work || social === 'beckon';
    const freeHand = outfit.carry !== 'parcel' && outfit.carry !== 'paper' && outfit.carry !== 'guitar';
    const open = !panic && !fallen && !ped.engaged && !sit && !dancing && !handsBusy && social !== 'read' && freeHand && ped.features < 3
      && (!ped.post || activity === 'queue' || activity === 'pay' || activity === 'listen');
    const canopy = open ? THREE.MathUtils.smoothstep(rain, .09 + ped.phase * .045, .48 + ped.phase * .018) : 0;
    const turn = Math.floor(time / 2.8) % (ped.post?.groupSize ?? 1);
    const talking = social === 'talk' || (activity === 'talk' && turn === (ped.post?.groupSeat ?? 0));
    const pluck = Math.cos(2 * Math.PI * buskerPulse(time));
    const fall = fallen ? THREE.MathUtils.smoothstep(ped.downTime, 0, .18) : 0;
    const heading = angleLerp(ped.previous.heading, ped.heading, alpha);
    const sway = dancing ? danceBeat * .07 : perform ? pluck * .026 : (activity === 'listen' || social === 'listen') ? beat * .045 : talking ? gesture * .048 : 0;
    const seatOffset = seated * .99, seatHeading = ped.post?.heading ?? heading;
    root.position.set(x - seatOffset * Math.sin(seatHeading), .095 + fall * .28 + (dancing ? Math.abs(danceBeat) * .035 : 0), z + seatOffset * Math.cos(seatHeading));
    root.rotation.set(-fall * 1.53 - (kneel ? .19 : work ? .12 + beat * .045 : panic ? .12 : 0), -heading, fallen ? Math.sin(ped.phase) * fall * .12 : sway, 'YXZ');
    root.scale.set(ped.build, ped.stature, .94 + ped.build * .06);
    if (intake) {
      const p = intake.progress * intake.progress * (3 - 2 * intake.progress);
      root.position.set(intake.x + intake.dx * p * 1.1, .1 + Math.sin(p * Math.PI) * .18, intake.z + intake.dz * p * 1.1);
      root.scale.multiplyScalar(1 - p);
    }
    root.updateMatrix();
    const crouch = kneel ? .42 : brace ? .29 : work ? .09 : 0;
    const waist = THREE.MathUtils.lerp(.84 + Math.abs(stride) * .05 - crouch, .61 / ped.stature, seated);
    part(0, waist + .30, 0, .66, .70, .42, ped.cloth);
    headwear(part, ped, outfit, waist + .82);
    outerwear(part, ped, outfit, waist);

    for (const side of [-1, 1]) {
      const dx = side * (.17 + fall * .065);
      const bend = kneel ? (side < 0 ? 1.5 : .42) : brace ? .88 : 0;
      const hip = THREE.MathUtils.lerp(stride * side - fall * .09 + bend + (dancing ? danceStep * side * .21 : 0), 1.38, seated);
      const shin = THREE.MathUtils.lerp((kneel ? (side < 0 ? -.3 : -1.42) : -bend) + Math.min(0, side * stride) * 1.32 + Math.max(0, side * stride) * .55
        + (dancing ? -danceStep * side * .18 : 0), .06, seated);
      const kneeY = waist - Math.cos(hip) * .37, kneeZ = -Math.sin(hip) * .37;
      part(dx, (waist + kneeY) / 2, kneeZ / 2, .245, .41, .29, ped.pants, hip);
      const bootY = kneeY - Math.cos(shin) * .37, bootZ = kneeZ - Math.sin(shin) * .37;
      const runningKit = outfit.garment === 'jersey';
      part(dx, (kneeY + bootY) / 2, (kneeZ + bootZ) / 2, .22, .38, .24, runningKit ? ped.skin : ped.pants, shin);
      part(dx, bootY + .015, bootZ - .055, .265, .16, .40, runningKit ? outfit.trim : 0x302e30, shin * .38);
    }
    // Bent elbows keep the hands on the parcel, paper or instrument as the actor moves.
    const holding = outfit.carry === 'parcel' || outfit.carry === 'paper';
    let handX = 0, handY = 0, handZ = 0, leftX = 0, leftY = 0, leftZ = 0;
    for (const side of [-1, 1]) {
      let shoulder = -stride * side * .68, elbow = shoulder + .13;
      if (calling && side > 0) { shoulder = 1.72; elbow = 3.65; }
      else if (brace) { shoulder = .83; elbow = 2.68; }
      else if (panic) { shoulder = -.15 - stride * side * .74; elbow = shoulder + 1.05; }
      else if (pose === 'surrender') { shoulder = 2.5; elbow = 2.96; }
      else if (pose === 'draw' && side > 0) { shoulder = 1.49; elbow = 1.61; }
      else if (pose === 'swing' && side > 0) { shoulder = 1.2 + gesture * .5; elbow = 1.53; }
      else if (pose === 'guard' || pose === 'swing' || pose === 'draw') { shoulder = .56; elbow = 2.45; }
      else if (keepsake === 'mugging' && side > 0) { shoulder = .38; elbow = 2.58 + gesture * .22; }
      else if (social === 'beckon' && side > 0) { shoulder = 2.14; elbow = 2.55 + beat * .36; }
      else if (kneel || work) { shoulder = .55 + side * beat * .16; elbow = 1.16 + side * beat * .22; }
      else if (social === 'read') { shoulder = .48; elbow = 1.57; }
      else if (social === 'rest') { shoulder = .22; elbow = 1.12; }
      else if (canopy > 0 && side < 0) { shoulder = .34; elbow = 2.36; }
      else if (photograph) { shoulder = 1.95; elbow = 2.5; }
      else if (applauding) { shoulder = 1.32; elbow = 2.27; }
      else if (eating) { shoulder = side < 0 ? .52 : .72 + bite * .90; elbow = side < 0 ? 1.37 : 1.40 + bite * 1.14; }
      else if (perform) { shoulder = side > 0 ? .51 + pluck * .18 : .77; elbow = 1.20 + side * pluck * .12; }
      else if (holding) { shoulder = .39; elbow = 1.29; }
      else if (dancing) {
        const raised = ped.features % 2 === 0;
        shoulder = (raised ? 1.35 : .55) + Math.sin(danceTime * .5 + side) * .33;
        elbow = (raised ? 2.1 : 1.27) + danceBeat * side * .24;
        if (side > 0 && outfit.carry === 'cup') { shoulder = .47; elbow = 1.49 + danceStep * .10; }
      }
      else if (talking && side > 0) { shoulder = .12 + gesture * .71; elbow = .35 + gesture * 1.1; }
      else if ((activity === 'pay' || activity === 'sell' || activity === 'serve') && side < 0) {
        shoulder = .18 + gesture * .82; elbow = .39 + gesture * .98;
      } else if (activity === 'browse' || sit) { shoulder = .20; elbow = .73 + gesture * .31; }
      else if (activity === 'queue' && side < 0) { shoulder = gesture * .43; elbow = .2 + gesture * .82; }
      else if (side > 0 && outfit.carry !== 'none') { shoulder *= .28; elbow = shoulder + (outfit.carry === 'cup' ? 1.15 : .16); }
      if (fallen) { shoulder = -.18; elbow = -.12; }
      const dx = side * (.406 + fall * .12), shoulderY = waist + .54;
      const elbowY = shoulderY - Math.cos(shoulder) * .3, elbowZ = -Math.sin(shoulder) * .3;
      part(dx, (shoulderY + elbowY) / 2, elbowZ / 2, .22, .34, .26, ped.cloth, shoulder, side * fall * .3);
      handX = dx; handY = elbowY - Math.cos(elbow) * .27; handZ = elbowZ - Math.sin(elbow) * .27;
      if (photograph) { handX = side * .21; handY = waist + .87; handZ = -.45; }
      else if (applauding) { handX = side * (.09 + clapOpen * .19); handY = waist + .69; handZ = -.47; }
      else if (eating) {
        handX = side < 0 ? -.19 : .16 - bite * .13;
        handY = waist + .38 + (side > 0 ? bite * .48 : 0); handZ = -.49 + (side > 0 ? bite * .07 : 0);
      }
      const foreX = handX - dx, foreY = elbowY - handY, foreZ = elbowZ - handZ;
      const forePitch = handActivity ? Math.atan2(foreZ, foreY) : elbow;
      const foreRoll = handActivity ? Math.atan2(foreX, Math.hypot(foreY, foreZ)) : 0;
      part((dx + handX) / 2, (elbowY + handY) / 2, (elbowZ + handZ) / 2, .188,
        handActivity ? Math.hypot(foreX, foreY, foreZ) + .035 : .29, .22,
        outfit.garment === 'jersey' || outfit.garment === 'dress' || ped.role === 'cook' ? ped.skin : ped.cloth, forePitch, foreRoll);
      part(handX, handY, handZ, .174, .16, .19, ped.skin, forePitch, foreRoll);
      if (side < 0) { leftX = handX; leftY = handY; leftZ = handZ; }
      if (side < 0 && canopy > 0) umbrella(part, ped, dx, handY, handZ, canopy);
      if (calling && side > 0) part(dx,handY+.06,handZ,.105,.30,.12,0x332e31);
      else if (side > 0 && pose === 'draw') part(dx, handY + .06, handZ - .16, .13, .16, .43, 0x3d4348);
      else if (side > 0 && keepsake === 'carjacking') part(dx,handY-.11,handZ,.10,.22,.09,0xe7bd6a);
    }
    // At most three pieces replace the carried object for a meal/photo. Worn
    // bags may remain, but occupied hands cannot also hold umbrellas or cameras.
    // Even the fullest hair/costume combination stays below the 52-piece budget.
    if (photograph) {
      part(0, waist + .89, -.46, .40, .23, .16, 0x34303d);
      part(-.035, waist + .88, -.58, .17, .15, .11, 0x9a9eb6);
      part(.13, waist + 1.02, -.45, .065, .035, .07, 0xe2d9e6);
    } else if (eating) {
      part(leftX + .05, leftY + .04, leftZ - .035, .35, .17, .31, 0xe4d8e4);
      part(leftX + .05, leftY + .135, leftZ - .035, .27, .035, .23, 0xb08b9b);
      part(handX, handY + .08, handZ - .05, .028, .27, .035, 0xc9c7d4, -.30 + bite * .60);
    }
    const worn = outfit.carry === 'satchel' || (!photograph && outfit.carry === 'camera') || outfit.carry === 'guitar';
    if (!handsBusy || worn) belongings(part, outfit, waist, handX, handY, handZ, perform);
  }
  return {
    get population() { return population; },
    update(state: GameState, _dt: number, focus: Vec2, view: ViewBounds, alpha = 1, rain = 0, reducedMotion = false) {
      const incident = state.street.scene;
      property.visible = incident?.phase === 'dropped' && !!incident.drop;
      if (property.visible && incident?.drop) {
        property.position.set(incident.drop.x,.11,incident.drop.z); property.rotation.y = .38;
        if (property.userData.kind !== incident.kind) {
          const pieces = incident.kind === 'mugging' ? envelope : keys;
          for (const [i,[x,y,z,w,h,d,paint]] of pieces.entries()) {
            matrix.makeScale(w,h,d).setPosition(x,y,z); property.setMatrixAt(i,matrix);
            property.setColorAt(i,new THREE.Color(paint));
          }
          property.count = pieces.length; property.instanceMatrix.needsUpdate = true; property.instanceColor!.needsUpdate = true;
          property.userData.kind = incident.kind;
        }
      }
      population = state.crowd.length; visible.length = 0; written = 0;
      for (const ped of state.crowd) if (ped.x >= view.minX - 4 && ped.x <= view.maxX + 4
        && ped.z >= view.minZ - 4 && ped.z <= view.maxZ + 4) visible.push(ped);
      if (visible.length > CROWD_VISIBLE_LIMIT) visible.sort((a, b) =>
        (a.x - focus.x) ** 2 + (a.z - focus.z) ** 2 - (b.x - focus.x) ** 2 - (b.z - focus.z) ** 2);
      const count = Math.min(CROWD_VISIBLE_LIMIT, visible.length), blend = THREE.MathUtils.clamp(alpha, 0, 1);
      const poseTime = state.time + (blend-1)*FIXED_STEP;
      const caller = state.disturbance.call?.stage === 'calling' ? state.disturbance.call.witness : undefined;
      for (let i = 0; i < count; i++) body(visible[i], poseTime, blend, rain, reducedMotion, visible[i].id === caller);
      mesh.count = written;
      if (written && mesh.instanceColor) {
        mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, written * 16);
        mesh.instanceColor.clearUpdateRanges(); mesh.instanceColor.addUpdateRange(0, written * 3);
        mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
      }
    },
    dispose() { mesh.removeFromParent(); property.removeFromParent(); mesh.dispose(); property.dispose(); geometry.dispose(); material.dispose(); },
  };
}
