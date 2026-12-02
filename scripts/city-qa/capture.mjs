/** Reuse an already-authorized Playwright browser and Vite origin; this module launches neither. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const viewport = { width: 1120, height: 700 };
// City-wide limits match tests/city-world.test.ts. The wider review crops receive
// a conservative nearby-batch ceiling rather than an unmeasured frame-rate target.
const limits = Object.freeze({ geometryBatches: 240, sharedBoxMaterials: 4, signTextures: 96, visibleCityBatches: 96 });
const expectedViews = ['rail-crossing', 'switchyard', 'rook-venn-driveway', 'harbor', 'blackglass', 'low-ward', 'crown-hill', 'municipal-core', 'freighter'];
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

function verify(frame) {
  const id = frame.view.id;
  assert.equal(frame.webgl.contextLost, false, `${id}: WebGL context lost`);
  assert.deepEqual(frame.webgl.contextErrors, [], `${id}: context errors`);
  assert.deepEqual(frame.webgl.glErrors, [], `${id}: WebGL errors`);
  assert.deepEqual(frame.webgl.shaderErrors, [], `${id}: shader errors`);
  assert.ok(frame.webgl.programCount > 0, `${id}: no compiled programs`);
  assert.ok(frame.webgl.cityProfilePrograms > 0, `${id}: the production city profile shader was not compiled`);
  for (const program of frame.webgl.programs) {
    assert.ok(program.linked && program.vertexCompiled && program.fragmentCompiled,
      `${id}: shader ${program.name}/${program.id} failed: ${program.log ?? ''}`);
  }
  for (const [key, value] of Object.entries(frame.stats)) {
    assert.ok(Number.isFinite(value) && value > 0, `${id}: invalid render ${key}: ${value}`);
  }
  for (const [key, value] of Object.entries(frame.city)) {
    assert.ok(Number.isFinite(value) && value > 0, `${id}: invalid city ${key}: ${value}`);
  }
  assert.ok(frame.city.geometryBatches <= limits.geometryBatches, `${id}: city geometry batch budget exceeded`);
  assert.equal(frame.city.sharedBoxMaterials, limits.sharedBoxMaterials, `${id}: shared material budget changed`);
  assert.ok(frame.city.signTextures <= limits.signTextures, `${id}: sign texture budget exceeded`);
  assert.ok(frame.city.boxInstances > 35_000, `${id}: city instance population is unexpectedly empty`);
  assert.ok(Number.isFinite(frame.visibleCityBatches) && frame.visibleCityBatches > 0
    && frame.visibleCityBatches <= limits.visibleCityBatches, `${id}: nearby city batch budget exceeded`);
  assert.ok(frame.visibleCityBatches < frame.city.geometryBatches / 2, `${id}: distant city batches are not culled`);
  for (const value of [...frame.camera.position, ...frame.camera.projection, ...frame.camera.world, ...Object.values(frame.camera.groundBounds)]) {
    assert.ok(Number.isFinite(value), `${id}: non-finite camera transform`);
  }
  assert.ok(frame.camera.center && Math.abs(frame.camera.center.x - frame.view.x) < .01
    && Math.abs(frame.camera.center.z - frame.view.z) < .01, `${id}: camera missed the fixed inspection center`);
  assert.ok(Math.abs(frame.camera.viewHeight - frame.view.viewHeight) < .001, `${id}: incorrect inspection zoom`);
  assert.equal(frame.quality, frame.view.quality, `${id}: incorrect quality preset`);
  assert.equal(frame.render.shadows, frame.quality === 'high', `${id}: production shadow setting disagrees with quality`);
  assert.equal(frame.render.pixelRatio, frame.quality === 'high' ? 1 : .75, `${id}: production render scale disagrees with quality`);
  assert.equal(frame.reducedMotion, true); assert.equal(frame.reducedFlashes, true);
  assert.equal(frame.seed, 1998); assert.equal(frame.simulationTime, 0); assert.equal(frame.tick, 0);
  assert.equal(frame.climate.season, 'autumn'); assert.equal(frame.climate.weather, frame.view.weather);
  assert.equal(frame.climate.blend, 1);
  assert.ok(frame.pixels.width > 0 && frame.pixels.height > 0, `${id}: empty drawing buffer`);
  assert.ok(frame.pixels.samples >= 1000 && frame.pixels.uniqueQuantizedColors >= 16
    && frame.pixels.lumaRange >= 12 && frame.pixels.nonBlackFraction > .3 && frame.pixels.opaqueFraction > .99,
    `${id}: blank or nearly uniform WebGL framebuffer: ${JSON.stringify(frame.pixels)}`);
}

function htmlReport(report) {
  const cards = report.views.map(view => `<article><h2>${escapeHtml(view.frame.view.title)}</h2>
    <a href="${view.screenshot}"><img src="${view.screenshot}" alt="${escapeHtml(view.frame.view.title)} — production WebGL capture" loading="lazy"></a>
    <p>${escapeHtml(view.frame.quality)} · ${escapeHtml(view.frame.climate.season)} / ${escapeHtml(view.frame.climate.weather)} · center ${view.frame.view.x}, ${view.frame.view.z}</p>
    <p>${view.frame.visibleCityBatches} nearby city batches · ${view.frame.stats.calls} render calls across enabled passes · ${view.frame.webgl.programCount} compiled programs</p></article>`).join('\n');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>City production WebGL review</title><style>body{margin:0;padding:28px;background:#102025;color:#e4ece3;font:15px/1.55 system-ui,sans-serif}main{max-width:1360px;margin:auto}h1{margin:0 0 8px}h2{font-size:19px;margin:0 0 12px}p{color:#b7cbc2}a{color:#e0bb7c}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,540px),1fr));gap:22px}article{padding:16px;border:1px solid #415357;background:#192e33}img{display:block;width:100%;height:auto}pre{white-space:pre-wrap;overflow-wrap:anywhere;color:#ffbaa5}</style>
  <main><h1>CITY / PRODUCTION WEBGL REVIEW</h1><p>Status: <strong>${escapeHtml(report.status)}</strong> · ${escapeHtml(report.browser)} · viewport ${viewport.width} × ${viewport.height}</p>
  <p>Real GameRenderer, city geometry, materials, signs and post-processing. Nine fixed inspection frames, seeded population, paused simulation and reduced motion. Blackglass exercises wet surfaces. These checks do not measure frame rate or validate gameplay traversal.</p>
  <p><a href="report.json">Render checks and fixture metadata</a></p>${report.failure ? `<pre>${escapeHtml(report.failure)}</pre>` : ''}<section>${cards}</section></main></html>`;
}

/**
 * Capture the nine focused production-city views using an existing browser.
 * Owns and closes only the page it creates; saves report.json even on failure.
 * @param {import('playwright').Browser} browser
 * @param {string} origin Existing Vite development-server origin.
 * @param {string} output Directory for PNGs, JSON and an HTML contact sheet.
 */
