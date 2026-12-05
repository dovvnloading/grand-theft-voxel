import { coverAimLine, coverCanFire, playerFireHeight } from './cover';
import { impactStreetProp, blastStreetProps, meleeStreetProps } from './street-damage';
import { WEAPON_CATALOG, WEAPON_ORDER, WEAPONS, type FirearmId, type WeaponId, type WeaponDefinition } from '../weapon-catalog';
import { resolveVehicleModel, vehicleSpec } from '../vehicle-catalog';
import { worldCollisionIndex } from '../navigation';
import { extinguishVehicleFire, repairVehicleDamage, vehicleNeedsRepair } from './vehicle-damage';
import { vehicleComponentAimLine } from './vehicle-component-targeting';
import { streetPropAimLine } from './street-prop-targeting';
import { clearWeaponLock, createWeaponLock, guideRocket, seekerLineOfSight, stepWeaponLock, type WeaponLock } from './weapon-targeting';
import { animalAimLine, animalBody, animalTargets, clearAnimalContact, clearBodyContact, emitAnimalDamage, isAnimalTarget, projectileCoverHeight, projectileCoverDimensions, rayAnimal, type AnimalTarget } from './animal-targeting';
import { clearAnimalInjury } from './animal-injuries';
import type { DamageSource, GameEvent, GameEventType, GameInput, GameState, NpcState, Vec2, VehicleState, WorldDefinition } from './types';

export type { FirearmId, WeaponId } from '../weapon-catalog';
export interface WeaponAmmo { magazine: number; reserve: number }
export interface CombatSnapshot { version?: 2; equipped: WeaponId; ammo: Record<FirearmId, WeaponAmmo>; armor?: number; owned?: FirearmId[] }
export interface CombatProjectile extends Vec2 {
  id: number; weapon: FirearmId; y: number; vx: number; vz: number; vy: number;
  remaining: number; travelled: number; owner: 'player';
  targetId?: string; age?: number;
}
export interface CombatHazard extends Vec2 {
  id: number; weapon: FirearmId; kind: 'fire' | 'smoke'; radius: number; remaining: number; tickTimer: number;
}
export interface CombatStatus {
  targetId: string; targetKind: 'npc' | 'civilian' | 'player' | 'vehicle' | 'animal'; weapon: FirearmId;
  kind: 'burn' | 'stun'; remaining: number; tickTimer: number;
}
export const COMBAT_LIMITS = Object.freeze({ projectiles: 24, hazards: 16, statuses: 64 });
export interface CombatState extends CombatSnapshot {
  /** Seconds left on a semi-automatic press made during the cooldown; it fires when the weapon is ready. */
  shotBuffer?: number;
  owned: FirearmId[];
  armor: number;
  actionTimer: number;
  projectiles: CombatProjectile[];
  hazards: CombatHazard[];
  statuses: CombatStatus[];
  entitySerial: number;
  burstRemaining: number;
  burstTimer: number;
  burstWeapon: FirearmId | null;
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
  /** Presentation and accuracy share the same recovering recoil bloom. Not part of saves. */
  bloom: number;
  aimBlend: number;
  lock: WeaponLock;
}

export type CombatEmit = (type: GameEventType, key: string, extra?: Partial<GameEvent>) => void;
export interface CombatNoise {
  weapon: FirearmId;
  phase: 'swing' | 'throw' | 'discharge' | 'detonation';
}
export interface CombatHooks {
  damageNpc(ped: NpcState, damage: number, dx: number, dz: number, strength: number, source?: DamageSource): void;
  damageCivilian(ped: GameState['crowd'][number], damage: number, dx: number, dz: number, strength: number, source?: DamageSource): void;
  damageVehicle(car: VehicleState, damage: number, dx: number, dz: number, source?: DamageSource, hit?: Vec2 & { y?: number }): void;
  noise(position: Vec2, radius: number, incident?: CombatNoise): void;
  firearmTrace?(weapon: FirearmId, from: Vec2 & { y?: number }, to: Vec2 & { y?: number }): void;
}

export const PROJECTILE_HEIGHT = 1.25;
const ACTOR_RADIUS = .53;
const EPSILON = 1e-8;

export type CombatInventoryProfile = 'starter' | 'complete';
export const STARTER_EQUIPMENT: readonly FirearmId[] = ['sidearm', 'automatic', 'scattergun', 'knife', 'bat', 'medkit', 'repair-kit', 'extinguisher'];
/** Missing ownership belongs to a pre-store save: its entire original inventory remains available. */
export function combatOwns(combat: Pick<CombatSnapshot, 'owned'>, id: WeaponId): boolean {
  return id === 'unarmed' || (combat.owned ?? WEAPON_CATALOG.map(weapon => weapon.id)).includes(id);
}

export function createCombatState(seed = 1998, profile: CombatInventoryProfile = 'complete'): CombatState {
  const owned = profile === 'starter' ? [...STARTER_EQUIPMENT] : WEAPON_CATALOG.map(weapon => weapon.id);
  return {
    owned,
    equipped: 'unarmed', version: 2, armor: 0, actionTimer: 0, projectiles: [], hazards: [], statuses: [], entitySerial: 0,
    burstRemaining: 0, burstTimer: 0, burstWeapon: null,
    ammo: Object.fromEntries(WEAPON_CATALOG.map(weapon => [weapon.id,
      { magazine: owned.includes(weapon.id) ? weapon.magazineSize : 0, reserve: owned.includes(weapon.id) ? weapon.startingReserve : 0 }])) as Record<FirearmId, WeaponAmmo>,
    cooldown: 0, reloadTimer: 0, reloadWeapon: null, attackHeld: false, reloadHeld: false, cycleHeld: false,
    muzzleTimer: 0, hitMarker: 0, rng: ((seed >>> 0) ^ 0xa17c9e3d) >>> 0 || 1, shotSerial: 0,
    bloom: 0, aimBlend: 0, lock: createWeaponLock(),
  };
}

export function snapshotCombat(combat: CombatState): CombatSnapshot {
  return { version: 2, equipped: combat.equipped, ammo: structuredClone(combat.ammo), armor: combat.armor, owned: [...combat.owned] };
}

/** Checkpoint validation is owned by save.ts; transient input and FX never persist. */
export function restoreCombat(snapshot: CombatSnapshot | undefined, seed: number): CombatState {
  const combat = createCombatState(seed);
  if (snapshot) {
    combat.owned = snapshot.owned ? [...snapshot.owned] : combat.owned;
    combat.equipped = snapshot.equipped;
    for (const weapon of WEAPON_CATALOG) if (snapshot.ammo[weapon.id]) combat.ammo[weapon.id] = { ...snapshot.ammo[weapon.id] };
    combat.armor = snapshot.armor ?? 0;
  }
  return combat;
}

export function hasMissingAmmo(combat: CombatState, stowed: readonly string[] = []): boolean {
  return WEAPON_CATALOG.some(weapon => combatOwns(combat, weapon.id) && !stowed.includes(weapon.id) && (combat.ammo[weapon.id].magazine < weapon.magazineSize
    || combat.ammo[weapon.id].reserve < weapon.startingReserve));
}

