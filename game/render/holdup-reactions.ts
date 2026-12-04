import * as THREE from 'three';

type ClerkRig = { root: THREE.Bone; leftArm: THREE.Bone; rightArm: THREE.Bone };

/** Apply after the ordinary idle pose so fear never accumulates across frames. */
export function poseHoldupClerk(model: THREE.Group, time: number, elapsed: number): void {
  const rig = model.userData.characterRig as ClerkRig | undefined;
  if (!rig) return;
  const raised = THREE.MathUtils.smoothstep(elapsed, 0, .38);
  const tremor = Math.sin(time * 5.3) * .018 * raised;
  // The hands clear the face and the counter; keep the feet planted at the
  // authored staff position so the visual and interaction target stay together.
  rig.leftArm.rotation.set(2.48 * raised + tremor, -.12 * raised, -.32 * raised);
  rig.rightArm.rotation.set(2.58 * raised - tremor, .12 * raised, .32 * raised);
  rig.root.rotation.x = .025 * raised;
  rig.root.rotation.z = Math.sin(time * 2.1) * .008 * raised;
}

/** An unarmed demand reads as a deliberate gesture without inventing a weapon. */
export function poseHoldupPlayer(model: THREE.Group, elapsed: number): void {
  const rig = model.userData.characterRig as ClerkRig | undefined;
  if (!rig) return;
  const gesture = THREE.MathUtils.smoothstep(elapsed, 0, .3);
  rig.rightArm.rotation.set(1.28 * gesture, -.12 * gesture, -.10 * gesture);
  rig.leftArm.rotation.set(.48 * gesture, .08 * gesture, .12 * gesture);
  rig.root.rotation.y = -.055 * gesture;
}

/** A slow, local indicator makes a reported robbery visible in the room itself. */
export function createHoldupAlarm(root: THREE.Group, x: number, y: number, z: number) {
  const material = new THREE.MeshStandardMaterial({ color: 0x5d3029, emissive: 0xd43a29,
    emissiveIntensity: .025, roughness: .28, metalness: .08 });
  const lens = new THREE.Mesh(new THREE.BoxGeometry(.21, .22, .075), material);
  lens.name = 'shop-alarm-lens'; lens.position.set(x, y, z); root.add(lens);
  return {
    update(time: number, reported: boolean, reducedFlashes = false): void {
      material.emissiveIntensity = reported ? reducedFlashes ? .85 : 1.1 + .65 * Math.sin(time * 4) : .025;
    },
  };
}
