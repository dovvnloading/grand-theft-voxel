import { worldCollisionIndex } from '../navigation';
import { clearFootSegment } from './foot-navigation';
import { hearsAt, streetLineOfSight } from './street-senses';
import { pointVehicleContact, vehicleBounds } from './vehicle-footprint';
import type { CrowdPedestrian } from './crowd';
import type { GameState, Vec2, ViewBounds, WorldDefinition } from './types';

export interface CivilianAlarm {
  evidence: 'saw' | 'heard' | 'neighbor';
  age: number;
  startle: number;
  decideIn: number;
  shelter?: Vec2;
  via?: Vec2;
  sheltered: boolean;
}
type Walk = (dx: number, dz: number) => boolean;
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

function alarm(p: CrowdPedestrian, at: Vec2, evidence: CivilianAlarm['evidence'], duration: number) {
  const old = p.alarm;
  // Repeated sounds sustain a reaction without replaying the flinch every round.
  if (!old || p.mode !== 'panic' || gap(p.panicFrom, at) > 3 || old.evidence === 'neighbor' && evidence !== 'neighbor') {
    const reflex = .09 + (1 + Math.sin(p.phase)) * .16 + (evidence === 'heard' ? .18 : 0);
    p.alarm = { evidence, age: old && p.mode === 'panic' ? old.age : 0, startle: reflex, decideIn: 0, sheltered: false };
  } else if (evidence === 'saw') old.evidence = 'saw';
  p.panicFrom = { x: at.x, z: at.z }; p.panicTimer = Math.max(p.panicTimer, duration);
  if (p.friend) p.missingFriend = true;
  p.activity = undefined; p.returnPath = undefined; p.idleTimer = 0;
  if (p.mode !== 'downed') p.mode = 'panic';
}

export function alarmWitnesses(s: GameState, at: Vec2, radius: number, w?: WorldDefinition, kind: 'noise' | 'impact' = 'noise') {
  if (!Number.isFinite(radius) || radius <= 0) return;
  for (const p of s.crowd) {
    if (p === at || p.health <= 0 || gap(p, at) >= radius) continue;
    const visible = !w || streetLineOfSight(s, p, at, w);
    const facing = (at.x - p.x) * Math.sin(p.heading) - (at.z - p.z) * Math.cos(p.heading);
    const saw = visible && (gap(p, at) < 4 || facing >= 0);
    if (!saw && w && !hearsAt(p, at, kind === 'impact' ? Math.min(9, radius) : radius, w)) continue;
    alarm(p, at, saw ? 'saw' : 'heard', 4.1 + Math.max(0, Math.sin(p.phase)) * .4);
  }
}

export function noticeFleeingNeighbor(p: CrowdPedestrian, witness: CrowdPedestrian, s: GameState, w: WorldDefinition) {
  const cue = witness.alarm;
  if (!cue || cue.evidence === 'neighbor' || cue.age < .45 || cue.age > 2.8 || witness.mode !== 'panic' ||
    !streetLineOfSight(s, p, witness, w)) return;
  // A bystander can read a friend's gesture or running direction, not inherit the original sighting.
  const yaw = witness.moving ? witness.heading : Math.atan2(witness.x - witness.panicFrom.x, witness.panicFrom.z - witness.z);
  alarm(p, { x: witness.x - Math.sin(yaw) * 2, z: witness.z + Math.cos(yaw) * 2 }, 'neighbor', 3.1);
}