/** Services restore the authored loadout without removing earned surplus ammo. */
export function refillCombat(combat: CombatState, stowed: readonly string[] = []): void {
  for (const weapon of WEAPON_CATALOG) {
    if (!combatOwns(combat, weapon.id) || stowed.includes(weapon.id)) continue;
    const ammo = combat.ammo[weapon.id];
    ammo.magazine = weapon.magazineSize;
    ammo.reserve = Math.min(weapon.maxReserve, Math.max(ammo.reserve, weapon.startingReserve));
  }
  combat.reloadTimer = 0; combat.reloadWeapon = null;
  clearWeaponLock(combat.lock);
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

export function rayVehicle(origin: Vec2, dx: number, dz: number, car: VehicleState, range: number): RayHit | null {
  const rightX = Math.cos(car.heading), rightZ = Math.sin(car.heading);
  const ox = origin.x - car.x, oz = origin.z - car.z;
  const spec = vehicleSpec(car);
  const hit = rayBox({ x: ox * rightX + oz * rightZ, z: -ox * rightZ + oz * rightX },
    dx * rightX + dz * rightZ, -dx * rightZ + dz * rightX, 0, 0, spec.width / 2, spec.length / 2, range);
  return hit ? { distance: hit.distance,
    normalX: hit.normalX * rightX - hit.normalZ * rightZ,
    normalZ: hit.normalX * rightZ + hit.normalZ * rightX } : null;
}

export function rayActor(origin: Vec2, dx: number, dz: number, actor: Vec2, range: number): RayHit | null {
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
  | { kind: 'animal'; id: string; target: AnimalTarget }
  | { kind: 'civilian'; id: string; target: GameState['crowd'][number] };
export type ShotTrace = ShotTarget & RayHit & Vec2;

/** Clip the horizontal distance interval to a projectile's continuous height sweep. */
export function clipProjectileHeight(fromY: number, toY: number, range: number, bottom: number, top: number): [number, number] | null {
  const rise = toY - fromY;
  if (Math.abs(rise) < EPSILON) return fromY >= bottom && fromY <= top ? [0, range] : null;
  const a = (bottom - fromY) / rise, b = (top - fromY) / rise;
  const near = Math.max(0, Math.min(a, b)), far = Math.min(1, Math.max(a, b));
  return near <= far ? [near * range, far * range] : null;
}

/** The same first physical contact drives damage, decals, tracers and hit feedback. */
export function traceShot(s: GameState, origin: Vec2, dx: number, dz: number, range: number, world: WorldDefinition, ignoreActorId?: string, height = PROJECTILE_HEIGHT, endHeight = height): ShotTrace {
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
  const atHeight = (bottom: number, top: number, intersect: (from: Vec2, limit: number) => RayHit | null): RayHit | null => {
    const span = clipProjectileHeight(height, endHeight, range, bottom, top);
    if (!span || span[0] > nearest.distance) return null;
    const from = { x: origin.x + dx * span[0], z: origin.z + dz * span[0] };
    const hit = intersect(from, Math.min(nearest.distance, span[1]) - span[0]);
    return hit ? { ...hit, distance: hit.distance + span[0] } : null;
  };
  const endX = origin.x + dx * limit, endZ = origin.z + dz * limit;
  const obstacles = worldCollisionIndex(world).query(Math.min(origin.x, endX), Math.min(origin.z, endZ),
    Math.max(origin.x, endX), Math.max(origin.z, endZ));
  for (const obstacle of obstacles) {
    const [width, depth] = projectileCoverDimensions(obstacle, height, endHeight);
    accept({ kind: 'world', id: obstacle.id }, atHeight(0, projectileCoverHeight(obstacle),
      (from, limit) => rayBox(from, dx, dz, obstacle.x, obstacle.z, width / 2, depth / 2, limit)));
  }
  for (const car of s.vehicles) {
    const bottom = car.flight?.altitude ?? 0;
    const top = !car.flight && height === PROJECTILE_HEIGHT && endHeight === height ? Infinity : bottom + resolveVehicleModel(car).visual.height;
    accept({ kind: 'vehicle', id: car.id, target: car }, atHeight(bottom, top, (from, limit) => rayVehicle(from, dx, dz, car, limit)));
  }
  for (const ped of s.peds) {
    if (ped.id === ignoreActorId || ped.health <= 0 || ped.mode === 'riding' || ped.mode === 'safe' || ped.mode === 'downed') continue;
    accept({ kind: 'npc', id: ped.id, target: ped }, atHeight(0, 2.1, (from, limit) => rayActor(from, dx, dz, ped, limit)));
  }
  for (const ped of s.crowd) {
    if (ped.health <= 0) continue;
    accept({ kind: 'civilian', id: ped.id, target: ped }, atHeight(0, 2.1, (from, limit) => rayActor(from, dx, dz, ped, limit)));
  }
  for (const animal of animalTargets(s)) {
    if (animal.id === ignoreActorId || animal.health <= 0) continue;
    const body = animalBody(animal);
    accept({ kind: 'animal', id: animal.id, target: animal }, atHeight(body.bottom, body.top,
      (from, limit) => rayAnimal(from, dx, dz, animal, limit)));
  }
  return nearest;
}

/** All injury routes share the same finite armor resource, including collisions. */
export function applyPlayerDamage(s: GameState, amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0 || s.player.health <= 0) return 0;
  const absorbed = Math.min(s.combat.armor, amount * .7);
  s.combat.armor = Math.max(0, s.combat.armor - absorbed);
  const damage = Math.min(s.player.health, amount - absorbed);
  s.player.health = Math.max(0, s.player.health - damage);
  return damage;
}

export function hasCombatStatus(s: GameState, targetId: string, kind: CombatStatus['kind']): boolean {
  return s.combat.statuses.some(status => status.targetId === targetId && status.kind === kind && status.remaining > 0);
}

/** Smoke obscures sight, not sound or physical projectiles. */
export function smokeBlocksSight(s: GameState, a: Vec2, b: Vec2): boolean {
  const dx = b.x - a.x, dz = b.z - a.z, lengthSq = dx * dx + dz * dz;
  return s.combat.hazards.some(hazard => {
    if (hazard.kind !== 'smoke' || hazard.remaining <= 0) return false;
    const t = lengthSq > EPSILON ? Math.max(0, Math.min(1, ((hazard.x - a.x) * dx + (hazard.z - a.z) * dz) / lengthSq)) : 0;
    return Math.hypot(a.x + t * dx - hazard.x, a.z + t * dz - hazard.z) < hazard.radius;
  });
}

/** Area damage and melee use solid cover, never another pedestrian as cover. */
function coverBlocks(a: Vec2, b: Vec2, world: WorldDefinition): boolean {
  const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
  if (length < EPSILON) return false;
  return worldCollisionIndex(world).query(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z))
    .some(obstacle => obstacle.height >= PROJECTILE_HEIGHT
    && rayBox(a, dx / length, dz / length, obstacle.x, obstacle.z, obstacle.width / 2, obstacle.depth / 2, Math.max(0, length - .03)) !== null);
}

function protectedActor(actor: NpcState): boolean {
  return actor.health <= 0 || actor.mode === 'safe' || actor.mode === 'riding' || actor.mode === 'downed';
}
function effect(weapon: WeaponDefinition, kind: NonNullable<GameEvent['effect']>['kind'],
  p: Vec2, emit: CombatEmit, radius = weapon.blastRadius ?? .8, duration = .45, dx?: number, dz?: number,
  receipt?: Pick<NonNullable<GameEvent['effect']>, 'instigatorId' | 'originX' | 'originZ' | 'muzzleClearance' | 'projectileId'>): void {
  emit('combat', `weapon_${kind}`, { x: p.x, z: p.z, y: (p as Vec2 & { y?: number }).y,
    effect: { kind, weapon: weapon.id, radius, duration, directionX: dx, directionZ: dz, ...receipt } });
}
function statusTarget(s: GameState, status: CombatStatus): (Vec2 & { health: number }) | undefined {
  return status.targetKind === 'player' ? s.player : status.targetKind === 'npc' ? s.peds.find(p => p.id === status.targetId)
    : status.targetKind === 'civilian' ? s.crowd.find(p => p.id === status.targetId)
    : status.targetKind === 'animal' ? animalTargets(s).find(p => p.id === status.targetId) : s.vehicles.find(p => p.id === status.targetId);
}
/** Electrical impairment policy: aircraft are immune. A stun would cut a
 * helicopter's controls mid-air, so it is never applied to an airborne-capable
 * vehicle and no inactive status is advertised. Road vehicles keep their
 * braking stun, and the hit itself still shows its spark. */
