import test from 'node:test';
import assert from 'node:assert/strict';
import { createCityExplorationState } from '../game/core/chapter';
import { EMPTY_INPUT, FIXED_STEP, stepGame } from '../game/core/simulation';
import { DISPATCH_SECONDS, RESPONSE_DISTANCE } from '../game/core/street-report';
import { WORLD } from '../game/world';

function reportingScene() {
  const world={...WORLD,streetFixtures:false,obstacles:[{id:'foot-phone-test',x:89,z:-16,width:.75,depth:.75,height:2.8}]};
  const s=createCityExplorationState(world);
  const [witness]=s.crowd;
  Object.assign(witness,{x:85,z:-5,mode:'idle',idleTimer:120});
  s.crowd=[witness];s.vehicles=[];s.peds=[];s.events=[];
  Object.assign(s.player,{vehicleId:null,x:80,z:0});
  s.combat.equipped='sidearm';
  const step=(attack=false)=>stepGame(s,{...EMPTY_INPUT,attack,aimX:-1,aimZ:0},FIXED_STEP,world);
  return {s,witness,step};
}
test('a street witness runs to the actual receiver, finishes the call and dispatches to the incident',()=>{
  const {s,witness,step}=reportingScene();
  step(true);
  const call=s.disturbance.call;
  assert.ok(call);assert.equal(call.witness,witness.id);
  assert.equal(s.wanted.phase,'clear');assert.equal(s.vehicles.some(v=>v.role==='police'),false);
  const at={...call.at}, start={x:witness.x,z:witness.z};
  s.player.x=123;s.player.z=1;
  for(let i=0;i<900 && call.stage==='running';i++)step();
  assert.equal(call.stage,'calling');
  assert.ok(Math.hypot(witness.x-start.x,witness.z-start.z)>5);
  assert.ok(Math.hypot(witness.x-call.phone.x,witness.z-call.phone.z)<.8);
  for(let i=0;i<1200 && s.wanted.phase==='clear';i++)step();
  assert.equal(s.wanted.phase,'alert');assert.deepEqual(s.wanted.lastKnown,at);
  assert.ok(call.speaking>=11.4);
  assert.equal(s.vehicles.some(v=>v.role==='police'),false);
  for(let i=0;i<Math.floor((DISPATCH_SECONDS-.5)/FIXED_STEP);i++)step();
  assert.equal(s.vehicles.some(v=>v.role==='police'),false);
  for(let i=0;i<120&&!s.vehicles.some(v=>v.role==='police');i++)step();
  const car=s.vehicles.find(v=>v.role==='police');assert.ok(car);
  assert.ok(Math.hypot(car.x-at.x,car.z-at.z)>=RESPONSE_DISTANCE-1);
});
test('an interrupted call, an unseen incident or a street without a telephone cannot dispatch',()=>{
  for(const reason of ['downed','unseen','no-phone']){
    const {s,witness,step}=reportingScene();
    if(reason==='unseen')s.crowd=[];
    if(reason==='no-phone'){s.player.x=-260;witness.x=-255;}
    step(true);
    if(reason==='downed'){
      const call=s.disturbance.call;assert.ok(call);
      for(let i=0;i<900&&call.stage==='running';i++)step();
      assert.equal(call.stage,'calling');
      witness.mode='downed';witness.knockdownTimer=2;
    }
    for(let i=0;i<850;i++)step();
    assert.equal(s.disturbance.call,undefined,reason);assert.equal(s.wanted.phase,'clear',reason);
    assert.ok(!s.events.some(e=>e.key==='disturbance_reported'),reason);
  }
});
