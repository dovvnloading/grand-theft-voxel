import { courtesyBusy } from './mission05';
import { FRIDAY as F, drivingFridayLift, freshFriday, fridayDue, fridayHandling, fridayPay, fridayPhone, fridayTicket, maraNextShift, type FridayState } from '../friday-list';
import { YARD } from '../m11-yard';
import { vehicleSpec } from '../vehicle-catalog';
import { cityCanStart } from './city-life';
import { clearFootSegment } from './foot-navigation';
import { forkSocket, pocketAlignment } from './fork-pockets';
import { pointRectangleContact, pointVehicleContact, rectangleContact, vehicleRectangle } from './vehicle-footprint';
import { PedestrianFlow } from './pedestrian-flow';
import type { GameInput, GameState, Objective, Vec2, VehicleState, WorldDefinition } from './types';
import type { WorldCollisionIndex } from '../navigation';

type Pose=Vec2 & {heading:number};
export interface FridayHooks {
  save():void; say(key:string):void; note(text:string):void; sound(key:string):void;
  switchLead():boolean; reward(amount:number):boolean;
  spawn(id:string,model:string,point:Vec2,heading:number):VehicleState|undefined;
}
const gap=(a:Vec2,b:Vec2)=>Math.hypot(a.x-b.x,a.z-b.z);
const rig=(s:GameState,id:string)=>s.vehicles.find(v=>v.id===id);
const near=(s:GameState,p:Vec2,w:WorldDefinition)=>!s.player.vehicleId&&gap(s.player,p)<2.75&&clearFootSegment(s.player,p,w,.22);
const quiet=(s:GameState)=>s.campaign.m03Complete&&!s.city.freeRoam&&!s.city.active&&!s.safehouse.inside&&!s.regional?.storm&&!s.regional?.ride&&
  !s.racing.active&&!s.businesses.active&&!s.rare.active&&!s.night.active&&!s.sideJob.active&&!s.county.ride&&!s.county.work&&
  !s.wanted.tier&&!s.recoveryTimer;
