import test from 'node:test';
import assert from 'node:assert/strict';
import { createRetaliationChapter } from '../game/core/chapter';
import { damageNpc } from '../game/core/actors';
import { deployFootOfficer } from '../game/core/police-pursuit';
import { restoreSave, serializeSave } from '../game/core/save';
import { activeVehicle, captureCheckpoint, EMPTY_INPUT, FIXED_STEP, interact, interactionPrompt, objectiveFor, resetCheckpoint, stepGame } from '../game/core/simulation';
import { rateCollisionWorld, rateView } from '../game/core/retaliation-rate';
import { traceShot } from '../game/core/combat';
import { actorLineOfSight, FOOT_RADIUS } from '../game/core/foot-navigation';
import { pointVehicleContact, vehicleContact, vehicleObstacleContact } from '../game/core/vehicle-footprint';
import { sidewalkFixtures } from '../game/sidewalk-fixtures';
import { MARR_MODEL } from '../game/m05-content';
import type { GameInput, GameState, Vec2 } from '../game/core/types';
import { DOCK, gateStops, rateOnFootKian, type Gate } from '../game/retaliation-rate';
import { SHORT_LINE, WIDE_LINE, YARD } from '../game/m11-yard';
import { findStreetRoute } from '../game/navigation';
import { WORLD } from '../game/world';

