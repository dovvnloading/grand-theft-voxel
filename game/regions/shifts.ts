import type { CityContract } from '../city-activities';
import { at } from './atlas';
import { EXHIBITION_GUEST, ICE_DOOR } from './coast-and-charter';
/** A signed ticket keeps this itinerary after any later crossing opens. */
export const DISTRICT_SHIFTS:readonly CityContract[]=[
  {id:'weaver-armature',title:'The Spare Winding',kind:'courier',districtId:'northbank',contact:'Belt Road dispatcher',
   description:'The press is down at Weaver Spinning. Collect the crated motor at the belt garage and bring the worn winding back for credit.',
   start:at(491,-1769),stops:[{position:at(327,-1649),label:'Weaver Spinning · loading bay'},{position:at(491,-1769),label:'Belt Road Recovery · parts counter'}],
   timeLimit:190,payout:260,bonus:70,bonusRule:'clean'},
  {id:'gull-head-ice',title:'The Last Boxes',kind:'courier',districtId:'saltmere',contact:'Netmarket weigh clerk',
   description:'The rescue station freezer quit. The cook needs the last boxes of ice before the next boat comes in.',
   start:ICE_DOOR,stops:[{position:at(1328,937),label:'Gull Head Rescue · kitchen door'}],timeLimit:210,payout:380,bonus:90,bonusRule:'fast'},
  {id:'cedar-night-fare',title:'After the Banquet',kind:'taxi',districtId:'charter',contact:'Exhibition steward',
   description:'The last streetcar has gone. A kitchen porter is waiting at the canopy for a ride home to Cedar Courts.',
   start:EXHIBITION_GUEST,stops:[{position:at(1578,-2243),label:'Cedar Courts · pool-side apartments'}],timeLimit:150,payout:250,bonus:70,bonusRule:'clean'},
];
