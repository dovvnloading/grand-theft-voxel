import type { CityDistrictId } from './city-content';
import type { Collider, Vec2 } from './core/types';

/** BAYLINK is an elevated, city-wide railway. Its alignment is shared by the
 * timetable, articulated trains, station entrances, map and structural art.
 * Ground-level industrial sidings remain a separate right of way. */
export const TRANSIT_LINE_NAME = 'BAYLINK · VESPER CIRCLE';
export const TRANSIT_RAIL_HEIGHT = 8.6;
export const TRANSIT_PLATFORM_HEIGHT = TRANSIT_RAIL_HEIGHT + 1.35;
export const TRANSIT_CAR_LENGTH = 12;
export const TRANSIT_CAR_SPACING = 12.8;
export const TRANSIT_CAR_COUNT = 3;
export const TRANSIT_GAUGE = 2.6;
export const TRANSIT_COLOR = 0x397c7a;
export const TRANSIT_ACCESS = {
  pavement: 9.65, liftAlong: 6.9, stairStart: -29.9, stairLength: 17.4,
  pierOffsets: [-33, -2] as const,
} as const;

export interface TransitPose extends Vec2 {
  y: number;
  /** Simulation convention: zero faces north, positive angles turn east. */
  heading: number;
  /** Signed heading change per metre. Straight sections are exactly zero. */
  curvature: number;
}

type LineSegment = { kind: 'line'; start: Vec2; end: Vec2; length: number; distance: number };
type ArcSegment = { kind: 'arc'; center: Vec2; radius: number; angle: number; turn: 1 | -1; length: number; distance: number };
export type TransitSegment = LineSegment | ArcSegment;
const radius = 24, quarter = radius * Math.PI / 2;
let chainage = 0;
const line = (x: number, z: number, endX: number, endZ: number): LineSegment => {
  const segment: LineSegment = { kind: 'line', start: { x, z }, end: { x: endX, z: endZ },
    length: Math.hypot(endX - x, endZ - z), distance: chainage };
  chainage += segment.length; return segment;
};
const arc = (x: number, z: number, angle: number, turn: 1 | -1 = 1): ArcSegment => {
  const segment: ArcSegment = { kind: 'arc', center: { x, z }, radius, angle, turn, length: quarter, distance: chainage };
  chainage += segment.length; return segment;
};

/** Broad straight runs use the existing street corridors. Twenty-four metre
 * curves sit in the open junction corners; no occupied parcel is removed. */
export const TRANSIT_SEGMENTS: readonly TransitSegment[] = Object.freeze([
  // The harbor dogleg follows the streets around the original mission blocks,
  // preserving every old encounter footprint while retaining supported spans.
  line(456, -80, 344, -80), arc(344, -104, Math.PI / 2),
  line(320, -104, 320, -136), arc(296, -136, 0, -1),
  line(296, -160, -136, -160), arc(-136, -136, -Math.PI / 2, -1),
  line(-160, -136, -160, -104), arc(-184, -104, 0),
  line(-184, -80, -296, -80), arc(-296, -104, Math.PI / 2),
  line(-320, -104, -320, -616), arc(-296, -616, Math.PI),
  line(-296, -640, 456, -640), arc(456, -616, Math.PI * 1.5),
  line(480, -616, 480, -104), arc(456, -104, 0),
]);
export const TRANSIT_ROUTE_LENGTH = chainage;
export const wrapTransitDistance = (distance: number): number =>
  ((distance % TRANSIT_ROUTE_LENGTH) + TRANSIT_ROUTE_LENGTH) % TRANSIT_ROUTE_LENGTH;

/** Analytic arc-length sampling keeps car spacing and wheel speed constant on
 * curves. It also avoids the cusp a closed Catmull-Rom loop can introduce. */
export function sampleTransitPose(distance: number): TransitPose {
  const d = wrapTransitDistance(Number.isFinite(distance) ? distance : 0);
  const segment = TRANSIT_SEGMENTS.find(part => d < part.distance + part.length) ?? TRANSIT_SEGMENTS[0];
  const along = d - segment.distance;
  if (segment.kind === 'line') {
    const dx = (segment.end.x - segment.start.x) / segment.length;
    const dz = (segment.end.z - segment.start.z) / segment.length;
    return { x: segment.start.x + dx * along, z: segment.start.z + dz * along,
      y: TRANSIT_RAIL_HEIGHT, heading: Math.atan2(dx, -dz), curvature: 0 };
  }
  const angle = segment.angle + segment.turn * along / segment.radius;
  return { x: segment.center.x + Math.cos(angle) * segment.radius,
    z: segment.center.z + Math.sin(angle) * segment.radius,
    y: TRANSIT_RAIL_HEIGHT, heading: Math.atan2(-Math.sin(angle) * segment.turn, -Math.cos(angle) * segment.turn), curvature: segment.turn / segment.radius };
}

