import type { Collider, Vec2 } from './core/types';

/** Palace Strand's physical plan is shared by its timber, railings and footing. */
export interface BoardwalkDeck extends Vec2 { id: string; width: number; depth: number }
const deck = (id: string, minX: number, minZ: number, maxX: number, maxZ: number): Readonly<BoardwalkDeck> =>
  Object.freeze({ id: `boardwalk-${id}`, x: (minX + maxX) / 2, z: (minZ + maxZ) / 2,
    width: maxX - minX, depth: maxZ - minZ });

export const BOARDWALK_DECK_HEIGHT = .035;
export const BOARDWALK_DECKS: readonly Readonly<BoardwalkDeck>[] = Object.freeze([
  deck('promenade', 1797, 600, 1825, 940),
  deck('pier-stem', 1815, 746, 1890, 778),
  deck('pleasure-pier', 1842, 730, 1890, 794),
]);

/** Non-overlapping panels keep the same outline without doubling the planks. */
export const BOARDWALK_DECK_PANELS: readonly Readonly<BoardwalkDeck>[] = Object.freeze([
  BOARDWALK_DECKS[0],
  deck('pier-neck', 1825, 746, 1842, 778),
  BOARDWALK_DECKS[2],
]);

export const BOARDWALK_SHOPS = Object.freeze([626, 653, 680, 811, 839, 867].map((z, index) =>
  Object.freeze({ id: `boardwalk-shop-${index}`, x: 1819, z, width: 10, depth: 12, height: 4.4 })));
export const BOARDWALK_WHEEL = Object.freeze({ x: 1866, z: 746, radius: 14, hubY: 17 });
export const BOARDWALK_CAROUSEL = Object.freeze({ x: 1866, z: 782, radius: 7 });
export const BOARDWALK_PAVILION = Object.freeze({ x: 1816, z: 908, width: 16, depth: 18 });

export const BOARDWALK_LAMPS = Object.freeze([
  ...Array.from({ length: 14 }, (_, index) => 612 + index * 24).flatMap(z =>
    [1798.3, 1824.8].map(x => Object.freeze({ x, z }))),
  ...[1844, 1888].flatMap(x => [732, 792].map(z => Object.freeze({ x, z }))),
  Object.freeze({ x: 1888, z: 762 }),
]);
const bench = (id: string, x: number, z: number, yaw = 0) =>
  Object.freeze({ id: `boardwalk-bench-${id}`, x, z, width: 3.6, depth: 1.1, yaw });
export const BOARDWALK_BENCHES = Object.freeze([
  ...[640, 697, 725, 797, 825, 853, 883, 928].map((z, index) => bench(`promenade-${index}`, 1819, z)),
  bench('pier-west', 1846, 738),
  bench('pier-east', 1886, 766, Math.PI / 2),
]);

const solid = (id: string, x: number, z: number, width: number, depth: number, height: number): Readonly<Collider> =>
  Object.freeze({ id: `boardwalk-${id}`, x, z, width, depth, height });
const rail = (id: string, x1: number, z1: number, x2: number, z2: number): Readonly<Collider> =>
  solid(`rail-${id}`, (x1 + x2) / 2, (z1 + z2) / 2,
    Math.max(.18, Math.abs(x2 - x1)), Math.max(.18, Math.abs(z2 - z1)), 1.1);

/** Only the seaward perimeter is fenced; the promenade's landward side stays open. */
export const BOARDWALK_RAILS: readonly Readonly<Collider>[] = Object.freeze([
  rail('promenade-north-west', 1797.2, 600.2, 1800, 600.2),
  rail('promenade-north-east', 1812, 600.2, 1824.8, 600.2),
  rail('promenade-south-west', 1797.2, 939.8, 1800, 939.8),
  rail('promenade-south-east', 1812, 939.8, 1824.8, 939.8),
  rail('promenade-east-north', 1824.8, 600.2, 1824.8, 746.2),
  rail('promenade-east-south', 1824.8, 777.8, 1824.8, 939.8),
  rail('neck-north', 1824.8, 746.2, 1842.2, 746.2),
  rail('neck-south', 1824.8, 777.8, 1842.2, 777.8),
  rail('head-west-north', 1842.2, 730.2, 1842.2, 746.2),
  rail('head-west-south', 1842.2, 777.8, 1842.2, 793.8),
  rail('head-north', 1842.2, 730.2, 1889.8, 730.2),
  rail('head-south', 1842.2, 793.8, 1889.8, 793.8),
  rail('head-east', 1889.8, 730.2, 1889.8, 793.8),
]);

