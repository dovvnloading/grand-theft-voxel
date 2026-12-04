import type { CityDistrictId } from './city-content';
import type { Collider } from './world';

type Point = Readonly<{ x: number; z: number }>;
export type ClothingStoreId = 'second-shift' | 'static' | 'vale-row';
export interface ClothingStore {
  readonly id: ClothingStoreId;
  readonly name: string;
  readonly district: string;
  readonly districtId: CityDistrictId;
  readonly address: string;
  readonly position: Point;
  readonly counter: Point;
  readonly fittingRoom: Point;
  readonly footprint: Readonly<Point & { width: number; depth: number }>;
  readonly block: Point;
  readonly approach: Point;
  readonly approachPath: readonly Point[];
  readonly clerk: string;
  readonly tagline: string;
  readonly description: string;
  readonly color: number;
  readonly style: 'workwear' | 'streetwear' | 'tailoring';
}

function store(id: ClothingStoreId, name: string, district: string, districtId: CityDistrictId, address: string,
  x: number, z: number, clerk: string, tagline: string, description: string, color: number,
  style: ClothingStore['style']): ClothingStore {
  const position = Object.freeze({ x, z: z + 1 }), approach = Object.freeze({ x, z: z + 31.8 });
  return Object.freeze({ id, name, district, districtId, address, clerk, tagline, description, color, style,
    block: Object.freeze({ x, z }), footprint: Object.freeze({ x, z: z - 12, width: 24, depth: 18 }),
    position, counter: Object.freeze({ x: x + 5.7, z: z - 14.8 }),
    fittingRoom: Object.freeze({ x: x - 7.4, z: z - 17.8 }), approach,
    approachPath: Object.freeze([approach, position]),
  });
}

/** Three independent addresses, each rooted in the neighborhood it dresses. */
export const CLOTHING_STORES: readonly ClothingStore[] = Object.freeze([
  store('second-shift', 'Second Shift', 'Low Ward', 'low-ward', '88 Canal Row', -40, -280,
    'Alma Reed', 'Good clothes. Another working day.',
    'Pinafores, checked overshirts, repaired denim and hard-wearing layers. Alma keeps useful clothes in circulation, with a women’s and men’s rail and repairs at the back.',
    0xd0a067, 'workwear'),
  store('static', 'STATIC', 'Blackglass', 'blackglass', '36 Marquee Street', 360, -680,
    'Jules Vale', 'For the hour after.',
    'Cropped tracks, rugby shirts, leather and after-dark silhouettes. Women’s and men’s edits sit beside the listening corner, picked for the streets behind the theaters.',
    0xb38ec8, 'streetwear'),
  store('vale-row', 'Vale & Row', 'Crown Hill', 'crown-hill', '23 Highwater Terrace', -120, -600,
    'Edith Row', 'A quieter kind of statement.',
    'Wrap dresses, fine-gauge polos and considered tailoring for women and men. Cloth books, quiet fittings and a long memory for the people who wear them.',
    0xc9b57c, 'tailoring'),
]);

export const clothingStore = (id?: string | null): ClothingStore | undefined => CLOTHING_STORES.find(item => item.id === id);

/** Physical pieces match the open shop shells and fixtures; the door is never a solid footprint. */
export function clothingStoreObstacles(shop: ClothingStore): Collider[] {
  const f = shop.footprint;
  const part = (name: string, dx: number, dz: number, width: number, depth: number, height: number,
    kind: Collider['kind'] = 'wall'): Collider => ({ id: `clothing-store-${shop.id}-${name}`, kind,
    x: f.x + dx, z: f.z + dz, width, depth, height, color: shop.color });
  return [
    part('rear-wall', 0, -9, 24, .5, 5.2),
    part('west-wall', -11.78, 0, .45, 18, 4.9),
    part('east-wall', 11.78, 0, .45, 18, 4.9),
    part('west-display-window', -7.8, 8.8, 8.1, .35, 3.7),
    part('east-display-window', 7.8, 8.8, 8.1, .35, 3.7),
    part('counter', 5.7, -4.8, 7, 1.5, 1.17, 'cover'),
    part('west-rail', -9.7, .15, 1.5, 8.8, 2.15, 'cover'),
    part('east-stock', 10.3, -.6, 1.8, 7.6, 2.6, 'cover'),
    part('display-table', -.4, .2, 4.3, 2.6, .95, 'cover'),
    part('west-window-plinth', -7.2, 6.9, 5.4, 2.1, .32, 'cover'),
    part('east-window-plinth', 7.2, 6.9, 5.4, 2.1, .32, 'cover'),
    part('fitting-divider', -4.35, -6.45, .24, 4.7, 2.7),
    part('fitting-bench', -7.5, -7.5, 3.3, .9, .55, 'cover'),
    part('work-table', -1.6, -7.55, 3.8, 1.9, 1.8, 'cover'),
    part('entrance-board', -5.2, 12.5, .9, .6, 1.5, 'cover'),
    part('planter-west', -12.9, 10.7, 1.8, 1.8, .85, 'cover'),
    part('planter-east', 12.9, 10.7, 1.8, 1.8, .85, 'cover'),
    ...(shop.style === 'tailoring' ? [
      part('west-pilaster', -11.78, 9.02, .95, 1.03, 5.2),
      part('east-pilaster', 11.78, 9.02, .95, 1.03, 5.2),
    ] : []),
  ];
}
