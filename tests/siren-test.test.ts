import test from 'node:test';
import assert from 'node:assert/strict';
import { createM03ChapterState } from '../game/core/chapter';
import { captureCheckpoint, interact, interactionPrompt, activeVehicle, EMPTY_INPUT, FIXED_STEP, stepGame } from '../game/core/simulation';
import { restoreSave, serializeSave } from '../game/core/save';
import { APRON, CIRCUIT, PUMP_STOP, RELAY, SHOP_RETURN, TEST_CAR, TEST_DONE } from '../game/siren-test';
import { WORLD } from '../game/world';

function afterKian() {
  const state = createM03ChapterState(WORLD);
  interact(state, WORLD);
  Object.assign(state.player, { x:218, z:31 });
  interact(state, WORLD);
  state.campaign.m03Approach = 'quiet';
  state.campaign.stage = 'm03_return';
  Object.assign(state.peds.find(v => v.role === 'worker')!, {x:35,z:45});
  Object.assign(state.player, {x:34,z:45});
  interact(state, WORLD);
  assert.ok(state.campaign.m03Complete);
  return state;
}

test('existing completed saves find Tess in person and preserve the previous campaign choices', () => {
  const s = afterKian(), raw = JSON.parse(serializeSave(s));
  for (const key of ['testBest','testTime','testGate','testSport']) delete raw.checkpoint.campaign[key];
  const migrated = restoreSave(JSON.stringify(raw),WORLD);
  assert.equal(migrated.campaign.testGate,-1);
  assert.equal(migrated.campaign.m02Choice,s.campaign.m02Choice);
  interact(migrated,WORLD);
  assert.equal(migrated.campaign.testGate,-1);
  Object.assign(migrated.player,{x:-117,z:67});
  assert.match(interactionPrompt(migrated,WORLD)!,/Talk to Tess/);
  interact(migrated,WORLD);
  assert.equal(migrated.campaign.testGate,0);
  assert.equal(migrated.vehicles.filter(v=>v.id===TEST_CAR).length,1);
});

test('only the tuned coupe advances ordered gates, restores a safe split and earns the story reward once', () => {
  const s=afterKian(), jobs=s.stats.completedJobs;
  const use=()=>interact(s,WORLD), tick=()=>stepGame(s,EMPTY_INPUT,FIXED_STEP,WORLD);
  Object.assign(s.player,{x:-117,z:67}); use();
  Object.assign(s.player,CIRCUIT[0]); tick(); assert.equal(s.campaign.testGate,0);
  Object.assign(s.player,{x:APRON.x+2,z:APRON.z}); use();
  const car=activeVehicle(s)!; assert.equal(car.id,TEST_CAR);
  const place=(point:{x:number;z:number})=>{Object.assign(car,point,{vx:0,vz:0,speed:0});Object.assign(s.player,point);};
  place(CIRCUIT[2]); tick(); assert.equal(s.campaign.testGate,0);
  place(CIRCUIT[0]); tick(); assert.equal(s.campaign.testGate,1);
  car.health=0; captureCheckpoint(s,WORLD);
  const recovered=restoreSave(serializeSave(s),WORLD);
  assert.equal(recovered.campaign.testGate,1);
  assert.ok(activeVehicle(recovered)!.health>0);
  car.health=95;
  for (const point of CIRCUIT.slice(1)) {place(point); tick();}
  assert.equal(s.campaign.testGate,PUMP_STOP);
  place(APRON); use(); assert.equal(s.campaign.testGate,PUMP_STOP);
  if(s.player.vehicleId!==TEST_CAR){Object.assign(s.player,{x:car.x+2,z:car.z});use();}
  place(RELAY);use();assert.equal(s.campaign.testGate,SHOP_RETURN);
  place(APRON);use();assert.equal(s.campaign.testGate,TEST_DONE);
  use();assert.equal(s.campaign.testSport,true);
  place(CIRCUIT[0]);use();assert.equal(s.campaign.testGate,1);
  for(const point of CIRCUIT.slice(1)){place(point);tick();}
  assert.equal(s.campaign.testGate,TEST_DONE);
  assert.equal(s.stats.completedJobs,jobs+1);
  assert.equal(restoreSave(serializeSave(s),WORLD).campaign.testSport,true);
});
