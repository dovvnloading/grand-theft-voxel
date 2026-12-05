import { worldCollisionIndex } from '../navigation';
import { vehicleSpec } from '../vehicle-catalog';
import { brokenStreetPropIds, STREET_DAMAGE_LIMIT, STREET_DAMAGE_TIME_LIMIT, streetPropCatalog, streetPropDefinition,
  type StreetDamageProgress, type StreetDamageRecord, type StreetDamageState, type StreetPropDefinition } from '../street-damage';
import { pointVehicleContact } from './vehicle-footprint';
import type { Collider, DamageSource, GameEvent, GameState, Vec2, VehicleState, ViewBounds, WorldDefinition } from './types';

type Emit = (type: GameEvent['type'], key: string, extra?: Partial<GameEvent>) => void;
export interface StreetPropImpact {
  source: DamageSource;
  damage: number;
  dx: number;
  dz: number;
  strength?: number;
  instigatorId?: string;
}
export interface StreetPropImpactResult {
  hit: boolean;
  /** Includes pieces already broken; collision repair must pass through them. */
  broken: boolean;
  newlyBroken: boolean;
  momentumRetention: number;
  vehicleDamage: number;
}
const MISS: StreetPropImpactResult = Object.freeze({ hit: false, broken: false, newlyBroken: false, momentumRetention: 1, vehicleDamage: 0 });
const GONE: StreetPropImpactResult = Object.freeze({ ...MISS, broken: true });
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const recordIndexes = new WeakMap<StreetDamageState, { revision: number; records: Map<string, StreetDamageRecord> }>();
const hitNotices = new WeakMap<StreetDamageState, Map<string, number>>();
const vehicleContacts = new WeakMap<VehicleState, { tick: number; ids: Set<string> }>();

export function createStreetDamage(progress?: StreetDamageProgress): StreetDamageState {
  return { version: 1, time: progress?.time ?? 0, records: progress?.records.map(record => ({ ...record })) ?? [],
    revision: 0, collisionRevision: 0, nextRepairAt: (progress?.time ?? 0) + 1 };
}
export function snapshotStreetDamage(state: StreetDamageState): StreetDamageProgress {
  return { version: 1, time: state.time, records: state.records.map(record => ({ ...record })) };
}
function recordsFor(state: StreetDamageState): Map<string, StreetDamageRecord> {
  const cache = recordIndexes.get(state); if (cache?.revision === state.revision) return cache.records;
  const records = new Map(state.records.map(record => [record.id, record]));
  recordIndexes.set(state, { revision: state.revision, records }); return records;
}
function ensureState(s: GameState): StreetDamageState { return s.streetDamage ?? (s.streetDamage = createStreetDamage()); }

/** This is the only structural-damage writer. It accepts an exact catalog ID;
 * neither renderer particles nor nearby scenery can manufacture a hit. */
export function impactStreetProp(s: GameState, world: WorldDefinition, id: string, impact: StreetPropImpact, emit: Emit): StreetPropImpactResult {
  const prop = streetPropDefinition(world, id);
  if (!prop || !Number.isFinite(impact.damage) || impact.damage <= 0 || !Number.isFinite(impact.dx) || !Number.isFinite(impact.dz)) return MISS;
  const state = ensureState(s), existing = recordsFor(state).get(id);
  if (existing?.brokenAt !== null && existing !== undefined) return GONE;
  // Incendiary effects weaken timber; electricity is not a structural demolition tool.
  const factor = impact.source === 'electric' ? 0 : impact.source === 'fire' ? prop.material === 'wood' ? .18 : 0
    : impact.source === 'firearm' && prop.material === 'metal' ? .7 : 1;
  const amount = Math.min(prop.maxHealth * 3, impact.damage * factor);
  if (amount <= 0 || !existing && state.records.length >= STREET_DAMAGE_LIMIT) return MISS;
  const length = Math.hypot(impact.dx, impact.dz);
  const direction = length > 1e-6 ? { dx: impact.dx / length, dz: impact.dz / length }
    : { dx: Math.sin(prop.seed), dz: Math.cos(prop.seed) };
  const strength = clamp(Number.isFinite(impact.strength) ? impact.strength! : amount / prop.maxHealth, .05, 1);
  const record: StreetDamageRecord = existing ?? { id, damage: 0, brokenAt: null, lastHitAt: state.time,
    ...direction, strength, seed: prop.seed };
  record.damage = Math.min(1, record.damage + amount / prop.maxHealth);
  record.lastHitAt = state.time;
  Object.assign(record, direction, { strength });
  const broken = record.damage >= 1;
  if (broken) record.brokenAt = state.time;
  if (!existing) state.records.push(record);
  state.revision++;
  if (broken) state.collisionRevision++;
  let notices = hitNotices.get(state); if (!notices) { notices = new Map(); hitNotices.set(state, notices); }
  // Shotgun pellets accumulate normally but do not generate a separate metallic
  // clang for every pellet. A break always produces its own distinct receipt.
  if (broken || state.time - (notices.get(id) ?? -Infinity) >= .16) {
    emit('collision', broken ? 'street_prop_broken' : 'street_prop_hit', {
      x: prop.x, z: prop.z, ref: id, value: strength, text: prop.label,
      impact: { source: impact.source, targetId: id, targetKind: 'world', instigatorId: impact.instigatorId,
        directionX: direction.dx, directionZ: direction.dz, damage: amount, fatal: false, strength },
    });
    notices.set(id, state.time);
  }
  return { hit: true, broken, newlyBroken: broken, momentumRetention: broken ? 1 - prop.resistance : 1, vehicleDamage: 0 };
}

