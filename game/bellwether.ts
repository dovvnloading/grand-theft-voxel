import { withStormSites } from './regions/storm-sites';
import { streetDamageWorldSource, withStreetDamageWorld, type StreetDamageState } from './street-damage';
import { regionWorld, regionalAccess, stageForChapter, countyChannel, crossingAt } from './regions/world';
import { chapterNumber, type RegionalProgress } from './regions/chapter';
import { NIGHT_JOBS } from './night-work';
import { COUNTY_HAMLETS, POOLS, countyPlantings, deepWater, poolStrips, tidalEdge } from './county-land';
import { countyYard } from './county-places';
import { workingLotAt } from './county-businesses';
import { WEAPON_STORES, weaponStoreLotAt, weaponStoreObstacles } from './weapon-stores';
import type { CampaignState, MissionState, NightProgress, Vec2, WorldDefinition, Collider } from './core/types';

export const pt = (x: number, z: number): Vec2 => ({ x, z });
export const COUNTY_EDGE = 612, EAST_BANK = 724, COUNTY_END = 1732;
export const COUNTY = {
  switchyard: pt(374, -330), municipal: pt(-185, -490), latchford: pt(1539, -337),
  bridge: pt(606, -320), square: pt(1540, -326), nell: pt(1615, -343),
  farm: pt(1205, -128), privateScale: pt(1608, -308), publicScale: pt(1425, -525),
  unload: pt(1635, -313), buyer: pt(348, -331), wagon: pt(1594, -330),
};
export const COACH_ID = 'bellwether-coach', TRUCK_ID = 'three-elms-truck', WAGON_ID = 'coop-wagon';
export type CityStop = 'switchyard' | 'municipal';
export type FarmStage = 'available' | 'collect' | 'private' | 'public' | 'unload' | 'ticket' | 'growers' | 'buyer';
export const FARM_STAGES: readonly FarmStage[] = ['available','collect','private','public','unload','ticket','growers','buyer'];
export type CountyProgressSource = { streetDamage?: StreetDamageState; regional?:RegionalProgress; mission: Pick<MissionState,'completed'>; campaign: Pick<CampaignState,'m01Complete'|'m02Complete'|'m03Complete'|'testBest'|'courtesy'>; night: Pick<NightProgress,'completed'> };
export function countyProgress(s: CountyProgressSource) {
  const c = s.campaign;
  const missions = [s.mission.completed, c.m01Complete, c.m02Complete, c.m03Complete, c.testBest > 0, c.courtesy === 'done'].filter(Boolean).length;
  const tasks = NIGHT_JOBS.reduce((count, job) => count + Number(Object.hasOwn(s.night.completed, job.id)), 0);
  return { missions, tasks, open: missions === 6 && tasks === NIGHT_JOBS.length };
}
export const countyOpen = (s: CountyProgressSource) => !!s.regional?.sale || (s.regional!==undefined && chapterNumber(s.regional)>17) || s.campaign.courtesy === 'done' && countyProgress(s).open;
export const lockText = (s: CountyProgressSource) => {
  const { missions, tasks } = countyProgress(s);
  return 'County pass · ' + missions + '/6 opening missions · ' + tasks + '/10 Night Work stories';
};

type Road = { name: string; width: number; surface: 'paved'|'gravel'; nodes: Vec2[] };
const road = (name: string, width: number, surface: Road['surface'], coords: number[][]): Road =>
  ({ name, width, surface, nodes: coords.map(([x,z])=>pt(x,z)) });
