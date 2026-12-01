import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY_DISTRICTS } from '../game/city-content';
import { VEHICLE_CATALOG, canSpawnVehicle, defaultVehicleModel, resolveVehicleModel, selectVehicleModel, vehicleCandidates, vehicleDefinition, vehicleSpec, type EmergencyService, type VehicleSpawnContext } from '../game/vehicle-catalog';
import type { VehicleKind } from '../game/core/types';

const services: EmergencyService[] = ['police', 'fire', 'medical', 'rescue', 'tactical', 'military'];
const ambientContexts: VehicleSpawnContext[] = (['traffic', 'parked'] as const).flatMap(source =>
  [undefined, ...CITY_DISTRICTS.map(district => district.id)].map(district => ({ source, district })));

test('the expanded fleet has stable unique identities, varied bodies, and complete finite handling data', () => {
  assert.ok(VEHICLE_CATALOG.length >= 100, 'the catalogue is a substantial fleet, including specialist reserves');
  assert.equal(new Set(VEHICLE_CATALOG.map(model => model.id)).size, VEHICLE_CATALOG.length);
  assert.equal(new Set(VEHICLE_CATALOG.map(model => model.name)).size, VEHICLE_CATALOG.length);
  assert.ok(new Set(VEHICLE_CATALOG.map(model => model.visual.body)).size >= 20, 'vehicle variety includes different silhouettes');
  const positive = ['acceleration', 'topSpeed', 'reverseSpeed', 'grip', 'turnRate', 'brakeForce', 'mass', 'width', 'length'] as const;
  for (const model of VEHICLE_CATALOG) {
    assert.match(model.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, model.name);
    assert.equal(vehicleDefinition(model.id), model);
    assert.equal(model.spec.name, model.name);
    for (const field of positive) assert.ok(Number.isFinite(model.spec[field]) && model.spec[field] > 0, `${model.id}: ${field}`);
    assert.ok(model.spec.reverseSpeed <= model.spec.topSpeed && model.spec.length >= model.spec.width, model.id);
    assert.ok(Number.isInteger(model.spec.color) && model.spec.color >= 0 && model.spec.color <= 0xffffff, model.id);
    assert.ok(Number.isInteger(model.seats) && model.seats >= 1, model.id);
    assert.ok(Number.isFinite(model.damageResistance) && model.damageResistance > 0, model.id);
    assert.ok(Number.isFinite(model.visual.height) && model.visual.height > 0, model.id);
    const access = model.availability;
    for (const weight of [access.trafficWeight, access.parkedWeight, ...Object.values(access.districts)]) assert.ok(Number.isFinite(weight) && weight >= 0, model.id);
    for (const district of Object.keys(access.districts)) assert.ok(CITY_DISTRICTS.some(item => item.id === district), `${model.id}: unknown district`);
    for (const tags of [access.missions, access.events]) {
      assert.equal(new Set(tags).size, tags.length, `${model.id}: no duplicate scenario tags`);
      assert.ok(tags.every(tag => tag.length > 0 && tag.trim() === tag), model.id);
    }
    if (access.emergency) {
      assert.ok(services.includes(access.emergency.service), model.id);
      assert.ok(Number.isInteger(access.emergency.minTier) && access.emergency.minTier >= 1, model.id);
      assert.ok(Number.isInteger(access.emergency.maxTier) && access.emergency.maxTier >= access.emergency.minTier, model.id);
    }
    assert.ok(access.trafficWeight > 0 || access.parkedWeight > 0 || access.missions.length || access.events.length || access.emergency, `${model.id}: an explicit placement path`);
  }
});

test('legacy archetypes resolve without changing their established model identities', () => {
  const defaults: Record<VehicleKind, string> = { compact: 'aster-hatch', sedan: 'crown-regent', coupe: 'vandal-gt', van: 'union-panel', patrol: 'vesper-patrol' };
  for (const [kind, id] of Object.entries(defaults) as [VehicleKind, string][]) {
    assert.equal(defaultVehicleModel(kind).id, id);
    assert.equal(resolveVehicleModel({ kind }).id, id);
    assert.equal(vehicleSpec({ kind }), vehicleDefinition(id)!.spec);
    assert.equal(resolveVehicleModel({ kind, modelId: 'removed-model' }).id, id);
  }
  for (const model of VEHICLE_CATALOG) {
    assert.equal(resolveVehicleModel({ kind: model.kind, modelId: model.id }), model);
    assert.equal(vehicleSpec({ kind: model.kind, modelId: model.id }), model.spec);
  }
  for (const id of ['not-a-vehicle', 'constructor', '__proto__', 'toString']) assert.equal(vehicleDefinition(id), undefined);
});