function tick(s: GameState, input: Partial<GameInput> = {}, seconds = FIXED_STEP) {
  const controls = {...EMPTY_INPUT, ...input};
  for (let i = 0; i < Math.round(seconds / FIXED_STEP); i++) stepGame(s, controls, FIXED_STEP, WORLD);
}
function walkTo(s: GameState, at: Vec2) {
  Object.assign(s.player, {x:at.x, z:at.z, vehicleId:null});
}
function use(s: GameState, prompt: RegExp) {
  assert.match(interactionPrompt(s, WORLD) ?? '', prompt);
  interact(s, WORLD);
}
function gateShift(approach: 'quiet' | 'confront' = 'quiet') {
  const s = createRetaliationChapter(WORLD);
  s.campaign.m03Approach = approach;
  tick(s);
  assert.equal(s.retaliation!.stage, 'terms');
  assert.equal(s.events.filter(e => e.key === 'm11_terms').length, 1);
  assert.equal(objectiveFor(s, WORLD).mission, 'M11');
  walkTo(s, DOCK.terms);
  use(s, /without a release/);
  assert.ok(rateOnFootKian(s));
  return s;
}
function takeTruck(s: GameState, route: Gate) {
  walkTo(s, DOCK[route]);
  use(s, /watchman|latch|Artie/);
  assert.equal(s.retaliation!.gate, route);
  assert.deepEqual({x:s.player.x, z:s.player.z}, s.retaliation!.maraWait);
  assert.equal(s.retaliation!.recognized, route === 'staffed');
  assert.equal(s.events.some(e => e.key === 'm11_gate'), route === 'staffed');
  walkTo(s, DOCK.cab);
  use(s, /wheel/);
  assert.equal(s.retaliation!.stage, 'taking');
  assert.equal(activeVehicle(s)?.modelId, YARD.truck.model);
  assert.equal(activeVehicle(s)?.name, 'Crown freight truck');
  assert.ok(!s.events.some(e => e.key === 'm11_radio'));
  for (let i = 0; !s.yard && i < 240; i++) tick(s, {throttle:1});
  assert.ok(s.yard, 'Mara drove off the loading lip');
  assert.ok(s.events.some(e => e.key === 'm11_radio'));
  tick(s);
}
function workLift(s: GameState) {
  const y = s.yard!;
  tick(s, {interact:true}); tick(s, {}, .55);
  assert.equal(y.lead, 'kian');
  assert.equal(activeVehicle(s)?.id, YARD.lift.id);
  tick(s, {horn:true});
  assert.equal(y.calledCrew, false, 'workers keep clear of the occupied bay');
  // Approach and reverse on the same straight run a player uses, with the brake between operations.
  const travel = (x: number, reverse: boolean) => {
    for (let i = 0; i < 1600; i++) {
      const remaining = reverse ? x - y.lift.x : y.lift.x - x;
      const target = Math.min(reverse ? 3.1 : 4.5, Math.max(0, remaining * 1.7));
      if (Math.abs(remaining) < .09 && y.lift.speed < .14) return;
      tick(s, {throttle: y.lift.speed < target ? (reverse ? -.7 : .7) : 0, brake:y.lift.speed > target ? .7 : 0});
    }
    assert.fail('Lift stopped at ' + y.lift.x.toFixed(2) + ', expected ' + x);
  };
  travel(YARD.pallet.x + YARD.forkReach, false);
  tick(s, {yardWork:true, throttle:1}, 1);
  assert.ok(y.pallet.attached);
  assert.equal(y.clearanceCalled, false);
  travel(YARD.cradle.x + YARD.forkReach, true);
  assert.equal(y.clearanceCalled, false, 'suspended freight is unsafe');
  tick(s, {yardWork:true, throttle:-1}, 1.2);
  assert.equal(y.pallet.attached, false);
  assert.ok(y.clear);
  assert.equal(s.events.filter(e => e.key === 'm11_clear').length, 1);
  tick(s, {horn:true});
  assert.ok(y.calledCrew);
  tick(s, {interact:true}); tick(s, {}, .6);
  assert.equal(y.lead, 'mara');
  assert.ok(Math.abs(y.truck.x - YARD.stop.x) < .5, 'Mara waited at the stop line');
}
function driveExit(s: GameState, route: 'wide'|'short') {
  const y = s.yard!, truck = y.truck;
  tick(s);
  const points: readonly Vec2[] = [...(route === 'wide' ? WIDE_LINE : SHORT_LINE), {x:161,z:31}];
  let next = 0;
  while (next < points.length - 1 && points[next].x > truck.x) next++;
  let stalled = 0;
  for (let i=0; i<2200 && s.yard && stalled<150; i++) {
    const target = points[next];
    const dx = target.x - truck.x, dz = target.z - truck.z;
    if (Math.hypot(dx,dz) < 3.2 && next < points.length - 1) { next++; continue; }
    const delta = Math.atan2(dx,-dz) - truck.heading;
    const error = Math.atan2(Math.sin(delta),Math.cos(delta));
    const speed = Math.abs(error) > .4 ? 4.1 : 6.7;
    tick(s,{throttle:truck.speed < speed ? .85 : 0, brake:truck.speed > speed + .12 ? .55 : 0,
      steer:Math.max(-1,Math.min(1,error * 2.2))});
    stalled = truck.speed < .12 ? stalled + 1 : 0;
  }
  const obstruction=s.events.filter(e=>e.key==='m11_obstruction').at(-1)?.text ?? '';
  const nearby=s.peds.filter(p=>Math.hypot(p.x-truck.x,p.z-truck.z)<7).map(p=>p.id);
  assert.equal(s.retaliation!.lane, route, 'exit at '+truck.x.toFixed(1)+','+truck.z.toFixed(1)+' on leg '+next+' '+obstruction+' '+nearby.join(','));
  assert.equal(s.yard, undefined);
  assert.equal(s.retaliation!.stage, 'shops');
}
function park(s: GameState, at: Vec2) {
  const car = activeVehicle(s)!;
  Object.assign(car, {x:at.x,z:at.z,vx:0,vz:0,speed:0});
  Object.assign(car.previous, {x:at.x,z:at.z});
  Object.assign(s.player, {x:at.x,z:at.z});
}
function sale(s: GameState, choice:'wages'|'lease') {
  const cash = s.player.cash;
  park(s, DOCK.shops); tick(s);
  assert.equal(s.retaliation!.stage, 'clinic');
  const curb=objectiveFor(s,WORLD).target!;
  assert.ok(findStreetRoute(s.player,curb,rateCollisionWorld(s,WORLD)).length>=2);
  assert.ok(Math.hypot(curb.x-DOCK.clinic.x,curb.z-DOCK.clinic.z)<12);
  park(s, curb); use(s, /night shift/);
  assert.equal(s.retaliation!.stage, 'exchange');
  park(s, DOCK.exchange); use(s, /Unload/);
  assert.equal(s.player.vehicleId,null);
  assert.ok(rateOnFootKian(s));
  const books = restoreSave(serializeSave(s),WORLD);
  walkTo(books, DOCK[choice]); use(books, choice === 'lease' ? /lease/ : /Split/);
  const done = restoreSave(serializeSave(books), WORLD);
  assert.equal(done.retaliation!.share,choice);
  assert.ok(rateOnFootKian(done));
  assert.equal(done.retaliation!.cargo,s.retaliation!.cargo);
  assert.equal(done.retaliation!.crewAboard,s.retaliation!.crewAboard);
  walkTo(done, DOCK[choice]); interact(done,WORLD);
  assert.equal(done.rewardLedger.filter(id => id === 'm11_pay').length,1);
  assert.equal(done.player.cash,cash);
}

