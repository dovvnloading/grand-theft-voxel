import type { ClothingStoreId } from './clothing-stores';
import type { ClothingSilhouette } from './clothing-catalog';
import { interfaceArt, sign, type Sign } from './ui-art';

export const clothingSign = sign('hanger', 'clothing-symbol');

export const clothierEmblems: Record<ClothingStoreId, Sign> = {
  'second-shift': 'stitch',
  static: 'static-record',
  'vale-row': 'shears',
};

export const clothierMark = (id: ClothingStoreId) => sign(clothierEmblems[id], 'clothier-mark');

export const garmentArt = (cut: Exclude<ClothingSilhouette, 'original'>) => interfaceArt(`display/catalog/garments/${cut}.webp`);
