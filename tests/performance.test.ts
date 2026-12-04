import test from 'node:test';
import assert from 'node:assert/strict';
import { PerformanceCapture, type PerformanceFrame, type PerformanceMetadata } from '../game/performance';

const metadata: PerformanceMetadata = {
  version: '0.1.2', viewport: { width: 1920, height: 1080 }, pixelRatio: 1.5,
  quality: 'high', reducedMotion: false, reducedFlashes: false,
};
const frame = (frameMs: number, extra: Partial<PerformanceFrame> = {}): PerformanceFrame => ({
  frameMs, calls: 120, triangles: 80_000, geometries: 30, textures: 12, entities: 20,
  simulationSteps: 1, droppedSimulationMs: 0, ...extra,
});

test('a playtest excludes complete warmup frames and finishes after sixty measured active seconds', () => {
  const capture = new PerformanceCapture();
  assert.equal(capture.snapshot().status, 'idle');
  assert.equal(capture.snapshot().metrics, null);
  capture.start(metadata);
  for (let i = 0; i < 30; i++) capture.record(frame(100, { calls: 999 }));
  assert.equal(capture.status, 'recording');
  assert.equal(capture.snapshot().warmupElapsedMs, 3000);
  assert.equal(capture.snapshot().sampleCount, 0);
  for (let i = 0; i < 3000; i++) capture.record(frame(20));
  const result = capture.snapshot();
  assert.equal(capture.active, false);
  assert.equal(result.status, 'complete');
  assert.equal(result.sampleDurationMs, 60_000);
  assert.equal(result.sampleCount, 3000);
  assert.equal(result.minimumSampleReached, true);
  assert.equal(result.metrics?.averageFps, 50);
  assert.equal(result.metrics?.peak.calls, 120, 'warmup resources must not inflate measured peaks');
  capture.record(frame(1000));
  assert.deepEqual(capture.snapshot(), result, 'completed captures remain frozen');
});

test('raw stalled frames remain in exact percentiles and simulation time loss totals', () => {
  const capture = new PerformanceCapture({ warmupMs: 0 });
  capture.start(metadata);
  for (let n = 1; n <= 100; n++) capture.record(frame(n, {
    calls: n, geometries: 100 - n, textures: n % 10, entities: n % 25,
    simulationSteps: n % 6, droppedSimulationMs: n > 60 ? n - 60 : 0,
  }));
  capture.record(frame(2500, { calls: 2, geometries: 4, textures: 3, entities: 1, droppedSimulationMs: 2400 }));
  const result = capture.snapshot();
  assert.equal(result.sampleDurationMs, 7550);
  assert.equal(result.metrics?.averageFps, 101_000 / 7550);
  assert.equal(result.metrics?.medianMs, 51);
  assert.equal(result.metrics?.p95Ms, 96);
  assert.equal(result.metrics?.p99Ms, 100);
  assert.equal(result.metrics?.over33Ms, 68);
  assert.equal(result.metrics?.over50Ms, 51);
  assert.equal(result.metrics?.simulationSteps, 251);
  assert.equal(result.metrics?.droppedSimulationMs, 3220);
  assert.deepEqual(result.metrics?.start, { calls: 1, triangles: 80_000, geometries: 99, textures: 1, entities: 1 });
  assert.deepEqual(result.metrics?.end, { calls: 2, triangles: 80_000, geometries: 4, textures: 3, entities: 1 });
  assert.deepEqual(result.metrics?.peak, { calls: 100, triangles: 80_000, geometries: 99, textures: 9, entities: 24 });
});

test('pause signals do not advance active sampling and stopped reports retain an explicit reason', () => {
  const capture = new PerformanceCapture({ warmupMs: 0 });
  capture.start(metadata);
  capture.record(frame(10));
  capture.interrupt();
  capture.interrupt();
  const paused = capture.snapshot();
  assert.equal(paused.sampleDurationMs, 10);
  assert.equal(paused.interruptions, 1, 'blur followed by visibility must count one interruption');
  capture.record(frame(25));
  capture.interrupt();
  capture.stop('Viewport changed');
  capture.record(frame(50_000));
  const stopped = capture.snapshot();
  assert.equal(stopped.status, 'stopped');
  assert.equal(stopped.stopReason, 'Viewport changed');
  assert.equal(stopped.interruptions, 2);
  assert.equal(stopped.sampleCount, 2);
  assert.equal(stopped.sampleDurationMs, 35);
  assert.equal(stopped.minimumSampleReached, false);
  capture.stop('Another reason');
  assert.deepEqual(capture.snapshot(), stopped);
});

