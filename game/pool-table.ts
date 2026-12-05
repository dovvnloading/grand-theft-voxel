import type { PoolBall, PoolGroup } from './pool-types';

/** A 7-foot coin-op bar box in metres. The head end is x < 0; the rack sits on the foot spot. */
export const POOL = {
  length: 1.981,
  width: 0.991,
  radius: 0.028575,
  /** Rail distance from the corner to each corner-pocket cushion nose (~124 mm mouth). */
  cornerNose: 0.088,
  /** Half the side-pocket mouth, nose to nose (~136 mm). */
  sideNose: 0.068,
  cornerJawLength: 0.056,
  sideJawLength: 0.042,
  /** Jaws funnel toward the drop. */
  cornerFunnel: 10 * Math.PI / 180,
  sideFunnel: 12 * Math.PI / 180,
  /** Table frame to room metres. */
  renderScale: 1.15,
  /** Height of the cloth above the room floor, in room units. */
  bedHeight: .8,
  /** Cushion, wooden rail and apron widths beyond the cushion nose line, table metres. */
  cushionWidth: .046,
  railWidth: .105,
} as const;

export const HEAD_STRING = -POOL.length / 4;
export const FOOT_SPOT = { x: POOL.length / 4, y: 0 };
export const HEAD_SPOT = { x: -POOL.length / 4, y: 0 };
export const BREAK_SPOT = { x: -POOL.length / 4 - .14, y: 0 };

export interface CushionSegment { ax: number; ay: number; bx: number; by: number; nx: number; ny: number; jaw: boolean; length: number; dx: number; dy: number }
export interface CushionNose { x: number; y: number }
export interface PoolPocket {
  index: number;
  side: boolean;
  /** Drop zone: a ball whose centre enters this circle falls. */
  x: number; y: number; r: number;
  /** Where a potted ball should be sent; the throat entrance. */
  aimX: number; aimY: number;
  /** Outward pocket axis. */
  axisX: number; axisY: number;
  /** Mouth between the cushion noses. */
  mouthX: number; mouthY: number;
}

function segment(ax: number, ay: number, bx: number, by: number, nx: number, ny: number, jaw: boolean): CushionSegment {
  const length = Math.hypot(bx - ax, by - ay);
  return { ax, ay, bx, by, nx, ny, jaw, length, dx: (bx - ax) / length, dy: (by - ay) / length };
}

/** Rails, funnelled jaws, cushion noses and drop zones; built once for the top-right quadrant, then mirrored. */
function buildTable(): { segments: CushionSegment[]; noses: CushionNose[]; pockets: PoolPocket[] } {
  const L = POOL.length / 2, W = POOL.width / 2, cc = POOL.cornerNose, sh = POOL.sideNose;
  const segments: CushionSegment[] = [], noses: CushionNose[] = [], pockets: PoolPocket[] = [];
  // Long rails: two per side either side of the side pocket.
  for (const sy of [1, -1]) {
    segments.push(segment(-L + cc, sy * W, -sh, sy * W, 0, -sy, false));
    segments.push(segment(sh, sy * W, L - cc, sy * W, 0, -sy, false));
  }
  // Short rails.
  for (const sx of [1, -1]) segments.push(segment(sx * L, -W + cc, sx * L, W - cc, -sx, 0, false));
  // Corner jaws and noses.
  const lj = POOL.cornerJawLength, funnel = POOL.cornerFunnel;
  const along = Math.PI / 4 - funnel, across = Math.PI / 4 + funnel;
  for (const sx of [1, -1]) for (const sy of [1, -1]) {
    const ax = sx * (L - cc), ay = sy * W, bx = sx * L, by = sy * (W - cc);
    const da = { x: sx * Math.cos(along), y: sy * Math.sin(along) }, db = { x: sx * Math.cos(across), y: sy * Math.sin(across) };
    segments.push(segment(ax, ay, ax + da.x * lj, ay + da.y * lj, sx * Math.sin(along), -sy * Math.cos(along), true));
    segments.push(segment(bx, by, bx + db.x * lj, by + db.y * lj, -sx * Math.sin(across), sy * Math.cos(across), true));
    noses.push({ x: ax, y: ay }, { x: bx, y: by });
  }
  // Side jaws and noses.
  const ls = POOL.sideJawLength, tilt = POOL.sideFunnel;
  for (const sy of [1, -1]) for (const sx of [1, -1]) {
    const x = sx * sh, y = sy * W;
    segments.push(segment(x, y, x - sx * Math.sin(tilt) * ls, y + sy * Math.cos(tilt) * ls, -sx * Math.cos(tilt), -sy * Math.sin(tilt), true));
    noses.push({ x, y });
  }
  // Pockets in a stable order: left head, left side, left foot, right foot, right side, right head (left = +y from the head).
  const corner = (sx: number, sy: number): Omit<PoolPocket, 'index'> => {
    const axisX = sx * Math.SQRT1_2, axisY = sy * Math.SQRT1_2;
    const mouthX = sx * (L - cc / 2), mouthY = sy * (W - cc / 2);
    return { side: false, x: sx * L + axisX * .016, y: sy * W + axisY * .016, r: .058,
      aimX: mouthX + axisX * .022, aimY: mouthY + axisY * .022, axisX, axisY, mouthX, mouthY };
  };
  const side = (sy: number): Omit<PoolPocket, 'index'> => ({ side: true, x: 0, y: sy * (W + .04), r: .05,
    aimX: 0, aimY: sy * (W + .012), axisX: 0, axisY: sy, mouthX: 0, mouthY: sy * W });
  [corner(-1, 1), side(1), corner(1, 1), corner(1, -1), side(-1), corner(-1, -1)].forEach((pocket, index) => pockets.push({ ...pocket, index }));
  return { segments, noses, pockets };
}

