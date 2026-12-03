import { PLACES, REPO_CAR, SUPPLIER_TRUCK, dist, storyStops, type PlaceId } from '../../game/people-like-us';
import { clearFootSegment } from '../../game/core/foot-navigation';
import { activeVehicle, interactionPrompt } from '../../game/core/simulation';
import type { GameInput, GameState, Vec2, VehicleState } from '../../game/core/types';
import { vehicleContact, vehicleObstacleContact } from '../../game/core/vehicle-footprint';
import { findStreetRoute } from '../../game/navigation';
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
  const car=activeVehicle(s)??s.vehicles.find(v=>v.id==='m01-recovery')!;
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
/** Follow the actual atlas streets under the ordinary player steering, throttle and brake. */
export function* driveDelivery(s:GameState,key:PlaceId):Inputs {
  const car=activeVehicle(s), stop=PLACES[key];
  requirePlay(car,'Expected the job vehicle',s);
  const stage=s.story.stage, path=findStreetRoute(car,stop,WORLD);
  requirePlay(path.length>1,'Atlas has no road route to '+key,s);
  let waypoint=1, slow=0, reverse=0;
  for(let frame=0;frame<16500;frame++) {
    if (frame%60===0) slow=frame>80 && Math.abs(car.speed)<.5?slow+1:0;
    if(slow>1 && !reverse){reverse=60;slow=0;}
    while(waypoint<path.length-1 && dist(car,path[waypoint])<5)waypoint++;
    const next=path[waypoint], gap=dist(car,stop);
    const relative=Math.atan2(next.x-car.x,car.z-next.z)-car.heading;
    const turn=Math.atan2(Math.sin(relative),Math.cos(relative));
    const braking=gap<7.3 && clearFootSegment(car,stop,WORLD,.12);
    const speed=Math.max(3,Math.min(15,15-Math.abs(turn)*6));
    const steer=Math.max(-1,Math.min(1,turn*1.7));
    if (gap<8.9 && Math.abs(car.speed)<2 && /Unload|Hand over the Meridian|Let your passenger out/.test(interactionPrompt(s,WORLD)??'')) {
      yield* press();
      if (s.story.stage!==stage) return;
      for(let i=0;i<30;i++)yield {throttle:-.55,steer:.4};
      continue;
    }
    requirePlay(car.health>0 && !s.recoveryTimer,'Vehicle lost on the trip to '+key,s);
    yield {steer:reverse?-steer:steer,throttle:reverse?-.8:braking?0:car.speed<speed?.85:0,brake:braking&&!reverse?1:0};
    if(reverse)reverse--;
  }
  throw new Error('Road trip stalled before '+key+' at waypoint '+waypoint+' '+JSON.stringify(path[waypoint])+' '+describe(s));
}
export function* playStoryBeat(s:GameState,route:Route):Inputs {
  const before=s.story.stage;
  if (before==='done')return;
  let key=storyStops(s.story)[0];
  switch(before){
    case 'm06_choice': key=route==='mercer'?'order':'lease';break;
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
