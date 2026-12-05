import { cityCanStart } from './city-life';
import { clearFootSegment } from './foot-navigation';
import { pointVehicleContact, vehicleExitPositions } from './vehicle-footprint';
import { findStreetRoute } from '../navigation';
import { encounterCast } from './street-encounters';
import { CLUBGOER, DOORMAN } from './palace-witness';
import { streetLineOfSight } from './street-senses';
import { face, gap, identifiesLead, remember, rescued, residentName, shyAway, stepToward, streetNotice, streetRoll, type StreetEmit } from './street-memory';
import type { CrowdPedestrian } from './crowd';
import type { GameState, Vec2, VehicleState, ViewBounds, WorldDefinition } from './types';

export interface SamaritanScene {
  kind: 'mugging' | 'carjacking';
  phase: 'approach' | 'threat' | 'dropped' | 'return';
  victim: CrowdPedestrian;
  offender: CrowdPedestrian;
  car?: VehicleState;
  door?: Vec2;
  ownerPath?: Vec2[];
  thiefPath?: Vec2[];
  drop?: Vec2;
  until: number;
}
export interface StolenRide { driver: CrowdPedestrian; car: VehicleState; cast: CrowdPedestrian[]; boarded: number; index: number }
type Walk = (p: CrowdPedestrian, dx: number, dz: number) => boolean;
const point = (p: Vec2) => ({x:p.x,z:p.z});
const item = (scene: SamaritanScene) => scene.kind === 'mugging' ? 'pay envelope' : 'car keys';
const canWalk = (p: CrowdPedestrian) => p.health > 0 && (p.mode === 'walk' || p.mode === 'idle');
const betweenJobs = (s: GameState) => !s.safehouse.inside && !s.city.active && !s.crime.scenes.length && !s.worldIncidents?.scene && cityCanStart(s) &&
  !s.recoveryTimer && s.player.health > 0 && (!s.palace || s.palace.phase === 'finished');
const usableCar = (car: VehicleState) => car.role === 'parked' && !car.driver && car.health > 30 && car.speed < 1 &&
  (car.id.startsWith('city-parked-') || car.id === 'parked-coupe' || car.id === 'parked-van');

