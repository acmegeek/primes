/** The app must stay a fixed full-viewport layout: the document never scrolls.
 *  Lab / Glossary / Explain headers stay on screen after the body is scrolled to the bottom.
 *  Usage: node scripts/layout-lock.mjs [baseUrl] */
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';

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
  // clickable: the close button is the topmost element at its centre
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

async function run(size, name) {
  const page = await browser.newPage({ viewport: size, isMobile: size.width < 500, hasTouch: size.width < 500, deviceScaleFactor: size.width < 500 ? 2 : 1 });
  page.on('pageerror', (e) => errors.push(`${name}: ${e}`));
  const ready = () => page.waitForFunction(() => window.__ppr?.scene, null, { timeout: 60000 });

  await page.goto(base + '?layout=pyramid&count=40000&level=teen', { waitUntil: 'domcontentloaded' });
  await ready();
  await page.waitForTimeout(250);
  await assertNoPageScroll(page, `${name} pyramid`);
  if (name === 'desktop') {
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
  if (name === 'desktop') await page.screenshot({ path: 'screenshots-local/30-no-page-scroll-story.png' });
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
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
  }
  await page.click('#story-close');
  await page.waitForTimeout(100);

  // Lab: sticky header
  await page.click('#btn-lab');
  await page.waitForSelector('#lab:not([hidden]) .lab-card');
  await assertNoPageScroll(page, `${name} lab open`);
  await headerPinned(page, '#lab-close', '#lab-title', '#lab .drawer-body', `${name} Lab`);
  const labHidden = await page.$eval('#lab', (e) => e.hidden);
  check(labHidden, `${name} Lab closed from the pinned close button`);
  if (name === 'desktop') {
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
  await headerPinned(page, '#glossary-close', '#glossary-title', '#glossary .drawer-body', `${name} Glossary`);
  check(await page.$eval('#glossary', (e) => e.hidden), `${name} Glossary closed from the pinned close button`);

  // Explain (Why this shape?)
  await page.click('#btn-explain');
  await page.waitForSelector('#explain:not([hidden])');
  await assertNoPageScroll(page, `${name} explain open`);
  await headerPinned(page, '#explain-close', '#explain-title', '#explain .drawer-body', `${name} Explain`);
  check(await page.$eval('#explain', (e) => e.hidden), `${name} Explain closed from the pinned close button`);

  if (name === 'phone') await page.screenshot({ path: 'screenshots-local/32-no-page-scroll-phone.png' });
  await page.close();
}

await run({ width: 1280, height: 800 }, 'desktop');
await run({ width: 390, height: 844 }, 'phone');
await browser.close();
if (errors.length) { console.error('Problems:\n' + errors.join('\n')); process.exit(1); }
console.log('Layout lock checks passed.');
