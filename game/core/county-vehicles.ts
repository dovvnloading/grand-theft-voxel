import { at } from '../regions/atlas';
import { regionAt, REGIONS, stageForChapter } from '../regions/world';
import { chapterNumber } from '../regions/chapter';
import { BUS_SERVICES, UPPER_HAUL_LOOP } from '../regions/transit';
import { COUNTY_ROADS } from '../bellwether';
import { COUNTY_PARKING } from '../county-businesses';
import { canSpawnVehicle, vehicleDefinition, type VehicleTrafficZone } from '../vehicle-catalog';
import type { GameState, Vec2, VehicleState, ViewBounds } from './types';

export const COUNTY_FLEET_LIMIT = 26;
type Spawn = (id:string,model:string,point:Vec2,heading:number)=>VehicleState | undefined;
const distance=(a:Vec2,b:Vec2)=>Math.hypot(b.x-a.x,b.z-a.z);
const road=(name:string)=>COUNTY_ROADS.find(r=>r.name===name)!.nodes;
const arterial=road('County 8'), mill=road('Mill Road'), drove=road('Drove Lane');
const milk=road('Milk Round'), garden=road('Garden track'), town=road('Mill Street');

// Each circuit shares the actual road vertices, including the seam back onto County 8.
const backAlong=(nodes:Vec2[],from:Vec2,to:Vec2)=>{
  const at=(p:Vec2)=>nodes.findIndex(n=>n.x===p.x && n.z===p.z);
  return nodes.slice(at(to)+1,at(from)).reverse();
};
function circuit(points:Vec2[],offset:number,reverse=false) {
  const ordered=reverse?[...points].reverse():points, n=ordered.length;
  const nodes=ordered.map((p,i)=>{
    const prev=ordered[(i+n-1)%n],next=ordered[(i+1)%n];
    const incoming=distance(prev,p),outgoing=distance(p,next);
    const nx=(prev.z-p.z)/incoming+(p.z-next.z)/outgoing, nz=(p.x-prev.x)/incoming+(next.x-p.x)/outgoing;
    const scale=offset/Math.max(1,nx*(p.z-next.z)/outgoing+nz*(next.x-p.x)/outgoing);
    return {x:p.x+nx*scale,z:p.z+nz*scale};
  });
  const ends:number[]=[];let length=0;
  nodes.forEach((p,i)=>{length+=distance(p,nodes[(i+1)%n]);ends.push(length);});
  return {nodes,ends,length};
}
const north=[...mill,...backAlong(arterial,mill.at(-1)!,mill[0])];
const south=[...drove,...backAlong(arterial,drove.at(-1)!,drove[0])];
const milkRound=[...milk,...backAlong(garden,milk.at(-1)!,garden[0]),garden[0],...backAlong(drove,garden[0],milk[0])];
const alley=road('Station Alley');
const village=[...arterial.filter(p=>p.x>=1500 && p.x<=1580),...alley,...backAlong(town,alley.at(-1)!,town[0]),town[0]];
const forecourt=road('Station forecourt');
const west=[...forecourt,...backAlong(arterial,forecourt.at(-1)!,forecourt[0])];
const cutting=[{x:1156,z:8},{x:1160,z:-15},{x:1165,z:-23},{x:1171,z:-21},{x:1166,z:3},{x:1161,z:12}];
// The harvester works inside the broad oilseed parcel east of Front Gate.
// All turns have a generous headland; the 4.8 m header never enters a lane.
const harvest=[{x:1210,z:-280},{x:1214,z:-292},{x:1224,z:-297},{x:1264,z:-297},
  {x:1274,z:-287},{x:1274,z:-247},{x:1264,z:-237},{x:1220,z:-237},{x:1210,z:-247}];
// The packing-house apron sits east of the apple rows and clear of parked lorries.
const orchard=[{x:916,z:-606},{x:924,z:-606},{x:932,z:-598},{x:934,z:-584},
  {x:928,z:-576},{x:916,z:-579},{x:912,z:-590}];
// A separate headland west of Front Gate keeps the rowcrop tractor out of
// the harvester's circuit and away from the hay bales in the field's centre.
const rowcrop=[{x:1125,z:-263},{x:1134,z:-272},{x:1159,z:-272},{x:1170,z:-261},
  {x:1170,z:-232},{x:1160,z:-221},{x:1135,z:-221},{x:1125,z:-231}];
