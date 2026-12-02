import { clearFootSegment } from './foot-navigation';
import { hearsAt, streetLineOfSight } from './street-senses';
import { pointVehicleContact } from './vehicle-footprint';
import { hasCombatStatus } from './combat';
import { recognizedOpponent } from './street-memory';
import type { GameState, NpcState, Vec2, WorldDefinition } from './types';

export interface EnemyAttention {
  cue: 'sight' | 'sound' | 'call';
  action: 'track' | 'circle' | 'investigate' | 'scan';
  subject?: string;
  observedAt: number;
  calledAt: number;
  bearing: number;
  stop: number;
  dwell: number;
  waypoint?: Vec2;
}

const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const bearing = (a: Vec2, b: Vec2) => Math.atan2(b.x - a.x, a.z - b.z);
const point = (p: Vec2) => ({ x: p.x, z: p.z });
function attention(actor: NpcState): EnemyAttention {
  return actor.attention ??= { cue: 'sound', action: 'investigate', observedAt: -100, calledAt: -100,
    bearing: actor.heading, stop: 0, dwell: 0 };
}

export function seesOpponent(actor: NpcState, target: Vec2, s: GameState, w: WorldDefinition, range: number, halfAngle: number) {
  const d = gap(actor, target);
  if (d > range) return false;
  const facing = (target.x - actor.x) * Math.sin(actor.heading) - (target.z - actor.z) * Math.cos(actor.heading);
  return (d < 2.5 || facing > Math.cos(halfAngle) * d) && streetLineOfSight(s, actor, target, w);
}

export function hearOpponent(actor: NpcState, at: Vec2, now: number, cue: 'sound' | 'call') {
  const mind = attention(actor);
  if (mind.cue === 'sight' && now - mind.observedAt < .35) return;
  if (cue === 'call' && actor.searchTimer > 0 && now - mind.observedAt < 1.6) return;
  mind.bearing = bearing(actor, at);
  mind.cue = cue; mind.action = 'investigate'; mind.subject = undefined;
  mind.observedAt = now; mind.stop = 0; mind.dwell = 0; mind.waypoint = undefined;
  actor.lastKnown = point(at); actor.searchTimer = cue === 'call' ? 5 : 7;
}

export function seeOpponent(actor: NpcState, target: Vec2, subject: string, s: GameState, w: WorldDefinition, canCall: boolean) {
  const mind = attention(actor);
  const familiar = subject === 'player' && recognizedOpponent(s,actor);
  if (mind.subject === subject && mind.cue === 'sight' && gap(actor.lastKnown, target) > .012)
    mind.bearing = bearing(actor.lastKnown, target);
  else if (mind.subject !== subject) mind.bearing = bearing(actor, target);
  mind.cue = 'sight'; mind.subject = subject; mind.observedAt = s.time; mind.action = 'track';
  mind.stop = 0; mind.dwell = 0; mind.waypoint = undefined;
  actor.lastKnown = point(target); actor.searchTimer = familiar ? 14 : 9;
  if ((!canCall && !familiar) || s.time - mind.calledAt < 2.8) return;
  mind.calledAt = s.time;
  for (const ally of s.peds) {
    if (ally === actor || ally.role !== actor.role || ally.health <= 0 ||
      ['safe', 'riding', 'downed', 'retreat', 'windup', 'stunned'].includes(ally.mode) ||
      hasCombatStatus(s, ally.id, 'stun') || !hearsAt(ally, actor, 24, w)) continue;
    hearOpponent(ally, actor.lastKnown, s.time, 'call');
    if (ally.role === 'guard' && ally.mode === 'patrol') ally.mode = 'suspicious';
  }
}

/** Look where the subject went, then check alternate directions. Only new evidence moves lastKnown. */
export function searchWaypoint(actor: NpcState, s: GameState, w: WorldDefinition, dt: number): Vec2 | undefined {
  const mind = attention(actor);
  if (actor.searchTimer <= 0) return;
  if (!mind.waypoint) {
    mind.waypoint = actor.lastKnown;
    if (mind.stop > 0) {
      let parity = 0;
      for (const c of actor.id) parity ^= c.charCodeAt(0);
      const side = parity & 1 ? 1 : -1;
      const turn = mind.stop === 1 ? 0 : mind.stop % 2 === 0 ? side * 1.45 : -side * 1.45;
      for (const angle of [turn, turn + side * .72, turn - side * .72, Math.PI]) {
        const yaw = mind.bearing + angle;
        const p = { x: actor.lastKnown.x + Math.sin(yaw) * 4.2, z: actor.lastKnown.z - Math.cos(yaw) * 4.2 };
        if (clearFootSegment(actor.lastKnown, p, w) && !s.vehicles.some(car => pointVehicleContact(p, .6, car))) {
          mind.waypoint = p; break;
        }
      }
    }
  }
  if (gap(actor, mind.waypoint) > .65) { mind.action = 'investigate'; return mind.waypoint; }
  mind.action = 'scan'; mind.dwell += dt;
  const look = mind.bearing + Math.sin(mind.dwell * 4.4 + mind.stop * 1.8) * 1.25;
  const turn = Math.atan2(Math.sin(look - actor.heading), Math.cos(look - actor.heading));
  actor.heading += Math.max(-dt * 3.2, Math.min(dt * 3.2, turn));
  if (mind.dwell >= 1.05) { mind.stop++; mind.dwell = 0; mind.waypoint = undefined; }
}

/** When two opponents contest the same target, the free partner keeps a distinct place in the scene. */
export function partnerPosition(actor: NpcState, target: Vec2, subject: string, s: GameState, w: WorldDefinition): Vec2 | undefined {
  const mine = gap(actor, target);
  if (mine > 12) return;
  const lead = s.peds.find(ally => ally !== actor && ally.role === actor.role && ally.health > 0 &&
    (ally.mode === 'windup' || ally.mode === 'chase') && ally.attention?.subject === subject &&
    ally.attention.cue === 'sight' && s.time - ally.attention.observedAt < .5 && gap(ally, target) < 6 &&
    (ally.mode === 'windup' || ally.attackCooldown < .15 && (actor.attackCooldown > .15 ||
      gap(ally, target) < mine - .25 || Math.abs(gap(ally, target) - mine) <= .25 && ally.id < actor.id)));
  if (!lead) return;
  const yaw = bearing(target, lead), preferred = actor.id < lead.id ? -1 : 1;
  for (const side of [preferred, -preferred]) {
    const p = { x: target.x + Math.sin(yaw + side * 1.65) * 3.25, z: target.z - Math.cos(yaw + side * 1.65) * 3.25 };
    if (clearFootSegment(actor, p, w) && !s.vehicles.some(car => pointVehicleContact(p, .6, car))) {
      attention(actor).action = 'circle'; return p;
    }
  }
  // A narrow doorway has room for one. The other waits for an opening.
  attention(actor).action = 'circle';
  return actor;
}
