import { isInspectionDeputy } from '../high-water';
import { HARBOR_PHONE } from '../content';
import { COUNTY_WORK } from '../county-businesses';
import { worldCollisionIndex } from '../navigation';
import { findFootRoute } from './foot-navigation';
import { officerCanSee, patrolCanSee } from './police-pursuit';
import { streetLineOfSight } from './street-senses';
import { marineCanSee } from './watercraft';
import { helicopterCanSee, helicopterLineOfSight } from './helicopters';
import { snapshotSuspect } from './police-identification';
import type { SuspectObservation } from '../police-identification';
import type { CrowdPedestrian } from './crowd';
import type { GameEvent, GameState, Vec2, WorldDefinition } from './types';

type Emit = (type: GameEvent['type'], key: string, detail?: Partial<GameEvent>) => void;
export type IncidentKind = 'violence' | 'gunfire' | 'collisions' | 'aircraft' | 'sabotage';
export interface Incident {
  kind: IncidentKind; at: Vec2; tier: number; armed: boolean; officerDown?: boolean;
  /** When the suspect was actually observed, not when the telephone call finished. */
  observedAt?: number;
  /** Appearance belongs to the sighting, including while a civilian is still dialing. */
  suspect?: SuspectObservation;
}
export interface WitnessCall extends Incident {
  witness: string; generation: number; path: Vec2[]; phone: Vec2;
  stage: 'running' | 'calling' | 'reported'; speaking: number; stalled: number;
}
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const CALL_SECONDS = 11.4; // Time to dial and give the location, as at the Palace.
export const DISPATCH_SECONDS = 8;
export const RESPONSE_DISTANCE = 110;

function routeToPhone(ped: CrowdPedestrian, world: WorldDefinition) {
  const radius = 165;
  const phones = worldCollisionIndex(world).query(ped.x-radius,ped.z-radius,ped.x+radius,ped.z+radius)
    .filter(box => box.id.startsWith('foot-phone-'))
    .map(box => ({x:box.x, z:box.z + box.depth/2 + .72}));
  if (world.streetFixtures) phones.push({x:HARBOR_PHONE.x,z:HARBOR_PHONE.z+1.3}, COUNTY_WORK.phone);
  for (const phone of phones.filter(p=>gap(p,ped)<=radius).sort((a,b)=>gap(a,ped)-gap(b,ped))) {
    const path = findFootRoute({x:ped.x,z:ped.z}, phone, world, .48);
    if (path.length) return { phone, path:path.slice(1) };
  }
}

export function seekWitness(s: GameState, incident: Incident, world: WorldDefinition, radius: number,
  emit: Emit, report: (incident: Incident, civilian: boolean) => void) {
  const suspect=s.vehicles.find(car=>car.id===s.player.vehicleId)??s.player;
  const scene=incident.kind==='collisions'?suspect:incident.at;
  const sees = (p: Vec2) => gap(p,incident.at)<=radius && streetLineOfSight(s,p,scene,world)
    && streetLineOfSight(s,p,suspect,world);
  // The incident can be a victim or impact point some distance from the suspect.
  // Dispatch receives the position the witness actually saw, with its age intact.
  const observed: Incident = { ...incident, at: { x: suspect.x, z: suspect.z }, observedAt: s.time,
    suspect: snapshotSuspect(s) };
  const pending = s.disturbance.call;
  if (s.peds.some(p=>(officerCanSee(s,p,suspect,world) || isInspectionDeputy(p.id) && p.health>0 && p.stunTimer<=0 && p.mode!=='downed')&&sees(p)) ||
      s.vehicles.some(car => car.flight
        ? gap(car, incident.at) <= radius && helicopterCanSee(s, car, world) &&
          helicopterLineOfSight(car, car.flight.altitude + 1.2, scene, 1.1, world)
        : (patrolCanSee(s, car, suspect, world) || marineCanSee(s, car, world)) && sees(car))) {
    // A patrol seeing a lesser incident must not erase a more serious report
    // that a civilian is still delivering. Duplicate evidence needs only one call.
    if (!pending || pending.tier <= incident.tier && (!pending.armed || incident.armed) &&
      (!pending.officerDown || incident.officerDown)) s.disturbance.call = undefined;
    report(observed,false);
    return true;
  }
  if (pending) {
    const caller = s.crowd.find(p=>p.id===pending.witness && p.generation===pending.generation);
    if (!caller || caller.health<=0 || caller.mode==='downed' || caller.mode==='dead') s.disturbance.call=undefined;
    else {
      if (!sees(caller)) return false;
      pending.tier = Math.max(pending.tier,incident.tier);
      pending.armed ||= incident.armed;
      pending.officerDown ||= incident.officerDown;
      if (incident.kind==='gunfire') pending.kind='gunfire';
      pending.at = observed.at;
      pending.observedAt = observed.observedAt;
      pending.suspect = observed.suspect;
      return true;
    }
  }
  const candidates=s.crowd.filter(p=>p.health>0 && p.mode!=='downed' && p.mode!=='dead'
    && !(s.palace && s.palace.phase!=='finished' && p.id==='civilian-572') && sees(p))
    .sort((a,b)=>gap(a,incident.at)-gap(b,incident.at));
  for (const ped of candidates) {
    const route=routeToPhone(ped,world);
    if (!route) continue;
    s.disturbance.call={...observed,...route,witness:ped.id,generation:ped.generation,
      stage:'running',speaking:0,stalled:0};
    emit('pursuit','witness_seeks_phone',{ref:ped.id,x:ped.x,z:ped.z});
    return true;
  }
  return false;
}

export function moveCaller(call: WitnessCall, ped: CrowdPedestrian, dt: number, emit: Emit,
  move:(dx:number,dz:number)=>boolean) {
  ped.activity=undefined; ped.glance=undefined; ped.returnPath=undefined;
  if (gap(ped,call.phone)>.75) {
    call.stage='running'; call.speaking=0;
    while (call.path.length>1 && gap(ped,call.path[0])<.35) call.path.shift();
    const aim=call.path[0]??call.phone, dx=aim.x-ped.x, dz=aim.z-ped.z, d=Math.hypot(dx,dz);
    ped.mode='panic';
    const step=Math.min(3.6*dt,d);
    const before={x:ped.x,z:ped.z};
    if (d>0) move(dx/d*step,dz/d*step);
    call.stalled=gap(ped,aim)<gap(before,aim)-dt*.15?0:call.stalled+dt;
    return;
  }
  if (call.stage==='running') {
    call.stage='calling'; emit('pursuit','witness_dialing',{ref:ped.id,x:ped.x,z:ped.z});
  }
  ped.mode='idle'; ped.heading=0; ped.moving=false;
  call.speaking+=dt;
  if (call.speaking>=CALL_SECONDS) call.stage='reported';
}
