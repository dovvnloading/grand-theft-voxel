import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD } from '../game/world';
import { captureCheckpoint, interact, switchProtagonist, objectiveFor, stepGame, FIXED_STEP, EMPTY_INPUT, resetCheckpoint } from '../game/core/simulation';
import { decodeSave, serializeSave,restoreSave } from '../game/core/save';
import { finalePrompt } from '../game/core/finale';
import { END_BEATS, END_SITES as L, atFarShore, type EndBeat } from '../game/regions/finale';
import { stormReviewState } from '../scripts/regional-review/act-vi-state';
import { storeFerrySnapshot, commitFerryRoute, saveFinaleChange, finishFerryEnding, completedEndings, openFerrySandbox, loadCheckpoint, loadFerryMode, leaveFerrySandbox } from '../game/storage';
import { clearFootSegment, findFootRoute } from '../game/core/foot-navigation';
import { playableWorld } from '../game/bellwether';
import { inOpenLand } from '../game/regions/world';
import type { GameState, Vec2 } from '../game/core/types';
import { gap } from '../game/regions/atlas';
import { ActRoadDrive } from '../scripts/regional-review/act-v-driving';
import { rateCollisionWorld } from '../game/core/retaliation-rate';

class Slots {data=new Map<string,string>(); deny='';getItem(k:string){return this.data.get(k)??null;}setItem(k:string,v:string){if(this.deny===k)throw Error('write failed');this.data.set(k,v);}}
const prefix='ending-review:';
const f=(s:GameState)=>s.regional!.finale!;
const tick=(s:GameState)=>stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
function arrival(crew=true,quiet=true){
  const s=stormReviewState(crew,false,true,'window'),r=s.regional!,q=r.storm!;
  q.beat='terminal';q.sealed=true;r.tenants=quiet?'quiet':'public';
  r.act!.denny=quiet?'accepted':'declined';r.act!.bairdPublic=quiet;
  captureCheckpoint(s,WORLD);const slots=new Slots();storeFerrySnapshot(slots,s,WORLD,prefix);saveFinaleChange(slots,s,WORLD,prefix);
  return {slots,id:q.id};
}
function position(s:GameState,p:Vec2,car?:string){
  const old=s.vehicles.find(v=>v.id===s.player.vehicleId);if(old)old.driver=null;
  if(car){const v=s.vehicles.find(v=>v.id===car);assert.ok(v,'Missing vehicle '+car);
    Object.assign(v,p,{heading:Math.PI/2,driver:'player',speed:0,vx:0,vz:0});Object.assign(v.previous,p,{heading:v.heading});}
  Object.assign(s.player,p,{vehicleId:car??null,heading:Math.PI/2});
}
function use(s:GameState,b:EndBeat,p:Vec2=L[END_BEATS[b].place],car?:string){
  assert.equal(f(s).beat,b);position(s,p,car);assert.ok(finalePrompt(s),'Missing prompt at '+b);interact(s,WORLD);
  if(['cBoard','cFerry','cReturn','cHome','aLoad','aDrop'].includes(b)){
    for(let i=0;f(s).beat===b&&i<25/FIXED_STEP;i++)tick(s);
    assert.notEqual(f(s).beat,b,'Passenger transfer stalled at '+b+' '+s.events.filter(e=>e.key==='regional_notice').at(-1)?.text);
  }
}
function retry(s:GameState){captureCheckpoint(s,WORLD);return restoreSave(serializeSave(s),WORLD);}
function finish(s:GameState,slots:Slots){
  assert.equal(s.events.at(-1)?.key,'ending_finish');finishFerryEnding(slots,s,WORLD,prefix);
}
function swap(s:GameState){assert.equal(switchProtagonist(s,WORLD),true);tick(s);}
for(const order of ['staff','equipment'] as const)test('Exposure · '+order+' first, recovery during both hauls and the December appointment',()=>{
  const {slots,id}=arrival();let s=commitFerryRoute(slots,WORLD,id,'books',prefix);
  use(s,'aFile');swap(s);use(s,'aOrder',L[order]);tick(s);
  for(let i=0;i<2;i++){
    use(s,'aLoad',L.studioBay,'end-station');s=retry(s);assert.ok(s.regional!.cargo);
    use(s,'aDrop',L.relayBay,'end-station');assert.equal(f(s).delivered.length,i+1);
  }
  swap(s);use(s,'aRelease');s=retry(s);assert.equal(f(s).authorized,true);assert.equal(f(s).papers,'mara');
  use(s,'aCounsel');assert.equal(f(s).papers,'counsel');use(s,'aWall');s=retry(s);
  assert.equal(objectiveFor(s,WORLD).mission,'E01');use(s,'aNotice');use(s,'aLawyer');finish(s,slots);
  assert.deepEqual(completedEndings(slots,id,prefix),['books']);
});
for(const spec of [{crew:false,quiet:false,sign:true,booking:'exclusive'},{crew:false,quiet:true,sign:false,booking:'declined'},
  {crew:true,quiet:true,sign:true,booking:'crew'},{crew:true,quiet:false,sign:true,booking:'declined'},{crew:true,quiet:true,sign:false,booking:'declined'}])
