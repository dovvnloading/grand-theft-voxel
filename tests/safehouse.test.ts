import assert from 'node:assert/strict';
import test from 'node:test';
import { WORLD } from '../game/world';
import { FURNITURE, HOME, ROOM_SOLIDS, garageParkingX } from '../game/safehouse';
import { VEHICLE_CATALOG } from '../game/vehicle-catalog';
import { activeVehicle, captureCheckpoint, createGame, deliverHomeCall, EMPTY_INPUT, FIXED_STEP, interact, interactionPrompt, objectiveFor, stepGame } from '../game/core/simulation';
import { canReceiveHomeCall, moveIndoors, transferCabinetItem } from '../game/core/safehouse';
import { equipWeapon } from '../game/core/weapons';
import { hasMissingAmmo, refillCombat } from '../game/core/combat';
import { restoreSave, serializeSave } from '../game/core/save';
import { afterP00, beside, board, placeCar } from './helpers/prologue';
import type { GameState } from '../game/core/types';

const use = (s: GameState) => interact(s, WORLD);
const reload = (s: GameState) => restoreSave(serializeSave(s), WORLD);
const tick = (s: GameState, input = EMPTY_INPUT) => stepGame(s,input,FIXED_STEP,WORLD);
function keys() {
  const s=afterP00();
  assert.ok(deliverHomeCall(s,WORLD)); beside(s,HOME.keys); use(s);
  assert.equal(s.safehouse.stage,'directions');
  return s;
}
test('first mission, call, physical keys and locked doors form a recoverable sequence', () => {
  const start=createGame(WORLD); beside(start,HOME.keys); use(start);
  assert.equal(start.safehouse.stage,'waiting'); assert.equal(deliverHomeCall(start,WORLD),false);
  const s=afterP00(), legacy=JSON.parse(serializeSave(s)); delete legacy.checkpoint.safehouse;
  const returned=restoreSave(JSON.stringify(legacy),WORLD);
  assert.ok(canReceiveHomeCall(returned)); assert.ok(deliverHomeCall(returned,WORLD));
  assert.equal(deliverHomeCall(returned,WORLD),false);
  beside(returned,HOME.door); use(returned); assert.equal(returned.safehouse.inside,null);
  beside(returned,{x:HOME.keys.x,z:12}); use(returned); assert.equal(returned.safehouse.stage,'keys');
  beside(returned,HOME.keys); use(returned);
  const owned=reload(returned); assert.equal(owned.safehouse.stage,'directions');
  beside(owned,HOME.door); owned.wanted.phase='search'; use(owned); assert.equal(owned.safehouse.inside?.room,undefined);
  owned.wanted.phase='clear'; use(owned); assert.equal(owned.safehouse.inside?.room,'flat');
  assert.equal(reload(owned).safehouse.inside?.room,'flat'); assert.equal(owned.campaign.stage,'m01_offer');
  Object.assign(owned.safehouse.inside!,HOME.bedside); owned.player.health=53; use(owned);
  assert.equal(reload(owned).player.health,100);
  Object.assign(owned.safehouse.inside!,HOME.flatDoor); use(owned);
  assert.equal(owned.safehouse.inside,null); assert.notDeepEqual(objectiveFor(owned,WORLD).target,HOME.door);
});
test('garage keeps the exact car off the street across saves and refuses a blocked departure', () => {
  const s=keys(); board(s,'crown'); placeCar(s,HOME.bay);
  const car=activeVehicle(s)!; car.health=.625; car.color=0x793a48;
  use(s); assert.equal(s.safehouse.inside?.room,'garage'); assert.ok(!s.vehicles.some(v=>v.id==='crown'));
  const loaded=reload(s);
  assert.equal(loaded.safehouse.garage?.modelId,car.modelId); assert.ok(!loaded.vehicles.some(v=>v.id==='crown'));
  const blockers=loaded.vehicles.filter(v=>v.role==='parked').slice(0,3);
  blockers.forEach((v,i)=>Object.assign(v,{x:HOME.bay.x,z:HOME.bay.z+i*2.8}));
  Object.assign(loaded.safehouse.inside!,HOME.driverDoor); use(loaded);
  assert.equal(loaded.events.at(-1)?.key,'home_blocked'); assert.equal(loaded.safehouse.garage?.id,'crown');
  blockers.forEach((v,i)=>Object.assign(v,{x:-50+i*6,z:57})); use(loaded);
  const retrieved=activeVehicle(loaded)!; assert.equal(retrieved.id,car.id); assert.equal(retrieved.color,car.color);
  assert.equal(retrieved.health,car.health); assert.equal(loaded.safehouse.garage,null);
  const departed=reload(loaded);
  assert.equal(departed.vehicles.filter(v=>v.id==='crown').length,1);
  assert.equal(activeVehicle(departed)?.health,.625);
});
test('cabinet moves catalog and earned street items, keeps their ammunition and survives reload', () => {
  const s=keys(); beside(s,HOME.door); use(s); Object.assign(s.safehouse.inside!,HOME.cabinet);
  s.arsenal.owned.push('kingfisher'); s.arsenal.loaded.kingfisher=3; s.arsenal.reserve.light=9;
  s.combat.ammo.sidearm={magazine:2,reserve:7}; s.combat.equipped='sidearm';
  assert.ok(transferCabinetItem(s,'sidearm',true)); assert.equal(s.combat.equipped,'unarmed');
  assert.ok(transferCabinetItem(s,'kingfisher',true)); assert.ok(!transferCabinetItem(s,'kingfisher',true));
  assert.ok(!transferCabinetItem(s,'eventide',true)); captureCheckpoint(s,WORLD);
  const loaded=reload(s); Object.assign(loaded.safehouse.inside!,HOME.flatDoor); use(loaded);
  assert.ok(!transferCabinetItem(loaded,'sidearm',false));
  assert.ok(!equipWeapon(loaded,'kingfisher')); tick(loaded,{...EMPTY_INPUT,weaponSlot:1}); assert.equal(loaded.combat.equipped,'unarmed');
  tick(loaded,{...EMPTY_INPUT,weaponCycle:true}); assert.equal(loaded.combat.equipped,'automatic');
  assert.equal(hasMissingAmmo(loaded.combat,loaded.safehouse.stowed),false);
  refillCombat(loaded.combat,loaded.safehouse.stowed); assert.deepEqual(loaded.combat.ammo.sidearm,{magazine:2,reserve:7});
  beside(loaded,HOME.door); use(loaded); Object.assign(loaded.safehouse.inside!,HOME.cabinet);
  assert.ok(transferCabinetItem(loaded,'sidearm',false)); assert.ok(transferCabinetItem(loaded,'kingfisher',false));
  assert.equal(loaded.arsenal.loaded.kingfisher,3); assert.equal(loaded.arsenal.reserve.light,9);
});
test('every fleet footprint clears the dressed garage, including the longest vehicles in existing saves', () => {
  for(const car of VEHICLE_CATALOG) {
    const {width,length}=car.spec,x=garageParkingX(car.spec);
    assert.ok(Math.abs(x)+width/2<5.39 && length/2<5.01,car.name);
    for(const fixture of ROOM_SOLIDS.garage) {
      assert.ok(Math.abs(x-fixture.x)>=(width+fixture.w)/2 || Math.abs(fixture.z)>=(length+fixture.d)/2,car.name);
    }
  }
});

