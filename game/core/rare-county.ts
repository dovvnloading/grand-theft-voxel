import { COUNTY_RARE_LAYOUT as L, countyRareDefinition } from '../rare-county';
import { rareDistance as gap, rarePlayer, rareStage, type RareRun, type RareRecord, type RareHooks, type RareView, type RareTarget, type RarePropView, type RareCastView, type RareId } from '../rare-types';
import { createActor, damageNpc, walkTo } from './actors';
import { fight, frozen, setFightingStyle } from './night-combat';
import { applyPlayerDamage, rayActor, traceShot } from './combat';
import { emitAnimalDamage } from './animal-targeting';
import { damageCivilian } from './crowd';
import { recordVehicleDamage } from './vehicle-damage';
import { clearFootSegment } from './foot-navigation';
import { impactStreetProp } from './street-damage';
import { pointVehicleContact, vehicleBounds, vehicleContact, vehicleObstacleContact, vehicleExitPositions } from './vehicle-footprint';
import { worldCollisionIndex } from '../navigation';
import { effectiveDamageResistance, resolveVehicleModel } from '../vehicle-catalog';
import { WEAPONS } from '../weapon-catalog';
import type { GameInput, GameState, NpcState, NpcSnapshot, Vec2, VehicleState, WorldDefinition } from './types';

const point = (p:Vec2):Vec2 => ({x:p.x,z:p.z});
const angle = (r:number) => Math.atan2(Math.sin(r),Math.cos(r));
const clamp = (n:number,lo:number,hi:number) => Math.max(lo,Math.min(hi,n));
const pid = (id:string,slot:string) => `rare-${id.toLowerCase()}-${slot}`;
const styledFighters=new WeakSet<NpcState>();
function styleFighter(p:NpcState) {if(!styledFighters.has(p)){setFightingStyle(p,'quick');styledFighters.add(p);}}
const person = (s:GameState,r:RareRun,slot:string) => s.peds.find(p=>p.id===pid(r.id,slot));
const car = (s:GameState,r:RareRun,slot:string) => s.vehicles.find(v=>v.id===pid(r.id,slot));
const currentCar = (s:GameState) => s.vehicles.find(v=>v.id===s.player.vehicleId);
const armed = (s:GameState) => s.combat.equipped!=='unarmed' || s.arsenal.equipped!=='unarmed';
const stopped = (v:VehicleState|undefined) => !!v && v.health>0 && Math.abs(v.speed)<.7;
const value = (r:RareRun,key:string,fallback=0) => r.values[key]??fallback;
const locate = (r:RareRun,key:string,fallback:Vec2):Vec2 => ({x:r.values[key+'X']??fallback.x,z:r.values[key+'Z']??fallback.z});
function rememberPoint(r:RareRun,key:string,at:Vec2) {r.values[key+'X']=at.x;r.values[key+'Z']=at.z;}
function say(h:RareHooks,r:RareRun,speaker:string,text:string,at:Vec2=r.origin) {
  r.text.line=text;r.text.speaker=speaker;
  h.emit('dialogue','rare_line',{ref:r.id,speaker,text,...point(at)});
}
function note(h:RareHooks,r:RareRun,text:string) {r.text.line=text;h.emit('mission','rare_beat',{ref:r.id,text});}
function stage(r:RareRun,n:number,h:RareHooks,text?:string) {rareStage(r,n);if(text)note(h,r,text);h.capture();}
function finish(r:RareRun,h:RareHooks,outcome:string,payout=0,followup=false) {
  r.text.aftermath=outcome;r.progress=1;h.finish(outcome,payout,followup);
}
function safePoint(s:GameState,w:WorldDefinition,at:Vec2,except?:string):Vec2 {
  for(const radius of [0,1.3,2.5,4,6])for(let i=0;i<(radius?12:1);i++) {
    const p={x:at.x+Math.sin(i*Math.PI/6)*radius,z:at.z+Math.cos(i*Math.PI/6)*radius};
    if(clearFootSegment(p,p,w,.62) && s.vehicles.every(v=>v.id===except||!pointVehicleContact(p,.7,v)))return p;
  }
  return point(at);
}
function spawn(s:GameState,r:RareRun,w:WorldDefinition,slot:string,name:string,at:Vec2,color:number,health=85,hostile=false) {
  const id=pid(r.id,slot);let p=s.peds.find(p=>p.id===id);
  if(!p){p=createActor(id,hostile?'incident-hostile':'incident-local',safePoint(s,w,at),Math.PI);p.health=health;p.mode=health>0?'waiting':'downed';s.peds.push(p);}
  if(!r.actors.includes(id))r.actors.push(id);
  r.text['name_'+slot]=name;r.values['color_'+slot]=color;
  if(hostile)styleFighter(p);
  return p;
}
function vehicle(s:GameState,r:RareRun,h:RareHooks,slot:string,model:string,at:Vec2,heading=0) {
  const id=pid(r.id,slot);let v=s.vehicles.find(v=>v.id===id);
  if(!v)for(const offset of [0,3,-3,6,-6]) {v=h.spawnVehicle(id,model,{x:at.x,z:at.z+offset},heading);if(v)break;}
  if(v && !r.vehicles.includes(id))r.vehicles.push(id);
  return v;
}
function sourceGuard(s:GameState):NpcSnapshot|undefined {
  // M11 retires these exact actors into its extraction record. Missing health is never evidence of survival.
  if(s.retaliation?.stage!=='done')return;
  return ['m03-guard-1','m03-guard-2'].map(id=>s.peds.find(p=>p.id===id)??s.checkpoint.peds?.find(p=>p.id===id))
    .find((p):p is NpcSnapshot=>!!p && p.health>0 && p.mode!=='downed');
}
function syncGuard(s:GameState,r:RareRun) {
  const proxy=person(s,r,'guard'),id=r.text.guardId;if(!proxy||!id)return;
  for(const p of [...s.peds,...(s.checkpoint.peds??[])])if(p.id===id) {p.health=Math.min(p.health,proxy.health);if(p.health<=0)p.mode='downed';}
  r.values.guardHealth=proxy.health;
}
function stopCar(v:VehicleState) {v.vx=v.vz=v.speed=0;v.brakeLight=true;}

/** Low-speed coached driving uses actual body footprints, people, traffic and world collision. */
function moveCoachedCar(s:GameState,v:VehicleState,target:Vec2,reverse:boolean,dt:number,w:WorldDefinition):boolean {
  if(v.health<=0 || s.player.vehicleId===v.id)return false;
  const desired=Math.atan2(target.x-v.x,v.z-target.z)+(reverse?Math.PI:0);
  const heading=v.heading+clamp(angle(desired-v.heading),-.52*dt,.52*dt),speed=reverse?-1.35:1.7;
  const next={...v,x:v.x+Math.sin(heading)*speed*dt,z:v.z-Math.cos(heading)*speed*dt,heading};
  const bounds=vehicleBounds(next,.12),index=worldCollisionIndex(w);
  const blocked=bounds.minX<w.bounds.minX||bounds.maxX>w.bounds.maxX||bounds.minZ<w.bounds.minZ||bounds.maxZ>w.bounds.maxZ||
    index.query(bounds.minX,bounds.minZ,bounds.maxX,bounds.maxZ).some(box=>vehicleObstacleContact(next,box,.06))||
    s.vehicles.some(other=>other!==v&&gap(other,next)<18&&vehicleContact(next,other,.12))||
    (!s.player.vehicleId&&pointVehicleContact(s.player,.9,next))||
    s.peds.some(p=>p.health>0&&p.vehicleId!==v.id&&pointVehicleContact(p,.75,next))||
    s.crowd.some(p=>p.health>0&&pointVehicleContact(p,.7,next));
  if(blocked){stopCar(v);return false;}
  v.previous={x:v.x,z:v.z,heading:v.heading};v.x=next.x;v.z=next.z;v.heading=angle(heading);
  v.vx=Math.sin(v.heading)*speed;v.vz=-Math.cos(v.heading)*speed;v.speed=Math.abs(speed);v.wheelSpin+=speed*dt/.36;v.brakeLight=false;
  return true;
}
function disembark(s:GameState,p:NpcState,w:WorldDefinition) {
  const v=s.vehicles.find(v=>v.id===p.vehicleId);
  const at=v?[...vehicleExitPositions(v),...vehicleExitPositions(v,3.5,5)].find(a=>clearFootSegment(a,a,w,.62)
    &&s.vehicles.every(other=>!pointVehicleContact(a,.65,other))
    &&s.peds.every(other=>other===p||other.health<=0||other.mode==='riding'||gap(a,other)>1.15)
    &&(!!s.player.vehicleId||gap(a,s.player)>1.15)):undefined;
  if(!at)return false;
  p.x=at.x;p.z=at.z;p.previous={...at,heading:p.heading};p.vehicleId=null;p.mode='waiting';p.path=[];p.pathIndex=0;p.repathTimer=0;p.moving=false;
  return true;
}
export function countyRareEligible(s:GameState,id:RareId):boolean {
  return id.startsWith('K') && (id!=='K07'||!!sourceGuard(s));
}

