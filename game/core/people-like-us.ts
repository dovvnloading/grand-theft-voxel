import { PEOPLE_JOBS, PLACES, REPO_CAR, SUPPLIER_TRUCK, STAGES, dist, passenger, relayCurb, relayOwner, storyBusy, storyJob, storyStops, type JobId, type PlaceId, type StoryStage, type PeopleScene } from '../people-like-us';
import { gripMercerJack, holdsMercerJack, mercerHandle, mercerLaneOpen, mercerLaneProps, releaseMercerJack } from './mercer-lane';
import { fridayBusy, fridayDue } from '../friday-list';
import { resolveVehicleModel } from '../vehicle-catalog';
import { TEST_DONE } from '../siren-test';
import { courtesyDebrief } from './mission05';
import { createActor, walkTo, type ActorEmit } from './actors';
import { fight, setFightingStyle } from './night-combat';
import { applyPlayerDamage, hasCombatStatus } from './combat';
import { clearFootSegment } from './foot-navigation';
import { pointVehicleContact, vehicleExitPositions } from './vehicle-footprint';
import { repairVehicleDamage, vehicleNeedsRepair } from './vehicle-damage';
import { streetLineOfSight } from './street-senses';
import type { GameState, NpcState, Objective, Vec2, VehicleState, WorldDefinition } from './types';
import type { NightView, NightPropView } from './night-work';

