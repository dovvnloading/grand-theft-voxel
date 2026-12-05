import { dressCivilian, type CivilianRole } from '../civilian-cast';
import { CROWD_LIMIT, crowdRandom, type CrowdPedestrian } from './crowd';
import { REGIONS,regionAt } from '../regions/world';
import { EAST_BANK } from '../bellwether';
import type { SidewalkActivity } from './sidewalk-life';
import { encounterCast } from './street-encounters';
import { CLUBGOER, DOORMAN } from './palace-witness';
import { clearFootSegment } from './foot-navigation';
import { stoppedForPassengers } from './county-vehicles';
import { pointVehicleContact } from './vehicle-footprint';
import { WORKS_CURB } from '../regions/transit';
import { charterClosingAge, chapterNumber } from '../regions/chapter';
import { EXCHANGE_PAVEMENT, FOUNDERS_PAVEMENT, strandShop } from '../regions/coast-and-charter';
import type { GameState, Vec2, WorldDefinition } from './types';

type Pose=SidewalkActivity['settled'];
type Stop=Vec2 & {pose:Pose; seconds:number; lookX:number; lookZ:number};
const stop=(x:number,z:number,pose:Pose,seconds:number,lookX=0,lookZ=-1):Stop=>({x,z,pose,seconds,lookX,lookZ});
interface Regular {id:string; role:CivilianRole; coat:number; skin:number; stops:[Stop,Stop]; shelter?:Stop}
const regular=(id:string,role:CivilianRole,coat:number,skin:number,a:Stop,b:Stop,shelter?:Stop):Regular=>({id:'county-'+id,role,coat,skin,stops:[a,b],shelter});
export const COUNTY_REGULARS:readonly Regular[]=[
  regular('etta','pensioner',0x697b83,0xbc9271,stop(778,-338,'read',13),stop(785,-337,'work',7),stop(778,-339.9,'rest',7)),
  regular('ditch-keeper','gardener',0x958450,0x946e54,stop(768,-361,'kneel',8),stop(797,-361,'work',7)),
  regular('mill-neighbor','shopper',0x715363,0xc5a180,stop(1041,-501,'work',10),stop(1056,-502,'rest',7)),
  regular('ada','server',0xaf6952,0x9d7253,stop(1511,-332.4,'work',8),stop(1522,-332.4,'work',7),stop(1517,-333.6,'work',8)),
  regular('coach-regular','regular',0x5b7592,0xbc8f69,stop(1537,-333.2,'read',11),stop(1547,-331.5,'listen',6),stop(1537.5,-338.6,'rest',10)),
  regular('porter','courier',0x5e7475,0x815c48,stop(1519,-308.2,'work',8),stop(1531,-308.2,'work',5),stop(1520,-306.96,'rest',8)),
  regular('orchard-grower','gardener',0xb28a49,0xd5ab82,stop(1534,-307.7,'work',10),stop(1543,-310.8,'talk',6),stop(1537,-306.7,'read',8)),
  regular('post-carrier','postie',0x6a718b,0x9e795d,stop(1518,-362,'read',7),stop(1536,-361,'walk',3),stop(1516,-362,'rest',8)),
  regular('grange-clerk','clerk',0x86634f,0xc39a74,stop(1568,-363.7,'read',11),stop(1577,-362.6,'work',8)),
  regular('mill-hand','stevedore',0x948056,0x8f6c4f,stop(1630,-300,'work',9),stop(1648,-300,'read',6)),
  regular('stockman','gardener',0x697c59,0xd5ae86,stop(1253.6,-122,'work',6),stop(1253.6,-106,'rest',10)),
  regular('drain-tender','mechanic',0x978756,0x947157,stop(1415,-520,'read',8),stop(1432,-520,'work',10)),
  regular('apple-picker','gardener',0xa68c5b,0xa67d5a,stop(905,-620,'work',9),stop(918,-620,'rest',7)),
  regular('flood-reader','regular',0x79858b,0xc19874,stop(1208,-660,'read',10),stop(1210,-667,'kneel',7)),
  regular('forester','mechanic',0x987859,0xb79271,stop(1567,-660,'work',10),stop(1577,-660,'read',7)),
  regular('plot-holder','gardener',0x708166,0xb38c69,stop(1576,-123,'kneel',9),stop(1585,-123,'work',6)),
  regular('shepherd','gardener',0x7b8669,0xb89774,stop(1662,63,'rest',10),stop(1663,68,'work',7)),
  regular('milk-recorder','clerk',0x809b99,0xb98b68,stop(1350,-84,'read',7),stop(1359,-84,'work',12)),
  regular('milker','gardener',0x697966,0xcc9b72,stop(1367,-84,'work',9),stop(1374,-80,'walk',5)),
  regular('fuel-attendant','mechanic',0x9e5c49,0xa48369,stop(913,-329,'work',10),stop(924,-329,'rest',5)),
  regular('engine-keeper','mechanic',0x566579,0xc08e6c,stop(1524,-410.7,'work',13),stop(1534,-410.5,'read',8)),
  regular('district-nurse','clerk',0xaac3bc,0x906c56,stop(1551,-410.2,'rest',8),stop(1559,-409.7,'read',6)),
  regular('cold-store-porter','stevedore',0x657782,0xae7c5b,stop(1580,-407.6,'work',12),stop(1589,-407.6,'work',8)),
  regular('net-mender','stevedore',0x9b895b,0xb68a6d,stop(740,-586.8,'kneel',9),stop(744,-589,'work',12)),
  regular('ridge-electrician','mechanic',0xa18c54,0x9f785a,stop(1371,-730.5,'read',8),stop(1380,-730,'work',7)),
  regular('east-pump-hand','mechanic',0x688383,0xc19a7d,stop(1664,-508,'work',11),stop(1674,-508,'rest',6)),
  regular('hay-hand','gardener',0x8f774c,0xa07962,stop(1191,15,'work',12),stop(1201,17,'walk',6)),
];
// Palace Boardwalk sits inside Saltmere's streamed crowd. Visitors stroll between benches on the
// promenade (clear of the shopfronts at x 1814) and the pier stem.
const roles:CivilianRole[]=['shopper','regular','pensioner','shopper'];
const boardwalkStrollers=[606,640,672,704,736,790,822,856,888,920].map((z,i)=>regular('boardwalk-'+i,roles[i%4],
  [0x697d83,0xa97954,0x987c75,0x706d82][i%4],[0xc29476,0xa77b5b,0x886451][i%3],
  stop(i%2?1801:1809,z,i%3?'rest':'read',8+i%5,i%2?1:-1,0),stop(i%2?1809:1801,z+18,'rest',6+i%4,i%2?-1:1,0)))
  .concat([0,1,2,3].map(i=>regular('pier-'+i,roles[(i+1)%4],[0x987c75,0x697d83,0x706d82,0xa97954][i],[0xa77b5b,0xc29476,0x886451,0xc29476][i],
    stop(1832+i*14,757+(i%2)*12,'rest',9,0,i%2?-1:1),stop(1840+i*12,763,'read',7,0,i%2?1:-1))));
