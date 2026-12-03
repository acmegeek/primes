/** Builds Factoring Lab into dist-lab/ (vite.lab.config.ts):
 *   /                  the lab shell (home)
 *   /graveyard/primes/ chapter A1, the primes explainer mounted inside the lab (same sources as GitHub Pages)
 *   /primes/, /chapters/primes/, /weak-keys/smooth/   redirect pages for moved addresses (keep ?query and #hash)
 *   /primes/legacy/    the untouched 2018 page
 *   /<route>/          every page, prerendered (scripts/prerender-lab.mjs): /graveyard/, /methods/rho/, /glossary/ …
 *   /sitemap.xml       every route; /robots.txt allows all and points to it
 *   /404.html          the Not found page, for Cloudflare's not_found_handling
 *  The GitHub Pages build (`pnpm build` → dist/) is separate and unchanged. */
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const run = (cmd, env = {}) => execSync(cmd, { stdio: 'inherit', env: { ...process.env, ...env } });
run('tsc --noEmit');
run('vite build --config vite.lab.config.ts');
for (const f of ['index.html', 'primes/index.html', 'primes/legacy/index.html'])
  if (!existsSync(`dist-lab/${f}`)) throw new Error(`build-lab: missing dist-lab/${f}`);
// every route becomes dist-lab/<path>/index.html with its article, title and social tags; also 404.html and sitemap.xml
run('node scripts/prerender-lab.mjs');
for (const f of ['404.html', 'sitemap.xml', 'robots.txt', 'graveyard/index.html', 'methods/rho/index.html', 'methods/smooth/index.html', 'graveyard/primes/index.html', 'chapters/primes/index.html', 'weak-keys/smooth/index.html', 'glossary/index.html'])
  if (!existsSync(`dist-lab/${f}`)) throw new Error(`build-lab: missing dist-lab/${f}`);
console.log('Factoring Lab built in dist-lab/ (shell at /, primes chapter at /graveyard/primes/, old addresses redirect there, 2018 page at /primes/legacy/)');
