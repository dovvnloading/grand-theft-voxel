import type { GameState, Objective, Vec2, VehicleState, WorldDefinition } from './types';
import type { NightView, NightPropView } from './night-work';
import type { NightPropKind } from '../night-work';
import type { StormHooks } from './act-vi';
import { transferPassengers, updatePassengerTransfer } from './act-v';
import { clearRouteSegment, findStreetRoute } from '../navigation';
import { gap, at } from '../regions/atlas';
import type { FerryDestination } from '../regions/act-vi';
import { END_BEATS, END_SITES as L, bookingPaper, canConfirmDestination, endMission, endTitle, epilogueBeat, isDecember, newFinale, nextLoad, type EndBeat, type FinaleState } from '../regions/finale';
import { rememberProtagonist } from '../protagonists';

type Stop={id:string; point:Vec2; title:string; kind:NightPropKind};
const stop=(id:string,point:Vec2,title:string,kind:NightPropKind):Stop=>({id,point,title,kind});
const activeCar=(s:GameState)=>s.vehicles.find(v=>v.id===s.player.vehicleId);
const lookup=(s:GameState,id:string)=>s.vehicles.find(v=>v.id===id);
const fleet={
 runner:{id:'end-runner',model:'aster-estate',at:L.ferryCar},staff:{id:'end-station',model:'union-window',at:L.studioBay},
 booking:{id:'end-booking',model:'union-courier',at:L.truck},family:{id:'end-family',model:'union-window',at:L.clinicBay},
 escort:{id:'end-escort',model:'alder-executive',at:L.convoy}
};
function assigned(b:EndBeat){
  if(b==='bConvoy')return fleet.runner;
  if(b==='aLoad'||b==='aDrop')return fleet.staff;
  if(b==='bStage')return fleet.booking;
  if(['cBoard','cFerry','cReturn','cHome'].includes(b))return fleet.family;
}
function stops(s:GameState,f:FinaleState):Stop[]{
  const b=f.beat,d=END_BEATS[b];
  if(b==='aOrder')return [stop('staff',L.staff,'Move the engineers first','contact'),stop('equipment',L.equipment,'Move the transmitter first','broadcastcase')];
  if(b==='bOrder')return [s.regional!.act!.lease==='crew'?stop('refer',L.refer,'Take the order to Roz','invoice'):stop('sign',L.sign,'Sign the exclusive order','invoice'),stop('decline',L.refuse,'Return the order unsigned','keytray')];
  if(b==='bCrew')return [stop('terms',L.refer,'Ask the buyer to strike exclusivity','phone'),stop('decline',L.refuse,'Decline to sponsor the booking','invoice')];
  return [stop(b,L[d.place],d.title,d.prop)];
}
function nearest(s:GameState,opts:Stop[]){const p=activeCar(s)??s.player;return opts.reduce((l,r)=>gap(l.point,p)<=gap(r.point,p)?l:r);}
function empty(s:GameState){const r=s.regional!;r.cargo=null;r.ride=null;delete r.transport;}
function cargo(s:GameState,name:string){const r=s.regional!;r.cargo=name;r.ride=s.player.vehicleId;}
function stageOther(s:GameState,owner:'mara'|'kian',p:Vec2){
  if(s.protagonists.active===owner)return;
  const pose=s.protagonists.poses[owner],old=pose.vehicleId&&lookup(s,pose.vehicleId);if(old&&old.driver===owner)old.driver=null;
  Object.assign(pose,p,{vehicleId:null,heading:0});
}
export function beginFinale(s:GameState,route:FerryDestination){
  if(!canConfirmDestination(s))return false;
  s.regional!.finale=newFinale(route);
  stageOther(s,'kian',route==='books'?L.staff:route==='city'?L.sign:L.shelter);
  s.trackHome=false;s.city.trackedContractId=null;
  return true;
}
function ready(s:GameState,f:FinaleState,p:Stop){
  const d=END_BEATS[f.beat],car=activeCar(s),need=assigned(f.beat);
  if(d.owner!==s.protagonists.active||s.recoveryTimer>0||s.wanted.phase!=='clear')return false;
  if(d.method==='walk')return !car&&gap(s.player,p.point)<=2.8;
  if(!car||car.health<=0||need&&car.id!==need.id||Math.abs(car.speed)>.95||gap(car,p.point)>8)return false;
  if(f.beat==='bConvoy'){const escort=lookup(s,fleet.escort.id);return !!escort&&escort.health>0&&gap(escort,L.charterBay)<36;}
  return true;
}
export function finaleObjective(s:GameState):Objective|null{
  const f=s.regional?.finale;if(!f)return null;
  const d=END_BEATS[f.beat],base={mission:endMission(f),label:endTitle(f),progress:0};
  if(f.credits)return {...base,title:'View the closing credits',detail:'Your ending is complete. Revisit South Ferry or continue in a separate pre-finale free roam.',target:null};
  if(s.protagonists.active!==d.owner)return {...base,title:'Switch to '+(d.owner==='kian'?'Kian':'Mara'),detail:d.detail,target:null};
  if(s.wanted.phase!=='clear')return {...base,title:'Lose the search',detail:d.method==='load'||d.method==='drop'?'Keep driving until the patrol loses you. The passengers will wait at the curb.':f.beat==='bConvoy'?'Get clear of the patrol, then regroup with Cross’s car.':'Break contact with the patrol, then return for the handoff.',target:null};
  if(s.player.vehicleId&&(f.beat==='aFile'||f.beat==='aCounsel')){
    const atStudio=f.beat==='aFile',curb=atStudio?L.studioParking:L.counselBay;
    const parked=gap(activeCar(s)??s.player,curb)<9;
    return {...base,title:parked?(atStudio?'Take the file inside':'Meet counsel on foot'):(atStudio?'Drive to Vesper Community Radio':'Drive the originals to counsel'),
      detail:parked?'Leave the car and take the file to the marked door.':atStudio?'Ada is at Municipal Core. Use the street parking outside the station.':'Independent counsel is waiting outside the Crown Hill hearing rooms.',target:curb};
  }
  const c=assigned(f.beat),v=c&&lookup(s,c.id);
  if(c&&s.player.vehicleId!==c.id)return {...base,title:'Collect '+(v?.name??(c===fleet.runner?'the convoy lead car':c===fleet.booking?'the freight truck':'the assigned van')),detail:d.detail,target:v??c.at};
  if(f.beat==='bConvoy'){
    const follow=lookup(s,fleet.escort.id),lead=activeCar(s);
    if(follow&&lead){
      const separation=Math.round(gap(follow,lead));
      if(separation>65)return {...base,title:'Regroup with Cross’s car',detail:'Cross is '+separation+' m away. Pull over and let her catch up.',target:follow};
      return {...base,title:d.title,detail:'Cross’s car · '+separation+' m away. '+d.detail,target:L.charterBay};
    }
  }
  const o=nearest(s,stops(s,f));
  let detail=d.detail;
  if(f.beat==='aLoad'||f.beat==='aDrop')detail=(nextLoad(f)==='staff'?'Studio engineers. ':'Portable transmitter. ')+detail;
  if(f.beat==='bInvoice')detail=bookingPaper(f);
  if(f.beat==='aNotice')detail=s.regional!.act!.lease==='crew'?'December shift list. Roz and the crew are taking names at the bay.':'The dispatcher has posted December hiring hours and the payroll window.';
  return {...base,title:d.title,detail,target:o.point};
}
export function finalePrompt(s:GameState):string|null{
  const f=s.regional?.finale;if(!f)return null;if(f.credits)return 'View closing credits';
  const o=nearest(s,stops(s,f));return ready(s,f,o)?o.title:null;
}
function advance(s:GameState,h:StormHooks,b:EndBeat){s.regional!.finale!.beat=b;h.save();}
function december(s:GameState,h:StormHooks){
  const f=s.regional!.finale!,route=f.route,spawn=route==='books'?at(-211,-250):route==='city'?at(217,-12):at(-397,304.5);
  const car=activeCar(s);if(car)car.driver=null;
  Object.assign(s.player,spawn,{vehicleId:null,heading:Math.PI/2,moving:false,sprinting:false});
  s.protagonists.active='mara';rememberProtagonist(s);s.stats.completedJobs++;
  f.beat=epilogueBeat[route];h.signal('ending_december');h.save();
}
export function finaleUse(s:GameState,w:WorldDefinition,h:StormHooks):boolean{
  const r=s.regional,f=r?.finale;if(!r||!f)return false;
  if(f.credits){h.signal('ending_credits');return true;}
  const o=nearest(s,stops(s,f));if(!ready(s,f,o))return false;
  const b=f.beat,next=(v:EndBeat)=>advance(s,h,v);
  switch(b){
    case 'aFile': f.papers='studio';next('aOrder');break;
    case 'aOrder': f.first=o.id==='staff'?'staff':'equipment';next('aLoad');break;
    case 'aLoad':case 'aDrop': {
      const load=nextLoad(f),boarding=b==='aLoad';
      const complete=()=>{
        if(f.beat!==b)return;
        if(boarding){cargo(s,load==='staff'?'Studio engineers':'Portable transmitter');next('aDrop');}
        else {empty(s);f.delivered.push(load);next(f.delivered.length===2?'aRelease':'aLoad');}
      };
      if(load==='staff')transferPassengers(s,w,h,'finale-'+b,boarding?L.staff:L.relayDoor,boarding,2,complete);
      else {h.door();complete();}break;
    }
    case 'aRelease':f.authorized=true;f.papers='mara';h.signal('end_release');next('aCounsel');break;
    case 'aCounsel':f.papers='counsel';december(s,h);break;
    case 'aWall':h.signal('end_calls');h.notice(r.storm!.support.memorial?'The repainted names include the families from the remembrance gathering.':'The flood line still crosses the names on the concrete wall.');next('aNotice');break;
    case 'aNotice':h.notice(r.act!.lease==='crew'?'Roz’s hiring sheet · relief shifts open to the crew.':'December payroll · report to the dispatcher for the next shift.');next('aLawyer');break;
    case 'bConvoy':{const escort=lookup(s,fleet.escort.id);if(escort){escort.driver=null;escort.vx=escort.vz=escort.speed=0;}next('bTable');break;}
    case 'bTable':next('bOrder');break;
    case 'bOrder':if(o.id==='refer')next('bCrew');else {f.booking=o.id==='sign'?'exclusive':'declined';next(o.id==='sign'?'bStage':'bClose');}break;
    case 'bCrew':{
      const signed=o.id==='terms'&&r.tenants==='quiet';f.booking=signed?'crew':'declined';
      h.notice(signed?'Your short-shift contact struck exclusivity. Roz countersigned.':o.id==='terms'?'The buyer refused the amendment. Roz handed the order back.':'Roz left the order unsigned.');
      next(signed?'bStage':'bClose');break;
    }
    case 'bStage':case 'bClose':next('bSign');break;
    case 'bSign':f.papers='cross';h.signal('end_terms');next('bRefusal');break;
    case 'bRefusal':h.signal('end_reva');next('bLeave');break;
    case 'bLeave':december(s,h);break;
    case 'bWindow':h.notice('HIGHWATER · Restructured financing approved. Pike has lost the chair.');next('bInvoice');break;
    case 'bInvoice':h.notice(bookingPaper(f));next('bAide');break;
    case 'cList':next('cBoard');break;
    case 'cBoard':case 'cFerry':case 'cReturn':case 'cHome':{
      const board=b==='cBoard'||b==='cReturn';
      const door=b==='cFerry'?L.waiting:b==='cReturn'?L.hall:L.shelter;
      transferPassengers(s,w,h,'departures-'+b,door,board,2,()=>{
        if(f.beat!==b)return;
        if(board)cargo(s,b==='cBoard'?'Ferry departures':'Breakwater neighbors');else empty(s);
        if(b==='cFerry')f.outboundSafe=true;if(b==='cHome')f.stayersSafe=true;
        next(b==='cBoard'?'cFerry':b==='cFerry'?'cReturn':b==='cReturn'?'cHome':'cRail');
      });break;
    }
    case 'cRail':if(r.denny==='spared'&&r.act?.denny==='accepted')h.signal('end_denny');
      f.papers='gone';h.signal('ending_papers');next('cClerk');break;
    case 'cClerk':h.signal('end_clerk');next('cGangway');break;
    case 'cGangway':december(s,h);break;
    case 'cRoom':next('cRadio');break;
    case 'cRadio':h.signal('end_news');next('cSet');break;
    case 'cSet':h.signal(r.act?.lease==='crew'?'end_crew':'end_dispatch');next('cPier');break;
    case 'aLawyer':case 'bAide':case 'cPier':
      if(b==='bAide')h.signal('end_office');if(b==='cPier')h.signal('ending_pager');
      h.signal('ending_finish');break;
  }
  return true;
}

