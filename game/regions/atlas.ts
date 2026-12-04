import type { Collider, Vec2, ViewBounds } from '../core/types';

export type RegionId = 'northbank' | 'upper' | 'saltmere' | 'charter';
export type Form = 'mill' | 'terrace' | 'market' | 'hospital' | 'depot' | 'barn' | 'cottage' | 'pump' | 'ice' | 'arcade' | 'rescue' | 'bank' | 'court' | 'hall' | 'shop';
export interface Road { name: string; width: number; nodes: Vec2[]; surface: 'paved' | 'gravel' | 'deck' }
export interface Lot extends Collider { form: Form; sign?: string; front: -1 | 1; district: string; variant: number }
export interface District extends Vec2 { name: string; form: Form; accent: number }
export interface Gateway { name: string; region: RegionId; from: 'vesper' | 'county' | RegionId; start: Vec2; end: Vec2; road: Road; limit: Vec2; horizontal: boolean }
export interface Region { id: RegionId; name: string; bounds: ViewBounds; roads: Road[]; lots: Lot[]; districts: District[]; ground: number; shoulder: number }
export const at = (x: number, z: number): Vec2 => ({ x, z });
export const frontDoorX = (lot: Lot): number => lot.x + (lot.variant % 2 ? 1 : -1) * Math.min(2.5, lot.width * .15);
export const rect = (minX:number,minZ:number,maxX:number,maxZ:number):ViewBounds => ({minX,minZ,maxX,maxZ});
export const contains = (b: ViewBounds, p: Vec2) => p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ;
export const road = (name: string, width: number, coords: number[][], surface: Road['surface'] = 'paved'): Road =>
  ({ name, width, nodes: coords.map(([x,z]) => at(x,z)), surface });