function localResidents(s: GameState) {
  return s.crowd.filter(p => Math.abs(p.x-s.player.x) < 45 && Math.abs(p.z-s.player.z) < 45 && canWalk(p) &&
    !p.post && !p.id.startsWith('county-') && p.id !== DOORMAN && p.id !== CLUBGOER && !encounterCast.has(p.id) &&
    !p.encounter?.covered && !p.encounter?.fighting && !p.glance && p !== s.street.aid?.helper && gap(p,s.player) < 45);
}
function passage(s: GameState, a: Vec2, b: Vec2, w: WorldDefinition) {
  if (!clearFootSegment(a,b,w)) return false;
  const cars = s.vehicles.filter(v => Math.abs(v.x-(a.x+b.x)/2) <= Math.abs(b.x-a.x)/2+8 &&
    Math.abs(v.z-(a.z+b.z)/2) <= Math.abs(b.z-a.z)/2+8);
  const steps = Math.max(1, Math.ceil(gap(a,b)/.6));
  for (let i=1;i<=steps;i++) {
    const p = {x:a.x+(b.x-a.x)*i/steps,z:a.z+(b.z-a.z)*i/steps};
    if (cars.some(car => pointVehicleContact(p,.52,car))) return false;
  }
  return true;
}
function doorPath(s: GameState, p: CrowdPedestrian, car: VehicleState, door: Vec2, w: WorldDefinition) {
  if (passage(s,p,door,w)) return [door];
  const [left,right,...ends] = vehicleExitPositions(car,2.4,3.8);
  const fromSide = gap(p,left) < gap(p,right) ? left : right;
  const toSide = gap(door,left) < gap(door,right) ? left : right;
  for (const end of ends.sort((a,b)=>gap(a,p)-gap(b,p))) {
    const from = {x:end.x+fromSide.x-car.x,z:end.z+fromSide.z-car.z};
    const to = {x:end.x+toSide.x-car.x,z:end.z+toSide.z-car.z};
    if (passage(s,p,from,w) && passage(s,from,to,w) && passage(s,to,door,w))
      return gap(from,to)<.1 ? [from,door] : [from,to,door];
  }
}
function availableOwner(s:GameState,p:CrowdPedestrian) {
  const past = s.street.history.people[p.id];
  return !past || !rescued(past) && past.deed !== 'foiled' && s.time >= past.after + 90;
}
function attemptedCarjacking(s:GameState, local:CrowdPedestrian[], w:WorldDefinition): SamaritanScene | undefined {
  for (const car of s.vehicles) {
    if (!usableCar(car) || gap(car,s.player)>40) continue;
    const near = local.filter(p=>gap(car,p)<32).sort((a,b)=>gap(a,car)-gap(b,car)).slice(0,10);
    if (near.length<2) continue;
    for (const door of vehicleExitPositions(car,1.8).slice(0,2).sort((a,b)=>gap(a,near[0])-gap(b,near[0]))) {
      const reachable = near.flatMap(p=>{
        const path=doorPath(s,p,car,door,w);
        return path ? [{p,path}] : [];
      });
      for (const owner of reachable) {
        if (gap(owner.p,s.player)<3 || gap(owner.p,door)>24 || !availableOwner(s,owner.p)) continue;
        const thief = reachable.find(other=>other!==owner && other.p.friend!==owner.p.id && !s.street.history.people[other.p.id]);
        if (thief) return {kind:'carjacking',phase:'approach',victim:owner.p,offender:thief.p,car,door,
          ownerPath:owner.path,thiefPath:thief.path,until:s.time+25};
      }
    }
  }
}
/** Cast only bodies already walking this block, including the owner of a real parked car. */
function findScene(s: GameState, w: WorldDefinition): SamaritanScene | undefined {
  const h = s.street.history, local = localResidents(s);
  if (local.length < 2) return;
  const start = Math.floor(streetRoll(h) * local.length), wantsCar = streetRoll(h) < .5 && !(s.county.east && s.player.x >= 500);
  if (wantsCar) {
    const carjacking = attemptedCarjacking(s,local,w);
    if (carjacking) return carjacking;
  }
  for (let i = 0; i < local.length; i++) {
    const victim = local[(start + i) % local.length];
    if (gap(victim,s.player) < 5 || !availableOwner(s,victim)) continue;
    const offender = local.find(p => p !== victim && p.friend !== victim.id && !h.people[p.id] &&
      gap(p,victim) > 1.1 && gap(p,victim) < 29 && streetLineOfSight(s,p,victim,w) && passage(s,p,victim,w));
    if (!offender) continue;
    return {kind:'mugging', phase:'approach', victim, offender, until:s.time+18};
  }
}
function closeScene(s: GameState) {
  const scene = s.street.scene;
  if (!scene) return;
  scene.victim.streetPose = undefined; scene.offender.streetPose = undefined;
  s.street.scene = undefined;
}
function leaveWithCar(s: GameState, scene: SamaritanScene, w: WorldDefinition) {
  const car = scene.car, offender = scene.offender;
  if (!car || !scene.door || !usableCar(car) || gap(offender,scene.door) > 3) return false;
  // Join an actual street and follow it out of the block using the regular traffic driver.
  const axis = Math.abs(Math.cos(car.heading)) > .65 ? 'z' : 'x';
  const direction = axis === 'z' ? -Math.cos(car.heading) : Math.sin(car.heading);
  const to = point(car);
  to[axis] += (direction < 0 ? -1 : 1) * 85;
  to.x = Math.max(w.bounds.minX + 6, Math.min(w.bounds.maxX - 6, to.x));
  to.z = Math.max(w.bounds.minZ + 6, Math.min(w.bounds.maxZ - 6, to.z));
  const streets = axis === 'z' ? w.roads.vertical : w.roads.horizontal;
  if (!streets.length) return false;
  const side = axis === 'z' ? 'x' : 'z';
  to[side] = streets.reduce((a,b) => Math.abs(b-car[side]) < Math.abs(a-car[side]) ? b : a);
  const route = findStreetRoute(car,to,w).slice(1);
  if (!route.length) return false;
  car.driver = 'traffic'; car.role = 'traffic'; car.route = route; car.routeIndex = 0;
  const index = s.crowd.indexOf(offender);
  s.crowd.splice(index,1);
  s.street.ride = { driver:offender, car, cast:s.crowd, index, boarded:s.time };
  return true;
}
function stepGetaway(s: GameState, w: WorldDefinition, view?: ViewBounds) {
  const ride = s.street.ride;
  if (!ride) return;
  const {car,driver} = ride;
  const visible = view && car.x > view.minX-5 && car.x < view.maxX+5 && car.z > view.minZ-5 && car.z < view.maxZ+5;
  const taken = car.driver !== 'traffic' || car.health <= 0 || !s.vehicles.includes(car);
  if (!taken && (s.time < ride.boarded + 12 || visible || gap(s.player,car) < 75)) return;
  const at = vehicleExitPositions(car).find(p => clearFootSegment(p,p,w) && !s.vehicles.some(v => pointVehicleContact(p,.5,v)));
  if (!at) return;
  if (car.driver === 'traffic') { car.driver = null; car.role = 'parked'; car.vx = 0; car.vz = 0; car.speed = 0; }
  Object.assign(driver,at,{previous:{...at,heading:car.heading},mode:'walk',streetPose:undefined});
  ride.cast.splice(Math.min(ride.index,ride.cast.length),0,driver);
  s.street.ride = undefined;
}
function interrupted(s: GameState, w: WorldDefinition, emit: StreetEmit) {
  const scene = s.street.scene!;
  scene.drop = point(scene.offender); scene.phase = 'dropped'; scene.until = s.time+36;
  if (scene.offender.health > 0 && scene.offender.mode !== 'downed') shyAway(scene.offender, s.player);
  if (scene.offender.health > 0 && identifiesLead(s,scene.offender,w,12)) remember(s,scene.offender.id,'foiled',scene.offender.generation);
  streetNotice(emit,'neighbor_drop',scene.victim, 'The ' + item(scene) + ' fell on the pavement.');
}
/** Only intervening against the identified assailant opens a rescue. Striking the owner breaks it. */
/** How a hit relates to a street scene (#87). Only a valid rescue is exempt from ordinary witness reporting. */
export type SamaritanDisposition = 'rescue' | 'assault' | 'none';
export function samaritanHit(s: GameState, id: string, byPlayer: boolean, w: WorldDefinition, emit: StreetEmit,
  source?: string): SamaritanDisposition {
  const scene = s.street.scene;
  if (!scene) return 'none';
  if (id === scene.victim.id) { closeScene(s); return 'none'; }
  if (id !== scene.offender.id || scene.phase !== 'threat') return 'none';
  if (byPlayer && source !== 'vehicle' && !s.player.vehicleId && gap(s.player,scene.offender) < 12 && streetLineOfSight(s,scene.victim,s.player,w)) {
    interrupted(s,w,emit);
    return 'rescue';
  }
  closeScene(s);
  // A hit that misses the rescue conditions is an ordinary assault, reported as usual.
  return byPlayer ? 'assault' : 'none';
}
function action(s: GameState, w: WorldDefinition) {
  const scene = s.street.scene;
  if (!scene || !betweenJobs(s) || s.player.vehicleId || !scene.victim.health || scene.victim.mode === 'downed' || scene.victim.encounter?.covered) return;
  const at = scene.phase === 'threat' ? scene.door ?? scene.offender :
    scene.phase === 'dropped' ? scene.drop : scene.phase === 'return' ? scene.victim : undefined;
  if (!at || gap(s.player,at) > 3.1 || !clearFootSegment(s.player,at,w,.16) || !streetLineOfSight(s,s.player,at,w)) return;
  if (scene.phase === 'threat' && (s.arsenal.equipped !== 'unarmed' || s.combat.equipped !== 'unarmed' ||
    !streetLineOfSight(s,scene.victim,s.player,w))) return;
  const label = scene.phase === 'threat' ? scene.kind === 'mugging' ? 'Step between them' : 'Hold the car door shut'
    : scene.phase === 'dropped' ? 'Pick up the ' + item(scene) : 'Return the ' + item(scene) + ' to ' + residentName(scene.victim);
  return {scene,label};
}
export function samaritanPrompt(s: GameState,w: WorldDefinition) { return action(s,w)?.label; }
export function interactSamaritan(s: GameState, w: WorldDefinition, emit: StreetEmit) {
  const use = action(s,w);
  if (!use) return false;
  const {scene} = use;
  if (scene.phase === 'threat') interrupted(s,w,emit);
  else if (scene.phase === 'dropped') {
    scene.phase = 'return'; scene.until = s.time + 40;
    streetNotice(emit,'neighbor_found',scene.victim, 'Found the ' + item(scene) + '. ' + residentName(scene.victim) + ' is waiting nearby.');
  } else {
    remember(s,scene.victim.id,scene.kind,scene.victim.generation);
    scene.victim.glance = {at:point(s.player),until:s.time+2,wave:true};
    streetNotice(emit,'neighbor_rescued',scene.victim,residentName(scene.victim) +
      (scene.kind === 'carjacking' ? ' takes the keys back with both hands.' : ' counts the notes, then grips ' + (s.street.history.people[scene.victim.id]?.lead === 'kian' ? 'Kian' : 'Mara') + '’s hand.'));
    closeScene(s);
  }
  return true;
}
export function streetMark(s: GameState): { at: Vec2; text: string } | undefined {
  const scene = s.street.scene;
  if (!scene || scene.phase === 'approach') {
    const helper = s.street.aid?.helper;
    if (helper) return {at:helper,text:residentName(helper)};
    return;
  }
  if (scene.phase === 'dropped') return {at:scene.drop!,text:item(scene)};
  if (scene.phase === 'return') return {at:scene.victim,text:residentName(scene.victim)};
  return {at:scene.door ?? scene.victim,text:scene.kind === 'mugging' ? 'Hold-up' : 'Car door'};
}
export function sceneHolds(s: GameState,p: CrowdPedestrian) {
  const scene = s.street.scene;
  return s.street.aid?.helper === p || scene?.victim === p && p.mode !== 'panic' ||
    scene?.offender === p && (scene.phase === 'approach' || scene.phase === 'threat');
}
function approachDoor(p: CrowdPedestrian, path: Vec2[], pace: number, stop: number, dt: number, walk: Walk) {
  while (path.length > 1 && gap(p,path[0]) < .17) path.shift();
  stepToward(p,path[0],pace,path.length>1 ? .1 : stop,dt,walk);
}
export function stepSamaritan(s: GameState, dt: number, w: WorldDefinition, emit: StreetEmit, walk: Walk, view?: ViewBounds) {
  stepGetaway(s,w,view);
  const h = s.street.history;
  let scene = s.street.scene;
  if (!scene) {
    if (s.time < h.nextScene || s.street.ride || !betweenJobs(s) || s.wanted.phase !== 'clear') return;
    h.nextScene = s.time + 10 + streetRoll(h)*8;
    if (streetRoll(h) > .66) return;
    scene = findScene(s,w);
    if (!scene) return;
    s.street.scene = scene; h.nextScene = s.time + 100 + streetRoll(h)*75; s.street.revision++;
    for (const p of [scene.offender,scene.victim]) { p.activity = undefined; p.glance = undefined; }
  }
  const {victim,offender} = scene;
  if (!betweenJobs(s) || victim.health <= 0 || victim.mode === 'downed' || victim.encounter?.covered || gap(victim,s.player) > 60 ||
    (scene.phase === 'approach' || scene.phase === 'threat') && (!canWalk(offender) || !canWalk(victim) ||
      scene.car && !usableCar(scene.car))) { closeScene(s); return; }
  if (s.time > scene.until) {
    if (scene.phase === 'threat') {
      const tookCar = scene.kind === 'carjacking' && leaveWithCar(s,scene,w);
      if (!tookCar) shyAway(offender,victim);
      shyAway(victim,offender);
      if (gap(victim,s.player) < 24) streetNotice(emit,'neighbor_missed',victim,tookCar ? 'The car pulls away. Its owner is still at the curb.'
        : scene.kind === 'mugging' ? 'The thief runs off with the pay envelope.' : 'The thief runs off with the keys.');
    }
    closeScene(s); return;
  }
  if (scene.phase === 'approach') {
    if (scene.door && scene.ownerPath && scene.thiefPath) {
      approachDoor(victim,scene.ownerPath,1.7,.75,dt,walk);
      approachDoor(offender,scene.thiefPath,2.65,1.35,dt,walk);
    } else { face(victim,offender); stepToward(offender,victim,2.65,1.8,dt,walk); }
    if (gap(offender,victim) > 2.8 || scene.door && gap(victim,scene.door) > 1.1) return;
    scene.phase = 'threat'; scene.until = s.time+20;
    streetNotice(emit,'neighbor_trouble',victim,scene.kind === 'mugging' ? 'A stranger has a hand on someone’s pay envelope. You can step in on foot.'
      : 'Someone is pulling a driver away from their parked car. You can reach the door on foot.');
  }
  if (scene.phase === 'threat') {
    face(offender,victim); face(victim,offender);
    offender.streetPose = scene.kind === 'mugging' ? 'guard' : 'work'; victim.streetPose = 'surrender';
  } else {
    offender.streetPose = undefined;
    if (victim.mode !== 'panic') { face(victim,s.player); victim.streetPose = 'beckon'; }
  }
}
