import type { Vec2 } from './core/types';
import { WORK_YARDS } from './county-businesses';

export const COUNTY_SITES = {
  sketch: { x: 779, z: -338 },
  stone: { x: 764, z: -361 },
  culvert: { x: 800, z: -366 },
  minutes: { x: 1576, z: -362 },
  lunch: { x: 1516, z: -332 },
  roster: { x: 1527, z: -310 },
  tower: { x: 1474, z: -303 },
  paddock: { x: 1275, z: -112 },
} satisfies Record<string, Vec2>;

export const SURVEY_STAGES = ['available', 'sketch', 'stone', 'culvert', 'matched', 'filed'] as const;
export type SurveyStage = typeof SURVEY_STAGES[number];
export const surveyActive = (stage:SurveyStage) => stage !== 'available' && stage !== 'filed';

export const RESERVED_LOTS = [
  ...WORK_YARDS,
  { x: 808, z: -339, width: 167, depth: 78 },
  { x: 1062, z: -512, width: 124, depth: 28 },
  { x: 1241, z: -114, width: 121, depth: 54 },
  { x: 1547, z: -338, width: 171, depth: 96 },
];
export const countyYard = (p:Vec2) => RESERVED_LOTS.some(lot =>
  Math.abs(p.x-lot.x) < lot.width/2 && Math.abs(p.z-lot.z) < lot.depth/2);

export const HERON_YARD = { west: 752, east: 807, back: -367 };
export const STOCK_PEN = { west: 1256, east: 1299, north: -128, south: -96 };
