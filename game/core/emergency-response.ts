import { CITY_BOUNDS, districtAt } from '../city-content';
import { routeDistance, worldCollisionIndex } from '../navigation';
import { vehicleDefinition, vehicleSpec } from '../vehicle-catalog';
import { EMERGENCY_RESPONSE as RULES, createEmergencyResponse, type EmergencyCrewMember, type EmergencyIncident,
  type EmergencyOutcome, type EmergencyResponseState, type EmergencyService } from '../emergency-response';
import { createActor } from './actors';
import { cityCanStart } from './city-life';
import { clearFootSegment, findFootRoute } from './foot-navigation';
import { PedestrianFlow, steerStep, turnBody } from './pedestrian-flow';
import { buildTrafficPath, onTrafficRoad, sampleTrafficPath, trafficRoadRoute, type TrafficPath } from './traffic-routing';
import { senseTraffic, trafficPathClear } from './traffic-perception';
import { extinguishVehicleFire } from './vehicle-damage';
import { crossesVehicle, pointVehicleContact, vehicleBounds, vehicleContact, vehicleExitPositions, vehicleObstacleContact } from './vehicle-footprint';
import type { CrowdPedestrian } from './crowd';
import type { GameEvent, GameInput, GameState, Vec2, VehicleState, ViewBounds, WorldDefinition } from './types';

export { createEmergencyResponse };
export interface EmergencyVehicleRequest { id: string; modelId: string; position: Vec2; heading: number; service: EmergencyService }
export interface EmergencyHooks {
  spawn(request: EmergencyVehicleRequest): VehicleState | undefined;
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
}
interface RoadPoint { position: Vec2; heading: number }
interface Motion { source: Vec2[]; path: TrafficPath; cursor?: number; stalled: number; lastProgress: Vec2; repathAt: number; offset: number }
const motion = new WeakMap<VehicleState, Motion>(), eventCursors = new WeakMap<GameState, number>();
const dispatchCursors = new WeakMap<EmergencyIncident, number>();
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const copy = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const angle = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const heading = (a: Vec2, b: Vec2) => Math.atan2(b.x - a.x, a.z - b.z);
const hold = (): GameInput => ({ throttle: 0, steer: 0, brake: 1, handbrake: true, moveX: 0, moveZ: 0, sprint: false, interact: false });
const stateFor = (s: GameState): EmergencyResponseState => s.emergency ??= createEmergencyResponse();
const person = (s: GameState, m: EmergencyCrewMember) => s.peds.find(p => p.id === m.actorId);
const vehicle = (s: GameState, i: EmergencyIncident) => s.vehicles.find(c => c.id === i.vehicleId);
const targetKey = (i: Pick<EmergencyIncident, 'service'|'targetId'|'targetGeneration'>) => `${i.service}:${i.targetId}:${i.targetGeneration ?? 0}`;
function inCity(p: Vec2, w: WorldDefinition): boolean {
  return p.x >= Math.max(w.bounds.minX + 6, CITY_BOUNDS.minX) && p.x <= Math.min(w.bounds.maxX - 6, CITY_BOUNDS.maxX)
    && p.z >= Math.max(w.bounds.minZ + 6, CITY_BOUNDS.minZ) && p.z <= Math.min(w.bounds.maxZ - 6, CITY_BOUNDS.maxZ);
}
function outdoor(s: GameState): boolean {
  return !s.safehouse.inside && !s.venue && !s.yard && !s.rail?.ride && !s.county.ride && !s.lottery.vacation.trip && !s.recoveryTimer && s.player.health > 0;
}
function eligibleScene(s: GameState): boolean { return outdoor(s) && !s.regional?.storm && !s.city.active && !s.businesses.active && cityCanStart(s, false, true, true); }
function visible(p: Vec2, s: GameState, view?: ViewBounds, padding = 14): boolean {
  return gap(p, s.player) < 72 || !!view && p.x >= view.minX-padding && p.x <= view.maxX+padding && p.z >= view.minZ-padding && p.z <= view.maxZ+padding;
}
function protectedVehicle(car: VehicleState): boolean {
  return !!car.flight || !!car.marine || ['mission','emergency','police','marine-police'].includes(car.role) || /^(street-race|industrial|business)-/.test(car.id);
}
function ambientPatient(p: CrowdPedestrian): boolean {
  return /^resident-\d+$/.test(p.id) && !p.post && !p.encounter?.covered && !p.encounter?.fighting && p.health <= RULES.casualtyHealth && p.bodyTimer < 42;
}
function patient(s: GameState, i: EmergencyIncident) { return s.crowd.find(p => p.id === i.targetId && p.generation === i.targetGeneration); }
function target(s: GameState, i: EmergencyIncident): CrowdPedestrian | VehicleState | undefined { return i.service === 'medical' ? patient(s,i) : s.vehicles.find(c=>c.id===i.targetId); }

