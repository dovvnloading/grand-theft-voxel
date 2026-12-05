import { ANIMAL_SPECIES } from './animal-catalog';
import { worldCollisionIndex } from '../navigation';
import { resolveVehicleModel, vehicleSpec } from '../vehicle-catalog';
import { damageAnimal } from './animals';
import type { DamageSource, GameEvent, GameEventType, GameState, Vec2, WorldDefinition } from './types';

export type AnimalTarget = GameState['animals']['actors'][number];
type AnimalEmit = (type: GameEventType, key: string, extra?: Partial<GameEvent>) => void;
interface AnimalRayHit { distance: number; normalX: number; normalZ: number }
const EPSILON = 1e-8;

export function animalTargets(s: GameState): readonly AnimalTarget[] { return s.animals?.actors ?? []; }
export function isAnimalTarget(target: object): target is AnimalTarget { return 'speciesId' in target; }
/** County water barriers stop feet at the shore; their one-metre proxy is not ballistic cover. */
export function projectileCoverHeight(obstacle: { id: string; height: number }): number {
  if (obstacle.id.startsWith('foot-lamp-')) return 7.3;
  return obstacle.id.startsWith('deep-pool-') || obstacle.id.startsWith('tidal-channel-') ? .025 : obstacle.height;
}
/** The lamp's concrete foot blocks cars; above it, bullets meet only the narrow post. */
export function projectileCoverDimensions(obstacle: { id: string; width: number; depth: number; height: number }, fromY: number, toY = fromY): readonly [number, number] {
  return obstacle.id.startsWith('foot-lamp-') && Math.min(fromY, toY) > obstacle.height
    ? [.24, .24] : [obstacle.width, obstacle.depth];
}
export function animalBody(animal: AnimalTarget) {
  const species = ANIMAL_SPECIES[animal.speciesId];
  return { width: species.width, length: species.length, radius: species.radius,
    bottom: animal.y, top: animal.y + species.height, centerY: animal.y + species.height * .55 };
}

/** Oriented physical footprint. Rendered ears/tails never enlarge the damage body. */
export function rayAnimal(origin: Vec2, dx: number, dz: number, animal: AnimalTarget, range: number): AnimalRayHit | null {
  const body = animalBody(animal), c = Math.cos(animal.heading), n = Math.sin(animal.heading);
  const ox = origin.x - animal.x, oz = origin.z - animal.z;
  const point = [c * ox + n * oz, -n * ox + c * oz];
  const direction = [c * dx + n * dz, -n * dx + c * dz];
  const half = [body.width / 2, body.length / 2];
  let near = 0, far = range, nx = -direction[0], nz = -direction[1];
  for (let axis = 0; axis < 2; axis++) {
    if (Math.abs(direction[axis]) < EPSILON) { if (Math.abs(point[axis]) > half[axis]) return null; continue; }
    const first = (-half[axis] - point[axis]) / direction[axis], second = (half[axis] - point[axis]) / direction[axis];
    const entry = Math.min(first, second);
    if (entry > near) { near = entry; nx = axis === 0 ? -Math.sign(direction[axis]) : 0; nz = axis === 1 ? -Math.sign(direction[axis]) : 0; }
    far = Math.min(far, Math.max(first, second));
    if (near > far) return null;
  }
  return far < 0 || near > range ? null : { distance: near, normalX: c * nx - n * nz, normalZ: n * nx + c * nz };
}

function segmentBox(from: number[], to: number[], half: number[]): boolean {
  let near = 0, far = 1 - 1e-5;
  for (let axis = 0; axis < 3; axis++) {
    const delta = to[axis] - from[axis];
    if (Math.abs(delta) < EPSILON) { if (Math.abs(from[axis]) > half[axis]) return false; continue; }
    const a = (-half[axis] - from[axis]) / delta, b = (half[axis] - from[axis]) / delta;
    near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
    if (near > far) return false;
  }
  return near <= far;
}