export async function captureCityReview(browser, origin, output) {
  await mkdir(output, { recursive: true });
  const report = { fixture: 'city-production-webgl', status: 'running', startedAt: new Date().toISOString(),
    origin, browser: browser.version(), viewport, limits, metadata: null, views: [], errors: [], screenshots: [], disposed: false };
  /** @type {import('playwright').Page | undefined} */
  let page;
  let failure;
  try {
    page = await browser.newPage({ viewport, deviceScaleFactor: 1, reducedMotion: 'reduce', colorScheme: 'dark', locale: 'en-US', timezoneId: 'UTC' });
    page.setDefaultTimeout(90_000);
    page.on('pageerror', error => report.errors.push({ kind: 'pageerror', message: String(error) }));
    page.on('console', message => { if (message.type() === 'error') report.errors.push({ kind: 'console', message: message.text(), location: message.location() }); });
    page.on('response', response => { if (response.status() >= 400) report.errors.push({ kind: 'response', url: response.url(), status: response.status() }); });
    page.on('requestfailed', request => report.errors.push({ kind: 'requestfailed', url: request.url(), failure: request.failure() }));
    await page.goto(new URL('/scripts/city-qa/index.html', origin).href, { waitUntil: 'load', timeout: 90_000 });
    await page.waitForFunction(() => window.__CITY_QA__?.ready || window.__CITY_QA_FAILURE__, undefined, { timeout: 90_000 });
    const bootFailure = await page.evaluate(() => window.__CITY_QA_FAILURE__);
    assert.equal(bootFailure, undefined, `City fixture failed during initialization: ${bootFailure}`);
    const manifest = await page.evaluate(() => ({ metadata: window.__CITY_QA__.metadata, scenes: window.__CITY_QA__.scenes }));
    report.metadata = manifest.metadata;
    assert.deepEqual(manifest.scenes.map(scene => scene.id), expectedViews, 'The nine city review crops changed');
    assert.deepEqual(manifest.scenes.filter(scene => scene.quality === 'high').map(scene => scene.id),
      ['rail-crossing', 'harbor', 'blackglass'], 'High-quality integration coverage changed');
    assert.equal(manifest.scenes.find(scene => scene.id === 'blackglass').weather, 'rain');
    for (let index = 0; index < manifest.scenes.length; index++) {
      const scene = manifest.scenes[index];
      const frame = index === 0 ? await page.evaluate(() => window.__CITY_QA__.snapshot())
        : await page.evaluate(id => window.__CITY_QA__.show(id), scene.id);
      const screenshot = `${String(index + 1).padStart(2, '0')}-${scene.id}.png`;
      report.views.push({ id: scene.id, screenshot, frame, checks: 'pending' });
      await page.screenshot({ path: path.join(output, screenshot), fullPage: true, animations: 'disabled' });
      report.screenshots.push(screenshot);
      verify(frame);
      report.views.at(-1).checks = 'passed';
      assert.equal(report.errors.length, 0, `City browser errors: ${JSON.stringify(report.errors)}`);
    }
    report.status = 'passed';
  } catch (error) {
    failure = error; report.status = 'failed'; report.failure = error instanceof Error ? error.stack ?? error.message : String(error);
    if (page && !page.isClosed()) {
      try { await page.screenshot({ path: path.join(output, 'failure.png'), fullPage: true }); report.screenshots.push('failure.png'); } catch {}
    }
  } finally {
    if (page && !page.isClosed()) {
      try {
        report.disposed = await page.evaluate(() => { if (!window.__CITY_QA__) return false; window.__CITY_QA__.dispose(); return true; });
      } catch (error) { report.errors.push({ kind: 'dispose', message: String(error) }); }
      try { await page.close(); } catch (error) { report.errors.push({ kind: 'close', message: String(error) }); }
    }
    if (report.errors.length) {
      failure ??= new Error(`City browser errors: ${JSON.stringify(report.errors)}`);
      report.status = 'failed'; report.failure ??= failure instanceof Error ? failure.stack ?? failure.message : String(failure);
    }
    report.finishedAt = new Date().toISOString();
    await Promise.all([writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2)), writeFile(path.join(output, 'index.html'), htmlReport(report))]);
  }
  if (failure) throw failure;
  return report;
}
