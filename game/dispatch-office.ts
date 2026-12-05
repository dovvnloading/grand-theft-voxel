import { CAMPAIGN_CONTACTS } from './campaign-content';
import { DENNY_DESK } from './content';
import { chapterNumber, type RegionalProgress } from './regions/chapter';
import { APRON } from './siren-test';

const yard = { name: 'Rook & Venn', clerk: 'Denny', desk: DENNY_DESK };
const bell = {
  name: 'Bell Auto', clerk: 'Tess',
  desk: { x: CAMPAIGN_CONTACTS.tess.x + 1.25, z: CAMPAIGN_CONTACTS.tess.z + .65 },
};

export function dispatchOffice(regional?: RegionalProgress) {
  return regional && chapterNumber(regional) >= 19 ? bell : yard;
}

export function recoveryBay(regional: RegionalProgress | undefined, original: { x: number; z: number }) {
  return dispatchOffice(regional) === bell ? APRON : original;
}

export function yardEvacuating(regional?: RegionalProgress) {
  return !!regional && chapterNumber(regional) === 18;
}