export function startCountyRare(s:GameState,r:RareRun,w:WorldDefinition,h:RareHooks):void {
  if(!countyRareDefinition(r.id))return;r.stage=0;r.progress=0;r.flags.commandHeld=false;r.flags.hornHeld=false;
  switch(r.id) {
    case 'K01':
      spawn(s,r,w,'ref','Orin · referee',L.K01.referee,0xb18f54);
      spawn(s,r,w,'red','Rafi · red crew',{x:1207,z:-130},0xb66551);
      spawn(s,r,w,'blue','Bess · blue crew',{x:1206,z:-121},0x587c9d);
      r.values.tags=0;r.values.timeLeft=85;r.flags.carrying=false;r.flags.opponentCrown=false;r.values.throwAge=2;rememberPoint(r,'crown',L.K01.crown);
      say(h,r,'ORIN','One crown. Your own stand. Soft fruit only. Red crew or blue?',L.K01.referee);break;
    case 'K02':
      spawn(s,r,w,'perrin','Perrin',L.K02.pay,0x81947a);
      spawn(s,r,w,'mate','Perrin’s mate',{x:1654,z:-310},0x7b6b5f,90,true);
      spawn(s,r,w,'keeper','Yard keeper',L.K02.keeper,0x9e8c68);
      if(!vehicle(s,r,h,'lift','quay-forklift',L.K02.lift,-Math.PI/2)||!vehicle(s,r,h,'van','union-panel',L.K02.van,-Math.PI/2)){h.fail('The co-op apron is occupied. Perrin withdraws his offer.');return;}
      r.flags.carrying=false;r.flags.blocked=false;r.flags.alerted=false;rememberPoint(r,'load',L.K02.load);
      say(h,r,'PERRIN','Yes, the lock is broken. Yes, it is stolen. Two hundred for putting that pallet in the van. Your call.');break;
    case 'K03': {
      spawn(s,r,w,'mina','Mina',L.K03.guide,0x91a596);const v=vehicle(s,r,h,'van','union-panel',L.K03.van,-Math.PI/2);
      if(!v){h.fail('Another vehicle occupies the practice space. Mina calls a break.');return;}
      r.values.vanHealth=v.health;r.values.settled=0;r.values.signalUntil=0;r.flags.demonstrated=false;
      say(h,r,'MINA','I know what reverse does. I just keep running out of road. You can show me, or stand where I can see you.');break;
    }
    case 'K04':
      spawn(s,r,w,'gareth','Gareth',L.K04.witness,0x907255);spawn(s,r,w,'operator','Saw operator',L.K04.body,0x6b7475,0);
      spawn(s,r,w,'owner','Shed owner',{x:1567,z:-656},0x8c8d7d);
      r.flags.stopped=false;r.flags.cordoned=false;r.flags.called=false;r.values.response=0;
      say(h,r,'GARETH','He was gone before you came. Please stop that belt. I can still hear it.');break;
    case 'K05': {
      spawn(s,r,w,'alma','Alma',L.K05.seller,0xaa987d);spawn(s,r,w,'local','Local bidder',L.K05.local,0x7c8e75);spawn(s,r,w,'outside','Outside bidder',L.K05.outside,0x6c7e92);
      const v=vehicle(s,r,h,'lot','workhorse',L.K05.vehicle,0);if(!v){h.fail('Alma cannot clear the lot from the driveway. The inspection is postponed.');return;}
      r.values.startHealth=v.health;r.values.demoGate=0;r.flags.demonstrated=false;
      say(h,r,'ALMA','They mean well, keeping the bids low. But I need the money. Show it working if you want. I decide who gets it.');break;
    }
    case 'K06': {
      spawn(s,r,w,'shepherd','Shepherd',L.K06.shepherd,0x8d9d76);
      const pickup=vehicle(s,r,h,'pickup','workhorse',{x:1661,z:60},Math.PI),feed=vehicle(s,r,h,'feed','bramble-ute',L.K06.feed,Math.PI);
      if(!pickup||!feed){h.fail('The fold lane is occupied. The shepherd waits for the vehicles to clear.');return;}
      const ram=spawn(s,r,w,'ram','Ram',pickup,0xc3bb9f,100);ram.x=pickup.x;ram.z=pickup.z;
      r.flags.inPickup=true;r.flags.gateOpen=false;r.values.beepUntil=0;r.values.jump=0;
      say(h,r,'SHEPHERD','He follows the feed truck’s beeper. Take the little ute. A short horn call, then slowly back toward the gate.');break;
    }
    case 'K07': {
      const original=sourceGuard(s);if(!original){h.fail('The man from the Crown yard is not here.');return;}
      const proxy=spawn(s,r,w,'guard','The Crown guard',L.K07.guard,0x747f73,original.health);
      r.text.guardId=original.id;proxy.health=Math.min(proxy.health,original.health);r.values.guardHealth=proxy.health;r.flags.helped=false;r.flags.boundary=false;
      say(h,r,'CROWN GUARD','Hold that gate— Oh. You. I was told not to let you leave. That is what happened.');break;
    }
    case 'K08':
      spawn(s,r,w,'hugh','Hugh',L.K08.driver,0x9e895c);r.values.lines=0;r.flags.sitting=false;r.flags.message=false;
      say(h,r,'HUGH','Nothing wrong. I wanted to eat one lunch sitting down. You can have the other cup.');break;
    case 'K09':
      spawn(s,r,w,'keeper','Dara · depot keeper',L.K09.keeper,0x899a9d);spawn(s,r,w,'thief','Contractor',L.K09.thief,0x7d796c,80,true);spawn(s,r,w,'apprentice','Tobin · apprentice',L.K09.apprentice,0xa69a64);
      if(!vehicle(s,r,h,'van','union-panel',L.K09.van,-Math.PI/2)){h.fail('The contractor cannot clear the enclosure. The crew leaves.');return;}
      r.flags.truth=false;r.flags.exposed=false;r.flags.fighting=false;r.flags.blocking=false;r.values.loading=0;
      say(h,r,'DARA','I run this enclosure. That is my lock in his pocket. The young one does not know whose truck he is loading.');break;
    case 'K10':
      spawn(s,r,w,'sera','Sera',L.K10.maker,0x91a395);
      r.values.lastNote=-1;r.values.noteAt=-10;
      if(r.episode===0){r.values.answer=0;say(h,r,'SERA','You answered. Most people hurry away. Try the bell by the timber landing. Listen for what comes back.');}
      else if(r.episode===1){r.values.notes=0;r.text.motif='';r.values.lastNote=-1;say(h,r,'SERA','Choose four notes. Walk between them. Leave a gap if you like. The gaps belong in it too.');}
      else {spawn(s,r,w,'listener','Fen listener',L.K10.audience,0xb2a17f);r.values.performance=0;r.flags.performing=false;say(h,r,'SERA','We will play your walk back to you. It will rust eventually. That is allowed.');}break;
    case 'K11':
      spawn(s,r,w,'left','Niles',L.K11.left,0x8c806d,70);spawn(s,r,w,'right','Vernon',L.K11.right,0x727c89,60);
      spawn(s,r,w,'observer','Rae · drain keeper',{x:1402,z:-529},0x969270);
      r.flags.committed=false;r.values.shots=0;r.flags.intervened=false;
      say(h,r,'NILES','These are loaded. Your signal means we shoot. Do not mistake what we are asking you to witness.');break;
    case 'K12': {
      const jo=spawn(s,r,w,'jo','Jo · expedition lead',L.K12.crew,0xb2c0bd),sol=spawn(s,r,w,'sol','Sol · navigator',{x:802,z:-683},0xc2b692);
      for(const [i,p]of [jo,sol].entries())if(gap(p,r.origin)>90&&gap(p,s.player)>90){const at=safePoint(s,w,{x:r.origin.x+i*3,z:r.origin.z+i*2});p.x=at.x;p.z=at.z;p.vehicleId=null;p.mode='waiting';}
      if(r.episode>0)vehicle(s,r,h,'crew-car','roan-family',{x:815,z:-687},0);
      r.values.waypoint=0;r.values.teamHold=0;r.flags.started=false;r.flags.shortRoute=false;r.flags.observing=false;
      r.values.joHealth=jo.health;r.values.solHealth=sol.health;
      say(h,r,'JO',r.episode===0?'Simulation only. Nobody is stranded. We need one person to keep the team together.':r.episode===1?'Fen relay or road loop? You choose the route. Read each marker, then bring us together at the Ridge.':'The exercise is over. Come down to Bracken Mere with us. No instructions this time.');break;
    }
  }
  h.capture();
}

function liftCountyPallet(s:GameState,r:RareRun,w:WorldDefinition,h:RareHooks) {
  const v=car(s,r,'lift');if(!v||s.player.vehicleId!==v.id||!stopped(v))return;
  if(r.flags.carrying){r.flags.carrying=false;rememberPoint(r,'load',{x:v.x+Math.sin(v.heading)*2.3,z:v.z-Math.cos(v.heading)*2.3});note(h,r,'Pallet set on the apron. You can square up and take it again.');h.capture();return;}
  const load=locate(r,'load',L.K02.load),d=gap(v,load),front=((load.x-v.x)*Math.sin(v.heading)-(load.z-v.z)*Math.cos(v.heading))/Math.max(.01,d);
  if(d>3.5||d<1.3||front<.82||!clearFootSegment(v,load,w,.12)){note(h,r,'Stop square to the pallet. Put the forks toward it, about a vehicle length away.');return;}
  r.flags.carrying=true;rememberPoint(r,'load',{x:v.x+Math.sin(v.heading)*2.3,z:v.z-Math.cos(v.heading)*2.3});
  say(h,r,'PERRIN','Careful with it. Receiving is behind the van. Or you can put it across my exit.');h.capture();
}
function orbitRoute(r:RareRun):Vec2[] {
  if(r.episode===0)return [{x:806,z:-685},{x:810,z:-690},{x:800,z:-687}];
  return r.flags.shortRoute?[L.K12.relay,L.K12.ridge]:[{x:915,z:-612},{x:1425,z:-525},L.K12.ridge];
}