test('Mara meets Inez and signs at the edge of the solid release table', () => {
  const s = createRetaliationChapter(WORLD);
  tick(s);
  walkTo(s, {x: DOCK.meeting.x - 2, z: DOCK.meeting.z});
  tick(s, {moveX: 1, sprint: true}, .65);
  assert.ok(s.player.x > 160.8 && s.player.x < 161.1, 'Inez holds her ground');
  walkTo(s, {x: DOCK.terms.x - 2.5, z: DOCK.terms.z});
  tick(s, {moveX: 1, sprint: true}, .65);
  assert.ok(s.player.x > 163.3 && s.player.x < 163.5, 'the player stops at the tabletop');
  tick(s, {moveZ: -1}, .5);
  assert.ok(s.player.z < 55.1, 'sideways movement releases contact');
  use(s, /without a release/);
  assert.ok(rateOnFootKian(s));
});

test('Kian stops at the shut gate and Mara can enter the parked truck from outside its body', () => {
  const s = gateShift();
  walkTo(s, {x: DOCK.staffed.x, z: DOCK.staffed.z - 2.3});
  tick(s, {moveZ: 1}, .9);
  assert.ok(s.player.z < DOCK.staffed.z - .65);
  use(s, /watchman/);
  walkTo(s, {x: DOCK.staffed.x, z: DOCK.staffed.z - 2.3});
  // A passing resident may need a moment to yield in the opened pedestrian gate.
  for (let frame = 0; frame < 120 && s.player.z <= DOCK.staffed.z + .65; frame++) tick(s, {moveZ: 1});
  assert.ok(s.player.z > DOCK.staffed.z + .65, 'raised gate opens between its posts');
  const truck = s.vehicles.find(v => v.id === YARD.truck.id)!;
  walkTo(s, {x: truck.x, z: truck.z + 4.5});
  s.player.damageCooldown = 3;
  tick(s, {moveZ: -1, sprint: true}, 1.1);
  assert.ok(s.player.z > truck.z && (pointVehicleContact(s.player, FOOT_RADIUS, truck)?.depth ?? 0) < .001);
  assert.equal(s.player.health, 100);
  use(s, /wheel/);
  assert.equal(activeVehicle(s), truck);
});

test('the sidewalk streetlight stops both a walker and the Crown truck', () => {
  const s = gateShift();
  const lamp = sidewalkFixtures(WORLD.roads).bases.find(b => b.x === 168.5 && Math.abs(b.z - 57) < 8)!;
  assert.ok(lamp);
  walkTo(s, {x: lamp.x - 3, z: lamp.z});
  tick(s, {moveX: 1, sprint: true}, .85);
  assert.ok(Math.abs(s.player.x - (lamp.x - lamp.width / 2 - FOOT_RADIUS)) < .03);
  walkTo(s, DOCK.staffed); use(s, /watchman/);
  walkTo(s, DOCK.cab); use(s, /wheel/);
  const truck = activeVehicle(s)!;
  // Approach from the roadway, outside the mission's loading-lip transition.
  s.retaliation!.stage = 'shops';
  Object.assign(truck, {x: lamp.x - 7, z: lamp.z, heading: Math.PI / 2});
  tick(s, {throttle: 1}, 1.6);
  assert.ok(truck.x > lamp.x - 6 && truck.x < lamp.x - 2.5);
  assert.ok((vehicleObstacleContact(truck, lamp)?.depth ?? 0) < .001);
});

