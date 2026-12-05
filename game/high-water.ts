import type { Vec2 } from './core/types';
import type { NightPropKind } from './night-work';

export const HIGH_WATER = {
  M12: 'A City Worth Saving',
  M13: 'The Better View',
  M14: 'Dead Air',
  M15: 'Carbon Copy',
  M16: 'Paid in Full',
} as const;
export type HighMission = keyof typeof HIGH_WATER;
const place = (x: number, z: number, label: string, kind: NightPropKind) => ({ x, z, label, kind });
export const SITES = {
  diner: place(36, 49, 'Kofi Mercer', 'contact'),
  market: place(-40, -158, 'Canal Street shutters', 'shutter'),
  exhibit: place(-200, -482, 'Civic Hall · public entrance', 'lamp'),
  bay: place(-206, -490, 'Promenade · loading bay', 'citymodel'),
  block: place(-198, -490, 'Residential parcel · Low Ward', 'citymodel'),
  valet: place(-200, -642, 'Crown Hill · valet', 'lamp'),
  coat: place(-206, -649, 'Saul Cress', 'coatrack'),
  table: place(-198, -650, 'Victor Crane', 'dinner'),
  bond: place(-190, -650, 'Evelyn Cross · bond schedule', 'invoice'),
  contract: place(-192, -644, 'Driving contract', 'invoice'),
  booth: place(39, -492, 'Ada · Vesper Community Radio', 'console'),
  badge: place(44, -490, 'Stop the inspection', 'contact'),
  exit: place(33, -488, 'Follow the car with the tapes', 'lamp'),
  getaway: place(40, -480, 'Blue Room sedan', 'lamp'),
  barrier: place(160, -479, 'Blackglass roadblock', 'gate'),
  garage: place(204, -251, 'Reva · Union Garage', 'contact'),
  june: place(40, -332, 'June Sutter · courtyard', 'contact'),
  carbon: place(46, -330, 'Dispatch carbon · E2', 'carbon'),
  receiver: place(-360, -409, '1989 · dispatch telephone', 'phone'),
  receipt: place(-353, -409, 'Completed call sheet', 'carbon'),
  motor: place(-360, -400, 'Dispatch pool car', 'lamp'),
  home: place(40, -321, 'Home · 1989', 'lamp'),
  quay: place(162, 59, 'Inez · East Quay', 'contact'),
  slips: place(440, 78, 'Brine Ship Repair', 'lamp'),
  payroll: place(355, -320, 'Freight Exchange · wages office', 'lamp'),
  ledger: place(354, -329, 'Inez · payroll ledger', 'invoice'),
  speak: place(359, -327, 'Challenge Inez', 'contact'),
  leave: place(348, -324, 'Leave the office', 'lamp'),
} as const;
export type Site = keyof typeof SITES;
type Mode = 'foot' | 'pickup' | 'park' | 'drive' | 'chase' | 'recover' | 'escape' | 'return';
function beat(mission: HighMission, site: Site, mode: Mode, title: string, detail: string) {
  return { mission, site, mode, title, detail };
}
export const BEATS = {
  ride: beat(
    'M12',
    'diner',
    'pickup',
    'Give Kofi a lift',
    'Pick him up at Mercer’s in a car with a passenger seat.'
  ),
  shutters: beat('M12', 'market', 'drive', 'Take Canal Street', 'Pass the closed market with Kofi.'),
  hall: beat(
    'M12',
    'exhibit',
    'park',
    'Park at Civic Hall',
    'Use the open lane beside the exhibition steps.'
  ),
  model: beat(
    'M12',
    'bay',
    'foot',
    'Find Kian’s loading bay',
    'Walk around the scale model to the new promenade.'
  ),
  parcel: beat(
    'M12',
    'block',
    'foot',
    'Find Mara’s old block',
    'Inspect the housing parcel across the model.'
  ),
  dinner: beat('M13', 'valet', 'park', 'Drive to Crane’s dinner', 'Park at the Crown Hill terrace.'),
  host: beat(
    'M13',
    'coat',
    'foot',
    'Leave your coat with Cress',
    'Meet the security chief at the coat stand.'
  ),
  meal: beat(
    'M13',
    'table',
    'foot',
    'Take a place at dinner',
    'Crane has a view of the district he rebuilt.'
  ),
  bonds: beat(
    'M13',
    'bond',
    'foot',
    'Look at Cross’s figures',
    'The board’s counsel has marked the payroll forecast.'
  ),
  offer: beat('M13', 'contract', 'foot', 'Collect the offer', 'The Red Book stays in your pocket.'),
  depart: beat(
    'M13',
    'valet',
    'return',
    'Leave in your car',
    'Drive away from the terrace in the car you arrived in.'
  ),
  radio: beat(
    'M14',
    'booth',
    'foot',
    'Meet Ada at the booth',
    'Go to Vesper Community Radio for the interview.'
  ),
  inspection: beat(
    'M14',
    'badge',
    'foot',
    'The officers have Ada’s tapes',
    'Step between the inspector and Static or follow the sedan out front.'
  ),
  pursuit: beat(
    'M14',
    'getaway',
    'chase',
    'Stop the unmarked sedan',
    'Catch it in a car. Box it in or make contact until the crew bails.'
  ),
  case: beat(
    'M14',
    'getaway',
    'recover',
    'Recover the broadcast kit',
    'Get out and collect the case behind the stopped sedan.'
  ),
  ada: beat('M14', 'booth', 'pickup', 'Collect Ada', 'Bring a car back to the booth.'),
  cordon: beat(
    'M14',
    'barrier',
    'drive',
    'Get Ada through Blackglass',
    'Pass the end of the marked barrier.'
  ),
  clear: beat(
    'M14',
    'garage',
    'escape',
    'Lose the Blue Room tail',
    'Keep the search away from Reva’s garage.'
  ),
  reva: beat(
    'M14',
    'garage',
    'park',
    'Bring Ada to Reva',
    'Stop beside Union Garage with Ada and the tapes.'
  ),
  witness: beat('M15', 'june', 'foot', 'Find June Sutter', 'Meet the retired dispatcher at Sutter Court.'),
  file: beat('M15', 'carbon', 'foot', 'Read the dispatch carbon', 'The receipt says the call was completed.'),
  phone: beat(
    'M15',
    'receiver',
    'foot',
    'Answer the dispatch line',
    'Municipal dispatch office · October 1989.'
  ),
  signature: beat(
    'M15',
    'receipt',
    'foot',
    'Read the completed receipt',
    'The line is still open. Mara’s name is on the sheet.'
  ),
  commute: beat(
    'M15',
    'home',
    'park',
    'Drive home after the shift',
    'Take the marked pool car to Sutter Court.'
  ),
  keep: beat(
    'M15',
    'carbon',
    'foot',
    'Take the carbon when ready',
    'E2 · false completion receipt. Engineer reference: Ruth Baird. Current address unknown.'
  ),
  matriarch: beat(
    'M16',
    'quay',
    'pickup',
    'Meet Inez on the quay',
    'Pick Inez up in a car with a spare seat.'
  ),
  waterfront: beat(
    'M16',
    'slips',
    'drive',
    'Follow the waterfront',
    'Drive Inez past the ship repair slips.'
  ),
  wages: beat('M16', 'payroll', 'park', 'Park at the wage office', 'Bring Inez to the Freight Exchange.'),
  admission: beat('M16', 'ledger', 'foot', 'Show Inez the carbon', 'Lay June’s copy beside the payroll.'),
  response: beat(
    'M16',
    'speak',
    'foot',
    'Answer Inez or walk out',
    'Inez knew after the flood and took the contracts. Challenge her at the ledger or walk out.'
  ),
} as const;
export type Beat = keyof typeof BEATS;
export const BEAT_ORDER = Object.keys(BEATS) as Beat[];
export interface HighWaterProgress {
  beat: Beat | 'done';
  ride: string | null;
  kitAt: Vec2 | null;
  officerDown: boolean;
  intervened: boolean;
  answer: 'challenged' | 'walked' | null;
  lostOfficers?: string[];
  presentCar?: import('./core/types').VehicleSnapshot;
  maraAtShow?: Vec2;
}
export const freshHighWater = (): HighWaterProgress => ({
  beat: 'ride',
  ride: null,
  kitAt: null,
  officerDown: false,
  intervened: false,
  answer: null,
});
const INSPECTION_CREW = new Set(['m14-deputy-inspector','m14-deputy--1','m14-deputy-1']);
export const isInspectionDeputy = (id: unknown) => typeof id === 'string' && INSPECTION_CREW.has(id);
export const poolId = 'm15-dispatch-pool',
  sedanId = 'm14-inspection-sedan';
export const memoryBeat = (b?: string) => b === 'phone' || b === 'signature' || b === 'commute';
export const unarmedBeat = (b?: string) =>
  ['host', 'meal', 'bonds', 'offer', 'phone', 'signature', 'commute', 'keep'].includes(b ?? '');
