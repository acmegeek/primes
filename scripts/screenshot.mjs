/**
 * Headless smoke test + screenshots.
 *   pnpm build && pnpm preview   (in another terminal)  then  pnpm screenshot [baseUrl]
 * Uses an installed Chrome/Edge (set CHROME_PATH to override). Writes PNGs to screenshots-local/.
 */
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:5179/';
const candidates = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].filter(Boolean);
const executablePath = candidates.find((p) => existsSync(p));
if (!executablePath) throw new Error('No Chrome/Edge found; set CHROME_PATH');
mkdirSync('screenshots-local', { recursive: true });

const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text() + ' @ ' + JSON.stringify(m.location()) + ' on ' + page.url()); });
page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`); });

async function shot(name, query, after) {
  await page.goto(base + query);
  await page.waitForFunction(() => window.__ppr?.scene, null, { timeout: 60000 });
  await page.waitForTimeout(300);
  if (after) await after();
  await page.waitForTimeout(250);
  await page.screenshot({ path: `screenshots-local/${name}.png` });
  const status = await page.textContent('#status');
  console.log(`${name}: ${status}`);
}

await shot('01-classic-50x76', '?layout=ppr&rows=50&density=76&color=classic', async () => {
  const box = await page.locator('#stage-canvas').boundingBox();
  // hover near the centre-left of the triangle to populate the inspector
  await page.mouse.move(box.x + box.width * 0.47, box.y + box.height * 0.55);
});
await shot('02-explain-300x100-pinned', '?layout=ppr&rows=300&density=100&color=explain&axis=1', async () => {
  await page.evaluate(() => { const y = 120; window.__ppr.pin(y * (y - 1) / 2 + 37); });
});
await shot('03-rays-residue', '?layout=ppr-rays&rows=200&density=100&color=residue');
await shot('04-wrap-spf', '?layout=wrap&count=1440&modulus=30&color=spf');
await shot('05-ulam', '?layout=ulam&count=250000&modulus=6&color=density');
await shot('06-mirror-hex', '?layout=ppr-mirror&rows=80&density=76&color=classic&shape=hex&axis=1');
await shot('07-classic-at-1e12', '?layout=ppr&rows=50&density=76&start=1000000000000&color=classic', async () => {
  await page.evaluate(() => {
    const s = window.__ppr.scene; const y = 20, base = y * (y - 1) / 2;
    let x = 0; while (x < y && !(s.g[base + x] === 1 && s.primes[base + x] > 0)) x++;
    window.__ppr.pin(base + x);
  });
  await page.click('.num.p');
  await page.waitForSelector('#numcard .big', { timeout: 10000 });
});
await shot('08-big-1000x100', '?layout=ppr&rows=1000&density=100&color=density');

// interaction checks
await page.goto(base + '?layout=ppr&rows=50&density=76');
await page.waitForFunction(() => window.__ppr?.scene);
await page.click('#btn-explain');
await page.waitForTimeout(200);
await page.screenshot({ path: 'screenshots-local/09-explain-drawer.png' });
await page.click('[data-step=rays]');
await page.waitForFunction(() => window.__ppr.scene?.params.layout === 'ppr-rays');
console.log('explain step -> rays: ok');
await page.goto(base + 'legacy/index.html');
console.log('legacy title:', await page.title());

await browser.close();
if (errors.length) { console.error('Page errors:\n' + errors.join('\n')); process.exit(1); }
console.log('No page errors.');
