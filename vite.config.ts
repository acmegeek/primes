import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { copyFileSync, cpSync, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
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


/** Writes the GitHub Pages helpers into dist/: .nojekyll (don't run Jekyll) and 404.html (same as
 *  index.html, so an unknown path under /primes/ still loads the app). */
function pagesExtras(): Plugin {
  let outDir = '';
  return {
    name: 'pages-extras',
    configResolved(cfg) { outDir = resolve(cfg.root, cfg.build.outDir); },
    closeBundle() {
      if (!outDir || !existsSync(join(outDir, 'index.html'))) return;
      writeFileSync(join(outDir, '.nojekyll'), '');
      copyFileSync(join(outDir, 'index.html'), join(outDir, '404.html'));
    },
  };
}

export default defineConfig(({ command, mode }) => ({
  root,
  // GitHub Pages serves the site at /primes/. Dev and unit tests stay at the server root.
  base: process.env.VITE_BASE ?? (command === 'build' || mode === 'production' ? '/primes/' : '/'),
  plugins: [legacyApp(), pagesExtras()],
  worker: { format: 'es' },
  // VITE_OUT_DIR lets the Factoring Lab build (scripts/build-lab.mjs) put this same app at dist-lab/primes/.
  build: { outDir: resolve(import.meta.dirname, process.env.VITE_OUT_DIR ?? 'dist'), emptyOutDir: true, target: 'es2022' },
  server: { port: 5178 },
  preview: { port: 5179 },
  test: { root: import.meta.dirname, include: ['tests/**/*.test.ts'] },
}));