test('the gate handoff saves both Kian on foot at Crown and the wagon he parked on his previous shift',()=>{
  let s=createRetaliationChapter(WORLD);
  const wagon=s.vehicles.find(v=>v.role==='parked' && !v.driver && !['starter','crown',s.sideJob.carId].includes(v.id))!;
  assert.ok(wagon);
  wagon.health=83;wagon.driver='kian';
  Object.assign(s.protagonists.poses.kian,{x:wagon.x,z:wagon.z,heading:wagon.heading,vehicleId:wagon.id});
  tick(s);
  walkTo(s,DOCK.terms);use(s,/without a release/);
  assert.equal(s.retaliation?.stage,'gate');
  for(let i=0;i<2;i++){
    const resumed=restoreSave(serializeSave(s),WORLD);
    assert.equal(resumed.player.vehicleId,null);
    assert.equal(resumed.protagonists.poses.kian.vehicleId,wagon.id);
    assert.equal(resumed.vehicles.find(v=>v.id===wagon.id)?.health,83);
    assert.equal(resumed.retaliation?.stage,'gate');
    captureCheckpoint(resumed,WORLD);
    s=resumed;
  }
});

test('Mara drives the wide loop from the staffed gate and settles the wage envelopes once',()=>{
  const s = gateShift('confront');
  assert.ok(!gateStops(s).includes('south'));
  walkTo(s, DOCK.south);
  assert.doesNotMatch(interactionPrompt(s,WORLD) ?? '', /service latch/);
  assert.ok(rateView(s)!.props.some(p => p.label.includes('WELDED')));
  takeTruck(s, 'staffed');
  driveExit(s,'wide');
  assert.equal(s.retaliation!.crewAboard,0);
  assert.equal(s.wanted.phase,'clear');
  sale(s,'wages');
});
test('traffic cannot drive through a stopped yard rig, and a parked car still blocks the lift', () => {
  const s = gateShift();
  takeTruck(s, 'staffed');
  const y = s.yard!, car = y.street.find(v => v.role === 'traffic')!;
  Object.assign(y.truck, {speed:0, vx:0, vz:0});
  Object.assign(car, {x:y.truck.x - 8, z:y.truck.z, heading:Math.PI / 2, speed:9, vx:9, vz:0, driver:null});
  const from = car.x;
  for (let i = 0; i < 70; i++) {
    tick(s);
    assert.ok((vehicleContact(car, y.truck)?.depth ?? 0) < .001);
  }
  assert.ok(car.x > from + 1 && car.x < y.truck.x && car.speed < .1);
  // A car already inside the apron remains in the world even though it is outside the traffic loop.
  const parked = s.vehicles.find(v => !y.street.includes(v) && v !== y.truck && v !== y.lift && v !== y.van)!;
  Object.assign(parked, {x:y.lift.x - 5, z:y.lift.z, heading:0, speed:0, vx:0, vz:0, driver:null});
  tick(s, {interact:true}); tick(s, {}, .6);
  const start = y.lift.x;
  tick(s, {throttle:1}, 2.0);
  assert.ok(y.lift.x < start - .5 && y.lift.x > parked.x);
  assert.ok((vehicleContact(y.lift, parked)?.depth ?? 0) < .001);
  assert.ok(y.lift.speed < .15);
});
test('Kian moves and lowers the load, the crew boards, and Mara drives the short turn',()=>{
  const s = gateShift();
  assert.ok(gateStops(s).includes('south'));
  takeTruck(s,'south');
  workLift(s);
  const crew=s.yard!.crew;
  // Mara can leave as soon as the pallet is clear. Wait for both workers to enter the van on this run.
  for(let i=0;i<15/FIXED_STEP && crew.some(({actor})=>!actor.vehicleId);i++)tick(s);
  assert.ok(crew.every(({actor})=>actor.vehicleId===YARD.van.id));
  driveExit(s,'short');
  assert.equal(s.retaliation!.crewAboard,2,JSON.stringify(crew.map(({actor,pathIndex})=>({id:actor.id,x:actor.x,z:actor.z,pathIndex}))));
  assert.equal(s.retaliation!.cargo,100);
  sale(s,'lease');
});
test('a disabled lift restarts the yard, and Crown follows an exposed truck to the clinic',()=>{
  let s = gateShift();
  takeTruck(s,'front');
  assert.ok(s.combat.ammo['heavy-pistol'].magazine > 0);
  s.yard!.lift.health=0;
  tick(s); assert.ok(s.recoveryTimer > 0);
  tick(s,{},2);
  assert.equal(s.yard?.lead,'mara');
  assert.ok(s.yard!.lift.health>0);
  s=restoreSave(serializeSave(s), WORLD);
  assert.equal(s.retaliation!.alarm,true);
  assert.equal(s.retaliation!.gate,'front');
  driveExit(s,'wide');
  assert.equal(s.wanted.phase,'alert');
  tick(s,{},.25);
  const patrol=s.vehicles.find(car=>car.role==='police' && car.driver==='police' && car.modelId===MARR_MODEL);
  assert.ok(patrol);
  // A patrol officer who gets hit on the delivery run must not invalidate the next checkpoint.
  deployFootOfficer(s,patrol,s.player,()=>{});
  const officer=s.peds.find(p=>p.pursuit?.carId===patrol.id)!;
  assert.ok(damageNpc(s,officer,1,'vehicle',1,0,.1,()=>{},WORLD,s.player.vehicleId!));
  assert.equal(s.street.history.people[officer.id],undefined);
  assert.ok(restoreSave(serializeSave(s),WORLD).retaliation);
  park(s,DOCK.shops);tick(s);
  park(s,DOCK.clinic);use(s,/Lose the tail/);
  assert.equal(s.retaliation!.stage,'clinic');
  assert.ok(rateView(s)!.props.some(p=>p.label==='Crown shift' && p.kind==='stretcher'));
  assert.equal(objectiveFor(s,WORLD).target,null);
  assert.equal(objectiveFor(s,WORLD).label,'CROWN PURSUIT');
  assert.ok(!s.events.some(e=>e.key==='m11_clinic'));
  // Crown last saw the truck at the quay. Let the active search expire across town.
  for(let i=0; i<2100 && !s.retaliation!.escaped; i++) tick(s);
  assert.equal(s.retaliation!.escaped,true);
  s=restoreSave(serializeSave(s),WORLD);
  assert.equal(s.wanted.phase,'clear');
  park(s,DOCK.clinic);use(s,/night shift/);
  assert.equal(s.retaliation!.stage,'exchange');
});
test('Mara can ask Kian for the short cut and keep the truck throughout',()=>{
  const s=gateShift();
  takeTruck(s,'staffed');
  const y=s.yard!;
  tick(s,{yardWork:true,brake:1});
  assert.equal(y.order,'approach');
  for(let i=0;i<2700 && y.order;i++)tick(s,{brake:1});
  assert.equal(y.order,null);
  assert.equal(y.lead,'mara');
  assert.equal(s.player.vehicleId,y.truck.id);
  assert.ok(y.clear && !y.pallet.attached && y.pallet.height === 0);
  assert.ok(Math.hypot(y.pallet.x-YARD.cradle.x,y.pallet.z-YARD.cradle.z)<.4);
  driveExit(s,'short');
});
test('a pre-M11 campaign checkpoint gains the offer without changing its M03 result',()=>{
  const s=createRetaliationChapter(WORLD);
  const previous = JSON.parse(serializeSave(s));
  delete previous.checkpoint.retaliation;
  const restored=restoreSave(JSON.stringify(previous),WORLD);
  assert.equal(Boolean(restored.retaliation),false);
  tick(restored);
  assert.equal(restored.retaliation?.stage,'terms');
  assert.equal(restored.campaign.m03Approach,'quiet');
});

