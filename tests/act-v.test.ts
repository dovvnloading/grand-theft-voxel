import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD } from '../game/world';
import { freshHighWater } from '../game/high-water';
import { playableWorld } from '../game/bellwether';
import { createRetaliationChapter } from '../game/core/chapter';
import { businessCommand, captureCheckpoint, interact, stepGame, EMPTY_INPUT, FIXED_STEP, objectiveFor, switchProtagonist } from '../game/core/simulation';
import { serializeSave, restoreSave } from '../game/core/save';
import type { GameState, Vec2 } from '../game/core/types';
import { freshRegional } from '../game/regions/chapter';
import { A, ACT_OWNER, ACT_STEPS, ACT_V_TITLES, freshAct, type ActBeat } from '../game/regions/act-v';
import { activeAct, actPrompt, quietActExchange } from '../game/core/act-v';
import { clearFootSegment, findFootRoute } from '../game/core/foot-navigation';
import { pointVehicleContact } from '../game/core/vehicle-footprint';
import { missionJournal } from '../game/mission-journal';
import { resolveVehicleModel } from '../game/vehicle-catalog';
import { businessDefinition } from '../game/business-content';
import { businessRewardKey } from '../game/core/businesses';
import { STREET_RACES } from '../game/street-racing-content';

function legacy(){
  const s=createRetaliationChapter(WORLD);
  Object.assign(s.retaliation!,{stage:'done',gate:'south',lane:'wide',share:'wages',handedBack:true});
  s.rewardLedger.push('m11_pay');
  s.highWater={...freshHighWater(),beat:'done',answer:'challenged'};
  s.regional={...freshRegional(),beat:'done',copies:true,saleStarted:true,sale:'shutter',denny:'spared',tenants:'public',pass:'service'};
  s.player.cash=0;return s;
}
function reload(s:GameState){captureCheckpoint(s,WORLD);return restoreSave(serializeSave(s),WORLD);}
function at(s:GameState,p:Vec2,id?:string){
  const old=s.vehicles.find(v=>v.id===s.player.vehicleId);if(old)old.driver=null;
  const car=s.vehicles.find(v=>v.id===id);if(id)assert.ok(car,'vehicle '+id);
  if(car){Object.assign(car,p,{heading:Math.PI/2,driver:'player',speed:0,vx:0,vz:0});Object.assign(car.previous,p,{heading:car.heading});}
  Object.assign(s.player,p,{heading:Math.PI/2,vehicleId:id??null});
}
function use(s:GameState,b:ActBeat,p=A[ACT_STEPS[b].site],id?:string){
  assert.equal(activeAct(s),b);
  const owner=ACT_OWNER[ACT_STEPS[b].mission];
  if(s.protagonists.active!==owner){assert.equal(switchProtagonist(s,WORLD),true,'Switch for '+b);}
  at(s,p,id);
  assert.ok(actPrompt(s),'Missing interaction '+b+' '+JSON.stringify(p));
  interact(s,WORLD);
  for(let i=0;i<760&&activeAct(s)===b;i++)stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
  assert.notEqual(activeAct(s),b,'Unfinished '+b);
}
function curbVehicle(s:GameState,b:ActBeat,curb:Vec2,id:string){
  at(s,curb);stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
  assert.ok(s.vehicles.find(v=>v.id===id),'No suitable vehicle at '+b);
}
test('only a clerk-issued pass offers M26, for both legacy routes',()=>{
  for(const pass of ['invited','service'] as const){
    let s=legacy();Object.assign(s.regional!,{beat:'pass',pass});
    s=reload(s);assert.equal(activeAct(s),undefined);assert.equal(objectiveFor(s,WORLD).mission,'M25');
    at(s,pass==='invited'?{x:1183,z:-2833}:{x:1201,z:-2719});interact(s,WORLD);
    s=reload(s);assert.equal(activeAct(s),'manifest');assert.equal(objectiveFor(s,WORLD).mission,'M26');
    assert.match(missionJournal(s).label,/M26/);assert.equal(s.regional?.pass,pass);
  }
});
test('the clinic passengers need real seats and the same healthy vehicle after a restart',()=>{
  let s=reload(legacy());use(s,'manifest');curbVehicle(s,'clinicBoard',A.iceBay,'act-clinic-van');
  const car=s.vehicles.find(v=>v.id==='act-clinic-van')!;assert.ok(resolveVehicleModel(car).seats>=3);
  at(s,A.iceBay,'starter');assert.equal(actPrompt(s),null);
  use(s,'clinicBoard',A.iceBay,car.id);s=reload(s);
  assert.equal(s.regional!.ride,car.id);assert.equal(switchProtagonist(s,WORLD),false);
  assert.equal(quietActExchange(s),false);
  s.vehicles.find(v=>v.id===car.id)!.health=0;
  for(let i=0;i<180;i++)stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
  assert.equal(activeAct(s),'clinicUnload');assert.ok(s.vehicles.find(v=>v.id===car.id)!.health>0);
  at(s,A.clinicBay,car.id);assert.equal(quietActExchange(s),true);
  use(s,'clinicUnload',A.clinicBay,car.id);assert.equal(s.regional!.ride,null);
});
for(const alternate of [false,true]){
 test('complete M26–M30 with '+(alternate?'night supplies, staff exit, cooperation and crew ownership':'day relief, guarded exit, exclusion and financing'),()=>{
  let s=reload(legacy());if(!alternate)s.regional!.denny='killed';
  if(alternate)s.regional!.memorial={beat:'complete',active:false};
  use(s,'manifest');curbVehicle(s,'clinicBoard',A.iceBay,'act-clinic-van');
  use(s,'clinicBoard',A.iceBay,'act-clinic-van');use(s,'clinicUnload',A.clinicBay,'act-clinic-van');
  use(s,'clinicChoice',alternate?A.nightSlip:A.clinicLedger);
  if(alternate){use(s,'collectStock',A.supply,'act-clinic-van');use(s,'returnStock',A.clinicBay,'act-clinic-van');}
  use(s,'appointment');use(s,'exhibits');use(s,'exitChoice',alternate?A.staff:A.guard);
  use(s,alternate?'staffExit':'guardedExit');use(s,'copies');use(s,'hallDoor');use(s,'terms');
  use(s,'termsChoice',alternate?A.offer:A.refuse);
  if(alternate){curbVehicle(s,'escort',A.hallCurb,'act-union-car');use(s,'escort',A.hallCurb,'act-union-car');use(s,'escortDrop',A.unionDrop,'act-union-car');}else use(s,'leaveHall');
  s=reload(s);assert.equal(s.regional!.act!.bairdPublic,alternate);
  use(s,'books');use(s,'leaseChoice',alternate?A.crew:A.finance);use(s,alternate?'openCrew':'openFinanced');
  if(alternate)use(s,'dennyOffer',A.phone);
  curbVehicle(s,'switchBoard',A.switchCurb,'act-shift-van');use(s,'switchBoard',A.switchCurb,'act-shift-van');
  use(s,'millLodge',A.millCurb,'act-shift-van');s=reload(s);assert.equal(s.regional!.act!.millLodged,true);
  curbVehicle(s,'heronBoard',A.heron,alternate?'act-denny-lift':'act-heron-van');
  if(alternate)for(let i=0;i<720&&!s.peds.some(p=>p.id==='act-denny-at-heron');i++)stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
  use(s,'heronBoard',A.heron,alternate?'act-denny-lift':'act-heron-van');
  use(s,'upperLodge',A.upperCurb,alternate?'act-denny-lift':'act-heron-van');
  use(s,'boothDoor');use(s,'record');s=reload(s);assert.equal(s.regional!.act!.masterSealed,true);
  use(s,'listen');use(s,'walkOut');const jobs=s.stats.completedJobs;s=reload(s);interact(s,WORLD);
  assert.equal(s.stats.completedJobs,jobs);assert.equal(s.regional!.act!.beat,'preparation');assert.equal(s.player.cash,0);
  assert.equal(s.regional!.act!.copies,true);assert.equal(s.regional!.act!.upperLodged,true);
  assert.equal(s.regional!.act!.extra,alternate?'delivered':'off-shift');assert.equal(s.regional!.act!.lease,alternate?'crew':'financed');
  const entries=missionJournal(s).entries;
  assert.equal(entries[0].status,'AHEAD');
  assert.match(missionJournal(s).contact,/service pass/);
  assert.deepEqual(entries.filter(e=>e.status==='COMPLETE'&&/^M(2[6-9]|30) · /.test(e.text)).map(e=>e.text),
    Object.entries(ACT_V_TITLES).map(([mission,title])=>mission+' · '+title));
  assert.ok(entries.some(e=>e.text.includes('sealed statement')&&e.text.includes('say-so')));
  assert.ok(entries.some(e=>e.status==='AHEAD'&&e.text.includes('Ada, deal with Cross or leave on the ferry')));
  assert.ok(!entries.some(e=>e.text.includes('Address unknown')));
 });
}
test('a claimant can intercept Mara and the originals survive a change of exit after Continue',()=>{
  let s=legacy();
  s.regional!.act={...freshAct(),beat:'exitChoice',extra:'off-shift',originals:true};
  use(s,'exitChoice',A.guard);
  stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
  const claimant=s.peds.find(p=>p.id==='act-claimant-crown');
  assert.ok(claimant);
  at(s,claimant);
  stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
  s=reload(s);
  assert.equal(activeAct(s),'exitChoice');
  assert.equal(s.regional!.act!.originals,true);
  assert.equal(s.regional!.act!.titleExit,null);
  assert.equal(s.regional!.act!.copies,false);
  use(s,'exitChoice',A.staff);use(s,'staffExit');use(s,'copies');
  const filed=reload(s).regional!.act!;
  assert.equal(filed.titleExit,'staff');assert.equal(filed.copies,true);assert.equal(filed.beat,'hallDoor');
});
test('the recording room, union hall and curb targets are accessible on foot',()=>{
 const s=legacy(),world=playableWorld(s,WORLD);
 for(const [a,b] of [[A.street,A.desk],[A.hallCurb,A.table],[A.iceBay,A.ice],[A.clinicBay,A.clinic],[A.millCurb,A.millDoor],[A.upperCurb,A.upperDoor],[A.studio,A.archive],[A.table,A.offer],[A.table,A.refuse],[A.desk,A.playback],[A.playback,A.street]]){
   assert.ok(clearFootSegment(b,b,world,.4),'Target inside a solid at '+JSON.stringify(b));
   assert.ok(clearFootSegment(a,b,world,.4)||findFootRoute(a,b,world).length,'Door not connected '+JSON.stringify([a,b]));
 }
 for(const p of [{x:-280,z:39},{x:-282.7,z:40.72},{x:-276,z:42},{x:359.75,z:-583.1},{x:364,z:-577.65},{x:360,z:-578.05}]){
   assert.equal(clearFootSegment(p,p,world,.4),false,'Walked through room furniture at '+JSON.stringify(p));
 }
});