/** Low bodies use the whole contact segment, including low walls and parked cars. */
export function clearBodyContact(s: GameState, world: WorldDefinition, from: Vec2, to: Vec2, fromY: number, toY: number,
  ignoreVehicleId?: string): boolean {
  for (const box of worldCollisionIndex(world).query(Math.min(from.x, to.x), Math.min(from.z, to.z),
    Math.max(from.x, to.x), Math.max(from.z, to.z))) {
    const height = projectileCoverHeight(box);
    const [width, depth] = projectileCoverDimensions(box, fromY, toY);
    if (segmentBox([from.x - box.x, fromY - height / 2, from.z - box.z],
      [to.x - box.x, toY - height / 2, to.z - box.z], [width / 2, height / 2, depth / 2])) return false;
  }
  for (const car of s.vehicles) {
    if (car === from || car === to || car.id === ignoreVehicleId) continue;
    const spec = vehicleSpec(car), model = resolveVehicleModel(car), bottom = car.flight?.altitude ?? 0;
    const c = Math.cos(car.heading), n = Math.sin(car.heading), middleY = bottom + model.visual.height / 2;
    const local = (p: Vec2, y: number) => [c * (p.x - car.x) + n * (p.z - car.z), y - middleY, -n * (p.x - car.x) + c * (p.z - car.z)];
    if (segmentBox(local(from, fromY), local(to, toY), [spec.width / 2, model.visual.height / 2, spec.length / 2])) return false;
  }
  return true;
}
export function clearAnimalContact(s: GameState, world: WorldDefinition, from: Vec2, animal: AnimalTarget, fromY = 1.05): boolean {
  return clearBodyContact(s, world, from, animal, fromY, animalBody(animal).centerY);
}

/** Keep manual horizontal aim; only pitch toward an actually intersected animal body. */
export function animalAimLine(s: GameState, world: WorldDefinition, origin: Vec2, dx: number, dz: number,
  range: number, height: number, pointerDistance?: number): { range: number; endHeight: number; slope: number } {
  let selected: AnimalTarget | undefined, selectedDistance = Infinity;
  const hasPointer = Number.isFinite(pointerDistance) && pointerDistance! > .1;
  for (const animal of animalTargets(s)) {
    if (animal.health <= 0) continue;
    const along = (animal.x - origin.x) * dx + (animal.z - origin.z) * dz;
    if (along <= .15 || along > range || along >= selectedDistance) continue;
    const body = animalBody(animal);
    if (hasPointer && Math.abs(along - pointerDistance!) > Math.max(.85, body.length * .7)) continue;
    if (!rayAnimal(origin, dx, dz, animal, range) || !clearBodyContact(s, world, origin, animal, height, body.centerY,
      s.player.vehicleId ?? undefined)) continue;
    selected = animal; selectedDistance = along;
  }
  if (!selected) return { range, endHeight: height, slope: 0 };
  const slope = (animalBody(selected).centerY - height) / selectedDistance;
  const limit = slope < -EPSILON ? Math.min(range, (height - .025) / -slope) : range;
  return { range: limit, endHeight: height + slope * limit, slope };
}

/** One shared impact per accepted hit, for every weapon and environment adapter. */
export function emitAnimalDamage(s: GameState, id: string, amount: number, source: DamageSource, emit: AnimalEmit,
  instigatorId = 'player', direction: Vec2 = { x: 0, z: -1 }): ReturnType<typeof damageAnimal> {
  const result = damageAnimal(s, id, amount, source, instigatorId, direction);
  if (!result) return null;
  const animal = result.animal;
  emit('combat', 'damage_impact', { x: animal.x, z: animal.z, y: animalBody(animal).centerY, value: result.damage,
    impact: { source, targetId: animal.id, targetKind: 'animal', instigatorId,
      directionX: result.directionX, directionZ: result.directionZ, damage: result.damage, fatal: result.fatal, strength: result.strength } });
  return result;
}
