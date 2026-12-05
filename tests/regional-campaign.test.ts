import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD } from '../game/world';
import { createRetaliationChapter } from '../game/core/chapter';
import { activeVehicle, captureCheckpoint, completeWitnessStatement, EMPTY_INPUT, FIXED_STEP, interact, objectiveFor, stepGame, switchProtagonist } from '../game/core/simulation';
import { restoreSave, serializeSave } from '../game/core/save';
import { freshHighWater } from '../game/high-water';
import { PLACES, destination, freshRegional, regionalBeat, STEPS, type Beat } from '../game/regions/chapter';
import { REGIONS, GATEWAYS, inOpenLand } from '../game/regions/world';
import { type Vec2, type GameState } from '../game/core/types';
import { countyOpen, playableWorld } from '../game/bellwether';
import { findStreetRoute, worldCollisionIndex, NAVIGATION_CLEARANCE } from '../game/navigation';
import { segmentMeetsLot } from '../game/regions/atlas';
import { availableStations } from '../game/radio-content';
import { cityContactPoint, cityContract, contractsForStage } from '../game/city-activities';
import { canStoreCar } from '../game/core/safehouse';
import { dispatchOffice, recoveryBay } from '../game/dispatch-office';
import { interactionPrompt } from '../game/core/simulation';
import { APRON } from '../game/siren-test';
import { regionalPrompt } from '../game/core/regional-campaign';
import { stoppedForPassengers, canteenServing } from '../game/core/county-vehicles';
import { BUS_SERVICES } from '../game/regions/transit';
import { CHAPTER_SAVE_PREFIX, REGIONAL_REVIEW_PREFIX, loadCurrentShift, storeCheckpoint } from '../game/storage';
import { readFileSync } from 'node:fs';