test('every ambient district pool obeys source weights and exclusions without specialist leakage', () => {
  for (const context of ambientContexts) {
    assert.ok(context.source === 'traffic' || context.source === 'parked');
    const expected = VEHICLE_CATALOG.filter(model => (context.source === 'traffic' ? model.availability.trafficWeight : model.availability.parkedWeight)
      * (context.district ? model.availability.districts[context.district] ?? 1 : 1) > 0);
    assert.ok(expected.length >= 10, `${context.source}/${context.district ?? 'all'} has civilian variety`);
    assert.deepEqual(vehicleCandidates(context).map(model => model.id), expected.map(model => model.id));
    for (const model of VEHICLE_CATALOG) assert.equal(canSpawnVehicle(model.id, context), expected.includes(model), `${context.source}/${context.district ?? 'all'}: ${model.id}`);
    for (const model of expected) {
      assert.equal(model.availability.emergency, undefined, `${model.id}: responders cannot enter ambient pools`);
      assert.ok(!['police', 'fire', 'medical', 'rescue', 'tactical', 'military', 'mission', 'event'].includes(model.category), `${model.id}: reserved category`);
      assert.ok(!['tank', 'apc'].includes(model.visual.body), `${model.id}: armored specialist`);
    }
  }
});

test('mission and event models require the exact authored scenario tag', () => {
  for (const source of ['mission', 'event'] as const) {
    const tags = [...new Set(VEHICLE_CATALOG.flatMap(model => source === 'mission' ? model.availability.missions : model.availability.events))];
    assert.ok(tags.length >= 3, `${source}: several authored pools`);
    for (const tag of tags) {
      const context = { source, tag };
      const expected = VEHICLE_CATALOG.filter(model => (source === 'mission' ? model.availability.missions : model.availability.events).includes(tag));
      assert.deepEqual(vehicleCandidates(context).map(model => model.id), expected.map(model => model.id));
      for (const model of VEHICLE_CATALOG) assert.equal(canSpawnVehicle(model.id, context), expected.includes(model), `${source}/${tag}: ${model.id}`);
    }
    const unknown = { source, tag: 'unregistered-scenario' };
    assert.deepEqual(vehicleCandidates(unknown), []);
    assert.equal(selectVehicleModel(unknown, .5), undefined, 'missing authored pools fail closed');
  }
});

test('emergency services and response tiers are isolated from one another', () => {
  for (const service of services) assert.ok(VEHICLE_CATALOG.some(model => model.availability.emergency?.service === service), `${service} has a roster`);
  for (const model of VEHICLE_CATALOG) {
    const access = model.availability.emergency;
    if (!access) continue;
    for (const service of services) for (const tier of [access.minTier - 1, access.minTier, access.maxTier, access.maxTier + 1, .5, NaN, Infinity]) {
      const expected: boolean = service === access.service && Number.isInteger(tier) && tier >= access.minTier && tier <= access.maxTier;
      assert.equal(canSpawnVehicle(model.id, { source: 'emergency', service, tier }), expected, `${model.id}: ${service} tier ${tier}`);
    }
    assert.equal(canSpawnVehicle(model.id, { source: 'traffic' }), false);
    assert.equal(canSpawnVehicle(model.id, { source: 'parked' }), false);
  }
  for (const service of services) assert.equal(selectVehicleModel({ source: 'emergency', service, tier: 0 }, .5), undefined);
});

test('weighted selection reaches every civilian model and consumes no hidden randomness', () => {
  for (const context of ambientContexts) {
    assert.ok(context.source === 'traffic' || context.source === 'parked');
    const candidates = vehicleCandidates(context);
    const weights = candidates.map(model => (context.source === 'traffic' ? model.availability.trafficWeight : model.availability.parkedWeight)
      * (context.district ? model.availability.districts[context.district] ?? 1 : 1));
    const total = weights.reduce((sum, value) => sum + value, 0);
    let preceding = 0;
    candidates.forEach((model, index) => {
      const roll = (preceding + weights[index] / 2) / total;
      assert.equal(selectVehicleModel(context, roll)?.id, model.id, `${context.source}/${context.district ?? 'all'}: ${model.id} weighted interval`);
      assert.equal(selectVehicleModel(context, roll), selectVehicleModel(context, roll));
      preceding += weights[index];
    });
    assert.equal(selectVehicleModel(context, 0), candidates[0]);
    assert.equal(selectVehicleModel(context, 1), candidates.at(-1));
    for (const roll of [-1, -Number.EPSILON, 1 + Number.EPSILON, Infinity, -Infinity, NaN]) assert.equal(selectVehicleModel(context, roll), undefined);
    assert.equal(canSpawnVehicle('missing-model', context), false);
  }
});

test('catalogue definitions are immutable and selection does not expose mutable pool storage', () => {
  assert.ok(Object.isFrozen(VEHICLE_CATALOG));
  for (const model of VEHICLE_CATALOG) for (const part of [model, model.spec, model.visual, model.availability, model.availability.districts, model.availability.missions, model.availability.events]) assert.ok(Object.isFrozen(part), model.id);
  const first = vehicleCandidates({ source: 'traffic' }), expected = first.map(model => model.id);
  if (!Object.isFrozen(first)) (first as unknown[]).splice(0);
  assert.deepEqual(vehicleCandidates({ source: 'traffic' }).map(model => model.id), expected);
});
