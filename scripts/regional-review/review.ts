import { createRetaliationChapter } from '../../game/core/chapter';
import { captureCheckpoint } from '../../game/core/simulation';
import { restoreSave,serializeSave } from '../../game/core/save';
import { freshRegional, type Beat } from '../../game/regions/chapter';
import { BUS_SERVICES } from '../../game/regions/transit';
import { freshHighWater } from '../../game/high-water';
import { REGIONAL_REVIEW_PREFIX,storeCheckpoint } from '../../game/storage';
import { WORLD } from '../../game/world';
if(!import.meta.env.DEV||!['127.0.0.1','localhost'].includes(location.hostname))throw Error('Local development only');
// Start these isolated saves while the real bus is approaching its timetable stop.
const school=BUS_SERVICES.find(service=>service.id==='upper-school')!;
function schoolArrival(stop:number){
 const curb=school.stops[stop].curb;let length=0;
 for(let i=1;i<school.points.length;i++){
   const a=school.points[i-1],b=school.points[i];length+=Math.hypot(b.x-a.x,b.z-a.z);
   if(b.x===curb.x&&b.z===curb.z)return (length-26)/school.speed;
 }
 throw Error('School stop missing from the review route');
}
const stops:[string,Beat,number,number,number,number?][]=[
 ['Rook & Venn · recovery lane','winch',-67,52,Math.PI/2],['East Head Fold · inland landing','wet',1662,86,0],
 ['Works Bridge · Kian driving','home',400,-756,0],['Foundry Gate · clockhouse','home',400,-970,0],
 ['Sisters Hill · passenger door','home',-261,-1524,Math.PI/2],['Cut Creek · bridge','confession',1394,-758,0],
 ['Sisters Hill · morning market','confession',-261,-1524,Math.PI/2],['St Agnes · night entrance','home',-137,-1414,Math.PI/2],
 ['Clockhouse · works bus and canteen','home',380,-983.2,-Math.PI/2],
 ['Company Row · morning bus','confession',1380,-1056.7,Math.PI/2,schoolArrival(0)],
 ['District School · gate turnout','confession',1495,-1624.8,Math.PI/2,schoolArrival(1)],
 ['Clay Cut · bus depot','confession',1328,-1117,0],['Drain Board Row · pump bench','confession',1027,-1376,0],['Netmarket · ice works','baird',1822,372,0],
 ['Netmarket · ice berth','baird',1848,354,0],['Palace Strand · weekly rooms','baird',1760,704,0],
 ['Cannery Causeway · coastal return','wet',1662,181,0],['Exchange · Works ramp','venue',552,-1815,0],
 ['Exchange · Ridge ramp','venue',1100,-1754,0],['Founders Market · viaduct','venue',868,-2072,0],['Exhibition · goods in','venue',1201,-2705,0],
 ['Charter Exchange · closing time','venue',1044,-2465,0],['Founders Market · union supper','cases',900,-2121,0],
 ['Freight Exchange · both M17 threads open','copy',358,-320,0]];
const select=document.querySelector('select')!;stops.forEach(([name],i)=>select.add(new Option(name,String(i))));
document.querySelector('button')!.onclick=()=>{
 try{const [,beat,x,z,heading,time]=stops[Number(select.value)],s=createRetaliationChapter(WORLD);
 if(time!==undefined)s.time=time;
 Object.assign(s.retaliation!,{stage:'done',lane:'wide',gate:'south',share:'wages',handedBack:true});s.rewardLedger.push('m11_pay');
 s.highWater={...freshHighWater(),beat:'done',answer:'challenged'};
 const late=beat!=='copy',family=beat==='home',charter=beat==='venue'||beat==='cases',coast=beat==='baird'||beat==='wet'||charter;
 const r=s.regional=freshRegional();Object.assign(r,{beat,copies:late,sale:late?'shutter':null,saleStarted:late,denny:coast?'spared':null,tenants:coast?'public':null,pass:charter?'service':null});
 s.county.announced=late;s.county.visited=late;s.county.east=late&&x>=724;
 const car=s.vehicles.find(v=>v.id==='starter')!;
 Object.assign(car,{x,z,heading,driver:'player'});Object.assign(car.previous,{x,z,heading});
 Object.assign(s.player,{x,z,heading,vehicleId:car.id});s.protagonists.active=family?'kian':'mara';s.protagonists.companionRetired=true;
 if(family||beat==='wet'){r.cargo=family?'Market family':'Baird';r.ride=car.id;}
 captureCheckpoint(s,WORLD);restoreSave(serializeSave(s),WORLD);storeCheckpoint(localStorage,s,WORLD,REGIONAL_REVIEW_PREFIX);
 location.assign('/?review=regional');
 }catch(e){document.querySelector('output')!.textContent=String(e);}
};
