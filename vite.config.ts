import { defineConfig } from 'vite';
import { localRadio } from './scripts/local-radio';

export default defineConfig({
  base: './',
  plugins: [localRadio()],
  build: {
    target: 'es2022',
    sourcemap: true,
    rollupOptions: { output: { manualChunks: { three: ['three'] } } },
  },
  server: { host: '0.0.0.0', allowedHosts: true, fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/artifacts/audio/**'] } },
});
