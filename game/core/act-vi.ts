import { finaleObjective, finalePrompt, finaleStep, finaleUse, finaleView } from './finale';
import type { GameState, Objective, Vec2, VehicleState, WorldDefinition } from './types';
import { F, STORM_BEATS, STORM_TITLES, currentHouse, freshStorm, preparationReady, rideFor, stormOwner, sharesStormCab, stormSeatReason, type StormBeat, type StormState } from '../regions/act-vi';
import { at, gap } from '../regions/atlas';
import type { NightPropKind } from '../night-work';
import type { NightView, NightPropView } from './night-work';
import { transferPassengers, updatePassengerTransfer, type ActHooks } from './act-v';
import { vehicleExitPositions, pointVehicleContact } from './vehicle-footprint';
import { clearFootSegment } from './foot-navigation';
import {stageStormStreet} from './storm-staging';
import {crimePlayerBusy} from './city-crime';

export interface StormHooks extends ActHooks {
  chase(tier:number):void; enter(car:VehicleState):void; signal(id:string):void;
}
const RELIEF='storm-lamps';
const carFor=(s:GameState)=>s.vehicles.find(v=>v.id===s.player.vehicleId);
const vehicle=(s:GameState,id:string)=>s.vehicles.find(v=>v.id===id&&v.health>0);
const moving=(b:StormBeat)=>STORM_BEATS[b].method==='pass'||STORM_BEATS[b].method==='clear';
export function canStartStorm(s:GameState) {
  return !s.rampage?.active&&!s.rail?.ride&&preparationReady(s)&&!s.regional?.sandboxFerry&&!s.regional?.storm&&!crimePlayerBusy(s)&&!s.regional?.memorial?.active&&!s.regional?.stormPrep?.active&&!s.regional?.cargo&&
    !s.city.freeRoam&&!s.safehouse.inside&&!s.rare.active&&!s.sideJob.active&&!s.businesses.active&&!s.racing.active&&!s.county.work&&!s.county.ride&&!s.city.active&&!s.night.active&&s.wanted.phase==='clear';
}
export function startStorm(s:GameState,id:string):boolean {
  if(!canStartStorm(s))return false;
  const r=s.regional!,prep=r.stormPrep;
  r.storm=freshStorm(id,{supplies:r.act!.extra==='delivered',medic:prep?.clinic===6,
    workers:r.act!.inez==='cooperating'&&prep?.union===6,crewGate:!!prep?.gate,
    memorial:r.memorial?.beat==='complete',deferredMemorial:r.memorial?.beat??null});
  s.trackHome=false;s.city.trackedContractId=null;return true;
}
type Option={id:string;at:Vec2;label:string;prop?:NightPropKind};
const option=(id:string,point:Vec2,label:string,prop?:NightPropKind):Option=>({id,at:point,label,prop});
const choose=(p:Vec2,options:Option[])=>options.reduce((a,b)=>gap(a.at,p)<=gap(b.at,p)?a:b);
const houseName=(q:StormState)=>currentHouse(q)==='mill'?'Mill Row':'Company Row';
function choices(s:GameState,q:StormState):Option[] {
  const b=q.beat,base=STORM_BEATS[b],source=s.regional!,house=currentHouse(q),van=vehicle(s,RELIEF);
  switch(b) {
    case 'open':return [option(b,source.act!.lease==='crew'?F.crew:F.financed,source.act!.lease==='crew'?'Join Roz at the crew shutter':'Unlock the dispatcher’s shutter')];
    case 'admit':return [source.pass==='invited'?option('guest',F.guest,'Show the invitation at the guest canopy'):option('service',F.service,'Show the issued card at goods-in')];
    case 'floor':return [...(q.heard&1?[]:[option('pike',F.lectern,'Listen to Harlan Pike','contact')]),
      ...(q.heard&2?[]:[option('crane',F.model,'Listen to Victor Crane','citymodel')]),option('recap',F.board,'Read the speeches and continue to the board','invoice')];
    case 'challenge':return [option('carbon',F.carbon,'Cite June’s dispatch carbon','carbon'),option('title',F.title,'Cite the Crown escrow exhibits','invoice')];
    case 'seat':{
      const doors=van?vehicleExitPositions(van):[at(F.getaway.x,F.getaway.z-2.5),at(F.getaway.x,F.getaway.z+2.5)];
      return [option('mara',doors[0],'Take the wheel as Mara'),option('kian',doors[1],'Give Kian the wheel')];
    }
    case 'escape':return [option('quay',F.quay,'Public quay'),option('depot',F.depot,'Service depot'),...(q.support.crewGate?[option('cut',F.cut,'Crew yard gate')]:[])];
    case 'regroup':return [option(b,F.pairCurb,'Pull in opposite the shelter entrance')];
    case 'unload':return [option('main',F.curb,'Receive the household at the shelter awning'),option('east',F.eastCurb,'Receive the household at the east curb')];
    case 'fleet':return source.act?.lease==='crew'?[option('crew',F.publicSheet,'Take the crew’s two vehicle slips')]:source.act?.inez==='excluded'?
      [option('network',F.payroll,'Release the shuttle to payroll. Collect Reva’s keys.')]:
      [option('shuttle',F.publicSheet,'Reserve the shuttle. Post the payroll delay.'),option('network',F.payroll,'Dispatch payroll now. Take Reva’s van.')];
    case 'household':return [option('mill',F.millSlip,'Collect the Mill Row household first'),option('company',F.companySlip,'Collect Baird and her neighbor first')];
    case 'knock':return [option(house,house==='mill'?F.millDoor:F.companyDoor,'Knock at '+houseName(q))];
    case 'board':return [option(house,house==='mill'?F.millCurb:F.companyCurb,'Board the '+houseName(q)+' household')];
    case 'clinicOffer':return [option('covered',F.keys,'Hand the keys to Tess'),option('accepted',F.payroll,'Take the clinic transfer slip')];
    case 'search':return [option('west',F.westRoad,'Memorial road'),option('market',F.marketRoad,'Canal Street market road')];
    default:return [option(b,F[base.site],base.title)];
  }
}
function requiredCar(q:StormState):string|undefined {
  if(q.beat==='lamps'||q.beat==='escape'||q.beat==='regroup'||q.beat==='shake')return RELIEF;
  if(q.beat==='board'||q.beat==='unload')return rideFor(q).id;
  if(q.beat==='medic'||q.beat==='market')return 'storm-clinic';
}
function allowed(s:GameState,q:StormState,o:Option) {
  if(s.protagonists.active!==stormOwner(q)||s.recoveryTimer>0)return false;
  const mode=STORM_BEATS[q.beat].method,car=carFor(s);
  if(mode==='clear')return !!car&&(!requiredCar(q)||car.id===requiredCar(q))&&s.wanted.phase==='clear';
  if(s.wanted.phase!=='clear'&&!['demand','seat','escape'].includes(q.beat))return false;
  if(q.beat==='knock'){
    const assigned=vehicle(s,rideFor(q).id),curb=currentHouse(q)==='mill'?F.millCurb:F.companyCurb;
    if(!assigned||gap(assigned,curb)>22)return false;
  }
  if(mode==='foot')return !car&&gap(s.player,o.at)<=2.7;
  if(!car||car.health<=0||requiredCar(q)&&requiredCar(q)!==car.id)return false;
  return gap(car,o.at)<(mode==='pass'?13:8.5)&&(mode==='pass'||Math.abs(car.speed)<.9);
}
function otherEntrance(s:GameState,q:StormState){
  if(q.beat!=='admit'||s.protagonists.active!=='mara'||s.player.vehicleId)return null;
  const guest=s.regional?.pass==='invited';
  return gap(s.player,guest?F.service:F.guest)<=2.7?(guest?'Your invitation is for the guest canopy on the west side.':'Your service pass opens goods-in on the east side.'):null;
}
export function stormPrompt(s:GameState):string|null {
  if(s.regional?.finale)return finalePrompt(s);
  const q=s.regional?.storm;if(!q||moving(q.beat))return null;
  const direction=otherEntrance(s,q);if(direction)return direction;
  const o=choose(carFor(s)??s.player,choices(s,q));return allowed(s,q,o)?o.label:null;
}
function setBeat(s:GameState,h:StormHooks,next:StormBeat) {
  const q=s.regional!.storm!,old=STORM_BEATS[q.beat].mission;
  q.beat=next;
  if(old!==STORM_BEATS[next].mission){s.stats.completedJobs++;h.banner(old);}
  h.save();
}
function recordCargo(s:GameState,label:string|null) {
  const r=s.regional!;r.cargo=label;r.ride=label?s.player.vehicleId:null;if(!r.ride)delete r.transport;
}
function provide(s:GameState,h:StormHooks,id:string,model:string,p:Vec2,heading=Math.PI/2) {
  const old=s.vehicles.find(v=>v.id===id);
  if(old&&old.health<=0&&s.player.vehicleId!==id&&s.regional?.ride!==id)s.vehicles=s.vehicles.filter(v=>v!==old);
  if(!s.vehicles.some(v=>v.id===id)&&gap(s.player,p)<150)h.spawn(id,model,p,heading);
}
function passengerPose(s:GameState,driver:'mara'|'kian',p:Vec2,heading:number) {
  const other=s.protagonists.poses[driver==='mara'?'kian':'mara'];
  Object.assign(other,{x:p.x,z:p.z,heading,vehicleId:null});
}
function boardPair(s:GameState,q:StormState,h:StormHooks,w:WorldDefinition,o:Option) {
  const car=vehicle(s,RELIEF);if(!car)return;
  const door=vehicleExitPositions(car).find(p=>clearFootSegment(p,p,w,.5)&&s.vehicles.every(v=>v===car||!pointVehicleContact(p,.55,v)));
  if(!door){h.notice('The passenger side is blocked. Move the van into open space.');return;}
  const driver=o.id==='kian'?'kian':'mara';
  s.protagonists.poses.mara.health=s.player.health;
  s.protagonists.active=driver;s.player.health=s.protagonists.poses[driver].health;
  q.driver=driver;s.protagonists.switchedAt=s.time;
  passengerPose(s,driver,car,car.heading);h.enter(car);h.door();
  if(s.wanted.phase==='clear')h.chase(2);
  q.pursuitTier=s.wanted.tier;recordCargo(s,'Both leads');setBeat(s,h,'escape');
}
/** Until the tail clears, a retry begins at the assembly van with the chosen driver. */
export function retainGetawayCheckpoint(s:GameState):boolean{
  const q=s.regional?.storm,cp=s.checkpoint;
  if(!q?.driver||!cp)return false;
  const saved=cp.regional?.storm,people=cp.protagonists;
  if(!saved||!people||saved.id!==q.id||saved.beat!=='escape'||(q.beat!=='escape'&&q.beat!=='shake'))return false;
  const driver=q.driver,other=driver==='mara'?'kian':'mara';
  saved.driver=driver;saved.pursuitTier=Math.max(saved.pursuitTier,s.wanted.tier);
  people.active=driver;people.poses[driver].vehicleId=RELIEF;people.poses[other].vehicleId=null;
  cp.health=people.poses[driver].health;
  return true;
}
export function swapStormDriver(s:GameState,h:StormHooks):boolean|undefined {
  const q=s.regional?.storm;
  if(!q||!q.driver||!sharesStormCab(q))return;
  const reason=stormSeatReason(s);if(reason){h.notice(reason);return false;}
  const car=carFor(s)!;
  const old=q.driver,next=old==='mara'?'kian':'mara';s.protagonists.poses[old].health=s.player.health;
  q.driver=next;q.pursuitTier=(q.beat==='escape'||q.beat==='shake')?s.wanted.tier:0;s.protagonists.active=next;s.protagonists.switchedAt=s.time;s.player.health=s.protagonists.poses[next].health;
  passengerPose(s,next,car,car.heading);h.door();h.notice((next==='kian'?'Kian':'Mara')+' has the wheel. Mara has the file.');h.save();return true;
}
export function stormUse(s:GameState,w:WorldDefinition,h:StormHooks):boolean {
  if(s.regional?.finale)return finaleUse(s,w,h);
  const q=s.regional?.storm;if(!q||moving(q.beat))return false;
  const direction=otherEntrance(s,q);if(direction){h.notice(direction);return true;}
  const opts=choices(s,q),o=choose(carFor(s)??s.player,opts);
  if(!allowed(s,q,o))return false;
  const next=(b:StormBeat)=>setBeat(s,h,b);
  switch(q.beat){
    case 'open':if(s.regional!.act!.lease==='crew')h.signal('av6_bay');next('lamps');break;
    case 'lamps':next('light');break;
    case 'light':h.door();next('admit');break;
    case 'admit':h.notice(o.id==='guest'?'The usher opens the guest canopy.':'The steward waves Mara through the linen entrance.');next('floor');break;
    case 'floor':
      if(o.id==='pike'){q.heard|=1;h.notice('PIKE · In 1989 the authority had to choose which part of the city to keep above water.');}
      else if(o.id==='crane'){q.heard|=2;h.signal('av6_crane');}
      else {q.heard=3;h.notice('Pike defends the 1989 directive. Crane credits his companies with rebuilding the waterfront.');}
      if(q.heard===3)next('cross');else h.save();break;
    case 'cross':h.signal('av6_cross');next('challenge');break;
    case 'challenge':q.exhibit=o.id==='carbon'?'carbon':'title';h.signal('av6_challenge');next('demand');break;
    case 'demand':h.signal('storm_warning');h.signal('av6_marr');q.pursuitTier=2;h.chase(2);next('seat');break;
    case 'seat':boardPair(s,q,h,w,o);break;
    case 'regroup':{
      recordCargo(s,null);const car=carFor(s)!;
      passengerPose(s,q.driver!,at(car.x+3,car.z),car.heading);
      if(q.driver==='kian')Object.assign(s.protagonists.poses.mara,F.sideExit,{vehicleId:null});
      else Object.assign(s.protagonists.poses.kian,F.publicSheet,{vehicleId:null});
      next('fleet');break;
    }
    case 'fleet':q.fleet=o.id as StormState['fleet'];next('household');break;
    case 'household':q.first=o.id==='mill'?'mill':'company';next('knock');break;
    case 'knock':h.door();next('board');break;
    case 'board':case 'unload':case 'medic':case 'market':{
      const b=q.beat,boarding=b==='board'||b==='medic',clinic=b==='medic'||b==='market';
      const landing=b==='board'?(currentHouse(q)==='mill'?F.millDoor:F.companyDoor):b==='unload'?at(-346,-263):b==='medic'?F.clinic:F.market;
      transferPassengers(s,w,h,'storm-'+b,landing,boarding,clinic?1:2,()=>{
        if(q.beat!==b)return;
        recordCargo(s,boarding?(clinic?'Market clinic worker':currentHouse(q)==='mill'?'Mill Row household':'Company Row household'):null);
        if(b==='unload'&&q.received.length===1)h.signal('av6_shelter_curb');
        if(b==='market')q.optionalClinic='delivered';
        next(b==='board'?'unload':b==='unload'?'check':b==='medic'?'market':'depart');
      });break;
    }
    case 'check':{
      const house=currentHouse(q);if(!q.received.includes(house))q.received.push(house);
      if(q.received.length===1){h.notice('East freight approach flooded. Take the signed high block. The first household is inside.');next('knock');}
      else {h.signal('av6_shelter_desk');next('clinicOffer');}break;
    }
    case 'clinicOffer':q.optionalClinic=o.id==='accepted'?'accepted':'covered';next(q.optionalClinic==='accepted'?'medic':'depart');break;
    case 'depart':next('search');break;
    case 'park':next('window');break;
    case 'window':case 'terminal':h.signal('storm_ferry');break;
  }
  return true;
}
const paradeWait=new WeakMap<GameState,number>();
export function stormStep(s:GameState,w:WorldDefinition,h:StormHooks,dt:number) {
  if(s.regional?.finale){finaleStep(s,w,h,dt);return;};
  const q=s.regional?.storm;if(!q)return;
  const b=q.beat;
  stageStormStreet(s,w,h,b,dt);
  if((s.regional?.ride&&!vehicle(s,s.regional.ride))||(b==='lamps'||b==='escape'||b==='lastTail')&&carFor(s)?.health===0) {
    if(s.recoveryTimer<=0){s.recoveryReason='regional_transport';s.recoveryTimer=1.5;h.notice('Vehicle disabled. Returning to the last safe stop.');}return;
  }
  if(b==='admit'&&!q.paradeCleared&&s.protagonists.active==='mara'){
    const pos=carFor(s)??s.player;
    if(gap(pos,{x:160,z:0})<40){const before=paradeWait.get(s)??0,elapsed=before+dt;paradeWait.set(s,elapsed);
      if(before===0||before<7&&elapsed>=7)h.signal('storm_parade');
      if(elapsed>=12){q.paradeCleared=true;paradeWait.delete(s);h.notice('The last parade vehicle has cleared the crossing.');h.save();}
    }
  }
  if(updatePassengerTransfer(s,dt))return;
  if(s.recoveryTimer>0)return;
  if(['lamps','open'].includes(b))provide(s,h,RELIEF,'union-window',F.bayVan);
  if(['admit','demand','seat'].includes(b))provide(s,h,RELIEF,'union-window',F.getaway);
  if(b==='admit'&&!s.player.vehicleId)provide(s,h,'storm-mara-loan','aster-estate',at(s.protagonists.poses.mara.x+5,s.protagonists.poses.mara.z+4));
  if(q.fleet&&['knock','board','household','fleet'].includes(b)){
    const f=rideFor(q);provide(s,h,f.id,f.model,f.park);
    if(q.fleet==='crew')provide(s,h,'storm-family','union-family',at(-352,-244));
  }
  if(b==='medic'||b==='clinicOffer')provide(s,h,'storm-clinic','union-window',at(-359,-244));
  if(b==='depart'||b==='search')provide(s,h,'storm-last-car','aster-estate',at(-338,-248));
  if(b==='seat'&&s.protagonists.active==='mara'&&s.player.vehicleId===RELIEF){boardPair(s,q,h,w,option('mara',s.player,'Drive'));return;}
  if(q.driver&&['escape','shake','regroup'].includes(b)){const car=vehicle(s,RELIEF);if(car)passengerPose(s,q.driver,car,car.heading);}
  if(!moving(b)||stormOwner(q)!==s.protagonists.active)return;
  const o=choose(carFor(s)??s.player,choices(s,q));if(!allowed(s,q,o))return;
  if(b==='escape'){q.exit=o.id as StormState['exit'];q.beat='shake';}
  if(b==='shake'){q.pursuitTier=0;setBeat(s,h,'regroup');}
  if(b==='search'){q.lastRoad=o.id==='market'?'market':'west';q.pursuitTier=2;h.chase(2);setBeat(s,h,'lastTail');}
  if(b==='lastTail'){q.pursuitTier=0;setBeat(s,h,'park');}
}
export function stormObjective(s:GameState):Objective|null {
  if(s.regional?.finale)return finaleObjective(s);
  const q=s.regional?.storm;if(!q)return null;
  const step=STORM_BEATS[q.beat],m=step.mission,owner=stormOwner(q),base={mission:m,label:STORM_TITLES[m],progress:0};
  if(owner!==s.protagonists.active)return {...base,title:'Switch to '+(owner==='kian'?'Kian':'Mara'),detail:step.detail,target:null};
  if(q.beat==='knock'){
    const ride=rideFor(q),assigned=vehicle(s,ride.id),curb=currentHouse(q)==='mill'?F.millCurb:F.companyCurb;
    if((!assigned||gap(assigned,curb)>22)&&s.player.vehicleId!==ride.id)return {...base,title:'Collect the '+(assigned?.name??'assigned vehicle'),detail:'The '+houseName(q)+' household is waiting for its agreed ride.',target:assigned??ride.park};
    if(s.player.vehicleId===ride.id&&assigned&&gap(assigned,curb)>22)return {...base,title:'Drive to '+houseName(q),detail:'Park at the marked curb. Walk up and knock.',target:curb};
  }
  const needed=requiredCar(q),car=needed?vehicle(s,needed):undefined;
  if(needed&&s.player.vehicleId!==needed&&STORM_BEATS[q.beat].method!=='foot'){
    const pickup=needed===RELIEF?(q.beat==='lamps'?F.bayVan:F.getaway):needed==='storm-clinic'?F.clinic:rideFor(q).park;
    return {...base,title:'Collect '+(car?.name??'the assigned vehicle'),detail:step.title+'. '+step.detail,target:car||pickup};
  }
  const opts=choices(s,q),o=choose(carFor(s)??s.player,opts);
  const detail=q.beat==='admit'?(s.regional!.pass==='invited'?'Guest canopy.':'Goods-in entrance.')+' '+step.detail:
    (q.beat==='knock'||q.beat==='board')?(currentHouse(q)==='mill'?'Second house on Mill Road.':'Company Row cottage beside the bus shelter.')+' '+step.detail:step.detail;
  const cabin=sharesStormCab(q)?(q.driver==='kian'?'Kian driving. Mara has the file beside him. ':'Mara driving. Kian is riding with her. '):'';
  return {...base,title:step.title,detail:cabin+detail,target:step.method==='clear'&&s.wanted.phase!=='clear'?null:o.at};
}
export function stormView(s:GameState):NightView|null {
  if(s.regional?.finale)return finaleView(s);
  const q=s.regional?.storm;if(!q)return null;
  const step=STORM_BEATS[q.beat],opts=choices(s,q);
  const props:NightPropView[]=stormOwner(q)===s.protagonists.active?opts.map(o=>({id:'vi-'+q.beat+'-'+o.id,...o.at,kind:o.prop??step.prop,label:o.label,status:opts.length>1?'choice':'target'})):[];
  const put=(id:string,p:Vec2,kind:NightPropKind,label:string,seated=false)=>props.push({id:'vi-'+id,...p,kind,label,seated,status:'idle'});
  if(step.mission==='M31'||step.mission==='M32'||q.beat==='demand'||q.beat==='seat'){
    if(q.beat!=='open'&&q.beat!=='lamps')put('light',F.lighting,'lamp','STORM ASSEMBLY');
    if(step.mission==='M32'){put('pike',at(188.6,-19.6),'contact','Harlan Pike');put('crane',at(216.4,-19.6),'contact','Victor Crane');put('cross',at(205.2,-20.5),'contact','Evelyn Cross');}
    if(['admit','floor','cross','challenge','demand','seat'].includes(q.beat)){
      const van=vehicle(s,RELIEF)??F.getaway;put('kian',at(van.x,van.z+2),'contact','Kian');
      if(s.regional?.act?.inez==='cooperating')put('dock-contact',at(225,-13),'contact','Dock steward');
      if(q.support.workers)put('crew-loader',at(van.x+4,van.z+1),'contact','Union relief crew');
    }
  }
  if(step.mission==='M34'||step.mission==='M35'){
    if(q.fleet==='shuttle'){put('public-clients',at(-359,-254),'contact','Payroll clients · waiting');put('delay-slip',at(-357.8,-253),'invoice','Public pickup delayed');}
    if(q.fleet==='network')put('payroll-slip',at(-359,-254),'invoice','Payroll shuttle dispatched');
    put('reva',at(-347,-269),'contact','Reva');put('tess',at(-352,-253),'contact','Tess');
    if(q.beat==='check'){
      put('arriving-a',at(-345.9,-263.2),'contact',currentHouse(q)==='mill'?'Mill Row household':'Ruth Baird');
      put('arriving-b',at(-345,-263.2),'contact','Neighbor');
    }
    for(const house of q.received){
      const x=house==='mill'?-351:-342;
      put(house+'a',at(x,-270.25),'contact',house==='mill'?'Mill Row household':'Ruth Baird',true);
      put(house+'b',at(x+2,-270.25),'contact','Neighbor',true);
    }
    if(q.support.supplies)put('supplies',at(-341,-269),'crate','Signed clinic supplies');
    if(q.support.medic)put('medic',at(-339.5,-264),'contact','Night-shift medic');
  }
  return {id:'storm-'+q.beat,phase:q.beat,title:STORM_TITLES[step.mission],progress:0,props,accent:0xb2b8d0};
}
