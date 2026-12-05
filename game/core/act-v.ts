import type { GameState, Objective, Vec2, VehicleState, WorldDefinition } from './types';
import { crossesVehicle, pointVehicleContact, vehicleExitPositions } from './vehicle-footprint';
import { clearFootSegment, findFootRoute } from './foot-navigation';
import { sidewalkDetour } from './sidewalk-detour';
import { createActor, walkTo } from './actors';
import { resolveVehicleModel } from '../vehicle-catalog';
import { A, ACT_STEPS, ACT_V_TITLES, ACT_OWNER, freshAct, type ActBeat, type ActCargo, type ActProgress, type MemorialBeat } from '../regions/act-v';
import { chapterNumber } from '../regions/chapter';
import { gap } from '../regions/atlas';
import type { NightPropView, NightView } from './night-work';

export interface ActHooks {
  save():void; notice(text:string):void; cue(id:string):void; door():void; banner(id:string):void;
  spawn(id:string,model:string,point:Vec2,heading:number):VehicleState|undefined;
}
type Choice = {at:Vec2;label:string};
const choices:Partial<Record<ActBeat,Choice[]>> = {
  clinicChoice:[{at:A.clinicLedger,label:'Close the day ledger'},{at:A.nightSlip,label:'Take the night supply slip'}],
  exitChoice:[{at:A.staff,label:'Ask for the staff exit'},{at:A.guard,label:'Walk out through the guarded entrance'}],
  termsChoice:[{at:A.offer,label:'Offer protection for public cooperation'},{at:A.refuse,label:'Leave Inez out of the deal'}],
  leaseChoice:[{at:A.finance,label:'Keep the key and finance the bay'},{at:A.crew,label:'Put the key in Roz’s hand'}],
  dennyOffer:[{at:A.phone,label:'Call Denny back and accept his lift'},{at:A.tickets,label:'Take the route sheets alone'}],
};
const linear:Partial<Record<ActBeat,ActBeat>> = {
  manifest:'clinicBoard', clinicBoard:'clinicUnload', clinicUnload:'clinicChoice', collectStock:'returnStock',
  returnStock:'appointment', appointment:'exhibits', exhibits:'exitChoice', staffExit:'copies', guardedExit:'copies',
  copies:'hallDoor', hallDoor:'terms', terms:'termsChoice', escort:'escortDrop', escortDrop:'books',
  leaveHall:'books', books:'leaseChoice', switchBoard:'millLodge', millLodge:'heronBoard', heronBoard:'upperLodge',
  upperLodge:'boothDoor', boothDoor:'record', record:'listen', listen:'walkOut',
};
const loads:Partial<Record<ActBeat,ActCargo>> = {clinicBoard:'Clinic passengers and cold boxes',collectStock:'Night supplies',escort:'Inez Calder',switchBoard:'Switchyard household',heronBoard:'Heron household'};
const curbs:Partial<Record<ActBeat,Vec2>> = {clinicBoard:A.iceBay,clinicUnload:A.clinicBay,returnStock:A.clinicBay,millLodge:A.millCurb,upperLodge:A.upperCurb};
const carFor=(s:GameState)=>s.vehicles.find(car=>car.id===s.player.vehicleId);
function available(s:GameState) {
  return s.highWater?.beat==='done' && !s.rare.active && !s.safehouse.inside && !s.city.active && !s.night.active
    && !s.sideJob.active && (!s.city.freeRoam||!!s.regional?.sandboxFerry) && !s.county.ride && !s.county.work && !s.crownAccess?.ticket
    && !s.businesses?.active && !s.racing?.active;
}
export function activeAct(s:GameState):ActBeat|undefined {
  if(!available(s)||s.regional?.beat!=='done'||!s.regional.pass||s.regional.memorial?.active)return;
  const b=s.regional.act?.beat??'manifest';
  return b==='preparation'?undefined:b;
}
function choicesAt(b:ActBeat) {return choices[b]??[{at:A[ACT_STEPS[b].site],label:ACT_STEPS[b].title}];}
function nearest(p:Vec2,options:Choice[]) {return options.reduce((a,b)=>gap(a.at,p)<=gap(b.at,p)?a:b);}
export function prepNotes(q:ActProgress):string[] {
  return [q.extra==='delivered'?'Night supplies signed in at Low Ward.':'Low Ward’s day clinic is open.',
    q.inez==='cooperating'?'Inez agreed to speak publicly.':'Inez was left out of the agreement.',
    q.lease==='crew'?'Roz holds the crew’s bay key.':'Kian holds the financed bay key.',
    'Switchyard household · Mill Row. Heron household · Company Row.',
    q.bairdPublic?'Baird volunteered to speak in public.':'Baird’s statement stays private.',
    ...(q.denny==='accepted'?['Denny helped on the Heron leg.']:q.denny==='declined'?['Kian turned down Denny’s lift.']:[]),
    'Mara keeps the four paper exhibits. Ada has copies and Baird’s testimony.',
    'Ada holds Mara’s sealed statement about the 1989 payment. She needs Mara’s say-so to air it.',
  ];
}
function validCar(car:VehicleState, passengers:number, freight:boolean) {
  const model=resolveVehicleModel(car);
  return model.seats>=passengers+1 && (!freight||model.kind==='van');
}
function loadCount(b:ActBeat) {return b==='escort'||b==='escortDrop'?1:2;}
function targetFor(s:GameState,b:ActBeat) {return curbs[b]??nearest(carFor(s)??s.player,choicesAt(b)).at;}
function canUse(s:GameState,b:ActBeat) {
  if(s.protagonists.active!==ACT_OWNER[ACT_STEPS[b].mission] || s.wanted.phase!=='clear')return false;
  const mode=ACT_STEPS[b].method,car=carFor(s);
  if(mode==='walk'||mode==='choice') return !car&&gap(s.player,nearest(s.player,choicesAt(b)).at)<2.75;
  if(!car||car.health<=0||Math.abs(car.speed)>0.85||gap(car,targetFor(s,b))>8.5)return false;
  if(mode==='unload'||mode==='deliver')return car.id===s.regional?.ride;
  if(b==='heronBoard'&&s.regional?.act?.denny==='accepted'&&!s.peds.some(p=>p.id==='act-denny-at-heron'))return false;
  return validCar(car,mode==='load'?0:loadCount(b),b!=='escort');
}

