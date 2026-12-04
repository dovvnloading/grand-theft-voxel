import type { Collider, WorldDefinition } from '../core/types';
import type { StormState } from './act-vi';
import { inheritRegionalAccess, allowIsland } from './world';
import { FAR_SHORE, isDecember, isFarShore, type FinaleState } from './finale';

export type StormSite='gala'|'shelter'|'flood'|'parade'|'crew'|'ferry'|'studio'|'relay'|'counsel'|'exchange'|'wall'|'office'|'island';
export interface SitePart extends Collider {bottom:number;color:number;solid:boolean}
export interface SiteSign {x:number;z:number;y:number;width:number;height:number;text:string;small:string;reverse?:boolean}
export interface StormSitePlan {parts:SitePart[];signs:SiteSign[]}
function plan():StormSitePlan{return {parts:[],signs:[]};}
export const stormSites:Record<StormSite,StormSitePlan>={gala:plan(),shelter:plan(),flood:plan(),parade:plan(),crew:plan(),ferry:plan(),studio:plan(),relay:plan(),counsel:plan(),exchange:plan(),wall:plan(),office:plan(),island:plan()};
const brick=0x795052,walnut=0x665754,cotton=0xe0d5c4,ink=0x3c414f,red=0xac4546,steel=0x73818c;
function box(site:StormSite,x:number,z:number,width:number,depth:number,height:number,color:number,bottom=0,solid=true){
  const parts=stormSites[site].parts;
  parts.push({id:'storm-'+site+'-'+parts.length,x,z,width,depth,height,bottom,color,solid});
}
function sign(site:StormSite,x:number,z:number,y:number,width:number,height:number,text:string,small='',reverse=false){
  stormSites[site].signs.push({x,z,y,width,height,text,small,reverse});
}
function chair(site:StormSite,x:number,z:number){box(site,x,z,.8,.8,.48,ink);box(site,x,z-.31,.8,.15,.56,walnut,.48,false);}
function barrier(site:StormSite,x:number,z:number,depth:number){
  box(site,x,z,.65,depth,.85,red);
  for(let dz=-depth/2+.6;dz<depth/2;dz+=1.9)box(site,x,z+dz,.69,.68,.38,cotton,.35,false);
}
// Frontage of the existing solid Crown building. Both side aisles meet at the board.
box('gala',202,-14.5,41,16,.07,0x70616b,0,false);
box('gala',181.5,-17,.45,10,1.25,brick);box('gala',223,-10,.45,6,1.25,brick);
box('gala',223,-21,.45,2.8,1.25,brick);
box('gala',194,-6.3,25,.45,.94,brick);box('gala',219,-6.3,7.8,.45,.94,brick);
box('gala',190,-20,1.7,1.2,1.45,walnut);box('gala',214,-20,3.7,1.6,.9,walnut);
for(let i=0;i<8;i++)box('gala',212.6+i*.4,-20+(i%2)*.35,.28,.36,.25+(i%3)*.18,steel,.92,false);
box('gala',202,-20,5,1.3,1,walnut);box('gala',202,-19.65,1.18,.69,.035,cotton,1,false);
for(const x of [193,196,207,210])for(const z of [-10.5,-13])chair('gala',x,z);
for(const x of [182.4,187.5])box('gala',x,-7,.19,.19,3.3,steel);
box('gala',184.9,-8.7,6.7,4.5,.22,0x864e5b,3.35,false);
for(const z of [-19.6,-13.4]) {box('gala',220.5,z,1.3,.8,.6,steel);box('gala',220.5,z,1.2,.72,.45,cotton,.62,false);}
sign('gala',202,-22.6,3.02,16.5,1.8,'NOBODY LEFT BEHIND','FOUNDERS’ NIGHT   •   1998');
sign('gala',185,-6.8,2.4,5.6,.86,'GUESTS','CROWN PROPERTY');
sign('gala',222,-18.7,2,3.2,.75,'GOODS IN','STAFF ENTRANCE');
sign('gala',215,-6,1.9,4.3,.86,'PUBLIC EXIT','QUAY   /   DEPOT');
sign('gala',234,-10,2,5.8,1,'QUAY   →','DEPOT   ←   SERVICE ROAD');
// Open receiving curb and level entrance, with a separate private desk inside.
box('shelter',-346,-264.5,15,16.5,.075,0x807c7a,0,false);
box('shelter',-353.4,-265,.48,16,1.6,brick);box('shelter',-338.8,-265,.48,16,1.6,brick);
box('shelter',-346,-272.8,15,.48,2.05,brick);box('shelter',-351.4,-256.7,4,.48,.94,brick);box('shelter',-341,-256.7,4,.48,.94,brick);
box('shelter',-346,-258.2,8,4.6,.19,0x6f657e,3.35,false);
box('shelter',-346,-269.4,3.7,1.2,1.03,walnut);box('shelter',-345,-269.1,.7,.5,.045,cotton,1.04,false);
for(const x of [-351,-349,-342,-340])chair('shelter',x,-270.3);
sign('shelter',-333,-252,2.1,4.8,.86,'EAST CURB','SECOND SET-DOWN');
sign('shelter',-346,-255.85,2.85,7.8,1.05,'LOW WARD • SHELTER','DRY ROOMS   /   RECEIVING');
sign('shelter',-346,-272.4,1.8,5.6,.85,'PRIVATE INTAKE','REVA   •   HOUSEHOLD REGISTER');
for(const x of [430,450])barrier('flood',x,-320,15.5);
box('flood',440,-320,19.3,15,.06,0x595a74,.025,false);
for(const x of [401.4,479]){box('flood',x,-329,.3,.3,1.8,steel);sign('flood',x,-329,2.05,6.3,1.1,'HIGH ROAD ↑','DETOUR   •   NEXT BLOCK');}
for(const x of [157,163])barrier('parade',x,-.4,9.5);
sign('parade',157,5,2.2,5,1,'PARADE IN PROGRESS','CROSS STREET OPEN');
box('crew',170,-38,7,.65,1.2,red);
for(const x of [167,169,171,173])box('crew',x,-38,.8,.69,.4,cotton,.42,false);
sign('crew',170,-38.6,1.75,4.2,.76,'YARD GATE','ROSTERED CREW');
box('ferry',-377.2,40,1.85,.82,.96,walnut);
box('ferry',-377.45,40.1,.78,.41,.035,cotton,.96,false);
box('ferry',-376.68,39.9,.26,.24,.12,steel,.96,false);
box('ferry',-376.68,39.9,.065,.065,.48,steel,1.08,false);
box('ferry',-376.68,39.9,.45,.36,.12,0xf6eada,1.54,false);
sign('ferry',-375.7,38.6,2.22,7.2,1.12,'SOUTH FERRY','NIGHT DEPARTURES   •   TICKET WINDOW');
sign('ferry',-363,61,1.9,5.6,.95,'ARRIVALS','PARK HERE   •   WINDOW AHEAD');
// Fixtures that recur across the October finales and the December walks.
box('studio',41,-496.5,12,5.2,.08,0x807a78,0,false);
box('studio',41,-498.8,11,.38,1.35,brick);
box('studio',42,-497.9,2.25,.75,.92,walnut);
box('studio',42.3,-497.8,.55,.42,.14,steel,.94,false);
box('studio',36,-496.3,1.1,.65,1.38,ink);
sign('studio',40,-498.6,2.1,6.5,.99,'VESPER COMMUNITY RADIO','CONTROL ROOM   /   CHANNEL 2');
sign('relay',356,-567.1,2.1,5.6,.88,'PALACE STREET RELAY','LIVE REMOTE   /   LOADING');
box('relay',354,-564.8,1.2,.8,1.5,walnut);
box('relay',355,-564.9,.8,.7,.6,ink);
sign('counsel',33,-651.3,2.15,5.4,.86,'INDEPENDENT COUNSEL','AFTER-HOURS INTAKE');
box('counsel',32,-651.5,2,.8,.87,walnut);
sign('exchange',1044,-2471.1,2.15,7,.93,'CHARTER EXCHANGE','COALITION   /   EXECUTIVE SESSION');
box('exchange',1045,-2470.3,3.7,1,.96,walnut);
box('exchange',1044.4,-2470,.58,.47,.06,cotton,.97,false);
sign('wall',-195,-252,1.8,4,.91,'DECEMBER HIRING','BREAKWATER   /   SHIFT LIST');
box('wall',-195,-252.3,.25,.24,1.75,walnut);
box('office',202,-15.5,27,15,.085,0x917d75,0,false);
box('office',202,-22.3,27,.5,1.5,brick);box('office',188.5,-17,.45,9,1.28,brick);
for(const x of [191,198,205,212])box('office',x,-22.25,.17,.25,2.35,steel,1.45,false);
box('office',200,-18,4.7,1.25,1,walnut);chair('office',197,-20);
box('office',190.5,-15,.85,.75,.9,walnut);box('office',190.5,-15,.46,.29,.13,ink,.92,false);
sign('office',203,-22,2.8,8.6,1.15,'HARBOR OFFICE','HIGHWATER   /   DECEMBER 1998');
box('island',-365,332,94,76,.28,0x81827b,0,false);
box('island',-365,332,94,7,.09,0x595763,.285,false);
box('island',-363,323,5.5,49,.10,0xa39a87,.29,false);
box('island',-333,352,39,6,.22,0x9a7866,.30,false);
for(const x of [-348,-343,-338,-333,-328,-323,-318,-314]){box('island',x,356,.32,.35,1.05,walnut);box('island',x,348,.32,.35,1.05,walnut);}
for(const [x,z,width,depth,height,wall] of [[-376,316,12,10,4,0xb39b81],[-349,313,15,13,6,0x806e84],[-337,326,13,9,4.5,0xc09681],[-391,350,16,10,5,0x7c858c],[-376,350,10,9,3.7,0x9e776e],[-348,359,9,8,3.4,0x988c84]]){
  box('island',x,z,width,depth,height,wall);
  // Roofs read from the overhead camera: standing seams, ridge caps and a chimney pot.
  for(let band=0;band<4;band++)box('island',x,z,width+1,depth+1-band*depth/4,.24,band%2?0x625c63:0x6d6567,height+band*.23,false);
  for(let seam=-width/2+1;seam<width/2;seam+=2)box('island',x+seam,z,.09,depth*.32,.06,0x8a7e7d,height+.94,false);
  box('island',x-width*.27,z-.6,.75,1.05,1.6,brick,height+.45,false);
  box('island',x-width*.27,z-.6,.98,1.23,.19,0xaf9a90,height+2.05,false);
  const front=z+depth/2+.045;box('island',x,front,1.2,.16,2.25,walnut,.28,false);
  for(const dx of [-width*.31,width*.31]){box('island',x+dx,front,1.55,.14,1.16,ink,1.25,false);box('island',x+dx,front+.085,.09,.14,1.15,cotton,1.25,false);}
}
// Crossing House uses a cutaway upper room. Mara can walk from the bed through the seaward door.
box('island',-396,303,16,11,.09,0x967967,.29,false);
box('island',-396,297.65,16,.35,2.8,brick);box('island',-403.8,303,.36,11,2.1,brick);box('island',-388.2,303,.36,11,2.1,brick);
box('island',-400.1,308.38,7.65,.34,1.1,brick);box('island',-390.45,308.38,4.65,.34,1.1,brick);
box('island',-401,300.65,2.6,4.15,.53,walnut);box('island',-401,300.65,2.55,4.1,.28,0x8b5860,.54,false);
box('island',-401,299.12,2.04,.75,.25,cotton,.83,false);box('island',-401,301.45,2.6,.9,.10,0x546275,.84,false);
box('island',-389.65,299.6,1.8,1.2,.85,walnut);box('island',-389.7,299.55,.52,.52,.52,steel,.86,false);
box('island',-389.4,305.5,1.3,2.15,1,walnut);box('island',-389.4,305.7,1.15,.12,.08,steel,.98,false);
box('island',-394.7,305.0,3.1,1.7,.045,0x765259,.39,false);
for(let x=-403;x<-388;x+=1.1)box('island',x,303,.033,10.1,.014,0x604c4b,.39,false);
for(const [x,z,len] of [[-384,323,24],[-370,337,45],[-348,344,31]]){
  box('island',x,z,len,2.9,.07,0xad9f90,.31,false);
  for(let dx=-len/2+1;dx<len/2;dx+=2.6)box('island',x+dx,z,.055,2.75,.014,0x817773,.385,false);
}
for(const z of [329,335.2])box('island',-365,z,90,.18,.045,0xb7aaa0,.39,false);
for(let x=-406;x<-322;x+=6)box('island',x,332,2.35,.16,.022,0xb6afa5,.395,false);
for(let z=349;z<355.5;z+=.65)box('island',-333,z,38,.085,.025,0x69574e,.525,false);
// An awning, display chassis and repair aerial distinguish the listening stop from the housing.
box('island',-371.5,327.2,8.5,2.7,.22,0x874957,2.55,false);
for(let i=0;i<8;i++)box('island',-375.1+i,328.45,.48,.16,.30,cotton,2.34,false);
for(const x of [-375.3,-367.8])box('island',x,328.45,.12,.12,2.55,steel);
box('island',-369.1,329.65,2.3,.8,.82,walnut);box('island',-369.45,329.6,.78,.44,.51,0xaa8e75,.83,false);
box('island',-369.45,329.82,.49,.03,.26,ink,1.01,false);
box('island',-375.2,315,.11,.11,3.3,steel,4.9,false);
for(const y of [6.3,7.3,8])box('island',-375.2,315,2.1,.08,.07,steel,y,false);
for(const [x,z] of [[-385,335.8],[-357,345],[-342,347.4]]){
  box('island',x,z,2.9,.75,.2,walnut,.53);box('island',x,z-.40,2.9,.13,.58,walnut,.64,false);
  for(const dx of [-.96,.96])box('island',x+dx,z,.18,.58,.53,ink,0,false);
}
for(const [x,z] of [[-324,345],[-325.6,346.3],[-327,344.8]]){
  box('island',x,z,1.8,1.15,.75,0x916b4f);for(const dx of [-.63,.63])box('island',x+dx,z,.12,1.19,.09,steel,.75,false);
}
for(const [x,z] of [[-386,327],[-366,338],[-347,334]]){box('island',x,z,.25,.25,4.2,steel);box('island',x,z,.8,.65,.24,cotton,4.15,false);}
box('island',-369,330.4,1.7,.85,1.04,walnut);box('island',-369,330.4,.67,.32,.4,ink,1.04,false);
box('island',-355,341,.98,.64,.91,walnut);box('island',-355,341,.57,.34,.28,ink,.93,false);
sign('island',-395,309.3,2.7,6.6,.87,'ROOMS BY THE WEEK','CROSSING HOUSE');
sign('island',-371,327.9,2.15,6.5,.84,'RADIO REPAIRS','TUBES   •   BATTERIES');
sign('island',-324,346.7,2.1,5,.78,'MORNING CROSSING','PASSENGER QUAY');
for(const [x,z,width,depth] of [[-412,332,1,76],[-318,332,1,76],[-365,294,94,1],[-365,370,94,1]]){
  box('island',x,z,width,depth,.83,0x67717c);
}
export function siteVisible(site:StormSite,q:StormState,f?:FinaleState){
  if(site==='island')return isFarShore(f);
  if(site==='studio'||site==='relay'||site==='counsel')return f?.route==='books'&&!isDecember(f);
  if(site==='exchange')return f?.route==='city'&&!isDecember(f);
  if(site==='office')return f?.route==='city'&&isDecember(f);
  if(site==='wall')return f?.route==='books'&&isDecember(f);
  if(isDecember(f))return false;
  if(f&&site==='gala')return false;
  if(site==='ferry')return ['depart','search','lastTail','park','window','terminal'].includes(q.beat);
  if(site==='flood')return q.received.length>0;
  if(site==='parade')return q.beat==='admit'&&!q.paradeCleared;
  if(site==='crew')return !q.support.crewGate&&(q.beat==='seat'||q.beat==='escape');
  return true;
}
/** Cut only the island footprint out of the harbor's otherwise solid water collider. */
function cutIsland(c:Collider):Collider[]{
  if(!c.id.startsWith('regional-bank-'))return [c];
  const l=c.x-c.width/2,r=c.x+c.width/2,t=c.z-c.depth/2,b=c.z+c.depth/2;
  const a=Math.max(l,FAR_SHORE.minX),e=Math.min(r,FAR_SHORE.maxX),n=Math.max(t,FAR_SHORE.minZ),s=Math.min(b,FAR_SHORE.maxZ);
  if(a>=e||n>=s)return [c];
  return [[l,t,a,b],[e,t,r,b],[a,t,e,n],[a,s,e,b]].filter(([x,z,X,Z])=>X>x&&Z>z).map(([x,z,X,Z],i)=>({...c,id:c.id+'-shore-'+i,x:(X+x)/2,z:(Z+z)/2,width:X-x,depth:Z-z}));
}
const variants=new WeakMap<WorldDefinition,Map<string,WorldDefinition>>();
export function withStormSites(base:WorldDefinition,q:StormState|undefined,f?:FinaleState){
  if(!q)return base;
  const active=(Object.keys(stormSites) as StormSite[]).filter(k=>siteVisible(k,q,f)),key=active.join('/');
  let versions=variants.get(base);if(!versions){versions=new Map();variants.set(base,versions);}
  let result=versions.get(key);
  if(!result){
    const parts=active.flatMap(k=>stormSites[k].parts.filter(p=>p.solid).map(p=>Object.freeze(p)));
    const bank=isFarShore(f)?base.obstacles.flatMap(c=>cutIsland(c)):base.obstacles;
    result=Object.freeze({...base,obstacles:Object.freeze([...bank,...parts]) as Collider[]});
    if(isFarShore(f))allowIsland(result,FAR_SHORE);
    inheritRegionalAccess(base,result);versions.set(key,result);
  }
  return result;
}
