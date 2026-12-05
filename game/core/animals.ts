import { ANIMAL_SPECIES, type AnimalSpeciesId, type AnimalSpeciesDef, type AnimalAttackKind } from './animal-catalog';
import { ANIMAL_HABITATS, type AnimalHabitat } from './animal-habitats';
import { worldCollisionIndex, type WorldCollisionIndex } from '../navigation';
import { deepWater } from '../county-land';
import { countyOpen, countySurface } from '../bellwether';
import { storyBusy } from '../people-like-us';
import { farmWorking } from './bellwether';
import { worldClock } from '../world-clock';
import { resolveVehicleModel, vehicleSpec } from '../vehicle-catalog';
import type { Collider, DamageSource, GameInput, GameState, Vec2, VehicleState, WorldDefinition } from './types';

export type AnimalMode='idle'|'feed'|'walk'|'alert'|'flee'|'threaten'|'windup'|'attack'|'recover'|'dead'|'rest'|'fly'|'swim';
export interface AnimalState extends Vec2 {
  id:string;speciesId:AnimalSpeciesId;groupId:string;region:'city'|'county';y:number;heading:number;
  previous:{x:number;z:number;y:number;heading:number};health:number;mode:AnimalMode;stateTime:number;
  speed:number;gait:number;variant:number;homeX:number;homeZ:number;targetX:number;targetZ:number;
  aggression:number;rabid:boolean;ownerId:string|null;injured:boolean;deathTime:number;
  rng:number;decisionAt:number;cooldown:number;fearUntil:number;warningTime:number;alertUntil:number;
  attackHit:boolean;attackSerial:number;lastDamageAt:number;flightHeight:number;stuckTime:number;
  lastThreatX:number;lastThreatZ:number;
}
export interface AnimalRecord {
  id:string;x:number;z:number;y:number;heading:number;health:number;injured:boolean;deathTime:number;
  rabid:boolean;lastDamageAt:number;
}
export interface AnimalSnapshot {version:1;seed:number;revision:number;nextDangerAt:number;records:AnimalRecord[]}
export interface AnimalWorldState {
  seed:number;actors:AnimalState[];revision:number;records:Record<string,AnimalRecord>;spawned:Record<string,true>;
  nextSpawnAt:number;nextDangerAt:number;threatGroup:string|null;threatUntil:number;
  lastNoiseEvent:number;noiseX:number;noiseZ:number;noiseUntil:number;noiseRadius:number;hornHeld:boolean;
}
export interface AnimalAttack {
  id:string;sourceId:string;attackerId:string;animalId:string;x:number;z:number;
  damage:number;directionX:number;directionZ:number;strength:number;rabid:boolean;kind:AnimalAttackKind;
}
export interface AnimalDamageResult {animal:AnimalState;damage:number;fatal:boolean;strength:number;directionX:number;directionZ:number}

const TAU=Math.PI*2,MAX_ANIMALS=288,ACTIVE_DISTANCE=132;
const habitats=new Map(ANIMAL_HABITATS.map(h=>[h.id,h]));
const identities=new Map<string,{habitat:AnimalHabitat;ordinal:number}>();
for(const habitat of ANIMAL_HABITATS)for(let ordinal=0;ordinal<habitat.count;ordinal++)identities.set(`animal:${habitat.id}:${ordinal}`,{habitat,ordinal});
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const distance=(a:Vec2,b:Vec2)=>Math.hypot(a.x-b.x,a.z-b.z);
const angle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
function hash(text:string,seed:number){let n=(seed^2166136261)>>>0;for(let i=0;i<text.length;i++){n^=text.charCodeAt(i);n=Math.imul(n,16777619);}return n>>>0;}
function random(a:{rng:number}){a.rng=(Math.imul(a.rng,1664525)+1013904223)>>>0;return a.rng/4294967296;}
function mode(a:AnimalState,next:AnimalMode){if(a.mode!==next){a.mode=next;a.stateTime=0;}
  // The warning clock belongs to an aggressive approach only; any calm mode ends it.
  if(next!=='alert'&&next!=='threaten'&&next!=='windup'&&next!=='attack'&&next!=='recover')a.warningTime=0;if(next!=='walk'&&next!=='flee'&&next!=='fly'&&next!=='swim'&&next!=='threaten'&&next!=='attack')a.speed=0;}
