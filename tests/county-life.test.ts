import test from 'node:test';
import assert from 'node:assert/strict';
import { COUNTY, openCountyWorld } from '../game/bellwether';
import { COUNTY_SITES as sites } from '../game/county-places';
import { COUNTY_REGULARS, streamCountyResidents } from '../game/core/county-residents';
import { CROWD_LIMIT } from '../game/core/crowd';
import { clearFootSegment, findFootRoute } from '../game/core/foot-navigation';
import { captureCheckpoint, interactionPrompt, objectiveFor } from '../game/core/simulation';
import { restoreSave, serializeSave } from '../game/core/save';
import type { GameState, Vec2 } from '../game/core/types';
import { WORLD } from '../game/world';
import { bellwetherShift, metres, press, tick } from './helpers/bellwether-shift';

const world=openCountyWorld(WORLD);
const place=(s:GameState,p:Vec2)=>{Object.assign(s.player,p);tick(s);};
function walk(s:GameState,to:Vec2){
  const route=findFootRoute(s.player,to,world);assert.ok(route.length,'walk route');
  for(const p of route.slice(1)){
    let i=0;
    while(metres(s.player,p)>.65 && i++<700){
      const length=metres(s.player,p);tick(s,{moveX:(p.x-s.player.x)/length,moveZ:(p.z-s.player.z)/length,sprint:true});
    }
    assert.ok(metres(s.player,p)<.8,'walkable mark '+p.x+','+p.z);
  }
}
test('The Old Line plays on foot in either order, survives a reload and records the minutes once',()=>{
  for(const [first,other] of [[sites.stone,sites.culvert],[sites.culvert,sites.stone]]){
    const s=bellwetherShift();place(s,sites.sketch);press(s);assert.equal(s.county.survey,'sketch');
    assert.equal(objectiveFor(s,WORLD).title,'The Old Line');walk(s,first);press(s);
    const resumed=restoreSave(serializeSave(s),WORLD);
    assert.equal(resumed.county.survey,first===sites.stone?'stone':'culvert');
    walk(resumed,other);press(resumed);assert.equal(resumed.county.survey,'matched');
    place(resumed,COUNTY.latchford);walk(resumed,sites.minutes);
    const count=resumed.stats.completedJobs;press(resumed);press(resumed);
    assert.equal(resumed.stats.completedJobs,count+1);
    assert.equal(restoreSave(serializeSave(resumed),WORLD).county.survey,'filed');
    assert.match(interactionPrompt(resumed,WORLD)!,/meeting minutes/);
  }
});
test('county supper charges and heals through a checkpoint, with readable menus for full health or an empty pocket',()=>{
  const s=bellwetherShift();place(s,sites.lunch);s.player.health=81;const cash=s.player.cash;
  press(s);assert.equal(s.player.health,100);assert.equal(s.player.cash,cash-6);
  press(s);assert.equal(s.player.cash,cash-6);
  const loaded=restoreSave(serializeSave(s),WORLD);assert.equal(loaded.player.health,100);assert.equal(loaded.player.cash,cash-6);
  s.player.cash=0;s.player.health=80;press(s);assert.equal(s.player.health,80);
});
test('the county casts its own working residents inside the established budget and returns the original city cast',()=>{
  const s=bellwetherShift();const city=s.crowd;
  place(s,COUNTY.latchford);const cast=s.crowd;
  assert.notEqual(cast,city);assert.ok(cast.length<=CROWD_LIMIT);
  for(const job of COUNTY_REGULARS) {
    assert.equal(cast.filter(p=>p.id===job.id).length,1,job.id);
    assert.ok(clearFootSegment(job.stops[0],job.stops[1],world,.48),'shift route '+job.id);
    if(job.shelter)for(const stop of job.stops)assert.ok(clearFootSegment(stop,job.shelter,world,.48),'rain shelter '+job.id);
  }
  const porter=cast.find(p=>p.id==='county-porter')!;s.county.sheltering=true;porter.activity=undefined;porter.routineAfter=0;
  for(let i=0;i<45;i++)tick(s);
  assert.deepEqual(cast.find(p=>p===porter)?.activity?.at,COUNTY_REGULARS.find(j=>j.id===porter.id)!.shelter);
  place(s,COUNTY.switchyard);assert.equal(s.crowd,city);
  place(s,COUNTY.latchford);assert.equal(s.crowd,cast);
  streamCountyResidents(s);assert.equal(s.crowd,cast);
});
test('old licensed saves default to the unfiled survey and unlicensed games receive no county services',()=>{
  const s=bellwetherShift();place(s,sites.lunch);captureCheckpoint(s,WORLD);
  const raw=JSON.parse(serializeSave(s));delete raw.checkpoint.county.survey;
  assert.equal(restoreSave(JSON.stringify(raw),WORLD).county.survey,'available');
  raw.checkpoint.county.survey='forged';assert.throws(()=>restoreSave(JSON.stringify(raw),WORLD));
  const locked=bellwetherShift(9),city=locked.crowd;place(locked,sites.sketch);press(locked);
  assert.equal(locked.county.survey,'available');assert.equal(locked.crowd,city);assert.ok(locked.player.x<=WORLD.bounds.maxX);
});