test('Dominion · '+[spec.crew?'crew':'financed',spec.quiet?'contact':'no contact',spec.sign?'offer':'decline'].join(' / '),()=>{
  const {slots,id}=arrival(spec.crew,spec.quiet);let s=commitFerryRoute(slots,WORLD,id,'city',prefix);
  tick(s);position(s,L.charterBay,'end-runner');const escort=s.vehicles.find(v=>v.id==='end-escort')!;assert.ok(escort);
  assert.equal(finalePrompt(s),null,'A solo arrival cannot finish the convoy');
  Object.assign(escort,{x:L.charterBay.x+9,z:L.charterBay.z});use(s,'bConvoy',L.charterBay,'end-runner');use(s,'bTable');swap(s);
  use(s,'bOrder',spec.sign?(spec.crew?L.refer:L.sign):L.refuse);if(f(s).beat==='bCrew')use(s,'bCrew',L.refer);
  s=retry(s);assert.equal(f(s).booking,spec.booking);
  if(f(s).beat==='bStage'){tick(s);use(s,'bStage',L.staging,'end-booking');}else use(s,'bClose');
  swap(s);use(s,'bSign');assert.equal(f(s).papers,'cross');use(s,'bRefusal');use(s,'bLeave');
  use(s,'bWindow');s=retry(s);use(s,'bInvoice');use(s,'bAide');finish(s,slots);assert.equal(f(s).authorized,false);
});
for(const helped of [true,false])test('Escape · '+(helped?'accepted':'declined')+' help, passenger recovery and far-shore Continue',()=>{
  const {slots,id}=arrival(helped,helped);let s=commitFerryRoute(slots,WORLD,id,'dawn',prefix);
  use(s,'cList');swap(s);use(s,'cBoard',L.clinicBay,'end-family');s=retry(s);
  use(s,'cFerry',L.ferryBay,'end-family');assert.equal(f(s).outboundSafe,true);
  use(s,'cReturn',L.hallBay,'end-family');s=retry(s);use(s,'cHome',L.clinicBay,'end-family');
  swap(s);use(s,'cRail');assert.equal(s.events.some(e=>e.key==='end_denny'),helped);assert.equal(f(s).papers,'gone');
  use(s,'cClerk');position(s,L.deck);s.interactHeld=false;
  stepGame(s,{...EMPTY_INPUT,interact:true},FIXED_STEP,WORLD);tick(s);
  assert.ok(atFarShore(s.player),'The departing world must not resolve Mara against open water.');s=retry(s);assert.ok(atFarShore(s.player));assert.ok(!atFarShore(s.protagonists.poses.kian));
  const world=playableWorld(s,WORLD);assert.ok(inOpenLand(world,L.room));assert.equal(inOpenLand(world,{x:L.room.x,z:200}),false);
  for(const [a,b] of [[L.room,L.islandRadio],[L.islandRadio,L.set],[L.set,L.pier]]){
    const path=findFootRoute(a,b,world,.5);assert.ok(path.length>=2,'Far-shore walking route');assert.ok(path.slice(1).every((p,i)=>clearFootSegment(p,path[i],world,.5)));
  }
  use(s,'cRoom');use(s,'cRadio');s=retry(s);assert.ok(gap(s.player,L.islandRadio)<1);use(s,'cSet');
  assert.ok(s.events.some(e=>e.key===(helped?'end_crew':'end_dispatch')));use(s,'cPier');finish(s,slots);
  const bytes=JSON.parse(serializeSave(s));bytes.checkpoint.protagonists.poses.kian.x=L.room.x;bytes.checkpoint.protagonists.poses.kian.z=L.room.z;assert.throws(()=>decodeSave(JSON.stringify(bytes),WORLD),/far-shore/i);
});
test('the scheduled passenger van reaches the hall by road without triggering a pursuit and boards both neighbors',t=>{
  const {slots,id}=arrival();const s=commitFerryRoute(slots,WORLD,id,'dawn',prefix);
  use(s,'cList');swap(s);use(s,'cBoard',L.clinicBay,'end-family');use(s,'cFerry',L.ferryBay,'end-family');
  const van=s.vehicles.find(v=>v.id==='end-family')!,world=rateCollisionWorld(s,playableWorld(s,WORLD));
  const drive=new ActRoadDrive(van,L.hallBay,world);
  for(let i=0;!drive.arrived&&i<55/FIXED_STEP;i++){
    stepGame(s,drive.controls(s,EMPTY_INPUT,FIXED_STEP),FIXED_STEP,WORLD);
    assert.equal(s.wanted.phase,'clear','The signed pickup should be reachable from the ferry on the road.');
  }
  assert.ok(drive.arrived);interact(s,WORLD);
  for(let i=0;i<25/FIXED_STEP&&f(s).beat==='cReturn';i++)tick(s);
  assert.equal(f(s).beat,'cHome');assert.equal(s.regional?.cargo,'Breakwater neighbors');
  t.diagnostic(Math.round(drive.travelled)+' m to the hall curb with both neighbors aboard.');
});
test('Continue falls back when the current ending evidence contradicts its saved handoff',()=>{
  const {slots,id}=arrival();
  for(const route of ['books','city','dawn'] as const){
    const s=commitFerryRoute(slots,WORLD,id,route,prefix);
    saveFinaleChange(slots,s,WORLD,prefix);
    const bad=JSON.parse(slots.getItem(prefix+'0')!);
    bad.checkpoint.regional.finale.beat=route==='books'?'aCounsel':route==='city'?'bRefusal':'cClerk';
    slots.setItem(prefix+'0',JSON.stringify(bad));
    const fallback=loadCheckpoint(slots,WORLD,prefix);
    assert.equal(fallback.recovered,true);assert.equal(fallback.state?.regional?.finale?.beat,f(s).beat);
  }
});
test('a failed December write can be retried and only awards completion once',()=>{
  const {slots,id}=arrival();const s=commitFerryRoute(slots,WORLD,id,'city',prefix),mark=prefix+'ending:'+id+':city';
  Object.assign(f(s),{beat:'bAide',papers:'cross',booking:'declined'});use(s,'bAide');
  saveFinaleChange(slots,s,WORLD,prefix);
  const jobs=s.stats.completedJobs;
  for(const key of [mark,prefix+'0']){
    slots.deny=key;assert.throws(()=>finishFerryEnding(slots,s,WORLD,prefix));
    assert.equal(f(s).credits,false);assert.equal(s.stats.completedJobs,jobs);
    assert.equal(loadCheckpoint(slots,WORLD,prefix).state?.regional?.finale?.credits,false);
    assert.deepEqual(completedEndings(slots,id,prefix),[]);
  }
  slots.deny='';finishFerryEnding(slots,s,WORLD,prefix);finishFerryEnding(slots,s,WORLD,prefix);
  assert.equal(s.stats.completedJobs,jobs+1);assert.deepEqual(completedEndings(slots,id,prefix),['city']);
  assert.throws(()=>storeFerrySnapshot(slots,s,WORLD,prefix));
});
test('commit, separate free roam and replay preserve the immutable crossing and the ending record',()=>{
  const {slots,id}=arrival(),ferryKey=prefix+'ferry:'+id,original=slots.getItem(ferryKey);
  slots.deny=prefix+'0';assert.throws(()=>commitFerryRoute(slots,WORLD,id,'books',prefix));slots.deny='';
  assert.equal(loadCheckpoint(slots,WORLD,prefix).state?.regional?.finale,undefined);
  for(const route of ['books','city','dawn'] as const){
    const s=commitFerryRoute(slots,WORLD,id,route,prefix);assert.equal(f(s).route,route);
    assert.equal(s.player.cash,0);assert.equal(slots.getItem(ferryKey),original);
  }
  const s=commitFerryRoute(slots,WORLD,id,'city',prefix);
  Object.assign(f(s),{beat:'bAide',papers:'cross',booking:'declined'});use(s,'bAide');finish(s,slots);
  const sandbox=openFerrySandbox(slots,WORLD,id,prefix);assert.ok(sandbox.state.city.freeRoam);assert.equal(sandbox.state.regional?.storm,undefined);
  sandbox.state.player.cash=73;saveFinaleChange(slots,sandbox.state,WORLD,sandbox.prefix);
  const reopened=loadFerryMode(slots,WORLD,prefix,loadCheckpoint(slots,WORLD,prefix));assert.equal(reopened.state?.player.cash,73);
  leaveFerrySandbox(slots,prefix);assert.equal(loadFerryMode(slots,WORLD,prefix,loadCheckpoint(slots,WORLD,prefix)).state?.regional?.finale?.credits,true);
  const next=commitFerryRoute(slots,WORLD,id,'books',prefix);assert.equal(next.player.cash,0);assert.deepEqual(completedEndings(slots,id,prefix),['city']);assert.equal(slots.getItem(ferryKey),original);
});