/** Normal points OUT of the fixture toward the vehicle, matching
 * vehicleObstacleContact. normalSpeed is the positive pre-resolution closing
 * speed. The caller applies returned retention/damage and skips static contact
 * correction when broken; this routine never moves or damages the car itself. */
export function impactStreetPropByVehicle(s: GameState, world: WorldDefinition, car: VehicleState, box: Collider,
  normalSpeed: number, normal: { nx: number; nz: number }, emit: Emit): StreetPropImpactResult {
  const prop = streetPropDefinition(world, box.id); if (!prop) return MISS;
  if (s.streetDamage && brokenStreetPropIds(s.streetDamage).has(box.id)) return GONE;
  if (!Number.isFinite(normalSpeed) || normalSpeed < 1.4 || car.flight && car.flight.altitude > 1.2) return MISS;
  let contacts = vehicleContacts.get(car);
  if (contacts?.tick !== s.tick) { contacts = { tick: s.tick, ids: new Set() }; vehicleContacts.set(car, contacts); }
  if (contacts.ids.has(box.id)) return MISS;
  contacts.ids.add(box.id);
  const mass = Math.max(.35, vehicleSpec(car).mass);
  const ratio = normalSpeed * Math.sqrt(mass) / prop.breakSpeed;
  const amount = prop.maxHealth * clamp(ratio * ratio, .015, 3);
  const result = impactStreetProp(s, world, box.id, { source: 'vehicle', damage: amount,
    dx: -normal.nx, dz: -normal.nz, strength: clamp(ratio * .65, .08, 1), instigatorId: car.id }, emit);
  if (!result.newlyBroken) return result;
  return { ...result, momentumRetention: clamp(1 - prop.resistance / Math.sqrt(mass), .48, .97),
    vehicleDamage: clamp(prop.resistance * normalSpeed * 1.5 / Math.sqrt(mass), .25, 12) };
}

/** Parametric segment interval inside a closed footprint. */
function interval(a: Vec2, b: Vec2, box: Collider): [number, number] | null {
  let near = 0, far = 1;
  for (const [origin, delta, center, half] of [[a.x, b.x - a.x, box.x, box.width / 2], [a.z, b.z - a.z, box.z, box.depth / 2]]) {
    if (Math.abs(delta) < 1e-8) { if (origin < center - half || origin > center + half) return null; continue; }
    const first = (center - half - origin) / delta, second = (center + half - origin) / delta;
    near = Math.max(near, Math.min(first, second)); far = Math.min(far, Math.max(first, second));
    if (near > far) return null;
  }
  return [near, far];
}
function visible(world: WorldDefinition, origin: Vec2 & { y?: number }, prop: StreetPropDefinition): boolean {
  const fromY = origin.y ?? .85, toY = Math.max(.2, Math.min(1.1, prop.height * .65));
  for (const box of worldCollisionIndex(world).query(Math.min(origin.x, prop.x), Math.min(origin.z, prop.z),
    Math.max(origin.x, prop.x), Math.max(origin.z, prop.z))) {
    if (box.id === prop.id) continue;
    const span = interval(origin, prop, box); if (!span || span[1] < 1e-5 || span[0] > 1 - 1e-5) continue;
    const loY = Math.min(fromY + (toY - fromY) * span[0], fromY + (toY - fromY) * span[1]);
    const hiY = Math.max(fromY + (toY - fromY) * span[0], fromY + (toY - fromY) * span[1]);
    // Deep water proxies bound movement; they are not an opaque blast wall.
    const height = box.id.startsWith('deep-pool-') || box.id.startsWith('tidal-channel-') ? .025 : box.height;
    if (loY <= height && hiY >= 0) return false;
  }
  return true;
}
function distanceToProp(at: Vec2, prop: Collider): number {
  return Math.hypot(Math.max(0, Math.abs(at.x - prop.x) - prop.width / 2),
    Math.max(0, Math.abs(at.z - prop.z) - prop.depth / 2));
}
/** Visibility is decided for the entire blast before any piece breaks. A broken
 * first crate cannot retroactively expose a second object in the same explosion. */