export function createAnimalState(seed:number):AnimalWorldState {
  return {seed:seed>>>0,actors:[],revision:0,records:{},spawned:{},nextSpawnAt:0,nextDangerAt:0,threatGroup:null,threatUntil:0,lastNoiseEvent:0,noiseX:0,noiseZ:0,noiseUntil:0,noiseRadius:35,hornHeld:false};
}
const record=(a:AnimalState):AnimalRecord=>({id:a.id,x:a.x,z:a.z,y:a.y,heading:a.heading,health:a.health,injured:a.injured,deathTime:a.deathTime,rabid:a.rabid,lastDamageAt:a.lastDamageAt});
export function animalSnapshot(state:AnimalWorldState):AnimalSnapshot {
  const saved:Record<string,AnimalRecord>={...state.records};
  for(const a of state.actors)if(a.health<ANIMAL_SPECIES[a.speciesId].health||a.ownerId||a.rabid)saved[a.id]=record(a);
  return {version:1,seed:state.seed,revision:state.revision,nextDangerAt:state.nextDangerAt,records:Object.values(saved).slice(0,MAX_ANIMALS)};
}
/** Accepts legacy absence and rejects unknown identities, nonfinite data and oversized histories. */
export function restoreAnimalState(seed:number,raw:unknown):AnimalWorldState {
  const state=createAnimalState(seed);
  if(!raw||typeof raw!=='object')return state;
  const r=raw as Partial<AnimalSnapshot>;
  if(r.version!==1||!Array.isArray(r.records))return state;
  if(finite(r.seed))state.seed=r.seed>>>0;
  if(finite(r.revision))state.revision=clamp(Math.floor(r.revision),0,1e9);
  if(finite(r.nextDangerAt))state.nextDangerAt=clamp(r.nextDangerAt,0,1e8);
  for(const value of r.records.slice(0,MAX_ANIMALS)){
    if(!value||typeof value!=='object'||typeof value.id!=='string')continue;
    const key=identities.get(value.id);if(!key)continue;
    const h=key.habitat,spec=ANIMAL_SPECIES[h.speciesId];
    if(!finite(value.health)||!finite(value.x)||!finite(value.z)||!finite(value.y)||!finite(value.heading))continue;
    if(Math.hypot(value.x-h.x,value.z-h.z)>h.roam+140||value.x< -452||value.x>1732||value.z< -772||value.z>112)continue;
    const health=clamp(value.health,0,spec.health);
    state.records[value.id]={id:value.id,x:value.x,z:value.z,y:clamp(value.y,0,40),heading:angle(value.heading),health,
      injured:health>0&&health<spec.health*.55,deathTime:finite(value.deathTime)?clamp(value.deathTime,0,1e8):0,
      rabid:h.speciesId==='raccoon'&&!!h.rareIllness&&value.rabid===true,lastDamageAt:finite(value.lastDamageAt)?clamp(value.lastDamageAt,0,1e8):0};
  }
  return state;
}

