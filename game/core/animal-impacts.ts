import { resolveVehicleModel } from '../vehicle-catalog';
import { ANIMAL_SPECIES } from './animal-catalog';
import { clearAnimalContact, emitAnimalDamage } from './animal-targeting';
import { sweptVehiclePedestrianContact } from './pedestrian-impact';
import { distanceToVehicle } from './vehicle-footprint';
import type { GameEvent, GameState, VehicleState, WorldDefinition } from './types';

type Emit = (type: GameEvent['type'], key: string, extra?: Partial<GameEvent>) => void;
const contactTimes = new WeakMap<GameState, Map<string, number>>();

/** The same swept footprint used by pedestrians, with each animal's actual
 * height. The cooldown belongs to a contact, never to the renderer or a mesh. */
export function stepAnimalVehicleContacts(s: GameState, dt: number, world: WorldDefinition, emit: Emit): void {
  if (!Number.isFinite(dt) || dt <= 0) return;
  let cooldowns = contactTimes.get(s);
  if (!cooldowns) { cooldowns = new Map(); contactTimes.set(s, cooldowns); }
  const localCars = s.vehicles.filter(car => Math.abs(car.x - s.player.x) < 125 && Math.abs(car.z - s.player.z) < 125
    && (Math.abs(car.vx) + Math.abs(car.vz) > .15 || Math.hypot(car.x - car.previous.x, car.z - car.previous.z) > .002));
  if (!localCars.length) return;
  for (const animal of s.animals.actors) {
    if (animal.health <= 0 || (cooldowns.get(animal.id) ?? -1) > s.time
      || Math.abs(animal.x - s.player.x) > 110 || Math.abs(animal.z - s.player.z) > 110) continue;
    const species = ANIMAL_SPECIES[animal.speciesId];
    const velocity = { x: (animal.x - animal.previous.x) / dt, z: (animal.z - animal.previous.z) / dt };
    for (const car of localCars) {
      const model = resolveVehicleModel(car), altitude = car.flight?.altitude ?? 0,
        previousAltitude = car.flight?.previousAltitude ?? altitude;
      if (Math.min(animal.y, animal.previous.y) > Math.max(altitude, previousAltitude) + model.visual.height
        || Math.max(animal.y, animal.previous.y) + species.height < Math.min(altitude, previousAltitude)) continue;
      if (Math.abs(car.x - animal.x) > model.spec.length + Math.abs(car.vx * dt) + 2
        || Math.abs(car.z - animal.z) > model.spec.length + Math.abs(car.vz * dt) + 2) continue;
      const hit = sweptVehiclePedestrianContact(animal, species.radius, car, velocity, dt, Math.max(animal.y, animal.previous.y) + species.height);
      if (!hit || hit.vehicleClosingSpeed < 1.5 || hit.closingSpeed < 2) continue;
      const contactY = animal.previous.y + (animal.y - animal.previous.y) * hit.time,
        vehicleY = previousAltitude + (altitude - previousAltitude) * hit.time;
      if (contactY > vehicleY + model.visual.height || contactY + species.height < vehicleY) continue;
      // Bodies on opposite sides of a wall do not collide merely because a
      // conservative vehicle sweep overlaps both sides of its corner.
      if (!clearAnimalContact(s, world, car, animal, altitude + .6)) continue;
      cooldowns.set(animal.id, s.time + 1.1);
      emitAnimalDamage(s, animal.id, Math.max(2, (hit.closingSpeed - 1.2) * 6.5), 'vehicle', emit, car.id, { x: hit.nx, z: hit.nz });
      break;
    }
  }
}

export function blastAnimals(s: GameState, car: VehicleState, radius: number, world: WorldDefinition, emit: Emit): void {
  const altitude = car.flight?.altitude ?? 0;
  for (const animal of s.animals.actors) {
    if (animal.health <= 0) continue;
    const species = ANIMAL_SPECIES[animal.speciesId], y = animal.y + species.height * .5;
    const dx = animal.x - car.x, dz = animal.z - car.z, distance = Math.hypot(dx, dz, y - altitude - .6);
    if (distance >= radius || !clearAnimalContact(s, world, car, animal, altitude + .6)) continue;
    emitAnimalDamage(s, animal.id, 85 * (1 - distance / radius), 'explosion', emit, car.id,
      { x: dx / (Math.hypot(dx, dz) || 1), z: dz / (Math.hypot(dx, dz) || 1) });
  }
}

/** Called on the existing thermal damage pulse, not on every rendered frame. */
export function burnAnimals(s: GameState, car: VehicleState, world: WorldDefinition, emit: Emit): void {
  const altitude = car.flight?.altitude ?? 0;
  for (const animal of s.animals.actors) {
    if (animal.health <= 0 || Math.abs(animal.x - car.x) > 12 || Math.abs(animal.z - car.z) > 12) continue;
    const species = ANIMAL_SPECIES[animal.speciesId], y = animal.y + species.height * .5;
    if (Math.abs(y - altitude) > 2.5 || distanceToVehicle(animal, car.flight ? { ...car, flight: undefined } : car) > 1.6
      || !clearAnimalContact(s, world, car, animal, altitude + .6)) continue;
    const dx = animal.x - car.x, dz = animal.z - car.z, length = Math.hypot(dx, dz) || 1;
    emitAnimalDamage(s, animal.id, 4, 'fire', emit, car.id, { x: dx / length, z: dz / length });
  }
}