export function blastStreetProps(s: GameState, world: WorldDefinition, origin: Vec2 & { y?: number }, radius: number,
  damage: number, emit: Emit, instigatorId = 'player'): number {
  if (!Number.isFinite(radius) || radius <= 0 || !Number.isFinite(damage) || damage <= 0) return 0;
  const reach = Math.min(radius, 40), catalog = streetPropCatalog(world);
  const targets = worldCollisionIndex(world).query(origin.x - reach, origin.z - reach, origin.x + reach, origin.z + reach)
    .flatMap(box => {
      const prop = catalog.get(box.id); if (!prop) return [];
      const distance = Math.hypot(distanceToProp(origin, prop), Math.max(0, (origin.y ?? 0) - prop.height));
      return distance < reach && visible(world, origin, prop) ? [{ prop, distance }] : [];
    });
  let hits = 0;
  for (const { prop, distance } of targets) {
    const strength = Math.max(.15, 1 - distance / reach);
    if (impactStreetProp(s, world, prop.id, { source: 'explosion', damage: damage * strength,
      dx: prop.x - origin.x, dz: prop.z - origin.z, strength, instigatorId }, emit).hit) hits++;
  }
  return hits;
}
/** One deliberate close-range swing selects the nearest eligible contact in
 * front of the player. Solid intervening scenery remains cover. */
export function meleeStreetProps(s: GameState, world: WorldDefinition, origin: Vec2, direction: Vec2, range: number,
  damage: number, emit: Emit): StreetPropImpactResult {
  const length = Math.hypot(direction.x, direction.z);
  if (!Number.isFinite(range) || range <= 0 || !Number.isFinite(length) || length <= 1e-6) return MISS;
  const reach = Math.min(range, 4), nx = direction.x / length, nz = direction.z / length;
  const catalog = streetPropCatalog(world);
  const targets = worldCollisionIndex(world).query(origin.x - reach, origin.z - reach, origin.x + reach, origin.z + reach)
    .flatMap(box => {
      const prop = catalog.get(box.id); if (!prop) return [];
      const dx = prop.x - origin.x, dz = prop.z - origin.z, distance = distanceToProp(origin, prop), center = Math.hypot(dx, dz);
      return distance <= reach && (dx * nx + dz * nz) / Math.max(.01, center) > .5 && visible(world, origin, prop)
        ? [{ prop, distance }] : [];
    }).sort((a, b) => a.distance - b.distance || a.prop.id.localeCompare(b.prop.id));
  const target = targets[0];
  return target ? impactStreetProp(s, world, target.prop.id, { source: 'melee', damage, dx: nx, dz: nz,
    strength: Math.min(1, damage / target.prop.maxHealth), instigatorId: 'player' }, emit) : MISS;
}

function safeToRepair(s: GameState, prop: StreetPropDefinition, view?: ViewBounds): boolean {
  const car = s.vehicles.find(vehicle => vehicle.id === s.player.vehicleId), player = car ?? s.player;
  if (Math.hypot(player.x - prop.x, player.z - prop.z) < (view ? 130 : 220)) return false;
  if (view && prop.x + prop.width / 2 >= view.minX - 24 && prop.x - prop.width / 2 <= view.maxX + 24
    && prop.z + prop.depth / 2 >= view.minZ - 24 && prop.z - prop.depth / 2 <= view.maxZ + 24) return false;
  const radius = Math.hypot(prop.width, prop.depth) / 2 + 2;
  if (s.vehicles.some(vehicle => pointVehicleContact(prop, radius, vehicle))) return false;
  if (Object.values(s.protagonists.poses).some(pose => pose.health > 0 && Math.hypot(pose.x - prop.x, pose.z - prop.z) < radius + 2)) return false;
  if (s.animals.actors.some(animal => animal.health > 0 && animal.y < 2 && Math.hypot(animal.x - prop.x, animal.z - prop.z) < radius + 2)) return false;
  return ![...s.peds, ...s.crowd].some(person => person.health > 0 && Math.hypot(person.x - prop.x, person.z - prop.z) < radius + 2);
}
/** Run with actual elapsed simulation time, after movement. Menus and paused
 * frames contribute zero. Maintenance never respawns geometry under an actor. */
export function stepStreetDamage(s: GameState, dt: number, world: WorldDefinition, view?: ViewBounds): void {
  if (!Number.isFinite(dt) || dt <= 0) return;
  const state = ensureState(s);
  state.time = Math.min(STREET_DAMAGE_TIME_LIMIT, state.time + Math.min(dt, .25));
  if (state.time < state.nextRepairAt) return;
  state.nextRepairAt = state.time + 1;
  if (!state.records.length || s.safehouse.inside || s.venue || s.yard || s.recoveryTimer > 0) return;
  const catalog = streetPropCatalog(world), removed = new Set<string>();
  for (const record of state.records) {
    if (removed.size >= 8) break;
    const prop = catalog.get(record.id);
    if (!prop || state.time - record.lastHitAt < prop.repairAfter || !safeToRepair(s, prop, view)) continue;
    removed.add(record.id);
  }
  if (removed.size) {
    if (state.records.some(record => removed.has(record.id) && record.brokenAt !== null)) state.collisionRevision++;
    state.records = state.records.filter(record => !removed.has(record.id)); state.revision++;
    const notices = hitNotices.get(state); for (const id of removed) notices?.delete(id);
  }
}
