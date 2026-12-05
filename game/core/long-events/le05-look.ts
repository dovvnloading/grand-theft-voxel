import type { RareMemory } from '../../rare-types';
import type { GameState } from '../types';

/**
 * LE05's one event car and the donated parts the renderer hangs on it. Kept apart from the story module, with
 * type-only imports, so the renderer can read it without loading the long-event registry.
 */
export const LE05_CAR = 'rare-le05-car';

/**
 * door|panel|stencil|filler, from the story's own facts: Petra's grey first-car door (or a plain one after the
 * sale strips it), Mirek's aluminium rear quarter (or primer before it is fitted and after it goes back to him),
 * his old stencil, and a mended filler patch.
 */
export function le05Look(s: GameState): string {
  const record = s.rare.records.LE05;
  const m: RareMemory | undefined = s.rare.active?.id === 'LE05' ? s.rare.active : record?.long?.suspended ?? record;
  if (!m) return 'grey|primer||';
  const detail = m.text.detail ?? '';
  const door = m.flags.partsOff && detail !== 'door' ? 'plain' : 'grey';
  const panel = !m.flags.panelOn || m.flags.panelBack || m.flags.partsOff && detail !== 'stencil' ? 'primer' : 'alu';
  return [door, panel, panel === 'alu' && detail === 'stencil' ? 'stencil' : '', detail === 'plain' ? 'filler' : ''].join('|');
}