test('walk from the front door to the bed, cabinet, both landings and street around the household clutter', () => {
  const s=keys(); beside(s,HOME.door); use(s);
  const walk=(x:number,z:number)=>{
    const p=s.safehouse.inside!;
    for(let i=0;i<360;i++){
      const dx=x-p.x,dz=z-p.z,len=Math.hypot(dx,dz);
      if(len<.06) return;
      moveIndoors(s,{...EMPTY_INPUT,moveX:dx/len,moveZ:dz/len},FIXED_STEP);
    }
    assert.fail('Blocked on the way to '+x+', '+z);
  };
  walk(-1.85,3.65); walk(-1.85,-1.73); walk(-4.25,-1.73);
  assert.equal(interactionPrompt(s,WORLD),'Rest and save');
  walk(-1.85,-1.73); walk(4.65,-1.73); walk(4.65,-3.28);
  assert.equal(interactionPrompt(s,WORLD),'Open the steel cabinet');
  walk(4.65,-2.0); walk(6.88,-2.0); walk(6.88,-3.02);
  assert.equal(interactionPrompt(s,WORLD),'Tune the mantel radio');
  use(s);
  assert.equal(s.events.at(-1)?.key,'home_record');
  walk(6.88,1.85); use(s);
  assert.equal(s.safehouse.inside!.room,'garage');
  walk(2.62,-2.60); walk(0,-2.60); walk(0,4.35);
  assert.equal(interactionPrompt(s,WORLD),'Leave the garage on foot'); use(s);
  assert.equal(s.safehouse.inside,null);
});

test('older interior checkpoints beside new furnishings resume on the nearest clear floor', () => {
  const s=keys(); beside(s,HOME.door); use(s);
  for (const [room,piece] of [['flat',FURNITURE.television],['flat',FURNITURE.belongings],['garage',FURNITURE.trolley],['garage',FURNITURE.jack]] as const) {
    s.safehouse.inside={room,x:piece.x,z:piece.z}; captureCheckpoint(s,WORLD);
    const loaded=reload(s), p=loaded.safehouse.inside!;
    assert.equal(p.room,room);
    assert.ok(Math.abs(p.x-piece.x)>=piece.w/2+.28 || Math.abs(p.z-piece.z)>=piece.d/2+.28);
    assert.ok(Math.hypot(p.x-piece.x,p.z-piece.z)<1.5);
    assert.deepEqual(loaded.checkpoint.safehouse?.inside,p);
    const origin={...p};
    for (const [moveX,moveZ] of [[1,0],[0,1],[-1,0],[0,-1]]) {
      moveIndoors(loaded,{...EMPTY_INPUT,moveX,moveZ},FIXED_STEP);
      if(loaded.player.moving) break;
    }
    assert.notDeepEqual(p,origin);
  }
  s.safehouse.inside={room:'flat',x:1,z:2}; captureCheckpoint(s,WORLD);
  assert.deepEqual(reload(s).safehouse.inside,s.safehouse.inside);
});

test('the flat connects to the garage on foot and keeps the player inside its walls', () => {
  const s=keys(); beside(s,HOME.door); use(s);
  for(let i=0;i<200;i++)tick(s,{...EMPTY_INPUT,moveZ:1,sprint:true,attack:true});
  assert.ok(s.safehouse.inside!.z<=4.85); assert.equal(s.combat.shotSerial,0);
  Object.assign(s.safehouse.inside!,HOME.flatStairs); use(s); assert.equal(s.safehouse.inside?.room,'garage');
  Object.assign(s.safehouse.inside!,HOME.garageStairs); use(s); assert.equal(s.safehouse.inside?.room,'flat');
  Object.assign(s.safehouse.inside!,HOME.flatDoor); use(s); assert.equal(s.player.z,HOME.door.z);
  assert.match(interactionPrompt(s,WORLD)!,/Unlock/);
});
