import { menuHeading } from './ui-menu-print';
import { sign } from './ui-art';
import type { PerformanceCapture, PerformanceProgress } from './performance';

type Snapshot = ReturnType<PerformanceCapture['snapshot']>;

export const performanceDialog = `
<section id="performance-screen" class="modal performance-panel" role="dialog" aria-modal="true" aria-labelledby="performance-title" hidden>
 ${menuHeading('gauges', 'performance-title', 'Performance check', 'Rook &amp; Venn / Road test', 'Close performance check')}
 <p class="modal-intro">Measure a minute behind the wheel. Compare the same route in High and Performance graphics to find the smoother ride.</p>
 <div class="capture-summary"><span id="performance-status" role="status">READY TO CAPTURE</span><span id="performance-duration">0 / 60 S</span></div>
 <progress id="performance-progress" max="60" value="0" aria-label="Active gameplay seconds captured"></progress>
 <p id="performance-context" class="performance-context">Three seconds of warm-up, then 60 seconds of active play. Menus and time away from the game are excluded.</p>
 <div class="performance-metrics">
  <div><span>AVERAGE FPS</span><strong id="performance-fps">—</strong></div>
  <div><span>MEDIAN FRAME</span><strong id="performance-median">—</strong></div>
  <div><span>95TH PERCENTILE</span><strong id="performance-p95">—</strong></div>
  <div><span>99TH PERCENTILE</span><strong id="performance-p99">—</strong></div>
 </div>
 <p class="performance-explainer">Lower frame times are smoother. The 95th and 99th percentiles show the slower frames; 16.7 ms per frame corresponds to 60 fps.</p>
 <dl class="performance-details">
  <div><dt>Frames over 33.3 / 50 ms</dt><dd id="performance-slow">—</dd></div>
  <div><dt>Frames sampled / pauses</dt><dd id="performance-samples">—</dd></div>
  <div><dt>Simulation time not advanced</dt><dd id="performance-dropped">—</dd></div>
  <div><dt>Game frame work · mean / 95th percentile</dt><dd id="performance-work">—</dd></div>
  <div><dt>Visible / focused samples</dt><dd id="performance-focus">—</dd></div>
 </dl>
 <p id="performance-work-note" class="performance-explainer">Frame work measures time spent running the game and submitting its draw commands. It excludes asynchronous GPU execution and display presentation. Compare it with the frame interval above to distinguish game work from time waiting between callbacks.</p>
 <div class="performance-table-wrap"><table class="performance-table"><caption>Rendering load during the sample</caption><thead><tr><th scope="col">Resource</th><th scope="col">Start</th><th scope="col">End</th><th scope="col">Peak</th></tr></thead><tbody id="performance-resources"></tbody></table></div>
 <p class="fine-print">Geometry and texture counts are allocated rendering resources, not memory in bytes. This measures browser frame delivery, not GPU execution time or a hardware certification. Add your device and browser details when sharing the report.</p>
 <div class="performance-actions"><button id="capture-start" class="primary-button compact" data-action="capture-start">${sign('road-capture')} <span id="capture-start-label">START CAPTURE &amp; DRIVE</span></button><button id="capture-stop" class="text-button" data-action="capture-stop" hidden>${sign('road-stop')} STOP CAPTURE</button><button id="capture-export" class="text-button" data-action="capture-export" disabled>${sign('road-report')} DOWNLOAD REPORT</button></div>
 <p class="fine-print">The report stays in this tab until downloaded. It contains performance numbers and graphics settings. Nothing is sent automatically.</p>
</section>`;

const count = (value: number) => Math.round(value).toLocaleString('en-US');
const ms = (value: number) => `${value.toFixed(1)} ms`;

export function updatePerformanceHud(root: HTMLElement, progress: PerformanceProgress): void {
  const hud = root.querySelector<HTMLElement>('#capture-hud')!;
  const active = progress.status === 'warming' || progress.status === 'recording';
  hud.hidden = !active;
  if (!active) return;
  const label = progress.status === 'warming'
    ? `WARMING UP · ${Math.max(0, Math.ceil((progress.warmupTargetMs - progress.warmupElapsedMs) / 1000))} S`
    : `MEASURING · ${Math.floor(progress.sampleDurationMs / 1000)} / ${progress.sampleTargetMs / 1000} S`;
  const readout = hud.querySelector<HTMLElement>('[data-capture-label]')!;
  if (readout.textContent !== label) readout.textContent = label;
}