export function useCountyRare(s:GameState,r:RareRun,targetId:string,w:WorldDefinition,h:RareHooks):boolean {
  const target=countyRareView(s,r.id,r).targets.find(t=>t.id===targetId);
  if(!target || gap(rarePlayer(s),target)>(target.radius??3.5)+.25)return false;
  switch(r.id) {
    case 'K01':
      if(targetId==='red'||targetId==='blue'){
        if(armed(s)){say(h,r,'ORIN','Holster that first. Soft fruit is the whole point.');break;}
        r.text.team=targetId;stage(r,1,h,'Take the crown to your stand. Aim and press Q to toss soft produce; ordinary dodge still works.');
      }
      else if(targetId==='crown'){r.flags.carrying=true;stage(r,2,h,'Crown in hand. Reach your stand without being tagged.');}
      else if(targetId==='steal'){r.flags.stolen=true;r.flags.carrying=true;r.text.committedOutcome='Kian stole the harvest crown.';stage(r,3,h,'The referee calls you a thief. Leave the apron with the crown if that is your choice.');}
      break;
    case 'K02':
      if(targetId==='accept'){r.flags.accepted=true;stage(r,1,h,'Take the forklift. Stop with the tines facing the pallet, then use Q to lift. The job is a burglary.');}
      else if(targetId==='refuse')finish(r,h,'Kian refused the theft. Perrin found no favor to collect.');
      else if(targetId==='lift')liftCountyPallet(s,r,w,h);
      else if(targetId==='loadvan'){
        const lift=car(s,r,'lift'),van=car(s,r,'van');
        if(!lift||!van||s.player.vehicleId!==lift.id||!stopped(lift)||!r.flags.carrying||gap(locate(r,'load',L.K02.load),van)>5.5){note(h,r,'Bring the raised pallet to the van’s rear and stop.');break;}
        r.flags.carrying=false;r.flags.stolen=true;rememberPoint(r,'load',L.K02.van);
        r.text.committedOutcome='Kian knowingly loaded the stolen machine.';
        finish(r,h,'Perrin paid for the stolen machine. Its place at the co-op is empty.',200);
      }else if(targetId==='blockvan'){
        const lift=car(s,r,'lift');if(!lift||s.player.vehicleId!==lift.id||!stopped(lift)||!r.flags.carrying){note(h,r,'Stop the forklift with the pallet raised before setting it across the exit.');break;}
        if(gap(locate(r,'load',L.K02.load),L.K02.blocked)>2){note(h,r,'Turn the forks toward the exit. The pallet itself needs to cover the lane.');break;}
        r.flags.carrying=false;r.flags.blocked=true;r.flags.alerted=true;
        stage(r,2,h,'Pallet across the van’s path. The keeper is coming. Perrin’s mate wants the lane back.');
      }else if(targetId==='keeper'){r.flags.alerted=true;stage(r,2,h,'The keeper calls out. Perrin’s mate turns toward Kian.');}
      break;
    case 'K03':
      if(targetId==='coach'){
        const mina=person(s,r,'mina'),v=car(s,r,'van');if(mina&&v){mina.vehicleId=v.id;mina.mode='riding';}
        stage(r,1,h,'Stand behind the van where Mina can see you. Hold Q to signal her toward your position. Release Q to stop.');
      }else if(targetId==='demo'){r.flags.demonstrated=true;stage(r,2,h,'Take the van. Reverse slowly into the marked bay and stop straight.');}
      else if(targetId==='finish')finish(r,h,r.flags.demonstrated?'Kian demonstrated the reverse. Mina stayed to practice.':'Mina put the van in the bay herself. Kian’s signal was enough.');
      else if(targetId==='break')finish(r,h,'Mina called a break. She kept the keys and the decision to practice again.');
      break;
    case 'K04':
      if(targetId==='stop'){r.flags.stopped=true;note(h,r,'The drive belt winds down. The silence is worse for a moment.');}
      else if(targetId==='cordon'){r.flags.cordoned=true;note(h,r,'The workers keep the apron clear. Nobody goes back through the belt.');}
      else if(targetId==='call'){r.flags.called=true;r.values.response=0;say(h,r,'DISTRICT RESPONSE','We have the location. Keep the machinery stopped. Someone will meet you at the apron.');}
      else if(targetId==='stay'){r.flags.stayed=true;stage(r,1,h,'Stay near Gareth while the response comes through. There is no rescue to race.');}
      else if(targetId==='leave')finish(r,h,'Kian secured what he could and left the workers waiting for the response.');
      break;
    case 'K05':
      if(targetId==='demonstrate'){r.flags.demonstrated=true;r.values.demoGate=0;stage(r,1,h,'Drive the lot through the two demonstration marks, then return it straight and stop.');}
      else if(targetId==='decline')stage(r,2,h,'The bidders wait on Alma. The local offer is $450; the outside offer without a demonstration is $500.');
      else if(targetId==='demo-marker'){
        const v=car(s,r,'lot');if(!v||s.player.vehicleId!==v.id||!stopped(v)){note(h,r,'Stop the auction pickup inside the mark.');break;}
        r.values.demoGate=value(r,'demoGate')+1;
        if(r.values.demoGate>=3){r.values.damage=Math.max(0,value(r,'startHealth',100)-v.health);stage(r,2,h,'The demonstration is finished. Alma hears both offers.');}else h.capture();
      }
      else if(targetId==='local'){r.text.buyer='local';r.values.price=450;finish(r,h,'Alma accepted the local buyer’s $450 offer. The pickup stayed in Heron Acres.');}
      else if(targetId==='outside'){
        r.text.buyer='outside';r.values.price=r.flags.demonstrated?Math.max(500,780-Math.round(value(r,'damage')*10)):500;
        finish(r,h,`Alma accepted the outside offer of $${r.values.price}. The money mattered more than keeping the lot nearby.`);
      }
      break;
    case 'K06':
      if(targetId==='gate'){r.flags.gateOpen=true;note(h,r,'The shepherd has the gate. Use the feed ute’s horn, then lead the ram through slowly.');h.capture();}
      else if(targetId==='finish')finish(r,h,'The ram ate the last ribbon. The shepherd took down the show sign.');
      break;
    case 'K07':
      if(targetId==='help'){r.flags.agreed=true;stage(r,1,h,'Hold the gate while he brings the barrel through. Helping is not forgiveness.');}
      else if(targetId==='boundary'){r.flags.boundary=true;say(h,r,'KIAN','You do not get to ask me to forget it.');syncGuard(s,r);finish(r,h,'Kian set a boundary. The man keeps his distance at the allotments.');}
      else if(targetId==='leave'){syncGuard(s,r);finish(r,h,'Kian left the favor unclaimed. No apology was accepted.');}
      break;
    case 'K08':
      if(targetId==='sit'){r.flags.sitting=true;stage(r,1,h,'A little quiet. Stand up whenever you want.');}
      else if(targetId==='message'){r.flags.message=true;say(h,r,'HUGH','Tell them I will call when I am done. That is the whole message.');}
      else if(targetId==='leave'){r.flags.friendly=value(r,'lines')>=2;finish(r,h,r.flags.friendly?'Hugh brings two cups to this lay-by now.':'Kian left Hugh to finish one lunch sitting down.');}
      break;
    case 'K09':
      if(targetId==='apprentice'){r.flags.truth=true;say(h,r,'TOBIN','A notice in the window. Day work. He said everybody had gone home.');stage(r,1,h,'Bring Tobin within speaking distance of the real keeper, or stop the contractor from loading.');}
      else if(targetId==='keeper'){r.flags.exposed=true;stage(r,2,h,'Dara names the missing equipment. The contractor abandons the story and heads for the van.');}
      else if(targetId==='block'){r.flags.blocking=true;stage(r,1,h,'Kian holds the equipment. Stay beside it until Dara reaches the apprentice.');}
      else if(targetId==='challenge'){r.flags.fighting=true;stage(r,2,h,'The contractor comes at Kian. Tobin backs away from both of them.');}
      else if(targetId==='withdraw')finish(r,h,'Kian withdrew from the confrontation. Dara reported the missing load herself.');
      break;
    case 'K10': {
      if(targetId.startsWith('bell')){
        const i=Number(targetId.slice(-1));if(!Number.isInteger(i)||i<0||i>2)return false;
        r.values.lastNote=i;r.values.noteAt=r.elapsed;h.emit('mission','rare_bell',{ref:r.id,value:i,...L.K10.bells[i],text:['Low bell','Middle bell','High bell'][i]});
        if(r.episode===0){r.flags['heard'+i]=true;r.values.answer=(r.flags.heard0?1:0)+(r.flags.heard1?1:0)+(r.flags.heard2?1:0);
          if(r.values.answer>=3)finish(r,h,'The bells answered from three pieces of dry ground. Sera invited Kian to make a phrase.',0,true);
        }else if(r.episode===1){
          const count=value(r,'notes');if(count<4){r.text.motif=(r.text.motif??'')+String(i);r.values['gap'+count]=count?clamp(r.elapsed-value(r,'previousNote'),.6,4):1;r.values.previousNote=r.elapsed;r.values.notes=count+1;}
          if(value(r,'notes')===4)stage(r,1,h,'Four notes recorded. Confirm the phrase at Sera’s stand, or begin it again.');
        }
      }else if(targetId==='reset'){r.values.notes=0;r.text.motif='';stage(r,0,h,'A new phrase. Choose four notes and their pauses.');}
      else if(targetId==='confirm')finish(r,h,'Kian left Sera a four-note walk through the fen. The performance will use his phrase.',0,true);
      else if(targetId==='perform'){r.flags.performing=true;r.values.performance=0;r.values.nextNote=.8;stage(r,1,h,'Listen from the dry bank. The landscape answers Kian’s phrase.');}
      else if(targetId==='keep'){r.flags.bellKept=true;finish(r,h,'Kian kept the spare bell. The outdoor instrument is allowed to change with the weather.');}
      else if(targetId==='leave')finish(r,h,'Kian left the spare bell for the next visitor. His phrase remains part of the fen.');
      break;
    }
    case 'K11':
      if(targetId==='refuse'){r.flags.refused=true;finish(r,h,'Without a willing witness, the men put the pistols away. Kian did not signal.');}
      else if(targetId==='talkleft'||targetId==='talkright'){
        r.flags.intervened=true;say(h,r,'KIAN',targetId==='talkleft'?'You wanted an apology. Being dead will not make him mean it.':'He insulted you. Do not give him the rest of your life as well.');stage(r,1,h,'One man lowers his pistol. Wait until they separate.');
      }else if(targetId==='interrupt'){r.flags.intervened=true;stage(r,1,h,'Kian steps between their chosen positions. The men lower their pistols.');}
      else if(targetId==='signal'){
        r.flags.committed=true;r.values.shots=0;r.text.committedOutcome='Kian knowingly gave the signal for two men to shoot at one another.';
        resolveDuelVolley(s,r,w,h);stage(r,2,h,'Kian gives the signal. The shots are committed.');
      }
      break;
    case 'K12':
      if(targetId==='start'){r.flags.started=true;r.values.waypoint=0;stage(r,1,h,'Walk the marked formation without sprinting away from the crew. This is an exercise.');}
      else if(targetId==='short'||targetId==='road'){r.flags.shortRoute=targetId==='short';r.flags.started=true;r.values.waypoint=0;stage(r,1,h,'Read each relay marker in order. A car with three seats carries the whole team; walking also works.');}
      else if(targetId==='marker'){
        const crew=[person(s,r,'jo'),person(s,r,'sol')],ride=currentCar(s);
        if(crew.some(p=>!p||p.health<=0||gap(p,target)>9)||(ride&&!stopped(ride))){note(h,r,'The whole team must reach this marker. Stop and let both crew members catch up.');break;}
        const next=value(r,'waypoint')+1,last=r.episode===1&&next>=orbitRoute(r).length;
        if(last){
          for(const p of crew)if(p?.vehicleId)disembark(s,p,w);
          if(crew.some(p=>p?.vehicleId)){note(h,r,'The team needs room to get out. Move the car clear of the obstruction, then finish the rendezvous.');break;}
        }
        r.values.waypoint=next;h.emit('mission','rare_signal',{ref:r.id,value:next,text:'Relay acknowledged. The team logs the landmark.'});
        if(last)finish(r,h,'The county expedition reached its rendezvous. Jo wants to show Kian what the exercise was imitating.',0,true);else h.capture();
      }else if(targetId==='join'){r.flags.started=true;stage(r,1,h,'Meet the crew on Bracken Mere’s timber landing. No countdown this time.');}
      else if(targetId==='observe'){
        const crew=[person(s,r,'jo'),person(s,r,'sol')];
        if(crew.some(p=>!p||p.vehicleId||gap(p,L.K12.mere)>10)){note(h,r,'Wait for Jo and Sol to reach the landing with you.');break;}
        r.flags.observing=true;stage(r,2,h,'The helmets come off. Stand by the telescope for the crew’s last quiet minute.');
      }
      else if(targetId==='patch'){r.flags.patch=true;finish(r,h,'Orbit Zero gave Kian a handmade expedition patch. The crew keeps rehearsing without him.');}
      break;
  }
  if(s.rare?.active===r)h.capture();return true;
}

