import { damageNpc, walkTo, type ActorEmit } from './actors';
import { applyPlayerDamage, hasCombatStatus } from './combat';
import { clearFootSegment } from './foot-navigation';
import { pointVehicleContact } from './vehicle-footprint';
import type { NightCast } from '../night-work';
import type { GameState, NpcState, Vec2, WorldDefinition } from './types';

interface Fighter {
  style: 'quick' | 'bruiser';
  side: number;
  step: Vec2 | null;
  stepTime: number;
  stepCooldown: number;
}
const fighters = new WeakMap<NpcState, Fighter>();
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);

export function setFightingStyle(actor: NpcState, style: NightCast['behavior']): void {
  if (style === 'quick' || style === 'bruiser')
    fighters.set(actor, {style, side: 1, step: null, stepTime: 0, stepCooldown: 0});
}

export function frozen(s: GameState, actor: NpcState): boolean {
  return actor.stunTimer > 0 || actor.health <= 0 || actor.mode === 'safe' || hasCombatStatus(s, actor.id, 'stun');
}

// Incoming direction points from the striking hand into the recipient.
function facesPunch(actor: NpcState, dx: number, dz: number): boolean {
  return -dx * Math.sin(actor.heading) + dz * Math.cos(actor.heading) > .25 * Math.hypot(dx, dz);
}
export function blocksNightPunch(s: GameState, actor: NpcState, dx: number, dz: number): boolean {
  return actor.mode === 'windup' && actor.actionTimer <= .32 && facesPunch(actor, dx, dz) &&
    fighters.get(actor)?.style === 'bruiser' && !frozen(s, actor);
}

export function canCounterPunch(s: GameState, actor: NpcState, dx: number, dz: number): boolean {
  return actor.attackCooldown === 0 && fighters.get(actor)?.style === 'bruiser' &&
    !s.player.vehicleId && distance(s.player, actor) < 2.6 && !frozen(s, actor) && facesPunch(actor, dx, dz);
}

function strike(s: GameState, enemy: NpcState, target: GameState['player'] | NpcState, heavy: boolean, emit: ActorEmit) {
  const length = Math.max(.01, distance(enemy, target));
  const dx = (target.x - enemy.x) / length, dz = (target.z - enemy.z) / length;
  if ('role' in target) {
    damageNpc(s, target, heavy ? 10 : 6, 'melee', dx, dz, .32, emit);
    return;
  }
  if (s.player.vehicleId || s.foot.dodgeTimer > 0 || s.player.damageCooldown > 0) return;
  const damage = applyPlayerDamage(s, heavy ? 14 : 8);
  s.player.damageCooldown = .55;
  emit('combat', 'damage_impact', {x:target.x, z:target.z, value:damage, impact: {
    source:'melee', targetKind:'player', targetId:'player', instigatorId:enemy.id, directionX:dx, directionZ:dz,
    damage, fatal: s.player.health <= 0, strength: heavy ? .48 : .32,
  }});
}

// Turn the shoulders toward Mara while the feet cut across her approach. Keep
// the whole step on navigable ground and try the other side beside a parked car.
function stepAside(s: GameState, enemy: NpcState, fighter: Fighter, dt: number, w: WorldDefinition): boolean {
  const range = distance(enemy, s.player);
  fighter.stepCooldown = Math.max(0, fighter.stepCooldown - dt);
  if (!fighter.step && fighter.stepCooldown === 0 && range >= 2.45 && range <= 4.4) {
    const dx = (s.player.x - enemy.x) / range, dz = (s.player.z - enemy.z) / range;
    for (const side of [fighter.side, -fighter.side]) {
      const to = { x:enemy.x + dx * .6 - dz * side * 2, z:enemy.z + dz * .6 + dx * side * 2 };
      if (!clearFootSegment(enemy, to, w) || s.vehicles.some(car => pointVehicleContact(to, .65, car))) continue;
      fighter.step = to; fighter.stepTime = .34; fighter.side = -side;
      break;
    }
    fighter.stepCooldown = 2.6;
  }
  if (!fighter.step) return false;
  enemy.mode = 'chase';
  walkTo(enemy, fighter.step, 6.8, dt, s, w, .15);
  enemy.heading = Math.atan2(s.player.x - enemy.x, -(s.player.z - enemy.z));
  fighter.stepTime -= dt;
  if (fighter.stepTime <= 0 || distance(enemy, fighter.step) < .2) fighter.step = null;
  return true;
}

export function fight(s: GameState, enemy: NpcState, escorts: NpcState[], dt: number, w: WorldDefinition, emit: ActorEmit): void {
  const fighter = fighters.get(enemy);
  if (!fighter) return;
  if (frozen(s, enemy)) { fighter.step = null; return; }
  const heavy = fighter.style === 'bruiser';
  const ally = escorts.filter(p => p.health > 0 && p.mode !== 'safe')
    .sort((a, b) => distance(enemy, a) - distance(enemy, b))[0];
  const target = ally && (s.player.vehicleId || distance(enemy, ally) + 1.8 < distance(enemy, s.player)) ? ally : s.player;
  const range = distance(enemy, target);
  if (enemy.mode === 'windup') {
    if (enemy.actionTimer > 0) return;
    const facing = ((target.x - enemy.x) * Math.sin(enemy.heading) - (target.z - enemy.z) * Math.cos(enemy.heading)) / Math.max(.05, range);
    if (range < 2.45 && facing > .15 && clearFootSegment(enemy, target, w, .05)) strike(s, enemy, target, heavy, emit);
    enemy.mode = 'chase'; enemy.attackCooldown = heavy ? 1.35 : .86;
    return;
  }
  if (!heavy && target === s.player && !s.player.vehicleId && stepAside(s, enemy, fighter, dt, w)) return;
  if (range < 1.95 && enemy.attackCooldown === 0 && clearFootSegment(enemy, target, w, .05)) {
    enemy.heading = Math.atan2(target.x - enemy.x, -(target.z - enemy.z));
    enemy.mode = 'windup'; enemy.actionTimer = heavy ? .82 : .48;
  } else {
    enemy.mode = 'chase'; walkTo(enemy, target, heavy ? 3.25 : 4.65, dt, s, w, 1.45);
  }
}
