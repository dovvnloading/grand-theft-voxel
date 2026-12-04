/**
 * Mastered long-event performances. Each cue has its own file and the start/end of every
 * spoken turn inside it, in script order. Lines the script marks `written` are captions
 * only and have no turn. A cue without a take still plays as captions.
 */
export interface LongTake { readonly file: string; readonly turns: readonly (readonly [number, number])[] }

export const LONG_VOICE: Readonly<Record<string, LongTake>> = {};

export const longRecording = (cue: string): string => 'audio/long-events/' + cue + '.ogg';
