import { WEAPON_CATALOG, WEAPON_ORDER, WEAPONS, type FirearmId, type WeaponId } from '../weapon-catalog';
import { vehicleSpec } from '../vehicle-catalog';
import type { GameEvent, GameEventType, GameInput, GameState, NpcState, Vec2, VehicleState, WorldDefinition } from './types';

export type { FirearmId, WeaponId } from '../weapon-catalog';
export interface WeaponAmmo { magazine: number; reserve: number }
export interface CombatSnapshot { equipped: WeaponId; ammo: Record<FirearmId, WeaponAmmo> }
export interface CombatState extends CombatSnapshot {
  cooldown: number;
  reloadTimer: number;
  reloadWeapon: FirearmId | null;
  attackHeld: boolean;
  reloadHeld: boolean;
  cycleHeld: boolean;
  muzzleTimer: number;
  hitMarker: number;
  /** Never consume the city's RNG for spread or presentation. */
  rng: number;
  shotSerial: number;
}

export type CombatEmit = (type: GameEventType, key: string, extra?: Partial<GameEvent>) => void;
export interface CombatHooks {
  damageNpc(ped: NpcState, damage: number, dx: number, dz: number, strength: number): void;
  damageCivilian(ped: GameState['crowd'][number], damage: number, dx: number, dz: number, strength: number): void;
  damageVehicle(car: VehicleState, damage: number, dx: number, dz: number): void;
  noise(position: Vec2, radius: number): void;
}

export const PROJECTILE_HEIGHT = 1.25;
const ACTOR_RADIUS = .53;
const EPSILON = 1e-8;

export function createCombatState(seed = 1998): CombatState {
  return {
    equipped: 'unarmed',
    ammo: Object.fromEntries(WEAPON_CATALOG.map(weapon => [weapon.id,
      { magazine: weapon.magazineSize, reserve: weapon.startingReserve }])) as Record<FirearmId, WeaponAmmo>,
    cooldown: 0, reloadTimer: 0, reloadWeapon: null, attackHeld: false, reloadHeld: false, cycleHeld: false,
    muzzleTimer: 0, hitMarker: 0, rng: ((seed >>> 0) ^ 0xa17c9e3d) >>> 0 || 1, shotSerial: 0,
  };
}

export function snapshotCombat(combat: CombatState): CombatSnapshot {
  return { equipped: combat.equipped, ammo: structuredClone(combat.ammo) };
}

/** Checkpoint validation is owned by save.ts; transient input and FX never persist. */
export function restoreCombat(snapshot: CombatSnapshot | undefined, seed: number): CombatState {
  const combat = createCombatState(seed);
  if (snapshot) { combat.equipped = snapshot.equipped; combat.ammo = structuredClone(snapshot.ammo); }
  return combat;
}

export function hasMissingAmmo(combat: CombatState): boolean {
  return WEAPON_CATALOG.some(weapon => combat.ammo[weapon.id].magazine < weapon.magazineSize
    || combat.ammo[weapon.id].reserve < weapon.startingReserve);
}

/** Services restore the authored loadout without removing earned surplus ammo. */
export function refillCombat(combat: CombatState): void {
  for (const weapon of WEAPON_CATALOG) {
    const ammo = combat.ammo[weapon.id];
    ammo.magazine = weapon.magazineSize;
    ammo.reserve = Math.min(weapon.maxReserve, Math.max(ammo.reserve, weapon.startingReserve));
  }
  combat.reloadTimer = 0; combat.reloadWeapon = null;
}

function random(combat: CombatState): number {
  let value = combat.rng || 1;
  value ^= value << 13; value ^= value >>> 17; value ^= value << 5;
  combat.rng = value >>> 0;
  return combat.rng / 0x100000000;
}

interface RayHit { distance: number; normalX: number; normalZ: number }
/** Slab intersection, including parallel rays and an origin already inside cover. */
function rayBox(origin: Vec2, dx: number, dz: number, x: number, z: number, halfW: number, halfL: number, range: number): RayHit | null {
  let near = 0, far = range, normalX = -dx, normalZ = -dz;
  for (const axis of [0, 1]) {
    const p = axis === 0 ? origin.x - x : origin.z - z;
    const direction = axis === 0 ? dx : dz;
    const extent = axis === 0 ? halfW : halfL;
    if (Math.abs(direction) < EPSILON) { if (Math.abs(p) > extent) return null; continue; }
    const first = (-extent - p) / direction, second = (extent - p) / direction;
    const entry = Math.min(first, second), exit = Math.max(first, second);
    if (entry > near) {
      near = entry; normalX = axis === 0 ? -Math.sign(direction) : 0; normalZ = axis === 1 ? -Math.sign(direction) : 0;
    }
    far = Math.min(far, exit);
    if (near > far) return null;
  }
  return far < 0 || near > range ? null : { distance: near, normalX, normalZ };
}