export const COUNTY_ROADS: Road[] = [
  road('County 8',13,'paved',[[560,-320],[612,-320],[724,-320],[809,-320],[859,-312],[926,-288],[989,-286],[1060,-306],[1138,-351],[1218,-374],[1290,-367],[1364,-342],[1420,-326],[1500,-326],[1540,-326],[1580,-326],[1620,-326],[1660,-326]]),
  road('Heron Shore Road',8,'paved',[[859,-312],[872,-288],[888,-262],[930,-242],[956,-222]]),
  road('Cannery feeder',9,'paved',[[1016,-184],[1021,-146],[1036,-109],[1092,-80],[1146,-74],[1214,-61],[1270,-47],[1320,-22],[1374,-6],[1474,20],[1576,38],[1620,52],[1662,65]]),
  road('Mill Road',9,'paved',[[809,-320],[828,-369],[872,-417],[951,-465],[1067,-491],[1186,-481],[1290,-495],[1388,-529],[1425,-542],[1470,-532],[1504,-494],[1516,-432],[1500,-372],[1500,-326]]),
  road('Drove Lane',7,'gravel',[[926,-288],[956,-222],[1016,-184],[1100,-170],[1160,-142],[1205,-142],[1270,-151],[1343,-181],[1402,-228],[1445,-265],[1476,-293],[1500,-326]]),
  road('Front gate',6,'gravel',[[1218,-374],[1196,-322],[1185,-269],[1180,-211],[1205,-142],[1205,-128]]),
  road('Scale yard',8,'gravel',[[1425,-542],[1425,-525]]),
  road('Co-op yard',9,'paved',[[1580,-326],[1580,-308],[1608,-308],[1635,-313],[1660,-313],[1660,-326]]),
  road('Square',7,'paved',[[1500,-326],[1500,-354],[1540,-354],[1580,-354],[1580,-326]]),
  road('Orchard Lane',5,'gravel',[[951,-465],[944,-509],[925,-541],[901,-582],[904,-612],[915,-612]]),
  road('Fen track',4.6,'gravel',[[1186,-481],[1171,-535],[1174,-585],[1206,-628],[1208,-661]]),
  road('Foresters Lane',5.5,'gravel',[[1470,-532],[1502,-550],[1536,-585],[1560,-625],[1572,-658]]),
  road('Mere Lane',4.7,'gravel',[[956,-222],[930,-177],[909,-134],[883,-96],[864,-62],[872,-41]]),
  road('Hay Lane',4.6,'gravel',[[1160,-142],[1149,-93],[1157,-47],[1176,-18],[1182,20]]),
  road('Garden track',4.8,'gravel',[[1445,-265],[1483,-240],[1531,-203],[1564,-170],[1580,-140],[1584,-121]]),
  road('Milk Round',7,'gravel',[[1343,-181],[1326,-145],[1322,-107],[1330,-87],[1340,-74],[1364,-74],[1394,-91],[1440,-120],[1492,-157],[1531,-203]]),
  road('Fold Lane',4.8,'gravel',[[1580,-140],[1589,-147],[1603,-146],[1610,-116],[1619,-73],[1645,-32],[1644,-9],[1651,22],[1656,55],[1662,65]]),
  road('Mill Street',8,'paved',[[1500,-372],[1489,-383],[1503,-396],[1550,-397],[1598,-391],[1614,-402],[1611,-431],[1587,-454],[1539,-462],[1504,-494]]),
  road('Station Alley',6,'paved',[[1580,-354],[1595,-362],[1598,-378],[1598,-391]]),
  road('Drain Board Lane',5.8,'gravel',[[1611,-431],[1634,-450],[1654,-474],[1657,-493],[1668,-507]]),
  road('Salt Lane',5.4,'gravel',[[925,-541],[878,-551],[831,-558],[792,-578],[762,-581],[747,-586]]),
  road('Kiln Lane',4.8,'gravel',[[792,-578],[809,-611],[827,-641],[831,-660],[816,-688]]),
  road('Ridge Lane',5.8,'gravel',[[1560,-625],[1530,-652],[1502,-692],[1466,-717],[1422,-726],[1384,-727],[1359,-721],[1321,-704],[1288,-690],[1266,-664],[1237,-654],[1208,-661]]),
  road('Station forecourt',6,'paved',[[859,-312],[883,-314],[901,-319],[915,-318],[935,-312],[942,-301],[926,-288]]),
];
const dist = (a:Vec2,b:Vec2) => Math.hypot(a.x-b.x,a.z-b.z);
const segments = COUNTY_ROADS.flatMap(r=>r.nodes.slice(1).map((b,i)=>({a:r.nodes[i],b,r})));
const roadCells=new Map<number,typeof segments>();
const cellKey=(x:number,z:number)=>x*1024+z;
for(const segment of segments){
  const {a,b,r}=segment;
  for(let x=Math.floor((Math.min(a.x,b.x)-r.width)/40);x<=Math.floor((Math.max(a.x,b.x)+r.width)/40);x++){
    for(let z=Math.floor((Math.min(a.z,b.z)-r.width)/40);z<=Math.floor((Math.max(a.z,b.z)+r.width)/40);z++){
      const key=cellKey(x,z),cell=roadCells.get(key);
      if(cell)cell.push(segment);else roadCells.set(key,[segment]);
    }
  }
}
const emptyCell:typeof segments=[];
function project(p:Vec2,a:Vec2,b:Vec2): Vec2 {
  const dx=b.x-a.x,dz=b.z-a.z, t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz)));
  return pt(a.x+dx*t,a.z+dz*t);
}
export function countySurface(p:Vec2) {
  for (const {a,b,r} of roadCells.get(cellKey(Math.floor(p.x/40),Math.floor(p.z/40)))??emptyCell) {
    if (p.x<Math.min(a.x,b.x)-r.width || p.x>Math.max(a.x,b.x)+r.width || p.z<Math.min(a.z,b.z)-r.width || p.z>Math.max(a.z,b.z)+r.width) continue;
    if(dist(p,project(p,a,b))<=r.width/2) return r.surface;
  }
  // Retail forecourts are land reservations too: grass, rocks, field clutter
  // and verge dressing must respect the same paving that vehicles drive on.
  return weaponStoreLotAt(p) ? 'gravel' : 'field';
}
export function countyDrivingSurface(p:Vec2){
  const lane=countySurface(p);
  if(lane!=='field')return lane;
  const yard=workingLotAt(p);
  return yard ? (yard.surface==='asphalt'?'paved':'gravel') : 'field';
}
const key=(p:Vec2)=>p.x+','+p.z;
const neighbors = new Map<string,Vec2[]>();
for(const {a,b} of segments) for(const [from,to] of [[a,b],[b,a]]) {
  const list=neighbors.get(key(from))??[]; list.push(to); neighbors.set(key(from),list);
}
export function nearestCountyLane(p:Vec2) {
  let best=Infinity, result={segment:segments[0],point:segments[0].a};
  for(const segment of segments) {
    const point=project(p,segment.a,segment.b), d=dist(p,point);
    if(d<best) { best=d; result={segment,point}; }
  }
  return result;
}
/** Join two arbitrary positions to the authored rural lanes, including mid-segment stops. */
export function countyRoute(from:Vec2,to:Vec2):Vec2[] {
  const a=nearestCountyLane(from), b=nearestCountyLane(to);
  if(a.segment===b.segment) return [from,a.point,b.point,to];
  const pending=[a.segment.a,a.segment.b], costs=new Map<string,number>(), previous=new Map<string,Vec2>();
  for(const node of pending) costs.set(key(node),dist(a.point,node));
  while(pending.length) {
    pending.sort((u,v)=>costs.get(key(v))!-costs.get(key(u))!);
    const node=pending.pop()!, base=costs.get(key(node))!;
    for(const next of neighbors.get(key(node))??[]) {
      const cost=base+dist(node,next);
      if(cost >= (costs.get(key(next))??Infinity)) continue;
      costs.set(key(next),cost); previous.set(key(next),node); pending.push(next);
    }
  }
  const best=[b.segment.a,b.segment.b].sort((u,v)=>(costs.get(key(u))!+dist(u,b.point))-(costs.get(key(v))!+dist(v,b.point)))[0];
  const route=[best];
  for(let p=previous.get(key(best));p;p=previous.get(key(p))) route.unshift(p);
  return [from,a.point,...route,b.point,to].filter((p,i,list)=>i===0 || dist(p,list[i-1])>.05);
}
export interface CountyBuilding extends Collider { form:'home'|'store'|'barn'|'shed'|'silo'|'pump'|'hall'|'glass'; color:number; roof:number; sign?:string }
const b=(id:string,x:number,z:number,width:number,depth:number,height:number,form:CountyBuilding['form'],color:number,roof:number,sign?:string):CountyBuilding=>({id,x,z,width,depth,height,form,color,roof,sign});
export const COUNTY_BUILDINGS: CountyBuilding[]=[
  ...[754,777,801,828,854].map((x,i)=>b('heron-home-'+i,x,-294+i*2,12+i%2*3,10,4.2,'home',[0xd4c5a2,0x9baeb1,0xc5a88e][i%3],0x4f5c5d)),
  ...[756,779,852,875].map((x,i)=>b('heron-north-'+i,x,-346+(i>1?8:0),12,9,4,'home',[0xa0b1a2,0xd9c9aa,0xb4b6a0,0xc09a85][i],[0x536764,0x80624f,0x685c51,0x66747a][i])),
  ...[1020,1042,1066,1091].map((x,i)=>b('mill-row-'+i,x,-509-i,12,8,4,'home',[0xacb7a1,0xb6a28b,0xb9ba9d,0x899e9f][i],[0x586962,0x706450,0x56696d,0x7b665e][i])),
  b('three-elms-barn',1221,-110,23,18,10,'barn',0xa44935,0x5a5650,'THREE ELMS'),
  b('farm-machines',1186,-108,17,12,5,'shed',0x7b857a,0x8b927f),b('farm-bin',1241,-117,7,7,11,'silo',0xacb3a4,0x687668),
  b('farm-house',1245,-150+22,13,9,4.8,'home',0xd5c9ab,0x685c50),
  b('county-pump',1440,-509,18,13,6,'pump',0x855e47,0x647268,'NORTH DRAIN'),
  b('county-scale-office',1413,-513,8,6,3.5,'shed',0xb3aa83,0x627266),
  b('lunch-counter',1518,-339,17,9,5.4,'store',0xab7860,0x706450,'LUNCH COUNTER'),
  b('feed-store',1561,-339,15,10,7,'store',0xc3a87a,0x6b7668,'FEED & SEED'),
  b('motor-repair',1544,-369,21,13,5,'shed',0x91a29a,0x626b64,'MOTOR SERVICE'),
  b('latchford-post',1514,-369,15,10,5.7,'store',0xb18e79,0x706960,'POST OFFICE'),
  b('latchford-grange',1571,-373,19,12,7.8,'hall',0xc7b68f,0x54685f,'GRANGE NO. 4'),
  b('scale-window',1616,-351,16,9,5.3,'store',0xaaa58b,0x68776b,'SCALE OFFICE'),
  b('feed-mill',1646,-351,21,18,9,'barn',0x97795a,0x686e64,'LATCHFORD CO-OP'),
  ...[1624,1634,1644,1654].map((x,i)=>b('coop-bin-'+i,x,-290,8,8,13+i%2,'silo',0xb6b6a4,0x798478)),
  b('wren-press',919,-629,14,8.5,6.7,'barn',0x9f6652,0x69716b),
  b('pinebreak-saw',1579,-676,16,9,4.4,'shed',0x8d7960,0x777f76),
  b('lower-hayloft',1196,8,15,10,7.5,'barn',0x9a7450,0x6a736b),
  b('allotment-glasshouse',1594,-130,7.8,14,3.6,'glass',0x77938a,0xa1b5ab),
  b('allotment-potting',1563,-134,6.2,4.2,3,'shed',0x84967b,0x746b57),
  b('beck-parlour',1350,-94,24,10,5.8,'shed',0xc7c6ad,0x698684),
  b('beck-calving',1385,-101,13,11,6.2,'barn',0x94715b,0x776a54),
  b('beck-milkhouse',1340,-58,10,7,4.5,'pump',0xd2ccb4,0x73918b),
  b('county-filling',918,-334,15,7,3.6,'store',0xd6bb8e,0x715e49),
  b('fill-service',936,-335,10,7,3.7,'shed',0xa9b0a2,0x5f726a),
  b('station-boarding',1497,-417,12,8,5.3,'home',0xccb49c,0x776052),
  b('volunteer-station',1529,-418,19,12,5.7,'shed',0xa1634e,0x585f5c),
  b('county-practice',1554,-417,18,10,4.9,'store',0xa7b8b0,0x647d77),
  b('cold-store',1586,-418,24,12,6.1,'shed',0xa7a998,0x77867c),
  b('mill-street-house',1498,-442,13,9,4.8,'home',0xbba389,0x70635c),
  b('mill-street-duplex',1532,-439,16,10,5.3,'home',0xacb49f,0x645c55),
  b('parish-classroom',1559,-438,21,8,4.6,'hall',0xbaae8f,0x647b70),
  b('salt-net-house',746,-596,11,7,4.7,'shed',0x899c8d,0x966957),
  b('ridge-switch-house',1374,-736,14,7,4.1,'pump',0x9c8267,0x6b7065),
  b('east-drain-depot',1669,-516,17,10,4.1,'shed',0x8d9c95,0x6c7978),
];
const obstacle=(id:string,x:number,z:number,width:number,depth:number,height:number):Collider=>({id,x,z,width,depth,height});
export const COUNTY_PLANTS=countyPlantings().filter(p=>
  !countyChannel(p.x,p.z) && !crossingAt(p) && p.x>tidalEdge(p.z)+3 && p.x<1812 && p.z>-817 && p.z<172 && !countyYard(p) && !deepWater(p) && !weaponStoreLotAt(p, 3.5) &&
  countySurface(p)==='field' && countySurface({x:p.x+2.5,z:p.z})==='field' && countySurface({x:p.x-2.5,z:p.z})==='field' &&
  countySurface({x:p.x,z:p.z+2.5})==='field' && countySurface({x:p.x,z:p.z-2.5})==='field' &&
  COUNTY_BUILDINGS.every(b=>Math.abs(b.x-p.x)>b.width/2+4 || Math.abs(b.z-p.z)>b.depth/2+4));