function roadPoints(at: Vec2, w: WorldDefinition, offsets: readonly number[]): RoadPoint[] {
  const points: RoadPoint[] = [], lane = Math.min(3,w.roads.width*.23);
  for (const x of w.roads.vertical) if (Math.abs(x-at.x)<90) for (const d of offsets) for (const side of [-1,1]) {
    const position={x:x+side*lane,z:at.z+d}; if(inCity(position,w))points.push({position,heading:side>0?0:Math.PI});
  }
  for (const z of w.roads.horizontal) if (Math.abs(z-at.z)<90) for (const d of offsets) for (const side of [-1,1]) {
    const position={x:at.x+d,z:z+side*lane}; if(inCity(position,w))points.push({position,heading:side>0?Math.PI/2:-Math.PI/2});
  }
  return points.sort((a,b)=>gap(a.position,at)-gap(b.position,at));
}
function clearPlacement(s: GameState,w: WorldDefinition,at: RoadPoint,modelId: string): boolean {
  const model=vehicleDefinition(modelId);if(!model)return false;
  const pose={...at.position,heading:at.heading,kind:model.kind,modelId},bounds=vehicleBounds(pose,.35);
  if(bounds.minX<w.bounds.minX||bounds.maxX>w.bounds.maxX||bounds.minZ<w.bounds.minZ||bounds.maxZ>w.bounds.maxZ)return false;
  if(worldCollisionIndex(w).query(bounds.minX,bounds.minZ,bounds.maxX,bounds.maxZ).some(box=>vehicleObstacleContact(pose,box,.3)))return false;
  return !s.vehicles.some(c=>vehicleContact(pose,c,.6)) && (s.player.vehicleId!==null||!pointVehicleContact(s.player,1,pose))
    && s.crowd.every(p=>!pointVehicleContact(p,.8,pose)) && s.peds.every(p=>p.mode==='riding'||p.mode==='safe'||!pointVehicleContact(p,.8,pose));
}
function footClear(s: GameState,from: Vec2,to: Vec2,w: WorldDefinition,ignore?:VehicleState):boolean {
  const reach=gap(from,to)+12;
  return clearFootSegment(from,to,w,.47)&&!s.vehicles.some(c=>c!==ignore&&(!c.flight||c.flight.altitude<2)
    &&Math.abs(c.x-from.x)<reach&&Math.abs(c.z-from.z)<reach&&crossesVehicle(from,to,c,.48));
}
function roadStages(s:GameState,i:EmergencyIncident,w:WorldDefinition,modelId:string):RoadPoint[] {
  const result:RoadPoint[]=[];
  for(const at of roadPoints(i.position,w,[-12,12,-21,21,-32,32]).slice(0,40)){
    const d=gap(at.position,i.position);
    if(d<(i.service==='fire'?11:8)||d>45||!clearPlacement(s,w,at,modelId)||!clearFootSegment(i.position,i.position,w,.5))continue;
    const path=findFootRoute(at.position,i.position,w,.48);if(path.length>1&&routeDistance(path)<=62)result.push(at);
    if(result.length>=6)break;
  }
  return result;
}
function crewDoor(s:GameState,car:VehicleState,m:EmergencyCrewMember,w:WorldDefinition):Vec2|undefined {
  const points=vehicleExitPositions(car,vehicleSpec(car).width/2+1,vehicleSpec(car).length/2+1),preferred=m.seat%2;
  return [points[preferred],points[1-preferred],...points.slice(2)].find(at=>footClear(s,at,at,w)
    &&(s.player.vehicleId!==null||gap(at,s.player)>1.05)
    &&!s.peds.some(p=>p.id!==m.actorId&&p.mode!=='riding'&&p.health>0&&gap(p,at)<1.1));
}
function retained(s:GameState,car:VehicleState):boolean {
  return s.player.vehicleId===car.id||['player','mara','kian'].includes(car.driver??'')||s.checkpoint.vehicle.id===car.id
    ||s.safehouse.garage?.id===car.id||s.crownAccess?.stored?.id===car.id||s.workshop.cars.some(c=>c.id===car.id)
    ||Object.values(s.protagonists.poses).some(p=>p.vehicleId===car.id);
}
function announce(s:GameState,i:EmergencyIncident,h:EmergencyHooks,key:string,text:string){
  i.noticeUntil=s.time+7;h.emit('companion',key,{ref:i.id,x:i.position.x,z:i.position.z,speaker:i.service==='fire'?'Vesper Fire Dispatch':'Vesper Medical Dispatch',text});
}
function remember(s:GameState,i:EmergencyIncident){
  const state=stateFor(s);state.serviced[targetKey(i)]=s.time+RULES.serviceCooldown;const entries=Object.entries(state.serviced);
  if(entries.length>RULES.maximumRemembered)for(const [id]of entries.sort((a,b)=>a[1]-b[1]).slice(0,entries.length-RULES.maximumRemembered))delete state.serviced[id];
}
function conclude(s:GameState,i:EmergencyIncident,outcome:EmergencyOutcome,h:EmergencyHooks){
  if(['returning','departing','withdrawn'].includes(i.phase))return;
  i.noticeUntil=s.time+7;
  i.outcome=outcome;i.phase=i.vehicleId?'returning':'withdrawn';i.phaseAt=s.time;i.settled=true;i.progress=0;remember(s,i);
  for(const m of i.crew){m.sprayTarget=undefined;m.hosePath=undefined;if(!['aboard','downed'].includes(m.action))m.action='return';}
  i.status=outcome==='treated'?'Patient stabilized · crew returning':outcome==='assessed'?'Assessment complete · crew returning'
    :outcome==='extinguished'?'Fire extinguished · no repairs made':outcome==='unsafe'?'Crew withdrawing · scene unsafe'
    :outcome==='blocked'?'Access blocked · crew withdrawing':outcome==='lost'?'Response interrupted':'Scene clear · crew returning';
  if(outcome==='treated')announce(s,i,h,'emergency_treated','Patient stabilized. The crew is packing up.');
  else if(outcome==='assessed')announce(s,i,h,'emergency_assessed','Assessment complete. No survivor at this call.');
  else if(outcome==='extinguished')announce(s,i,h,'emergency_extinguished','Vehicle fire out. The damaged vehicle remains at the scene.');
  else if(outcome==='unsafe')announce(s,i,h,'emergency_withdrawal','Crew pulling back. Keep the scene clear of weapons and moving vehicles.');
}

