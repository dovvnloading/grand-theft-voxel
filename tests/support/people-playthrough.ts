import { PLACES, REPO_CAR, SUPPLIER_TRUCK, dist, relayOwner, storyStops, type PlaceId } from '../../game/people-like-us';
import { mercerDeliveryRoute } from '../../game/core/mercer-lane';
import { clearFootSegment } from '../../game/core/foot-navigation';
import { activeVehicle, interactionPrompt } from '../../game/core/simulation';
import type { GameInput, GameState, Vec2, VehicleState } from '../../game/core/types';
import { vehicleContact, vehicleObstacleContact } from '../../game/core/vehicle-footprint';
import { findStreetRoute } from '../../game/navigation';
import { vehicleSpec } from '../../game/vehicle-catalog';
import { WORLD } from '../../game/world';

export type Route = 'mercer' | 'palace';
/** Seed the other valid Harbor Rate history. Subsequent missions earn all their own state. */
export function useCargoHistory(s:GameState) {
  Object.assign(s.campaign,{m02Choice:'cargo',partnerRescued:false,breakwaterTrust:5});
  s.rewardLedger.push('m02_cargo_bonus');
  s.player.cash+=120;
}
type Inputs = Generator<Partial<GameInput>,void>;
const actors = (s:GameState) => s.peds.filter(a=>a.id.startsWith('story-') && a.role==='incident-hostile' && a.mode!=='retreat' && a.health>0);
const describe = (s:GameState) => s.story.stage+' | '+interactionPrompt(s,WORLD)+' | '+JSON.stringify([s.player.x,s.player.z,s.player.vehicleId,s.recoveryReason]);
function requirePlay(value:unknown, message:string, s:GameState):asserts value {
  if (!value) throw new Error(message+' · '+describe(s));
}
function* press():Inputs { yield {}; yield {interact:true}; yield {}; }
function* wait(ticks:number):Inputs { for(let i=0;i<ticks;i++)yield {}; }
function markOnFoot(s:GameState,p:Vec2) {
  requirePlay(!s.player.vehicleId,'Expected to be on foot',s);
  Object.assign(s.player,{x:p.x,z:p.z});
}
function* leaveCar(s:GameState):Inputs {
  if (!activeVehicle(s)) return;
  yield* press();
  requirePlay(!s.player.vehicleId,'Exit did not clear the driver seat',s);
}
function parkAtCurb(s:GameState,car:VehicleState,stop:Vec2) {
  for(const r of [5.5,7,4,8]) for(const [dx,dz,heading] of [[0,1,Math.PI/2],[0,-1,Math.PI/2],[1,0,0],[-1,0,0],[.7,.7,Math.PI/2],[-.7,.7,Math.PI/2]]) {
    const pose={...car,x:stop.x+dx*r,z:stop.z+dz*r,heading};
    if (WORLD.obstacles.some(b=>vehicleObstacleContact(pose,b,.2)) || s.vehicles.some(v=>v!==car && vehicleContact(pose,v,.2))) continue;
    if (!clearFootSegment(stop,pose,WORLD,.12)) continue;
    Object.assign(car,{x:pose.x,z:pose.z,heading,previous:{x:pose.x,z:pose.z,heading},vx:0,vz:0,speed:0});
    if(s.player.vehicleId===car.id)Object.assign(s.player,{x:car.x,z:car.z,heading});
    return;
  }
  throw new Error('No legal curb at '+JSON.stringify(stop));
}
function* enter(s:GameState,car:VehicleState):Inputs {
  const door=[-1,1].map(side=>({x:car.x+side*Math.cos(car.heading)*2.3,z:car.z+side*Math.sin(car.heading)*2.3})).find(p=>clearFootSegment(p,car,WORLD,.12));
  requirePlay(door,'No accessible front door',s);
  markOnFoot(s,door);
  requirePlay(interactionPrompt(s,WORLD)?.startsWith('Enter '),'Car door has no boarding prompt',s);
  yield* press();
  requirePlay(s.player.vehicleId===car.id,'Wrong car entered',s);
}
function* fight(s:GameState):Inputs {
  for(let i=0;i<600;i++){
    const enemy=actors(s).sort((a,b)=>dist(a,s.player)-dist(b,s.player))[0];
    if (!enemy) return;
    const gap=Math.max(.01,dist(enemy,s.player)),x=(enemy.x-s.player.x)/gap,z=(enemy.z-s.player.z)/gap;
    yield {weaponSlot:i===0?0:undefined, moveX:gap>1.48?x:0,moveZ:gap>1.48?z:0,sprint:gap>4,aimX:x,aimZ:z,deliberateAim:true,attack:gap<2.6 && i%22===0,dodge:enemy.mode==='windup' && enemy.actionTimer<.18 && i%7===0};
  }
  requirePlay(!actors(s).length,'Combat did not resolve',s);
}
function* roadStop(s:GameState,key:PlaceId,pick:boolean):Inputs {
  const car=activeVehicle(s)??s.vehicles.find(v=>v.id===(s.protagonists.active==='kian'?'m07-reva-wagon':'m01-recovery')&&!v.driver)??s.vehicles.find(v=>v.id==='m07-house-car'&&!v.driver);
  requirePlay(car,'No suitable story transport',s);
  parkAtCurb(s,car,PLACES[key]);
  if (!activeVehicle(s)) yield* enter(s,car);
  if (pick) {
    for(let i=0;i<23;i++)yield {throttle:.6};
    for(let i=0;i<23;i++)yield {brake:1};
    requirePlay(Math.abs(car.speed)<2.2 && dist(car,PLACES[key])<9,'Car cannot make curbside pickup',s);
  }
  yield* wait(2);
  if (pick && actors(s).length) {
    yield* leaveCar(s); yield* fight(s); yield* enter(s,car);
  }
  requirePlay(interactionPrompt(s,WORLD)?.match(pick?/^Pick up /:/Let your passenger out|Hand over the Meridian|Unload Mercer’s stock/),'Missing curbside interaction',s);
  const before=s.story.stage;
  yield* press();
  for(let i=0;i<480 && s.story.stage===before;i++)yield {};
}
function clearRoadBypass(s:GameState,car:VehicleState,target:Vec2,candidate?:Vec2):Vec2|undefined {
  const spec=vehicleSpec(car), radius=Math.hypot(spec.length/2,spec.width/2)+.6;
  const people=[...s.crowd,...s.peds].filter(p=>p.health>0 && !['downed','dead','riding','safe'].includes(p.mode) && dist(p,car)<22);
  const clear=(to:Vec2)=>{
    if(!clearFootSegment(car,to,WORLD,spec.width/2+.2))return false;
    const dx=to.x-car.x,dz=to.z-car.z,length=dx*dx+dz*dz;
    const heading=Math.atan2(dx,-dz),turn=Math.atan2(Math.sin(heading-car.heading),Math.cos(heading-car.heading));
    const steps=Math.ceil(Math.sqrt(length)/.4);
    for(let step=1;step<=steps;step++) {
      const t=step/steps,pose={...car,x:car.x+dx*t,z:car.z+dz*t,heading:car.heading+turn*Math.min(1,t*2)};
      if(WORLD.obstacles.some(b=>vehicleObstacleContact(pose,b,.2)) ||
        s.vehicles.some(v=>v!==car && (v.flight?.altitude??0)<=1.8 && vehicleContact(pose,v,.2)))return false;
    }
    return people.every(p=>{
      const t=Math.max(0,Math.min(1,((p.x-car.x)*dx+(p.z-car.z)*dz)/length));
      return Math.hypot(p.x-car.x-dx*t,p.z-car.z-dz*t)>=Math.min(radius,dist(p,car))-.001;
    });
  };
  const candidates=(candidate?[candidate]:[6,9,13].flatMap(length=>[.45,-.45,.75,-.75,1.05,-1.05,1.3,-1.3].map(turn=>({
    x:car.x+Math.sin(car.heading+turn)*length,z:car.z-Math.cos(car.heading+turn)*length,
  })))).filter(clear);
  return candidates.sort((a,b)=>dist(a,target)-dist(b,target))[0];
}
/** Follow the actual atlas streets under the ordinary player steering, throttle and brake. */
export function* driveDelivery(s:GameState,key:PlaceId):Inputs {
  const car=activeVehicle(s), stop=PLACES[key];
  requirePlay(car,'Expected the job vehicle',s);
  const stage=s.story.stage, centerline=mercerDeliveryRoute(s,car,stop,WORLD)??findStreetRoute(car,stop,WORLD), lane=Math.min(3,WORLD.roads.width*.23);
  const right=(a:Vec2,b:Vec2):Vec2=>{
    if(a.x===b.x && WORLD.roads.vertical.includes(a.x))return {x:-Math.sign(b.z-a.z),z:0};
    if(a.z===b.z && WORLD.roads.horizontal.includes(a.z))return {x:0,z:Math.sign(b.x-a.x)};
    return {x:0,z:0};
  };
  // Atlas guidance follows street centers; steer within the traffic lane and
  // keep the actual driveway endpoints when entering or leaving public roads.
  const path=centerline.map((p,i)=>{
    if(!i || i===centerline.length-1)return p;
    const a=right(centerline[i-1],p),b=right(p,centerline[i+1]),divisor=1+a.x*b.x+a.z*b.z;
    return divisor>0?{x:p.x+(a.x+b.x)*lane/divisor,z:p.z+(a.z+b.z)*lane/divisor}:p;
  });
  requirePlay(path.length>1,'Atlas has no road route to '+key,s);
  let waypoint=1, slow=0, reverse=0, yieldingFrames=0, bypass:Vec2|undefined;
  for(let frame=0;frame<16500;frame++) {
    if(bypass && dist(car,bypass)<2)bypass=undefined;
    const spec=vehicleSpec(car), direction=reverse?-1:1;
    const fx=Math.sin(car.heading)*direction, fz=-Math.cos(car.heading)*direction;
    const yieldingForPerson=[...s.crowd,...s.peds].some(person=>{
      if(person.health<=0 || ['downed','dead','riding','safe'].includes(person.mode))return false;
      const x=person.x-car.x,z=person.z-car.z,ahead=x*fx+z*fz;
      return ahead>0 && ahead<spec.length/2+(bypass ? .6 : 2)+Math.abs(car.speed)*(bypass ? .6 : 1.6) && Math.abs(x*-fz+z*fx)<spec.width/2+.8;
    });
    const clearBypass=!!bypass && !!clearRoadBypass(s,car,path[waypoint],bypass);
    const trafficAhead=s.vehicles.filter(other=>{
      if(other===car || (other.flight?.altitude??0)>1.8)return false;
      if(clearBypass && Math.abs(other.speed)<.3)return false;
      const x=other.x-car.x,z=other.z-car.z,ahead=x*fx+z*fz;
      if(ahead<=0)return false;
      const body=vehicleSpec(other),angle=other.heading-car.heading;
      const length=Math.abs(Math.cos(angle))*body.length/2+Math.abs(Math.sin(angle))*body.width/2;
      const width=Math.abs(Math.sin(angle))*body.length/2+Math.abs(Math.cos(angle))*body.width/2;
      return ahead<spec.length/2+length+2+Math.abs(car.speed)*1.6 &&
        Math.abs(x*-fz+z*fx)<spec.width/2+width+.45;
    }).sort((a,b)=>(a.x-b.x)*fx+(a.z-b.z)*fz)[0];
    const yieldingForTraffic=!!trafficAhead;
    const yielding=yieldingForPerson || yieldingForTraffic;
    // Wait for people and moving traffic. When two stationary vehicles block
    // each other, the existing reverse maneuver makes room for one to pass.
    if(yielding && (!trafficAhead || Math.abs(trafficAhead.speed)>.3))slow=0;
    else if (frame%60===0) slow=frame>80 && Math.abs(car.speed)<.5?slow+1:0;
    const stoppedAhead=trafficAhead && Math.abs(trafficAhead.speed)<.3;
    yieldingFrames=(yieldingForPerson && !yieldingForTraffic || stoppedAhead) && Math.abs(car.speed)<.3?yieldingFrames+1:0;
    if((yieldingFrames>=60 || trafficAhead?.driver===null && Math.abs(car.speed)<1) && !bypass && !reverse) {
      // Pass stationary forecourt obstructions through clear space with normal
      // low-speed steering; moving traffic retains the right of way.
      bypass=clearRoadBypass(s,car,path[waypoint]); yieldingFrames=0;
    }
    if(slow>1 && !reverse){reverse=60;slow=0;}
    while(!bypass && waypoint<path.length-1 && dist(car,path[waypoint])<Math.max(5,6.5/spec.turnRate+1))waypoint++;
    const next=bypass??path[waypoint], gap=dist(car,stop);
    const relative=Math.atan2(next.x-car.x,car.z-next.z)-car.heading;
    const turn=Math.atan2(Math.sin(relative),Math.cos(relative));
    const braking=gap<7.3 && clearFootSegment(car,stop,WORLD,.12);
    // Brake before the bend so the steering arc stays inside the selected lane.
    const after=path[waypoint+1],before=path[waypoint-1];
    const bend=after?Math.atan2(after.x-next.x,next.z-after.z)-Math.atan2(next.x-before.x,before.z-next.z):0;
    const cornerSpeed=Math.abs(Math.atan2(Math.sin(bend),Math.cos(bend)))>.5?Math.sqrt(25+6*Math.max(0,dist(car,next)-6)):15;
    const speed=bypass?2.5:Math.min(cornerSpeed,Math.max(3,15-Math.abs(turn)*6));
    const slowing=!reverse && car.speed>speed+.4;
    const steer=Math.max(-1,Math.min(1,turn*1.7));
    if (gap<8.9 && Math.abs(car.speed)<2 && /Unload|Hand over the Meridian|Let your passenger out/.test(interactionPrompt(s,WORLD)??'')) {
      yield* press();
      if (s.story.stage!==stage) return;
      for(let i=0;i<30;i++)yield {throttle:-.55,steer:.4};
      continue;
    }
    requirePlay(car.health>0 && !s.recoveryTimer,'Vehicle lost on the trip to '+key,s);
    yield {steer:reverse?-steer:steer,throttle:yielding || slowing?0:reverse?-.8:braking?0:car.speed<speed?.85:0,brake:yielding || slowing || braking&&!reverse?1:0};
    if(reverse && !yielding)reverse--;
  }
  throw new Error('Road trip stalled before '+key+' at waypoint '+waypoint+' '+JSON.stringify(path[waypoint])+' '+describe(s));
}
export function* playStoryBeat(s:GameState,route:Route):Inputs {
  const before=s.story.stage;
  if (before==='done')return;
  const owner=relayOwner(s.story);
  if(owner&&owner!==s.protagonists.active){
    for(let i=0;i<120&&Math.abs(activeVehicle(s)?.speed??0)>.65;i++)yield {brake:1};
    yield* press();
    requirePlay(s.protagonists.active===owner,'Driver handoff failed: '+s.wanted.phase+' / '+(s.events.at(-1)?.text??''),s);
  }
  let key=storyStops(s.story)[0];
  switch(before){
    case 'm06_choice': key=route==='mercer'?'order':'lease';break;
    case 'm07_priority':key=route==='mercer'?'singerSlip':'workerSlip';break;
    case 'm07_pick': if (!s.story.fares)key=route==='mercer'?'nia':'kit';break;
    case 'm09_rack': key=route==='mercer'?'key':'ticket';break;
    case 'm09_choice': key=route==='mercer'?'niaDoor':'selDoor';break;
    case 'm10_bell':key='bell';break;
    case 'm10_anchor':key='anchor';break;
  }
  if (before==='m07_pick'||before==='m09_pick') yield* roadStop(s,key,true);
  else if (before==='m06_stock' || before==='m06_drive' || before==='m07_ride' && key==='garage') yield* driveDelivery(s,key);
  else if (before==='m07_ride'||before==='m09_ride') yield* roadStop(s,key,false);
  else if(before==='m06_freight') {yield* enter(s,s.vehicles.find(v=>v.id===SUPPLIER_TRUCK)!);yield* wait(2);}
  else if(before==='m08_escape') {
    yield* wait(12);
    requirePlay(s.wanted.tier===2 && s.vehicles.some(v=>v.role==='police'),'No responding Blue Room units',s);
    markOnFoot(s,PLACES.receiving);
    for(let i=0;i<2400 && s.story.stage===before;i++)yield {};
  } else if(before==='m06_hold'||before==='m06_keys'||before==='m09_fight') {
    yield* wait(3);
    requirePlay(actors(s).length>0,'Combatants did not spawn',s);
    yield* fight(s);
    if (before==='m06_keys')yield* enter(s,s.vehicles.find(v=>v.id===REPO_CAR)!);
    yield* wait(5);
  } else {
    yield* leaveCar(s);
    markOnFoot(s,PLACES[key]);
    if (before==='m10_bell') {
      markOnFoot(s,PLACES.wheel); yield* press();
      requirePlay(s.story.stage===before,'Wrong evidence accepted',s);markOnFoot(s,PLACES.bell);
    }
    yield* wait(2);
    requirePlay(interactionPrompt(s,WORLD),'No story interaction at '+key,s);
    yield* press();
  }
  requirePlay(s.story.stage!==before,'Story beat did not advance at '+key,s);
}