test('early and late memorial visits use the right address and respect Baird’s decision',()=>{
  for(const late of [false,true]){
    let s=legacy();
    if(late)s.regional!.act={...freshAct(),beat:'boothDoor',extra:'off-shift',originals:true,copies:true,inez:'excluded',lease:'crew',bairdPublic:false,denny:'declined',millLodged:true,upperLodged:true};
    const work=(p:Vec2,car?:string)=>{
      at(s,p,car);assert.ok(actPrompt(s),'Missing memorial interaction at '+JSON.stringify(p));interact(s,WORLD);
    };
    const waitFor=(beat:string)=>{
      for(let i=0;i<900&&s.regional!.memorial?.beat!==beat;i++)stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
      assert.equal(s.regional!.memorial?.beat,beat);
    };
    work(A.memorial);assert.equal(s.regional?.memorial?.beat,'paint');
    at(s,A.paint);stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);work(A.paint,'act-memorial-paint');s=reload(s);
    work(A.memorial,'act-memorial-paint');assert.equal(s.regional?.memorial?.active,false);
    work(A.memorial);const home=late?A.upperDoor:A.baird;
    assert.deepEqual(objectiveFor(s,WORLD).target,home);
    at(s,home);stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);work(home,'act-memorial-survivors');waitFor('meeting');s=reload(s);
    work(A.memorial,'act-memorial-survivors');waitFor('gathering');work(A.memorial);work(A.memorial);
    s=reload(s);assert.equal(s.regional!.memorial?.beat,'complete');
    if(late)assert.equal(s.regional!.act!.bairdPublic,false);
    else {s.regional!.act={...freshAct(),beat:'leaveHall',extra:'off-shift',originals:true,copies:true,titleExit:'staff',inez:'excluded'};use(s,'leaveHall');assert.equal(s.regional!.act!.bairdPublic,true);}
  }
});
test('pulling away aborts boarding without losing the group',()=>{
 const s=legacy();use(s,'manifest');curbVehicle(s,'clinicBoard',A.iceBay,'act-clinic-van');
 at(s,A.iceBay,'act-clinic-van');interact(s,WORLD);const car=s.vehicles.find(v=>v.id==='act-clinic-van')!;
 car.speed=6;car.vx=6;stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
 assert.equal(activeAct(s),'clinicBoard');assert.equal(s.regional!.cargo,null);assert.equal(s.peds.filter(v=>v.id.startsWith('act-transfer-')).length,0);
 use(s,'clinicBoard',A.iceBay,car.id);
});
test('both leases work with either Inez outcome, and a spared Denny may be declined',()=>{
 for(const inez of ['excluded','cooperating'] as const)for(const lease of ['financed','crew'] as const){
   const s=legacy();s.regional!.act={...freshAct(),beat:'books',originals:true,copies:true,titleExit:'guard',extra:'off-shift',inez,bairdPublic:false};
   use(s,'books');use(s,'leaseChoice',lease==='crew'?A.crew:A.finance);use(s,lease==='crew'?'openCrew':'openFinanced');
   use(s,'dennyOffer',A.tickets);const q=reload(s).regional!.act!;
   assert.equal(q.lease,lease);assert.equal(q.inez,inez);assert.equal(q.denny,'declined');assert.equal(q.beat,'switchBoard');
 }
});

