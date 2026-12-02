import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { cpSync, existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve(import.meta.dirname, 'app');
const legacyDir = resolve(import.meta.dirname, 'legacy');

const MIME: Record<string, string> = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png',
  '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml', '.txt': 'text/plain', '.md': 'text/markdown',
};

/** Serves the untouched 2018 app at /legacy/ in dev and copies it into the build output. */
function legacyApp(): Plugin {
  let outDir = '';
  return {
    name: 'parallax-legacy-app',
    configResolved(cfg) { outDir = resolve(cfg.root, cfg.build.outDir); },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0];
        if (!url.startsWith('/legacy')) return next();
        let rel = decodeURIComponent(url.slice('/legacy'.length)) || '/';
        if (rel.endsWith('/')) rel += 'index.html';
        const file = normalize(join(legacyDir, rel));
        if (!file.startsWith(legacyDir) || !existsSync(file) || !statSync(file).isFile()) return next();
        res.setHeader('Content-Type', MIME[extname(file)] ?? 'application/octet-stream');
        res.end(readFileSync(file));
      });
    },
    writeBundle() { if (outDir) cpSync(legacyDir, join(outDir, 'legacy'), { recursive: true }); },
  };
}

export default defineConfig({
  root,
  base: './',
  plugins: [legacyApp()],
  worker: { format: 'es' },
  build: { outDir: resolve(import.meta.dirname, 'dist'), emptyOutDir: true, target: 'es2022' },
  server: { port: 5178 },
  preview: { port: 5179 },
  test: { root: import.meta.dirname, include: ['tests/**/*.test.ts'] },
});
