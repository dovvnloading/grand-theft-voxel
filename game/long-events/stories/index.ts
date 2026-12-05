import type { RareDefinition } from '../../rare-types';
import type { Script } from '../lines';
import { LE01, LE01_SCRIPT } from './le01';
import { LE02, LE02_SCRIPT } from './le02';
import { LE03, LE03_SCRIPT } from './le03';
import { LE07, LE07_SCRIPT } from './le07';
import { LE08, LE08_SCRIPT } from './le08';

/** Story modules beyond the two pilots: each owns its definition and its cue script. */
export const STORY_DEFINITIONS: readonly RareDefinition[] = [LE01, LE02, LE03, LE07, LE08];
export const STORY_SCRIPTS: Script = { ...LE01_SCRIPT, ...LE02_SCRIPT, ...LE03_SCRIPT, ...LE07_SCRIPT, ...LE08_SCRIPT };
