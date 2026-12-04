import type { RareDefinition } from '../../rare-types';
import type { Script } from '../lines';
import { LE03, LE03_SCRIPT } from './le03';
import { LE07, LE07_SCRIPT } from './le07';
import { LE08, LE08_SCRIPT } from './le08';

/** Story modules beyond the two pilots: each owns its definition and its cue script. */
export const STORY_DEFINITIONS: readonly RareDefinition[] = [LE03, LE07, LE08];
export const STORY_SCRIPTS: Script = { ...LE03_SCRIPT, ...LE07_SCRIPT, ...LE08_SCRIPT };
