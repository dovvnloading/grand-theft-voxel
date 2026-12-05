import { storyBusy } from '../people-like-us';
import { COUNTY, COUNTY_EDGE, EAST_BANK, COACH_ID, COUNTY_ROADS, TRUCK_ID, WAGON_ID, countyOpen, countyPlace, lockText, pt, type CityStop, type FarmStage } from '../bellwether';
import { TEST_DONE } from '../siren-test';
import type { SurveyStage } from '../county-places';
import { neighborAction, useNeighborAction, surveyObjective, type NeighborAction } from './county-neighbors';
import { applyCountyWork, countyReach, countyWorkAction, countyWorkObjective, stepCountyWork, type Connection, type CountyOrder, type WorkAction } from './county-work';
import { streamCountyVehicles } from './county-vehicles';
import { repairVehicleDamage } from './vehicle-damage';
import { vehicleContact } from './vehicle-footprint';
import type { GameState, Objective, Vec2, VehicleSnapshot, VehicleState, GameEvent, ViewBounds, WorldDefinition } from './types';

export interface CountyRecord {
  announced:boolean; visited:boolean; east:boolean; stage:FarmStage; home:CityStop; cleanLoad:boolean; survey:SurveyStage;
  connection:Connection; freightRuns:number; recoveries:number; work:CountyOrder|null;
  truck?:VehicleSnapshot; wagon?:VehicleSnapshot; parked?:VehicleSnapshot; workCar?:VehicleSnapshot;
}
export interface CountyState extends CountyRecord {
  ride: { outbound:boolean; nodes:Vec2[]; next:number; elapsed:number } | null;
  settle:number; sheltering:boolean; nextLayover:number;
}
export const newCounty = ():CountyState => ({ announced:false,visited:false,east:false,stage:'available',survey:'available',home:'switchyard',ride:null,settle:0,cleanLoad:false,sheltering:false,nextLayover:0,connection:'waiting',freightRuns:0,recoveries:0,work:null });
type Hooks = {
  spawn(id:string,model:string,p:Vec2,heading:number):VehicleState;
  trySpawn(id:string,model:string,p:Vec2,heading:number):VehicleState|undefined;
  /** Whether a mandatory vehicle fits this pose: footprint, people, identity and capacity. */
  fits(id:string,model:string,p:Vec2,heading:number,boarding?:boolean):boolean;
  world?:WorldDefinition;
  /** The camera's ground view, so fleet streaming never adds or removes a vehicle in the picture. */
  view?:ViewBounds;
  checkpoint():void; reward(id:string,amount:number):boolean;
  emit(type:GameEvent['type'],key:string,extra:Partial<GameEvent>):void;
};
const dist=(a:Vec2,b:Vec2)=>Math.hypot(a.x-b.x,a.z-b.z);
const carBy=(s:GameState,id:string|null)=>s.vehicles.find(v=>v.id===id);
const at=(s:GameState,p:Vec2,r=3.8)=>dist(s.player,p)<=r;
const shortWeight=(s:GameState)=>!['available','growers','buyer'].includes(s.county.stage);
export const farmWorking=(s:GameState)=>shortWeight(s) || !!s.county.work;
const carrying=(s:GameState)=>shortWeight(s)&&s.county.stage!=='ticket';
const note=(h:Hooks,key:string,text:string)=>h.emit('mission','county_'+key,{text});
const record=(v:VehicleState,health=v.health):VehicleSnapshot=>{
  // County transport can be an owned car. Its second snapshot must retain the same build and condition.
  if(v.workshop)health=v.health;
  if(v.damage && v.health>v.damage.lastHealth)repairVehicleDamage(v,v.health-v.damage.lastHealth);
  return {id:v.id,kind:v.kind,modelId:v.modelId,heading:v.heading,x:v.x,z:v.z,color:v.color,health,
    ...(v.damage?{damage:{...structuredClone(v.damage),lastHealth:health}}:{}),
    ...(v.workshop?{workshop:structuredClone(v.workshop)}:{})};
};
export function countySnapshot(s:GameState, floor:(v:VehicleState)=>number):CountyRecord|undefined {
  if(!countyOpen(s)) return;
  const c=s.county;
  const take=(id:string|undefined)=>{ const v=id && carBy(s,id); return v ? record(v,v.health<=0?0:Math.max(v.health,floor(v))) : undefined; };
  return {announced:c.announced,visited:c.visited,east:c.east,stage:c.stage,home:c.home,cleanLoad:c.cleanLoad,survey:c.survey,
    connection:c.connection,freightRuns:c.freightRuns,recoveries:c.recoveries,work:c.work?{...c.work}:null,workCar:take(c.work?.vehicleId??undefined),
    truck:take(TRUCK_ID),wagon:take(WAGON_ID),parked:take(c.parked?.id)};
}
export function rememberParked(s:GameState,car:VehicleState) {
  if(countyOpen(s) && ![COACH_ID,TRUCK_ID,WAGON_ID].includes(car.id) && car.health>0) s.county.parked=record(car);
}
/** Mandatory county placements preflight the authored pose, then a fixed list of
 * nearby alternates along and beside its heading. Nothing is moved out of the way. */
