import test from 'node:test';
import assert from 'node:assert/strict';
import { createCityExplorationState } from '../game/core/chapter';
import { createOpenFile, recordOpenFileReport, observeOpenFileEvidence, stepOpenFile, performOpenFileAction, openFileActionReason, openFileTransferSite, openFileMapMarkers, openFileView, interactOpenFile, interruptOpenFile, openFileVehicleInput, OPEN_FILE_INVESTIGATOR_ID } from '../game/core/open-file';
import { createPoliceIdentification, snapshotSuspect } from '../game/core/police-identification';
import { createActor } from '../game/core/actors';
import { clearFootSegment } from '../game/core/foot-navigation';
import { OPEN_FILE, OPEN_FILE_DEAL } from '../game/open-file';
import type { OpenFileHooks } from '../game/open-file-types';
import type { SuspectObservation } from '../game/police-identification';
import type { VehicleState, WorldDefinition } from '../game/core/types';
import { EMPTY_INPUT, FIXED_STEP, stepGame } from '../game/core/simulation';
import { WORLD } from '../game/world';
const openWorld=():WorldDefinition=>({...WORLD,obstacles:[],streetFixtures:false});
function fixture(world=openWorld()) {
  const s=createCityExplorationState(world), template=structuredClone(s.vehicles[0]);
  s.openFile=createOpenFile(s.seed); s.vehicles=[];s.peds=[];s.crowd=[];s.events=[];s.time=100;s.tick=6000;
  Object.assign(s.player,{x:-270,z:40,vehicleId:null,health:100});
  let captures=0;const reports:SuspectObservation[]=[];
  const vehicle=(id:string,x=-270,z=40):VehicleState=>({...structuredClone(template),id,x,z,heading:0,role:'parked',driver:null,health:100,speed:0,vx:0,vz:0,route:[],routeIndex:0});
  const hooks:OpenFileHooks={capture:()=>{captures++;},emit:(type,key,extra)=>s.events.push({id:++s.eventSerial,type,key,...extra}),
    reportCrime:(tier,at,suspect)=>{reports.push(structuredClone(suspect!));Object.assign(s.wanted,{phase:'alert',tier,lastKnown:{...at},timer:3});s.wanted.identity=createPoliceIdentification(suspect!,'witness');},
    spawn:(id,modelId,at,heading)=>{const car=vehicle(id,at.x,at.z);car.modelId=modelId;car.heading=heading;s.vehicles.push(car);return car;}};
  const report=(kind='robbery',tier=2,subject=snapshotSuspect(s))=>recordOpenFileReport(s,{kind,tier,at:{...subject.at},suspect:subject},'witness');
  const step=(seconds=.1,view?:{minX:number;maxX:number;minZ:number;maxZ:number})=>{s.time+=seconds;s.tick++;stepOpenFile(s,seconds,world,hooks,view);};
  const open=()=>{assert.equal(report(),true);step();assert.equal(s.openFile.active?.phase,'open');};
  return {s,world,vehicle,hooks,reports,report,step,open,captures:()=>captures};
}
test('only dispatched serious sandbox crimes create detached evidence; a delayed car report never names its current driver',()=>{
  const {s,vehicle,report}=fixture();
  assert.equal(report('collisions',3),false);assert.equal(report('robbery',1),false);
  s.city.freeRoam=false;s.mission.stage='delivery';assert.equal(report(),false);s.city.freeRoam=true;
  const car=vehicle('observed-car');s.vehicles.push(car);s.player.vehicleId=car.id;
  const seen=snapshotSuspect(s);s.time+=11;s.player.vehicleId=null;s.protagonists.active='kian';s.player.x+=150;
  assert.equal(report('robbery',2,seen),true);const file=s.openFile.active!;
  assert.deepEqual(file.people,[]);assert.deepEqual(file.origin,seen.at);assert.equal(file.receipts[0].observation.observedAt,100);
  assert.equal(file.vehicles[0].vehicleId,'observed-car');car.color=0xffffff;
  assert.notEqual(file.vehicles[0].color,0xffffff);assert.equal(report('robbery',2,seen),false);
});
test('escape opens the file; quiet time pauses in pursuits and jobs, while only fresh crimes restart its clock',()=>{
  const {s,report,step}=fixture();assert.equal(report(),true);
  s.wanted.phase='pursuit';step(10);assert.equal(s.openFile.active!.phase,'pending');assert.equal(s.openFile.active!.quietSeconds,0);
  s.wanted.phase='clear';step(20);assert.equal(s.openFile.active!.phase,'open');assert.equal(s.openFile.active!.quietSeconds,20);
  s.city.freeRoam=false;s.mission.stage='delivery';step(100);assert.equal(s.openFile.active!.quietSeconds,20);
  s.city.freeRoam=true;s.wanted.phase='search';step(10);assert.equal(s.openFile.active!.quietSeconds,20);
  s.wanted.identity=createPoliceIdentification(snapshotSuspect(s),'police');observeOpenFileEvidence(s);assert.equal(s.openFile.active!.quietSeconds,20);
  s.time+=15;assert.equal(report('gunfire',3),true);assert.equal(s.openFile.active!.quietSeconds,0);
  s.wanted.phase='clear';step(OPEN_FILE.quietSeconds);assert.equal(s.openFile.active,null);assert.equal(s.openFile.archive.at(-1)?.outcome,'cold');
  step(1);assert.equal(s.openFile.archive.length,1);
});
test('real sustained patrol sight warns, breaks at occlusion, and renews each case only once',()=>{
  const {s,world,vehicle,open,step,reports}=fixture();open();
  const patrol=vehicle('patrol',s.player.x,s.player.z+12);patrol.role='police';patrol.driver='police';s.vehicles.push(patrol);
  step(2);assert.equal(reports.length,0);assert.ok(s.openFile.runtime.recognitionSeconds>0);
  assert.equal(s.events.filter(e=>e.key==='open_file_warning').length,1);
  const blocked={...world,obstacles:[{id:'case-wall',x:s.player.x,z:s.player.z+6,width:8,depth:2,height:4}]};
  stepOpenFile(s,.1,blocked,{capture:()=>{},emit:()=>{},spawn:()=>undefined,reportCrime:()=>assert.fail('occluded sight cannot report')});
  assert.equal(s.openFile.runtime.recognitionSeconds,0);
  step(3.9);assert.equal(reports.length,0);step(.11);assert.equal(reports.length,1);assert.equal(s.openFile.active!.renewed,true);
  s.wanted.phase='clear';step(8);assert.equal(reports.length,1,'one follow-up, even after another escape');
});
test('a person-only file cannot identify a hidden driver in a new vehicle, including while a lead is marked',()=>{
  const {s,vehicle,open,step,reports,hooks,world}=fixture();open();
  const fresh=vehicle('new-car'),patrol=vehicle('patrol',s.player.x,s.player.z+12);patrol.role='police';patrol.driver='police';
  s.vehicles.push(fresh,patrol);s.player.vehicleId=fresh.id;
  step(8);assert.equal(reports.length,0);assert.equal(s.openFile.runtime.recognitionSeconds,0);
  s.player.vehicleId=null;fresh.x+=100;assert.equal(performOpenFileAction(s,world,hooks,'trace'),true);
  step(2,{minX:-1000,maxX:1000,minZ:-1000,maxZ:1000});assert.ok(s.openFile.runtime.recognitionSeconds>0,'marking a remote lead does not grant immunity');
  const before=JSON.stringify(s.openFile);openFileView(s);openFileMapMarkers(s);assert.equal(JSON.stringify(s.openFile),before,'presentation queries never advance recognition');
});
test('all six city districts have deterministic reachable transfer and contact footing in the production world',()=>{
  for(const origin of [{x:-270,z:40},{x:-270,z:-240},{x:270,z:-240},{x:-270,z:-480},{x:-270,z:-640},{x:270,z:-640}]) {
    const site=openFileTransferSite(origin,WORLD);assert.ok(site,JSON.stringify(origin));
    assert.ok(clearFootSegment(site.packet,site.packet,WORLD,.65));assert.ok(clearFootSegment(site.stop,site.packet,WORLD,.35));
    const copy=openFileTransferSite(origin,WORLD)!;copy.packet.x+=100;
    assert.notEqual(openFileTransferSite(origin,WORLD)!.packet.x,copy.packet.x,'site cache has no mutable callers');
  }
  assert.ok(clearFootSegment(OPEN_FILE_DEAL.at,OPEN_FILE_DEAL.at,WORLD,.65),'the liaison stands on actual clear public ground');
});
test('the transfer waits outside the camera, preserves acquired cars and retries after damage',()=>{
  const {s,world,open,step,hooks}=fixture();open();
  assert.equal(performOpenFileAction(s,world,hooks,'trace'),true);const op=s.openFile.operation!;
  Object.assign(s.player,{x:op.start.x-100,z:op.start.z});
  step(.1,{minX:op.start.x-30,maxX:op.start.x+30,minZ:op.start.z-30,maxZ:op.start.z+30});
  assert.equal(s.openFile.runtime.carId,null,'visible camera forbids spawning');
  step(2.1);const first=s.vehicles.find(car=>car.id===s.openFile.runtime.carId)!;assert.ok(first);
  assert.equal(first.driver,null,'unacquired courier is parked');assert.equal(openFileVehicleInput(s,first,.1,world)?.brake,1);
  s.player.vehicleId=first.id;first.driver='player';s.protagonists.poses.mara.vehicleId=first.id;
  step();assert.equal(s.openFile.operation!.phase,'marked');assert.equal(s.openFile.runtime.carId,null);
  Object.assign(first,{x:op.start.x-110,z:op.start.z});s.player.vehicleId=null;first.driver=null;
  step(OPEN_FILE.retrySeconds+.1);step();const second=s.vehicles.find(car=>car.id===s.openFile.runtime.carId)!;
  assert.ok(second);assert.notEqual(first.id,second.id);assert.ok(s.vehicles.includes(first),'a protagonist-retained car survives retry');
  second.health=0;step();assert.equal(s.openFile.operation!.phase,'marked');assert.ok(s.openFile.operation!.retrySeconds>0);
});
test('informing requires a real reachable living contact and commits intel and its consequence once',()=>{
  const {s,world,open,hooks,step}=fixture();open();const gang=Object.keys(s.rivals.crews)[0],crew=s.rivals.crews[gang];
  crew.captain.discovered=true;crew.intel=2;assert.match(openFileActionReason(s,world,'inform',gang)!,/foot/);
  performOpenFileAction(s,world,hooks,'route-deal');Object.assign(s.player,{x:OPEN_FILE_DEAL.at.x+70,z:OPEN_FILE_DEAL.at.z});step();
  const actor=s.peds.find(p=>p.id===OPEN_FILE_INVESTIGATOR_ID+s.openFile.active!.id);assert.ok(actor);
  Object.assign(s.player,{x:actor.x,z:actor.z+2});assert.equal(openFileActionReason(s,world,'inform',gang),null);
  const cash=s.player.cash,power=crew.power,grudge=crew.captain.grudge;
  assert.equal(performOpenFileAction(s,world,hooks,'inform',gang),true);assert.equal(s.openFile.active,null);
  assert.equal(crew.intel,0);assert.equal(crew.power,power-OPEN_FILE.informPower);assert.equal(crew.captain.grudge,grudge+OPEN_FILE.informGrudge);
  assert.equal(s.player.cash,cash);assert.equal(s.openFile.archive.at(-1)?.gangId,gang);
  assert.equal(performOpenFileAction(s,world,hooks,'inform',gang),false);assert.equal(s.openFile.archive.length,1);
});
test('an unseen arrival does not reveal the handoff until the courier is reacquired',()=>{
  const {s,world,open,hooks,step,vehicle}=fixture();open();
  assert.equal(performOpenFileAction(s,world,hooks,'trace'),true);
  const op=s.openFile.operation!,car=vehicle('arrived-courier',op.stop.x,op.stop.z);
  car.modelId=OPEN_FILE.modelId;car.heading=op.heading;s.vehicles.push(car);
  op.phase='tailing';s.openFile.runtime.carId=car.id;s.openFile.runtime.lastSeen={...op.start};
  Object.assign(s.player,{x:car.x-Math.sin(op.heading)*140,z:car.z+Math.cos(op.heading)*140});
  step(.1);
  assert.equal(s.openFile.operation!.phase,'tailing','an unseen stopped car does not grant knowledge');
  assert.deepEqual(openFileMapMarkers(s)[0].at,op.start,'only the last acquired location is marked');
  Object.assign(s.player,{x:car.x-Math.sin(op.heading)*10,z:car.z+Math.cos(op.heading)*10});
  step(.1);
  assert.equal(s.openFile.operation!.phase,'handoff','actual sight discovers the reached handoff');
  assert.deepEqual(openFileMapMarkers(s)[0].at,op.packet);
});
test('injury and story interruption preserve the case, but custody resolves it once',()=>{
  const {s,world,open,hooks}=fixture();open();performOpenFileAction(s,world,hooks,'trace');
  s.openFile.operation!.phase='carried';const id=s.openFile.active!.id;
  interruptOpenFile(s,hooks,'recovery');assert.equal(s.openFile.active!.id,id);assert.equal(s.openFile.operation!.phase,'marked');
  interruptOpenFile(s,hooks,'custody');assert.equal(s.openFile.active,null);assert.equal(s.openFile.archive.at(-1)?.outcome,'custody');
  interruptOpenFile(s,hooks,'custody');assert.equal(s.openFile.archive.length,1);
});
test('a real courier drives production streets to a reachable handoff; the packet can be secured without violence',()=>{
  const {s,world,open,hooks}=fixture(WORLD);open();
  s.crime.cooldown=1e6;s.night.cooldown=1e6;s.armored.cooldownUntil=1e6;
  if(s.worldIncidents)s.worldIncidents.cooldown=1e6;
  assert.equal(performOpenFileAction(s,world,hooks,'trace'),true);const op=s.openFile.operation!;
  const behind=(at:{x:number;z:number},metres:number)=>({x:at.x-Math.sin(op.heading)*metres,z:at.z+Math.cos(op.heading)*metres});
  const lookout=[{x:op.start.x+160,z:op.start.z},{x:op.start.x-160,z:op.start.z},{x:op.start.x,z:op.start.z+160},{x:op.start.x,z:op.start.z-160}].find(at=>at.x>world.bounds.minX+2&&at.x<world.bounds.maxX-2&&at.z>world.bounds.minZ+2&&at.z<world.bounds.maxZ-2&&clearFootSegment(at,at,world,.6));
  assert.ok(lookout);Object.assign(s.player,lookout);
  for(let i=0;i<5;i++)stepGame(s,EMPTY_INPUT,FIXED_STEP,world);
  const car=s.vehicles.find(v=>v.id===s.openFile.runtime.carId);assert.ok(car,'physical courier stages');
  const start={x:car.x,z:car.z};
  for(let i=0;i<60;i++)stepGame(s,EMPTY_INPUT,FIXED_STEP,world);
  assert.ok(Math.hypot(car.x-start.x,car.z-start.z)<.1,`unacquired courier moved ${Math.hypot(car.x-start.x,car.z-start.z)}; phase=${s.openFile.operation?.phase}, driver=${car.driver}, player=${s.player.x},${s.player.z}, start=${start.x},${start.z}`);
  Object.assign(s.player,behind(car,55));let driven=0;
  for(let i=0;i<9000 && s.openFile.operation?.phase!=='handoff';i++) {
    const old={x:car.x,z:car.z};Object.assign(s.player,behind(car,35));
    stepGame(s,EMPTY_INPUT,FIXED_STEP,world);driven+=Math.hypot(car.x-old.x,car.z-old.z);
    if(s.openFile.operation?.phase==='marked' && !s.openFile.runtime.carId)break;
  }
  assert.equal(s.openFile.operation?.phase,'handoff',`car ${car.x.toFixed(1)},${car.z.toFixed(1)} after ${driven.toFixed(1)}m; target ${op.stop.x},${op.stop.z}`);
  assert.ok(driven>100,'the car physically covered its route');
  const courier=s.peds.find(p=>p.id.startsWith('open-file-courier-'));assert.ok(courier,'courier exits onto real pavement');
  const courierHealth=courier.health;Object.assign(s.player,{x:op.packet.x,z:op.packet.z});
  assert.equal(interactOpenFile(s,world,hooks),true);assert.equal(s.openFile.operation!.phase,'carried');
  assert.equal(courier.health,courierHealth,'no violence required');
  Object.assign(s.player,behind(op.packet,70));s.wanted.phase='clear';stepOpenFile(s,.1,world,hooks);
  assert.equal(s.openFile.active,null);assert.equal(s.openFile.archive.at(-1)?.outcome,'intercepted');
});
