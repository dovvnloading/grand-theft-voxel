import type { Vec2 } from './core/types';
import type { AtlasCategory } from './atlas-catalog';

export type AtlasDomain = 'mainland' | 'saltwind' | 'far-shore';
export interface AtlasSavedPin { id: string; name: string; position: Vec2; domain: AtlasDomain }
export interface AtlasPreferences {
  version: 1;
  favorites: string[];
  pins: AtlasSavedPin[];
  category: AtlasCategory | 'all' | 'saved';
}
const KEY = 'low-water:atlas:v1';
export const ATLAS_PIN_LIMIT = 24;
const categories = new Set(['all', 'saved', 'story', 'services', 'shops', 'travel', 'activities', 'personal']);
const domains = new Set(['mainland', 'saltwind', 'far-shore']);
const fresh = (): AtlasPreferences => ({ version: 1, favorites: [], pins: [], category: 'all' });

/** This small travel notebook is independent of campaign checkpoints and rewards. */
export function readAtlasPreferences(): AtlasPreferences {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw || raw.length > 32_000) return fresh();
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== 'object' || !('version' in data) || data.version !== 1) return fresh();
    const value = data as Record<string, unknown>, preferences = fresh();
    if (typeof value.category === 'string' && categories.has(value.category)) preferences.category = value.category as AtlasPreferences['category'];
    if (Array.isArray(value.favorites)) preferences.favorites = [...new Set(value.favorites.filter(
      (id): id is string => typeof id === 'string' && id.length > 0 && id.length < 160,
    ))].slice(0, 80);
    if (Array.isArray(value.pins)) for (const rawPin of value.pins.slice(0, ATLAS_PIN_LIMIT)) {
      if (!rawPin || typeof rawPin !== 'object') continue;
      const pin = rawPin as Record<string, unknown>, point = pin.position as Partial<Vec2> | undefined;
      if (typeof pin.id !== 'string' || !/^pin-[a-z0-9-]{1,70}$/.test(pin.id)
        || typeof pin.name !== 'string' || !pin.name.trim() || pin.name.length > 60
        || typeof pin.domain !== 'string' || !domains.has(pin.domain)
        || !point || !Number.isFinite(point.x) || !Number.isFinite(point.z)
        || Math.abs(point.x!) > 20_000 || Math.abs(point.z!) > 20_000
        || preferences.pins.some(existing => existing.id === pin.id)) continue;
      preferences.pins.push({ id: pin.id, name: pin.name, domain: pin.domain as AtlasDomain, position: { x: point.x!, z: point.z! } });
    }
    return preferences;
  } catch { return fresh(); }
}

/** A failed browser write keeps the notebook usable for this session. */
export function writeAtlasPreferences(preferences: AtlasPreferences): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(preferences)); return true; }
  catch { return false; }
}