function discover(s:GameState,w:WorldDefinition,h:EmergencyHooks){
  const state=stateFor(s);for(const [key,expiry]of Object.entries(state.serviced))if(expiry<=s.time)delete state.serviced[key];
  if(!eligibleScene(s)||state.incidents.length>=RULES.maximumIncidents)return;
  const candidates:{service:EmergencyService;body:VehicleState|CrowdPedestrian;generation?:number;priority:number}[]=[];
  if(!state.incidents.some(i=>i.service==='fire'))for(const car of s.vehicles){
    if(!car.damage?.burning||protectedVehicle(car)||!inCity(car,w)||gap(car,s.player)>RULES.detectionRadius||car.speed>3)continue;
    candidates.push({service:'fire',body:car,priority:car.damage.exploded?1:0});
  }
  if(!state.incidents.some(i=>i.service==='medical'))for(const ped of s.crowd){
    if(!ambientPatient(ped)||!inCity(ped,w)||gap(ped,s.player)>RULES.detectionRadius)continue;
    if(s.street.scene?.victim===ped||s.street.scene?.offender===ped||s.street.aid?.helper===ped)continue;
    candidates.push({service:'medical',body:ped,generation:ped.generation,priority:ped.health>0?2:3});
  }
  candidates.sort((a,b)=>a.priority-b.priority||gap(a.body,s.player)-gap(b.body,s.player));
  for(const candidate of candidates){
    if(state.incidents.length>=RULES.maximumIncidents)break;
    if(state.incidents.some(i=>i.service===candidate.service))continue;
    const key=targetKey({service:candidate.service,targetId:candidate.body.id,targetGeneration:candidate.generation});
    if((state.serviced[key]??0)>s.time)continue;
    const used=new Set([s.safehouse.garage?.id,s.crownAccess?.stored?.id,s.checkpoint.vehicle.id,
      ...s.vehicles.map(c=>c.id),...s.workshop.cars.map(c=>c.id),...Object.values(s.protagonists.poses).map(p=>p.vehicleId)]);
    let serial=++state.serial;while(used.has(`emergency-${serial}-unit`))serial=++state.serial;
    const at=copy(candidate.body),i:EmergencyIncident={id:`emergency-${serial}`,service:candidate.service,phase:'reported',
      targetId:candidate.body.id,targetGeneration:candidate.generation,position:at,staging:at,heading:0,
      createdAt:s.time,dispatchAt:s.time+RULES.dispatchDelay,phaseAt:s.time,expiresAt:s.time+RULES.incidentLifetime,nextPlanAt:0,
      crew:[],progress:0,treatmentSeconds:candidate.service==='fire'?RULES.suppressionSeconds:candidate.body.health>0?RULES.medicalSeconds:RULES.assessmentSeconds,
      dangerousUntil:0,lastTargetHealth:candidate.body.health,lastTargetPosition:at,status:candidate.service==='fire'?'Vehicle fire reported':'Casualty reported',noticeUntil:s.time+7,settled:false};
    state.incidents.push(i);announce(s,i,h,'emergency_reported',`${candidate.service==='fire'?'Fire crew':'Medical crew'} requested in ${districtAt(at.x,at.z)?.name??'Vesper Bay'}. Keep the approach clear.`);
  }
}
function dispatch(s:GameState,i:EmergencyIncident,w:WorldDefinition,h:EmergencyHooks,view?:ViewBounds){
  const state=stateFor(s);if(s.time<i.dispatchAt||s.time<i.nextPlanAt||s.time<state.nextDispatchAt)return;
  i.nextPlanAt=s.time+2.5;const modelId=i.service==='fire'?'fire-rescue-engine':'vesper-ambulance';
  const stages=roadStages(s,i,w,modelId);if(!stages.length)return;
  const model=vehicleDefinition(modelId)!;
  const starts=roadPoints(i.position,w,[-65,65,-95,95,-130,130,-180,180,-230,230]);
  const cursor=dispatchCursors.get(i)??0;let planned=0;
  for(let index=0;index<starts.length;index++){
    const start=starts[(cursor+index)%starts.length];
    if(visible(start.position,s,view,20)||gap(start.position,i.position)<48||gap(start.position,i.position)>260||!clearPlacement(s,w,start,modelId))continue;
    // The entire lane route is proved before any vehicle or crew enters the world.
    const shell={...start.position,heading:start.heading,kind:model.kind,modelId,speed:0} as VehicleState;
    const casualty=target(s,i);
    let stage:RoadPoint|undefined,route:Vec2[]=[];
    for(const candidate of stages){
      if(planned++>=RULES.routePlansPerDispatch){dispatchCursors.set(i,(cursor+index+1)%Math.max(1,starts.length));return;}
      const path=trafficRoadRoute(shell,candidate.position,w);if(path.length<2||routeDistance(path)>650)continue;
      // A junction can attach to the other valid lane. Stage at the route's
      // actual end, with the arrival heading whose full body was validated.
      const end=path.at(-1)!,arrival={position:copy(end),heading:heading(path[path.length-2],end)};
      const reach=gap(arrival.position,i.position);
      if(reach<(i.service==='fire'?11:8)||reach>45||!clearPlacement(s,w,arrival,modelId))continue;
      const obstructed=path.slice(1).some((end,index)=>{
        const begin=path[index];
        if(casualty&&i.service==='fire')return crossesVehicle(begin,end,casualty as VehicleState,model.spec.width/2+.4);
        const dx=end.x-begin.x,dz=end.z-begin.z,length=dx*dx+dz*dz;
        const t=length?clamp(((i.position.x-begin.x)*dx+(i.position.z-begin.z)*dz)/length,0,1):0;
        return gap({x:begin.x+dx*t,z:begin.z+dz*t},i.position)<model.spec.width/2+1.2;
      });
      if(!obstructed){stage=arrival;route=path;break;}
    }
    if(!stage)continue;
    const car=h.spawn({id:`${i.id}-unit`,modelId,position:start.position,heading:start.heading,service:i.service});if(!car)continue;
    car.role='emergency';car.driver='emergency';car.siren=true;car.beacons=true;car.workLights=true;
    car.route=route;car.routeIndex=0;car.stuckTimer=0;car.reverseTimer=0;
    i.vehicleId=car.id;i.staging=copy(stage.position);i.heading=stage.heading;i.phase='responding';i.phaseAt=s.time;i.status='Crew en route · give way';
    for(let seat=0;seat<RULES.crewPerUnit;seat++){
      const actor=createActor(`emergency-crew-${i.id.slice(10)}-${seat}`,'incident-local',car,car.heading);
      actor.health=80;actor.mode='riding';actor.vehicleId=car.id;s.peds.push(actor);
      i.crew.push({actorId:actor.id,service:i.service,seat,action:'aboard',blockedFor:0});
    }
    state.nextDispatchAt=s.time+4;announce(s,i,h,'emergency_dispatched',`${i.service==='fire'?'Fire Rescue':'Vesper Medical'} is on the way. Leave a lane open.`);return;
  }
}
function dangerAt(s:GameState,i:EmergencyIncident):boolean{
  if(s.time<i.dangerousUntil)return true;
  if(gap(s.player,i.position)<RULES.sceneDangerRadius&&(s.combat.muzzleTimer>0||s.arsenal.cooldown>.1&&s.arsenal.aiming))return true;
  if(s.peds.some(p=>!p.id.startsWith('emergency-crew-')&&p.health>0&&['windup','chase'].includes(p.mode)
    &&['guard','incident-hostile','officer'].includes(p.role)&&gap(p,i.position)<22))return true;
  return i.service==='medical'&&s.vehicles.some(c=>c.damage?.burning&&gap(c,i.position)<10);
}
function consumeDanger(s:GameState){
  const state=stateFor(s),cursor=eventCursors.get(s)??0;
  for(const e of s.events){
    if(e.id<=cursor)continue;
    const at=e.shot?{x:e.shot.fromX,z:e.shot.fromZ}:e.x!==undefined&&e.z!==undefined?{x:e.x,z:e.z}:undefined;
    if(!at||!(e.shot||e.impact&&['firearm','explosion','melee'].includes(e.impact.source)))continue;
    for(const i of state.incidents)if(gap(at,i.position)<RULES.sceneDangerRadius)i.dangerousUntil=s.time+7;
  }
  eventCursors.set(s,s.eventSerial);
}

