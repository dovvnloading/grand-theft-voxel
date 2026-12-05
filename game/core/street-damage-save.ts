import { STREET_DAMAGE_LIMIT, STREET_DAMAGE_TIME_LIMIT, streetPropCatalog, type StreetDamageProgress,
  type StreetDamageRecord } from '../street-damage';
import type { WorldDefinition } from './types';

/** Environmental memory is additive to version-one saves. Only exact catalog
 * identities and bounded settled state are accepted; particles are never saved. */
export function readStreetDamage(value: unknown, world: WorldDefinition, fail: (message: string) => never): StreetDamageProgress | undefined {
  if (value === undefined) return;
  const object = (raw: unknown, label: string): Record<string, unknown> => raw !== null && typeof raw === 'object' && !Array.isArray(raw)
    ? raw as Record<string, unknown> : fail(`Invalid street damage ${label}.`);
  const only = (raw: Record<string, unknown>, keys: readonly string[], label: string) => {
    if (Object.keys(raw).some(key => !keys.includes(key))) fail(`Unknown street damage ${label} field.`);
  };
  const number = (raw: unknown, label: string, min: number, max: number): number =>
    typeof raw === 'number' && Number.isFinite(raw) && raw >= min && raw <= max ? raw : fail(`Invalid street damage ${label}.`);
  const data = object(value, 'record');
  only(data, ['version', 'time', 'records'], 'record');
  if (data.version !== 1) fail('Unsupported street damage record.');
  const time = number(data.time, 'clock', 0, STREET_DAMAGE_TIME_LIMIT);
  if (!Array.isArray(data.records) || data.records.length > STREET_DAMAGE_LIMIT) fail('Too many damaged street fixtures.');
  const catalog = streetPropCatalog(world), seen = new Set<string>();
  const records = (data.records as unknown[]).map((raw): StreetDamageRecord => {
    const entry = object(raw, 'fixture');
    only(entry, ['id', 'damage', 'brokenAt', 'lastHitAt', 'dx', 'dz', 'strength', 'seed'], 'fixture');
    if (typeof entry.id !== 'string' || entry.id.length > 160) fail('Invalid damaged fixture identity.');
    const id = entry.id as string, prop = catalog.get(id);
    if (!prop || seen.has(id)) fail('Unknown or duplicate damaged street fixture.');
    seen.add(id);
    const damage = number(entry.damage, 'condition', Number.EPSILON, 1);
    const lastHitAt = number(entry.lastHitAt, 'impact time', 0, time);
    const brokenAt = entry.brokenAt === null ? null : number(entry.brokenAt, 'break time', 0, lastHitAt);
    if ((damage === 1) !== (brokenAt !== null) || brokenAt !== null && Math.abs(brokenAt - lastHitAt) > 1e-6)
      fail('Broken street fixture condition disagrees with its impact time.');
    const dx = number(entry.dx, 'impact direction', -1, 1), dz = number(entry.dz, 'impact direction', -1, 1);
    if (Math.abs(dx * dx + dz * dz - 1) > 1e-4) fail('Invalid damaged fixture direction.');
    const seed = number(entry.seed, 'debris seed', 0, 0xffffffff);
    if (!Number.isInteger(seed) || seed !== prop!.seed) fail('Damaged fixture seed disagrees with its identity.');
    return { id, damage, brokenAt, lastHitAt, dx, dz, seed, strength: number(entry.strength, 'impact strength', .05, 1) };
  });
  return { version: 1, time, records };
}
