import { inheritRegionalAccess } from '../regions/world';
import { highView, isBoardingHigh } from './high-water';
import { PLACES } from '../regions/chapter';
import { LOW_WARD_CLINIC_CURB } from '../city-content';
import { DOCK, RATE_STAGES, WATCH_POSTS, isCrownWatch, freightValue, gateStops, newRate, rateAvailable, yardFloorFor, type DockStop, type Gate, type RateStage } from '../retaliation-rate';
import { atDockThreshold, YARD, YARD_RAILS } from '../m11-yard';
import { clearFootSegment, FOOT_RADIUS } from './foot-navigation';
import { distanceToVehicle, pointVehicleContact } from './vehicle-footprint';
import { streetLineOfSight } from './street-senses';
import { createActor } from './actors';
import { applyPlayerDamage } from './combat';
import { WEAPONS } from '../weapon-catalog';
import type { NightPropView, NightView } from './night-work';
import type { Collider, GameEvent, GameState, Objective, Vec2, VehicleState, WorldDefinition } from './types';
import { findStreetRoute, worldCollisionIndex, type WorldCollisionIndex } from '../navigation';

/** Stay in the vehicle lane until the truck can pull alongside the clinic. */
export function clinicDeliveryRoute(s:GameState, from:Vec2, to:Vec2, world:WorldDefinition) {
  if (s.retaliation?.stage!=='clinic' || s.player.vehicleId!==YARD.truck.id ||
      distance(to,LOW_WARD_CLINIC_CURB)>.1) return;
  if (distance(from,to)<12) return findStreetRoute(from,to,world);
  const approach={x:to.x+(from.x>=to.x?16:-16),z:-240};
  const road=findStreetRoute(from,approach,world);
  return road.length ? [...road,to] : [];
}

const FREIGHT_EXCHANGE_CURB={x:DOCK.exchange.x,z:-324};

interface RateHooks {
  capture():void;
  truck():VehicleState;
  enterTruck(truck:VehicleState):void;
  yard():void;
  pursuit():void;
  damage(car:VehicleState, amount:number, source:Vec2):void;
  emit(key:string, extra?:Partial<GameEvent>):void;
  reward(id:string, amount:number):boolean;
}
const distance=(a:Vec2,b:Vec2)=>Math.hypot(a.x-b.x,a.z-b.z);
const carOf=(s:GameState)=>s.vehicles.find(v=>v.id===s.player.vehicleId);
const inTruck=(s:GameState)=>s.player.vehicleId===YARD.truck.id;
const open=(s:GameState)=>rateAvailable(s) && !s.city.active && !s.businesses?.active && !s.night.active && !s.safehouse.inside && !s.sideJob.active;
const stageOf=(s:GameState)=>s.retaliation?.stage??'meeting';
const onCrownProperty = (p:Vec2) => p.x>=DOCK.meeting.x-4 && p.x<=232 && p.z>=11 && p.z<=DOCK.south.z+3;

function issueCrewArms(s:GameState){
  for(const id of ['sawn-off','heavy-pistol'] as const){
    const ammo=s.combat.ammo[id], spec=WEAPONS[id];
    ammo.magazine=Math.max(ammo.magazine,spec.magazineSize);
    ammo.reserve=Math.max(ammo.reserve,spec.startingReserve);
  }
}

export function yardWatch(s:GameState,w:WorldDefinition,h:RateHooks){
  const q=s.retaliation!;
  for(const post of WATCH_POSTS){
    let guard=s.peds.find(p=>p.id===post.id);
    if(!guard){
      guard=createActor(post.id,'incident-hostile',post,-Math.PI/2);
      s.peds.push(guard);
    }
    if(!q.alarm || guard.health<=0 || guard.stunTimer>0 || s.recoveryTimer>0)continue;
    const car=carOf(s), target=car??s.player, range=distance(guard,target);
    if(guard.mode==='windup'){
      if(guard.actionTimer>0)continue;
      const aim=guard.lastKnown, dx=target.x-guard.x,dz=target.z-guard.z;
      const hit=distance(aim,target)<(car?2:1) && s.foot.dodgeTimer<=0 && streetLineOfSight(s,guard,target,w);
      h.emit('m11_pursuer_shot',{x:guard.x,z:guard.z,shot:{weapon:'sidearm',fromX:guard.x,fromZ:guard.z,
        toX:aim.x,toZ:aim.z,hitKind:hit?(car?'metal':'flesh'):'concrete'}});
      if(hit && car)h.damage(car,3.2,guard);
      else if(hit && s.player.damageCooldown<=0){
        const damage=applyPlayerDamage(s,8);s.player.damageCooldown=.55;
        h.emit('damage_impact',{x:target.x,z:target.z,value:damage,impact:{source:'firearm',targetKind:'player',targetId:'player',
          instigatorId:guard.id,directionX:dx/Math.max(range,1),directionZ:dz/Math.max(range,1),damage,fatal:s.player.health<=0,strength:.35}});
      }
      guard.mode='waiting';guard.attackCooldown=3.4;
    }else if(range<25 && guard.attackCooldown<=0 && streetLineOfSight(s,guard,target,w)){
      guard.heading=Math.atan2(target.x-guard.x,guard.z-target.z);
      guard.lastKnown={x:target.x,z:target.z};guard.mode='windup';guard.actionTimer=1.2;
    }
  }
}