const regionalJobs=[...REGIONS.flatMap(region=>region.lots.filter(l=>l.sign||l.variant%7===0).map(l=>{
  const front=l.z+l.front*(l.depth/2+(strandShop(l)?4.7:3.1)),reach=Math.max(1.5,Math.min(6,l.width*.36));
  const role:CivilianRole=l.form==='mill'||l.form==='ice'?'stevedore':l.form==='pump'||l.form==='depot'?'mechanic':l.form==='hospital'?'clerk':l.form==='market'?'shopper':l.form==='barn'?'gardener':'regular';
  const a=stop(l.x-reach,front,role==='mechanic'?'kneel':'work',7,1,-l.front),b=stop(l.x+reach,front,role==='shopper'?'read':'rest',6,-1,-l.front);
  return regular('region-'+l.id,role,[0x697d83,0xa97954,0x987c75,0x706d82][l.variant%4],[0xc29476,0xa77b5b,0x886451][l.variant%3],a,b);
})),...boardwalkStrollers];
const clockhouseCrew=[
  regular('clockhouse-fitter','mechanic',0x986e4d,0x9c765c,stop(381,-971.65,'rest',18),stop(383,-972.2,'talk',12)),
  regular('clockhouse-patternmaker','stevedore',0x526c71,0xc89772,stop(376,-971.65,'work',16),stop(378,-971.8,'rest',14)),
];
const supperGuests=[
  {door:{x:892,z:-2131.95},departure:4,
    job:regular('charter-machinist','mechanic',0x596f72,0xb58c6f,stop(884.7,-2126.35,'rest',20),stop(883.5,-2125.7,'listen',14))},
  {door:{x:892.8,z:-2131.95},departure:8,
    job:regular('charter-delegate','clerk',0x976863,0x916d52,stop(886.1,-2126.4,'talk',16),stop(887.4,-2126.0,'rest',15))},
];
const shiftWorkers=[...clockhouseCrew,...supperGuests.map(g=>g.job)];
const duties=new Map([...COUNTY_REGULARS,...regionalJobs,...shiftWorkers].map(job=>[job.id,job]));
const regionalCrowds=new WeakMap<GameState['county'],{base:CrowdPedestrian[];at:Vec2;locals:Map<string,CrowdPedestrian>}>();
const drained=stop(1424,-520,'read',12,0,-1);
const distance=(a:Vec2,b:Vec2)=>Math.hypot(a.x-b.x,a.z-b.z);

