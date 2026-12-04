import type { RareDefinition } from '../../rare-types';
import type { Script } from '../lines';
import { LE03, LE03_SCRIPT } from './le03';

/** Story modules beyond the two pilots: each owns its definition and its cue script. */
export const STORY_DEFINITIONS: readonly RareDefinition[] = [LE03];
export const STORY_SCRIPTS: Script = { ...LE03_SCRIPT };
