import assert from 'node:assert/strict';

export function assertFramebuffer(pixels, label, darkHeadlightScene = false) {
  // The headlight fixture deliberately removes ambient illumination. In low mode
  // the sky reflection is also disabled: most unlit asphalt is below 4/255 luma.
  // A brightness-coverage test for daytime streets incorrectly rejects that scene.
  // Retain spatial coverage, opacity, contrast and palette tests, and separately
  // require actual on/off road illumination and solid-wall occlusion measurements.
  const minimumCoverage = darkHeadlightScene ? .15 : .35;
  assert.ok(Object.values(pixels).every(Number.isFinite) && pixels.width > 0 && pixels.height > 0
    && pixels.samples >= 1000 && pixels.nonBlackFraction > minimumCoverage && pixels.opaqueFraction > .99
    && pixels.lumaRange > 12 && pixels.uniqueQuantizedColors >= 16,
  `${label}: empty or uniform framebuffer (minimum lit coverage ${minimumCoverage}): ${JSON.stringify(pixels)}`);
}

export function assertHeadlightProbes(probes, label) {
  assert.ok(probes.length >= 6 && probes.every(probe => Object.values(probe).every(Number.isFinite)), `${label}: invalid headlight samples`);
  const exposed = probes.filter(probe => probe.z > -10), covered = probes.filter(probe => probe.z < -10);
  assert.ok(exposed.length >= 3 && covered.length >= 3, `${label}: missing exposed or covered road probes`);
  const addedNear = Math.max(...exposed.map(probe => probe.addedLight)), addedBehind = Math.max(...covered.map(probe => probe.addedLight));
  assert.ok(addedNear > 2, `${label}: headlights do not actually light the road (${addedNear})`);
  assert.ok(addedBehind < Math.max(2, addedNear * .25), `${label}: headlights shine through the opaque wall (${addedBehind} vs ${addedNear})`);
  return { addedNear, addedBehind };
}
