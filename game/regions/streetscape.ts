import { at, gap, project, type RegionId, type Region } from './atlas';
import { ICE_CHUTE, strandBooths, strandShop } from './coast-and-charter';
import type { Collider } from '../core/types';
export type FixtureKind='wall'|'tree'|'crate'|'boiler'|'canopy'|'shelter'|'pen'|'pumpjack'|'jetty'|'boat'|'clock'|'arch'|'kiosk'|'tram'|'field'|'beach'|'tide'|'hedge'|'steps'|'apron'|'bench'|'fence'|'trolley'|'stream'|'parcel'|'board'|'clothesline'|'oil-tank'|'mailbox'|'schoolyard'|'flagpole'|'market-stall'|'trestle'|'lodging-stairs'|'loading-dock';
export interface Fixture extends Collider {region:RegionId;kind:FixtureKind;ink:number;solid:boolean;caption?:string}
const items:Fixture[]=[];
function add(region:RegionId,kind:FixtureKind,x:number,z:number,width:number,depth:number,height:number,ink:number,solid:boolean,caption?:string){
 items.push({id:'district-'+region+'-'+items.length,region,kind,x,z,width,depth,height,ink,solid,caption});
}
add('northbank','shelter',369,-973.1,6,2.4,2.9,0x54756b,false,'WORKS • CLOCKHOUSE');
add('northbank','boiler',462,-942,10,9,12,0x956a52,true);
add('northbank','boiler',476,-942,9,9,10,0x7c8580,true);
export const MARKET_STALLS=[at(-271.5,-1517.7),at(-250,-1517.7)];
add('northbank','canopy',-262,-1518.2,7.6,4.9,3.4,0x497b68,false,'MARKET STREET');
add('northbank','canopy',-262,-1512.1,4.4,7.5,3.2,0x497b68,false);
for(const stall of MARKET_STALLS)add('northbank','market-stall',stall.x,stall.z,7.3,2.25,1.04,0x7a6d57,true);
add('northbank','steps',-279,-1506,3.2,9,1.5,0x958a76,false);
add('northbank','wall',-81,-1266,1.3,20,2.2,0x877867,true);
add('northbank','wall',-16,-1233,1.3,24,2.8,0x958674,true);
add('northbank','kiosk',-240,-1491,4.1,3.2,2.7,0x658e70,true,'FLOWERS');
add('upper','apron',1328,-1130,28,21,.12,0x93876c,false);
add('upper','bench',1317,-1122,3.8,1.1,1,0x8c724b,true);
add('upper','trolley',1341,-1129,2,3.6,1.8,0x7c8173,true);
add('upper','fence',1331,-1143,17,.32,1.7,0x878575,true);
add('upper','tree',1286,-1128,7,7,9,0x727b4c,true);
add('upper','tree',1346,-1094,7,6,9.3,0x9c8652,true);
add('upper','tree',1368,-1191,6,6,7.7,0x93794a,true);
add('upper','parcel',1342,-1206,18,6,.1,0x90816f,false);
add('upper','shelter',1352,-1107,8,3.1,3.2,0x9b694f,false,'CLAY CUT');
add('upper','shelter',1374,-1066.2,4.4,2,2.55,0x8c714f,false,'COMPANY ROW');
add('upper','bench',1494,-1636.1,3.4,.7,.9,0x8a7155,true);
add('upper','schoolyard',1468,-1646,16,21,3.6,0x87857b,false);
add('upper','flagpole',1478,-1635.1,.25,.25,6.5,0xa3aaa3,true);
add('upper','tree',1470,-1628,7.8,7.1,8.7,0x958644,true);
add('upper','tree',1473,-1667,6.6,6.1,8.1,0x8a8050,true);
add('upper','pumpjack',1006,-1370,5.6,4.4,3.8,0x888f76,true);
add('upper','pen',1412,-1612,24,16,1.36,0x918369,false);
add('upper','kiosk',1331,-1205,3.5,2,2.5,0x99604f,true,'FISH FRY');
add('saltmere','apron',1820,373,61,26,.1,0x94988b,false);
add('saltmere','trolley',1844,364,2.3,3.4,1.6,0x819692,true);
add('saltmere','crate',1842,350,3.3,3.5,2.1,0x969472,true);
add('saltmere','crate',1844,344,3.4,2.8,1.5,0x828b77,true);
add('saltmere','bench',1796,684,3.8,.85,.9,0x8e9380,true);
add('saltmere','shelter',1752,243,5,2.8,2.8,0x76938d,false,'WEIGH QUEUE');
add('saltmere','kiosk',1607,240,5.1,3.6,3,0x989a73,true,'SALT ROAD');
add('saltmere','canopy',1822,364,38,5.2,4.3,0x709595,false,'ICE • RECEIVING');
add('saltmere','jetty',1853,346,8,64,1,0x99866b,false);
add('saltmere','boat',1869,344,8,24,4.5,0xa79373,false);
add('saltmere','boat',1876,377,7,19,3.7,0x708b8c,false);
add('saltmere','crate',1839,355,3.1,4.7,2,0x6a897a,true);
add('saltmere','kiosk',1801,688,7.5,5,3.2,0xb58378,true,'STRAND ICES');
add('saltmere','jetty',1806,744,8,80,1,0xa38b6d,false);
add('charter','apron',844,-1974,24,23,.11,0x999686,false);
add('charter','shelter',847,-1973,8,4,3.4,0x607d70,false,'PORT AUTHORITY');
add('charter','bench',840,-1970,4.3,1.2,1.05,0x8c826d,true);
add('charter','kiosk',891,-1966,7,6,4,0x977c64,true,'FREIGHT OFFICE');
add('charter','crate',903,-1969,3.1,2.7,1.5,0x927f5e,true);
add('charter','crate',904,-1965,4.6,2.5,1.2,0x83846e,true);
add('charter','bench',880,-2037,1.2,4,.94,0x687669,true);
add('charter','shelter',879,-2052,4.2,8,3.3,0x64807d,false,'MARKET LINE');
add('charter','parcel',1184,-2837,58,5,.1,0xaea489,false);
add('charter','arch',852,-2045,7,18,10,0x977561,false);
add('charter','arch',852,-2069,7,18,10,0x977561,false);
add('charter','arch',852,-2093,7,18,10,0x977561,false);
add('charter','kiosk',853,-2093,3.1,3.8,2.6,0x7a6f58,true,'MANNY • SHOES');
add('charter','tram',1130,-2752,3,12,3.2,0x587970,true);
add('charter','canopy',1184,-2833,38,5,5,0xae9b74,false,'GUEST ENTRANCE');
add('charter','clock',1000,-2482,2,2,7,0x698478,true);
add('northbank','board',389,-942,10.8,1.6,4.8,0x6c685c,false);
add('upper','board',1337,-1175,10.8,1.6,4.8,0x6c685c,false);
add('saltmere','board',1845,378,10.8,1.6,4.8,0x6c685c,false);
add('charter','board',886,-2051,10.8,1.6,4.8,0x6c685c,false);
add('charter','bench',881.2,-2127.3,3.55,.8,.94,0x708078,true);
add('charter','market-stall',924.6,-2130.9,5.3,1.65,1.0,0x80664c,true);
add('saltmere','trestle',ICE_CHUTE.trestleX,ICE_CHUTE.outlet.z,2.6,3.7,5.8,0x737c73,false);
add('saltmere','lodging-stairs',1742.8,687.5,1.8,10.5,5.0,0x9a8b75,true);
add('charter','loading-dock',914.50,-2131.79,4.4,2.5,.56,0x9c9787,true);
export function reserveStreetFrontage(region:Region){
 const furniture=items.filter(f=>f.region===region.id&&['boiler','arch','shelter','kiosk','canopy','board','tram','market-stall'].includes(f.kind));
 region.lots=region.lots.filter(l=>l.sign||!/^\w+-\d+-/.test(l.id)||!furniture.some(f=>Math.abs(l.x-f.x)<(l.width+f.width)/2+1&&Math.abs(l.z-f.z)<(l.depth+f.depth)/2+1));
}
const planted=new Set<RegionId>();
export function fixtures(region:Region):Fixture[]{
 if(!planted.has(region.id)){planted.add(region.id);plantDistrict(region);}
 if(region.id==='upper'&&!items.some(p=>p.kind==='field')){
   // Each parcel stops short of a lane, a house or the flood ditch.
   for(let x=819;x<1710;x+=54)for(let z=-1752;z<-865;z+=42){
     const p=at(x,z),close=region.roads.some(r=>r.nodes.slice(1).some((b,i)=>gap(p,project(p,r.nodes[i],b))<38));
     if(close||items.some(f=>f.kind==='stream'&&Math.abs(f.x-x)<f.width/2+25&&Math.abs(f.z-z)<f.depth/2+20)||region.lots.some(l=>Math.abs(l.x-x)<l.width/2+30&&Math.abs(l.z-z)<l.depth/2+23))continue;
     const index=Math.floor((x+z+4300)/42);
     add('upper','field',x,z,49,38,.06,[0x8e8959,0x83905b,0x847754,0x728451][index%4],false);
     if(index%3===0)add('upper','hedge',x-24,z,2.1,30,1.3,0x69744c,true);
   }
 }
 if(region.id==='saltmere'&&!items.some(p=>p.kind==='tide')){
   for(let z=220;z<1007;z+=24){
     const edge=z<430?1857:1831+11*Math.sin(z*.017);
     const boundary=region.bounds.maxX;
     add('saltmere','tide',(edge+boundary)/2,z,boundary-edge,24,.22,0x53787a,true);
     add('saltmere','beach',edge-11,z,22,24,.09,z<430?0x939487:0xb5a583,false);
   }
 }
 return items.filter(f=>f.region===region.id);
}
function plantDistrict(region:Region){
  const margin=(x:number,z:number,r:number)=>region.roads.every(road=>road.nodes.slice(1).every((b,i)=>gap(at(x,z),project(at(x,z),road.nodes[i],b))>road.width/2+r))
    &&region.lots.every(l=>Math.abs(x-l.x)>l.width/2+r||Math.abs(z-l.z)>l.depth/2+r);
  if(region.id==='saltmere')for(const l of region.lots.filter(strandShop)){
    for(const counter of strandBooths(l))add('saltmere','market-stall',counter.x,counter.z,counter.width,counter.depth,.94,0x7c7768,true);
  }
  if(region.id==='upper'){
    for(const house of region.lots.filter(l=>/^upper-(clay|company)\d+$/.test(l.id))){
      const {x,z,variant}=house;
      add('upper','mailbox',x-4.1,z+6.7,.59,.43,1.13,[0x767e77,0x667785,0x957455][variant%3],true);
      add('upper','fence',x-6.7,z-4,.24,9.6,.93,0x939481,true);
      if(variant%2===0)add('upper','clothesline',x,z-7.8,7,.34,2.15,0xb1ad92,false);
      else add('upper','oil-tank',x+3.7,z-7,2.4,1.15,1.65,0x849486,true);
      if(variant%3===1)add('upper','tree',x-4.4,z-10.6,5.5,5.1,6.4,0x9c8149,true);
    }
    const bank=[[808,-1775],[824,-1690],[797,-1600],[815,-1530],[827,-1468],[844,-1380],[881,-1340],[904,-1290],[888,-1202],[918,-1144],[947,-1062],[967,-974],[985,-917],[1018,-849]];
    for(let i=1;i<bank.length;i++){
      const [x,z]=bank[i-1],[ex,ez]=bank[i],pieces=Math.ceil((ez-z)/6);
      for(let j=0;j<pieces;j++){
        const t=(j+.5)/pieces,px=x+(ex-x)*t,pz=z+(ez-z)*t,width=9+2*Math.sin(pz*.054);
        add('upper','stream',px,pz,width,(ez-z)/pieces+.02,.16,0x657c78,true);
        if(j%3===1&&margin(px-9,pz,3))add('upper','tree',px-9,pz,4.5,4.2,6.2,0x7c8256,true);
      }
    }
  }
  for(const l of region.lots){
    const seed=l.variant;if(seed%3!==0||['mill','ice','bank','hospital'].includes(l.form))continue;
    const x=l.x+l.width*.26,z=l.z-l.front*(l.depth/2+6);
    if(!margin(x,z,2.8))continue;
    const h=4.4+seed%4;
    add(region.id,'tree',x,z,h*.60,h*.54,h,[0x738058,0x997a50,0x8d905b,0x956949][seed%4],true);
    if(l.form==='cottage'||l.form==='terrace')add(region.id,'parcel',x-2,z+2,6.2,3.1,.08,0x887359,false);
  }
}
export function fixtureBodies(f:Fixture):Collider[]{
 if(f.kind==='tree')return [{...f,width:.7,depth:.7}];
 if(f.solid)return [f.kind==='tide'?{...f,height:.6}:f];
 const post=(x:number,z:number,t=.42,h=f.height):Collider=>({id:f.id+'-'+x+'-'+z,x,z,width:t,depth:t,height:h});
 if(f.kind==='board')return [-1,1].map(s=>post(f.x+s*f.width*.34,f.z,.4));
 if(f.kind==='trestle')return [-1,1].flatMap(a=>[-1,1].map(b=>post(f.x+a*f.width*.43,f.z+b*f.depth*.43,.47)));
 if(f.kind==='clothesline')return [-1,1].map(s=>post(f.x+s*f.width*.48,f.z,.14));
 if(f.kind==='schoolyard')return [-1,1].map(s=>post(f.x,f.z+s*(f.depth/2-.7),.22));
 if(f.kind==='arch')return [-1,1].map(s=>({...post(f.x,f.z+s*f.depth*.45,2.2),width:f.width}));
 if(f.kind==='canopy'||f.kind==='shelter')return [-1,1].flatMap(a=>[-1,1].map(b=>post(f.x+a*(f.width/2-.3),f.z+b*(f.depth/2-.3))));
 if(f.kind==='pen')return [-1,1].flatMap(s=>[{...post(f.x+s*f.width/2,f.z),width:.28,depth:f.depth},{...post(f.x,f.z+s*f.depth/2),width:f.width,depth:.28}]);
 return [];
}
