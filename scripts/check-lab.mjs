/** Headless check of the Factoring Lab build (dist-lab/) served by `wrangler dev`, as Cloudflare will.
 *  Starts `wrangler dev` itself unless a base URL is given. No Cloudflare login is needed.
 *  Usage: pnpm build:lab && node scripts/check-lab.mjs [baseUrl] [shotDir] */
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { scanContrast } from './lib/contrast-scan.mjs';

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

// 6c. themes: Light is the default, Dark and System work, both pages on this origin share the choice, and
//     everything on screen (text, charts, the rho figure, tooltips, cards, the phone drawer) is AA in each theme
const themed = async (theme, size = { width: 1280, height: 800 }, extra = {}) => {
  const ctx = await browser.newContext({ viewport: size, ...extra });
  if (theme) await ctx.addInitScript((t) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('fl-theme', t); sessionStorage.setItem('seeded', '1'); } } catch { /* */ } }, theme);
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => consoleErrors.push(`${pg.url()}: ${e.message}`));
  return pg;
};
const resolveVar = (pg, v) => pg.evaluate((name) => { const e = document.createElement('i'); e.style.color = `var(${name})`; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; }, v);
const contrastAt = async (pg, label) => {
  const r = await scanContrast(pg);
  check(r.checked > 10 && r.bad.length === 0, `${label}: AA contrast on ${r.checked} text items${r.bad.length ? '\n    ' + r.bad.slice(0, 8).join('\n    ') : ''}`);
};
{
  const fresh = await themed(null, undefined, { colorScheme: 'dark' });
  await fresh.goto(base); await fresh.waitForSelector('#page .hero');
  check(await fresh.evaluate(() => document.documentElement.dataset.theme === 'light' && document.documentElement.dataset.themePref === 'light'), 'theme: a first visit to the lab is light, even on a dark OS');
  check(await fresh.isVisible('#btn-theme') && await fresh.$eval('#btn-theme', (b) => b.getBoundingClientRect().width >= 32), 'theme: the lab top bar has the theme button');
  check(await fresh.isVisible('#btn-type') && await fresh.evaluate(() => document.documentElement.dataset.type === 'fraunces'), 'type: first visit defaults to Fraunces + Instrument Sans');
  await fresh.context().close();
}
const seen = {};
for (const theme of ['light', 'dark']) {
  const pg = await themed(theme);
  const L = `${theme}`;
  await pg.goto(base); await pg.waitForSelector('#page .hero');
  check(await pg.evaluate((t) => document.documentElement.dataset.theme === t, theme), `${L}: the lab opens in the ${theme} theme`);
  await contrastAt(pg, `${L} lab home`);
  const heroFig = await pg.$eval('.hero-fig .h-node', (n) => getComputedStyle(n).fill);
  seen[theme] = { heroFig };
  await pg.click('#btn-theme'); await contrastAt(pg, `${L} theme menu`); await pg.keyboard.press('Escape');
  for (const [hash, sel, what] of [['#/graveyard', '#page h2', 'graveyard'], ['#/methods/pm1', '#page h2', 'a planned chapter'], ['#/glossary', '#glossary-page:not([hidden]) dt', 'glossary'], ['#/about', '#page h2', 'about']]) {
    await pg.goto(base + hash); await pg.waitForSelector(sel); await pg.waitForTimeout(80);
    await contrastAt(pg, `${L} ${what}`);
  }
  await pg.goto(base + '#/methods/rho'); await pg.waitForSelector('#rho-svg circle');
  await pg.$eval('#rho-k', (el) => { el.value = el.max; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await pg.waitForSelector('#rho-receipt dl', { timeout: 120000 });
  await contrastAt(pg, `${L} rho chapter (figure, table, chart, receipt)`);
  const bg = await pg.$eval('.rho-svg', (e) => getComputedStyle(e).backgroundColor.match(/\d+/g).slice(0, 3).map(Number));
  check(theme === 'light' ? bg.every((v) => v > 210) : bg.every((v) => v < 60), `${L}: the rho figure sits on a ${theme} plate (${bg})`);
  const dot = await pg.$eval('#rho-chart svg circle', (c) => getComputedStyle(c).fill);
  check(dot === await resolveVar(pg, '--trial') || dot === await resolveVar(pg, '--teal'), `${L}: chart marks use the theme's series colours (${dot})`);
  seen[theme].dot = dot;
  const term = await pg.$('#page .term');
  if (term) { await term.scrollIntoViewIfNeeded(); await term.hover(); await pg.waitForSelector('[data-tippy-root] .tip', { timeout: 5000 }); await pg.waitForTimeout(250); await contrastAt(pg, `${L} tooltip`);
    const tipBg = await pg.$eval('.tippy-box', (e) => getComputedStyle(e).backgroundColor.match(/\d+/g).slice(0, 3).map(Number));
    check(theme === 'light' ? tipBg.every((v) => v > 230) : tipBg.every((v) => v < 60), `${L}: tooltips are ${theme} (${tipBg})`); }
  await pg.goto(base + '#/methods/trial'); await pg.waitForSelector('#trial-grid .cand.hit');
  await contrastAt(pg, `${L} trial division (candidate grid)`);
  // keyboard ring in this theme
  await pg.goto(base); await pg.waitForSelector('#page .hero');
  await pg.keyboard.press('Tab'); await pg.keyboard.press('Tab');
  const ring = await pg.evaluate(() => { const cs = getComputedStyle(document.activeElement); return [cs.outlineStyle, cs.outlineColor, parseFloat(cs.outlineWidth)]; });
  check(ring[0] !== 'none' && ring[2] >= 2 && ring[1] === await resolveVar(pg, '--focus'), `${L}: keyboard focus ring is the 2px --focus colour (${ring.join(' ')})`);
  await pg.context().close();
  // the primes chapter and the phone drawer in this theme
  const pp = await themed(theme);
  await pp.goto(base + 'primes/?layout=ppr&rows=50&density=76'); await pp.waitForFunction(() => window.__ppr?.scene, null, { timeout: 60000 });
  await contrastAt(pp, `${L} /primes/ chapter`);
  await pp.context().close();
  const ph = await themed(theme, { width: 390, height: 844 }, { hasTouch: true, isMobile: true });
  await ph.goto(base + '#/methods/rho'); await ph.waitForSelector('#page h2');
  await ph.tap('#rail-toggle'); await ph.waitForTimeout(500);
  await contrastAt(ph, `${L} phone chapter drawer`);
  const small = await ph.$$eval('.topbar .btn, .topbar select, #rail-toggle, #btn-theme, #btn-type', (els) => els.filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()).filter((r) => r.height < 32 || r.width < 32).length);
  check(small === 0, `${L}: phone top bar targets (with the theme button) are at least 32px`);
  await ph.context().close();
}
check(seen.light.heroFig !== seen.dark.heroFig && seen.light.dot !== seen.dark.dot, 'themes: the hero figure and chart colours differ between light and dark');
{
  // one origin, one choice: the lab home and the primes chapter share it, live
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const a = await ctx.newPage(), b = await ctx.newPage();
  await a.goto(base); await a.waitForSelector('#page .hero');
  await b.goto(base + 'primes/?layout=ppr&rows=50&density=76'); await b.waitForFunction(() => window.__ppr?.scene, null, { timeout: 60000 });
  await b.click('#btn-theme'); await b.click('[data-theme-pref="dark"]');
  await a.waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, { timeout: 5000 });
  check(true, 'theme: choosing Dark in /primes/ updates the open lab home live (shared localStorage)');
  await a.reload(); await a.waitForSelector('#page .hero');
  check(await a.evaluate(() => document.documentElement.dataset.theme === 'dark' && getComputedStyle(document.body).backgroundColor === 'rgb(17, 15, 12)'), 'theme: the lab opens dark on the next visit');
  await a.click('#btn-theme'); await a.click('[data-theme-pref="light"]');
  await b.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, { timeout: 5000 });
  check(await b.evaluate(() => document.documentElement.dataset.theme === 'light' && document.documentElement.dataset.themePref === 'light'), 'theme: choosing Light in the lab updates the primes chapter live');
  await ctx.close();
}


