/** Builds Factoring Lab into dist-lab/:
 *   1. the lab shell (lab/, vite.lab.config.ts) at /
 *   2. the primes explainer (app/, vite.config.ts) at /primes/, with VITE_SITE=lab so its
 *      "Factoring Lab" links point back to / instead of out to factoringlab.dev
 *   3. a 404.html for Cloudflare's not_found_handling
 *  The GitHub Pages build (`pnpm build` → dist/) is separate and unchanged. */
import { execSync } from 'node:child_process';
import { copyFileSync, existsSync } from 'node:fs';

const run = (cmd, env = {}) => execSync(cmd, { stdio: 'inherit', env: { ...process.env, ...env } });
run('tsc --noEmit');
run('vite build --config vite.lab.config.ts');
run('vite build', { VITE_SITE: 'lab', VITE_BASE: '/primes/', VITE_OUT_DIR: 'dist-lab/primes' });
if (!existsSync('dist-lab/index.html') || !existsSync('dist-lab/primes/index.html')) throw new Error('build-lab: missing output');
copyFileSync('dist-lab/index.html', 'dist-lab/404.html');
console.log('Factoring Lab built in dist-lab/ (shell at /, primes explainer at /primes/, 2018 page at /primes/legacy/)');