function boxHit(from:Vec2,to:Vec2,box:Collider,radius:number){
  let near=0,far=1;
  for(const [start,delta,min,max] of [[from.x,to.x-from.x,box.x-box.width/2-radius,box.x+box.width/2+radius],[from.z,to.z-from.z,box.z-box.depth/2-radius,box.z+box.depth/2+radius]]){
    if(Math.abs(delta)<1e-8){if(start<min||start>max)return false;}
    else {const a=(min-start)/delta,b=(max-start)/delta;near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));if(near>far)return false;}
  }
  return near<=far;
}
function water(p:Vec2){return p.x>724&&deepWater(p);}
/** Sidewalk support is physical state so tiny bodies and weapon traces agree. */
function groundHeight(p:Vec2,w:WorldDefinition){
  if(p.x>612){const surface=countySurface(p);return surface==='paved'?.095:surface==='gravel'?.08:0;}
  // Match street-network ROAD_TOP .053 / SIDEWALK_TOP .18 / CURB_TOP .20.
  const half=w.roads.width/2,dx=Math.min(...w.roads.vertical.map(x=>Math.abs(p.x-x))),dz=Math.min(...w.roads.horizontal.map(z=>Math.abs(p.z-z)));
  const edge=Math.min(dx,dz),junction=Math.max(dx,dz);
  if(edge<half)return .055;
  if(edge<half+.5)return .202;
  if(edge<half+3.5)return junction<12?.077:junction<13.5?.077+(junction-12)/1.5*.103:.18;
  if(Math.abs(p.x+43)<29&&Math.abs(p.z-43)<26.5)return .122;
  if(p.z>87)return .027;
  // Court paving is .07; its shallow inset service lanes reach about .10.
  return .10;
}
function vehicleClear(from:Vec2,to:Vec2,y:number,height:number,radius:number,vehicles:readonly VehicleState[]){
  for(const v of vehicles){
    // Reject distant traffic before model/spec lookup; wildlife never scans its geometry.
    if(Math.abs(v.x-from.x)>26||Math.abs(v.z-from.z)>26)continue;
    const spec=vehicleSpec(v),base=v.flight?.altitude??0,top=base+resolveVehicleModel(v).visual.height;
    if(top<y+.05||base>y+height||Math.abs(v.x-from.x)>spec.length+6||Math.abs(v.z-from.z)>spec.length+6)continue;
    const c=Math.cos(v.heading),n=Math.sin(v.heading);
    const local=(p:Vec2)=>({x:c*(p.x-v.x)+n*(p.z-v.z),z:-n*(p.x-v.x)+c*(p.z-v.z)});
    if(boxHit(local(from),local(to),{id:v.id,x:0,z:0,width:spec.width,depth:spec.length,height:top-base},radius))return false;
  }
  return true;
}
function clearMotion(from:Vec2,to:Vec2,y:number,spec:AnimalSpeciesDef,w:WorldDefinition,index:WorldCollisionIndex,radius=spec.radius){
  const b=w.bounds;
  if(to.x<b.minX+radius||to.x>b.maxX-radius||to.z<b.minZ+radius||to.z>b.maxZ-radius)return false;
  if(y<.2){if(spec.aquatic&&!water(to))return false;if(!spec.canSwim&&water(to))return false;}
  for(const box of index.query(Math.min(from.x,to.x)-radius,Math.min(from.z,to.z)-radius,Math.max(from.x,to.x)+radius,Math.max(from.z,to.z)+radius)){
    if(box.height<y+.04)continue;
    if(spec.canSwim&&box.id.startsWith('deep-pool-'))continue;
    if(boxHit(from,to,box,radius))return false;
  }
  return true;
}
function inPen(p:Vec2,h:AnimalHabitat,radius:number){const b=h.bounds;return !b||(p.x>b.minX+radius&&p.x<b.maxX-radius&&p.z>b.minZ+radius&&p.z<b.maxZ-radius);}
function spawn(h:AnimalHabitat,i:number,state:AnimalWorldState,w:WorldDefinition,index:WorldCollisionIndex,vehicles:readonly VehicleState[]):AnimalState|null {
  const id=`animal:${h.id}:${i}`,spec=ANIMAL_SPECIES[h.speciesId],rng=hash(id,state.seed),rand={rng};
  const saved=state.records[id];let p:Vec2|undefined;
  let baseY=saved?.y??(h.air?3+random(rand)*3:groundHeight(h,w));
  if(saved&&clearMotion(saved,saved,baseY,spec,w,index)&&inPen(saved,h,spec.radius)&&(saved.health<=0||vehicleClear(saved,saved,baseY,spec.height,spec.radius,vehicles)))p=saved;
  if(!p)for(let attempt=0;attempt<28;attempt++){
    const t=random(rand)*TAU,r=attempt===0?Math.min(h.roam*.4,2.3+i*.9):Math.min(h.roam*.88,2+attempt*.8);
    const candidate={x:h.x+Math.sin(t)*r,z:h.z+Math.cos(t)*r};
    if(inPen(candidate,h,spec.radius)&&clearMotion(candidate,candidate,baseY,spec,w,index)&&vehicleClear(candidate,candidate,baseY,spec.height,spec.radius,vehicles)){p=candidate;break;}
  }
  if(!p)return null;
  baseY=Math.max(groundHeight(p,w),baseY);
  const heading=saved?.heading??random(rand)*TAU,health=saved?.health??spec.health;
  // Illness never depends on how many occupied spawn slots were rejected.
  // One remote Lantern Court individual is an authored rare encounter; others are seeded.
  const rabid=saved?.rabid??(!!h.rareIllness&&(h.id==='lantern-raccoons'&&i===1||i===0&&hash(id+':illness',state.seed)%1000<85));
  const initial:AnimalMode=health<=0?'dead':h.air?'fly':h.water&&water(p)?'swim':'feed';
  return {id,speciesId:h.speciesId,groupId:h.id,region:h.region,x:p.x,z:p.z,y:baseY,heading,
    previous:{x:p.x,z:p.z,y:baseY,heading},health,mode:initial,stateTime:random(rand)*2,speed:0,gait:random(rand),variant:rng%4,
    homeX:h.x,homeZ:h.z,targetX:p.x,targetZ:p.z,aggression:0,rabid,ownerId:h.ownerId??null,injured:saved?.injured??false,deathTime:saved?.deathTime??0,
    rng:rand.rng,decisionAt:0,cooldown:0,fearUntil:0,warningTime:0,alertUntil:0,attackHit:false,attackSerial:0,
    lastDamageAt:saved?.lastDamageAt??0,flightHeight:baseY,stuckTime:0,lastThreatX:p.x,lastThreatZ:p.z};
}
function activate(s:GameState,w:WorldDefinition,index:WorldCollisionIndex){
  const state=s.animals;if(s.time<state.nextSpawnAt)return;state.nextSpawnAt=s.time+.65;
  const countyAllowed=countyOpen(s);
  for(const h of ANIMAL_HABITATS){
    if(h.region==='county'&&!countyAllowed)continue;
    if(distance(s.player,h)>ACTIVE_DISTANCE+28)continue;
    for(let i=0;i<h.count&&state.actors.length<MAX_ANIMALS;i++){
      const id=`animal:${h.id}:${i}`;if(state.spawned[id])continue;
      const a=spawn(h,i,state,w,index,s.vehicles);if(!a)continue;
      state.actors.push(a);state.spawned[id]=true;
    }
  }
}