function canAnswer(s:GameState){return quiet(s)&&!courtesyBusy(s)&&cityCanStart(s)&&!s.yard&&!s.retaliation?.alarm&&(!s.highWater||s.highWater.beat==='done');}
function ensure(s:GameState,h:FridayHooks,id:string,model:string,point:Pose){
  return rig(s,id)??h.spawn(id,model,point,point.heading);
}
function yardCars(s:GameState,h:FridayHooks){
  const f=s.friday!;
  const parked=rig(s,F.van.id),lift=ensure(s,h,F.lift.id,F.lift.model,f.lift);
  const buyer=parked??h.spawn(F.van.id,F.van.model,f.buyer,f.buyer.heading);
  if(lift){lift.name='Roz’s quay lift';lift.siren=true;}
  if(buyer){
    buyer.name='Buyer’s panel van';
    if(!parked)Object.assign(f.buyer,{x:buyer.x,z:buyer.z,heading:buyer.heading});
    // The buyer chocks the van while its loading deck is open.
    Object.assign(buyer,f.buyer,{vx:0,vz:0,speed:0});Object.assign(buyer.previous,f.buyer);
  }
  return !!lift&&!!buyer;
}
export function fridaySill(s:GameState):Pose {
  const car=rig(s,F.van.id),pos=car??s.friday?.buyer??F.van;
  const back=(car?vehicleSpec(car).length:5.05)/2+.55;
  return {x:pos.x-Math.sin(pos.heading)*back,z:pos.z+Math.cos(pos.heading)*back,heading:pos.heading};
}
function overRearDeck(load:Pose,sill:Pose){
  const dx=load.x-sill.x,dz=load.z-sill.z,sin=Math.sin(sill.heading),cos=Math.cos(sill.heading);
  const across=Math.abs(dx*cos+dz*sin),along=Math.abs(dx*sin-dz*cos);
  return across<(F.deckWidth-F.width)/2+.1&&along<F.deckLength*.6&&Math.cos(load.heading-sill.heading)>.97;
}
function dinerCar(s:GameState,h:FridayHooks){
  const phone=fridayPhone(s);
  ensure(s,h,'friday-runabout','aster-estate',{x:phone.x+8,z:phone.z+7,heading:Math.PI/2});
}
const wage=(s:GameState)=>Math.floor(fridayPay(s,s.friday!.soldCondition!)/4);
export function fridayPrompt(s:GameState,w:WorldDefinition):string|null {
  if(!quiet(s))return null;
  const f=s.friday;
  if(!f||f.stage==='offer')return canAnswer(s)&&near(s,fridayPhone(s),w)?'Answer Mercer’s phone as Kian':null;
  if(s.protagonists.active!=='kian')return null;
  if(f.stage==='travel'&&near(s,fridayTicket(s),w))return 'Read the buyer’s ticket with Roz';
  if(f.stage==='settle'){
    if(near(s,F.worker,w))return 'Hand the last envelope to the fourth worker';
    if(near(s,F.desk,w))return 'Pay down Roz’s advance and sign the worker’s IOU';
  }
  if(f.stage==='done'&&cityCanStart(s)){
    if(near(s,F.practiceCard,w))return 'Take a practice load';
    if(f.leftBay&&near(s,F.worker,w))return f.payee==='roz'&&!f.iouPaid?'Settle the worker’s IOU · $'+wage(s):'Check the early-shift list';
  }
  if(f.stage==='practice'&&near(s,F.practiceCard,w))return 'Park the practice load and finish';
  return null;
}
export function fridayUse(s:GameState,w:WorldDefinition,h:FridayHooks){
  if(!fridayPrompt(s,w))return false;
  const f=s.friday??=freshFriday();
  if(f.stage==='offer'){
    f.stage='travel';
    if(s.protagonists.active!=='kian'&&!h.switchLead()){f.stage='offer';return true;}
    // The rescued companion is the person who takes the receiver, including on old saves.
    h.say('friday_phone');h.sound('receiver');
    dinerCar(s,h);
  }else if(f.stage==='travel'){
    if(!yardCars(s,h)){h.note('The buyer is waiting for space at the bay. Clear the marked loading lane.');return true;}
    f.stage='load';h.note('The panel van takes the crate over its rear sill. The full apron is yours.');
  }else if(f.stage==='settle'){
    const payee=near(s,F.worker,w)?'worker':'roz';
    if(!h.reward(fridayPay(s,f.load.condition)))return true;
    f.stage='done';f.payee=payee;f.soldCondition=f.load.condition;s.stats.completedJobs++;
    h.sound('settled');
    h.note((payee==='worker'?'The fourth worker pockets the envelope.':'Roz credits the advance. The worker keeps Kian’s signed IOU.')+' Roz leaves the dispatch key with Kian.');
  }else if(f.stage==='done'&&near(s,F.worker,w)){
    if(f.payee==='roz'&&!f.iouPaid){
      const amount=wage(s);
      if(s.player.cash<amount){h.note('He has your IOU. Bring $'+amount+' before he takes another shift.');return true;}
      s.player.cash-=amount;f.iouPaid=true;h.note('He folds the paid IOU and puts his name on the early shift.');
    }else {h.note('His name is already on the early shift. He answers when Kian calls.');return true;}
  }else if(f.stage==='done'){
    if(!yardCars(s,h)){h.note('Make room for the practice lift.');return true;}
    f.load={...freshFriday().load};f.forks=0;f.stage='practice';h.note('Lift the practice crate and lower it into the striped bay.');
  }else if(f.stage==='practice'){
    f.stage='done';f.load.attached=false;f.load.height=0;f.forks=0;h.note('Practice signed off. The original freight payment is on the books.');
  }
  h.save();return true;
}
export function fridayObjective(s:GameState):Objective|null {
  const f=s.friday;
  if(!quiet(s)){
    if(f&&['travel','load','settle','practice'].includes(f.stage)&&s.wanted.phase!=='clear')
      return {friday:true,title:'Lose the tail',detail:'Roz will keep the bay open. Return to your freight shift when the search clears.',target:null,label:'FRIDAY LIST',progress:.3};
    return null;
  }
  const make=(title:string,detail:string,target:Vec2,progress:number,label='FRIDAY LIST · FREIGHT EXCHANGE'):Objective=>({friday:true,title,detail,target,label,progress});
  if(!f||f.stage==='offer'){
    if(!canAnswer(s)||!fridayDue(s)&&gap(s.player,fridayPhone(s))>6)return null;
    return make('Answer the diner phone',fridayDue(s)?'Kian promised Roz this shift before Mara takes Mercer’s next job.':'Roz is calling for Kian. Take the receiver, or come back after Mara’s next job.',fridayPhone(s),0,s.story.mercer==='moved'?'MERCER · NIGHT COUNTER':'MERCER · DINER PHONE');
  }
  if(f.stage==='travel'&&s.player.vehicleId)return make('Park outside the freight bay','Leave the estate by the tracks. Roz is sitting on the yellow lift inside the apron.',F.visitorParking,.18);
  if(f.stage==='travel')return make('Find Roz at Freight Exchange',gap(s.player,F.roz)<65?'Roz is sitting on the yellow lift. Take the buyer’s ticket at either step.':'Kian’s estate is outside the diner. Roz has the buyer’s van at the freight doors.',fridayTicket(s),.18);
  if(f.stage==='settle')return make('Give out the last envelope','Pay the worker at the rota, or pay Roz at the cage and write him an IOU. Both slips release the key. Your handling fee is $'+fridayPay(s,f.load.condition)+'.',gap(s.player,F.worker)<gap(s.player,F.desk)?F.worker:F.desk,.88);
  if(fridayHandling(s)){
    if(!drivingFridayLift(s))return make('Take Roz’s yellow forklift','Use the driver’s step on the quay lift. The buyer has left the loading aisle clear.',rig(s,F.lift.id)??f.lift,.3);
    if(!f.load.attached&&pocketAlignment(rig(s,F.lift.id)??f.lift,f.load).seated)return make('Raise the crate','Both tines are in the pockets. Stop and raise the forks to take its weight.',f.load,.48);
    if(!f.load.attached)return make('Slide both forks into the pallet','Enter the wooden pockets straight with the forks low. Stop and raise the load.',f.load,.42);
    if(f.stage==='load'&&overRearDeck(f.load,fridaySill(s))&&f.load.height>=F.sill)
      return make('Lower the skid onto the deck','Both runners are over the buyer’s tailgate. Stop and lower the load.',fridaySill(s),.8);
    return f.stage==='practice'?make('Lower the crate in the practice bay','Place the skid inside the striped rectangle and lower the forks to the ground.',F.practice,.72):
      make('Load the buyer’s van','Carry the skid level with the rear sill. Align with the back of the van and lower it onto the deck.',fridaySill(s),.72);
  }
  if(f.stage==='done'&&s.protagonists.active==='kian'&&s.story.stage==='m06_offer'&&gap(s.player,F.roz)<36)
    return make('The key is yours',maraNextShift(s)+' Stay for the practice slip or ask the Exchange loader for paid work.',F.practiceCard,1);
  return null;
}