/** A signal commits both ordinary hitscan shots before the pause menu can abandon the activity. */
function resolveDuelVolley(s:GameState,r:RareRun,w:WorldDefinition,h:RareHooks) {
  const a=person(s,r,'left'),b=person(s,r,'right');if(!a||!b)return;
  const shooters=[a,b].filter(p=>p.health>0);
  for(const shooter of shooters){
    const target=shooter===a?b:a,d=Math.max(.01,gap(shooter,target)),dx=(target.x-shooter.x)/d,dz=(target.z-shooter.z)/d;
    const hit=traceShot(s,shooter,dx,dz,d+2,w,shooter.id),body=!s.player.vehicleId?rayActor(shooter,dx,dz,s.player,d+2):null;
    const playerHit=!!body&&body.distance<hit.distance,to=playerHit?{x:shooter.x+dx*body!.distance,z:shooter.z+dz*body!.distance}:hit;
    const flesh=playerHit||hit.kind==='npc'||hit.kind==='civilian'||hit.kind==='animal';
    h.emit('combat','rare_duel_shot',{ref:r.id,...point(shooter),shot:{weapon:'sidearm',fromX:shooter.x,fromZ:shooter.z,toX:to.x,toZ:to.z,hitKind:flesh?'flesh':hit.kind==='vehicle'?'metal':hit.kind==='world'?'concrete':'none'}});
    if(playerHit){
      r.flags.playerShot=true;
      const damage=applyPlayerDamage(s,WEAPONS.sidearm.damage);
      h.emit('combat','damage_impact',{...point(s.player),value:damage,impact:{source:'firearm',targetKind:'player',targetId:'player',instigatorId:shooter.id,directionX:dx,directionZ:dz,damage,fatal:s.player.health<=0,strength:.5}});
    }else if(hit.kind==='npc'){
      damageNpc(s,hit.target,WEAPONS.sidearm.damage,'firearm',dx,dz,.65,h.emit,w,shooter.id);
      if(hit.target!==a&&hit.target!==b){r.flags.bystanderHit=true;if(hit.target.health<=0)r.flags.bystanderKilled=true;}
    }else if(hit.kind==='civilian'){
      damageCivilian(s,hit.target,WEAPONS.sidearm.damage,'firearm',dx,dz,.65,h.emit,shooter.id,w);
      r.flags.bystanderHit=true;if(hit.target.health<=0)r.flags.bystanderKilled=true;
    }
    else if(hit.kind==='animal') emitAnimalDamage(s,hit.id,WEAPONS.sidearm.damage,'firearm',h.emit,shooter.id,{x:dx,z:dz});
    else if(hit.kind==='world') impactStreetProp(s,w,hit.id,{
      source:'firearm',damage:WEAPONS.sidearm.damage,dx,dz,strength:.65,instigatorId:shooter.id,
    },h.emit);
    else if(hit.kind==='vehicle'){
      const damage=Math.min(hit.target.health,WEAPONS.sidearm.damage*.45/effectiveDamageResistance(hit.target));
      hit.target.health=Math.max(0,hit.target.health-damage);recordVehicleDamage(hit.target,damage,dx,dz,'firearm');
      h.emit('combat','damage_impact',{...point(hit),value:damage,impact:{source:'firearm',targetKind:'vehicle',targetId:hit.target.id,instigatorId:shooter.id,directionX:dx,directionZ:dz,damage,fatal:hit.target.health<=0,strength:.3}});
    }
  }
  r.values.shots=shooters.length;r.values.leftHealth=a.health;r.values.rightHealth=b.health;
  r.flags.death=a.health<=0||b.health<=0;r.flags.injury=a.health<70||b.health<60;
  const observer=person(s,r,'observer');r.flags.witness=!!observer&&observer.health>0&&gap(observer,s.player)<22&&clearFootSegment(observer,s.player,w,.08);
  r.text.committedOutcome=duelOutcome(r);
  h.capture();
}
function duelOutcome(r:RareRun) {
  if(r.flags.bystanderKilled)return 'Kian gave the signal. A bystander died in the line of fire.';
  if(r.flags.death)return 'Kian signaled the duel. A man died.';
  if(r.flags.bystanderHit)return 'Kian gave the signal. A bystander was struck by the actual shots.';
  if(r.flags.playerShot)return 'Kian gave the signal, then stood in the line of fire.';
  return r.flags.injury?'Kian signaled the duel. The men were wounded by their actual shots.':'Kian gave the signal. The shots struck intervening cover instead of the two men.';
}