const local=(id:string,model:string,points:Vec2[],offset:number,reverse:boolean,phase:number,speed:number,
  zone:VehicleTrafficZone='bellwether-roads')=>
  ({id,model,route:circuit(points,offset,reverse),phase,speed,zone});
export const COUNTY_TRAFFIC = [
  local('bellwether-hauler','workhorse',north,2.1,false,.31,10),
  local('latchford-estate','alder-country',north,2.1,true,.52,11),
  local('bw-mill-carrier','paper-route',north,2.1,false,.78,9),
  local('bw-drove-pickup','bramble-farmstead',south,1.7,false,.12,9),
  local('bw-feed-haul','ironwood-stakeside',south,1.7,true,.59,8),
  local('bw-creamery-round','union-refrigerated',milkRound,1.45,false,.11,7.4,'bellwether-farms'),
  local('bw-dairy-ute','bramble-ute',milkRound,1.4,true,.48,8,'bellwether-farms'),
  local('bw-town-delivery','union-panel',village,1.75,false,.08,6.8,'bellwether-village'),
  local('bw-shift-car','crown-regent',village,1.75,true,.63,7.8,'bellwether-village'),
  local('bw-heron-runabout','mica-lx',west,1.65,false,.73,6.3,'bellwether-village'),
  local('bw-cutting-tractor','fieldhand-tractor',cutting,0,false,.2,3.3,'bellwether-farms'),
  local('bw-rowcrop-round','fieldhand-rowcrop',rowcrop,0,false,.73,3.8,'bellwether-farms'),
  local('bw-orchard-round','fieldhand-orchard',orchard,0,false,.18,2.8,'bellwether-farms'),
  local('bw-oilseed-harvest','threshing-king',harvest,0,false,.62,3.1,'bellwether-farms'),
];
const urbanCircuits=[
  ['north-works','intercity-coach',400,-980,552,-1194,8],['north-pattern','paper-route',286,-1080,400,-980,9],['north-market','alder-country',-284,-1524,-172,-1414,8],['north-belt','bramble-ute',-400,-1776,552,-884,11],
  ['salt-fish','union-refrigerated',1570,258,1690,372,8],['salt-school','ferry-connector',1052,372,1300,594,8],['salt-strand','alder-country',1690,594,1784,824,9],
  ['charter-fare','crown-regent',868,-2462,1140,-2120,10],['charter-hotel','hotel-shuttle',1140,-2840,1410,-2588,8],['charter-courts','mica-lx',1546,-2348,1690,-2120,9]
] as const;
const regionalTraffic=urbanCircuits.flatMap(([id,model,x,z,x2,z2,speed],i)=>{
  const pts=[at(x,z),at(x2,z),at(x2,z2),at(x,z2)],back=local(id+'-return',i%2?'crown-regent':'union-panel',pts,2,true,.62,speed*.88);
  return id==='north-works'?[back]:[local(id,model,pts,2.0,false,.18,speed),back];
});
regionalTraffic.push(local('upper-feed-haul','ironwood-stakeside',UPPER_HAUL_LOOP,1.5,false,.23,7));
const serviceCards=new Map(BUS_SERVICES.map(service=>{
  const duty=local(service.id,service.model,service.points,service.lane,false,0,service.speed);
  regionalTraffic.push(duty);
  const indexOf=(p:Vec2)=>service.points.findIndex(n=>n.x===p.x && n.z===p.z);
  const first=indexOf(service.firstApproach.landmark),ends=duty.route.ends;
  const firstDistance=(first===0?0:ends[first-1])-service.firstApproach.leadIn;
  return [service.id,{service,firstDistance,stops:new Map(service.stops.map(stop=>[indexOf(stop.curb),stop.seconds]))}] as const;
}));
const regionalStages=new Map(regionalTraffic.map(duty=>{
  const id=serviceCards.get(duty.id)?.service.region??regionAt(duty.route.nodes[0])?.id;
  return [duty.id,REGIONS.findIndex(r=>r.id===id)+1] as const;
}));
const allTraffic=[...COUNTY_TRAFFIC,...regionalTraffic];
const duties=new Map(allTraffic.map(duty=>[duty.id,duty]));
export const scheduledRegionalBus=(id:string)=>serviceCards.has(id);
export const countyCruiseSpeed=(id:string)=>duties.get(id)?.speed;
const layovers=new WeakMap<VehicleState,{index:number;started:number;until:number}>();
/** A stopped bus keeps its lane, brake lamps and collision body while its passengers use the curb. */
export function busStopSpeed(s:GameState,car:VehicleState):number|undefined {
  const service=serviceCards.get(car.id);
  if(!service || car.driver!=='traffic')return;
  const seconds=service.stops.get(car.routeIndex),last=layovers.get(car);
  if(!seconds){if(last)layovers.delete(car);return;}
  if(last?.index===car.routeIndex)return s.time<last.until?0:undefined;
  const remaining=distance(car,car.route[car.routeIndex]);
  if(remaining>16)return;
  if(remaining>1.2)return Math.min(service.service.speed,Math.max(.7,Math.sqrt(3.8*(remaining-1.2))));
  if(car.speed<.55){
    layovers.set(car,{index:car.routeIndex,started:s.time,until:s.time+seconds});
    const fleet=pools.get(s.county);
    if(car.id==='north-works' && fleet)fleet.canteenUntil=s.time+seconds+45;
  }
  return 0;
}
export function stoppedForPassengers(car:VehicleState,time:number) {
  const stop=layovers.get(car);
  return car.driver==='traffic' && car.health>0 && car.speed<.6 && stop && time<stop.until?time-stop.started:undefined;
}
const fleetIds=new Set([...duties.keys(),...COUNTY_PARKING.map(space=>space.id)]);
export const isCountyFleetCar=(id:string)=>fleetIds.has(id);
type FleetMemory={
  next:number; last:Vec2; stored:Map<string,VehicleState>;
  collected:Set<string>;
  canteenUntil?:number;
  // Distance at game time zero for traffic sleeping outside the active district.
  offsets:Map<string,number>;
};
const pools=new WeakMap<GameState['county'],FleetMemory>();
export const canteenServing=(s:GameState)=>s.time<(pools.get(s.county)?.canteenUntil??0);
export function fleetVehicle(s:GameState,id:string) {
  return s.vehicles.find(v=>v.id===id) ?? pools.get(s.county)?.stored.get(id);
}
export function releaseServicedCar(s:GameState,id:string) {
  pools.get(s.county)?.collected.add(id);
}

