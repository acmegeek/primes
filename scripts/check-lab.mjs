/** Headless check of the Factoring Lab build (dist-lab/) served by `wrangler dev`, as Cloudflare will.
 *  Starts `wrangler dev` itself unless a base URL is given. No Cloudflare login is needed.
 *  Usage: pnpm build:lab && node scripts/check-lab.mjs [baseUrl] [shotDir] */
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const executablePath = [process.env.CHROME_PATH, '/usr/bin/google-chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].filter(Boolean).find((p) => existsSync(p));
let base = process.argv[2];
const shotDir = process.argv[3];
if (shotDir) mkdirSync(shotDir, { recursive: true });
if (!existsSync('dist-lab/index.html')) { console.error('Run `pnpm build:lab` first.'); process.exit(1); }

let child = null;
if (!base) {
  const port = 8790 + Math.floor(Math.random() * 100);
  // run wrangler's JS entry with node: works the same on Windows, macOS and Linux (no .CMD shim, no shell)
  child = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--port', String(port), '--ip', '127.0.0.1'], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('wrangler dev did not start')), 60000);
    const onData = (b) => { if (String(b).includes('Ready on')) { clearTimeout(t); resolve(); } };
    child.stdout.on('data', onData); child.stderr.on('data', onData);
    child.on('exit', (c) => reject(new Error('wrangler dev exited ' + c)));
  });
  base = `http://127.0.0.1:${port}/`;
}
if (!base.endsWith('/')) base += '/';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); else console.log('ok:', msg); };

// 1. headers, straight from the server
for (const [path, isolated] of [['', true], ['primes/', true], ['primes/legacy/', false]]) {
  const r = await fetch(base + path);
  check(r.status === 200, `GET /${path} is 200`);
  const coep = r.headers.get('cross-origin-embedder-policy');
  const coop = r.headers.get('cross-origin-opener-policy');
  check(isolated ? coep === 'require-corp' && coop === 'same-origin' : !coep && !coop, `/${path} ${isolated ? 'sends' : 'omits'} COOP/COEP`);
}
check((await fetch(base + 'no/such/page')).status === 404, 'unknown path is a 404 (404-page handling)');

const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`${page.url()}: ${m.text()}`); });
page.on('pageerror', (e) => consoleErrors.push(`${page.url()}: ${e.message}`));
const shot = async (name) => { if (shotDir) await page.screenshot({ path: join(shotDir, `${name}.png`) }); };
const noPageScroll = async (what) => check(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), `${what}: the page itself does not scroll`);

// 2. home
await page.goto(base);
await page.waitForSelector('#page .hero');
check(await page.evaluate(() => crossOriginIsolated), 'home is crossOriginIsolated');
check((await page.$$('#rail a')).length >= 17, 'rail lists every chapter');
check(await page.$eval('#level', (s) => s.value) === 'teen', 'default reading level is High school');
await noPageScroll('home');
await shot('01-home');

// 3. section pages + planned chapter
for (const [hash, text] of [['#/graveyard', 'graveyard'], ['#/methods', 'work'], ['#/weak-keys', 'weak']]) {
  await page.goto(base + hash);
  await page.waitForSelector('#page h2');
  check((await page.textContent('#page')).toLowerCase().includes(text), `${hash} renders`);
}
await page.goto(base + '#/methods/pm1');
await page.waitForSelector('#page h2');
check(/planned|coming/i.test(await page.textContent('#page')), 'planned chapter shows its plan');

// 4. Pollard's rho
await page.goto(base + '#/methods/rho');
await page.waitForSelector('#rho-svg circle');
check(await page.$eval('a[data-route="/methods/rho"]', (a) => a.classList.contains('on')), 'rail highlights the open chapter');
await page.$eval('#rho-k', (el) => { el.value = el.max; el.dispatchEvent(new Event('input', { bubbles: true })); });
await page.waitForTimeout(100);
check(!/\?/.test(await page.textContent('#rho-facts')) && (await page.$$('#rho-table tr.hit')).length === 1, 'rho: at the meeting point the gcd reveals p and q');
await page.waitForSelector('#rho-receipt dl', { timeout: 120000 });
const rhoSlope = await page.$eval('#rho-receipt dd', (e) => Number.parseFloat(e.textContent));
check(rhoSlope > 0.35 && rhoSlope < 0.65, `rho: measured slope ${rhoSlope} ≈ ½`);
check((await page.$$('#rho-chart svg circle')).length > 50, 'rho: scaling chart is drawn');
await page.fill('#rho-factor input', '600851475143');
await page.click('#rho-factor button[type="submit"]');
await page.waitForFunction(() => /6857/.test(document.querySelector('#rho-factor')?.textContent ?? ''));
check(true, 'rho: factor box factors 600851475143 (… × 6857)');
await page.$eval('#rho-svg', (e) => e.scrollIntoView({ block: 'center' }));
await shot('02-rho');
const term = await page.$('#page .term');
check(!!term, 'glossary terms are linked on chapter pages');
if (term) {
  await term.hover();
  await page.waitForSelector('[data-tippy-root]', { timeout: 5000 }).catch(() => {});
  check(!!(await page.$('[data-tippy-root]')), 'hovering a term opens its tooltip');
  await shot('03-rho-tooltip');
}
await page.selectOption('#level', 'kid');
check(await page.$eval('#level', (s) => s.value) === 'kid', 'reading level switch works in the lab');
await page.selectOption('#level', 'teen');

