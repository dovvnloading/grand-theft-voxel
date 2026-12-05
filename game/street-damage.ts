import { sidewalkFixtures } from './sidewalk-fixtures';
import { inheritRegionalAccess } from './regions/world';
import type { Collider, Vec2, WorldDefinition } from './core/types';

/** Only incidental furniture belongs here. Telephones, trees, structural cover,
 * mission equipment and entrances keep their authored lifetime. */
export type StreetPropKind = 'lamp' | 'bin' | 'hydrant' | 'paper' | 'bench' | 'cafe-table' | 'parasol-table'
  | 'bicycle' | 'market-crates' | 'cable-spool' | 'work-stock' | 'service-bin' | 'refuse-pickup';
export type StreetPropMaterial = 'metal' | 'wood' | 'plastic';
export const STREET_DAMAGE_LIMIT = 384;
export const STREET_HYDRANT_SPRAY_SECONDS = 40;
export const STREET_HYDRANT_WET_LINGER_SECONDS = 50;
export const STREET_HYDRANT_WET_GROW_SECONDS = 3;
export const STREET_HYDRANT_WET_RADIUS = 5;
export const STREET_DAMAGE_TIME_LIMIT = 100_000_000;

export interface StreetPropDefinition extends Collider {
  kind: StreetPropKind;
  label: string;
  material: StreetPropMaterial;
  maxHealth: number;
  /** Approximate normal impact speed of a one-tonne car needed to break a pristine piece. */
  breakSpeed: number;
  resistance: number;
  repairAfter: number;
  spraySeconds: number;
  seed: number;
}
export interface StreetDamageRecord {
  id: string;
  /** Normalized accumulated structural damage; one means broken. */
  damage: number;
  brokenAt: number | null;
  lastHitAt: number;
  /** Unit direction from the impact into the prop, used by deterministic presentation. */
  dx: number;
  dz: number;
  strength: number;
  seed: number;
}
export interface StreetDamageProgress { version: 1; time: number; records: StreetDamageRecord[] }
export interface StreetDamageState extends StreetDamageProgress {
  revision: number;
  /** Topology changes only; harmless hits must not rebuild navigation graphs. */
  collisionRevision: number;
  nextRepairAt: number;
}

type Tuning = readonly [label: string, material: StreetPropMaterial, health: number, speed: number, resistance: number, repair: number];
const TUNING: Record<StreetPropKind, Tuning> = {
  lamp: ['Street lamp', 'metal', 105, 11.5, .30, 720],
  bin: ['Litter bin', 'metal', 38, 4.2, .075, 360],
  hydrant: ['Fire hydrant', 'metal', 85, 9.5, .24, 600],
  paper: ['Newspaper box', 'metal', 32, 4.1, .07, 360],
  bench: ['Street bench', 'wood', 58, 6.2, .15, 480],
  'cafe-table': ['Café table', 'wood', 32, 3.8, .06, 360],
  'parasol-table': ['Terrace table', 'wood', 38, 4.1, .075, 420],
  bicycle: ['Parked bicycle', 'metal', 27, 3.5, .045, 360],
  'market-crates': ['Market crates', 'wood', 42, 4.5, .085, 420],
  'cable-spool': ['Cable spool', 'wood', 66, 7.2, .18, 480],
  'work-stock': ['Timber stock', 'wood', 78, 7.8, .21, 540],
  'service-bin': ['Service bin', 'plastic', 33, 4.0, .065, 360],
  'refuse-pickup': ['Refuse pile', 'plastic', 25, 3.4, .045, 300],
};
const DETAIL_KINDS = new Set<StreetPropKind>(['bench', 'cafe-table', 'parasol-table', 'bicycle', 'market-crates',
  'cable-spool', 'work-stock', 'service-bin', 'refuse-pickup']);
const catalogs = new WeakMap<WorldDefinition, ReadonlyMap<string, StreetPropDefinition>>();

/** Stable presentation seeds never consume traffic, combat or narrative randomness. */
export function streetPropSeed(id: string): number {
  let seed = 2166136261;
  for (let i = 0; i < id.length; i++) seed = Math.imul(seed ^ id.charCodeAt(i), 16777619) >>> 0;
  return seed;
}
function definition(box: Collider, kind: StreetPropKind): StreetPropDefinition {
  const [label, material, maxHealth, breakSpeed, resistance, repairAfter] = TUNING[kind];
  return Object.freeze({ id: box.id, x: box.x, z: box.z, width: box.width, depth: box.depth, height: box.height,
    kind, label, material, maxHealth, breakSpeed, resistance, repairAfter,
    spraySeconds: kind === 'hydrant' ? STREET_HYDRANT_SPRAY_SECONDS : 0, seed: streetPropSeed(box.id) });
}
export function streetPropCatalog(world: WorldDefinition): ReadonlyMap<string, StreetPropDefinition> {
  // A physical overlay shares the authored catalog. Scene-only obstacles are never
  // promoted to destructibles by proximity or by a substring in their name.
  const source = streetDamageWorldSource(world);
  const cached = catalogs.get(source); if (cached) return cached;
  const catalog = new Map<string, StreetPropDefinition>();
  if (source.streetFixtures) for (const box of sidewalkFixtures(source.roads).bases) {
    const kind = /^foot-(lamp|bin|hydrant|paper)-/.exec(box.id)?.[1] as StreetPropKind | undefined;
    if (kind) catalog.set(box.id, definition(box, kind));
  }
  for (const box of source.obstacles) {
    const detail = box as Collider & { kind?: string; detailKind?: StreetPropKind };
    if (detail.kind === 'street-detail' && detail.id.startsWith('street-') && detail.detailKind && DETAIL_KINDS.has(detail.detailKind))
      catalog.set(box.id, definition(box, detail.detailKind));
  }
  catalogs.set(source, catalog);
  return catalog;
}
export const streetPropDefinition = (world: WorldDefinition, id: string): StreetPropDefinition | undefined => streetPropCatalog(world).get(id);