function spawnLocal(job:Regular,index:number,time:number):CrowdPedestrian {
  const [a,b]=job.stops,length=distance(a,b),fraction=(index*.37+time*.016)%1;
  const x=a.x+(b.x-a.x)*fraction,z=a.z+(b.z-a.z)*fraction,heading=Math.atan2(b.x-a.x,a.z-b.z);
  const route={a,b,length,heading}, itinerary={legs:[route],slots:1,closed:false};
  const wardrobe=dressCivilian(crowdRandom((index+1)*239),undefined,job.role);
  return {id:job.id,...wardrobe,x,z,heading,previous:{x,z,heading},health:100,mode:'walk',vx:0,vz:0,knockdownTimer:0,bodyTimer:0,downTime:0,
    route,itinerary,leg:0,stopIndex:0,dwell:0,seated:0,engaged:false,progress:length*fraction,direction:1,walkSpeed:1.03+index%4*.11,panicFrom:{x,z},panicTimer:0,idleTimer:0,damageCooldown:0,
    cloth:job.coat,skin:job.skin,phase:index*1.7,moving:true,generation:0};
}
type BankCast={city:CrowdPedestrian[];bridge:CrowdPedestrian[];rural:CrowdPedestrian[];locals:CrowdPedestrian[]};
const casts=new WeakMap<GameState['county'],BankCast>();
function unloadWorksCoach(s:GameState,world:WorldDefinition,locals:Map<string,CrowdPedestrian>){
  const next=clockhouseCrew.findIndex(job=>!locals.has(job.id));
  if(next<0 || s.crowd.length>=CROWD_LIMIT)return;
  const bus=s.vehicles.find(v=>v.id==='north-works');
  if(!bus)return;
  const stopped=stoppedForPassengers(bus,s.time);
  if(stopped===undefined || stopped<.5+next*1.55)return;
  const sin=Math.sin(bus.heading),cos=Math.cos(bus.heading);
  const door={x:bus.x+sin*3.4+cos*1.97,z:bus.z-cos*3.4+sin*1.97};
  if(distance(s.player,door)<=1.2 || !clearFootSegment(door,door,world,.48) ||
    s.vehicles.some(v=>pointVehicleContact(door,.48,v)) || s.crowd.some(p=>distance(door,p)<=1.02))return;
  const job=clockhouseCrew[next],ped=spawnLocal(job,regionalJobs.length+next,s.time);
  const heading=bus.heading+Math.PI/2;
  Object.assign(ped,door,{previous:{...door,heading},heading});
  ped.generation=s.street.history.lives[ped.id]??0;
  countyDuty(ped,s,world,s.time);locals.set(ped.id,ped);s.crowd.push(ped);
}
function charterEvening(s:GameState,world:WorldDefinition,locals:Map<string,CrowdPedestrian>){
  const q=s.regional;
  if(!q||chapterNumber(q)<25)return;
  const atMarket=distance(s.player,FOUNDERS_PAVEMENT)<52;
  if(q.beat!=='done'&&q.charterClosingAt===undefined&&(atMarket||distance(s.player,EXCHANGE_PAVEMENT)<52)){
    q.charterClosingAt=s.time;
    // Returning to the last story checkpoint must not restart a closing shift. Keep its saved pose and haul.
    if(s.checkpoint.regional&&chapterNumber(s.checkpoint.regional)>=25)s.checkpoint.regional.charterClosingAt=s.time;
  }
  if(!atMarket)return;
  const age=charterClosingAge(q,s.time);
  for(const [i,{door,departure,job}] of supperGuests.entries()){
    if(age<departure||locals.has(job.id)||s.crowd.length>=CROWD_LIMIT)continue;
    const ped=spawnLocal(job,regionalJobs.length+clockhouseCrew.length+i,s.time);
    const curb=job.stops[0],length=distance(door,curb),t=Math.min(1,(age-departure)*ped.walkSpeed/length);
    const origin={x:door.x+(curb.x-door.x)*t,z:door.z+(curb.z-door.z)*t};
    if(!clearFootSegment(origin,curb,world,.48)||distance(origin,s.player)<1.1||
      s.vehicles.some(v=>pointVehicleContact(origin,.48,v))||s.crowd.some(p=>distance(p,origin)<.95))continue;
    const heading=Math.atan2(curb.x-door.x,door.z-curb.z);
    Object.assign(ped,origin,{heading,previous:{...origin,heading}});
    ped.generation=s.street.history.lives[ped.id]??0;
    countyDuty(ped,s,world,s.time);locals.set(job.id,ped);s.crowd.push(ped);
  }
}
/** Restore the exact city residents on the way back. Both banks share the ordinary crowd and its rendering budget. */
export function streamCountyResidents(s:GameState,world?:WorldDefinition) {
  let memory=regionalCrowds.get(s.county);const region=regionAt(s.player);
  if(region){
    if(!memory){memory={base:s.crowd,at:{x:Infinity,z:Infinity},locals:new Map()};regionalCrowds.set(s.county,memory);}
    if(distance(memory.at,s.player)>=32){
      memory.at={x:s.player.x,z:s.player.z};
      const jobs=[...regionalJobs,...shiftWorkers.filter(job=>memory!.locals.has(job.id))];
      const nearby=jobs.filter(j=>distance(s.player,j.stops[0])<145).sort((a,b)=>distance(a.stops[0],s.player)-distance(b.stops[0],s.player)).slice(0,CROWD_LIMIT);
      s.crowd=nearby.map(job=>{let ped=memory!.locals.get(job.id);if(!ped){ped=spawnLocal(job,regionalJobs.indexOf(job),s.time);ped.generation=s.street.history.lives[ped.id]??0;memory!.locals.set(ped.id,ped);}return ped;});
    }
    if(world && region.id==='northbank' && distance(s.player,WORKS_CURB)<95)unloadWorksCoach(s,world,memory.locals);
    if(world && region.id==='charter')charterEvening(s,world,memory.locals);
    return;
  }
  if(memory){s.crowd=memory.base;regionalCrowds.delete(s.county);}
  let cast=casts.get(s.county);
  const x=s.player.x;
  if(x<500){if(cast)s.crowd=cast.city;return;}
  if(x<565 && (!cast || s.crowd===cast.city))return;
  if(!cast){
    cast={city:s.crowd,bridge:[],rural:[],locals:COUNTY_REGULARS.map((job,i)=>spawnLocal(job,i,s.time))};
    for (const p of cast.locals) p.generation=s.street.history.lives[p.id] ?? 0;
    casts.set(s.county,cast);
  }
  const inland=x>(s.crowd===cast.rural?790:815);
  const target=inland?cast.rural:cast.bridge;
  if(s.crowd===target)return;
  target.length=0;
  const westEdge=inland?EAST_BANK-20:365;
  for(const p of cast.city){
    if(p.x>westEdge || p.friend || p.encounter || p.alarm || encounterCast.has(p.id) || p.id===CLUBGOER || p.id===DOORMAN)target.push(p);
  }
  // Residents keep their identity when the western approach goes to sleep behind the player.
  target.push(...cast.locals.slice(0,Math.max(0,CROWD_LIMIT-target.length)));
  s.crowd=target;
}
export function countyDuty(p:CrowdPedestrian,s:GameState,w:WorldDefinition,now:number):boolean {
  const job=duties.get(p.id);
  if(!job)return false;
  const takingCover=s.county.sheltering && !!job.shelter;
  const current=job.stops[p.dutyStop??0];
  const mark=takingCover?job.shelter!:p.id==='county-drain-tender' && s.county.stage==='growers' && p.dutyStop===1?drained:current;
  if(!clearFootSegment(p,mark,w,.47))return false;
  const settled=p.id==='county-ditch-keeper' && s.county.survey==='filed'?'beckon':mark.pose;
  p.activity={kind:'frontage',subject:p.id+'-shift',at:mark,look:{x:mark.x+mark.lookX,z:mark.z+mark.lookZ},started:now,
    until:now+distance(p,mark)/p.walkSpeed+mark.seconds,pose:'walk',settled};
  if(!takingCover)p.dutyStop=p.dutyStop===1?0:1;
  return true;
}