function chooseGoal(a:AnimalState,h:AnimalHabitat,spec:AnimalSpeciesDef,w:WorldDefinition,index:WorldCollisionIndex,away?:Vec2){
  for(let i=0;i<12;i++){
    let x:number,z:number;
    if(away){const bearing=Math.atan2(a.x-away.x,a.z-away.z)+(random(a)-.5)*1.6,d=6+random(a)*12;x=a.x+Math.sin(bearing)*d;z=a.z+Math.cos(bearing)*d;}
    else {const bearing=random(a)*TAU,r=Math.sqrt(random(a))*h.roam;x=h.x+Math.sin(bearing)*r;z=h.z+Math.cos(bearing)*r;}
    const p={x,z};
    if(distance(p,h)>h.roam+(away?24:0)||!inPen(p,h,spec.radius))continue;
    if(clearMotion(p,p,a.y,spec,w,index)){a.targetX=x;a.targetZ=z;return true;}
  }
  a.targetX=a.x;a.targetZ=a.z;return false;
}
function flee(a:AnimalState,h:AnimalHabitat,spec:AnimalSpeciesDef,s:GameState,w:WorldDefinition,index:WorldCollisionIndex,from:Vec2){
  a.fearUntil=Math.max(a.fearUntil,s.time+3.5+random(a)*3);
  a.lastThreatX=from.x;a.lastThreatZ=from.z;
  if(spec.canFly){a.flightHeight=3+random(a)*4;mode(a,'fly');}
  else mode(a,'flee');
  chooseGoal(a,h,spec,w,index,from);
}
function turnToward(a:AnimalState,heading:number,dt:number,spec:AnimalSpeciesDef){a.heading=angle(a.heading+clamp(angle(heading-a.heading),-spec.turnRate*dt,spec.turnRate*dt));}
function move(a:AnimalState,h:AnimalHabitat,spec:AnimalSpeciesDef,desiredSpeed:number,dt:number,w:WorldDefinition,index:WorldCollisionIndex,near:readonly AnimalState[],vehicles:readonly VehicleState[]){
  const dx=a.targetX-a.x,dz=a.targetZ-a.z,d=Math.hypot(dx,dz);
  if(d<.12){a.speed=0;return;}
  let ux=dx/d,uz=dz/d;
  if(a.mode!=='attack')for(const b of near){
    if(a===b||b.health<=0||Math.abs(a.y-b.y)>1.4)continue;
    const sx=a.x-b.x,sz=a.z-b.z,r=spec.radius+ANIMAL_SPECIES[b.speciesId].radius+.22,dist2=sx*sx+sz*sz;
    if(dist2>0.0001&&dist2<r*r){const k=(r-Math.sqrt(dist2))/r;ux+=sx/Math.sqrt(dist2)*k*1.7;uz+=sz/Math.sqrt(dist2)*k*1.7;}
  }
  const norm=Math.hypot(ux,uz)||1;ux/=norm;uz/=norm;
  turnToward(a,Math.atan2(ux,-uz),dt,spec);
  const forward=Math.max(.12,Math.cos(angle(Math.atan2(ux,-uz)-a.heading)));
  const wanted=desiredSpeed*(a.injured?.62:1)*forward;
  a.speed+=clamp(wanted-a.speed,-dt*10,dt*(spec.mass>90?3:9));
  const step=Math.min(d,a.speed*dt),nx=a.x+Math.sin(a.heading)*step,nz=a.z-Math.cos(a.heading)*step;
  let destination={x:nx,z:nz};
  if(!inPen(destination,h,spec.radius)||!clearMotion(a,destination,a.y,spec,w,index)||!vehicleClear(a,destination,a.y,spec.height,spec.radius,vehicles)){
    let found=false;
    for(const offset of [.65,-.65,1.25,-1.25]){
      const heading=a.heading+offset,candidate={x:a.x+Math.sin(heading)*step,z:a.z-Math.cos(heading)*step};
      if(inPen(candidate,h,spec.radius)&&clearMotion(a,candidate,a.y,spec,w,index)&&vehicleClear(a,candidate,a.y,spec.height,spec.radius,vehicles)){destination=candidate;a.heading=angle(heading);found=true;break;}
    }
    if(!found){a.speed=0;a.stuckTime+=dt;if(a.stuckTime>.65)a.decisionAt=0;return;}
  }
  const travel=distance(a,destination);a.x=destination.x;a.z=destination.z;a.gait+=travel/spec.stride;a.stuckTime=0;
  if(!spec.canFly||a.mode!=='fly')a.y=groundHeight(a,w);
}