function safePose(h:Hooks,id:string,model:string,p:Vec2,heading:number):Vec2|undefined {
  const fx=Math.sin(heading),fz=-Math.cos(heading),rx=-fz,rz=fx;
  for(const [along,side] of [[0,0],[-7,0],[7,0],[0,4],[0,-4],[-14,0],[14,0],[-7,4],[-7,-4]]){
    const q={x:p.x+fx*along+rx*side,z:p.z+fz*along+rz*side};
    if(h.fits(id,model,q,heading))return q;
  }
}
/** Spawn a mandatory county vehicle at its authored pose or the nearest safe alternate. */
export function placeCountyVehicle(s:GameState,h:Hooks,id:string,model:string,p:Vec2,heading:number):VehicleState|undefined {
  const existing=carBy(s,id); if(existing)return existing;
  const at=safePose(h,id,model,p,heading); return at?h.spawn(id,model,at,heading):undefined;
}
const recoveryNotice=new WeakMap<GameState,number>(), coachBlocked=new WeakMap<GameState,number>();
function park(p:Vec2,car:VehicleState,heading:number) {
  Object.assign(car,p,{heading,previous:{...p,heading},speed:0,vx:0,vz:0,driver:null,steering:0});
}
function stopAt(s:GameState):CityStop|'latchford'|undefined {
  if(at(s,COUNTY.switchyard,4.2)) return 'switchyard';
  if(at(s,COUNTY.municipal,4.2)) return 'municipal';
  if(at(s,COUNTY.latchford,4.2)) return 'latchford';
  const bus=carBy(s,COACH_ID);
  if(bus && !s.county.ride && at(s,bus,6.4))return 'latchford';
}

