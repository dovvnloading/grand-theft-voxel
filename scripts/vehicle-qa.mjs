/** Repeatable behavioral fleet QA. No browser, WebGL, or downloaded assets.
 * npm run vehicles:qa -- --json dist/vehicle-qa-report.json */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { auditRoadModel, auditWallImpact, ROAD_AUDIT_MODELS } from '../tests/helpers/vehicle-road-audit.ts';
import { auditCitySoak, auditReservedBoundaries } from '../tests/helpers/vehicle-city-audit.ts';

const args = process.argv.slice(2);
if (args.length && (args.length !== 2 || args[0] !== '--json' || !args[1])) {
  console.error('Usage: npm run vehicles:qa -- [--json report-path.json]'); process.exit(2);
}
const started = performance.now();
const report = { schemaVersion: 1, status: 'running', modelCount: ROAD_AUDIT_MODELS.length,
  scope: 'Deterministic simulation and interaction QA. Does not measure WebGL rendering or browser frame rates.',
  roadModels: [], wallImpacts: [], reservedBoundaryCases: 0, citySoaks: [], deterministicReplay: null, failures: [] };
function check(label, fn) {
  try { return fn(); }
  catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    report.failures.push({ case: label, message }); console.error(`FAIL ${label}: ${message}`); return undefined;
  }
}
for (const model of ROAD_AUDIT_MODELS) {
  const road = check(`road/${model.id}`, () => auditRoadModel(model));
  if (road) report.roadModels.push(road);
  for (const heading of [0, Math.PI / 6, -Math.PI / 6]) {
    const impact = check(`wall/${model.id}/${heading}`, () => auditWallImpact(model, heading));
    if (impact) report.wallImpacts.push(impact);
  }
}
console.log(`Road tests: ${report.roadModels.length}/${report.modelCount}; wall impacts: ${report.wallImpacts.length}/${report.modelCount * 3}`);
report.reservedBoundaryCases = check('reserved/boundaries', auditReservedBoundaries) ?? 0;
console.log(`Accepted reserved placements checked over actual ticks: ${report.reservedBoundaryCases}`);
for (const seed of [1, 42, 1998, 2026, 0x7fffffff, 0xffffffff]) {
  const result = check(`city/${seed}`, () => auditCitySoak(seed, 180));
  if (result) { report.citySoaks.push(result); console.log(`City seed ${seed}: ${result.frames} ticks, ${result.poseSamples} body samples, peak ${result.peakVehicles}/${result.populationLimit} vehicles`); }
}
const original = report.citySoaks.find(result => result.seed === 1998);
if (original) {
  const replay = check('city/deterministic-replay', () => {
    const repeated = auditCitySoak(1998, 180);
    assert.equal(repeated.fingerprint, original.fingerprint, 'identical inputs and seed must reproduce the complete final state');
    return { seed: 1998, simulatedSeconds: 180, fingerprint: repeated.fingerprint, matches: true };
  });
  report.deterministicReplay = replay ?? null;
}
check('coverage/completed-matrix', () => {
  assert.equal(report.roadModels.length, report.modelCount, 'every road model must complete');
  assert.equal(report.wallImpacts.length, report.modelCount * 3, 'every planned wall impact must complete');
  const reserved = ROAD_AUDIT_MODELS.filter(model => model.availability.trafficWeight === 0 && model.availability.parkedWeight === 0).length;
  assert.equal(report.reservedBoundaryCases, reserved * 16, 'every reserved placement must complete');
  assert.equal(report.citySoaks.length, 6, 'every seeded soak must complete');
  assert.equal(report.deterministicReplay?.matches, true, 'deterministic replay must complete');
});
report.status = report.failures.length ? 'failed' : 'passed';
report.elapsedMs = Math.round(performance.now() - started);
report.summary = { roadModels: report.roadModels.length, wallImpacts: report.wallImpacts.length,
  entryExitPairs: report.roadModels.reduce((n, item) => n + item.exitHeadings, 0), reservedBoundaryCases: report.reservedBoundaryCases,
  citySeeds: report.citySoaks.length, cityTicks: report.citySoaks.reduce((n, item) => n + item.frames, 0),
  cityBodySamples: report.citySoaks.reduce((n, item) => n + item.poseSamples, 0), failures: report.failures.length };
if (args.length) {
  const destination = resolve(args[1]); mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, JSON.stringify(report, null, 2) + '\n'); console.log(`QA report: ${args[1]}`);
}
console.log(`Vehicle QA ${report.status}: ${JSON.stringify(report.summary)} (${report.elapsedMs} ms)`);
process.exitCode = report.failures.length ? 1 : 0;
