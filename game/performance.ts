/** Local, renderer-independent measurements for an explicitly started playtest.
 * Feed raw requestAnimationFrame intervals, never the clamped simulation delta.
 * The caller excludes menus, hidden tabs and the first interval after resuming.
 * Nothing in this module reads device identity, persists data or sends telemetry.
 */
import type { SeasonSetting, WeatherSetting } from './climate';

export interface PerformanceMetadata {
  version: string;
  viewport: { width: number; height: number };
  pixelRatio: number;
  quality: 'high' | 'low';
  reducedMotion: boolean;
  reducedFlashes: boolean;
  season?: SeasonSetting;
  weather?: WeatherSetting;
}

export interface RenderCounters {
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
  entities: number;
}

export interface PerformanceFrame extends RenderCounters {
  frameMs: number;
  /** Wall time inside the game callback through render submission and UI.
   * This excludes asynchronous GPU execution and display-present time. */
  frameWorkMs?: number;
  context?: { focused: boolean; visible: boolean };
  simulationSteps?: number;
  droppedSimulationMs?: number;
}

export type PerformanceCaptureStatus = 'idle' | 'warming' | 'recording' | 'complete' | 'stopped';

export interface PerformanceMetrics {
  /** Frames divided by measured active time; not an average of per-frame FPS. */
  averageFps: number;
  /** Exact nearest-rank percentiles of the retained raw frame intervals. */
  medianMs: number;
  p95Ms: number;
  p99Ms: number;
  /** Threshold is 1000 / 30 ms (displayed as 33.3 ms), with strict > comparison. */
  over33Ms: number;
  over50Ms: number;
  simulationSteps: number;
  droppedSimulationMs: number;
  frameWork: { sampleCount: number; meanMs: number; p95Ms: number; maximumMs: number } | null;
  context: { sampleCount: number; focusedFrames: number; visibleFrames: number } | null;
  start: RenderCounters;
  end: RenderCounters;
  peak: RenderCounters;
}

/** Constant-cost progress for the in-game HUD; no frame statistics are computed. */
export interface PerformanceProgress {
  status: PerformanceCaptureStatus;
  warmupElapsedMs: number;
  warmupTargetMs: number;
  sampleDurationMs: number;
  sampleTargetMs: number;
  sampleCount: number;
}

export interface PerformanceSnapshot extends PerformanceProgress {
  schemaVersion: 1;
  metadata: PerformanceMetadata | null;
  minimumSampleMs: number;
  minimumSampleReached: boolean;
  interruptions: number;
  rejectedFrames: number;
  stopReason: string | null;
  metrics: PerformanceMetrics | null;
}

interface CaptureOptions {
  warmupMs?: number;
  sampleDurationMs?: number;
  minimumSampleMs?: number;
  maxSamples?: number;
}

const DEFAULT_WARMUP_MS = 3_000;
const DEFAULT_SAMPLE_MS = 60_000;
const DEFAULT_MINIMUM_MS = 30_000;
// 60 seconds at 600 Hz. An unusually fast or malformed source stops explicitly
// at this limit instead of evicting earlier frames and biasing the percentiles.
const MAX_SAMPLES = 36_000;
const counterKeys = ['calls', 'triangles', 'geometries', 'textures', 'entities'] as const;
const validDuration = (value: number) => Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER;
const validCount = (value: number) => Number.isSafeInteger(value) && value >= 0;
const counters = (frame: RenderCounters): RenderCounters => ({
  calls: frame.calls, triangles: frame.triangles, geometries: frame.geometries,
  textures: frame.textures, entities: frame.entities,
});
const copyMetadata = (metadata: PerformanceMetadata): PerformanceMetadata => ({
  version: metadata.version,
  viewport: { width: metadata.viewport.width, height: metadata.viewport.height },
  pixelRatio: metadata.pixelRatio,
  quality: metadata.quality,
  reducedMotion: metadata.reducedMotion,
  reducedFlashes: metadata.reducedFlashes,
  ...(metadata.season && { season: metadata.season }),
  ...(metadata.weather && { weather: metadata.weather }),
});