export const TABLE = buildTable();
export const POCKETS = TABLE.pockets;

/** Screen-relative pocket names; landscape puts +y up, portrait puts the foot up. */
export function pocketName(index: number, portrait: boolean): string {
  const landscape = ['top-left corner', 'top side pocket', 'top-right corner', 'bottom-right corner', 'bottom side pocket', 'bottom-left corner'];
  const upright = ['bottom-left corner', 'left side pocket', 'top-left corner', 'top-right corner', 'right side pocket', 'bottom-right corner'];
  return (portrait ? upright : landscape)[index] ?? 'pocket';
}

export const groupOf = (n: number): PoolGroup | 'eight' | 'cue' => n === 0 ? 'cue' : n === 8 ? 'eight' : n < 8 ? 'solids' : 'stripes';
export const groupBalls = (group: PoolGroup): number[] => group === 'solids' ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15];
export const groupLabel = (group: PoolGroup | null): string => group === 'solids' ? 'Solids' : group === 'stripes' ? 'Stripes' : 'Open table';

/** Original ball paints: no gold or teal, strong value contrast against the cloth. */
export const BALL_PAINT: Record<number, number> = {
  0: 0xf3f0e8, 1: 0xf2dc4a, 2: 0x1f4fb4, 3: 0xc8262f, 4: 0x5a2f8f, 5: 0xe8742a, 6: 0x1d7d3e, 7: 0x7a2a2a, 8: 0x151517,
};
export const ballPaint = (n: number): number => BALL_PAINT[n > 8 ? n - 8 : n];
export const BALL_NAMES = ['cue ball', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'];

/** xorshift32; every rack and stroke error draws from the match's own stream. */
export function poolRandom(state: { rng: number }): number {
  let value = state.rng | 0 || 0x2f6b3a1;
  value ^= value << 13; value ^= value >>> 17; value ^= value << 5;
  state.rng = value >>> 0;
  return state.rng / 4294967296;
}

export function freshBall(n: number, x: number, y: number): PoolBall {
  return { n, x, y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, on: true, pocket: -1, droppedAt: 0, qx: 0, qy: 0, qz: 0, qw: 1 };
}

/** Eight in the centre, one solid and one stripe in the back corners, the rest seeded.
 * Small irregular gaps mean the impulse travels through the rack rather than arriving everywhere at once. */
export function rackBalls(random: () => number): PoolBall[] {
  const R = POOL.radius, slots: { x: number; y: number }[] = [];
  // Each rack is racked a little differently; the jitter below stays well inside these gaps.
  const tightness = .8 + random() * .4, rowGap = .0003 * tightness, laneGap = .00034 * tightness;
  for (let row = 0; row < 5; row++) for (let place = 0; place <= row; place++)
    slots.push({ x: FOOT_SPOT.x + row * (Math.sqrt(3) * R + rowGap), y: (place - row / 2) * (2 * R + laneGap) });
  // Slot 4 is the centre of the third row; 10 and 14 are the back corners.
  const order: number[] = new Array(15).fill(0);
  order[4] = 8;
  const solid = 1 + Math.floor(random() * 7), stripe = 9 + Math.floor(random() * 7);
  const flip = random() < .5;
  order[10] = flip ? solid : stripe; order[14] = flip ? stripe : solid;
  const rest = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15].filter(n => n !== solid && n !== stripe);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  for (let slot = 0; slot < 15; slot++) if (!order[slot]) order[slot] = rest.pop()!;
  const balls = [freshBall(0, BREAK_SPOT.x, BREAK_SPOT.y)];
  slots.forEach((slot, index) => {
    const jitter = () => (random() - .5) * .0001;
    balls.push(freshBall(order[index], slot.x + jitter(), slot.y + jitter()));
  });
  // Random starting orientation so numbers do not all face the camera.
  for (const ball of balls) {
    const a = random() * Math.PI * 2, b = Math.acos(2 * random() - 1), c = random() * Math.PI * 2;
    const half = c / 2, s = Math.sin(half);
    ball.qx = Math.sin(b) * Math.cos(a) * s; ball.qy = Math.sin(b) * Math.sin(a) * s; ball.qz = Math.cos(b) * s; ball.qw = Math.cos(half);
  }
  return balls;
}

