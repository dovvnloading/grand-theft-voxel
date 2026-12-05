import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD } from '../game/world';
import { at, gap } from '../game/regions/atlas';
import { END_SITES } from '../game/regions/finale';
import { beginFinale, finalePrompt } from '../game/core/finale';
import { stepGame, FIXED_STEP, EMPTY_INPUT, captureCheckpoint, resetCheckpoint } from '../game/core/simulation';
import { playableWorld } from '../game/bellwether';
import { rateCollisionWorld } from '../game/core/retaliation-rate';
import { stormReviewState } from '../scripts/regional-review/act-vi-state';
import { ActRoadDrive } from '../scripts/regional-review/act-v-driving';

test('the two-car convoy drives from the original South Ferry departure to the Charter curb',t=>{
  const s=stormReviewState(true,false,true,'window'),q=s.regional!.storm!;
  q.beat='terminal';q.sealed=true;Object.assign(s.player,END_SITES.ferryCar);
  assert.ok(beginFinale(s,'city'));stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
  const lead=s.vehicles.find(v=>v.id==='end-runner')!,escort=s.vehicles.find(v=>v.id==='end-escort')!;
  lead.driver='player';s.player.vehicleId=lead.id;Object.assign(s.player,{x:lead.x,z:lead.z,heading:lead.heading});
  const world=rateCollisionWorld(s,playableWorld(s,WORLD)),drive=new ActRoadDrive(lead,END_SITES.charterBay,world);
  let leadAnchor={x:lead.x,z:lead.z},escortAnchor={x:escort.x,z:escort.z},still=0,peakGap=0;
  const dt=1/30;
  let nextReport=1000;
  for(let tick=0;tick<(drive.length/4+60)/dt;tick++){
    const controls=drive.controls(s,EMPTY_INPUT,dt),distance=gap(lead,escort);
    peakGap=Math.max(peakGap,distance);
    if(distance>47){controls.throttle=0;controls.brake=1;}
    stepGame(s,controls,dt,WORLD,{minX:lead.x-55,maxX:lead.x+55,minZ:lead.z-40,maxZ:lead.z+40});
    if(drive.arrived&&finalePrompt(s))break;
    if(drive.travelled>=nextReport){
      console.log('Convoy crossed '+nextReport+' m at '+Math.round(lead.x)+', '+Math.round(lead.z)+'; escort gap '+Math.round(distance)+' m.');
      nextReport+=1000;
    }
    if(tick%60===0){
      if(gap(lead,leadAnchor)>12||gap(escort,escortAnchor)>12){leadAnchor={x:lead.x,z:lead.z};escortAnchor={x:escort.x,z:escort.z};still=0;}
      else if((still+=2)>=48)break;
    }
  }
  const status=Math.round(drive.travelled)+' m, lead '+Math.round(lead.x)+','+Math.round(lead.z)+', escort '+Math.round(escort.x)+','+Math.round(escort.z)+', heat '+s.wanted.phase;
  assert.ok(drive.arrived&&finalePrompt(s),status);assert.equal(s.regional!.finale!.convoyCheckpoint,2);
  t.diagnostic(status+'; maximum gap '+Math.round(peakGap)+' m.');
});

for(const [name,from,escortStart,heading,end,checkpoint] of [
  ['Works Bridge regroup',at(401,-808),at(402,-733),0,at(400,-879),1],
  ['Works',at(552,-1856),at(552,-1841),0,at(868,-1963),2],
  ['Ridge',at(1100,-1856),at(1100,-1841),0,at(868,-1963),2]
] as const)test(name+' ramp: Cross follows the lead car around the viaduct and rejoins after recovery',t=>{
  const s=stormReviewState(true,false,true,'window'),q=s.regional!.storm!;
  q.beat='terminal';q.sealed=true;Object.assign(s.player,END_SITES.ferryCar);
  assert.ok(beginFinale(s,'city'));stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
  let lead=s.vehicles.find(v=>v.id==='end-runner')!,escort=s.vehicles.find(v=>v.id==='end-escort')!;
  Object.assign(lead,from,{heading,driver:'player'});Object.assign(lead.previous,from,{heading});
  Object.assign(escort,escortStart,{heading});Object.assign(escort.previous,escortStart,{heading});
  Object.assign(s.player,from,{heading,vehicleId:lead.id});captureCheckpoint(s,WORLD);
  resetCheckpoint(s,WORLD);lead=s.vehicles.find(v=>v.id==='end-runner')!;escort=s.vehicles.find(v=>v.id==='end-escort')!;
  const world=rateCollisionWorld(s,playableWorld(s,WORLD)),drive=new ActRoadDrive(lead,end,world);
  for(let tick=0;tick<(drive.length/4+55)/FIXED_STEP;tick++){
    const controls=drive.controls(s,EMPTY_INPUT,FIXED_STEP);
    if(gap(lead,escort)>47){controls.throttle=0;controls.brake=1;}
    stepGame(s,controls,FIXED_STEP,WORLD);
    if(drive.arrived&&gap(escort,end)<35)break;
  }
  const report=name+' '+Math.round(drive.travelled)+' m, lead '+Math.round(lead.x)+','+Math.round(lead.z)+', escort '+Math.round(escort.x)+','+Math.round(escort.z);
  assert.ok(drive.arrived&&gap(escort,end)<35,report);assert.ok(lead.health>0&&escort.health>0);
  assert.equal(s.regional!.finale!.convoyCheckpoint,checkpoint,'The crossing is a recoverable convoy checkpoint.');
  t.diagnostic(report+'; both cars mobile.');
});