/** Use the actual pedestrian opening in the M03 fence, including its welded return variant. */
export function constrainSouthGate(s:GameState,oldZ:number){
  const q=s.retaliation, p=s.player;
  if(!q || !['gate','cab','taking'].includes(q.stage) || q.gate==='south' && s.campaign.m03Approach==='quiet')return;
  if(Math.abs(p.x-DOCK.south.x)>1.85 || Math.abs(p.z-69)>.86)return;
  p.z=oldZ>=69?69.86:68.14;
}
const steps:Record<RateStage,[string,string,DockStop]> = {
  meeting:['Meet Inez','East Quay, outside the Crown yard.','meeting'],
  terms:['Take the job','Unsigned release. Artie has marked lot four for Kian.','terms'],
  gate:['Get Mara inside','Use the shift entrance or signal Artie at the front.','staffed'],
  cab:['Take the Crown truck','Lot four is in the east loading bay.','cab'],
  taking:['Pull out of the bay','Head west off the dock.','threshold'],
  yard:['Get the truck out','West gate.','cab'],
  shops:['Take Canal Street','Drive the Crown truck past the shuttered shops.','shops'],
  clinic:['Stop at the clinic','Pull up beside Luis.','clinic'],
  exchange:['Deliver lot four','Park the truck beside Roz.','exchange'],
  books:['Settle lot four','Both dockers are off the rota. Pay them now or give them a stake.','wages'],
  done:['Retaliation Rate','Lot four settled.','exchange'],
};
export function rateObjective(s:GameState):Objective|null {
  if(!open(s) || stageOf(s)==='done') return null;
  if(stageOf(s)==='meeting' && (s.trackHome || s.city.trackedContractId || s.county.ride || s.county.work))return null;
  const stage=stageOf(s), [title,detail,key]=steps[stage];
  const truck=s.vehicles.find(v=>v.id===YARD.truck.id);
  const drivingLeg=['taking','shops','clinic','exchange'].includes(stage);
  const progress=RATE_STAGES.indexOf(stage)/(RATE_STAGES.length-1);
  if(drivingLeg && truck && !inTruck(s))return {title:'Get back in the Crown truck',detail:'Lot four stays with the truck.',target:truck,label:DOCK.cab.label,progress};
  if(stage==='clinic' && s.wanted.phase!=='clear'){
    const crown = s.retaliation?.alarm && !s.retaliation.escaped;
    return {title:'Lose the tail',detail:crown?'Keep Crown away from the clinic.':'Keep the police away from Luis.',
      target:null,label:crown?'CROWN PURSUIT':'POLICE PURSUIT',progress};
  }
  const alternative:readonly DockStop[]=stage==='gate' ? gateStops(s) : stage==='books' ? ['wages','lease'] : [key];
  const nearest=alternative.reduce<DockStop>((best,k)=>distance(s.player,DOCK[k])<distance(s.player,DOCK[best])?k:best,alternative[0]);
  return {title,detail,target:stage==='cab' && truck?truck:stage==='clinic'?LOW_WARD_CLINIC_CURB:stage==='exchange'?FREIGHT_EXCHANGE_CURB:DOCK[nearest],label:DOCK[nearest].label,progress};
}
function availableStop(s:GameState,w:WorldDefinition):DockStop|undefined {
  if(!open(s))return;
  const stage=stageOf(s), car=carOf(s), pos=car??s.player;
  if(stage==='gate' && !car) return gateStops(s).find(k=>distance(pos,DOCK[k])<3.6);
  if(stage==='books' && !car){
    const nearest=distance(pos,DOCK.wages)<=distance(pos,DOCK.lease)?'wages':'lease';
    // Keep Use on a settlement choice all the way between the two tables.
    if(distance(pos,DOCK[nearest])<=distance(DOCK.wages,DOCK.lease)/2+FOOT_RADIUS)return nearest;
  }
  if((stage==='clinic'||stage==='exchange') && inTruck(s) && Math.abs(car!.speed)<2.8 && distance(pos,DOCK[stage])<12) return stage;
  if((stage==='meeting'||stage==='terms') && !car && distance(pos,DOCK[stage])<3.8) return stage;
  if(stage==='cab' && !car){
    const truck=s.vehicles.find(v=>v.id===YARD.truck.id);
    if(truck && truck.health>0 && truck.speed<5 && distanceToVehicle(pos,truck)<3.8 &&
      clearFootSegment(pos,truck,rateCollisionWorld(s,w),.1))return 'cab';
  }
}
export function ratePrompt(s:GameState,w:WorldDefinition):string|null {
  const k=availableStop(s,w); if(!k)return null;
  switch(k){
    case 'meeting': return 'Meet Inez';
    case 'terms': return 'Take the truck without a release';
    case 'staffed': return 'Ask the watchman to let you in';
    case 'south': return 'Release the service latch';
    case 'front': return 'Signal Artie · raise the alarm';
    case 'cab': return 'Take the wheel';
    case 'clinic': return s.wanted.phase==='clear'?'Check on the night shift':'Lose the tail';
    case 'exchange': return 'Unload lot four';
    case 'wages': return 'Split $'+freightValue(s.retaliation!)+' between the dockers';
    case 'lease': return 'Put $'+freightValue(s.retaliation!)+' on their lease';
    default: return null;
  }
}
function checkpoint(h:RateHooks){h.capture();h.emit('m11_checkpoint');}
function settlementFooting(s:GameState,w:WorldDefinition):Vec2|undefined {
  const world=rateCollisionWorld(s,w);
  for(const desk of [DOCK.wages,DOCK.lease]){
    for(const radius of [1.9,2.6]){
      for(let i=0;i<8;i++){
        const heading=i*Math.PI/4;
        const p={x:desk.x+Math.sin(heading)*radius,z:desk.z+Math.cos(heading)*radius};
        if(clearFootSegment(p,p,world,FOOT_RADIUS+.15) &&
          s.vehicles.every(car=>!pointVehicleContact(p,FOOT_RADIUS+.3,car)) &&
          s.peds.every(actor=>actor.vehicleId || distance(p,actor)>1.4) &&
          s.crowd.every(actor=>distance(p,actor)>1.4))return p;
      }
    }
  }
}
function gate(s:GameState,choice:Gate,h:RateHooks){
  const q=s.retaliation!;
  q.gate=choice;q.alarm=choice==='front';q.recognized=choice==='staffed';q.stage='cab';
  const kianRide=carOf(s);
  if(kianRide)kianRide.driver=null;
  Object.assign(s.player,q.maraWait,{vehicleId:null,moving:false,sprinting:false});
  h.truck();
  if(choice==='staffed')h.emit('m11_gate');
  if(choice==='front'){issueCrewArms(s);h.emit('m11_alarm');}
  checkpoint(h);
}
export function useRate(s:GameState,w:WorldDefinition,h:RateHooks):boolean {
  const k=availableStop(s,w);if(!k)return false;
  const q=s.retaliation??=newRate();
  switch(k){
    case 'meeting': q.stage='terms';h.emit('m11_terms');break;
    case 'terms':
      q.maraWait={x:s.player.x,z:s.player.z};q.stage='gate';
      Object.assign(s.player,{x:166,z:55,heading:0,moving:false,sprinting:false});
      break;
    case 'south':case 'staffed':case 'front':gate(s,k,h);return true;
    case 'cab': h.enterTruck(h.truck());return true;
    case 'clinic':
      if(s.wanted.phase!=='clear')return true;
      q.stage='exchange';h.emit('m11_clinic');break;
    case 'exchange': {
      q.stage='books';
      const stand=settlementFooting(s,w);
      if(!stand){
        q.stage='exchange';
        h.emit('m11_notice',{text:'The tables are blocked. Pull the truck forward and unload beside Roz.'});
        return true;
      }
      const truck=h.truck();truck.driver=null;truck.speed=truck.vx=truck.vz=0;
      const desk=distance(stand,DOCK.wages)<=distance(stand,DOCK.lease)?DOCK.wages:DOCK.lease;
      Object.assign(s.player,stand,{vehicleId:null,heading:Math.atan2(desk.x-stand.x,stand.z-desk.z),moving:false,sprinting:false});
      break;
    }
    case 'wages':case 'lease':
      if(!h.reward('m11_pay',0))return true;
      q.share=k;q.stage='done';q.handedBack=false;s.stats.completedJobs++;
      h.emit('m11_'+k,{value:freightValue(q)});break;
    default:return false;
  }
  checkpoint(h);return true;
}
export function rateImpact(s:GameState,hit:GameEvent['impact'],at:Vec2){
  const q=s.retaliation;
  if(!q || !hit || hit.damage<=0 || hit.instigatorId!=='player'&&hit.instigatorId!==s.player.vehicleId ||
      !['civilian','npc'].includes(hit.targetKind) || !['gate','cab','taking','yard','shops','clinic'].includes(q.stage))return;
  if((q.stage==='gate'||q.stage==='cab'||q.stage==='taking') && !onCrownProperty(at) && !isCrownWatch(hit.targetId))return;
  if(!q.hurt.includes(hit.targetId) && q.hurt.length<128) q.hurt.push(hit.targetId);
}
export function stepRate(s:GameState,w:WorldDefinition,h:RateHooks){
  if(!open(s)||s.recoveryTimer>0)return;
  // Inez speaks within earshot. Taking the job still needs a deliberate input at the release.
  if(stageOf(s)==='meeting' && !s.player.vehicleId && distance(s.player,DOCK.meeting)<4){
    (s.retaliation??=newRate()).stage='terms';h.emit('m11_terms');checkpoint(h);return;
  }
  const q=s.retaliation;if(!q)return;
  if(q.stage==='done'){
    if(q.handedBack===false && s.player.vehicleId){q.handedBack=true;checkpoint(h);}
    return;
  }
  if(q.stage==='gate'||q.stage==='cab'||q.stage==='taking')yardWatch(s,w,h);
  const localAlarm=onCrownProperty(s.player) && (q.hurt.length>0 || s.wanted.phase!=='clear' && onCrownProperty(s.wanted.lastKnown));
  if(q.stage==='gate' && localAlarm){gate(s,'front',h);return;}
  if((q.stage==='cab'||q.stage==='taking') && !q.alarm && localAlarm){
    q.alarm=true;issueCrewArms(s);h.emit('m11_alarm');checkpoint(h);
  }
  const truck=s.vehicles.find(v=>v.id===YARD.truck.id);
  if(['cab','taking','shops','clinic','exchange'].includes(q.stage) && (!truck||truck.health<=0)){
    s.recoveryTimer=1.6;s.recoveryReason='m11_truck';h.emit('m11_notice',{text:'The freight truck is disabled. Returning to the last handoff.'});return;
  }
  if(q.stage==='taking' && inTruck(s) && atDockThreshold(truck!) && truck!.previous.x>=DOCK.threshold.x){
    q.stage='yard';checkpoint(h);h.yard();h.emit('m11_radio');return;
  }
  if(q.stage==='shops' && inTruck(s) && distance(truck!,DOCK.shops)<19){
    q.stage='clinic';checkpoint(h);
  }
  if(q.alarm && (q.stage==='shops'||q.stage==='clinic') && inTruck(s) && s.tick%132===0 && s.wanted.phase==='pursuit'){
    const tail=s.vehicles.find(v=>v.role==='police'&&v.driver==='police'&&distance(v,truck!)<38&&streetLineOfSight(s,v,truck!,w));
    if(tail){
      const hit=s.tick%396===0, to=hit?truck!:{x:truck!.x+3.8,z:truck!.z-2};
      h.emit('m11_pursuer_shot',{x:tail.x,z:tail.z,shot:{weapon:'sidearm',fromX:tail.x,fromZ:tail.z,toX:to.x,toZ:to.z,hitKind:hit?'metal':'concrete'}});
      if(hit)h.damage(truck!,3.2,tail);
    }
  }
}
export function finishRateYard(s:GameState,h:RateHooks){
  const q=s.retaliation,y=s.yard;if(!q||!y?.outcome)return;
  // A wrecked rig or a downed lead returns to the dock threshold checkpoint through the street recovery.
  if(y.outcome==='disabled'||y.outcome==='hurt'){
    s.yard=undefined;s.recoveryTimer=1.5;s.recoveryReason=y.outcome==='hurt'?'hurt':'m11_yard';return;
  }
  q.lane=y.outcome;q.cargo=y.pallet.condition;q.crewAboard=y.crew.filter(m=>m.actor.vehicleId).length;
  q.yardFloor={x:y.pallet.x,z:y.pallet.z,heading:y.pallet.heading,clear:y.clear};
  y.truck.driver='player';y.lift.driver=null;s.player.vehicleId=y.truck.id;
  q.stage='shops';s.yard=undefined;
  s.peds=s.peds.filter(p=>!p.id.startsWith('m11-watch-'));
  if(q.alarm)h.pursuit();
  checkpoint(h);
}
export function rateView(s:GameState):NightView|null {
  if(!rateAvailable(s))return null;
  const q=s.retaliation,stage=stageOf(s), props:NightPropView[]=[];
  const add=(key:DockStop,status:NightPropView['status']='target',label=DOCK[key].label as string,dx=0,dz=0,kind=DOCK[key].kind as NightPropView['kind'])=>{
    props.push({id:`m11-${key}-${kind}-${dx}-${dz}`,kind,label,status,x:DOCK[key].x+dx,z:DOCK[key].z+dz});
  };
  if(stage==='meeting'||stage==='terms'){
    add('meeting',stage==='meeting'?'target':'idle');add('terms',stage==='terms'?'target':'idle');
    add('meeting','idle','Artie',3.2,2);add('meeting','idle','Roz',1,3.3);add('meeting','idle','Kian',4,-3);
  }
  if(stage==='gate'||stage==='cab'||stage==='taking'){
    for(const k of gateStops(s))add(k,stage==='gate'?'choice':'idle');
    if(s.campaign.m03Approach!=='quiet'){add('south','idle','WELDED · CROWN SECURITY');add('south','idle','Floodlight',2,-1,'lamp');}
    if(stage==='gate'&&q)props.push({id:'mara-waits',kind:'contact',label:'Mara',status:'idle',...q.maraWait});
    if(q?.gate && stage!=='gate'){
      add(q.gate,'idle','Kian',2,-1,'contact');
      const latch=props.find(p=>p.kind==='gate' && p.x===DOCK[q.gate!].x && p.z===DOCK[q.gate!].z);
      if(latch)latch.progress=1;
    }
    // Put the work light beside the bay, outside the truck's body and departure line.
    if(stage==='cab')add('cab','target',DOCK.cab.label,0,-3.4);
    if(stage==='taking')add('threshold','target',DOCK.threshold.label,0,-3.4);
  }
  if(q?.lane){
    for(const off of [-12,-5,4])add('shops','idle','',off,-14,'shutter');
    add('clinic',stage==='clinic'?'target':'idle');
    add('clinic','idle','Luis',2,0,'contact');add('clinic','idle','Reva',-2,2,'contact');
    if(q.alarm)add('clinic','idle','Crown shift',4,2,'stretcher');
    if(q.hurt.some(id=>!id.startsWith('m11-watch-')))add('clinic','idle','Emergency admission',-4,2,'stretcher');
  }
  if(stage==='exchange'||stage==='books'||stage==='done'){
    add('exchange',stage==='exchange'?'target':'idle');add('exchange','idle','Return lot four',-3,-2,'crate');
    if(stage==='books'){add('wages','choice');add('lease','choice');}
    if(stage==='done')add('lease','idle',q!.share==='lease'?'Ledger · two worker claims':'Paid · two wage envelopes');
  }
  return {id:'m11',title:'Retaliation Rate',phase:steps[stage][0],progress:RATE_STAGES.indexOf(stage)/10,accent:0xe6b965,props};
}

