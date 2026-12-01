import { createReadStream, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const mediaDirectory = new URL('../artifacts/audio/radio/', import.meta.url);
const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

function serveRadio(request: IncomingMessage, response: ServerResponse): void {
  const name = request.url?.split('?')[0].slice(1) ?? '';
  if (!loopback.has(request.socket.remoteAddress ?? '') || !/^(?:manifest\.json|[a-z0-9-]+\.mp3)$/.test(name)) {
    response.writeHead(404).end();
    return;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const file = fileURLToPath(new URL(name, mediaDirectory));
  const stat = statSync(file, { throwIfNoEntry: false });
  if (!stat?.isFile() || !stat.size) {
    // Local masters are optional. An empty capability probe lets the player
    // use the shipped radio library without a spurious browser resource error.
    if (name === 'manifest.json') {
      response.writeHead(204, { 'Cache-Control': 'no-store' }).end();
      return;
    }
    response.writeHead(404).end();
    return;
  }
  const headers: Record<string, string | number> = {
    'Cache-Control': 'no-store',
    'Content-Type': name.endsWith('.json') ? 'application/json; charset=utf-8' : 'audio/mpeg',
    'Accept-Ranges': 'bytes',
  };
  let start = 0, end = stat.size - 1;
  const range = request.headers.range;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match?.[1]) {
      start = Number(match[1]);
      if (match[2]) end = Math.min(end, Number(match[2]));
    } else if (match?.[2]) {
      start = Math.max(0, stat.size - Number(match[2]));
    }
    if (!match || (!match[1] && !match[2]) || !Number.isSafeInteger(start) || start > end) {
      response.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }).end();
      return;
    }
    headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`;
  }
  headers['Content-Length'] = end - start + 1;
  response.writeHead(range ? 206 : 200, headers);
  if (request.method === 'HEAD') { response.end(); return; }
  const stream = createReadStream(file, { start, end });
  stream.on('error', () => response.destroy());
  response.on('close', () => stream.destroy());
  stream.pipe(response);
}

/** Keep local masters in the ignored workspace, outside Vite builds and source archives. */
export function localRadio(): Plugin {
  return {
    name: 'low-water-local-radio',
    configureServer(server) { server.middlewares.use('/__radio', serveRadio); },
    configurePreviewServer(server) { server.middlewares.use('/__radio', serveRadio); },
  };
}