/** Obstacle routes plus bounded car-corner detours keep feet out of the apparatus. */
function planFoot(s:GameState,from:Vec2,to:Vec2,w:WorldDefinition):Vec2[]{
  if(footClear(s,from,to,w))return [copy(to)];
  const base=findFootRoute(from,to,w,.47).slice(1);if(!base.length)return [];
  const first=base[0],blocker=s.vehicles.find(c=>gap(c,from)<gap(from,first)+12&&crossesVehicle(from,first,c,.5));
  if(!blocker)return base;
  const spec=vehicleSpec(blocker),rx=Math.cos(blocker.heading),rz=Math.sin(blocker.heading),fx=Math.sin(blocker.heading),fz=-Math.cos(blocker.heading);
  const corners=[-1,1].flatMap(side=>[-1,1].map(end=>({x:blocker.x+rx*side*(spec.width/2+1.1)+fx*end*(spec.length/2+1.1),
    z:blocker.z+rz*side*(spec.width/2+1.1)+fz*end*(spec.length/2+1.1)})));
  let best:Vec2[]=[],cost=Infinity;
  for(const a of corners){
    if(!footClear(s,from,a,w))continue;
    if(footClear(s,a,first,w)){const d=gap(from,a)+gap(a,first);if(d<cost){best=[a,...base];cost=d;}}
    for(const b of corners)if(a!==b&&footClear(s,a,b,w)&&footClear(s,b,first,w)){
      const d=gap(from,a)+gap(a,b)+gap(b,first);if(d<cost){best=[a,b,...base];cost=d;}
    }
  }
  return best;
}
function walkCrew(s:GameState,m:EmergencyCrewMember,to:Vec2,dt:number,w:WorldDefinition,stop=.25):boolean{
  const actor=person(s,m);if(!actor||actor.health<=0||actor.stunTimer>0||actor.reaction)return false;
  actor.vehicleId=null;actor.mode='waiting';actor.moving=false;
  if(gap(actor,to)<=stop){m.blockedFor=0;return true;}
  if(actor.repathTimer<=0||!actor.path.length||gap(actor.path.at(-1)!,to)>1.5){actor.path=planFoot(s,actor,to,w);actor.pathIndex=0;actor.repathTimer=1.75;}
  while(actor.pathIndex<actor.path.length-1&&gap(actor,actor.path[actor.pathIndex])<.3)actor.pathIndex++;
  const aim=actor.path[actor.pathIndex];if(!aim){m.blockedFor+=dt;return false;}
  const d=gap(actor,aim),speed=2.8,stride=Math.min(speed*dt,d);if(d<.001)return gap(actor,to)<=stop;
  const step=steerStep(actor,(aim.x-actor.x)*stride/d,(aim.z-actor.z)*stride/d,speed,PedestrianFlow.current(s)?.around(actor)??[],
    (x,z)=>footClear(s,actor,{x,z},w),Math.min(.6,d/speed),1.02);
  if(!step||!footClear(s,actor,{x:actor.x+step.x,z:actor.z+step.z},w)){m.blockedFor+=dt;return false;}
  actor.x+=step.x;actor.z+=step.z;actor.moving=Math.hypot(step.x,step.z)>.0001;
  actor.heading=turnBody(actor.heading,Math.atan2(step.x,-step.z),dt,7);m.blockedFor=Math.max(0,m.blockedFor-dt*2);
  return gap(actor,to)<=stop;
}
function deployment(s:GameState,i:EmergencyIncident,car:VehicleState,w:WorldDefinition):boolean{
  let deployed=0;
  for(const m of i.crew){
    const actor=person(s,m);if(!actor||actor.health<=0)continue;
    if(m.action==='aboard'){
      const exit=crewDoor(s,car,m,w);if(!exit)continue;
      Object.assign(actor,exit,{previous:{...exit,heading:car.heading},heading:car.heading,vehicleId:null,mode:'waiting',moving:false});
      m.action='approach';actor.path=[];actor.repathTimer=0;
    }
    deployed++;
  }
  if(!deployed)return false;
  car.driver=null;car.vx=0;car.vz=0;car.speed=0;car.brakeLight=true;car.siren=false;car.beacons=true;car.workLights=true;
  const points=vehicleExitPositions(car,vehicleSpec(car).width/2+1.5,vehicleSpec(car).length/2+1.5);
  i.cones=points.slice(2,4).filter(at=>footClear(s,at,at,w));i.phase='working';i.phaseAt=s.time;
  i.status=i.service==='fire'?'Fire crew on scene':'Medical crew on scene';return true;
}
function workPoint(s:GameState,i:EmergencyIncident,m:EmergencyCrewMember,w:WorldDefinition):Vec2|undefined{
  const radius=i.service==='fire'?6.5+m.seat*1.2:1.15+m.seat*.18,baseline=heading(i.position,i.staging)+m.seat*.7;
  return [0,.7,-.7,1.4,-1.4,Math.PI].map(turn=>({x:i.position.x+Math.sin(baseline+turn)*radius,z:i.position.z-Math.cos(baseline+turn)*radius}))
    .find(at=>footClear(s,at,at,w)&&clearFootSegment(at,i.position,w,.03)&&!s.vehicles.some(c=>c.id!==i.targetId&&crossesVehicle(at,i.position,c,.06)));
}
function work(s:GameState,i:EmergencyIncident,dt:number,w:WorldDefinition,h:EmergencyHooks){
  const body=target(s,i);if(!body){conclude(s,i,'lost',h);return;}
  const activeFire=i.service==='fire'&&(body as VehicleState).damage?.burning===true;
  let workers=0;
  for(const m of i.crew){
    m.sprayTarget=undefined;m.hosePath=undefined;const actor=person(s,m);
    if(!actor||actor.health<=0||actor.mode==='downed'){m.action='downed';continue;}
    if(m.action==='aboard'){
      const car=vehicle(s,i),exit=car&&car.speed<.6?crewDoor(s,car,m,w):undefined;
      if(!car||!exit)continue;
      Object.assign(actor,exit,{previous:{...exit,heading:car.heading},vehicleId:null,mode:'waiting',moving:false});
      m.action='approach';actor.path=[];actor.repathTimer=0;
    }
    const point=workPoint(s,i,m,w);m.action='approach';if(!point){m.blockedFor+=dt;continue;}
    if(!walkCrew(s,m,point,dt,w,.32)||actor.damageCooldown>0||actor.stunTimer>0||actor.reaction||!clearFootSegment(actor,body,w,.03))continue;
    if(s.vehicles.some(c=>c!==body&&crossesVehicle(actor,body,c,.08)))continue;
    actor.heading=turnBody(actor.heading,heading(actor,body),dt,7);actor.moving=false;
    if(i.service==='fire'){
      if(gap(actor,body)>RULES.sprayRange)continue;
      if(activeFire){
        const engine=vehicle(s,i);if(!engine)continue;
        const side=vehicleExitPositions(engine,vehicleSpec(engine).width/2+.9)[m.seat%2];
        const path=footClear(s,side,actor,w)?[copy(actor)]:planFoot(s,side,actor,w);
        const hose=[side,...path];
        if(!path.length||routeDistance(hose)>40||hose.some((point,index)=>index>0&&!footClear(s,hose[index-1],point,w)))continue;
        m.action='spray';m.sprayTarget=copy(body);m.hosePath=hose;
      }else m.action='assess';
    }else{if(gap(actor,body)>RULES.treatmentRange)continue;m.action=body.health>0?'treat':'assess';}
    workers++;
  }
  if(!workers){i.progress=0;if(s.time-i.phaseAt>32||i.crew.every(m=>m.blockedFor>9||m.action==='downed'))conclude(s,i,'blocked',h);return;}
  i.progress=Math.min(i.treatmentSeconds,i.progress+dt);i.status=i.service==='fire'?activeFire?'Suppressing vehicle fire':'Checking the cooled vehicle':body.health>0?'Treating injured resident':'Assessing casualty';
  if(i.progress+1e-6<i.treatmentSeconds)return;
  if(i.service==='fire')conclude(s,i,activeFire&&extinguishVehicleFire(body as VehicleState)?'extinguished':'cleared',h);
  else if(body.health>0){const p=body as CrowdPedestrian;p.health=Math.max(p.health,65);p.knockdownTimer=0;p.vx=0;p.vz=0;p.mode='idle';p.idleTimer=2.5;p.panicTimer=0;p.streetPose=undefined;conclude(s,i,'treated',h);}
  else conclude(s,i,'assessed',h);
}