function rayVehicle(origin: Vec2, dx: number, dz: number, car: VehicleState, range: number): RayHit | null {
  const rightX = Math.cos(car.heading), rightZ = Math.sin(car.heading);
  const ox = origin.x - car.x, oz = origin.z - car.z;
  const spec = vehicleSpec(car);
  const hit = rayBox({ x: ox * rightX + oz * rightZ, z: -ox * rightZ + oz * rightX },
    dx * rightX + dz * rightZ, -dx * rightZ + dz * rightX, 0, 0, spec.width / 2, spec.length / 2, range);
  return hit ? { distance: hit.distance,
    normalX: hit.normalX * rightX - hit.normalZ * rightZ,
    normalZ: hit.normalX * rightZ + hit.normalZ * rightX } : null;
}

function rayActor(origin: Vec2, dx: number, dz: number, actor: Vec2, range: number): RayHit | null {
  const ox = actor.x - origin.x, oz = actor.z - origin.z;
  const projection = ox * dx + oz * dz, perpendicularSq = ox * ox + oz * oz - projection * projection;
  const discriminant = ACTOR_RADIUS * ACTOR_RADIUS - perpendicularSq;
  if (discriminant < 0) return null;
  const root = Math.sqrt(discriminant);
  if (projection + root < 0) return null;
  const distance = Math.max(0, projection - root);
  if (distance > range) return null;
  const nx = origin.x + dx * distance - actor.x, nz = origin.z + dz * distance - actor.z;
  const length = Math.hypot(nx, nz);
  return { distance, normalX: length > EPSILON ? nx / length : -dx, normalZ: length > EPSILON ? nz / length : -dz };
}

export type ShotTarget =
  | { kind: 'none'; id: ''; target?: undefined }
  | { kind: 'world'; id: string; target?: undefined }
  | { kind: 'vehicle'; id: string; target: VehicleState }
  | { kind: 'npc'; id: string; target: NpcState }
  | { kind: 'civilian'; id: string; target: GameState['crowd'][number] };
export type ShotTrace = ShotTarget & RayHit & Vec2;

/** The same first physical contact drives damage, decals, tracers and hit feedback. */
export function traceShot(s: GameState, origin: Vec2, dx: number, dz: number, range: number, world: WorldDefinition): ShotTrace {
  const length = Math.hypot(dx, dz);
  if (!Number.isFinite(length) || length < EPSILON || !Number.isFinite(range) || range <= 0) {
    return { kind: 'none', id: '', distance: 0, normalX: 0, normalZ: 0, ...origin };
  }
  dx /= length; dz /= length;
  // Stop at the city boundary without painting a decal on an invisible wall.
  let limit = range;
  if (dx > EPSILON) limit = Math.min(limit, (world.bounds.maxX - origin.x) / dx);
  else if (dx < -EPSILON) limit = Math.min(limit, (world.bounds.minX - origin.x) / dx);
  if (dz > EPSILON) limit = Math.min(limit, (world.bounds.maxZ - origin.z) / dz);
  else if (dz < -EPSILON) limit = Math.min(limit, (world.bounds.minZ - origin.z) / dz);
  limit = Math.max(0, limit);
  let nearest: ShotTrace = { kind: 'none', id: '', distance: limit, x: origin.x + dx * limit, z: origin.z + dz * limit, normalX: 0, normalZ: 0 };
  const accept = (target: ShotTarget, hit: RayHit | null): void => {
    // Solid cover wins ties. Target order never allows shooting through a wall.
    if (!hit || hit.distance >= nearest.distance - EPSILON && nearest.kind !== 'none') return;
    nearest = { ...target, ...hit, x: origin.x + dx * hit.distance, z: origin.z + dz * hit.distance };
  };
  for (const obstacle of world.obstacles) {
    if (obstacle.height < PROJECTILE_HEIGHT) continue;
    accept({ kind: 'world', id: obstacle.id }, rayBox(origin, dx, dz, obstacle.x, obstacle.z, obstacle.width / 2, obstacle.depth / 2, nearest.distance));
  }
  for (const car of s.vehicles) accept({ kind: 'vehicle', id: car.id, target: car }, rayVehicle(origin, dx, dz, car, nearest.distance));
  for (const ped of s.peds) {
    if (ped.health <= 0 || ped.mode === 'riding' || ped.mode === 'safe' || ped.mode === 'downed') continue;
    accept({ kind: 'npc', id: ped.id, target: ped }, rayActor(origin, dx, dz, ped, nearest.distance));
  }
  for (const ped of s.crowd) {
    if (ped.health <= 0) continue;
    accept({ kind: 'civilian', id: ped.id, target: ped }, rayActor(origin, dx, dz, ped, nearest.distance));
  }
  return nearest;
}

