import { chapterNumber } from '../regions/chapter';
import { COUNTY_PARKING, COUNTY_WORK as W } from '../county-businesses';
import { resolveVehicleModel } from '../vehicle-catalog';
import { fleetVehicle, releaseServicedCar } from './county-vehicles';
import { repairVehicleDamage, vehicleNeedsRepair } from './vehicle-damage';
import { clearFootSegment } from './foot-navigation';
import type { GameState, Objective, Vec2, VehicleState, WorldDefinition } from './types';

export const WORK_KINDS=['lift','fruit','milk','breakdown'] as const;
export type WorkKind=typeof WORK_KINDS[number];
export type Connection='waiting'|'caught'|'missed';
export interface CountyOrder {
  kind:WorkKind; phase:'collect'|'deliver'; vehicleId:string|null; seconds:number; condition:number;
}
const titles={lift:'Last Connection',fruit:'Market Morning',milk:'The Milk Round',breakdown:'Back to the Bay'};
const pickup={lift:W.millStop,fruit:{x:915,z:-616},milk:W.milkDock,breakdown:W.garageDesk};
const drop={lift:W.coachBay,fruit:W.marketDock,milk:W.coldStore,breakdown:W.repair};
const boards={lift:W.dispatch,fruit:W.produceDesk,milk:{x:1348.5,z:-82.5},breakdown:W.garageDesk};
const recoverySpots=[
  ['bw-drove-gate','Drove Lane, the open gate beside the stock trough.'],
  ['bw-mere-fishing','Bracken Mere, the camper at the slip road.'],
  ['bw-saw-logs','Pinebreak, beside the sawn timber.'],
  ['bw-garden-van','East Allotments, behind the cold frames.'],
] as const;
const winterCall=['bw-winter-service','Winter Pasture, at the scale behind the livestock pen.'] as const;
export const recoveryIds:readonly string[]=[...recoverySpots,winterCall].map(([id])=>id);
const dist=(a:Vec2,b:Vec2)=>Math.hypot(a.x-b.x,a.z-b.z);
const workCar=(s:GameState)=>s.vehicles.find(v=>v.id===s.county.work?.vehicleId);
/** The county on-foot reach rule, shared by prompts and transactions: in range and a
 * clear foot path to a point one metre short of the desk, board or car, on the
 * player's side, so a fence or wall between them blocks the handoff. */
export function countyReach(s:GameState,p:Vec2,range:number,w?:WorldDefinition):boolean{
  const d=dist(s.player,p); if(d>range)return false;
  if(!w||d<=1)return true;
  const k=1/d, near={x:p.x+(s.player.x-p.x)*k,z:p.z+(s.player.z-p.z)*k};
  return clearFootSegment(s.player,near,w,.05);
}
const enoughRoom=(v:VehicleState,kind:WorkKind)=>kind==='lift'?resolveVehicleModel(v).seats>=2:
  ['estate','pickup','van','commercial'].includes(resolveVehicleModel(v).category);
type Step='sign'|'load'|'deliver'|'abandon'|'repair';
export interface WorkAction { step:Step; kind?:WorkKind; text:string }
const signText={lift:'Take the Mill Row lift slip · Last Connection',fruit:'Take an apple waybill · Canal Street Market',
  milk:'Sign the milk collection slip · Latchford Cold Stores',breakdown:'Take a roadside call from the motor service'};
