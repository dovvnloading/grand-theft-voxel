import test from 'node:test';
import assert from 'node:assert/strict';
import { earlyReviewState, rescueArrival } from '../scripts/regional-review/early-lead-state';
import { createMercerChapter } from '../game/core/chapter';
import { captureCheckpoint, interact, interactionPrompt, objectiveFor, switchProtagonist, stepGame, EMPTY_INPUT } from '../game/core/simulation';
import { restoreSave, serializeSave } from '../game/core/save';
import { fridaySill } from '../game/core/friday-list';
import { cityContract, cityContactPoint } from '../game/city-activities';
import { canReceiveHomeCall } from '../game/core/safehouse';
import { pocketAlignment } from '../game/core/fork-pockets';
import { FRIDAY as F, fridayPay, fridayTicket } from '../game/friday-list';
import { PLACES } from '../game/people-like-us';
import { holdsMercerJack, mercerHandle } from '../game/core/mercer-lane';
import { playStoryBeat } from './support/people-playthrough';
import { WORLD } from '../game/world';
import type { GameInput, GameState, Vec2 } from '../game/core/types';

function tick(s:GameState,controls:Partial<GameInput>={},frames=1){for(let i=0;i<frames;i++)stepGame(s,{...EMPTY_INPUT,...controls},1/30,WORLD);}
function onFoot(s:GameState,at:Vec2){assert.equal(s.player.vehicleId,null);Object.assign(s.player,at);}
function reload(s:GameState){return restoreSave(serializeSave(s),WORLD);}
test('Mercer’s supplier turn retains a partly moved pallet and lets Mara resume the truck',()=>{
  let s=createMercerChapter(WORLD);
  for(let i=0;i<12&&s.story.stage!=='m06_freight';i++){
    for(const input of playStoryBeat(s,'mercer'))tick(s,input);
  }
  assert.equal(s.story.stage,'m06_freight');
  assert.equal(switchProtagonist(s,WORLD),true);
  assert.equal(s.protagonists.active,'kian');
  onFoot(s,mercerHandle(s));
  assert.match(interactionPrompt(s,WORLD)??'',/take the pallet jack/i);
  interact(s,WORLD);tick(s,{moveZ:1},35);
  const partial=s.story.palletTravel!;
  assert.ok(partial>0 && partial<1);
  captureCheckpoint(s,WORLD);s=reload(s);
  assert.equal(s.story.palletTravel,partial);
  assert.equal(holdsMercerJack(s),false);
  assert.match(interactionPrompt(s,WORLD)??'',/take the pallet jack/i);
  interact(s,WORLD);tick(s,{moveZ:1},140);
  assert.equal(s.story.palletTravel,1);
  assert.match(interactionPrompt(s,WORLD)??'',/return to mara/i);
  interact(s,WORLD);assert.equal(s.protagonists.active,'mara');
  assert.equal(reload(s).story.palletTravel,1);
});
test('an unfinished East Quay sign returns to Kian before the meal pays Mara',()=>{
  let s=createMercerChapter(WORLD);
  Object.assign(s.story,{stage:'m06_sign',mercer:'moved'});captureCheckpoint(s,WORLD);s=reload(s);
  assert.match(interactionPrompt(s,WORLD)??'',/counter sign to Kian/);
  interact(s,WORLD);assert.equal(s.protagonists.active,'kian');
  onFoot(s,PLACES.counterSign);interact(s,WORLD);
  assert.equal(s.story.stage,'m06_meal');s=reload(s);
  assert.equal(s.rewardLedger.includes('m06_pay'),false);
  interact(s,WORLD);assert.equal(s.protagonists.active,'mara');
});
function enterLift(s:GameState){
  const lift=s.vehicles.find(v=>v.id===F.lift.id)!;onFoot(s,{x:lift.x,z:lift.z-2.1});
  assert.match(interactionPrompt(s,WORLD)??'',/quay lift/i);interact(s,WORLD);assert.equal(s.player.vehicleId,lift.id);
}
function driveStraight(s:GameState,x:number){
  const c=s.vehicles.find(v=>v.id===F.lift.id)!;
  for(let i=0;i<900;i++){
    const d=x-c.x;
    if(Math.abs(d)<.15&&c.speed<.25)return;
    const forward=c.vx*Math.sin(c.heading)-c.vz*Math.cos(c.heading);
    const desired=Math.sign(d)*Math.min(2.6,Math.abs(d)*1.4);
    tick(s,Math.abs(forward)>Math.abs(desired)+.1?{brake:.8}:{throttle:Math.max(-.7,Math.min(.7,(desired-forward)*.8))});
  }
  assert.fail('Forklift stalled at '+c.x+' en route to '+x+' · '+s.events.slice(-2).map(e=>e.text));
}
for(const payee of ['worker','roz'] as const)test('Friday List · '+payee+' · real lift, correct sill, checkpoint and voluntary handback',()=>{
  let s=rescueArrival();const before=s.player.cash;
  assert.equal(switchProtagonist(s,WORLD),false);interact(s,WORLD);assert.equal(s.campaign.m03Complete,true);
  assert.equal(s.player.cash,before+400);onFoot(s,F.phone);assert.match(interactionPrompt(s,WORLD)??'',/Answer Mercer/);
  interact(s,WORLD);assert.equal(s.protagonists.active,'kian');assert.equal(s.friday?.stage,'travel');assert.equal(canReceiveHomeCall(s),false);
  assert.equal(s.peds.some(p=>p.id==='m03-worker'),false);assert.equal(switchProtagonist(s,WORLD),false);
  s=reload(s);onFoot(s,fridayTicket(s));interact(s,WORLD);assert.equal(s.friday?.stage,'load');enterLift(s);
  driveStraight(s,F.crate.x-1.88);assert.ok(pocketAlignment(s.vehicles.find(v=>v.id===F.lift.id)!,s.friday!.load).seated);
  tick(s,{yardWork:true,throttle:1},43);assert.equal(s.friday!.load.attached,true);
  captureCheckpoint(s,WORLD);s=reload(s);assert.equal(s.friday!.load.attached,true);
  const sill=fridaySill(s);
  driveStraight(s,sill.x-1.88);tick(s,{yardWork:true,throttle:-1},39);
  assert.equal(s.friday!.stage,'settle');assert.equal(s.friday!.load.attached,false);assert.equal(s.friday!.load.height,F.sill);
  interact(s,WORLD);assert.equal(s.player.vehicleId,null);onFoot(s,payee==='worker'?F.worker:F.desk);interact(s,WORLD);
  assert.equal(s.friday!.payee,payee);assert.equal(s.protagonists.active,'kian');assert.equal(s.player.cash,before+400+fridayPay(s,100));
  s=reload(s);assert.equal(s.protagonists.active,'kian');interact(s,WORLD);assert.equal(s.rewardLedger.filter(id=>id==='friday_pay').length,1);
  const fee=s.player.cash;
  onFoot(s,{x:F.worker.x+100,z:F.worker.z});tick(s);s=reload(s);assert.equal(s.friday!.leftBay,true);
  onFoot(s,F.worker);interact(s,WORLD);
  assert.equal(s.friday!.iouPaid,payee==='roz');assert.equal(s.player.cash,fee-(payee==='roz'?Math.floor(fridayPay(s,100)/4):0));
  onFoot(s,F.practiceCard);interact(s,WORLD);assert.equal(s.friday!.stage,'practice');
  assert.equal(reload(s).friday!.payee,payee);
  if(payee==='worker'){
    // Resume a practice checkpoint one set-down away, with the first sale already booked.
    const pose={x:F.practice.x-1.88,z:F.practice.z,heading:Math.PI/2},lift=s.vehicles.find(v=>v.id===F.lift.id)!;
    Object.assign(lift,pose);Object.assign(lift.previous,pose);enterLift(s);
    Object.assign(s.friday!.load,F.practice,{height:.9,attached:true});s.friday!.forks=1.05;
    captureCheckpoint(s,WORLD);s=reload(s);tick(s,{yardWork:true,throttle:-1},60);
    assert.equal(s.friday!.stage,'done');assert.equal(s.player.cash,fee);
  }
  interact(s,WORLD);assert.equal(s.friday!.stage,'done');assert.equal(s.rewardLedger.filter(id=>id==='friday_pay').length,1);
  if(payee==='worker'){
    const shift=reload(s),job=cityContract('linehaul')!,at=cityContactPoint(job),car=shift.vehicles.find(v=>v.id==='m01-recovery')!;
    Object.assign(car,at,{driver:'player',speed:0});Object.assign(shift.player,at,{vehicleId:car.id});
    assert.match(interactionPrompt(shift,WORLD)??'',/Last Load Out/);interact(shift,WORLD);
    assert.equal(shift.city.active?.contractId,job.id);assert.equal(shift.city.active?.vehicleId,car.id);
  }
  assert.equal(switchProtagonist(s,WORLD),true);assert.equal(s.protagonists.active,'mara');assert.equal(s.campaign.testGate,-1);
});
test('a low skid stays on the apron, and jolted freight can be recovered at its actual reduced value',()=>{
  let s=earlyReviewState('freight');interact(s,WORLD);enterLift(s);
  driveStraight(s,F.crate.x-1.88);tick(s,{yardWork:true,throttle:1},12);assert.ok(s.friday!.load.attached);
  const sill=fridaySill(s);driveStraight(s,sill.x-1.88-2.1);
  tick(s,{throttle:.35},50);tick(s,{brake:1},10);
  assert.equal(s.friday!.load.attached,true);assert.ok(sill.x-s.friday!.load.x>1.25,'the low skid stops outside the deck');
  tick(s,{yardWork:true,throttle:-1},15);
  assert.equal(s.friday!.stage,'load');assert.equal(s.friday!.load.height,0);
  tick(s,{yardWork:true,throttle:1},42);assert.equal(s.friday!.load.attached,true);
  driveStraight(s,F.crate.x-1.88);tick(s,{throttle:1},190);
  assert.equal(s.friday!.load.attached,false);assert.ok(s.friday!.load.condition<100);
  tick(s,{},30);s=reload(s);const condition=s.friday!.load.condition;
  assert.ok(condition<100);assert.equal(s.friday!.load.height,0);
  tick(s,{yardWork:true,throttle:-1},60);
  driveStraight(s,s.friday!.load.x-1.88);tick(s,{yardWork:true,throttle:1},44);
  assert.ok(s.friday!.load.attached,'damaged crate can be picked up');
  driveStraight(s,fridaySill(s).x-1.88);tick(s,{yardWork:true,throttle:-1},42);assert.equal(s.friday!.stage,'settle');
  const wallet=s.player.cash;interact(s,WORLD);onFoot(s,F.worker);interact(s,WORLD);
  assert.equal(s.player.cash-wallet,fridayPay(s,condition));assert.ok(fridayPay(s,condition)<fridayPay(s,100));
});
test('an old single-driver save with Kit already aboard transfers the same car and passenger to Kian',()=>{
  let s=earlyReviewState('m07');
  for(let i=0;i<4&&s.story.stage!=='m07_ride';i++)for(const control of playStoryBeat(s,'palace'))tick(s,control);
  assert.equal(s.story.first,'kit');assert.equal(s.story.stage,'m07_ride');
  const raw=JSON.parse(serializeSave(s)),cp=raw.checkpoint;
  delete cp.protagonists;delete cp.protagonistVehicles;delete cp.friday;
  s=restoreSave(JSON.stringify(raw),WORLD);assert.equal(s.protagonists.active,'mara');
  const ride=s.story.ride;assert.equal(s.player.vehicleId,ride);
  assert.match(interactionPrompt(s,WORLD)??'',/Kian/);interact(s,WORLD);tick(s);
  assert.equal(s.protagonists.active,'kian');assert.equal(s.player.vehicleId,ride);assert.equal(s.story.fares,0);
  assert.ok(s.peds.some(p=>p.id==='story-kit'&&p.mode==='riding'&&p.vehicleId===ride));assert.equal(reload(s).player.vehicleId,ride);
});
test('ordinary returning M05 save gets the real opportunity, and an M07 save keeps its existing receipts',()=>{
  const source=createMercerChapter(WORLD),record=JSON.parse(serializeSave(source));delete record.checkpoint.friday;
  const early=restoreSave(JSON.stringify(record),WORLD);assert.equal(early.campaign.m03Complete,true);onFoot(early,PLACES.apron);
  const phone=objectiveFor(early,WORLD);
  assert.match(phone.title,/diner phone/);assert.equal(phone.friday,true);
  assert.match(phone.label,/MERCER/);assert.doesNotMatch(interactionPrompt(early,WORLD)??'',/Vince/);
  const later=earlyReviewState('m07');const legacy=JSON.parse(serializeSave(later));delete legacy.checkpoint.friday;
  const current=restoreSave(JSON.stringify(legacy),WORLD);assert.equal(current.story.stage,'m07_offer');assert.ok(current.rewardLedger.includes('m06_pay'));assert.equal(current.rewardLedger.includes('friday_pay'),false);
});
