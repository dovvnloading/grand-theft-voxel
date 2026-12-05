import { clearFootSegment } from './foot-navigation';
import { COUNTY_EDGE, isCountyWorld, nearestCountyLane } from '../bellwether';
import { policeHuntOrder } from './police-hunt';
import type { GameState, Vec2, VehicleState, WantedState, WorldDefinition } from './types';

export function recordPatrolSighting(wanted: WantedState, target: Vec2, time: number) {
  const dx = target.x - wanted.lastKnown.x, dz = target.z - wanted.lastKnown.z;
  if (wanted.sightedAt !== undefined && time - wanted.sightedAt < .5 && Math.hypot(dx, dz) > .015)
    wanted.travelHeading = Math.atan2(dx, -dz);
  wanted.lastKnown = { x: target.x, z: target.z }; wanted.sightedAt = time;
}

export function patrolDestination(s: GameState, car: VehicleState, w: WorldDefinition): Vec2 {
  const order = policeHuntOrder(s, car.id);
  if (order) return order.target;
  const evidence = s.wanted, at = evidence.lastKnown;
  const patrols = s.vehicles.filter(v => v.role === 'police' && v.driver === 'police' && v.health > 0 &&
    !v.damage?.burning && !v.flight && !v.marine);
  const slot = patrols.indexOf(car);
  const yaw = evidence.travelHeading ?? Math.atan2(at.x - car.x, car.z - at.z);
  if (evidence.phase !== 'search') {
    if (evidence.phase === 'pursuit' && slot > 0 && evidence.travelHeading !== undefined) {
      // Backup follows the observed route with room to brake behind the lead.
      // The destination is derived only from dispatch evidence, never a hidden player.
      const spacing = 12 + (slot - 1) * 8;
      const trailing = { x: at.x - Math.sin(yaw) * spacing, z: at.z + Math.cos(yaw) * spacing };
      if (clearFootSegment(trailing, at, w, 1.6)) return trailing;
    }
    return at;
  }
  const remaining = evidence.timer / (evidence.searchDuration ?? 11);
  if (slot <= 0 && remaining > 7 / 11 && Math.hypot(car.x - at.x, car.z - at.z) > 15) return at;
  const sector = Math.max(0, slot) % 4;
  const late = remaining < 4.5 / 11, reach = (late ? 29 : 18) + Math.floor(sector / 2) * 10;
  const direction = sector === 1 || sector === 2 ? -1 : 1;
  if (at.x > COUNTY_EDGE && isCountyWorld(w)) {
    const {segment, point} = nearestCountyLane(at);
    const dx = segment.b.x - segment.a.x, dz = segment.b.z - segment.a.z;
    const sign = dx * Math.sin(yaw) - dz * Math.cos(yaw) >= 0 ? 1 : -1;
    const step = direction * sign * reach / Math.hypot(dx, dz);
    return nearestCountyLane({x:point.x + dx * step, z:point.z + dz * step}).point;
  }
  const roadX = w.roads.vertical.reduce((a, x) => Math.abs(x - at.x) < Math.abs(a - at.x) ? x : a, Infinity);
  const roadZ = w.roads.horizontal.reduce((a, z) => Math.abs(z - at.z) < Math.abs(a - at.z) ? z : a, Infinity);
  const east = Math.sin(yaw) >= 0 ? 1 : -1, south = -Math.cos(yaw) >= 0 ? 1 : -1;
  const alongX = { x: at.x + east * direction * reach, z: roadZ + east * direction * 2.8 };
  const alongZ = { x: roadX - south * direction * 2.8, z: at.z + south * direction * reach };
  // Four assignments cover both directions of both streets. Mid-block and in
  // the county, the farther pair checks beyond the lead units' search areas.
  const junction = Math.abs(roadZ - at.z) < 16 && Math.abs(roadX - at.x) < 16;
  const preferX = junction ? (Math.abs(Math.sin(yaw)) > .7) !== (sector % 2 === 1) : Math.abs(roadZ - at.z) < Math.abs(roadX - at.x);
  for (const p of preferX ? [alongX, alongZ] : [alongZ, alongX])
    if (Number.isFinite(p.x) && Number.isFinite(p.z) && clearFootSegment(p, p, w, 1.6)) return p;
  return at;
}
