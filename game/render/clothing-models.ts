import * as THREE from 'three';
import { clothingOutfit } from '../clothing-catalog';
import type { Protagonist } from '../rare-types';
import { createCharacterMesh } from './models';

/** One exact model for the street, apartment and fitting-room inspection. */
export function createOutfitCharacter(protagonist: Protagonist, outfitId = 'original'): THREE.Group {
  const outfit = clothingOutfit(outfitId);
  if (!outfit || outfit.id === 'original') return protagonist === 'mara' ? createCharacterMesh() : createCharacterMesh(0x70887e, 'worker');
  // Mara keeps her hair and satchel; Kian keeps his short-haired silhouette.
  const model = createCharacterMesh(outfit.colors.top, protagonist === 'mara' ? 'mara' : 'civilian', undefined, 0xc59a7d, outfit);
  model.name = `${protagonist}-${outfit.id}`;
  model.userData.outfitId = outfit.id;
  // Baked character geometry owns its material; cloth should not inherit vehicle-like metalness.
  model.traverse(object => {
    if (object instanceof THREE.Mesh && object.name === 'voxel-body') {
      const material = object.material as THREE.MeshStandardMaterial;
      material.roughness = outfit.silhouette === 'biker' ? .72 : .89;
      material.metalness = .015;
    }
  });
  return model;
}
