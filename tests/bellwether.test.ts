import test from 'node:test';
import assert from 'node:assert/strict';
import { COUNTY, COUNTY_ROADS, COACH_ID, TRUCK_ID, WAGON_ID, countyProgress, countyOpen, countyRoute, openCountyWorld } from '../game/bellwether';
import { clearRouteSegment } from '../game/navigation';
import { clearFootSegment } from '../game/core/foot-navigation';
import { POOLS, tidalEdge } from '../game/county-land';
import { NIGHT_JOBS } from '../game/night-work';
import { captureCheckpoint, interactionPrompt, FIXED_STEP } from '../game/core/simulation';
import { restoreSave, serializeSave } from '../game/core/save';
import { WORLD } from '../game/world';
import { bellwetherShift, tick, press, metres } from './helpers/bellwether-shift';

test('the county pass requires every named story and each of the six permanent opening results',()=>{
  const s=bellwetherShift();
  assert.deepEqual(countyProgress(s),{missions:6,tasks:10,open:true});
  for(const job of NIGHT_JOBS) {
    const result=s.night.completed[job.id]; delete s.night.completed[job.id]; s.night.completed['unknown-ticket']=result;
    assert.deepEqual(countyProgress(s),{missions:6,tasks:9,open:false}); delete s.night.completed['unknown-ticket'];s.night.completed[job.id]=result;
  }
  for(const [obj,field,missing] of [[s.mission,'completed',false],[s.campaign,'m01Complete',false],[s.campaign,'m02Complete',false],[s.campaign,'m03Complete',false],[s.campaign,'testBest',0],[s.campaign,'courtesy','return']] as const){
    const o=obj as unknown as Record<string,unknown>,before=o[field];o[field]=missing;
    assert.equal(countyProgress(s).missions,5);assert.equal(countyOpen(s),false);o[field]=before;
  }
  s.campaign.testGate=2;assert.equal(countyOpen(s),true);
});

test('old completed saves open on their next tick while either incomplete pass blocks the bus, road and saved county poses',()=>{
  for(const [jobs,missions] of [[9,true],[10,false]] as const){
    const s=bellwetherShift(jobs,missions);
    assert.match(interactionPrompt(s,WORLD)!,/County pass/);press(s);assert.equal(s.county.ride,null);
    Object.assign(s.player,COUNTY.bridge);for(let n=0;n<100;n++)tick(s,{moveX:1,sprint:true});
    assert.ok(s.player.x<WORLD.bounds.maxX);captureCheckpoint(s,WORLD);
    const raw=JSON.parse(serializeSave(s));raw.checkpoint.playerPose.x=COUNTY.nell.x;
    assert.throws(()=>restoreSave(JSON.stringify(raw),WORLD));
  }
  const s=bellwetherShift(),raw=JSON.parse(serializeSave(s));delete raw.checkpoint.county;
  const old=restoreSave(JSON.stringify(raw),WORLD);tick(old);assert.ok(old.county.announced);
  tick(old);assert.equal(old.events.filter(e=>e.key==='county_open').length,1);
});
test('all county destinations and the paved road and dirt lanes have a traversable footprint',()=>{
  const world=openCountyWorld(WORLD);
  for(const [name,p] of Object.entries(COUNTY))assert.ok(clearRouteSegment(p,p,world,.65),name);
  for(const r of COUNTY_ROADS)for(let i=1;i<r.nodes.length;i++)
    assert.ok(clearRouteSegment(r.nodes[i-1],r.nodes[i],world,1.6),r.name+' '+i);
  assert.equal(clearRouteSegment({x:606,z:-300},{x:738,z:-300},world,.6),false);
  assert.ok(countyRoute(COUNTY.farm,COUNTY.publicScale).length>7);
});
test('the estuary and deep pools stop foot travel while both landings can be walked out from shore',()=>{
  const world=openCountyWorld(WORLD);
  const walk=(x:number,z:number,endX=x,endZ=z)=>clearFootSegment({x,z},{x:endX,z:endZ},world,.48);
  for(const water of POOLS)assert.equal(walk(water.x,water.z),false);
  assert.ok(walk(872,-43,890,-43));assert.equal(walk(890,-43,890,-49),false);
  assert.ok(walk(1211,-665,1211,-679));
  for(const z of [-700,-590,-14])assert.equal(walk(tidalEdge(z)-3,z),false);
});
test('both coach directions follow the bridge, save at their terminals and retain the passenger’s car',()=>{
  const s=bellwetherShift();tick(s);press(s);assert.equal(s.player.vehicleId,COACH_ID);
  const aboard=restoreSave(serializeSave(s),WORLD);assert.equal(aboard.player.vehicleId,null);assert.ok(metres(aboard.player,COUNTY.switchyard)<1);
  let bridge=false,fields=false,t=0;
  while(s.county.ride&&t++<100/FIXED_STEP){tick(s);bridge ||=s.player.x>625&&s.player.x<699;fields ||=s.player.x>1010&&s.player.x<1130;}
  assert.ok(bridge&&fields);assert.ok(metres(s.player,COUNTY.latchford)<1);
  const resumed=restoreSave(serializeSave(s),WORLD);assert.ok(resumed.county.visited);press(resumed);assert.equal(resumed.player.vehicleId,COACH_ID);
  tick(resumed);press(resumed);assert.ok(metres(resumed.player,COUNTY.switchyard)<1);
  assert.ok(resumed.vehicles.some(v=>metres(v,{x:376,z:-317})<1));
});

