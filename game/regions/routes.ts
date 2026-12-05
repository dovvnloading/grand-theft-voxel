import { COUNTY_ROADS } from '../bellwether';
import type { Vec2, WorldDefinition } from '../core/types';
import { at, gap, project } from './atlas';
import { GATEWAYS, REGIONS, regionalAccess, inOpenLand } from './world';
interface Edge {a:number;b:number}
interface Network { points:Vec2[]; edges:Edge[]; neighbors:number[][] }
const networks=new Map<number,Network>();
const vesperPort=at(400,-720), countyPort=at(560,-320);
function build(stage:number):Network {
 const previous=networks.get(stage);if(previous)return previous;
 const points:Vec2[]=[], ids=new Map<string,number>(), neighbors:number[][]=[],edges:Edge[]=[];
 const vertex=(p:Vec2)=>{
   const key=p.x+','+p.z,existing=ids.get(key);if(existing!==undefined)return existing;
   const id=points.length;ids.set(key,id);points.push(p);neighbors.push([]);return id;
 };
 const regions=REGIONS.slice(0,stage),roads=[...COUNTY_ROADS,...regions.flatMap(r=>r.roads),...GATEWAYS.filter(g=>regions.some(r=>r.id===g.region)).map(g=>g.road)];
 for(const road of roads)for(let i=1;i<road.nodes.length;i++){
   const a=vertex(road.nodes[i-1]),b=vertex(road.nodes[i]);if(a===b||neighbors[a].includes(b))continue;
   neighbors[a].push(b);neighbors[b].push(a);edges.push({a,b});
 }
 const network={points,edges,neighbors};networks.set(stage,network);return network;
}
type ClearSegment=(a:Vec2,b:Vec2)=>boolean;
function edgeRoute(from:Vec2,to:Vec2,net:Network,clear:ClearSegment):Vec2[]{
 const near=(p:Vec2)=>{
   let cost=Infinity,edge=net.edges[0],v=p;
   for(const e of net.edges){const n=project(p,net.points[e.a],net.points[e.b]),c=gap(n,p);if(c<cost){cost=c;edge=e;v=n;}}
   return {edge,v};
 };
 const a=near(from),b=near(to);
 // At a receiving door the last few metres often lie entirely on its loading apron.
 if(a.edge===b.edge){
   if(clear(from,to))return gap(from,to)<.01?[from]:[from,to];
   return [from,a.v,b.v,to];
 }
 const costs=new Map<number,number>(),prev=new Map<number,number>(),open=new Set([a.edge.a,a.edge.b]);
 for(const i of open)costs.set(i,gap(net.points[i],a.v));
 while(open.size){let here=-1,score=Infinity;for(const i of open){const v=costs.get(i)!;if(v<score){score=v;here=i;}}
   open.delete(here);
   for(const next of net.neighbors[here]){const c=score+gap(net.points[here],net.points[next]);if(c>=(costs.get(next)??Infinity))continue;
     costs.set(next,c);prev.set(next,here);open.add(next);}
 }
 const end=[b.edge.a,b.edge.b].filter(i=>costs.has(i)).sort((i,j)=>(costs.get(i)!+gap(net.points[i],b.v))-(costs.get(j)!+gap(net.points[j],b.v)))[0];
 if(end===undefined)return [];
 const path:Vec2[]=[];for(let i:number|undefined=end;i!==undefined;i=prev.get(i))path.push(net.points[i]);
 return [from,a.v,...path.reverse(),b.v,to].filter((p,i,a)=>i===0||gap(p,a[i-1])>.05);
}
type CityRouter=(a:Vec2,b:Vec2)=>Vec2[];
const length=(path:Vec2[])=>path.slice(1).reduce((n,p,i)=>n+gap(p,path[i]),0);
export function routeAcrossRegion(from:Vec2,to:Vec2,w:WorldDefinition,city:CityRouter,clear:ClearSegment):Vec2[]|undefined{
 const access=regionalAccess(w);if(!access?.stage)return undefined;
 const inCity=(p:Vec2)=>p.x>=-452&&p.x<=612&&p.z>=-772&&p.z<=112;
 if(inCity(from)&&inCity(to))return undefined;
 if(!inOpenLand(w,from)||!inOpenLand(w,to))return [];
 const net=build(access.stage),paths:Vec2[][]=[];
 if(!inCity(from)&&!inCity(to)){const p=edgeRoute(from,to,net,clear);if(p.length)paths.push(p);}
 const join=(...parts:Vec2[][])=>parts.every(p=>p.length)?parts.flat().filter((p,i,a)=>i===0||gap(p,a[i-1])>.06):[];
 for(const entry of [countyPort,vesperPort]){
   if(inCity(from)){const p=join(city(from,entry),edgeRoute(entry,to,net,clear));if(p.length)paths.push(p);}
   else if(inCity(to)){const p=join(edgeRoute(from,entry,net,clear),city(entry,to));if(p.length)paths.push(p);}
   else {const other=entry===countyPort?vesperPort:countyPort;
     const p=join(edgeRoute(from,entry,net,clear),city(entry,other),edgeRoute(other,to,net,clear));if(p.length)paths.push(p);}
 }
 return paths.sort((a,b)=>length(a)-length(b))[0]??[];
}
