import { POOL, POCKETS, TABLE } from '../pool-table';
import type { PoolBall, PoolContact, PoolStroke } from '../pool-types';

/** Cloth, ball and cushion constants for a well-kept bar table (SI units). */
const G = 9.81;
const R = POOL.radius;
const DIAMETER2 = 4 * R * R;
const MU_SLIDE = .2;
const MU_ROLL = .011;
const MU_SPIN = .044;
const BALL_RESTITUTION = .94;
const BALL_FRICTION = .05;
const CUSHION_FRICTION = .18;
/** Spin that a rolling ball keeps toward the cushion through an impact; the nose sits above the ball's equator. */
const CUSHION_ROLL_KEPT = .25;
const SQUIRT = .025;
const SPIN_DECEL = 5 * MU_SPIN * G / (2 * R);
const STOP_SPEED = .0035;
const HALF_L = POOL.length / 2, HALF_W = POOL.width / 2;

export const POOL_SUBSTEP = 1 / 240;
export const MAX_CUE_SPEED = 8.5;
export const MIN_CUE_SPEED = .25;
/** Most of the stroke's travel controls the speeds that position play uses. */
export const strokeSpeed = (power: number): number => MIN_CUE_SPEED + (MAX_CUE_SPEED - MIN_CUE_SPEED) * Math.pow(Math.max(0, Math.min(1, power)), 1.55);
export const strokePower = (speed: number): number => Math.pow(Math.max(0, Math.min(1, (speed - MIN_CUE_SPEED) / (MAX_CUE_SPEED - MIN_CUE_SPEED))), 1 / 1.55);

export const cushionRestitution = (speed: number): number => Math.max(.62, Math.min(.9, .9 - .035 * speed));

/** A level cue: the tip offset sets follow/draw and English; English squirts the cue ball a fraction of a degree. */
export function strikeCueBall(ball: PoolBall, stroke: PoolStroke): number {
  const speed = strokeSpeed(stroke.power);
  let a = Number.isFinite(stroke.spinX) ? stroke.spinX : 0, b = Number.isFinite(stroke.spinY) ? stroke.spinY : 0;
  const offset = Math.hypot(a, b);
  if (offset > .5) { a *= .5 / offset; b *= .5 / offset; }
  const angle = stroke.angle + SQUIRT * a, dx = Math.cos(angle), dy = Math.sin(angle);
  const k = 5 * speed / (2 * R);
  ball.vx = speed * dx; ball.vy = speed * dy;
  ball.wx = -k * b * dy; ball.wy = k * b * dx; ball.wz = k * a;
  return speed;
}

export function ballMoving(ball: PoolBall): boolean {
  return ball.on && (ball.vx !== 0 || ball.vy !== 0 || ball.wx !== 0 || ball.wy !== 0);
}
export function ballsAtRest(balls: readonly PoolBall[]): boolean {
  for (const ball of balls) if (ballMoving(ball)) return false;
  return true;
}
export const cloneBalls = (balls: readonly PoolBall[]): PoolBall[] => balls.map(ball => ({ ...ball }));

