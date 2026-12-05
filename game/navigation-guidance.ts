import type { Vec2 } from './core/types';

export type NavigationMode = 'road' | 'walk' | 'water' | 'air';
export type NavigationCue = 'left' | 'right' | 'straight' | 'uturn' | 'arrive' | 'offroute' | 'unavailable';

export interface NavigationGuidance {
  cue: NavigationCue;
  /** A short instruction; distances are separate so the UI can format them. */
  instruction: string;
  distanceToTurn: number | null;
  remainingDistance: number | null;
  arrived: boolean;
  offRoute: boolean;
  routeAvailable: boolean;
  /** Distance to the closest point on the supplied route. */
  deviation: number | null;
  maneuverPoint: Vec2 | null;
  segmentIndex: number | null;
}

export interface NavigationGuidanceOptions {
  /** Game convention: zero is north; positive headings turn towards east. */
  heading?: number;
  /** Used to distinguish an unavailable route from no selected destination. */
  destination?: Vec2;
}

interface GuidanceProfile {
  arrival: number;
  offRoute: number;
  tangent: number;
  turnAngle: number;
  nearDestination: number;
}
const PROFILES: Readonly<Record<NavigationMode, GuidanceProfile>> = {
  road: { arrival: 7, offRoute: 18, tangent: 9, turnAngle: 34, nearDestination: 55 },
  walk: { arrival: 2.8, offRoute: 9, tangent: 3.5, turnAngle: 38, nearDestination: 18 },
  water: { arrival: 9, offRoute: 28, tangent: 14, turnAngle: 28, nearDestination: 80 },
  air: { arrival: 15, offRoute: Infinity, tangent: 20, turnAngle: 180, nearDestination: 120 },
};
const MAX_POINTS = 4096;
const MAX_COORDINATE = 1_000_000;
const MIN_SEGMENT = .02;
const RADIANS = Math.PI / 180;
const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
const copy = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
const finitePoint = (p: Vec2 | undefined): p is Vec2 => !!p && Number.isFinite(p.x) && Number.isFinite(p.z)
  && Math.abs(p.x) <= MAX_COORDINATE && Math.abs(p.z) <= MAX_COORDINATE;

/** Guidance arrival is horizontal proximity, never a service or mission trigger. */
export function navigationArrivalRadius(mode: NavigationMode): number { return PROFILES[mode].arrival; }

interface RouteGeometry {
  points: Vec2[];
  distances: number[];
  originalSegments: number[];
  length: number;
}
function routeGeometry(route: readonly Vec2[]): RouteGeometry | null {
  if (!route.length || route.length > MAX_POINTS) return null;
  const points: Vec2[] = [], distances: number[] = [], originalSegments: number[] = [];
  let length = 0;
  for (let i = 0; i < route.length; i++) {
    const point = route[i];
    // Refuse the whole route rather than joining across a corrupt leg.
    if (!finitePoint(point)) return null;
    const previous = points.at(-1);
    if (previous) {
      const segmentLength = gap(previous, point);
      if (segmentLength < MIN_SEGMENT) continue;
      length += segmentLength; originalSegments.push(i - 1);
    }
    points.push(copy(point)); distances.push(length);
  }
  return { points, distances, originalSegments, length };
}
interface Projection { point: Vec2; distance: number; along: number; segment: number }
function project(position: Vec2, route: RouteGeometry): Projection {
  let best: Projection = { point: copy(route.points[0]), distance: gap(position, route.points[0]), along: 0, segment: 0 };
  for (let i = 0; i < route.points.length - 1; i++) {
    const a = route.points[i], b = route.points[i + 1], dx = b.x - a.x, dz = b.z - a.z;
    const length = route.distances[i + 1] - route.distances[i];
    const amount = Math.max(0, Math.min(1, ((position.x - a.x) * dx + (position.z - a.z) * dz) / (length * length)));
    const point = { x: a.x + dx * amount, z: a.z + dz * amount }, distance = gap(position, point);
    // Equal-distance crossings keep the earlier leg of an out-and-back route.
    if (distance < best.distance - .001) best = { point, distance, along: route.distances[i] + length * amount, segment: i };
  }
  return best;
}
/** Arc-length tangents suppress false turns from tiny driveway steps. */
function sample(route: RouteGeometry, distance: number): Vec2 {
  if (distance <= 0) return route.points[0];
  if (distance >= route.length) return route.points[route.points.length - 1];
  let low = 0, high = route.distances.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >>> 1;
    if (route.distances[middle] <= distance) low = middle; else high = middle;
  }
  const a = route.points[low], b = route.points[high];
  const amount = (distance - route.distances[low]) / (route.distances[high] - route.distances[low]);
  return { x: a.x + (b.x - a.x) * amount, z: a.z + (b.z - a.z) * amount };
}
/** A positive cross product in the game's x/z plane is a right turn. */
function turnAngle(a: Vec2, corner: Vec2, b: Vec2): number {
  const ax = corner.x - a.x, az = corner.z - a.z, bx = b.x - corner.x, bz = b.z - corner.z;
  if (Math.hypot(ax, az) < .1 || Math.hypot(bx, bz) < .1) return 0;
  return Math.atan2(ax * bz - az * bx, ax * bx + az * bz);
}
function headingAngle(heading: number, from: Vec2, to: Vec2): number {
  const ax = Math.sin(heading), az = -Math.cos(heading), bx = to.x - from.x, bz = to.z - from.z;
  return Math.atan2(ax * bz - az * bx, ax * bx + az * bz);
}
function unavailable(selected: boolean): NavigationGuidance {
  return { cue: 'unavailable', instruction: selected ? 'No route to this point' : 'Choose a destination',
    distanceToTurn: null, remainingDistance: null, arrived: false, offRoute: false,
    routeAvailable: false, deviation: null, maneuverPoint: null, segmentIndex: null };
}

