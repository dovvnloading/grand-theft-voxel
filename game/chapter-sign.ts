import { isLongId, type LongId, type RareId } from './rare-types';
import type { Sign } from './ui-art';

/** A discovered chapter keeps its cover mark in the journal, on the street and in the atlas. */
const chapterSigns: Record<LongId, Sign> = {
  LE01: 'chapter-ribbon', LE02: 'chapter-pier', LE03: 'chapter-chair', LE04: 'chapter-bulb',
  LE05: 'chapter-garage', LE06: 'chapter-freight', LE07: 'chapter-bell', LE08: 'chapter-hazard',
  LE09: 'chapter-table', LE10: 'chapter-monument', LE11: 'chapter-stage', LE12: 'chapter-jackpot',
  LE13: 'chapter-lantern', LE14: 'chapter-coach', LE15: 'chapter-orchard',
};

export const encounterSign = (id: RareId): Sign => isLongId(id) ? chapterSigns[id] : 'companion';
