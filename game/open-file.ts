import type { OpenFileKind, OpenFileOutcome } from './open-file-types';
/** Bounded, fictional arcade investigation rules. */
export const OPEN_FILE = Object.freeze({
  archive: 12, receipts: 6, vehicles: 8, people: 2, serial: 999_999,
  quietSeconds: 720, recognitionSeconds: 4, recognitionRange: 32,
  graceSeconds: 90, reportGap: 10, retrySeconds: 35,
  stagingNear: 44, stagingFar: 200, acquireRange: 85, sightRange: 110,
  loseSeconds: 24, transferTimeout: 240, handoffSeconds: 120,
  pickupRadius: 2.4, escapeDistance: 38, cruiseSpeed: 10,
  informIntel: 2, informPower: 18, informGrudge: 20, informSuppression: 300,
  modelId: 'marlow-four', carColor: 0x333843,
});
export const OPEN_FILE_INVESTIGATORS = [
  { id: 'nora-vale', name: 'Detective Nora Vale', title: 'Major Crimes · Desk 4', motto: 'A chase ends. The paperwork goes upstairs.' },
  { id: 'ellis-roan', name: 'Detective Ellis Roan', title: 'Special Enquiries · Desk 2', motto: 'Everybody has a name they would rather keep off the record.' },
  { id: 'morgan-voss', name: 'Detective Morgan Voss', title: 'Field Intelligence · Desk 7', motto: 'The useful part is what you know about somebody else.' },
] as const;
/** Public pavement beside the Dispatch Archive, not an interior coordinate. */
export const OPEN_FILE_DEAL = { name: 'The Archive steps', place: 'Municipal Dispatch Archive · west pavement', at: { x: -389.5, z: -415 } };
export const OPEN_FILE_KIND_LABELS: Record<OpenFileKind, string> = {
  robbery: 'Reported robbery', violence: 'Reported violence', gunfire: 'Reported gunfire',
};
export const OPEN_FILE_OUTCOMES: Record<OpenFileOutcome, { title: string; detail: string }> = {
  cold: { title: 'Filed cold', detail: 'Quiet street time exhausted the follow-up. The original record remains.' },
  intercepted: { title: 'Transfer intercepted', detail: 'The field copy disappeared between desks. This investigation is dormant.' },
  informed: { title: 'A name traded', detail: 'Real intelligence changed hands. Your file cooled; the named crew carries the pressure.' },
  custody: { title: 'Custody recorded', detail: 'Arrest settled this investigation. The record stays in the archive.' },
};
export const openFileInvestigator = (id: string) => OPEN_FILE_INVESTIGATORS.find(item => item.id === id);
export const openFileNumber = (id: number): string => `VB-98-${String(id).padStart(5, '0')}`;