// Floor dimensions of the authored Crown scene pieces in render/night-props.
// Objective rings, signs and route paint occupy no floor space.
const dockFootprints: Partial<Record<NightPropView['kind'], readonly [number, number, number]>> = {
  citymodel:[4.65,3.05,2.4],dinner:[3.5,1.8,1.4],carbon:[1.82,1.18,1.2],broadcastcase:[1.34,.92,.9],coatrack:[1.5,.9,1.9],console:[1.5,1,1.6],phone:[1.1,.8,2.4],
  contact: [.84, .66, 1.78], invoice: [1.87, 1.14, 1.12], bell: [1.2, .93, 1.7],
  lamp: [.72, .84, 2.5], cashbox: [1.52, .99, .65], crate: [1.73, 1.58, 1.21],
  stretcher: [1.17, 2.55, 1.28], shutter: [3.47, .58, 2.8],
};

/** The clinic, freight desk and motor pool remain on the street in later chapters. */
export function freightStreetProps(dock:NightView|null, high:NightView|null):NightPropView[]{
  return [...(dock?.props??[]),...(high?.props??[])];
}
const dockWorlds = new WeakMap<GameState, {source: WorldDefinition; baseIndex: WorldCollisionIndex; scene: string; world: WorldDefinition}>();
export function rateCollisionWorld(s: GameState, world: WorldDefinition): WorldDefinition {
  if (!rateAvailable(s)) return world;
  const q = s.retaliation;
  const floor=yardFloorFor(q);
  const scene = [stageOf(s),s.regional?.beat,s.highWater?.beat,s.highWater?.kitAt?.x,s.highWater?.kitAt?.z,isBoardingHigh(s),s.crownAccess?.kian,s.crownAccess?.support,s.crownAccess?.executive,s.crownAccess?.ticket, q?.gate, s.campaign.m03Approach, q?.alarm, q?.lane, q?.share,
    q?.hurt.some(id => !isCrownWatch(id)), q?.maraWait.x, q?.maraWait.z, floor?.x,floor?.z,floor?.heading].join('|');
  const cached = dockWorlds.get(s);
  if (cached && world === cached.world) world = cached.source;
  const baseIndex = worldCollisionIndex(world);
  if (cached?.baseIndex === baseIndex && cached.scene === scene) return cached.world;
  const boxes: Collider[] = [];
  const regional=s.regional?.beat;
  if(regional&&['approach','satchel','winch','rescue','escape','driveby'].includes(regional)){
    const moved=regional==='rescue'||regional==='escape'||regional==='driveby';
    boxes.push({id:'regional-yard-wreck',x:PLACES.worker.x+4.8-(moved?1.7:0),z:PLACES.worker.z-2.4,width:2.6,depth:4.1,height:1.4},
      {id:'regional-yard-beam',x:PLACES.worker.x+1.7+(moved?1.8:0),z:PLACES.worker.z+(moved?.8:0),width:1.3,depth:4,height:.86});
  }
  if(floor){
    boxes.push(...YARD_RAILS);
    // While the lift is operating, stepYard moves the load and tests its oriented footprint.
    if(!s.yard && q?.stage!=='yard'){
      const cos=Math.abs(Math.cos(floor.heading)),sin=Math.abs(Math.sin(floor.heading));
      boxes.push({id:'m11-parked-pallet',x:floor.x,z:floor.z,
        width:YARD.pallet.width*cos+YARD.pallet.length*sin,
        depth:YARD.pallet.length*cos+YARD.pallet.width*sin,height:1.25});
    }
  }
  for (const p of freightStreetProps(rateView(s),highView(s))) {
    const box = (part: string, dx: number, width: number, depth: number, height: number) =>
      boxes.push({id: p.id + part, x: p.x + dx, z: p.z, width, depth, height});
    if(p.kind==='dispatchroom'){
      boxes.push({id:p.id+'-rear',x:p.x,z:p.z-2.6,width:13,depth:.30,height:2.45});
      for(const side of [-1,1])boxes.push({id:p.id+'-side'+side,x:p.x+side*6.35,z:p.z+1.1,width:.28,depth:7.6,height:1.44});
    }else if (p.kind === 'gate') {
      box('-hinge', -1.6, .68, .72, 1.46);
      box('-catch', 1.67, .15, .21, 1.01);
      if (!p.progress) box('-arm', 0, 3.44, .25, 1.45);
    } else {
      const footprint = dockFootprints[p.kind];
      if (footprint) box('', 0, ...footprint);
    }
  }
  // Navigation can reuse its spatial index only when every individual collider is immutable.
  for (const box of boxes) Object.freeze(box);
  const physical = boxes.length ? Object.freeze({...world, obstacles: Object.freeze([...world.obstacles, ...boxes]) as Collider[]}) : world;
  inheritRegionalAccess(world,physical);
  dockWorlds.set(s, {source:world, baseIndex, scene, world:physical});
  return physical;
}
