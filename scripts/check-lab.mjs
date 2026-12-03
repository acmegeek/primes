/** Headless check of the Factoring Lab build (dist-lab/) served by `wrangler dev`, as Cloudflare will.
 *  Starts `wrangler dev` itself unless a base URL is given. No Cloudflare login is needed.
 *  Usage: pnpm build:lab && node scripts/check-lab.mjs [baseUrl] [shotDir] */
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { scanContrast } from './lib/contrast-scan.mjs';
import { checkChapterAside } from './lib/chapter-aside.mjs';
import { P } from './lib/paths.mjs';

const executablePath = [process.env.CHROME_PATH, '/usr/bin/google-chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].filter(Boolean).find((p) => existsSync(p));
let base = process.argv[2];
const shotDir = process.argv[3];
if (shotDir) mkdirSync(shotDir, { recursive: true });
if (!existsSync('dist-lab/index.html')) { console.error('Run `pnpm build:lab` first.'); process.exit(1); }

{
  const spell = spawnSync(process.execPath, ['scripts/check-us-spelling.mjs'], { encoding: 'utf8' });
  process.stdout.write(spell.stdout || '');
  if (spell.status) { process.stderr.write(spell.stderr || ''); process.exit(spell.status || 1); }
}


let child = null;
if (!base) {
  const port = 8790 + Math.floor(Math.random() * 100);
  // run wrangler's JS entry with node: works the same on Windows, macOS and Linux (no .CMD shim, no shell)
  child = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--port', String(port), '--ip', '127.0.0.1'], { stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
  // stop wrangler (and the workerd it starts) however this script ends: success, failed check, or a thrown step
  const stop = () => { if (!child || child.exitCode !== null) return; try { if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F']); else process.kill(-child.pid, 'SIGTERM'); } catch { /* already gone */ } };
  process.on('exit', stop);
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { stop(); process.exit(130); });
  process.on('uncaughtException', (e) => { console.error(e); stop(); process.exit(1); });
  process.on('unhandledRejection', (e) => { console.error(e); stop(); process.exit(1); });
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
// chapters with a live demo beyond B1/B2 (each gets contrast checks in both themes and a receipt check below)
const LIVE_ROUTES = ['#/graveyard/digits', '#/graveyard/ml', '#/graveyard/sqrt', '#/graveyard/gaps', '#/methods/pm1', '#/methods/pp1', '#/methods/cfrac', '#/methods/shor', '#/graveyard/quantum', '#/graveyard/neural', '#/graveyard/benford', '#/graveyard/twins', '#/graveyard/magic', '#/methods/qs', '#/methods/ecm', '#/methods/scaling', '#/weak-keys/batch-gcd', '#/weak-keys/close', '#/weak-keys/smooth-pm1', '#/weak-keys/wiener', '#/weak-keys/broadcast', '#/methods/smooth', '#/weak-keys/coppersmith', '#/weak-keys/roca', '#/methods/nfs'];
const check = (ok, msg) => { if (!ok) errors.push(msg); else console.log('ok:', msg); };


// 1. headers, straight from the server
for (const [path, isolated] of [['', true], ['graveyard/primes/', true], ['chapters/primes/', true], ['primes/', true], ['weak-keys/smooth/', true], ['primes/legacy/', false]]) {
  const r = await fetch(base + path);
  check(r.status === 200, `GET /${path} is 200`);
  const coep = r.headers.get('cross-origin-embedder-policy');
  const coop = r.headers.get('cross-origin-opener-policy');
  check(isolated ? coep === 'require-corp' && coop === 'same-origin' : !coep && !coop, `/${path} ${isolated ? 'sends' : 'omits'} COOP/COEP`);
}
check((await fetch(base + 'no/such/page')).status === 404, 'unknown path is a 404 (404-page handling)');
// moved addresses: a redirect page (the new page's HTML + an immediate redirect) that keeps ?query and #hash
for (const [from, to] of [['primes/', '/graveyard/primes/'], ['chapters/primes/', '/graveyard/primes/'], ['weak-keys/smooth/', '/methods/smooth/']]) {
  const html = await (await fetch(base + from)).text();
  check(html.includes(`location.replace(${JSON.stringify(to)} + location.search + location.hash)`) && html.includes(`http-equiv="refresh" content="0; url=${to}"`) && html.includes(`<link rel="canonical" href="https://factoringlab.dev${to}">`), `/${from} is a redirect page to ${to} that keeps ?query and #hash, with the new canonical`);
}
{
  const hsts = ((await fetch(base)).headers.get('strict-transport-security') || '').trim();
  check(/^max-age=31536000$/.test(hsts), `HSTS is max-age=31536000 without preload or includeSubDomains (${hsts || 'missing'})`);
}
const pngSize = (buf) => buf[0] === 0x89 && buf[1] === 0x50 ? { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) } : null;
const checkSocial = async (path, { url, image, ogTitle }) => {
  const html = await (await fetch(base + path)).text();
  const label = path || 'home';
  check(html.includes(`<link rel="canonical" href="${url}">`), `/${label} has canonical ${url}`);
  check(html.includes(`property="og:url" content="${url}"`), `/${label} og:url is ${url}`);
  check(html.includes(`property="og:image" content="${image}"`) && html.includes('og:image:width" content="1200"') && html.includes('og:image:height" content="630"'), `/${label} has a 1200×630 og:image`);
  check(html.includes(`property="og:title" content="${ogTitle}"`) && html.includes('name="twitter:card" content="summary_large_image"'), `/${label} has og:title and a large Twitter card`);
  check(/rel="icon"[^>]+favicon\.ico/.test(html) && /rel="icon"[^>]+favicon\.svg/.test(html) && html.includes('apple-touch-icon'), `/${label} links favicon.ico, favicon.svg and apple-touch-icon`);
};
await checkSocial('', { url: 'https://factoringlab.dev/', image: 'https://factoringlab.dev/og.png', ogTitle: 'Factoring Lab' });
await checkSocial('graveyard/primes/', { url: 'https://factoringlab.dev/graveyard/primes/', image: 'https://factoringlab.dev/og-primes.png', ogTitle: 'Prime spirals and “new patterns”' });
await checkSocial('primes/', { url: 'https://factoringlab.dev/graveyard/primes/', image: 'https://factoringlab.dev/og-primes.png', ogTitle: 'Prime spirals and “new patterns”' });
for (const [asset, typ] of [['og.png', 'image/png'], ['og-primes.png', 'image/png'], ['favicon.ico', 'image/'], ['favicon.svg', 'image/svg+xml'], ['apple-touch-icon.png', 'image/png']]) {
  const r = await fetch(base + asset);
  const ct = (r.headers.get('content-type') || '').toLowerCase();
  check(r.status === 200 && ct.includes(typ.endsWith('/') ? typ.slice(0, -1) : typ), `GET /${asset} is 200 ${typ} (got ${r.status} ${ct || 'no type'})`);
}
{
  const buf = Buffer.from(await (await fetch(base + 'og.png')).arrayBuffer());
  const s = pngSize(buf);
  check(!!s && s.w === 1200 && s.h === 630, `og.png is a 1200×630 PNG (${s ? `${s.w}×${s.h}` : 'not a PNG'})`);
  const buf2 = Buffer.from(await (await fetch(base + 'og-primes.png')).arrayBuffer());
  const s2 = pngSize(buf2);
  check(!!s2 && s2.w === 1200 && s2.h === 630, `og-primes.png is a 1200×630 PNG (${s2 ? `${s2.w}×${s2.h}` : 'not a PNG'})`);
}

// 1b. every route is a real, prerendered page: what a crawler, a link preview or a reader without JavaScript gets
const ORIGIN = 'https://factoringlab.dev';
const sitemapXml = await (await fetch(base + 'sitemap.xml')).text();
const sitemapUrls = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const ROUTE_PATHS = sitemapUrls.map((u) => u.replace(ORIGIN, '')); // '/', '/graveyard/', '/methods/rho/', …
check(sitemapUrls.length >= 21 && new Set(sitemapUrls).size === sitemapUrls.length && sitemapUrls.every((u) => u.startsWith(`${ORIGIN}/`) && u.endsWith('/')), `sitemap.xml lists ${sitemapUrls.length} unique https://factoringlab.dev/ routes, each with a trailing slash`);
for (const must of ['/', '/graveyard/', '/methods/', '/weak-keys/', '/glossary/', '/about/', '/graveyard/primes/', '/methods/smooth/', '/graveyard/digits/', '/methods/rho/', '/methods/qs/', '/weak-keys/batch-gcd/'])
  if (!ROUTE_PATHS.includes(must)) check(false, `sitemap.xml lists ${must}`);
check(!['/chapters/primes/', '/primes/', '/weak-keys/smooth/'].some((m) => ROUTE_PATHS.includes(m)), 'sitemap.xml lists the new addresses only, not the redirect pages');
{
  const robots = await (await fetch(base + 'robots.txt')).text();
  check(/^User-agent: \*\s*$/m.test(robots) && /^Allow: \/\s*$/m.test(robots) && !/^Disallow: \/\S*/m.test(robots) && robots.includes(`Sitemap: ${ORIGIN}/sitemap.xml`), 'robots.txt allows all and points to the sitemap');
}
const titles = new Map();
const textOf = (html) => html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ');
const routeHtml = {};
for (const path of ROUTE_PATHS) {
  const r = await fetch(base + path.slice(1));
  const html = routeHtml[path] = await r.text();
  const title = (/<title>([^<]*)<\/title>/.exec(html) || [])[1] || '';
  const desc = (/<meta name="description" content="([^"]*)"/.exec(html) || [])[1] || '';
  const url = ORIGIN + path;
  const page = /<div id="page"[^>]*>([\s\S]*?)<\/div>\s*<section id="glossary-page"/.exec(html)?.[1] || '';
  const body = path === '/glossary/' ? (/id="lab-glossary-body">([\s\S]*?)<\/div>\s*<\/section>/.exec(html)?.[1] || '') : page;
  const coep = r.headers.get('cross-origin-embedder-policy'), coop = r.headers.get('cross-origin-opener-policy');
  const ok = r.status === 200 && title && !titles.has(title) && desc.length > 40
    && html.includes(`<link rel="canonical" href="${url}">`) && html.includes(`property="og:url" content="${url}"`) && html.includes('name="twitter:card"')
    && /property="og:image" content="https:\/\/factoringlab\.dev\/og(-primes)?\.png"/.test(html)
    && html.includes('application/ld+json') && textOf(body).length > (path === '/glossary/' ? 3000 : 350)
    && coep === 'require-corp' && coop === 'same-origin';
  titles.set(title, path);
  check(ok, `GET ${path} (no JavaScript): 200, own title, description, canonical, og:url, JSON-LD, ${textOf(body).length} chars of article, COOP/COEP${ok ? '' : ` [status ${r.status}, title “${title}”]`}`);
}
check(/<h2 id="half-A">The graveyard/.test(routeHtml['/graveyard/']) && /\bdigit/i.test(textOf(routeHtml['/graveyard/'])), '/graveyard/ HTML holds the graveyard article (heading and chapter cards)');
check(/Pollard/.test(textOf(routeHtml['/methods/rho/'])) && /birthday paradox/.test(textOf(routeHtml['/methods/rho/'])) && /Further reading/.test(routeHtml['/methods/rho/']) && /<ol[^>]*>\s*(<li|<\/ol)/.test(routeHtml['/methods/rho/']) , '/methods/rho/ HTML holds the full chapter: prose, references');
check((routeHtml['/glossary/'].match(/<dt/g) || []).length >= 40 && /id="glossary-page" class="lab-page"(?! hidden)/.test(routeHtml['/glossary/']) && !/id="glossary-page"[^>]* hidden/.test(routeHtml['/glossary/']), '/glossary/ HTML holds every glossary entry and shows the glossary page');
check(/<link rel="canonical" href="https:\/\/factoringlab\.dev\/graveyard\/primes\/">/.test(routeHtml['/graveyard/primes/']) && /og-primes\.png/.test(routeHtml['/graveyard/primes/']) && /Further reading/.test(routeHtml['/graveyard/primes/']), '/graveyard/primes/ HTML is the A1 summary with its own card (og-primes.png)');
// the no-slash twin redirects to the slash (one canonical form)
for (const path of ['graveyard', 'methods/rho', 'graveyard/primes', 'methods/smooth']) {
  const r = await fetch(base + path, { redirect: 'manual' });
  const loc = r.headers.get('location') || '';
  check([301, 307, 308].includes(r.status) && new URL(loc, base).pathname === `/${path}/`, `/${path} redirects to /${path}/ (${r.status} ${loc})`);
}
{
  const r = await fetch(base + 'graveyard/index.html', { redirect: 'manual' });
  check(r.status === 200 || [301, 307, 308].includes(r.status), `/graveyard/index.html resolves (${r.status})`);
}
for (const path of ['graveyard/nope/', 'methods/rho/extra/', 'glossary/gcd/', 'nope']) {
  const r = await fetch(base + path);
  const html = await r.text();
  check(r.status === 404 && /Not found/.test(textOf(html)) && /name="robots" content="noindex"/.test(html) && !/rel="canonical"/.test(html), `/${path} is a real 404 with the Not found page, noindex, no canonical`);
}
{
  // every internal link in every prerendered page lands on a real page or file
  const hrefs = new Set();
  for (const html of Object.values(routeHtml)) for (const m of html.matchAll(/<a [^>]*href="(\/[^"/][^"]*|\/)"/g)) hrefs.add(m[1].replace(/[#?].*$/, '') || '/');
  const bad = [];
  for (const h of hrefs) { const r = await fetch(base + h.slice(1)); if (r.status !== 200) bad.push(`${h} (${r.status})`); }
  check(bad.length === 0 && hrefs.size > 15, `all ${hrefs.size} internal links in the prerendered pages resolve${bad.length ? ': ' + bad.join(', ') : ''}`);
}

const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`${page.url()}: ${m.text()}`); });
page.on('pageerror', (e) => consoleErrors.push(`${page.url()}: ${e.message}`));
// Privacy: the lab's own code stays on-origin. Allowed off-site: the archived 2018 page's CDN jQuery,
// and Cloudflare Web Analytics (host-injected: static.cloudflareinsights.com / cloudflareinsights.com).
const offsite = [];
const allowedOffsite = (u, from) =>
  (u.hostname === 'code.jquery.com' && /\/primes\/legacy\//.test(from))
  || u.hostname === 'static.cloudflareinsights.com'
  || u.hostname === 'cloudflareinsights.com'
  || u.hostname.endsWith('.cloudflareinsights.com');
page.on('request', (req) => { const u = new URL(req.url()); if (!/^https?:$/.test(u.protocol) || u.host === new URL(base).host) return; let from = ''; try { from = req.frame()?.url() ?? ''; } catch { /* worker */ } if (!allowedOffsite(u, from)) offsite.push(req.url()); });
const shot = async (name) => { if (shotDir) await page.screenshot({ path: join(shotDir, `${name}.png`) }); };
const noPageScroll = async (what) => check(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), `${what}: the page itself does not scroll`);

// 1c. no JavaScript at all: the article, the rail and the links are all there; a hash link from the old site maps to the real path
{
  const nojs = await browser.newContext({ javaScriptEnabled: false });
  const np = await nojs.newPage();
  await np.goto(base + 'graveyard/digits/');
  check((await np.title()).startsWith('The digits idea') || /digit/i.test(await np.title()), `JavaScript off: /graveyard/digits/ title is “${await np.title()}”`);
  check(await np.isVisible('#page h2') && (await np.textContent('#page')).length > 1500 && await np.isVisible('#rail a[data-route="/methods/rho"]'), 'JavaScript off: the article and the rail are visible');
  await np.click('#rail a[data-route="/methods/rho"]');
  check(new URL(np.url()).pathname === '/methods/rho/' && /Pollard/.test(await np.textContent('#page')), 'JavaScript off: a rail link is a real link to the next page');
  await np.goto(base + 'glossary/');
  check(await np.isVisible('#glossary-page dt'), 'JavaScript off: /glossary/ lists the terms');
  await nojs.close();
}
for (const [from, to] of [['#/methods/rho', '/methods/rho/'], ['#/graveyard', '/graveyard/'], ['#/', '/'], ['#/weak-keys/batch-gcd', '/weak-keys/batch-gcd/'], ['#/about', '/about/']]) {
  await page.goto(base + from);
  await page.waitForFunction((p) => location.pathname === p && !location.hash, to, { timeout: 15000 }).then(() => check(true, `old link /${from} lands on ${to}`), () => check(false, `old link /${from} lands on ${to} (at ${page.url()})`));
}
{
  await page.goto(base + '#/glossary/gcd');
  await page.waitForFunction(() => location.pathname === '/glossary/' && location.hash === '#gcd', null, { timeout: 15000 }).then(() => check(true, 'old link /#/glossary/gcd lands on /glossary/#gcd'), () => check(false, `old link /#/glossary/gcd (at ${page.url()})`));
}
// in-app navigation uses the History API: same document, real URL, back button, "On this page" and rail state follow
{
  await page.goto(base + 'graveyard/');
  await page.waitForSelector('#page h2');
  await page.evaluate(() => { window.__sameDoc = 1; });
  await page.click('#rail a[data-route="/methods/rho"]');
  await page.waitForSelector('#rho-svg circle');
  check(await page.evaluate(() => window.__sameDoc === 1 && location.pathname === '/methods/rho/' && location.hash === ''), 'clicking a rail link is a client-side navigation to the real path (no reload, no hash)');
  check(await page.$eval('#rail a[data-route="/methods/rho"]', (a) => a.classList.contains('on') && a.getAttribute('aria-current') === 'page'), 'the rail marks the open chapter');
  await page.goBack();
  await page.waitForFunction(() => location.pathname === '/graveyard/' && /graveyard/i.test(document.querySelector('#page h2')?.textContent || ''), null, { timeout: 15000 }).then(() => check(true, 'Back returns to /graveyard/ (popstate)'), () => check(false, `Back returns to /graveyard/ (at ${page.url()})`));
  check(await page.evaluate(() => window.__sameDoc === 1), 'Back stays in the same document');
  await page.click('#section-links a[data-nav="methods"]');
  await page.waitForFunction(() => location.pathname === '/methods/', null, { timeout: 15000 }).then(() => check(true, 'a top-bar link navigates to /methods/'), () => check(false, 'a top-bar link navigates to /methods/'));
  // a link that opens in a new tab or with a modifier key is left to the browser
  check(await page.$eval('#rail a[data-route="/methods/rho"]', (a) => a.getAttribute('href') === '/methods/rho/'), 'rail links are real hrefs (open in a new tab, copy link, crawlers)');
}

// the rail's order and codes (computed from array order, so inserting a chapter renumbers the rest)
{
  await page.goto(base + 'methods/');
  await page.waitForSelector('#rail a[data-route]');
  const rail = await page.$$eval('#rail a[data-route]', (as) => as.map((a) => [a.dataset.route, a.querySelector('.code')?.textContent.trim()]));
  const sec = (pre) => rail.filter(([r]) => r.startsWith(pre)).map(([r, c]) => `${c}:${r.split('/').pop()}`).join(' ');
  check(sec('/methods/') === 'B1:trial B2:rho B3:smooth B4:pm1 B5:pp1 B6:cfrac B7:qs B8:ecm B9:nfs B10:shor B11:scaling', `the Methods rail reads ${sec('/methods/')}`);
  check(sec('/weak-keys/') === 'C1:batch-gcd C2:close C3:smooth-pm1 C4:wiener C5:broadcast C6:coppersmith C7:roca', `the Weak keys rail reads ${sec('/weak-keys/')}`);
  check(rail.every(([r]) => r !== '/chapters/primes' && r !== '/weak-keys/smooth'), 'the rail has no entry for the moved addresses');
}

// B2 labels its 1024-bit row as an extrapolation and the number agrees with the measured constant
{
  await page.goto(base + 'methods/rho/');
  await page.waitForSelector('#rho-svg circle');
  await page.waitForSelector('.receipt dl', { timeout: 120000 });
  const r = await page.$$eval('.receipt dl > div', (ds) => ds.map((d) => [d.querySelector('dt').textContent.trim(), d.querySelector('dd').textContent.trim()]));
  const row = r.find(([k]) => /^Extrapolated, not measured: 1024-bit p/.test(k));
  const c = Number((row?.[0].match(/([\d.]+)·√p/) ?? [])[1]);
  const e = Number((row?.[1].match(/10\^(\d+)/) ?? [])[1]);
  check(!!row && e === Math.round(Math.log10(c) + 512 * Math.log10(2)), `B2 1024-bit row is labeled “Extrapolated, not measured” and equals c·√p with c = ${c} (10^${e})`);
  check(!!(await page.$('#rho-extrapolation')) || /extrapolat/i.test(await page.textContent('#page')), 'B2 explains how far the extrapolation reaches');
}

// A3: one selector for p mod 3, 5, 7; the chart and facts follow it, with the right chance level
{
  await page.goto(base + 'graveyard/ml/');
  await page.waitForSelector('.receipt dl', { timeout: 180000 });
  check((await page.$$eval('#ml-mod option', (o) => o.map((x) => x.value).join())) === '3,5,7', 'A3 offers p mod 3, 5 and 7');
  check(/3, 5 (and|or) 7/.test(await page.textContent('#page')), 'A3 subtitle and results cover mod 3, 5 and 7');
  await page.selectOption('#ml-mod', '7');
  await page.waitForFunction(() => /16\.7|1\/6/.test(document.querySelector('#page').textContent), null, { timeout: 60000 });
  check(true, 'choosing p mod 7 shows the chance level 1/6 (16.7%)');
}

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
  await page.goto(base + P(hash));
  await page.waitForSelector('#page h2');
  check((await page.textContent('#page')).toLowerCase().includes(text), `${hash} renders`);
}
await page.goto(base + P('#/'));
await page.waitForSelector('a[data-route]');
{
  const routes = await page.$$eval('a[data-route]', (as) => [...new Set(as.map((a) => a.getAttribute('data-route')))].filter((r) => /^\/(graveyard|methods|weak-keys)\//.test(r)));
  const placeholders = [];
  for (const r of routes) { await page.goto(base + P('#' + r)); await page.waitForSelector('#page h2'); if (/planned|coming soon/i.test(await page.textContent('#page')) && !(await page.$('#page .receipt, #page svg'))) placeholders.push(r); }
  check(routes.length >= 13 && placeholders.length === 0, `no placeholder chapters remain (${routes.length} chapter routes${placeholders.length ? '; placeholders: ' + placeholders.join(', ') : ''})`);
}

// 4. Pollard's rho
await page.goto(base + P('#/methods/rho'));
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
await page.goto(base + P('#/methods/trial'));
await page.waitForSelector('#trial-grid .cand.hit');
await page.waitForSelector('#trial-receipt dl', { timeout: 120000 });
const trialSlope = await page.$eval('#trial-receipt dd', (e) => Number.parseFloat(e.textContent));
check(trialSlope > 0.85 && trialSlope < 1.15, `trial: measured slope ${trialSlope} ≈ 1`);
await shot('04-trial');
await page.$eval('#trial-chart', (e) => e.scrollIntoView({ block: 'start' }));
await shot('05-trial-chart');

// 6. glossary + about
await page.goto(base + P('#/glossary'));
await page.waitForSelector('#glossary-page:not([hidden]) dt');
check(await page.isVisible('#glossary-page') && await page.isHidden('#page'), 'glossary page shows');
check(!!(await page.$('#glossary-pollard-rho')), 'glossary has the new Pollard rho entry');
await page.goto(base + P('#/about'));
check(/Gibney/.test(await page.textContent('#page')), 'about credits the 2018 original');

// 6b. phone: one-row top bar, the rail is a drawer behind "Chapters" (keyboard: Escape closes, focus returns)
{
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await phone.goto(base + P('#/methods/rho'));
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
    await pg.goto(base + P(hash)); await pg.waitForSelector(sel); await pg.waitForTimeout(80);
    await contrastAt(pg, `${L} ${what}`);
  }
  await pg.goto(base + P('#/methods/rho')); await pg.waitForSelector('#rho-svg circle');
  await pg.$eval('#rho-k', (el) => { el.value = el.max; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await pg.waitForSelector('#rho-receipt dl', { timeout: 120000 });
  await contrastAt(pg, `${L} rho chapter (figure, table, chart, receipt)`);
  const bg = await pg.$eval('.rho-svg', (e) => getComputedStyle(e).backgroundColor.match(/\d+/g).slice(0, 3).map(Number));
  check(theme === 'light' ? bg.every((v) => v > 210) : bg.every((v) => v < 60), `${L}: the rho figure sits on a ${theme} plate (${bg})`);
  const dot = await pg.$eval('#rho-chart svg circle', (c) => getComputedStyle(c).fill);
  check(dot === await resolveVar(pg, '--trial') || dot === await resolveVar(pg, '--teal'), `${L}: chart marks use the theme's series colors (${dot})`);
  seen[theme].dot = dot;
  const term = await pg.$('#page .term');
  if (term) { await term.scrollIntoViewIfNeeded(); await term.hover(); await pg.waitForSelector('[data-tippy-root] .tip', { timeout: 5000 }); await pg.waitForTimeout(250); await contrastAt(pg, `${L} tooltip`);
    const tipBg = await pg.$eval('.tippy-box', (e) => getComputedStyle(e).backgroundColor.match(/\d+/g).slice(0, 3).map(Number));
    check(theme === 'light' ? tipBg.every((v) => v > 230) : tipBg.every((v) => v < 60), `${L}: tooltips are ${theme} (${tipBg})`); }
  await pg.goto(base + P('#/methods/trial')); await pg.waitForSelector('#trial-grid .cand.hit');
  await contrastAt(pg, `${L} trial division (candidate grid)`);
  for (const hash of LIVE_ROUTES) { await pg.goto(base + P(hash)); await pg.waitForSelector('.receipt dl', { timeout: 180000 }); await pg.waitForTimeout(80); await contrastAt(pg, `${L} ${hash}`); }
  // keyboard ring in this theme
  await pg.goto(base); await pg.waitForSelector('#page .hero');
  await pg.keyboard.press('Tab'); await pg.keyboard.press('Tab');
  const ring = await pg.evaluate(() => { const cs = getComputedStyle(document.activeElement); return [cs.outlineStyle, cs.outlineColor, parseFloat(cs.outlineWidth)]; });
  check(ring[0] !== 'none' && ring[2] >= 2 && ring[1] === await resolveVar(pg, '--focus'), `${L}: keyboard focus ring is the 2px --focus color (${ring.join(' ')})`);
  await pg.context().close();
  // the primes chapter and the phone drawer in this theme
  const pp = await themed(theme);
  await pp.goto(base + 'graveyard/primes/?layout=ppr&rows=50&density=76'); await pp.waitForFunction(() => window.__ppr?.scene, null, { timeout: 60000 });
  await contrastAt(pp, `${L} primes chapter (shell + explainer)`);
  await pp.click('#btn-more'); await pp.click('#btn-glossary'); await pp.waitForSelector('#glossary:not([hidden]) dt'); await contrastAt(pp, `${L} primes chapter glossary drawer`); await pp.keyboard.press('Escape');
  await pp.click('#rail-expand'); await pp.waitForTimeout(450); await contrastAt(pp, `${L} primes chapter with the rail shown`); await pp.keyboard.press('Escape');
  await pp.context().close();
  const ph = await themed(theme, { width: 390, height: 844 }, { hasTouch: true, isMobile: true });
  await ph.goto(base + P('#/methods/rho')); await ph.waitForSelector('#page h2');
  await ph.tap('#rail-toggle'); await ph.waitForTimeout(500);
  await contrastAt(ph, `${L} phone chapter drawer`);
  const small = await ph.$$eval('.topbar .btn, .topbar select, #rail-toggle, #btn-theme', (els) => els.filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()).filter((r) => r.height < 32 || r.width < 32).length);
  check(small === 0, `${L}: phone top bar targets (with the theme button) are at least 32px`);
  await ph.context().close();
}
check(seen.light.heroFig !== seen.dark.heroFig && seen.light.dot !== seen.dark.dot, 'themes: the hero figure and chart colors differ between light and dark');
{
  // one origin, one choice: the lab home and the primes chapter share it, live
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const a = await ctx.newPage(), b = await ctx.newPage();
  await a.goto(base); await a.waitForSelector('#page .hero');
  await b.goto(base + 'graveyard/primes/?layout=ppr&rows=50&density=76'); await b.waitForFunction(() => window.__ppr?.scene, null, { timeout: 60000 });
  await b.click('#btn-theme'); await b.click('[data-theme-pref="dark"]');
  await a.waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, { timeout: 5000 });
  check(true, 'theme: choosing Dark in the primes chapter updates the open lab home live (shared localStorage)');
  await a.reload(); await a.waitForSelector('#page .hero');
  check(await a.evaluate(() => document.documentElement.dataset.theme === 'dark' && getComputedStyle(document.body).backgroundColor === 'rgb(17, 15, 12)'), 'theme: the lab opens dark on the next visit');
  await a.click('#btn-theme'); await a.click('[data-theme-pref="light"]');
  await b.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, { timeout: 5000 });
  check(await b.evaluate(() => document.documentElement.dataset.theme === 'light' && document.documentElement.dataset.themePref === 'light'), 'theme: choosing Light in the lab updates the primes chapter live');
  await ctx.close();
}