function departureRoute(s:GameState,car:VehicleState,w:WorldDefinition,view?:ViewBounds):Vec2[]{
  const forward={x:car.x+Math.sin(car.heading)*110,z:car.z-Math.cos(car.heading)*110};
  for(const at of roadPoints(forward,w,[0,-40,40,-90,90]).slice(0,48)){
    if(visible(at.position,s,view,22)||gap(at.position,car)<70)continue;
    const route=trafficRoadRoute(car,at.position,w);if(route.length>1&&routeDistance(route)<800)return route;
  }
  return [];
}
function returnCrew(s:GameState,i:EmergencyIncident,car:VehicleState,dt:number,w:WorldDefinition,view?:ViewBounds){
  if(car.health<=0||car.damage?.burning){
    car.siren=false;car.beacons=false;
    for(const m of i.crew){
      const actor=person(s,m);if(!actor||actor.health<=0){m.action='downed';continue;}
      m.sprayTarget=undefined;m.hosePath=undefined;
      if(m.action==='aboard'){
        const exit=car.speed<3?crewDoor(s,car,m,w):undefined;if(!exit)continue;
        Object.assign(actor,exit,{previous:{...exit,heading:car.heading},vehicleId:null,mode:'waiting',moving:false});m.action='return';
      }
      const yaw=heading(car,actor),at={x:car.x+Math.sin(yaw)*15,z:car.z-Math.cos(yaw)*15};
      if(clearFootSegment(at,at,w,.5))walkCrew(s,m,at,dt,w,.7);
    }
    if(s.time-i.phaseAt>12){i.phase='withdrawn';i.phaseAt=s.time;car.workLights=false;}
    return;
  }
  let pending=0,aboard=0;
  for(const m of i.crew){
    const actor=person(s,m);m.sprayTarget=undefined;m.hosePath=undefined;
    if(!actor||actor.health<=0){m.action='downed';continue;}
    if(m.action==='aboard'){aboard++;continue;}
    m.action='return';const door=crewDoor(s,car,m,w);
    if(door&&walkCrew(s,m,door,dt,w,.45)&&car.speed<.6&&!retained(s,car)){
      actor.mode='riding';actor.vehicleId=car.id;actor.moving=false;m.action='aboard';aboard++;
    }else pending++;
  }
  if(pending||!aboard||retained(s,car)||car.health<=0||car.damage?.burning){
    if(s.time-i.phaseAt>36){i.phase='withdrawn';i.phaseAt=s.time;car.siren=false;car.beacons=false;}return;
  }
  if(s.time<i.nextPlanAt)return;i.nextPlanAt=s.time+3;
  const route=departureRoute(s,car,w,view);if(!route.length){if(s.time-i.phaseAt>40){i.phase='withdrawn';car.siren=false;car.beacons=false;}return;}
  car.route=route;car.routeIndex=0;car.driver='emergency';car.siren=false;car.beacons=false;car.workLights=false;
  i.departure=copy(route.at(-1)!);i.phase='departing';i.phaseAt=s.time;i.cones=undefined;
}
function cleanIncident(s:GameState,i:EmergencyIncident){
  const car=vehicle(s,i);
  if(car&&!i.claimed&&!retained(s,car)&&car.role==='emergency')s.vehicles=s.vehicles.filter(c=>c!==car);
  else if(car&&car.role==='emergency'){car.role='parked';car.siren=false;car.beacons=false;}
  const ids=new Set(i.crew.map(m=>m.actorId));s.peds=s.peds.filter(p=>!ids.has(p.id));
  stateFor(s).incidents=stateFor(s).incidents.filter(other=>other!==i);
}