function busy(s:GameState) { return !!(s.businesses?.active || storyBusy(s) || s.night.active || s.city.active || s.sideJob.active || (s.campaign.testBest>0 && s.campaign.testGate>=0 && s.campaign.testGate<TEST_DONE)); }
type Act={tag:'blocked'|'coach'|'skip'|'accept'|'weigh'|'unload'|'growers'|'buyer'; text:string};
type CountyAction=Act|{tag:'neighbor';text:string;choice:NeighborAction}|{tag:'work';text:string;job:WorkAction};
function action(s:GameState,w?:WorldDefinition):CountyAction|null {
  if(s.county.ride) return {tag:'skip',text:'Get off at the destination · skip ride'};
  const car=carBy(s,s.player.vehicleId), stop=!car && stopAt(s);
  if(!countyOpen(s)) {
    if(stop || !car && at(s,COUNTY.bridge,4)) return {tag:'blocked',text:lockText(s)};
    return null;
  }
  const c=s.county, free=s.wanted.phase==='clear' && !busy(s);
  if(stop) {
    if(!free || carrying(s) || c.work) return {tag:'blocked',text:c.work?'Return or finish the county slip before boarding':carrying(s)?'Finish the sealed load before boarding':'Coach waits for a clear shift'};
    const dest=stop==='latchford'?(c.home==='municipal'?'Municipal Core':'Switchyard'):'Latchford Square';
    return {tag:'coach',text:'Ride to '+dest+' · free'};
  }
  if(!free) return null;
  const job=countyWorkAction(s,car,w);
  if(job && (!shortWeight(s) || job.step==='repair'))return {tag:'work',text:job.text,job};
  if(!c.work && !car && countyReach(s,COUNTY.nell,4,w)) {
    if(c.stage==='available') return {tag:'accept',text:'Sign Nell’s waybill · Short Weight'};
    if(c.stage==='ticket') return {tag:'growers',text:'Give Nell the public weight ticket · $250 + pickup access'};
  }
  if(!car && c.stage==='ticket' && countyReach(s,COUNTY.buyer,4,w)) return {tag:'buyer',text:'Sell the ticket to the freight buyer · $550'};
  const choice=neighborAction(s);
  if(choice)return {tag:'neighbor',text:choice.text,choice};
  if(car?.id!==TRUCK_ID || car.health<=0) return null;
  const scale=c.stage==='private'?COUNTY.privateScale:c.stage==='public'?COUNTY.publicScale:null;
  if(scale && at(s,scale,5.2)) {
    if(car.speed>1 || c.settle<1.2) return {tag:'blocked',text:'Stop on the scale and let the needle settle'};
    return {tag:'weigh',text:c.stage==='private'?'Print the buyer’s weight ticket':'Print the public weight ticket'};
  }
  if(c.stage==='unload' && at(s,COUNTY.unload,5.2)) return car.speed<1.4?{tag:'unload',text:'Deliver the sealed grain at the co-op'}:{tag:'blocked',text:'Brake at the receiving bay'};
  return null;
}
export const countyPrompt=(s:GameState,w?:WorldDefinition)=>action(s,w)?.text??null;
function coachPath(stop:CityStop,outbound:boolean):Vec2[] {
  const road=COUNTY_ROADS[0].nodes.filter(p=>p.x>=612 && p.x<=1540);
  const local=stop==='municipal'?[pt(-185,-480),pt(-160,-480),pt(-160,-320)]:[];
  const nodes=[...local,pt(374,-320),pt(560,-320),...road];
  const ordered=outbound?nodes:[...nodes].reverse();
  return rightLane(ordered,3);
}
function rightLane(ordered:Vec2[],offset:number) {
  return ordered.map((p,i)=>{
    const a=ordered[Math.max(0,i-1)],b=ordered[Math.min(i+1,ordered.length-1)],d=dist(a,b)||1;
    return pt(p.x-(b.z-a.z)/d*offset,p.z+(b.x-a.x)/d*offset);
  });
}
function arrive(s:GameState,h:Hooks) {
  const c=s.county, ride=c.ride!;
  const stop=ride.outbound?COUNTY.latchford:COUNTY[c.home];
  s.player.vehicleId=null; Object.assign(s.player,stop,{heading:0,moving:false,sprinting:false});
  s.vehicles=s.vehicles.filter(v=>v.id!==COACH_ID);
  c.east=ride.outbound; c.visited ||= ride.outbound; c.ride=null;
  h.checkpoint(); note(h,'arrival',ride.outbound?'Latchford Square · Return coach at this shelter. Nell keeps the weigh office east of here.':'Back in Vesper Bay · Your departure stop.');
}
export function countyInteract(s:GameState,h:Hooks):boolean {
  const a=action(s,h.world); if(!a) return false;
  const c=s.county;
  if(a.tag==='blocked'){note(h,'notice',a.text);return true;}
  if(a.tag==='skip'){arrive(s,h);return true;}
  if(a.tag==='work'){
    applyCountyWork(s,a.job,carBy(s,s.player.vehicleId),{...h,notify:text=>note(h,'slip',text)});
    return true;
  }
  if(a.tag==='neighbor') {
    const result=useNeighborAction(s,a.choice);
    if(result.save)h.checkpoint();
    note(h,result.key,result.text);return true;
  }
  if(a.tag==='coach') {
    const stop=stopAt(s)!;
    const home=stop!=='latchford'?stop:c.home;
    const outbound=stop!=='latchford',nodes=coachPath(home,outbound);
    const heading=Math.atan2(nodes[1].x-nodes[0].x,-(nodes[1].z-nodes[0].z));
    // The coach pulls in at the first clear spot along its own lane; it never shoves a car aside.
    const lane=dist(nodes[0],nodes[1])||1, start=[0,8,16].map(k=>Math.min(k,lane-1)/lane)
      .map(t=>({x:nodes[0].x+(nodes[1].x-nodes[0].x)*t,z:nodes[0].z+(nodes[1].z-nodes[0].z)*t}))
      .find(p=>h.fits(COACH_ID,'intercity-coach',p,heading,true));
    if(!start){note(h,'notice','The coach can’t pull in while the stop is blocked. Clear the lane and try again.');return true;}
    c.home=home;
    h.checkpoint(); note(h,'depart','County shift coach · Ride along or interact to skip to your stop.');
    const bus=h.spawn(COACH_ID,'intercity-coach',start,heading);
    park(start,bus,heading);
    bus.driver='player'; s.player.vehicleId=bus.id; Object.assign(s.player,nodes[0],{heading});
    c.ride={outbound,nodes,next:1,elapsed:0}; return true;
  }
  if(a.tag==='accept') {
    // The waybill is signed only when both the wagon and the sealed truck have a clear bay.
    const wagonAt=carBy(s,WAGON_ID)?COUNTY.wagon:safePose(h,WAGON_ID,'alder-country',COUNTY.wagon,Math.PI/2);
    const truckAt=carBy(s,TRUCK_ID)?COUNTY.farm:safePose(h,TRUCK_ID,'harbor-flatbed',COUNTY.farm,-Math.PI/2);
    if(!wagonAt||!truckAt){note(h,'notice','Nell can’t release the wagon and truck while their bays are blocked. Clear the yard and sign again.');return true;}
    c.stage='collect';
    h.spawn(WAGON_ID,'alder-country',wagonAt,Math.PI/2);
    h.spawn(TRUCK_ID,'harbor-flatbed',truckAt,-Math.PI/2);
    note(h,'waybill','Nell Sayer · Take our wagon to Three Elms. Bring back the sealed truck. I need two weights on that same load.');
  } else if(a.tag==='weigh') {
    const first=c.stage==='private'; c.stage=first?'public':'unload'; c.settle=0;
    note(h,'print',first?'Buyer’s slip · 17,420 lb. Keep the seal intact. Get the second reading at North Drain.':'County slip · 18,060 lb. Same seal. Short by 640 lb. Bring the load back to Latchford.');
  } else if(a.tag==='unload') { c.cleanLoad=(carBy(s,TRUCK_ID)?.health??0)>=85; c.stage='ticket';note(h,'unload','Load received. On foot, give the ticket to Nell or sell it at Vesper Freight Exchange.'); }
  else {
    const local=a.tag==='growers', pay=(local?250:550)+(c.cleanLoad?50:0);
    const pickupAt=!local?undefined:carBy(s,'growers-pickup')?pt(1593,-352):safePose(h,'growers-pickup','workhorse',pt(1593,-352),Math.PI/2);
    if(local && !pickupAt){note(h,'notice','The growers’ pickup bay is blocked. Clear the lot beside the weigh office first.');return true;}
    if(!h.reward('county_short_weight',pay)) return true;
    c.stage=local?'growers':'buyer'; s.stats.completedJobs++;
    if(pickupAt) h.spawn('growers-pickup','workhorse',pickupAt,Math.PI/2);
    note(h,'paid',local?'Nell posted both weights. The growers left their pickup keys for you. Paid $'+pay+'.':'The buyer folds the public slip into his coat. Denny’s freight slips now pay you an extra $75. Paid $'+pay+'.');
  }
  h.checkpoint(); return true;
}
/** Advance the passenger coach along the same road as a player-driven vehicle. */
export function stepCoach(s:GameState,dt:number,h:Hooks) {
  const ride=s.county.ride, car=carBy(s,COACH_ID);
  if(!ride || !car) return;
  ride.elapsed+=dt; car.previous={x:car.x,z:car.z,heading:car.heading};
  const speed=Math.min(21,4+ride.elapsed*3), start={x:car.x,z:car.z}, next=ride.next; let travel=dt*speed;
  while(travel>0 && ride.next<ride.nodes.length) {
    const p=ride.nodes[ride.next], d=dist(car,p);
    if(d<=travel){car.x=p.x;car.z=p.z;travel-=d;ride.next++;continue;}
    car.x+=(p.x-car.x)*travel/d;car.z+=(p.z-car.z)*travel/d;travel=0;
  }
  if(ride.next>=ride.nodes.length){coachBlocked.delete(s);arrive(s,h);return;}
  // Scripted transport yields like traffic: it never advances into another vehicle.
  // A blocked coach waits and re-accelerates; after eight seconds the driver lets
  // the passenger off at their stop, so nobody is trapped behind a parked car.
  const moved=Math.hypot(car.x-start.x,car.z-start.z), ahead=moved>.01?Math.atan2(car.x-start.x,-(car.z-start.z)):car.heading;
  if(s.vehicles.some(v=>v!==car&&v.health>0&&vehicleContact({...car,heading:ahead},v,.3))){
    car.x=start.x;car.z=start.z;ride.next=next;ride.elapsed=0;car.vx=0;car.vz=0;car.speed=0;
    const waited=(coachBlocked.get(s)??0)+dt; coachBlocked.set(s,waited);
    if(waited>8){coachBlocked.delete(s);note(h,'notice','Traffic blocks the coach. The driver lets you off at your stop.');arrive(s,h);}
    return;
  }
  coachBlocked.delete(s);
  car.vx=(car.x-start.x)/dt;car.vz=(car.z-start.z)/dt;car.speed=speed;car.heading=Math.atan2(car.vx,-car.vz);car.wheelSpin+=speed*dt;
  Object.assign(s.player,{x:car.x,z:car.z,heading:car.heading,moving:true});
}
export function populateCounty(s:GameState,h:Hooks) {
  streamCountyVehicles(s,h.trySpawn,h.view);
  if(s.county.ride || s.time<s.county.nextLayover)return;
  s.county.nextLayover=s.time+.65;
  const bus=carBy(s,COACH_ID);
  if(!bus && at(s,COUNTY.latchford,104))h.trySpawn(COACH_ID,'intercity-coach',pt(1539,-331.2),-Math.PI/2);
  if(bus && !at(s,COUNTY.latchford,141))s.vehicles=s.vehicles.filter(v=>v!==bus);
}
/** `grounded` is false in aircraft, boats and the water: work slips and the Short Weight load keep
 * their clocks and failure checks, while traffic, the opening notice and bank crossings wait for the road. */