// 7. chapter A1: the primes explainer mounted inside the lab (shell kept, its controls in the top bar)
const PRIMES = 'graveyard/primes/?layout=ppr&rows=50&density=76';
const sceneReady = (pg, layout) => pg.waitForFunction((l) => window.__ppr?.scene && (!l || window.__ppr.scene.params.layout === l) && !document.querySelector('#progress:not([hidden])'), layout, { timeout: 90000 });
await page.goto(base + 'primes/?layout=ppr&rows=50&density=76#story/3');
await page.waitForURL(/\/graveyard\/primes\/\?layout=ppr&rows=50&density=76#story\/3$/, { timeout: 15000 });
check(true, '/primes/?…#story/3 redirects to /graveyard/primes/?…#story/3');
await page.waitForSelector('#story:not([hidden]) .chapter h3', { timeout: 60000 });
check(await page.$eval('#story .dot[data-ch="3"]', (d) => d.getAttribute('aria-current') === 'step' || d.classList.contains('on')), 'deep link #story/3 opens Story at chapter 3 inside the lab');
await page.goto(base + 'primes/old/path?rows=50');
await page.waitForURL(/\/graveyard\/primes\/\?rows=50/, { timeout: 15000 }).then(() => check(true, 'an old /primes/… address that hits the 404 page lands on the chapter'), () => check(false, 'an old /primes/… address lands on the chapter'));
await page.goto(base + 'chapters/primes/?layout=ppr&rows=50&density=76#story/3');
await page.waitForURL(/\/graveyard\/primes\/\?layout=ppr&rows=50&density=76#story\/3$/, { timeout: 15000 }).then(() => check(true, '/chapters/primes/?…#story/3 redirects to /graveyard/primes/?…#story/3 (shared state kept)'), () => check(false, `/chapters/primes/ redirect (at ${page.url()})`));
await page.goto(base + 'weak-keys/smooth/?x=1#frag');
await page.waitForURL(/\/methods\/smooth\/\?x=1#frag$/, { timeout: 15000 }).then(() => check(true, '/weak-keys/smooth/ redirects to /methods/smooth/ (query and hash kept)'), () => check(false, `/weak-keys/smooth/ redirect (at ${page.url()})`));
await page.goto(base + '#/weak-keys/smooth');
await page.waitForURL(/\/methods\/smooth\/$/, { timeout: 15000 }).then(() => check(true, 'old #/weak-keys/smooth link lands on /methods/smooth/'), () => check(false, `old #/weak-keys/smooth link (at ${page.url()})`));
await page.goto(base + '#/chapters/primes');
await page.waitForURL(/\/graveyard\/primes\/$/, { timeout: 15000 }).then(() => check(true, 'old #/chapters/primes link lands on /graveyard/primes/'), () => check(false, `old #/chapters/primes link (at ${page.url()})`));
await page.goto(base + PRIMES);
await sceneReady(page);
check(await page.evaluate(() => crossOriginIsolated), 'primes chapter is crossOriginIsolated and runs (WASM + workers)');
check(await page.isVisible('.lab-rail') && await page.evaluate(() => document.body.classList.contains('rail-compact')), 'primes chapter keeps the lab rail, collapsed to a strip of codes');
const railW = await page.$eval('.lab-rail', (e) => e.getBoundingClientRect().width);
check(railW <= 60, `rail strip is ${Math.round(railW)}px wide`);
check(await page.$eval('#rail a[data-route="/graveyard/primes"]', (a) => a.classList.contains('on') && a.getAttribute('aria-current') === 'page'), 'rail marks A1 as the current chapter');
check(await page.$eval('#rail a[data-route="/methods/rho"] .label', (e) => e.textContent.includes('rho')), 'chapter names stay in the rail for screen readers');
for (const id of ['btn-story', 'btn-explain', 'btn-lab', 'btn-more', 'btn-theme', 'level'])
  check(await page.isVisible('#' + id), `A1 shows #${id}`);
check(await page.evaluate(() => ['btn-story', 'btn-explain', 'btn-lab', 'btn-more'].every((id) => document.getElementById(id).closest('#chapter-bar') && !document.getElementById(id).closest('.topbar'))), 'A1’s own tools (Story, Why this shape?, Lab, More) live in the chapter bar, not the top bar');
check(await page.$$eval('.topbar #section-links a[data-nav]', (a) => a.map((x) => x.textContent.trim()).join()) === 'Graveyard,Methods,Weak keys,Glossary' && await page.isVisible('#about-link'), 'the top bar on A1 is the same as everywhere: Graveyard, Methods, Weak keys, Glossary, level, theme, About');
check(await page.$eval('#chapter-bar .credits-bar', (e) => /Marek Gibney/.test(e.textContent)) && !(await page.$('#primes-root > .credits-bar')), 'the credits sit in the chapter bar (attribution kept)');
check(!(await page.isVisible('#btn-glossary')), 'the chapter glossary is inside More, not a second Glossary button');
{
  await page.click('#btn-more');
  const box = await page.evaluate(() => { const m = document.getElementById('more-items').getBoundingClientRect(), r = document.getElementById('lab-main').getBoundingClientRect(); return { top: m.top, bottom: m.bottom, left: m.left, right: m.right, mainTop: r.top, mainBottom: r.bottom, mainLeft: r.left, mainRight: r.right, shown: !document.getElementById('more-items').hidden }; });
  check(box.shown && box.top >= box.mainTop && box.bottom <= box.mainBottom && box.left >= box.mainLeft && box.right <= box.mainRight + 1, 'the More menu opens inside the chapter area, not clipped');
  const hit = await page.evaluate(() => { const b = document.getElementById('btn-glossary').getBoundingClientRect(); const e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!e?.closest('#more-items'); });
  check(await page.isVisible('#btn-glossary') && hit, 'More lists “Terms in this chapter” and nothing covers it');
  await page.keyboard.press('Escape');
}
check(!(await page.$('#lab-link')) && (await page.$$('#level')).length === 1 && (await page.$$('#btn-theme')).length === 1, 'one level select, one theme button, no “← Factoring Lab” link');
const barH = await page.$eval('.topbar', (e) => e.getBoundingClientRect().height);
check(barH < 64, `primes chapter top bar is one row at 1280 (${Math.round(barH)}px)`);
await noPageScroll('primes chapter');
check(await page.$eval('#lab-main', (m) => m.scrollHeight <= m.clientHeight + 1), 'primes chapter fills the chapter area without scrolling it');
const stage = await page.$eval('.stage', (e) => { const r = e.getBoundingClientRect(); return r.width * r.height; }).catch(() => 0);
check(stage > 500 * 500, `the picture gets the room (${Math.round(Math.sqrt(stage))}px²)`);
await shot('06-primes-chapter');
// » shows the full rail over the chapter; Escape closes it and returns focus
await page.click('#rail-expand'); await page.waitForTimeout(450);
check(await page.isVisible('#rail a[data-route="/methods/rho"] .label') && await page.$eval('.lab-rail', (e) => e.getBoundingClientRect().width) > 200, '» shows the chapter names');
await shot('06b-primes-rail-open');
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
check(await page.evaluate(() => document.activeElement?.id === 'rail-expand' && !document.body.classList.contains('rail-open')), 'Escape closes the rail and returns focus to »');
// every layout, including the 3-D ones
const layouts = await page.$$eval('#layout option', (o) => o.map((x) => x.value));
for (const l of layouts) {
  await page.selectOption('#layout', l);
  await sceneReady(page, l);
}
check(layouts.length >= 11, `all ${layouts.length} layouts render in the lab (${layouts.join(', ')})`);
await page.selectOption('#layout', 'tetra'); await sceneReady(page, 'tetra');
check(await page.evaluate(() => document.body.classList.contains('view-3d')), '3-D view works in the lab');
await shot('06c-primes-3d');
await page.selectOption('#layout', 'ppr'); await sceneReady(page, 'ppr');
await page.click('#shapes label:has(input[value="hex"])'); await page.waitForFunction(() => window.__ppr.params.shape === 'hex');
check(true, 'hex marks');
await page.evaluate(() => window.__ppr.pin(7)).catch(() => {});
await page.waitForTimeout(300);
check(/7/.test(await page.textContent('#inspector').catch(() => '')), 'inspector shows a pinned number');
// glossary tooltips inside the chapter (the lab's tooltips; the explainer's are not installed twice)
await page.click('#btn-explain'); await page.waitForSelector('#explain:not([hidden]) .term');
const t2 = page.locator('#explain .term:visible').first();
if (await t2.count()) { await t2.scrollIntoViewIfNeeded(); await t2.hover(); await page.waitForSelector('[data-tippy-root] .tip', { timeout: 5000 }).catch(() => {}); }
check(!!(await page.$('[data-tippy-root] .tip')), 'glossary tooltips work inside the chapter');
await page.mouse.move(5, 400); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
// Lab experiments
await page.click('#btn-lab');
await page.waitForSelector('#lab:not([hidden]) .lab-card', { timeout: 15000 });
check(await page.$$eval('#lab .lab-card', (e) => e.length) >= 8, 'Lab experiments open in the chapter');
await page.click('#lab-predict button[type=submit]');
await page.waitForSelector('#lab-predict .out .verdict, #lab-predict .out .plain, #lab-predict .out .error', { timeout: 120000 });
check(!(await page.$('#lab-predict .out .error')), 'Lab card E1 runs');
await page.click('#lab-close');
// Story with Origins, reading levels, Why this shape?, Further reading
await page.click('#btn-story'); await page.waitForSelector('#story:not([hidden]) .chapter h3');
check(/origin/i.test(await page.textContent('#story')), 'Story has Origins');
await page.click('#story .dot[data-ch="3"]'); await page.waitForTimeout(150);
await page.selectOption('#level', 'kid'); await page.waitForTimeout(150);
const kidText = await page.textContent('#story .chapter');
await page.selectOption('#level', 'pro'); await page.waitForTimeout(150);
check(kidText !== await page.textContent('#story .chapter'), 'the lab\'s reading-level select changes the Story text');
await page.selectOption('#level', 'teen');
await page.click('#story-close');
await page.click('#btn-explain'); await page.waitForSelector('#explain:not([hidden])');
check(true, 'Why this shape? opens'); await page.keyboard.press('Escape');
await page.click('#btn-more'); await page.click('#btn-refs'); await page.waitForSelector('#refs:not([hidden]) .refs a.external');
check(await page.$$eval('#refs a.external', (a) => a.length) >= 5, 'Further reading opens from More with the A1 references');
await shot('06d-primes-refs');
await page.keyboard.press('Escape');
await page.goto(base + 'graveyard/primes/?layout=ppr&rows=50&density=76#story/7');
await page.waitForSelector('#story .lab-callout');
check(/RSA/.test(await page.textContent('#story .chapter h3')), 'story deep link #story/7 is the RSA chapter');
check(await page.$eval('#story .lab-callout a', (a) => a.getAttribute('href') === '/' && !a.target), 'RSA callout links to the lab home, same tab');
await page.$eval('#story .lab-callout', (e) => e.scrollIntoView({ block: 'center' }));
await shot('07-primes-rsa-callout');
// in-app navigation out of and back into the chapter (no reload)
await page.click('#story-close');
await page.click('#rail a[data-route="/methods/rho"]');
await page.waitForSelector('#rho-svg circle');
check(await page.evaluate(() => location.pathname === '/methods/rho/' && !window.__ppr && !document.body.classList.contains('chapter-app') && !document.querySelector('#btn-story')), 'leaving the chapter unmounts it and restores the section links');
check(await page.$$eval('#section-links a[data-nav]', (a) => a.length) === 4 && await page.$eval('#chapter-bar', (b) => b.hidden && b.innerHTML === ''), 'other chapters: same top-bar links, chapter bar empty and hidden');
await page.goBack(); await sceneReady(page);
check(await page.evaluate(() => location.pathname === '/graveyard/primes/'), 'Back returns to the chapter');

// 7b. leaks: navigate home ↔ primes ↔ rho; workers, WebGL contexts and listeners come back to the baseline
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => {
    const L = (window.__leak = { workers: new Set(), gl: new Set(), reg: new Map(), warn: [] });
    const W = window.Worker;
    window.Worker = class extends W { constructor(...a) { super(...a); L.workers.add(this); } terminate() { L.workers.delete(this); super.terminate(); } };
    const gc = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (t, ...r) { const c = gc.call(this, t, ...r); if (c && /webgl/.test(t)) L.gl.add(c); return c; };
    for (const [tag, T] of [['w', window], ['d', document]]) {
      const add = T.addEventListener, rem = T.removeEventListener;
      T.addEventListener = function (type, l, o) {
        if (l && !o?.once) { const k = tag + type + (typeof o === 'boolean' ? o : !!o?.capture); let s = L.reg.get(l); if (!s) L.reg.set(l, (s = new Set())); if (!o?.signal?.aborted) { s.add(k); o?.signal?.addEventListener('abort', () => s.delete(k)); } }
        return add.call(this, type, l, o);
      };
      T.removeEventListener = function (type, l, o) { L.reg.get(l)?.delete(tag + type + (typeof o === 'boolean' ? o : !!o?.capture)); return rem.call(this, type, l, o); };
    }
    L.count = () => ({ workers: L.workers.size, gl: [...L.gl].filter((c) => !c.isContextLost()).length, listeners: [...L.reg.values()].reduce((n, s) => n + s.size, 0), tips: document.querySelectorAll('[data-tippy-root]').length });
  });
  const lp = await ctx.newPage();
  const warns = [];
  lp.on('console', (m) => { if (/too many active webgl|context lost/i.test(m.text())) warns.push(m.text()); });
  await lp.goto(base); await lp.waitForSelector('#page .hero');
  const cycle = async () => {
    await lp.evaluate(() => window.__lab.go('/graveyard/primes/?layout=ppr&rows=50&density=76')); await sceneReady(lp);
    await lp.evaluate(() => window.__lab.go('/methods/rho/')); await lp.waitForSelector('#rho-svg circle');
    await lp.evaluate(() => window.__lab.go('/graveyard/primes/?layout=tetra&rows=50#lab')); await sceneReady(lp, 'tetra');
    await lp.evaluate(() => window.__lab.go('/')); await lp.waitForSelector('#page .hero'); await lp.waitForTimeout(300);
  };
  await cycle();
  const first = await lp.evaluate(() => window.__leak.count());
  for (let i = 0; i < 6; i++) await cycle();
  const last = await lp.evaluate(() => window.__leak.count());
  check(last.workers === first.workers, `leaks: workers after 1 and 7 round trips: ${first.workers} → ${last.workers}`);
  check(last.gl === 0 && first.gl === 0, `leaks: live WebGL contexts away from the chapter: ${first.gl} → ${last.gl}`);
  check(last.listeners <= first.listeners, `leaks: window/document listeners: ${first.listeners} → ${last.listeners}`);
  check(last.tips === 0 && await lp.evaluate(() => !window.__ppr && !document.body.classList.contains('view-3d') && !document.body.classList.contains('family-ppr') && !document.getElementById('lab') ), 'leaks: no tooltips, globals, body classes or drawers left behind');
  check(warns.length === 0, `leaks: no "too many WebGL contexts" warnings (${warns.length})`);
  await ctx.close();
}

// 7c. the primes chapter on a phone: the lab's Chapters drawer, the explainer's tools, no page scroll
{
  const ph = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ph.goto(base + PRIMES); await sceneReady(ph);
  check(await ph.isVisible('#rail-toggle') && await ph.isVisible('#btn-story') && !(await ph.isVisible('#rail a')), 'phone: primes chapter shows Chapters and the explainer tools, rail hidden');
  await ph.evaluate(() => new Promise((r) => setTimeout(r, 200)));
  check(await ph.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), 'phone: primes chapter does not scroll the page');
  if (shotDir) await ph.screenshot({ path: join(shotDir, '09-phone-primes.png') });
  await ph.tap('#rail-toggle'); await ph.waitForTimeout(500);
  const railTop = await ph.$eval('.lab-rail', (e) => e.getBoundingClientRect().top);
  const barBottom = await ph.$eval('.topbar', (e) => e.getBoundingClientRect().bottom);
  check(Math.abs(railTop - barBottom) <= 2, `phone: the Chapters drawer hangs just below the (taller) top bar (${Math.round(railTop)} vs ${Math.round(barBottom)})`);
  await ph.close();
}