test('a short or capped capture is preserved without pretending to have reached its duration', () => {
  const capture = new PerformanceCapture({ warmupMs: 0, maxSamples: 3 });
  capture.start(metadata);
  for (let i = 0; i < 100; i++) capture.record(frame(1));
  const result = capture.snapshot();
  assert.equal(result.status, 'stopped');
  assert.equal(result.stopReason, 'Sample limit reached');
  assert.equal(result.sampleCount, 3);
  assert.equal(result.sampleDurationMs, 3);
  assert.equal(result.minimumSampleReached, false);
  capture.start(metadata);
  capture.stop();
  assert.equal(capture.snapshot().sampleCount, 0);
  assert.equal(capture.snapshot().metrics, null);
  assert.equal(capture.snapshot().stopReason, 'Stopped early');
});

test('metadata and snapshots cannot mutate stored measurements or leak caller-only fields', () => {
  const supplied = structuredClone(metadata);
  Object.assign(supplied, { privateDeviceName: 'Do not capture this' });
  const capture = new PerformanceCapture({ warmupMs: 0 });
  capture.start(supplied);
  supplied.viewport.width = 1;
  capture.record(frame(20));
  const first = capture.snapshot();
  first.metadata!.viewport.width = 2;
  first.metrics!.peak.calls = 1;
  capture.record(frame(40, { calls: 140 }));
  const next = capture.snapshot();
  assert.equal(next.metadata!.viewport.width, 1920);
  assert.equal('privateDeviceName' in next.metadata!, false);
  assert.equal(next.metrics!.peak.calls, 140);
  assert.equal(first.sampleCount, 1);
  assert.equal(first.metrics!.p99Ms, 20, 'earlier reports remain detached as sampling continues');
});

test('invalid frames and capture configuration cannot poison the numeric report', () => {
  const capture = new PerformanceCapture({ warmupMs: 0 });
  capture.start(metadata);
  for (const bad of [frame(NaN), frame(Infinity), frame(0), frame(-1), frame(10, { calls: NaN }), frame(10, { textures: -1 }), frame(10, { entities: .5 }), frame(10, { simulationSteps: Infinity }), frame(10, { droppedSimulationMs: -1 })]) capture.record(bad);
  capture.record(frame(20));
  const result = capture.snapshot();
  assert.equal(result.rejectedFrames, 9);
  assert.equal(result.sampleDurationMs, 20);
  assert.equal(result.metrics?.averageFps, 50);
  assert.ok(Object.values(result.metrics!).filter(value => typeof value === 'number').every(Number.isFinite));
  assert.throws(() => new PerformanceCapture({ maxSamples: 36_001 }), RangeError);
  assert.throws(() => new PerformanceCapture({ sampleDurationMs: Infinity }), RangeError);
  assert.throws(() => new PerformanceCapture({ minimumSampleMs: 70_000 }), RangeError);
  assert.throws(() => capture.start({ ...metadata, pixelRatio: NaN }), TypeError);
  assert.equal(capture.snapshot().sampleCount, 1, 'invalid metadata does not discard a valid session');
});

test('warmup boundaries never create artificial partial frame samples', () => {
  const capture = new PerformanceCapture({ warmupMs: 30, sampleDurationMs: 100, minimumSampleMs: 50 });
  capture.start(metadata);
  capture.record(frame(20));
  capture.interrupt();
  capture.record(frame(20));
  assert.equal(capture.snapshot().warmupElapsedMs, 40);
  capture.record(frame(60));
  assert.equal(capture.snapshot().minimumSampleReached, true);
  assert.equal(capture.snapshot().status, 'recording');
  capture.record(frame(60));
  const result = capture.snapshot();
  assert.equal(result.sampleCount, 2);
  assert.equal(result.sampleDurationMs, 120);
  assert.equal(result.metrics?.medianMs, 60);
  assert.equal(result.status, 'complete');
});