test('the bumper starts the taking and both Continue and Recover repair an off-site dock save',()=>{
  const s=gateShift();
  walkTo(s,DOCK.staffed);use(s,/watchman/);
  walkTo(s,{x:YARD.truck.x-6,z:YARD.truck.z});use(s,/wheel/);
  assert.equal(s.retaliation!.stage,'taking');
  const before=JSON.parse(serializeSave(s));
  for(const stage of ['cab','taking','yard']){
    const old=structuredClone(before);
    old.checkpoint.retaliation.stage=stage;
    for(const pose of [old.checkpoint.freightTruck,old.checkpoint.vehicle,old.checkpoint.playerPose]){
      Object.assign(pose,{x:130,z:31});
    }
    const loaded=restoreSave(JSON.stringify(old),WORLD);
    resetCheckpoint(loaded,WORLD);
    assert.equal(loaded.retaliation!.gate,'staffed');
    assert.deepEqual(loaded.rewardLedger,s.rewardLedger);
    assert.equal(activeVehicle(loaded)?.x,stage==='yard'?YARD.threshold.x:YARD.truck.x);
    tick(loaded);tick(loaded,{throttle:1},.65);
    assert.ok(activeVehicle(loaded)!.x < (stage==='yard'?YARD.threshold.x:YARD.truck.x)-.4);
  }
  park(s,{x:130,z:31});tick(s);
  assert.equal(s.yard,undefined,'a street west of the yard cannot arm the threshold');
  const onFoot=structuredClone(before);
  onFoot.checkpoint.retaliation.stage='cab';
  Object.assign(onFoot.checkpoint.freightTruck,{x:130,z:31});
  Object.assign(onFoot.checkpoint.vehicle,{x:130,z:31});
  Object.assign(onFoot.checkpoint.playerPose,{x:124,z:31,vehicleId:null});
  const recovered=restoreSave(JSON.stringify(onFoot),WORLD);
  assert.equal(recovered.player.vehicleId,null);
  use(recovered,/wheel/);
  assert.equal(recovered.retaliation!.stage,'taking');
});