export function project(p:Vec2,a:Vec2,b:Vec2):Vec2 {
  const dx=b.x-a.x, dz=b.z-a.z;
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz || 1)));
  return at(a.x+dx*t,a.z+dz*t);
}
export const gap = (a:Vec2,b:Vec2) => Math.hypot(a.x-b.x,a.z-b.z);
export function districtIn(region:Region,p:Vec2):District {
  return region.districts.reduce((best,d)=>gap(d,p)<gap(best,p)?d:best);
}
export function lot(id:string,form:Form,x:number,z:number,width:number,depth:number,height:number,sign?:string,front: -1|1=1):Lot {
  return {id,form,x,z,width,depth,height,sign,front,district:'',variant:[...id].reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0)};
}
export function district(name:string,form:Form,x:number,z:number,accent:number):District { return {name,form,x,z,accent}; }
export function grid(xs:number[],zs:number[],avenues:string[],streets:string[],wide:number[]):Road[] {
  return [...xs.map((x,i)=>road(avenues[i],wide.includes(x)?16:9,zs.map(z=>[x,z]))),
    ...zs.map((z,i)=>road(streets[i],wide.includes(z)?16:10,xs.map(x=>[x,z])))];
}
/** Clip a road segment against an expanded parcel, including diagonal approaches. */
export function segmentMeetsLot(a:Vec2,b:Vec2,lot:Pick<Collider,'x'|'z'|'width'|'depth'>,margin:number):boolean {
  let start=0,end=1;
  for(const [p,delta,center,radius] of [[a.x,b.x-a.x,lot.x,lot.width/2+margin],[a.z,b.z-a.z,lot.z,lot.depth/2+margin]]){
    if(Math.abs(delta)<1e-8){if(Math.abs(p-center)>radius)return false;continue;}
    const near=(center-radius-p)/delta,far=(center+radius-p)/delta;
    start=Math.max(start,Math.min(near,far));
    end=Math.min(end,Math.max(near,far));
    if(start>end)return false;
  }
  return true;
}
const brownstone:Form[]=['terrace','terrace','court','shop'];
const yards:Form[]=['mill','depot','shop','mill'];
const shore:Form[]=['cottage','shop','terrace','arcade'];
const business:Form[]=['bank','shop','hall','court'];
/** Street-facing plots leave a service lane down the center of each deep block. */
export function fillBlocks(region:Region,xs:number[],zs:number[]):void {
  const reserved=region.lots.slice();
  for(let j=0;j<zs.length-1;j++)for(let i=0;i<xs.length-1;i++){
    const w=xs[i+1]-xs[i],d=zs[j+1]-zs[j],cx=(xs[i]+xs[i+1])/2,cz=(zs[j]+zs[j+1])/2;
    const district=districtIn(region,at(cx,cz));
    const industrial=['mill','depot','ice'].includes(district.form);
    const type=industrial?yards:district.form==='bank'||district.form==='hall'?business:region.id==='saltmere'?shore:brownstone;
    const n=Math.max(1,Math.floor((w-19)/(industrial?39:22)));
    for(const side of [-1,1] as const)for(let k=0;k<n;k++){
      const seed=((i+17)*73856093^(j+7)*19349663^(k+5)*83492791^(side+3)*8713)>>>0;
      const form=type[seed%type.length],width=(w-21)/n-(industrial?8:2.3);
      const depth=Math.min(d*.32, (industrial?25:12)+seed%9), x=xs[i]+10.5+(k+.5)*(w-21)/n;
      const z=(side===1?zs[j+1]:zs[j])-side*(11+depth/2);
      if(region.roads.some(r=>r.nodes.slice(1).some((to,i)=>segmentMeetsLot(r.nodes[i],to,{x,z,width,depth},r.width/2+1))))continue;
      if(seed%17===0 || reserved.some(b=>Math.abs(b.x-x)<(width+b.width)/2+5 && Math.abs(b.z-z)<(depth+b.depth)/2+5)) continue;
      const height=industrial?7+seed%9:form==='bank'?16+seed%14:form==='shop'?4+seed%4:6+seed%6;
      region.lots.push(lot(region.id+'-'+i+'-'+j+'-'+side+'-'+k,form,x,z,width,depth,height,undefined,side));
    }
  }
  for(const b of region.lots)b.district=districtIn(region,b).name;
}
export const NORTH_X=[-400,-284,-172,-50,64,178,286,400,552];
export const NORTH_Z=[-1776,-1644,-1524,-1414,-1308,-1194,-1080,-980,-884];
export const northbank:Region={
 id:'northbank',name:'Northbank',bounds:rect(-452,-1844,612,-848),ground:0x696758,shoulder:0xa1967f,
 districts:[district('Foundry Gate','mill',400,-1010,0xb36144),district('Ash Steps','terrace',35,-1205,0xaf804d),district('Sisters Hill','market',-210,-1480,0x609286),district('Weaver Basin','depot',310,-1660,0x7a9093)],
 roads:grid(NORTH_X,NORTH_Z,['Cinder Belt West','Sisters Hill Road','Hospital Street','Ash Stair Road','Pottery Row','Pike Street','Bindery Lane','Foundry Road','East Belt'],['Canal Belt','Weaver Street','Market Street','Infirmary Lane','Hill Street','Canteen Road','Pattern Street','Clockhouse Row','Gate Street'],[-400,552,-1776,400,-1524,-884]),
 lots:[lot('north-clock','mill',431,-956,37,27,12,'FOUNDRY No. 3',-1),lot('north-canteen','shop',377,-962,19,17,5.6,'SHIFT CANTEEN',-1),
 lot('north-market','market',-261,-1500.7,35,15.4,9,'SISTERS COVERED MARKET',-1),lot('north-hospital','hospital',-137,-1437,46,24,17,'ST AGNES HOSPITAL'),
 lot('north-weavers','mill',327,-1672,54,34,15,'WEAVER SPINNING'),lot('north-steps','terrace',42,-1220,31,22,9,'ASH STEPS'),
 lot('north-garage','depot',491,-1749,44,29,8,'BELT ROAD RECOVERY',-1)],
};
northbank.roads.push(road('Works Bridge approach',14,[[400,-848],[400,-884]]));
const ashRoad=northbank.roads.find(r=>r.name==='Ash Stair Road')!;
const turn=ashRoad.nodes.findIndex(p=>p.z===-1308);
ashRoad.nodes.splice(turn+1,0,at(-77,-1284),at(-77,-1262),at(-24,-1244),at(-24,-1218));
fillBlocks(northbank,NORTH_X,NORTH_Z);

