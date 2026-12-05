import { resolveVehicleModel } from '../vehicle-catalog';
import type { VehicleKind, VehicleWheelId } from './types';

export interface VehicleWheelLocation {
  id: VehicleWheelId;
  /** Vehicle local coordinates: negative Z faces forward. */
  x: number; z: number; radius: number;
  steering: 'front' | 'rear' | false;
  /** A forklift's solid tire can abrade, but cannot lose air. */
  solid: boolean;
}

/** Used by a renderer's actual bone origins as well as by the simulation. */
export function vehicleWheelId(x: number, normalizedZ: number, axleCount = 2, twoWheels = false): VehicleWheelId {
  const axle = normalizedZ < 0 ? 'front' : axleCount === 3 && normalizedZ < .25 ? 'middle' : 'rear';
  if (twoWheels) return normalizedZ < 0 ? 'front' : 'rear';
  return `${axle}-${x < 0 ? 'left' : 'right'}`;
}

const layouts = new Map<string, readonly VehicleWheelLocation[]>();
const farmModels = new Set(['fieldhand-tractor', 'fieldhand-rowcrop', 'fieldhand-orchard', 'threshing-king']);
const heavyBodies = new Set(['box-truck', 'flatbed', 'tanker', 'bus', 'tow-truck', 'garbage-truck',
  'fire-engine', 'ambulance', 'armored', 'apc', 'loader']);

/** Same axle/radius/envelope contract as the fleet meshes, cached once per model.
 * Tracks and aircraft deliberately have no pneumatic road-wheel failure state. */
export function vehicleWheelLayout(car: { kind: VehicleKind; modelId?: string }): readonly VehicleWheelLocation[] {
  const model = resolveVehicleModel(car), cached = layouts.get(model.id);
  if (cached) return cached;
  const { width: w, length: l } = model.spec, { body, height: h, axles } = model.visual;
  const result: VehicleWheelLocation[] = [];
  const add = (x: number, z: number, radius: number, steering: VehicleWheelLocation['steering'], solid = false, two = false) => {
    result.push({ id: vehicleWheelId(x, z / l, axles, two), x, z, radius, steering, solid });
  };
  if (body === 'helicopter' || body === 'watercraft' || body === 'tank') {
    // Bogies run inside continuous tracks, not pneumatic road tires.
  } else if (body === 'motorcycle' || body === 'scooter') {
    add(0, -l * .35, .33, 'front', false, true); add(0, l * .35, .33, false, false, true);
  } else if (farmModels.has(model.id)) {
    const combine = body === 'combine', sy = h / 3.9, sx = w / 4.8, sz = l / 7.8;
    for (const side of [-1, 1]) for (const front of [true, false]) {
      const r = combine ? (front ? 1.01 : .61) * sy : w * .32 * (front ? .58 : 1);
      const tireWidth = combine ? (front ? .54 : .35) * sx : w * (front ? .115 : .17);
      const steering = combine ? front ? false : 'rear' : front ? 'front' : false;
      const envelope = steering ? (tireWidth / 2 + .045) * Math.cos(.48) + r * Math.sin(.48) : tireWidth / 2 + .045;
      const x = side * Math.min(w * (combine ? front ? .32 : .27 : .37), w / 2 - envelope - .025);
      add(x, combine ? (front ? -.98 : 2.46) * sz : l * (front ? -.29 : .27), r, steering);
    }
  } else {
    const radius = body === 'monster' ? .74 : body === 'tractor' ? .58 : body === 'forklift' ? .28 : heavyBodies.has(body) ? .44 : .34;
    for (const side of [-1, 1]) for (const axle of axles === 3 ? [-.34, .15, .35] : [-.32, .32]) {
      const r = body === 'tractor' ? axle < 0 ? .37 : .66 : radius;
      const tireWidth = body === 'monster' ? .52 : .28;
      const envelope = (tireWidth / 2 + .0425) * Math.cos(.48) + r * Math.sin(.48);
      const origin = w / 2 - (body === 'monster' ? .27 : .14);
      add(side * (axle < 0 ? Math.min(origin, w / 2 + .08 - envelope) : origin),
        l * axle, r, axle < 0 ? 'front' : false, body === 'forklift');
    }
  }
  const frozen = Object.freeze(result.map(wheel => Object.freeze(wheel)));
  layouts.set(model.id, frozen);
  return frozen;
}
