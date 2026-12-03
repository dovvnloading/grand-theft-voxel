/** CI browser acceptance; saves frames for human review after checking the framebuffer. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../../', import.meta.url)), output = path.join(root, 'artifacts/vehicle-render-qa');
const origin = process.env.VEHICLE_RENDER_QA_URL ?? 'http://127.0.0.1:4176';
const report = { status: 'running', startedAt: new Date().toISOString(), origin, browser: '', frames: [], illumination: [], warmCycles: null, errors: [],
  limitations: ['Software WebGL validates rendering correctness and bounded resource use, not physical-device frame rate.'], failure: null };
let server, browser, page, failure;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
await mkdir(output, { recursive: true });

function verify(frame, label) {
  assert.equal(frame.webgl.contextLost, false, `${label}: context lost`);
  assert.deepEqual(frame.webgl.contextErrors, [], `${label}: context errors`);
  assert.deepEqual(frame.webgl.shaderErrors, [], `${label}: shader errors`);
  assert.deepEqual(frame.webgl.glErrors, [], `${label}: WebGL errors`);
  assert.ok(frame.webgl.programCount > 0 && frame.webgl.calls > 0 && frame.webgl.triangles > 0, `${label}: no rendered geometry`);
  for (const program of frame.webgl.programs) assert.ok(program.linked && program.vertexCompiled && program.fragmentCompiled, `${label}: failed shader ${program.name}`);
  assert.ok(frame.pixels.samples >= 1000 && frame.pixels.nonBlackFraction > .35 && frame.pixels.opaqueFraction > .99
    && frame.pixels.lumaRange > 12 && frame.pixels.uniqueQuantizedColors >= 16, `${label}: empty or uniform framebuffer ${JSON.stringify(frame.pixels)}`);
  if (frame.effects) {
    const low = frame.preset === 'low', limits = low ? { smoke: 48, fire: 30, sparks: 48, debris: 28, marks: 72, waves: 2, sources: 4 }
      : { smoke: 128, fire: 72, sparks: 144, debris: 80, marks: 192, waves: 6, sources: 10 };
    for (const [key, limit] of Object.entries(limits)) assert.ok(frame.effects[key] <= limit, `${label}: ${key} budget exceeded`);
    assert.ok(frame.effects.drawCalls <= 6 && frame.effects.lights <= (low ? 1 : 2), `${label}: excessive effects batches or lights`);
  }
}
async function capture(label, frame) {
  verify(frame, label);
  const screenshot = `${label}.png`;
  await page.locator('#view').screenshot({ path: path.join(output, screenshot), timeout: 90_000 });
  report.frames.push({ label, screenshot, frame });
}
function htmlReport() {
  const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cards = report.frames.map(item => `<article><h2>${escape(item.label)}</h2><a href="${item.screenshot}"><img src="${item.screenshot}" alt="${escape(item.label)}" loading="lazy"></a><p>${item.frame.webgl.calls} render calls · ${item.frame.webgl.programCount} programs · view ${item.frame.camera.viewHeight.toFixed(1)} m</p></article>`).join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Vehicle render acceptance</title>
  <style>body{margin:0;padding:28px;background:#152028;color:#e8eddf;font:15px/1.5 system-ui,sans-serif}main{max-width:1500px;margin:auto}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(440px,1fr));gap:20px}article{padding:16px;border:1px solid #4e6268;background:#213138}h2{font-size:18px}img{width:100%;height:auto}a{color:#e1b676}pre{white-space:pre-wrap}</style>
  <main><h1>Vehicle production rendering</h1><p>Status: ${escape(report.status)} · ${escape(report.browser)}</p><p>Real meshes, projector lights, fire and damage shaders. Gameplay images use the full production city renderer at normal driving zoom. Each saved frame passed framebuffer and shader checks.</p><p><a href="report.json">Full measurements and acceptance report</a></p>${report.failure ? `<pre>${escape(report.failure)}</pre>` : ''}<section>${cards}</section></main></html>`;
}

try {
  if (!process.env.VEHICLE_RENDER_QA_URL) {
    server = spawn(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', '4176', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = ''; server.stdout.on('data', chunk => log += chunk); server.stderr.on('data', chunk => log += chunk);
    let ready = false;
    for (let i = 0; i < 120; i++) {
      try { if ((await fetch(origin)).ok) { ready = true; break; } } catch {}
      if (server.exitCode !== null) throw new Error(`Vite exited: ${log}`); await sleep(100);
    }
    assert.ok(ready, `Vite did not become ready: ${log}`);
  }
  browser = await chromium.launch({ headless: true,
    ...(process.env.VEHICLE_BROWSER_EXECUTABLE ? { executablePath: process.env.VEHICLE_BROWSER_EXECUTABLE } : {}),
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  report.browser = browser.version();
  page = await browser.newPage({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1 }); page.setDefaultTimeout(90_000);
  page.on('pageerror', error => report.errors.push({ kind: 'pageerror', message: String(error) }));
  page.on('console', message => { if (message.type() === 'error') report.errors.push({ kind: 'console', message: message.text() }); });
  page.on('response', response => { if (response.status() >= 400) report.errors.push({ kind: 'response', url: response.url(), status: response.status() }); });
  await page.goto(`${origin}/scripts/vehicle-render-qa/index.html`, { waitUntil: 'networkidle', timeout: 90_000 });
  await page.waitForFunction(() => window.__VEHICLE_RENDER_QA__?.snapshot().webgl.programCount > 0);
  const scenarios = ['pristine', 'headlights', 'front-damage', 'side-damage', 'burning', 'exploding', 'wreck', 'skid'];
  for (const preset of ['high', 'low', 'comfort']) for (const scenario of scenarios) {
    const frame = await page.evaluate(({ scenario, preset }) => {
      const qa = window.__VEHICLE_RENDER_QA__; qa.load(scenario, preset); return qa.snapshot();
    }, { scenario, preset });
    if (scenario === 'burning') assert.ok(frame.effects.sources > 0 && frame.effects.lights > 0, `${preset}: fire is not presented`);
    if (scenario === 'exploding' && preset !== 'comfort') assert.ok(frame.effects.fire > 0 && frame.effects.debris > 0, `${preset}: missing blast/debris`);
    if (scenario === 'wreck') assert.ok(frame.car.damage.exploded && frame.lights.every(light => light.intensity === 0), 'Wreck headlights remained powered');
    if (scenario === 'skid') assert.ok(frame.effects.marks > 0, `${preset}: no tire marks`);
    if (preset === 'comfort') assert.equal(frame.effects.waves, 0, 'Comfort mode retained an expanding pressure wave');
    await capture(`street-${scenario}-${preset}`, frame);
    if (scenario === 'headlights' && preset !== 'comfort') {
      const probes = await page.evaluate(() => window.__VEHICLE_RENDER_QA__.illumination());
      const exposed = probes.filter(probe => probe.z > -10), covered = probes.filter(probe => probe.z < -10);
      const addedNear = Math.max(...exposed.map(probe => probe.addedLight)), addedBehind = Math.max(...covered.map(probe => probe.addedLight));
      report.illumination.push({ preset, probes, addedNear, addedBehind });
      assert.ok(addedNear > 2, `${preset}: headlights do not actually light the road (${addedNear})`);
      assert.ok(addedBehind < Math.max(2, addedNear * .25), `${preset}: headlights shine through the opaque wall (${addedBehind} vs ${addedNear})`);
    }
  }
  const intact = report.frames.find(frame => frame.label === 'street-pristine-high').frame;
  for (const condition of ['front-damage', 'side-damage', 'burning', 'wreck']) {
    const damaged = report.frames.find(frame => frame.label === `street-${condition}-high`).frame;
    assert.notEqual(damaged.pixels.checksum, intact.pixels.checksum, `${condition}: framebuffer does not change from intact car`);
  }
  report.warmCycles = await page.evaluate(() => window.__VEHICLE_RENDER_QA__.warmCycles(6));
  for (const key of ['geometries', 'textures', 'programCount']) assert.equal(report.warmCycles.after[key], report.warmCycles.before[key], `Repeated transitions grew ${key}`);
  for (const [scenario, preset] of [['pristine', 'high'], ['front-damage', 'high'], ['burning', 'high'], ['exploding', 'high'], ['wreck', 'high'], ['burning', 'low'], ['burning', 'comfort']]) {
    const frame = await page.evaluate(({ scenario, preset }) => window.__VEHICLE_RENDER_QA__.gameplay(scenario, preset), { scenario, preset });
    assert.ok(Math.abs(frame.camera.viewHeight - 77) < .001, `${scenario}/${preset}: changed normal gameplay zoom`);
    await capture(`gameplay-${scenario}-${preset}`, frame);
  }
  assert.deepEqual(report.errors, [], `Browser errors: ${JSON.stringify(report.errors)}`);
  await page.evaluate(() => window.__VEHICLE_RENDER_QA__.dispose()); report.status = 'passed';
} catch (error) {
  report.status = 'failed'; report.failure = error instanceof Error ? error.stack : String(error); failure = error;
} finally {
  report.finishedAt = new Date().toISOString();
  await writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
  await writeFile(path.join(output, 'index.html'), htmlReport());
  await browser?.close(); server?.kill('SIGTERM');
}
if (failure) throw failure;
console.log(`Vehicle WebGL acceptance passed: ${report.frames.length} inspected frames, ${report.illumination.length} occlusion comparisons, bounded warm cycles.`);