test('an unrelated city pursuit leaves the gate undecided and wounded watchmen survive reload',()=>{
  const s=gateShift();
  walkTo(s,{x:-320,z:-250});s.wanted.phase='search';s.wanted.lastKnown={x:s.player.x,z:s.player.z};
  tick(s);
  assert.equal(s.retaliation!.gate,null);
  s.wanted.phase='clear';
  walkTo(s,DOCK.front);use(s,/Artie/);tick(s);
  const guard=s.peds.find(p=>p.id==='m11-watch-gate')!;
  damageNpc(s,guard,13,'firearm',1,0,.1,()=>{},WORLD);
  s.retaliation!.hurt.push(guard.id);
  const other=s.peds.find(p=>p.id==='m11-watch-bay')!;
  damageNpc(s,other,100,'firearm',1,0,.1,()=>{},WORLD);
  captureCheckpoint(s,WORLD);
  const recovered=restoreSave(serializeSave(s),WORLD);
  tick(recovered);
  assert.equal(recovered.peds.find(p=>p.id===guard.id)?.health,guard.health);
  assert.equal(recovered.peds.find(p=>p.id===other.id)?.health,0);
});

test('Crown continues to fire at the truck during a loud yard escape',()=>{
  const s=gateShift();takeTruck(s,'front');
  const y=s.yard!, guard=s.peds.find(p=>p.id==='m11-watch-bay')!;
  Object.assign(guard,{x:y.truck.x-7,z:y.truck.z,mode:'waiting',attackCooldown:0});
  const after=s.eventSerial,health=y.truck.health;
  tick(s,{brake:1},2);
  assert.ok(s.events.some(e=>e.id>after && e.key==='m11_pursuer_shot'));
  assert.ok(y.truck.health<health);
});

