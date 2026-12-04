import { ANIMAL_SPECIES } from './animal-catalog';
import type { AnimalState } from './animals';
import type { GameEvent, GameState } from './types';
import type { Protagonist } from '../rare-types';

/** Short, readable combat consequences. Recovery and ordinary healing treat
 * these injuries; they never permanently remove the player's controls. */
interface AnimalInjuryRecord {
  bleedRemaining: number;
  limpRemaining: number;
  tickRemaining: number;
  sourceId: string | null;
  lastHealth: number;
}
export interface AnimalInjuryState extends AnimalInjuryRecord {
  lead: Protagonist;
  /** Only the two playable leads are valid keys. Inactive wounds age without applying offscreen damage. */
  bookmarks: Partial<Record<Protagonist, AnimalInjuryRecord & { savedAt: number }>>;
}
type Emit = (type: GameEvent['type'], key: string, extra?: Partial<GameEvent>) => void;
export function freshAnimalInjury(health = 100, lead: Protagonist = 'mara'): AnimalInjuryState {
  return { bleedRemaining: 0, limpRemaining: 0, tickRemaining: 2, sourceId: null, lastHealth: health, lead, bookmarks: {} };
}
function readRecord(raw: unknown, health: number): AnimalInjuryRecord {
  const result: AnimalInjuryRecord = { bleedRemaining: 0, limpRemaining: 0, tickRemaining: 2, sourceId: null, lastHealth: health };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;
  const value = raw as Record<string, unknown>;
  for (const key of ['bleedRemaining', 'limpRemaining', 'tickRemaining'] as const) {
    const maximum = key === 'tickRemaining' ? 2 : 24;
    if (typeof value[key] === 'number' && Number.isFinite(value[key]) && value[key] >= 0 && value[key] <= maximum) result[key] = value[key];
  }
  if (typeof value.sourceId === 'string' && value.sourceId.length <= 96) result.sourceId = value.sourceId;
  return result;
}
export function restoreAnimalInjury(raw: unknown, health = 100, fallbackLead: Protagonist = 'mara'): AnimalInjuryState {
  const result = { ...freshAnimalInjury(health, fallbackLead), ...readRecord(raw, health) };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;
  const value = raw as Record<string, unknown>;
  if (value.lead === 'mara' || value.lead === 'kian') result.lead = value.lead;
  if (value.bookmarks && typeof value.bookmarks === 'object' && !Array.isArray(value.bookmarks)) {
    const bookmarks = value.bookmarks as Record<string, unknown>;
    for (const lead of ['mara', 'kian'] as const) {
      const rawBookmark = bookmarks[lead];
      if (lead === result.lead || !rawBookmark || typeof rawBookmark !== 'object' || Array.isArray(rawBookmark)) continue;
      const savedAt = (rawBookmark as Record<string, unknown>).savedAt;
      if (typeof savedAt !== 'number' || !Number.isFinite(savedAt) || savedAt < 0 || savedAt > 1e8) continue;
      result.bookmarks[lead] = { ...readRecord(rawBookmark, health), savedAt };
    }
  }
  return result;
}
/** Switch the active view without transferring wounds to another character. */
export function syncAnimalInjury(s: GameState, lead: Protagonist): void {
  const injury = s.animalInjury;
  if (injury.lead === lead) return;
  const bookmarks = { ...injury.bookmarks }, incoming = bookmarks[lead];
  bookmarks[injury.lead] = { ...readRecord(injury, injury.lastHealth), savedAt: s.time };
  delete bookmarks[lead];
  const elapsed = incoming ? Math.max(0, s.time - incoming.savedAt) : 0;
  s.animalInjury = { ...freshAnimalInjury(s.player.health, lead), ...readRecord(incoming, s.player.health), bookmarks };
  s.animalInjury.bleedRemaining = Math.max(0, s.animalInjury.bleedRemaining - elapsed);
  s.animalInjury.limpRemaining = Math.max(0, s.animalInjury.limpRemaining - elapsed);
  if (!s.animalInjury.bleedRemaining && !s.animalInjury.limpRemaining) s.animalInjury.sourceId = null;
  s.animals.revision++;
}
export function clearAnimalInjury(s: GameState): void {
  if (s.animalInjury.bleedRemaining > 0 || s.animalInjury.limpRemaining > 0) s.animals.revision++;
  s.animalInjury = { ...freshAnimalInjury(s.player.health, s.animalInjury.lead), bookmarks: { ...s.animalInjury.bookmarks } };
}
export function recordAnimalInjury(s: GameState, animal: AnimalState, damage: number, emit: Emit): void {
  const species = ANIMAL_SPECIES[animal.speciesId], injury = s.animalInjury;
  const bleeding = damage >= 7 && (species.attackKind === 'bite' || species.attackKind === 'claw');
  const limping = damage >= 12;
  const wasInjured = injury.bleedRemaining > 0 || injury.limpRemaining > 0;
  if (bleeding) injury.bleedRemaining = Math.max(injury.bleedRemaining, animal.rabid ? 16 : 12);
  if (limping) injury.limpRemaining = Math.max(injury.limpRemaining, damage >= 22 ? 16 : 10);
  if (!bleeding && !limping) return;
  injury.sourceId = animal.id; injury.lastHealth = s.player.health;
  s.animals.revision++;
  if (!wasInjured) emit('combat', 'animal_injury', { x: s.player.x, z: s.player.z, ref: animal.id,
    text: bleeding ? 'Bad bite. You are bleeding — reach safety and use a medkit.' : 'Leg injury. Movement is slowed — reach safety and treat the injury.' });
}
export function stepAnimalInjury(s: GameState, dt: number, damage: (amount: number) => number): void {
  const injury = s.animalInjury;
  if (s.player.health > injury.lastHealth + .1) { clearAnimalInjury(s); return; }
  const injured = injury.bleedRemaining > 0 || injury.limpRemaining > 0;
  injury.limpRemaining = Math.max(0, injury.limpRemaining - dt);
  if (injury.bleedRemaining > 0 && s.player.health > 0) {
    injury.bleedRemaining = Math.max(0, injury.bleedRemaining - dt);
    injury.tickRemaining -= dt;
    if (injury.tickRemaining <= 0) { injury.tickRemaining += 2; damage(1); }
  }
  injury.lastHealth = s.player.health;
  if (injured && injury.bleedRemaining === 0 && injury.limpRemaining === 0) {
    injury.sourceId = null; s.animals.revision++;
  }
}