/** Damage changes simulation state only. Every attack adapter owns its one impact receipt. */
export function damageAnimal(s:GameState,id:string,amount:number,source:DamageSource,instigatorId='player',direction?:Vec2):AnimalDamageResult|null {
  const a=s.animals?.actors.find(item=>item.id===id);
  if(!a||a.health<=0||!Number.isFinite(amount)||amount<=0)return null;
  const spec=ANIMAL_SPECIES[a.speciesId],damage=Math.min(a.health,amount);
  a.health=Math.max(0,a.health-damage);a.lastDamageAt=s.time;a.injured=a.health>0&&a.health<spec.health*.55;
  a.cooldown=Math.max(a.cooldown,.5);a.attackHit=true;
  const dx=direction?.x??a.x-s.player.x,dz=direction?.z??a.z-s.player.z,len=Math.hypot(dx,dz)||1;
  if(a.health<=0){mode(a,'dead');a.deathTime=s.time;a.speed=0;a.flightHeight=0;}
  else {
    a.fearUntil=s.time+(a.injured?15:6);a.aggression=spec.attackDamage>0&&(instigatorId==='player'||instigatorId===s.protagonists.active)?1:0;a.alertUntil=s.time+14;
    mode(a,a.aggression>0&&!a.injured?'alert':spec.canFly?'fly':'flee');
    a.targetX=a.x+dx/len*8;a.targetZ=a.z+dz/len*8;a.decisionAt=0;
    if(spec.canFly)a.flightHeight=3.5;
  }
  s.animals.revision++;s.animals.records[a.id]=record(a);
  return {animal:a,damage,fatal:a.health<=0,strength:clamp(amount/Math.max(20,spec.health),.12,1),directionX:dx/len,directionZ:dz/len};
}

function threatenedByTraffic(a:AnimalState,s:GameState):Vec2|null {
  for(const v of s.vehicles){
    if(Math.abs(v.speed)<3||v.flight&&v.flight.altitude>2)continue;
    const dx=a.x-v.x,dz=a.z-v.z,d2=dx*dx+dz*dz;
    if(d2<Math.min(16,5+Math.abs(v.speed)*.3)**2&&dx*v.vx+dz*v.vz>0)return v;
  }
  return null;
}
/** Direct auditory stimulus; never depend on presentation events surviving the event ring. */
export function signalAnimalNoise(s:GameState,at:Vec2,radius:number):void {
  if(!Number.isFinite(at.x)||!Number.isFinite(at.z)||!Number.isFinite(radius)||radius<=0)return;
  if(!s.animals)s.animals=createAnimalState(s.seed);
  const state=s.animals;
  state.noiseX=at.x;state.noiseZ=at.z;state.noiseRadius=clamp(radius,1,180);state.noiseUntil=s.time+1.1;
  state.lastNoiseEvent=s.eventSerial;
}
function senseNoise(s:GameState,input?:GameInput){
  const state=s.animals;
  for(let i=s.events.length-1;i>=Math.max(0,s.events.length-12);i--){
    const e=s.events[i];if(e.id<=state.lastNoiseEvent)break;
    if(e.shot||e.weaponFx?.kind==='shot'||e.effect?.kind==='explosion'){
      signalAnimalNoise(s,{x:e.x??e.shot?.fromX??s.player.x,z:e.z??e.shot?.fromZ??s.player.z},e.effect?.kind==='explosion'?70:35);break;
    }
  }
  state.lastNoiseEvent=s.eventSerial;
  if(input?.horn&&!state.hornHeld)signalAnimalNoise(s,s.player,45);
  state.hornHeld=!!input?.horn;
}
/** Wildlife threat policy (docs/animal-ecosystem.md). Animals keep their ambience,
 * flight and alerts everywhere, but an exterior attack is only begun while the
 * player is free on foot. Authored activities whose objectives pin the player to
 * a place or an NPC are protected: rare, night and city contracts, business
 * shifts, yard dispatch jobs, street races, story jobs and farm work. No
 * authored activity relies on wildlife aggression, so none is exempted. */
