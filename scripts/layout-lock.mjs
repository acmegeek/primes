/** The app must stay a fixed full-viewport layout: the document never scrolls.
 *  Lab / Glossary / Explain headers stay on screen after the body is scrolled to the bottom.
 *  Runs once per theme (light, dark); also covers the theme switch itself, contrast of what is on screen,
 *  and hi-DPI canvases. Usage: node scripts/layout-lock.mjs [baseUrl] */
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';
import { scanContrast } from './lib/contrast-scan.mjs';
import { checkChapterAside } from './lib/chapter-aside.mjs';
import { spawn, spawnSync } from 'node:child_process';

const base = process.argv[2] ?? 'http://localhost:5179/primes/';
const executablePath = [process.env.CHROME_PATH, '/usr/bin/google-chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].filter(Boolean).find((p) => existsSync(p));
const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
mkdirSync('screenshots-local', { recursive: true });
const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); else console.log('ok:', msg); };

const layouts = ['ppr', 'ppr-inverted', 'ppr-mirror', 'ppr-rays', 'ppr-cone', 'wrap', 'ulam', 'cylinder', 'tetra', 'pyramid', 'torus'];

function metrics() {
  const se = document.scrollingElement;
  return {
    scrollY, scrollX,
    scrollH: se.scrollHeight,
    innerH: innerHeight,
    innerW: innerWidth,
    topbarTop: document.querySelector('.topbar')?.getBoundingClientRect().top ?? -1,
  };
}

async function assertNoPageScroll(page, label) {
  const m = await page.evaluate(metrics);
  const ok = m.scrollY === 0 && m.scrollX === 0 && m.scrollH <= m.innerH + 1 && m.topbarTop === 0;
  check(ok, `${label}: scrollY=${m.scrollY} scrollH=${m.scrollH} inner=${m.innerH} topbarTop=${m.topbarTop}`);
  return m;
}

async function headerPinned(page, closeSel, titleSel, bodySel, label) {
  const close = page.locator(closeSel);
  const title = page.locator(titleSel);
  const before = await Promise.all([close.boundingBox(), title.boundingBox()]);
  await page.locator(bodySel).evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await page.waitForTimeout(150);
  const after = await Promise.all([close.boundingBox(), title.boundingBox()]);
  const visible = (b) => b && b.y >= 0 && b.y + b.height <= (b.y < 4000 ? 4000 : 0) && b.height > 8;
  // stay in the viewport and not jumped away with the body
  const inView = (b, vh) => b && b.y >= 0 && b.y + Math.min(b.height, 20) <= vh;
  const vh = (await page.viewportSize()).height;
  const stayed = after[0] && before[0] && Math.abs(after[0].y - before[0].y) < 2 && inView(after[0], vh) && inView(after[1], vh);
  check(!!stayed, `${label} header stays put after scrolling the body (close y ${before[0]?.y?.toFixed(1)} → ${after[0]?.y?.toFixed(1)})`);
  // clickable: the close button is the topmost element at its center
  const hit = await close.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!top && (top === el || el.contains(top) || top.closest?.('button') === el);
  });
  check(hit, `${label} close button is clickable at the bottom of the scroll`);
  await close.click();
  await page.waitForTimeout(100);
  const hidden = await page.evaluate((sel) => document.querySelector(sel.split(' ')[0].replace('-close','')) ? document.querySelector(sel.startsWith('#lab') ? '#lab' : sel.startsWith('#glossary') ? '#glossary' : '#explain')?.hidden : true, closeSel);
  // simpler: just check the panel is hidden after click
}

async function newPage(size, theme, extra = {}) {
  const ctx = await browser.newContext({ viewport: size, isMobile: size.width < 500, hasTouch: size.width < 500, deviceScaleFactor: size.width < 500 ? 2 : 1, ...extra });
  if (theme) await ctx.addInitScript((t) => { try { localStorage.setItem('fl-theme', t); } catch { /* */ } }, theme);
  return ctx.newPage();
}
const contrast = async (page, label) => {
  const r = await scanContrast(page);
  check(r.checked > 5 && r.bad.length === 0, `${label}: AA contrast on ${r.checked} text items${r.bad.length ? '\n    ' + r.bad.slice(0, 8).join('\n    ') : ''}`);
};