function stunImmune(s: GameState, targetId: string, targetKind: CombatStatus['targetKind']): boolean {
  if (targetKind !== 'vehicle') return false;
  const car = s.vehicles.find(other => other.id === targetId);
  return !!car && (!!car.flight || resolveVehicleModel(car).visual.body === 'helicopter');
}
function addStatus(s: GameState, weapon: WeaponDefinition, targetId: string, targetKind: CombatStatus['targetKind'], kind: CombatStatus['kind']): void {
  if (kind === 'stun' && stunImmune(s, targetId, targetKind)) return;
  const duration = weapon.effectDuration ?? (kind === 'stun' ? 3 : 4);
  const existing = s.combat.statuses.find(status => status.targetId === targetId && status.targetKind === targetKind && status.kind === kind);
  if (existing) { existing.remaining = Math.max(existing.remaining, duration); return; }
  if (s.combat.statuses.length >= COMBAT_LIMITS.statuses) s.combat.statuses.shift();
  s.combat.statuses.push({ targetId, targetKind, weapon: weapon.id, kind, remaining: duration, tickTimer: .5 });
}
function reactToStatus(s: GameState, status: CombatStatus): void {
  if (status.kind !== 'stun') return;
  if (status.targetKind === 'npc') {
    const actor = s.peds.find(p => p.id === status.targetId);
    if (!actor || protectedActor(actor)) return;
    actor.stunTimer = Math.max(actor.stunTimer, status.remaining); actor.actionTimer = 0; actor.moving = false;
    if (actor.role === 'guard' || actor.role === 'officer' && actor.mode !== 'retreat') actor.mode = 'stunned';
  } else if (status.targetKind === 'civilian') {
    const actor = s.crowd.find(p => p.id === status.targetId);
    if (!actor || actor.health <= 0) return;
    if (actor.mode !== 'downed') actor.downTime = 0;
    actor.knockdownTimer = Math.max(actor.knockdownTimer, status.remaining); actor.mode = 'downed'; actor.moving = false;
  }
}
function applyStatusHit(s: GameState, weapon: WeaponDefinition, hit: ShotTrace): void {
  if (weapon.effect !== 'stun' && weapon.effect !== 'burn' || hit.kind === 'none' || hit.kind === 'world') return;
  if (hit.target.health <= 0 || hit.kind === 'npc' && protectedActor(hit.target)) return;
  addStatus(s, weapon, hit.id, hit.kind, weapon.effect);
  const status = s.combat.statuses.find(item => item.targetId === hit.id && item.kind === weapon.effect);
  if (status) reactToStatus(s, status);
}
function damagePlayer(s: GameState, amount: number, dx: number, dz: number, source: DamageSource, strength: number, emit: CombatEmit): void {
  if (s.player.health <= 0 || s.recoveryTimer > 0) return;
  const damage = applyPlayerDamage(s, amount);
  if (amount > 0) emit('combat', 'damage_impact', { x: s.player.x, z: s.player.z, value: damage,
    impact: { source, targetId: 'player', targetKind: 'player', instigatorId: 'player', directionX: dx, directionZ: dz,
      damage, fatal: s.player.health <= 0, strength } });
}

function area(s: GameState, weapon: WeaponDefinition, origin: Vec2, world: WorldDefinition, emit: CombatEmit, hooks: CombatHooks,
  damageScale = 1, radius = weapon.blastRadius ?? 4, applyStatuses = true, includePlayer = true): void {
  const blastY = (origin as Vec2 & { y?: number }).y ?? 0;
  const source: DamageSource = weapon.effect === 'burn' ? 'fire' : weapon.effect === 'stun' ? 'electric' : 'explosion';
  const actors = [...s.peds.filter(ped => !protectedActor(ped)).map(target => ({ kind: 'npc' as const, target })),
    ...s.crowd.filter(ped => ped.health > 0).map(target => ({ kind: 'civilian' as const, target })),
    ...animalTargets(s).filter(animal => animal.health > 0).map(target => ({ kind: 'animal' as const, target })),
    ...s.vehicles.filter(car => car.health > 0).map(target => ({ kind: 'vehicle' as const, target }))];
  for (const { kind, target } of actors) {
    const targetY = kind === 'animal' ? animalBody(target as AnimalTarget).centerY
      : kind === 'vehicle' ? (target as VehicleState).flight?.altitude ?? 0 : 0;
    const air = targetY > 2 || blastY > 3;
    const dx = target.x - origin.x, dz = target.z - origin.z, distance = Math.hypot(dx, dz, air || kind === 'animal' ? targetY - blastY : 0);
    const reach = radius + (kind === 'vehicle' ? Math.min(vehicleSpec(target as VehicleState).width, vehicleSpec(target as VehicleState).length) / 2 : .3);
    if (distance > reach || (kind === 'animal' ? !clearAnimalContact(s, world, origin, target as AnimalTarget, Math.max(.12, blastY))
      : air ? !seekerLineOfSight({ ...origin, y: blastY } as Vec2, target, world) : coverBlocks(origin, target, world))) continue;
    const falloff = Math.max(.2, 1 - distance / reach), nx = distance > EPSILON ? dx / distance : 0, nz = distance > EPSILON ? dz / distance : -1;
    const damage = (kind === 'vehicle' ? weapon.vehicleDamage : weapon.damage) * falloff * damageScale;
    const before = target.health;
    if (damage > 0 && weapon.mode === 'projectile') hooks.firearmTrace?.(weapon.id, origin, target);
    if (kind === 'npc') hooks.damageNpc(target as NpcState, damage, nx, nz, weapon.impactStrength * falloff, source);
    else if (kind === 'civilian') hooks.damageCivilian(target as GameState['crowd'][number], damage, nx, nz, weapon.impactStrength * falloff, source);
    else if (kind === 'animal') emitAnimalDamage(s, target.id, damage, source, emit, 'player', { x: nx, z: nz });
    else {
      hooks.damageVehicle(target as VehicleState, damage, nx, nz, source);
      if (damage > 0) emit('combat', 'damage_impact', { x: target.x, z: target.z, y: targetY > 2 ? targetY + 1 : undefined,
        impact: { source, targetId: target.id, targetKind: 'vehicle', instigatorId: 'player', directionX: nx, directionZ: nz,
          damage: before - target.health, fatal: before > 0 && target.health <= 0, strength: weapon.impactStrength * falloff } });
    }
    if (target.health < before) s.combat.hitMarker = .18;
    if (applyStatuses && (weapon.effect === 'burn' || weapon.effect === 'stun') && target.health > 0) {
      addStatus(s, weapon, target.id, kind, weapon.effect); s.combat.hitMarker = .18;
    }
  }
  if (includePlayer && s.player.health > 0) {
    const car = s.vehicles.find(vehicle => vehicle.id === s.player.vehicleId);
    const targetY = car?.flight?.altitude ?? 0, air = targetY > 2 || blastY > 3;
    const dx = s.player.x - origin.x, dz = s.player.z - origin.z, distance = Math.hypot(dx, dz, air ? targetY - blastY : 0);
    if (distance < radius && (air ? seekerLineOfSight({ ...origin, y: blastY } as Vec2, car ?? s.player, world) : !coverBlocks(origin, s.player, world))) {
      damagePlayer(s, weapon.damage * damageScale * Math.max(.2, 1 - distance / radius), dx / (distance || 1), dz / (distance || 1), source, weapon.impactStrength, emit);
      if (applyStatuses && (weapon.effect === 'burn' || weapon.effect === 'stun') && s.player.health > 0)
        addStatus(s, weapon, 'player', 'player', weapon.effect);
    }
  }
  // Evaluate actor cover before the blast changes the street. The prop layer
  // also snapshots its visible targets before removing any of their bodies.
  if (source === 'explosion') blastStreetProps(s, world, origin, radius, weapon.damage * damageScale, emit, 'player');
  for (const status of s.combat.statuses) reactToStatus(s, status);
}

