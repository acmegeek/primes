/** Factoring Lab (factoringlab.dev). One build: the lab shell at /, with the primes explainer as chapter A1 at
 *  /chapters/primes/ (the same sources as the GitHub Pages site, mounted into the lab's chapter area).
 *  Also writes /primes/ (a redirect to the chapter that keeps ?query and #hash) and the untouched 2018 page
 *  at /primes/legacy/. scripts/build-lab.mjs adds 404.html. */
import type { Plugin } from 'vite';
import { LAB_PRIMES, retargetSocial, socialHead } from './scripts/lib/social-meta.mjs';
import { defineConfig } from 'vite';
import { cpSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const here = import.meta.dirname;
const legacyDir = resolve(here, 'legacy');
const outDir = resolve(here, 'dist-lab');
export const CHAPTER_URL = '/chapters/primes/';

/** /primes/ used to be the explainer; it now forwards to the chapter, keeping ?layout=…&rows=… and #story/3. */
export const REDIRECT_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Prime spirals and “new patterns” · Factoring Lab</title>
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${CHAPTER_URL}">
${socialHead(LAB_PRIMES)}
<script>location.replace(${JSON.stringify(CHAPTER_URL)} + location.search + location.hash);</script>
</head><body><p>This page moved to <a href="${CHAPTER_URL}">${CHAPTER_URL}</a>.</p></body></html>
`;

const MIME: Record<string, string> = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.txt': 'text/plain', '.md': 'text/markdown' };

function primesPaths(): Plugin {
  return {
    name: 'lab-primes-paths',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const [url, q = ''] = (req.url ?? '').split('?');
        if (url === '/primes' || url === '/primes/' || url === '/primes/index.html') {
          res.statusCode = 302; res.setHeader('Location', CHAPTER_URL + (q ? `?${q}` : '')); return res.end();
        }
        if (!url.startsWith('/primes/legacy')) return next();
        let rel = decodeURIComponent(url.slice('/primes/legacy'.length)) || '/';
        if (rel.endsWith('/')) rel += 'index.html';
        const file = normalize(join(legacyDir, rel));
        if (!file.startsWith(legacyDir) || !existsSync(file) || !statSync(file).isFile()) return next();
        res.setHeader('Content-Type', MIME[extname(file)] ?? 'application/octet-stream');
        res.end(readFileSync(file));
      });
    },
    writeBundle() {
      cpSync(legacyDir, join(outDir, 'primes', 'legacy'), { recursive: true });
      writeFileSync(join(outDir, 'primes', 'index.html'), REDIRECT_HTML);
      mkdirSync(join(outDir, 'chapters', 'primes'), { recursive: true });
      writeFileSync(join(outDir, 'chapters', 'primes', 'index.html'), retargetSocial(readFileSync(join(outDir, 'index.html'), 'utf8'), LAB_PRIMES));
    },
  };
}

export default defineConfig({
  root: resolve(here, 'lab'),
  base: '/',
  publicDir: resolve(here, 'lab/public'),
  envDir: here,
  // the shared explainer code asks which site it is in (app/src/site.ts)
  define: { 'import.meta.env.VITE_SITE': JSON.stringify('lab') },
  plugins: [primesPaths()],
  worker: { format: 'es' },
  build: { outDir, emptyOutDir: true, target: 'es2022' },
  server: { port: 5180, fs: { allow: [here] } },
  preview: { port: 5181 },
});