export const upper:Region={
 id:'upper',name:'Upper Bellwether',bounds:rect(772,-1790,1732,-848),ground:0x67714c,shoulder:0x9c9072,
 districts:[district('Clay Cut','depot',1340,-1160,0xa16c55),district('Drain Board Row','pump',1020,-1370,0x739187),district('Winter Pasture','barn',1420,-1610,0x976d4b)],
 roads:[
 road('Cut Creek Road',11,[[1394,-848],[1394,-914],[1440,-984],[1440,-1060],[1360,-1120],[1320,-1180]]),
 road('Ridge Road',10,[[1440,-984],[1556,-1044],[1616,-1176],[1594,-1300],[1490,-1390],[1390,-1460],[1290,-1510],[1160,-1460],[1060,-1370],[1000,-1270],[1080,-1210],[1200,-1180],[1320,-1180]]),
 road('Clay Haul Road',7,[[1320,-1180],[1260,-1264],[1200,-1330],[1060,-1370]],'gravel'),
 road('Company Row',8,[[1440,-1060],[1400,-1060],[1379,-1060],[1340,-1060],[1305,-1074],[1276,-1108],[1256,-1143],[1212,-1143],[1180,-1143],[1160,-1144],[1154,-1154],[1156,-1166],[1172,-1175],[1200,-1180]]),
 road('School Bus Road',9,[[1390,-1460],[1450,-1560],[1496,-1606],[1520,-1630],[1514,-1644],[1490,-1700],[1370,-1720],[1250,-1660],[1220,-1580],[1290,-1510]]),
 road('School gate turnout',7,[[1514,-1644],[1518,-1636],[1517,-1632],[1512,-1629],[1504,-1630],[1495,-1632],[1487,-1630],[1483,-1626],[1483,-1618],[1488,-1611],[1496,-1606]]),
 road('Pump Row',7,[[1060,-1370],[960,-1420],[884,-1450],[860,-1510],[922,-1550],[1010,-1520],[1160,-1460]],'gravel'),
 road('County Transit Yard',9,[[1360,-1120],[1316,-1110],[1308,-1140],[1320,-1180]]),
 road('Viaduct feeder',9,[[1250,-1660],[1150,-1710],[1100,-1760],[1100,-1790]])],
 lots:[lot('clay-depot','depot',1328,-1132,22,14,7,'CLAY CUT BUS GARAGE'),lot('clay-fire','hall',1341,-1195,22,15,7,'FIRE HALL'),
 lot('drain-bench','pump',1025,-1364,20,13,6,'DRAIN BOARD'),lot('winter-school','hall',1494,-1646,27,17,6,'DISTRICT SCHOOL'),
 lot('upper-auction','barn',1370,-1698,28,16,9,'WINTER PASTURE',-1),lot('ridge-oil','shop',1575,-1297,17,13,5,'FUEL & SERVICE')],
};
const farmRows:[number,number,number,Form,string][]=[[1350,-1072,4,'cottage','clay'],[1175,-1155,5,'terrace','company'],[897,-1483,4,'cottage','drain'],[1434,-1674,3,'barn','pasture'],[1110,-1392,3,'cottage','ridge']];
for(const [x,z,n,form,name] of farmRows)for(let k=0;k<n;k++)upper.lots.push(lot('upper-'+name+k,form,x+k*17,z,12,9,form==='barn'?7:4.8));
for(const b of upper.lots)b.district=districtIn(upper,b).name;
