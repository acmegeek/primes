/** Headless checks for the explainer (docs/08): story, levels, tooltips, glossary, level-aware Lab verdicts.
 *  Usage: node scripts/explainer.mjs [baseUrl]. Writes PNGs to screenshots-local/ (20–28). */
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:5179/primes/';
const executablePath = [process.env.CHROME_PATH, '/usr/bin/google-chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].filter(Boolean).find((p) => existsSync(p));
const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
mkdirSync('screenshots-local', { recursive: true });
const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); else console.log('ok:', msg); };
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const shot = (name, opts = {}) => page.screenshot({ path: `screenshots-local/${name}.png`, ...opts });
const ready = () => page.waitForFunction(() => window.__ppr?.scene, null, { timeout: 60000 });

await page.goto(base + '?layout=ppr&rows=50&density=76');
await ready();
check(await page.$eval('#level', (s) => s.value) === 'teen', 'default level is High school');

// story chapter 1, show me
await page.click('#btn-story');
await page.waitForSelector('#story:not([hidden]) .chapter');
check((await page.$$('#story .story-dots .dot')).length === 9, '9 chapter dots (Origins + 8)');
await page.click('#story [data-show]');
await page.waitForFunction(() => window.__ppr.scene?.params.rows === 300 && !document.querySelector('#progress:not([hidden])'), null, { timeout: 60000 });
await page.waitForTimeout(300);
await shot('20-story-ch1-teen');

// chapter 3: mirror, tooltip
await page.click('#story .dot[data-ch="3"]');
const teen3 = await page.textContent('#story .story-body');
await page.click('#story [data-show]');
await page.waitForFunction(() => window.__ppr.params.axis === true);
await page.waitForTimeout(400);
await shot('21-story-ch3-mirror');
const term = await page.$('#story .chapter .term');
check(!!term, 'chapter 3 has glossary terms');
await term.focus();
await page.waitForSelector('[data-tippy-root] .tip', { timeout: 5000 });
const tip = await page.$eval('[data-tippy-root] .tip', (e) => ({ text: e.textContent, links: [...e.querySelectorAll('a.external')].map((a) => [a.href, a.rel, a.target]) }));
check(tip.links.length > 0 && tip.links.every(([h, rel, t]) => h.startsWith('https://') && rel.includes('noopener') && t === '_blank'), `tooltip has external source links (${tip.links.map((l) => l[0]).join(', ')})`);
check(await term.getAttribute('aria-describedby') !== null, 'term is aria-describedby its tooltip');
await shot('22-tooltip');
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
check(!(await page.$('[data-tippy-root]')) && await page.isVisible('#story'), 'Esc closes the tooltip first, story stays open');

// level switch
await page.selectOption('#level', 'kid');
const kid3 = await page.textContent('#story .story-body');
check(kid3 !== teen3 && kid3.length > 50, 'story text changes with the level');
await term.evaluate(() => 0);
const t2 = await page.$('#story .chapter .term');
await t2.focus();
await page.waitForSelector('[data-tippy-root] .tip');
const kidTip = await page.textContent('[data-tippy-root] .tip-def');
await page.keyboard.press('Escape');
await shot('23-story-ch3-kid');
await page.reload(); await ready();
check(await page.$eval('#level', (s) => s.value) === 'kid', 'level persists across reloads');

// every chapter at every level renders with terms
for (const lv of ['kid', 'teen', 'uni', 'pro']) {
  await page.selectOption('#level', lv);
  if (await page.isHidden('#story')) await page.click('#btn-story');
  for (let k = 0; k < 9; k++) {
    await page.click(`#story .dot[data-ch="${k}"]`);
    const id = await page.$eval('#story .chapter h3', (e) => e.textContent);
    const n = await page.$$eval('#story .chapter .term', (e) => e.length);
    if (!id) errors.push(`chapter ${k} at ${lv}: missing title`);
    if (k > 0 && !(n > 0)) errors.push(`chapter ${k} (${id}) at ${lv}: ${n} terms`);
    if (k === 0) {
      const html = await page.innerHTML('#story .origins-quote');
      if (!html.includes('gibney.de/parallax_primes') || !html.includes('I was inspired to use circles vs squares')) errors.push(`Origins missing 2018 text at ${lv}`);
    }
  }
}
console.log('ok: all chapters render at all 4 levels; Origins quotes the 2018 header');

