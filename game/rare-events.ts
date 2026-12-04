import { MARA_RARE_EVENTS } from './rare-mara';
import { COUNTY_RARE_EVENTS } from './rare-county';
import type { RareDefinition, RareId } from './rare-types';

export const RARE_EVENTS: readonly RareDefinition[] = [...MARA_RARE_EVENTS, ...COUNTY_RARE_EVENTS];
export const rareDefinition = (id: RareId | string): RareDefinition | undefined => RARE_EVENTS.find(event => event.id === id);
