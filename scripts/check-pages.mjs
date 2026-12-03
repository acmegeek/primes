/** Headless check of a production build served at /primes/, as GitHub Pages will.
 *  Starts scripts/serve-pages.mjs if no base URL is given.
 *  Usage: node scripts/check-pages.mjs [baseUrl] */
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';

const provided = process.argv[2];
const executablePath = [process.env.CHROME_PATH, '/usr/bin/google-chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].filter(Boolean).find((p) => existsSync(p));

async function freePort() {
  return await new Promise((resolve, reject) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on('error', reject);
  });
}

let child = null;
let base = provided;
if (!base) {
  const port = await freePort();
  child = spawn(process.execPath, ['scripts/serve-pages.mjs', String(port)], { stdio: ['ignore', 'pipe', 'pipe'] });
  const ok = await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('serve-pages did not start')), 8000);
    child.stdout.on('data', (b) => { if (String(b).includes('/primes/')) { clearTimeout(t); resolve(true); } });
    child.on('exit', (c) => reject(new Error('serve-pages exited ' + c)));
  });
  if (!ok) process.exit(1);
  base = `http://127.0.0.1:${port}/primes/`;
}
if (!base.endsWith('/')) base += '/';

const errors = [];
const httpFails = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); else console.log('ok:', msg); };

const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => errors.push('pageerror: ' + e));
page.on('console', (m) => {
  if (m.type() !== 'error') return;
  // Chrome's "Failed to load resource" has no URL in the text; real HTTP failures are
  // collected from the response listener. Script errors still show up as pageerror.
  if (/Failed to load resource/i.test(m.text())) return;
  errors.push('console: ' + m.text());
});
page.on('response', (r) => {
  if (r.status() >= 400 && !r.url().includes('/no-such-path')) httpFails.push(`${r.status()} ${r.url()}`);
});

await page.goto(base, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__ppr?.scene, null, { timeout: 60000 });
await page.waitForTimeout(300);
check(await page.title(), `title: ${await page.title()}`);
check((await page.title()).includes('Parallax Primes'), 'new app is at the site root (not a redirect to legacy)');
{
  const html = await (await fetch(base)).text();
  check(html.includes('https://acmegeek.github.io/primes/og.png') && html.includes('name="twitter:card" content="summary_large_image"') && html.includes('rel="canonical" href="https://acmegeek.github.io/primes/"'), 'GitHub Pages home has Open Graph, a large Twitter card, and a canonical URL for this site');
  const og = await fetch(new URL('og.png', base));
  check(og.status === 200, `GET /primes/og.png is 200 (got ${og.status})`);
}
const engine = await page.evaluate(() => document.getElementById('status')?.textContent ?? '');
check(/Rust\/WASM|wasm/i.test(engine), `engine in use: ${engine.slice(0, 160)}`);
check(await page.isVisible('#btn-story'), 'Story control is visible');
await page.click('#btn-more');
check(await page.isVisible('#btn-about') && await page.isVisible('#more-items a[href*="legacy"]'), 'About and the 2018 version link are in the More menu');
const credits = await page.$eval('.credits-bar', (e) => e.innerHTML);
check(credits.includes('http://www.gibney.de/parallax_primes') && credits.includes('novaspivack.com'), 'credits bar has the original links');
await page.click('#btn-about');
await page.waitForSelector('#story:not([hidden]) .origins-quote');
const origins = await page.innerHTML('#story .origins-quote');
check(origins.includes('I was inspired to use circles vs squares, and have them stack nicely.') && origins.includes('http://www.gibney.de/parallax_primes'), 'About opens Origins with the 2018 header quoted verbatim');
await page.click('#story-close');

const level = await page.$eval('#level', (el) => el.value);
check(!!level, `reading level is present (${level})`);

// assets must be under /primes/
const assetOk = await page.evaluate(() => {
  const scripts = [...document.querySelectorAll('script[src]')].map((s) => s.src);
  return { scripts, ok: scripts.every((s) => s.includes('/primes/')) };
});
check(assetOk.ok && assetOk.scripts.length > 0, `module scripts load under /primes/ (${assetOk.scripts.map((s) => new URL(s).pathname).join(', ')})`);

// Lab
await page.click('#btn-lab');
await page.waitForSelector('#lab:not([hidden]) .lab-card', { timeout: 15000 });
const nCards = await page.$$eval('#lab .lab-card', (els) => els.length);
check(nCards >= 8, `Lab opened with ${nCards} cards`);
await page.click('#lab-predict button[type=submit]');
await page.waitForSelector('#lab-predict .out .verdict, #lab-predict .out .plain, #lab-predict .out .error', { timeout: 120000 });
const labOut = (await page.textContent('#lab-predict .out')) ?? '';
check(!/error|Error/.test(await page.innerHTML('#lab-predict .out')) || /verdict/.test(await page.innerHTML('#lab-predict .out')), `Lab E1 ran: ${labOut.replace(/\s+/g, ' ').slice(0, 180)}`);
await page.click('#lab-close');

// 404 fallback still loads the app (query/hash routing)
const origin = new URL(base).origin;
await page.goto(origin + '/primes/no-such-path', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__ppr?.scene, null, { timeout: 30000 }).catch(() => errors.push('404.html fallback did not load the app'));
check(await page.evaluate(() => !!window.__ppr?.scene), 'unknown path /primes/no-such-path still loads the app via 404.html');

// Legacy 2018 app
const legacyErrors = [];
page.removeAllListeners('pageerror');
page.on('pageerror', (e) => legacyErrors.push(String(e)));
await page.goto(base + 'legacy/index.html', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(500);
const legacyTitle = await page.title();
const legacyOk = /Parallax|Prime/i.test(legacyTitle) && await page.$('canvas, svg, #canvas, #plot, body');
check(!!legacyOk, `legacy 2018 app at /primes/legacy/index.html (title: ${legacyTitle})`);
check(legacyErrors.length === 0, legacyErrors.length ? 'legacy page errors: ' + legacyErrors.join('; ') : 'legacy has no page errors');
// a couple of its relative assets
const css = await page.evaluate(async () => {
  const hrefs = [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => l.href);
  const results = [];
  for (const h of hrefs) {
    const r = await fetch(h);
    results.push({ h, status: r.status });
  }
  return results;
});
check(css.length > 0 && css.every((c) => c.status === 200), `legacy stylesheets: ${css.map((c) => `${c.status} ${c.h}`).join('; ')}`);

await browser.close();
if (child) { child.kill('SIGTERM'); await new Promise((r) => child.once('exit', r)); }

const realFails = httpFails.filter((u) => !u.includes('/no-such-path') && !/\/favicon\.ico(\?|$)/.test(u));
if (realFails.length) errors.push('HTTP 4xx/5xx:\n' + realFails.join('\n'));
if (errors.length) { console.error('Problems:\n' + errors.join('\n')); process.exit(1); }
console.log(`Pages checks passed against ${base}`);
