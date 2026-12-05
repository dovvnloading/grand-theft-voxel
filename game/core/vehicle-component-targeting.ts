import { clearBodyContact } from './animal-targeting';
import { vehicleWheelLayout } from './vehicle-damage';
import type { GameState, Vec2, WorldDefinition } from './types';

interface AimLine { range: number; endHeight: number; slope: number }

/** A cursor placed on a wheel aims down at that component. Horizontal aim and
 * the authoritative first-contact trace still decide what the shot actually hits. */
export function vehicleComponentAimLine(s: GameState, world: WorldDefinition, origin: Vec2,
  dx: number, dz: number, range: number, height: number, pointerDistance: number | undefined,
  fallback: AimLine): AimLine {
  if (!Number.isFinite(pointerDistance) || pointerDistance! <= .3 || pointerDistance! > range || fallback.slope !== 0) return fallback;
  const cursorX = origin.x + dx * pointerDistance!, cursorZ = origin.z + dz * pointerDistance!;
  // Drive-by fire starts inside the occupied car. Preserve its identity so the
  // shared clearance query excludes the firing car as well as the target car.
  const clearanceOrigin = s.player.vehicleId
    ? s.vehicles.find(car => car.id === s.player.vehicleId) ?? origin : origin;
  let best = Infinity, slope = 0;
  for (const car of s.vehicles) {
    if (car.health <= 0 || car.id === s.player.vehicleId || car.flight
      || Math.hypot(car.x - cursorX, car.z - cursorZ) > 9) continue;
    const c = Math.cos(car.heading), n = Math.sin(car.heading);
    for (const wheel of vehicleWheelLayout(car)) {
      const target = { x: car.x + wheel.x * c - wheel.z * n, z: car.z + wheel.x * n + wheel.z * c };
      const error = Math.hypot(target.x - cursorX, target.z - cursorZ);
      if (error > Math.min(.65, Math.max(.36, wheel.radius)) || error >= best) continue;
      const distance = (target.x - origin.x) * dx + (target.z - origin.z) * dz;
      if (distance <= .4 || distance > range || !clearBodyContact(s, world, clearanceOrigin, target, height, wheel.radius, car.id)) continue;
      best = error; slope = (wheel.radius - height) / distance;
    }
  }
  if (best === Infinity) return fallback;
  const limit = slope < -1e-8 ? Math.min(range, (height - .025) / -slope) : range;
  return { range: limit, endHeight: height + slope * limit, slope };
}