export function stepCounty(s:GameState,dt:number,h:Hooks,grounded=true) {
  const c=s.county;
  if(!countyOpen(s) || c.ride) return;
  if(grounded)populateCounty(s,h);
  if(c.work)stepCountyWork(s,dt,{checkpoint:h.checkpoint,notify:text=>note(h,'slip',text)});
  if(grounded && !c.announced){c.announced=true;h.checkpoint();if(!s.regional?.sale)note(h,'open','Vesper shift complete. County 8 is open. Drive east through Switchyard or board the county coach.');}
  if(grounded && s.player.z>=-772 && s.player.z<=112 && ((!c.east && s.player.x>=EAST_BANK) || (c.east && s.player.x<COUNTY_EDGE-5))) {
    c.east=!c.east;c.visited ||= c.east; h.checkpoint();
    const county8=Math.abs(s.player.z-COUNTY.bridge.z)<20&&s.player.x<EAST_BANK+44;
    note(h,'bank',c.east?(county8?'Bellwether County · County 8 to Latchford':'Bellwether County · '+countyPlace(s.player)):'Vesper Bay · Switchyard freight crossing');
  }
  const truck=carBy(s,TRUCK_ID);
  if(carrying(s) && truck && truck.health<=0 && !(truck.damage?.burning && !truck.damage.exploded)) {
    // The replacement waits for a clear bay at Three Elms; the retry commits only once it is placed.
    const bay=safePose(h,TRUCK_ID,'harbor-flatbed',COUNTY.farm,-Math.PI/2);
    if(!bay){
      if(s.time>=(recoveryNotice.get(s)??0)){recoveryNotice.set(s,s.time+20);note(h,'notice','The load was lost. Three Elms is clearing a bay for the replacement truck.');}
      return;
    }
    recoveryNotice.delete(s);
    if(s.player.vehicleId===truck.id){s.player.vehicleId=null;Object.assign(s.player,COUNTY.nell);}
    park(bay,truck,-Math.PI/2);truck.health=100;truck.wreckTimer=0;repairVehicleDamage(truck);c.stage='collect';c.settle=0;
    h.checkpoint();note(h,'retry','The load was lost. Three Elms has a replacement. Both scales require a fresh ticket.');return;
  }
  if(c.stage==='collect' && s.player.vehicleId===TRUCK_ID){c.stage='private';h.checkpoint();note(h,'load','Seal 046 · Bring this truck to the co-op scale.');}
  const target=c.stage==='private'?COUNTY.privateScale:c.stage==='public'?COUNTY.publicScale:null;
  c.settle=target && truck && s.player.vehicleId===truck.id && truck.speed<1 && at(s,target,5.2)?Math.min(1.3,c.settle+dt):0;
}
export function countyObjective(s:GameState):Objective|null {
  if(!countyOpen(s) || busy(s)) return null;
  const c=s.county;
  const objective=(title:string,detail:string,target:Vec2|null,label:string,progress:number,county:Objective['county']='pass'):Objective=>({title,detail,target,label,progress,county});
  if(c.ride) return objective('County shift coach','Ride through the fields or interact to skip.',c.ride.outbound?COUNTY.latchford:COUNTY[c.home],'COUNTY 8',.5,'coach');
  const work=countyWorkObjective(s);
  if(work)return work;
  const survey=surveyObjective(c.survey);
  if(survey && !farmWorking(s))return survey;
  if(c.stage==='available') return c.east || s.player.x>COUNTY_EDGE ?
    objective('Latchford weigh office','Meet Nell on foot at the signed scale window, east of Latchford Square.',COUNTY.nell,'NELL SAYER',0):
    objective('Bellwether County is open','Drive east over County 8 or board at the Switchyard shelter.',COUNTY.bridge,'COUNTY 8 · EASTBOUND',0);
  const targets:Record<string,[string,Vec2,string,number]>={
    collect:['Take the co-op wagon or your car to the red barn. Collect the sealed farm truck.',COUNTY.farm,'THREE ELMS',.12],
    private:['Stop the sealed truck on the co-op scale and print its ticket.',COUNTY.privateScale,'BUYER’S SCALE',.32],
    public:['Buyer 17,420 lb · Follow Mill Road to North Drain. Weigh the same truck.',COUNTY.publicScale,'COUNTY SCALE',.55],
    unload:['Public 18,060 lb · Buyer 17,420 lb. Return the truck to the receiving bay.',COUNTY.unload,'CO-OP RECEIVING',.74],
    ticket:['Give Nell the ticket for $250 and the growers’ pickup, or sell it at Vesper Freight Exchange for $550. Clean load adds $50.',c.east?COUNTY.nell:COUNTY.buyer,'TWO TICKETS · CHOOSE A RECIPIENT',.9],
  };
  const next=targets[c.stage];
  if(next) {
    const truck=carBy(s,TRUCK_ID),needsTruck=['private','public','unload'].includes(c.stage)&&s.player.vehicleId!==TRUCK_ID;
    return objective('Short Weight',needsTruck?'Retrieve the sealed farm truck to continue.':next[0],needsTruck&&truck?truck:next[1],needsTruck?'SEALED FARM TRUCK':next[2],next[3],'waybill');
  }
  if(c.east) return objective('Latchford · shift complete','Explore the county. County 8 and the free coach both lead back to Vesper Bay.',COUNTY.latchford,'RETURN COACH',1);
  return null;
}