function detonate(s: GameState, projectile: CombatProjectile, world: WorldDefinition, emit: CombatEmit, hooks: CombatHooks): void {
  const weapon = WEAPONS[projectile.weapon];
  if (weapon.effect === 'smoke' || weapon.effect === 'burn') {
    const kind = weapon.effect === 'smoke' ? 'smoke' : 'fire';
    if (s.combat.hazards.length >= COMBAT_LIMITS.hazards) s.combat.hazards.shift();
    s.combat.hazards.push({ id: ++s.combat.entitySerial, weapon: weapon.id, kind, x: projectile.x, z: projectile.z,
      radius: weapon.blastRadius ?? 4, remaining: weapon.effectDuration ?? 6, tickTimer: .5 });
    effect(weapon, kind, projectile, emit, weapon.blastRadius, weapon.effectDuration ?? 6);
  } else effect(weapon, weapon.effect === 'stun' ? 'stun' : 'explosion', projectile, emit);
  if (weapon.effect !== 'smoke') area(s, weapon, projectile, world, emit, hooks);
  hooks.noise(projectile, weapon.noiseRadius, { weapon: weapon.id, phase: 'detonation' });
}

/** Swept movement prevents high-speed rockets tunneling between fixed steps. */
function stepOrdnance(s: GameState, dt: number, world: WorldDefinition, emit: CombatEmit, hooks: CombatHooks): void {
  for (let i = s.combat.projectiles.length - 1; i >= 0; i--) {
    const p = s.combat.projectiles[i], weapon = WEAPONS[p.weapon];
    const previousY = p.y, remainingRange = Math.max(0, weapon.range - p.travelled);
    p.age = (p.age ?? 0) + dt;
    if (weapon.mode === 'projectile') {
      const velocity = Math.hypot(p.vx, p.vz), speed = Math.min(remainingRange / dt,
        (weapon.projectileSpeed ?? 32) * (1 + Math.min(1, p.age / .4) * .18));
      if (velocity > EPSILON) {
        const previousSpeed = Math.hypot(velocity, p.vy);
        const direction = guideRocket(s, world, p, { x: p.vx / velocity, z: p.vz / velocity }, p.targetId, speed, p.age, dt);
        let horizontalScale: number;
        if (direction.altitude !== undefined) {
          p.y = direction.altitude; p.vy = (p.y - previousY) / dt;
          horizontalScale = direction.horizontalScale ?? 1;
        } else {
          // A lost seeker keeps its last flight direction instead of snapping level.
          p.vy = previousSpeed > EPSILON ? p.vy / previousSpeed * speed : 0;
          p.y += p.vy * dt;
          horizontalScale = previousSpeed > EPSILON ? velocity / previousSpeed : 1;
        }
        const horizontalSpeed = speed * horizontalScale;
        p.vx = direction.x * horizontalSpeed; p.vz = direction.z * horizontalSpeed; p.targetId = direction.targetId;
      }
    }
    let distance = Math.min(Math.hypot(p.vx, p.vz) * dt, remainingRange);
    if (weapon.mode === 'projectile' && p.y < .12) {
      const groundFraction = (previousY - .12) / Math.max(EPSILON, previousY - p.y);
      distance *= Math.max(0, Math.min(1, groundFraction)); p.y = .12;
    }
    const hit = distance > EPSILON ? traceShot(s, p, p.vx, p.vz, distance, world, undefined,
      weapon.mode === 'projectile' ? previousY : PROJECTILE_HEIGHT, weapon.mode === 'projectile' ? p.y : PROJECTILE_HEIGHT) : null;
    if (hit && weapon.mode === 'projectile') p.y = previousY + (p.y - previousY) * hit.distance / distance;
    if (hit && weapon.mode === 'projectile') hooks.firearmTrace?.(weapon.id, { x: p.x, z: p.z, y: previousY },
      { ...hit, y: p.y });
    if (hit && hit.kind !== 'none') {
      p.x = hit.x + hit.normalX * .045; p.z = hit.z + hit.normalZ * .045;
      if (weapon.mode === 'projectile' || weapon.fuse === 0 || weapon.effect === 'burn') {
        detonate(s, p, world, emit, hooks); s.combat.projectiles.splice(i, 1); continue;
      }
      // Fused ordnance settles at first contact; it cannot enter or cross cover.
      p.vx = 0; p.vz = 0;
    } else if (hit) { p.x = hit.x; p.z = hit.z; }
    p.travelled += Math.min(remainingRange, weapon.mode === 'projectile'
      ? Math.hypot(hit?.distance ?? distance, p.y - previousY) : hit?.distance ?? distance);
    p.remaining -= dt;
    if (weapon.mode === 'throwable') {
      p.y = Math.max(.12, p.y + p.vy * dt); p.vy -= 12 * dt;
      if (p.y <= .12) { p.vy = 0; p.vx *= Math.exp(-10 * dt); p.vz *= Math.exp(-10 * dt); }
    }
    if (p.travelled >= weapon.range && (weapon.fuse ?? 0) > 0) { p.vx = 0; p.vz = 0; }
    if (p.remaining <= EPSILON || (weapon.fuse ?? 0) === 0 && (p.travelled >= weapon.range || p.y <= .12)
      || p.x <= world.bounds.minX || p.x >= world.bounds.maxX || p.z <= world.bounds.minZ || p.z >= world.bounds.maxZ) {
      detonate(s, p, world, emit, hooks); s.combat.projectiles.splice(i, 1);
    }
  }
  for (let i = s.combat.hazards.length - 1; i >= 0; i--) {
    const hazard = s.combat.hazards[i]; hazard.remaining -= dt; hazard.tickTimer -= dt;
    if (hazard.remaining <= 0) { s.combat.hazards.splice(i, 1); continue; }
    if (hazard.kind === 'fire' && hazard.tickTimer <= EPSILON) {
      hazard.tickTimer += .5; area(s, WEAPONS[hazard.weapon], hazard, world, emit, hooks, .14, hazard.radius, true);
    }
  }
  for (let i = s.combat.statuses.length - 1; i >= 0; i--) {
    const status = s.combat.statuses[i], target = statusTarget(s, status);
    status.remaining -= dt; status.tickTimer -= dt;
    if (!target || target.health <= 0 || status.remaining <= 0 || status.targetKind === 'npc' && protectedActor(target as NpcState)) {
      s.combat.statuses.splice(i, 1); continue;
    }
    reactToStatus(s, status);
    if (status.kind !== 'burn' || status.tickTimer > EPSILON) continue;
    status.tickTimer += .5;
    const damage = 3, strength = .12;
    if (status.targetKind === 'npc') hooks.damageNpc(target as NpcState, damage, 0, -1, strength, 'fire');
    else if (status.targetKind === 'civilian') hooks.damageCivilian(target as GameState['crowd'][number], damage, 0, -1, strength, 'fire');
    else if (status.targetKind === 'animal') emitAnimalDamage(s, status.targetId, damage, 'fire', emit);
    else if (status.targetKind === 'vehicle') hooks.damageVehicle(target as VehicleState, damage, 0, -1, 'fire');
    else damagePlayer(s, damage, 0, -1, 'fire', strength, emit);
  }
}