/**
 * Describe an already computed route without changing it or game state.
 * Its endpoint is the arrival point, such as an entrance or landing. No
 * straight-line fallback is invented for a failed route. Invalid paths fail
 * as a whole; coincident vertices are harmless. Air arrival means overhead.
 */
export function getNavigationGuidance(position: Vec2, route: readonly Vec2[], mode: NavigationMode,
  options: NavigationGuidanceOptions = {}): NavigationGuidance {
  const selected = options.destination !== undefined || route.length > 0;
  if (!finitePoint(position) || options.destination !== undefined && !finitePoint(options.destination)) return unavailable(selected);
  const geometry = routeGeometry(route);
  if (!geometry) return unavailable(selected);
  const profile = PROFILES[mode], destination = geometry.points[geometry.points.length - 1];
  const directDistance = gap(position, destination), projection = project(position, geometry);
  const ahead = Math.max(0, geometry.length - projection.along);
  // A nearby endpoint across a long detour is not arrival.
  const arrived = directDistance <= profile.arrival && ahead <= profile.arrival * 1.75
    && projection.distance <= profile.arrival;
  if (geometry.points.length < 2 && !arrived) return unavailable(selected);
  const remaining = mode === 'air' ? directDistance : projection.distance + ahead;
  const result: NavigationGuidance = {
    cue: arrived ? 'arrive' : 'straight',
    instruction: arrived ? mode === 'air' ? 'Over the destination' : 'You have arrived'
      : mode === 'air' ? 'Fly toward the destination' : remaining <= profile.nearDestination ? 'Destination ahead'
        : mode === 'walk' ? 'Continue on foot' : mode === 'water' ? 'Follow the marked channel' : 'Continue on this road',
    distanceToTurn: arrived ? 0 : remaining, remainingDistance: remaining, arrived,
    offRoute: false, routeAvailable: true, deviation: projection.distance,
    maneuverPoint: copy(destination), segmentIndex: geometry.points.length > 1 ? geometry.originalSegments[projection.segment] : null,
  };
  if (arrived || mode === 'air') return result;
  // Close in, the arrow follows the lead's facing: a destination behind reads as one.
  if (Number.isFinite(options.heading) && remaining <= profile.nearDestination && directDistance > 1
    && Math.abs(headingAngle(options.heading!, position, destination)) > 120 * RADIANS)
    return { ...result, cue: 'uturn', instruction: 'Destination behind you' };
  if (projection.distance > profile.offRoute) {
    return { ...result, cue: 'offroute', offRoute: true, maneuverPoint: copy(projection.point),
      distanceToTurn: projection.distance,
      instruction: mode === 'walk' ? 'Rejoin the walking route' : mode === 'water' ? 'Return to the marked channel' : 'Rejoin the marked road' };
  }
  const heading = Number.isFinite(options.heading) ? options.heading : undefined;
  let next: { angle: number; distance: number; point: Vec2 } | undefined;
  for (let i = Math.max(1, projection.segment); i < geometry.points.length - 1; i++) {
    const along = geometry.distances[i], distance = along - projection.along;
    if (distance < -.5) continue;
    const point = geometry.points[i];
    const before = sample(geometry, along - profile.tangent), after = sample(geometry, along + profile.tangent);
    const angle = turnAngle(before, point, after);
    if (Math.abs(angle) < profile.turnAngle * RADIANS) continue;
    // Do not repeat a completed turn while projection still touches the corner.
    if (heading !== undefined && mode !== 'walk' && distance < 1.5
      && Math.abs(headingAngle(heading, point, after)) < 30 * RADIANS) continue;
    next = { angle, distance: Math.max(0, distance) + projection.distance, point }; break;
  }
  // Feet can aim independently of movement, so their facing cannot say wrong way.
  if (heading !== undefined && mode !== 'walk' && (!next || next.distance > profile.tangent)
    && ahead > profile.tangent * 1.5 && projection.distance < profile.offRoute * .5) {
    const forward = sample(geometry, projection.along + profile.tangent);
    if (gap(forward, projection.point) > 1 && Math.abs(headingAngle(heading, projection.point, forward)) > 145 * RADIANS) {
      return { ...result, cue: 'uturn', instruction: mode === 'water' ? 'Turn back toward the route' : 'Turn around',
        distanceToTurn: 0, maneuverPoint: copy(projection.point) };
    }
  }
  if (!next) return result;
  const reversal = Math.abs(next.angle) >= 140 * RADIANS;
  const cue: NavigationCue = reversal ? 'uturn' : next.angle > 0 ? 'right' : 'left';
  const instruction = reversal ? 'Turn around' : mode === 'water' ? `Bear ${cue}` : `Turn ${cue}`;
  return { ...result, cue, instruction, distanceToTurn: next.distance, maneuverPoint: copy(next.point) };
}
