import bank from '../pedestrian-encounters.json';
import { WEAPONS } from '../weapon-catalog';
import { applyPlayerDamage, rayVehicle, smokeBlocksSight } from './combat';
import type { CrowdPedestrian } from './crowd';
import { actorLineOfSight } from './foot-navigation';
import type { GameEvent, GameInput, GameState, Vec2, WorldDefinition } from './types';

interface Profile {
  key: string;
  temperament: string;
  drawSeconds?: number;
  warningSeconds?: number;
  lines: Record<string, string>;
}
export const encounterCast = new Map<string, Profile>(Object.entries(bank));
type Emit = (type: GameEvent['type'], key: string, extra?: Partial<GameEvent>) => void;
export interface StreetMemory {
  pose: 'watch' | 'guard' | 'surrender' | 'draw' | 'swing';
  touches: number;
  touching: boolean;
  until: number;
  aim: number;
  covered: boolean;
  nextHit: number;
  fighting: boolean;
  shots: number;
  said: Set<string>;
}
function memory(): StreetMemory {
  return {
    pose: 'watch',
    touches: 0,
    touching: false,
    until: 0,
    aim: 0,
    covered: false,
    nextHit: 0,
    fighting: false,
    shots: 0,
    said: new Set(),
  };
}
function say(p: CrowdPedestrian, m: StreetMemory, cue: string, emit: Emit) {
  const text = encounterCast.get(p.id)?.lines[cue];
  if (!text || m.said.has(cue)) return;
  m.said.add(cue);
  emit('dialogue', 'street_reaction', { speaker: p.id, ref: cue, text, x: p.x, z: p.z });
}
export function streetLineOfSight(s: GameState, a: Vec2, b: Vec2, world: WorldDefinition) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    d = Math.hypot(dx, dz);
  return (
    actorLineOfSight(a, b, world) &&
    !smokeBlocksSight(s, a, b) &&
    !s.vehicles.some(
      (car) =>
        Math.abs(car.x - a.x) < d + 9 &&
        Math.abs(car.z - a.z) < d + 9 &&
        d > 0.01 &&
        rayVehicle(a, dx / d, dz / d, car, d),
    )
  );
}
export function aimedPedestrian(s: GameState, input: GameInput, w: WorldDefinition) {
  const weapon = s.combat.equipped;
  if (
    s.player.vehicleId ||
    input.deliberateAim === false ||
    (s.arsenal.equipped === 'unarmed' &&
      (weapon === 'unarmed' || !['hitscan', 'projectile', 'beam'].includes(WEAPONS[weapon].mode)))
  )
    return;
  const ax = input.aimX ?? 0,
    az = input.aimZ ?? 0,
    len = Math.hypot(ax, az);
  if (len < 0.35) return;
  let nearest: CrowdPedestrian | undefined,
    best = Math.min(24, (input.aimDistance ?? 24) + 0.7);
  for (const p of s.crowd) {
    if (p.health <= 0 || p.mode === 'downed') continue;
    const dx = p.x - s.player.x,
      dz = p.z - s.player.z,
      along = (dx * ax + dz * az) / len;
    if (along <= 0 || along >= best || Math.abs(dx * az - dz * ax) / len > 0.68) continue;
    nearest = p;
    best = along;
  }
  if (!nearest || !streetLineOfSight(s, s.player, nearest, w)) return;
  const blocked = s.peds.some((p) => {
    if (p.health <= 0 || ['riding', 'safe', 'downed'].includes(p.mode)) return false;
    const dx = p.x - s.player.x,
      dz = p.z - s.player.z,
      along = (dx * ax + dz * az) / len;
    return along > 0 && along < best && Math.abs(dx * az - dz * ax) / len < 0.55;
  });
  if (!blocked) return nearest;
}
function retreat(p: CrowdPedestrian, s: GameState) {
  p.panicFrom = { x: s.player.x, z: s.player.z };
  p.panicTimer = Math.max(3.5, p.panicTimer);
  p.mode = 'panic';
}
export function streetWitness(s: GameState, origin: Vec2, w: WorldDefinition, emit: Emit, exclude?: CrowdPedestrian) {
  const witness = s.crowd
    .filter(
      (p) =>
        p !== exclude &&
        p.health > 0 &&
        p.mode !== 'downed' &&
        encounterCast.get(p.id)?.lines.witness &&
        !p.encounter?.said.has('witness') &&
        Math.hypot(p.x - origin.x, p.z - origin.z) < 15,
    )
    .sort((a, b) => Math.hypot(a.x - origin.x, a.z - origin.z) - Math.hypot(b.x - origin.x, b.z - origin.z))
    .find((p) => streetLineOfSight(s, p, origin, w));
  if (witness) {
    const m = (witness.encounter ??= memory());
    m.until = s.time + 20;
    say(witness, m, 'witness', emit);
    retreat(witness, s);
  }
}
export function streetInteraction(
  s: GameState,
  p: CrowdPedestrian,
  target: CrowdPedestrian | undefined,
  motion: Vec2,
  dt: number,
  w: WorldDefinition,
  emit: Emit,
  advance: (dx: number, dz: number) => void,
): boolean {
  const profile = encounterCast.get(p.id);
  const temperament = profile?.temperament ?? (Math.sin(p.phase) > 0.75 ? 'brawler' : 'evade');
  const dx = s.player.x - p.x,
    dz = s.player.z - p.z,
    d = Math.hypot(dx, dz),
    aimed = p === target;
  if (
    s.player.vehicleId ||
    s.recoveryTimer > 0 ||
    s.player.health <= 0 ||
    d > 25 ||
    p.health <= 0 ||
    p.mode === 'downed'
  ) {
    p.encounter = undefined;
    return false;
  }
  if (!p.encounter && !aimed && d > 1.05) {
    // An idler can look at a visible gun without treating its carrier as an attacker.
    if (
      d < 3.5 &&
      p.mode === 'idle' &&
      (s.arsenal.equipped !== 'unarmed' ||
        (s.combat.equipped !== 'unarmed' && WEAPONS[s.combat.equipped].mode === 'hitscan')) &&
      dx * Math.sin(p.heading) - dz * Math.cos(p.heading) > 0 &&
      streetLineOfSight(s, p, s.player, w)
    )
      p.heading = Math.atan2(dx, -dz);
    return false;
  }
  const m = (p.encounter ??= memory()),
    now = s.time;
  if (m.until && now > m.until && !m.touching && !aimed) {
    p.encounter = undefined;
    return false;
  }
  if (p.mode === 'panic') {
    if (d > 3 && m.said.has('aim')) say(p, m, 'escape', emit);
    if (d > 5 && m.touches) m.said.add('left');
    m.fighting = false;
    m.covered = false;
    m.aim = 0;
    m.pose = 'watch';
    return false;
  }
  const face = () => {
    p.heading = Math.atan2(dx, -dz);
    p.moving = false;
    p.mode = 'idle';
    p.idleTimer = 0.3;
  };
  if(p.id==='civilian-488' && s.palace && s.palace.brandishUntil>now){
    face(); m.pose='draw'; return true;
  }
  if (m.pose==='draw' && !m.covered) m.pose='watch';
  if (aimed && (d < 3 || m.covered || dx * Math.sin(p.heading) - dz * Math.cos(p.heading) > -0.1 * d)) {
    m.aim += dt;
    if (m.aim >= 0.5) {
      face();
      m.until = now + 20;
      if (!m.covered) {
        m.fighting = false;
        m.covered = true;
        m.shots = 0;
        m.nextHit = now + Math.max(2.8, (profile?.drawSeconds ?? 0) + .3);
        m.pose = temperament === 'armed' && p.health >= 50 ? 'draw' : 'surrender';
        say(p, m, 'aim', emit);
      }
      if (m.pose === 'draw' && now >= m.nextHit) {
        m.nextHit = now + 1.5;
        m.shots++;
        emit('combat', 'weapon_fired', {
          shot: { weapon: 'sidearm', fromX: p.x, fromZ: p.z, toX: s.player.x, toZ: s.player.z, hitKind: 'flesh' },
        });
        strike(s, p, 'firearm', 14, emit);
        streetWitness(s, p, w, emit, p);
        for (const walker of s.crowd) {
          if (
            walker === p ||
            walker.health <= 0 ||
            walker.mode === 'downed' ||
            Math.hypot(walker.x - p.x, walker.z - p.z) > 24
          )
            continue;
          walker.panicFrom = { x: p.x, z: p.z };
          walker.panicTimer = 4.5;
          walker.mode = 'panic';
        }
        if (m.shots >= 2) {
          m.pose = 'watch';
          retreat(p, s);
        }
      }
      return true;
    }
  } else {
    m.aim = 0;
    if (m.covered) {
      const surrendered = m.pose === 'surrender';
      m.covered = false;
      m.pose = 'watch';
      say(p, m, 'release', emit);
      if (surrendered) retreat(p, s);
      return false;
    }
  }
  if (d > 1.55) m.touching = false;
  // Stop a deliberate forward step at the shoulder while leaving an exit sideways.
  const closing = -(dx * motion.x + dz * motion.z) / Math.max(0.001, d);
  if (d > 0.01 && d < 1 && closing > 0 && streetLineOfSight(s, p, s.player, w)) {
    const correction = Math.min(closing, 1 - d);
    s.player.x += (dx / d) * correction;
    s.player.z += (dz / d) * correction;
  }
  if (d <= 1.05 && !m.touching) {
    m.touching = true;
    if (dx * motion.x + dz * motion.z < -0.00001 && streetLineOfSight(s, p, s.player, w)) {
      m.touches++;
      m.until = now + 20;
      face();
      if(p.id==='civilian-488' && m.touches>=4 && s.palace?.phase==='watching' && !s.palace.first &&
         s.combat.equipped==='unarmed' && s.arsenal.equipped==='unarmed'){
        m.fighting=false;m.pose='draw';s.palace.brandishUntil=now+4;return true;
      }
      if (m.touches <= 2) {
        say(p, m, m.touches === 1 ? 'bump' : 'warning', emit);
        if (m.touches === 2 && temperament === 'evade') {
          retreat(p, s);
          return false;
        } else if (m.touches === 2) { m.pose = 'guard'; m.nextHit = now + (profile?.warningSeconds ?? 1.5); }
      } else if (temperament !== 'evade' && !m.fighting) {
        m.fighting = true;
        m.nextHit = Math.max(m.nextHit, now + 0.7);
        m.pose = 'swing';
        streetWitness(s, p, w, emit, p);
      }
    }
  }
  if (m.fighting) {
    if (d > 5 || p.health < 35 || !streetLineOfSight(s, p, s.player, w)) {
      m.fighting = false;
      retreat(p, s);
      return false;
    }
    face();
    m.pose = now + 0.4 >= m.nextHit ? 'swing' : 'guard';
    if (d > 1.35) {
      const step = Math.min(d - 1.2, 2.8 * dt);
      advance((dx / d) * step, (dz / d) * step);
    } else if (now >= m.nextHit) {
      strike(s, p, 'melee', 10, emit);
      m.nextHit = now + 1.4;
    }
    return true;
  }
  if (m.touches && d > 3.5 && m.pose === 'guard') {
    say(p, m, 'backoff', emit);
    m.pose = 'watch';
  }
  if (m.touches && d > 5) m.said.add('left');
  if (d < 2.8 && m.said.has('left')) say(p, m, 'recognize', emit);
  if (m.touches && now < m.until - 16 && d < 3) {
    face();
    return true;
  }
  return false;
}
function strike(s: GameState, p: CrowdPedestrian, source: 'melee' | 'firearm', amount: number, emit: Emit) {
  if (s.player.health <= 0 || s.foot.dodgeTimer > 0) return;
  const dx = s.player.x - p.x,
    dz = s.player.z - p.z,
    d = Math.hypot(dx, dz) || 1;
  const damage = applyPlayerDamage(s, amount);
  emit('combat', 'damage_impact', {
    x: s.player.x,
    z: s.player.z,
    value: damage,
    impact: {
      source,
      targetKind: 'player',
      targetId: 'player',
      instigatorId: p.id,
      damage,
      fatal: s.player.health === 0,
      strength: 0.45,
      directionX: dx / d,
      directionZ: dz / d,
    },
  });
}
