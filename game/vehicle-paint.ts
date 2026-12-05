import type { VehicleDefinition } from './vehicle-types';
import type { VehicleBuild } from './workshop';

/** Stable 32-bit FNV-1a hash. Street variety must never consume the simulation's RNG. */
export function stableHash(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { hash ^= text.charCodeAt(i); hash = Math.imul(hash, 0x01000193); }
  return hash >>> 0;
}

/** Ambient street cars, as opposed to authored mission, player and service vehicles. */
const AMBIENT_ID = /^(traffic|city-parked)-\d+$/;
export function isAmbientVehicle(id: string): boolean { return AMBIENT_ID.test(id); }

/** An Evening Register car carries its street-trim seed in its identity until it is bought. */
const CLASSIFIED_ID = /^classified-([0-9a-f]{8})$/;
export function classifiedSeed(id: string): number | undefined {
  const match = CLASSIFIED_ID.exec(id);
  return match ? parseInt(match[1], 16) >>> 0 : undefined;
}

/** Registration changes ownership identity, not the street car's original physical details. */
export function vehicleAppearanceSeed(car: { id: string; workshop?: VehicleBuild }): number | undefined {
  return car.workshop?.appearanceSeed ?? (isAmbientVehicle(car.id) ? stableHash(car.id) : classifiedSeed(car.id));
}

// Period street paints. Teal and gold are deliberately absent.
const EVERYDAY = [
  0xe4e2da, 0xd8d0bd, 0xc9ccce, 0x8e9396, 0x55595d, 0x1f2124, 0x2d3f63, 0x4a6a96, 0x7d93b0, 0x47506b,
  0x7a2a2e, 0xa33a33, 0x3e5a3a, 0x6b7046, 0x6e4a35, 0x9e8b78, 0x5a3d55, 0xb5603a,
] as const;
const WORKING = [
  0xe7e6e0, 0xd5d3cb, 0xb9bcbe, 0x80858a, 0x2b3a57, 0x3d5a8a, 0x9c3530, 0x3d5538, 0x5f4636, 0x232528,
] as const;
const SPORTING = [
  0xb8322c, 0x7c1f24, 0x1f2124, 0xe4e2da, 0xc9ccce, 0x2f55a4, 0xc4542a, 0x2f6b3c, 0x5b3a78, 0x3a3d41,
] as const;
const WORKING_CATEGORIES = new Set(['pickup', 'van', 'commercial', 'utility', 'transit']);
const SPORTING_CATEGORIES = new Set(['coupe', 'sports']);

/** A civilian car keeps one paint for its whole life, derived from its id and model. */
export function civilianPaint(id: string, model: Pick<VehicleDefinition, 'id' | 'category'>): number {
  const palette = SPORTING_CATEGORIES.has(model.category) ? SPORTING : WORKING_CATEGORIES.has(model.category) ? WORKING : EVERYDAY;
  return palette[stableHash(`${id}|${model.id}`) % palette.length];
}
