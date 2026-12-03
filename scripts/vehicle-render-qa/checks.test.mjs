import test from 'node:test';
import assert from 'node:assert/strict';
import { assertFramebuffer, assertHeadlightProbes } from './checks.mjs';

// Actual software-WebGL readings from the low-quality night fixture. Its shader
// and geometry checks passed; only the daytime brightness fraction rejected it.
const night = { width: 1170, height: 878, samples: 21168, nonBlackFraction: .26601473922902497,
  opaqueFraction: 1, lumaRange: 242.627, uniqueQuantizedColors: 20, checksum: 1072787 };
test('a deliberately dark, detailed headlight frame passes its scene-specific guard', () => {
  assert.doesNotThrow(() => assertFramebuffer(night, 'night', true));
  assert.throws(() => assertFramebuffer(night, 'ordinary street', false), /empty or uniform/);
});
test('dark-scene allowance still rejects black, flat, transparent and tiny-highlight frames', () => {
  for (const invalid of [
    { nonBlackFraction: 0, lumaRange: 0, uniqueQuantizedColors: 1 },
    { nonBlackFraction: 1, lumaRange: 0, uniqueQuantizedColors: 1 },
    { nonBlackFraction: .01 },
    { opaqueFraction: .3 },
    { samples: 20 },
    { lumaRange: NaN },
  ]) assert.throws(() => assertFramebuffer({ ...night, ...invalid }, 'invalid night', true), /empty or uniform/);
});
const probes = [-1, 0, 1].flatMap(x => [
  { x, z: -5, on: 34, off: 2, addedLight: 32 }, { x, z: -14, on: 2, off: 2, addedLight: 0 },
]);
test('headlight proof requires real surface lighting and a dark region behind the wall', () => {
  assert.deepEqual(assertHeadlightProbes(probes, 'measured beam'), { addedNear: 32, addedBehind: 0 });
  assert.throws(() => assertHeadlightProbes(probes.map(p => ({ ...p, addedLight: 0 })), 'missing beam'), /do not actually light/);
  assert.throws(() => assertHeadlightProbes(probes.map(p => ({ ...p, addedLight: 32 })), 'leaking beam'), /shine through/);
  assert.throws(() => assertHeadlightProbes([], 'missing probes'), /invalid headlight samples/);
});
