import { A, type ActBeat } from '../../game/regions/act-v';
import { at } from '../../game/regions/atlas';
import type { Vec2 } from '../../game/core/types';

export interface ActDrive {id:string;beat:ActBeat;label:string;from:Vec2;to:Vec2}
export const ACT_DRIVES:ActDrive[]=[
 {id:'clinic',beat:'clinicUnload',label:'Netmarket to the clinic',from:A.iceBay,to:A.clinicBay},
 {id:'supply',beat:'collectStock',label:'Clinic to the night supplier',from:A.clinicBay,to:A.supply},
 {id:'night',beat:'returnStock',label:'Night supplier back to the clinic',from:A.supply,to:A.clinicBay},
 {id:'title',beat:'exhibits',label:'Cross to Crown Title',from:A.exchange,to:A.exit},
 {id:'copies',beat:'copies',label:'Crown Title to Ada',from:A.exit,to:at(A.ada.x,A.ada.z+7)},
 {id:'hall',beat:'hallDoor',label:'Radio station to the union hall',from:at(A.ada.x,A.ada.z+7),to:A.hallCurb},
 {id:'escort',beat:'escortDrop',label:'Hiring hall to the union driver',from:A.hallCurb,to:A.unionDrop},
 {id:'switchyard',beat:'switchBoard',label:'Freight route sheets to Switchyard',from:A.tickets,to:A.switchCurb},
 {id:'mill',beat:'millLodge',label:'Switchyard to Mill Row',from:A.switchCurb,to:A.millCurb},
 {id:'heron',beat:'heronBoard',label:'Mill Row to Heron Acres',from:A.millCurb,to:A.heron},
 {id:'company',beat:'upperLodge',label:'Heron Acres to Company Row',from:A.heron,to:A.upperCurb},
 {id:'booth',beat:'boothDoor',label:'Union garage to Blackglass',from:A.unionDrop,to:A.street},
];