type Transfer={id:string;vehicle:string;pedIds:string[];finish:()=>void};
const transfers=new WeakMap<GameState,Transfer>();
export function quietActExchange(s:GameState):boolean {
  const b=activeAct(s);
  if(!b)return false;
  if(transfers.has(s)||b==='walkOut')return true;
  const method=ACT_STEPS[b].method;
  return (method==='board'||method==='unload'||b==='clinicChoice')&&gap(s.player,targetFor(s,b))<=18;
}
function clearTransfer(s:GameState) {
  const old=transfers.get(s);if(old)s.peds=s.peds.filter(p=>!old.pedIds.includes(p.id));
  transfers.delete(s);
}
function passengerRoute(a:Vec2,b:Vec2,w:WorldDefinition,parked:VehicleState[]) {
  const clear=(from:Vec2,to:Vec2)=>clearFootSegment(from,to,w,.45)&&parked.every(v=>!crossesVehicle(from,to,v,.45));
  if(!clear(a,a)||!clear(b,b))return [];
  if(clear(a,b))return [b];
  const corners=clearFootSegment(a,b,w,.45)?[b]:findFootRoute(a,b,w,.45).slice(1);
  const path:Vec2[]=[];
  let from=a;
  for(const corner of corners){
    const next=clear(from,corner)?[corner]:sidewalkDetour(from,corner,clear,Math.max(18,gap(from,corner)));
    if(!next)return [];
    path.push(...next);from=corner;
  }
  return path;
}
export function transferPassengers(s:GameState,w:WorldDefinition,h:ActHooks,id:string,curb:Vec2,boarding:boolean,count:number,finish:()=>void) {
  if(transfers.has(s))return;
  const car=carFor(s)!;
  const nearby=s.vehicles.filter(v=>gap(v,car)<40&&Math.abs(v.speed)<1);
  const doors=vehicleExitPositions(car,1.65,3).filter(d=>clearFootSegment(d,d,w,.45)
    && !s.vehicles.some(other=>other!==car&&pointVehicleContact(d,.55,other))).sort((a,b)=>gap(a,curb)-gap(b,curb));
  const walkers=[];
  for(let i=0;i<count;i++){
    const helper=boarding&&id==='heronBoard'&&i===1?s.peds.find(p=>p.id==='act-denny-at-heron'):undefined;
    const landing=helper?{x:helper.x,z:helper.z}:{x:curb.x+i*.9,z:curb.z};
    for(const vehicle of nearby){
      const hit=pointVehicleContact(landing,.75,vehicle);
      if(hit){landing.x+=hit.nx*hit.depth;landing.z+=hit.nz*hit.depth;}
    }
    let path:Vec2[]=[],from:Vec2=landing;
    for(const door of doors) {
      from=boarding?landing:door;
      path=passengerRoute(from,boarding?door:landing,w,nearby);
      if(path.length)break;
    }
    if(!path.length){h.notice('Give the passenger door more room at the curb.');return;}
    const actor=createActor('act-transfer-'+i,'incident-local',from,0);
    actor.path=path;actor.pathIndex=0;walkers.push(actor);
  }
  s.peds.push(...walkers);transfers.set(s,{id,vehicle:car.id,pedIds:walkers.map(p=>p.id),finish});h.door();
}
export function updatePassengerTransfer(s:GameState,dt:number) {
  const run=transfers.get(s);if(!run)return false;
  const car=carFor(s);
  if(!car||car.health<=0||car.id!==run.vehicle||Math.abs(car.speed)>1||s.wanted.phase!=='clear'){clearTransfer(s);return false;}
  let arrived=true;
  for(const id of run.pedIds){
    const actor=s.peds.find(p=>p.id===id);
    if(!actor||actor.health<=0){clearTransfer(s);return false;}
    const p=actor.path[actor.pathIndex];if(!p)continue;
    const d=gap(actor,p),t=Math.min(1,dt*2.35/Math.max(.001,d));arrived=false;
    actor.previous={x:actor.x,z:actor.z,heading:actor.heading};actor.heading=Math.atan2(p.x-actor.x,p.z-actor.z);
    actor.x+=(p.x-actor.x)*t;actor.z+=(p.z-actor.z)*t;actor.moving=true;
    if(d<.22)actor.pathIndex++;
  }
  if(arrived){clearTransfer(s);run.finish();}
  return true;
}
function setLoad(s:GameState,cargo:ActCargo|null) {
  const r=s.regional!;r.cargo=cargo;r.ride=cargo?s.player.vehicleId:null;if(!cargo)delete r.transport;
}
function advance(s:GameState,b:ActBeat,h:ActHooks,choiceIndex=0) {
  const r=s.regional!,q=r.act??=freshAct();
  if(q.beat!==b)return;
  let next:ActProgress['beat']|undefined=linear[b];
  switch(b) {
    case 'clinicBoard': h.cue('clinic');break;
    case 'clinicChoice':next=choiceIndex?'collectStock':'appointment';if(!choiceIndex)q.extra='off-shift';break;
    case 'returnStock':q.extra='delivered';break;
    case 'appointment':h.cue('cross');break;
    case 'exhibits':q.originals=true;h.notice('Escrow originals and property exhibits placed in Mara’s satchel.');break;
    case 'exitChoice':q.titleExit=choiceIndex?'guard':'staff';next=choiceIndex?'guardedExit':'staffExit';break;
    case 'guardedExit': case 'staffExit':
      s.peds=s.peds.filter(p=>!p.id.startsWith('act-claimant-'));break;
    case 'copies':q.copies=true;h.cue('price');break;
    case 'terms':h.cue('chairs');break;
    case 'termsChoice':q.inez=choiceIndex?'excluded':'cooperating';next=choiceIndex?'leaveHall':'escort';h.cue(choiceIndex?'exclude':'cooperate');break;
    case 'books':h.notice((s.retaliation?.share==='lease'?'M11 lease credit. ':'M11 wages paid. ')+(r.sale==='van'?'Buyer’s receipt attached.':'Roz signed the shutter ledger.'));h.cue('books');break;
    case 'leaseChoice':q.lease=choiceIndex?'crew':'financed';next=choiceIndex?'openCrew':'openFinanced';break;
    case 'openCrew':case 'openFinanced':
      h.notice(b==='openCrew'?'Roz opens up. Your name is on today’s shift line.':q.inez==='excluded'?'Roz is paid. The dispatcher’s board only carries public freight.':'Roz is paid. Inez’s dispatcher takes the public loading board.');
      next=r.denny==='spared'?'dennyOffer':'switchBoard';if(r.denny==='spared')h.cue('denny');else q.denny='absent';break;
    case 'dennyOffer':q.denny=choiceIndex?'declined':'accepted';next='switchBoard';break;
    case 'millLodge':q.millLodged=true;break;
    case 'heronBoard':if(q.bairdPublic)h.notice('Baird signed her own name for the hearing. Her new address stays off the public sheet.');break;
    case 'upperLodge':q.upperLodged=true;break;
    case 'record':q.masterSealed=true;h.cue('statement');break;
    case 'listen':h.cue('playback');break;
    case 'walkOut':next='preparation';break;
  }
  if(!next)throw new Error('Missing Act V transition '+b);
  if(loads[b])setLoad(s,loads[b]!);
  if(['unload','deliver'].includes(ACT_STEPS[b].method))setLoad(s,null);
  if(next==='books' && q.bairdPublic===null)q.bairdPublic=r.memorial?.beat==='complete';
  q.beat=next;
  if(next==='preparation'||ACT_STEPS[next].mission!==ACT_STEPS[b].mission){
    s.stats.completedJobs++;
    if(b!=='walkOut')h.banner(ACT_STEPS[b].mission);
  }
  h.save();
  if(next==='preparation')h.cue('preparation');
}