/** A theft is a physical crew exit. If every door is blocked, ownership stays unchanged. */
export function claimEmergencyVehicle(s:GameState,car:VehicleState,w:WorldDefinition):boolean{
  const i=s.emergency?.incidents.find(call=>call.vehicleId===car.id);
  if(!i||i.claimed)return true;
  const exits:{member:EmergencyCrewMember;at:Vec2}[]=[];
  for(const member of i.crew){
    const actor=person(s,member);if(!actor||actor.health<=0||member.action!=='aboard')continue;
    const points=vehicleExitPositions(car,vehicleSpec(car).width/2+1.15,vehicleSpec(car).length/2+1.15);
    const preferred=member.seat%2;
    const at=[points[preferred],points[1-preferred],...points.slice(2)].find(point=>footClear(s,point,point,w)
      &&gap(point,s.player)>1.05&&!exits.some(exit=>gap(exit.at,point)<1.15)
      &&!s.peds.some(other=>other.mode!=='riding'&&other.health>0&&gap(other,point)<1.05));
    if(!at)return false;exits.push({member,at});
  }
  for(const {member,at}of exits){
    const actor=person(s,member)!;Object.assign(actor,at,{previous:{...at,heading:car.heading},vehicleId:null,mode:'waiting',moving:false});
    actor.path=[];actor.repathTimer=0;member.action='return';
  }
  for(const member of i.crew){member.sprayTarget=undefined;member.hosePath=undefined;if(member.action!=='downed')member.action='return';}
  i.claimed=true;i.phase='withdrawn';i.outcome='lost';i.settled=true;i.phaseAt=s.time;i.noticeUntil=s.time+7;
  i.status='Unit taken · response interrupted';i.cones=undefined;remember(s,i);
  car.role='parked';car.driver=null;car.siren=false;car.beacons=false;car.workLights=false;
  return true;
}

