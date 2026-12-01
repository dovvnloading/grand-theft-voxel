import test from 'node:test';
import { auditRoadModel, auditWallImpact, ROAD_AUDIT_MODELS } from './helpers/vehicle-road-audit';
import { auditReservedBoundaries } from './helpers/vehicle-city-audit';

test('all models pass acceleration, stopping, reverse, steering, handbrake and eight-angle interaction road tests', () => {
  for (const model of ROAD_AUDIT_MODELS) auditRoadModel(model);
});
test('all models survive frontal and oblique wall impacts without remaining inside the obstacle', () => {
  for (const model of ROAD_AUDIT_MODELS) for (const heading of [0, Math.PI / 6, -Math.PI / 6]) auditWallImpact(model, heading);
});
test('every reserved model remains stationary and clear after accepted placements near all four world edges', () => {
  auditReservedBoundaries();
});