function softTag(s:GameState,r:RareRun,h:RareHooks) {
  if(value(r,'tagCooldown')>r.elapsed||s.foot.dodgeTimer>0)return;
  r.values.tags=value(r,'tags')+1;r.values.tagCooldown=r.elapsed+2.2;
  if(r.flags.carrying){r.flags.carrying=false;rememberPoint(r,'crown',s.player);r.stage=1;}
  note(h,r,'Tagged with soft fruit. The crown stays where it fell.');h.capture();
}
function harvestStep(s:GameState,r:RareRun,input:GameInput,dt:number,w:WorldDefinition,h:RareHooks) {
  if(r.stage===0)return;
  if(armed(s)){finish(r,h,'The referee ended the game when Kian drew a real weapon.');return;}
  const red=person(s,r,'red'),blue=person(s,r,'blue'),ref=person(s,r,'ref');
  if([red,blue,ref].some(p=>p&&p.health<85)){finish(r,h,'Someone was actually hurt. The harvest game stopped.');return;}
  r.values.timeLeft=Math.max(0,value(r,'timeLeft',85)-dt);
  const opponent=r.text.team==='red'?blue:red;
  if(opponent&&!frozen(s,opponent)){
    if(value(r,'fruitAge',99)<1.4){
      const old=locate(r,'fruit',opponent);r.values.fruitAge+=dt;r.values.fruitX+=value(r,'fruitVX')*dt;r.values.fruitZ+=value(r,'fruitVZ')*dt;
      const fruit=locate(r,'fruit',opponent);if(gap(fruit,s.player)<.9){softTag(s,r,h);r.values.fruitAge=2;}
      else if(!clearFootSegment(old,fruit,w,.08))r.values.fruitAge=2;
    }else if(r.elapsed>=value(r,'nextThrow')&&gap(opponent,s.player)<12&&clearFootSegment(opponent,s.player,w,.1)){
      const d=Math.max(1,gap(opponent,s.player));rememberPoint(r,'fruit',opponent);
      r.values.fruitVX=(s.player.x-opponent.x)/d*8;r.values.fruitVZ=(s.player.z-opponent.z)/d*8;r.values.fruitAge=0;r.values.nextThrow=r.elapsed+3.2;
      opponent.heading=Math.atan2(s.player.x-opponent.x,opponent.z-s.player.z);opponent.mode='windup';opponent.actionTimer=.4;
    }
    const theirStand=r.text.team==='red'?L.K01.blue:L.K01.red;
    if(r.elapsed>value(r,'opponentRest')){
      walkTo(opponent,r.flags.opponentCrown?theirStand:r.flags.carrying?s.player:locate(r,'crown',L.K01.crown),2.6,dt,s,w,r.flags.carrying?2:.65);
      if(!r.flags.carrying&&!r.flags.opponentCrown&&gap(opponent,locate(r,'crown',L.K01.crown))<1.15){r.flags.opponentCrown=true;note(h,r,'The other crew has the crown. A soft throw will knock it loose.');}
    }
    if(r.flags.opponentCrown){rememberPoint(r,'crown',opponent);if(gap(opponent,theirStand)<1.2){finish(r,h,'The other crew brought the crown home. Kian left with fruit stains and an invitation to the next harvest.');return;}}
    if(input.command&&!r.flags.commandHeld&&r.elapsed>=value(r,'nextOwnThrow')&&!s.player.vehicleId){
      rememberPoint(r,'throw',s.player);r.values.throwVX=s.foot.aimX*10;r.values.throwVZ=s.foot.aimZ*10;r.values.throwAge=0;r.values.nextOwnThrow=r.elapsed+1.3;
      h.emit('mission','rare_soft_throw',{ref:r.id,...point(s.player),text:'Soft apple away.'});
    }
    if(value(r,'throwAge',99)<1.2){
      const old=locate(r,'throw',s.player);r.values.throwAge+=dt;r.values.throwX+=value(r,'throwVX')*dt;r.values.throwZ+=value(r,'throwVZ')*dt;
      const thrown=locate(r,'throw',s.player);
      if(gap(thrown,opponent)<.95){
        r.values.throwAge=2;r.values.opponentRest=r.elapsed+2.8;r.values.nextThrow=r.elapsed+3.5;
        if(r.flags.opponentCrown){r.flags.opponentCrown=false;rememberPoint(r,'crown',opponent);}
        note(h,r,'Soft tag. The other crew counts to three before moving.');h.capture();
      }else if(!clearFootSegment(old,thrown,w,.08))r.values.throwAge=2;
    }
  }
  if(r.flags.carrying)rememberPoint(r,'crown',s.player);
  const goal=r.text.team==='red'?L.K01.red:L.K01.blue;
  if(r.flags.carrying&&!s.player.vehicleId&&gap(s.player,goal)<1.5&&r.stage!==3){r.flags.won=true;finish(r,h,`Kian brought the crown home for the ${r.text.team} crew. Orin painted the result on the farm board.`);return;}
  if(r.stage===3&&gap(s.player,r.origin)>24){finish(r,h,'Kian absconded with the harvest crown. The board has a very unflattering picture of him.');return;}
  r.progress=clamp(1-value(r,'timeLeft',85)/85,0,.95);
  if(value(r,'timeLeft')===0)finish(r,h,'The other crew kept the crown. Kian earned more fruit stains than glory.');
}
function quietWorkStep(s:GameState,r:RareRun,input:GameInput,dt:number,w:WorldDefinition,h:RareHooks) {
  const lift=car(s,r,'lift'),mate=person(s,r,'mate'),keeper=person(s,r,'keeper');
  if(!lift||lift.health<=0){h.fail('The forklift is disabled. Perrin’s job is over.');return;}
  if(r.stage===1&&s.player.vehicleId===lift.id&&input.command&&!r.flags.commandHeld)liftCountyPallet(s,r,w,h);
  if(r.flags.carrying){
    const at={x:lift.x+Math.sin(lift.heading)*2.3,z:lift.z-Math.cos(lift.heading)*2.3};
    if(!clearFootSegment(at,at,w,.95)||s.vehicles.some(v=>v!==lift&&pointVehicleContact(at,.9,v))||s.peds.some(p=>p.health>0&&p.mode!=='riding'&&gap(p,at)<1.1)){
      Object.assign(lift,lift.previous);stopCar(lift);
      if(r.elapsed>value(r,'bumpAt')){note(h,r,'Load clearance. Back out and square up.');r.values.bumpAt=r.elapsed+2;}
    }else rememberPoint(r,'load',at);
    r.values.loadHeading=lift.heading;
  }else if(!r.flags.stolen){
    const load=locate(r,'load',L.K02.load);
    for(const v of s.vehicles)if(pointVehicleContact(load,.85,v)&&Math.abs(v.speed)>.05){Object.assign(v,v.previous);stopCar(v);}
    if(!s.player.vehicleId&&gap(s.player,load)<1.1){
      const d=Math.max(.01,gap(s.player,load)),p={x:load.x+(s.player.x-load.x)/d*1.12,z:load.z+(s.player.z-load.z)/d*1.12};
      if(clearFootSegment(s.player,p,w,.5)){s.player.x=p.x;s.player.z=p.z;}
    }
  }
  if(r.stage===2){
    if(mate&&mate.health>0){styleFighter(mate);fight(s,mate,[],dt,w,h.emit);}
    if(keeper&&!frozen(s,keeper))walkTo(keeper,{x:1641,z:-318},2.2,dt,s,w,.7);
    if((!mate||mate.health<=0)&&keeper&&gap(keeper,{x:1641,z:-318})<2){
      r.flags.saved=true;finish(r,h,r.flags.blocked?'The pallet stopped the van. The keeper kept the machine; Perrin avoids Kian.':'The keeper reached the load. The attempted burglary left a repaired lock and an angry former colleague.');
    }
  }
}

export function stepCountyRare(s:GameState,r:RareRun,input:GameInput,dt:number,w:WorldDefinition,h:RareHooks):void {
  switch(r.id){
    case 'K01':harvestStep(s,r,input,dt,w,h);break;
    case 'K02':quietWorkStep(s,r,input,dt,w,h);break;
    case 'K03': {
      const v=car(s,r,'van'),mina=person(s,r,'mina');if(!v||v.health<=0||!mina||mina.health<=0){h.fail('The lesson stopped because someone or the van was hurt.');break;}
      if(mina.vehicleId===v.id){mina.x=v.x;mina.z=v.z;mina.heading=v.heading;}
      if(r.stage===1){
        if(input.command&&!s.player.vehicleId&&gap(s.player,v)<18&&gap(s.player,v)>4.2){
          moveCoachedCar(s,v,s.player,true,dt,w);
        }else stopCar(v);
      }
      if(r.stage===1||r.stage===2){
        const reverse=(v.x-v.previous.x)*Math.sin(v.heading)-(v.z-v.previous.z)*Math.cos(v.heading);
        if(reverse<0)r.values.reverseDistance=value(r,'reverseDistance')-reverse;
        const parked=gap(v,L.K03.bay)<2.2&&Math.abs(angle(v.heading+Math.PI/2))<.4&&stopped(v);
        r.values.settled=parked?value(r,'settled')+dt:0;r.progress=clamp(1-gap(v,L.K03.bay)/32,0,.94);
        if(value(r,'settled')>1&&value(r,'reverseDistance')>5){stopCar(v);disembark(s,mina,w);stage(r,3,h,'The van is square in the bay. Mina looks back at the space she just made.');}
      }
      break;
    }
    case 'K04': {
      const witness=person(s,r,'gareth');if(!witness||witness.health<=0){h.fail('The witness was hurt. The response is still on its way.');break;}
      if(r.flags.called&&r.flags.stopped){
        r.values.response=value(r,'response')+dt;
        if(value(r,'response')>12){
          const responder=spawn(s,r,w,'response','County responder',{x:1560,z:-651},0xa8bcb4);
          walkTo(responder,L.K04.cordon,2.6,dt,s,w,.8);
          if(gap(responder,L.K04.cordon)<1.5&&r.flags.stayed&&gap(s.player,witness)<8&&!s.player.vehicleId){r.flags.responseArrived=true;finish(r,h,'Kian stayed with Gareth until the response arrived. The saw bay closes; the operator does not come back.');}
        }
      }
      r.progress=((r.flags.stopped?1:0)+(r.flags.cordoned?1:0)+(r.flags.called?1:0))/4;
      break;
    }
    case 'K05': {
      const v=car(s,r,'lot');if(!v||v.health<=0){h.fail('The final lot was wrecked. Alma closed the auction.');break;}
      if(r.stage===1){r.values.damage=Math.max(0,value(r,'startHealth',100)-v.health);r.progress=value(r,'demoGate')/3;}
      break;
    }
    case 'K06': {
      const ram=person(s,r,'ram'),feed=car(s,r,'feed'),pickup=car(s,r,'pickup');
      if(!ram||ram.health<=0){r.flags.harmed=true;h.fail('The ram was seriously hurt. The shepherd ended the attempt.');break;}
      if(!feed||!pickup||feed.health<=0){h.fail('The feed vehicle is disabled. The shepherd takes over.');break;}
      if(s.player.vehicleId===feed.id&&input.horn)r.values.beepUntil=r.elapsed+3;
      if(r.flags.inPickup){
        ram.x=pickup.x;ram.z=pickup.z;
        if(value(r,'beepUntil')>r.elapsed&&gap(feed,pickup)<13){r.flags.inPickup=false;r.values.jump=1;rememberPoint(r,'landing',{x:pickup.x-3.2,z:pickup.z});}
      }else if(value(r,'jump')>0){
        const land=locate(r,'landing',ram),d=gap(ram,land),step=Math.min(d,3.2*dt);
        if(d>.05){ram.x+=(land.x-ram.x)/d*step;ram.z+=(land.z-ram.z)/d*step;}
        if(d<.3)r.values.jump=0;
      }else if(!frozen(s,ram)&&value(r,'beepUntil')>r.elapsed&&feed.speed<4.5){
        const behind={x:feed.x-Math.sin(feed.heading)*4.8,z:feed.z+Math.cos(feed.heading)*4.8};
        const old=point(ram);walkTo(ram,behind,1.9,dt,s,w,1);
        if(!r.flags.gateOpen&&old.x<1664.2&&ram.x>=1664.2){ram.x=old.x;ram.z=old.z;ram.moving=false;}
      }
      r.values.ramHealth=ram.health;r.progress=clamp(1-gap(ram,L.K06.pen)/25,0,.94);
      if(r.flags.gateOpen&&gap(ram,L.K06.pen)<3.7&&r.stage!==2){r.flags.home=true;stage(r,2,h,'The shepherd has him. The last of the ribbon is gone.');}
      break;
    }
    case 'K07': {
      const p=person(s,r,'guard'),priorHealth=value(r,'guardHealth',p?.health??0);syncGuard(s,r);
      if(!p||p.health<priorHealth||p.health<=0){r.flags.harmed=true;r.text.committedOutcome='The encounter with the Crown guard ended in violence.';h.fail(r.text.committedOutcome);break;}
      if(r.stage===1&&gap(s.player,L.K07.gate)<2.8&&!s.player.vehicleId){
        r.values.holding=value(r,'holding')+dt;walkTo(p,{x:1583,z:-120},1.4,dt,s,w,.6);
        rememberPoint(r,'barrel',p);
        r.progress=clamp(value(r,'holding')/7,0,.95);
        if(gap(p,{x:1583,z:-120})<1){r.flags.helped=true;syncGuard(s,r);finish(r,h,'Kian held the gate. He did not forgive the man. Their later nod remains awkward.');}
      }
      break;
    }
    case 'K08': {
      if(!r.flags.sitting)break;
      const lines=['Had a man sign for twelve milk churns. Asked if the milk was included.','That bend by the orchard looks different in the rain. I always slow down before I remember why.','I know it is only lunch. That is rather the point.','I will call them when I have finished. You can stay, or get on with your night.'];
      const index=value(r,'lines');if(index<lines.length&&r.stageTime>5+index*8){say(h,r,'HUGH',lines[index],L.K08.driver);r.values.lines=index+1;}
      r.progress=clamp(value(r,'lines')/4,0,1);
      if(gap(s.player,L.K08.seat)>4||s.player.vehicleId){r.flags.friendly=value(r,'lines')>=2;finish(r,h,r.flags.friendly?'Hugh brings two cups to this lay-by now.':'Kian left Hugh to finish one lunch sitting down.');}
      break;
    }
    case 'K09':utilityStep(s,r,dt,w,h);break;
    case 'K10':bellsStep(s,r,dt,h);break;
    case 'K11':witnessStep(s,r,dt,w,h);break;
    case 'K12':orbitStep(s,r,input,dt,w,h);break;
  }
  r.flags.commandHeld=!!input.command;r.flags.hornHeld=!!input.horn;
}

