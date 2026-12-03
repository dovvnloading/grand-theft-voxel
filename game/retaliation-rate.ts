import script from './retaliation-dialogue.json';
import { M03_ENCOUNTER } from './m03-content';
import { YARD } from './m11-yard';
import type { GameState, Vec2 } from './core/types';
import type { NightPropKind } from './night-work';

export type RateCue = keyof typeof script;
export function isRateCue(key: string): key is RateCue { return Object.hasOwn(script, key); }
export function rateLine(key: RateCue) {
  const {speaker, text} = script[key];
  return { speaker, text };
}
const stop = (x:number, z:number, label:string, kind:NightPropKind) => ({x,z,label,kind});
export const DOCK = {
  meeting: stop(162, 59, 'Inez', 'contact'),
  terms: stop(165, 57, 'Lot 4 · unsigned release', 'invoice'),
  staffed: stop(170.2, 36.5, 'Shift entrance', 'gate'),
  south: stop(M03_ENCOUNTER.quietExit.x, 72, 'South service gate', 'gate'),
  front: stop(167, 27.8, 'Artie · front gate', 'bell'),
  cab: stop(YARD.truck.x, YARD.truck.z, 'Crown box truck · lot four', 'lamp'),
  threshold: stop(217.6, 49, 'Loading lip', 'lamp'),
  shops: stop(-40, -158, 'Canal Street Market', 'shutter'),
  clinic: stop(-360, -255, 'Luis · Low Ward Clinic', 'stretcher'),
  exchange: stop(359, -331, 'Roz · Freight Exchange', 'contact'),
  wages: stop(356, -329, 'Pay envelopes', 'cashbox'),
  lease: stop(364, -329, 'Lease ledger', 'invoice'),
} as const;
export type DockStop = keyof typeof DOCK;
export const RATE_STAGES = ['meeting','terms','gate','cab','taking','yard','shops','clinic','exchange','books','done'] as const;
export type RateStage = typeof RATE_STAGES[number];
export type Gate = 'south'|'staffed'|'front';
export interface RateProgress {
  stage: RateStage;
  gate: Gate|null;
  alarm: boolean;
  escaped?: boolean;
  recognized: boolean;
  hurt: string[];
  lane: 'wide'|'short'|null;
  cargo: number;
  crewAboard: number;
  share: 'wages'|'lease'|null;
  handedBack?: boolean;
  maraWait: Vec2;
}
export const newRate = ():RateProgress => ({stage:'meeting', gate:null, alarm:false, recognized:false,
  hurt:[], lane:null, cargo:100, crewAboard:0, share:null, maraWait:{x:163,z:59}});
export const rateAvailable = (s:GameState) => !s.city.freeRoam && s.story.stage==='done' && s.rewardLedger.includes('m10_pay');
export const rateOnFootKian = (s:GameState) => s.retaliation?.stage==='gate' || s.retaliation?.stage==='books'
  || s.retaliation?.stage==='done' && s.retaliation.handedBack===false;
export const freightValue = (q:RateProgress) => Math.round(600 * (.5 + .005 * q.cargo));
export function gateStops(s:GameState):DockStop[] {
  return s.campaign.m03Approach==='quiet' ? ['staffed','south','front'] : ['staffed','front'];
}
