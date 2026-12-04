import type { CityDistrictId } from './city-content';
import type { Collider } from './world';

type Point = Readonly<{ x: number; z: number }>;
export interface LotteryRetailer {
  readonly id: string;
  readonly name: string;
  readonly kind: 'gas' | 'convenience';
  readonly districtId: CityDistrictId;
  readonly address: string;
  readonly block: Point;
  readonly buildingId: string;
  readonly footprint: Readonly<Point & { width: number; depth: number; height: number }>;
  /** Room coordinates, shared by the actual terminal and purchase reach checks. */
  readonly terminal: Point;
  /** A marked, unobstructed delivery bay with room to turn toward the southern street. */
  readonly handover: Point;
  readonly heading: number;
  readonly color: number;
  readonly accent: number;
  readonly clerk: string;
  readonly tagline: string;
}

function retailer(id: string, name: string, kind: LotteryRetailer['kind'], districtId: CityDistrictId,
  address: string, x: number, z: number, color: number, accent: number, clerk: string, tagline: string): LotteryRetailer {
  return Object.freeze({ id, name, kind, districtId, address, color, accent, clerk, tagline,
    block: Object.freeze({ x, z }), buildingId: `city-lottery-${id}`,
    footprint: Object.freeze({ x, z: z - 16, width: 26, depth: 16, height: kind === 'gas' ? 5.8 : 7.2 }),
    terminal: Object.freeze({ x: 5.8, z: -2.1 }),
    handover: Object.freeze({ x: x + 21, z: z + 20 }), heading: Math.PI,
  });
}

/** Ordinary neighborhood retailers remain open while the Commission's terminals are suspended. */
export const LOTTERY_RETAILERS: readonly LotteryRetailer[] = Object.freeze([
  retailer('west-quay-fuel', 'West Quay Fuel', 'gas', 'breakwater', '42 West Quay', -360, -40,
    0x64877c, 0xd5b46b, 'Vince Calder', 'A full tank. A decent cup. A little possibility.'),
  retailer('harbor-light-service', 'Harbor Light Service', 'gas', 'breakwater', '18 Ferry Road', -280, 40,
    0x8e614c, 0xe7c48a, 'Rosa Bell', 'The last stop before the water.'),
  retailer('blackglass-motors', 'Blackglass Motors', 'gas', 'blackglass', '108 Marquee Street', 520, -440,
    0x605779, 0xc4a0c4, 'Eddie Marr', 'For the drive home after the last show.'),
  retailer('canal-corner', 'Canal Corner', 'convenience', 'low-ward', '63 Canal Row', -280, -360,
    0x8b6b4d, 0xd9b879, 'Amal Reed', 'Milk, papers, and everybody’s business.'),
  retailer('civic-late-shop', 'Civic Late Shop', 'convenience', 'municipal-core', '38 Record Street', 40, -440,
    0x607b76, 0xbfc7a0, 'Theo Pike', 'Here before the first bus. Here after the last.'),
  retailer('marquee-mini-mart', 'Marquee Mini Mart', 'convenience', 'blackglass', '52 Marquee Street', 360, -520,
    0x855b6d, 0xd8ac83, 'Lena Cruz', 'The show is over. The kettle is on.'),
]);

export function lotteryRetailer(id?: string | null): LotteryRetailer | undefined {
  return LOTTERY_RETAILERS.find(retailer => retailer.id === id);
}

/** Rendered fixtures and gameplay collision are described at the same authored coordinates. */
export function lotteryRetailerObstacles(shop: LotteryRetailer): Collider[] {
  const { x, z } = shop.block, f = shop.footprint;
  const fixture = (name: string, dx: number, dz: number, width: number, depth: number, height: number): Collider => ({
    id: `lottery-fixture-${shop.id}-${name}`, kind: 'street-detail', x: x + dx, z: z + dz,
    width, depth, height, color: shop.color,
  });
  const parts: Collider[] = [
    { id: shop.buildingId, kind: 'office', ...f, color: shop.color, accent: shop.accent, sign: shop.name.toUpperCase() },
    fixture('delivery-crates', -15.7, -17.8, 2.4, 2, 1.1),
    fixture('service-bin', -15.7, -13.7, 1.2, 1.2, 1.35),
    fixture('entrance-board', -5.1, -4.3, 1.1, .7, 1.7),
    fixture('price-sign', -22.7, 19.8, 1.25, .65, shop.kind === 'gas' ? 6.5 : 3.4),
  ];
  if (shop.kind === 'gas') {
    for (const side of [-1, 1]) {
      parts.push(fixture(`pump-${side}`, side * 9, 7, 2.1, 5.6, 2.3));
      for (const end of [-1, 1]) {
        parts.push(fixture(`canopy-${side}-${end}`, side * 16.2, 7 + end * 7.5, .5, .5, 5.1));
        parts.push(fixture(`pump-bollard-${side}-${end}`, side * 9, 7 + end * 3.6, .32, .32, .93));
      }
    }
    parts.push(fixture('wash-station', -18.2, -3.4, 2.4, 1.3, 1.3));
  } else {
    parts.push(fixture('newspaper-rack', -9.2, -5.9, 2.1, .8, 1.48));
    parts.push(fixture('flower-crates', 10.5, -5.9, 2.2, 1.1, 1.05));
    parts.push(fixture('waiting-bench', -15.3, 1.1, 3.3, 1, 1.05));
  }
  return parts;
}

/** The working forecourt, door threshold, prize-car bay and road approach stay free of procedural dressing. */
export function inLotteryRetailerClearance(x: number, z: number, width = 0, depth = 0): boolean {
  return LOTTERY_RETAILERS.some(shop =>
    Math.abs(x - shop.block.x) < 29.5 + width / 2
    && z + depth / 2 > shop.block.z - 7 && z - depth / 2 < shop.block.z + 35);
}