// 7d. chapter pages use wide screens: TOC + Further reading beside the text, margin notes, capped width
for (const [w, h] of [[1280, 800], [1440, 900], [1920, 1080], [2560, 1440]]) {
  const wp = await browser.newPage({ viewport: { width: w, height: h } });
  await wp.goto(base + P('#/methods/rho')); await wp.waitForSelector('#rho-svg circle');
  const g = await wp.evaluate(() => {
    const r = (s) => document.querySelector(s)?.getBoundingClientRect();
    const ps = [...document.querySelectorAll('.ch-head .lede, .idea-prose p, .ch-body > p')];
    const p = ps.map((e) => e.getBoundingClientRect().width);
    const em = Math.max(...ps.map((e) => e.getBoundingClientRect().width / parseFloat(getComputedStyle(e).fontSize)));
    const idea = document.querySelector('.idea-prose'); return { body: r('.ch-body'), aside: r('.ch-aside'), side: r('.ch-body .side'), ideaRight: idea?.getBoundingClientRect().right, page: r('.lab-page.ch'), panel: r('.ch-body > .panel-box'), maxP: Math.max(...p), em, toc: document.querySelectorAll('.ch-toc a').length, refs: document.querySelectorAll('.ch-refs a.external').length };
  });
  check(g.aside.left > g.body.right && g.aside.top < g.body.top + 80, `${w}px: TOC and Further reading sit beside the text`);
  check(g.toc >= 4 && g.refs >= 5, `${w}px: "On this page" (${g.toc}) and Further reading (${g.refs} links)`);
  check(g.em <= 36, `${w}px: prose stays near 65ch (${Math.round(g.maxP)}px, ${g.em.toFixed(1)}em)`);
  check(g.panel.width >= g.body.width - 2, `${w}px: the Watch-it panel spans the body (${Math.round(g.panel.width)}px)`);
  if (w >= 1440) check(g.side && g.side.left > (g.ideaRight ?? g.body.left) - 2, `${w}px: the side note sits beside The idea`);
  check(g.page.width <= 1762, `${w}px: chapter is capped (${Math.round(g.page.width)}px)`);
  check(await wp.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), `${w}px: only the chapter column scrolls`);
  if (shotDir) await wp.screenshot({ path: join(shotDir, `10-rho-${w}.png`) });
  await wp.close();
}
for (const hash of ['#/methods/trial', '#/methods/qs', '#/weak-keys/batch-gcd', '#/graveyard/gaps']) {
  await page.goto(base + P(hash)); await page.waitForSelector('#page h2');
  const n = await page.$$eval('.ch-refs a.external', (a) => a.length);
  check(n >= 3, `${hash} has Further reading (${n} links)`);
}

