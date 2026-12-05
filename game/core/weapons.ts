import { coverAimLine, coverCanFire, playerFireHeight } from './cover';
import { impactStreetProp, blastStreetProps } from './street-damage';
import { freshLoadout, snapshotLoadout, WEAPON_AMMO, WEAPONS, type Equipment, type Loadout, type WeaponId } from '../arsenal';
import { supplyLead } from '../supplies';
import { worldCollisionIndex } from '../navigation';
import { resolveVehicleModel } from '../vehicle-catalog';
import { vehicleComponentAimLine } from './vehicle-component-targeting';
import { streetPropAimLine } from './street-prop-targeting';
import { damageCivilian, type CrowdPedestrian } from './crowd';
import { damageNpc, type ActorEmit } from './actors';
import { applyPlayerDamage, clipProjectileHeight, hasCombatStatus, PROJECTILE_HEIGHT } from './combat';
import { clearWeaponLock, createWeaponLock, guideRocket, seekerLineOfSight, stepWeaponLock } from './weapon-targeting';
import { animalAimLine, animalBody, animalTargets, clearAnimalContact, clearBodyContact, emitAnimalDamage, isAnimalTarget, projectileCoverHeight, projectileCoverDimensions, type AnimalTarget } from './animal-targeting';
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
  DamageSource,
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
    bloom: 0,
    aimBlend: 0,
    hitMarker: 0,
    lock: createWeaponLock(),
  };
}
/** Inventory follows the player even when a retry restores an earlier mission position. */
export function commitInventory(s: GameState): void {
  s.checkpoint.loadout = snapshotLoadout(s.arsenal);
  s.arsenal.inventoryRevision++;
}
/** Puts the catalog weapon away the way a catalog swap does, cancelling its reload and burst. */
function holsterCatalog(s: GameState): void {
  const combat = s.combat;
  if (combat.equipped === 'unarmed') return;
  combat.equipped = 'unarmed'; combat.reloadTimer = 0; combat.reloadWeapon = null; combat.muzzleTimer = 0;
  combat.actionTimer = 0; combat.burstRemaining = 0; combat.burstWeapon = null;
  combat.bloom = 0; combat.aimBlend = 0; clearWeaponLock(combat.lock);
}
/** Draws a street weapon, or holsters the street side with 'unarmed'. Both arsenals share one
 * trigger, so every street draw (pickup, locker or key) puts the catalog weapon away first. */