async function run(size, base0, theme) {
  const name = `${base0}/${theme}`, shots = theme === 'light' ? base0 : '';
  const page = await newPage(size, theme);
  page.on('pageerror', (e) => errors.push(`${name}: ${e}`));
  const ready = () => page.waitForFunction(() => window.__ppr?.scene, null, { timeout: 60000 });
  await page.goto(base + '?layout=pyramid&count=40000&level=teen', { waitUntil: 'domcontentloaded' });
  check((await page.evaluate(() => document.documentElement.dataset.theme)) === theme, `${name}: page opens in the ${theme} theme`);
  await ready();
  await page.waitForTimeout(250);
  await assertNoPageScroll(page, `${name} pyramid`);
  await contrast(page, `${name} main view`);
  if (size.width >= 761) { await page.click('#btn-more'); await contrast(page, `${name} More menu`); await page.keyboard.press('Escape'); }
  await page.click('#btn-theme'); await contrast(page, `${name} theme menu`); await page.keyboard.press('Escape');
  if (shots === 'desktop') {
    await page.screenshot({ path: 'screenshots-local/29-no-page-scroll-pyramid.png' });
  }

  for (const layout of layouts) {
    await page.selectOption('#layout', layout);
    await page.waitForFunction((l) => window.__ppr?.scene?.params.layout === l, layout, { timeout: 60000 });
    await page.waitForTimeout(80);
    await assertNoPageScroll(page, `${name} layout=${layout}`);
  }

  // Story
  await page.click('#btn-story');
  await page.waitForSelector('#story:not([hidden]) .chapter');
  await assertNoPageScroll(page, `${name} story open`);
  if (shots === 'desktop') await page.screenshot({ path: 'screenshots-local/30-no-page-scroll-story.png' });
  await contrast(page, `${name} story`);
  // change level while story is open
  await page.selectOption('#level', 'kid');
  await page.waitForTimeout(150);
  await assertNoPageScroll(page, `${name} after level=kid`);
  await page.selectOption('#level', 'teen');
  // hover / focus a tooltip
  const term = page.locator('#story .chapter .term').first();
  if (await term.count()) {
    await term.focus();
    await page.waitForSelector('[data-tippy-root] .tip', { timeout: 5000 });
    await assertNoPageScroll(page, `${name} tooltip open`);
    await contrast(page, `${name} story with a tooltip`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
  }
  await page.click('#story-close');
  await page.waitForTimeout(100);

  // Lab: sticky header
  await page.click('#btn-lab');
  await page.waitForSelector('#lab:not([hidden]) .lab-card');
  await assertNoPageScroll(page, `${name} lab open`);
  await contrast(page, `${name} lab cards`);
  await headerPinned(page, '#lab-close', '#lab-title', '#lab .drawer-body', `${name} Lab`);
  const labHidden = await page.$eval('#lab', (e) => e.hidden);
  check(labHidden, `${name} Lab closed from the pinned close button`);
  if (shots === 'desktop') {
    // reopen and shoot the scrolled-to-bottom state with header visible
    await page.click('#btn-lab');
    await page.waitForSelector('#lab:not([hidden]) .lab-card');
    await page.locator('#lab .drawer-body').evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'screenshots-local/31-lab-header-pinned.png' });
    await page.click('#lab-close');
  }

  // Glossary
  await page.click('#btn-glossary');
  await page.waitForSelector('#glossary:not([hidden]) .glossary-entry');
  await assertNoPageScroll(page, `${name} glossary open`);
  await contrast(page, `${name} glossary`);
  await headerPinned(page, '#glossary-close', '#glossary-title', '#glossary .drawer-body', `${name} Glossary`);
  check(await page.$eval('#glossary', (e) => e.hidden), `${name} Glossary closed from the pinned close button`);

  // Explain (Why this shape?)
  await page.click('#btn-explain');
  await page.waitForSelector('#explain:not([hidden])');
  await assertNoPageScroll(page, `${name} explain open`);
  await contrast(page, `${name} explain`);
  await headerPinned(page, '#explain-close', '#explain-title', '#explain .drawer-body', `${name} Explain`);
  check(await page.$eval('#explain', (e) => e.hidden), `${name} Explain closed from the pinned close button`);

  if (shots === 'phone') await page.screenshot({ path: 'screenshots-local/32-no-page-scroll-phone.png' });
  await page.context().close();
}