test('HUD progress tracks active warmup and samples while previously returned values stay detached', () => {
  const capture = new PerformanceCapture({ warmupMs: 30, sampleDurationMs: 100, minimumSampleMs: 50 });
  capture.start(metadata);
  capture.record(frame(20));
  const warming = capture.progress();
  assert.deepEqual(warming, {
    status: 'warming', warmupElapsedMs: 20, warmupTargetMs: 30,
    sampleDurationMs: 0, sampleTargetMs: 100, sampleCount: 0,
  });
  capture.record(frame(20));
  capture.record(frame(60));
  capture.interrupt();
  const paused = capture.progress();
  assert.deepEqual(paused, {
    status: 'recording', warmupElapsedMs: 40, warmupTargetMs: 30,
    sampleDurationMs: 60, sampleTargetMs: 100, sampleCount: 1,
  });
  paused.sampleDurationMs = 5000;
  capture.record(frame(60));
  assert.equal(capture.progress().status, 'complete');
  assert.equal(capture.progress().sampleDurationMs, 120);
  assert.equal(capture.progress().sampleCount, 2);
  assert.equal(warming.status, 'warming');
  assert.equal(warming.sampleCount, 0);
  assert.equal(capture.snapshot().metrics?.medianMs, 60);
});

test('frame work distinguishes delayed callbacks from long game work without relabelling frame intervals', () => {
  const capture = new PerformanceCapture({ warmupMs: 1000, sampleDurationMs: 25_000 });
  capture.start(metadata);
  capture.record(frame(1000, { frameWorkMs: 900, context: { visible: false, focused: false } }));
  for (let n = 1; n <= 20; n++) capture.record(frame(1000, {
    frameWorkMs: n, context: { visible: true, focused: n <= 15 },
  }));
  const result = capture.snapshot();
  assert.equal(result.metrics?.averageFps, 1);
  assert.equal(result.metrics?.medianMs, 1000);
  assert.deepEqual(result.metrics?.frameWork, { sampleCount: 20, meanMs: 10.5, p95Ms: 19, maximumMs: 20 });
  assert.deepEqual(result.metrics?.context, { sampleCount: 20, visibleFrames: 20, focusedFrames: 15 });
  capture.record(frame(1000, { frameWorkMs: 800, context: { visible: true, focused: true } }));
  assert.equal(capture.snapshot().metrics?.frameWork?.maximumMs, 800, 'real callback stalls remain visible');
  assert.equal(capture.snapshot().metrics?.frameWork?.meanMs, 1010 / 21);
});

test('optional work/context samples remain bounded, validated, resettable and detached', () => {
  const capture = new PerformanceCapture({ warmupMs: 0, maxSamples: 3 });
  capture.start(metadata);
  for (const invalid of [
    frame(20, { frameWorkMs: NaN }), frame(20, { frameWorkMs: Infinity }), frame(20, { frameWorkMs: -1 }),
    frame(20, { context: { visible: true, focused: 'yes' as unknown as boolean } }),
  ]) capture.record(invalid);
  capture.record(frame(20));
  capture.record(frame(20, { frameWorkMs: 0, context: { visible: true, focused: false } }));
  capture.record(frame(20, { frameWorkMs: 12, context: { visible: true, focused: true } }));
  const result = capture.snapshot();
  assert.equal(result.rejectedFrames, 4);
  assert.equal(result.status, 'stopped');
  assert.equal(result.sampleCount, 3);
  assert.deepEqual(result.metrics?.frameWork, { sampleCount: 2, meanMs: 6, p95Ms: 12, maximumMs: 12 });
  assert.deepEqual(result.metrics?.context, { sampleCount: 2, visibleFrames: 2, focusedFrames: 1 });
  result.metrics!.frameWork!.meanMs = 999;
  result.metrics!.context!.focusedFrames = 999;
  capture.record(frame(20, { frameWorkMs: 500 }));
  assert.equal(capture.snapshot().metrics?.frameWork?.meanMs, 6);
  assert.equal(capture.snapshot().metrics?.context?.focusedFrames, 1);
  capture.start(metadata);
  capture.record(frame(20));
  assert.equal(capture.snapshot().metrics?.frameWork, null);
  assert.equal(capture.snapshot().metrics?.context, null);
});
