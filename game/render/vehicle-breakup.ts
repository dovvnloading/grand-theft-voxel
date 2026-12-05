import { resolveVehicleModel } from '../vehicle-catalog';
import { vehicleWheelLayout } from '../core/vehicle-wheels';
import type { VehicleDamageState, VehicleState, VehicleWheelId } from '../core/types';

export type VehicleBreakupKind = 'panel' | 'door' | 'bumper' | 'wheel' | 'mirror' | 'trim';
export type VehicleBreakupDamage = Pick<VehicleDamageState, 'front' | 'rear' | 'left' | 'right'>
  & Partial<VehicleDamageState>;

/** Stable part IDs join the baked shell and its detached instance; zero is the retained frame.
 * Dimensions and anchors are in vehicle-local metres, with negative Z facing forwards. */
export interface VehicleBreakupPart {
  id: number; kind: VehicleBreakupKind;
  x: number; y: number; z: number;
  width: number; height: number; depth: number;
  panel: 'front' | 'rear' | 'left' | 'right';
  threshold: number;
  wheelId?: VehicleWheelId;
}

const layouts = new Map<string, readonly VehicleBreakupPart[]>();
const heavyBodies = new Set(['box-truck', 'flatbed', 'tanker', 'bus', 'tow-truck', 'garbage-truck',
  'fire-engine', 'ambulance', 'armored', 'apc', 'loader']);
const closedBodies = new Set(['hatchback', 'sedan', 'wagon', 'coupe', 'fastback', 'limousine', 'suv',
  'pickup', 'monster', 'van', 'box-truck', 'flatbed', 'tow-truck', 'tanker', 'garbage-truck', 'fire-engine', 'ambulance']);
// These authored open/tactical cabins do not share the ordinary body's panel cuts.
// Their bumpers/running gear still break away; retain their armor and equipment rig.
const specializedShells = new Set(['swat-entry-van', 'swat-carrier', 'swat-command', 'tactical-rescue', 'federal-armored',
  'garrison-jeep', 'garrison-recon', 'garrison-command', 'recon-scout', 'garrison-transport']);
const clamp = (n: number) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));

