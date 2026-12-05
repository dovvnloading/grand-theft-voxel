import times from './industrial-voice-times.json';
import { INDUSTRIAL_CUES } from './industrial-content';

/** Mastered length of each recorded Deadweight cue, keyed by its stable `ind-…` recording ID. */
const LENGTHS: Readonly<Record<string, number>> = times;

export const industrialRecording = (id: string): string => 'audio/industrial/dialogue/' + id + '.ogg';
export const industrialVoiceLength = (id: string): number | undefined => LENGTHS[id];

/** Every recorded line a job can play: its own scenes plus the shared crane and pickup barks. */
export function industrialJobRecordings(missionId: string): string[] {
  const own = 'ind-' + missionId + '-';
  return INDUSTRIAL_CUES.filter(cue => (cue.id.startsWith(own) || cue.id.startsWith('ind-pickup-')) && LENGTHS[cue.id]).map(cue => cue.id);
}
