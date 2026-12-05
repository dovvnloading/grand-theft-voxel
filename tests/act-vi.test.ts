import test from 'node:test';
import assert from 'node:assert/strict';
import {WORLD} from '../game/world';
import {F,rideFor,currentHouse,stormOwner,type StormBeat} from '../game/regions/act-vi';
import {startStorm,stormPrompt} from '../game/core/act-vi';
import {prepObjective,prepPrompt,startPreparation} from '../game/core/storm-preparation';
import {A} from '../game/regions/act-v';
import {crimeAvailable} from '../game/core/city-crime';
import {project,gap} from '../game/regions/atlas';
import {EMPTY_INPUT,FIXED_STEP,interact,stepGame,switchProtagonist,objectiveFor,captureCheckpoint,resetCheckpoint} from '../game/core/simulation';
import {serializeSave,restoreSave} from '../game/core/save';
import {playableWorld} from '../game/bellwether';
import {stormReviewState} from '../scripts/regional-review/act-vi-state';
import {protagonistSwitchReason} from '../game/protagonists';
import {vehicleExitPositions} from '../game/core/vehicle-footprint';
import {clearFootSegment,findFootRoute} from '../game/core/foot-navigation';
import {clearRouteSegment,findStreetRoute} from '../game/navigation';
import {storeFerrySnapshot} from '../game/storage';
import type {GameState,Vec2} from '../game/core/types';