function beginReload(s: GameState, emit: CombatEmit): boolean {
  const combat = s.combat;
  if (combat.equipped === 'unarmed' || combat.reloadTimer > 0) return false;
  const weapon = WEAPONS[combat.equipped], ammo = combat.ammo[weapon.id];
  if (ammo.magazine >= weapon.magazineSize || ammo.reserve <= 0) return false;
  combat.reloadWeapon = weapon.id; combat.reloadTimer = weapon.reloadTime;
  emit('combat', 'weapon_reload', { x: s.player.x, z: s.player.z, text: `Reloading ${weapon.name}`, value: weapon.reloadTime });
  return true;
}

function equip(s: GameState, next: WeaponId, emit: CombatEmit): void {
  const combat = s.combat;
  if (combat.equipped === next) return;
  combat.equipped = next; combat.reloadTimer = 0; combat.reloadWeapon = null; combat.muzzleTimer = 0;
  // A weapon swap never bypasses a previous shot's recovery interval.
  combat.cooldown = Math.max(combat.cooldown, .18);
  emit('combat', 'weapon_changed', { text: next === 'unarmed' ? 'Unarmed' : WEAPONS[next].name });
}

interface AggregatedHit { hit: ShotTrace; damage: number; dx: number; dz: number; pellets: number }
function fire(s: GameState, world: WorldDefinition, emit: CombatEmit, hooks: CombatHooks): void {
  const combat = s.combat;
  if (combat.equipped === 'unarmed') return;
  const weapon = WEAPONS[combat.equipped];
  combat.ammo[weapon.id].magazine--;
  // Preserve the fractional interval remainder so the automatic cadence does not
  // vary with the fixed-step duration, while never bursting after a paused frame.
  combat.cooldown = Math.max(-1 / 20, combat.cooldown) + weapon.interval;
  combat.muzzleTimer = .065; combat.shotSerial++;
  const aimLength = Math.hypot(s.foot.aimX, s.foot.aimZ);
  const aimX = aimLength > EPSILON ? s.foot.aimX / aimLength : Math.sin(s.player.heading);
  const aimZ = aimLength > EPSILON ? s.foot.aimZ / aimLength : -Math.cos(s.player.heading);
  const origin = { x: s.player.x, z: s.player.z };
  s.player.heading = Math.atan2(aimX, -aimZ);
  const hits = new Map<string, AggregatedHit>();
  for (let pellet = 0; pellet < weapon.pellets; pellet++) {
    // The central scatter pellet preserves aim readability; the outer fan is
    // stratified so one unlucky draw cannot place the whole pattern on one side.
    const spread = weapon.pellets > 1
      ? pellet === 0 ? 0 : ((pellet - 1 + random(combat)) / (weapon.pellets - 1) * 2 - 1) * weapon.spread
      : (random(combat) * 2 - 1) * weapon.spread;
    const cos = Math.cos(spread), sin = Math.sin(spread);
    const dx = aimX * cos - aimZ * sin, dz = aimX * sin + aimZ * cos;
    const hit = traceShot(s, origin, dx, dz, weapon.range, world);
    const muzzleOffset = Math.min(.65, hit.distance);
    emit('combat', pellet === 0 ? 'weapon_fired' : 'weapon_tracer', {
      x: hit.x, z: hit.z, value: weapon.impactStrength,
      shot: { weapon: weapon.id, fromX: origin.x + dx * muzzleOffset, fromZ: origin.z + dz * muzzleOffset,
        toX: hit.x, toZ: hit.z, hitKind: hit.kind === 'npc' || hit.kind === 'civilian' ? 'flesh'
          : hit.kind === 'vehicle' ? 'metal' : hit.kind === 'world' ? 'concrete' : 'none' },
    });
    if (hit.kind === 'none') continue;
    const key = `${hit.kind}:${hit.id}`;
    const existing = hits.get(key);
    // Scatter loses effectiveness at its outer range; each victim receives one
    // aggregated hit, so actor immunity windows cannot swallow later pellets.
    const falloff = weapon.pellets > 1 ? 1 - .65 * Math.min(1, hit.distance / weapon.range) : 1 - .2 * Math.min(1, hit.distance / weapon.range);
    const damage = (hit.kind === 'vehicle' ? weapon.vehicleDamage : weapon.damage) * falloff;
    if (existing) { existing.damage += damage; existing.dx += dx; existing.dz += dz; existing.pellets++; }
    else hits.set(key, { hit, damage, dx, dz, pellets: 1 });
  }
  for (const { hit, damage, dx, dz, pellets } of hits.values()) {
    const directionLength = Math.hypot(dx, dz), directionX = dx / directionLength, directionZ = dz / directionLength;
    const strength = Math.min(1, weapon.impactStrength * (1 + (pellets - 1) * .12));
    if (hit.kind === 'npc') {
      const before = hit.target.health;
      hooks.damageNpc(hit.target, damage, directionX, directionZ, strength);
      if (hit.target.health < before) combat.hitMarker = .18;
    } else if (hit.kind === 'civilian') {
      const before = hit.target.health;
      hooks.damageCivilian(hit.target, damage, directionX, directionZ, strength);
      if (hit.target.health < before) combat.hitMarker = .18;
    } else if (hit.kind === 'vehicle' || hit.kind === 'world') {
      const before = hit.kind === 'vehicle' ? hit.target.health : 0;
      if (hit.kind === 'vehicle' && before > 0) hooks.damageVehicle(hit.target, damage, directionX, directionZ);
      emit('combat', 'damage_impact', {
        x: hit.x, z: hit.z,
        impact: { source: 'firearm', targetId: hit.id, targetKind: hit.kind, instigatorId: 'player',
          directionX, directionZ, damage: hit.kind === 'vehicle' ? Math.max(0, before - hit.target.health) : 0,
          fatal: hit.kind === 'vehicle' && before > 0 && hit.target.health <= 0,
          strength, normalX: hit.normalX, normalZ: hit.normalZ },
      });
    }
  }
  hooks.noise(origin, weapon.noiseRadius);
}

