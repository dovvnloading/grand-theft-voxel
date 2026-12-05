import type { VehicleKind, VehicleSpec } from './core/types';
import type { VehicleDefinition, VehicleSpawnContext } from './vehicle-types';
import { VEHICLE_ROSTER } from './vehicle-roster';
import { HELICOPTER_ROSTER } from './helicopter-roster';
import { WATERCRAFT_ROSTER } from './watercraft-roster';
import { applyVehicleBuild, isWorkshopModel, workshopMultipliers, type VehicleBuild } from './workshop';

export type { VehicleAvailability, VehicleBody, VehicleCategory, VehicleDefinition, VehicleSpawnContext, VehicleTrafficZone, VehicleVisual, EmergencyService } from './vehicle-types';

function freezeModels(roster: readonly VehicleDefinition[]): readonly VehicleDefinition[] {
  return Object.freeze(roster.map(model => {
    Object.freeze(model.spec); Object.freeze(model.visual);
    Object.freeze(model.availability.districts); Object.freeze(model.availability.missions); Object.freeze(model.availability.events);
    if (model.availability.regional) {
      Object.values(model.availability.regional).forEach(Object.freeze);
      Object.freeze(model.availability.regional);
    }
    if (model.availability.emergency) Object.freeze(model.availability.emergency);
    Object.freeze(model.availability); return Object.freeze(model);
  }));
}
/** Street fleet: road handling, traffic allocation and the vehicle showroom share this catalogue. */
export const VEHICLE_CATALOG = freezeModels(VEHICLE_ROSTER);
/** Aircraft use their own flight simulation and never enter a road-driving pool. */
export const AIRCRAFT_CATALOG = freezeModels(HELICOPTER_ROSTER);
/** Hulls use harbor navigation and never consume road traffic or road dispatch slots. */
export const WATERCRAFT_CATALOG = freezeModels(WATERCRAFT_ROSTER);
const allModels = [...VEHICLE_CATALOG, ...AIRCRAFT_CATALOG, ...WATERCRAFT_CATALOG];
const models = new Map(allModels.map(model => [model.id, model]));
if (models.size !== allModels.length) throw new Error('Duplicate vehicle model identity.');
const LEGACY_MODELS: Readonly<Record<VehicleKind, string>> = {
  compact: 'aster-hatch', sedan: 'crown-regent', coupe: 'vandal-gt', van: 'union-panel', patrol: 'vesper-patrol',
};
export function vehicleDefinition(id: string): VehicleDefinition | undefined { return models.get(id); }
export function defaultVehicleModel(kind: VehicleKind): VehicleDefinition { return models.get(LEGACY_MODELS[kind])!; }
export function resolveVehicleModel(car: { kind: VehicleKind; modelId?: string }): VehicleDefinition {
  const model = car.modelId ? models.get(car.modelId) : undefined;
  // In-memory legacy callers may switch archetype directly. Save input is stricter.
  return model?.kind === car.kind ? model : defaultVehicleModel(car.kind);
}
export function vehicleSpec(car: { kind: VehicleKind; modelId?: string; workshop?: VehicleBuild }): VehicleSpec {
  const model = resolveVehicleModel(car);
  return car.workshop && isWorkshopModel(model) ? applyVehicleBuild(model.spec, car.workshop) : model.spec;
}
/** Collision and weapon damage share the same fitted shell resistance. */
export function effectiveDamageResistance(car: { kind: VehicleKind; modelId?: string; workshop?: VehicleBuild }): number {
  const model = resolveVehicleModel(car);
  return model.damageResistance * (car.workshop && isWorkshopModel(model) ? workshopMultipliers(car.workshop).damageResistance : 1);
}

function weight(model: VehicleDefinition, context: VehicleSpawnContext): number {
  const access = model.availability;
  switch (context.source) {
    case 'traffic': case 'parked': {
      if (access.regional) return context.zone ? access.regional[context.zone]?.[context.source] ?? 0 : 0;
      const base = context.source === 'traffic' ? access.trafficWeight : access.parkedWeight;
      return base * (context.district ? access.districts[context.district] ?? 1 : 1);
    }
    case 'mission': return access.missions.includes(context.tag) ? 1 : 0;
    case 'event': return access.events.includes(context.tag) ? 1 : 0;
    case 'emergency': {
      const response = access.emergency;
      return response && response.service === context.service && Number.isInteger(context.tier)
        && context.tier >= response.minTier && context.tier <= response.maxTier ? 1 : 0;
    }
    default: return 0;
  }
}
/** Explicit contexts fail closed; there is never an unrestricted fallback pool. */
export function canSpawnVehicle(modelId: string, context: VehicleSpawnContext): boolean {
  const model = models.get(modelId); return !!model && weight(model, context) > 0;
}
export function vehicleCandidates(context: VehicleSpawnContext): readonly VehicleDefinition[] {
  const catalogue = context.source === 'event' ? allModels : VEHICLE_CATALOG;
  return catalogue.filter(model => weight(model, context) > 0);
}
/** The caller supplies seeded randomness. Selection consumes no hidden RNG state. */
export function selectVehicleModel(context: VehicleSpawnContext, roll: number, fits?: (model: VehicleDefinition) => boolean): VehicleDefinition | undefined {
  if (!Number.isFinite(roll) || roll < 0 || roll > 1) return undefined;
  const pool = vehicleCandidates(context);
  const candidates = fits ? pool.filter(fits) : pool;
  const total = candidates.reduce((sum, model) => sum + weight(model, context), 0);
  if (!total) return undefined;
  let cursor = Math.min(roll, 1 - Number.EPSILON) * total;
  for (const model of candidates) { cursor -= weight(model, context); if (cursor < 0) return model; }
  return candidates.at(-1);
}