export function countyWorkAction(s:GameState,car:VehicleState|undefined,w?:WorldDefinition):WorkAction|null {
  const c=s.county,work=c.work,stopped=car && car.speed<1.5;
  if(work){
    const assigned=workCar(s);
    if(work.phase==='deliver' && stopped && car.id===work.vehicleId && dist(car,drop[work.kind])<5.6)
      return {step:'deliver',text:work.kind==='lift'?'Let Rosa out for the port coach':work.kind==='breakdown'?'Book the recovered vehicle into the bay':'Unload and stamp the waybill'};
    if(work.phase==='collect'){
      if(work.kind==='breakdown'){
        if(!car && assigned && countyReach(s,assigned,3.8,w))return {step:'load',text:'Fit the spare lead and claim the recovery keys'};
      } else if(stopped && dist(car,pickup[work.kind])<6.2 && enoughRoom(car,work.kind)){
        return {step:'load',text:work.kind==='lift'?'Pick up Rosa Bell for the coach':work.kind==='fruit'?'Load the orchard cases':'Load the sealed dairy churns'};
      }
    }
    if(!car && countyReach(s,boards[work.kind],2.3,w))return {step:'abandon',text:'Hand back the open slip · cancel this run'};
  }else if(!car && c.east){
    for(const kind of WORK_KINDS)if((kind==='lift'?c.connection==='waiting':kind==='breakdown'?c.recoveries<10_000:c.freightRuns<10_000) && countyReach(s,boards[kind],2.5,w))
      return {step:'sign',kind,text:signText[kind]};
  }
  if(stopped && car.health>0 && vehicleNeedsRepair(car) && dist(car,W.repair)<4.7 && s.player.cash>=25)
    return {step:'repair',text:'Service this vehicle at Latchford Motor · $25'};
  return null;
}
interface WorkHooks {
  trySpawn(id:string,model:string,p:Vec2,heading:number):VehicleState|undefined;
  checkpoint():void; reward(id:string,amount:number):boolean;
  notify(text:string):void;
}
function dispatchRecovery(s:GameState,h:WorkHooks){
  const openCalls=chapterNumber(s.regional)>=21?[winterCall,...recoverySpots]:recoverySpots;
  for(let i=0;i<openCalls.length;i++){
    const [id,place]=openCalls[(s.county.recoveries+i)%openCalls.length];
    if(id===s.safehouse.garage?.id || id===s.county.parked?.id || id===s.checkpoint.vehicle.id)continue;
    const space=COUNTY_PARKING.find(p=>p.id===id)!,old=fleetVehicle(s,id);
    if(old && (old.driver || old.health<=0 || dist(old,space)>8))continue;
    const car=s.vehicles.find(v=>v.id===id) ?? h.trySpawn(id,space.model,old??space,old?.heading??space.heading);
    if(!car)continue;
    car.color=old?.color??space.paint??car.color;car.health=24;
    h.notify('Motor Service call · '+place+' Get the engine running and bring it back here.');
    return car;
  }
}
export function applyCountyWork(s:GameState,action:WorkAction,car:VehicleState|undefined,h:WorkHooks) {
  const c=s.county,work=c.work;
  if(action.step==='repair' && car){
    s.player.cash-=25;car.health=100;repairVehicleDamage(car);h.notify('Latchford Motor Service · $25 paid. Vehicle ready.');
  }else if(action.step==='sign'){
    const kind=action.kind!;
    let vehicleId=null;
    if(kind==='breakdown'){
      const disabled=dispatchRecovery(s,h);
      if(!disabled){h.notify('All roadside calls are out. Check back after the crews have returned.');return;}
      vehicleId=disabled.id;
    }else h.notify(kind==='lift'?'Rosa’s lunch tin is on the port coach. She is still at the Mill Row flagstop. Bring a car with a spare seat.':
      kind==='fruit'?'Wren Packing · Back a van, estate or pickup to the packing apron. The box truck is yours to borrow.':
      'Rook Beck · Bring a working van or pickup to the milk dock. The dairy chiller is standing by.');
    c.work={kind,phase:'collect',vehicleId,seconds:kind==='lift'?185:0,condition:100};
  }else if(work){
    if(action.step==='abandon'){
      if(work.kind==='breakdown'){
        const v=workCar(s);if(v && v.health>0){const before=v.health;v.health=Math.max(v.health,65);repairVehicleDamage(v,v.health-before);}
      }
      c.work=null;h.notify('Slip returned to the office. The desk can issue another run.');
    }else if(action.step==='load'){
      if(work.kind==='breakdown'){
        const v=workCar(s)!,before=v.health;v.health=57;repairVehicleDamage(v,Math.max(0,v.health-before));h.notify('Engine running on the spare lead. Take this vehicle to the striped bay at Latchford Motor.');
      }else{
        work.vehicleId=car!.id;work.condition=car!.health;
        h.notify(work.kind==='lift'?'Rosa is aboard. Stop beside the lunch tin at the Latchford coach bay.':
          work.kind==='fruit'?'Twelve cases signed out. Deliver to the street side of Canal Street Market in Vesper Bay.':'Churns sealed. Mill Street Cold Stores is receiving at the roller doors.');
      }
      work.phase='deliver';
    }else if(action.step==='deliver'){
      const {kind}=work,pay=kind==='lift'?150:kind==='breakdown'?130:
        (kind==='fruit'?200:95)+Math.round(Math.min(work.condition,car!.health)*.75);
      const id=kind==='lift'?'county_last_connection':kind==='breakdown'?'county_recovery_'+c.recoveries:'county_freight_'+c.freightRuns;
      if(!h.reward(id,pay))return;
      if(kind==='lift')c.connection='caught';
      else if(kind==='breakdown'){c.recoveries++;car!.health=100;repairVehicleDamage(car!);releaseServicedCar(s,car!.id);}
      else c.freightRuns++;
      s.stats.completedJobs++;c.work=null;
      h.notify((kind==='lift'?'Rosa makes the coach. The driver hands her the lunch tin.':kind==='breakdown'?'Roadside call signed off at the workshop.':'Receiver signed. The condition allowance is on the slip.')+' Paid $'+pay+'.');
    }
  }
  h.checkpoint();
}
export function stepCountyWork(s:GameState,dt:number,h:Pick<WorkHooks,'notify'|'checkpoint'>){
  const work=s.county.work;if(!work)return;
  const car=work.vehicleId?workCar(s):undefined;
  if(work.kind==='lift')work.seconds=Math.max(0,work.seconds-dt);
  if(work.kind==='lift' && work.seconds===0 || work.vehicleId && (!car || car.health<=0)){
    if(work.kind==='lift')s.county.connection='missed';
    s.county.work=null;
    h.notify(work.kind==='lift'?'The port coach pulled out. Rosa has arranged a lift. The regular county service is still running.':'Vehicle disabled. The office has withdrawn the slip.');h.checkpoint();
  }else if(car && work.phase==='deliver')work.condition=Math.min(work.condition,car.health);
}
export function countyWorkObjective(s:GameState):Objective|null {
  const w=s.county.work;if(!w)return null;
  const car=workCar(s),delivering=w.phase==='deliver',recovering=w.kind==='breakdown';
  const retrieve=delivering && w.vehicleId!==s.player.vehicleId && car;
  const target=retrieve || (delivering?drop[w.kind]:recovering && car?car:pickup[w.kind]);
  const detail=retrieve?'Return to the vehicle on this slip.':delivering?
    {lift:'Pull into the Latchford coach lay-by with Rosa.',fruit:'Cross County 8 and unload at Canal Street Market.',milk:'Deliver the churns to the doors on Mill Street.',breakdown:'Drive the recovered vehicle to the striped repair bay.'}[w.kind]:
    {lift:'Take a car with a spare seat to the Mill Row flagstop.',fruit:'Back a van, estate or pickup to the Wren packing apron.',milk:'Stop a van, estate or pickup at the collection dock.',breakdown:'On foot, fit the spare lead to the vehicle marked on the map.'}[w.kind];
  return {title:titles[w.kind],county:'work',detail:detail+(w.kind==='lift'?' Coach leaves in '+Math.ceil(w.seconds)+'s.':''),
    label:retrieve?'ASSIGNED VEHICLE':delivering?{lift:'COACH BAY',fruit:'CANAL STREET MARKET',milk:'LATCHFORD COLD STORES',breakdown:'MOTOR SERVICE'}[w.kind]:
      {lift:'MILL ROW',fruit:'WREN PACKING',milk:'ROOK BECK DAIRY',breakdown:'ROADSIDE CALL'}[w.kind],target,progress:delivering?.65:.2};
}