const tracking=new WeakMap<GameState,{height:number;before:number;nextHint:number}>();
export function fridayPump(s:GameState){const t=tracking.get(s);return drivingFridayLift(s)&&t?Math.sign(t.height-t.before):0;}
export function fridayDrive(s:GameState,car:VehicleState,input:GameInput){
  if(car.id!==F.lift.id||!drivingFridayLift(s))return input;
  return input.yardWork?{...input,throttle:0,steer:0,brake:1,handbrake:true}:input;
}
export function fridayHandlingSpec(s:GameState,car:VehicleState){
  if(car.id!==F.lift.id||!s.friday)return undefined;
  const spec=vehicleSpec(car),loaded=s.friday!.load.attached;
  return {...spec,topSpeed:loaded?4.4:6.2,reverseSpeed:loaded?3.35:4.3,acceleration:loaded?spec.acceleration*.66:spec.acceleration,turnRate:loaded?spec.turnRate*.76:spec.turnRate};
}
export function fridayFootContact(s:GameState,radius:number){
  const f=s.friday,p=s.player;
  if(!f||f.stage==='offer'||gap(p,F.roz)>42)return;
  const push=(shape:Pose & {width:number;length:number})=>{
    const hit=pointRectangleContact(p,radius,shape);
    if(hit){p.x+=hit.nx*hit.depth;p.z+=hit.nz*hit.depth;}
  };
  if(f.stage!=='travel')push({...F.roz,heading:0,width:.64,length:.64});
  push({...F.worker,heading:0,width:.64,length:.64});
  if((fridayHandling(s)||f.stage==='travel'||f.stage==='settle')&&f.load.height<1.45)push(loadBox(f.load));
}
function insideApron(p:Vec2){return p.x>=342&&p.x<=378&&p.z>=-359&&p.z<=-338;}
const loadBox=(p:Pose)=>({...p,width:F.width,length:F.length});
function loadBlocked(s:GameState,p:Pose,index:WorldCollisionIndex){
  const box=loadBox(p);
  return !insideApron(p)||s.vehicles.some(v=>v.id!==F.lift.id&&gap(p,v)<6&&!!rectangleContact(box,vehicleRectangle(v)))||
    [F.roz,F.worker].some(a=>!!rectangleContact(box,{...a,heading:0,width:.75,length:.75}))||
    (PedestrianFlow.current(s)?.around(p)??[]).some(({person})=>!!rectangleContact(box,{...person,width:.7,length:.7}))||
    index.query(p.x-1.5,p.z-1.5,p.x+1.5,p.z+1.5).some(o=>!!rectangleContact(box,{...o,heading:0,length:o.depth}));
}
export function stepFriday(s:GameState,input:GameInput,dt:number,index:WorldCollisionIndex,h:FridayHooks,approachSpeed:number){
  const f=s.friday;if(!f)return;
  // A road car in the bay meets the same loose crate and waiting people as the lift.
  if(f.stage!=='offer'&&f.stage!=='done'){
    const car=s.vehicles.find(v=>v.id===s.player.vehicleId);
    if(car&&car.id!==F.lift.id&&gap(car,F.roz)<34&&gap(car,car.previous)>.0001){
      const old=vehicleRectangle({...car,...car.previous}),now=vehicleRectangle(car);
      const solids:Array<Pose & {width:number;length:number}>=[{...F.worker,width:.68,length:.68,heading:0}];
      if(f.stage!=='travel')solids.push({...F.roz,width:.68,length:.68,heading:0});
      if(!f.load.attached)solids.push(loadBox(f.load));
      if(solids.some(solid=>(rectangleContact(now,solid)?.depth??0)>(rectangleContact(old,solid)?.depth??0)+.00001))
        Object.assign(car,car.previous,{vx:0,vz:0,speed:0});
    }
  }
  if(f.stage==='travel'){
    if(s.tick%30===0){
      if(gap(s.player,fridayPhone(s))<45)dinerCar(s,h);
      if(gap(s.player,F.roz)<85)yardCars(s,h);
    }
    return;
  }
  if(f.payee&&!f.leftBay&&s.protagonists.active==='kian'&&quiet(s)&&cityCanStart(s)&&gap(s.player,F.roz)>65){f.leftBay=true;h.save();}
  if(f.stage==='done'&&s.player.vehicleId===F.lift.id){
    const parked=rig(s,F.lift.id)!;
    if(!insideApron(parked))Object.assign(parked,parked.previous,{vx:0,vz:0,speed:0});
    Object.assign(f.lift,{x:parked.x,z:parked.z,heading:parked.heading,health:parked.health});
  }
  if(!fridayHandling(s))return;
  if(!yardCars(s,h))return;
  const car=rig(s,F.lift.id)!;
  if(car.health<=0||rig(s,F.van.id)!.health<=0){
    if(!s.recoveryTimer){s.recoveryTimer=1.3;s.recoveryReason='contract_wrecked';h.note('The bay vehicle is disabled. Returning to the last freight checkpoint.');}return;
  }
  const t=tracking.get(s)??{height:f.forks,before:f.forks,nextHint:0};tracking.set(s,t);t.before=f.forks;t.height=f.forks;
  if(!drivingFridayLift(s))return;
  const p=f.load,carried=p.attached,speed=Math.hypot(car.vx,car.vz);
  const hint=(msg:string)=>{if(s.time>=t.nextHint){h.note(msg);t.nextHint=s.time+2.4;}};
  const previousSocket=forkSocket(car.previous),socket=forkSocket(car);
  const previousShape=vehicleRectangle({...car,...car.previous}),shape=vehicleRectangle(car);
  const groundHit=(pose:Pose,body:typeof shape)=>{
    if(f.forks<.23&&pocketAlignment(pose,p).square)body={...body,length:body.length-.8,x:body.x-Math.sin(body.heading)*.4,z:body.z+Math.cos(body.heading)*.4};
    return rectangleContact(body,loadBox(p))?.depth??0;
  };
  const depth=carried?0:groundHit(car,shape);
  const sill=fridaySill(s),deck={...sill,width:F.deckWidth,length:F.deckLength};
  const atSill=f.stage==='load'&&overRearDeck(socket,sill);
  const deckDepth=(pose:Pose)=>rectangleContact(loadBox(pose),deck)?.depth??0;
  const lowAtDeck=carried&&f.stage==='load'&&f.forks-F.pocketHeight<F.sill-.005&&
    deckDepth(socket)>deckDepth(previousSocket)+.00001;
  const moving=gap(car,car.previous)>.0001||Math.abs(car.heading-car.previous.heading)>.0001;
  const blocked=lowAtDeck||!insideApron(car)||[F.roz,F.worker].some(a=>pointVehicleContact(a,.55,car))||
    (carried&&(loadBlocked(s,socket,index)||loadBlocked(s,{...socket,x:(socket.x+previousSocket.x)/2,z:(socket.z+previousSocket.z)/2},index)))||
    (!carried&&depth>0&&depth>=groundHit(car.previous,previousShape)-.0001);
  if(blocked&&moving){
    Object.assign(car,car.previous,{vx:0,vz:0,speed:0});
    if(carried&&Math.max(speed,approachSpeed)>3.25){
      p.attached=false;p.condition=Math.max(0,p.condition-25);h.sound('drop');hint('The crate came off. Lower the forks and recover it.');
    }else if(lowAtDeck)hint('The skid is below the tailgate. Stop and raise it above the 76 cm sill.');
    else hint(!carried&&pocketAlignment(car,p).seated?'Both tines are seated. Raise the forks.':'The load needs clearance. Back out and use the open apron.');
  }
  const dock=f.stage==='load'&&atSill;
  const control=input.yardWork?input.throttle:0;
  if(Math.abs(control)>.03&&car.speed<.55){
    const before=f.forks;
    f.forks=Math.max(0,Math.min(YARD.maxLift,before+control*dt*.82));
    if(!p.attached&&p.height===0&&before<.16&&f.forks>=.16&&pocketAlignment(car,p).seated){
      p.attached=true;Object.assign(p,forkSocket(car));h.sound('catch');h.save();
    }
    if(p.attached&&control<0&&dock&&before-F.pocketHeight>=F.sill&&f.forks-F.pocketHeight<=F.sill){
      p.attached=false;Object.assign(p,fridaySill(s),{height:F.sill});f.stage='settle';h.sound('loaded');h.note('The buyer signs for the crate. The fourth envelope is waiting outside the cage.');h.save();
    }else if(p.attached&&control<0&&f.forks<=.15){
      p.attached=false;p.height=0;
      if(f.stage==='practice'&&gap(p,F.practice)<1.5){f.stage='done';h.sound('loaded');h.note('Clean set-down. The practice bay is yours whenever you want another run.');}
      else hint(dock?'Raise the skid above the van sill before lowering.':'Set down on the apron. You can pick it up again.');
      h.save();
    }
  }
  if(p.attached)Object.assign(p,forkSocket(car),{height:Math.max(0,f.forks-F.pocketHeight)});
  else if(!carried&&p.height>0&&f.stage!=='settle'){
    p.height=Math.max(0,p.height-dt*2.6);if(p.height===0)h.save();
  }
  Object.assign(f.lift,{x:car.x,z:car.z,heading:car.heading,health:car.health});t.height=f.forks;
}
