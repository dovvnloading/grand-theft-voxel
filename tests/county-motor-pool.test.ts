import test from 'node:test';
import assert from 'node:assert/strict';
import { COUNTY, countyDrivingSurface, openCountyWorld } from '../game/bellwether';
import { COUNTY_PARKING, COUNTY_WORK as W } from '../game/county-businesses';
import { COUNTY_FLEET_LIMIT, COUNTY_TRAFFIC, isCountyFleetCar } from '../game/core/county-vehicles';
import { vehicleBounds, vehicleContact, vehicleObstacleContact } from '../game/core/vehicle-footprint';
import { captureCheckpoint, interactionPrompt } from '../game/core/simulation';
import { restoreSave, serializeSave } from '../game/core/save';
import type { GameState, VehicleState, Vec2 } from '../game/core/types';
import { worldCollisionIndex } from '../game/navigation';
import { vehicleDefinition } from '../game/vehicle-catalog';
import { WORLD } from '../game/world';
import { bellwetherShift, metres, press, tick } from './helpers/bellwether-shift';

const world=openCountyWorld(WORLD),index=worldCollisionIndex(world);
const park=(s:GameState,p:Vec2)=>{
  const v=s.vehicles.find(v=>v.id===s.player.vehicleId);
  if(v)Object.assign(v,p,{vx:0,vz:0,speed:0});
  Object.assign(s.player,p);tick(s);
};
function take(s:GameState,id:string){
  const v=s.vehicles.find(v=>v.id===id)!;assert.ok(v,id);
  // Approach the door from the driver's side, as opposed to standing at the loading marker.
  park(s,{x:v.x+1.3*Math.cos(v.heading),z:v.z+1.3*Math.sin(v.heading)});press(s);
  assert.equal(s.player.vehicleId,id);
}
const resume=(s:GameState)=>restoreSave(serializeSave(s),WORLD);
test('county parking and circulating work routes fit the actual vehicle footprints',()=>{
  const check=(id:string,model:string,p:Vec2,heading:number,padding:number)=>{
    const def=vehicleDefinition(model)!;assert.ok(def,id);
    const car={...p,modelId:model,kind:def.kind,heading},b=vehicleBounds(car,padding);
    for(const box of index.query(b.minX,b.minZ,b.maxX,b.maxZ))
      assert.equal(vehicleObstacleContact(car,box,padding),null,id+' touches '+box.id+' at '+[p.x,p.z].map(Math.round));
    return car;
  };
  const spaces=COUNTY_PARKING.map(v=>check(v.id,v.model,v,v.heading,.25));
  for(let i=0;i<spaces.length;i++)for(const other of spaces.slice(i+1))assert.equal(vehicleContact(spaces[i],other,.45),null);
  for(const duty of COUNTY_TRAFFIC)for(const [i,a] of duty.route.nodes.entries()){
    const b=duty.route.nodes[(i+1)%duty.route.nodes.length],steps=Math.ceil(metres(a,b)/2);
    for(let j=0;j<=steps;j++){
      const moving=check(duty.id,duty.model,{x:a.x+(b.x-a.x)*j/steps,z:a.z+(b.z-a.z)*j/steps},Math.atan2(b.x-a.x,a.z-b.z),.12);
      for(const parked of spaces)if(Math.abs(parked.x-moving.x)<12 && Math.abs(parked.z-moving.z)<12)
        assert.equal(vehicleContact(moving,parked,.20),null,duty.id+' clips a parked '+parked.modelId);
    }
  }
  assert.equal(countyDrivingSurface(W.coldStore),'paved');
  assert.equal(countyDrivingSurface(W.milkDock),'gravel');
});
test('county fleets stream by place, retain a taken tractor, and leave a locked shift empty',()=>{
  const s=bellwetherShift();
  for(const at of [COUNTY.latchford,W.milkDock,W.produceDesk,COUNTY.farm]){
    park(s,at);
    const cars=s.vehicles.filter(v=>isCountyFleetCar(v.id));
    assert.ok(cars.length>1 && cars.length<=COUNTY_FLEET_LIMIT);
    assert.equal(new Set(cars.map(v=>v.id)).size,cars.length);
  }
  take(s,'bw-elms-tractor');park(s,{x:1212,z:-131});press(s);
  const id=s.county.parked!.id;assert.equal(id,'bw-elms-tractor');captureCheckpoint(s,WORLD);
  const loaded=resume(s);park(loaded,COUNTY.switchyard);park(loaded,COUNTY.farm);
  assert.equal(loaded.vehicles.filter(v=>v.id===id).length,1);
  assert.ok(metres(loaded.vehicles.find(v=>v.id===id)!,{x:1212,z:-131})<1);
  const locked=bellwetherShift(9);park(locked,COUNTY.bridge);assert.ok(!locked.vehicles.some(v=>isCountyFleetCar(v.id)));
});
test('packing and milk runs bind the actual load, restore it, pay once and issue the next slip',()=>{
  for(const kind of ['fruit','milk'] as const){
    let s=bellwetherShift();
    const fruit=kind==='fruit',desk=fruit?W.produceDesk:{x:1348.5,z:-82.5};
    park(s,desk);press(s);assert.equal(s.county.work?.kind,kind);
    take(s,fruit?'bw-orchard-box':'bw-dairy-chiller');
    park(s,fruit?{x:915,z:-616}:W.milkDock);press(s);
    assert.equal(s.county.work?.phase,'deliver');
    const id=s.player.vehicleId,cash=s.player.cash;
    s=resume(s);assert.equal(s.player.vehicleId,id);
    const target=fruit?W.marketDock:W.coldStore;park(s,target);press(s);
    assert.ok(s.player.cash>cash);assert.equal(s.county.freightRuns,1);assert.equal(resume(s).county.work,null);
    assert.deepEqual(s.rewardLedger.filter(key=>key.startsWith('county_freight_')),['county_freight_0']);
  }
});
test('roadside recovery follows the named vehicle from diagnosis to the workshop and survives Continue',()=>{
  let s=bellwetherShift();park(s,W.garageDesk);press(s);
  const id=s.county.work!.vehicleId!,fault=s.vehicles.find(v=>v.id===id)!;
  assert.equal(fault.health,24);s=resume(s);
  park(s,{x:fault.x+1.6,z:fault.z});press(s);assert.equal(s.county.work?.phase,'deliver');
  take(s,id);park(s,W.repair);press(s);assert.equal(s.county.recoveries,1);
  assert.equal(resume(s).county.recoveries,1);
});
test('Last Connection takes a passenger in a real seat, saves the deadline and leaves the public coach running on either ending',()=>{
  let s=bellwetherShift();park(s,W.dispatch);press(s);assert.equal(s.county.work?.kind,'lift');
  park(s,W.millStop);take(s,'bw-mill-estate');park(s,W.millStop);press(s);
  assert.equal(s.county.work?.phase,'deliver');s=resume(s);
  const late=resume(s);late.county.work!.seconds=.001;tick(late);
  assert.equal(late.county.connection,'missed');assert.ok(!late.rewardLedger.includes('county_last_connection'));
  park(s,W.coachBay);press(s);assert.equal(s.county.connection,'caught');
  assert.equal(resume(s).county.connection,'caught');
  for(const end of [s,late]){
    const car=end.vehicles.find((v:VehicleState)=>v.id===end.player.vehicleId)!;car.driver=null;end.player.vehicleId=null;
    park(end,COUNTY.latchford);assert.match(interactionPrompt(end,WORLD)!,/Ride to Switchyard/);
  }
});