function aim(s: GameState): Vec2 {
  const length = Math.hypot(s.foot.aimX, s.foot.aimZ);
  return length > EPSILON ? { x: s.foot.aimX / length, z: s.foot.aimZ / length }
    : { x: Math.sin(s.player.heading), z: -Math.cos(s.player.heading) };
}

function melee(s: GameState, weapon: WeaponDefinition, world: WorldDefinition, emit: CombatEmit, hooks: CombatHooks): void {
  const direction = aim(s), halfArc = weapon.meleeArc ?? .55;
  s.player.heading = Math.atan2(direction.x, -direction.z);
  s.combat.actionTimer = Math.max(.22, Math.min(.5, weapon.interval * .65)); s.foot.attackTimer = s.combat.actionTimer;
  effect(weapon, 'melee', s.player, emit, weapon.range, s.combat.actionTimer, direction.x, direction.z);
  const candidates = [...s.peds.filter(p => !protectedActor(p)).map(target => ({ kind: 'npc' as const, target })),
    ...s.crowd.filter(p => p.health > 0).map(target => ({ kind: 'civilian' as const, target })),
    ...animalTargets(s).filter(p => p.health > 0 && animalBody(p).bottom < 1.8).map(target => ({ kind: 'animal' as const, target })),
    ...s.vehicles.filter(p => p.health > 0 && (p.flight?.altitude ?? 0) < 1.8).map(target => ({ kind: 'vehicle' as const, target }))]
    .map(candidate => ({ ...candidate, distance: Math.hypot(candidate.target.x - s.player.x, candidate.target.z - s.player.z) }))
    .sort((a, b) => a.distance - b.distance);
  let accepted = 0;
  for (const { kind, target, distance } of candidates) {
    const dx = target.x - s.player.x, dz = target.z - s.player.z, nx = dx / (distance || 1), nz = dz / (distance || 1);
    const reach = weapon.range + (kind === 'vehicle' ? Math.min(vehicleSpec(target as VehicleState).width, vehicleSpec(target as VehicleState).length) / 2 : .3);
    if (distance > reach || nx * direction.x + nz * direction.z < Math.cos(halfArc)
      || (kind === 'animal' ? !clearAnimalContact(s, world, s.player, target as AnimalTarget)
        : kind === 'vehicle' ? coverBlocks(s.player, target, world)
        // People use the unarmed strike's reachable-contact rule, including vehicles in between (#89).
        : !clearBodyContact(s, world, s.player, target, 1.05, 1.05))) continue;
    const before = target.health;
    const source = weapon.effect === 'stun' ? 'electric' : 'melee';
    if (kind === 'npc') hooks.damageNpc(target as NpcState, weapon.damage, nx, nz, weapon.impactStrength, source);
    else if (kind === 'civilian') hooks.damageCivilian(target as GameState['crowd'][number], weapon.damage, nx, nz, weapon.impactStrength, source);
    else if (kind === 'animal') emitAnimalDamage(s, target.id, weapon.damage, source, emit, 'player', { x: nx, z: nz });
    else {
      hooks.damageVehicle(target as VehicleState, weapon.vehicleDamage, nx, nz, source);
      emit('combat', 'damage_impact', { x: target.x, z: target.z, impact: { source: 'melee', targetId: target.id, targetKind: 'vehicle',
        instigatorId: 'player', directionX: nx, directionZ: nz, damage: before - target.health, fatal: target.health <= 0, strength: weapon.impactStrength } });
    }
    if (target.health < before) s.combat.hitMarker = .18;
    if (weapon.effect === 'stun' && target.health > 0) {
      addStatus(s, weapon, target.id, kind, 'stun');
      effect(weapon, 'stun', target, emit, .6, weapon.effectDuration);
    }
    if (++accepted >= (halfArc > .8 ? 3 : 1)) break;
  }
  if (weapon.effect !== 'stun') meleeStreetProps(s, world, s.player, direction, weapon.range,
    weapon.vehicleDamage, emit);
  hooks.noise(s.player, weapon.noiseRadius, { weapon: weapon.id, phase: 'swing' });
}

function useItem(s: GameState, weapon: WeaponDefinition, world: WorldDefinition, emit: CombatEmit): boolean {
  let changed = false, position: Vec2 = s.player;
  if (weapon.effect === 'heal' && (s.player.health < 100 || s.animalInjury.bleedRemaining > 0 || s.animalInjury.limpRemaining > 0)) {
    s.player.health = Math.min(100, s.player.health + weapon.damage); clearAnimalInjury(s); changed = true;
  }
  else if (weapon.effect === 'armor' && s.combat.armor < 100) { s.combat.armor = Math.min(100, s.combat.armor + weapon.damage); changed = true; }
  else if (weapon.effect === 'repair') {
    const car = s.vehicles.filter(car => car.health > 0 && vehicleNeedsRepair(car) && (car.flight?.altitude ?? 0) < .35 && Math.hypot(car.x - s.player.x, car.z - s.player.z) <= weapon.range
      && !coverBlocks(s.player, car, world) && Math.abs(car.speed) < 1 && Math.hypot(car.vx, car.vz) < 1)
      .sort((a, b) => Math.hypot(a.x - s.player.x, a.z - s.player.z) - Math.hypot(b.x - s.player.x, b.z - s.player.z))[0];
    if (car) { const before = car.health; car.health = Math.min(100, car.health + weapon.damage);
      repairVehicleDamage(car, Math.max(car.health - before, weapon.damage)); position = car; changed = true; }
  } else if (weapon.effect === 'extinguish') {
    const direction = aim(s);
    const inSpray = (p: Vec2) => {
      if ((isAnimalTarget(p) ? animalBody(p).bottom : (p as Vec2 & { flight?: { altitude: number } }).flight?.altitude ?? 0) > 2) return false;
      const dx = p.x - s.player.x, dz = p.z - s.player.z, distance = Math.hypot(dx, dz);
      return distance <= weapon.range && (distance < 1 || (dx * direction.x + dz * direction.z) / distance > .35)
        && (isAnimalTarget(p) ? clearAnimalContact(s, world, s.player, p) : !coverBlocks(s.player, p, world));
    };
    const before = s.combat.hazards.length + s.combat.statuses.length;
    s.combat.hazards = s.combat.hazards.filter(hazard => hazard.kind !== 'fire' || !inSpray(hazard));
    s.combat.statuses = s.combat.statuses.filter(status => status.kind !== 'burn' || !inSpray(statusTarget(s, status) ?? { x: Infinity, z: Infinity }));
    changed = before !== s.combat.hazards.length + s.combat.statuses.length;
    for (const car of s.vehicles) if (inSpray(car) && extinguishVehicleFire(car)) {
      changed = true; emit('vehicle', 'vehicle_extinguished', { x: car.x, z: car.z, ref: car.id });
    }
    if (changed) position = { x: s.player.x + direction.x * 1.5, z: s.player.z + direction.z * 1.5 };
  }
  if (!changed) {
    if (weapon.effect === 'extinguish') {
      const direction = aim(s); s.combat.actionTimer = .12;
      effect(weapon, 'extinguish', s.player, emit, weapon.range, .15, direction.x, direction.z);
      return false;
    }
    emit('combat', 'item_unneeded', { text: weapon.effect === 'repair' ? 'Stand near a damaged, stopped vehicle. Wrecks need yard recovery.'
      : weapon.effect === 'heal' ? 'Health is already full.' : 'Armor is already full.' });
    return false;
  }
  s.combat.actionTimer = .55;
  if (weapon.effect === 'extinguish') {
    const direction = aim(s);
    effect(weapon, 'extinguish', s.player, emit, weapon.range, .55, direction.x, direction.z);
  } else effect(weapon, weapon.effect === 'heal' ? 'heal' : weapon.effect === 'armor' ? 'armor' : 'repair', position, emit, Math.max(.8, weapon.range), .55);
  return true;
}