/** Called after foot aim updates, before actor movement, exactly once per simulation tick. */
export function stepCombat(s: GameState, input: GameInput, dt: number, world: WorldDefinition, emit: CombatEmit, hooks: CombatHooks): void {
  if (!Number.isFinite(dt) || dt <= 0) return;
  dt = Math.min(dt, 1 / 20);
  const combat = s.combat;
  const attack = !!input.attack, reloadPressed = !!input.reload && !combat.reloadHeld;
  const cyclePressed = !!input.weaponCycle && !combat.cycleHeld;
  const attackPressed = attack && !combat.attackHeld;
  const hadCooldown = combat.cooldown > 0;
  combat.cooldown = Math.max(-dt, combat.cooldown - dt);
  combat.muzzleTimer = Math.max(0, combat.muzzleTimer - dt);
  combat.hitMarker = Math.max(0, combat.hitMarker - dt);
  combat.attackHeld = attack; combat.reloadHeld = !!input.reload; combat.cycleHeld = !!input.weaponCycle;

  if (s.player.vehicleId || s.player.health <= 0 || s.recoveryTimer > 0) {
    combat.reloadTimer = 0; combat.reloadWeapon = null; combat.cooldown = Math.max(0, combat.cooldown); return;
  }
  const slot = input.weaponSlot;
  const next = Number.isInteger(slot) && slot! >= 0 && slot! < WEAPON_ORDER.length ? WEAPON_ORDER[slot!]
    : cyclePressed ? WEAPON_ORDER[(WEAPON_ORDER.indexOf(combat.equipped) + 1) % WEAPON_ORDER.length] : combat.equipped;
  const changed = next !== combat.equipped;
  if (changed) equip(s, next, emit);

  if (combat.reloadTimer > 0) {
    combat.reloadTimer = Math.max(0, combat.reloadTimer - dt);
    if (combat.reloadTimer === 0 && combat.reloadWeapon) {
      const weapon = WEAPONS[combat.reloadWeapon], ammo = combat.ammo[weapon.id];
      const transfer = Math.min(weapon.magazineSize - ammo.magazine, ammo.reserve);
      ammo.magazine += transfer; ammo.reserve -= transfer; combat.reloadWeapon = null;
      emit('combat', 'weapon_reloaded', { text: `${weapon.name} ready`, x: s.player.x, z: s.player.z });
    }
  }
  if (changed || combat.equipped === 'unarmed' || s.foot.dodgeTimer > 0) { combat.cooldown = Math.max(0, combat.cooldown); return; }
  if (reloadPressed) beginReload(s, emit);
  if (combat.reloadTimer > 0 || combat.cooldown > EPSILON) return;
  const weapon = WEAPONS[combat.equipped];
  const wantsShot = weapon.automatic ? attack : attackPressed;
  if (!wantsShot) { combat.cooldown = Math.max(0, combat.cooldown); return; }
  if (combat.ammo[weapon.id].magazine <= 0) {
    if (attackPressed) emit('combat', 'weapon_empty', { x: s.player.x, z: s.player.z });
    beginReload(s, emit); combat.cooldown = Math.max(0, combat.cooldown); return;
  }
  // A fresh press should receive a full cadence interval; only continuous fire
  // carries the small overshoot from the preceding simulation tick.
  if (!hadCooldown || !weapon.automatic) combat.cooldown = 0;
  fire(s, world, emit, hooks);
}
