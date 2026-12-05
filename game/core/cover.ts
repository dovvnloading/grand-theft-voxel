import { worldCollisionIndex } from '../navigation';
import { resolveVehicleModel, vehicleSpec } from '../vehicle-catalog';
import { WEAPONS } from '../weapon-catalog';
import { WEAPONS as ARSENAL_WEAPONS } from '../arsenal';
import { clearFootSegment, FOOT_RADIUS } from './foot-navigation';
import type { GameEvent, GameEventType, GameInput, GameState, Vec2, VehicleState, WorldDefinition } from './types';

/** Physical scene attachments and firing intent are transient, never saved. */
export interface CoverSurface {
  kind: 'wall' | 'vehicle'; id: string; face: number;
  center: Vec2; normal: Vec2; tangent: Vec2;
  halfLength: number; height: number; low: boolean;
  owner: Vec2 & { heading: number };
}
export interface CoverCandidate { surface: CoverSurface; along: number; point: Vec2 }
export interface PlayerCover {
  surface: CoverSurface; along: number; anchor: Vec2; peek: Vec2;
  normalX: number; normalZ: number; low: boolean; exposure: number;
  peekSide: -1 | 0 | 1; blocked: boolean;
}
type CoverEmit = (type: GameEventType, key: string, extra?: Partial<GameEvent>) => void;
export const COVER_OFFSET = .82;
const ATTACH_DISTANCE = 1.55, EDGE_REACH = .95, PEEK_CLEARANCE = .74;
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const dot = (a: Vec2, b: Vec2) => a.x * b.x + a.z * b.z;
const caches = new WeakMap<GameState, { next: number; releaseUntil: number }>();
function cache(s: GameState) {
  let entry = caches.get(s);
  if (!entry) { entry = { next: -1, releaseUntil: -1 }; caches.set(s, entry); }
  return entry;
}
function solidHeight(id: string, height: number): number {
  return id.startsWith('deep-pool-') || id.startsWith('tidal-channel-') ? .025 : height;
}
function stableVehicle(car: VehicleState): boolean {
  const model = resolveVehicleModel(car);
  return !car.flight && !car.marine && !car.driver && car.health > 0 && !car.damage?.burning
    && !car.damage?.exploded && Math.abs(car.speed) < .35 && Math.hypot(car.vx, car.vz) < .35
    && model.spec.width >= 1.35 && model.visual.height >= .95;
}
/** Outward normals place both feet outside the original collision body. */
export function coverPoint(surface: CoverSurface, along: number, offset = COVER_OFFSET): Vec2 {
  return { x: surface.center.x + surface.normal.x * offset + surface.tangent.x * along,
    z: surface.center.z + surface.normal.z * offset + surface.tangent.z * along };
}
export function coverSurfaceValid(s: GameState, surface: CoverSurface, w?: WorldDefinition): boolean {
  if (surface.kind === 'wall') return !w || worldCollisionIndex(w)
    .query(surface.center.x - .1, surface.center.z - .1, surface.center.x + .1, surface.center.z + .1)
    .some(box => box.id === surface.id && solidHeight(box.id, box.height) >= .95);
  const car = s.vehicles.find(car => car.id === surface.id);
  return !!car && stableVehicle(car) && gap(car, surface.owner) < .06
    && Math.abs(Math.atan2(Math.sin(car.heading - surface.owner.heading), Math.cos(car.heading - surface.owner.heading))) < .025;
}
function boxFaces(kind: CoverSurface['kind'], id: string, center: Vec2, width: number, depth: number,
  height: number, heading: number): CoverSurface[] {
  const c = Math.cos(heading), n = Math.sin(heading);
  return [{ x: 1, z: 0, extent: width / 2, half: depth / 2 }, { x: -1, z: 0, extent: width / 2, half: depth / 2 },
    { x: 0, z: 1, extent: depth / 2, half: width / 2 }, { x: 0, z: -1, extent: depth / 2, half: width / 2 }]
    .filter(face => face.half >= .7).map((face, index) => {
      const normal = { x: c * face.x - n * face.z, z: n * face.x + c * face.z };
      return { kind, id, face: index, center: { x: center.x + normal.x * face.extent, z: center.z + normal.z * face.extent },
        normal, tangent: { x: -normal.z, z: normal.x }, halfLength: face.half, height,
        low: height <= 1.6, owner: { x: center.x, z: center.z, heading } };
    });
}
function projectedAlong(p: Vec2, surface: CoverSurface): number {
  return (p.x - surface.center.x) * surface.tangent.x + (p.z - surface.center.z) * surface.tangent.z;
}
function surfaceDistance(p: Vec2, surface: CoverSurface): number {
  return gap(p, coverPoint(surface, clamp(projectedAlong(p, surface), -surface.halfLength, surface.halfLength)));
}
/** Bounded candidates shared by player attachment and enemy decisions. */
export function coverSurfaces(s: GameState, w: WorldDefinition, point: Vec2, radius: number): CoverSurface[] {
  const reach = clamp(radius, 1, 16), surfaces: CoverSurface[] = [];
  for (const box of worldCollisionIndex(w).query(point.x - reach, point.z - reach, point.x + reach, point.z + reach)) {
    const height = solidHeight(box.id, box.height);
    if (height < .95 || box.width < .35 || box.depth < .35) continue;
    surfaces.push(...boxFaces('wall', box.id, box, box.width, box.depth, height, 0));
  }
  for (const car of s.vehicles) {
    if (Math.abs(car.x - point.x) > reach + 9 || Math.abs(car.z - point.z) > reach + 9 || !stableVehicle(car)) continue;
    const spec = vehicleSpec(car);
    surfaces.push(...boxFaces('vehicle', car.id, car, spec.width, spec.length, resolveVehicleModel(car).visual.height, car.heading));
  }
  return surfaces.filter(surface => {
    const outward = (point.x - surface.center.x) * surface.normal.x + (point.z - surface.center.z) * surface.normal.z;
    return outward > -.05 && surfaceDistance(point, surface) <= reach;
  }).sort((a, b) => surfaceDistance(point, a) - surfaceDistance(point, b) || a.id.localeCompare(b.id) || a.face - b.face).slice(0, 24);
}
function segmentBox(from: number[], to: number[], half: number[]): boolean {
  let near = 0, far = 1 - 1e-6;
  for (let axis = 0; axis < from.length; axis++) {
    const delta = to[axis] - from[axis];
    if (Math.abs(delta) < 1e-8) { if (Math.abs(from[axis]) > half[axis]) return false; continue; }
    const a = (-half[axis] - from[axis]) / delta, b = (half[axis] - from[axis]) / delta;
    near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
    if (near > far) return false;
  }
  return near <= far;
}
/** Slides cannot tunnel through another car, a corner or a doorway. */
export function coverPathClear(s: GameState, w: WorldDefinition, from: Vec2, to: Vec2): boolean {
  if (to.x < w.bounds.minX + FOOT_RADIUS || to.x > w.bounds.maxX - FOOT_RADIUS ||
    to.z < w.bounds.minZ + FOOT_RADIUS || to.z > w.bounds.maxZ - FOOT_RADIUS || !clearFootSegment(from, to, w)) return false;
  const reach = gap(from, to) + 12;
  for (const car of s.vehicles) {
    if ((car.flight?.altitude ?? 0) > 2 || Math.abs(car.x - to.x) > reach || Math.abs(car.z - to.z) > reach) continue;
    const spec = vehicleSpec(car), c = Math.cos(car.heading), n = Math.sin(car.heading);
    const local = (p: Vec2) => [c * (p.x - car.x) + n * (p.z - car.z), -n * (p.x - car.x) + c * (p.z - car.z)];
    if (segmentBox(local(from), local(to), [spec.width / 2 + FOOT_RADIUS, spec.length / 2 + FOOT_RADIUS])) return false;
  }
  return true;
}
/** Height-aware sight uses the same solid wall and vehicle volumes as gunfire. */
export function clearCoverSight(s: GameState, from: Vec2, to: Vec2, w: WorldDefinition, fromY: number, toY: number): boolean {
  for (const box of worldCollisionIndex(w).query(Math.min(from.x, to.x), Math.min(from.z, to.z), Math.max(from.x, to.x), Math.max(from.z, to.z))) {
    const height = solidHeight(box.id, box.height);
    if (segmentBox([from.x - box.x, fromY - height / 2, from.z - box.z],
      [to.x - box.x, toY - height / 2, to.z - box.z], [box.width / 2, height / 2, box.depth / 2])) return false;
  }
  for (const car of s.vehicles) {
    if (car === from || car === to || car.id === s.player.vehicleId && (from === s.player || to === s.player)) continue;
    const spec = vehicleSpec(car), height = resolveVehicleModel(car).visual.height, bottom = car.flight?.altitude ?? 0;
    const c = Math.cos(car.heading), n = Math.sin(car.heading);
    const local = (p: Vec2, y: number) => [c * (p.x - car.x) + n * (p.z - car.z), y - bottom - height / 2,
      -n * (p.x - car.x) + c * (p.z - car.z)];
    if (segmentBox(local(from, fromY), local(to, toY), [spec.width / 2, height / 2, spec.length / 2])) return false;
  }
  return true;
}