export function transitOffset(pose: Pick<TransitPose, 'x' | 'z' | 'heading'>, along: number, right: number): Vec2 {
  const sin = Math.sin(pose.heading), cos = Math.cos(pose.heading);
  return { x: pose.x + sin * along + cos * right, z: pose.z - cos * along + sin * right };
}

/** The closest chainage is useful for the atlas, railway awareness and camera
 * presentation. The small, fixed collection of analytic pieces is independent
 * of the number of sleepers, render segments or live trains. */
export function nearestTransitDistance(x: number, z: number): number {
  let bestGap = Infinity, best = 0;
  for (const segment of TRANSIT_SEGMENTS) {
    let along: number;
    if (segment.kind === 'line') {
      const dx = (segment.end.x - segment.start.x) / segment.length;
      const dz = (segment.end.z - segment.start.z) / segment.length;
      along = Math.max(0, Math.min(segment.length, (x - segment.start.x) * dx + (z - segment.start.z) * dz));
    } else {
      const raw = Math.atan2(z - segment.center.z, x - segment.center.x);
      const angle = raw + Math.round((segment.angle + segment.turn * Math.PI / 4 - raw) / (Math.PI * 2)) * Math.PI * 2;
      along = Math.max(0, Math.min(segment.length, (angle - segment.angle) * segment.turn * segment.radius));
    }
    const d = segment.distance + along, p = sampleTransitPose(d);
    const gap = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (gap < bestGap) { bestGap = gap; best = d; }
  }
  return wrapTransitDistance(best);
}
export function transitDistanceToTrack(x: number, z: number): number {
  const p = sampleTransitPose(nearestTransitDistance(x, z)); return Math.hypot(p.x - x, p.z - z);
}

export interface TransitStation {
  readonly id: string;
  readonly name: string;
  readonly districtId: CityDistrictId;
  /** Lead car's center when correctly berthed. Coaches extend behind it. */
  readonly distance: number;
  readonly heading: number;
  readonly platformSide: 1;
  readonly entrance: Readonly<Vec2>;
  readonly exit: Readonly<Vec2>;
  readonly color: number;
  readonly subtitle: string;
}
function station(id: string, name: string, districtId: CityDistrictId, x: number, z: number, color: number, subtitle: string): TransitStation {
  const distance = nearestTransitDistance(x, z), pose = sampleTransitPose(distance);
  // The signed street vestibule is beside the lift, outside its solid shaft.
  const entrance = Object.freeze(transitOffset(pose, 10.2, 9.65));
  const exit = Object.freeze(transitOffset(pose, 11.3, 9.65));
  return Object.freeze({ id, name, districtId, distance, heading: pose.heading, platformSide: 1, entrance, exit, color, subtitle });
}
export const TRANSIT_STATIONS: readonly TransitStation[] = Object.freeze([
  station('breakwater', 'Breakwater', 'breakwater', -218, -80, 0xc69a60, 'LONGSHORE HALL · FERRY QUARTER'),
  station('low-ward', 'Low Ward', 'low-ward', -320, -288, 0xb47c65, 'CLINIC · CANAL MARKET'),
  station('municipal', 'Municipal', 'municipal-core', -320, -528, 0x91b8ac, 'CIVIC HALL · DISPATCH ARCHIVE'),
  station('crown-hill', 'Crown Hill', 'crown-hill', -192, -640, 0xd8ca96, 'HIGHWATER · TITLE OFFICE'),
  station('blackglass', 'Blackglass', 'blackglass', 480, -512, 0xc28ba9, 'BLUE HOUR · PALACE'),
  station('switchyard', 'Switchyard', 'switchyard', 480, -272, 0xd5a461, 'FREIGHT EXCHANGE · QUINN'),
]);