test('a damaged inbound wagon still lets Denny deliver his passenger',()=>{
  const s=legacy();
  s.regional!.act={...freshAct(),beat:'heronBoard',originals:true,copies:true,titleExit:'guard',extra:'off-shift',
    inez:'cooperating',lease:'financed',bairdPublic:false,denny:'accepted',millLodged:true};
  assert.ok(switchProtagonist(s,WORLD));
  curbVehicle(s,'heronBoard',A.heron,'act-denny-lift');
  const wreck=s.vehicles.find(v=>v.id==='act-denny-lift')!;
  wreck.health=0;
  for(let i=0;i<720&&!s.peds.some(p=>p.id==='act-denny-at-heron');i++)stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
  assert.ok(s.peds.some(p=>p.id==='act-denny-at-heron'));
  assert.equal(s.vehicles.filter(v=>v.id===wreck.id).length,1);
  use(s,'heronBoard',A.heron,wreck.id);
  assert.equal(reload(s).regional!.cargo,'Heron household');
});

test('when Denny’s pull-up is blocked the neighbor walks around the parked car to board',()=>{
  const s=legacy();
  s.regional!.act={...freshAct(),beat:'heronBoard',originals:true,copies:true,titleExit:'staff',extra:'off-shift',
    inez:'excluded',lease:'crew',bairdPublic:false,denny:'accepted',millLodged:true};
  assert.ok(switchProtagonist(s,WORLD));
  const receiving=s.vehicles.find(v=>v.id==='starter')!;
  Object.assign(receiving,{kind:'van',modelId:'union-window'});
  at(s,A.heron,receiving.id);
  const blocker=s.vehicles.find(v=>v.id==='crown')!;
  Object.assign(blocker,{x:797,z:-333,heading:Math.PI/2,driver:null,speed:0,vx:0,vz:0});
  for(let i=0;i<720&&!s.peds.some(p=>p.id==='act-denny-at-heron');i++)stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
  const wagon=s.vehicles.find(v=>v.id==='act-denny-lift')!,denny=s.peds.find(p=>p.id==='act-denny-at-heron')!;
  assert.ok(denny);
  assert.ok(wagon.x>blocker.x&&Math.hypot(denny.x-wagon.x,denny.z-wagon.z)<5);
  interact(s,WORLD);
  const neighbor=s.peds.find(p=>p.id==='act-transfer-1');
  assert.ok(neighbor&&Math.hypot(neighbor.x-denny.x,neighbor.z-denny.z)<1);
  for(let i=0;i<1000&&activeAct(s)==='heronBoard';i++){
    stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
    assert.equal(pointVehicleContact(neighbor,.3,blocker),null);
  }
  assert.equal(activeAct(s),'upperLodge');assert.equal(s.regional!.ride,receiving.id);
});

