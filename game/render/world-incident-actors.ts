import { crimeAppearance } from './crime-actors';
import { worldIncidentActor } from '../core/world-incidents';
import type { GameState } from '../core/types';

type Appearance = ReturnType<typeof crimeAppearance>;
type Wardrobe = NonNullable<Appearance['wardrobe']>;
/** Responder uniforms and muted civilian colors. No teal or gold anywhere (AGENTS.md). */
const CREW: Partial<Record<string, { wardrobe: Wardrobe; color: number }>> = {
  medic: { wardrobe: 'clinic', color: 0x4c5e3f }, firefighter: { wardrobe: 'slicker', color: 0x2e2c2a },
  mechanic: { wardrobe: 'overalls', color: 0x3b4660 }, operator: { wardrobe: 'overalls', color: 0x6b4a3a },
};
const CIVILIAN_COLORS = [0x5b4f47, 0x4a5568, 0x6b5b4b, 0x3f4a3c, 0x5a4a5e, 0x6e6259];
export function worldIncidentLook(state: GameState, id: string): (Appearance & { color: number }) | undefined {
  const actor = worldIncidentActor(state, id);
  if (!actor) return undefined;
  const base = crimeAppearance({ role: 'victim' } as unknown as Parameters<typeof crimeAppearance>[0], id);
  const crew = CREW[actor.role];
  if (crew) return { ...base, variant: 'civilian', wardrobe: crew.wardrobe, color: crew.color };
  const seed = Array.from(id).reduce((hash, letter) => Math.imul(hash, 31) + letter.charCodeAt(0) >>> 0, 23);
  return { ...base, color: CIVILIAN_COLORS[seed % CIVILIAN_COLORS.length] };
}
