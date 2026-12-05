import type { GameState, Vec2 } from '../core/types';
import type { NightPropKind } from '../night-work';
import { at, rect } from './atlas';
import { A } from './act-v';
import { F, FERRY_OPTIONS, type FerryDestination } from './act-vi';

export const ENDINGS = {books:'M36A',city:'M36B',dawn:'M36C'} as const;
export type FinaleMission = typeof ENDINGS[FerryDestination] | 'E01';
export type Booking = 'exclusive' | 'crew' | 'declined';
export type Load = 'staff' | 'equipment';
export const FAR_SHORE = rect(-412,294,-318,370);
export const END_SITES = {
  ferry:F.window, ferryCar:at(-365,67), convoy:at(-354,66), ferryBay:at(-367,77), deck:at(-374,47),
  radio:A.ada, studioParking:at(51,-477), studioBay:at(39,-486), staff:at(36,-491), equipment:at(46,-491),
  relayBay:A.street, relayDoor:A.studio, counsel:at(33,-649), counselBay:at(39,-643),
  charterBay:at(1042,-2460), cross:A.exchange, shutter:A.financedShutter,
  sign:A.financedShutter, refer:A.shiftLine, refuse:at(354,-326), truck:F.bayVan, staging:at(401,-322),
  shelter:F.shelter, clinicBay:F.curb, hall:A.hall, hallBay:at(-280,77), waiting:at(-378,47),
  memorial:at(-200,-255), hiring:at(-195,-250), appointment:at(-209,-242),
  officeDoor:at(211,-10), officeDesk:at(200,-16), officePhone:at(191,-13),
  room:at(-395,311), islandRadio:at(-370,333), set:at(-354,339), pier:at(-321,354)
};
type Method='walk'|'park'|'load'|'drop';
function beat(route:FerryDestination, owner:'mara'|'kian', place:keyof typeof END_SITES, method:Method, prop:NightPropKind, title:string, detail:string, december=false){
  return {route,owner,place,method,prop,title,detail,december};
}
export const END_BEATS={
  aFile:beat('books','mara','radio','walk','broadcastcase','Take the file to Ada','The estate is parked by arrivals. Ada is at Vesper Community Radio in Municipal Core. She already has your sealed statement.'),
  aOrder:beat('books','kian','staff','walk','contact','Choose the first studio run','The engineers wait by the staff door. The portable transmitter is by the other loading door. Both go to the Palace Street relay.'),
  aLoad:beat('books','kian','studioBay','load','broadcastcase','Collect the next studio load','Park the station van at goods-in. Leave the passenger door clear.'),
  aDrop:beat('books','kian','relayBay','drop','console','Reach the Palace Street relay','Park beside the relay entrance and unload. Keep the engineers and the transmitter on the air.'),
  aRelease:beat('books','mara','radio','walk','tape','Give Ada your answer off air','Independent counsel is standing by. The decision to release your tape is yours.'),
  aCounsel:beat('books','mara','counsel','walk','broadcastcase','Deliver the originals to counsel','Leave the studio with the authenticated set. Meet independent counsel outside the Crown Hill hearing rooms.'),
  aWall:beat('books','mara','memorial','walk','carbon','Read the names at the Long Night Memorial','December 12, 1998. Your legal appointment is across the street.',true),
  aNotice:beat('books','mara','hiring','walk','invoice','Read the December hiring notice','The last ferry shift is pinned beside the flood marks.',true),
  aLawyer:beat('books','mara','appointment','walk','contact','Keep your appointment','The M11 taking is on the charge sheet. The 1989 signature is under a separate investigation.',true),
  bConvoy:beat('city','mara','charterBay','park','gate','Bring the convoy to Charter Exchange','Lead Cross’s car up either Exchange Viaduct ramp. Pull over if the second car falls behind.'),
  bTable:beat('city','mara','cross','walk','contact','Meet Cross on Exchange Avenue','The board waits for the physical file. Kian has a waterfront booking to answer first.'),
  bOrder:beat('city','kian','sign','walk','invoice','Decide the waterfront booking','Read the order at the bay or turn it down at the returns tray.'),
  bCrew:beat('city','kian','refer','walk','invoice','Put the booking to Roz','The crew will sign only an order that leaves other shifts open.'),
  bStage:beat('city','kian','staging','park','shutter','Stage the booked truck','Take the marked freight truck to the public loading line before returning to Mara.'),
  bClose:beat('city','kian','shutter','walk','shutter','Close the waterfront shutter','The order stays unsigned. Leave the key on the hook.'),
  bSign:beat('city','mara','cross','walk','carbon','Sign over the physical file','Cross gets the primary papers. Ada keeps her archive and Mara’s statement stays sealed.'),
  bRefusal:beat('city','mara','cross','walk','phone','Take Reva’s call','The receiver is off its cradle at the Exchange.'),
  bLeave:beat('city','mara','charterBay','walk','gate','Leave the Exchange','The papers are on Cross’s table. Your driver is waiting outside.'),
  bWindow:beat('city','mara','officeDoor','walk','citymodel','Look out over the harbor','December 12, 1998. Crane’s old view belongs to the new coalition.',true),
  bInvoice:beat('city','mara','officeDesk','walk','invoice','Read the waterfront account','The paper in the accounts tray carries Kian’s October decision.',true),
  bAide:beat('city','mara','officePhone','walk','phone','Answer the aide','A resident has sent the purchase offer back unsigned.',true),
  cList:beat('dawn','mara','waiting','walk','invoice','Check the departure register','Confirm the waiting-room space before sending Kian for the outbound group.'),
  cBoard:beat('dawn','kian','clinicBay','load','contact','Collect the people taking the ferry','Take the passenger van to the shelter awning. Give the family room to board.'),
  cFerry:beat('dawn','kian','ferryBay','drop','gate','Get the family to South Ferry','Keep moving during the search. When the heat clears, stop at the departures curb.'),
  cReturn:beat('dawn','kian','hallBay','load','contact','Go back for the people staying','The remaining group is outside Breakwater Hall. Nobody there is taking the ferry.'),
  cHome:beat('dawn','kian','clinicBay','drop','stretcher','Bring the second group to Reva','Pull in at the Low Ward shelter. Wait while both passengers go inside.'),
  cRail:beat('dawn','mara','deck','walk','broadcastcase','Go out to the departure rail','Both groups are safe. A ferryhand has opened the passenger gate.'),
  cClerk:beat('dawn','mara','ferry','walk','contact','Give the clerk your ticket','The primary papers are gone. Ada’s archive is still in Vesper.'),
  cGangway:beat('dawn','mara','deck','walk','gate','Board the last ferry','The clerk has your ticket. Cross the gangway.'),
  cRoom:beat('dawn','mara','room','walk','keytray','Leave your room above the ferry office','December 12, 1998. Your rent is paid through Christmas. The quay is down the lane.',true),
  cRadio:beat('dawn','mara','islandRadio','walk','console','Stop at the radio repair shop','The shopkeeper is tuning in the Vesper morning news.',true),
  cSet:beat('dawn','mara','set','walk','phone','Listen to the harbor frequency','A voice you know carries across the water.',true),
  cPier:beat('dawn','mara','pier','walk','gate','Walk to the end of the quay','The boat on the horizon is on the morning crossing.',true)
} as const;
export type EndBeat = keyof typeof END_BEATS;
export const firstBeat:Record<FerryDestination,EndBeat>={books:'aFile',city:'bConvoy',dawn:'cList'};
export const epilogueBeat:Record<FerryDestination,EndBeat>={books:'aWall',city:'bWindow',dawn:'cRoom'};
export interface FinaleState {
  route:FerryDestination; beat:EndBeat; first:Load|null; delivered:Load[];
  booking:Booking|null; authorized:boolean; papers:'mara'|'studio'|'counsel'|'cross'|'gone';
  outboundSafe:boolean; stayersSafe:boolean; credits:boolean; convoyCheckpoint:number; searchStarted:boolean;
}
export function newFinale(route:FerryDestination):FinaleState{
  return {route,beat:firstBeat[route],first:null,delivered:[],booking:null,authorized:false,papers:'mara',outboundSafe:false,stayersSafe:false,credits:false,convoyCheckpoint:0,searchStarted:false};
}
export const isDecember=(f:FinaleState|undefined)=>!!f&&END_BEATS[f.beat].december;
export const isFarShore=(f:FinaleState|undefined)=>f?.route==='dawn'&&isDecember(f);
export const endTitle=(f:FinaleState)=>isDecember(f)?'The City After':FERRY_OPTIONS[f.route].title;
export const endMission=(f:FinaleState):FinaleMission=>isDecember(f)?'E01':ENDINGS[f.route];
export function nextLoad(f:FinaleState):Load{return f.delivered.length?(f.delivered[0]==='staff'?'equipment':'staff'):f.first??'staff';}
export function bookingPaper(f:FinaleState){return f.booking==='crew'?'Waterfront order · signed by the crew, exclusivity struck.':f.booking==='exclusive'?'Inez’s commission invoice · exclusive waterfront booking.':'Waterfront order returned unsigned.';}
export function custody(f:FinaleState){
  const location={mara:'Mara carries the primary file.',studio:'Ada holds the file at the studio.',counsel:'Independent counsel has the originals and authenticated copies.',cross:'Cross holds the physical file.',gone:'Mara relinquished the primary papers at the rail.'};
  return location[f.papers]+(f.authorized?' Ada has authorization to air Mara’s statement.':' Ada keeps the separate archive and sealed statement.');
}
export function canConfirmDestination(s:GameState){const r=s.regional;return !!r?.storm?.sealed&&!r.finale&&!r.sandboxFerry&&r.storm.beat==='terminal'&&r.storm.received.length===2&&s.wanted.phase==='clear';}
export function atFarShore(p:Vec2){return p.x>=FAR_SHORE.minX&&p.x<=FAR_SHORE.maxX&&p.z>=FAR_SHORE.minZ&&p.z<=FAR_SHORE.maxZ;}
