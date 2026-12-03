import { freshLoadout, snapshotLoadout, WEAPON_AMMO, WEAPONS, type Equipment, type Loadout, type WeaponId } from '../arsenal';
import { supplyLead } from '../supplies';
import { worldCollisionIndex } from '../navigation';
import { damageCivilian, type CrowdPedestrian } from './crowd';
import { damageGuard, damageNpc, type ActorEmit } from './actors';
import type {
  ArsenalState,
  Flight,
  GameInput,
  GameState,
  NpcState,
  ArsenalTrace,
  Vec2,
  VehicleKind,
  VehicleState,
  WeaponEffect,
  WorldDefinition,
} from './types';

export function createArsenal(loadout: Loadout = freshLoadout()): ArsenalState {
  return {
    ...snapshotLoadout(loadout),
    inventoryRevision: 0,
    emptyTriggerHeld: false,
    aiming: false,
    aimDistance: 2.8,
    cooldown: 0,
    reloadLeft: 0,
    kick: 0,
    shots: 0,
    flights: [],
  };
}
/** Inventory follows the player even when a retry restores an earlier mission position. */
export function commitInventory(s: GameState): void {
  s.checkpoint.loadout = snapshotLoadout(s.arsenal);
  s.arsenal.inventoryRevision++;
}
export function equipWeapon(s: GameState, id: Equipment): boolean {
  if (id !== 'unarmed' && (!s.arsenal.owned.includes(id) || s.safehouse.stowed.includes(id))) return false;
  if (id === s.arsenal.equipped) return true;
  s.arsenal.equipped = id;
  s.arsenal.reloadLeft = 0;
  s.arsenal.emptyTriggerHeld = false;
  s.arsenal.kick = 0;
  s.foot.attackTimer = 0;
  commitInventory(s);
  return true;
}
interface Hooks {
  sizes: Record<VehicleKind, { width: number; length: number }>;
  hitCar: (car: VehicleState, amount: number) => void;
  report: () => void;
  firearmTrace?: (weapon: WeaponId, from: Vec2, to: Vec2) => void;
  emit: ActorEmit;
}
type Target = VehicleState | NpcState | CrowdPedestrian;
type Hit = Vec2 & { length: number; nx: number; nz: number; solid: boolean; target?: Target };
const surfaceOf = (target?: Target): NonNullable<ArsenalTrace['surface']> => target ? ('kind' in target ? 'metal' : 'actor') : 'stone';
const position = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
function effect(h: Hooks, at: Vec2, weapon: WeaponId, kind: WeaponEffect['kind'], traces?: ArsenalTrace[], heading?: number, surface?: ArsenalTrace['surface']): void {
  h.emit('combat', 'weapon_' + kind, { ...position(at), weaponFx: { weapon, kind, traces, heading, surface } });
}
function damage(s: GameState, w: WorldDefinition, h: Hooks, target: Target, amount: number): void {
  if ('kind' in target) { h.hitCar(target, amount); return; }
  const before = target.health;
  if ('route' in target) damageCivilian(s, target, amount, 'firearm', target.x-s.player.x, target.z-s.player.z, .5, h.emit, 'player', w);
  else if (target.role === 'guard') damageGuard(s, target, amount, h.emit, true, w);
  else damageNpc(s, target, amount, 'firearm', target.x - s.player.x, target.z - s.player.z, .5, h.emit, w);
  if (target.health < before) h.emit('combat', 'weapon_wound', { ...position(target), value: target.health === 0 ? 1 : 0 });
}