/** Runs after ordinary actor impacts; all effects depend on physical presence. */
export function stepEmergencyResponse(s:GameState,dt:number,w:WorldDefinition,h:EmergencyHooks,view?:ViewBounds):void{
  if(!Number.isFinite(dt)||dt<=0)return;
  const state=stateFor(s);consumeDanger(s);
  if(s.time>=state.nextScanAt){state.nextScanAt=s.time+RULES.scanInterval;discover(s,w,h);}
  for(const i of [...state.incidents]){
    const body=target(s,i),car=vehicle(s,i);
    for(const m of i.crew){const p=person(s,m);if(p&&m.action==='aboard'&&car){p.x=car.x;p.z=car.z;p.heading=car.heading;p.previous={...car.previous};}}
    if(!i.settled&&i.phase!=='withdrawn'){
      if(!body||!outdoor(s))conclude(s,i,'lost',h);
      else if(!eligibleScene(s))conclude(s,i,'cleared',h);
      else{
        if(body.health<i.lastTargetHealth-.1&&i.service==='medical')i.dangerousUntil=s.time+4;
        i.lastTargetHealth=body.health;
        if(gap(body,i.lastTargetPosition)>28||s.time>i.expiresAt)conclude(s,i,'blocked',h);
        else{
          i.position=copy(body);
          if(i.service==='fire'&&!(body as VehicleState).damage?.burning&&i.phase==='reported')conclude(s,i,'cleared',h);
          else if(i.service==='medical'&&body.health>RULES.casualtyHealth&&i.progress===0)conclude(s,i,'cleared',h);
        }
      }
      if(i.vehicleId&&(!car||car.health<=0||car.damage?.burning))conclude(s,i,'lost',h);
      if(i.crew.some(m=>{const p=person(s,m);return p&&p.health<79;}))conclude(s,i,'unsafe',h);
    }
    if(i.phase==='reported'){
      if(s.time-i.createdAt>45)conclude(s,i,'blocked',h);
      else if(eligibleScene(s)&&!dangerAt(s,i))dispatch(s,i,w,h,view);
      else i.status='Dispatch holding · waiting for a safe scene';
    }else if(i.phase==='responding'&&car){
      if(retained(s,car)||car.driver!=='emergency')conclude(s,i,'lost',h);
      else if(gap(car,i.staging)<4.4&&car.speed<.8){
        if(dangerAt(s,i)){i.status='Crew staging · scene unsafe';if(s.time-i.phaseAt>38)conclude(s,i,'unsafe',h);}
        else if(deployment(s,i,car,w))announce(s,i,h,'emergency_arrived',`${i.service==='fire'?'Fire crew':'Medical crew'} on scene. Give them room to work.`);
      }else if(s.time-i.phaseAt>65)conclude(s,i,'blocked',h);
    }else if(i.phase==='working'&&car){
      if(retained(s,car))conclude(s,i,'lost',h);
      else if(!eligibleScene(s))conclude(s,i,'cleared',h);
      else if(dangerAt(s,i))conclude(s,i,'unsafe',h);
      else work(s,i,dt,w,h);
    }
    if(i.phase==='returning'&&car)returnCrew(s,i,car,dt,w,view);
    if(i.phase==='departing'&&car&&(car.driver!=='emergency'||car.health<=0)){i.phase='withdrawn';i.phaseAt=s.time;}
    if(i.phase==='departing'&&car&&s.time-i.phaseAt>90){
      i.phase='withdrawn';i.phaseAt=s.time;car.driver=null;car.siren=false;car.beacons=false;car.workLights=false;
    }
    if(i.phase==='withdrawn'||i.phase==='departing'){
      const peopleVisible=i.crew.some(m=>{const p=person(s,m);return p&&m.action!=='aboard'&&visible(p,s,view,10);});
      const carVisible=car&&!retained(s,car)&&visible(car,s,view,20);
      if(!peopleVisible&&!carVisible&&s.time>=i.noticeUntil&&(i.phase==='withdrawn'||s.time-i.phaseAt>4))cleanIncident(s,i);
    }
    if(!car&&i.phase==='returning'){i.phase='withdrawn';i.phaseAt=s.time;}
  }
}