// chapter 7 at researcher level via deep link, run the leak test live
await page.goto(base + '?layout=ppr&rows=50&density=76&level=pro#story/7');
await ready();
check(await page.isVisible('#story') && (await page.textContent('#story .chapter h3')).includes('RSA'), 'deep link #story/7 opens chapter 7');
await shot('24-story-ch7-pro');
await page.click('#story [data-lab]');
await page.waitForSelector('#lab:not([hidden])');
await page.waitForSelector('#lab-semiprimes .out .plain', { timeout: 120000 });
check(await page.$eval('#lab-semiprimes details.numbers', (d) => d.open), 'researcher: the numbers are open');
const proPlain = await page.textContent('#lab-semiprimes .plain');
await page.$eval('#lab-semiprimes', (e) => e.scrollIntoView());
await page.screenshot({ path: 'screenshots-local/25-lab-leak-pro.png' });
await page.selectOption('#level', 'kid').catch(async () => { await page.keyboard.press('Escape'); await page.selectOption('#level', 'kid'); });
const kidPlain = await page.textContent('#lab-semiprimes .plain');
check(kidPlain !== proPlain && !(await page.$eval('#lab-semiprimes details.numbers', (d) => d.open)), 'middle school: plain verdict reworded, numbers folded');
check((await page.$$('#lab-semiprimes .out .term')).length > 0, 'verdict text has glossary terms');
await page.screenshot({ path: 'screenshots-local/26-lab-leak-kid.png' });
await page.keyboard.press('Escape');

// glossary via a tooltip's "Full entry"
await page.goto(base + '?layout=ppr&rows=50&density=76&level=teen#story/5');
await ready();
const ct = await page.$('#story .chapter .term[data-term="chebyshev"]') ?? await page.$('#story .chapter .term');
await ct.focus();
await page.waitForSelector('[data-tippy-root] a[data-glossary]');
await page.click('[data-tippy-root] a[data-glossary]');
await page.waitForSelector('#glossary:not([hidden])');
const n = await page.$$eval('#glossary .glossary-entry', (e) => e.length);
check(n >= 25, `glossary lists ${n} terms`);
await page.waitForTimeout(300);
await shot('27-glossary');
await page.keyboard.press('Escape');

// explainer steps are level-aware and linked
await page.click('#btn-explain');
check((await page.$$('#explain-steps li')).length === 5 && (await page.$$('#explain-steps .term')).length > 0, 'explainer: 5 steps with linked terms');
await page.keyboard.press('Escape');

// phone: story as a bottom sheet, tap a term
const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const m = await phone.newPage();
m.on('pageerror', (e) => errors.push('phone: ' + String(e)));
await m.goto(base + '?layout=ppr&rows=50&density=76&level=kid#story/2');
await m.waitForFunction(() => window.__ppr?.scene, null, { timeout: 60000 });
const pt = await m.$('#story .chapter .term');
await pt.tap();
await m.waitForSelector('[data-tippy-root] .tip', { timeout: 5000 }).catch(() => errors.push('phone: tap did not open a tooltip'));
await m.waitForTimeout(400);
await m.screenshot({ path: 'screenshots-local/28-phone-story-kid.png' });
await phone.close();

await browser.close();
if (errors.length) { console.error('Problems:\n' + errors.join('\n')); process.exit(1); }
console.log('Explainer checks passed, no page errors. Kid tooltip sample:', kidTip.slice(0, 120));
