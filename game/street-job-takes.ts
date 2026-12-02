/** Boundaries on the clock of each mastered recording, measured in seconds. */
export interface StreetJobTurn { speaker: string; text: string; start: number; end: number }
export const STREET_JOB_TURNS: Record<string, readonly StreetJobTurn[]> = {
  'last-boat': [{ speaker: 'Edie', text: 'That shutter sticks. My brother’s still out there.', start: 0, end: 4.077 }],
  'red-tag': [{ speaker: 'Lena', text: 'Red tags are insulin. The rest is glass.', start: 0, end: 3.752 }],
  'house-rule': [{ speaker: 'Mick', text: 'Bell rings, we fight. Gun comes out, everybody walks.', start: 0, end: 4.459 }],
  'carbon-copy': [{ speaker: 'Nessa', text: 'They paid him twice. I kept both carbons.', start: 0, end: 3.394 }],
  'dead-air': [{ speaker: 'June', text: 'Whatever happens, keep my voice on that dial.', start: 0, end: 3.553 }],
  'night-audit': [{ speaker: 'Ivo', text: 'Room twelve paid cash. Somebody kept the tape.', start: 0, end: 3.659 }],
  'short-count': [{ speaker: 'Kit', text: 'That tin is light. Count it yourself.', start: 0, end: 2.818 }],
  'last-shift': [{ speaker: 'Bo', text: 'My crew’s inside. That gate stays up.', start: 0, end: 3.151 }],
  'white-glove': [{ speaker: 'Vi', text: 'I wore those pearls to my own eviction.', start: 0, end: 2.808 }],
  'cold-type': [{ speaker: 'Sal', text: 'They broke my fingers. You run the press.', start: 0, end: 3.545 }],
};

export const STREET_JOB_FOLEY = new Set(Object.keys(STREET_JOB_TURNS));

export const STREET_TESTIMONY_TURNS: readonly StreetJobTurn[] = [
  { speaker: 'June', text: 'Twenty-six families on my block. Crown wrote “vacant.”', start: 0, end: 4.56 },
  { speaker: 'Mara', text: 'You kept the names?', start: 4.56, end: 6.09 },
  { speaker: 'June', text: 'Every damn one.', start: 6.09, end: 7.811 },
];

export function streetJobRecording(id: string, kind: 'vo' | 'sfx'): string {
  return 'audio/street-jobs/' + id + '-' + kind + '.ogg';
}