function utilityStep(s:GameState,r:RareRun,dt:number,w:WorldDefinition,h:RareHooks) {
  const keeper=person(s,r,'keeper'),thief=person(s,r,'thief'),apprentice=person(s,r,'apprentice'),van=car(s,r,'van');
  if(!keeper||!apprentice||keeper.health<=0||apprentice.health<=0){h.fail('Someone at the enclosure was hurt. The loading stopped in confusion.');return;}
  if(!thief||thief.health<=0){r.flags.stopped=true;finish(r,h,'The contractor was put down. Dara kept the equipment; Tobin did not return to his crew.');return;}
  if(r.flags.truth&&!r.flags.exposed&&!frozen(s,apprentice)){
    if(gap(apprentice,s.player)<24)walkTo(apprentice,s.player,2.5,dt,s,w,2.5);
  }
  if(r.flags.blocking&&!r.flags.exposed&&gap(s.player,L.K09.load)<3.2&&!s.player.vehicleId){
    walkTo(keeper,apprentice,2.4,dt,s,w,2);
    if(gap(keeper,apprentice)<3){r.flags.exposed=true;stage(r,2,h,'Dara names the depot and the load. Tobin puts his end down. The contractor heads for his van.');}
  }
  if(r.flags.fighting){styleFighter(thief);fight(s,thief,[apprentice],dt,w,h.emit);return;}
  if(r.flags.exposed||r.flags.loaded){
    if(!van||van.health<=0){r.flags.stopped=true;finish(r,h,'The contractor’s van could not leave. Dara took the apprentice’s account and secured the load.');return;}
    if(!frozen(s,apprentice))walkTo(apprentice,keeper,2.3,dt,s,w,2);
    if(thief.vehicleId!==van.id){
      const door=vehicleExitPositions(van)[0];walkTo(thief,door,2.9,dt,s,w,.8);
      if(gap(thief,door)<1.2&&s.player.vehicleId!==van.id){thief.vehicleId=van.id;thief.mode='riding';}
    }else{
      thief.x=van.x;thief.z=van.z;thief.heading=van.heading;
      const escaped=gap(van,L.K09.van)>24;
      if(escaped){disembark(s,thief,w);finish(r,h,r.flags.loaded?'The contractor got the load away. Dara remembers that Kian left the apprentice in the middle.':'The contractor left empty-handed. Tobin stayed with the real keeper.');return;}
      moveCoachedCar(s,van,{x:1420,z:-720},false,dt,w);
      r.values.escapeHold=van.speed<.15?value(r,'escapeHold')+dt:0;
      if(value(r,'escapeHold')>5){
        disembark(s,thief,w);r.flags.fighting=true;
        say(h,r,'CONTRACTOR','You want to hold my van? Fine.');
      }
    }
  }else{
    const blocking=r.flags.blocking&&gap(s.player,L.K09.load)<3.2&&!s.player.vehicleId;
    if(!blocking){
      if(!frozen(s,thief))walkTo(thief,value(r,'loading')%12<6?L.K09.load:{x:van?.x??L.K09.van.x,z:(van?.z??L.K09.van.z)+3.2},1.6,dt,s,w,1.3);
      r.values.loading=value(r,'loading')+dt;
    }
    if(value(r,'loading')>=65){
      r.flags.loaded=true;r.text.committedOutcome='The contractor loaded the depot equipment while Kian was present.';
      stage(r,2,h,'The final crate is in the van. The contractor calls the apprentice; Tobin hesitates.');
    }
  }
  r.progress=r.flags.exposed?.8:clamp(value(r,'loading')/65,0,.7);
}

function bellsStep(s:GameState,r:RareRun,_dt:number,h:RareHooks) {
  const sera=person(s,r,'sera');
  if(!sera||sera.health<=0){h.fail('The gathering ended when Sera was hurt. The bells remain where she hung them.');return;}
  if(r.episode===0){r.progress=value(r,'answer')/3;return;}
  if(r.episode===1){r.progress=value(r,'notes')/4;return;}
  if(!r.flags.performing||r.stage!==1)return;
  const motif=/^[012]{4}$/.test(r.text.motif??'')?r.text.motif:'0120';
  const count=value(r,'performance');r.progress=clamp(count/8,0,.95);
  if(count<8&&r.stageTime>=value(r,'nextNote',.8)){
    const i=Number(motif[count%4]);r.values.lastNote=i;r.values.noteAt=r.elapsed;r.values.performance=count+1;
    r.values.nextNote=r.stageTime+value(r,'gap'+((count+1)%4),1.2)+(count===3?2:0);
    h.emit('mission','rare_bell',{ref:r.id,value:i,...L.K10.bells[i],text:`${['Low','Middle','High'][i]} bell · ${count<4?'Kian’s phrase':'the answer'}`});
  }else if(count>=8&&r.stageTime>value(r,'nextNote')+2){
    stage(r,2,h,'The last note gives the fen back its ordinary sounds. Sera offers a spare bell. Keep it, or leave it for another visitor.');
  }
}

function witnessStep(s:GameState,r:RareRun,dt:number,w:WorldDefinition,h:RareHooks) {
  const left=person(s,r,'left'),right=person(s,r,'right');
  if(!left||!right){h.fail('The two men could not continue. Kian gave no further signal.');return;}
  if(!r.flags.committed&&(left.health<70||right.health<60)){
    r.flags.injury=true;r.flags.death=left.health<=0||right.health<=0;
    r.text.committedOutcome=r.flags.death?'A man died before the duel could be signaled.':'Violence broke up the meeting before a signal.';
    finish(r,h,r.text.committedOutcome);return;
  }
  if(r.stage===1){
    walkTo(left,{x:1399,z:-523},2.1,dt,s,w,.7);walkTo(right,{x:1422,z:-526},2.1,dt,s,w,.7);
    if(r.stageTime>5){r.flags.prevented=true;finish(r,h,'The men separated alive. Neither got the respectable ending he had rehearsed.');}
  }else if(r.stage===2&&r.stageTime>2.1){
    r.flags.death=left.health<=0||right.health<=0;r.flags.injury=left.health<70||right.health<60;
    r.text.committedOutcome=duelOutcome(r);
    if(left.health>0){left.mode='retreat';left.lastKnown=point(s.player);}
    if(right.health>0){right.mode='retreat';right.lastKnown=point(s.player);}
    const observer=person(s,r,'observer');
    if(r.flags.witness&&observer?.health){say(h,r,'RAE','You raised your hand. I saw that.',observer);r.text.witnessAccount='Rae at North Drain saw Kian signal the duel.';}
    finish(r,h,r.text.committedOutcome+(r.flags.witness?' Rae at the drain remembers who raised his hand.':' The surviving men remember the signal.'));
  }
}

function orbitCrew(s:GameState,r:RareRun,dt:number,w:WorldDefinition) {
  const crew=[person(s,r,'jo'),person(s,r,'sol')].filter((p):p is NpcState=>!!p),v=currentCar(s);
  const otherSeats=v?s.peds.filter(p=>p.vehicleId===v.id&&!crew.includes(p)).length:0;
  const fits=!!v&&resolveVehicleModel(v).seats>=3+otherSeats;
  crew.forEach((p,i)=>{
    if(p.health<=0||frozen(s,p))return;
    if(p.vehicleId){
      if(v&&p.vehicleId===v.id){p.x=v.x;p.z=v.z;p.heading=v.heading;return;}
      if(!disembark(s,p,w))return;
    }
    if(v&&fits&&stopped(v)){
      const exits=vehicleExitPositions(v),door=exits[i%exits.length];walkTo(p,door,2.5,dt,s,w,.7);
      if(gap(p,door)<1.1){p.vehicleId=v.id;p.mode='riding';p.x=v.x;p.z=v.z;}
    }else if(!v){
      const target=r.episode===2&&r.stage>=2?{x:L.K12.mere.x+(i?2.2:-2.2),z:L.K12.mere.z}:{x:s.player.x+(i?1.1:-1.1),z:s.player.z+1.5};
      walkTo(p,target,2.6,dt,s,w,r.episode===2&&r.stage>=2?.7:2.7);
    }
  });
  return crew;
}

