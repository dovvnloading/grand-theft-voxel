import type { Vec2 } from '../core/types';
import type { NightPropKind } from '../night-work';
import { CITY_LANDMARKS, LOW_WARD_CLINIC_CURB } from '../city-content';
import { at, frontDoorX, upper } from './atlas';
import { EXCHANGE_PAVEMENT, ICE_DOOR } from './coast-and-charter';

function frontage(id: string): Vec2 {
  const site = CITY_LANDMARKS.find(landmark => landmark.id === id);
  if (!site) throw new Error('Missing Act V address ' + id);
  return site.position;
}

export const ACT_V_TITLES = {
  M26: 'The Last Open Door', M27: 'Closing Costs', M28: 'Terms of Affection',
  M29: 'Out of Town', M30: 'For the Record',
} as const;
export type ActMission = keyof typeof ACT_V_TITLES;
export const ACT_OWNER = {M26:'kian', M27:'mara', M28:'mara', M29:'kian', M30:'mara'} as const;
const companyCottage = upper.lots.find(lot => lot.id === 'upper-clay2')!;
const companyDoor = at(frontDoorX(companyCottage), companyCottage.z + companyCottage.front * (companyCottage.depth / 2 + 1.6));
const clinicEntrance=frontage('low-ward-clinic');
export const A = {
  ice: ICE_DOOR, iceBay: at(1822,371), clinic: at(clinicEntrance.x+3.6,clinicEntrance.z-3), clinicBay: LOW_WARD_CLINIC_CURB,
  clinicLedger: at(-356,-254), nightSlip: at(-364,-254), supply: frontage('canal-market'),
  exchange: EXCHANGE_PAVEMENT, title: frontage('title-office'), staff: at(32,-652), guard: at(48,-652),
  clerk: at(33,-649), exit: at(40,-639), ada: frontage('vesper-radio'),
  hall: at(-280,53), table: at(-280,43), offer: at(-284,42), refuse: at(-276,43.7),
  hallCurb: at(-280,65), unionDrop: frontage('union-garage'),
  bay: frontage('freight-exchange'), finance: at(354,-333), crew: at(366,-333),
  financedShutter: at(350,-326), shiftLine: at(368,-326), phone: at(355,-320), tickets: at(364,-320),
  switchCurb: at(199,-247), heron: at(778,-338), millDoor: at(1044,-504), millCurb: at(1044,-488),
  upperDoor: companyDoor, upperCurb: at(companyCottage.x,-1061),
  studio: at(360,-567), desk: at(360,-580), archive: at(355,-578), playback: at(364,-575.9), street: at(360,-561),
  memorial: frontage('long-night-memorial'), paint: frontage('scrapworks'), baird: at(1540,-326),
} as const;
export function insideActRoom(p:Vec2) {
  return Math.abs(p.x-A.table.x)<10.7&&Math.abs(p.z-42)<9.9||Math.abs(p.x-A.desk.x)<7.7&&Math.abs(p.z+579)<9.9;
}
type Site = keyof typeof A;
type Method = 'walk'|'board'|'unload'|'load'|'deliver'|'pass'|'choice';
function scene(mission:ActMission, site:Site, method:Method, prop:NightPropKind, title:string, detail:string) {
  return {mission,site,method,prop,title,detail};
}
export const ACT_STEPS = {
  manifest: scene('M26','ice','walk','invoice','Sign the clinic manifest','Netmarket Ice has space on its return run. Find the dispatch book at the landward door.'),
  clinicBoard: scene('M26','ice','board','contact','Collect the clinic passengers','The patient and her mother are waiting at the ice house. The co-op window van is on Fish Market Row.'),
  clinicUnload: scene('M26','clinic','unload','stretcher','Bring the passengers and cold boxes to Low Ward','Stop at the clinic’s main entrance. Keep the doors clear while everyone gets inside.'),
  clinicChoice: scene('M26','clinicLedger','choice','invoice','Decide whether to take the night shift','Sign the night slip by the crates for a supply run, or close the day ledger at reception.'),
  collectStock: scene('M26','supply','load','crate','Collect the night supplies','Bring the van to the Canal Street Market receiving bay.'),
  returnStock: scene('M26','clinic','deliver','crate','Bring the night supplies to the clinic','Return with the loaded van. The night nurse signs for the delivery.'),
  appointment: scene('M27','exchange','walk','contact','Meet Evelyn Cross at the Exchange','Cross is outside the bank on Exchange Avenue in Charter City.'),
  exhibits: scene('M27','title','walk','invoice','Collect the escrow exhibits','Return to Crown Title on the hill in Vesper. The clerk has the original exhibits.'),
  exitChoice: scene('M27','staff','choice','gate','Get the exhibits past the claimants','The Crown guard wants the file. The clerk can sign you through the staff door.'),
  staffExit: scene('M27','clerk','walk','bell','Return the staff badge','Give the clerk the visitor badge. Keep the exhibits in your satchel.'),
  guardedExit: scene('M27','exit','walk','gate','Carry the file past the guard','The claimants are waiting under the canopy. Keep moving to the street.'),
  copies: scene('M27','ada','walk','broadcastcase','Take the exhibits to Ada','At the Municipal Core desk, lay the copies beside Baird’s testimony. Take the originals with you.'),
  hallDoor: scene('M28','hall','walk','gate','Enter the Breakwater union hall','The shift has gone home. Inez is waiting at the long table.'),
  terms: scene('M28','table','walk','contact','Hear Inez out','Meet her inside the hall. The union garage is across town.'),
  termsChoice: scene('M28','offer','choice','invoice','Answer Inez','At her end of the table, offer a ride for public cooperation. By the empty chair, end the meeting.'),
  escort: scene('M28','hallCurb','board','contact','Bring the car around for Inez','Stop at the hall curb with a free passenger seat.'),
  escortDrop: scene('M28','unionDrop','unload','contact','Take Inez to the union driver','The driver is waiting at Union Garage.'),
  leaveHall: scene('M28','hallCurb','walk','gate','Leave the hall alone','Inez can find her own ride. Step out onto the street.'),
  books: scene('M29','bay','walk','invoice','Read Roz’s books','Meet Roz at the Freight Exchange with the pay sheet and the shutter account.'),
  leaseChoice: scene('M29','finance','choice','keytray','Settle the bay with Roz','Keep the key and sign the financed papers, or hand Roz the key to put the crew on the lease.'),
  openFinanced: scene('M29','financedShutter','walk','shutter','Open for the dispatcher','Turn your key at the shutter. Roz gets her advance back from the financing.'),
  openCrew: scene('M29','shiftLine','walk','shutter','Join Roz on the first shift','Roz has the key. Take your spot at the crew entrance and raise the shutter together.'),
  dennyOffer: scene('M29','phone','choice','phone','Answer the yard phone or take the route sheets','Denny offers a hand on the Heron leg. Call him back to accept, or collect the route sheets to go alone.'),
  switchBoard: scene('M29','switchCurb','board','contact','Collect the Switchyard household','They chose a place at Mill Row. Pull up at Union Garage in a passenger van.'),
  millLodge: scene('M29','millDoor','unload','contact','Bring the household to Mill Row','Their host is at the second house on Mill Row. Give them room to get to the front door.'),
  heronBoard: scene('M29','heron','board','contact','Meet Baird at Heron Acres','Baird and her neighbor chose Company Row. Bring the passenger van to the north cottages.'),
  upperLodge: scene('M29','upperDoor','unload','contact','Take Baird across Cut Creek','Look for the cottage beside the Company Row bus shelter. Stop on the cottage side.'),
  boothDoor: scene('M30','studio','walk','gate','Enter Ada’s private booth','In Blackglass, look for the small side entrance on Palace Street.'),
  record: scene('M30','desk','walk','console','Record the statement','Read the case notes on the left if you wish. Start the recorder when Mara is ready.'),
  listen: scene('M30','playback','walk','tape','Listen to the tape','Use the playback deck. Ada holds the master under seal.'),
  walkOut: scene('M30','street','walk','gate','Walk out into the rain','Leave the booth and step onto the Blackglass pavement.'),
} as const;
export type ActBeat = keyof typeof ACT_STEPS;
export type ActCargo = 'Clinic passengers and cold boxes'|'Night supplies'|'Inez Calder'|'Switchyard household'|'Heron household'|'Baird and memorial host'|'Memorial paint';
export const ACT_CARGO: ActCargo[] = ['Clinic passengers and cold boxes','Night supplies','Inez Calder','Switchyard household','Heron household','Baird and memorial host','Memorial paint'];
export interface ActProgress {
  beat:ActBeat|'preparation';
  extra:'delivered'|'off-shift'|null;
  titleExit:'staff'|'guard'|null;
  originals:boolean;
  copies:boolean;
  inez:'cooperating'|'excluded'|null;
  lease:'financed'|'crew'|null;
  bairdPublic:boolean|null;
  denny:'accepted'|'declined'|'absent'|null;
  millLodged:boolean;
  upperLodged:boolean;
  masterSealed:boolean;
}
export function freshAct():ActProgress {
  return {beat:'manifest',extra:null,titleExit:null,originals:false,copies:false,inez:null,lease:null,
    bairdPublic:null,denny:null,millLodged:false,upperLodged:false,masterSealed:false};
}
export type MemorialBeat = 'paint'|'wall'|'survivors'|'meeting'|'gathering'|'complete';
export interface Memorial { beat:MemorialBeat; active:boolean }
