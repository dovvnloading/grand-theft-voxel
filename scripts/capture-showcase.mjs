#!/usr/bin/env node
/** Rebuild README GIFs from real simulation inputs and rendered game frames. */
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createServer } from 'vite';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const toolRoot = resolve(process.env.SHOWCASE_TOOLS ?? join(root, 'artifacts/showcase-tools'));
const requireTools = createRequire(join(toolRoot, 'package.json'));
let chromium;
try { ({ chromium } = requireTools('playwright')); }
catch { ({ chromium } = requireTools('playwright-core')); }
let executablePath = process.env.SHOWCASE_CHROMIUM;
let args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
if (process.env.SHOWCASE_SERVERLESS === '1') {
  const bundled = (await import(pathToFileURL(requireTools.resolve('@sparticuz/chromium')).href)).default;
  executablePath = await bundled.executablePath(); args = bundled.args;
}
const fps = 15;
const gifFps = 12;
const gifTool = process.env.SHOWCASE_GIFSICLE ?? 'gifsicle';
const output = join(root, 'docs/showcase/gameplay');
const scratch = join(root, 'artifacts/showcase-capture');
const encodeOnly = process.argv.includes('--encode-only');
const requested = process.argv.slice(2).filter(value => value !== '--encode-only');
const names = requested.length ? requested : ['night-drive', 'street-life', 'after-hours'];
if (names.some(name => !['night-drive', 'street-life', 'after-hours'].includes(name))) throw new Error('Unknown scene name');
for (const [command, flag] of [['ffmpeg', '-version'], [gifTool, '--version']]) {
  const check = spawnSync(command, [flag], { stdio: 'ignore' });
  if (check.error || check.status !== 0) throw new Error(`Install ${command} before capturing the showcase.`);
}
await mkdir(output, { recursive: true });
let server;
let browser;
try {
  if (!encodeOnly) {
    server = await createServer({ root, server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false }, logLevel: 'error' });
    await server.listen();
    browser = await chromium.launch({ headless: true, executablePath, args });
  }
  for (const name of names) {
    const frames = join(scratch, name);
    await mkdir(frames, { recursive: true });
    let page;
    let metadata;
    if (encodeOnly) metadata = JSON.parse(await readFile(join(frames, 'capture.json'), 'utf8'));
    else {
      page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/scripts/showcase/index.html?scene=${name}`, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => !!window.__SHOWCASE__);
      await page.locator('#loading').waitFor({ state: 'hidden' });
      metadata = await page.evaluate(() => window.__SHOWCASE__.metadata);
      const total = Math.round(metadata.duration * fps);
      const states = [];
      for (let frame = 0; frame < total; frame++) {
        states.push(await page.evaluate(steps => window.__SHOWCASE__.advance(steps), 60 / fps));
        await page.screenshot({ path: join(frames, `${String(frame).padStart(4, '0')}.png`) });
        if (frame % 30 === 0) console.log(`${name}: ${frame}/${total} rendered frames`);
      }
      if (errors.length) throw new Error(errors.join('\n'));
      await writeFile(join(frames, 'capture.json'), JSON.stringify({ ...metadata, fps, frames: total, states }, null, 2) + '\n');
    }
    const total = Math.round(metadata.duration * fps);
    const sequence = join(frames, '%04d.png');
    const rawGif = join(frames, 'encoded.gif');
    const filter = 'fps=12,scale=800:500:flags=lanczos,hqdn3d=2:2:3:3,split[a][b];[a]palettegen=max_colors=96:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle';
    const encoded = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-framerate', String(fps), '-i', sequence,
      '-filter_complex', filter, '-frames:v', String(Math.round(metadata.duration * gifFps)), '-loop', '0', rawGif], { stdio: 'inherit' });
    if (encoded.error || encoded.status !== 0) throw new Error('GIF encoding requires FFmpeg on PATH.');
    const optimized = spawnSync(gifTool, ['--optimize=3', '--lossy=60', rawGif, '--output', join(output, `${name}.gif`)], { stdio: 'inherit' });
    if (optimized.error || optimized.status !== 0) throw new Error('GIF optimization failed.');
    const still = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', join(frames, `${String(Math.floor(total / 2)).padStart(4, '0')}.png`),
      '-vf', 'scale=1280:-1:flags=lanczos', '-frames:v', '1', '-quality', '86', join(output, `${name}.webp`)], { stdio: 'inherit' });
    if (still.error || still.status !== 0) throw new Error('Still-frame encoding failed.');
    if (page && name === 'night-drive') {
      await page.evaluate(() => window.__SHOWCASE__.atlas());
      const atlas = join(frames, 'city-atlas.png');
      await page.screenshot({ path: atlas });
      const map = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', atlas, '-frames:v', '1', '-quality', '86', join(output, 'city-atlas.webp')], { stdio: 'inherit' });
      if (map.error || map.status !== 0) throw new Error('Atlas still-frame encoding failed.');
    }
    const size = (await stat(join(output, `${name}.gif`))).size;
    console.log(`${name}: ${total} real source frames (${metadata.duration}s), optimized GIF ${(size / 1048576).toFixed(2)} MiB and still frame`);
    await page?.close();
  }
} finally {
  await browser?.close();
  await server?.close();
}
