/** Serve dist/ under /primes/, the way GitHub Pages will. Unknown paths get 404.html.
 *  Usage: node scripts/serve-pages.mjs [port]   (default 4173) */
import { createServer } from 'node:http';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const port = Number(process.argv[2] ?? 4173);
const dist = resolve(import.meta.dirname, '../dist');
const PREFIX = '/primes';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
};

if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/ is missing. Run pnpm build first.');
  process.exit(1);
}

function send(res, status, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
  let path = decodeURIComponent(url.pathname);
  if (path === '/' || path === PREFIX) {
    res.writeHead(302, { Location: PREFIX + '/' });
    res.end();
    return;
  }
  if (!path.startsWith(PREFIX + '/') && path !== PREFIX) {
    send(res, 404, 'Not found (this server only serves /primes/)');
    return;
  }
  let rel = path.slice(PREFIX.length) || '/';
  if (rel.endsWith('/')) rel += 'index.html';
  const file = normalize(join(dist, rel));
  if (!file.startsWith(dist)) { send(res, 403, 'Forbidden'); return; }
  if (existsSync(file) && statSync(file).isFile()) {
    send(res, 200, readFileSync(file), MIME[extname(file)] ?? 'application/octet-stream');
    return;
  }
  // GitHub Pages: unknown paths serve 404.html (a copy of the app)
  const fallback = join(dist, '404.html');
  if (existsSync(fallback)) {
    send(res, 404, readFileSync(fallback), 'text/html; charset=utf-8');
    return;
  }
  send(res, 404, 'Not found');
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Serving dist/ at http://127.0.0.1:${port}/primes/`);
});