/** Legal cue-ball placement for ball in hand. */
export function placementReason(balls: readonly PoolBall[], x: number, y: number, zone: 'kitchen' | 'table'): string | null {
  const R = POOL.radius;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return 'Place the cue ball on the cloth.';
  if (Math.abs(x) > POOL.length / 2 - R - .002 || Math.abs(y) > POOL.width / 2 - R - .002) return 'Keep the cue ball on the cloth.';
  if (zone === 'kitchen' && x > HEAD_STRING - .001) return 'Break from behind the head string.';
  for (const ball of balls) if (ball.n !== 0 && ball.on && Math.hypot(ball.x - x, ball.y - y) < 2 * R + .0008) return 'That spot is taken by another ball.';
  return null;
}

/** The nearest legal placement to a requested spot, searched outward in rings. */
export function nearestPlacement(balls: readonly PoolBall[], x: number, y: number, zone: 'kitchen' | 'table'): { x: number; y: number } {
  const R = POOL.radius, maxX = zone === 'kitchen' ? HEAD_STRING - .002 : POOL.length / 2 - R - .003, minX = -POOL.length / 2 + R + .003;
  const clampX = (v: number) => Math.max(minX, Math.min(maxX, v)), limitY = POOL.width / 2 - R - .003;
  const clampY = (v: number) => Math.max(-limitY, Math.min(limitY, v));
  const start = { x: clampX(x), y: clampY(y) };
  if (!placementReason(balls, start.x, start.y, zone)) return start;
  for (let ring = 1; ring <= 40; ring++) for (let step = 0; step < 16; step++) {
    const angle = step * Math.PI / 8, r = ring * R * .5;
    const p = { x: clampX(start.x + Math.cos(angle) * r), y: clampY(start.y + Math.sin(angle) * r) };
    if (!placementReason(balls, p.x, p.y, zone)) return p;
  }
  return { x: zone === 'kitchen' ? BREAK_SPOT.x : HEAD_SPOT.x, y: 0 };
}

/** Spot the eight on the foot spot, or the nearest free point behind it on the long string. */
export function spotPosition(balls: readonly PoolBall[], n: number): { x: number; y: number } {
  const R = POOL.radius;
  for (let x = FOOT_SPOT.x; x < POOL.length / 2 - R; x += .004)
    if (balls.every(ball => ball.n === n || !ball.on || Math.hypot(ball.x - x, ball.y) >= 2 * R + .001)) return { x, y: 0 };
  for (let x = FOOT_SPOT.x; x > -POOL.length / 2 + R; x -= .004)
    if (balls.every(ball => ball.n === n || !ball.on || Math.hypot(ball.x - x, ball.y) >= 2 * R + .001)) return { x, y: 0 };
  return { ...FOOT_SPOT };
}