/** Update at a modest cadence; percentile calculation is not part of every draw. */
export function updatePerformanceView(root: HTMLElement, snapshot: Snapshot): void {
  const get = (id: string) => root.querySelector<HTMLElement>(`#${id}`)!;
  const text = (id: string, value: string) => { const el = get(id); if (el.textContent !== value) el.textContent = value; };
  const active = snapshot.status === 'warming' || snapshot.status === 'recording';
  const stopHadFocus = document.activeElement === get('capture-stop');
  const sampledSeconds = snapshot.sampleDurationMs / 1000;
  const targetSeconds = snapshot.sampleTargetMs / 1000;
  const status = snapshot.status === 'warming' ? 'WARMING UP'
    : snapshot.status === 'recording' ? 'CAPTURE PAUSED IN MENUS'
      : snapshot.status === 'complete' ? 'CAPTURE COMPLETE'
        : snapshot.status === 'stopped' ? 'CAPTURE STOPPED' : 'READY TO CAPTURE';
  text('performance-status', status);
  text('performance-duration', `${sampledSeconds.toFixed(1)} / ${targetSeconds} S`);
  const progress = get('performance-progress') as HTMLProgressElement;
  progress.max = targetSeconds; progress.value = sampledSeconds;
  const metadata = snapshot.metadata;
  const conditions = metadata ? `${metadata.viewport.width} × ${metadata.viewport.height} · ${metadata.quality === 'high' ? 'High' : 'Performance'} graphics · render scale ${metadata.pixelRatio.toFixed(2)} · v${metadata.version}` : '';
  const note = snapshot.stopReason ? ` ${snapshot.stopReason}.` : '';
  text('performance-context', metadata
    ? `${conditions}. ${snapshot.sampleDurationMs < snapshot.minimumSampleMs ? 'Capture at least 30 active seconds before comparing results.' : `${sampledSeconds.toFixed(1)} active seconds sampled.`}${note}`
    : 'Three seconds of warm-up, then 60 seconds of active play. Menus and time away from the game are excluded.');
  const metrics = snapshot.metrics;
  text('performance-fps', metrics ? metrics.averageFps.toFixed(1) : '—');
  text('performance-median', metrics ? ms(metrics.medianMs) : '—');
  text('performance-p95', metrics ? ms(metrics.p95Ms) : '—');
  text('performance-p99', metrics ? ms(metrics.p99Ms) : '—');
  text('performance-slow', metrics ? `${count(metrics.over33Ms)} / ${count(metrics.over50Ms)}` : '—');
  text('performance-samples', `${count(snapshot.sampleCount)} / ${count(snapshot.interruptions)}`);
  text('performance-dropped', metrics ? ms(metrics.droppedSimulationMs) : '—');
  const work = metrics?.frameWork, context = metrics?.context;
  text('performance-work', work ? `${ms(work.meanMs)} / ${ms(work.p95Ms)} · ${count(work.sampleCount)} samples` : 'Not recorded');
  text('performance-focus', context ? `${count(context.visibleFrames)} visible / ${count(context.focusedFrames)} focused of ${count(context.sampleCount)}` : 'Not recorded');
  const labels = { calls: 'Draw calls / frame', triangles: 'Triangles / frame', geometries: 'Geometries', textures: 'Textures', entities: 'Vehicles' };
  const rows = Object.entries(labels).map(([key, label]) => {
    const stat = key as keyof typeof labels;
    return `<tr><th scope="row">${label}</th>${(['start', 'end', 'peak'] as const).map(moment => `<td>${metrics ? count(metrics[moment][stat]) : '—'}</td>`).join('')}</tr>`;
  }).join('');
  if (get('performance-resources').innerHTML !== rows) get('performance-resources').innerHTML = rows;
  text('capture-start-label', active ? 'RESUME CAPTURE & DRIVE' : snapshot.status === 'idle' ? 'START CAPTURE & DRIVE' : 'START NEW CAPTURE');
  get('capture-stop').hidden = !active;
  (get('capture-export') as HTMLButtonElement).disabled = snapshot.sampleCount === 0;
  if (!active && stopHadFocus) get(snapshot.sampleCount > 0 ? 'capture-export' : 'capture-start').focus();
  updatePerformanceHud(root, snapshot);
}