export function wildlifeThreatAllowed(s:GameState):boolean{
  return !s.player.vehicleId&&s.player.health>0&&s.recoveryTimer<=0&&!s.venue&&!s.safehouse.inside&&!s.county.ride
    &&!s.rare.active&&!s.night.active&&!s.city.active&&!s.businesses?.active&&!s.sideJob.active&&!s.racing?.active
    &&!storyBusy(s)&&!farmWorking(s);
}
/** The HUD's view of an animal's hostility: an aggressive warning, a threat, or a strike to dodge. */
export function animalWarningPhase(a:AnimalState):'warning'|'threat'|'strike'|null{
  if(a.health<=0)return null;
  if(a.mode==='windup'||a.mode==='attack')return 'strike';
  if(a.mode==='threaten')return 'threat';
  return a.mode==='alert'&&a.warningTime>0?'warning':null;
}
const avoidedPredators:Partial<Record<AnimalSpeciesId,readonly AnimalSpeciesId[]>>={
  mouse:['cat','fox','owl','hawk'],rat:['cat','fox'],rabbit:['fox','dog','coyote','wolf'],
  deer:['wolf','dog'],duck:['dog','fox','coyote'],goose:['dog','wolf'],chicken:['fox','dog','coyote'],
  sheep:['wolf','coyote'],sparrow:['cat','hawk'],pigeon:['cat','hawk'],squirrel:['cat','dog','fox'],
};
function localAlarm(a:AnimalState,s:GameState,near:readonly AnimalState[],spec:AnimalSpeciesDef,w:WorldDefinition,index:WorldCollisionIndex):Vec2|null {
  const predators=avoidedPredators[a.speciesId];
  for(const b of near){
    if(a===b||b.health<=0)continue;
    const d2=(a.x-b.x)**2+(a.z-b.z)**2;
    if(predators?.includes(b.speciesId)&&d2<64&&Math.abs(a.y-b.y)<2.3&&clearMotion(a,b,a.y,spec,w,index,.03)&&vehicleClear(a,b,a.y,spec.height,.03,s.vehicles))return b;
    if(b.groupId===a.groupId&&d2<49&&b.mode==='flee'&&b.stateTime<.9&&b.fearUntil>s.time+1&&a.fearUntil<s.time
      &&(b.lastThreatX-a.x)**2+(b.lastThreatZ-a.z)**2<400)return {x:b.lastThreatX,z:b.lastThreatZ};
  }
  return null;
}

