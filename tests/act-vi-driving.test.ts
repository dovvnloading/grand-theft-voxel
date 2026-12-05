import test from 'node:test';
import assert from 'node:assert/strict';
import {stormReviewState} from '../scripts/regional-review/act-vi-state';
import {ActRoadDrive} from '../scripts/regional-review/act-v-driving';
import {EMPTY_INPUT,FIXED_STEP,stepGame,activeVehicle,captureCheckpoint} from '../game/core/simulation';
import {playableWorld} from '../game/bellwether';
import {rateCollisionWorld} from '../game/core/retaliation-rate';
import {WORLD} from '../game/world';
import {F} from '../game/regions/act-vi';
import {findStreetRoute} from '../game/navigation';
import {at,gap} from '../game/regions/atlas';

for(const [label,from,to] of [
  ['high block eastbound',at(389,-319),at(495,-319)],
  ['high block westbound',at(495,-319),at(389,-319)],
  ['Company Row turn and curb',at(1440,-984),F.companyCurb]
] as const)test('loaded Harbor Shuttle drives '+label,t=>{
  const s=stormReviewState(false,true,true,'unload'),car=activeVehicle(s)!;
  const w=rateCollisionWorld(s,playableWorld(s,WORLD)),route=findStreetRoute(from,to,w),next=route.find(n=>gap(n,from)>2);
  assert.ok(next);assert.equal(car.modelId,'harbor-shuttle');
  const heading=Math.atan2(next.x-from.x,from.z-next.z);
  Object.assign(car,from,{heading,speed:0,vx:0,vz:0});Object.assign(car.previous,from,{heading});Object.assign(s.player,from,{heading});
  captureCheckpoint(s,WORLD);
  const drive=new ActRoadDrive(car,to,w);let stopped=0,covered=0,minZ=from.z;
  for(let tick=0;tick<(drive.length/3.3+50)/FIXED_STEP;tick++){
    const input=drive.controls(s,EMPTY_INPUT,FIXED_STEP);if(drive.arrived)break;
    stepGame(s,input,FIXED_STEP,WORLD);minZ=Math.min(minZ,car.z);
    assert.equal(s.player.vehicleId,car.id);assert.ok(car.health>0,'Vehicle disabled');
    if(tick%120===0){stopped=drive.travelled-covered<.8?stopped+2:0;covered=drive.travelled;if(stopped>22)break;}
  }
  assert.ok(drive.arrived,label+' stalled at '+Math.round(car.x)+','+Math.round(car.z)+' after '+Math.round(drive.travelled)+' m');
  if(label.startsWith('high'))assert.ok(minZ< -396,'The bus must take the signed high street.');
  t.diagnostic(Math.round(drive.travelled)+' m driven; vehicle condition '+Math.round(car.health)+'%; both passengers aboard.');
  assert.equal(s.regional!.ride,car.id);assert.equal(s.regional!.cargo,'Company Row household');
});