function orbitStep(s:GameState,r:RareRun,input:GameInput,dt:number,w:WorldDefinition,h:RareHooks) {
  const crew=[person(s,r,'jo'),person(s,r,'sol')];
  if(crew.some((p,i)=>!p||p.health<=0||p.health<value(r,i?'solHealth':'joHealth',85))){h.fail('The simulation stopped because someone was actually hurt.');return;}
  if(!r.flags.started)return;
  const together=orbitCrew(s,r,dt,w);
  if(r.episode===0){
    const route=orbitRoute(r),index=value(r,'waypoint'),mark=route[Math.min(index,route.length-1)];
    const ready=!s.player.vehicleId&&!input.sprint&&gap(s.player,mark)<2.2&&together.every(p=>gap(p,mark)<5.5);
    r.values.teamHold=ready?value(r,'teamHold')+dt:0;r.progress=(index+clamp(value(r,'teamHold')/1.4,0,1))/route.length;
    if(value(r,'teamHold')>1.4){
      r.values.waypoint=index+1;r.values.teamHold=0;
      if(index+1>=route.length){r.flags.exercise=true;finish(r,h,'Orbit Zero completed a very small landing. Jo invited Kian on the county expedition.',0,true);return;}
      say(h,r,'SOL',index===0?'Formation holds. Apparently the planet is mostly nettles.':'Sample acknowledged. It is a stone. Keep the team together.');h.capture();
    }
  }else if(r.episode===1){
    r.progress=value(r,'waypoint')/orbitRoute(r).length;
  }else if(r.stage===1){
    r.progress=clamp(1-gap(rarePlayer(s),L.K12.mere)/750,0,.7);
  }else if(r.stage===2){
    if(gap(s.player,L.K12.mere)>8||s.player.vehicleId)return;
    r.values.stargaze=value(r,'stargaze')+dt;r.progress=clamp(value(r,'stargaze')/26,0,1);
    const beat=value(r,'skyBeat');
    if(beat===0&&value(r,'stargaze')>3){say(h,r,'JO','We have not been anywhere. I still like having a crew.');r.values.skyBeat=1;}
    else if(beat===1&&value(r,'stargaze')>11){say(h,r,'SOL','That light there. Take your time. Nobody is grading the looking.');r.values.skyBeat=2;}
    else if(beat===2&&value(r,'stargaze')>22){say(h,r,'JO','The patch is yours. The next exercise will probably be smaller.');r.values.skyBeat=3;stage(r,3,h,'Take the handmade patch from Jo. The crew stays by the water.');}
  }
}

