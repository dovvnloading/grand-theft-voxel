import type { GameState, Vec2, VehicleSnapshot } from '../core/types';
import type { NightPropKind } from '../night-work';
import { CITY_LANDMARKS, ferryBoardingWindow } from '../city-content';
import { A } from './act-v';
import { at } from './atlas';

export const STORM_TITLES = {
  M31: 'Founders’ Night', M32: 'A Room Full of Heroes', M33: 'In the Report',
  M34: 'Shelter from the Weather', M35: 'The Last Fare',
} as const;
export type StormMission = keyof typeof STORM_TITLES;
export type Household = 'mill' | 'company';
export type FerryDestination = 'books' | 'city' | 'dawn';
export const FERRY_OPTIONS: Record<FerryDestination, {title:string; place:string; detail:string}> = {
  books:{title:'Open the Books',place:'Vesper Community Radio',detail:'Bring Ada the originals. Authorize your statement and put your own role on the record.'},
  city:{title:'Buy the City',place:'Charter Exchange',detail:'Hear Cross’s terms. The coalition wants the physical file and your silence during the vote.'},
  dawn:{title:'Leave Before Dawn',place:'South Ferry departures',detail:'Get the people leaving aboard. Kian goes back for the ones staying. Give up your leverage and cross the water.'},
};
const terminal=CITY_LANDMARKS.find(site=>site.id==='ferry-terminal')!;
export const F = {
  financed:A.financedShutter, crew:A.shiftLine, bayVan:at(356,-318), lamps:at(228,-8), lighting:at(219,-18),
  guest:at(184,-9), service:at(222,-17), lectern:at(190,-17), model:at(213,-17),
  board:at(202,-18), carbon:at(198,-15), title:at(206,-15), gate:at(211,-7),
  getaway:at(228,-8), quay:at(239,39), depot:at(241,-94), cut:at(170,-43), regroup:at(81,-161),
  shelter:at(-346,-255), desk:at(-346,-266), publicSheet:at(-353,-254), payroll:at(-356,-250),
  millSlip:at(-349,-262), companySlip:at(-342,-262), curb:at(-345,-248), eastCurb:at(-332,-247), pairCurb:at(-328,-232),
  millDoor:A.millDoor, companyDoor:A.upperDoor, millCurb:A.millCurb, companyCurb:A.upperCurb,
  clinic:A.clinic, market:at(-40,-157), keys:at(-350,-255), sideExit:at(-339,-254),
  marketRoad:at(-41,-159), westRoad:at(-201,-241), ferryPark:at(-363,68),
  window:ferryBoardingWindow({x:terminal.block.x,z:terminal.block.z-14,width:50,depth:24}),
};
type Method = 'foot'|'park'|'pass'|'clear';
const beat=(mission:StormMission,site:keyof typeof F,method:Method,prop:NightPropKind,title:string,detail:string)=>({mission,site,method,prop,title,detail});
export const STORM_BEATS={
  open:beat('M31','financed','foot','shutter','Open the storm bay','Use the shutter key or join Roz on the crew line.'),
  lamps:beat('M31','lamps','park','lamp','Deliver the work lights','Take the marked relief van from Freight Exchange to Crown Property on East Quay.'),
  light:beat('M31','lighting','foot','lamp','Light the assembly door','Park, get out and set the portable stand beside goods-in. Kian will wait for the collection.'),
  admit:beat('M31','guest','foot','gate','Show Sel’s pass','Follow your issued pass to Crown Property. The municipal parade leaves a signed cross street open.'),
  floor:beat('M32','lectern','foot','citymodel','Hear the case for Highwater','Visit Pike and Crane in either order. The board table also carries a written recap.'),
  cross:beat('M32','board','foot','invoice','Hear Cross at the board table','The resolution is still unsigned. Ask whose deal survives if Crane loses his chair.'),
  challenge:beat('M32','carbon','foot','carbon','Challenge the room','Cite June’s dispatch carbon or the escrow exhibit. Keep the papers.'),
  demand:beat('M33','gate','foot','gate','Answer Marr at the exit','Marr wants the original file outside. The staff are clearing the hall.'),
  seat:beat('M33','getaway','foot','keytray','Reach Kian by the work lights','Meet at the van. Take the wheel as Mara or give Kian the keys.'),
  escape:beat('M33','quay','pass','gate','Get both of you off the quay','Use the public waterfront or the depot road. Drive the getaway vehicle with both leads aboard.'),
  shake:beat('M33','regroup','clear','contact','Lose the pursuit','Get clear before bringing anyone to the clinic.'),
  regroup:beat('M33','shelter','park','contact','Bring both leads to Low Ward','Pull up at Tess’s receiving curb with Mara and Kian.'),
  fleet:beat('M34','publicSheet','foot','keytray','Settle the vehicles with Tess','Decide who covers public payroll. Reva keeps the household names inside.'),
  household:beat('M34','millSlip','foot','invoice','Choose the first dry ride','Read the two private slips. The remaining household gets the next ride.'),
  knock:beat('M34','millDoor','foot','bell','Knock at the lodging','Park, walk to the door and ask the household to come with you.'),
  board:beat('M34','millCurb','park','contact','Board the household','Bring its assigned vehicle to the curb. Stop with a clear passenger door.'),
  unload:beat('M34','curb','park','stretcher','Bring everyone to Low Ward','Pull up beside the shelter awning and let your passengers through.'),
  check:beat('M34','desk','foot','invoice','Check in with Reva','Walk inside. Reva keeps the names off the public board.'),
  clinicOffer:beat('M34','keys','foot','keytray','Return the keys or take the clinic slip','Both households are safe. Tess can cover the local clinic transfer.'),
  medic:beat('M34','clinic','park','contact','Collect the market clinic worker','Stop at the public clinic door with room for the worker and kit.'),
  market:beat('M34','market','park','stretcher','Drop the worker at Canal Street','Take the kit and the clinic worker to the market first-aid point.'),
  depart:beat('M35','sideExit','foot','broadcastcase','Take the last fare','Pick up the original papers. Kian is staying with the households.'),
  search:beat('M35','westRoad','pass','gate','Drive to South Ferry','Take the memorial road or the market road. A loan car waits at the shelter.'),
  lastTail:beat('M35','ferryPark','clear','gate','Lose the search before South Ferry','Stay on the public streets until the search clears. The terminal will wait.'),
  park:beat('M35','ferryPark','park','gate','Park at South Ferry','Use the signed forecourt. The ticket window is across the pavement.'),
  window:beat('M35','window','foot','invoice','Walk to the ferry window','Leave the car. Take the papers to the ticket window.'),
  terminal:beat('M35','window','foot','invoice','Inspect the three destinations','Your arrival is the starting point for every ending. Read each destination at the window.'),
} as const;
export type StormBeat=keyof typeof STORM_BEATS;
export type StormFleet='shuttle'|'network'|'crew';
export interface StormSupport {
  supplies:boolean; medic:boolean; workers:boolean; crewGate:boolean; memorial:boolean;
  deferredMemorial:string|null;
}
export interface StormState {
  id:string; beat:StormBeat; support:StormSupport; heard:number; exhibit:'carbon'|'title'|null;
  driver:'mara'|'kian'|null; exit:'quay'|'depot'|'cut'|null;
  fleet:StormFleet|null; first:Household|null; received:Household[];
  lastRoad:'market'|'west'|null; optionalClinic:'covered'|'accepted'|'delivered'|null;
  vehicles:VehicleSnapshot[]; pursuitTier:number; sealed:boolean; paradeCleared:boolean;
}
export function freshStorm(id:string,support:StormSupport):StormState {
  return {id,beat:'open',support,heard:0,exhibit:null,driver:null,exit:null,fleet:null,first:null,
    received:[],lastRoad:null,optionalClinic:null,vehicles:[],pursuitTier:0,sealed:false,paradeCleared:false};
}
export function currentHouse(q:StormState):Household {
  return q.received.length ? (q.received[0]==='mill'?'company':'mill') : q.first??'mill';
}
export function sharesStormCab(q:StormState){return !!q.driver&&['escape','shake','regroup'].includes(q.beat);}
export function stormSeatReason(s:GameState){
  const car=s.vehicles.find(v=>v.id===s.player.vehicleId);
  return s.recoveryTimer>0?'Wait for the checkpoint to restore.':!car||car.id!=='storm-lamps'||Math.abs(car.speed)>1?'Stop the relief van to exchange seats.':null;
}
export function stormOwner(q:StormState):'mara'|'kian' {
  const m=STORM_BEATS[q.beat].mission;
  if(m==='M34'||m==='M31'&&q.beat!=='admit')return 'kian';
  return m==='M33'&&q.driver?q.driver:'mara';
}
export function rideFor(q:StormState):{id:string;model:string;park:Vec2} {
  if(q.fleet==='crew')return currentHouse(q)==='mill'
    ?{id:'storm-estate',model:'aster-estate',park:at(-339,-244)}
    :{id:'storm-family',model:'union-family',park:at(-352,-244)};
  return q.fleet==='shuttle'?{id:'storm-shuttle',model:'harbor-shuttle',park:at(-351,-244)}
    :{id:'storm-network',model:'union-window',park:at(-339,-244)};
}
export function preparationReady(s:GameState) {
  const a=s.regional?.act;
  return !!(a?.beat==='preparation'&&a.masterSealed&&a.originals&&a.copies&&a.millLodged&&a.upperLodged&&a.lease&&s.regional?.pass);
}