function beginReload(s: GameState, emit: CombatEmit): boolean {
  const combat = s.combat;
  if (combat.equipped === 'unarmed' || !combatOwns(combat, combat.equipped) || combat.reloadTimer > 0) return false;
  const weapon = WEAPONS[combat.equipped], ammo = combat.ammo[weapon.id];
  if (weapon.mode === 'melee') return false;
  if (ammo.magazine >= weapon.magazineSize || ammo.reserve <= 0) return false;
  combat.reloadWeapon = weapon.id; combat.reloadTimer = weapon.reloadTime;
  combat.burstRemaining = 0; combat.burstWeapon = null;
  clearWeaponLock(combat.lock);
  emit('combat', 'weapon_reload', { x: s.player.x, z: s.player.z, text: `Reloading ${weapon.name}`, value: weapon.reloadTime });
  return true;
}

function equip(s: GameState, next: WeaponId, emit: CombatEmit): void {
  const combat = s.combat;
  if (!combatOwns(combat, next) || combat.equipped === next) return;
  combat.equipped = next; combat.reloadTimer = 0; combat.reloadWeapon = null; combat.muzzleTimer = 0;
  combat.actionTimer = 0; combat.burstRemaining = 0; combat.burstWeapon = null;
  combat.bloom = 0; combat.aimBlend = 0; clearWeaponLock(combat.lock);
  // A weapon swap never bypasses a previous shot's recovery interval.
  combat.cooldown = Math.max(combat.cooldown, .18);
  emit('combat', 'weapon_changed', { text: next === 'unarmed' ? 'Unarmed' : WEAPONS[next].name });
}