/** Platform span in metres relative to the lead car stop. */
export const TRANSIT_PLATFORM = { start: -34, end: 14, inside: 1.9, outside: 5.65 } as const;
export function transitStationAt(distance: number, padding = 0): TransitStation | undefined {
  const d = wrapTransitDistance(distance);
  return TRANSIT_STATIONS.find(stop => {
    const delta = ((d - stop.distance + TRANSIT_ROUTE_LENGTH / 2) % TRANSIT_ROUTE_LENGTH + TRANSIT_ROUTE_LENGTH) % TRANSIT_ROUTE_LENGTH - TRANSIT_ROUTE_LENGTH / 2;
    return delta >= TRANSIT_PLATFORM.start - padding && delta <= TRANSIT_PLATFORM.end + padding;
  });
}

export interface TransitSupport extends Vec2 { distance: number; heading: number; sides: readonly number[] }
const collisionFree = (p: Vec2, width: number, depth: number, obstacles: readonly Collider[], gap = .35): boolean =>
  !obstacles.some(obstacle => !obstacle.id.startsWith('rail-transit-')
    && Math.abs(obstacle.x - p.x) < (obstacle.width + width) / 2 + gap
    && Math.abs(obstacle.z - p.z) < (obstacle.depth + depth) / 2 + gap);

/** Portal columns sit on the kerb-side strip, never in a driving lane. A
 * blocked sidewalk gets a single reinforced cantilever from its clear side. */
export function transitSupports(obstacles: readonly Collider[]): TransitSupport[] {
  const result: TransitSupport[] = [];
  for (const segment of TRANSIT_SEGMENTS) {
    if (segment.kind !== 'line') continue;
    // Vertical streets reserve their block midpoints for curb parking. Moving
    // the bent six metres along the street preserves both the bay and the
    // widest parked vehicle's placement envelope, including its open doors.
    const first = Math.abs(segment.end.z - segment.start.z) > .1 ? 22 : 16;
    for (let d = segment.distance + first; d < segment.distance + segment.length - 9; d += 20) {
      const p = sampleTransitPose(d);
      const crossCoordinate = Math.abs(Math.sin(p.heading)) > .5 ? p.x : p.z;
      const distanceToIntersection = Math.abs(((crossCoordinate % 80) + 120) % 80 - 40);
      if (distanceToIntersection < 12 || transitStationAt(d, 8)) continue;
      const sides = [-1, 1].filter(side => collisionFree(transitOffset(p, 0, side * 9.15), .9, .9, obstacles));
      if (sides.length) result.push({ x: p.x, z: p.z, heading: p.heading, distance: d, sides });
    }
  }
  return result;
}

/** Ground solids only: the track is genuinely overhead, so its length never
 * becomes an invisible wall through traffic. Heights also serve aircraft. */
export function transitColliders(obstacles: readonly Collider[]): Collider[] {
  const colliders: Collider[] = [];
  for (const [index, support] of transitSupports(obstacles).entries()) for (const side of support.sides) {
    const p = transitOffset(support, 0, side * 9.15);
    colliders.push({ id: `rail-transit-pier-${index}-${side}`, ...p, width: .88, depth: .88, height: 8.1 });
  }
  for (const stop of TRANSIT_STATIONS) {
    const p = sampleTransitPose(stop.distance), vertical = Math.abs(Math.cos(p.heading)) > .5;
    const lift = transitOffset(p, TRANSIT_ACCESS.liftAlong, TRANSIT_ACCESS.pavement);
    const stairs = transitOffset(p, TRANSIT_ACCESS.stairStart + TRANSIT_ACCESS.stairLength / 2, TRANSIT_ACCESS.pavement);
    colliders.push({ id: `rail-transit-lift-${stop.id}`, ...lift, width: vertical ? 2.35 : 2.65,
      depth: vertical ? 2.65 : 2.35, height: TRANSIT_PLATFORM_HEIGHT + 3 });
    colliders.push({ id: `rail-transit-stairs-${stop.id}`, ...stairs, width: vertical ? 2.1 : 17.4,
      depth: vertical ? 17.4 : 2.1, height: TRANSIT_PLATFORM_HEIGHT });
    for (const along of TRANSIT_ACCESS.pierOffsets) {
      const foot = transitOffset(p, along, 9.15);
      colliders.push({ id: `rail-transit-station-pier-${stop.id}-${along}`, ...foot, width: .85, depth: .85, height: TRANSIT_PLATFORM_HEIGHT });
    }
  }
  return colliders;
}
