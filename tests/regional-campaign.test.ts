import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD } from '../game/world';
import { createRetaliationChapter } from '../game/core/chapter';
import { activeVehicle, captureCheckpoint, EMPTY_INPUT, FIXED_STEP, interact, objectiveFor, stepGame, switchProtagonist } from '../game/core/simulation';
import { restoreSave, serializeSave } from '../game/core/save';
import { freshHighWater } from '../game/high-water';
import { PLACES, destination, freshRegional, regionalBeat, STEPS, type Beat } from '../game/regions/chapter';
import { REGIONS, GATEWAYS, inOpenLand } from '../game/regions/world';
import { type Vec2, type GameState } from '../game/core/types';
import { countyOpen, playableWorld } from '../game/bellwether';
import { findStreetRoute, worldCollisionIndex, NAVIGATION_CLEARANCE } from '../game/navigation';
import { segmentMeetsLot } from '../game/regions/atlas';
import { availableStations } from '../game/radio-content';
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
  assert.notEqual(s.regional?.beat,beat,'Failed to commit '+beat);
}
function atBeat(beat:Beat){
  const s=initial();s.regional={...freshRegional(),beat,saleStarted:true,sale:'shutter',copies:true};
  return s;
}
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
  s=saveAgain(s);
  assert.equal(s.regional?.ride,car.id);assert.equal(s.regional?.cargo,'Market family');assert.equal(activeVehicle(s)?.health,69);
  const bad=JSON.parse(serializeSave(s));
  bad.checkpoint.playerPose={x:-200,z:-806,heading:0,vehicleId:null};
  assert.throws(()=>restoreSave(JSON.stringify(bad),WORLD),/accessible land/);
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