function collideBalls(a: PoolBall, b: PoolBall, contacts: PoolContact[] | null): void {
  let nx = b.x - a.x, ny = b.y - a.y;
  const d = Math.hypot(nx, ny) || 1; nx /= d; ny /= d;
  const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (vn <= 0) return;
  const jn = (1 + BALL_RESTITUTION) * vn / 2;
  a.vx -= jn * nx; a.vy -= jn * ny; b.vx += jn * nx; b.vy += jn * ny;
  // Contact friction throws the object ball off the line of centres and trades side spin.
  const tx = -ny, ty = nx;
  const slip = (a.vx - b.vx) * tx + (a.vy - b.vy) * ty + R * (a.wz + b.wz);
  if (slip !== 0) {
    const jt = Math.sign(slip) * Math.min(BALL_FRICTION * jn, Math.abs(slip) / 7);
    a.vx -= jt * tx; a.vy -= jt * ty; b.vx += jt * tx; b.vy += jt * ty;
    a.wz -= 2.5 * jt / R; b.wz -= 2.5 * jt / R;
  }
  contacts?.push({ kind: 'ball', a: a.n, b: b.n, speed: vn, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
}

/** n points from the cushion into the table. */
function collideCushion(ball: PoolBall, nx: number, ny: number, jaw: boolean, contacts: PoolContact[] | null): void {
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn >= 0) return;
  const speed = -vn, jn = (1 + cushionRestitution(speed)) * speed;
  ball.vx += jn * nx; ball.vy += jn * ny;
  const tx = ny, ty = -nx;
  const slip = ball.vx * tx + ball.vy * ty + R * ball.wz;
  if (slip !== 0) {
    const jt = Math.sign(slip) * Math.min(CUSHION_FRICTION * jn, Math.abs(slip) / 3.5);
    ball.vx -= jt * tx; ball.vy -= jt * ty; ball.wz -= 2.5 * jt / R;
  }
  // Rolling spin about the cushion's axis is largely taken by the elevated nose and the bed during the impact.
  const along = ball.wx * tx + ball.wy * ty;
  if (along !== 0) { const keep = along * (CUSHION_ROLL_KEPT - 1); ball.wx += keep * tx; ball.wy += keep * ty; }
  contacts?.push({ kind: 'cushion', ball: ball.n, speed, x: ball.x - nx * R, y: ball.y - ny * R, jaw });
}

/** Cloth friction for one substep: sliding decays the contact slip at 7/2·μg, then the ball rolls. */
function applyCloth(ball: PoolBall, h: number): void {
  if (ball.wz !== 0) {
    const drop = SPIN_DECEL * h;
    ball.wz = Math.abs(ball.wz) <= drop ? 0 : ball.wz - Math.sign(ball.wz) * drop;
  }
  const ux = ball.vx - R * ball.wy, uy = ball.vy + R * ball.wx, slip = Math.hypot(ux, uy);
  const slide = MU_SLIDE * G;
  if (slip > 1e-9) {
    if (slip <= 3.5 * slide * h) {
      ball.vx -= ux / 3.5; ball.vy -= uy / 3.5;
      ball.wx = -ball.vy / R; ball.wy = ball.vx / R;
    } else {
      const ex = ux / slip, ey = uy / slip, dv = slide * h, dw = 2.5 * slide * h / R;
      ball.vx -= ex * dv; ball.vy -= ey * dv;
      ball.wx -= ey * dw; ball.wy += ex * dw;
      return;
    }
  }
  const speed = Math.hypot(ball.vx, ball.vy), drop = MU_ROLL * G * h;
  if (speed <= Math.max(drop, STOP_SPEED)) { ball.vx = 0; ball.vy = 0; ball.wx = 0; ball.wy = 0; return; }
  ball.vx -= ball.vx / speed * drop; ball.vy -= ball.vy / speed * drop;
  ball.wx = -ball.vy / R; ball.wy = ball.vx / R;
}

/** Presentation: advance the orientation from the simulated angular velocity. */
function turnBall(ball: PoolBall, h: number): void {
  const wx = ball.wx, wy = ball.wy, wz = ball.wz, rate = Math.hypot(wx, wy, wz);
  if (rate < 1e-6) return;
  const half = rate * h / 2, s = Math.sin(half) / rate;
  const rx = wx * s, ry = wy * s, rz = wz * s, rw = Math.cos(half);
  const { qx, qy, qz, qw } = ball;
  ball.qw = rw * qw - rx * qx - ry * qy - rz * qz;
  ball.qx = rw * qx + rx * qw + ry * qz - rz * qy;
  ball.qy = rw * qy - rx * qz + ry * qw + rz * qx;
  ball.qz = rw * qz + rx * qy - ry * qx + rz * qw;
  const n = Math.hypot(ball.qx, ball.qy, ball.qz, ball.qw) || 1;
  ball.qx /= n; ball.qy /= n; ball.qz /= n; ball.qw /= n;
}

function drop(ball: PoolBall, pocket: number, time: number, contacts: PoolContact[] | null): void {
  contacts?.push({ kind: 'pocket', ball: ball.n, pocket, speed: Math.hypot(ball.vx, ball.vy), x: ball.x, y: ball.y });
  ball.on = false; ball.pocket = pocket; ball.droppedAt = time;
  ball.vx = 0; ball.vy = 0; ball.wx = 0; ball.wy = 0; ball.wz = 0;
}

/** Time for a moving point to come within `reach` of a fixed point, if it does in [0, limit). */
function pointImpact(px: number, py: number, vx: number, vy: number, cx: number, cy: number, reach2: number, limit: number): number {
  const dx = px - cx, dy = py - cy, b = dx * vx + dy * vy;
  if (b >= 0) return Infinity;
  const c = dx * dx + dy * dy - reach2;
  if (c <= 0) return 0;
  const a = vx * vx + vy * vy, disc = b * b - a * c;
  if (disc < 0) return Infinity;
  const t = (-b - Math.sqrt(disc)) / a;
  return t < limit ? t : Infinity;
}

/** Earliest cushion, jaw or nose contact for one ball, if before `limit`. */
function cushionImpact(x: number, y: number, vx: number, vy: number, limit: number): { t: number; nx: number; ny: number; jaw: boolean } | null {
  let best: { t: number; nx: number; ny: number; jaw: boolean } | null = null, first = limit;
  for (const s of TABLE.segments) {
    const vn = vx * s.nx + vy * s.ny;
    if (vn >= 0) continue;
    const dist = (x - s.ax) * s.nx + (y - s.ay) * s.ny;
    if (dist < -R) continue;
    const t = dist <= R ? 0 : (dist - R) / -vn;
    if (t >= first) continue;
    const u = (x + vx * t - s.ax) * s.dx + (y + vy * t - s.ay) * s.dy;
    if (u < 0 || u > s.length) continue;
    first = t; best = { t, nx: s.nx, ny: s.ny, jaw: s.jaw };
  }
  for (const nose of TABLE.noses) {
    const t = pointImpact(x, y, vx, vy, nose.x, nose.y, R * R, first);
    if (t >= first) continue;
    const px = x + vx * t - nose.x, py = y + vy * t - nose.y, length = Math.hypot(px, py) || 1;
    first = t; best = { t, nx: px / length, ny: py / length, jaw: true };
  }
  return best;
}

/**
 * Advance every ball by h seconds. Contacts are found by exact time of impact and handled in time order,
 * so thin cuts meet the true contact normal; cloth friction is then applied over the substep.
 */
export function stepPoolBalls(balls: PoolBall[], h: number, time: number, contacts: PoolContact[] | null, orient = false): void {
  let left = h;
  const count = balls.length;
  for (let guard = 0; left > 1e-12 && guard < 128; guard++) {
    let first = left, kind = 0, i0 = -1, j0 = -1, nx = 0, ny = 0, jaw = false;
    for (let i = 0; i < count; i++) {
      const a = balls[i];
      if (!a.on) continue;
      const moving = a.vx !== 0 || a.vy !== 0;
      for (let j = i + 1; j < count; j++) {
        const b = balls[j];
        if (!b.on || !moving && b.vx === 0 && b.vy === 0) continue;
        const dx = b.x - a.x, dy = b.y - a.y, wx = b.vx - a.vx, wy = b.vy - a.vy;
        const bq = dx * wx + dy * wy;
        if (bq >= 0) continue;
        const cq = dx * dx + dy * dy - DIAMETER2;
        let t = 0;
        if (cq > 0) {
          const aq = wx * wx + wy * wy, disc = bq * bq - aq * cq;
          if (disc < 0) continue;
          t = (-bq - Math.sqrt(disc)) / aq;
        }
        if (t < first) { first = t; kind = 1; i0 = i; j0 = j; }
      }
      if (!moving) continue;
      // Only balls that can reach a cushion line this substep test the rails.
      const reach = (Math.abs(a.vx) + Math.abs(a.vy)) * first + R + .002;
      if (Math.abs(a.x) + reach < HALF_L && Math.abs(a.y) + reach < HALF_W) continue;
      const hit = cushionImpact(a.x, a.y, a.vx, a.vy, first);
      if (hit) { first = hit.t; kind = 2; i0 = i; nx = hit.nx; ny = hit.ny; jaw = hit.jaw; }
    }
    for (const ball of balls) if (ball.on && (ball.vx !== 0 || ball.vy !== 0)) { ball.x += ball.vx * first; ball.y += ball.vy * first; }
    left -= first;
    if (kind === 1) collideBalls(balls[i0], balls[j0], contacts);
    else if (kind === 2) collideCushion(balls[i0], nx, ny, jaw, contacts);
    else break;
  }
  for (const ball of balls) {
    if (!ball.on) continue;
    if (orient) turnBall(ball, h);
    applyCloth(ball, h);
  }
  for (const ball of balls) {
    if (!ball.on) continue;
    let pocket = -1;
    for (const p of POCKETS) {
      const dx = ball.x - p.x, dy = ball.y - p.y;
      if (dx * dx + dy * dy < p.r * p.r) { pocket = p.index; break; }
    }
    // Nothing leaves the bed except through a pocket.
    if (pocket < 0 && (Math.abs(ball.x) > HALF_L + .035 || Math.abs(ball.y) > HALF_W + .035)) {
      let best = Infinity;
      for (const p of POCKETS) { const gap = Math.hypot(ball.x - p.x, ball.y - p.y); if (gap < best) { best = gap; pocket = p.index; } }
    }
    if (pocket >= 0) drop(ball, pocket, time + h, contacts);
  }
}

/** Run a copy of the table to rest; returns simulated seconds. Used by opponents and previews. */
export function simulateToRest(balls: PoolBall[], maxTime: number, onContact?: (contact: PoolContact, time: number) => void): number {
  const contacts: PoolContact[] = [];
  let time = 0;
  while (time < maxTime && !ballsAtRest(balls)) {
    contacts.length = 0;
    stepPoolBalls(balls, POOL_SUBSTEP, time, onContact ? contacts : null);
    time += POOL_SUBSTEP;
    if (onContact) for (const contact of contacts) onContact(contact, time);
  }
  return time;
}

/** Run until the cue ball's first contact with an object ball; returns that ball's direction immediately after. */
export function firstObjectDirection(balls: PoolBall[], maxTime = 4): { ball: number; angle: number } | null {
  const contacts: PoolContact[] = [];
  let time = 0;
  while (time < maxTime && !ballsAtRest(balls)) {
    contacts.length = 0;
    stepPoolBalls(balls, POOL_SUBSTEP, time, contacts);
    time += POOL_SUBSTEP;
    for (const contact of contacts) {
      if (contact.kind === 'pocket' && contact.ball === 0) return null;
      if (contact.kind !== 'ball' || contact.a !== 0 && contact.b !== 0) continue;
      const n = contact.a === 0 ? contact.b : contact.a, ball = balls.find(item => item.n === n);
      if (!ball || ball.vx === 0 && ball.vy === 0) return null;
      return { ball: n, angle: Math.atan2(ball.vy, ball.vx) };
    }
  }
  return null;
}

export interface AimTrace {
  kind: 'ball' | 'cushion' | 'pocket' | 'none';
  /** Distance travelled by the cue ball's centre. */
  t: number;
  /** Cue-ball centre at first contact (the ghost ball for a ball hit). */
  x: number; y: number;
  target?: number;
  pocket?: number;
  /** Object ball line of centres, cue-ball tangent line or the cushion's mirror bounce. */
  objX?: number; objY?: number;
  tanX?: number; tanY?: number;
  bounceX?: number; bounceY?: number;
}

/** Straight-line geometry of a level stroke to its first contact. It ignores throw, squirt and spin. */
export function traceAim(balls: readonly PoolBall[], fromX: number, fromY: number, angle: number, skip = 0): AimTrace {
  const vx = Math.cos(angle), vy = Math.sin(angle), far = POOL.length * 2;
  let best: AimTrace = { kind: 'none', t: far, x: fromX + vx * far, y: fromY + vy * far };
  for (const ball of balls) {
    if (!ball.on || ball.n === skip) continue;
    const t = pointImpact(fromX, fromY, vx, vy, ball.x, ball.y, DIAMETER2, best.t);
    if (t >= best.t) continue;
    const x = fromX + vx * t, y = fromY + vy * t;
    const length = Math.hypot(ball.x - x, ball.y - y) || 1, nx = (ball.x - x) / length, ny = (ball.y - y) / length;
    const along = vx * nx + vy * ny;
    let tanX = vx - along * nx, tanY = vy - along * ny;
    const tl = Math.hypot(tanX, tanY);
    if (tl > 1e-4) { tanX /= tl; tanY /= tl; } else { tanX = 0; tanY = 0; }
    best = { kind: 'ball', t, x, y, target: ball.n, objX: nx, objY: ny, tanX, tanY };
  }
  const cushion = cushionImpact(fromX, fromY, vx, vy, best.t);
  if (cushion) {
    const along = vx * cushion.nx + vy * cushion.ny;
    best = { kind: 'cushion', t: cushion.t, x: fromX + vx * cushion.t, y: fromY + vy * cushion.t,
      bounceX: vx - 2 * along * cushion.nx, bounceY: vy - 2 * along * cushion.ny };
  }
  for (const pocket of POCKETS) {
    const t = pointImpact(fromX, fromY, vx, vy, pocket.x, pocket.y, pocket.r * pocket.r, best.t);
    if (t < best.t) best = { kind: 'pocket', t, x: fromX + vx * t, y: fromY + vy * t, pocket: pocket.index };
  }
  return best;
}
