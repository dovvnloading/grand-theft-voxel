import type { RareDefinition } from '../../rare-types';
import type { Script } from '../lines';
import { LE01, LE01_SCRIPT } from './le01';
import { LE02, LE02_SCRIPT } from './le02';
import { LE03, LE03_SCRIPT } from './le03';
import { LE05, LE05_SCRIPT } from './le05';
import { LE06, LE06_SCRIPT } from './le06';
import { LE07, LE07_SCRIPT } from './le07';
import { LE08, LE08_SCRIPT } from './le08';
import { LE09, LE09_SCRIPT } from './le09';
import { LE10, LE10_SCRIPT } from './le10';
import { LE11, LE11_SCRIPT } from './le11';
import { LE12, LE12_SCRIPT } from './le12';
import { LE13, LE13_SCRIPT } from './le13';
import { LE15, LE15_SCRIPT } from './le15';

/** Story modules beyond the two pilots: each owns its definition and its cue script. */
export const STORY_DEFINITIONS: readonly RareDefinition[] = [LE01, LE02, LE03, LE05, LE06, LE07, LE08, LE09, LE10, LE11, LE12, LE13, LE15];
export const STORY_SCRIPTS: Script = { ...LE01_SCRIPT, ...LE02_SCRIPT, ...LE03_SCRIPT, ...LE05_SCRIPT, ...LE06_SCRIPT, ...LE07_SCRIPT, ...LE08_SCRIPT, ...LE09_SCRIPT, ...LE10_SCRIPT, ...LE11_SCRIPT, ...LE12_SCRIPT, ...LE13_SCRIPT, ...LE15_SCRIPT };
