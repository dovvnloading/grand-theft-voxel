import type { GameInput, GameState, Vec2, VehicleState, WorldDefinition } from './types';
import type { NightPropView } from './night-work';
import { pointRectangleContact, pointVehicleContact, rectangleContact, vehicleRectangle } from './vehicle-footprint';
import { findStreetRoute } from '../navigation';
import { PLACES, SUPPLIER_TRUCK } from '../people-like-us';
import { PedestrianFlow } from './pedestrian-flow';

const start = { x: 63.75, z: 46.4 };
const travel = 5.25;
const racks = [{ x: 62, z: 40.6 }, { x: 57, z: 51.6 }].map(p => ({ ...p, width: 3.6, length: 4.2, heading: 0 }));
const grips = new WeakSet<GameState>();

export function mercerLaneOpen(s:GameState) {
  return s.story.mercer === 'protected' && (s.story.stage === 'm06_freight' || s.story.stage === 'm06_stock');
}
/** Use the open end of the receiving alley. The atlas otherwise always approaches from the east. */
export function mercerDeliveryRoute(s:GameState,from:Vec2,to:Vec2,world:WorldDefinition):Vec2[]|undefined {
  if(s.story.stage!=='m06_stock' || s.player.vehicleId!==SUPPLIER_TRUCK || Math.hypot(to.x-PLACES.stock.x,to.z-PLACES.stock.z)>1)return;
  const west=from.x>=0 && from.x<=PLACES.stock.x && Math.abs(from.z-start.z)<4;
  if(west || s.story.palletTravel===1)return west?[from,to]:findStreetRoute(from,to,world);
  const entrance={x:0,z:start.z};
  const road=findStreetRoute(from,entrance,world);
  if(!road.length)return [];
  return [...road,{x:24,z:start.z},to];
}
function pallet(s:GameState, progress=s.story.palletTravel??0) {
  return { x:start.x, z:start.z+travel*progress, width:3.04, length:2, heading:0 };
}
export function mercerHandle(s:GameState) {
  const p=pallet(s);
  return {x:p.x, z:p.z-1.85};
}
export const holdsMercerJack=(s:GameState)=>grips.has(s);
export const releaseMercerJack=(s:GameState)=>grips.delete(s);

export function gripMercerJack(s:GameState) {
  if (grips.delete(s)) return;
  const handle=mercerHandle(s);
  if(s.vehicles.some(v=>nearby(v)&&pointVehicleContact(handle,.55,v)))return;
  Object.assign(s.player, handle, {heading:Math.PI});
  grips.add(s);
}

/** The hand jack follows the straight chalk stripe between the receiving lane and the market bay. */
export function pushMercerJack(s:GameState,input:GameInput,dt:number) {
  if (!grips.has(s)) return false;
  if (!mercerLaneOpen(s)||s.protagonists.active!=='kian'||s.player.vehicleId||s.recoveryTimer||s.wanted.phase!=='clear') {
    grips.delete(s); return false;
  }
  const old=s.story.palletTravel??0;
  const position=Math.max(0,Math.min(1,old+Math.max(-1,Math.min(1,input.moveZ))*1.5*dt/travel));
  const load=pallet(s,position),operator={x:load.x,z:load.z-1.85};
  const blocked=s.vehicles.some(v=>nearby(v)&&(rectangleContact(load,vehicleRectangle(v))||pointVehicleContact(operator,.55,v)))||
    (PedestrianFlow.current(s)?.around(load)??[]).some(({person})=>person.health>0&&pointRectangleContact(person,.38,load));
  if(!blocked)s.story.palletTravel=position;
  Object.assign(s.player,mercerHandle(s),{heading:Math.PI,moving:position!==old&&!blocked,sprinting:false});
  if(position===1&&!blocked){grips.delete(s);return true;}
  return false;
}

function nearby(p:Vec2) { return Math.abs(p.x-start.x)<14&&Math.abs(p.z-start.z)<15; }
export function meetMercerPalletOnFoot(s:GameState,radius:number) {
  if(!mercerLaneOpen(s)||!nearby(s.player))return;
  for(const object of [pallet(s),...racks]){
    const hit=pointRectangleContact(s.player,radius,object);
    if(hit){s.player.x+=hit.nx*hit.depth;s.player.z+=hit.nz*hit.depth;}
  }
}
export function meetMercerPalletInVehicle(s:GameState,car:VehicleState){
  if(!mercerLaneOpen(s)||!nearby(car))return;
  const next=vehicleRectangle(car),old=vehicleRectangle({...car,...car.previous});
  if([pallet(s),...racks].some(shape=>(rectangleContact(next,shape)?.depth??0)>(rectangleContact(old,shape)?.depth??0)+.00001))
    Object.assign(car,car.previous,{speed:0,vx:0,vz:0});
}
export function mercerLaneProps(s:GameState):NightPropView[] {
  if(!mercerLaneOpen(s))return [];
  const clear=s.story.palletTravel===1;
  const props:NightPropView[]=[{id:'market-load',kind:'palletjack',...pallet(s),label:'Mercer’s consignment',status:'idle'},
    ...racks.map((p,i)=>({id:'market-rack-'+i,kind:'provisionrack' as const,...p,label:'Empty storage rack',status:'idle' as const}))];
  if(s.protagonists.active==='mara'){
    const spot=(s.story.palletTravel??0)>0?s.protagonists.poses.kian:mercerHandle(s);
    if(s.protagonists.poses.kian.vehicleId&&spot===s.protagonists.poses.kian)return props;
    props.push({id:'market-kian',kind:'contact',x:spot.x,z:spot.z,label:'Kian',status:'idle'});
  }
  if(!clear&&s.protagonists.active==='kian')props.push({id:'marked-bay',kind:'lamp',x:start.x+2,z:start.z+travel,label:'Receiving bay',status:'idle'});
  return props;
}