function nearbyScreens(p: Vec2, s: GameState, w: WorldDefinition): ViewBounds[] {
  const boxes = worldCollisionIndex(w).query(p.x - 12, p.z - 12, p.x + 12, p.z + 12)
    .filter(b => b.height >= 1.6)
    .map(b => ({ minX: b.x - b.width / 2, maxX: b.x + b.width / 2, minZ: b.z - b.depth / 2, maxZ: b.z + b.depth / 2 }));
  for (const car of s.vehicles) if (car.speed < .6 && gap(p, car) < 15) boxes.push(vehicleBounds(car));
  return boxes.sort((a, b) => distanceToBox(p, a) - distanceToBox(p, b)).slice(0, 5);
}
function distanceToBox(p: Vec2, b: ViewBounds) {
  return Math.hypot(p.x - clamp(p.x, b.minX, b.maxX), p.z - clamp(p.z, b.minZ, b.maxZ));
}
// Plan at most one turn around a local screen. A city-wide path search during a crowd scare would stall the frame.
function chooseShelter(p: CrowdPedestrian, s: GameState, w: WorldDefinition, cue: CivilianAlarm) {
  const origin = p.panicFrom;
  cue.shelter = undefined; cue.via = undefined; cue.sheltered = false;
  if (gap(origin, p) > 2.5 && !streetLineOfSight(s, origin, p, w)) { cue.shelter = { x: p.x, z: p.z }; return; }
  // Only nearby shelter claims can compete with a reachable corner. Collect them once per decision.
  let best = 16;
  const claimed: Vec2[] = [];
  for (const other of s.crowd) {
    const spot = other.alarm?.shelter;
    if (other !== p && spot && gap(p, spot) < best + 1.1) claimed.push(spot);
  }
  for (const box of nearbyScreens(p, s, w)) {
    const l = box.minX - .85, r = box.maxX + .85, t = box.minZ - .85, b = box.maxZ + .85;
    const x = clamp(p.x, l + .4, r - .4), z = clamp(p.z, t + .4, b - .4);
    const corners = [{x:l,z:t}, {x:r,z:t}, {x:l,z:b}, {x:r,z:b}];
    for (const to of [{x:l,z}, {x:r,z}, {x,z:t}, {x,z:b}]) {
      if (gap(p, to) >= best || gap(to, origin) < 2.8 || streetLineOfSight(s, origin, to, w) ||
        !clearFootSegment(to, to, w) || s.vehicles.some(car => pointVehicleContact(to, .48, car))) continue;
      // Use the screen's expanded footprint for feet, including when the screen is a parked car.
      const passage = (a: Vec2, end: Vec2) => {
        if (!clearFootSegment(a, end, w, .5)) return false;
        const steps = Math.ceil(gap(a, end) / .65);
        for (let n = 1; n < steps; n++) {
          const px = a.x + (end.x - a.x) * n / steps, pz = a.z + (end.z - a.z) * n / steps;
          if (px > box.minX - .48 && px < box.maxX + .48 && pz > box.minZ - .48 && pz < box.maxZ + .48) return false;
        }
        return true;
      };
      let via: Vec2 | undefined, length = gap(p, to);
      if (!passage(p, to)) {
        via = corners.filter(c => gap(p, c) + gap(c, to) < best && passage(p, c) && passage(c, to))
          .sort((a, b) => gap(p, a) + gap(a, to) - gap(p, b) - gap(b, to))[0];
        if (!via) continue;
        length = gap(p, via) + gap(via, to);
      }
      if (claimed.some(spot => gap(spot, to) < 1.1)) length += 3;
      if (length < best) { best = length; cue.shelter = to; cue.via = via; }
    }
  }
}

/** Returns false on open ground, where the existing collision-aware flight steering takes over. */
export function takeShelter(p: CrowdPedestrian, s: GameState, w: WorldDefinition, dt: number, walk: Walk): boolean {
  const cue = p.alarm;
  if (!cue) return false;
  cue.age += dt; cue.decideIn -= dt;
  if (cue.age < cue.startle) {
    p.heading = Math.atan2(p.panicFrom.x - p.x, p.z - p.panicFrom.z);
    return true;
  }
  if (cue.decideIn <= 0) {
    if (!cue.shelter || streetLineOfSight(s, p.panicFrom, cue.shelter, w)) chooseShelter(p, s, w, cue);
    cue.decideIn = 1.1 + p.walkSpeed * .35;
  }
  const goal = cue.via ?? cue.shelter;
  if (!goal) return false;
  const distance = gap(p, goal);
  if (distance < .28) {
    if (cue.via) cue.via = undefined;
    else {
      cue.sheltered = true;
      p.heading = Math.atan2(p.panicFrom.x - p.x, p.z - p.panicFrom.z) + .16 * Math.sin(cue.age * 2 + p.phase);
    }
    return true;
  }
  const step = Math.min(distance, dt * (3.6 + p.walkSpeed * .6));
  if (walk((goal.x - p.x) / distance * step, (goal.z - p.z) / distance * step)) return true;
  cue.shelter = undefined; cue.via = undefined; cue.sheltered = false;
  return false;
}
