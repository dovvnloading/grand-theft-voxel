import * as THREE from 'three';
import { clothingOutfit } from '../clothing-catalog';
import type { Protagonist } from '../rare-types';
import { createCharacterMesh } from './models';

/** One exact model for the street, apartment and fitting-room inspection. */
export function createOutfitCharacter(protagonist: Protagonist, outfitId = 'original'): THREE.Group {
  const outfit = clothingOutfit(outfitId);
  const retail = outfit?.id === 'original' ? undefined : outfit;
  // Protagonist identity is independent of costume; NPC callers retain their existing silhouettes.
  const model = protagonist === 'mara'
    ? createCharacterMesh(retail?.colors.top ?? 0x42494a, 'mara', undefined, 0xc59a7d, retail, 'mara')
    : createCharacterMesh(retail?.colors.top ?? 0x70887e, retail ? 'civilian' : 'worker', undefined, 0xc59a7d, retail, 'kian');
  model.name = `${protagonist}-${retail?.id ?? 'original'}`;
  model.userData.outfitId = retail?.id ?? 'original';
  // Baked character geometry owns its material; cloth should not inherit vehicle-like metalness.
  model.traverse(object => {
    if (object instanceof THREE.Mesh && object.name === 'voxel-body') {
      const material = object.material as THREE.MeshStandardMaterial;
      if (protagonist === 'mara' || retail) {
        material.roughness = retail && ['biker', 'club-skirt', 'satin-dress', 'slip-dress'].includes(retail.silhouette) ? .72 : .89;
        material.metalness = .015;
      }
    }
  });
  return model;
}

interface BodyFit {
  amount: number;
  mesh: THREE.SkinnedMesh;
  positions: Float32Array;
  shoulders: { x: number; joint: number }[];
  hips: { x: number; joint: number }[];
}
const bodyFits = new WeakMap<THREE.Group, BodyFit>();

/** Tailor the existing clothed rig, keeping height, face, feet and hitboxes intact.
 * Every update starts from the bind-pose geometry, so gaining and losing weight
 * is reversible and never accumulates scaling drift. NPC rigs are unaffected. */
export function applyBodyShape(model: THREE.Group, value: number): void {
  const amount = Math.round(THREE.MathUtils.clamp(Number.isFinite(value) ? value : 0, -1, 1) * 128) / 128;
  let fit = bodyFits.get(model);
  if (!fit) {
    if (!amount) return;
    const mesh = model.getObjectByName('voxel-body');
    if (!(mesh instanceof THREE.SkinnedMesh)) return;
    const bones = mesh.skeleton.bones;
    fit = { amount: NaN, mesh, positions: new Float32Array(mesh.geometry.getAttribute('position').array),
      shoulders: bones.flatMap((bone, joint) => {
        let shoulder: THREE.Object3D | null = bone;
        while (shoulder && shoulder.name !== 'left-arm' && shoulder.name !== 'right-arm') shoulder = shoulder.parent;
        // Forearms and hands inherit shoulder tailoring coordinates rather
        // than being mistaken for torso vertices when body shape changes.
        return shoulder ? [{ x: shoulder.position.x, joint }] : [];
      }),
      hips: bones.filter(bone => bone.name === 'left-leg' || bone.name === 'right-leg')
        .map(bone => ({ x: bone.position.x, joint: bones.indexOf(bone) })) };
    bodyFits.set(model, fit);
  }
  if (fit.amount === amount) return;
  fit.amount = amount;
  const gain = Math.max(0, amount), lean = Math.min(0, amount);
  const geometry = fit.mesh.geometry, position = geometry.getAttribute('position'), joints = geometry.getAttribute('skinIndex');
  for (let index = 0; index < position.count; index++) {
    const offset = index * 3, x = fit.positions[offset], y = fit.positions[offset + 1], z = fit.positions[offset + 2];
    const joint = joints.getX(index), shoulder = fit.shoulders.find(part => part.joint === joint);
    const hip = fit.hips.find(part => part.joint === joint);
    if (shoulder) {
      // Keep the rig's pivots and hands at the authored weapon/handlebar anchors.
      // Only the upper sleeve moves outward with the wider jacket.
      const sleeve = THREE.MathUtils.smoothstep(y, .83, 1.12);
      position.setXYZ(index, shoulder.x + (x - shoulder.x) * (1 + sleeve * (gain * .20 + lean * .07))
        + shoulder.x * sleeve * (gain * .25 + lean * .055), y,
        z * (1 + sleeve * (gain * .19 + lean * .06)));
    } else if (hip) {
      const thigh = THREE.MathUtils.smoothstep(y, .26, .72);
      position.setXYZ(index, hip.x + (x - hip.x) * (1 + thigh * (gain * .22 + lean * .07)), y,
        z * (1 + thigh * (gain * .20 + lean * .06)));
    } else {
      // Facial boxes share the root joint. Finish below the neck so their
      // lower corners cannot shift away from the separately baked features.
      const torso = THREE.MathUtils.smoothstep(y, .48, .81) * (1 - THREE.MathUtils.smoothstep(y, 1.27, 1.40));
      const waist = Math.max(0, 1 - Math.abs(y - 1.02) / .6);
      const width = torso * (gain * (.24 + .34 * waist) + lean * .12);
      const depth = torso * (gain * (.21 + .43 * waist) + lean * .10);
      position.setXYZ(index, x * (1 + width), y, z * (1 + depth) - gain * torso * waist * .035);
    }
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals(); geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  if (geometry.boundingSphere) {
    fit.mesh.boundingSphere = geometry.boundingSphere.clone();
    fit.mesh.boundingSphere.radius += .9;
  }
}