interface AggregatedHit { hit: ShotTrace; hitY: number; damage: number; dx: number; dz: number; pellets: number }
function fire(s: GameState, world: WorldDefinition, emit: CombatEmit, hooks: CombatHooks, pointerDistance?: number): void {
  const combat = s.combat;
  if (combat.equipped === 'unarmed' || !combatOwns(combat, combat.equipped)) return;
  const weapon = WEAPONS[combat.equipped];
  const fireHeight = playerFireHeight(s);
  if (!coverCanFire(s) && weapon.mode !== 'utility') return;
  if (weapon.mode === 'utility') {
    combat.cooldown = weapon.interval;
    if (useItem(s, weapon, world, emit)) { combat.ammo[weapon.id].magazine--; combat.shotSerial++; }
    return;
  }
  if (weapon.mode === 'melee') { combat.cooldown = weapon.interval; combat.shotSerial++; melee(s, weapon, world, emit, hooks); return; }
  if (weapon.mode === 'projectile' || weapon.mode === 'throwable') {
    if (combat.projectiles.length >= COMBAT_LIMITS.projectiles) { combat.cooldown = .25; return; }
    const direction = aim(s), speed = weapon.projectileSpeed ?? 16;
    const pitch = weapon.mode === 'projectile' && !combat.lock.locked
      ? (() => { const animal = animalAimLine(s, world, s.player, direction.x, direction.z, weapon.range, fireHeight, pointerDistance);
          return animal.slope ? animal : coverAimLine(s, direction.x, direction.z, weapon.range, pointerDistance); })()
      : { slope: 0 };
    combat.ammo[weapon.id].magazine--; combat.cooldown = weapon.interval; combat.actionTimer = .32; combat.shotSerial++;
    s.player.heading = Math.atan2(direction.x, -direction.z);
    // Sweep to the nozzle before spawning so muzzle placement can never bypass close cover.
    const clearance = traceShot(s, s.player, direction.x, direction.z, weapon.muzzleOffset, world, undefined,
      fireHeight, fireHeight + pitch.slope * weapon.muzzleOffset);
    const launchOffset = Math.max(0, Math.min(weapon.muzzleOffset, clearance.distance - .06));
    const horizontalSpeed = speed / Math.hypot(1, pitch.slope);
    const p: CombatProjectile = { id: ++combat.entitySerial, weapon: weapon.id,
      x: s.player.x + direction.x * launchOffset, z: s.player.z + direction.z * launchOffset,
      y: fireHeight + pitch.slope * launchOffset, vx: direction.x * horizontalSpeed, vz: direction.z * horizontalSpeed,
      vy: weapon.mode === 'throwable' ? 4.2 : pitch.slope * horizontalSpeed,
      remaining: (weapon.fuse ?? 0) > 0 ? weapon.fuse! : weapon.range / speed + .5, travelled: 0, owner: 'player', age: 0,
      targetId: weapon.mode === 'projectile' && combat.lock.locked ? combat.lock.targetId ?? undefined : undefined };
    if (weapon.mode === 'projectile') {
      combat.muzzleTimer = .1; combat.bloom = Math.min(1, combat.bloom + .65); clearWeaponLock(combat.lock);
    }
    combat.projectiles.push(p); effect(weapon, 'launch', p, emit, .4, .32, direction.x, direction.z,
      { instigatorId: 'player', originX: s.player.x, originZ: s.player.z, muzzleClearance: clearance.distance, projectileId: p.id });
    hooks.noise(s.player, weapon.mode === 'throwable' ? 5 : weapon.noiseRadius,
      { weapon: weapon.id, phase: weapon.mode === 'throwable' ? 'throw' : 'discharge' });
    return;
  }
  combat.ammo[weapon.id].magazine--;
  // Preserve the fractional interval remainder so the automatic cadence does not
  // vary with the fixed-step duration, while never bursting after a paused frame.
  combat.cooldown = Math.max(-1 / 20, combat.cooldown) + weapon.interval;
  combat.muzzleTimer = .065; combat.shotSerial++;
  if (weapon.mode === 'beam') combat.actionTimer = .12;
  const aimLength = Math.hypot(s.foot.aimX, s.foot.aimZ);
  const aimX = aimLength > EPSILON ? s.foot.aimX / aimLength : Math.sin(s.player.heading);
  const aimZ = aimLength > EPSILON ? s.foot.aimZ / aimLength : -Math.cos(s.player.heading);
  const origin = { x: s.player.x, z: s.player.z };
  const animalPitch = animalAimLine(s, world, origin, aimX, aimZ, weapon.range, fireHeight, pointerDistance);
  const targetPitch = vehicleComponentAimLine(s, world, origin, aimX, aimZ, weapon.range, fireHeight, pointerDistance,
    animalPitch.slope ? animalPitch : coverAimLine(s, aimX, aimZ, weapon.range, pointerDistance));
  const pitch = streetPropAimLine(world, origin, aimX, aimZ, weapon.range, fireHeight, pointerDistance, targetPitch, line => {
    const hit = traceShot(s, origin, aimX, aimZ, line.range, world, undefined, fireHeight, line.endHeight);
    return { distance: hit.distance, body: hit.kind !== 'world' && hit.kind !== 'none', worldId: hit.kind === 'world' ? hit.id : undefined };
  });
  s.player.heading = Math.atan2(aimX, -aimZ);
  const hits = new Map<string, AggregatedHit>();
  const movement = s.player.moving ? 1 : 0;
  const firingSpread = weapon.spread * (1 - combat.aimBlend * .32)
    * (1 + combat.bloom * (weapon.pellets > 1 ? .35 : 1.1) + movement * .55 + (s.player.sprinting ? .6 : 0))
    + (weapon.category === 'precision' ? movement * .004 + combat.bloom * .0015 : 0);
  for (let pellet = 0; pellet < weapon.pellets; pellet++) {
    // The central scatter pellet preserves aim readability; the outer fan is
    // stratified so one unlucky draw cannot place the whole pattern on one side.
    const spread = weapon.pellets > 1
      ? pellet === 0 ? 0 : ((pellet - 1 + random(combat)) / (weapon.pellets - 1) * 2 - 1) * firingSpread
      : (random(combat) * 2 - 1) * firingSpread;
    const cos = Math.cos(spread), sin = Math.sin(spread);
    const dx = aimX * cos - aimZ * sin, dz = aimX * sin + aimZ * cos;
    const hit = traceShot(s, origin, dx, dz, pitch.range, world, undefined, fireHeight, pitch.endHeight);
    const hitY = fireHeight + pitch.slope * hit.distance;
    hooks.firearmTrace?.(weapon.id, pitch.slope || s.foot.cover?.low ? { ...origin, y: fireHeight } : origin,
      pitch.slope ? { ...hit, y: hitY } : hit);
    if (weapon.mode === 'beam' && pellet === 0) {
      const patch = { x: hit.x + hit.normalX * .05, z: hit.z + hit.normalZ * .05 };
      effect(weapon, 'fire', { x: (origin.x + hit.x) / 2, z: (origin.z + hit.z) / 2 }, emit, Math.min(2, hit.distance / 3), .16, dx, dz);
      if (hit.distance > 1) {
        const existing = combat.hazards.find(hazard => hazard.kind === 'fire' && Math.hypot(hazard.x - patch.x, hazard.z - patch.z) < (weapon.blastRadius ?? 1.3));
        if (existing) existing.remaining = Math.max(existing.remaining, weapon.effectDuration ?? 3.5);
        else {
          if (combat.hazards.length >= COMBAT_LIMITS.hazards) combat.hazards.shift();
          combat.hazards.push({ id: ++combat.entitySerial, weapon: weapon.id, kind: 'fire', ...patch,
            radius: weapon.blastRadius ?? 1.3, remaining: weapon.effectDuration ?? 3.5, tickTimer: .5 });
        }
      }
    }
    const muzzleOffset = Math.min(weapon.muzzleOffset, hit.distance);
    emit('combat', pellet === 0 ? 'weapon_fired' : 'weapon_tracer', {
      x: hit.x, z: hit.z, value: weapon.impactStrength,
      shot: { weapon: weapon.id, instigatorId: 'player', originX: origin.x, originZ: origin.z,
        fromX: origin.x + dx * muzzleOffset, fromZ: origin.z + dz * muzzleOffset,
        ...(pitch.slope || s.foot.cover?.low ? { fromY: fireHeight + pitch.slope * muzzleOffset, toY: hitY } : {}),
        toX: hit.x, toZ: hit.z, hitKind: hit.kind === 'npc' || hit.kind === 'civilian' || hit.kind === 'animal' ? 'flesh'
          : hit.kind === 'vehicle' ? 'metal' : hit.kind === 'world' ? 'concrete' : 'none' },
    });
    if (hit.kind === 'none') continue;
    // People aggregate pellets around their immunity windows. Vehicle parts
    // keep the individual contact so a spread cannot all damage its first tire.
    const key = `${hit.kind}:${hit.id}${hit.kind === 'vehicle' ? `:${pellet}` : ''}`;
    const existing = hits.get(key);
    // Scatter loses effectiveness at its outer range; each victim receives one
    // aggregated hit, so actor immunity windows cannot swallow later pellets.
    const falloff = weapon.pellets > 1 ? 1 - .65 * Math.min(1, hit.distance / weapon.range) : 1 - .2 * Math.min(1, hit.distance / weapon.range);
    const damage = (hit.kind === 'vehicle' ? weapon.vehicleDamage : weapon.damage) * falloff;
    if (existing) { existing.damage += damage; existing.dx += dx; existing.dz += dz; existing.pellets++; }
    else hits.set(key, { hit, hitY, damage, dx, dz, pellets: 1 });
  }
  for (const { hit, hitY, damage, dx, dz, pellets } of hits.values()) {
    const directionLength = Math.hypot(dx, dz), directionX = dx / directionLength, directionZ = dz / directionLength;
    const strength = Math.min(1, weapon.impactStrength * (1 + (pellets - 1) * .12));
    const source: DamageSource = weapon.effect === 'stun' ? 'electric' : weapon.effect === 'burn' ? 'fire' : 'firearm';
    if (hit.kind === 'npc') {
      const before = hit.target.health;
      hooks.damageNpc(hit.target, damage, directionX, directionZ, strength, source);
      if (hit.target.health < before) combat.hitMarker = .18;
    } else if (hit.kind === 'civilian') {
      const before = hit.target.health;
      hooks.damageCivilian(hit.target, damage, directionX, directionZ, strength, source);
      if (hit.target.health < before) combat.hitMarker = .18;
    } else if (hit.kind === 'animal') {
      if (emitAnimalDamage(s, hit.id, damage, source, emit, 'player', { x: directionX, z: directionZ })) combat.hitMarker = .18;
    } else if (hit.kind === 'vehicle' || hit.kind === 'world') {
      const before = hit.kind === 'vehicle' ? hit.target.health : 0;
      if (hit.kind === 'vehicle' && before > 0) hooks.damageVehicle(hit.target, damage, directionX, directionZ, source, { x: hit.x, z: hit.z, y: hitY });
      if (hit.kind === 'world') impactStreetProp(s, world, hit.id, { source, damage,
        dx: directionX, dz: directionZ, strength, instigatorId: 'player' }, emit);
      emit('combat', 'damage_impact', {
        x: hit.x, z: hit.z,
        impact: { source, targetId: hit.id, targetKind: hit.kind, instigatorId: 'player',
          directionX, directionZ, damage: hit.kind === 'vehicle' ? Math.max(0, before - hit.target.health) : 0,
          fatal: hit.kind === 'vehicle' && before > 0 && hit.target.health <= 0,
          strength, normalX: hit.normalX, normalZ: hit.normalZ },
      });
    }
  }
  for (const { hit } of hits.values()) {
    applyStatusHit(s, weapon, hit);
    if (weapon.effect === 'stun' && hit.kind !== 'world' && hit.kind !== 'none') {
      effect(weapon, 'stun', hit, emit, .6, weapon.effectDuration); combat.hitMarker = .18;
    }
  }
  hooks.noise(origin, weapon.noiseRadius, { weapon: weapon.id, phase: 'discharge' });
  combat.bloom = Math.min(1, combat.bloom + (weapon.automatic ? .11 : Math.max(.08, weapon.impactStrength * .4)));
}

