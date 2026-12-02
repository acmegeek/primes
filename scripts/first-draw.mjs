/** Cold vs warm draw time of a view in fresh headless pages. Usage: node scripts/first-draw.mjs [baseUrl] [runs] */
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
const base = process.argv[2] ?? 'http://localhost:5179/primes/';
const runs = Number(process.argv[3] ?? 5);
const executablePath = [process.env.CHROME_PATH, '/usr/bin/google-chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].filter(Boolean).find((p) => existsSync(p));
const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const total = (s) => Number(/total (\d+) ms/.exec(s)?.[1]);
const sieve = (s) => Number(/sieve (\d+) ms/.exec(s)?.[1]);
const layout = (s) => Number(/layout (\d+) ms/.exec(s)?.[1]);
const cold = [], warm = [];
for (let i = 0; i < runs; i++) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.goto(base + '?layout=ppr&rows=1000&density=100&color=density');
  await page.waitForFunction(() => window.__ppr?.scene?.params.rows === 1000, null, { timeout: 60000 });
  const s1 = await page.textContent('#status');
  await page.click('button.chip:text-is("300 × 100")');
  await page.waitForFunction(() => window.__ppr.scene?.params.rows === 300);
  await page.click('button.chip:text-is("1000 × 100")');
  await page.waitForFunction(() => window.__ppr.scene?.params.rows === 1000);
  await page.waitForTimeout(200);
  const s2 = await page.textContent('#status');
  cold.push([total(s1), sieve(s1)]); warm.push([total(s2), sieve(s2)]);
  console.log(`run ${i + 1}: first ${total(s1)} ms (sieve ${sieve(s1)}, layout ${layout(s1)}) · repeat ${total(s2)} ms (sieve ${sieve(s2)}, layout ${layout(s2)})`);
  await page.close();
}
const med = (a) => a.map((x) => x[0]).sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log(`median 1000×100: first ${med(cold)} ms · repeat ${med(warm)} ms`);
await browser.close();