// ---------------------------------------------------------------- the theme switch itself
const stageCorner = (page) => page.evaluate(() => {
  const c = document.getElementById('stage-canvas'), t = document.createElement('canvas');
  t.width = t.height = 1;
  const g = t.getContext('2d'); g.drawImage(c, 2, 2, 1, 1, 0, 0, 1, 1);
  return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3);
});
const themeOf = (page) => page.evaluate(() => [document.documentElement.dataset.theme, document.documentElement.dataset.themePref, localStorage.getItem('fl-theme')]);
async function themeChecks() {
  const size = { width: 1280, height: 800 };
  // 1. a first visit, with a dark OS, is still light (Light is the default, not System)
  const first = await newPage(size, null, { colorScheme: 'dark', deviceScaleFactor: 2 });
  first.on('pageerror', (e) => errors.push(`theme: ${e}`));
  await first.goto(base + '?layout=ppr&rows=50&density=76&color=density');
  await first.waitForFunction(() => window.__ppr?.scene, null, { timeout: 60000 });
  await first.waitForTimeout(300);
  check((await themeOf(first))[0] === 'light' && (await themeOf(first))[1] === 'light', 'theme: a first visit is light, even on a dark OS');
  const lightPx = await stageCorner(first);
  check(lightPx.every((v) => v > 225), `theme: light stage background is pale (${lightPx})`);
  // hi-DPI: the drawing buffers are devicePixelRatio times the CSS size, so marks and text are not upscaled
  const dpr = await first.evaluate(() => ({ r: devicePixelRatio, ...Object.fromEntries(['stage-canvas', 'overlay-canvas'].map((id) => { const c = document.getElementById(id); return [id, [c.width, c.clientWidth, c.height, c.clientHeight]]; })) }));
  check(dpr.r === 2 && [dpr['stage-canvas'], dpr['overlay-canvas']].every(([w, cw, h, ch]) => Math.abs(w - cw * 2) <= 1 && Math.abs(h - ch * 2) <= 1), `theme: canvases render at devicePixelRatio 2 (${JSON.stringify(dpr['stage-canvas'])})`);
  // 2. the menu: keyboard first
  await first.focus('#btn-theme');
  await first.keyboard.press('Enter');
  check(await first.$eval('#btn-theme', (b) => b.getAttribute('aria-expanded') === 'true') && await first.evaluate(() => document.activeElement?.dataset.themePref === 'light'), 'theme: Enter opens the menu with the current choice focused');
  await first.keyboard.press('ArrowDown');
  check(await first.evaluate(() => document.activeElement?.dataset.themePref === 'dark'), 'theme: ArrowDown moves to Dark');
  await first.keyboard.press('Escape');
  check(await first.evaluate(() => document.activeElement?.id === 'btn-theme' && document.getElementById('theme-items').hidden), 'theme: Escape closes the menu and returns focus to the button');
  await first.click('#btn-theme'); await first.click('[data-theme-pref="dark"]');
  await first.waitForTimeout(200);
  const [t1, p1, ls1] = await themeOf(first);
  check(t1 === 'dark' && p1 === 'dark' && ls1 === 'dark', `theme: choosing Dark applies at once and is stored (${t1}/${p1}/${ls1})`);
  const darkPx = await stageCorner(first);
  check(darkPx.every((v) => v < 40), `theme: the WebGL background followed the theme (${darkPx})`);
  const label = await first.$eval('#btn-theme', (b) => b.getAttribute('aria-label'));
  check(/Dark/.test(label), `theme: the button says what is selected (“${label}”)`);
  // classic 2018 colors: white paper in either theme
  await first.locator('#colors label:has(input[value="classic"])').click();
  await first.waitForTimeout(300);
  const classicPx = await stageCorner(first);
  check(classicPx.every((v) => v > 250), `theme: classic 2018 colors stay on white in the dark theme (${classicPx})`);
  await first.evaluate(() => localStorage.setItem('fl-theme', 'light')); // leave nothing behind
  await first.context().close();

  // 3. no flash: with the app's JavaScript blocked, the stored theme is already painted
  for (const stored of ['dark', 'light']) {
    const ctx = await browser.newContext({ viewport: size });
    await ctx.addInitScript((t) => localStorage.setItem('fl-theme', t), stored);
    await ctx.route(/\.js(\?.*)?$/, (r) => r.abort());
    const p = await ctx.newPage();
    await p.goto(base + '?layout=ppr', { waitUntil: 'domcontentloaded' });
    const got = await p.evaluate(() => ({ t: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor, scheme: getComputedStyle(document.documentElement).colorScheme }));
    const dark = got.bg.match(/\d+/g).slice(0, 3).every((v) => +v < 40);
    check(got.t === stored && dark === (stored === 'dark') && got.scheme === stored, `theme: first paint is ${stored} before any script runs (${got.bg})`);
    await ctx.close();
  }

  // 4. System follows the OS live
  const sys = await newPage(size, 'system', { colorScheme: 'light' });
  await sys.goto(base + '?layout=ppr&rows=50&density=76&color=density');
  await sys.waitForFunction(() => window.__ppr?.scene, null, { timeout: 60000 });
  check((await themeOf(sys))[0] === 'light' && (await themeOf(sys))[1] === 'system', 'theme: System + light OS → light');
  await sys.emulateMedia({ colorScheme: 'dark' });
  await sys.waitForTimeout(400);
  check((await themeOf(sys))[0] === 'dark', 'theme: System follows the OS to dark without a reload');
  check((await stageCorner(sys)).every((v) => v < 40), 'theme: … and the picture follows');
  await sys.emulateMedia({ colorScheme: 'light' });
  await sys.waitForTimeout(400);
  check((await themeOf(sys))[0] === 'light', 'theme: … and back to light');
  await sys.context().close();

  // 5. touch: the button and its items are comfortable targets on a phone
  const ph = await newPage({ width: 390, height: 844 }, 'light');
  await ph.goto(base + '?layout=ppr&rows=50&density=76');
  await ph.waitForFunction(() => window.__ppr?.scene, null, { timeout: 60000 });
  const bb = await ph.$eval('#btn-theme', (b) => { const r = b.getBoundingClientRect(); return [r.width, r.height]; });
  check(bb[0] >= 32 && bb[1] >= 32, `theme: phone button is ${bb.map(Math.round).join('×')} px`);
  await ph.tap('#btn-theme');
  const items = await ph.$$eval('#theme-items .menu-item', (els) => els.map((e) => e.getBoundingClientRect().height));
  check(items.length === 3 && items.every((h) => h >= 32), `theme: phone menu items are ≥ 32px tall (${items.map(Math.round)})`);
  await ph.tap('[data-theme-pref="dark"]');
  await ph.waitForTimeout(200);
  check((await themeOf(ph))[0] === 'dark', 'theme: tapping Dark works on a phone');
  await ph.context().close();
}

