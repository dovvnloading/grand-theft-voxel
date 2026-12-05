import { clearCoverSight, coverCanFire, playerFireHeight } from './cover';
import { worldCollisionIndex } from '../navigation';
import { vehicleSpec } from '../vehicle-catalog';
import type { GameState, Vec2, VehicleState, WorldDefinition } from './types';

/** Ephemeral seeker display state. Never saved with ammunition or inventory. */
export interface WeaponLock extends Vec2 {
  altitude?: number;
  targetId: string | null;
  progress: number;
  locked: boolean;
  occluded: boolean;
  distance: number;
  lostTime: number;
}

export const SEEKER = Object.freeze({ acquireTime: .72, acquireCone: .13, trackCone: .24,
  occlusionGrace: .28, minimumRange: 5, turnRate: 2.5, ignitionTime: .12 });

export function createWeaponLock(): WeaponLock {
  return { targetId: null, progress: 0, locked: false, occluded: false, x: 0, z: 0, distance: 0, lostTime: 0 };
}

export function clearWeaponLock(lock: WeaponLock | undefined): void {
  if (!lock) return;
  lock.targetId = null; lock.progress = 0; lock.locked = false; lock.occluded = false;
  lock.distance = 0; lock.lostTime = 0;
  lock.altitude = undefined;
}

/** Work lights alone are not an engine. Wrecks and the player's occupied car never attract a seeker. */
function hasHeat(car: VehicleState, playerVehicle: string | null): boolean {
  return car.id !== playerVehicle && car.health > 0 && !car.damage?.exploded
    && (!!car.driver || Math.hypot(car.vx, car.vz) > .8 || Math.abs(car.speed) > .8
      || !!car.damage?.burning || (car.damage?.heat ?? 0) > .15);
}

/** Bounds and broad-phase cover share the simulation's physical city, including dynamic mission cover. */
export function seekerLineOfSight(a: Vec2, b: Vec2, world: WorldDefinition, height = 1.25): boolean {
  const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
  const fromY = (a as Vec2 & { y?: number }).y ?? height;
  const targetFlight = (b as Vec2 & { flight?: { altitude: number } }).flight;
  const toY = targetFlight ? targetFlight.altitude + 1.25 : (b as Vec2 & { y?: number }).y ?? height;
  if (!Number.isFinite(length + fromY + toY)) return false;
  // A nearly vertical ray can still cross a roof. Retain the old same-point
  // ground behavior only when there is no meaningful vertical separation.
  const sightLength = Math.hypot(length, toY - fromY);
  if (sightLength < .05) return true;
  const boxes = worldCollisionIndex(world).query(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z));
  for (const box of boxes) {
    if (box.height < Math.min(fromY, toY)) continue;
    let near = 0, far = 1 - .03 / sightLength;
    for (const axis of [0, 1]) {
      const direction = axis ? dz : dx, offset = axis ? a.z - box.z : a.x - box.x;
      const half = (axis ? box.depth : box.width) / 2;
      if (Math.abs(direction) < 1e-8) { if (Math.abs(offset) > half) { near = 2; break; } continue; }
      const first = (-half - offset) / direction, last = (half - offset) / direction;
      near = Math.max(near, Math.min(first, last)); far = Math.min(far, Math.max(first, last));
      if (near > far) break;
    }
    if (near <= far) {
      const atNear = fromY + (toY - fromY) * near, atFar = fromY + (toY - fromY) * far;
      if (Math.min(atNear, atFar) <= box.height && Math.max(atNear, atFar) >= 0) return false;
    }
  }
  return true;
}

function inCone(origin: Vec2, direction: Vec2, car: VehicleState, range: number, cone: number): number | null {
  const x = car.x - origin.x, z = car.z - origin.z, distance = Math.hypot(x, z);
  const rangeDistance = car.flight ? Math.hypot(distance, car.flight.altitude) : distance;
  if (distance < .05 || rangeDistance < SEEKER.minimumRange || rangeDistance > range) return null;
  // A large silhouette remains selectable without turning a nearby truck into a giant aim magnet.
  const angularSize = Math.min(.1, vehicleSpec(car).width * .35 / distance);
  return (x * direction.x + z * direction.z) / distance >= Math.cos(cone + angularSize) ? distance : null;
}

export interface LockTransition { acquired: boolean; lost: boolean; targetId: string | null }