// 5. trial division
await page.goto(base + '#/methods/trial');
await page.waitForSelector('#trial-grid .cand.hit');
await page.waitForSelector('#trial-receipt dl', { timeout: 120000 });
const trialSlope = await page.$eval('#trial-receipt dd', (e) => Number.parseFloat(e.textContent));
check(trialSlope > 0.85 && trialSlope < 1.15, `trial: measured slope ${trialSlope} ≈ 1`);
await shot('04-trial');
await page.$eval('#trial-chart', (e) => e.scrollIntoView({ block: 'start' }));
await shot('05-trial-chart');

// 6. glossary + about
await page.goto(base + '#/glossary');
await page.waitForSelector('#glossary-page:not([hidden]) dt');
check(await page.isVisible('#glossary-page') && await page.isHidden('#page'), 'glossary page shows');
check(!!(await page.$('#glossary-pollard-rho')), 'glossary has the new Pollard rho entry');
await page.goto(base + '#/about');
check(/Gibney/.test(await page.textContent('#page')), 'about credits the 2018 original');

// 6b. phone: one-row top bar, the rail is a drawer behind "Chapters" (keyboard: Escape closes, focus returns)
{
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await phone.goto(base + '#/methods/rho');
  await phone.waitForSelector('#page h2');
  const bar = await phone.$eval('.topbar', (e) => e.getBoundingClientRect().height);
  check(bar < 64, `phone: lab top bar is one row (${Math.round(bar)}px)`);
  check(await phone.isVisible('#rail-toggle') && !(await phone.isVisible('#rail a')), 'phone: rail hidden behind Chapters');
  await phone.tap('#rail-toggle');
  await phone.waitForTimeout(500);
  check(await phone.isVisible('#rail a[data-route="/methods/trial"]'), 'phone: Chapters opens the rail');
  if (shotDir) await phone.screenshot({ path: join(shotDir, '08-phone-rail.png') });
  await phone.keyboard.press('Escape');
  await phone.waitForTimeout(500);
  check(await phone.evaluate(() => document.activeElement?.id === 'rail-toggle' && !document.body.classList.contains('rail-open')), 'phone: Escape closes the rail and returns focus');
  await phone.tap('#rail-toggle'); await phone.waitForTimeout(450);
  await phone.tap('#rail a[data-route="/methods/trial"]');
  await phone.waitForSelector('#trial-page');
  check(!(await phone.evaluate(() => document.body.classList.contains('rail-open'))), 'phone: choosing a chapter navigates and closes the rail');
  const small = await phone.$$eval('.topbar .btn, .topbar select, #rail-toggle', (els) => els.filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()).filter((r) => r.height < 32 || r.width < 32).length);
  check(small === 0, 'phone: top bar targets are at least 32px');
  await phone.close();
}
// keyboard: the skip link is first in tab order and lands on the main region
{
  const kb = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await kb.goto(base);
  await kb.waitForSelector('#page .hero');
  await kb.keyboard.press('Tab');
  check(await kb.evaluate(() => document.activeElement?.classList.contains('skip')), 'keyboard: first Tab reaches "Skip to content"');
  await kb.keyboard.press('Tab');
  const ring = await kb.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  check(ring !== 'none', `keyboard: focused control shows a ring (${ring})`);
  await kb.close();
}

// 7. the primes explainer as a chapter
await page.goto(base + 'primes/?layout=ppr&rows=50&density=76');
await page.waitForFunction(() => window.__ppr?.scene, null, { timeout: 60000 });
check(await page.evaluate(() => crossOriginIsolated), '/primes/ is crossOriginIsolated and still runs (WASM + workers)');
check(await page.$eval('#lab-link', (a) => a.getAttribute('href') === '/' && !a.target && a.textContent.includes('← Factoring Lab')), 'primes top bar links back to the lab home, same tab');
await noPageScroll('/primes/');
await shot('06-primes-chapter');
await page.goto(base + 'primes/?layout=ppr&rows=50&density=76#story/7');
await page.waitForSelector('#story .lab-callout');
check(/RSA/.test(await page.textContent('#story .chapter h3')), 'story deep link #story/7 is the RSA chapter');
await page.$eval('#story .lab-callout', (e) => e.scrollIntoView({ block: 'center' }));
await shot('07-primes-rsa-callout');

// 8. the 2018 page, not isolated, jQuery from its CDN still allowed
await page.goto(base + 'primes/legacy/');
check(!(await page.evaluate(() => crossOriginIsolated)), '/primes/legacy/ is not isolated (needs CDN jQuery)');

check(consoleErrors.filter((e) => !/legacy|jquery|favicon/i.test(e)).length === 0, `no console errors (${consoleErrors.join(' | ') || 'none'})`);
await browser.close();
child?.kill();
if (errors.length) { console.error('\nFAILED:\n - ' + errors.join('\n - ')); process.exit(1); }
console.log('\nFactoring Lab checks passed.');
