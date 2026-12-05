import * as THREE from 'three';
import { weaponDefinition, type WeaponId } from '../weapon-catalog';
import type { ArsenalWeaponPose, WeaponPose } from './weapon-presentation';

/** Authored contact points in the weapon model's local coordinates. */
export interface WeaponSockets {
  grip: THREE.Vector3;
  support: THREE.Vector3 | null;
  muzzle: THREE.Vector3;
  supportJoint?: string;
  /** Loading-hand contact in bind space, following the actual removable part. */
  reload?: THREE.Vector3;
  reloadJoint?: string;
}
interface ArmRig {
  root: THREE.Bone;
  leftArm: THREE.Bone; rightArm: THREE.Bone;
  leftForearm: THREE.Bone; rightForearm: THREE.Bone;
  leftHand: THREE.Bone; rightHand: THREE.Bone;
}

// Reused for the one active player: no per-frame vector/matrix allocation.
const orientation = new THREE.Quaternion(), upperRotation = new THREE.Quaternion(), lowerRotation = new THREE.Quaternion();
const inverseRotation = new THREE.Quaternion(), handRotation = new THREE.Quaternion();
const angles = new THREE.Euler(0, 0, 0, 'YXZ');
const grip = new THREE.Vector3(), support = new THREE.Vector3(), translation = new THREE.Vector3();
const rightTarget = new THREE.Vector3(), leftTarget = new THREE.Vector3(), supportOffset = new THREE.Vector3();
const direction = new THREE.Vector3(), pole = new THREE.Vector3(), elbow = new THREE.Vector3();
const restDirection = new THREE.Vector3(), foreDirection = new THREE.Vector3(), reachDelta = new THREE.Vector3();
const baseHand = new THREE.Vector3(), reloadTarget = new THREE.Vector3(), unitScale = new THREE.Vector3(1, 1, 1);
const supportCenter = new THREE.Vector3(), sphereAxis = new THREE.Vector3(), candidate = new THREE.Vector3();
const circleCenter = new THREE.Vector3(), radial = new THREE.Vector3();
const localMatrix = new THREE.Matrix4(), parentInverse = new THREE.Matrix4(), socketMatrix = new THREE.Matrix4();
const clamp = (value: number, min = 0, max = 1) => THREE.MathUtils.clamp(Number.isFinite(value) ? value : min, min, max);

function handInBody(arm: THREE.Bone, forearm: THREE.Bone, hand: THREE.Bone, target: THREE.Vector3): THREE.Vector3 {
  return target.copy(hand.position).applyQuaternion(forearm.quaternion).add(forearm.position)
    .applyQuaternion(arm.quaternion).add(arm.position);
}
function armReach(forearm: THREE.Bone, hand: THREE.Bone, reserve = .008): number {
  return forearm.position.length() + hand.position.length() - reserve;
}
function constrainReach(target: THREE.Vector3, shoulder: THREE.Vector3, radius: number): void {
  reachDelta.copy(target).sub(shoulder);
  const distance = reachDelta.length();
  if (distance > radius) target.addScaledVector(reachDelta, radius / distance - 1);
}

