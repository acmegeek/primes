/** Screenshots of every designed surface (lab + primes app), for before/after design reviews.
 *  Serves dist-lab/ with `wrangler dev` (run `pnpm build:lab` first). Usage: node scripts/design-shots.mjs <outDir> [light|dark|both] (default both → <outDir>/light, <outDir>/dark).
 *  SHOT_DPR=2 for hi-DPI shots. */
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const outRoot = process.argv[2] ?? 'screenshots-local/design';
const which = process.argv[3] ?? 'both'; // light|dark|both|type-preview
const dpr = Number(process.env.SHOT_DPR ?? 1);
const executablePath = [process.env.CHROME_PATH, '/usr/bin/google-chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].filter(Boolean).find((p) => existsSync(p));
const port = 8890 + Math.floor(Math.random() * 90);
const child = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--port', String(port), '--ip', '127.0.0.1'], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
await new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('wrangler dev did not start')), 60000); const f = (b) => { if (String(b).includes('Ready on')) { clearTimeout(t); res(); } }; child.stdout.on('data', f); child.stderr.on('data', f); });
const base = `http://127.0.0.1:${port}/`;
const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function shoot(width, height, tag, theme, out) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr });
  await ctx.addInitScript((t) => { try { localStorage.setItem('fl-theme', t); } catch {} }, theme);
  const page = await ctx.newPage();
  const s = async (n) => { await page.waitForTimeout(550); await page.screenshot({ path: join(out, `${tag}-${n}.png`) }); };
  const go = async (url) => { await page.goto('about:blank'); await page.goto(url); };
  await go(base); await page.waitForSelector('#page h2, #page h1'); await page.waitForTimeout(300); await s('lab-home');
  await go(base + '#/methods/rho'); await page.waitForSelector('#rho-svg circle');
  await page.waitForSelector('#rho-receipt dl', { timeout: 120000 }); await page.waitForTimeout(200); await s('lab-rho');
  await page.$eval('#rho-chart', (e) => e.scrollIntoView({ block: 'start' })); await s('lab-rho-chart');
  await go(base + '#/methods/trial'); await page.waitForSelector('#trial-grid .cand.hit'); await page.waitForTimeout(200); await s('lab-trial');
  await go(base + '#/graveyard'); await page.waitForSelector('#page h2'); await s('lab-graveyard');
  await go(base + '#/methods/pm1'); await page.waitForSelector('#page h2'); await s('lab-planned');
  const term = await page.$('#page .term');
  await go(base + '#/methods/rho'); await page.waitForSelector('#page .term');
  const t2 = await page.$('#page .term'); if (t2) { await t2.scrollIntoViewIfNeeded(); await t2.hover(); await page.waitForTimeout(400); await s('lab-tooltip'); }
  void term;
  await page.goto(base + 'primes/?layout=ppr&rows=50&density=76'); await page.waitForFunction(() => window.__ppr?.scene, null, { timeout: 60000 }); await page.waitForTimeout(300); await s('primes-main');
  if (width >= 761) { await page.click('#btn-more'); await page.waitForTimeout(150); await s('primes-more'); await page.keyboard.press('Escape'); }
  await page.goto(base + 'primes/?layout=ppr&rows=50&density=76#story/3'); await page.waitForSelector('#story:not([hidden]) .chapter'); await page.waitForTimeout(400); await s('primes-story');
  const term3 = await page.$('#story .chapter .term'); if (term3) { await term3.hover(); await page.waitForTimeout(400); await s('primes-tooltip'); }
  await page.goto(base + 'primes/?layout=ppr&rows=50&density=76#lab'); await page.waitForSelector('#lab:not([hidden])'); await page.waitForTimeout(800); await s('primes-lab-cards');
  await ctx.close();
}
try {
  if (which === 'type-preview') {
    for (const typ of ['fraunces', 'cormorant', 'source']) {
      const out = join(outRoot, typ);
      mkdirSync(out, { recursive: true });
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: dpr });
      await ctx.addInitScript((t) => { try { localStorage.setItem('fl-theme', 'light'); localStorage.setItem('fl-type', t); } catch {} }, typ);
      const page = await ctx.newPage();
      const s = async (n) => { await page.waitForTimeout(550); await page.screenshot({ path: join(out, `${n}.png`) }); };
      await page.goto('about:blank'); await page.goto(base); await page.waitForSelector('#page h2, #page h1'); await page.waitForTimeout(400); await s('desk-lab-home');
      await page.goto('about:blank'); await page.goto(base + '#/methods/rho'); await page.waitForSelector('#rho-svg circle');
      await page.waitForSelector('#rho-receipt dl', { timeout: 120000 }); await page.waitForTimeout(300); await s('desk-lab-rho');
      await page.goto(base + 'primes/?layout=ppr&rows=50&density=76#story/3'); await page.waitForSelector('#story:not([hidden]) .chapter'); await page.waitForTimeout(500); await s('desk-primes-story');
      await ctx.close();
    }
  } else {
  for (const theme of which === 'both' ? ['light', 'dark'] : [which]) {
    const out = which === 'both' || process.argv[3] ? join(outRoot, theme) : outRoot;
    mkdirSync(out, { recursive: true });
    await shoot(1280, 800, 'desk', theme, out); await shoot(390, 844, 'phone', theme, out);
    // the 2018 colours on the theme's own chrome, and the theme menu
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: dpr });
    await ctx.addInitScript((t) => { try { localStorage.setItem('fl-theme', t); } catch {} }, theme);
    const page = await ctx.newPage();
    await page.goto(base + 'primes/?layout=ppr&rows=50&density=76&color=classic'); await page.waitForFunction(() => window.__ppr?.scene, null, { timeout: 60000 }); await page.waitForTimeout(600);
    await page.screenshot({ path: join(out, 'desk-primes-classic.png') });
    await page.click('#btn-theme'); await page.waitForTimeout(250); await page.screenshot({ path: join(out, 'desk-primes-theme-menu.png') });
    await page.keyboard.press('Escape');
    // the non-classic stains, at 1280 wide (the full three-column layout)
    for (const mode of ['density', 'explain', 'spf', 'residue']) {
      await page.goto(base + `primes/?layout=ppr&rows=60&density=76&color=${mode}`); await page.waitForFunction(() => window.__ppr?.scene, null, { timeout: 60000 }); await page.waitForTimeout(600);
      await page.screenshot({ path: join(out, `desk-primes-stain-${mode}.png`) });
    }
    await ctx.close();
  }
}
}
finally { await browser.close(); child.kill(); }
console.log('saved to', outRoot);
