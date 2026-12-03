/** Optional: checks that every Further reading link (lab/src/references.ts) still answers.
 *  Fails only on links that are gone (404/410, or a DOI that doi.org does not know). Sites that refuse
 *  robots (401/403/429), server errors and timeouts are reported as warnings. Skips when offline.
 *  Usage: pnpm check:links */
import { readFileSync } from 'node:fs';
import { lookup } from 'node:dns/promises';

const src = readFileSync('lab/src/references.ts', 'utf8');
const urls = new Set();
const W = (p) => `https://en.wikipedia.org/wiki/${p}`, M = (p) => `https://mathworld.wolfram.com/${p}.html`, O = (a) => `https://oeis.org/${a}`, D = (d) => `https://doi.org/${d}`;
for (const [, f, arg] of src.matchAll(/\b(W|M|O|DOI|P)\('([^']+)'/g)) urls.add(({ W, M, O, DOI: D, P: (u) => u })[f](arg));
for (const [, u] of src.matchAll(/url: '(https?:[^']+)'/g)) urls.add(u);

try { await lookup('en.wikipedia.org'); } catch { console.log('check:links skipped (offline)'); process.exit(0); }

const UA = 'Mozilla/5.0 (FactoringLab link check; +https://factoringlab.dev)';
async function status(u) {
  const doi = u.startsWith('https://doi.org/');
  for (const method of ['HEAD', 'GET']) {
    try {
      const r = await fetch(u, { method, redirect: doi ? 'manual' : 'follow', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) });
      if (method === 'HEAD' && (r.status === 405 || r.status === 403 || r.status === 400)) continue;
      return r.status;
    } catch (e) { if (method === 'GET') return e.name === 'TimeoutError' ? 'timeout' : 'error'; }
  }
}
const list = [...urls];
const fails = [], warns = [];
let i = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (i < list.length) {
    const u = list[i++];
    const s = await status(u);
    const ok = typeof s === 'number' && (s < 400 || (u.startsWith('https://doi.org/') && s >= 300 && s < 400));
    if (ok) continue;
    (s === 404 || s === 410 ? fails : warns).push(`${s} ${u}`);
  }
}));
for (const w of warns) console.warn('warn:', w);
console.log(`${list.length} links checked: ${list.length - fails.length - warns.length} ok, ${warns.length} warnings, ${fails.length} gone`);
if (fails.length) { console.error('Gone:\n - ' + fails.join('\n - ')); process.exit(1); }
