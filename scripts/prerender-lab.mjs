/** Prerender every Factoring Lab route into dist-lab/<path>/index.html, so a fetcher, a link preview or a search
 *  engine (and a reader without JavaScript) gets the real article, title, description and social tags.
 *  Runs after `vite build --config vite.lab.config.ts`: serves dist-lab/ locally, asks the lab itself
 *  (window.__lab.routes / snapshot) for each route's static page, and writes the HTML. Also writes sitemap.xml and
 *  a 404.html whose body is the Not found article. Needs Chrome or Edge (the same browser check:lab uses).
 *  Usage: node scripts/prerender-lab.mjs */
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { LAB_ORIGIN, LAB_PRIMES, esc, retargetSocial } from './lib/social-meta.mjs';

const OUT = 'dist-lab';
const PRIMES_ROUTE = '/graveyard/primes';
const executablePath = [process.env.CHROME_PATH, '/usr/bin/google-chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].filter(Boolean).find((p) => existsSync(p));
if (!executablePath) throw new Error('prerender-lab: no Chrome or Edge found (set CHROME_PATH)');

const template = readFileSync(join(OUT, 'index.html'), 'utf8');
if (template.includes('data-prerendered')) throw new Error('prerender-lab: dist-lab/index.html is already prerendered; run `pnpm build:lab` for a fresh build');
for (const needle of ['<div id="page"></div>', '<nav class="lab-rail" id="rail" aria-label="Chapters"></nav>', '<body class="lab">', '<div id="lab-glossary-body"></div>', '<section id="glossary-page" class="lab-page" hidden']) {
  if (!template.includes(needle)) throw new Error(`prerender-lab: the built index.html has no ${needle}`);
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json', '.txt': 'text/plain', '.xml': 'application/xml' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = normalize(join(OUT, p));
  if (p.endsWith('/')) f = join(f, 'index.html');
  if (!existsSync(f) || !statSync(f).isFile()) f = join(OUT, 'index.html');
  res.setHeader('Content-Type', MIME[extname(f)] ?? 'application/octet-stream');
  res.end(readFileSync(f));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const problems = [];
page.on('pageerror', (e) => problems.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(m.text()); });
await page.goto(base);
await page.waitForFunction(() => window.__lab?.routes, null, { timeout: 30000 });
const routes = await page.evaluate(() => window.__lab.routes());
const moved = await page.evaluate(() => window.__lab.moved);
const shots = [];
for (const path of routes) shots.push(await page.evaluate((p) => window.__lab.snapshot(p), path));
const notFound = await page.evaluate(() => window.__lab.snapshot('/__not-found__'));
await browser.close();
server.close();
if (problems.length) throw new Error('prerender-lab: the lab reported errors:\n - ' + problems.join('\n - '));
if (notFound.known) throw new Error('prerender-lab: an unknown path did not render the Not found page');

const urlOf = (path) => LAB_ORIGIN + (path === '/' ? '/' : `${path}/`);
const outFile = (path) => join(OUT, path === '/' ? '' : path, 'index.html');

function jsonLd(s, url, image) {
  const ld = { '@context': 'https://schema.org', '@type': s.path === '/' ? 'WebSite' : 'Article', headline: s.title.replace(/ · Factoring Lab$/, ''), name: s.title, description: s.description, url, image, inLanguage: 'en',
    author: { '@type': 'Person', name: 'acmegeek', url: 'https://github.com/acmegeek' },
    isPartOf: { '@type': 'WebSite', name: 'Factoring Lab', url: `${LAB_ORIGIN}/` } };
  if (s.path === '/') delete ld.author;
  return `  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n`;
}

function render(s) {
  const url = urlOf(s.path);
  const social = s.path === PRIMES_ROUTE
    ? LAB_PRIMES
    : { title: s.title, description: s.description, url, ogTitle: s.title.replace(/ · Factoring Lab$/, '').replace(/^Factoring Lab: .*/, 'Factoring Lab'), ogDescription: s.description, image: `${LAB_ORIGIN}/og.png`,
        imageAlt: 'Factoring Lab — Receipts for factoring ideas: which work, which don’t, and how fast they stop working.', siteName: 'Factoring Lab' };
  let h = retargetSocial(template, { ...social, title: s.title, description: social.description });
  h = h.replace('</head>', `${jsonLd(s, url, social.image)}</head>`);
  h = h.replace('<body class="lab">', `<body class="${esc(s.bodyClass)}">`);
  h = h.replace('<nav class="lab-rail" id="rail" aria-label="Chapters"></nav>', () => `<nav class="lab-rail" id="rail" aria-label="Chapters">${s.rail}</nav>`);
  h = h.replace('<div id="page"></div>', () => `<div id="page"${s.pageHidden ? ' hidden' : ''} data-prerendered="${esc(s.path)}">${s.page}</div>`);
  if (!s.glossaryHidden) {
    h = h.replace('<section id="glossary-page" class="lab-page" hidden', '<section id="glossary-page" class="lab-page"');
    h = h.replace('<div id="lab-glossary-body"></div>', () => `<div id="lab-glossary-body">${s.glossary}</div>`);
  }
  return h;
}

for (const s of shots) {
  const file = outFile(s.path);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, render(s));
}

// Moved addresses (/primes/, /chapters/primes/, /weak-keys/smooth/): the new page's full HTML (canonical and og:url name the
// new address, so a crawler or link preview still gets the content) plus an immediate redirect that keeps ?query and #hash
for (const [from, to] of Object.entries(moved)) {
  const s = shots.find((x) => x.path === to.replace(/\/$/, ''));
  if (!s) throw new Error(`prerender-lab: ${from} moved to ${to}, which is not a route`);
  const redirect = `  <meta http-equiv="refresh" content="0; url=${to}">\n  <script>location.replace(${JSON.stringify(to)} + location.search + location.hash);</script>\n`;
  const html = render(s).replace('  <!-- social-meta -->', () => `${redirect}  <!-- social-meta -->`);
  const file = join(OUT, from, 'index.html');
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, html);
}

// 404.html: the Not found article, never indexed, no canonical or social card
{
  let h = render({ ...notFound, path: '/__not-found__' });
  h = h.replace(/\s*<!-- social-meta -->[\s\S]*?<!-- \/social-meta -->/, '\n  <meta name="robots" content="noindex">');
  h = h.replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/, '');
  writeFileSync(join(OUT, '404.html'), h);
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes.map((r) => `  <url><loc>${urlOf(r)}</loc></url>`).join('\n')}\n</urlset>\n`;
writeFileSync(join(OUT, 'sitemap.xml'), sitemap);
console.log(`prerendered ${shots.length} routes + ${Object.keys(moved).length} redirect pages + 404.html + sitemap.xml:\n  ${routes.map((r) => urlOf(r).replace(LAB_ORIGIN, '')).join('\n  ')}`);