interface Hooks {
  checkpoint(): void;
  reward(id: string, cash: number): boolean;
  emit: ActorEmit;
  pursuit(): void;
  handOver(): boolean;
  relay(): boolean;
  relayCars(): void;
  placeVehicle(id:typeof REPO_CAR | typeof SUPPLIER_TRUCK): VehicleState | undefined;
}
interface Scene {
  stage: StoryStage;
  spawned: boolean;
  work: number;
  target?: Vec2;
  /** side: the door being approached; best/stalled measure progress toward it; tried counts door switches. */
  boarding?: {stop:PlaceId; car:string; side?: number; best?: number; stalled?: number; tried?: number};
}
const scenes = new WeakMap<GameState,Scene>();
const id = (name:string) => 'story-' + name;
const CAST = {
  nia: {name:'Nia Vale',color:0xb67b9b,behavior:'local'},
  kit: {name:'Kit',color:0x997450,behavior:'local'},
  guest: {name:'Vera',color:0x4a7e7e,behavior:'local'},
  lou: {name:'Lou',color:0xd2a65b,behavior:'local'},
  watch: {name:'Crown lookout',color:0x657264,behavior:'quick'},
  porter: {name:'Crown enforcer',color:0x6b5945,behavior:'bruiser'},
  clerk: {name:'Crown guard',color:0x526c7a,behavior:'quick'},
  foreman: {name:'Crown watch',color:0x576577,behavior:'bruiser'},
  guard: {name:'Door muscle',color:0x423345,behavior:'bruiser'},
  collector: {name:'Collector',color:0x705249,behavior:'quick'},
} as const;
type CastId = keyof typeof CAST;
export function storyActor(actorId:string) {
  const key=actorId.replace(/^story-(?:arrival-)?/,'');
  return key!==actorId && Object.hasOwn(CAST,key)?CAST[key as CastId]:undefined;
}
const arrivals=new WeakMap<NpcState,{at:Vec2;until:number}>();
function leavePassenger(s:GameState,who:'nia'|'kit'|'guest',at:Vec2,car:VehicleState,w:WorldDefinition,h:Hooks) {
  const exits=vehicleExitPositions(car,2.7,4).filter(p=>clearFootSegment(car,p,w,.12));
  const door=exits.sort((a,b)=>dist(a,at)-dist(b,at))[0]??at;
  const rider=createActor(id('arrival-'+who),'incident-local',door,car.heading);
  rider.mode='following';s.peds.push(rider);arrivals.set(rider,{at,until:s.time+8});
  h.emit('vehicle','story_passenger_door',{x:car.x,z:car.z});
}
function stepArrivals(s:GameState,w:WorldDefinition,dt:number) {
  for(const a of s.peds) {
    const walk=arrivals.get(a);
    if (!walk || a.health<=0) continue;
    if (s.time>=walk.until) {s.peds=s.peds.filter(p=>p!==a);continue;}
    walkTo(a,walk.at,2.8,dt,s,w,.5);
  }
}
const carBy = (s:GameState, key:string|null) => key ? s.vehicles.find(car=>car.id===key) : undefined;
const enemies = (s:GameState) => s.peds.filter(a=>a.id.startsWith('story-') && a.role === 'incident-hostile' && a.health > 0 && a.mode !== 'retreat');
const subject = (s:GameState, name:CastId) => s.peds.find(a=>a.id===id(name));
export function resetStoryScene(s:GameState) {
  scenes.delete(s);
  releaseMercerJack(s);
  s.peds = s.peds.filter(a=>!a.id.startsWith('story-'));
  s.combat.statuses = s.combat.statuses.filter(e=>!e.targetId.startsWith('story-'));
}
function spawn(s:GameState, name:CastId, p:Vec2, health:number, face:Vec2) {
  const cast=CAST[name];
  const a=createActor(id(name),cast.behavior === 'local'?'incident-local':'incident-hostile',p,Math.atan2(face.x-p.x,p.z-face.z));
  a.health=health; a.attackCooldown=1.2;
  a.mode=cast.behavior==='local'?'waiting':'chase';
  setFightingStyle(a,cast.behavior); s.peds.push(a);
}
export function storyVisible(s:GameState): boolean {
  return !fridayBusy(s) && !fridayDue(s) && s.mission.completed && s.campaign.courtesy==='done' && !courtesyDebrief(s) && !s.city.freeRoam &&
    !s.sideJob.active && !s.city.active && !s.businesses?.active && !s.night.active && !s.safehouse.inside && !s.county.ride && !s.county.work &&
    ['available','growers','buyer'].includes(s.county.stage) && s.campaign.testGate===TEST_DONE;
}
const doing = (s:GameState, stage:StoryStage) => s.story.stage===stage;
const onCarLeg = (s:GameState) => ['m06_drive','m06_stock','m07_ride','m09_ride'].includes(s.story.stage);
const boarding = (s:GameState) => doing(s,'m07_pick') || doing(s,'m09_pick');
function stopPosition(s:GameState, key:PlaceId):Vec2 {
  if (key==='truck') return carBy(s,SUPPLIER_TRUCK) ?? PLACES.truck;
  return key==='car' && doing(s,'m06_keys') ? carBy(s,REPO_CAR) ?? PLACES.car : PLACES[key];
}
function nearestStop(s:GameState):PlaceId|undefined {
  return storyStops(s.story).sort((a,b)=>dist(s.player,stopPosition(s,a))-dist(s.player,stopPosition(s,b)))[0];
}
export function storyObjective(s:GameState):Objective | null {
  if (!storyVisible(s) || s.story.stage==='done') return null;
  const stage=s.story.stage, [title,detail,progress]=STAGES[stage], job=PEOPLE_JOBS[storyJob(stage)!];
  const owner=relayOwner(s.story);
  if(stage==='m06_sign'&&owner!==s.protagonists.active)return {title:'Hand the sign to Kian',detail:'Park and switch. Kian is waiting at Mercer’s new counter on East Quay.',target:null,label:'M06 · EAST QUAY',progress};
  if(stage==='m06_meal'&&owner!==s.protagonists.active)return {title:'Return to Mara',detail:'The counter is open. Mara still has to settle with Inez.',target:null,label:'M06 · MERCER',progress};
  if(mercerLaneOpen(s)&&s.protagonists.active==='kian'){
    const cleared=s.story.palletTravel===1;
    return {title:cleared?'Give Mara the clear turn':holdsMercerJack(s)?'Push the pallet into the marked bay':'Take the pallet jack',
      detail:cleared?'Switch back to Mara for the delivery.':holdsMercerJack(s)?'Walk the handle south along the chalk stripe. You can let go at any time.':'Find the handle beside Kian’s consignment. Mara can also use the west approach.',
      target:cleared?null:mercerHandle(s),label:'M06 · MARKET RECEIVING',progress};
  }
  if(owner&&owner!==s.protagonists.active)return {
    title:owner==='kian'?'Hand Kit’s fare to Kian':'Return to Mara',
    detail:s.story.stage==='m07_coat'?'Both riders are home. Mara has the coat claim. Switch back to her for Nia’s lead.':
      owner==='kian'?'Park and switch to Kian. Kit asked for a ride to Reva’s garage.':'Park and switch to Mara for Nia’s ride to Saint Electric.',
    target:null,label:'M07 · DRIVER HANDOFF',progress};
  const ride=carBy(s,s.story.ride);
  if (onCarLeg(s) && ride && s.player.vehicleId!==ride.id)
    return {title:'Return to '+ride.name,detail:'Your ticket and its passenger or cargo stay with this vehicle. Take the driver’s seat to continue.',target:ride,label:ride.name,progress};
  let key=nearestStop(s);
  if (stage==='m10_bell') key='bell';
  if (stage==='m10_anchor') key='anchor';
  const marketHint=mercerLaneOpen(s)?(s.story.palletTravel===1?' Kian cleared the east turn.':' The west approach is open. Park and switch to Kian to clear the east turn.'):'';
  const pressure=doing(s,'m06_hold') ? ' Shutter '+Math.min(100,Math.round((scenes.get(s)?.work??0)*10))+'%.' : '';
  if (scenes.get(s)?.boarding) return {title:'Hold the car for your passenger',detail:'Keep the car stopped while your passenger reaches the door.',target:subjectRider(s)??s.player,label:'PASSENGER BOARDING',progress};
  const second=doing(s,'m07_pick') && s.story.fares===1;
  const assigned=doing(s,'m07_pick')&&s.story.first?passenger(s.story):null;
  return {title:assigned?(assigned==='kit'?'Collect Kit at Freight Exchange':'Collect Nia at the Palace'):second?'Collect the second passenger':title,
    detail:second?'The other pickup has no escort. Clear the door and pull up with a passenger seat.':assigned?(assigned==='kit'?'Reva left a wagon beside Freight Exchange. Pull up by Kit and let him board.':'Take a passenger car to Nia at the Palace stage door. Her escort is waiting.'):detail+pressure+marketHint,
    target:key?(s.player.vehicleId&&stage.startsWith('m07_')&&(key==='nia'||key==='kit'||key==='stageDoor'||key==='garage')?relayCurb(key):stopPosition(s,key)):null,label:key?PLACES[key].label.toUpperCase():job.title.toUpperCase(),progress};
}
function stopInReach(s:GameState,w:WorldDefinition) {
  const key=nearestStop(s);
  if (!key) return;
  const where=stopPosition(s,key), car=carBy(s,s.player.vehicleId);
  if (car && !(onCarLeg(s)||boarding(s))) return;
  if (dist(s.player,where)>(car?9:3.35) || !clearFootSegment(s.player,where,w,.12)) return;
  return key;
}
const subjectRider = (s:GameState) => s.peds.find(a=>['story-nia','story-kit','story-guest'].includes(a.id));
export function repoGuardHoldsKeys(s:GameState) {
  return doing(s,'m06_keys') && (!scenes.get(s)?.spawned || enemies(s).some(a=>a.id===id('guard')));
}
function canBoard(s:GameState,car:VehicleState|undefined) {
  return !!car && car.health>0 && Math.abs(car.speed)<2.2 && resolveVehicleModel(car).seats>1 && !enemies(s).length;
}
const interactText:Partial<Record<StoryStage,string>>={
  m06_offer:'Look at Vince’s chair',m06_supplier:'Stand with Lou',m06_repo:'Call in the Velvet lease',
  m06_sign:'Hang the night counter sign',m06_meal:'Settle with Inez',m07_offer:'Hear Sel’s offer',m07_coat:'Ask Nia about Lark',
  m08_offer:'Answer the room-six telephone',m08_slip:'Lift the pink slip',m08_record:'Hear the date on the receipt',
  m09_offer:'Speak to Sel and Nia',m09_claim:'Ask about the blue thread',m09_key:'Take Nia’s brass key',
  m10_offer:'Open the coat lining',m10_booth:'Lay out the schedule slips',m10_denny:'Hear Denny out',
};
const archivePlayed = new WeakMap<GameState,number>();
function neighborhoodService(s:GameState,w:WorldDefinition) {
  if (storyBusy(s) || s.wanted.phase!=='clear') return;
  const car=carBy(s,s.player.vehicleId);
  const near=(key:PlaceId,r:number)=>dist(s.player,PLACES[key])<=r && clearFootSegment(s.player,PLACES[key],w,.12);
  if (!car && s.player.health<100 && s.rewardLedger.includes('m06_pay') && near(s.story.mercer==='moved'?'counter':'diner',3.35)) {
    const cost=s.story.mercer==='moved'?12:0;
    return {id:'meal',cost,prompt:cost?'Mercer’s hot plate · $12':'Mercer’s hot plate · on the house'} as const;
  }
  if (car && vehicleNeedsRepair(car) && Math.abs(car.speed)<2.2 && s.rewardLedger.includes('m07_pay') && near('garage',9)) {
    const cost=s.story.first==='kit'?10:30;
    return {id:'repair',cost,prompt:'Reva’s garage · $'+cost} as const;
  }
  if (!car && s.story.stage==='done' && near('booth',3.35) && s.time>=(archivePlayed.get(s)??0))
    return {id:'archive',cost:0,prompt:'Play Ada’s Low Street archive tape'} as const;
}
export function storyPrompt(s:GameState,w:WorldDefinition):string|null {
  if (!storyVisible(s) || s.recoveryTimer>0) return null;
  const owner=relayOwner(s.story);
  if(owner&&owner!==s.protagonists.active)return owner==='kian'?(doing(s,'m06_sign')?'Hand the counter sign to Kian':'Hand the fare to Kian'):'Return to Mara';
  if(mercerLaneOpen(s)&&s.protagonists.active==='kian'){
    if(s.story.palletTravel===1)return 'Return to Mara';
    if(holdsMercerJack(s))return 'Let go of the pallet jack';
    const handle=mercerHandle(s);
    return !s.player.vehicleId&&dist(s.player,handle)<2.1&&clearFootSegment(s.player,handle,w,.22)?'Take the pallet jack':null;
  }
  const key=stopInReach(s,w); if (!key) return neighborhoodService(s,w)?.prompt ?? null;
  const car=carBy(s,s.player.vehicleId);
  if(doing(s,'m07_priority'))return key==='singerSlip'?'Give Nia the door escort · $70 extra':'Give Kit the door escort';
  if (boarding(s)) {
    if (!car || enemies(s).length) return null;
    if (scenes.get(s)?.boarding) return 'Hold for passenger';
    return resolveVehicleModel(car).seats<2?'Passenger needs a spare seat · exit':Math.abs(car.speed)>=2.2?null:'Pick up '+PLACES[key].label.split(' · ')[0];
  }
  if (onCarLeg(s)) return car?.id===s.story.ride && Math.abs(car!.speed)<2.2 ? (doing(s,'m06_drive')?'Hand over the Meridian':doing(s,'m06_stock')?'Unload Mercer’s stock':'Let your passenger out') : null;
  if (['m06_hold','m06_keys','m06_freight','m09_fight'].includes(s.story.stage)) return null;
  if (doing(s,'m09_rack')) return key==='ticket'?'Collect the numbered ticket':'Challenge the coat-check muscle';
  return interactText[s.story.stage] ?? PLACES[key].label;
}
function go(s:GameState,stage:StoryStage,h:Hooks,scene?:PeopleScene) {
  resetStoryScene(s); s.story.stage=stage;
  h.checkpoint(); h.emit('mission','story_checkpoint');
  if (scene) h.emit('dialogue',scene==='m07_started'?'m07_relay_offer':scene==='m07_kit'?'m07_kit_kian':scene);
}
function settle(s:GameState,job:JobId,amount:number,next:StoryStage,scene:PeopleScene,h:Hooks) {
  if (!h.reward(job+'_pay',amount)) return;
  s.stats.completedJobs++; s.story.ride=null;
  go(s,next,h,scene); h.emit('mission','story_passed',{ref:job,value:amount});
}
function begin(s:GameState,job:JobId,stage:StoryStage,h:Hooks) {
  s.night.offer=null;
  go(s,stage,h,(job+'_started') as PeopleScene);
  h.emit('mission','story_started',{ref:job});
}
function fail(s:GameState,h:Hooks,reason:string) {
  if (s.recoveryTimer>0) return;
  s.recoveryTimer=1.6; s.recoveryReason='contract_wrecked'; h.emit('recovery','story_failed',{text:reason});
}
export function useStory(s:GameState,w:WorldDefinition,h:Hooks):boolean {
  const prompt=storyPrompt(s,w); if (!prompt) return false;
  const owner=relayOwner(s.story);
  if(owner&&owner!==s.protagonists.active){h.relay();return true;}
  if(mercerLaneOpen(s)&&s.protagonists.active==='kian'){
    if(s.story.palletTravel===1)h.relay();
    else {gripMercerJack(s);h.checkpoint();h.emit('mission','story_checkpoint');}
    return true;
  }
  const key=stopInReach(s,w); const q=s.story, car=carBy(s,s.player.vehicleId);
  if (!key) {
    const service=neighborhoodService(s,w);
    if (!service) return false;
    if(s.player.cash<service.cost) { h.emit('mission','story_note',{text:'You need $'+service.cost+' for this stop.'}); return true; }
    if (service.id==='archive') { archivePlayed.set(s,s.time+15);h.emit('dialogue','m10_match');return true; }
    s.player.cash-=service.cost;
    if (service.id==='repair' && car) {car.health=100;repairVehicleDamage(car);} else s.player.health=100;
    h.checkpoint();h.emit('mission','story_checkpoint');h.emit('mission','story_service',{ref:service.id,text:service.id==='repair'?'Reva hands back the garage keys. Vehicle repaired.':'Kofi slides a hot plate across the counter. Health restored.'});
    return true;
  }
  if (boarding(s) && !canBoard(s,car)) return false;
  switch(q.stage) {
    case 'm06_offer':
      begin(s,'m06','m06_choice',h);
      h.emit('dialogue',s.campaign.m02Choice==='partner'?'m06_lou_partner':'m06_lou_cargo'); break;
    case 'm06_choice':
      q.mercer=key==='order'?'protected':'moved'; go(s,key==='order'?'m06_supplier':'m06_repo',h); break;
    case 'm06_supplier': {
      const truck=h.placeVehicle(SUPPLIER_TRUCK);
      if (!truck) { h.emit('mission','story_note',{text:'The loading lane is blocked. Clear the space beside the shutter.'}); break; }
      q.ride=truck.id; go(s,'m06_hold',h,'m06_defend'); break;
    }
    case 'm06_repo': {
      const target=h.placeVehicle(REPO_CAR);
      if (!target) { h.emit('mission','story_note',{text:'A car is blocking the Palace bay. Move it clear to release the Meridian.'}); break; }
      q.ride=target.id; go(s,'m06_keys',h,'m06_repo'); break;
    }
    case 'm06_stock': case 'm06_drive':
      if (!h.handOver()) {
        h.emit('mission','story_note',{text:'The driver’s door is blocked. Move a little within the return bay and stop.'});
        break;
      }
      q.ride=null; go(s,q.stage==='m06_drive'?'m06_sign':'m06_meal',h); break;
    case 'm06_sign': go(s,'m06_meal',h);h.emit('mission','story_note',{text:'Mercer’s sign is up on East Quay.'});break;
    case 'm06_meal': {
      const open=q.mercer==='protected';
      settle(s,'m06',open?340:720,'m07_offer',open?'m06_protected':'m06_shuttered',h); break;
    }
    case 'm07_offer': h.relayCars();begin(s,'m07','m07_priority',h); break;
    case 'm07_priority': q.first=key==='workerSlip'?'kit':'nia';go(s,'m07_pick',h);break;
    case 'm07_pick': case 'm09_pick': {
      if(q.stage==='m07_pick'&&!q.first&&key==='kit'){q.first='kit';h.relayCars();go(s,'m07_pick',h);break;}
      let sc=scenes.get(s);
      if (!sc) {sc={stage:q.stage,spawned:false,work:0};scenes.set(s,sc);}
      if (!sc.boarding) {
        sc.boarding={stop:key,car:car!.id};
        const r=createActor(id(key),'incident-local',PLACES[key],0);
        r.mode='following'; r.health=100; s.peds.push(r);
      }
      break;
    }
    case 'm07_ride': {
      const who=passenger(q);
      q.fares++; q.ride=null; go(s,q.fares===2?'m07_coat':'m07_pick',h);
      leavePassenger(s,who,PLACES[key],car!,w,h);
      h.emit('mission','story_note',{text:q.fares===1?'First passenger delivered under escort. One more pickup.':'Both passengers are safe. Nia has the coat-check key.'}); break;
    }
    case 'm07_coat': settle(s,'m07',q.first==='nia'?440:370,'m08_offer','m07_lead',h); break;
    case 'm08_offer': begin(s,'m08','m08_slip',h); break;
    case 'm08_slip': go(s,'m08_escape',h,'m08_tail'); h.pursuit(); break;
    case 'm08_record': settle(s,'m08',180,'m09_offer','m08_record',h); break;
    case 'm09_offer': begin(s,'m09','m09_pick',h); break;
    case 'm09_ride': q.ride=null; go(s,'m09_claim',h); leavePassenger(s,'guest',PLACES.side,car!,w,h); break;
    case 'm09_claim': go(s,'m09_rack',h,'m09_claim'); break;
    case 'm09_rack': go(s,key==='ticket'?'m09_key':'m09_fight',h); break;
    case 'm09_key': go(s,'m09_choice',h); break;
    case 'm09_choice': {
      const kept=key==='niaDoor'; q.privacy=kept?'kept':'sold';
      settle(s,'m09',kept?280:480,'m10_offer',kept?'m09_private':'m09_sold',h); break;
    }
    case 'm10_offer': begin(s,'m10','m10_booth',h); break;
    case 'm10_booth': go(s,'m10_bell',h,'m10_table'); break;
    case 'm10_bell': case 'm10_anchor': {
      const bell=q.stage==='m10_bell';
      if (key!==(bell?'bell':'anchor')) {h.emit('mission','story_note',{text:'The embossing doesn’t match. Find the '+(bell?'bell':'anchor')+' on the property cards.'});break;}
      go(s,bell?'m10_anchor':'m10_denny',h,bell?undefined:'m10_match');
      h.emit('mission','story_match',{text:bell?'First match · North Quay. Turn over the second payment.':'E1 interpreted · Low Street / Municipal Recovery Authority'});break;
    }
    case 'm10_denny': settle(s,'m10',360,'done','m10_end',h); break;
    default: return false;
  }
  return true;
}
function populate(s:GameState,sc:Scene) {
  const stage=s.story.stage, second=stage==='m07_pick' && s.story.fares===1;
  const stop=nearestStop(s);
  if (!stop || sc.spawned || dist(s.player,PLACES[stop])>39) return;
  if (!['m06_hold','m06_keys','m09_fight'].includes(stage) && !second) return;
  sc.spawned=true;
  const p=PLACES[stop], spot=(x:number,z:number)=>({x:p.x+x,z:p.z+z});
  if (stage==='m06_hold') {
    spawn(s,'lou',spot(-1.8,.5),100,s.player);
    spawn(s,'clerk',spot(-6,2),50,s.player);
    spawn(s,'foreman',spot(7,3),60,s.player);
    spawn(s,'watch',spot(-8,7),41,s.player);
    spawn(s,'porter',spot(4,9),47,s.player);
  } else {
    spawn(s,'guard',spot(-4,2),stage==='m06_keys'?65:52,s.player);
    if (stage==='m09_fight') spawn(s,'collector',spot(4,2),40,s.player);
  }
}
function armedWatch(s:GameState,a:NpcState,sc:Scene,dt:number,w:WorldDefinition,h:Hooks) {
  if (a.health<=0 || a.stunTimer>0 || hasCombatStatus(s,a.id,'stun')) {sc.target=undefined;return;}
  const p=s.player, gap=dist(a,p);
  if (a.mode==='windup' && sc.target) {
    if (a.actionTimer>0) return;
    const to=sc.target; sc.target=undefined;
    const hit=dist(to,p)<1.2 && !p.vehicleId && s.foot.dodgeTimer===0 && streetLineOfSight(s,a,p,w);
    h.emit('combat','story_guard_shot',{x:a.x,z:a.z,shot:{weapon:'sidearm',fromX:a.x,fromZ:a.z,toX:to.x,toZ:to.z,hitKind:hit?'flesh':'concrete'}});
    if (hit && p.damageCooldown<=0) {
      const damage=applyPlayerDamage(s,12); p.damageCooldown=.55;
      h.emit('combat','damage_impact',{x:p.x,z:p.z,value:damage,impact:{source:'firearm',targetKind:'player',targetId:'player',instigatorId:a.id,directionX:(p.x-a.x)/Math.max(1,gap),directionZ:(p.z-a.z)/Math.max(1,gap),damage,fatal:p.health<=0,strength:.39}});
    }
    a.mode='chase';a.attackCooldown=3.4;return;
  }
  if (gap<22 && streetLineOfSight(s,a,p,w)) {
    a.heading=Math.atan2(p.x-a.x,a.z-p.z);
    if (a.attackCooldown===0) { sc.target={x:p.x,z:p.z}; a.mode='windup'; a.actionTimer=1.25; }
  } else if (gap<36) walkTo(a,p,2.6,dt,s,w,8);
}
export function stepStory(s:GameState,dt:number,w:WorldDefinition,h:Hooks) {
  if (!storyBusy(s) || !storyVisible(s) || s.recoveryTimer>0 || s.player.health<=0) return;
  let sc=scenes.get(s);
  const enteredBeat=!sc||sc.stage!==s.story.stage;
  if (!sc || enteredBeat) {sc={stage:s.story.stage,spawned:false,work:0};scenes.set(s,sc);}
  const q=s.story;
  const owner=relayOwner(q);
  if(owner&&owner!==s.protagonists.active)return;
  if(q.stage==='m07_pick'&&(enteredBeat||s.tick%60===0))h.relayCars();
  stepArrivals(s,w,dt);
  const jobCar=carBy(s,q.ride);
  if (q.ride && (!jobCar || jobCar.health<=0 && !(jobCar.damage?.burning && !jobCar.damage.exploded))) {fail(s,h,'The job car is disabled. Returning to the last safe handoff.');return;}
  if (q.stage==='m07_ride' || q.stage==='m09_ride') {
    const car = carBy(s,q.ride);
    if (car) {
      let rider = subjectRider(s);
      if (!rider) {
        rider=createActor(id(q.stage==='m09_ride'?'guest':passenger(q)),'incident-local',car,car.heading);
        rider.mode='riding'; rider.vehicleId=car.id; s.peds.push(rider);
      }
      rider.x=car.x; rider.z=car.z; rider.heading=car.heading;
    }
    return;
  }
  if(mercerLaneOpen(s)&&s.protagonists.active==='kian')return;
  if (q.stage==='m06_freight') { if (s.player.vehicleId===q.ride) go(s,'m06_stock',h); return; }
  if (q.stage==='m08_escape') {if (s.wanted.phase==='clear') go(s,'m08_record',h);return;}
  populate(s,sc);
  if (sc.boarding) {
    const car=carBy(s,sc.boarding.car), rider=subjectRider(s), stop=sc.boarding.stop;
    if (!rider || rider.health<=0) {fail(s,h,'Your passenger went down before reaching the car.');return;}
    if (!car || s.player.vehicleId!==car.id || car.health<=0 || Math.abs(car.speed)>3 || dist(car,rider)>16) {
      sc.boarding=undefined;s.peds=s.peds.filter(a=>a!==rider);
      h.emit('mission','story_note',{text:'Your passenger stepped back. Pull up and stop to try again.'});return;
    }
    const width=resolveVehicleModel(car).spec.width/2+.88, b=sc.boarding;
    // A door counts only if both the street and every other vehicle leave room to stand there.
    const doors=[1,-1].map(side=>({side,x:car.x+Math.cos(car.heading)*width*side,z:car.z+Math.sin(car.heading)*width*side}))
      .filter(p=>clearFootSegment(p,p,w) && !s.vehicles.some(other=>other!==car && pointVehicleContact(p,.5,other)))
      .sort((a,c)=>dist(a,rider)-dist(c,rider));
    const door=doors.find(p=>p.side===b.side)??doors[0];
    if (door) b.side=door.side;
    // Sustained no-progress switches to the other door once, then asks the driver to reposition.
    const gap=door?dist(rider,door):Infinity;
    if (gap<(b.best??Infinity)-.1) { b.best=gap; b.stalled=0; } else b.stalled=(b.stalled??0)+dt;
    if ((b.stalled??0)>6) {
      const other=doors.find(p=>p.side!==b.side);
      if (other && (b.tried??0)<1) { b.side=other.side; b.best=undefined; b.stalled=0; b.tried=(b.tried??0)+1; }
      else {
        sc.boarding=undefined;s.peds=s.peds.filter(a=>a!==rider);
        h.emit('mission','story_note',{text:'Your passenger can’t reach a door from here. Pull up somewhere clearer and stop to try again.'});return;
      }
    }
    if (!door) return;
    walkTo(rider,door,4.2,dt,s,w,.45);
    if (dist(rider,door)<1.55) {
      if (q.stage==='m07_pick' && !q.first) q.first=stop==='kit'?'kit':'nia';
      q.ride=car.id;
      h.emit('vehicle','story_passenger_door',{x:car.x,z:car.z});
      if(q.stage==='m09_pick')go(s,'m09_ride',h,'m09_guest');
      else go(s,'m07_ride',h,stop==='kit'?'m07_kit':'m07_nia');
    }
    return;
  }
  if (!sc.spawned) return;
  const lou=subject(s,'lou');
  if (lou && lou.health<=0) {fail(s,h,'Lou went down. Retry from the loading lane.');return;}
  for (const a of enemies(s)) {
    if (a.health<=21) {a.mode='retreat';a.moving=false;h.emit('mission','story_note',{text:storyActor(a.id)!.name+' backed off.'});continue;}
    if (a.id===id('foreman')) armedWatch(s,a,sc,dt,w,h);
    else fight(s,a,lou && a.id===id('clerk')?[lou]:[],dt,w,h.emit);
  }
  if (q.stage==='m06_hold') {
    if (dist(s.player,PLACES.dock)<10) sc.work+=dt;
    if (sc.work>=10 || !enemies(s).length || s.player.vehicleId===q.ride && dist(s.player,PLACES.dock)>15) {
      go(s,s.player.vehicleId===q.ride?'m06_stock':'m06_freight',h);
      h.emit('mission','story_shutter',{text:'The shutter is up. Bring the cold stock to Kofi’s receiving door.'});
    }
  } else if (q.stage==='m06_keys' && s.player.vehicleId===q.ride) go(s,'m06_drive',h);
  else if (q.stage==='m09_fight' && !enemies(s).length) go(s,'m09_key',h);
}
export function mercerAftermath(s:GameState):NightPropView[] {
  if(s.story.mercer!=='moved')return [];
  const paid=s.rewardLedger.includes('m06_pay'),stage=s.story.stage;
  if(!paid&&stage!=='m06_meal'&&stage!=='m06_sign')return [];
  const props:NightPropView[]=[
    {id:'closed-mercer',...PLACES.apron,x:PLACES.apron.x+5,z:PLACES.apron.z-3,kind:'shutter',label:'Closed',status:'idle'},
    {id:'counter',...PLACES.counter,status:'idle'},
  ];
  if(paid||stage==='m06_meal')props.push({id:'hung-counter-sign',...PLACES.counterSign,label:'Mercer’s night counter',status:'idle'});
  return props;
}
export function storyView(s:GameState):NightView|null {
  const visible=storyVisible(s);
  const moved=s.story.mercer==='moved' && s.rewardLedger.includes('m06_pay');
  if (!visible && !moved) return null;
  const p=s.story, job=visible?storyJob(p.stage):null;
  const stops=visible?storyStops(p):[];
  const props:NightPropView[]=stops.filter(key=>scenes.get(s)?.boarding?.stop!==key).map(key=>({id:key,...PLACES[key],x:stopPosition(s,key).x,z:stopPosition(s,key).z,progress:key==='dock'&&p.stage==='m06_hold'?Math.min(1,(scenes.get(s)?.work??0)/10):undefined,status:stops.length>1?'choice':'target'}));
  const extra=(key:PlaceId,kind=PLACES[key].kind,label=PLACES[key].label,dx=0,dz=0)=>{
    const at=PLACES[key];props.push({id:key+'-'+kind+'-'+label,kind,label,x:at.x+dx,z:at.z+dz,status:'idle'});
  };
  if(visible)props.push(...mercerLaneProps(s));
  props.push(...mercerAftermath(s).filter(item=>!props.some(target=>target.id===item.id)));
  if (visible && (p.stage==='m06_freight' || p.stage==='m06_stock')) props.push({id:'open-shutter',...PLACES.dock,status:'idle',progress:1});
  if (['m06_offer','m06_choice','m06_meal'].includes(p.stage) && p.mercer!=='moved' && !stops.includes('apron')) extra('apron');
  if (visible && p.stage==='m07_pick' && p.fares===0) for (const key of stops) extra(key,'contact','Door escort',3.5,-.5);
  if (visible && job && job>='m07' && !stops.includes('saint') && !stops.includes('selDoor') && !(p.stage==='m10_offer' && p.privacy==='sold')) extra('saint','contact','Sel');
  if (visible && (p.stage==='m07_coat' || job && job>='m08')) {
    if (p.stage==='m09_offer' || p.stage==='m09_pick') extra('saint','contact','Nia',-2.2,1);
    else if (p.stage==='m10_offer' && p.privacy==='sold') extra('selDoor','contact','Sel');
    else if (!stops.includes('niaDoor')) extra('rack','contact','Nia',2,0);
  }
  if (visible && (p.stage==='m09_claim'||p.stage==='m09_rack'||p.stage==='m09_key')) extra('attendant','contact','Coat attendant',2.2,-.5);
  if (visible && (p.stage==='m09_offer'||p.stage==='m09_pick')) {
    extra('receiving','contact','Ada');
    extra('receiving','invoice','Morgue receipt',1.6,0);
  }
  if (visible && (p.stage==='m08_offer' || p.stage==='m08_slip')) {if(!stops.includes('motel'))extra('motel');extra('motel','phone','Room six',-2.3,0);}
  if (visible && (p.stage==='m10_booth' || p.stage==='m10_bell' || p.stage==='m10_anchor' || p.stage==='m10_denny')) extra('booth','contact','Ada',2,0);
  if (visible && p.stage==='m10_denny') { extra('booth');extra('bell');extra('anchor'); }
  if (visible && !storyBusy(s)) {
    if (s.rewardLedger.includes('m07_pay') && !stops.includes('garage')) extra('garage','contact','Reva');
    if (p.stage==='done') { extra('booth','console','Dead Air archive');extra('booth','contact','Ada',2,0); }
  }
  return {id:job??'after-m10',title:job?PEOPLE_JOBS[job].title:'After hours',phase:STAGES[p.stage][0],progress:STAGES[p.stage][2],accent:job==='m07'||job==='m09'?0xb87da8:0xc9a96e,props};
}
