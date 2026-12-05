import type { GameState, Vec2 } from './core/types';
import { PLACES, storyJob } from './people-like-us';
import { TEST_DONE } from './siren-test';

export const FRIDAY = {
  phone: { x: 42, z: 41.5 },
  visitorParking: { x: 351, z: -331 },
  roz: { x: 350, z: -343 },
  worker: { x: 363, z: -340 },
  desk: { x: 353, z: -341 },
  lift: { id: 'friday-lift', model: 'quay-forklift', x: 350, z: -349, heading: Math.PI / 2 },
  van: { id: 'friday-buyer', model: 'union-panel', x: 373, z: -349, heading: Math.PI / 2 },
  crate: { x: 357, z: -349, heading: Math.PI / 2 },
  practice: { x: 367, z: -355 },
  practiceCard: { x: 347, z: -354 },
  sill: .76,
  deckWidth: 1.72,
  deckLength: 1.35,
  pocketHeight: .15,
  width: 1.46,
  length: 1.32,
} as const;

export type FridayStage = 'offer' | 'travel' | 'load' | 'settle' | 'done' | 'practice';
export type FridayPayee = 'worker' | 'roz';
export interface FridayState {
  stage: FridayStage;
  chapterEntry: boolean;
  payee: FridayPayee | null;
  soldCondition: number | null;
  leftBay: boolean;
  iouPaid: boolean;
  forks: number;
  load: Vec2 & { heading: number; height: number; condition: number; attached: boolean };
  lift: Vec2 & { heading: number; health: number };
  buyer: Vec2 & { heading: number };
}
export const freshFriday = (chapterEntry=false):FridayState => ({
  stage:'offer',chapterEntry,payee:null,soldCondition:null,leftBay:false,iouPaid:false,forks:0,
  load:{...FRIDAY.crate,height:0,condition:100,attached:false},
  lift:{x:FRIDAY.lift.x,z:FRIDAY.lift.z,heading:FRIDAY.lift.heading,health:100},
  buyer:{x:FRIDAY.van.x,z:FRIDAY.van.z,heading:FRIDAY.van.heading},
});
export const fridayBusy=(s:GameState)=>!!s.friday && s.friday.stage!=='offer' && s.friday.stage!=='done';
export const fridayHandling=(s:GameState)=>s.friday?.stage==='load'||s.friday?.stage==='practice';
export const drivingFridayLift=(s:GameState)=>fridayHandling(s)&&s.player.vehicleId===FRIDAY.lift.id;
export const fridayPhone=(s:GameState):Vec2=>s.story.mercer==='moved'?{x:PLACES.counter.x+6.5,z:PLACES.counter.z}:FRIDAY.phone;
export const fridayTicket=(s:GameState):Vec2=>{
  const lift=s.vehicles.find(v=>v.id===FRIDAY.lift.id)??s.friday?.lift??FRIDAY.lift;
  const x=Math.cos(lift.heading),z=Math.sin(lift.heading);
  const side=(s.player.x-lift.x)*x+(s.player.z-lift.z)*z>=0?1:-1;
  return {x:lift.x+side*x*2,z:lift.z+side*z*2};
};
export const fridayRequired=(s:GameState)=>s.campaign.m03Complete && !s.city.freeRoam && !s.friday?.chapterEntry && !s.friday?.payee && s.story.stage==='m06_offer';
export const fridayDue=(s:GameState)=>fridayRequired(s)&&s.campaign.courtesy==='done'&&s.campaign.testGate===TEST_DONE;
export function maraNextShift(s:GameState){
  if(s.campaign.testGate!==TEST_DONE)return 'Bell Auto · Tess is waiting for the Siren Test.';
  if(s.campaign.courtesy!=='done')return 'Courtesy Call · Marr’s meeting is on Mara’s pager.';
  const job=storyJob(s.story.stage);
  return job==='m06'?'Mercer Diner · Kofi is waiting for Mara.':'Mara’s current lead is in Missions & Objectives.';
}
export const fridayPay=(s:GameState,condition:number)=>Math.round(s.sideJob.payout*(.5+.005*condition));