// 6d. type preview: each pairing, both themes, AA contrast on the home and rho pages; the phone bar still fits
{
  for (const typ of ['fraunces', 'cormorant', 'source']) {
    for (const theme of ['light', 'dark']) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await ctx.addInitScript(({ typ, theme }) => { try { localStorage.setItem('fl-type', typ); localStorage.setItem('fl-theme', theme); } catch { /* */ } }, { typ, theme });
      const pg = await ctx.newPage();
      await pg.goto(base); await pg.waitForSelector('#page .hero');
      check(await pg.evaluate(({ typ, theme }) => document.documentElement.dataset.type === typ && document.documentElement.dataset.theme === theme, { typ, theme }), `type ${typ}/${theme}: opens with the stored pairing and theme`);
      const face = await pg.evaluate(() => getComputedStyle(document.querySelector('.hero h2')).fontFamily);
      const expectFace = typ === 'fraunces' ? 'Fraunces' : typ === 'cormorant' ? 'Cormorant' : 'Source Serif';
      check(face.includes(expectFace), `type ${typ}/${theme}: hero is in ${expectFace} (${face})`);
      await contrastAt(pg, `type ${typ}/${theme} lab home`);
      await pg.goto(base + '#/methods/rho'); await pg.waitForSelector('#rho-svg circle');
      await contrastAt(pg, `type ${typ}/${theme} rho`);
      await ctx.close();
    }
    const ph = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await ph.addInitScript((typ) => { try { localStorage.setItem('fl-type', typ); localStorage.setItem('fl-theme', 'light'); } catch { /* */ } }, typ);
    const pg = await ph.newPage();
    await pg.goto(base + '#/methods/rho'); await pg.waitForSelector('#page h2');
    const bar = await pg.$eval('.topbar', (e) => e.getBoundingClientRect().height);
    check(bar < 64, `type ${typ}: phone lab top bar is one row (${Math.round(bar)}px)`);
    await ph.close();
  }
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