const q=(s:GameState)=>s.regional!.storm!;
function tick(s:GameState){stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);}
function place(s:GameState,p:Vec2,id?:string){
  const old=s.vehicles.find(v=>v.id===s.player.vehicleId);if(old)old.driver=null;
  if(id){const car=s.vehicles.find(v=>v.id===id);assert.ok(car,'Missing car '+id);Object.assign(car,{x:p.x,z:p.z,driver:'player',heading:Math.PI/2,vx:0,vz:0,speed:0});Object.assign(car.previous,p,{heading:car.heading});}
  Object.assign(s.player,{x:p.x,z:p.z,heading:Math.PI/2,vehicleId:id??null});
}
function use(s:GameState,beat:StormBeat,p:Vec2,id?:string){
  assert.equal(q(s).beat,beat);place(s,p,id);assert.ok(stormPrompt(s),'Missing prompt at '+beat);interact(s,WORLD);
}
function retry(s:GameState){captureCheckpoint(s,WORLD);return restoreSave(serializeSave(s),WORLD);}
function takeWheel(s:GameState,id:string){return s.vehicles.find(v=>v.id===id)!;}
function coastClear(s:GameState){Object.assign(s.wanted,{phase:'clear',tier:0,timer:0,elapsed:0,lostTimer:0,captureTimer:0});}
function finishWalk(s:GameState,from:StormBeat){
  for(let i=0;q(s).beat===from&&i<1300;i++)tick(s);
  assert.notEqual(q(s).beat,from,'Transfer still blocked at '+from+' / '+s.events.filter(e=>e.key==='regional_notice').slice(-2).map(e=>e.text).join(', ')+' / '+s.vehicles.filter(v=>Math.hypot(v.x-s.player.x,v.z-s.player.z)<14).map(v=>v.id+':'+Math.round(v.x)+','+Math.round(v.z)).join(' '));
}
test('storm commitment and preparation reopen correctly for old M30 saves',()=>{
  let s=retry(stormReviewState(true,false,true));
  assert.equal(q(s),undefined);assert.equal(startPreparation(s,'gate'),true);
  assert.equal(startStorm(s,'too-early'),false);assert.equal(startPreparation(s,'defer'),true);
  assert.equal(startStorm(s,'october-31'),true);assert.equal(startStorm(s,'twice'),false);
  s=retry(s);assert.equal(q(s).beat,'open');assert.equal(q(s).support.supplies,true);assert.equal(q(s).support.crewGate,false);
  assert.equal(objectiveFor(s,WORLD).mission,'M31');
});
for(const spec of [
  {crew:true,guest:false,coop:true,driver:'kian',exit:'cut',house:'mill',fleet:'crew',road:'market',extra:true},
  {crew:false,guest:true,coop:true,driver:'mara',exit:'quay',house:'company',fleet:'shuttle',road:'west',extra:false},
  {crew:false,guest:false,coop:false,driver:'mara',exit:'depot',house:'mill',fleet:'network',road:'market',extra:false},
  {crew:false,guest:true,coop:true,driver:'kian',exit:'depot',house:'company',fleet:'network',road:'west',extra:false},
  {crew:true,guest:true,coop:false,driver:'mara',exit:'quay',house:'company',fleet:'crew',road:'market',extra:false}
] as const)test('October 31 through South Ferry: '+[spec.fleet,spec.house,spec.driver,spec.exit,spec.road].join(' / '),()=>{
  let s=stormReviewState(spec.crew,spec.guest,spec.coop);
  if(spec.exit==='cut')s.regional!.stormPrep={clinic:6,union:6,gate:true,active:null};
  assert.ok(startStorm(s,'storm-'+spec.fleet));assert.equal(switchProtagonist(s,WORLD),true);
  use(s,'open',spec.crew?F.crew:F.financed);place(s,F.bayVan);tick(s);
  use(s,'lamps',F.lamps,'storm-lamps');use(s,'light',F.lighting);s=retry(s);
  assert.equal(switchProtagonist(s,WORLD),true);place(s,spec.guest?F.service:F.guest);assert.match(stormPrompt(s)??'',spec.guest?/invitation/:/service pass/);interact(s,WORLD);assert.equal(q(s).beat,'admit');
  use(s,'admit',spec.guest?F.guest:F.service);assert.equal(objectiveFor(s,WORLD).mission,'M32');
  if(spec.fleet==='network')use(s,'floor',F.board);
  else{
    use(s,'floor',spec.guest?F.model:F.lectern);s=retry(s);
    assert.equal(q(s).heard,spec.guest?2:1);use(s,'floor',spec.guest?F.lectern:F.model);
  }
  use(s,'cross',F.board);use(s,'challenge',spec.guest?F.title:F.carbon);s=retry(s);
  assert.equal(q(s).exhibit,spec.guest?'title':'carbon');
  use(s,'demand',F.gate);assert.equal(s.wanted.tier,2);
  const van=takeWheel(s,'storm-lamps');use(s,'seat',vehicleExitPositions(van)[spec.driver==='kian'?1:0]);
  assert.equal(q(s).driver,spec.driver);assert.equal(s.regional!.cargo,'Both leads');s=retry(s);
  const recovered=takeWheel(s,'storm-lamps');assert.ok(recovered);assert.ok(s.wanted.tier>=2);
  recovered.speed=8;assert.match(protagonistSwitchReason(s)??'',/Stop/);assert.equal(switchProtagonist(s,WORLD),false);recovered.speed=0;assert.equal(protagonistSwitchReason(s),null);
  if(spec.extra){assert.ok(switchProtagonist(s,WORLD));assert.ok(switchProtagonist(s,WORLD));}
  recovered.health=0;resetCheckpoint(s,WORLD);assert.ok(takeWheel(s,'storm-lamps').health>0);assert.equal(q(s).beat,'escape');assert.equal(s.wanted.tier,2);
  place(s,F[spec.exit],'storm-lamps');tick(s);assert.equal(q(s).exit,spec.exit);
  if(spec.fleet==='shuttle'){
    s=retry(s);assert.equal(q(s).beat,'escape');assert.equal(q(s).exit,null);assert.ok(s.wanted.tier>=2);
    place(s,F.depot,'storm-lamps');tick(s);assert.equal(q(s).exit,'depot');
  }
  coastClear(s);tick(s);use(s,'regroup',F.pairCurb,'storm-lamps');
  if(s.protagonists.active!=='kian')assert.ok(switchProtagonist(s,WORLD));
  use(s,'fleet',spec.fleet==='network'?F.payroll:F.publicSheet);assert.equal(q(s).fleet,spec.fleet);
  use(s,'household',spec.house==='mill'?F.millSlip:F.companySlip);
  for(let run=0;run<2;run++){
    const house=currentHouse(q(s)),fleet=rideFor(q(s));place(s,fleet.park);tick(s);
    const door=house==='mill'?F.millDoor:F.companyDoor,curb=house==='mill'?F.millCurb:F.companyCurb;
    place(s,curb,fleet.id);use(s,'knock',door);use(s,'board',curb,fleet.id);finishWalk(s,'board');
    if(run===0){s=retry(s);assert.equal(s.regional!.ride,fleet.id);resetCheckpoint(s,WORLD);assert.equal(q(s).beat,'unload');}
    use(s,'unload',run===1&&spec.crew?F.eastCurb:F.curb,fleet.id);finishWalk(s,'unload');assert.equal(q(s).received.length,run);
    use(s,'check',F.desk);s=retry(s);assert.equal(q(s).received.length,run+1);
    assert.ok(playableWorld(s,WORLD).obstacles.some(o=>o.id.startsWith('storm-flood-')));
  }
  use(s,'clinicOffer',spec.extra?F.payroll:F.keys);
  if(spec.extra){place(s,F.clinic);tick(s);use(s,'medic',F.clinic,'storm-clinic');finishWalk(s,'medic');use(s,'market',F.market,'storm-clinic');finishWalk(s,'market');}
  assert.equal(stormOwner(q(s)),'mara');assert.ok(switchProtagonist(s,WORLD));use(s,'depart',F.sideExit);tick(s);
  place(s,spec.road==='market'?F.marketRoad:F.westRoad,'storm-last-car');tick(s);assert.equal(q(s).lastRoad,spec.road);
  s=retry(s);assert.equal(q(s).beat,'lastTail');assert.ok(s.wanted.tier>=2);coastClear(s);tick(s);
  use(s,'park',F.ferryPark,'storm-last-car');use(s,'window',F.window);assert.equal(s.events.at(-1)?.key,'storm_ferry');
  assert.equal(s.player.cash,0);assert.equal(s.regional!.act!.originals,true);assert.equal(s.regional!.act!.masterSealed,true);
  q(s).beat='terminal';q(s).sealed=true;s=retry(s);
  const bytes=new Map<string,string>(),storage={getItem:(k:string)=>bytes.get(k)??null,setItem:(k:string,v:string)=>{bytes.set(k,v);}};
  assert.throws(()=>storeFerrySnapshot({...storage,setItem(){throw Error('quota');}},s,WORLD,'review:'),/quota/);
  storeFerrySnapshot(storage,s,WORLD,'review:');const before=[...bytes.values()][0];storeFerrySnapshot(storage,s,WORLD,'review:');
  assert.equal([...bytes.values()][0],before);assert.equal(restoreSave(before,WORLD).regional?.storm?.received.length,2);
});
test('the parade clears on a wait and both physical entrances remain available on a detour',()=>{
  let s=stormReviewState(true,false,true,'admit');
  const solid=()=>playableWorld(s,WORLD).obstacles.some(o=>o.id.startsWith('storm-parade-'));
  assert.ok(solid());assert.ok(findStreetRoute({x:80,z:-80},{x:229,z:-8},playableWorld(s,WORLD)).length>1);
  place(s,{x:152,z:8});for(let i=0;i<13/FIXED_STEP;i++)tick(s);
  assert.ok(q(s).paradeCleared);s=retry(s);assert.ok(!solid());assert.equal(q(s).beat,'admit');
});
test('the prep jobs grant the medic, volunteers and yard key independently before the cutoff',()=>{
  let s=stormReviewState(true,false,true);
  function work(job:'clinic'|'union'|'gate',points:Array<[Vec2,boolean]>){
    assert.ok(startPreparation(s,job));place(s,F.bayVan);tick(s);
    assert.ok(prepObjective(s)?.title);
    for(const [p,van] of points){
      const old=s.regional!.stormPrep!,step=JSON.stringify(old);place(s,p,van?'storm-prep':undefined);
      assert.ok(prepPrompt(s),'missing '+job+' prompt');interact(s,WORLD);
      for(let i=0;i<1100&&step===JSON.stringify(s.regional!.stormPrep);i++)tick(s);
      assert.notEqual(JSON.stringify(s.regional!.stormPrep),step,job+' step');s=retry(s);
    }
  }
  work('gate',[[F.bayVan,true],[A.switchCurb,true]]);assert.ok(s.regional!.stormPrep!.gate);
  work('clinic',[[F.market,true],[A.clinicBay,true]]);
  work('clinic',[[A.switchCurb,true],[A.clinicBay,true]]);
  work('clinic',[[A.hallCurb,true],[A.clinicBay,true]]);
  work('union',[[A.switchCurb,true],[A.hallCurb,true]]);
  work('union',[[A.hall,false],[{x:-287,z:51},false]]);
  work('union',[[A.table,false],[{x:34,z:-648},false]]);
  assert.ok(startStorm(s,'earned-roster'));const support=q(retry(s)).support;
  assert.deepEqual([support.medic,support.workers,support.crewGate],[true,true,true]);assert.equal(startPreparation(s,'gate'),false);
});
test('the excluded coalition can earn a crew key independently of the union',()=>{
  const s=stormReviewState(false,true,false);s.regional!.stormPrep={clinic:6,union:6,gate:true,active:null};s.regional!.act!.extra='off-shift';
  assert.ok(startStorm(s,'separate-support'));assert.equal(q(s).support.workers,false);assert.ok(q(s).support.crewGate);
  assert.ok(q(s).support.medic);assert.equal(q(s).support.supplies,false);
});
test('entrance, shelter, dry freight road and ferry stay connected with physical collision',()=>{
  const s=stormReviewState(true,false,true,'floor'),q=s.regional!.storm!,world=playableWorld(s,WORLD);
  assert.equal(crimeAvailable(s),false);
  for(const [destination,other] of [[F.westRoad,F.marketRoad],[F.marketRoad,F.westRoad]]){
    const route=findStreetRoute({x:-338,z:-248},destination,world);
    assert.ok(route.length>1);assert.ok(route.slice(1).every((p,i)=>gap(other,project(other,route[i],p))>13),'Independent ferry approaches');
  }
  const delivery=findStreetRoute(F.bayVan,F.lamps,world);assert.ok(delivery.length>1,'Freight Exchange → the public assembly apron');
  assert.ok(delivery.slice(1).every((p,i)=>clearRouteSegment(delivery[i],p,world)));
  for(const a of [F.guest,F.service]){
    assert.ok(clearFootSegment(a,a,world,.48),'door clear');
    for(const b of [F.lectern,F.model,F.board,F.gate]){const path=findFootRoute(a,b,world,.48);assert.ok(path.length>=2);assert.ok(path.slice(1).every((n,i)=>clearFootSegment(path[i],n,world,.48)));}
  }
  q.received=['mill'];const closed=playableWorld(s,WORLD);
  assert.equal(clearRouteSegment({x:402,z:-320},{x:478,z:-320},closed),false);
  const freight=findStreetRoute({x:390,z:-320},{x:493,z:-320},closed);assert.ok(freight.some(p=>p.z===-400));
  for(const [a,b] of [[F.curb,F.millCurb],[F.companyCurb,F.curb],[F.curb,F.ferryPark]]){
    const path=findStreetRoute(a,b,closed);assert.ok(path.length>1,'dry route');assert.ok(path.slice(1).every((n,i)=>clearRouteSegment(path[i],n,closed)));
  }
});
