import type { CivicFamily, CivicProgress } from './civic-types';
const FAMILIES: readonly CivicFamily[] = ['sanitation', 'signal-repair', 'traffic-stop', 'ambulance'];
/** Legacy or malformed director data starts fresh without rejecting a campaign. */
export function readCivicServices(value: unknown): CivicProgress | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const source = value as Record<string, unknown>;
  const count = (value: unknown, maximum: number, integer = false): value is number => typeof value === 'number'
    && Number.isFinite(value) && value >= 0 && value <= maximum && (!integer || Number.isInteger(value));
  if (!count(source.rng, 0xffffffff, true) || !count(source.serial, 999_999, true)
    || !count(source.cooldown, 10_000) || !count(source.transitCooldown, 10_000) || !count(source.completed, 999_999, true)
    || !Array.isArray(source.recent) || source.recent.length > 4 || !source.recent.every(family => FAMILIES.includes(family as CivicFamily))) return undefined;
  return { rng: source.rng, serial: source.serial, cooldown: source.cooldown, transitCooldown: source.transitCooldown,
    recent: [...source.recent] as CivicFamily[], completed: source.completed };
}
