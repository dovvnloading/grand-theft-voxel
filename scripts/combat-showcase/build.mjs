import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const destination = path.resolve(root, process.argv[2] ?? 'artifacts/combat-showcase.html');
const result = await build({ absWorkingDir: root, entryPoints: ['scripts/combat-showcase/page.ts'], bundle: true,
  write: false, format: 'iife', target: 'es2022', minify: true, legalComments: 'inline',
  define: { 'import.meta.env': JSON.stringify({ BASE_URL: './' }) } });
const template = await readFile(new URL('./index.html', import.meta.url), 'utf8');
const javascript = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = template.replace('<script type="module" src="./page.ts"></script>', () => `<script>${javascript}</script>`);
await mkdir(path.dirname(destination), { recursive: true }); await writeFile(destination, html);
console.log(`Built ${destination} (${Buffer.byteLength(html).toLocaleString()} bytes, no external requests)`);