/** Vehicle contacts and death still run before a patient waits for assistance. */
export function emergencyHoldsPatient(s:GameState,p: CrowdPedestrian):boolean{
  if(p.health<=0||p.health>RULES.casualtyHealth||!s.emergency||!eligibleScene(s))return false;
  return s.emergency.incidents.some(i=>i.service==='medical'&&!i.settled&&i.targetId===p.id&&i.targetGeneration===p.generation
    &&['reported','responding','working'].includes(i.phase)&&s.time<i.expiresAt&&!dangerAt(s,i));
}
export function resetEmergencyResponse(s:GameState):void{
  for(const i of [...(s.emergency?.incidents??[])])cleanIncident(s,i);
  s.emergency=createEmergencyResponse();eventCursors.delete(s);
}

/** Shared vehicle integration consumes these controls; dispatch never teleports a car. */
export function emergencyVehicleInput(s:GameState,car:VehicleState,dt:number,w:WorldDefinition):GameInput|undefined{
  if(car.driver!=='emergency')return undefined;
  const i=s.emergency?.incidents.find(item=>item.vehicleId===car.id);
  if(!i||!['responding','departing'].includes(i.phase)||car.health<=0||car.damage?.burning)return hold();
  let memory=motion.get(car);
  if(!memory||memory.source!==car.route){
    memory={source:car.route,path:buildTrafficPath(car,car.route,false,w),lastProgress:copy(car),stalled:0,repathAt:0,offset:0};motion.set(car,memory);
  }
  const sample=sampleTrafficPath(memory.path,car,memory.cursor,clamp(5+car.speed*.55,5,13),.9);if(!sample)return hold();
  memory.cursor=sample.cursor;car.routeIndex=sample.routeIndex;
  const destination=i.phase==='responding'?i.staging:i.departure??car.route.at(-1)!;
  if(gap(car,destination)<3.3&&car.speed<.8)return hold();
  const roadSpeed=i.phase==='departing'?11:i.service==='fire'?17:19;
  const forwardSpeed=car.vx*Math.sin(car.heading)-car.vz*Math.cos(car.heading);
  let desired=Math.min(roadSpeed,sample.cornerSpeed,Math.sqrt(9*Math.max(0,Math.max(gap(car,destination),sample.remaining)-2.8)));
  let aim=sample.aim;const turn=Math.abs(angle(heading(car,aim),car.heading));desired*=clamp(1-turn*.42,.18,1);
  const observation=senseTraffic(s,car,w,{desiredSpeed:desired,headway:.85,minGap:1.5,comfortableBrake:7,reactionTime:.22,intent:aim});
  let offset=0;
  if(observation.leaderId&&observation.speedLimit<desired*.7&&turn<.3&&sample.remaining>24){
    const leader=s.vehicles.find(c=>c.id===observation.leaderId);
    if(leader&&leader.speed<6&&Math.cos(leader.heading-car.heading)>.85&&gap(car,leader)<27){
      const side=-1.7,rx=Math.cos(car.heading),rz=Math.sin(car.heading),fx=Math.sin(car.heading),fz=-Math.cos(car.heading);
      const points=[7,22,36].map((along,index)=>({x:car.x+fx*along+rx*(index===2?0:side),z:car.z+fz*along+rz*(index===2?0:side),heading:car.heading}));
      if(points.every(p=>onTrafficRoad(p,p.heading,car,w))&&trafficPathClear(s,car,w,points,3.2))offset=side;
    }
  }
  if(offset===0&&Math.abs(memory.offset)>.05){
    const merge={...sample.aim,heading:sample.tangent};
    if(!onTrafficRoad(merge,merge.heading,car,w)||!trafficPathClear(s,car,w,[merge],1.8))offset=memory.offset;
  }
  memory.offset+=(offset-memory.offset)*Math.min(1,dt*2.6);
  if(Math.abs(memory.offset)>.05){
    aim={x:aim.x+Math.cos(sample.tangent)*memory.offset,z:aim.z+Math.sin(sample.tangent)*memory.offset};
    desired=Math.min(desired,senseTraffic(s,car,w,{desiredSpeed:desired,headway:.85,minGap:1.5,comfortableBrake:7,reactionTime:.22,intent:aim,offset:memory.offset}).speedLimit);
  }else desired=Math.min(desired,observation.speedLimit);
  if(gap(car,memory.lastProgress)>2){memory.lastProgress=copy(car);memory.stalled=0;}else memory.stalled+=dt;
  if(memory.stalled>8&&s.time>=memory.repathAt){memory.repathAt=s.time+5;const route=trafficRoadRoute(car,destination,w);if(route.length>1){car.route=route;memory.stalled=0;}}
  const input=hold();input.handbrake=false;input.steer=clamp(angle(heading(car,aim),car.heading)*1.9,-1,1);
  input.throttle=forwardSpeed<desired-.15?.66:0;input.brake=desired<.35||forwardSpeed>desired+.35?.9:0;
  car.stuckTimer=0;car.reverseTimer=0;return input;
}