type MemorialStep={at:Vec2;title:string;detail:string;mode:'walk'|'drive'|'board'|'unload'};
function memorialStep(s:GameState):MemorialStep|undefined {
  const m=s.regional?.memorial;if(!m?.active||m.beat==='complete')return;
  const protectedDoor=s.regional?.act?.upperLodged?A.upperDoor:A.baird;
  const steps:Record<Exclude<MemorialBeat,'complete'>,MemorialStep>={
    paint:{at:A.paint,title:'Collect the memorial paint',detail:'Collect the tins at Quinn Scrapworks in a van.',mode:'drive'},
    wall:{at:A.memorial,title:'Deliver the paint to the wall',detail:'Take the same van to the Low Ward memorial.',mode:'unload'},
    survivors:{at:protectedDoor,title:'Give Baird a lift to the survivors',detail:'Bring a passenger vehicle to her current address.',mode:'board'},
    meeting:{at:A.memorial,title:'Bring Baird to meet the survivors',detail:'Stop by the wall and leave room at the door.',mode:'unload'},
    gathering:{at:A.memorial,title:'Set the names in the memorial rail',detail:'Meet the families at the wall on foot.',mode:'walk'},
  };return steps[m.beat];
}
function sideOffer(s:GameState){
  if(s.regional?.storm||s.regional?.stormPrep?.active)return;
  const r=s.regional;if(!r||chapterNumber(r)<20||!available(s)||s.player.vehicleId||s.protagonists.active!=='mara'||r.cargo||gap(s.player,A.memorial)>3||s.wanted.phase!=='clear')return;
  if(!r.memorial)return 'Take the memorial paint order';
  if(r.memorial.beat==='gathering'&&!r.memorial.active)return 'Join the remembrance gathering';
  if(r.memorial.beat==='survivors'&&!r.memorial.active&&chapterNumber(r)>=24)return 'Arrange Baird’s visit with the survivors';
}
function finishMemorial(s:GameState,h:ActHooks) {
  const m=s.regional!.memorial!;
  switch(m.beat){
    case 'paint':setLoad(s,'Memorial paint');m.beat='wall';break;
    case 'wall':setLoad(s,null);m.beat='survivors';m.active=false;h.notice('A Name in Paint · Materials delivered.');break;
    case 'survivors':setLoad(s,'Baird and memorial host');m.beat='meeting';break;
    case 'meeting':setLoad(s,null);m.beat='gathering';m.active=false;h.notice('The Other Side of the Desk · Baird has met the families.');break;
    case 'gathering':m.beat='complete';m.active=false;h.notice('The Names We Keep · The families have set the names in the rail.');break;
  }h.save();
}
function sideUse(s:GameState) {
  if(!available(s)||s.protagonists.active!=='mara'||s.wanted.phase!=='clear')return;
  const step=memorialStep(s);if(!step)return;
  const car=carFor(s);
  if(step.mode==='walk')return !car&&gap(s.player,step.at)<2.8?step:undefined;
  if(!car||car.health<=0||Math.abs(car.speed)>1||gap(car,step.at)>9)return;
  if(step.mode==='unload'&&s.regional?.ride!==car.id||step.mode==='board'&&!validCar(car,1,false)||step.mode==='drive'&&!validCar(car,0,true))return;
  return step;
}
export function actPrompt(s:GameState):string|null {
  const side=sideUse(s);if(side)return side.title;
  const offer=sideOffer(s);if(offer)return offer;
  const b=activeAct(s);
  if(b==='record'&&!s.player.vehicleId&&s.protagonists.active==='mara'&&gap(s.player,A.archive)<2.2)return 'Read the four case exhibits';
  if(!b||!canUse(s,b))return null;
  return transfers.has(s)?'Wait for the passenger door':nearest(s.player,choicesAt(b)).label;
}
export function useAct(s:GameState,w:WorldDefinition,h:ActHooks):boolean {
  if(transfers.has(s))return true;
  const offer=sideOffer(s);
  if(offer){const m=s.regional!.memorial??={beat:'paint',active:false};m.active=true;h.save();return true;}
  const side=sideUse(s);
  if(side){
    if((side.mode==='board'||side.mode==='unload')&&s.regional?.memorial?.beat!=='wall')
      transferPassengers(s,w,h,'memorial',side.at,side.mode==='board',1,()=>finishMemorial(s,h));
    else finishMemorial(s,h);
    return true;
  }
  const b=activeAct(s);if(!b)return false;
  if(b==='record'&&actPrompt(s)==='Read the four case exhibits'){h.notice('Red Book payments. June’s dispatch carbon. Baird’s signed order. Crown’s escrow exhibits.');return true;}
  if(!canUse(s,b))return false;
  const st=ACT_STEPS[b];
  if(st.method==='board'||st.method==='unload')transferPassengers(s,w,h,b,A[st.site],st.method==='board',loadCount(b),()=>advance(s,b,h));
  else {const options=choicesAt(b);advance(s,b,h,options.indexOf(nearest(s.player,options)));}
  return true;
}
function provide(s:GameState,h:ActHooks,id:string,p:Vec2,model='union-window') {
  if(gap(s.player,p)>150)return;
  const existing=s.vehicles.find(v=>v.id===id);
  if(existing?.health===0&&s.player.vehicleId!==id&&s.regional?.ride!==id)s.vehicles=s.vehicles.filter(v=>v!==existing);
  if(!s.vehicles.some(v=>v.id===id))h.spawn(id,model,p,Math.PI/2);
}
// Denny ferries the second passenger to the agreed meeting point. Kian may use that wagon for the onward trip.
function stepDennyArrival(s:GameState,w:WorldDefinition,h:ActHooks,dt:number){
  const end={x:786,z:-337};
  if(gap(s.player,end)>140)return;
  const id='act-denny-lift';
  let wagon=s.vehicles.find(v=>v.id===id);
  if(s.peds.some(p=>p.id==='act-denny-at-heron')){
    if(!wagon||wagon.health<=0)provide(s,h,'act-heron-van',{x:792,z:-330});
    return;
  }
  if(wagon && wagon.health<=0 && s.player.vehicleId!==id && s.regional?.ride!==id){
    s.vehicles=s.vehicles.filter(v=>v!==wagon);
    wagon=undefined;
  }
  if(!wagon){wagon=h.spawn(id,'union-family',{x:805,z:-330},-1.95);if(!wagon)return;}
  if(wagon.health<=0)return;
  const d=gap(wagon,end);
  const blocker=s.vehicles.find(v=>v!==wagon&&v.health>0&&gap(v,wagon!)<4.8&&gap(v,end)<d);
  if(wagon.driver==='player'){
    if(d>8.5||Math.abs(wagon.speed)>.85)return;
  }else if(d>.12&&!blocker){
    const dx=end.x-wagon.x,dz=end.z-wagon.z,t=Math.min(1,dt*3.0/d);
    wagon.driver='traffic';wagon.previous={x:wagon.x,z:wagon.z,heading:wagon.heading};
    wagon.heading=Math.atan2(dx,-dz);wagon.x+=dx*t;wagon.z+=dz*t;
    wagon.vx=wagon.vz=wagon.speed=0;
    return;
  }
  if(blocker&&Math.hypot(blocker.vx,blocker.vz)>.4)return;
  // A parked car can occupy the meeting point. Let the neighbor board from the
  // wagon's actual door on this side of the obstruction.
  if(wagon.driver!=='player')wagon.driver=null;
  const door=vehicleExitPositions(wagon).filter(p=>clearFootSegment(p,p,w,.45)
    &&s.vehicles.every(other=>other===wagon||!pointVehicleContact(p,.55,other))).sort((a,b)=>gap(a,A.heron)-gap(b,A.heron))[0];
  if(door)s.peds.push(createActor('act-denny-at-heron','incident-local',door,wagon.heading));
}
export function stepAct(s:GameState,w:WorldDefinition,h:ActHooks,dt:number) {
  if(!available(s)){clearTransfer(s);return;}
  const r=s.regional;if(!r)return;
  const b=activeAct(s),side=memorialStep(s);
  if(!b&&!side){clearTransfer(s);return;}
  if(b&&!r.act)r.act=freshAct();
  if(r.ride){const ride=s.vehicles.find(v=>v.id===r.ride);if(!ride||ride.health<=0){
    clearTransfer(s);if(s.recoveryTimer<=0){s.recoveryReason='regional_transport';s.recoveryTimer=1.5;h.notice('Transport disabled. Returning to the last safe curb.');}return;
  }}
  if(updatePassengerTransfer(s,dt))return;
  if(b==='walkOut' && canUse(s,b)){advance(s,b,h);return;}
  if((b==='exitChoice'||b==='guardedExit'||b==='staffExit')&&gap(s.player,A.title)<70){
    for(const [id,x,z] of [['crown',52,-651],['blue',45,-641]] as const){
      let claimant=s.peds.find(p=>p.id==='act-claimant-'+id);
      if(!claimant){claimant=createActor('act-claimant-'+id,'incident-local',{x,z},Math.PI);s.peds.push(claimant);}
      if(b==='guardedExit' && claimant.health>0){
        walkTo(claimant,s.player,1.45,dt,s,w,0.6);
        if(gap(claimant,s.player)<1.18&&s.player.vehicleId===null){
          // The file stays with Mara. Being turned back reopens both exits.
          r.act!.beat='exitChoice';r.act!.titleExit=null;
          h.notice('The claimant blocks the canopy. Carry the file around him or ask the clerk for the staff exit.');
          s.peds=s.peds.filter(p=>!p.id.startsWith('act-claimant-'));h.save();break;
        }
      }
    }
  }
  if(b==='manifest'||b==='clinicBoard')provide(s,h,'act-clinic-van',{x:1812,z:371});
  if(b==='collectStock')provide(s,h,'act-supply-van',{x:A.supply.x+10,z:A.supply.z+6});
  if(b==='escort')provide(s,h,'act-union-car',{x:A.hallCurb.x+10,z:A.hallCurb.z},'crown-regent');
  if(b==='switchBoard')provide(s,h,'act-shift-van',{x:A.switchCurb.x+11,z:A.switchCurb.z});
  if(b==='heronBoard'){
    if(r.act?.denny==='accepted')stepDennyArrival(s,w,h,dt);
    else provide(s,h,'act-heron-van',{x:792,z:-330});
  }
  if(side?.mode==='drive'||side?.mode==='board')provide(s,h,'act-memorial-'+r.memorial!.beat,{x:side.at.x+9,z:side.at.z+4});
}
export function actObjective(s:GameState):Objective|null {
  if(!available(s)||s.trackHome||s.city.trackedContractId)return null;
  const side=memorialStep(s);
  if(side)return {title:side.title,detail:side.detail,target:side.at,label:'NAMES ON THE WALL',progress:0};
  const b=activeAct(s),q=s.regional?.act;
  if(!b&&s.regional?.sandboxFerry)return {title:'Pick up an unfinished shift',detail:'Visit a local contact or open Missions & Objectives for deferred work. Your South Ferry ending is saved separately.',target:null,label:'PRE-FINALE FREE ROAM',progress:0};
  if(!b)return q?.beat==='preparation'?{title:'Prepare for Founders’ Night',detail:'The gala pass is ready. Check the journal for the witness arrangements and Mara’s options at South Ferry.',target:null,label:'OCTOBER 30 · PREPARATION',progress:1}:null;
  const st=ACT_STEPS[b],owner=ACT_OWNER[st.mission],label=ACT_V_TITLES[st.mission],base={mission:st.mission,label,progress:0};
  if(s.protagonists.active!==owner)return {...base,title:'Switch to '+(owner==='kian'?'Kian':'Mara'),detail:st.title+'. Use character switch at a safe stop.',target:null};
  const r=s.regional!;
  if(r.cargo&&r.ride!==s.player.vehicleId){const vehicle=s.vehicles.find(v=>v.id===r.ride);if(vehicle)return {...base,title:'Return to the loaded vehicle',detail:r.cargo+' · parked where you left them.',target:vehicle};}
  const assisted=b==='heronBoard'&&r.act?.denny==='accepted'&&!s.peds.some(p=>p.id==='act-denny-at-heron')&&gap(s.player,A.heron)<80;
  if(assisted)return {...base,title:'Meet Denny’s wagon at Heron',detail:'Denny is bringing Baird’s neighbor down from the cottages. Leave his approach clear.',target:A.heron};
  const stTitle=transfers.has(s)?'Hold at the curb':st.title;
  return {...base,title:stTitle,detail:st.detail,target:targetFor(s,b)};
}
export function actView(s:GameState):NightView|null {
  const b=activeAct(s),side=available(s)?memorialStep(s):undefined;
  if(side)return {id:'memorial-'+s.regional!.memorial!.beat,phase:'service',title:'Names on the Wall',accent:0xc6c0af,progress:0,props:[{id:'memorial-action',...side.at,kind:side.mode==='board'?'contact':'invoice',label:side.title,status:'target'}]};
  if(!b||s.protagonists.active!==ACT_OWNER[ACT_STEPS[b].mission])return null;
  const st=ACT_STEPS[b],opts=choicesAt(b);
  // The hall and booth already contain the objects the player uses. The HUD
  // marks the accessible standing position beside the real seat, desk or deck.
  const furnished=b==='clinicUnload'||st.mission==='M30'||st.mission==='M28'&&b!=='escort'&&b!=='escortDrop';
  const props:NightPropView[]=furnished?[]:opts.map((c,i)=>({id:'act-'+b+i,...c.at,
    kind:st.prop,label:c.label,status:opts.length>1?'choice':'target'}));
  const add=(id:string,p:Vec2,kind:NightPropView['kind'],label:string)=>props.push({id,...p,kind,label,status:'idle'});
  if(st.mission==='M28'&&['hallDoor','terms','termsChoice','leaveHall'].includes(b))
    add('act-inez',{x:A.table.x-4.5,z:A.table.z-4},'contact','Inez Calder');
  if(st.mission==='M30'&&b!=='walkOut')add('act-ada',{x:A.desk.x-2,z:A.desk.z-1.8},'contact','Ada Kline');
  if(b==='manifest'||b==='clinicBoard'){
    add('act-ice-cart',{x:A.ice.x+2.8,z:A.ice.z},'crate','COLD PACKS');
    if(!transfers.has(s))add('act-clinic-family',{x:A.ice.x+1.7,z:A.ice.z+1.6},'contact','Patient’s mother');
  }
  if(b==='millLodge'||b==='upperLodge'){
    const porch=b==='millLodge'?A.millDoor:A.upperDoor;
    add('act-lodging-host',{x:porch.x-2,z:porch.z},'contact','Host');
  }
  if(b==='exhibits'||b==='exitChoice'||b==='staffExit')add('act-title-clerk',{x:A.clerk.x-1.6,z:A.clerk.z-2},'contact','Title clerk');
  return {id:'act-'+b,phase:b,title:ACT_V_TITLES[st.mission],progress:0,props,accent:0xb9a7aa};
}
export function resetActTransient(s:GameState){clearTransfer(s);}
