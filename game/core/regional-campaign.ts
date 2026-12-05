import type { GameState, Objective, Vec2, VehicleState, WorldDefinition } from './types';
import type { NightView } from './night-work';
import { createActor } from './actors';
import { vehicleExitPositions } from './vehicle-footprint';
import { clearFootSegment, findFootRoute } from './foot-navigation';
import { resolveVehicleModel } from '../vehicle-catalog';
import { activeProtagonist } from '../protagonists';
import { PLACES, REGIONAL_TITLES, STEPS, destination, freshRegional, regionalBeat, type Beat } from '../regions/chapter';
import { at,gap } from '../regions/atlas';

type Hooks={save():void;signal(key:string):void;notice(text:string):void;door():void;banner(id:string):void;spawn(id:string,model:string,at:Vec2,heading:number):VehicleState|undefined};
const order=Object.keys(STEPS) as Beat[];
const events=new WeakMap<GameState,{beat:Beat;time:number}>();
const vanStart=at(365,-318),buyerRoad=[vanStart,at(398,-318),at(398,-392),PLACES.van];
export const regionalWinchProgress=(s:GameState)=>events.get(s)?.beat==='winch'?Math.min(1,events.get(s)!.time/2.4):0;
const playingStatement=new WeakMap<NonNullable<GameState['regional']>,'depot'|'testimony'>();
export function finishRegionalStatement(s:GameState,heard:'depot'|'testimony',h:Pick<Hooks,'banner'|'save'>) {
 const q=s.regional;
 if(!q||q.pendingStatement!==heard||playingStatement.get(q)!==heard)return false;
 delete q.pendingStatement;playingStatement.delete(q);
 if(heard==='testimony'){q.beat='refuse';s.stats.completedJobs++;h.banner('M23');}
 h.save();return true;
}
const getBuyer=(s:GameState)=>s.vehicles.find(v=>v.id==='second-set-buyer');
const getCar=(s:GameState)=>s.vehicles.find(v=>v.id===s.player.vehicleId);
function options(s:GameState,b:Beat):Vec2[] {
 if(b==='shutter')return [PLACES.shutter,getBuyer(s)??(s.regional?.buyerSeconds!==undefined&&s.regional.buyerSeconds<14?vanStart:PLACES.van)];
 if(b==='paper')return [PLACES.public,PLACES.quiet];
 if(b==='decide')return [PLACES.depot,at(1308,-1140)];
 if(b==='leave')return [PLACES.quayEscape,PLACES.railEscape];
 return [destination(s,b)];
}
const closest=(p:Vec2,pts:Vec2[])=>pts.reduce((a,b)=>gap(p,a)<gap(p,b)?a:b);
function actionable(s:GameState,b:Beat){
 if(s.regional?.pendingStatement)return false;
 if(activeProtagonist(s)!==STEPS[b].owner || s.wanted.phase!=='clear' && b!=='leave'&&b!=='escape')return false;
 const car=getCar(s), p=car??s.player, target=closest(p,options(s,b)),dist=gap(target,p),mode=STEPS[b].mode;
 if(b==='shutter'&&target!==PLACES.shutter)return !!car&&car.speed<3&&dist<9&&Math.abs(getBuyer(s)?.speed??0)<3;
 if((b==='wet'||b==='escape')&&s.regional?.ride!==s.player.vehicleId)return false;
 if(b==='deliver'&&s.regional?.ride!==s.player.vehicleId)return false;
 if(b==='venue')return car?Math.abs(car.speed)<1.1&&dist<8:dist<=3.6;
 if(mode==='foot'||mode==='winch')return !car&&dist<=3.6;
 if(!car||car.health<=0)return false;
 if((b==='cases'||b==='deliver')&&resolveVehicleModel(car).seats<2)return false;
 if(mode==='pass')return dist<13;
 if(mode==='board'&&resolveVehicleModel(car).seats<2)return false;
 if(mode==='unload'&&s.regional?.ride!==car.id)return false;
 return car.speed<1.1 && dist<8;
}
export function regionalObjective(s:GameState):Objective|null{
 const b=regionalBeat(s);if(!b||!s.regional?.pendingStatement&&(s.trackHome||s.city.trackedContractId))return null;
 const step=STEPS[b],siblings=order.filter(k=>STEPS[k].mission===step.mission),target=destination(s,b);
 const base={mission:step.mission,label:REGIONAL_TITLES[step.mission],progress:siblings.indexOf(b)/siblings.length};
 if(s.regional?.pendingStatement==='depot')return {...base,title:'Hear Denny out',detail:'He has a name and an address for Mara.',target:PLACES.depot};
 if(s.regional?.pendingStatement==='testimony')return {...base,title:'Let Baird finish her statement',detail:'Ada is recording. The signed copy goes with Mara.',target:PLACES.record};
 if(activeProtagonist(s)!==step.owner)return {...base,title:'Switch to '+(step.owner==='kian'?'Kian':'Mara'),detail:step.title+'. Use character switch at a safe stop.',target:null};
 if(s.regional?.cargo && s.regional.ride!==s.player.vehicleId){const car=s.vehicles.find(v=>v.id===s.regional!.ride);if(car)return {...base,title:s.regional.cargo==='Exhibition cases'?'Return to the loaded vehicle':'Return to the passengers',detail:'The vehicle is where you left it.',target:car};}
 if(events.get(s)?.beat===b)return {...base,title:step.mode==='winch'?'Taking up the cable':'Hold at the curb',detail:step.mode==='winch'?'Stay beside the drum until Sonny is clear.':'Give the passenger room to reach the door.',target};
 return {...base,title:step.title,detail:step.detail,target};
}
/** At a story door the first use from the driver's seat steps out to meet the contact. */
export function regionalDismount(s:GameState) {
 const b=regionalBeat(s), car=getCar(s);
 if(!b || !car || s.city.trackedContractId || s.trackHome || activeProtagonist(s)!==STEPS[b].owner)return false;
 const mode=STEPS[b].mode;
 return (mode==='foot'||mode==='winch') && gap(car,closest(car,options(s,b)))<8;
}
export function regionalPrompt(s:GameState):string|null{
 const b=regionalBeat(s);if(!b||!actionable(s,b))return null;
 const near=closest(getCar(s)??s.player,options(s,b));
 if(b==='decide')return near===PLACES.depot?'Send Denny away':'Leave the depot';
 if(b==='paper')return near===PLACES.public?'Refuse the notice in public':'Arrange the move quietly';
 if(b==='shutter')return near!==PLACES.shutter?'Recover the buyer’s ticket':'Stay with Roz';
 if(b==='venue')return s.regional?.pass==='invited'?'Give the steward your name':'Check in at goods in';
 if(b==='cases')return 'Load the display cases';
 if(b==='deliver')return 'Unload the display cases';
 return STEPS[b].mode==='pass'?null:STEPS[b].title;
}
function advance(s:GameState,b:Beat,h:Hooks){
 const q=s.regional!,point=closest(getCar(s)??s.player,options(s,b)),step=STEPS[b];
 let next:Beat|'done'=order.at(order.indexOf(b)+1)??'done';
 if(b==='copy'){q.copies=true;next=q.sale?'yard':'sale';h.notice('Ada files her copies. The Red Book and carbon go back in Mara’s satchel.');}
 if(b==='sale'){q.saleStarted=true;q.buyerSeconds=0;h.notice(s.retaliation?.share==='lease'?'Roz marks the lease claim against the till. The buyer’s van pulls away.':'Roz counts the crew’s wages. The buyer’s van pulls away.');}
 if(b==='shutter'||b==='chase'){q.sale=point===PLACES.shutter?'shutter':'van';delete q.buyerSeconds;next=q.copies?'yard':'copy';h.notice('Roz files the regular County 8 freight listing. The crossing is open.');}
 if(b==='winch')h.notice('Sonny is clear. Bring a car to the recovery lane.');
 if(b==='escape')h.notice('Tess takes the recovery calls. Works Bridge now accepts your dispatch slip.');
 if(b==='keys'){s.player.health=100;h.notice('Tess leaves the loaner on the street. Your belongings are in the shop.');}
 if(b==='confession')q.pendingStatement='depot';
 if(b==='decide'){q.denny=q.denny??'spared';s.peds=s.peds.filter(p=>p.id!=='regional-denny');}
 if(b==='paper')q.tenants=point===PLACES.public?'public':'quiet';
 if(b==='relocate')h.notice('Reva lists both drivers with the fish co-op. Cannery Causeway is open.');
 if(b==='return')h.notice('Denny’s address is in the dispatch book.');
 if(b==='testimony'){q.pendingStatement='testimony';next='testimony';}
 if(b==='sel'){
   // Sel remembers the Palace escort and the private-room favor. Either earns his list.
   q.pass ??= s.story.first==='nia'||s.story.privacy==='sold'?'invited':'service';
   h.notice(q.pass==='invited'?'Your name is on Sel’s list at the guest canopy.':'Check in at goods in. The steward has a van and the delivery covers admission.');
 }
 if(b==='venue'&&q.pass==='invited')next='pass';
 if(b==='cases'){q.ride=s.player.vehicleId;q.cargo='Exhibition cases';h.notice('The cases are loaded. The clerk at goods in has the receipt.');}
 if(b==='pass')h.notice('Founders’ Night pass received. Sel has written your name in her appointment book.');
 if(step.mode==='board'){q.cargo=step.person??'Passenger';q.ride=s.player.vehicleId;h.door();}
 if(step.mode==='unload'||b==='escape'||b==='deliver'){q.cargo=null;q.ride=null;delete q.transport;h.door();}
 q.beat=next;events.delete(s);
 if(next==='done'||STEPS[next].mission!==step.mission&&!(step.mission==='M17'&&(!q.sale||!q.copies))){s.stats.completedJobs++;h.banner(step.mission);}
 h.save();
}
const provision:Partial<Record<Beat,[string,string,Vec2,number]>>={
 winch:['recovery-winch','rook-recovery',at(-58,51),Math.PI/2],
 rescue:['recovery-winch','rook-recovery',at(-58,51),Math.PI/2],keys:['tess-loaner','aster-hatch',PLACES.loaner,0],residents:['market-family-van','union-panel',at(240,-250),0],
 move:['clinic-relief','union-window',at(-360,-247),0],baird:['cooperative-wagon','crown-regent',at(1826,372),Math.PI/2],
};
function stepBuyer(s:GameState,h:Hooks,dt:number){
 const q=s.regional!;q.buyerSeconds=Math.min(30,(q.buyerSeconds??0)+dt);
 let car=getBuyer(s);
 if(!car){
   const distance=q.buyerSeconds*8;
   let remaining=distance,index=1;
   while(index<buyerRoad.length-1&&remaining>gap(buyerRoad[index-1],buyerRoad[index])){remaining-=gap(buyerRoad[index-1],buyerRoad[index]);index++;}
   const a=buyerRoad[index-1],b=buyerRoad[index],t=Math.min(1,remaining/gap(a,b)),p=at(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t);
   if(gap(s.player,p)>145)return;
   car=h.spawn('second-set-buyer','union-panel',p,Math.atan2(b.x-a.x,a.z-b.z));
   if(!car)return;
   if(t<1){car.driver='traffic';car.route=buyerRoad;car.routeIndex=index;}
 }
 if(car.driver==='traffic'&&(gap(car,PLACES.van)<6||car.routeIndex===0)){
   car.driver=null;car.speed=car.vx=car.vz=0;car.route=[];
 }
}
export function useRegional(s:GameState,w:WorldDefinition,h:Hooks):boolean{
 const b=regionalBeat(s);if(!b||!actionable(s,b)||STEPS[b].mode==='pass')return false;
 if(events.has(s))return true;
 s.regional??=freshRegional();
 const boarding=STEPS[b].mode==='board',leaving=STEPS[b].mode==='unload';
 if(boarding||leaving){
   const car=getCar(s)!, curb=destination(s,b);
   const doors=vehicleExitPositions(car,1.6,3).filter(d=>clearFootSegment(d,d,w,.42)).sort((a,b)=>gap(a,curb)-gap(b,curb));
   if(!doors.length){h.notice('Pull forward so the passenger side is clear.');return true;}
   const origin=boarding?curb:doors[0],end=boarding?doors[0]:curb;
   const foot=clearFootSegment(origin,end,w,.38)?[end]:findFootRoute(origin,end,w);
   if(!foot.length){h.notice('Move closer to the open curb.');return true;}
   const actor=createActor('regional-boarding','incident-local',origin,0);actor.path=foot;actor.pathIndex=0;
   s.peds=s.peds.filter(p=>p.id!==actor.id);s.peds.push(actor);events.set(s,{beat:b,time:0});return true;
 }
 if(STEPS[b].mode==='winch'){events.set(s,{beat:b,time:0});return true;}
 advance(s,b,h);return true;
}
export function stepRegional(s:GameState,w:WorldDefinition,h:Hooks,dt:number){
 const b=regionalBeat(s);if(!b)return;
 const witness=s.regional?.pendingStatement;
 if(witness&&s.regional){
   if(playingStatement.get(s.regional)!==witness){playingStatement.set(s.regional,witness);h.signal('witness_'+witness);}
   return;
 }
 const supply=provision[b];if(supply&&gap(s.player,supply[2])<105&&!s.vehicles.some(v=>v.id===supply[0]))h.spawn(...supply);
 if(!s.regional&&s.highWater?.beat==='done')s.regional=freshRegional();
 const q=s.regional!;
 if(q.pass==='service'&&(b==='venue'||b==='cases')&&gap(s.player,PLACES.goods)<95&&!s.vehicles.some(v=>v.id==='exhibition-panel'))
   h.spawn('exhibition-panel','union-panel',at(PLACES.goods.x+6,PLACES.goods.z),Math.PI/2);
 if((b==='wet'||b==='baird')&&gap(s.player,at(1752,238))<130){
   for(const [id,model,x,z] of [['netmarket-weigh-van','union-refrigerated',1760,240],['netmarket-weigh-flat','harbor-flatbed',1770,246]] as const){
     if(!s.vehicles.some(v=>v.id===id))h.spawn(id,model,at(x,z),-.97);
   }
 }
 if(b==='shutter')stepBuyer(s,h,dt);
 if(b==='decide'){
   const denny=s.peds.find(v=>v.id==='regional-denny');
   if(denny&&denny.health<=0){q.denny='killed';advance(s,b,h);return;}
   if(!denny&&gap(s.player,PLACES.depot)<80)s.peds.push(createActor('regional-denny','incident-local',PLACES.depot,Math.PI));
 }
 if(q.cargo&&q.ride){const ride=s.vehicles.find(v=>v.id===q.ride);if(!ride||ride.health<=0){
   s.recoveryReason='regional_transport';s.recoveryTimer=1.5;h.notice('Transport disabled. Returning to the last safe curb.');return;
 }}
 const active=events.get(s);
 if(active){
   if(active.beat!==b||!actionable(s,b)){events.delete(s);s.peds=s.peds.filter(p=>p.id!=='regional-boarding');return;}
   active.time+=dt;
   if(STEPS[b].mode==='board'||STEPS[b].mode==='unload'){
     const actor=s.peds.find(p=>p.id==='regional-boarding');if(!actor){events.delete(s);return;}
     const to=actor.path[actor.pathIndex];if(to){const d=gap(actor,to),t=Math.min(1,2.65*dt/Math.max(.001,d));
       actor.previous={x:actor.x,z:actor.z,heading:actor.heading};actor.heading=Math.atan2(to.x-actor.x,actor.z-to.z);
       actor.x+=(to.x-actor.x)*t;actor.z+=(to.z-actor.z)*t;actor.moving=true;if(d<.3)actor.pathIndex++;return;}
     s.peds=s.peds.filter(p=>p!==actor);
   }else if(active.time<2.4)return;
   advance(s,b,h);return;
 }
 if(STEPS[b].mode==='pass'&&actionable(s,b))advance(s,b,h);
}
export function regionalView(s:GameState):NightView|null{
 const b=regionalBeat(s);if(!b||activeProtagonist(s)!==STEPS[b].owner)return null;
 const pending=s.regional?.pendingStatement;
 if(pending){
   const depot=pending==='depot',car=getCar(s);
   const pt=depot?PLACES.depot:car?vehicleExitPositions(car,1.6,3).sort((a,b)=>gap(a,PLACES.record)-gap(b,PLACES.record))[0]??PLACES.record:PLACES.record;
   return {id:'witness-'+pending,title:depot?REGIONAL_TITLES.M21:REGIONAL_TITLES.M23,phase:'statement',progress:0,accent:0x8f7891,
     props:[{id:'speaker',kind:'contact',x:pt.x,z:pt.z,label:depot?'Denny Rook':'Ruth Baird',status:'idle'},
       {id:'witness-prop',kind:depot?'cups':'tape',x:pt.x+1.5,z:pt.z+.6,label:depot?'Depot coffees':'Ada’s recorder',status:'idle'}]};
 }
 const st=STEPS[b];return {id:'region-'+b,title:REGIONAL_TITLES[st.mission],phase:b,progress:0,accent:0xc59b64,
 props:options(s,b).map((pt,i)=>({id:'regional-'+b+i,x:pt.x,z:pt.z,kind:b==='decide'?'lamp':b==='keys'?'keytray':st.mode==='board'||st.person?'contact':b==='satchel'?'crate':b==='copy'?'console':b==='pass'?'invoice':'lamp',label:st.person??(st.mode==='unload'?'PASSENGER DOOR':st.title),status:'target'}))};
}