for (const theme of ['light', 'dark']) {
  await run({ width: 1280, height: 800 }, 'desktop', theme);
  await run({ width: 390, height: 844 }, 'phone', theme);
}
await themeChecks();

// Chapter side notes (Factoring Lab): Watch it follows the idea; no floated hole.
if (existsSync('dist-lab/index.html')) {
  const port = 8790 + Math.floor(Math.random() * 100);
  const child = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--port', String(port), '--ip', '127.0.0.1'], { stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
  const stop = () => { try { if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F']); else if (child.pid) process.kill(-child.pid, 'SIGTERM'); } catch { /* already gone */ } };
  process.on('exit', stop);
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('wrangler dev did not start for chapter aside checks')), 60000);
    const onData = (b) => { if (String(b).includes('Ready on')) { clearTimeout(t); resolve(); } };
    child.stdout.on('data', onData); child.stderr.on('data', onData);
    child.on('exit', (c) => reject(new Error('wrangler dev exited ' + c)));
  });
  const lab = `http://127.0.0.1:${port}/`;
  const asidePage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await asidePage.addInitScript(() => { try { localStorage.setItem('fl-theme', 'light'); } catch { /* */ } });
  for (const hash of ['#/methods/rho', '#/methods/qs']) {
    await checkChapterAside(asidePage, lab, 1024, check, hash, 690);
    await checkChapterAside(asidePage, lab, 1280, check, hash, 900);
    await checkChapterAside(asidePage, lab, 1440, check, hash, 900);
    await checkChapterAside(asidePage, lab, 1920, check, hash, 900);
  }
  await asidePage.close();
  stop();
} else {
  console.log('skip: chapter aside layout (no dist-lab/; run pnpm build:lab)');
}

await browser.close();
if (errors.length) { console.error('Problems:\n' + errors.join('\n')); process.exit(1); }
console.log('Layout lock checks passed.');
