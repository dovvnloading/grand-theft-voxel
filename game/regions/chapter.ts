import type { GameState, Vec2, VehicleSnapshot } from '../core/types';
import { ACT_STEPS, type ActProgress, type Memorial } from './act-v';
import { STORM_BEATS, type StormState } from './act-vi';
import { at } from './atlas';
import { DENNY_DESK } from '../content';
import { CAMPAIGN_CONTACTS } from '../campaign-content';
import { isDecember } from './finale';
import { CLAY_DOOR, EXHIBITION_GOODS, EXHIBITION_GUEST, ICE_DOOR, MARKET_DOOR } from './coast-and-charter';
export const REGIONAL_TITLES={M17:'The Second Set',M18:'Everything Burns',M19:'Spare Parts',M20:'No Saints Here',M21:'An Address',M22:'Back Rent',M23:'The Woman Who Said No',M24:'First Refusal',M25:'Guest List'} as const;
export type RegionalMission=keyof typeof REGIONAL_TITLES;
type Mode='foot'|'park'|'pass'|'board'|'unload'|'winch';
type Owner='mara'|'kian';
interface Step {mission:RegionalMission;owner:Owner;at:Vec2;mode:Mode;title:string;detail:string;person?:string}
function step(mission:RegionalMission,owner:Owner,at:Vec2,mode:Mode,title:string,detail:string,person?:string):Step{
 return {mission,owner,at,mode,title,detail,person};
}
export const PLACES={
 ada:at(39,-492), sale:at(354,-329), shutter:at(348,-324), van:at(406,-398),
 yard:DENNY_DESK, approach:at(-75,46), satchel:at(-38,48), worker:at(-54,53), rescueCurb:at(-54,57), exit:at(-80,80),
 tess:at(CAMPAIGN_CONTACTS.tess.x,CAMPAIGN_CONTACTS.tess.z), loaner:at(-105,73), effects:at(-112,62), ruin:at(-40,79), reva:at(204,-251),
 pickup:at(240,-253), market:MARKET_DOOR, depot:CLAY_DOOR, roadHome:at(185,-240),
 clinic:at(-360,-255), public:at(-355,-255), quiet:at(-365,-255), refuge:at(204,-248),
 ice:ICE_DOOR, causeway:at(1662,110), record:at(1540,-326), waterfront:at(162,59),
 quayEscape:at(240,80),railEscape:at(320,-240), sel:at(32,-9),guest:EXHIBITION_GUEST,goods:EXHIBITION_GOODS,cases:at(910,-2128)
};
const p=PLACES;
export const STEPS={
 copy:step('M17','mara',p.ada,'foot','Take the books to Ada','Ada makes working copies. Take the originals back.','Ada Kline'),
 sale:step('M17','kian',p.sale,'foot','Open the freight shutter','Roz has a buyer for the old speaker cabinets.','Roz'),
 shutter:step('M17','kian',p.shutter,'foot','Stand the shift or follow the van','Stay with Roz at the shutter, or drive after the buyer on Foundry Street.','Roz'),
 chase:step('M17','kian',p.van,'park','Catch the buyer’s van','Pull alongside the stopped van before returning to the exchange.'),
 yard:step('M18','mara',p.yard,'foot','Go back to Rook & Venn','Denny left the office open. His chair is empty.'),
 approach:step('M18','kian',p.approach,'foot','Open the recovery lane','Reach the outside gate. Sonny is pinned inside.'),
 satchel:step('M18','mara',p.satchel,'foot','Recover the evidence satchel','The satchel is beside the wreck, within reach from the open yard.'),
 winch:step('M18','mara',p.worker,'winch','Winch Sonny clear','Use the recovery winch at the rear of the truck. Stay with the cable until Sonny is free.','Sonny DeWitt'),
 rescue:step('M18','mara',p.rescueCurb,'board','Get Sonny into the car','Bring a passenger vehicle to the recovery lane. Let Sonny reach the door.','Sonny DeWitt'),
 escape:step('M18','mara',p.exit,'pass','Get Sonny out of the yard','Take the open gate to the street. Tess has room at Bell Auto.'),
 keys:step('M19','mara',p.tess,'foot','Pick up Tess’s keys','Tess has a loaner, a first-aid tin and the Works Bridge dispatch slip.','Tess Bell'),
 effects:step('M19','mara',p.effects,'foot','Collect the box from storage','Your personal effects are on Tess’s bench.'),
 driveby:step('M19','mara',p.ruin,'pass','Drive past the old yard','Take the loaner or your own car down the frontage.'),
 truth:step('M20','mara',p.reva,'foot','Tell Reva about the signature','Meet Reva and Kian at Union Garage.','Reva'),
 residents:step('M20','kian',p.pickup,'board','Pick up the market family','Stop at the waiting family with a passenger vehicle. Their hosts live above Sisters Covered Market.','Market family'),
 home:step('M20','kian',p.market,'unload','Bring the family to Sisters Hill','Cross Works Bridge. Use the Market Street passenger door under the striped awning.'),
 confession:step('M21','mara',p.depot,'foot','Meet Denny at Clay Cut','Follow County 8 to Ridge Exchange, then cross Cut Creek alone.','Denny Rook'),
 decide:step('M21','mara',p.depot,'foot','Answer Denny','The address is in your pocket. Send him away at the depot door. His life is in your hands.','Denny Rook'),
 return:step('M21','mara',p.roadHome,'park','Return to the garage','Drive back by the ridge or the clay road.'),
 tenants:step('M22','kian',p.clinic,'foot','Meet the clinic tenants','The tenants have a notice and two receiving doors. Hear them out.','Clinic tenants'),
 paper:step('M22','kian',p.public,'foot','Answer the agent','Refuse the paper at the front door, or arrange the move at the side entrance.'),
 move:step('M22','kian',p.clinic,'board','Collect the consenting tenants','Bring the van to the curb and wait for the doors.','Clinic tenants'),
 relocate:step('M22','kian',p.refuge,'unload','Take the tenants to their hosts','Use the receiving address the family chose. The clinic will arrange coastal transport.'),
 baird:step('M23','mara',p.ice,'board','Meet Baird at Netmarket','Find the co-op ice chute on Fish Market Row. Stop at the landward door.','Baird'),
 wet:step('M23','mara',p.causeway,'pass','Get Baird through the causeway','The shore road is exposed. School Road climbs inland past the salt shed.'),
 testimony:step('M23','mara',p.record,'unload','Bring Baird to the recording','Stop by the Latchford counter. Ada takes the master and Mara keeps the signed order.'),
 refuse:step('M24','mara',p.waterfront,'foot','Meet Inez on the waterfront','Inez asks for the physical book. Keep it.','Inez'),
 leave:step('M24','mara',p.quayEscape,'pass','Leave the waterfront','Take the waterfront ring or escape through the rail blocks.'),
 sel:step('M25','mara',p.sel,'foot','Meet Sel at Saint Electric in Breakwater','Sel can put your name through to the exhibition office.','Sel'),
 venue:step('M25','mara',p.goods,'park','Reach the exhibition office','Follow the Exchange Viaduct. Freight uses the loading street. Guests use the north canopy.'),
 cases:step('M25','mara',p.cases,'park','Collect the exhibition cases','The steward has two display cases at Founders Market. Stop on the loading apron.'),
 deliver:step('M25','mara',p.goods,'park','Return the cases to goods in','Bring the load to the receiving clerk. The handling fee covers your pass.'),
 pass:step('M25','mara',p.goods,'foot','Collect the Founders’ Night pass','Take the pass from the clerk. Sel keeps the favor on her books.','Exhibition clerk')
} as const;
export type Beat=keyof typeof STEPS;
export interface RegionalProgress {
 beat:Beat|'done'; copies:boolean; sale:'shutter'|'van'|null; saleStarted:boolean; denny:'spared'|'killed'|null;
 pendingStatement?:'depot'|'testimony';
 tenants:'public'|'quiet'|null; pass:'invited'|'service'|null; cargo:string|null; ride:string|null; transport?:VehicleSnapshot; buyerSeconds?:number;
 act?:ActProgress; memorial?:Memorial; storm?:StormState; stormPrep?:StormPreparation;
 finale?:import('./finale').FinaleState; sandboxFerry?:string;
 charterClosingAt?:number;
}
/** Old saves made after Founders' Night are already past the office closing shift. */
export function charterClosingAge(q:RegionalProgress|undefined,time:number){
 return q?.charterClosingAt===undefined?(q?.beat==='done'?Infinity:0):Math.max(0,time-q.charterClosingAt);
}
export interface StormPreparation { clinic:number; union:number; gate:boolean; lanterns?:boolean; active:'clinic'|'union'|'gate'|null }
export function freshRegional():RegionalProgress {return {beat:'copy',copies:false,sale:null,saleStarted:false,denny:null,tenants:null,pass:null,cargo:null,ride:null};}
export function chapterNumber(q?:RegionalProgress){
 if(q?.finale)return 36;
 if(q?.storm)return Number(STORM_BEATS[q.storm.beat].mission.slice(1));
 return q?.beat==='done'?(q.act&&q.act.beat!=='preparation'?Number(ACT_STEPS[q.act.beat].mission.slice(1)):q.act?30:26):q?Number(STEPS[q.beat].mission.slice(1)):17;}