/** Entry distance and outward face normal in the collider's local frame. */
function slab(x: number, z: number, dx: number, dz: number, w: number, d: number, limit: number) {
  let near = 0,
    far = limit,
    nx = 0,
    nz = 0;
  for (const axis of [0, 1]) {
    const v = axis ? dz : dx,
      p = axis ? z : x,
      half = (axis ? d : w) / 2;
    if (Math.abs(v) < 0.00001) {
      if (Math.abs(p) > half) return;
      continue;
    }
    const a = (-half - p) / v,
      b = (half - p) / v,
      entry = Math.min(a, b);
    if (entry > near) {
      near = entry;
      nx = axis ? 0 : -Math.sign(v);
      nz = axis ? -Math.sign(v) : 0;
    }
    far = Math.min(far, Math.max(a, b));
    if (near > far) return;
  }
  return { length: near, nx, nz };
}
function wallHit(world: WorldDefinition, from: Vec2, dx: number, dz: number, limit: number, y: number): Hit {
  const { minX, maxX, minZ, maxZ } = world.bounds;
  const bx = dx > 0.00001 ? (maxX - from.x) / dx : dx < -0.00001 ? (minX - from.x) / dx : Infinity;
  const bz = dz > 0.00001 ? (maxZ - from.z) / dz : dz < -0.00001 ? (minZ - from.z) / dz : Infinity;
  const length = Math.max(0, Math.min(limit, bx, bz));
  const hit = {
    x: from.x + dx * length,
    z: from.z + dz * length,
    length,
    nx: bx < bz ? -Math.sign(dx) : 0,
    nz: bz <= bx ? -Math.sign(dz) : 0,
    solid: length < limit,
  };
  const boxes = worldCollisionIndex(world).query(
    Math.min(from.x, hit.x),
    Math.min(from.z, hit.z),
    Math.max(from.x, hit.x),
    Math.max(from.z, hit.z),
  );
  for (const b of boxes) {
    if (b.height < y) continue;
    const face = slab(from.x - b.x, from.z - b.z, dx, dz, b.width, b.depth, hit.length);
    if (face && face.length <= hit.length)
      Object.assign(hit, face, { x: from.x + dx * face.length, z: from.z + dz * face.length, solid: true });
  }
  return hit;
}
function targets(s: GameState): Target[] {
  return [
    ...s.vehicles.filter((v) => v.id !== s.player.vehicleId),
    ...s.crowd.filter(p=>p.health>0),
    ...s.peds.filter((p) => p.health > 0 && !['riding', 'safe', 'retreat'].includes(p.mode)),
  ];
}
function trace(
  s: GameState,
  w: WorldDefinition,
  h: Hooks,
  from: Vec2,
  dx: number,
  dz: number,
  limit: number,
  y = 1.05,
  ignore?: string,
): Hit {
  let best = wallHit(w, from, dx, dz, limit, y);
  for (const t of targets(s)) {
    if (t.id === ignore || Math.abs(from.x - t.x) > limit + 4 || Math.abs(from.z - t.z) > limit + 4) continue;
    const car = 'kind' in t,
      c = Math.cos(t.heading),
      n = Math.sin(t.heading);
    if (y > (car && t.kind === 'van' ? 2.7 : 2.0)) continue;
    const size = car ? h.sizes[t.kind] : { width: 1.05, length: 1.05 },
      x = from.x - t.x,
      z = from.z - t.z;
    const face = slab(c * x + n * z, -n * x + c * z, c * dx + n * dz, -n * dx + c * dz, size.width, size.length, best.length);
    if (face && face.length < best.length)
      best = {
        x: from.x + dx * face.length,
        z: from.z + dz * face.length,
        length: face.length,
        nx: c * face.nx - n * face.nz,
        nz: n * face.nx + c * face.nz,
        solid: true,
        target: t,
      };
  }
  return best;
}
function exposed(w: WorldDefinition, a: Vec2, b: Vec2): boolean {
  const len = distance(a, b);
  return len < 0.05 || !wallHit(w, a, (b.x - a.x) / len, (b.z - a.z) / len, Math.max(0, len - 0.05), 1).solid;
}
function burst(s: GameState, w: WorldDefinition, h: Hooks, f: Flight): void {
  const radius = f.weapon === 'depth-charge' ? 9.5 : f.weapon === 'eventide' ? 10 : 7.6;
  effect(h, f, f.weapon, 'blast');
  for (const t of targets(s)) {
    const r = distance(f, t);
    if (r >= radius || !exposed(w, f, t)) continue;
    const strength = 1 - r / radius;
    if (f.weapon === 'roman-candle') h.firearmTrace?.(f.weapon, f, t);
    damage(s, w, h, t, WEAPONS[f.weapon].damage * (0.24 + 0.76 * strength));
    if ('kind' in t) {
      t.vx += ((t.x - f.x) / Math.max(0.6, r)) * strength * 10;
      t.vz += ((t.z - f.z) / Math.max(0.6, r)) * strength * 10;
    }
  }
  const self = distance(f, s.player);
  if (self < radius && exposed(w, f, s.player)) {
    const amount = (1 - self / radius) * 32;
    const car = s.vehicles.find((v) => v.id === s.player.vehicleId);
    if (car) h.hitCar(car, amount);
    else if (!s.foot.dodgeTimer) s.player.health = Math.max(0, s.player.health - amount);
  }
}
function advance(s: GameState, w: WorldDefinition, h: Hooks, f: Flight, dt: number): boolean {
  f.age += dt;
  if (f.phase !== 'flying') {
    f.timer -= dt;
    if (f.phase === 'well') {
      for (const car of s.vehicles) {
        const r = distance(car, f);
        if (r > 0.65 && r < 13 && exposed(w, f, car)) {
          const pull = (dt * 26 * (1 - r / 13)) / r;
          car.vx += (f.x - car.x) * pull;
          car.vz += (f.z - car.z) * pull;
        }
      }
    }
    if (f.timer <= 0) {
      burst(s, w, h, f);
      return false;
    }
    return true;
  }
  const thrown = f.weapon === 'depth-charge',
    well = f.weapon === 'eventide',
    disc = f.weapon === 'dead-letter';
  const step = Math.min(f.limit - f.travel, dt * (disc ? 32 : thrown ? 15 : well ? 19 : 28));
  const t = (f.travel + step) / f.limit;
  if (thrown) f.y = 1.1 * (1 - t) + (t < 0.72 ? 4.2 * Math.sin((Math.PI * t) / 0.72) : 0.9 * Math.sin((Math.PI * (t - 0.72)) / 0.28)) + 0.2;
  else if (well) f.y = 1.45 + Math.sin(t * Math.PI) * 1.7;
  const hit = trace(s, w, h, f, f.dx, f.dz, step, f.y, f.lastHit);
  if (f.weapon === 'roman-candle') h.firearmTrace?.(f.weapon, f, hit);
  const traveled = Math.max(0, hit.length - (hit.solid ? 0.06 : 0));
  f.x += f.dx * traveled;
  f.z += f.dz * traveled;
  f.travel += hit.length;
  if (disc && hit.solid) {
    if (hit.target) damage(s, w, h, hit.target, WEAPONS[f.weapon].damage);
    effect(h, f, f.weapon, 'bounce', undefined, undefined, surfaceOf(hit.target));
    if (++f.bounces > 2 || (hit.nx === 0 && hit.nz === 0)) return false;
    const dot = f.dx * hit.nx + f.dz * hit.nz;
    f.dx -= 2 * dot * hit.nx;
    f.dz -= 2 * dot * hit.nz;
    f.lastHit = hit.target?.id;
    f.x += f.dx * 0.08;
    f.z += f.dz * 0.08;
  } else if (hit.solid || f.travel >= f.limit - 0.0001) {
    if (disc) {
      effect(h, f, f.weapon, 'impact');
      return false;
    }
    if (thrown || well) {
      f.phase = well ? 'well' : 'waiting';
      f.y = well ? 1.65 : 0.23;
      f.timer = well ? 1.22 : 0.87;
      effect(h, f, f.weapon, well ? 'well' : 'bounce');
      return true;
    }
    if (hit.target) damage(s, w, h, hit.target, 22);
    burst(s, w, h, f);
    return false;
  }
  return true;
}
function discharge(s: GameState, w: WorldDefinition, h: Hooks, id: WeaponId): void {
  const a = s.arsenal,
    spec = WEAPONS[id],
    from = position(s.player);
  const angle = Math.atan2(s.foot.aimX, -s.foot.aimZ),
    traces: ArsenalTrace[] = [];
  a.loaded[id]--;
  a.shots++;
  commitInventory(s);
  a.cooldown = spec.cycle;
  a.kick = 1;
  if (id === 'dead-letter' || id === 'roman-candle' || id === 'depth-charge' || id === 'eventide') {
    const aimed = id === 'depth-charge' || id === 'eventide';
    const limit = aimed ? Math.max(3, a.aimDistance) : spec.range;
    a.flights.push({
      ...from,
      id: a.shots,
      weapon: id,
      dx: Math.sin(angle),
      dz: -Math.cos(angle),
      y: 1.1,
      age: 0,
      travel: 0,
      limit,
      bounces: 0,
      phase: 'flying',
      timer: 0,
    });
  } else {
    const hits = new Map<Target, number>(),
      rays = id === 'coachlight' ? 7 : 1;
    for (let i = 0; i < rays; i++) {
      const spread =
        rays > 1 ? (i - 3) * 0.062 + Math.sin(a.shots * 1.5 + i) * 0.012 : id === 'switchback' ? Math.sin(a.shots * 2.51) * 0.047 : 0;
      const hit = trace(s, w, h, from, Math.sin(angle + spread), -Math.cos(angle + spread), spec.range);
      h.firearmTrace?.(id, from, hit);
      traces.push({ from, to: position(hit), hit: hit.solid,
        surface: hit.solid ? surfaceOf(hit.target) : undefined, normal: hit.solid ? { x: hit.nx, z: hit.nz } : undefined });
      if (hit.target) hits.set(hit.target, (hits.get(hit.target) ?? 0) + spec.damage);
      if (id === 'relay' && hit.target) {
        let last = hit.target;
        for (let j = 0; j < 2; j++) {
          const next = targets(s)
            .filter((t) => t.health > 0 && !hits.has(t) && distance(last, t) < 10 && exposed(w, last, t))
            .sort((a, b) => distance(last, a) - distance(last, b))[0];
          if (!next) break;
          traces.push({ from: position(last), to: position(next), hit: true, surface: surfaceOf(next) });
          hits.set(next, spec.damage * (0.72 - j * 0.19));
          last = next;
        }
      }
    }
    for (const [target, amount] of hits) damage(s, w, h, target, amount);
  }
  effect(h, from, id, 'shot', traces, angle);
  h.report();
}
export function stepArsenal(s: GameState, input: GameInput, dt: number, w: WorldDefinition, h: Hooks): void {
  const a = s.arsenal,
    id = a.equipped;
  if (!input.attack) a.emptyTriggerHeld = false;
  a.aiming = Math.hypot(input.aimX ?? 0, input.aimZ ?? 0) > 0.12 || !!input.attack;
  a.cooldown = Math.max(0, a.cooldown - dt);
  a.kick = Math.max(0, a.kick - dt * 5.8);
  if (a.flights.length) a.flights = a.flights.filter((f) => advance(s, w, h, f, dt));
  if (id === 'unarmed') {
    a.aimDistance = 2.8;
    return;
  }
  const range = WEAPONS[id].range;
  const pointerRange = input.aimDistance;
  a.aimDistance =
    typeof pointerRange === 'number' && Number.isFinite(pointerRange)
      ? Math.max(0.5, Math.min(range, pointerRange))
      : id === 'depth-charge' || id === 'eventide'
        ? range
        : Math.min(14, range);
  if (a.reloadLeft > 0) {
    a.reloadLeft = Math.max(0, a.reloadLeft - dt);
    if (!a.reloadLeft) {
      const ammo = WEAPON_AMMO[id], rounds = Math.min(WEAPONS[id].capacity - a.loaded[id], a.reserve[ammo]);
      a.loaded[id] += rounds;
      a.reserve[ammo] -= rounds;
      commitInventory(s);
    }
    return;
  }
  if ((s.player.vehicleId && !WEAPONS[id].oneHanded) || s.foot.dodgeTimer > 0) return;
  if ((input.reload || (a.loaded[id] === 0 && !a.cooldown)) && a.loaded[id] < WEAPONS[id].capacity && a.reserve[WEAPON_AMMO[id]] > 0) {
    a.reloadLeft = WEAPONS[id].refill;
    effect(h, s.player, id, 'reload');
    return;
  }
  if (input.attack && !a.cooldown) {
    if (a.loaded[id] > 0) {
      a.emptyTriggerHeld = false;
      discharge(s, w, h, id);
    } else if (!a.emptyTriggerHeld) {
      a.emptyTriggerHeld = true;
      h.emit('combat', 'weapon_empty', { text: supplyLead(s, id).text });
    }
  }
}
