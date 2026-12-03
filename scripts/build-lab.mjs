/** Builds Factoring Lab into dist-lab/ (vite.lab.config.ts):
 *   /                  the lab shell; pages are #/ routes
 *   /chapters/primes/  chapter A1, the primes explainer mounted inside the lab (same sources as GitHub Pages)
 *   /primes/           a redirect to /chapters/primes/ that keeps ?query and #hash
 *   /primes/legacy/    the untouched 2018 page
 *   /404.html          for Cloudflare's not_found_handling
 *  The GitHub Pages build (`pnpm build` → dist/) is separate and unchanged. */
import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

const run = (cmd, env = {}) => execSync(cmd, { stdio: 'inherit', env: { ...process.env, ...env } });
run('tsc --noEmit');
run('vite build --config vite.lab.config.ts');
for (const f of ['index.html', 'chapters/primes/index.html', 'primes/index.html', 'primes/legacy/index.html'])
  if (!existsSync(`dist-lab/${f}`)) throw new Error(`build-lab: missing dist-lab/${f}`);
copyFileSync('dist-lab/index.html', 'dist-lab/404.html');
{
  const html = readFileSync('dist-lab/404.html', 'utf8');
  writeFileSync('dist-lab/404.html', html.replace('<head>', '<head>\n  <meta name="robots" content="noindex">'));
}
console.log('Factoring Lab built in dist-lab/ (shell at /, primes chapter at /chapters/primes/, /primes/ redirects there, 2018 page at /primes/legacy/)');
