import { worldCollisionIndex } from '../navigation';
import { streetPropCatalog } from '../street-damage';
import type { Collider, Vec2, WorldDefinition } from './types';

interface AimLine { range: number; endHeight: number; slope: number }
interface AimContact { distance: number; body: boolean; worldId?: string }
const EPSILON = 1e-6, POINTER_MARGIN = .3;

/** The existing horizontal aim must cross the real footprint. Cursor tolerance
 * only selects a depth along that ray; it never widens a fixture or turns a shot. */
function footprintSpan(origin: Vec2, dx: number, dz: number, box: Collider, range: number): [number, number] | undefined {
  let near = 0, far = range;
  for (const [offset, direction, half] of [[origin.x - box.x, dx, box.width / 2], [origin.z - box.z, dz, box.depth / 2]]) {
    if (Math.abs(direction) < EPSILON) { if (Math.abs(offset) > half) return; continue; }
    const a = (-half - offset) / direction, b = (half - offset) / direction;
    near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
    if (near > far) return;
  }
  return far > .3 && near < range ? [near, far] : undefined;
}

/** A deliberate cursor on low furniture lowers the muzzle's aim. Animal,
 * vehicle-component and cover pitch have already had priority in fallback.
 * Each arsenal supplies its own first-contact trace, preserving its physical
 * bodies and cover rules without making selection a second damage authority. */
export function streetPropAimLine(world: WorldDefinition, origin: Vec2, dx: number, dz: number,
  range: number, height: number, pointerDistance: number | undefined, fallback: AimLine,
  trace: (line: AimLine) => AimContact): AimLine {
  if (!Number.isFinite(pointerDistance) || pointerDistance! <= .3 || pointerDistance! > range || fallback.slope !== 0
    || !Number.isFinite(origin.x + origin.z + dx + dz + range + height) || range <= 0 || height <= .05) return fallback;
  const length = Math.hypot(dx, dz); if (length < EPSILON) return fallback;
  dx /= length; dz /= length;
  const cursorX = origin.x + dx * pointerDistance!, cursorZ = origin.z + dz * pointerDistance!;
  const catalog = streetPropCatalog(world);
  const candidates = worldCollisionIndex(world).query(cursorX - POINTER_MARGIN, cursorZ - POINTER_MARGIN,
    cursorX + POINTER_MARGIN, cursorZ + POINTER_MARGIN).flatMap(box => {
      const prop = catalog.get(box.id);
      // Lamps already have a tall, narrow ballistic post above their low base.
      if (!prop || prop.kind === 'lamp' || prop.height >= height - .025) return [];
      const span = footprintSpan(origin, dx, dz, box, range);
      if (!span || pointerDistance! < span[0] - POINTER_MARGIN || pointerDistance! > span[1] + POINTER_MARGIN) return [];
      const error = Math.max(0, span[0] - pointerDistance!, pointerDistance! - span[1]);
      return [{ prop, span, error }];
    }).sort((a, b) => a.error - b.error || a.span[0] - b.span[0] || a.prop.id.localeCompare(b.prop.id));
  if (!candidates.length) return fallback;
  const foreground = trace(fallback);
  for (const { prop, span } of candidates) {
    // A person or vehicle already in front must keep the player's shot. This
    // also prevents a downward correction from slipping beneath an aircraft.
    if (foreground.body && foreground.distance <= span[1] + EPSILON) continue;
    const along = Math.max(.3, (span[0] + span[1]) / 2), targetHeight = Math.max(.025, prop.height * .7);
    const slope = (targetHeight - height) / along;
    const limit = Math.min(range, (height - .025) / -slope);
    const line = { range: limit, endHeight: height + slope * limit, slope };
    // Intact scenery, animals and people can all veto the adjustment. The
    // later shot still traces each spread pellet normally against the world.
    if (trace(line).worldId === prop.id) return line;
  }
  return fallback;
}
