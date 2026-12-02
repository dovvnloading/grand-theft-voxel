#!/usr/bin/env node
/** Real-browser acceptance checks against the self-contained production-module bench. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const output = join(root, 'artifacts/combat-qa');
const bench = join(root, 'artifacts/combat-showcase.html');
const toolRoot = resolve(process.env.SHOWCASE_TOOLS ?? root);
const requireTools = createRequire(join(toolRoot, 'package.json'));
const scenes = ['sidearm', 'automatic', 'scattergun', 'fatal', 'vehicle', 'surface', 'concrete',
  'reload-sidearm', 'reload-automatic', 'reload-scattergun'];
const captures = [22, 30, 80, 240];
const defaults = { bloodIntensity: 'full', quality: 'high', reducedMotion: false, reducedFlashes: false };
const limits = { high: { particles: 320, stains: 256, marks: 48, trails: 24 }, low: { particles: 96, stains: 80, marks: 20, trails: 8 } };
const report = { status: 'running', startedAt: new Date().toISOString(), browser: '', sceneFrames: [], settingsCases: [],
  checks: [], screenshots: [], consoleErrors: [], pageErrors: [], externalRequests: [] };
let browser;
let page;

function checkSnapshot(snapshot, label) {
  assert.deepEqual(snapshot.shaderErrors, [], `${label}: shader compilation failed`);
  assert.ok(Number.isFinite(snapshot.health), `${label}: invalid health`);
  for (const [field, value] of Object.entries(snapshot.weaponPose)) {
    if (field !== 'weapon') assert.ok(Number.isFinite(value), `${label}: nonfinite weapon pose ${field}`);
  }
  for (const [kind, limit] of Object.entries(limits[snapshot.settings.quality])) {
    assert.ok(Number.isInteger(snapshot.effects[kind]) && snapshot.effects[kind] >= 0 && snapshot.effects[kind] <= limit,
      `${label}: ${kind} exceeds ${limit}`);
  }
  assert.ok(snapshot.effects.drawCalls <= 3, `${label}: effects exceed three render batches`);
  if (snapshot.settings.bloodIntensity === 'off') assert.equal(snapshot.effects.stains, 0, `${label}: disabled blood remains visible`);
  if (snapshot.settings.reducedMotion) {
    assert.equal(snapshot.effects.particles, 0, `${label}: reduced motion retains airborne particles`);
    assert.equal(snapshot.weaponPose.recoil, 0, `${label}: reduced motion retains recoil`);
  }
}
function gameplay(snapshot) {
  const { scene, seed, time, steps, health, mode, weapon, ammo, reloadTimer } = snapshot;
  return { scene, seed, time, steps, health, mode, weapon, ammo, reloadTimer };
}
function replayState(snapshot) {
  return { ...gameplay(snapshot), effects: snapshot.effects, weaponPose: snapshot.weaponPose, settings: snapshot.settings };
}
async function snapshot() { return page.evaluate(() => window.__COMBAT_SHOWCASE__.snapshot()); }
async function configure(options) { await page.evaluate(options => window.__COMBAT_SHOWCASE__.configure(options), options); }
async function reset(scene, view = scene.startsWith('reload-') ? 'weapon' : 'action') {
  await page.evaluate(({ scene, view }) => { window.__COMBAT_SHOWCASE__.reset(scene); window.__COMBAT_SHOWCASE__.view(view); }, { scene, view });
}
async function advance(count) {
  // The bench caps a call at 6,000 steps. Explicit chunks also keep long checks responsive.
  while (count > 0) {
    const steps = Math.min(6000, count);
    await page.evaluate(steps => window.__COMBAT_SHOWCASE__.advance(steps), steps);
    count -= steps;
  }
  return snapshot();
}
// A capture waits for a SwiftShader WebGL frame; shared CI runners can take close to
// Playwright's 30 s default, so this matches the 90 s budget of the arsenal and city captures.
async function capture(name, fullPage = false) {
  const path = join(output, `${name}.png`);
  await page.screenshot({ path, fullPage, timeout: 90_000 });
  report.screenshots.push(relative(root, path));
}

try {
  await mkdir(output, { recursive: true });
  await stat(bench).catch(() => { throw new Error('Combat bench is missing. Run npm run combat:showcase first, or use npm run combat:qa.'); });
  let chromium;
  try { ({ chromium } = requireTools('playwright')); }
  catch {
    try { ({ chromium } = requireTools('playwright-core')); }
    catch { throw new Error('Browser tools are missing. Run npm ci and npx playwright install chromium, or set SHOWCASE_TOOLS to a directory containing Playwright. See scripts/combat-showcase/README.md.'); }
  }
  let executablePath = process.env.SHOWCASE_CHROMIUM;
  let args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  if (process.env.SHOWCASE_SERVERLESS === '1') {
    let serverless;
    try { serverless = (await import(pathToFileURL(requireTools.resolve('@sparticuz/chromium')).href)).default; }
    catch { throw new Error('SHOWCASE_SERVERLESS=1 requires @sparticuz/chromium in SHOWCASE_TOOLS (default: artifacts/showcase-tools). See the bench README.'); }
    executablePath = await serverless.executablePath(); args = serverless.args;
  }
  browser = await chromium.launch({ headless: true, executablePath, args });
  report.browser = await browser.version();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  page.on('pageerror', error => report.pageErrors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') report.consoleErrors.push(message.text()); });
  page.on('request', request => { if (/^https?:/.test(request.url())) report.externalRequests.push(request.url()); });
  await page.goto(pathToFileURL(bench).href, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__COMBAT_SHOWCASE__);
  const baseline = new Map();

  for (const scene of scenes) {
    await configure(defaults); await reset(scene);
    const initial = await snapshot();
    const checkpoints = scene.startsWith('reload-') ? [22, 30, 47, 80, 191, 240] : captures;
    let previous = 0, beforeReload;
    for (const frame of checkpoints) {
      const state = await advance(frame - previous); previous = frame;
      const label = `${scene} at frame ${frame}`;
      checkSnapshot(state, label);
      if (['surface', 'concrete'].includes(scene)) {
        assert.equal(state.effects.stains, 0, `${label}: surface impact created blood`);
        assert.equal(state.health, initial.health, `${label}: the occluded civilian was injured`);
      }
      if (frame === 47) beforeReload = state;
      if (frame === 191 && beforeReload) {
        const weapon = state.weapon, before = beforeReload.ammo[weapon], after = state.ammo[weapon];
        assert.ok(before.magazine < initial.ammo[weapon].magazine, `${label}: reload fixture did not expend ammunition`);
        assert.equal(state.reloadTimer, 0, `${label}: reload did not finish`);
        assert.equal(after.magazine, initial.ammo[weapon].magazine, `${label}: magazine was not refilled`);
        assert.equal(after.magazine + after.reserve, before.magazine + before.reserve, `${label}: reload created or lost ammunition`);
        report.checks.push(`${scene}: reload finishes and conserves ammunition`);
      }
      if (captures.includes(frame)) {
        baseline.set(`${scene}:${frame}`, gameplay(state));
        report.sceneFrames.push({ scene, frame, snapshot: state });
        await capture(`${scene}-${String(frame).padStart(3, '0')}`);
      }
    }
    console.log(`Combat QA: ${scene} captured and checked`);
  }

  for (const bloodIntensity of ['full', 'reduced', 'off']) for (const quality of ['high', 'low'])
    for (const reducedMotion of [false, true]) for (const reducedFlashes of [false, true]) {
      const settings = { bloodIntensity, quality, reducedMotion, reducedFlashes };
      for (const scene of ['scattergun', 'surface']) {
        await configure(settings); await reset(scene);
        const result = { scene, settings, frames: [] };
        let previous = 0;
        for (const frame of captures) {
          const state = await advance(frame - previous); previous = frame;
          checkSnapshot(state, `${scene}/${JSON.stringify(settings)}/${frame}`);
          assert.deepEqual(gameplay(state), baseline.get(`${scene}:${frame}`), `${scene}: presentation settings altered gameplay`);
          if (scene === 'surface') assert.equal(state.effects.stains, 0, 'surface scene created blood');
          result.frames.push({ frame, effects: state.effects, recoil: state.weaponPose.recoil, programs: state.programs });
        }
        report.settingsCases.push(result);
      }
    }
  report.checks.push('All 24 presentation combinations preserve gameplay in scattergun and metal-impact scenes');
  console.log('Combat QA: 48 settings cases checked');

  await configure(defaults); await reset('fatal'); await advance(80);
  const paused = await snapshot();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.deepEqual(await snapshot(), paused, 'paused state or effects changed over animation frames');
  assert.ok(paused.effects.stains > 0, 'paused preference fixture has no blood');
  await configure({ bloodIntensity: 'off' });
  const disabled = await snapshot(); checkSnapshot(disabled, 'paused blood-off transition');
  assert.deepEqual(gameplay(disabled), gameplay(paused), 'paused preference change altered gameplay');
  await capture('paused-blood-off');
  await configure(defaults);
  assert.equal((await snapshot()).effects.stains, 0, 'disabled blood returned after re-enabling it');
  report.checks.push('Pause freezes state; blood off clears immediately and does not resurrect old stains');

  await reset('scattergun'); const first = await advance(80);
  await reset('scattergun'); const repeated = await advance(80);
  assert.deepEqual(replayState(first), replayState(repeated), 'seeded replay changed simulation, effect counts or weapon pose');
  report.checks.push('Seeded replay produces identical gameplay, effect counts and weapon pose');

  await reset('fatal'); const aged = await advance(106 * 60);
  checkSnapshot(aged, '106-second expiry');
  assert.deepEqual(aged.effects, { particles: 0, stains: 0, marks: 0, trails: 0, drawCalls: 0 }, 'effects failed to expire after 106 seconds');
  report.checks.push('All particles, stains, marks and wound trails expire after 106 seconds');

  await page.setViewportSize({ width: 390, height: 844 });
  await reset('reload-scattergun'); await advance(80);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const layout = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth, canvas: document.querySelector('canvas').getBoundingClientRect().toJSON() }));
  assert.ok(layout.document <= layout.viewport && layout.body <= layout.viewport, `mobile layout overflows: ${JSON.stringify(layout)}`);
  assert.ok(layout.canvas.width > 0 && layout.canvas.height > 0, 'mobile canvas has no visible area');
  checkSnapshot(await snapshot(), '390px mobile viewport');
  await capture('mobile-390', true);
  report.mobile = layout;
  report.checks.push('390px mobile viewport has a visible canvas and no horizontal overflow');
  assert.deepEqual(report.pageErrors, [], 'browser runtime errors');
  assert.deepEqual(report.consoleErrors, [], 'browser console errors');
  assert.deepEqual(report.externalRequests, [], 'standalone bench requested external network resources');
  report.status = 'passed';
} catch (error) {
  report.status = 'failed'; report.error = error instanceof Error ? error.stack : String(error);
  if (page) await capture('failure', true).catch(() => undefined);
  console.error(report.error); process.exitCode = 1;
} finally {
  report.completedAt = new Date().toISOString();
  await mkdir(output, { recursive: true });
  await writeFile(join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  await browser?.close();
  console.log(`Combat QA ${report.status}: ${report.sceneFrames.length} scene frames, ${report.settingsCases.length} settings cases; artifacts/combat-qa/report.json`);
}