test('two ordinary checkpoint restores preserve public payouts, a new property and the active company car',()=>{
  let s=legacy();
  const cab=businessDefinition('taxi')!,job=cab.missions[0],course=STREET_RACES[0];
  const shiftReceipt=businessRewardKey('job','taxi',job.id,0);
  const bought=businessDefinition('medical')!;
  s.player.cash=bought.price;
  at(s,bought.desk);
  assert.ok(businessCommand(s,WORLD,'medical','buy'));
  Object.assign(s.businesses.records.taxi,{owned:true,chapter:1,vehicleSerial:1,totalEarned:job.payout});
  s.racing.serial=s.racing.starts=s.racing.wins=1;
  s.racing.known=[course.id];s.racing.totalEarned=course.purse[0];
  s.racing.records[course.id]={starts:1,wins:1,bestTime:73,lastPlace:1};
  s.rewardLedger.push(shiftReceipt,'race_pay_1');
  const wallet=job.payout+course.purse[0]-course.buyIn;
  s.player.cash=wallet;
  at(s,cab.desk);
  assert.ok(businessCommand(s,WORLD,'taxi','start'));
  const fleet=s.businesses.active!.vehicleId;
  for(let i=0;i<2;i++){
    s=reload(s);
    assert.equal(s.player.cash,wallet);
    assert.equal(s.rewardLedger.filter(key=>key===shiftReceipt).length,1);
    assert.equal(s.racing.records[course.id].wins,1);
    assert.deepEqual([s.businesses.records.medical.owned,s.businesses.records.medical.chapter],[true,0]);
    assert.equal(s.businesses.active!.vehicleId,fleet);
    assert.equal(s.vehicles.filter(v=>v.id===fleet).length,1);
    assert.equal(activeAct(s),undefined);
  }
  at(s,cab.desk);assert.ok(businessCommand(s,WORLD,'taxi','abandon'));
  assert.equal(activeAct(s),'manifest');
});