/** Closest point in the two reachable spheres; the support sphere includes its blend. */
function constrainGrip(rig: ArmRig, supportWeight: number): void {
  const rightMaximum = armReach(rig.rightForearm, rig.rightHand, 1e-7);
  let rightRadius = armReach(rig.rightForearm, rig.rightHand);
  if (supportWeight <= 1e-6) {
    constrainReach(rightTarget, rig.rightArm.position, rightRadius); return;
  }
  // Lerp(baseHand, grip + supportOffset, weight) must be reachable. Solving
  // that inequality for grip yields this sphere, which changes continuously
  // as the support hand lifts off its relaxed gait pose.
  supportCenter.copy(rig.leftArm.position).addScaledVector(baseHand, supportWeight - 1)
    .divideScalar(supportWeight).sub(supportOffset);
  const leftMaximum = armReach(rig.leftForearm, rig.leftHand, 1e-7) / supportWeight;
  let leftRadius = Math.min(leftMaximum, armReach(rig.leftForearm, rig.leftHand, .008 * supportWeight) / supportWeight);
  sphereAxis.copy(supportCenter).sub(rig.rightArm.position);
  const separation = sphereAxis.length();
  if (separation > rightRadius + leftRadius) {
    // Spend the small elbow-flex reserve before allowing either palm to miss.
    const reserve = rightMaximum - rightRadius + leftMaximum - leftRadius;
    const release = clamp((separation - rightRadius - leftRadius + 1e-6) / Math.max(1e-9, reserve));
    rightRadius = THREE.MathUtils.lerp(rightRadius, rightMaximum, release);
    leftRadius = THREE.MathUtils.lerp(leftRadius, leftMaximum, release);
  }
  candidate.copy(rightTarget); constrainReach(candidate, rig.rightArm.position, rightRadius);
  if (candidate.distanceToSquared(supportCenter) <= leftRadius * leftRadius + 1e-12) {
    rightTarget.copy(candidate); return;
  }
  candidate.copy(rightTarget); constrainReach(candidate, supportCenter, leftRadius);
  if (candidate.distanceToSquared(rig.rightArm.position) <= rightRadius * rightRadius + 1e-12) {
    rightTarget.copy(candidate); return;
  }
  sphereAxis.divideScalar(Math.max(1e-9, separation));
  if (separation >= rightRadius + leftRadius) {
    // An extreme turn can separate contacts farther than the fixed anatomy
    // permits. Keep the firing palm attached and let the free arm reach toward
    // its contact rather than stretching limbs or detaching the firing hand.
    rightTarget.copy(rig.rightArm.position).addScaledVector(sphereAxis, rightRadius); return;
  }
  const along = (rightRadius * rightRadius - leftRadius * leftRadius + separation * separation) / (2 * separation);
  const radius = Math.sqrt(Math.max(0, rightRadius * rightRadius - along * along));
  circleCenter.copy(rig.rightArm.position).addScaledVector(sphereAxis, along);
  radial.copy(rightTarget).sub(circleCenter).addScaledVector(sphereAxis, -radial.dot(sphereAxis));
  if (radial.lengthSq() < 1e-12) {
    radial.set(0, -1, 0).addScaledVector(sphereAxis, sphereAxis.y);
    if (radial.lengthSq() < 1e-12) radial.set(0, 0, -1).addScaledVector(sphereAxis, sphereAxis.z);
  }
  rightTarget.copy(circleCenter).addScaledVector(radial.normalize(), radius);
}

/** Two rigid segments, an outward/downward elbow pole and an independent wrist. */
function solveArm(arm: THREE.Bone, forearm: THREE.Bone, hand: THREE.Bone,
  target: THREE.Vector3, wrist: THREE.Quaternion, side: number, bendBlend = 1): void {
  const upper = forearm.position.length(), lower = hand.position.length();
  direction.copy(target).sub(arm.position);
  const distance = clamp(direction.length(), Math.abs(upper - lower) + 1e-7, upper + lower - 1e-7);
  if (direction.lengthSq() < 1e-10) direction.set(0, -1, 0); else direction.normalize();
  const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
  const height = Math.sqrt(Math.max(0, upper * upper - along * along));
  pole.set(side * .62, -1, .16).addScaledVector(direction, -pole.dot(direction));
  if (pole.lengthSq() < 1e-8) pole.set(side, 0, 0).addScaledVector(direction, -side * direction.x);
  pole.normalize();
  if (bendBlend < 1) {
    // Preserve the relaxed elbow plane at the start of support-hand engagement.
    restDirection.copy(forearm.position).applyQuaternion(arm.quaternion)
      .addScaledVector(direction, -restDirection.dot(direction));
    if (restDirection.lengthSq() > 1e-12) pole.lerp(restDirection.normalize(), 1 - bendBlend).normalize();
  }
  elbow.copy(arm.position).addScaledVector(direction, along).addScaledVector(pole, height);
  restDirection.copy(forearm.position).normalize();
  foreDirection.copy(elbow).sub(arm.position).normalize();
  upperRotation.setFromUnitVectors(restDirection, foreDirection);
  foreDirection.copy(arm.position).addScaledVector(direction, distance).sub(elbow).normalize();
  restDirection.copy(hand.position).normalize();
  lowerRotation.setFromUnitVectors(restDirection, foreDirection);
  arm.quaternion.copy(upperRotation);
  inverseRotation.copy(upperRotation).invert();
  forearm.quaternion.copy(inverseRotation).multiply(lowerRotation);
  hand.quaternion.copy(lowerRotation).invert().multiply(wrist);
}

/** Moving contact sockets use the same bind transform as the visible vertices. */
function animatedSocket(mount: THREE.Group, point: THREE.Vector3 | null | undefined,
  joint: string | undefined, target: THREE.Vector3): THREE.Vector3 | null {
  if (!point) return null;
  target.copy(point);
  if (joint) {
    const body = mount.getObjectByName('voxel-body');
    if (body instanceof THREE.SkinnedMesh) {
      const index = body.skeleton.bones.findIndex(bone => bone.name === joint);
      if (index >= 0) {
        mount.updateWorldMatrix(true, true);
        socketMatrix.copy(mount.matrixWorld).invert().multiply(body.skeleton.bones[index].matrixWorld)
          .multiply(body.skeleton.boneInverses[index]);
        target.applyMatrix4(socketMatrix);
      }
    }
  }
  return target;
}

