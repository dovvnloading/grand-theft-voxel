/** Script line helpers shared by every long-event story module. */
export interface LongLine { speaker: string; text: string; written?: boolean }
export type Script = Record<string, readonly LongLine[]>;
/** A spoken line: recorded, and captioned while it plays. */
export const l = (speaker: string, text: string): LongLine => ({ speaker, text });
/** A written notice: captioned only, never recorded. */
export const notice = (speaker: string, text: string): LongLine => ({ speaker, text, written: true });