export function equipWeapon(s: GameState, id: Equipment): boolean {
  if (id !== 'unarmed' && (!s.arsenal.owned.includes(id) || s.safehouse.stowed.includes(id))) return false;
  if (id !== 'unarmed') holsterCatalog(s);
  if (id === s.arsenal.equipped) return true;
  s.arsenal.equipped = id;
  s.arsenal.reloadLeft = 0;
  s.arsenal.emptyTriggerHeld = false;
  s.arsenal.kick = 0;
  s.arsenal.bloom = 0; s.arsenal.aimBlend = 0;
  clearWeaponLock(s.arsenal.lock);
  s.foot.attackTimer = 0;
  commitInventory(s);
  return true;
}
interface Hooks {
  sizes: Record<VehicleKind, { width: number; length: number }>;
  hitCar: (car: VehicleState, amount: number, dx?: number, dz?: number, source?: DamageSource, hit?: Vec2 & { y?: number }) => void;
  report: () => void;
  firearmTrace?: (weapon: WeaponId, from: Vec2 & { y?: number }, to: Vec2 & { y?: number }) => void;
  emit: ActorEmit;
}
type Target = VehicleState | NpcState | CrowdPedestrian | AnimalTarget;
type Hit = Vec2 & { length: number; nx: number; nz: number; solid: boolean; target?: Target; worldId?: string };
const surfaceOf = (target?: Target): NonNullable<ArsenalTrace['surface']> => target ? ('kind' in target ? 'metal' : 'actor') : 'stone';
const position = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
function effect(h: Hooks, at: Vec2, weapon: WeaponId, kind: WeaponEffect['kind'], traces?: ArsenalTrace[], heading?: number,
  surface?: ArsenalTrace['surface'], muzzleClearance?: number, projectileId?: number): void {
  h.emit('combat', 'weapon_' + kind, { ...position(at), y: (at as Vec2 & { y?: number }).y,
    weaponFx: { weapon, kind, traces, heading, surface, muzzleClearance, projectileId } });
}
function damage(s: GameState, w: WorldDefinition, h: Hooks, target: Target, amount: number,
  source: DamageSource = 'firearm', origin: Vec2 = s.player, strength = .5, hit?: Vec2 & { y?: number }): void {
  const before = target.health;
  const dx = target.x - origin.x, dz = target.z - origin.z, length = Math.hypot(dx, dz) || 1;
  if (isAnimalTarget(target)) {
    if (emitAnimalDamage(s, target.id, amount, source, h.emit, 'player', { x: dx / length, z: dz / length })) s.arsenal.hitMarker = .18;
    return;
  }
  if ('kind' in target) {
    h.hitCar(target, amount, dx / length, dz / length, source, hit);
    if (target.health < before) s.arsenal.hitMarker = .18;
    return;
  }
  if ('route' in target) damageCivilian(s, target, amount, source, dx, dz, strength, h.emit, 'player', w);
  else damageNpc(s, target, amount, source, dx, dz, strength, h.emit, w);
  if (target.health < before) {
    s.arsenal.hitMarker = .18;
    h.emit('combat', 'weapon_wound', { ...position(target), value: target.health === 0 ? 1 : 0 });
  }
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
function wallHit(world: WorldDefinition, from: Vec2, dx: number, dz: number, limit: number, y: number, endY = y): Hit {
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
    const span = clipProjectileHeight(y, endY, limit, 0, projectileCoverHeight(b));
    if (!span || span[0] > hit.length) continue;
    const [width, depth] = projectileCoverDimensions(b, y, endY);
    const face = slab(from.x + dx * span[0] - b.x, from.z + dz * span[0] - b.z,
      dx, dz, width, depth, Math.min(hit.length, span[1]) - span[0]);
    if (face) face.length += span[0];
    if (face && face.length <= hit.length)
      Object.assign(hit, face, { x: from.x + dx * face.length, z: from.z + dz * face.length, solid: true, worldId: b.id });
  }
  return hit;
}
function targets(s: GameState): Target[] {
  return [
    ...s.vehicles.filter((v) => v.id !== s.player.vehicleId),
    ...s.crowd.filter(p=>p.health>0),
    ...animalTargets(s).filter(animal => animal.health > 0),
    ...s.peds.filter((p) => p.health > 0 && !['riding', 'safe', 'retreat'].includes(p.mode)),
  ];
}
function trace(
  s: GameState,
  w: WorldDefinition,
  _h: Hooks,
  from: Vec2,
  dx: number,
  dz: number,
  limit: number,
  y = 1.05,
  ignore?: string,
  endY = y,
): Hit {
  let best = wallHit(w, from, dx, dz, limit, y, endY);
  for (const t of targets(s)) {
    if (t.id === ignore) continue;
    const model = 'kind' in t ? resolveVehicleModel(t) : undefined,
      body = isAnimalTarget(t) ? animalBody(t) : undefined,
      size = body ?? model?.spec ?? { width: 1.05, length: 1.05 },
      radius = Math.hypot(size.width, size.length) / 2;
    const bottom = body?.bottom ?? ('kind' in t ? t.flight?.altitude ?? 0 : 0);
    const span = clipProjectileHeight(y, endY, limit, bottom, body?.top ?? bottom + (model?.visual.height ?? 2));
    if (!span || span[0] > best.length || Math.abs(from.x - t.x) > limit + radius || Math.abs(from.z - t.z) > limit + radius) continue;
    const c = Math.cos(t.heading),
      n = Math.sin(t.heading),
      x = from.x + dx * span[0] - t.x,
      z = from.z + dz * span[0] - t.z;
    const face = slab(c * x + n * z, -n * x + c * z, c * dx + n * dz, -n * dx + c * dz,
      size.width, size.length, Math.min(best.length, span[1]) - span[0]);
    if (face) face.length += span[0];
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
  if (((a as Vec2 & { y?: number }).y ?? 0) > 3 || ((b as Vec2 & { flight?: { altitude: number } }).flight?.altitude ?? 0) > 2)
    return seekerLineOfSight(a, b, w);
  const len = distance(a, b);
  return len < 0.05 || !wallHit(w, a, (b.x - a.x) / len, (b.z - a.z) / len, Math.max(0, len - 0.05), 1).solid;
}
function burst(s: GameState, w: WorldDefinition, h: Hooks, f: Flight, direct?: Target): void {
  const radius = f.weapon === 'depth-charge' ? 9.5 : f.weapon === 'eventide' ? 10 : 7.6;
  effect(h, f, f.weapon, 'blast');
  for (const t of targets(s)) {
    const altitude = isAnimalTarget(t) ? animalBody(t).centerY : 'kind' in t ? t.flight?.altitude ?? 0 : 0;
    const r = Math.hypot(f.x - t.x, f.z - t.z, isAnimalTarget(t) || altitude > 2 || f.y > 3 ? altitude - f.y : 0);
    const receivesBlast = r < radius && (isAnimalTarget(t) ? clearAnimalContact(s, w, f, t, Math.max(.12, f.y)) : exposed(w, f, t));
    const directDamage = t === direct ? 22 : 0;
    if (!receivesBlast && !directDamage) continue;
    const strength = receivesBlast ? 1 - r / radius : 0;
    if (f.weapon === 'roman-candle') h.firearmTrace?.(f.weapon, f, t);
    // A confirmed hull impact still lands when its center is beyond the splash
    // radius or occluded. Aggregate both portions so actor immunity applies once.
    const blastDamage = receivesBlast ? WEAPONS[f.weapon].damage * (0.24 + 0.76 * strength) : 0;
    damage(s, w, h, t, blastDamage + directDamage, 'explosion', f, strength);
    if ('kind' in t) {
      t.vx += ((t.x - f.x) / Math.max(0.6, r)) * strength * 10;
      t.vz += ((t.z - f.z) / Math.max(0.6, r)) * strength * 10;
    }
  }
  const playerCar = s.vehicles.find(v => v.id === s.player.vehicleId);
  const altitude = playerCar?.flight?.altitude ?? 0;
  const self = Math.hypot(f.x - s.player.x, f.z - s.player.z, altitude > 2 || f.y > 3 ? altitude - f.y : 0);
  if (self < radius && exposed(w, f, playerCar ?? s.player)) {
    const amount = (1 - self / radius) * 32;
    const car = s.vehicles.find((v) => v.id === s.player.vehicleId);
    const dx = (s.player.x - f.x) / Math.max(.1, self), dz = (s.player.z - f.z) / Math.max(.1, self);
    if (car) h.hitCar(car, amount, dx, dz, 'explosion');
    else if (!s.foot.dodgeTimer && s.recoveryTimer <= 0) {
      const lost = applyPlayerDamage(s, amount);
      if (lost > 0) h.emit('combat', 'damage_impact', { ...position(s.player), value: lost,
        impact: { source: 'explosion', targetId: 'player', targetKind: 'player', instigatorId: 'player',
          directionX: dx, directionZ: dz, damage: lost, fatal: s.player.health <= 0, strength: 1 - self / radius } });
    }
  }
  blastStreetProps(s, w, f, radius, WEAPONS[f.weapon].damage, h.emit, 'player');
}
function advance(s: GameState, w: WorldDefinition, h: Hooks, f: Flight, dt: number): boolean {
  f.age += dt;
  if (f.phase !== 'flying') {
    f.timer -= dt;
    if (f.phase === 'well') {
      for (const car of s.vehicles) {
        if ((car.flight?.altitude ?? 0) > 3) continue;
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
  const previousY = f.y, remainingRange = Math.max(0, f.limit - f.travel);
  let horizontalScale = 1;
  if (f.weapon === 'roman-candle') {
    const climbFraction = Math.max(-1, Math.min(1, (f.vy ?? 0) / Math.max(.001, f.speed ?? 28)));
    f.speed = Math.min(remainingRange / dt, 28 * (1 + Math.min(1, f.age / .4) * .18));
    const direction = guideRocket(s, w, f, { x: f.dx, z: f.dz }, f.targetId, f.speed, f.age, dt);
    f.dx = direction.x; f.dz = direction.z; f.targetId = direction.targetId;
    if (direction.altitude !== undefined) {
      f.y = direction.altitude; f.vy = (f.y - previousY) / dt;
      horizontalScale = direction.horizontalScale ?? 1;
    } else {
      f.vy = climbFraction * f.speed; f.y += f.vy * dt;
      horizontalScale = Math.sqrt(Math.max(0, 1 - climbFraction * climbFraction));
    }
  }
  const step = Math.min(remainingRange, dt * (disc ? 32 : thrown ? 15 : well ? 19 : f.speed ?? 28));
  const t = (f.travel + step) / f.limit;
  if (thrown) f.y = (f.launchHeight ?? 1.1) * (1 - t) + (t < 0.72 ? 4.2 * Math.sin((Math.PI * t) / 0.72) : 0.9 * Math.sin((Math.PI * (t - 0.72)) / 0.28)) + 0.2;
  else if (well) f.y = 1.45 + Math.sin(t * Math.PI) * 1.7 + ((f.launchHeight ?? 1.45) - 1.45) * (1 - t);
  else if (disc) f.y += (f.vy ?? 0) * dt;
  let horizontalStep = step * horizontalScale;
  if (f.weapon === 'roman-candle' && f.y < .12) {
    const groundFraction = (previousY - .12) / Math.max(.000001, previousY - f.y);
    horizontalStep *= Math.max(0, Math.min(1, groundFraction)); f.y = .12;
  }
  if (disc && f.y < .025) {
    horizontalStep *= Math.max(0, Math.min(1, (previousY - .025) / Math.max(.000001, previousY - f.y))); f.y = .025;
  }
  const hit = trace(s, w, h, f, f.dx, f.dz, horizontalStep, f.weapon === 'roman-candle' || disc ? previousY : f.y, f.lastHit, f.y);
  if ((f.weapon === 'roman-candle' || disc) && hit.solid && horizontalStep > .000001)
    f.y = previousY + (f.y - previousY) * hit.length / horizontalStep;
  if (f.weapon === 'roman-candle') h.firearmTrace?.(f.weapon, { x: f.x, z: f.z, y: previousY }, { ...hit, y: f.y });
  const traveled = Math.max(0, hit.length - (hit.solid ? 0.06 : 0));
  f.x += f.dx * traveled;
  f.z += f.dz * traveled;
  f.travel += Math.min(remainingRange, f.weapon === 'roman-candle' ? Math.hypot(hit.length, f.y - previousY) : hit.length);
  if (disc && hit.solid) {
    if (hit.target) damage(s, w, h, hit.target, WEAPONS[f.weapon].damage, 'firearm', f, .5, { x: hit.x, z: hit.z, y: f.y });
    else if (hit.worldId) impactStreetProp(s, w, hit.worldId, { source: 'firearm', damage: WEAPONS[f.weapon].damage,
      dx: f.dx, dz: f.dz, strength: .55, instigatorId: 'player' }, h.emit);
    effect(h, f, f.weapon, 'bounce', undefined, undefined, surfaceOf(hit.target));
    if (++f.bounces > 2 || (hit.nx === 0 && hit.nz === 0)) return false;
    const dot = f.dx * hit.nx + f.dz * hit.nz;
    f.dx -= 2 * dot * hit.nx;
    f.dz -= 2 * dot * hit.nz;
    f.lastHit = hit.target?.id;
    f.x += f.dx * 0.08;
    f.z += f.dz * 0.08;
  } else if (hit.solid || f.travel >= f.limit - 0.0001 || f.weapon === 'roman-candle' && f.y <= .12 || disc && f.y <= .025) {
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
    burst(s, w, h, f, hit.target);
    return false;
  }
  return true;
}
function discharge(s: GameState, w: WorldDefinition, h: Hooks, id: WeaponId, pointerDistance?: number): void {
  const a = s.arsenal,
    spec = WEAPONS[id],
    from = position(s.player);
  const angle = Math.atan2(s.foot.aimX, -s.foot.aimZ),
    traces: ArsenalTrace[] = [];
  const projectile = id === 'dead-letter' || id === 'roman-candle' || id === 'depth-charge' || id === 'eventide';
  const sourceY = s.foot.cover?.low ? playerFireHeight(s) : id === 'roman-candle' ? PROJECTILE_HEIGHT : projectile ? 1.1 : 1.05;
  const targetPitch = id === 'depth-charge' || id === 'eventide' || id === 'roman-candle' && a.lock.locked ? { range: spec.range, endHeight: sourceY, slope: 0 }
    : vehicleComponentAimLine(s, w, from, Math.sin(angle), -Math.cos(angle), spec.range, sourceY, pointerDistance,
      (() => { const animal = animalAimLine(s, w, from, Math.sin(angle), -Math.cos(angle), spec.range, sourceY, pointerDistance);
        return s.foot.cover?.low && !animal.slope ? coverAimLine(s, Math.sin(angle), -Math.cos(angle), spec.range, pointerDistance) : animal; })());
  const pitch = projectile ? targetPitch : streetPropAimLine(w, from, Math.sin(angle), -Math.cos(angle), spec.range, sourceY,
    pointerDistance, targetPitch, line => {
      const hit = trace(s, w, h, from, Math.sin(angle), -Math.cos(angle), line.range, sourceY, undefined, line.endHeight);
      return { distance: hit.length, body: !!hit.target, worldId: hit.worldId };
    });
  if (projectile && a.flights.length >= 24) { a.cooldown = .15; return; }
  const clearanceY = s.foot.cover?.low ? sourceY : id === 'roman-candle' ? PROJECTILE_HEIGHT : 1.05;
  const muzzleClearance = trace(s, w, h, from, Math.sin(angle), -Math.cos(angle), 2.5,
    clearanceY, undefined, clearanceY + pitch.slope * 2.5).length;
  a.loaded[id]--;
  a.shots++;
  commitInventory(s);
  a.cooldown = Math.max(-1 / 20, a.cooldown) + spec.cycle;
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
      y: sourceY,
      ...(s.foot.cover?.low ? { launchHeight: sourceY } : {}),
      ...(pitch.slope ? { vy: id === 'dead-letter' ? pitch.slope * 32 : pitch.slope * 28 / Math.hypot(1, pitch.slope) } : {}),
      age: 0,
      travel: 0,
      limit,
      bounces: 0,
      phase: 'flying',
      timer: 0,
      targetId: id === 'roman-candle' && a.lock.locked ? a.lock.targetId ?? undefined : undefined,
    });
    if (id === 'roman-candle') clearWeaponLock(a.lock);
  } else {
    const hits = new Map<Target, { amount: number; hit?: Vec2 & { y?: number } }>(),
      rays = id === 'coachlight' ? 7 : 1;
    const propHits = new Map<string, { amount: number; dx: number; dz: number }>();
    const vehicleHits: { target: VehicleState; hit: Vec2 & { y?: number }; amount: number }[] = [];
    for (let i = 0; i < rays; i++) {
      const baseSpread =
        rays > 1 ? (i - 3) * 0.062 + Math.sin(a.shots * 1.5 + i) * 0.012 : id === 'switchback' ? Math.sin(a.shots * 2.51) * 0.047 : 0;
      const spread = baseSpread * (1 - a.aimBlend * .3) * (1 + a.bloom * .65 + (s.player.moving ? .4 : 0));
      const hit = trace(s, w, h, from, Math.sin(angle + spread), -Math.cos(angle + spread), pitch.range, sourceY, undefined, pitch.endHeight);
      const traceFrom = pitch.slope ? { ...from, y: sourceY } : from;
      const traceTo = pitch.slope ? { ...position(hit), y: sourceY + pitch.slope * hit.length } : position(hit);
      h.firearmTrace?.(id, traceFrom, traceTo);
      traces.push({ from: traceFrom, to: traceTo, hit: hit.solid,
        surface: hit.solid ? surfaceOf(hit.target) : undefined, normal: hit.solid ? { x: hit.nx, z: hit.nz } : undefined });
      if (hit.target && 'kind' in hit.target && id !== 'relay') {
        vehicleHits.push({ target: hit.target, amount: spec.damage, hit: { x: hit.x, z: hit.z, y: sourceY + pitch.slope * hit.length } });
      } else if (hit.target) {
        const previous = hits.get(hit.target);
        hits.set(hit.target, { amount: (previous?.amount ?? 0) + spec.damage,
          hit: previous?.hit ?? { x: hit.x, z: hit.z, y: sourceY + pitch.slope * hit.length } });
      } else if (hit.worldId) {
        const previous = propHits.get(hit.worldId);
        propHits.set(hit.worldId, { amount: (previous?.amount ?? 0) + spec.damage,
          dx: Math.sin(angle + spread), dz: -Math.cos(angle + spread) });
      }
      if (id === 'relay' && hit.target) {
        let last = hit.target;
        for (let j = 0; j < 2; j++) {
          const next = targets(s)
            .filter((t) => t.health > 0 && !hits.has(t) && (!('kind' in t) || (t.flight?.altitude ?? 0) < 2)
              && distance(last, t) < 10 && (isAnimalTarget(t) || isAnimalTarget(last) ? clearBodyContact(s, w, last, t,
                isAnimalTarget(last) ? animalBody(last).centerY : 1.05,
                isAnimalTarget(t) ? animalBody(t).centerY : 1.05) : exposed(w, last, t)))
            .sort((a, b) => distance(last, a) - distance(last, b))[0];
          if (!next) break;
          traces.push({ from: isAnimalTarget(last) ? { ...position(last), y: animalBody(last).centerY } : position(last),
            to: isAnimalTarget(next) ? { ...position(next), y: animalBody(next).centerY } : position(next), hit: true, surface: surfaceOf(next) });
          hits.set(next, { amount: spec.damage * (0.72 - j * 0.19) });
          last = next;
        }
      }
    }
    for (const [target, hit] of hits) damage(s, w, h, target, hit.amount, id === 'relay' ? 'electric' : 'firearm', from, .5, hit.hit);
    for (const hit of vehicleHits) damage(s, w, h, hit.target, hit.amount, 'firearm', from, .5, hit.hit);
    for (const [propId, hit] of propHits) impactStreetProp(s, w, propId, {
      source: id === 'relay' ? 'electric' : 'firearm', damage: hit.amount,
      dx: hit.dx, dz: hit.dz, strength: id === 'coachlight' ? .8 : .45, instigatorId: 'player',
    }, h.emit);
  }
  a.bloom = Math.min(1, a.bloom + (id === 'switchback' ? .12 : id === 'coachlight' ? .36 : .22));
  effect(h, s.foot.cover?.low ? { ...from, y: sourceY } as Vec2 : from, id, 'shot', traces, angle, undefined, muzzleClearance, projectile ? a.shots : undefined);
  h.report();
}
export function stepArsenal(s: GameState, input: GameInput, dt: number, w: WorldDefinition, h: Hooks): void {
  if (!Number.isFinite(dt) || dt <= 0) return;
  dt = Math.min(dt, 1 / 20);
  const a = s.arsenal,
    id = a.equipped;
  a.lock ??= createWeaponLock();
  a.bloom = Math.max(0, (Number.isFinite(a.bloom) ? a.bloom : 0) - dt * (input.deliberateAim ? 1.15 : .78));
  const aimBlend = Number.isFinite(a.aimBlend) ? a.aimBlend : 0;
  a.aimBlend = aimBlend + ((input.deliberateAim ? 1 : 0) - aimBlend) * (1 - Math.exp(-dt * 12));
  a.hitMarker = Math.max(0, (a.hitMarker ?? 0) - dt);
  if (!input.attack) a.emptyTriggerHeld = false;
  a.aiming = Math.hypot(input.aimX ?? 0, input.aimZ ?? 0) > 0.12 || !!input.attack;
  const hadCooldown = a.cooldown > 0;
  a.cooldown = Math.max(-dt, a.cooldown - dt);
  a.kick = Math.max(0, a.kick - dt * 5.8);
  if (a.flights.length) a.flights = a.flights.filter((f) => advance(s, w, h, f, dt));
  if (id === 'unarmed') {
    a.aimDistance = 2.8;
    clearWeaponLock(a.lock);
    return;
  }
  if (s.player.health <= 0 || s.recoveryTimer > 0) {
    a.reloadLeft = 0; a.aimBlend = 0; clearWeaponLock(a.lock); return;
  }
  const blocked = s.player.health <= 0 || s.recoveryTimer > 0 || s.foot.dodgeTimer > 0 || hasCombatStatus(s, 'player', 'stun')
    || !!s.vehicles.find(car => car.id === s.player.vehicleId)?.flight
    || !!s.player.vehicleId && !WEAPONS[id].oneHanded || input.weaponSlot !== undefined || !!input.weaponCycle;
  const aimLength = Math.hypot(s.foot.aimX, s.foot.aimZ);
  const direction = aimLength > .001 ? { x: s.foot.aimX / aimLength, z: s.foot.aimZ / aimLength }
    : { x: Math.sin(s.player.heading), z: -Math.cos(s.player.heading) };
  const seeking = id === 'roman-candle' && !!input.deliberateAim && !blocked && a.reloadLeft <= 0 && a.loaded[id] > 0;
  const lockChange = stepWeaponLock(s, w, a.lock, direction, WEAPONS[id].range, dt, seeking);
  if (lockChange.acquired || lockChange.lost && seeking) h.emit('combat', lockChange.acquired ? 'weapon_lock_acquired' : 'weapon_lock_lost',
    { ref: lockChange.targetId ?? undefined, x: a.lock.x, z: a.lock.z });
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
  if (blocked) return;
  if ((input.reload || (a.loaded[id] === 0 && a.cooldown <= 0)) && a.loaded[id] < WEAPONS[id].capacity && a.reserve[WEAPON_AMMO[id]] > 0) {
    a.reloadLeft = WEAPONS[id].refill;
    clearWeaponLock(a.lock);
    effect(h, s.player, id, 'reload');
    return;
  }
  if (input.attack && a.cooldown <= 0 && coverCanFire(s)) {
    if (a.loaded[id] > 0) {
      a.emptyTriggerHeld = false;
      if (!hadCooldown) a.cooldown = 0;
      discharge(s, w, h, id, input.aimDistance);
    } else if (!a.emptyTriggerHeld) {
      a.emptyTriggerHeld = true;
      h.emit('combat', 'weapon_empty', { text: supplyLead(s, id).text });
    }
  }
}
