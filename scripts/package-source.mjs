import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

// Include corresponding source alongside the hosted first playable.
// Explicit inputs exclude credentials, Git internals, caches and build outputs.
const entries = ['LICENSE', 'README.md', '.gitignore', 'package.json', 'package-lock.json',
  'tsconfig.json', 'vite.config.ts', 'index.html', 'game', 'public', 'scripts', 'tests', 'docs', 'tools', '.github'];
if (!existsSync('dist/index.html')) throw new Error('Build the game before packaging its source.');
const result = spawnSync('tar', ['-czf', 'dist/low-water-source.tar.gz', ...entries], { stdio: 'inherit' });
if (result.error || result.status !== 0) throw new Error('Source packaging requires tar (available on Linux, macOS and current Windows).');
console.log('Packaged corresponding source: dist/low-water-source.tar.gz');