/** Fixed-step authoritative wildlife. Decision work is staggered; attack contacts are per tick. */
export function stepAnimals(s:GameState,dt:number,w:WorldDefinition,input?:GameInput):AnimalAttack[] {
  if(!s.animals)s.animals=createAnimalState(s.seed);
  if(!Number.isFinite(dt)||dt<=0)return [];
  dt=Math.min(dt,.1);
  const state=s.animals,attacks:AnimalAttack[]=[],index=worldCollisionIndex(w);
  const outside=!s.venue&&!s.safehouse.inside&&!s.county.ride&&s.recoveryTimer<=0;
  if(!outside){for(const a of state.actors)if(a.mode==='windup'||a.mode==='attack'){mode(a,'recover');a.cooldown=2;a.attackHit=true;}return attacks;}
  activate(s,w,index);senseNoise(s,input);
  const near=state.actors.filter(a=>Math.abs(a.x-s.player.x)<ACTIVE_DISTANCE&&Math.abs(a.z-s.player.z)<ACTIVE_DISTANCE);
  const night=worldClock(s.time).night,threatAllowed=wildlifeThreatAllowed(s);
  // Entering a protected activity cancels a pending strike, exactly as going indoors does.
  if(!threatAllowed)for(const a of near)if(a.mode==='windup'||a.mode==='attack'){mode(a,'recover');a.cooldown=2;a.attackHit=true;}
  const stunned=new Set(s.combat.statuses.filter(st=>st.kind==='stun'&&st.remaining>0).map(st=>st.targetId));
  let attackTokens=near.filter(a=>a.health>0&&(a.mode==='windup'||a.mode==='attack')).length;
  if(s.time>state.threatUntil)state.threatGroup=null;
  for(const a of near){
    const spec=ANIMAL_SPECIES[a.speciesId],h=habitats.get(a.groupId)!;
    a.previous={x:a.x,z:a.z,y:a.y,heading:a.heading};a.stateTime+=dt;a.cooldown=Math.max(0,a.cooldown-dt);
    const support=groundHeight(a,w);
    if(a.health<=0){mode(a,'dead');a.y=Math.max(support,a.y-dt*6);a.speed=0;continue;}
    if(stunned.has(a.id)){mode(a,'recover');a.cooldown=Math.max(a.cooldown,.7);a.speed=0;continue;}
    const gap=distance(a,s.player),homeGap=Math.hypot(a.x-h.x,a.z-h.z);
    if(a.mode==='windup'){
      a.speed=0;
      if(!threatAllowed||a.y>support+.3||gap>spec.attackReach+3||homeGap>h.roam+30){mode(a,'recover');a.cooldown=1.5;continue;}
      if(a.stateTime<.18)turnToward(a,Math.atan2(s.player.x-a.x,a.z-s.player.z),dt,spec);
      if(a.stateTime>=spec.windup){mode(a,'attack');a.targetX=a.x+Math.sin(a.heading)*(spec.attackReach+1);a.targetZ=a.z-Math.cos(a.heading)*(spec.attackReach+1);a.attackHit=false;a.speed=spec.runSpeed*(spec.attackKind==='charge'?.85:.7);}
      else continue;
    }
    if(a.mode==='attack'){
      move(a,h,spec,spec.attackKind==='charge'?spec.runSpeed:spec.runSpeed*.7,dt,w,index,near,s.vehicles);
      const dx=s.player.x-a.x,dz=s.player.z-a.z,reach=Math.hypot(dx,dz);
      const facing=reach<.05?1:(dx*Math.sin(a.heading)-dz*Math.cos(a.heading))/reach;
      if(!a.attackHit&&threatAllowed&&a.y<=support+.3&&s.foot.dodgeTimer<=0&&a.stateTime>=.045&&reach<spec.attackReach+.35&&facing>.25
        &&clearMotion(a,s.player,Math.min(a.y,.1),spec,w,index,.06)&&vehicleClear(a,s.player,a.y,spec.height,.05,s.vehicles)){
        a.attackHit=true;
        attacks.push({id:`${a.id}:attack:${a.attackSerial}`,sourceId:a.id,attackerId:a.id,animalId:a.id,x:a.x,z:a.z,
          damage:spec.attackDamage*(.92+random(a)*.16),directionX:dx/(reach||1),directionZ:dz/(reach||1),strength:clamp(spec.mass/80,.16,1),rabid:a.rabid,kind:spec.attackKind});
      }
      if(a.stateTime>(spec.attackKind==='charge'?.44:.28)){mode(a,'recover');a.cooldown=spec.recovery;a.attackHit=true;}
      continue;
    }
    if(a.mode==='recover'){
      a.speed=0;if(a.cooldown<=0){mode(a,'alert');a.decisionAt=0;}else continue;
    }
    if(s.time>=a.decisionAt){
      a.decisionAt=s.time+.25+random(a)*.24;
      const noise=state.noiseUntil>s.time&&Math.hypot(a.x-state.noiseX,a.z-state.noiseZ)<state.noiseRadius;
      const traffic=threatenedByTraffic(a,s);
      const members=a.speciesId==='wolf'?near.filter(b=>b.groupId===a.groupId):[];
      const packBroken=members.length>0&&(members.filter(b=>b.health>0).length<3||members.filter(b=>b.injured).length>=2);
      const animalAlarm=localAlarm(a,s,near,spec,w,index);
      const provoked=a.aggression>0&&a.alertUntil>s.time;
      const guard=!!h.guard;
      const natural=a.speciesId==='wolf'?night&&gap<19&&!packBroken:a.rabid?gap<7:
        spec.temperament==='territorial'?gap<spec.defenseDistance:guard?gap<spec.defenseDistance:
        spec.temperament==='defensive'?gap<spec.defenseDistance*.65:false;
      const canBegin=state.threatGroup===a.groupId||s.time>=state.nextDangerAt||provoked||a.speciesId==='goose'||guard;
      const aggressive=spec.attackDamage>0&&a.y<=support+.3&&threatAllowed&&canBegin&&(provoked||natural)&&!a.injured&&!packBroken&&homeGap<h.roam+25;
      if(aggressive&&(!noise||gap<4)){
        if(a.mode!=='threaten'&&a.mode!=='alert'){mode(a,'alert');a.warningTime=0;}
        a.warningTime+=.36;
        if(!state.threatGroup&&a.speciesId==='wolf'){state.threatGroup=a.groupId;state.threatUntil=s.time+90;state.nextDangerAt=s.time+360;}
        const warning=a.speciesId==='wolf'?5.5:a.rabid?1.2:.85;
        if(a.warningTime<warning){mode(a,'alert');a.targetX=a.x;a.targetZ=a.z;}
        else {
          mode(a,'threaten');
          const ready=members.filter(b=>b.health>0&&!b.injured&&b.cooldown<=0).sort((b,c)=>distance(b,s.player)-distance(c,s.player)||b.id.localeCompare(c.id));
          const striker=a.speciesId!=='wolf'||attackTokens===0&&ready[0]?.id===a.id;
          const slot=identities.get(a.id)?.ordinal??a.variant;
          const orbit=a.speciesId==='wolf'&&!striker?4.8+(slot%2)*1.4:Math.max(.4,spec.attackReach*.6);
          const bearing=a.speciesId==='wolf'&&!striker?Math.atan2(h.x-s.player.x,h.z-s.player.z)+slot*TAU/Math.max(3,members.length):Math.atan2(a.x-s.player.x,a.z-s.player.z);
          a.targetX=s.player.x+Math.sin(bearing)*orbit;a.targetZ=s.player.z+Math.cos(bearing)*orbit;
          if(striker&&gap<spec.attackReach+1.25&&a.cooldown<=0&&attackTokens<1&&clearMotion(a,s.player,0,spec,w,index,.06)&&vehicleClear(a,s.player,a.y,spec.height,.05,s.vehicles)){
            mode(a,'windup');a.flightHeight=0;a.attackSerial++;a.attackHit=false;attackTokens++;a.heading=Math.atan2(s.player.x-a.x,a.z-s.player.z);
          }
        }
      } else if(traffic||noise||animalAlarm||a.injured&&gap<10||packBroken&&gap<22||homeGap>h.roam+30||gap<spec.fearDistance&&(!a.ownerId||s.player.sprinting)&&!aggressive){
        a.warningTime=0;flee(a,h,spec,s,w,index,traffic??(noise?{x:state.noiseX,z:state.noiseZ}:animalAlarm??s.player));
      } else if(a.fearUntil>s.time){
        if(distance(a,{x:a.targetX,z:a.targetZ})<1)chooseGoal(a,h,spec,w,index,s.player);
      } else {
        a.warningTime=Math.max(0,a.warningTime-.5);a.aggression=0;
        if(a.ownerId&&!h.guard&&(a.speciesId==='dog'||a.speciesId==='cat')&&gap<5&&!s.player.sprinting&&!input?.attack&&s.combat.actionTimer<=0&&a.health===spec.health
          &&homeGap<h.roam+3&&clearMotion(a,s.player,a.y,spec,w,index,.05)){
          if(gap>2.1){mode(a,'walk');const d=gap||1;a.targetX=s.player.x+(a.x-s.player.x)/d*1.7;a.targetZ=s.player.z+(a.z-s.player.z)/d*1.7;}
          else {mode(a,'idle');turnToward(a,Math.atan2(s.player.x-a.x,a.z-s.player.z),.2,spec);}
          continue;
        }
        if(a.mode==='threaten'||a.mode==='alert'||a.mode==='flee'||a.mode==='windup'){mode(a,'walk');chooseGoal(a,h,spec,w,index);}
        if(a.mode==='fly'&&!h.air){a.flightHeight=0;if(a.y<support+.12){a.y=support;mode(a,'walk');chooseGoal(a,h,spec,w,index);}}
        if((a.mode==='walk'||a.mode==='swim')&&distance(a,{x:a.targetX,z:a.targetZ})<.6){mode(a,water(a)&&spec.canSwim?'swim':random(a)>.22?'feed':'idle');if(a.mode==='swim')chooseGoal(a,h,spec,w,index);}
        if((a.mode==='idle'||a.mode==='feed'||a.mode==='rest')&&a.stateTime>2+random(a)*3){
          if(spec.nocturnal&&!night&&random(a)<.55){mode(a,'rest');a.stateTime=0;}
          else {mode(a,spec.aquatic||water(a)&&spec.canSwim?'swim':h.air?'fly':'walk');chooseGoal(a,h,spec,w,index);}
        }
        if(h.air&&distance(a,{x:a.targetX,z:a.targetZ})<2){mode(a,'fly');a.flightHeight=3+random(a)*4;chooseGoal(a,h,spec,w,index);}
      }
    }
    if(spec.canFly){
      const goal=Math.max(support,clamp(a.flightHeight,0,20)),nextY=a.y+clamp(goal-a.y,-dt*1.9,dt*3.7);
      if(clearMotion(a,a,nextY,spec,w,index))a.y=nextY;else {a.flightHeight=Math.max(a.flightHeight,a.y+2);a.decisionAt=0;}
    }
    if(a.mode==='alert'){turnToward(a,Math.atan2(s.player.x-a.x,a.z-s.player.z),dt,spec);a.speed=0;}
    if(a.mode==='walk'||a.mode==='swim'||a.mode==='threaten'||a.mode==='flee'||a.mode==='fly'){
      const fast=a.mode==='flee'||a.mode==='fly'&&a.fearUntil>s.time;
      const speed=fast?spec.runSpeed:a.mode==='threaten'?spec.walkSpeed*1.75:spec.walkSpeed;
      move(a,h,spec,speed,dt,w,index,near,s.vehicles);
      if(a.y<support+.12&&spec.canSwim&&water(a)&&a.mode==='walk')mode(a,'swim');
      else if(a.mode==='swim'&&!water(a)&&!spec.aquatic)mode(a,'walk');
    }
  }
  return attacks;
}
