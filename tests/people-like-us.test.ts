import test from 'node:test';
import assert from 'node:assert/strict';
import { createMercerChapter, createM03ChapterState } from '../game/core/chapter';
import { captureCheckpoint, EMPTY_INPUT, FIXED_STEP, interact, interactionPrompt, stepGame } from '../game/core/simulation';
import { restoreSave, serializeSave } from '../game/core/save';
import { storyVisible } from '../game/core/people-like-us';
import { PLACES, storyEntries } from '../game/people-like-us';
import { WORLD } from '../game/world';
import { playStoryBeat, useCargoHistory, type Route } from './support/people-playthrough';
import { loadCurrentShift, MERCER_SAVE_PREFIX, SAVE_PREFIX, storeCheckpoint } from '../game/storage';

for(const route of ['mercer','palace'] as Route[]) test('M06–M10 complete through ordinary controls on the '+route+' route',()=>{
  let s=createMercerChapter(WORLD);
  if(route==='palace'){useCargoHistory(s);captureCheckpoint(s,WORLD);}
  const startingCash=s.player.cash;
  const heard=new Set<string>();
  for(let i=0;i<50 && s.story.stage!=='done';i++){
    const before=s.story.stage;
    for(const input of playStoryBeat(s,route)){
      stepGame(s,{...EMPTY_INPUT,...input},FIXED_STEP,WORLD);
      for (const e of s.events) heard.add(e.key);
    }
    const restored=restoreSave(serializeSave(s),WORLD);
    assert.deepEqual(restored.story,s.story,'checkpoint after '+before);
    if (s.story.stage==='m07_ride' && !s.story.fares) {
      s=restored;
      const car=s.vehicles.find(v=>v.id===s.story.ride)!;
      assert.ok(car && car.health>0);
      car.health=0;
      for(let j=0;j<180;j++)stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
      assert.equal(s.story.stage,'m07_ride');
      assert.ok(s.vehicles.find(v=>v.id===s.story.ride)!.health>0,'disabled fare car restored');
      assert.ok(s.peds.some(a=>a.mode==='riding' && a.vehicleId===s.story.ride),'passenger returns');
    }
    if (s.story.stage==='m08_escape' || s.story.stage==='m10_anchor') s=restored;
  }
  assert.equal(s.story.stage,'done');
  assert.equal(s.story.mercer,route==='mercer'?'protected':'moved');
  assert.equal(s.story.first,route==='mercer'?'nia':'kit');
  assert.equal(s.story.privacy,route==='mercer'?'kept':'sold');
  assert.equal(s.player.cash-startingCash,route==='mercer'?1600:2110);
  assert.equal(s.story.fares,2);
  assert.ok(heard.has(route==='mercer'?'m06_lou_partner':'m06_lou_cargo'));
  assert.ok(heard.has('damage_impact') && heard.has('pursuit_searching') && heard.has('pursuit_cleared'));
  assert.deepEqual(storyEntries(s.story).map(e=>e.status),Array(5).fill('COMPLETE'));
  captureCheckpoint(s,WORLD);
  s=restoreSave(serializeSave(s),WORLD);
  assert.equal(s.rewardLedger.filter(id=>/^m(06|07|08|09|10)_pay$/.test(id)).length,5);
  const afterPay=s.player.cash;
  Object.assign(s.player,route==='mercer'?PLACES.diner:PLACES.counter,{health:51});
  assert.match(interactionPrompt(s,WORLD)??'',/hot plate/);
  interact(s,WORLD);
  assert.equal(s.player.health,100);
  assert.equal(s.player.cash,afterPay-(route==='mercer'?0:12));
  const car=s.vehicles.find(v=>v.id==='m01-recovery')!;
  Object.assign(car,{x:PLACES.garage.x+3,z:PLACES.garage.z,health:55,speed:0,driver:'player'});
  Object.assign(s.player,{x:car.x,z:car.z,vehicleId:car.id});
  assert.match(interactionPrompt(s,WORLD)??'',route==='mercer'?/garage · \$30/:/garage · \$10/);
  interact(s,WORLD);assert.equal(car.health,100);
  car.driver=null;Object.assign(s.player,PLACES.booth,{vehicleId:null});
  assert.match(interactionPrompt(s,WORLD)??'',/Low Street archive/);
  interact(s,WORLD);assert.equal(s.events.at(-1)?.key,'m10_match');
});

test('earlier campaign players keep their shift and earn the continuation at M05',()=>{
  const prior=createM03ChapterState(WORLD),chapter=createMercerChapter(WORLD);
  assert.equal(storyVisible(prior),false);
  assert.equal(storyVisible(chapter),true);
  const old=JSON.parse(serializeSave(chapter)); delete old.checkpoint.story; delete old.checkpoint.storyVehicle;
  assert.equal(restoreSave(JSON.stringify(old),WORLD).story.stage,'m06_offer');
  assert.equal(interactionPrompt(chapter,WORLD),'Look at Vince’s chair');
  assert.ok(Math.hypot(chapter.player.x-PLACES.apron.x,chapter.player.z-PLACES.apron.z)<3);
  const rows=new Map<string,string>(),storage={getItem:(k:string)=>rows.get(k)??null,setItem:(k:string,v:string)=>{rows.set(k,v);}};
  storeCheckpoint(storage,prior,WORLD,SAVE_PREFIX);
  storeCheckpoint(storage,chapter,WORLD,MERCER_SAVE_PREFIX);
  assert.equal(rows.get('low-water:last-shift'),SAVE_PREFIX);
  assert.equal(loadCurrentShift(storage,WORLD).state?.campaign.stage,'m03_offer');
});
