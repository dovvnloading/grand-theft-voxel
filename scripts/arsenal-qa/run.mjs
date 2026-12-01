/** Portable Chromium acceptance. npm ci && npx playwright install chromium */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const root = fileURLToPath(new URL('../../', import.meta.url)), output = path.join(root, 'artifacts/arsenal-qa');
await mkdir(output, { recursive: true });
const origin = process.env.ARSENAL_QA_URL ?? 'http://127.0.0.1:4175';
const report = { startedAt: new Date().toISOString(), origin, browser: '', cases: [], ui: [], errors: [], screenshots: [] };
let server, browser, page;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const capture = async name => {
  await page.screenshot({ path: path.join(output, `${name}.png`), fullPage: true }); report.screenshots.push(`${name}.png`);
};
function observe(p, label) {
  p.on('pageerror', error => report.errors.push({ page: label, kind: 'pageerror', message: String(error) }));
  p.on('console', message => { if (message.type() === 'error') report.errors.push({ page: label, kind: 'console', message: message.text() }); });
}
try {
  if (!process.env.ARSENAL_QA_URL) {
    server = spawn(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', '4175', '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
    let serverLog = ''; server.stdout.on('data', chunk => { serverLog += chunk; }); server.stderr.on('data', chunk => { serverLog += chunk; });
    let ready = false;
    for (let i = 0; i < 120; i++) {
      try { const response = await fetch(origin); if (response.ok) { ready = true; break; } } catch {}
      if (server.exitCode !== null) throw new Error(`Vite exited: ${serverLog}`); await sleep(100);
    }
    assert.ok(ready, `Vite did not become ready: ${serverLog}`);
  }
  browser = await chromium.launch({ headless: true,
    ...(process.env.ARSENAL_BROWSER_EXECUTABLE ? { executablePath: process.env.ARSENAL_BROWSER_EXECUTABLE } : {}),
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  report.browser = browser.version();
  page = await browser.newPage({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1 }); observe(page, 'arena');
  await page.goto(`${origin}/scripts/arsenal-qa/index.html`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__ARSENAL_QA__?.snapshot().programs > 0);
  const weapons = await page.evaluate(() => window.__ARSENAL_QA__.weapons);
  assert.ok(weapons.length >= 40, 'Expected the expanded arsenal');
  const representative = new Set(['knife', 'bat', 'heavy-pistol', 'micro-smg', 'carbine', 'scattergun', 'heavy-sniper', 'minigun', 'rocket-launcher', 'grenade', 'molotov', 'smoke-grenade', 'flashbang', 'stun-pistol', 'medkit', 'armor-kit', 'repair-kit', 'extinguisher']);
  for (const weapon of weapons) {
    const scenario = weapon.mode === 'utility' ? 'items' : 'crowd';
    const result = await page.evaluate(({ weapon, scenario }) => {
      const qa = window.__ARSENAL_QA__; qa.reset(weapon.id, scenario);
      const before = qa.snapshot(); qa.advance(1, { attack: true }); const active = qa.snapshot();
      const frames = weapon.mode === 'throwable' ? Math.ceil((Math.max(.3, weapon.fuse ?? 0) + .25) * 60) : weapon.mode === 'projectile' ? 30 : weapon.automatic ? 12 : weapon.burstCount ? 18 : 4;
      qa.advance(frames, { attack: weapon.automatic }); return { before, active, after: qa.snapshot() };
    }, { weapon, scenario });
    assert.equal(result.after.shaderErrors.length, 0, `${weapon.id}: shader errors`);
    assert.ok(result.after.programs > 0, `${weapon.id}: no compiled shaders`);
    assert.ok(Number.isFinite(result.after.triangles) && result.after.triangles > 0, `${weapon.id}: empty or invalid render`);
    assert.ok(result.after.arsenalEffects.instances <= result.after.arsenalEffects.limit, `${weapon.id}: unbounded instances`);
    assert.ok(result.active.events.some(e => e.key.startsWith('weapon_')), `${weapon.id}: no action feedback`);
    if (weapon.mode !== 'melee') assert.ok(result.active.ammo.magazine < result.before.ammo.magazine, `${weapon.id}: no resource use`);
    if (weapon.effect === 'heal') assert.ok(result.after.playerHealth > result.before.playerHealth);
    if (weapon.effect === 'armor') assert.ok(result.after.armor > result.before.armor);
    if (weapon.effect === 'repair') assert.ok(result.after.cars[0].health > result.before.cars[0].health);
    if (weapon.effect === 'extinguish') assert.ok(result.after.hazards < result.before.hazards);
    if (weapon.effect === 'smoke') assert.ok(result.after.hazards > 0, 'Smoke must persist');
    report.cases.push({ id: weapon.id, category: weapon.category, ...result });
    if (representative.has(weapon.id)) await capture(`arena-${weapon.id}`);
  }
  await page.evaluate(() => window.__ARSENAL_QA__.gallery()); await capture('arsenal-model-gallery');
  await page.selectOption('#quality', 'low');
  await page.evaluate(() => { const qa = window.__ARSENAL_QA__; qa.reset('molotov'); qa.advance(1, { attack: true }); qa.advance(35); });
  const reduced = await page.evaluate(() => window.__ARSENAL_QA__.snapshot());
  assert.equal(reduced.shaderErrors.length, 0); assert.ok(reduced.arsenalEffects.instances <= 160);
  report.cases.push({ id: 'reduced-presentation', after: reduced }); await capture('arena-reduced-presentation'); await page.close();
  // Full game input, pause, modal and equip callback, not a mocked component.
  page = await browser.newPage({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1 }); observe(page, 'game');
  await page.addInitScript(() => localStorage.setItem('low-water:settings:v1', JSON.stringify({ quality: 'low', musicVolume: 0, effectsVolume: 0 })));
  await page.goto(origin, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForFunction(() => window.__LOW_WATER__?.diagnostics().screen === 'title', undefined, { timeout: 60000 });
  await page.locator('#start-btn').click(); await page.waitForFunction(() => window.__LOW_WATER__.diagnostics().screen === 'game');
  await page.keyboard.press('KeyE'); await page.waitForFunction(() => window.__LOW_WATER__.snapshot().player.vehicleId === null);
  await page.keyboard.press('KeyB'); await page.locator('#arsenal-menu').waitFor({ state: 'visible' });
  const pausedTick = await page.evaluate(() => window.__LOW_WATER__.snapshot().tick);
  await sleep(350); assert.equal(await page.evaluate(() => window.__LOW_WATER__.snapshot().tick), pausedTick, 'Inventory must pause simulation');
  const ids = new Set();
  const categories = await page.locator('[data-action="arsenal-category"]').evaluateAll(nodes => nodes.map(node => node.dataset.value));
  for (const category of categories) {
    await page.locator(`[data-action="arsenal-category"][data-value="${category}"]`).click();
    const entries = await page.locator('.arsenal-item').evaluateAll(nodes => nodes.map(node => ({ slot: Number(node.dataset.value), label: node.textContent })));
    assert.ok(entries.length, `${category}: empty category`); entries.forEach(entry => ids.add(entry.slot)); report.ui.push({ category, entries });
  }
  assert.equal(ids.size, weapons.length + 1, 'All equipment and unarmed must be reachable');
  await page.locator('[data-action="arsenal-category"][data-value="heavy"]').click(); await capture('arsenal-desktop');
  const selectedSlot = Number(await page.locator('.arsenal-item').first().getAttribute('data-value'));
  const expectedWeapon = selectedSlot === 0 ? 'unarmed' : weapons[selectedSlot - 1].id;
  await page.locator('.arsenal-item').first().click(); await page.locator('#arsenal-menu').waitFor({ state: 'hidden' });
  await page.waitForFunction(id => window.__LOW_WATER__.snapshot().combat.equipped === id, expectedWeapon);
  report.ui.push({ selectedSlot, equipped: expectedWeapon });
  await page.keyboard.press('KeyB'); await page.locator('#arsenal-menu').waitFor({ state: 'visible' });
  await page.keyboard.press('Tab'); assert.ok(await page.evaluate(() => document.querySelector('#arsenal-menu').contains(document.activeElement)), 'Tab escaped modal');
  await page.keyboard.press('Escape'); await page.locator('#arsenal-menu').waitFor({ state: 'hidden' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#arsenal-open').click(); await page.locator('#arsenal-menu').waitFor({ state: 'visible' });
  await page.locator('[data-action="arsenal-category"][data-value="utility"]').click(); await capture('arsenal-mobile');
  const bounds = await page.locator('.arsenal-dialog').boundingBox();
  assert.ok(bounds && bounds.x >= -1 && bounds.x + bounds.width <= 391 && bounds.y >= -1 && bounds.y + bounds.height <= 845, 'Mobile inventory overflows viewport');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  assert.equal(overflow, false, 'Horizontal page overflow'); report.ui.push({ mobileBounds: bounds, overflow });
  assert.equal(report.errors.length, 0, `Browser errors: ${JSON.stringify(report.errors)}`);
  report.status = 'passed';
} catch (error) {
  report.status = 'failed'; report.failure = error.stack ?? String(error);
  if (page && !page.isClosed()) { try { await capture('failure'); } catch {} }
  process.exitCode = 1;
} finally {
  report.finishedAt = new Date().toISOString(); await writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ status: report.status, browser: report.browser, cases: report.cases.length, screenshots: report.screenshots.length, errors: report.errors, failure: report.failure }, null, 2));
  await browser?.close(); server?.kill('SIGTERM');
}