/** The same authored scene dresses invitations, active play and the saved aftermath. */
export function countyRareView(s:GameState,id:RareId,r:RareRun|null,record?:RareRecord):RareView {
  const def=countyRareDefinition(id),memory=r??record,flags=memory?.flags??{},values=memory?.values??{},text=memory?.text??{};
  const done=!!record?.completed&&!r,episode=r?.episode??Math.max(0,(record?.episode??0)-(done?1:0));
  const out:RareView={id,title:def?.title??'County encounter',phase:r?(text.line??def?.cue??''):record?.outcome||def?.cue||'',accent:def?.accent??0x9bac91,progress:r?.progress??(done?1:0),props:[],actors:[],targets:[]};
  const loc=(key:string,fallback:Vec2):Vec2=>({x:values[key+'X']??fallback.x,z:values[key+'Z']??fallback.z});
  const live=(slot:string)=>s.peds.find(p=>p.id===pid(id,slot));
  const ride=(slot:string)=>s.vehicles.find(v=>v.id===pid(id,slot));
  const target=(key:string,label:string,at:Vec2,radius=2.4,inVehicle=false)=>{if(r)out.targets.push({id:key,label,...point(at),radius,inVehicle});};
  const prop=(key:string,kind:string,label:string,at:Vec2,status:RarePropView['status']='idle',extra:Partial<RarePropView>={})=>out.props.push({id:key,kind,label,...point(at),status,...extra});
  const actor=(slot:string,name:string,at:Vec2,color:number,pose:RareCastView['pose']='standing')=>{
    const p=live(slot);if(!p&&done)return;
    out.actors!.push({id:pid(id,slot),name:text['name_'+slot]??name,color:values['color_'+slot]??color,...point(p??at),heading:p?.heading,pose:p?.health===0?'down':pose});
  };
  switch(id){
    case 'K01': {
      actor('ref','Orin · referee',L.K01.referee,0xb18f54);actor('red','Rafi · red crew',{x:1207,z:-130},0xb66551);actor('blue','Bess · blue crew',{x:1206,z:-121},0x587c9d);
      prop('red','harvest-bin','Red crew',L.K01.red,'choice',{color:0xb66551});prop('blue','harvest-bin','Blue crew',L.K01.blue,'choice',{color:0x587c9d});
      if(!done||!flags.stolen)prop('crown','crown',flags.won?'Harvest King':'The crowned turnip',loc('crown',L.K01.crown),flags.carrying?'spent':'target');
      if(r&&values.fruitAge<1.4)prop('fruit','produce','Soft apple',loc('fruit',L.K01.crown),'idle',{progress:values.fruitAge/1.4});
      if(r&&values.throwAge<1.2)prop('player-fruit','produce','Kian’s soft throw',loc('throw',L.K01.crown),'idle',{progress:values.throwAge/1.2});
      if(done)prop('score','auction-board',flags.stolen?'CROWN THIEF':flags.won?'KIAN · HARVEST KING':'NEXT HARVEST, THEN',{x:1196,z:-123},'spent',{variant:flags.won?'winner':flags.stolen?'thief':'visitor'});
      if(r?.stage===0){target('red','Join the red crew',L.K01.red);target('blue','Join the blue crew',L.K01.blue);target('steal','Take the crown and run',L.K01.crown,1.5);}
      else if(r&&!flags.carrying&&!flags.opponentCrown)target('crown','Pick up the crown',loc('crown',L.K01.crown),1.6);
      if(r&&r.stage>0)out.pressure=`${Math.ceil(values.timeLeft??85)}s · ${values.tags??0} soft tags · Q toss · dodge to evade · ${flags.carrying?'reach your '+text.team+' stand':'recover the turnip'}`;
      break;
    }
    case 'K02': {
      actor('perrin','Perrin',L.K02.pay,0x81947a);actor('mate','Perrin’s mate',{x:1654,z:-310},0x7b6b5f);actor('keeper','Yard keeper',L.K02.keeper,0x9e8c68);
      if(!flags.stolen)prop('load','pallet','Co-op machine',loc('load',L.K02.load),flags.carrying?'target':done?'spent':'idle',{heading:values.loadHeading??0,progress:flags.carrying?1:0});
      prop('lock','utility-cabinet',done&&flags.saved?'New lock · keeper retains the machine':'Broken co-op lock',{x:1632,z:-320},done?'spent':'idle',{variant:flags.saved?'secured':'broken'});
      if(r?.stage===0){target('accept','Accept the burglary · $200',L.K02.pay);target('refuse','Refuse the stolen load',{x:1625,z:-313});}
      if(r?.stage===1){
        const lift=ride('lift'),van=ride('van');
        if(lift&&s.player.vehicleId===lift.id){
          if(flags.carrying&&van){
            target('loadvan','Load the stolen machine',{x:van.x-Math.sin(van.heading)*5.8,z:van.z+Math.cos(van.heading)*5.8},3.1,true);
            target('blockvan','Set pallet across the exit',{x:L.K02.blocked.x-2.3,z:L.K02.blocked.z},2.5,true);
          }else target('lift','Lift pallet · Q also works',loc('load',L.K02.load),3.6,true);
        }
        target('keeper','Alert the keeper',live('keeper')??L.K02.keeper);
      }
      if(r)out.pressure=r.stage===2?'The mate fights normally. The keeper is securing the yard.':'Square the forks to the pallet. Stop before Q. Vehicle changes are allowed.';
      break;
    }
    case 'K03': {
      actor('mina','Mina',L.K03.guide,0x91a596,r?.stage===1?'working':'standing');
      prop('bay','reverse-bay',done?'Mina’s practice bay':'Reverse bay',L.K03.bay,'target',{heading:-Math.PI/2});
      prop('cone-a','cone','Keep clear',{x:1076,z:-498});prop('cone-b','cone','Keep clear',{x:1084,z:-504});
      if(r?.stage===0){target('coach','Let Mina drive · guide with Q',L.K03.guide);target('demo','Demonstrate the reverse',{x:1061,z:-504});}
      if(r&&r.stage<3)target('break','Call a break',{x:1068,z:-494});
      if(r?.stage===3)target('finish','Give Mina the keys',live('mina')??L.K03.bay);
      if(r?.stage===1)out.pressure='Stand behind the van. Hold Q to call Mina toward you; release to stop. Do not stand in her path.';
      if(r?.stage===2)out.pressure='Reverse at least 5m. Stop straight in the bay, facing west.';
      break;
    }
    case 'K04':
      actor('gareth','Gareth',L.K04.witness,0x907255);actor('operator','Saw operator',L.K04.body,0x6b7475,'down');actor('owner','Shed owner',{x:1567,z:-656},0x8c8d7d);
      if(live('response'))actor('response','County responder',L.K04.cordon,0xa8bcb4,'working');
      prop('saw','saw-machine',flags.stopped?'Motor isolated':'Still running',L.K04.motor,'idle',{progress:flags.stopped?1:0});
      prop('control','saw-control','Motor isolator',{x:1570,z:-666},flags.stopped?'spent':'target');
      prop('radio','radio','District response',L.K04.radio,flags.called?'spent':'target');
      if(flags.cordoned||done)prop('cordon','cordon','Saw bay closed',L.K04.cordon,'spent');
      if(r){if(!flags.stopped)target('stop','Stop the saw drive',{x:1570,z:-666});if(!flags.cordoned)target('cordon','Keep the apron clear',L.K04.cordon);if(!flags.called)target('call','Call district response',L.K04.radio);if(flags.called&&flags.stopped&&!flags.stayed)target('stay','Stay with Gareth',live('gareth')??L.K04.witness);target('leave','Leave the workers waiting',{x:1566,z:-655});out.pressure='There is no rescue timer. The operator died before Kian arrived.';}
      break;
    case 'K05': {
      actor('alma','Alma',L.K05.seller,0xaa987d);actor('local','Local bidder',L.K05.local,0x7c8e75);actor('outside','Outside bidder',L.K05.outside,0x6c7e92);
      prop('board','auction-board',done?`SOLD · $${values.price??0}`:'LAST LOT · ALMA’S AUCTION',{x:870,z:-334},done?'spent':'idle',{variant:text.buyer??'open'});
      prop('keys','keytray','Final lot keys',{x:876,z:-326});
      if(r?.stage===0){target('demonstrate','Demonstrate the final lot',{x:876,z:-326});target('decline','Hear the bids without a demo',L.K05.seller);}
      if(r?.stage===1){const marker=[L.K05.a,L.K05.b,L.K05.vehicle][Math.min(2,values.demoGate??0)];prop('demo','reverse-bay','Demonstration mark',marker,'target');target('demo-marker','Stop the pickup in this mark',marker,3,true);out.pressure=`${Math.max(0,Math.ceil(values.damage??0))} body damage · damaging the lot reduces the outside bid.`;}
      if(r?.stage===2){target('local','Recommend local buyer · $450',L.K05.local);target('outside',`Recommend outside buyer · $${flags.demonstrated?Math.max(500,780-Math.round((values.damage??0)*10)):500}`,L.K05.outside);}
      break;
    }
    case 'K06': {
      actor('shepherd','Shepherd',L.K06.shepherd,0x8d9d76);const ram=live('ram');
      prop('ram','ram',ram&&ram.health<=0?'The ram was hurt':'Uninvited champion',ram??L.K06.ram,flags.home?'spent':'idle',{heading:ram?.heading??0,progress:(ram?.health??100)/100,variant:flags.inPickup?'pickup':'ground'});
      prop('gate','stock-gate','Fold gate',L.K06.gate,flags.gateOpen?'spent':'target',{heading:Math.PI/2,progress:flags.gateOpen?1:0});
      if(r&&!flags.gateOpen)target('gate','Ask the shepherd to hold the gate',L.K06.gate);
      if(r?.stage===2)target('finish','Leave the champion with his keeper',live('shepherd')??L.K06.shepherd);
      if(r)out.pressure='Use the feed ute. H sounds its beeper; the ram follows behind at walking speed. Bring him through the west opening.';
      break;
    }
    case 'K07':
      actor('guard','The Crown guard',L.K07.guard,0x747f73,r?.stage===1?'working':'standing');
      prop('barrel','barrel','Rain barrel',loc('barrel',L.K07.barrel),flags.helped?'spent':'idle');
      prop('gate','allotment-gate','Allotment gate',L.K07.gate,flags.helped?'spent':'target',{heading:Math.PI/2,progress:flags.helped||r?.stage===1&&gap(s.player,L.K07.gate)<2.8?1:0});
      if(r?.stage===0){target('help','Hold the gate',L.K07.guard);target('boundary','Set a boundary',{x:1570,z:-117});target('leave','Leave without answering',{x:1579,z:-116});}
      if(r?.stage===1)out.pressure='Stand beside the gate at the eastern end of the path. This favor does not forgive the Crown yard.';
      break;
    case 'K08':
      actor('hugh','Hugh',L.K08.driver,0x9e895c,'sitting');prop('lunch','picnic-seat','One lunch sitting down',{x:1205,z:25});
      prop('thermos','thermos',flags.friendly?'Two cups':'Tea',L.K08.driver,'idle',{variant:flags.friendly?'two':'one'});prop('pager','pager','Dispatch is calling',L.K08.pager,flags.message?'spent':'idle');
      if(r){if(!flags.sitting)target('sit','Sit beside Hugh',L.K08.seat,2.3);if(!flags.message)target('message','Ask about the pager',L.K08.pager,1.4);target('leave','Finish the lunch',{x:1211,z:24},2);out.pressure='Leave the seat whenever you want. There is no hidden emergency.';}
      break;
    case 'K09':
      actor('keeper','Dara · depot keeper',L.K09.keeper,0x899a9d);actor('thief','Contractor',L.K09.thief,0x7d796c);actor('apprentice','Tobin · apprentice',L.K09.apprentice,0xa69a64);
      prop('cabinet','utility-cabinet','Ridge Exchange equipment',{x:1384,z:-732},done?'spent':'idle');if(!flags.loaded)prop('load','crate','Unauthorized load',L.K09.load,flags.exposed?'spent':'target');
      if(r&&r.stage<2){
        if(!flags.truth)target('apprentice','Ask Tobin who hired him',live('apprentice')??L.K09.apprentice);
        if(flags.truth&&gap(live('apprentice')??L.K09.apprentice,live('keeper')??L.K09.keeper)<6)target('keeper','Let Dara identify the load',live('keeper')??L.K09.keeper);
        if(!flags.blocking)target('block','Hold the equipment here',L.K09.load,2);
        target('challenge','Confront the contractor',live('thief')??L.K09.thief,2);
        target('withdraw','Withdraw from the dispute',{x:1364,z:-725});
        out.pressure=`The load is moving · ${Math.max(0,65-Math.floor(values.loading??0))}s. Stay close to Tobin if you want him to follow.`;
      }
      break;
    case 'K10': {
      actor('sera','Sera',L.K10.maker,0x91a395);if(episode>=2)actor('listener','Fen listener',L.K10.audience,0xb2a17f);
      L.K10.bells.forEach((at,i)=>{
        const pulse=r&&values.lastNote===i?clamp(1-(r.elapsed-(values.noteAt??-100))/2.2,0,1):0;
        prop('bell'+i,'fen-bell',['Low bell','Middle bell','High bell'][i],at,done?'spent':'target',{progress:pulse,variant:String(i)});
        if(r&&(episode===0||(episode===1&&(values.notes??0)<4)))target('bell'+i,['Sound the low bell','Sound the middle bell','Sound the high bell'][i],at,2.5);
      });
      prop('listen','listen-marker','Dry listening bank',{x:1201,z:-656},'choice');
      if(r&&episode===1&&r.stage===1){target('confirm','Keep this four-note phrase',{x:1203,z:-657});target('reset','Compose another phrase',{x:1197,z:-661});}
      if(r&&episode===2){if(r.stage===0)target('perform','Hear Kian’s phrase',L.K10.maker);if(r.stage===2){target('keep','Keep the spare bell',{x:1197,z:-661});target('leave','Leave it for the next visitor',{x:1205,z:-655});}}
      if(r)out.pressure=episode===0?`${values.answer??0}/3 bells answered`:episode===1?`${values.notes??0}/4 notes · footsteps and pauses shape the phrase`:'Eight notes: your phrase, then its answer.';
      break;
    }
    case 'K11':
      actor('left','Niles',L.K11.left,0x8c806d);actor('right','Vernon',L.K11.right,0x727c89);
      actor('observer','Rae · drain keeper',{x:1402,z:-529},0x969270,'working');
      prop('line','duel-marker','A deliberately chosen line',{x:1412.5,z:-520},done?'spent':'choice',{heading:Math.PI/2});
      prop('left-pistol','pistol','Loaded pistol',live('left')??L.K11.left,done?'spent':'idle');prop('right-pistol','pistol','Loaded pistol',live('right')??L.K11.right,done?'spent':'idle');
      if(r?.stage===0){target('talkleft','Talk Niles down',live('left')??L.K11.left,2);target('talkright','Talk Vernon down',live('right')??L.K11.right,2);target('refuse','Refuse to witness',L.K11.refuse,1.6);target('interrupt','Step between their positions',{x:1412.5,z:-520},.85);target('signal','Give the signal · they will shoot',{x:1412,z:-523},1.2);out.pressure='The pistols are real. Signaling commits both shots immediately. Refusal causes no unseen death.';}
      break;
    case 'K12': {
      const looking=episode===2&&!!flags.observing;
      actor('jo','Jo · expedition lead',L.K12.crew,0xb2c0bd,looking?'sitting':'standing');actor('sol','Sol · navigator',{x:802,z:-683},0xc2b692,looking?'sitting':'standing');
      prop('sled','space-sled','ORBIT ZERO · ground simulation',L.K12.sled,'idle');prop('board','missionboard',done?'EXPEDITION COMPLETE':'SIMULATION · NO EMERGENCY',L.K12.console,done?'spent':'choice');
      if(episode===2)prop('telescope','telescope','The actual sky',L.K12.mere,looking?'spent':'target');
      if(r?.stage===0){
        if(episode===0)target('start','Join the landing exercise',L.K12.console);
        else if(episode===1){target('short','Take the fen relay route',{x:797,z:-687});target('road','Take the road landmark route',{x:804,z:-687});}
        else target('join','Join the crew at Bracken Mere',L.K12.console);
      }else if(r&&episode<2){
        const route=orbitRoute(r),mark=route[Math.min(values.waypoint??0,route.length-1)];prop('waypoint','orbit-marker',episode===0?'Formation rendezvous':'Expedition relay',mark,'target');
        if(episode===1)target('marker','Read relay · keep the crew together',mark,4,true);
        out.pressure=episode===0?'Walk to the next floor mark. Keep both crew members close and pause together.':'Use a vehicle with at least three seats. Stop to let both crew board. Read each marked relay in order.';
      }else if(r&&episode===2){
        if(r.stage===1)target('observe','Look through the telescope',L.K12.mere,3);
        if(r.stage===3)target('patch','Accept the expedition patch',live('jo')??L.K12.mere,3);
        out.pressure=r.stage===1?'Travel together to Bracken Mere. Stop before the landing and continue on foot.':'Take a moment by the water. The crew has nowhere else to be.';
      }
      break;
    }
  }
  return out;
}