/** Stable target hysteresis prevents a passing vehicle from stealing an almost-complete lock. */
export function stepWeaponLock(s: GameState, world: WorldDefinition, lock: WeaponLock, direction: Vec2,
  range: number, dt: number, active: boolean): LockTransition {
  const wasLocked = lock.locked, previousId = lock.targetId;
  const transition = (): LockTransition => ({ acquired: lock.locked && (!wasLocked || previousId !== lock.targetId),
    lost: wasLocked && (!lock.locked || previousId !== lock.targetId), targetId: lock.targetId ?? previousId });
  if (!active || !Number.isFinite(direction.x + direction.z) || Math.hypot(direction.x, direction.z) < .5) {
    clearWeaponLock(lock); return transition();
  }
  const origin = s.foot.cover?.low ? { x: s.player.x, z: s.player.z, y: playerFireHeight(s) } : s.player;
  const visible = (target: VehicleState) => seekerLineOfSight(origin, target, world)
    && (!s.foot.cover || coverCanFire(s) && clearCoverSight(s, s.player, target, world, playerFireHeight(s), (target.flight?.altitude ?? 0) + 1.25));
  let target = lock.targetId ? s.vehicles.find(car => car.id === lock.targetId && hasHeat(car, s.player.vehicleId)) : undefined;
  if (target && inCone(s.player, direction, target, range * 1.06, SEEKER.trackCone) === null) target = undefined;
  if (target && !visible(target)) {
    lock.lostTime += dt; lock.locked = false; lock.occluded = true;
    lock.progress = Math.max(0, lock.progress - dt * .65);
    // Keep the last visible point, never reveal a vehicle's movement through a building.
    if (lock.lostTime < SEEKER.occlusionGrace) return transition();
    target = undefined;
  }
  if (!target) {
    clearWeaponLock(lock);
    let bestScore = Infinity;
    for (const car of s.vehicles) {
      if (!hasHeat(car, s.player.vehicleId)) continue;
      const distance = inCone(s.player, direction, car, range, SEEKER.acquireCone);
      if (distance === null) continue;
      const alignment = ((car.x - s.player.x) * direction.x + (car.z - s.player.z) * direction.z) / distance;
      const score = (1 - alignment) * 80 + distance / range * .15;
      if (score >= bestScore || !visible(car)) continue;
      target = car; bestScore = score;
    }
  }
  if (target) {
    lock.targetId = target.id; lock.x = target.x; lock.z = target.z;
    lock.altitude = target.flight ? target.flight.altitude + 1.25 : undefined;
    lock.distance = Math.hypot(target.x - s.player.x, target.z - s.player.z, target.flight?.altitude ?? 0);
    lock.lostTime = 0; lock.occluded = false;
    lock.progress = Math.min(1, lock.progress + dt / SEEKER.acquireTime);
    lock.locked = lock.progress >= 1;
  }
  return transition();
}

export interface GuidedDirection {
  /** Normalized horizontal heading, preserving the road-seeker turn contract. */
  x: number; z: number; targetId?: string;
  altitude?: number;
  /** Horizontal portion of the missile's speed while climbing or descending. */
  horizontalScale?: number;
}

/** Deliberately arcade steering: limited turns and a short lead make a visible, dodgeable curved flight. */
export function guideRocket(s: GameState, world: WorldDefinition, origin: Vec2, direction: Vec2,
  targetId: string | undefined, speed: number, age: number, dt: number): GuidedDirection {
  if (!targetId) return direction;
  const car = s.vehicles.find(vehicle => vehicle.id === targetId);
  if (!car || !hasHeat(car, s.player.vehicleId) || !seekerLineOfSight(origin, car, world)) return direction;
  const fromY = (origin as Vec2 & { y?: number }).y ?? 1.25;
  const toY = (car.flight?.altitude ?? 0) + 1.25;
  if (age < SEEKER.ignitionTime) return { ...direction, targetId };
  const distance = Math.hypot(car.x - origin.x, car.z - origin.z);
  const lead = Math.min(.55, distance / Math.max(1, speed) * .65);
  let x = car.x + car.vx * lead - origin.x, z = car.z + car.vz * lead - origin.z;
  const length = Math.hypot(x, z);
  // Allocate the same speed between horizontal and vertical travel. Keeping
  // full road speed while capping the climb made steep targets impossible to
  // hit: the missile passed beneath them and immediately lost its lock.
  const horizontal = Math.max(.05, length), heightDelta = toY - fromY;
  const spaceDistance = Math.hypot(horizontal, heightDelta);
  const vertical = car.flight || fromY > 2 ? {
    altitude: fromY + heightDelta * Math.min(1, speed * dt / spaceDistance),
    horizontalScale: horizontal / spaceDistance,
  } : {};
  if (length < .05) return { ...direction, targetId, ...vertical };
  x /= length; z /= length;
  const turn = Math.atan2(direction.x * z - direction.z * x, direction.x * x + direction.z * z);
  // A target that passes behind a missile is lost; missiles cannot orbit indefinitely.
  if (Math.abs(turn) > 2.15) return direction;
  const angle = Math.max(-SEEKER.turnRate * dt, Math.min(SEEKER.turnRate * dt, turn));
  const c = Math.cos(angle), n = Math.sin(angle);
  return { x: direction.x * c - direction.z * n, z: direction.x * n + direction.z * c, targetId, ...vertical };
}