// 7e. the later chapters: each runs its demo, fills its receipt with measured numbers, links glossary terms
const rec = (pg) => pg.$$eval('.receipt dl > div', (ds) => Object.fromEntries(ds.map((d) => [d.querySelector('dt').textContent.trim(), d.querySelector('dd').textContent.trim()])));
const num = (s) => Number.parseFloat(String(s ?? '').replace(/[^0-9.\-]/g, ''));
const CHAPTER_CHECKS = [
  ['#/graveyard/digits', 'A2 digits: ~0 bits about p from N, and the broken-generator control is caught', (r) => num(r['Bits about p’s last digit from N’s (proper keys)']) < 0.01 && num(r['Largest over m = 6, 9, 10, 12, 30']) < 0.01 && num(r['Control: broken generator, last digit']) > 1.9],
  ['#/graveyard/ml', 'A3 ML: p mod 3, 5 and 7 each at chance (1/2, 1/4, 1/6) on proper keys, the leak control near 100% for each', (r) => [[3, 50], [5, 25], [7, 100 / 6]].every(([m, base]) => { const k = Object.keys(r).find((x) => x.startsWith(`p mod ${m} (`)); const [prop, inb, leak] = (r[k] ?? '').split('·').map((x) => Number.parseFloat(x.trim())); return !!k && Math.abs(prop - base) < 4 && inb >= 7 && leak > 95; }) && parseInt(r['Features · model'], 10) === 77],
  ['#/graveyard/sqrt', 'A4 √N: Fermat steps grow like (q − p)² (slope ≈ 2), one step below 2·N¼', (r) => { const s = num(r['Growth above the knee: steps ∝ Δ^slope']); return s > 1.8 && s < 2.2 && num(r['Largest q − p found in one step']) > 10000; }],
  ['#/graveyard/gaps', 'A5 gaps: Hardy–Littlewood fits far better than Cramér; the mean gap ≈ ln x', (r) => { const [c, h] = (r['Near 10⁹: distance to Cramér · to Hardy–Littlewood'] ?? '').split('·').map(num); const m = num(r['Mean gap ÷ ln x near 10¹⁵']); return h < c / 2 && Math.abs(m - 1) < 0.05; }],
  ['#/methods/smooth', 'B3 smooth numbers: measured shares track Dickman’s ρ (median ratio between ½ and 2)', (r) => { const m = num(r['Measured ÷ ρ(u), B ≥ 1,000 (median, range)']); return num(r['(x, B) pairs measured']) >= 12 && m > 0.5 && m < 2; }],
  ['#/methods/pm1', 'p − 1: success rises with B and tracks the Dickman prediction', (r) => { const [m, p] = (r['Split at B = 10,000'] ?? '').match(/\d+/g).map(Number); return Math.abs(m - p) <= 10 && num(r['Largest gap measured vs predicted']) < 10; }],
  ['#/methods/pp1', 'p + 1: each method splits its own kind of key, the other at 1 − 2⁻³, random keys follow ρ', (r) => { const a = (r['Keys with smooth p − 1: split by p − 1 · by p + 1 (3 seeds)'] ?? '').match(/\d+/g).map(Number), b = (r['Keys with smooth p + 1: split by p − 1 · by p + 1 (3 seeds)'] ?? '').match(/\d+/g).map(Number); return a[0] === 100 && a[1] >= 80 && b[1] >= 80 && num(r['Largest gap measured vs predicted']) < 10; }],
  ['#/weak-keys/wiener', 'Wiener: every key with d under the bound falls, ordinary keys never, expansion length near 12 ln 2 / π² · ln N', (r) => { const rv = (p) => r[Object.keys(r).find((k) => k.startsWith(p))] ?? ''; const [a, b] = rv('d below the proven bound').match(/\d+/g).map(Number); const [, m, th] = rv('Convergents tried').match(/[\d.]+/g).map(Number); const s = rv('Share broken, d of 14').match(/\d+/g).map(Number), z = rv('Share broken, d of 22').match(/\d+/g).map(Number); return a === b && a >= 500 && s[0] >= 95 && z.every((v) => v === 0) && /^0 of/.test(rv('Ordinary keys')) && Math.abs(m / th - 1) < 0.1; }],
  ['#/weak-keys/broadcast', 'Broadcast: e recipients are enough exactly when mᵉ < ∏N; common modulus and (e, d) leaks are total', (r) => { const rv = (p) => r[Object.keys(r).find((k) => k.startsWith(p))] ?? ''; const s3 = rv('e = 3, recipients').match(/\d+/g).map(Number), s5 = rv('e = 5, recipients').match(/\d+/g).map(Number); return s3.slice(2).join() === '100,100,100,100' && s3.slice(0, 2).every((v) => v === 0) && s5.slice(4).join() === '100,100' && s5.slice(0, 4).every((v) => v === 0) && /^0 of/.test(rv('Outcomes that disagree')) && /^0 of/.test(rv('Unknown random padding')) && /^200 of 200/.test(rv('Common modulus, e = 3 and 5')) && /200 of 200 factored/.test(rv('Owner of (e, d)')); }],
  ['#/methods/cfrac', 'CFRAC: every toy number factored, every Q below 2√N, smooth share within a small factor of ρ', (r) => { const [a, b] = (r['Toy numbers factored (40–62 bits)'] ?? '').match(/\d+/g).map(Number); const m = num(r['B-smooth share of Qₖ ÷ ρ(ln Q̄ / ln B) (median, range)']); return a === b && num(r['Largest Qₖ ÷ √N over every term of every expansion (theory: below 2)']) < 2 && m > 0.4 && m < 2.5; }],
  ['#/methods/shor', 'Shor simulation: exact success chance matches φ(r)/r, 2,000 draws agree, time grows ≈ 4× per bit', (r) => { const rv = (p) => r[Object.keys(r).find((k) => k.startsWith(p))] ?? ''; const mean = rv('Mean over all a').match(/[\d.]+/g).map(Number); return rv('N = 15: one-run chance').split('·').every((v) => num(v) === 50) && Math.abs(mean[1] - mean[3]) < 1 && Math.abs(mean[0] - mean[2]) < 0.5 && num(rv('2,000 simulated runs')) < 4 && num(rv('Simulation time grows')) > 3 && num(rv('Simulation time grows')) < 6 && /10\^12\d\d/.test(rv('State vector for RSA-2048')); }],
  ['#/graveyard/quantum', 'Quantum reality check: formulas give 4,099 and 6,189 logical qubits at n = 2048, nothing measured', (r) => { const rv = (p) => r[Object.keys(r).find((k) => k.startsWith(p))] ?? ''; return /4,099 · 6,189/.test(rv('Logical qubits at n = 2048')) && /^none/.test(rv('Measured or random draws')); }],
  ['#/graveyard/neural', 'Neural net: chance on proper keys (all seeds in the band), near 100% on the XOR leak, linear model stuck at chance', (r) => { const rv = (p) => r[Object.keys(r).find((k) => k.startsWith(p))] ?? ''; const m = num(rv('Net on proper keys')); const [a] = rv('Net on XOR-leaky keys').split('·').map(num); const [l] = rv('Linear model on XOR-leaky keys').split('·').map(num); return m > 47 && m < 53 && num(rv('Seeds inside the chance band')) >= 8 && a > 95 && l < 55; }],
  ['#/graveyard/benford', 'Benford: primes sit far from Benford and very near the prime-density prediction; fixed-size keys leak size only, mixed sizes almost nothing, the planted leak is caught', (r) => { const rv = (p) => r[Object.keys(r).find((k) => k.startsWith(p))] ?? ''; const b = rv('Distance from Benford').split('·').map(num), q = rv('Distance from the prime-density').split('·').map(num), f = rv('Fixed-size keys').split('·').map(num), w = rv('Mixed-size keys').split('·').map(num); return b.every((v) => v > 0.2) && q.every((v) => v < 0.02) && f[0] > 0.2 && w[0] < 0.05 && w[0] < f[0] / 20 && num(rv('Planted-leak control')) > 0.5; }],
  ['#/graveyard/twins', 'Twins: counts match Hardy–Littlewood, and twins-first ties an arbitrary subset of the same size unless p really is a twin', (r) => { const rv = (p) => r[Object.keys(r).find((k) => k.startsWith(p))] ?? ''; const ratios = [rv('Twin pairs below 10⁶'), rv('Twin pairs below 10⁷')].map((s) => parseFloat(s.match(/ratio ([\d.]+)/)[1])); const d = parseFloat(rv('Twins first vs the arbitrary subset')); const [pl, tw, du] = rv('Mean divisions on the twin-picking').match(/[\d,]+(?= *[·(])/g).map((s) => num(s)); return ratios.every((x) => x > 0.97 && x < 1.03) && Math.abs(d) < 5 && tw < pl * 0.35 && du > pl * 0.7; }],
  ['#/graveyard/magic', 'Magic sequences: Collatz, digit sum and Fibonacci each inside the luck band, planted leaks caught', (r) => { const rv = (p) => r[Object.keys(r).find((k) => k.startsWith(p))] ?? ''; return /^3 of 3/.test(rv('Features inside the luck band')) && rv('Planted leak').split('·').map(num).every((v) => v > 0.9); }],
  ['#/methods/qs', 'quadratic sieve: every toy number factored through X² ≡ Y² (mod N)', (r) => { const [a, b] = (r['Toy numbers factored'] ?? '').match(/\d+/g).map(Number); return a === b && a >= 50; }],
  ['#/methods/ecm', 'ECM: every factor found; its growth is already below rho’s', (r) => { const [a, b] = (r['Factors found'] ?? '').match(/\d+/g).map(Number); const [e, h] = (r['Growth against p (log–log slope): ECM · rho'] ?? '').split('·').map(num); return a === b && e < h; }],
  ['#/methods/scaling', 'big picture: trial division ≈ N^½, rho ≈ N^¼; RSA-2048 out of reach', (r) => { const t = num(r['Growth against N (log–log slope): trial division']), h = num(r['Pollard’s rho']); return t > 0.45 && t < 0.55 && h > 0.17 && h < 0.33 && /10\^3\d/.test(r['RSA-2048, best known method (number field sieve)']); }],
  ['#/weak-keys/coppersmith', 'Coppersmith: every key recovered up to 12 unknown bits of 32, none at 16 or 18, success falls off near the predicted limit', (r) => { const rv = (p) => r[Object.keys(r).find((k) => k.startsWith(p))] ?? ''; const lo = rv('Recovered with 8').split('·').map(num); const hi = rv('Recovered with 16').split('·').map(num); const [pred] = rv('Predicted limit').split('·').map(num); return lo[0] === 100 && lo[1] === 100 && lo[2] === 100 && hi[0] === 0 && hi[1] === 0 && num(rv('Largest tested size')) >= 12 && pred > 12 && pred < 16 && num(rv('Median time')) < 2000; }],
  ['#/weak-keys/roca', 'ROCA toy: all structured keys flagged and broken, false alarms match theory within 3σ, structured space tens of thousands of times smaller', (r) => { const rv = (p) => r[Object.keys(r).find((k) => k.startsWith(p))] ?? ''; const [fa, th] = rv('Ordinary keys flagged').split('·'); const [n, tot] = fa.match(/[\d,]+/g).map(num); const pr = num(th) / 100, sd = Math.sqrt(tot * pr * (1 - pr)); return /^300 of 300/.test(rv('Structured keys flagged')) && /^24 of 24/.test(rv('Structured keys broken')) && Math.abs(n - tot * pr) < 3 * sd && num(rv('Possible structured').split('(about')[1]) > 1000; }],
  ['#/methods/nfs', 'NFS sieve: thousands of both-smooth relations, the two sides independent (within 25% of the product of shares), both ρ estimates above the measurement, cost curves cross', (r) => { const rv = (p) => r[Object.keys(r).find((k) => k.startsWith(p))] ?? ''; const [m, , prod] = rv('Both smooth').split('·').map(num); const rat = rv('Rational side').split('·').map(num); const alg = rv('Algebraic side').split('·').map(num); return m > 1000 && Math.abs(m / prod - 1) < 0.25 && rat[1] > rat[0] && alg[1] > alg[0] && num(rv('Size at which')) > 200 && num(rv('Size at which')) < 1024 && /matrix/.test(rv('Steps run')); }],
  ['#/weak-keys/batch-gcd', 'C1 batch GCD: every key sharing a prime found, no good key flagged, far faster than every pair', (r) => { const [a, b] = (r['Keys sharing a prime, found'] ?? '').match(/\d+/g).map(Number); const [bt, pt] = (r['1,600 keys: batch · every pair (est.)'] ?? '').split('·').map(num); return a === b && a > 0 && num(r['Good keys wrongly flagged']) === 0 && bt * 5 < pt; }],
  ['#/weak-keys/close', 'C2 close primes: next-prime keys fall in one step; the edge matches (q − p)² / 8√N', (r) => { const [a, b] = (r['“Next prime” keys broken'] ?? '').match(/\d+/g).map(Number); const [m, p] = (r['Half the keys survive from q − p ≈'] ?? '').match(/2\^([\d.]+)/g).map((x) => Number(x.slice(2))); return a === b && Math.abs(m - p) <= 1.5 && parseInt(r['Properly made keys broken (10⁵ steps each)'], 10) <= 6; }],
  ['#/weak-keys/smooth-pm1', 'C3 smooth p − 1: the smooth key maker falls, safe primes never do', (r) => { const s = (r['Smooth p − 1 key maker, B = 10³ · 10⁴ · 10⁵'] ?? '').match(/\d+/g).map(Number); const f = (r['Safe primes'] ?? '').match(/\d+/g).map(Number); return s.every((v) => v >= 95) && f.every((v) => v === 0) && /×\s*10⁻⁴[⁰¹]/.test(r['Random 1024-bit p, B = 10¹²: chance p − 1 is smooth (theory)'] ?? ''); }],
];
for (const [hash, what, ok] of CHAPTER_CHECKS) {
  await page.goto(base + P(hash));
  await page.waitForSelector('.receipt dl', { timeout: 180000 });
  const r = await rec(page);
  check(ok(r), `${what} (${Object.values(r).slice(0, 3).join(' | ')})`);
  check(await page.$$eval('#page .ch-body .term', (t) => t.length) > 0 && await page.$$eval('.ch-refs a.external', (a) => a.length) >= 3, `${hash}: glossary terms linked, Further reading present`);
  check(await page.$$eval('.lab-chart svg', (s) => s.length) > 0, `${hash}: chart drawn`);
  await noPageScroll(hash);
  await shot(`11-${hash.split('/').pop()}`);
}

// 8. the 2018 page, not isolated, jQuery from its CDN still allowed
await page.goto(base + 'primes/legacy/');
check(!(await page.evaluate(() => crossOriginIsolated)), '/primes/legacy/ is not isolated (needs CDN jQuery)');

// Side notes on chapter pages: no floated hole, Watch it follows the idea (1024–1920).
await page.emulateMedia({ colorScheme: 'light' });
await page.evaluate(() => { try { localStorage.setItem('fl-theme', 'light'); } catch {} document.documentElement.dataset.theme = 'light'; });
for (const hash of ['#/methods/rho', '#/methods/qs']) {
  await checkChapterAside(page, base, 1024, check, hash, 690);
  await checkChapterAside(page, base, 1280, check, hash, 900);
  await checkChapterAside(page, base, 1440, check, hash, 900);
  await checkChapterAside(page, base, 1920, check, hash, 900);
}

await page.goto(base + 'no/such/page');
await page.waitForSelector('article.lab-page h2', { timeout: 15000 });
check(/Not found/i.test(await page.textContent('#page')), 'unknown path shows the Not found article');
check(offsite.length === 0, `privacy: no unexpected off-site request (${offsite.length ? offsite.slice(0, 5).join(' | ') : 'all same-origin or allowed'})`);
await page.goto(base + P('#/about')); await page.waitForSelector('#privacy');
{
  const foot = await page.textContent('#lab-foot');
  const about = await page.textContent('#page');
  check(/computed on your device/i.test(foot) && /Cloudflare Web Analytics/i.test(foot)
    && /Cloudflare Web Analytics/i.test(about) && /own code adds no/i.test(about) && /never leave your browser/i.test(about),
    'privacy note in the Lab footer and on About discloses Cloudflare Web Analytics');
}
check(consoleErrors.filter((e) => !/legacy|jquery|favicon|\/primes\/old\/path|no\/such\/page/i.test(e)).length === 0, `no console errors (${consoleErrors.join(' | ') || 'none'})`);
await browser.close();
if (errors.length) { console.error('\nFAILED:\n - ' + errors.join('\n - ')); process.exit(1); }
console.log('\nFactoring Lab checks passed.');
process.exit(0);