export const BOARDWALK_COLLIDERS: readonly Readonly<Collider>[] = Object.freeze([
  ...BOARDWALK_RAILS,
  ...BOARDWALK_SHOPS,
  ...BOARDWALK_LAMPS.filter(lamp => lamp.x !== 1824.8 || lamp.z > 746 && lamp.z < 778).map((lamp, index) =>
    solid(`lamp-${index}`, lamp.x, lamp.z, .28, .28, 4.8)),
  ...BOARDWALK_BENCHES.map(seat => Object.freeze({ id: seat.id, x: seat.x, z: seat.z,
    width: seat.yaw === 0 ? seat.width : seat.depth,
    depth: seat.yaw === 0 ? seat.depth : seat.width, height: .85 })),
  ...[1798.4, 1812.8].map((x, index) => solid(`gateway-main-${index}`, x, 706, .55, .55, 5.4)),
  ...[750, 774].map((z, index) => solid(`gateway-pier-${index}`, 1828, z, .55, .55, 5.4)),
  solid('wheel-enclosure', BOARDWALK_WHEEL.x, BOARDWALK_WHEEL.z, 32, 12, 1.35),
  solid('wheel-assembly', BOARDWALK_WHEEL.x, BOARDWALK_WHEEL.z, 30.8, 5.4, 31.3),
  solid('carousel', BOARDWALK_CAROUSEL.x, BOARDWALK_CAROUSEL.z, 14, 14, 5.8),
  ...[-1, 1].flatMap(x => [-1, 1].map(z => solid(`pavilion-post-${x}-${z}`,
    BOARDWALK_PAVILION.x + x * (BOARDWALK_PAVILION.width / 2 - .4),
    BOARDWALK_PAVILION.z + z * (BOARDWALK_PAVILION.depth / 2 - .4), .74, .74, 4.4))),
  solid('pavilion-equipment', 1822.45, 908, 2.9, 9.8, 2.7),
]);

export function onBoardwalk(point: Vec2): boolean {
  return BOARDWALK_DECKS.some(area => Math.abs(point.x - area.x) <= area.width / 2
    && Math.abs(point.z - area.z) <= area.depth / 2);
}

interface Bounds { minX: number; minZ: number; maxX: number; maxZ: number }
const bounds = (body: Pick<Collider, 'x' | 'z' | 'width' | 'depth'>): Bounds =>
  ({ minX: body.x - body.width / 2, minZ: body.z - body.depth / 2,
    maxX: body.x + body.width / 2, maxZ: body.z + body.depth / 2 });

/** Subtract only the actual decks; adjacent tide keeps its original physical bank. */
export function splitBoardwalkWater<T extends Collider>(body: T): T[] {
  let pieces = [bounds(body)], cut = false;
  for (const area of BOARDWALK_DECKS) {
    const deckBounds = bounds(area);
    pieces = pieces.flatMap(piece => {
      const minX = Math.max(piece.minX, deckBounds.minX), maxX = Math.min(piece.maxX, deckBounds.maxX);
      const minZ = Math.max(piece.minZ, deckBounds.minZ), maxZ = Math.min(piece.maxZ, deckBounds.maxZ);
      if (maxX <= minX || maxZ <= minZ) return [piece];
      cut = true;
      return [
        { ...piece, maxX: minX },
        { ...piece, minX: maxX },
        { minX, maxX, minZ: piece.minZ, maxZ: minZ },
        { minX, maxX, minZ: maxZ, maxZ: piece.maxZ },
      ].filter(part => part.maxX - part.minX > .0001 && part.maxZ - part.minZ > .0001);
    });
  }
  if (!cut) return [body];
  return pieces.map((piece, index) => ({ ...body, id: `${body.id}-boardwalk-${index}`,
    x: (piece.minX + piece.maxX) / 2, z: (piece.minZ + piece.maxZ) / 2,
    width: piece.maxX - piece.minX, depth: piece.maxZ - piece.minZ }));
}
