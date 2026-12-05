import { resolveVehicleModel } from '../vehicle-catalog';
import { vehicleWheelLayout } from '../core/vehicle-wheels';
import type { VehicleDamageState, VehicleState, VehicleWheelId } from '../core/types';

export type VehicleBreakupKind = 'panel' | 'door' | 'bumper' | 'wheel' | 'mirror' | 'trim'
  | 'engine' | 'radiator' | 'exhaust' | 'fender';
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
  /** Full door envelope, including the window frame above the lower body skin. */
  releaseHeight?: number;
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
const smooth = (value: number, low: number, high: number) => {
  const t = clamp((value - low) / (high - low));
  return t * t * (3 - 2 * t);
};

export interface VehicleBodyDeformation {
  width: number; length: number; height: number;
  front: number; rear: number; left: number; right: number;
  wreck: boolean; burned: boolean;
}

/** The attached shell and its released parts share the same crumpled anchor.
 * Mutates a reusable point so a damaged fleet does not allocate once per vertex. */
export function deformVehicleBodyPoint(point: { x: number; y: number; z: number }, pose: VehicleBodyDeformation,
  part?: VehicleBreakupPart, partDamage = 0): void {
  const { x, y, z } = point, { width, length, height } = pose;
  const front = smooth(-z / length, .10, .49) * pose.front;
  const rear = smooth(z / length, .10, .49) * pose.rear;
  const side = smooth(Math.abs(x) / width, .12, .48) * (x < 0 ? pose.left : pose.right);
  const upper = smooth(y, .40, .92), crease = Math.sin((z / length + .5) * 13 + Math.abs(x) * 2.8);
  const hood = front * upper * Math.max(0, 1 - Math.abs(y - .95) / .8);
  const roof = smooth(y / height, .68, 1) * (pose.burned ? .43 : pose.wreck ? .18 : 0);
  point.x = x * (1 - side * .23) + (front - rear) * .075 * Math.sign(x);
  point.y = Math.max(.08, y - roof * height - side * upper * .14 + hood * (.22 + crease * .14) - rear * upper * .10);
  point.z = z + front * Math.min(.68, length * .14) - rear * Math.min(.55, length * .12);
  if (!part) return;
  const dent = Math.max(front, rear, side), fold = dent * dent;
  if (part.kind === 'door' || part.kind === 'fender') {
    const u = (z - part.z) / Math.max(.1, part.depth), v = (y - part.y) / Math.max(.1, part.height);
    const belly = Math.max(0, 1 - u * u * 4) * Math.max(0, 1 - v * v * 4);
    point.x -= Math.sign(part.x) * fold * (.14 * belly + .055 * Math.sin(u * 17 + v * 5) * Math.max(0, 1 - Math.abs(v)));
    if (part.kind === 'fender') point.y += fold * Math.sin(u * 13 + .7) * .085;
  } else if (part.kind === 'panel' && part.height < part.depth * .4) {
    const u = (x - part.x) / Math.max(.1, part.width), v = (z - part.z) / Math.max(.1, part.depth);
    point.y += fold * Math.sin(v * 15 + u * 3) * Math.max(0, 1 - Math.abs(u) * 1.4) * .13;
  }
  if (part.threshold > 1) return;
  const loose = smooth(partDamage, part.threshold * .54, part.threshold);
  if (part.kind === 'door') {
    const angle = Math.sign(part.x) * loose * .30, hinge = part.z - part.depth / 2;
    const dx = point.x - part.x, dz = point.z - hinge;
    point.x = part.x + dx * Math.cos(angle) + dz * Math.sin(angle);
    point.z = hinge - dx * Math.sin(angle) + dz * Math.cos(angle);
    point.y -= loose * Math.max(0, (z - hinge) / part.depth) * .07;
  } else if (part.kind === 'panel' && part.height < part.depth * .4) {
    const frontPanel = part.panel === 'front', hinge = part.z + (frontPanel ? 1 : -1) * part.depth / 2;
    const angle = loose * (frontPanel ? .32 : -.28), dy = point.y - part.y, dz = point.z - hinge;
    point.y = part.y + dy * Math.cos(angle) - dz * Math.sin(angle);
    point.z = hinge + dy * Math.sin(angle) + dz * Math.cos(angle);
  } else if (part.kind === 'bumper') {
    point.y -= loose * (.035 + Math.abs(x / width) * .24);
    point.z += Math.sign(part.z) * loose * Math.abs(x / width) * .20;
  } else if (part.kind === 'exhaust') {
    point.y -= loose * .11 * clamp((z - part.z) / part.depth + .5);
  }
}

/** Pure, cached presentation metadata. No save fields, random draws or simulation effects. */
export function vehicleBreakupParts(car: Pick<VehicleState, 'kind' | 'modelId'>): readonly VehicleBreakupPart[] {
  const model = resolveVehicleModel(car), existing = layouts.get(model.id);
  if (existing) return existing;
  const { width: w, length: l } = model.spec, { body, height: h, variant } = model.visual;
  const parts: VehicleBreakupPart[] = [];
  const add = (id: number, kind: VehicleBreakupKind, panel: VehicleBreakupPart['panel'], threshold: number,
    x: number, y: number, z: number, width: number, height: number, depth: number, wheelId?: VehicleWheelId, releaseHeight?: number) => {
    parts.push(Object.freeze({ id, kind, panel, threshold, x, y, z, width, height, depth,
      ...(wheelId ? { wheelId } : {}), ...(releaseHeight ? { releaseHeight } : {}) }));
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
        add(18, 'engine', 'front', 2, 0, deck - .18, (bonnetFront + bonnetRear) / 2,
          w * .39, .27, (bonnetRear - bonnetFront) * .65);
        add(19, 'radiator', 'front', .90, 0, deck - .19, bonnetFront + .095,
          w * .53, .28, .10);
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
          side * w * .458, deck - .14, z, .09, .47, Math.max(.24, doorSpan - .035), undefined,
          Math.max(.47, top - .08 - (deck - .14 - .47 / 2)));
      }
      if (!heavyBodies.has(body) && body !== 'van' && body !== 'monster') {
        const exhaustLength = Math.min(1.55, l * .32);
        add(20, 'exhaust', 'rear', .78, -w * .29, radius * .64, l / 2 - exhaustLength / 2 - .02,
          .18, .16, exhaustLength);
        // Front wing limits match the body skin cuts; doors retain their own hinge and tag.
        const wingFront = -l * .47, wingRear = cabFront + span * .025 + .0175;
        if (wingRear - wingFront > .55) for (const side of [-1, 1]) {
          add(side < 0 ? 21 : 22, 'fender', side < 0 ? 'left' : 'right', .70,
            side * (w * .47 - .055), deck - .23, (wingFront + wingRear) / 2,
            .13, .48, wingRear - wingFront);
        }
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
  if (part.kind === 'fender') return clamp(primary * .84 + clamp(damage.front) * .76);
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
