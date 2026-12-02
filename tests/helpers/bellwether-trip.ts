import { COUNTY as C, COUNTY_ROADS, TRUCK_ID, WAGON_ID, countyRoute } from '../../game/bellwether';
import { activeVehicle, FIXED_STEP, interactionPrompt } from '../../game/core/simulation';
import type { GameState, Vec2 } from '../../game/core/types';
import { WORLD } from '../../game/world';
import { tick, press, metres } from './bellwether-shift';

type Mark=(name:string,s:GameState)=>void;
const limit=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x));
function expect(s:GameState,ok:unknown,msg:string) {
  if(!ok) throw new Error(msg+' at '+[s.player.x,s.player.z].map(Math.round).join(',')+' · '+s.county.stage+' · '+interactionPrompt(s,WORLD));
}
function walk(s:GameState,p:Vec2,reach=1.1) {
  let i=0;
  while(metres(s.player,p)>reach && i++<1800) {
    const d=metres(s.player,p);tick(s,{moveX:(p.x-s.player.x)/d,moveZ:(p.z-s.player.z)/d,sprint:true});
  }
  expect(s,metres(s.player,p)<=reach,'Could not reach sidewalk '+JSON.stringify(p));
}
function enter(s:GameState,id:string) {
  const car=s.vehicles.find(v=>v.id===id)!;
  walk(s,car,2.5);press(s);expect(s,s.player.vehicleId===id,'Could not enter '+id+' (got '+s.player.vehicleId+')');
}
const stop=(s:GameState,frames=45)=>{for(let i=0;i<frames;i++)tick(s,{brake:1});};
function exit(s:GameState){stop(s);press(s);expect(s,!s.player.vehicleId,'Could not step out');}
function drive(s:GameState,points:Vec2[],onTick?:()=>void) {
  const car=activeVehicle(s)!;
  const nodes=points.filter((p,i)=>i===0||metres(p,points[i-1])>.8);
  for(let i=0;i<nodes.length;i++){
    const p=nodes[i],last=i===nodes.length-1, reach=last?2.3:6.8;
    const max=Math.ceil((metres(car,p)/4+38)/FIXED_STEP);let n=0;
    while(metres(car,p)>reach && n++<max){
      const d=metres(car,p),angle=Math.atan2(p.x-car.x,car.z-p.z),err=Math.atan2(Math.sin(angle-car.heading),Math.cos(angle-car.heading));
      const reverse=Math.abs(err)>1.8 && d<(last?20:13);
      const turn=reverse?Math.atan2(Math.sin(err+Math.PI),Math.cos(err+Math.PI)):err;
      const desired=reverse?4:Math.min(22,Math.max(5,23/(1+Math.abs(err)*3)),last?Math.max(3,Math.sqrt(d*7)):22);
      tick(s,{steer:limit((reverse?-1:1)*turn*2,-1,1),throttle:car.speed<desired ? (reverse?-1:1)*.92:0,brake:car.speed>desired+.8?.72:0});
      onTick?.();
    }
    expect(s,metres(car,p)<=reach,'Could not drive '+car.id+' to '+JSON.stringify(p)+' leg '+i+' speed '+car.speed.toFixed(1));
  }
  stop(s);
}
/** Runs from a validated Switchyard shift using the same foot, wheel, brake and interact inputs as the game. */
export function playCountyTrip(s:GameState, mark:Mark=()=>{}) {
  tick(s);mark('switchyard',s);
  const car=s.vehicles.find(v=>v.id==='m04-bell')!;
  enter(s,car.id);
  const outbound=COUNTY_ROADS[0].nodes.filter(p=>p.x<=1580).map(p=>({x:p.x,z:p.z+2.7}));
  let bank=false,heron=false,fields=false;
  drive(s,[...outbound,{x:1597,z:-322}],()=>{
    if(!bank && s.player.x>657){mark('bridge',s);bank=true;}
    if(!heron && s.player.x>793){mark('heron',s);heron=true;}
    if(!fields && s.player.x>1066){mark('fields',s);fields=true;}
  });
  expect(s,s.county.visited,'East bank discovery');exit(s);walk(s,C.nell);mark('nell',s);press(s);expect(s,s.county.stage==='collect','Sign waybill');
  enter(s,WAGON_ID);const park={x:1213,z:-141};drive(s,countyRoute(s.player,park));exit(s);mark('barn',s);
  enter(s,TRUCK_ID);expect(s,s.county.stage==='private','Load seal');drive(s,countyRoute(s.player,C.privateScale));stop(s,90);
  mark('coop',s);press(s);expect(s,s.county.stage==='public','Private weight');
  drive(s,countyRoute(s.player,C.publicScale));stop(s,90);mark('north-drain',s);press(s);expect(s,s.county.stage==='unload','Public weight');
  drive(s,countyRoute(s.player,C.unload));press(s);expect(s,s.county.stage==='ticket','Unload');exit(s);mark('receipt',s);
}
export function giveGrowersTicket(s:GameState) {
  walk(s,C.nell);press(s);expect(s,s.county.stage==='growers','Growers ticket');
}
export function returnByRoad(s:GameState,mark:Mark=()=>{}) {
  const car=s.vehicles.find(v=>v.id==='m04-bell')!;enter(s,car.id);
  const road=COUNTY_ROADS[0].nodes.filter(p=>p.x<=1580).reverse().map(p=>({x:p.x,z:p.z-2.8}));
  drive(s,[...road,{x:371,z:-323.2}]);exit(s);mark('return',s);expect(s,!s.county.east,'West bank return');
}
export function sellByCoach(s:GameState) {
  if(s.player.vehicleId) exit(s);
  walk(s,C.latchford);press(s);expect(s,s.county.ride,'Return coach');
  for(let i=0;i<5000&&s.county.ride;i++)tick(s);
  expect(s,metres(s.player,C.switchyard)<2,'Switchyard arrival');walk(s,C.buyer);press(s);expect(s,s.county.stage==='buyer','Buyer ticket');
}

