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