export class PerformanceCapture {
  private phase: PerformanceCaptureStatus = 'idle';
  private metadata: PerformanceMetadata | null = null;
  private frameTimes: number[] = [];
  private frameWorkTimes: number[] = [];
  private frameWorkTotalMs = 0;
  private contextSamples = 0;
  private focusedFrames = 0;
  private visibleFrames = 0;
  private warmupElapsedMs = 0;
  private sampleDurationMs = 0;
  private interruptions = 0;
  private rejectedFrames = 0;
  private interruptionPending = false;
  private stopReason: string | null = null;
  private over33Ms = 0;
  private over50Ms = 0;
  private simulationSteps = 0;
  private droppedSimulationMs = 0;
  private first: RenderCounters | null = null;
  private last: RenderCounters | null = null;
  private peak: RenderCounters | null = null;
  private cachedMetrics: PerformanceMetrics | null = null;
  private metricsDirty = false;
  private readonly warmupTargetMs: number;
  private readonly sampleTargetMs: number;
  private readonly minimumSampleMs: number;
  private readonly maxSamples: number;

  constructor(options: CaptureOptions = {}) {
    this.warmupTargetMs = options.warmupMs ?? DEFAULT_WARMUP_MS;
    this.sampleTargetMs = options.sampleDurationMs ?? DEFAULT_SAMPLE_MS;
    this.minimumSampleMs = options.minimumSampleMs ?? Math.min(DEFAULT_MINIMUM_MS, this.sampleTargetMs);
    this.maxSamples = options.maxSamples ?? MAX_SAMPLES;
    if (!validDuration(this.warmupTargetMs) || !validDuration(this.sampleTargetMs) || this.sampleTargetMs <= 0
      || !validDuration(this.minimumSampleMs) || this.minimumSampleMs <= 0 || this.minimumSampleMs > this.sampleTargetMs
      || !validCount(this.maxSamples) || this.maxSamples < 1 || this.maxSamples > MAX_SAMPLES) {
      throw new RangeError('Performance capture requires finite durations and a bounded sample count.');
    }
  }

  get status(): PerformanceCaptureStatus { return this.phase; }
  get active(): boolean { return this.phase === 'warming' || this.phase === 'recording'; }

  start(metadata: PerformanceMetadata): void {
    if (!metadata || typeof metadata.version !== 'string' || !metadata.version.trim()
      || !metadata.viewport || !validCount(metadata.viewport.width) || metadata.viewport.width === 0
      || !validCount(metadata.viewport.height) || metadata.viewport.height === 0
      || !validDuration(metadata.pixelRatio) || metadata.pixelRatio <= 0
      || !['high', 'low'].includes(metadata.quality)
      || typeof metadata.reducedMotion !== 'boolean' || typeof metadata.reducedFlashes !== 'boolean') {
      throw new TypeError('Performance capture requires the current viewport and rendering settings.');
    }
    this.metadata = copyMetadata(metadata);
    this.phase = this.warmupTargetMs === 0 ? 'recording' : 'warming';
    this.frameTimes = [];
    this.frameWorkTimes = [];
    this.frameWorkTotalMs = this.contextSamples = this.focusedFrames = this.visibleFrames = 0;
    this.warmupElapsedMs = this.sampleDurationMs = 0;
    this.interruptions = this.rejectedFrames = 0;
    this.interruptionPending = false;
    this.stopReason = null;
    this.over33Ms = this.over50Ms = this.simulationSteps = this.droppedSimulationMs = 0;
    this.first = this.last = this.peak = null;
    this.cachedMetrics = null;
    this.metricsDirty = false;
  }