/** Called after foot aim updates, before actor movement, exactly once per simulation tick. */
/** How long a semi-automatic press made during the cooldown waits for the weapon (agent-chosen tuning). */
const SHOT_BUFFER = .15;
export function stepCombat(s: GameState, input: GameInput, dt: number, world: WorldDefinition, emit: CombatEmit, hooks: CombatHooks): void {
  if (!Number.isFinite(dt) || dt <= 0) return;
  dt = Math.min(dt, 1 / 20);
  const combat = s.combat;
  combat.lock ??= createWeaponLock();
  combat.bloom = Math.max(0, (Number.isFinite(combat.bloom) ? combat.bloom : 0) - dt * (input.deliberateAim ? 1.15 : .78));
  const aimBlend = Number.isFinite(combat.aimBlend) ? combat.aimBlend : 0;
  combat.aimBlend = aimBlend + ((input.deliberateAim ? 1 : 0) - aimBlend) * (1 - Math.exp(-dt * 12));
  const attack = !!input.attack, reloadPressed = !!input.reload && !combat.reloadHeld;
  const cyclePressed = !!input.weaponCycle && !combat.cycleHeld;
  const attackPressed = attack && !combat.attackHeld;
  const hadCooldown = combat.cooldown > 0;
  combat.cooldown = Math.max(-dt, combat.cooldown - dt);
  combat.muzzleTimer = Math.max(0, combat.muzzleTimer - dt);
  combat.hitMarker = Math.max(0, combat.hitMarker - dt);
  combat.actionTimer = Math.max(0, combat.actionTimer - dt);
  combat.burstTimer = Math.max(-dt, combat.burstTimer - dt);
  combat.attackHeld = attack; combat.reloadHeld = !!input.reload; combat.cycleHeld = !!input.weaponCycle;
  combat.shotBuffer = Math.max(0, (combat.shotBuffer ?? 0) - dt);
  stepOrdnance(s, dt, world, emit, hooks);

  if (s.player.vehicleId || s.player.health <= 0 || s.recoveryTimer > 0) {
    combat.reloadTimer = 0; combat.reloadWeapon = null; combat.burstRemaining = 0; combat.burstWeapon = null; combat.shotBuffer = 0;
    combat.cooldown = Math.max(0, combat.cooldown); combat.aimBlend = 0; clearWeaponLock(combat.lock); return;
  }
  const slot = input.weaponSlot;
  const carried = cyclePressed ? WEAPON_ORDER.filter(id => combatOwns(combat, id) && (id === 'unarmed' || !s.safehouse.stowed.includes(id))) : WEAPON_ORDER;
  const next = Number.isInteger(slot) && slot! >= 0 && slot! < WEAPON_ORDER.length ? WEAPON_ORDER[slot!]
    : cyclePressed ? carried[(carried.indexOf(combat.equipped) + 1) % carried.length] : combat.equipped;
  const stored = next !== 'unarmed' && s.safehouse.stowed.includes(next);
  const unowned = !combatOwns(combat, next);
  if (stored) emit('combat', 'weapon_unavailable', { text: 'Stored in the steel cabinet at Flat 4.' });
  if (unowned && slot !== undefined) emit('combat', 'weapon_unavailable', { text: 'Available at a Brass & Iron weapon store. Find a counter on the city map.' });
  const changed = !stored && !unowned && next !== combat.equipped;
  if (changed) equip(s, next, emit);
  if (!combatOwns(combat, combat.equipped)) equip(s, 'unarmed', emit);

  if (combat.reloadTimer > 0) {
    combat.reloadTimer = Math.max(0, combat.reloadTimer - dt);
    if (combat.reloadTimer === 0 && combat.reloadWeapon) {
      const weapon = WEAPONS[combat.reloadWeapon], ammo = combat.ammo[weapon.id];
      const transfer = Math.min(weapon.magazineSize - ammo.magazine, ammo.reserve);
      ammo.magazine += transfer; ammo.reserve -= transfer; combat.reloadWeapon = null;
      emit('combat', 'weapon_reloaded', { text: `${weapon.name} ready`, x: s.player.x, z: s.player.z });
    }
  }
  if (changed || combat.equipped === 'unarmed' || s.foot.dodgeTimer > 0 || hasCombatStatus(s, 'player', 'stun')) {
    combat.burstRemaining = 0; combat.burstWeapon = null; combat.shotBuffer = 0; combat.cooldown = Math.max(0, combat.cooldown);
    clearWeaponLock(combat.lock); return;
  }
  const seeking = combat.equipped === 'rocket-launcher' && !!input.deliberateAim && combat.reloadTimer <= 0
    && combat.ammo[combat.equipped].magazine > 0;
  const lockChange = stepWeaponLock(s, world, combat.lock, aim(s), WEAPONS[combat.equipped].range, dt, seeking);
  if (lockChange.acquired || lockChange.lost && seeking) emit('combat', lockChange.acquired ? 'weapon_lock_acquired' : 'weapon_lock_lost',
    { ref: lockChange.targetId ?? undefined, x: combat.lock.x, z: combat.lock.z });
  if (reloadPressed) beginReload(s, emit);
  if (!coverCanFire(s)) {
    combat.burstRemaining = 0; combat.burstWeapon = null; clearWeaponLock(combat.lock); return;
  }
  if (combat.burstRemaining > 0 && combat.burstWeapon === combat.equipped && combat.reloadTimer <= 0) {
    if (combat.burstTimer <= EPSILON) {
      const weapon = WEAPONS[combat.equipped];
      if (combat.ammo[weapon.id].magazine > 0) {
        combat.cooldown = 0; fire(s, world, emit, hooks, input.aimDistance);
        combat.burstRemaining--; combat.burstTimer += weapon.burstInterval ?? .08;
      } else { combat.burstRemaining = 0; combat.burstWeapon = null; }
    }
    return;
  }
  const weapon = WEAPONS[combat.equipped];
  if (combat.reloadTimer > 0 || combat.cooldown > EPSILON) {
    // A semi-automatic press just before the weapon is ready is held briefly and fires at readiness.
    // It never shortens the cadence, survives a reload, holster or pause, or repeats from a held trigger.
    if (combat.reloadTimer > 0) combat.shotBuffer = 0;
    else if (attackPressed && !weapon.automatic) combat.shotBuffer = SHOT_BUFFER;
    return;
  }
  const buffered = (combat.shotBuffer ?? 0) > 0; combat.shotBuffer = 0;
  const wantsShot = weapon.automatic ? attack : attackPressed || buffered;
  if (!wantsShot) { combat.cooldown = Math.max(0, combat.cooldown); return; }
  if (weapon.mode !== 'melee' && combat.ammo[weapon.id].magazine <= 0) {
    if (attackPressed) emit('combat', 'weapon_empty', { x: s.player.x, z: s.player.z });
    beginReload(s, emit); combat.cooldown = Math.max(0, combat.cooldown); return;
  }
  // A fresh press should receive a full cadence interval; only continuous fire
  // carries the small overshoot from the preceding simulation tick.
  if (!hadCooldown || !weapon.automatic) combat.cooldown = 0;
  fire(s, world, emit, hooks, input.aimDistance);
  if ((weapon.burstCount ?? 1) > 1) {
    combat.burstRemaining = weapon.burstCount! - 1; combat.burstTimer = weapon.burstInterval ?? .08; combat.burstWeapon = weapon.id;
  }
}