/** Enumerable symbol metadata follows existing shallow physical-world wrappers.
 * The source and record always belong to this shift, never to the authored WORLD. */
export const STREET_DAMAGE_WORLD = Symbol('street-damage-world');
export interface StreetDamageWorldMetadata { source: WorldDefinition; state: StreetDamageState }
type DamageWorld = WorldDefinition & { [STREET_DAMAGE_WORLD]?: StreetDamageWorldMetadata };
export const streetDamageWorldMetadata = (world: WorldDefinition): StreetDamageWorldMetadata | undefined => (world as DamageWorld)[STREET_DAMAGE_WORLD];
export const streetDamageWorldSource = (world: WorldDefinition): WorldDefinition => streetDamageWorldMetadata(world)?.source ?? world;
const overlays = new WeakMap<StreetDamageState, WeakMap<WorldDefinition, WorldDefinition>>();
export function withStreetDamageWorld(state: StreetDamageState | undefined, world: WorldDefinition): WorldDefinition {
  if (!state) return world;
  if (streetDamageWorldMetadata(world)?.state === state) return world;
  const source = streetDamageWorldSource(world);
  let versions = overlays.get(state); if (!versions) { versions = new WeakMap(); overlays.set(state, versions); }
  let physical = versions.get(source);
  if (!physical) {
    physical = Object.freeze({ ...source, [STREET_DAMAGE_WORLD]: { source, state } });
    inheritRegionalAccess(source, physical);
    versions.set(source, physical);
  }
  return physical;
}
const brokenIndexes = new WeakMap<StreetDamageState, { revision: number; ids: ReadonlySet<string> }>();
export function brokenStreetPropIds(state: StreetDamageState): ReadonlySet<string> {
  const existing = brokenIndexes.get(state); if (existing?.revision === state.collisionRevision) return existing.ids;
  const ids = new Set(state.records.filter(record => record.brokenAt !== null).map(record => record.id));
  brokenIndexes.set(state, { revision: state.collisionRevision, ids });
  return ids;
}

/** Local spray is a gameplay surface, with a small bounded footprint. */
const sprayCaches = new WeakMap<StreetDamageState, { revision: number; second: number; world: WorldDefinition;
  sprays: { prop: StreetPropDefinition; brokenAt: number }[] }>();
export function streetWaterAt(state: StreetDamageState | undefined, world: WorldDefinition, point: Vec2): number {
  if (!state) return 0;
  const source = streetDamageWorldSource(world), second = Math.floor(state.time);
  let cache = sprayCaches.get(state);
  if (!cache || cache.revision !== state.collisionRevision || cache.second !== second || cache.world !== source) {
    const catalog = streetPropCatalog(source);
    const sprays = state.records.flatMap(record => {
      if (record.brokenAt === null || state.time - record.brokenAt >= STREET_HYDRANT_SPRAY_SECONDS + STREET_HYDRANT_WET_LINGER_SECONDS) return [];
      const prop = catalog.get(record.id);
      return prop?.kind === 'hydrant' ? [{ prop, brokenAt: record.brokenAt }] : [];
    });
    cache = { revision: state.collisionRevision, second, world: source, sprays }; sprayCaches.set(state, cache);
  }
  let water = 0;
  for (const { prop, brokenAt } of cache.sprays) {
    const age = Math.max(0, state.time - brokenAt);
    const radius = STREET_HYDRANT_WET_RADIUS * Math.min(1, age / STREET_HYDRANT_WET_GROW_SECONDS);
    if (radius <= 0) continue;
    const distance = Math.hypot(point.x - prop.x, point.z - prop.z);
    if (distance >= radius) continue;
    const fade = Math.max(0, Math.min(1, (STREET_HYDRANT_SPRAY_SECONDS + STREET_HYDRANT_WET_LINGER_SECONDS - age) / STREET_HYDRANT_WET_LINGER_SECONDS));
    water = Math.max(water, (1 - distance / radius) * fade);
  }
  return water;
}
