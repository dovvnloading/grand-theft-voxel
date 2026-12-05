/** Manual continuous driving check. Supply a route ID or "all". Each run starts only at the departure curb. */
import { WORLD } from '../../game/world';
import { createRetaliationChapter } from '../../game/core/chapter';
import { rateCollisionWorld } from '../../game/core/retaliation-rate';
import { captureCheckpoint, EMPTY_INPUT, FIXED_STEP, stepGame } from '../../game/core/simulation';
import { playableWorld } from '../../game/bellwether';
import { freshRegional } from '../../game/regions/chapter';
import { freshHighWater } from '../../game/high-water';
import { ACT_OWNER, ACT_STEPS, freshAct } from '../../game/regions/act-v';
import { findStreetRoute, worldCollisionIndex } from '../../game/navigation';
import { gap } from '../../game/regions/atlas';
import { ACT_DRIVES, type ActDrive } from './act-v-drives';
import { ActRoadDrive } from './act-v-driving';

function rehearse(leg:ActDrive){
  const s=createRetaliationChapter(WORLD);
  Object.assign(s.retaliation!,{stage:'done',gate:'south',lane:'wide',share:'wages',handedBack:true});
  s.rewardLedger.push('m11_pay');s.highWater={...freshHighWater(),beat:'done',answer:'challenged'};
  s.regional={...freshRegional(),beat:'done',copies:true,saleStarted:true,sale:'shutter',denny:'spared',tenants:'public',pass:'service',
    act:{...freshAct(),beat:leg.beat}};
  const load:Record<string,string>={clinic:'Clinic passengers and cold boxes',night:'Night supplies',escort:'Inez Calder',mill:'Switchyard household',company:'Heron household'};
  const owner=ACT_OWNER[ACT_STEPS[leg.beat].mission],freight=owner==='kian';
  s.protagonists.active=owner;s.protagonists.companionRetired=true;
  const car=s.vehicles.find(v=>v.id==='starter')!,w=rateCollisionWorld(s,playableWorld(s,WORLD));
  const route=findStreetRoute(leg.from,leg.to,w),next=route.find(p=>gap(p,leg.from)>2);
  if(!next)throw Error('Unavailable '+leg.id);
  Object.assign(car,leg.from,{kind:freight?'van':'sedan',modelId:freight?'union-window':'crown-regent',
    heading:Math.atan2(next.x-leg.from.x,leg.from.z-next.z),driver:'player',vx:0,vz:0,speed:0});
  Object.assign(car.previous,leg.from,{heading:car.heading});
  Object.assign(s.player,leg.from,{heading:car.heading,vehicleId:car.id});
  if(load[leg.id]){s.regional.cargo=load[leg.id];s.regional.ride=car.id;}
  captureCheckpoint(s,WORLD);
  const drive=new ActRoadDrive(car,leg.to,w);
  let idle=0,last=drive.travelled,condition=car.health;
  const deadline=Math.ceil((drive.length/4+45)/FIXED_STEP);
  for(let tick=0;tick<deadline;tick++){
    const input=drive.controls(s,EMPTY_INPUT,FIXED_STEP);
    if(drive.arrived)return {distance:Math.round(drive.travelled),seconds:Math.round(tick*FIXED_STEP),health:Math.round(car.health)};
    const bounds={minX:car.x-60,maxX:car.x+60,minZ:car.z-46,maxZ:car.z+46};
    stepGame(s,input,FIXED_STEP,WORLD,bounds);
    if(process.env.ACT_DRIVE_TRACE && (condition-car.health>=8 || tick===0)){
      console.log(Math.round(tick*FIXED_STEP)+' s',Math.round(car.x),Math.round(car.z),'health',Math.round(car.health),
        'nearby vehicles',s.vehicles.filter(v=>v!==car&&gap(v,car)<8).map(v=>v.id),
        'structures',worldCollisionIndex(w).query(car.x-4,car.z-4,car.x+4,car.z+4).map(v=>v.id));
      condition=car.health;
    }
    if(s.player.vehicleId!==car.id||car.health<=0)throw Error('Lost the vehicle at '+Math.round(car.x)+','+Math.round(car.z)+' after '+Math.round(tick*FIXED_STEP)+' s; health '+Math.round(car.health)+', driver '+car.driver+', wanted '+s.wanted.phase+', recovery '+s.recoveryReason);
    if(tick%120===0){idle=drive.travelled-last<1.2?idle+120*FIXED_STEP:0;last=drive.travelled;}
    if(idle>18)break;
  }
  throw Error('Stopped '+Math.round(gap(car,leg.to))+' m from the curb at '+Math.round(car.x)+', '+Math.round(car.z)+' after '+Math.round(drive.travelled)+' m; health '+Math.round(car.health));
}
const ids=process.argv.slice(2);
if(!ids.length||ids.some(id=>id!=='all'&&!ACT_DRIVES.some(d=>d.id===id)))throw Error('Select all or '+ACT_DRIVES.map(d=>d.id).join(', '));
for(const route of ACT_DRIVES.filter(r=>ids.includes('all')||ids.includes(r.id))){
  try{console.log(route.id,JSON.stringify(rehearse(route)));}
  catch(e){console.error(route.id,String(e));process.exitCode=1;}
}