/** Pure, cached presentation metadata. No save fields, random draws or simulation effects. */
export function vehicleBreakupParts(car: Pick<VehicleState, 'kind' | 'modelId'>): readonly VehicleBreakupPart[] {
  const model = resolveVehicleModel(car), existing = layouts.get(model.id);
  if (existing) return existing;
  const { width: w, length: l } = model.spec, { body, height: h, variant } = model.visual;
  const parts: VehicleBreakupPart[] = [];
  const add = (id: number, kind: VehicleBreakupKind, panel: VehicleBreakupPart['panel'], threshold: number,
    x: number, y: number, z: number, width: number, height: number, depth: number, wheelId?: VehicleWheelId) => {
    parts.push(Object.freeze({ id, kind, panel, threshold, x, y, z, width, height, depth, ...(wheelId ? { wheelId } : {}) }));
  };
  const bike = body === 'motorcycle' || body === 'scooter';
  const industrial = ['tank', 'tractor', 'combine', 'forklift', 'loader', 'helicopter', 'watercraft'].includes(body);
  const radius = body === 'monster' ? .74 : heavyBodies.has(body) ? .44 : .34;
  const deck = body === 'monster' ? 1.46 : heavyBodies.has(body) ? 1.04 : .86;
  if (!bike && !industrial) {
    add(3, 'bumper', 'front', .49, 0, radius * 1.25, -l / 2 + .035, w * .91, .15, .16);
    add(4, 'bumper', 'rear', .55, 0, radius * 1.25, l / 2 - .035, w * .91, .15, .16);
    const cab = !specializedShells.has(model.id) && (closedBodies.has(body) || body === 'convertible');
    if (cab) {
      let center = l * .025, span = l * (.46 + variant % 3 * .025), top = h, width = w * .83;
      let doors = 2;
      switch (body) {
        case 'hatchback': center = l * .07; span = l * (.56 + variant % 3 * .025); break;
        case 'wagon': center = l * .095; span = l * .68; width = w * .85; break;
        case 'coupe': center = l * .04; span = l * (.39 + variant % 3 * .025); width = w * .8; doors = 1; break;
        case 'fastback': center = -l * .055; span = l * .43; width = w * .82; doors = 1; break;
        case 'convertible': center = l * .03; span = l * .48; width = w * .8; doors = 1; break;
        case 'limousine': center = l * .015; span = l * .71; width = w * .84; break;
        case 'suv': center = l * .08; span = l * .67; width = w * .88; break;
        case 'pickup': case 'monster': center = -l * .17; span = l * (variant % 2 ? .4 : .32); width = w * .84; doors = 1; break;
        case 'van': center = -l * .29; span = l * .27; width = w * .88; doors = 1; break;
        case 'box-truck': case 'ambulance': center = -l * .31; span = l * .28; top = h * .76; width = w * .85; doors = 1; break;
        case 'flatbed': case 'tow-truck': center = -l * .3; span = l * .3; width = w * .87; doors = 1; break;
        case 'tanker': center = -l * .32; span = l * .28; top = h * .88; width = w * .85; doors = 1; break;
        case 'garbage-truck': center = -l * .33; span = l * .27; top = h * .8; width = w * .87; doors = 1; break;
        case 'fire-engine': center = -l * .28; span = l * .37; top = h * .83; width = w * .87; doors = 2; break;
      }
      const cabFront = center - span / 2, cabRear = center + span / 2;
      const bonnetRear = Math.min(-l * .13, cabFront - .02);
      const bonnetFront = -l * .46;
      if (bonnetRear - bonnetFront > .24) {
        add(1, 'panel', 'front', .76, 0, deck + .025, (bonnetFront + bonnetRear) / 2,
          w * .855, .09, bonnetRear - bonnetFront);
        add(18, 'trim', 'front', 2, 0, deck - .18, (bonnetFront + bonnetRear) / 2,
          w * .39, .27, (bonnetRear - bonnetFront) * .65);
      }
      const pickup = body === 'pickup' || body === 'monster';
      const hatch = body === 'hatchback' || body === 'wagon' || body === 'suv';
      if (pickup) add(2, 'panel', 'rear', .85, 0, deck + .22, l * .44, w * .9, .42, .13);
      else if (hatch) add(2, 'panel', 'rear', .88, 0, deck + (top - deck) * .18, cabRear,
        width * .93, Math.max(.3, (top - deck) * .47), .09);
      else if (cabRear < l * .39 && !heavyBodies.has(body) && body !== 'van') {
        const rearSpan = Math.max(l * .12, l * .46 - cabRear);
        add(2, 'panel', 'rear', .84, 0, deck + .025, l * .46 - rearSpan / 2, w * .85, .09, rearSpan);
      }
      // The fixed B-pillar is retained between separate front and rear skins.
      const doorSpan = span * (doors === 1 ? .74 : .94) / doors;
      for (const side of [-1, 1]) for (let door = 0; door < doors; door++) {
        const z = cabFront + span * .025 + doorSpan * (door + .5);
        add(5 + (side > 0 ? 1 : 0) + door * 2, 'door', side < 0 ? 'left' : 'right', .88 + door * .045,
          side * w * .458, deck - .14, z, .09, .47, Math.max(.24, doorSpan - .035));
      }
      for (const side of [-1, 1]) add(side < 0 ? 9 : 10, 'mirror', side < 0 ? 'left' : 'right', .40,
        side * w * .48, deck + .22, -l * .21, .14, .14, .20);
      if (body !== 'convertible') add(11, 'panel', 'front', 2, 0, top, center, width + .045, .12, span * .94);
    }
  } else if (bike) {
    // The tank/fairing and mirrors have their own silhouette; no car doors on a bike.
    add(1, 'panel', 'front', .82, 0, .84, -l * .08, w * .55, .35, l * .31);
    for (const side of [-1, 1]) add(side < 0 ? 9 : 10, 'mirror', side < 0 ? 'left' : 'right', .38,
      side * w * .4, 1.33, -l * .27, .1, .05, .07);
  }
  vehicleWheelLayout(car).forEach((wheel, i) => add(12 + i, 'wheel', wheel.z < 0 ? 'front' : 'rear', 2,
    wheel.x, wheel.radius + .035, wheel.z, bike ? .2 : body === 'monster' ? .52 : .28,
    wheel.radius * 2, wheel.radius * 2, wheel.id));
  const result = Object.freeze(parts);
  layouts.set(model.id, result);
  return result;
}

export function vehiclePartDamage(part: VehicleBreakupPart, damage: VehicleBreakupDamage | undefined): number {
  if (!damage) return 0;
  if (damage.exploded) return 1;
  if (part.kind === 'wheel' || part.threshold > 1) return 0;
  const primary = clamp(damage[part.panel]);
  if (part.kind === 'mirror') return clamp(primary + clamp(damage.front) * .13);
  if (part.kind === 'door') return clamp(primary + clamp(damage[part.z < 0 ? 'front' : 'rear']) * .08);
  return primary;
}

export function vehiclePartDetached(part: VehicleBreakupPart, damage: VehicleBreakupDamage | undefined): boolean {
  return !!damage?.exploded || vehiclePartDamage(part, damage) >= part.threshold;
}

export function vehicleDetachedPartsMask(parts: readonly VehicleBreakupPart[], damage: VehicleBreakupDamage | undefined): number {
  let mask = 0;
  for (const part of parts) if (vehiclePartDetached(part, damage)) mask |= 1 << part.id;
  return mask;
}
