/** The primes app's top bar stays on ONE row at every desktop width (761px and up), the Factoring Lab link is
 *  never covered (even with the Story sheet open), and the More menu works.
 *  Usage: node scripts/check-topbar.mjs [baseUrl] [shotDir] */
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const base = process.argv[2] ?? 'http://localhost:5179/primes/';
const shotDir = process.argv[3];
if (shotDir) mkdirSync(shotDir, { recursive: true });
const executablePath = [process.env.CHROME_PATH, '/usr/bin/google-chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].filter(Boolean).find((p) => existsSync(p));
const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); else console.log('ok:', msg); };

for (const width of [761, 800, 900, 1000, 1100, 1101, 1180, 1239, 1240, 1280, 1366, 1440, 1920]) {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  await page.goto(base + '?layout=ppr&rows=50&density=76', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#btn-story');
  for (const story of [false, true]) {
    if (story) { await page.click('#btn-story'); await page.waitForSelector('#story:not([hidden])'); }
    const m = await page.evaluate(() => {
      const bar = document.querySelector('.topbar').getBoundingClientRect();
      const link = document.getElementById('lab-link');
      const r = link.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const kids = [...document.querySelectorAll('.top-actions > *')].filter((e) => getComputedStyle(e).display !== 'none' && e.offsetParent).map((e) => e.getBoundingClientRect());
      return { barH: bar.height, linkVisible: r.width > 0 && r.right <= innerWidth && r.bottom <= bar.bottom + 1, covered: top !== link && !link.contains(top),
        rows: Math.max(...kids.map((k) => k.top + k.height / 2)) - Math.min(...kids.map((k) => k.top + k.height / 2)) < 8 ? 1 : 2, scroll: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight + 1 };
    });
    const tag = `${width}px${story ? ' + Story open' : ''}`;
    check(m.rows === 1 && m.barH < 70, `${tag}: one row (bar ${Math.round(m.barH)}px tall)`);
    check(m.linkVisible && !m.covered, `${tag}: Factoring Lab link visible and not covered`);
    check(!m.scroll, `${tag}: the page does not scroll`);
    if (story) await page.click('#story-close');
  }
  // More menu
  await page.click('#btn-more');
  check(await page.isVisible('#btn-about') && await page.isVisible('#btn-png') && await page.isVisible('#btn-link'), `${width}px: More menu lists Copy link, Save PNG, About`);
  const onScreen = await page.$eval('#more-items', (e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; });
  check(onScreen, `${width}px: More menu fits on screen`);
  if (shotDir && [761, 1180, 1280].includes(width)) await page.screenshot({ path: join(shotDir, `topbar-${width}-more.png`) });
  await page.keyboard.press('Escape');
  check(await page.isHidden('#more-items'), `${width}px: Escape closes the menu`);
  await page.close();
}
// the Type preview button is 34px more in the bar; Cormorant headings are the tallest
for (const typ of ['cormorant', 'source']) {
  for (const width of [761, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 800 } });
    await ctx.addInitScript((t) => { try { localStorage.setItem('fl-type', t); } catch {} }, typ);
    const page = await ctx.newPage();
    await page.goto(base + '?layout=ppr&rows=50&density=76', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#btn-story');
    const m = await page.evaluate(() => {
      const bar = document.querySelector('.topbar').getBoundingClientRect();
      const kids = [...document.querySelectorAll('.top-actions > *')].filter((e) => getComputedStyle(e).display !== 'none' && e.offsetParent).map((e) => e.getBoundingClientRect());
      return { barH: bar.height, rows: Math.max(...kids.map((k) => k.top + k.height / 2)) - Math.min(...kids.map((k) => k.top + k.height / 2)) < 8 ? 1 : 2, type: !!document.getElementById('btn-type') };
    });
    check(m.type && m.rows === 1 && m.barH < 70, `type ${typ} @ ${width}px: one row (bar ${Math.round(m.barH)}px)`);
    await ctx.close();
  }
}
await browser.close();
if (errors.length) { console.error('\nFAILED:\n - ' + errors.join('\n - ')); process.exit(1); }
console.log('\nTop bar checks passed.');