/** Off camera with the vehicle's footprint plus a margin, the rule city streaming uses (#131). Without a view, distance decides. */
function offCamera(p:Vec2,modelId:string,view?:ViewBounds):boolean {
  if(!view)return true;
  const spec=vehicleDefinition(modelId)?.spec,r=(spec?Math.hypot(spec.width,spec.length)/2:4)+18;
  return p.x+r<view.minX || p.x-r>view.maxX || p.z+r<view.minZ || p.z-r>view.maxZ;
}
/** Fire, heat, suppression and a rolling unmanned car keep simulating until they settle (#130):
 * storage freezes a vehicle's clocks, so only settled vehicles are stored. */
const activeHazard=(car:VehicleState)=>!!car.damage && (car.damage.burning && !car.damage.exploded || car.damage.heat>.05 || car.damage.suppression>0)
  || car.driver!=='traffic' && Math.abs(car.speed)>.5;

/** Parked equipment and moving routes share a bounded set of real, enterable vehicles. */
export function streamCountyVehicles(s:GameState,spawn:Spawn,view?:ViewBounds) {
  let pool=pools.get(s.county);
  if(!pool) {
    if(s.player.x<570 && !regionAt(s.player))return;
    pool={next:0,last:{x:0,z:0},stored:new Map(),offsets:new Map(),collected:new Set()};
    pools.set(s.county,pool);
  }
  if(s.time<pool.next && distance(s.player,pool.last)<65)return;
  pool.last={x:s.player.x,z:s.player.z};pool.next=s.time+.45;
  const protectedIds=new Set([s.player.vehicleId,s.county.parked?.id,s.checkpoint.vehicle.id,
    s.county.work?.vehicleId,s.city.active?.vehicleId,s.sideJob.carId,s.story.ride,s.regional?.ride,
    s.businesses.active?.vehicleId,s.businesses.active?.serviceVehicleId,
    ...Object.values(s.protagonists.poses).map(pose=>pose.vehicleId),
    ...s.rare.vehicles.map(car=>car.id),...s.peds.map(p=>p.vehicleId)]);
  const active=new Set<string>();
  for(let i=s.vehicles.length-1;i>=0;i--){
    const car=s.vehicles[i];
    if(!fleetIds.has(car.id))continue;
    if(distance(car,s.player)<164 || protectedIds.has(car.id) || activeHazard(car) || !offCamera(car,car.modelId,view)){active.add(car.id);continue;}
    const duty=duties.get(car.id);
    if(duty && car.driver==='traffic' && car.health>0){
      const end=duty.route.ends[(car.routeIndex+duty.route.nodes.length-1)%duty.route.nodes.length];
      pool.offsets.set(car.id,end-distance(car,duty.route.nodes[car.routeIndex])-s.time*duty.speed);
    }
    if(pool.collected.delete(car.id) && distance(car,{x:1545,z:-359.5})<13)pool.stored.delete(car.id);
    else pool.stored.set(car.id,car);
    s.vehicles.splice(i,1);
  }
  // Returning a previously taken car to its saved parking place must not produce a twin.
  const absent=(id:string)=>!active.has(id) && s.safehouse.garage?.id!==id && active.size<COUNTY_FLEET_LIMIT;
  function wake(id:string,model:string,point:Vec2,heading:number){
    // Nothing appears inside the picture: wake only where the camera cannot see the footprint (#131).
    if(distance(point,s.player)>125 || !offCamera(point,model,view))return;
    const car=spawn(id,model,point,heading);
    if(car){pool!.stored.delete(id);active.add(id);}
    return car;
  }
  const chapter=chapterNumber(s.regional),stage=stageForChapter(chapter);
  for(const duty of allTraffic){
    if(!absent(duty.id))continue;
    const saved=pool.stored.get(duty.id);
    if(!saved && vehicleDefinition(duty.model)?.availability.regional
      && !canSpawnVehicle(duty.model,{source:'traffic',zone:duty.zone}))continue;
    if(saved && (saved.driver!=='traffic' || saved.health<=0)){
      const car=wake(duty.id,saved.modelId,saved,saved.heading);
      // Stored vehicles were settled; return them at rest with no stale interpolation segment (#130).
      if(car)Object.assign(car,saved,{previous:{x:saved.x,z:saved.z,heading:saved.heading},speed:0,vx:0,vz:0});
      continue;
    }
    if((regionalStages.get(duty.id)??0)>stage || duty.id==='upper-school' && (chapter!==21 || s.city.freeRoam))continue;
    const {length,ends,nodes}=duty.route,card=serviceCards.get(duty.id);
    let offset=pool.offsets.get(duty.id)??duty.phase*length;
    if(card && !pool.offsets.has(duty.id) && distance(s.player,card.service.firstApproach.landmark)<63)
      offset=card.firstDistance-s.time*duty.speed;
    const along=((offset+s.time*duty.speed)%length+length)%length;
    const leg=ends.findIndex(end=>end>along),next=(leg+1)%nodes.length,a=nodes[leg],b=nodes[next];
    const t=1-(ends[leg]-along)/distance(a,b);
    const p={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},heading=Math.atan2(b.x-a.x,a.z-b.z);
    const car=wake(duty.id,saved?.modelId??duty.model,p,heading);
    if(car && card)pool.offsets.set(duty.id,offset);
    if(car)Object.assign(car,saved??{},p,{heading,previous:{...p,heading},driver:'traffic',role:'traffic',speed:duty.speed,
      health:saved?.health??100,vx:Math.sin(heading)*duty.speed,vz:-Math.cos(heading)*duty.speed,route:nodes,routeIndex:next});
  }
  for(const space of COUNTY_PARKING){
    if(!absent(space.id))continue;
    const saved=pool.stored.get(space.id),pose=saved??space;
    if(space.id==='bw-storm-watch' && !saved && !s.county.sheltering)continue;
    const car=wake(space.id,saved?.modelId??space.model,pose,pose.heading);
    if(car && saved)Object.assign(car,saved);
    else if(car && space.paint!==undefined)car.color=space.paint;
  }
}