function initial(){
  const s=createRetaliationChapter(WORLD);
  Object.assign(s.retaliation!,{stage:'done',gate:'south',lane:'wide',share:'wages',handedBack:true});
  s.rewardLedger.push('m11_pay');
  s.highWater={...freshHighWater(),beat:'done',answer:'challenged'};
  captureCheckpoint(s,WORLD);
  return restoreSave(serializeSave(s),WORLD);
}
function saveAgain(s:GameState){
  captureCheckpoint(s,WORLD);
  return restoreSave(serializeSave(s),WORLD);
}
function position(s:GameState,point:Vec2,driving:boolean){
  const other=s.protagonists.active==='mara'?'kian':'mara';
  const carId=s.regional?.ride??(s.protagonists.poses[other].vehicleId==='starter'?'crown':'starter');
  const last=activeVehicle(s);if(last)last.driver=null;
  const vehicle=driving?s.vehicles.find(v=>v.id===carId):undefined;
  if(driving)assert.ok(vehicle,'Expected car '+carId);
  if(vehicle){
    Object.assign(vehicle,point,{heading:0,driver:'player',health:100,vx:0,vz:0,speed:0});
    Object.assign(vehicle.previous,point,{heading:0});
  }
  Object.assign(s.player,point,{heading:0,vehicleId:vehicle?.id??null});
}
function use(s:GameState,beat:Beat,point=destination(s,beat)){
  const st=STEPS[beat];
  if(s.protagonists.active!==st.owner)assert.equal(switchProtagonist(s,WORLD),true,'Switch to '+st.owner+' for '+beat);
  assert.equal(regionalBeat(s),beat,'Expected '+beat);
  position(s,point,!['foot','winch'].includes(st.mode));
  if(st.mode==='pass'){stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);return;}
  interact(s,WORLD);
  for(let i=0;i<420&&regionalBeat(s)===beat&&['winch','board','unload'].includes(st.mode);i++)stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
  const cue=s.regional?.pendingStatement;
  if(cue){
    stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
    assert.equal(completeWitnessStatement(s,WORLD,cue),true);
  }
  assert.notEqual(s.regional?.beat,beat,'Failed to commit '+beat);
}
function atBeat(beat:Beat){
  const s=initial();s.regional={...freshRegional(),beat,saleStarted:true,sale:'shutter',copies:true};
  return s;
}
test('a regional review checkpoint leaves the player’s selected Continue slot intact',()=>{
  const rows=new Map<string,string>();
  const storage={getItem:(key:string)=>rows.get(key)??null,setItem:(key:string,value:string)=>{rows.set(key,value);}};
  const story=atBeat('confession');captureCheckpoint(story,WORLD);
  storeCheckpoint(storage,story,WORLD,CHAPTER_SAVE_PREFIX);
  const review=atBeat('home');captureCheckpoint(review,WORLD);
  storeCheckpoint(storage,review,WORLD,REGIONAL_REVIEW_PREFIX);
  assert.ok(rows.has(REGIONAL_REVIEW_PREFIX+'0'));
  assert.equal(rows.get('low-water:last-shift'),CHAPTER_SAVE_PREFIX);
  const resumed=loadCurrentShift(storage,WORLD);
  assert.equal(resumed.prefix,CHAPTER_SAVE_PREFIX);assert.equal(resumed.state?.regional?.beat,'confession');
});
test('the reopening morning sends a real district bus across Cut Creek to the company houses and school turnout',()=>{
  const watcher={x:1390.5,z:-757};
  for(const beat of ['home','confession','paper'] as const){
    const s=atBeat(beat);position(s,watcher,false);s.time=431.6;
    for(let i=0;i<50;i++)stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
    const bus=s.vehicles.find(v=>v.id==='upper-school');
    if(beat!=='confession'){assert.equal(bus,undefined);continue;}
    assert.ok(bus);assert.equal(bus.modelId,'bellwether-school-bus');
    const firstZ=bus.z;for(let i=0;i<180;i++)stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
    assert.ok(bus.z<firstZ-8 && bus.health===100,'northbound on the reopened deck');
    const duty=BUS_SERVICES.find(d=>d.id===bus.id)!;
    const company=duty.points.findIndex(p=>p.x===1379&&p.z===-1060),school=duty.points.findIndex(p=>p.x===1495&&p.z===-1632);
    assert.ok(company>=0 && school>company);
    assert.ok(duty.points.every(p=>Math.hypot(p.x-1328,p.z+1132)>28),'service bypasses the derelict garage');
  }
});
test('traffic holds for a pedestrian on the bridge and resumes when the crossing is clear',()=>{
  const s=atBeat('confession');
  position(s,{x:1395.43,z:-794},false);
  for(let i=0;i<60*10;i++)stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
  const bus=s.vehicles.find(v=>v.id==='upper-school')!;
  assert.ok(bus && bus.z>s.player.z+3 && bus.z<s.player.z+10 && bus.speed<.5);
  assert.equal(s.player.health,100);
  const stoppedAt=bus.z;
  Object.assign(s.player,{x:1390.2});
  for(let i=0;i<60*4;i++)stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
  assert.ok(bus.z<stoppedAt-8 && bus.health===100);
});
test('both school bus curbs allow a full stop and a clean departure',()=>{
  const duty=BUS_SERVICES.find(b=>b.id==='upper-school')!;
  for(const stop of duty.stops){
    const s=atBeat('confession'),{curb,seconds}=stop;
    const index=duty.points.findIndex(p=>p.x===curb.x&&p.z===curb.z);
    const distance=duty.points.slice(1,index+1).reduce((total,p,i)=>total+Math.hypot(p.x-duty.points[i].x,p.z-duty.points[i].z),0);
    s.time=(distance-26)/duty.speed;position(s,{x:curb.x,z:curb.z+7},false);
    let held=0,departed=false;
    for(let i=0;i<60*28;i++){
      stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
      const bus=s.vehicles.find(v=>v.id===duty.id);if(!bus)continue;
      const elapsed=stoppedForPassengers(bus,s.time);
      if(elapsed!==undefined)held=Math.max(held,elapsed);
      if(held>seconds-.1 && Math.hypot(bus.x-curb.x,bus.z-curb.z)>8 && bus.health===100){departed=true;break;}
    }
    assert.ok(departed,'bus leaves the curb at '+curb.x+','+curb.z+' after '+held+' seconds');
  }
});
test('the works coach brakes at the canteen, lets its crew out, and clears the turn under its own power',()=>{
  const s=atBeat('home');position(s,{x:385,z:-973},false);s.time=367;
  let stopX=0,actualHold=0,departed=false,open=false;
  for(let i=0;i<1500;i++){
    stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
    const bus=s.vehicles.find(v=>v.id==='north-works');if(!bus)continue;
    const held=stoppedForPassengers(bus,s.time);
    if(held!==undefined){stopX=bus.x;actualHold=Math.max(actualHold,held);open ||= canteenServing(s);}
    if(actualHold>7 && bus.x>stopX+7){departed=true;break;}
  }
  assert.ok(actualHold>7 && Math.abs(stopX-377)<2 && open,'coach holds the marked curb while the counter opens: '+[actualHold,stopX,open]);
  const coach=s.vehicles.find(v=>v.id==='north-works');
  assert.ok(departed,'rear of the coach clears the boarding area: '+[coach?.x,coach?.z,coach?.speed,coach?.routeIndex]);
  const crew=s.crowd.filter(p=>p.id.startsWith('county-clockhouse-'));
  assert.equal(crew.length,2);assert.ok(crew.every(p=>p.health===100 && p.z> -974),'crew reach the canteen pavement');
});
for(const saleFirst of [false,true])test('M17 separates the evidence and freight threads, freight first = '+saleFirst,()=>{
  let s=initial();
  assert.equal(objectiveFor(s,WORLD).mission,'M17');
  if(!saleFirst){use(s,'copy');s=saveAgain(s);assert.equal(s.regional?.copies,true);assert.equal(s.regional?.sale,null);}
  use(s,'sale');use(s,'shutter',PLACES.shutter);
  s=saveAgain(s);assert.equal(countyOpen(s),true);
  if(saleFirst){assert.equal(s.regional?.copies,false);use(s,'copy');}
  assert.equal(s.regional?.beat,'yard');
  for(const next of ['yard','approach','satchel','winch','rescue','escape','keys','effects','driveby','truth','residents','home'] as const){use(s,next);s=saveAgain(s);}
  assert.equal(s.regional?.beat,'confession');
});
test('tenants, coastal escort and both exhibition entrances keep their chapter state on reload',()=>{
  for(const quiet of [false,true]){
    let s=atBeat('confession');
    for(const b of ['confession','decide','return','tenants','paper','move','relocate','baird','wet','testimony','refuse','leave','sel','venue','cases','deliver','pass'] as const){
      if(quiet&&(b==='cases'||b==='deliver'))continue;
      if(b==='sel'&&quiet)s.story.privacy='sold';
      use(s,b,b==='paper'?(quiet?PLACES.quiet:PLACES.public):destination(s,b));
      s=saveAgain(s);
    }
    assert.equal(s.regional?.beat,'done');
    assert.equal(s.regional?.tenants,quiet?'quiet':'public');
    assert.equal(s.regional?.pass,quiet?'invited':'service');
  }
});
test('a restored witness exchange plays before its choice or mission completion, exactly once',()=>{
  for(const cue of ['depot','testimony'] as const){
    const s=atBeat(cue==='depot'?'confession':'baird');
    if(cue==='depot'){position(s,PLACES.depot,false);interact(s,WORLD);}
    else{
      use(s,'baird');use(s,'wet');position(s,PLACES.record,true);interact(s,WORLD);
      for(let i=0;i<420&&!s.regional?.pendingStatement;i++)stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
    }
    assert.equal(s.regional?.pendingStatement,cue);
    const resumed=saveAgain(s), jobs=resumed.stats.completedJobs;
    assert.equal(resumed.regional?.pendingStatement,cue);
    assert.equal(completeWitnessStatement(resumed,WORLD,cue),false);
    assert.equal(regionalPrompt(resumed),null);
    stepGame(resumed,EMPTY_INPUT,FIXED_STEP,WORLD);
    assert.equal(completeWitnessStatement(resumed,WORLD,cue),true);
    assert.equal(completeWitnessStatement(resumed,WORLD,cue),false);
    const after=saveAgain(resumed);
    assert.equal(after.regional?.pendingStatement,undefined);
    assert.equal(after.regional?.beat,cue==='depot'?'decide':'refuse');
    assert.equal(after.stats.completedJobs,jobs+(cue==='testimony'?1:0));
  }
});
test('dispatch and repairs move from the evacuated yard to the Bell Auto counter and apron',()=>{
  const s=atBeat('keys'),old=dispatchOffice().desk,newDesk=dispatchOffice(s.regional).desk;
  assert.deepEqual(recoveryBay(s.regional,WORLD.locations.yard),APRON);
  position(s,old,false);
  assert.doesNotMatch(interactionPrompt(s,WORLD)??'',/dispatch slip/i);
  position(s,newDesk,false);
  assert.equal(interactionPrompt(s,WORLD),'Pick up Tess’s keys');
  interact(s,WORLD);assert.equal(s.regional?.beat,'effects');
  assert.match(interactionPrompt(s,WORLD)??'',/slip.*Tess|Tess.*slip/i);
  interact(s,WORLD);assert.equal(s.sideJob.active,true);
  const current=saveAgain(s);
  assert.equal(current.sideJob.active,true);
  assert.equal(dispatchOffice(current.regional).clerk,'Tess');

  const ticket=current.vehicles.find(v=>v.id===current.sideJob.carId)!;
  assert.ok(ticket);
  position(current,{x:ticket.x+Math.cos(ticket.heading)*2.2,z:ticket.z+Math.sin(ticket.heading)*2.2},false);
  assert.match(interactionPrompt(current,WORLD)??'',/^Enter /);
  interact(current,WORLD); assert.equal(activeVehicle(current)?.id,ticket.id);
  for(const p of [ticket,current.player])Object.assign(p,APRON);
  assert.match(interactionPrompt(current,WORLD)??'',/Hand over/);
  const cash=current.player.cash;
  interact(current,WORLD);assert.equal(current.sideJob.active,false);
  assert.ok(current.player.cash>cash);
  const paid=current.player.cash;
  ticket.health=60;
  assert.match(interactionPrompt(current,WORLD)??'',/repair/i);
  interact(current,WORLD);assert.equal(ticket.health,100);
  assert.ok(current.player.cash<paid);
  assert.equal(saveAgain(current).sideJob.completed,current.sideJob.completed);
});
test('Guest List admits a first Palace escort and supplies the service vehicle at zero cash',()=>{
  const guest=atBeat('sel');guest.story.first='nia';guest.story.privacy='kept';use(guest,'sel');
  assert.equal(guest.regional?.pass,'invited');
  position(guest,PLACES.guest,true);
  interact(guest,WORLD);
  assert.equal(guest.regional?.beat,'pass');
  assert.equal(interactionPrompt(guest,WORLD),'Exit vehicle');
  interact(guest,WORLD);
  assert.equal(guest.player.vehicleId,null);
  assert.equal(guest.city.active,null);
  use(guest,'pass',PLACES.guest);
  assert.equal(guest.regional?.beat,'done');
  const s=atBeat('sel');s.story.first='kit';s.story.privacy='kept';s.player.cash=0;
  use(s,'sel');assert.equal(s.regional?.pass,'service');
  position(s,PLACES.goods,false);
  stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
  assert.ok(s.vehicles.some(v=>v.id==='exhibition-panel'));
  interact(s,WORLD);assert.equal(s.regional?.beat,'cases');
  use(s,'cases');use(s,'deliver');use(s,'pass');
  assert.equal(saveAgain(s).regional?.beat,'done');assert.equal(s.player.cash,0);
});
test('both leads see the same permanent gates on each side, with no path to a future region',()=>{
  const checkpoints=['yard','keys','confession','baird','sel'] as const;
  for(const [stage,b] of checkpoints.entries()){
    const s=atBeat(b), world=playableWorld(s,WORLD);
    for(const g of GATEWAYS){
      const enabled=REGIONS.findIndex(r=>r.id===g.region)<stage;
      const district=REGIONS.find(r=>r.id===g.region)!, target=district.districts[0];
      assert.equal(inOpenLand(world,target),enabled,b+' access '+district.name);
      if(enabled){
        assert.ok(!world.obstacles.some(c=>c.id==='gate-'+g.name),g.name);
        const path=findStreetRoute(g.start,g.end,world),back=findStreetRoute(g.end,g.start,world);
        assert.ok(path.length>=2&&back.length>=2,b+' both directions '+g.name);
      }
    }
    assert.equal(availableStations(true,stage).length,5+stage);
  }
});
test('truck and bus approaches, road centerlines and boarding doors clear the physical world',()=>{
  const s=atBeat('sel'),w=playableWorld(s,WORLD),index=worldCollisionIndex(w),blocked=new Set<string>();
  for(const r of [...REGIONS.flatMap(r=>r.roads),...GATEWAYS.map(g=>g.road)]){
    for(let i=1;i<r.nodes.length;i++){
      const a=r.nodes[i-1],b=r.nodes[i],m=NAVIGATION_CLEARANCE;
      for(const box of index.query(Math.min(a.x,b.x)-m,Math.min(a.z,b.z)-m,Math.max(a.x,b.x)+m,Math.max(a.z,b.z)+m)){
        if(segmentMeetsLot(a,b,box,m))blocked.add(r.name+' — '+box.id);
      }
    }
  }
  for(const p of [PLACES.market,PLACES.depot,PLACES.ice,PLACES.guest,PLACES.goods]){
    for(const box of index.query(p.x-1,p.z-1,p.x+1,p.z+1))if(segmentMeetsLot(p,p,box,.48))blocked.add(JSON.stringify(p)+' — '+box.id);
  }
  assert.deepEqual([...blocked],[]);
});
test('regional checkpoints reject an inaccessible bank and retain a damaged passenger vehicle',()=>{
  let s=atBeat('residents');use(s,'residents');
  const car=activeVehicle(s)!;car.health=69;
  assert.equal(canStoreCar(s,{...car,role:'parked'}),false);
  assert.equal(canStoreCar(s,{...car,id:'borrowed-wagon',role:'parked'}),true);
  s=saveAgain(s);
  assert.equal(s.regional?.ride,car.id);assert.equal(s.regional?.cargo,'Market family');assert.equal(activeVehicle(s)?.health,69);
  const bad=JSON.parse(serializeSave(s));
  bad.checkpoint.playerPose={x:-200,z:-806,heading:0,vehicleId:null};
  assert.throws(()=>restoreSave(JSON.stringify(bad),WORLD),/accessible land/);
});
test('a disabled passenger car restores the same people and leaves the next crossing closed',()=>{
  let s=atBeat('residents');use(s,'residents');s=saveAgain(s);
  const id=s.regional!.ride!;const car=activeVehicle(s)!;car.health=0;
  for(let i=0;i<150;i++)stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
  assert.equal(s.regional?.beat,'home');assert.equal(s.regional?.ride,id);
  assert.equal(s.regional?.cargo,'Market family');assert.ok(s.vehicles.find(v=>v.id===id)!.health>0);
  assert.equal(inOpenLand(playableWorld(s,WORLD),PLACES.depot),false);
});
test('closed ramps stop the player before the river, and open gates do not join the two banks off the deck',()=>{
  for(const [i,gate] of GATEWAYS.entries()){
    const before=atBeat((['yard','home','paper','leave','leave'] as const)[i]);
    const w=playableWorld(before,WORLD),bar=w.obstacles.find(o=>o.id==='gate-'+gate.name);
    assert.ok(bar,gate.name+' closed');assert.equal(segmentMeetsLot(gate.limit,gate.limit,bar,.6),true);
    const open=playableWorld(atBeat('sel'),WORLD);
    assert.ok(!open.obstacles.some(o=>o.id===bar.id));
  }
  const w=playableWorld(atBeat('sel'),WORLD);
  assert.equal(inOpenLand(w,{x:1884,z:350}),false);
  assert.deepEqual(findStreetRoute(PLACES.ice,{x:1884,z:350},w),[]);
  const curb={x:1201,z:-2718};
  assert.deepEqual(findStreetRoute(curb,PLACES.goods,w),[curb,PLACES.goods]);
  assert.equal(inOpenLand(w,{x:279,z:-816}),false);
  assert.equal(inOpenLand(w,{x:761,z:-1830}),false);
  assert.equal(inOpenLand(w,{x:837,z:-1898}),true);
});
test('either M21 outcome keeps the address and the buyer ticket can be won away from the freight shutter',()=>{
  const s=atBeat('decide');position(s,PLACES.depot,false);
  stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
  const denny=s.peds.find(p=>p.id==='regional-denny');assert.ok(denny);denny.health=0;
  stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);assert.equal(saveAgain(s).regional?.denny,'killed');
  const sale=initial();use(sale,'sale');
  position(sale,PLACES.van,true);sale.regional!.buyerSeconds=30;
  stepGame(sale,EMPTY_INPUT,FIXED_STEP,WORLD);
  assert.match(regionalPrompt(sale)??'',/buyer's ticket|buyer’s ticket/i);
  interact(sale,WORLD);assert.equal(saveAgain(sale).regional?.sale,'van');
});
test('district work retains the signed ticket and payment after a reload',()=>{
 const s=atBeat('sel'),ticket=cityContract('gull-head-ice')!;
 assert.equal(contractsForStage(2).some(c=>c.id===ticket.id),false);
 position(s,cityContactPoint(ticket),true);
 interact(s,WORLD);assert.equal(s.city.active?.contractId,ticket.id);
 const back=saveAgain(s);position(back,ticket.stops[0].position,true);
 interact(back,WORLD);assert.equal(back.city.active,null);
 assert.equal(saveAgain(back).city.completed[ticket.id],1);
});
test('each local notice has a packaged recording and its own station allocation',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../public/radio/manifest.json',import.meta.url),'utf8'));
  const files=manifest.clips??manifest;
  for(const [i,s] of availableStations(true,4).slice(5).entries()){
    assert.equal(availableStations(true,i).some(v=>v.id===s.id),false);
    assert.ok(readFileSync(new URL('../public/radio/'+s.spot.id+'.mp3',import.meta.url)).byteLength>0,s.id);
    assert.ok(files[s.spot.id]>0,s.spot.id);
  }
});
