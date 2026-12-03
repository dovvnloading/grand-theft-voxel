/** Portable Chromium acceptance. npm ci && npx playwright install chromium */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { captureCityReview } from '../city-qa/capture.mjs';
const root = fileURLToPath(new URL('../../', import.meta.url)), output = path.join(root, 'artifacts/arsenal-qa');
await mkdir(output, { recursive: true });
const origin = process.env.ARSENAL_QA_URL ?? 'http://127.0.0.1:4175';
const report = { startedAt: new Date().toISOString(), origin, browser: '', cases: [], ui: [], errors: [], screenshots: [],
  limitations: ['The isolated arena exercises civilian reactions. Authored mission NPC overlays and smoke-clipped guard cones are private to the full GameRenderer and are not isolated visual fixtures.'] };
let server, browser, page;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
// A full-page capture of the live game waits for a SwiftShader WebGL frame. That takes
// about 5 s on a fast desktop and approaches Playwright's 30 s default on shared CI
// runners, so captures get the same 90 s budget as the city review.
const capture = async name => {
  await page.screenshot({ path: path.join(output, `${name}.png`), fullPage: true, timeout: 90_000 }); report.screenshots.push(`${name}.png`);
};
function observe(p, label) {
  p.on('pageerror', error => report.errors.push({ page: label, kind: 'pageerror', message: String(error) }));
  p.on('console', message => { if (message.type() === 'error') report.errors.push({ page: label, kind: 'console', message: message.text(), location: message.location() }); });
  p.on('response', response => { if (response.status() >= 400) report.errors.push({ page: label, kind: 'response', url: response.url(), status: response.status() }); });
  p.on('requestfailed', request => report.errors.push({ page: label, kind: 'requestfailed', url: request.url(), failure: request.failure() }));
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
      return { before, active };
    }, { weapon, scenario });
    if (weapon.mode === 'hitscan') assert.ok(result.active.muzzleTimer > 0 && result.active.pose.recoil > 0, `${weapon.id}: no immediate muzzle/recoil state`);
    if (representative.has(weapon.id)) await capture(`arena-${weapon.id}-action`);
    const frames = weapon.mode === 'throwable' ? Math.ceil((Math.max(.3, weapon.fuse ?? 0) + .25) * 60)
      : weapon.mode === 'projectile' ? 30 : weapon.automatic ? 12 : weapon.burstCount ? 18 : 4;
    let advanced = 0;
    if (weapon.mode === 'projectile' || weapon.mode === 'throwable') {
      advanced = weapon.mode === 'projectile' ? 4 : 8;
      result.flight = await page.evaluate(count => { const qa = window.__ARSENAL_QA__; qa.advance(count); return qa.snapshot(); }, advanced);
      assert.ok(result.flight.projectiles > 0, `${weapon.id}: no visible in-flight projectile`);
      assert.ok(result.flight.projectileState.some(projectile => projectile.travelled > 0 && projectile.y > .12), `${weapon.id}: projectile did not travel in flight`);
      assert.ok(result.flight.arsenalEffects.instances > 0, `${weapon.id}: in-flight projectile missing from the render batch`);
      await capture(`arena-${weapon.id}-flight`);
    }
    result.after = await page.evaluate(({ frames, automatic }) => {
      const qa = window.__ARSENAL_QA__; qa.advance(frames, { attack: automatic }); return qa.snapshot();
    }, { frames: Math.max(0, frames - advanced), automatic: weapon.automatic });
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
    if (weapon.mode !== 'utility' && weapon.effect !== 'smoke') {
      const injured = result.after.targets.some(target => target.health < result.before.targets.find(before => before.id === target.id).health);
      const affected = result.after.statuses.some(status => result.before.targets.some(target => target.id === status.targetId));
      assert.ok(injured || affected, `${weapon.id}: actual targets received neither injury nor status`);
    }
    report.cases.push({ id: weapon.id, category: weapon.category, ...result });
    if (representative.has(weapon.id)) await capture(`arena-${weapon.id}`);
  }
  const wall = await page.evaluate(() => {
    const qa = window.__ARSENAL_QA__; qa.reset('carbine', 'wall'); const before = qa.snapshot();
    qa.advance(1, { attack: true }); return { before, active: qa.snapshot() };
  });
  assert.ok(wall.active.events.some(event => event.targetKind === 'world' && event.targetId === 'qa-wall'), 'Wall contact must emit a real surface impact');
  assert.ok(wall.active.events.some(event => event.shot?.hitKind === 'concrete' && event.shot.toX < 3.5), 'Wall tracer crossed its near face');
  assert.deepEqual(wall.active.targets.map(target => target.health), wall.before.targets.map(target => target.health), 'A covered target was injured');
  assert.ok(wall.active.effects.marks > 0, 'Wall hit produced no rendered impact mark');
  assert.equal(wall.active.shaderErrors.length, 0); report.cases.push({ id: 'solid-cover-render', ...wall }); await capture('arena-wall-impact');
  const vehicle = await page.evaluate(() => {
    const qa = window.__ARSENAL_QA__; qa.reset('heavy-pistol', 'vehicle'); const before = qa.snapshot();
    qa.advance(1, { attack: true }); return { before, active: qa.snapshot() };
  });
  assert.ok(vehicle.active.cars[0].health < vehicle.before.cars[0].health, 'Vehicle received no weapon damage');
  assert.ok(vehicle.active.events.some(event => event.targetKind === 'vehicle' && event.damage > 0), 'Vehicle hit produced no damage response');
  assert.ok(vehicle.active.events.some(event => event.shot?.hitKind === 'metal'), 'Vehicle contact did not produce a metal impact');
  assert.ok(vehicle.active.effects.marks > 0 || vehicle.active.effects.particles > 0, 'Vehicle hit produced no visible surface response');
  assert.equal(vehicle.active.shaderErrors.length, 0); report.cases.push({ id: 'vehicle-hit-render', ...vehicle }); await capture('arena-vehicle-impact');
  await page.evaluate(() => window.__ARSENAL_QA__.gallery()); await capture('arsenal-model-gallery');
  await page.selectOption('#quality', 'low');
  await page.locator('#reduced-motion').check();
  const reducedRecoil = await page.evaluate(() => {
    const qa = window.__ARSENAL_QA__; qa.reset('carbine', 'crowd'); qa.advance(1, { attack: true }); return qa.snapshot();
  });
  assert.deepEqual(reducedRecoil.presentation, { quality: 'low', reducedFlashes: true, reducedMotion: true });
  assert.ok(reducedRecoil.muzzleTimer > 0); assert.equal(reducedRecoil.pose.recoil, 0); assert.equal(reducedRecoil.pose.equipmentAction, 0);
  assert.equal(reducedRecoil.shaderErrors.length, 0); report.cases.push({ id: 'reduced-motion-recoil', active: reducedRecoil }); await capture('arena-reduced-motion-recoil');
  const reducedAction = await page.evaluate(() => { const qa = window.__ARSENAL_QA__; qa.reset('molotov', 'crowd'); qa.advance(1, { attack: true }); return qa.snapshot(); });
  assert.ok(reducedAction.actionTimer > 0); assert.equal(reducedAction.pose.equipmentAction, 0);
  await page.evaluate(() => window.__ARSENAL_QA__.advance(35));
  const reduced = await page.evaluate(() => window.__ARSENAL_QA__.snapshot());
  assert.equal(reduced.shaderErrors.length, 0); assert.ok(reduced.arsenalEffects.instances <= 160); assert.ok(reduced.hazards > 0, 'Reduced motion hid functional fire state');
  report.cases.push({ id: 'reduced-presentation', active: reducedAction, after: reduced }); await capture('arena-reduced-presentation'); await page.close();
  // Full game input, pause, modal and equip callback, not a mocked component.
  page = await browser.newPage({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1 }); observe(page, 'game');
  await page.addInitScript(() => {
    localStorage.setItem('low-water:settings:v1', JSON.stringify({ quality: 'low', master: 0, music: 0 }));
    const impactShaders = window.__impactShaders = [];
    const shaderSource = WebGL2RenderingContext.prototype.shaderSource;
    WebGL2RenderingContext.prototype.shaderSource = function (shader, source) {
      if (source.includes('attribute float instanceFade;') && source.includes('#define USE_INSTANCING_COLOR')) {
        if (source.includes('attribute float instanceWetness;')) impactShaders.push('stain');
        else if (source.includes('#define STANDARD')) impactShaders.push('particle');
      }
      return shaderSource.call(this, shader, source);
    };
  });
  await page.goto(origin, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForFunction(() => window.__LOW_WATER__?.diagnostics().screen === 'title', undefined, { timeout: 60000 });
  await page.locator('#loading.loaded').waitFor({ state: 'attached', timeout: 60000 });
  const impactShaders = await page.evaluate(() => window.__impactShaders);
  assert.ok(impactShaders.includes('particle') && impactShaders.includes('stain'),
    'The first colored NPC impact shaders must be compiled before the title releases its controls');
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
  await page.locator('[data-action="arsenal-category"][data-value="heavy"]').click();
  const hoveredSlot = Number(await page.locator('.arsenal-item').nth(2).getAttribute('data-value'));
  const focusBeforeHover = await page.evaluate(() => document.activeElement?.getAttribute('data-value'));
  await page.locator('.arsenal-item').nth(2).hover();
  assert.equal(await page.locator('#arsenal-detail').textContent(), weapons[hoveredSlot - 1].description, 'Hover preview does not match the hovered equipment');
  assert.equal(await page.locator('#arsenal-detail-name').textContent(), weapons[hoveredSlot - 1].name);
  assert.ok(await page.locator('.arsenal-item').nth(2).evaluate(node => node.classList.contains('preview')), 'Hovered row lacks a visible preview state');
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-value')), focusBeforeHover, 'Hover moved keyboard focus');
  report.ui.push({ hoveredSlot, hoverDescription: weapons[hoveredSlot - 1].description }); await capture('arsenal-desktop');
  const selectedSlot = Number(await page.locator('.arsenal-item').first().getAttribute('data-value'));
  const expectedWeapon = selectedSlot === 0 ? 'unarmed' : weapons[selectedSlot - 1].id;
  await page.locator('.arsenal-item').first().click(); await page.locator('#arsenal-menu').waitFor({ state: 'hidden' });
  await page.waitForFunction(id => window.__LOW_WATER__.snapshot().combat.equipped === id, expectedWeapon);
  report.ui.push({ selectedSlot, equipped: expectedWeapon });
  await page.waitForFunction(() => window.__LOW_WATER__.snapshot().combat.cooldown === 0);
  const beforeShot = await page.evaluate(() => {
    const state = window.__LOW_WATER__.snapshot(); return { magazine: state.combat.ammo[state.combat.equipped].magazine, serial: state.combat.shotSerial };
  });
  await page.keyboard.down('KeyF');
  try { await page.waitForFunction(serial => window.__LOW_WATER__.snapshot().combat.shotSerial > serial, beforeShot.serial); }
  finally { await page.keyboard.up('KeyF'); }
  const afterShot = await page.evaluate(() => {
    const state = window.__LOW_WATER__.snapshot(); return { magazine: state.combat.ammo[state.combat.equipped].magazine, serial: state.combat.shotSerial,
      events: state.events.filter(event => event.shot).map(event => ({ key: event.key, weapon: event.shot.weapon })) };
  });
  assert.ok(afterShot.magazine < beforeShot.magazine, 'The full game attack binding did not spend ammunition');
  assert.ok(afterShot.events.some(event => event.key === 'weapon_fired' && event.weapon === expectedWeapon), 'The selected weapon never fired through actual game input');
  report.ui.push({ attackBinding: 'KeyF', weapon: expectedWeapon, beforeShot, afterShot }); await capture('arsenal-full-game-fire');
  await page.keyboard.press('KeyB'); await page.locator('#arsenal-menu').waitFor({ state: 'visible' });
  await page.keyboard.press('Tab'); assert.ok(await page.evaluate(() => document.querySelector('#arsenal-menu').contains(document.activeElement)), 'Tab escaped modal');
  await page.keyboard.press('Escape'); await page.locator('#arsenal-menu').waitFor({ state: 'hidden' });
  await page.close();
  page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }); observe(page, 'mobile-game');
  await page.addInitScript(() => localStorage.setItem('low-water:settings:v1', JSON.stringify({ quality: 'low', master: 0, music: 0 })));
  await page.goto(origin, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForFunction(() => window.__LOW_WATER__?.diagnostics().screen === 'title', undefined, { timeout: 60000 });
  const touch = await page.evaluate(() => ({ coarsePointer: matchMedia('(pointer: coarse)').matches, maxTouchPoints: navigator.maxTouchPoints }));
  assert.equal(touch.coarsePointer, true, 'Mobile run did not activate coarse-pointer styles'); assert.ok(touch.maxTouchPoints > 0, 'Mobile run has no touch input');
  await page.locator('#start-btn').tap(); await page.waitForFunction(() => window.__LOW_WATER__.diagnostics().screen === 'game');
  await page.locator('[data-drive="interact"]').tap(); await page.waitForFunction(() => window.__LOW_WATER__.snapshot().player.vehicleId === null);
  await page.locator('#arsenal-open').tap(); await page.locator('#arsenal-menu').waitFor({ state: 'visible' });
  const mobilePausedTick = await page.evaluate(() => window.__LOW_WATER__.snapshot().tick);
  await sleep(350); assert.equal(await page.evaluate(() => window.__LOW_WATER__.snapshot().tick), mobilePausedTick, 'Touch inventory must pause simulation');
  await page.locator('[data-action="arsenal-category"][data-value="utility"]').tap(); await capture('arsenal-mobile');
  const bounds = await page.locator('.arsenal-dialog').boundingBox();
  assert.ok(bounds && bounds.x >= -1 && bounds.x + bounds.width <= 391 && bounds.y >= -1 && bounds.y + bounds.height <= 845, 'Mobile inventory overflows viewport');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  assert.equal(overflow, false, 'Horizontal page overflow');
  assert.equal(await page.locator('.arsenal-touch-hint').isVisible(), true, 'Touch instructions are missing');
  assert.equal(await page.locator('.arsenal-keyboard-hint').isVisible(), false, 'Keyboard instructions remain visible in touch mode');
  const closeBounds = await page.locator('.arsenal-close').boundingBox();
  assert.ok(closeBounds && closeBounds.width >= 44 && closeBounds.height >= 44, 'Touch close target is smaller than 44 px');
  const mobileSlot = weapons.findIndex(weapon => weapon.id === 'armor-kit') + 1;
  await page.locator(`.arsenal-item[data-value="${mobileSlot}"]`).tap(); await page.locator('#arsenal-menu').waitFor({ state: 'hidden' });
  await page.waitForFunction(() => window.__LOW_WATER__.snapshot().combat.equipped === 'armor-kit');
  await page.waitForFunction(() => window.__LOW_WATER__.snapshot().combat.cooldown === 0);
  await page.locator('#touch-attack').tap(); await page.waitForFunction(() => window.__LOW_WATER__.snapshot().combat.armor > 0);
  const mobileItem = await page.evaluate(() => {
    const state = window.__LOW_WATER__.snapshot(); return { equipped: state.combat.equipped, armor: state.combat.armor, magazine: state.combat.ammo['armor-kit'].magazine };
  });
  assert.equal(mobileItem.magazine, 0, 'Touch item use did not consume a charge'); await capture('arsenal-mobile-item-use');
  report.ui.push({ touch, mobileBounds: bounds, closeBounds, overflow, mobilePausedTick, mobileItem });
  assert.equal(report.errors.length, 0, `Browser errors: ${JSON.stringify(report.errors)}`);
  // Use the same CI browser for the production city's street, railway and
  // waterfront shaders. Evidence is retained in the existing acceptance artifact.
  await page.close();
  report.city = await captureCityReview(browser, origin, path.join(output, 'city'));
  report.status = 'passed';
} catch (error) {
  report.status = 'failed'; report.failure = error.stack ?? String(error);
  if (page && !page.isClosed()) { try { await capture('failure'); } catch {} }
  process.exitCode = 1;
} finally {
  report.finishedAt = new Date().toISOString(); await writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ status: report.status, browser: report.browser, cases: report.cases.length, screenshots: report.screenshots.length,
    cityViews: report.city?.views?.length, errors: report.errors, failure: report.failure }, null, 2));
  await browser?.close(); server?.kill('SIGTERM');
}