/** Tess's first morning and the school route on the morning Cut Creek reopens. */
export function regionalMorning(q?:RegionalProgress){
 const mission=q&&q.beat!=='done'?STEPS[q.beat].mission:undefined;
 return isDecember(q?.finale)||mission==='M19'||mission==='M21';
}
export function regionalBeat(s:GameState):Beat|undefined{
 if(s.county.work||s.businesses?.active||s.racing?.active||s.regional?.memorial?.active||s.highWater?.beat!=='done'||s.rare.active||s.safehouse.inside||s.night.active||s.city.active||s.sideJob.active||s.city.freeRoam||s.county.ride||s.crownAccess?.ticket)return;
 const q=s.regional;if(q?.beat==='done')return;
 if(!q||chapterNumber(q)===17){
   if(q?.saleStarted&&!q.sale && (s.protagonists.active==='kian'||q.copies))return 'shutter';
   if(s.protagonists.active==='kian'&&!q?.sale)return 'sale';
   return q?.copies?'sale':'copy';
 }
 return q.beat;
}
export function destination(s:GameState,key:Beat):Vec2 {
 if(key==='relocate')return s.regional?.tenants==='quiet'?p.market:p.refuge;
 if((key==='venue'||key==='pass')&&s.regional?.pass==='invited')return p.guest;
 return STEPS[key].at;
}