const barriers=[[-772,-330.5],[-310.5,112]].flatMap(([lo,hi])=>{
  const count=Math.ceil((hi-lo)/9),depth=(hi-lo)/count;
  return Array.from({length:count},(_,i)=>{
    const z=lo+(i+.5)*depth,end=tidalEdge(z);
    return obstacle('tidal-channel-'+lo+'-'+i,(COUNTY_EDGE+end)/2,z,end-COUNTY_EDGE,depth,1);
  });
});
const poolColliders=POOLS.flatMap((q,i)=>poolStrips(q).flatMap(({left,right,z,depth},j)=>{
  // Leave a traversable strip over the water beneath the two timber landings.
  const dock=i===0 && Math.abs(z+43)<2.0+depth/2?[871.8,891.6]:i===1 && z>-681.4 && z<-668?[1209.4,1212.6]:null;
  const spans=dock?[[left,Math.min(right,dock[0])],[Math.max(left,dock[1]),right]]:[[left,right]];
  return spans.flatMap(([a,b],k)=>b>a?[obstacle('deep-pool-'+i+'-'+j+'-'+k,(a+b)/2,z,b-a,depth,1)]:[]);
}));
// At skew crossings the two culvert mouths lie at different stations along the road.
export const CULVERT_MOUTHS = [
  // The old weigh-station turnout spans both verges here. Keep its wide truck apron.
  [1447.8,-536.9,.219,23,1.390],[866.2,-56.2,1.207,4.7,.132],
  [826.6,-668.2,-2.063,4.8,-.447],[1271.1,-670,2.273,5.8,.144],
].flatMap(([x,z,angle,width,stream])=>[-1,1].map(side=>{
  const offset=side*(width/2+1.15)/Math.sin(stream-angle),tx=Math.cos(angle),tz=Math.sin(angle);
  return {x:x+Math.cos(stream)*offset,z:z+Math.sin(stream)*offset,tx,tz,nx:-tz*side,nz:tx*side};
}));
export const COUNTY_OBSTACLES:Collider[]=[...barriers,...COUNTY_BUILDINGS,
  ...WEAPON_STORES.filter(store=>store.county).flatMap(weaponStoreObstacles),
  ...poolColliders,
  ...CULVERT_MOUTHS.flatMap((m,i)=>[-3.35,0,3.35].map((t,j)=>
    obstacle('culvert-rail-'+i+'-'+j,m.x+t*m.tx,m.z+t*m.tz,.38,.38,1.2))),
  obstacle('kiln-draw-chamber',809,-702,8.85,5.9,4.5),obstacle('kiln-ledge',803,-706.8,20,2.2,1.7),
  obstacle('fold-north',1680.5,58,17,.68,1.28),obstacle('fold-east',1689.6,69,.7,22,1.36),
  obstacle('fold-south',1681.5,80,17,.69,1.17),obstacle('fold-west',1672.5,74.5,.68,9,1.16),
  obstacle('fold-shelter',1686,76,6.2,3.28,2.2),
  obstacle('middle-field-baler',1045,-389,5.0,3.45,2.5),obstacle('drove-trough',1067,-153,4.0,1.48,.78),
  ...COUNTY_PLANTS.filter(p=>p.kind!=='hedge').map((p,i)=>obstacle('county-tree-'+i,p.x,p.z,.52*p.size,.52*p.size,3*p.size)),
  obstacle('farm-windpump',1196,-120,2.9,2.9,6.7),
  obstacle('beck-bulk-tank',1337,-89,4.1,4.1,5),obstacle('beck-small-tank',1333,-94,3.0,3.0,3.8),
  obstacle('forecourt-pumps',918,-324,6.5,1.45,2),obstacle('forecourt-price-board',904,-312,1.8,.47,4.7),
  obstacle('ridge-transformer',1385,-735,4.4,4.6,3.9),obstacle('landing-winch',736,-582,1.9,1.7,1.3),
  obstacle('tower-west-foot',1472,-303,.74,5.8,5),obstacle('tower-east-foot',1476,-303,.74,5.8,5),
  obstacle('market-shed',1523,-304,10.5,4.8,3.2),obstacle('market-fruit-stand',1536,-304,6,4,3),
  obstacle('market-seconds-table',1523,-300.46,7.1,1.5,.84),obstacle('market-orchard-trailer',1515,-297,2.9,4.5,2.2),
  obstacle('picnic-east',1545,-305,2.8,2.2,1),obstacle('picnic-west',1545,-310,2.8,2.2,1),
  obstacle('pasture-west-north',1256,-123,.28,10,1.2),obstacle('pasture-west-south',1256,-103,.28,14,1.2),
  obstacle('pasture-stock-gate',1256,-114,.24,8,1.4),obstacle('pasture-east',1299,-112,.28,32,1.2),obstacle('pasture-north',1277.5,-128,43,.28,1.2),obstacle('pasture-south',1277.5,-96,43,.28,1.2),
];
COUNTY_OBSTACLES.forEach(Object.freeze);
const worlds=new WeakMap<WorldDefinition,WorldDefinition>();
const expanded=new WeakSet<WorldDefinition>();
export const isCountyWorld=(world:WorldDefinition)=>expanded.has(regionalAccess(world)?.base??world);
export function openCountyWorld(w:WorldDefinition):WorldDefinition {
  if(w.bounds.maxX!==COUNTY_EDGE || w.bounds.minZ!==-772) return w;
  let result=worlds.get(w);
  if(!result) {
    result=Object.freeze({...w,bounds:Object.freeze({...w.bounds,maxX:COUNTY_END}),obstacles:Object.freeze([...w.obstacles,...COUNTY_OBSTACLES]) as Collider[]});
    worlds.set(w,result); expanded.add(result);
  }
  return result;
}
export function playableWorld(s:CountyProgressSource,w:WorldDefinition):WorldDefinition {
  w=streetDamageWorldSource(w);
  const base=regionalAccess(w)?.base??w;
  const world=regionWorld(countyOpen(s)?openCountyWorld(base):base,stageForChapter(chapterNumber(s.regional)));
  return withStreetDamageWorld(s.streetDamage,withStormSites(world,s.regional?.storm,s.regional?.finale));
}
export function countyPlace(p:Vec2):string {
  if(p.x<EAST_BANK) return 'County 8 Bridge';
  const hamlet=COUNTY_HAMLETS.find(h=>Math.hypot(h.x-p.x,h.z-p.z)<66);
  if(hamlet)return hamlet.name;
  if(p.x<755 && Math.abs(p.z+320)>73)return 'Bellwether Tidal Flats';
  if(p.x<905 && p.z>-388) return 'Heron Acres';
  if(p.z<-465 && p.z>-575) return p.x>1625?'East Drain':p.x>1350?'North Drain':'Mill Row';
  if(p.x>1478 && p.x<1617 && p.z<=-398 && p.z>-462) return 'Latchford · Mill Street';
  if(p.x>1480 && p.z<-275 && p.z>-405) return 'Latchford';
  if(p.z>-219 && p.x>1115 && p.x<1300) return 'Three Elms Farm';
  return 'Bellwether County';
}