type ConvoyTrail={escort:VehicleState;points:Vec2[];refresh:number};
const convoyTrails=new WeakMap<GameState,ConvoyTrail>();
function follow(s:GameState,w:WorldDefinition,h:StormHooks,dt:number){
  const lead=lookup(s,fleet.runner.id),escort=lookup(s,fleet.escort.id);
  if(!lead||s.player.vehicleId!==lead.id||!escort)return;
  let trail=convoyTrails.get(s);
  if(!trail||trail.escort!==escort){
    trail={escort,points:[at(lead.x,lead.z)],refresh:0};convoyTrails.set(s,trail);
  }
  const points=trail.points,d=gap(lead,escort);
  if(gap(points[points.length-1],lead)>=3.5){
    points.push(at(lead.x,lead.z));if(points.length>190)points.shift();
  }
  if(d<11&&Math.abs(lead.speed)<2){
    escort.driver=null;escort.vx=escort.vz=escort.speed=0;trail.refresh=0;return;
  }
  trail.refresh-=dt;
  if(trail.refresh>0&&escort.driver==='traffic')return;
  trail.refresh=.75;
  // Follow the road the lead actually drove. A new atlas route to a moving target
  // on the other side of a district line can send the escort back to a ramp entrance.
  let passed=0;
  for(let i=1;i<points.length-2;i++){
    if(gap(escort,points[i])<10&&clearRouteSegment(escort,points[i],w,1.4))passed=i;
  }
  if(passed)points.splice(0,passed);
  const behind=at(lead.x-Math.sin(lead.heading)*9,lead.z+Math.cos(lead.heading)*9);
  const route=points.length>2?points.slice(0,-2):[behind];
  const next=route[0];
  if(gap(escort,next)>6&&!clearRouteSegment(escort,next,w,1.4)){
    const approach=findStreetRoute(escort,next,w).slice(1);
    if(approach.length)route.unshift(...approach.slice(0,-1));
  }
  escort.route=route;escort.routeIndex=0;escort.driver='traffic';
  const f=s.regional!.finale!;
  const atEntry=gap(lead,at(400,-770))<55||gap(lead,at(1394,-770))<55||gap(lead,at(552,-1831))<50||gap(lead,at(1100,-1790))<90;
  const reached=gap(lead,at(868,-1954))<50?2:atEntry?1:0;
  if(reached>f.convoyCheckpoint&&d<50){f.convoyCheckpoint=reached;h.save();}
  if(f.convoyCheckpoint===1&&!lookup(s,'end-rival')){
    const works=gap(lead,at(400,-850))<90,ridge=gap(lead,at(1100,-1835))<70;
    if(works||ridge){
      const rival=h.spawn('end-rival','detective-unmarked',works?at(399,-894):at(1098,-1880),0);
      if(rival){rival.driver='traffic';rival.route=works?[at(399,-960),at(470,-960)]:[at(1098,-1898),at(1020,-1898)];}
    }
  }
}
function provide(s:GameState,h:StormHooks,v:typeof fleet.runner){
  const old=lookup(s,v.id);
  if(!old&&gap(s.player,v.at)<175)h.spawn(v.id,v.model,v.at,Math.PI/2);
}
export function finaleStep(s:GameState,w:WorldDefinition,h:StormHooks,dt:number){
  const f=s.regional?.finale;if(!f||f.credits||isDecember(f))return;
  const b=f.beat,need=assigned(b);
  if(need)provide(s,h,need);
  if((b==='aFile'||b==='aCounsel')&&!s.player.vehicleId){
    if(!lookup(s,fleet.runner.id))provide(s,h,{...fleet.runner,at:b==='aFile'?L.ferryCar:L.studioParking});
  }
  if(b==='bConvoy'){provide(s,h,fleet.escort);follow(s,w,h,dt);}
  const failed=(id:string)=>{const v=lookup(s,id);return v&&v.health<=0;};
  if((need&&failed(need.id))||(b==='bConvoy'&&failed(fleet.escort.id))){
    if(s.recoveryTimer<=0){s.recoveryTimer=1.4;s.recoveryReason='regional_transport';h.notice('The vehicle is disabled. Returning to the last safe handoff.');}return;
  }
  if(updatePassengerTransfer(s,dt))return;
  if((b==='cFerry'||b==='aCounsel')&&!f.searchStarted&&s.protagonists.active===END_BEATS[b].owner){
    const p=activeCar(s)??s.player,origin=b==='aCounsel'?L.radio:L.clinicBay;
    if(gap(p,origin)>42&&gap(p,b==='aCounsel'?L.counsel:L.ferryBay)>40){f.searchStarted=true;h.chase(1);h.save();}
  }
}
export function finaleView(s:GameState):NightView|null{
  const r=s.regional,f=r?.finale;if(!r||!f)return null;
  const d=END_BEATS[f.beat],props:NightPropView[]=[];
  function place(id:string,p:Vec2,kind:NightPropKind,label:string,seated=false){
    props.push({id:'ending-'+id,...p,kind,label,seated,status:'idle'});
  }
  if(!f.credits&&s.protagonists.active===d.owner)for(const o of stops(s,f))props.push({id:'ending-use-'+o.id,...o.point,kind:o.kind,label:o.title,status:'target'});
  if(f.route==='books'&&!isDecember(f)){
    place('ada',at(L.radio.x+1.6,L.radio.z-1),'contact','Ada Kline');
    if(!f.delivered.includes('equipment'))place('transmitter',f.beat==='aDrop'&&nextLoad(f)==='equipment'?(activeCar(s)??L.equipment):L.equipment,'broadcastcase','Mobile transmitter');
    if(!f.delivered.includes('staff')&&s.regional?.cargo!=='Studio engineers'){place('engineer',at(L.staff.x-1,L.staff.z),'contact','Sound engineer');place('producer',at(L.staff.x-2.2,L.staff.z+1),'contact','Night producer');}
    if(f.delivered.includes('equipment'))place('relay',L.relayDoor,'console','Independent relay · on air');
    if(r.act?.bairdPublic)place('baird',at(L.radio.x-3,L.radio.z+1),'contact','Ruth Baird · on record');
    if(r.storm?.support.workers)place('steward',at(L.relayDoor.x+2,L.relayDoor.z+2),'contact','Union relief steward');
    place('counsel',at(L.counsel.x-1.5,L.counsel.z-.7),'contact','Independent counsel');
  }
  if(f.route==='city'&&!isDecember(f)){
    place('cross',at(L.cross.x+1.6,L.cross.z-.6),'contact','Evelyn Cross');
    place('buyer',at(L.cross.x-2,L.cross.z-.6),'contact',r.act?.inez==='cooperating'?'Inez · negotiating partner':'Waterfront buyer');
    if(r.act?.lease==='crew')place('roz',at(L.refer.x+1.7,L.refer.z-1),'contact','Roz · crew booking');
  }
  if(f.route==='dawn'&&!isDecember(f)){
    if(f.outboundSafe)place('outbound',at(L.waiting.x+2,L.waiting.z-1),'contact','Passenger · checked in',true);
    if(f.stayersSafe&&r.denny==='spared'&&r.act?.denny==='accepted')place('denny',at(L.deck.x+2,L.deck.z-.4),'contact','Denny');
    place('clerk',at(L.ferry.x-1.3,L.ferry.z-.4),'contact','Ferry clerk');
    if(f.stayersSafe)place('resident',at(L.shelter.x+2,L.shelter.z-4),'contact','Breakwater neighbors',true);
  }
  if(isDecember(f)&&f.route==='books')place('solicitor',at(L.appointment.x-1,L.appointment.z),'contact','Duty counsel');
  if(isDecember(f)&&f.route==='city')place('aide',at(L.officePhone.x-1.4,L.officePhone.z-.5),'contact','Mara’s aide');
  if(isDecember(f)&&f.route==='dawn'){place('shopkeeper',at(L.islandRadio.x-2,L.islandRadio.z-1),'contact','Radio repair');place('deckhand',at(L.pier.x-3,L.pier.z+1),'contact','Morning ferryhand');}
  return {id:'ending-'+f.route,title:endTitle(f),phase:f.beat,progress:0,props,accent:0xca6b73};
}