  record(frame: PerformanceFrame): void {
    if (!this.active) return;
    const steps = frame.simulationSteps ?? 0;
    const dropped = frame.droppedSimulationMs ?? 0;
    if (!validDuration(frame.frameMs) || frame.frameMs < Number.EPSILON
      || (frame.frameWorkMs !== undefined && !validDuration(frame.frameWorkMs))
      || (frame.context !== undefined && (!frame.context || typeof frame.context.focused !== 'boolean' || typeof frame.context.visible !== 'boolean'))
      || counterKeys.some(key => !validCount(frame[key])) || !validCount(steps) || !validDuration(dropped)) {
      this.rejectedFrames++;
      return;
    }
    this.interruptionPending = false;
    if (this.phase === 'warming') {
      this.warmupElapsedMs += frame.frameMs;
      // Exclude the whole boundary frame: cutting it would invent a frame time.
      if (this.warmupElapsedMs >= this.warmupTargetMs) this.phase = 'recording';
      return;
    }
    this.frameTimes.push(frame.frameMs);
    if (frame.frameWorkMs !== undefined) { this.frameWorkTimes.push(frame.frameWorkMs); this.frameWorkTotalMs += frame.frameWorkMs; }
    if (frame.context) {
      this.contextSamples++;
      this.focusedFrames += Number(frame.context.focused);
      this.visibleFrames += Number(frame.context.visible);
    }
    this.sampleDurationMs += frame.frameMs;
    this.over33Ms += Number(frame.frameMs > 1000 / 30);
    this.over50Ms += Number(frame.frameMs > 50);
    this.simulationSteps += steps;
    this.droppedSimulationMs += dropped;
    this.first ??= counters(frame);
    this.last = counters(frame);
    this.peak ??= counters(frame);
    for (const key of counterKeys) this.peak[key] = Math.max(this.peak[key], frame[key]);
    this.metricsDirty = true;
    if (this.sampleDurationMs >= this.sampleTargetMs) {
      this.phase = 'complete';
      this.stopReason = 'Sample duration reached';
    } else if (this.frameTimes.length >= this.maxSamples) {
      this.stop('Sample limit reached');
    }
  }

  /** Pauses do not accrue active time. Duplicate blur/visibility signals count once. */
  interrupt(): void {
    if (!this.active || this.interruptionPending) return;
    this.interruptions++;
    this.interruptionPending = true;
  }

  /** Keeps partial measurements. A stopped capture is never labelled complete. */
  stop(reason = 'Stopped early'): void {
    if (!this.active) return;
    this.phase = 'stopped';
    this.stopReason = reason || 'Stopped early';
  }

  /** Safe for the active HUD: read scalar counters without sorting frame times. */
  progress(): PerformanceProgress {
    return {
      status: this.phase,
      warmupElapsedMs: this.warmupElapsedMs, warmupTargetMs: this.warmupTargetMs,
      sampleDurationMs: this.sampleDurationMs, sampleTargetMs: this.sampleTargetMs,
      sampleCount: this.frameTimes.length,
    };
  }

  /** Full report for paused dialogs, terminal results and explicit export. */
  snapshot(): PerformanceSnapshot {
    if (this.metricsDirty) {
      const sorted = [...this.frameTimes].sort((a, b) => a - b);
      const workSorted = [...this.frameWorkTimes].sort((a, b) => a - b);
      const percentile = (p: number) => sorted[Math.max(0, Math.ceil(sorted.length * p) - 1)];
      this.cachedMetrics = {
        averageFps: this.frameTimes.length * 1000 / this.sampleDurationMs,
        medianMs: percentile(.5), p95Ms: percentile(.95), p99Ms: percentile(.99),
        over33Ms: this.over33Ms, over50Ms: this.over50Ms,
        simulationSteps: this.simulationSteps, droppedSimulationMs: this.droppedSimulationMs,
        frameWork: workSorted.length ? {
          sampleCount: workSorted.length, meanMs: this.frameWorkTotalMs / workSorted.length,
          p95Ms: workSorted[Math.ceil(workSorted.length * .95) - 1], maximumMs: workSorted[workSorted.length - 1],
        } : null,
        context: this.contextSamples ? { sampleCount: this.contextSamples, focusedFrames: this.focusedFrames, visibleFrames: this.visibleFrames } : null,
        start: { ...this.first! }, end: { ...this.last! }, peak: { ...this.peak! },
      };
      this.metricsDirty = false;
    }
    const metrics = this.cachedMetrics;
    return {
      schemaVersion: 1, status: this.phase,
      metadata: this.metadata ? copyMetadata(this.metadata) : null,
      warmupElapsedMs: this.warmupElapsedMs, warmupTargetMs: this.warmupTargetMs,
      sampleDurationMs: this.sampleDurationMs, sampleTargetMs: this.sampleTargetMs,
      minimumSampleMs: this.minimumSampleMs,
      minimumSampleReached: this.sampleDurationMs >= this.minimumSampleMs,
      sampleCount: this.frameTimes.length, interruptions: this.interruptions,
      rejectedFrames: this.rejectedFrames, stopReason: this.stopReason,
      metrics: metrics ? { ...metrics, frameWork: metrics.frameWork ? { ...metrics.frameWork } : null,
        context: metrics.context ? { ...metrics.context } : null,
        start: { ...metrics.start }, end: { ...metrics.end }, peak: { ...metrics.peak } } : null,
    };
  }
}
