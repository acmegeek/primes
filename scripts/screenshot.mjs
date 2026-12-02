/**
 * Headless smoke test + screenshots.
 *   pnpm build && pnpm preview   (in another terminal)  then  pnpm screenshot [baseUrl]
 * Uses an installed Chrome/Edge (set CHROME_PATH to override). Writes PNGs to screenshots-local/.
 */
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:5179/primes/';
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
await shot('06b-hex-pointy-50x76', '?layout=ppr&rows=50&density=76&color=classic&shape=hex');
await shot('06c-hex-flat-50x76', '?layout=ppr&rows=50&density=76&color=classic&shape=hex-flat');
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
// warm repeat: switch away and back with the preset chips
await page.click('button.chip:text-is("300 × 100")');
await page.waitForFunction(() => window.__ppr.scene?.params.rows === 300);
await page.click('button.chip:text-is("1000 × 100")');
await page.waitForFunction(() => window.__ppr.scene?.params.rows === 1000);
await page.waitForTimeout(300);
console.log('08b-big-1000x100 (warm):', await page.textContent('#status'));
const engineUsed = await page.evaluate(() => window.__ppr.scene.stats.engine);
console.log('engine:', engineUsed);
if (engineUsed !== 'wasm') errors.push('Rust/WASM engine did not load (engine = ' + engineUsed + ')');
await shot('10-cone-explain', '?layout=ppr-cone&rows=300&density=100&color=explain');
await shot('11-cone-rotated', '?layout=ppr-cone&rows=120&density=76&color=classic', async () => {
  const box = await page.locator('#stage-canvas').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 160, box.y + box.height / 2 + 90, { steps: 8 }); await page.mouse.up();
});
await shot('12-cylinder-30', '?layout=cylinder&count=1800&modulus=30&color=spf');
await shot('15-torus-30', '?layout=torus&count=9000&modulus=30&color=spf');
await shot('16-pyramid-seethrough', '?layout=pyramid&count=40000&modulus=30&color=density', async () => { await page.check('#see-through'); });
await shot('13-tetra', '?layout=tetra&count=60000&modulus=30&color=density');

// interaction checks
await page.goto(base + '?layout=ppr&rows=50&density=76');
await page.waitForFunction(() => window.__ppr?.scene);
await page.click('#btn-explain');
await page.waitForTimeout(200);
await page.screenshot({ path: 'screenshots-local/09-explain-drawer.png' });
await page.click('[data-step=rays]');
await page.waitForFunction(() => window.__ppr.scene?.params.layout === 'ppr-rays');
console.log('explain step -> rays: ok');
// Lab: run every card and check each produced a verdict
await page.goto(base + '?layout=ppr&rows=50&density=76#lab');
await page.waitForSelector('#lab:not([hidden]) .lab-card');
for (const id of ['predict', 'scan', 'spectrum', 'fractal', 'gaps', 'race', 'symmetry', 'ulam', 'budget', 'semiprimes', 'bench']) {
  await page.click(`#lab-${id} button[type=submit]`);
  await page.waitForFunction((id) => { const b = document.querySelector(`#lab-${id} button[type=submit]`); return b && !b.disabled; }, id, { timeout: 120000 });
  const verdict = await page.textContent(`#lab-${id} .out`);
  if (/error|Error/.test(await page.innerHTML(`#lab-${id} .out`)) && !(await page.$(`#lab-${id} .out table`))) errors.push(`lab ${id}: ${verdict}`);
  console.log(`lab ${id}:`, (await page.$eval(`#lab-${id} .out`, (e) => (e.querySelector('.verdict') ?? e).textContent)).replace(/\s+/g, ' ').slice(0, 260));
}
await page.setViewportSize({ width: 1600, height: 5200 });
await page.$eval('.lab-sheet', (e) => { e.style.maxHeight = 'none'; });
await page.waitForTimeout(200);
await page.screenshot({ path: 'screenshots-local/14-lab.png', fullPage: true });
await page.setViewportSize({ width: 1600, height: 1000 });
// touch pass: phone-sized viewport with touch input
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const m = await ctx.newPage();
  m.on('pageerror', (e) => errors.push('touch: ' + String(e)));
  await m.goto(base + '?layout=ppr&rows=50&density=76&color=explain');
  await m.waitForFunction(() => window.__ppr?.scene);
  const box = await m.locator('#stage-canvas').boundingBox();
  if (!box || box.width < 300 || box.height < 250) errors.push('touch: stage too small on a phone: ' + JSON.stringify(box));
  // tap the middle of the triangle and expect a pinned cell in the inspector
  const pt = await m.evaluate(() => { const s = window.__ppr.scene; const i = 12 * 11 / 2 + 5; return { i, x: s.px[i], y: s.py[i] }; });
  const t = await m.evaluate(() => window.__ppr.transform ?? null);
  const scr = await m.evaluate(({ x, y }) => { const tr = window.__ppr.screenOf(x, y); return tr; }, pt);
  await m.touchscreen.tap(box.x + scr[0], box.y + scr[1]);
  await m.waitForTimeout(400);
  const pinned = await m.evaluate(() => window.__ppr.pinned);
  console.log('touch tap pinned cell:', pinned, 'expected', pt.i, t ? '' : '');
  if (pinned !== pt.i) errors.push(`touch: tap pinned ${pinned}, expected ${pt.i}`);
  await m.screenshot({ path: 'screenshots-local/17-phone-tap.png', fullPage: true });
  // 3-D: one-finger drag orbits (CDP touch events)
  await m.goto(base + '?layout=ppr-cone&rows=120&density=76&color=explain');
  await m.waitForFunction(() => window.__ppr?.scene?.pz);
  const yaw0 = await m.evaluate(() => window.__ppr.yaw);
  const cdp = await ctx.newCDPSession(m);
  const b2 = await m.locator('#stage-canvas').boundingBox();
  const cx = b2.x + b2.width / 2, cy = b2.y + b2.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy }] });
  for (let k = 1; k <= 6; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx + k * 20, y: cy }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await m.waitForTimeout(300);
  const yaw1 = await m.evaluate(() => window.__ppr.yaw);
  console.log('touch orbit yaw change:', (yaw1 - yaw0).toFixed(3));
  if (!(yaw1 - yaw0 > 0.3)) errors.push('touch: one-finger drag did not orbit the 3-D view');
  await m.screenshot({ path: 'screenshots-local/18-phone-cone.png' });
  await ctx.close();
}
await page.goto(base + 'legacy/index.html');
console.log('legacy title:', await page.title());

await browser.close();
if (errors.length) { console.error('Page errors:\n' + errors.join('\n')); process.exit(1); }
console.log('No page errors.');