test('Kian delivers to the spare bay under his own power when the truck blocks receiving',()=>{
  const s=gateShift();takeTruck(s,'staffed');
  const y=s.yard!;
  park(s,YARD.cradle);
  tick(s,{yardWork:true,brake:1});
  for(let i=0;i<3200 && y.order;i++)tick(s,{brake:1});
  assert.equal(y.order,null,'Kian must finish and release the spare-bay order');
  assert.ok(!y.pallet.attached && y.clear && Math.hypot(y.pallet.x-YARD.overflow.x,y.pallet.z-YARD.overflow.z)<1.5,
    JSON.stringify({p:y.pallet,lift:[y.lift.x,y.lift.z,y.lift.heading],last:s.events.slice(-3).map(e=>e.text??e.key)}));
});

test('yard fixtures and market cover survive the exit and settling has priority beside a parked car',()=>{
  const s=gateShift();takeTruck(s,'staffed');
  const y=s.yard!;
  y.outcome='wide';tick(s);
  const saved=restoreSave(serializeSave(s),WORLD);
  const world=rateCollisionWorld(saved,WORLD);
  assert.ok(world.obstacles.every(Object.isFrozen),'static dock scenery must stay eligible for the shared collision index');
  assert.equal(rateCollisionWorld(saved,world),world);
  assert.ok(world.obstacles.some(o=>o.id==='m11-parked-pallet' && o.x===YARD.pallet.x));
  assert.ok(world.obstacles.some(o=>o.id==='m11-lane-head'));
  const shutter=world.obstacles.find(o=>o.id.startsWith('m11-shops-shutter'))!;
  const from={x:shutter.x,z:shutter.z-1.1},to={x:shutter.x,z:shutter.z+1.1};
  assert.equal(actorLineOfSight(from,to,world),false);
  assert.equal(traceShot(saved,from,0,1,2.2,world).id,shutter.id);
  park(saved,DOCK.shops);tick(saved);park(saved,DOCK.clinic);use(saved,/night shift/);
  const other=saved.vehicles.find(c=>c.role==='parked' && c.id!==YARD.truck.id)!;
  Object.assign(other,{x:359,z:-328.4,heading:0,driver:null,speed:0});
  park(saved,DOCK.exchange);use(saved,/Unload/);
  assert.equal(pointVehicleContact(saved.player,FOOT_RADIUS,other),null);
  assert.equal(pointVehicleContact(saved.player,FOOT_RADIUS,saved.vehicles.find(c=>c.id===y.truck.id)!),null);
  tick(saved);use(saved,/Split|lease/);
  assert.equal(saved.retaliation!.stage,'done');
  assert.equal(saved.player.vehicleId,null);
});

test('a loaded forklift pulls away in reverse on a partial controller trigger',()=>{
  const s=gateShift();takeTruck(s,'staffed');
  const y=s.yard!;
  tick(s,{interact:true});tick(s,{},.55);
  const x=YARD.pallet.x+YARD.forkReach;
  Object.assign(y.lift,{x,z:YARD.pallet.z,vx:0,vz:0,speed:0});
  tick(s,{yardWork:true,throttle:1},1);
  assert.ok(y.pallet.attached);
  tick(s,{throttle:-.58},1);
  assert.ok(y.lift.x>x+.4);
});

test('Kian releases a blocked order when both receiving bays are occupied',()=>{
  const s=gateShift();takeTruck(s,'staffed');
  const y=s.yard!, parked=s.vehicles.find(car=>car.role==='parked' && car.id!==y.truck.id)!;
  park(s,YARD.cradle);
  Object.assign(parked,{...YARD.overflow,driver:null,vx:0,vz:0,speed:0});
  tick(s,{yardWork:true,brake:1});
  for(let i=0;i<2800 && y.order;i++)tick(s,{brake:1});
  assert.equal(y.order,null);
  assert.ok(s.events.some(e=>e.key==='m11_take_lift' && e.text?.includes('blocked')));
  tick(s,{interact:true});
  assert.equal(y.lead,'kian');
});