/** Both arsenals use this body-local pose; the torso reaction is applied only once. */
export function poseCharacterHeldWeapon(model: THREE.Group, mount: THREE.Group,
  pose: WeaponPose | ArsenalWeaponPose, aimYaw = 0): void {
  const rig = model.userData.characterRig as ArmRig | undefined;
  const sockets = mount.userData.weaponSockets as WeaponSockets | undefined;
  if (!rig?.rightHand || !sockets) return;
  const definition = weaponDefinition(pose.weapon as WeaponId);
  const mode = definition?.mode, melee = mode === 'melee', thrown = mode === 'throwable' || pose.grip === 'thrown';
  const utility = mode === 'utility', oneHanded = pose.grip === 'one-hand', heavy = pose.grip === 'heavy';
  const aim = clamp(pose.aim) * clamp(model.userData.coverAimBlend ?? 1), lower = clamp(pose.reload), draw = 1 - clamp(pose.equip);
  const kick = clamp(pose.recoil, -.12, 1.4), action = clamp(pose.action) * (1 - lower) * (1 - draw);
  let supportWeight = heavy || !oneHanded && !thrown ? 1 : aim;
  if (melee || thrown || utility) supportWeight = sockets.support ? 1 : 0;
  else supportWeight = Math.max(supportWeight, lower);

  // Grip targets are later projected into the intersection of both arm reaches.
  rightTarget.set(oneHanded ? THREE.MathUtils.lerp(.35, .10, aim) : heavy ? .21 : .15,
    oneHanded ? THREE.MathUtils.lerp(.97, 1.24, aim) : heavy ? 1.07 + aim * .08 : 1.13 + aim * .12,
    oneHanded ? THREE.MathUtils.lerp(-.14, -.36, aim) : heavy ? -.21 : -.18);
  // Tall receivers and overhead handles need a lower firing frame so their
  // authored top surfaces remain below the face while the barrel stays level.
  if (pose.weapon === 'dead-letter') rightTarget.set(.15, 1.00 + aim * .04, -.22);
  else if (pose.weapon === 'relay') rightTarget.set(.15, 1.02 + aim * .08, -.21);
  let pitch = oneHanded ? -.73 * (1 - aim) : -.28 * (1 - aim);
  const facing = (melee || thrown || utility ? Math.max(aim, action) : aim) * (1 - lower) * (1 - draw);
  let yaw = clamp(aimYaw, -Math.PI, Math.PI) * facing, roll = pose.roll;
  if (melee) {
    rightTarget.set(.33, 1.01 + action * .17, -.22 - action * .16);
    pitch = -.25 + action * .18; yaw += -.65 + action * 1.5; roll = -.08;
  } else if (thrown) {
    rightTarget.set(.34, 1.02 + action * .42, -.20 - action * .20);
    pitch = -.35 + action * .65; roll = -.10;
  } else if (utility) {
    rightTarget.set(.23, 1.02 + action * .08, -.28); pitch = -.18; roll = -.10;
  }
  // Family actions supply the base hold; reload and draw remain the final
  // modifiers so a throw or item-use motion cannot overwrite their priority.
  rightTarget.x += pose.swayX + Math.max(lower, draw * .65) * .025;
  rightTarget.y += pose.swayY - lower * .10 - draw * .22;
  // A low-cover peek raises the actual held weapon with its shot origin.
  // The same arm solver serves both arsenals and keeps both hands on the grip.
  if (!melee && !utility) rightTarget.y += (model.userData.coverWeaponLift ?? 0) * (1 - lower) * (1 - draw);
  rightTarget.z += kick * .035 - lower * .025 + draw * .13;
  if (!melee && !thrown && !utility) {
    // Present the loading well forward: a muzzle-down magazine extraction
    // pulls the real magazine and attached loading hand into the abdomen.
    pitch = THREE.MathUtils.lerp(pitch, pose.mechanism === 'launcher' ? -.35 : .35, lower);
  } else pitch -= lower * .35;
  pitch += kick * (heavy ? .055 : .10) - draw * .8;
  yaw -= lower * .23 + draw * .18;
  roll -= lower * .30 + draw * .13;
  if (pose.mechanism === 'launcher') {
    // Rear-loaded tubes turn across the body and move clear of the chest;
    // reaching straight back would put the loading palm through the torso.
    yaw -= lower * (Math.PI / 2 - .23);
    rightTarget.z -= lower * .22;
  } else if (pose.weapon === 'bullpup') {
    // The magazine well sits behind this trigger grip; bring that rear
    // loading surface forward before the free hand reaches for it.
    rightTarget.z -= lower * .30;
  }
  orientation.setFromEuler(angles.set(pitch, yaw, roll, 'YXZ'));
  if (!melee && !thrown && !utility) {
    // Raised sights follow the aim frame while the torso leans, crouches or
    // rolls underneath them. Authored weapon recoil remains in the aim frame;
    // carry, draw and reload progressively follow the body instead.
    const steadyAim = aim * (1 - lower) * (1 - draw);
    inverseRotation.copy(rig.root.quaternion).invert();
    handRotation.copy(orientation).premultiply(inverseRotation);
    orientation.slerp(handRotation, steadyAim);
  }
  grip.copy(sockets.grip);
  const authoredSupport = animatedSocket(mount, sockets.support, sockets.supportJoint, support);
  if (!authoredSupport && oneHanded && !melee && !thrown && !utility) {
    // Pistol support cups the firing hand; it never reaches for a barrel.
    support.copy(grip).add(reloadTarget.set(-.085, -.018, .025));
  } else if (!authoredSupport) support.copy(grip);
  if (lower > 0 && !melee && !thrown && !utility) {
    const authoredReload = animatedSocket(mount, sockets.reload, sockets.reloadJoint, reloadTarget);
    if (authoredReload) {
      // The hand reaches the loading contact before extraction begins and
      // stays with that part throughout its travel instead of chasing an
      // unrelated offset from the trigger grip.
      support.lerp(reloadTarget, lower);
    } else {
      const loading = Math.max(pose.support, pose.shell, pose.magazine);
      const hinged = pose.mechanism === 'break' || pose.mechanism === 'revolver';
      reloadTarget.copy(grip).add(reachDelta.set(
        hinged ? -.10 - pose.open * .06 : -.035 - pose.magazine * .075,
        hinged ? .025 : -.10 - pose.magazine * .18,
        pose.mechanism === 'launcher' ? .16 : pose.mechanism === 'pump' ? -.07 : .015));
      support.lerp(reloadTarget, lower * (.45 + loading * .55));
    }
  }
  if (model.userData.weaponPoseInterrupted) {
    // A dodge/stun owns the arms; the item stays in the existing firing hand.
    handInBody(rig.rightArm, rig.rightForearm, rig.rightHand, rightTarget);
    orientation.copy(rig.rightArm.quaternion).multiply(rig.rightForearm.quaternion).multiply(rig.rightHand.quaternion);
  } else {
    supportOffset.copy(support).sub(grip).applyQuaternion(orientation);
    handInBody(rig.leftArm, rig.leftForearm, rig.leftHand, baseHand);
    constrainGrip(rig, supportWeight);
    solveArm(rig.rightArm, rig.rightForearm, rig.rightHand, rightTarget, orientation, 1);
    if (supportWeight > 1e-6) {
      leftTarget.copy(rightTarget).add(supportOffset).lerp(baseHand, 1 - supportWeight);
      handRotation.copy(rig.leftArm.quaternion).multiply(rig.leftForearm.quaternion).multiply(rig.leftHand.quaternion)
        .slerp(orientation, supportWeight);
      solveArm(rig.leftArm, rig.leftForearm, rig.leftHand, leftTarget, handRotation, -1, supportWeight);
    }
  }
  translation.copy(grip).applyQuaternion(orientation).negate().add(rightTarget);
  rig.root.updateWorldMatrix(true, true);
  localMatrix.compose(translation, orientation, unitScale).premultiply(rig.root.matrixWorld);
  if (mount.parent) {
    mount.parent.updateWorldMatrix(true, false);
    parentInverse.copy(mount.parent.matrixWorld).invert(); localMatrix.premultiply(parentInverse);
  }
  localMatrix.decompose(mount.position, mount.quaternion, mount.scale);
  mount.updateMatrix();
  // Different nonuniformly scaled parents can introduce shear. Decomposing
  // that matrix alone moves the mesh away from the solved palms, so preserve
  // the exact affine transform in that case. Ordinary game mounts stay automatic.
  mount.matrixAutoUpdate = localMatrix.elements.every((value, index) => Math.abs(value - mount.matrix.elements[index]) < 1e-9);
  if (!mount.matrixAutoUpdate) mount.matrix.copy(localMatrix);
  mount.updateWorldMatrix(false, false);
  const muzzle = model.userData.weaponMuzzle as THREE.Vector3 | undefined;
  model.userData.weaponMuzzle = (muzzle ?? new THREE.Vector3()).copy(sockets.muzzle).applyMatrix4(mount.matrixWorld);
  model.userData.weaponPresentedId = pose.weapon;
}
