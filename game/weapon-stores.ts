import type { CityDistrictId } from './city-content';
import type { Collider } from './world';

type Point = Readonly<{ x: number; z: number }>;
export interface WeaponStore {
  readonly id: string;
  readonly name: string;
  readonly district: string;
  readonly address: string;
  /** Clear ground immediately outside the open showroom, shared by interaction and routing. */
  readonly position: Point;
  /** Customer side of the glass counter, reachable through the open front. */
  readonly counter: Point;
  readonly footprint: Readonly<Point & { width: number; depth: number }>;
  readonly clerk: string;
  readonly tagline: string;
  readonly county: boolean;
  readonly color: number;
  readonly style: 'dock' | 'urban' | 'rural';
  readonly block?: Point;
  readonly districtId?: CityDistrictId;
  /** The public road end of the paved approach. County branches use the authored lane network. */
  readonly approach: Point;
  /** Road-to-door waypoints shared by paving, planting clearance and map guidance. */
  readonly approachPath: readonly Point[];
}

const city = (id: string, name: string, district: string, districtId: CityDistrictId, address: string,
  x: number, z: number, clerk: string, tagline: string, color: number, style: WeaponStore['style'] = 'urban'): WeaponStore => ({
  id, name, district, districtId, address, block: { x, z }, footprint: { x, z: z - 12, width: 24, depth: 18 },
  position: { x, z: z + 1 }, counter: { x, z: z - 13.5 }, approach: { x, z: z + 31.8 }, clerk, tagline, county: false, color, style,
  approachPath: [{ x, z: z + 31.8 }, { x, z: z + 1 }],
});
const rural = (id: string, name: string, district: string, address: string, x: number, z: number,
  approach: Point, clerk: string, tagline: string, turn?: Point): WeaponStore => ({
  id, name, district, address, footprint: { x, z, width: 24, depth: 18 },
  position: { x, z: z + 13 }, counter: { x, z: z - 1.5 }, approach, clerk, tagline, county: true, color: 0xa7854c, style: 'rural',
  approachPath: [approach, ...(turn ? [turn] : []), { x, z: z + 13 }],
});

/** One branch in every city district, with three independent stops beyond the county bridge. */
export const WEAPON_STORES: readonly WeaponStore[] = Object.freeze([
  city('breakwater', 'Dockside Supply', 'Breakwater', 'breakwater', '28 West Quay', -280, -40,
    'Sal Mercer', 'Built for the late shift.', 0xb97547, 'dock'),
  city('low-ward', 'Canal Row', 'Low Ward', 'low-ward', '112 Canal Row', -120, -280,
    'Nina Cross', 'A neighborhood institution since 1974.', 0xaa6146),
  city('switchyard', 'Railspur Depot', 'Switchyard', 'switchyard', '74 Railspur Avenue', 280, -200,
    'Gus Bell', 'Working stock. Straight answers.', 0xbc8c45, 'dock'),
  city('municipal', 'Civic Exchange', 'Municipal Core', 'municipal-core', '16 Record Street', -120, -440,
    'Ira Cole', 'Old-fashioned service. Citywide supply.', 0x73958c),
  city('crown-hill', 'Highwater House', 'Crown Hill', 'crown-hill', '64 Highwater Terrace', -280, -680,
    'Vera Holt', 'Good equipment has a long memory.', 0xc2ab75),
  city('blackglass', 'Night Market', 'Blackglass', 'blackglass', '92 Marquee Street', 440, -600,
    'Leon Price', 'The lights stay on after the last show.', 0xa57682),
  rural('county-eight', 'County Eight', 'Bellwether · County 8', 'County 8, east of Heron Acres', 1010, -325,
    { x: 1010, z: -292 }, 'Ruth Vale', 'Your first stop over the bridge.'),
  rural('mill-row', 'Mill Road Trading', 'Bellwether · Mill Row', 'Mill Road, west of North Drain', 1220, -516,
    { x: 1220, z: -486 }, 'Eli Marsh', 'Field gear, kept close to the fields.'),
  rural('pinebreak', 'Pinebreak Outfitters', 'Bellwether · Pinebreak Wood', 'Foresters Lane, Pinebreak Wood', 1608, -639,
    { x: 1560, z: -625 }, 'June Pike', 'The last counter before the tree line.', { x: 1608, z: -621 }),
].map(store => Object.freeze({ ...store, position: Object.freeze(store.position), counter: Object.freeze(store.counter), footprint: Object.freeze(store.footprint),
  approach: Object.freeze(store.approach), approachPath: Object.freeze(store.approachPath.map(point => Object.freeze(point))),
  ...(store.block ? { block: Object.freeze(store.block) } : {}) })));

export const weaponStore = (id?: string | null): WeaponStore | undefined => WEAPON_STORES.find(store => store.id === id);

/** Shared collision for the authored open showroom. No solid box seals its door or customer aisle. */
export function weaponStoreObstacles(store: WeaponStore): Collider[] {
  const { x, z, width, depth } = store.footprint, half = width / 2, rear = -depth / 2, front = depth / 2;
  const part = (name: string, dx: number, dz: number, w: number, d: number, height: number, kind: Collider['kind'] = 'wall'): Collider =>
    ({ id: `weapon-store-${store.id}-${name}`, kind, x: x + dx, z: z + dz, width: w, depth: d, height, color: store.color });
  return [
    part('rear-wall', 0, rear, width, .55, 5.1),
    part('west-wall', -half + .22, 0, .45, depth, 4.9),
    part('east-wall', half - .22, 0, .45, depth, 4.9),
    part('west-window', -8, front - .2, 7.5, .4, 3.7),
    part('east-window', 8, front - .2, 7.5, .4, 3.7),
    part('counter', -.4, -3.5, 13.6, 1.8, 1.32, 'cover'),
    part('west-rack', -10.5, -.55, 1.15, 13.4, 2.9, 'cover'),
    part('east-rack', 10.5, -.55, 1.15, 13.4, 2.9, 'cover'),
    part('vest-display', -7.9, 3.65, 1.05, .7, 2.6, 'cover'),
    part('equipment-safe', 8.45, -7.8, 2.6, 1.7, 2.6, 'cover'),
    part('sign-post', 13.8, 11.3, .45, .45, 6.4),
    part('bollard-west', -4.4, front + 3, .35, .35, .95, 'cover'),
    part('bollard-east', 4.4, front + 3, .35, .35, .95, 'cover'),
  ];
}

/** Grass/hedges give way to the branch and its real connection to the lane. */
export function weaponStoreLotAt(point: Point, margin = 0): boolean {
  return WEAPON_STORES.some(store => {
    const f = store.footprint;
    if (Math.abs(point.x - f.x) < f.width / 2 + 3 + margin && point.z > f.z - f.depth / 2 - 2 - margin
      && point.z < f.z + f.depth / 2 + 13 + margin) return true;
    for (let index = 1; index < store.approachPath.length; index++) {
      const a = store.approachPath[index - 1], b = store.approachPath[index], dx = b.x - a.x, dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.z - a.z) * dz) / Math.max(1, dx * dx + dz * dz)));
      if (Math.hypot(point.x - a.x - dx * t, point.z - a.z - dz * t) < 5 + margin) return true;
    }
    return false;
  });
}