export function playerCombatTarget(s: GameState): Vec2 { return s.player; }
export function playerFireHeight(s: GameState): number {
  const cover = s.foot.cover;
  return cover?.low ? .8 + (cover.surface.height + .35 - .8) * cover.exposure : 1.25;
}
export function playerTargetHeight(s: GameState): number {
  const cover = s.foot.cover;
  return cover?.low ? .8 + (cover.surface.height + .28 - .8) * cover.exposure : 1.25;
}
/** Extrapolate height to trace range, not target distance. */
export function incomingFireHeights(s: GameState, origin: Vec2, range: number, startHeight = 1.25) {
  const slope = !s.player.vehicleId && s.foot.cover?.low
    ? (playerTargetHeight(s) - startHeight) / Math.max(.5, gap(origin, s.player)) : 0;
  const groundedRange = slope < 0 ? Math.min(range, Math.max(0, (startHeight - .025) / -slope)) : range;
  return { range: groundedRange, height: startHeight, endHeight: startHeight + slope * groundedRange };
}
function lowCoverAimLine(s: GameState, origin: Vec2, dx: number, dz: number, range: number, height: number, pointerDistance?: number) {
  let targetDistance = Number.isFinite(pointerDistance) && pointerDistance! > 2 ? pointerDistance! : Math.min(22, range);
  for (const target of [...s.peds, ...s.crowd]) {
    if (target.health <= 0 || 'mode' in target && ['riding', 'safe', 'downed'].includes(target.mode)) continue;
    const ox = target.x - origin.x, oz = target.z - origin.z, along = ox * dx + oz * dz;
    if (along > 2 && along < targetDistance && Math.abs(ox * dz - oz * dx) < .65) targetDistance = along;
  }
  const slope = (1.25 - height) / clamp(targetDistance, 2, range);
  // A missed descending shot ends at the ground, never below the city's solids.
  const groundedRange = slope < 0 ? Math.min(range, Math.max(0, (height - .025) / -slope)) : range;
  return { range: groundedRange, endHeight: height + slope * groundedRange, slope };
}
export function coverAimLine(s: GameState, dx: number, dz: number, range: number, pointerDistance?: number) {
  const height = playerFireHeight(s);
  return s.foot.cover?.low ? lowCoverAimLine(s, s.player, dx, dz, range, height, pointerDistance)
    : { range, endHeight: height, slope: 0 };
}
export function coverCanFire(s: GameState): boolean {
  const cover = s.foot.cover;
  return !cover || !cover.blocked && cover.exposure >= .88 && gap(s.player, cover.peek) < .18;
}
function rangedWeapon(s: GameState): boolean {
  return s.arsenal.equipped !== 'unarmed' || s.combat.equipped !== 'unarmed'
    && !['melee', 'utility'].includes(WEAPONS[s.combat.equipped].mode);
}
function unavailable(s: GameState): boolean {
  // Preserve ordinary unarmed stealth; a drawn ranged weapon opts into combat cover.
  return !rangedWeapon(s) || !!s.player.vehicleId || !!s.player.swimming || s.player.health <= 0 || s.recoveryTimer > 0
    || !!s.safehouse.inside || !!s.venue || !!s.county.ride || !!s.yard || !!s.lottery.vacation.trip
    || s.combat.statuses.some(status => status.targetId === 'player' && status.kind === 'stun' && status.remaining > 0);
}
export function releasePlayerCover(s: GameState): void {
  s.foot.cover = undefined; s.foot.coverCandidate = undefined;
  const entry = cache(s); entry.next = -1; entry.releaseUntil = s.time + .22;
}
/** Alternate scene modes cannot retain a stored street attachment. */
export function validatePlayerCover(s: GameState, input?: GameInput, w?: WorldDefinition): void {
  const cover = s.foot.cover;
  if (unavailable(s) || cover && input && (!input.sneak || input.interact || input.sprint || input.dodge) ||
    cover && (!coverSurfaceValid(s, cover.surface, w) || gap(s.player, {
      x: cover.anchor.x + (cover.peek.x - cover.anchor.x) * cover.exposure,
      z: cover.anchor.z + (cover.peek.z - cover.anchor.z) * cover.exposure }) > 1.6)) {
    if (cover || s.foot.coverCandidate) releasePlayerCover(s);
  }
}
function candidateFor(s: GameState, w: WorldDefinition): CoverCandidate | undefined {
  for (const surface of coverSurfaces(s, w, s.player, ATTACH_DISTANCE + COVER_OFFSET).slice(0, 12)) {
    const limit = Math.max(0, surface.halfLength - .12);
    const along = clamp(projectedAlong(s.player, surface), -limit, limit), point = coverPoint(surface, along);
    if (gap(s.player, point) <= ATTACH_DISTANCE && coverPathClear(s, w, s.player, point)) return { surface, along, point };
  }
}
/** Owns movement only while the existing held sneak action braces against a surface. */
export function stepPlayerCover(s: GameState, input: GameInput, dt: number, w: WorldDefinition, emit: CoverEmit): void {
  validatePlayerCover(s, input, w);
  if (unavailable(s)) return;
  const entry = cache(s), move = { x: input.moveX, z: input.moveZ };
  if (!s.foot.cover && s.time >= entry.next) {
    s.foot.coverCandidate = candidateFor(s, w); entry.next = s.time + .12;
  }
  if (!input.sneak || input.sprint || input.dodge || input.interact || s.time < entry.releaseUntil) return;
  if (input.attack && !rangedWeapon(s)) { if (s.foot.cover) releasePlayerCover(s); return; }
  if (!s.foot.cover) {
    const candidate = s.foot.coverCandidate;
    if (!candidate || !coverSurfaceValid(s, candidate.surface, w) || gap(s.player, candidate.point) > ATTACH_DISTANCE
      || !coverPathClear(s, w, s.player, candidate.point) || dot(move, candidate.surface.normal) > .5) return;
    s.foot.cover = { surface: candidate.surface, along: candidate.along, anchor: candidate.point, peek: candidate.point,
      normalX: candidate.surface.normal.x, normalZ: candidate.surface.normal.z, low: candidate.surface.low,
      exposure: 0, peekSide: 0, blocked: false };
    emit('combat', 'cover_enter', { x: s.player.x, z: s.player.z, ref: candidate.surface.id });
  }
  const cover = s.foot.cover, surface = cover.surface;
  if (dot(move, surface.normal) > .6) { releasePlayerCover(s); return; }
  const limit = Math.max(0, surface.halfLength - .12);
  const along = clamp(cover.along + clamp(dot(move, surface.tangent), -1, 1) * 2.6 * dt, -limit, limit);
  const nextAnchor = coverPoint(surface, along);
  if (coverPathClear(s, w, cover.anchor, nextAnchor)) { cover.along = along; cover.anchor = nextAnchor; }
  const aimLength = Math.hypot(input.aimX ?? 0, input.aimZ ?? 0);
  const aim = aimLength > .12 ? { x: input.aimX! / aimLength, z: input.aimZ! / aimLength }
    : { x: s.foot.aimX, z: s.foot.aimZ };
  const reloading = !!input.reload || s.combat.reloadTimer > 0 || s.arsenal.reloadLeft > 0;
  const wantPeek = rangedWeapon(s) && !reloading && (!!input.deliberateAim || !!input.attack || s.combat.burstRemaining > 0);
  let canPeek = true, peek = cover.anchor, side: -1 | 0 | 1 = 0;
  if (!cover.low && dot(aim, surface.normal) < .25) {
    side = cover.along < 0 ? -1 : 1;
    canPeek = surface.halfLength - Math.abs(cover.along) <= EDGE_REACH;
    peek = coverPoint(surface, side * (surface.halfLength + PEEK_CLEARANCE));
    canPeek = canPeek && coverPathClear(s, w, cover.anchor, peek);
  }
  const height = cover.low ? surface.height + .35 : 1.25;
  const range = s.arsenal.equipped !== 'unarmed' ? ARSENAL_WEAPONS[s.arsenal.equipped].range
    : s.combat.equipped !== 'unarmed' ? WEAPONS[s.combat.equipped].range : 3;
  // Check across the entire supporting obstacle, including a long vehicle roof.
  const reach = cover.low ? Math.max(3, gap(peek, surface.owner)
    + Math.hypot(gap(surface.center, surface.owner), surface.halfLength) + .1) : 3;
  const clearMuzzle = (origin: Vec2, muzzleHeight: number) => {
    const pitch = cover.low ? lowCoverAimLine(s, origin, aim.x, aim.z, range, muzzleHeight, input.aimDistance)
      : { range, slope: 0 };
    const distance = Math.min(reach, pitch.range);
    const end = { x: origin.x + aim.x * distance, z: origin.z + aim.z * distance };
    return clearCoverSight(s, origin, end, w, muzzleHeight, muzzleHeight + pitch.slope * distance);
  };
  canPeek = canPeek && clearMuzzle(peek, height);
  cover.peekSide = side; cover.blocked = wantPeek && !canPeek;
  // Retraction follows the previous lean path instead of teleporting to the wall.
  if (wantPeek && canPeek || cover.exposure < .01) cover.peek = peek;
  const target = wantPeek && canPeek ? 1 : 0, rate = target ? 6 : 8;
  const nextExposure = clamp(cover.exposure + Math.sign(target - cover.exposure) * rate * dt, 0, 1);
  const next = { x: cover.anchor.x + (cover.peek.x - cover.anchor.x) * nextExposure,
    z: cover.anchor.z + (cover.peek.z - cover.anchor.z) * nextExposure };
  const travel = gap(s.player, next), maxStep = 10 * dt;
  const destination = travel > maxStep ? { x: s.player.x + (next.x - s.player.x) * maxStep / travel,
    z: s.player.z + (next.z - s.player.z) * maxStep / travel } : next;
  if (!coverPathClear(s, w, s.player, destination)) { releasePlayerCover(s); return; }
  const moved = gap(s.player, destination);
  s.player.x = destination.x; s.player.z = destination.z; cover.exposure = nextExposure;
  // Rising animation may not spend ammunition until the current muzzle clears.
  cover.blocked = wantPeek && (!canPeek || !clearMuzzle(s.player, playerFireHeight(s)));
  s.player.moving = moved > .002; s.player.sprinting = false;
  s.player.heading = wantPeek && canPeek ? Math.atan2(aim.x, -aim.z) : Math.atan2(-surface.normal.x, surface.normal.z);
}
