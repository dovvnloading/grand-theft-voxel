import type { Collider, Vec2, ViewBounds, WorldDefinition } from '../core/types';
import { at, contains, gap, northbank, project, rect, road, upper, type Gateway, type Region, type RegionId, type Road } from './atlas';
import { fixtures,fixtureBodies,reserveStreetFrontage } from './streetscape';
import { charter, saltmere } from './coast-and-charter';
import { BOARDWALK_COLLIDERS, onBoardwalk } from '../boardwalk';

export const REGIONS:Region[]=[northbank,upper,saltmere,charter];
for(const region of REGIONS)reserveStreetFrontage(region);
const gateways:Gateway[]=[];
function crossing(region:RegionId,from:Gateway['from'],name:string,width:number,coords:number[][],limit:Vec2){
  const r=road(name,width,coords,'deck'),nodes=r.nodes;
  gateways.push({name,region,from,start:nodes[0],end:nodes[nodes.length-1],limit,horizontal:false,road:r});
}
crossing('northbank','vesper','Works Bridge',14,[[400,-720],[400,-772],[400,-848]],at(400,-763));
crossing('upper','county','Cut Creek Bridge',10,[[1384,-727],[1394,-727],[1394,-742],[1394,-772],[1394,-848]],at(1394,-761));
crossing('saltmere','county','Cannery Causeway',13,[[1662,65],[1662,112],[1662,200]],at(1662,104));
crossing('charter','northbank','Exchange Viaduct · Works ramp',15,[[552,-1776],[552,-1844],[552,-1898],[868,-1898],[868,-1952]],at(552,-1831));
crossing('charter','upper','Exchange Viaduct · Ridge ramp',13,[[1100,-1790],[1100,-1898],[868,-1898],[868,-1952]],at(1100,-1779));
export const GATEWAYS:readonly Gateway[]=gateways;
export const regionById=(id:RegionId)=>REGIONS.find(r=>r.id===id)!;
export const regionAt=(p:Vec2)=>REGIONS.find(r=>contains(r.bounds,p));
export const lowerCounty=(p:Vec2)=>p.x>612&&p.x<=1732&&p.z>=-772&&p.z<=112;
export function nearestLane(p:Vec2,roads:readonly Road[]){
  let best=Infinity,point:Vec2=p,match:Road|undefined,a=p,b=p;
  for(const r of roads)for(let i=1;i<r.nodes.length;i++){
    const start=r.nodes[i-1],end=r.nodes[i],v=project(p,start,end),d=gap(p,v);
    if(d<best){best=d;point=v;match=r;a=start;b=end;}
  }
  return {point,road:match,distance:best,a,b};
}
/** The old county's decorative fields extended into these waterways beyond the playable banks. */
export function countyChannel(x:number,z:number){
  return z< -772&&z>=upper.bounds.maxZ&&x>=upper.bounds.minX&&x<=upper.bounds.maxX
    || z>112&&z<=saltmere.bounds.minZ&&x>=saltmere.bounds.minX&&x<=saltmere.bounds.maxX;
}
export function regionalDrivingSurface(region:Region,p:Vec2){
  const lane=nearestLane(p,region.roads);
  if(lane.road&&lane.distance<=lane.road.width/2+1)return lane.road.surface==='gravel'?'gravel':'paved';
  return region.id==='upper'?'field':'paved';
}
export function crossingAt(p:Vec2){
  return gateways.find(g=>{const r=nearestLane(p,[g.road]);return r.distance<=g.road.width/2+3;});
}
export function stageForChapter(chapter:number){return chapter>=25?4:chapter>=23?3:chapter>=21?2:chapter>=19?1:0;}
export interface Access {stage:number;base:WorldDefinition}
const roots=new WeakMap<WorldDefinition,Access>(), cache=new WeakMap<WorldDefinition,Map<number,WorldDefinition>>();
const islandWorlds=new WeakMap<WorldDefinition,ViewBounds>();
export function inheritRegionalAccess(base:WorldDefinition,physical:WorldDefinition){
  if(base===physical)return;
  const access=roots.get(base);if(access)roots.set(physical,access);
  const island=islandWorlds.get(base);if(island)islandWorlds.set(physical,island);
}
export const regionalAccess=(w:WorldDefinition)=>roots.get(w);
const waterBodies=new WeakMap<Region,Collider[]>();
export function allowIsland(w:WorldDefinition,area:ViewBounds){islandWorlds.set(w,area);}
export function inOpenLand(w:WorldDefinition,p:Vec2){
  const island=islandWorlds.get(w);if(island&&contains(island,p))return true;
  const owner=roots.get(w);
  if(!owner)return contains(w.bounds,p);
  if(contains(owner.base.bounds,p))return true;
  const region=REGIONS.slice(0,owner.stage).find(r=>contains(r.bounds,p));
  if(region){
    if(region.id==='saltmere'&&onBoardwalk(p))return true;
    let water=waterBodies.get(region);if(!water){water=fixtures(region).filter(f=>f.kind==='tide'||f.kind==='stream');waterBodies.set(region,water);}
    return !water.some(b=>Math.abs(p.x-b.x)<b.width/2&&Math.abs(p.z-b.z)<b.depth/2);
  }
  return corridors(owner.stage).some(b=>contains(b,p));
}
const savedCorridors=new Map<number,ViewBounds[]>();
function corridors(stage:number):ViewBounds[] {
  const previous=savedCorridors.get(stage);if(previous)return previous;
  const open=REGIONS.slice(0,stage);
  const boxes=gateways.filter(g=>open.some(r=>r.id===g.region)).flatMap(g=>g.road.nodes.slice(1).map((b,i)=>{
    const a=g.road.nodes[i],pad=g.road.width/2+2.7;
    return rect(Math.min(a.x,b.x)-pad,Math.min(a.z,b.z)-pad,Math.max(a.x,b.x)+pad,Math.max(a.z,b.z)+pad);
  }));
  savedCorridors.set(stage,boxes);return boxes;
}
/** Fill the water/gaps outside the union of land and bridge decks. Long strips merge across cuts. */
function outside(land:ViewBounds[],bounds:ViewBounds):Collider[]{
  const xs=[...new Set(land.flatMap(b=>[Math.max(bounds.minX,b.minX),Math.min(bounds.maxX,b.maxX)]) .filter(x=>x>=bounds.minX&&x<=bounds.maxX))].sort((a,b)=>a-b);
  const result:Collider[]=[], last=new Map<string,Collider>();
  for(let i=1;i<xs.length;i++){
    const x=(xs[i]+xs[i-1])/2, intervals=land.filter(b=>x>b.minX&&x<b.maxX).sort((a,b)=>a.minZ-b.minZ);
    let cursor=bounds.minZ;
    const add=(low:number,high:number)=>{
      if(high-low<.001)return;
      const key=low+'|'+high,old=last.get(key),width=xs[i]-xs[i-1];
      if(old&&Math.abs(old.x+old.width/2-xs[i-1])<.001){old.x+=width/2;old.width+=width;return;}
      const c={id:'regional-bank-'+result.length,x,z:(low+high)/2,width,depth:high-low,height:1};
      result.push(c);last.set(key,c);
    };
    for(const b of intervals){add(cursor,b.minZ);cursor=Math.max(cursor,b.maxZ);}
    add(cursor,bounds.maxZ);
  }
  return result;
}
export function regionWorld(input:WorldDefinition,stage:number):WorldDefinition{
  const prior=roots.get(input),base=prior?.base??input;
  if(prior?.stage===stage)return input;
  if(base.bounds.minX!==-452||base.bounds.minZ!==-772)return base;
  let variants=cache.get(base);if(!variants){variants=new Map();cache.set(base,variants);}
  const known=variants.get(stage);if(known)return known;
  const open=REGIONS.slice(0,stage), land=[base.bounds,...open.map(r=>r.bounds),...corridors(stage)];
  const bounds=rect(Math.min(...land.map(b=>b.minX)),Math.min(...land.map(b=>b.minZ)),Math.max(...land.map(b=>b.maxX)),Math.max(...land.map(b=>b.maxZ)));
  const stops=gateways.filter(g=>!open.some(r=>r.id===g.region)&&(g.from==='vesper'||g.from==='county'&&base.bounds.maxX===1732||open.some(r=>r.id===g.from))).map(g=>({id:'gate-'+g.name,...g.limit,width:g.road.width+3,depth:.7,height:1.4}));
  const regional=[...open.flatMap(r=>[...r.lots,...fixtures(r).flatMap(fixtureBodies),
    ...(r.id==='saltmere'?BOARDWALK_COLLIDERS:[])]),...outside(land,bounds),...stops];
  for(const body of regional)Object.freeze(body);
  const result=Object.freeze({...base,bounds:Object.freeze(bounds),obstacles:Object.freeze([...base.obstacles,...regional]) as Collider[]});
  variants.set(stage,result);roots.set(result,{base,stage});return result;
}
