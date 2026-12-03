# Parallax Primes

An interactive instrument for exploring the **Parallax Primes** pattern: integers stacked in a
triangle, each circle shaded by how many primes it holds. It is the 2018 *Parallax Primes Redux*
rebuilt for speed and understanding: a WebGL renderer, a sieve in a Web Worker, several layouts,
explanatory color modes and a number inspector with factorization.

- **Run it:** `pnpm install` then `pnpm dev`, and open <http://localhost:5178/>.
- **The 2018 app:** still available, untouched, at <http://localhost:5178/legacy/> (also in `legacy/`).
- **GitHub Pages:** [docs/deploy.md](docs/deploy.md). After a push to `master` the site is at <https://acmegeek.github.io/primes/>; the 2018 app stays at `/primes/legacy/`.
- **What the pattern is:** [docs/02-what-the-pattern-is.md](docs/02-what-the-pattern-is.md). In
  short, every blank cell is a column whose numbers all share a factor with the row length, and
  the near-mirror is gcd(r, y) = gcd(y − r, y).
- **Factoring Lab:** a second site built from this repo for <https://factoringlab.dev>: the primes
  explainer as a chapter, plus a graveyard of factoring ideas, the methods that work, and weak toy
  keys. Spec: [docs/09-factoring-lab-spec.md](docs/09-factoring-lab-spec.md). Hosted on Cloudflare
  with Wrangler; the primes app stays on GitHub Pages.
- **Plans and specs:** [docs/](docs/README.md). Build progress is in [docs/progress.md](docs/progress.md).

## Scope

This is an educational explainer. Factoring Lab demonstrates published, textbook factoring methods:
trial division, Pollard’s rho and p − 1 (Pollard, 1974–75), Fermat’s method, the quadratic sieve
(Pomerance, 1981), the elliptic curve method (Lenstra, 1987), and the batch-GCD survey of shared RSA
primes (Heninger et al., 2012). The standard reference for all of them is Crandall and Pomerance,
*Prime Numbers: A Computational Perspective* (2nd ed., Springer, 2005); each chapter links its sources.

- Every number it factors is a toy, at most 64 bits, generated in the reader’s browser. The engine,
  the pure-JS methods and the factor box all refuse anything from 2⁶⁴ up. Real RSA keys are 2048
  bits or more.
- It runs entirely in the browser: no server-side processing, no accounts, no uploads.
- It is not a tool for attacking real keys, and it contains no real keys or real-world key data.

## Commands

| command | what it does |
| --- | --- |
| `pnpm dev` | dev server on port 5178 (new app at `/`, 2018 app at `/legacy/`) |
| `pnpm build` | type-check, then build to `dist/` (includes `dist/legacy/`) |
| `pnpm preview` | serve the production build at http://localhost:5179/primes/ |
| `pnpm check:spelling` | fail if user-facing text or docs still use UK spelling (color, defense, analyze, …) |
| `pnpm make:og` | regenerate the Open Graph images and favicons (`lab/public/og.png`, `og-primes.png`, icons; `app/public/og.png` and icons) |
| `pnpm check:links` | optional: every Further reading link in `lab/src/references.ts` still answers (skips offline) |
| `pnpm check:pages` | production-build check: serve `dist/` under `/primes/` and smoke-test WASM, Lab, and legacy |
| `pnpm serve:pages` | serve `dist/` at http://127.0.0.1:4173/primes/ (run `pnpm build` first) |
| `pnpm dev:lab` | Factoring Lab shell dev server on port 5180 (the primes chapter runs from `pnpm dev`) |
| `pnpm build:lab` | build Factoring Lab into `dist-lab/` (shell + the primes app at `/primes/`) |
| `pnpm preview:lab` | `wrangler dev` on `dist-lab/` with the real Cloudflare headers, http://localhost:8787/ |
| `pnpm check:lab` | headless check of the Factoring Lab build under `wrangler dev` (headers, routes, rho, primes chapter) |
| `pnpm ship` | build Factoring Lab, then `wrangler deploy` to factoringlab.dev (needs `wrangler login`; see docs/deploy.md). `pnpm deploy:lab` is an alias |
| `pnpm test` | Vitest: sieve/π(x), Miller–Rabin and factorization, and the classic grid checked against the Python reference cell by cell |
| `pnpm build:wasm` | rebuild the Rust engine (`engine/`) to `app/src/wasm/primes_engine.wasm`. Needs `rustup target add wasm32-unknown-unknown`. The built `.wasm` is committed, so the app works without Rust |
| `pnpm test:engine` | Rust unit tests for the engine (native, needs the MSVC linker on Windows) |
| `pnpm check:layout` | Headless check that the page never scrolls and Lab/Glossary headers stay pinned |
| `pnpm check:explainer` | Headless checks of the story, levels, tooltips and glossary (needs `pnpm preview` on 5179) |
| `pnpm cli <cmd>` | Native runner for big experiments: `pi`, `triangle`, `e8`, `e7`, `bench` (see below) |
| `pnpm bench` | TypeScript sieve vs Rust/WASM on the same windows, checks they agree |
| `pnpm screenshot` | with `pnpm preview` running: headless Chrome/Edge smoke test that saves screenshots to `screenshots-local/` |
| `python analysis/verify_pattern.py` | research scripts (see `analysis/` and `docs/README.md`) |

Requires Node 20+ and pnpm. The screenshot script needs an installed Chrome or Edge (set
`CHROME_PATH` if it isn't found).

## Layout of the repo

```
app/        the primes explainer (Vite + TypeScript, WebGL2, D3 zoom/color scales)
lab/        Factoring Lab shell (chapters, rho visualization, scaling charts); shares app/src/edu and the engine
  src/math/   sieve (prime windows, any start N), Miller–Rabin, Pollard rho, number theory
  src/render/ instanced WebGL mark renderer, spatial picking index
  src/ui/     inspector
legacy/     the original 2018 page, unchanged
analysis/   Python reference model and verification experiments
docs/       research notes, specs, UX plan, roadmap and progress log
tests/      Vitest suites + golden data generated from analysis/ppr_model.py
scripts/    headless screenshot / smoke test
```

The root `index.html` redirects to `legacy/` so the GitHub Pages URL keeps working until the new
app is deployed.

Credits: the original Parallax Primes by Marek Gibney, and the parallax idea by Shaun Gilchrist and
Nova Spivack.

## Native runner (`pnpm cli`)

For experiments too big for a browser tab. Uses all cores, no dependencies beyond Rust.

```
pnpm cli pi 1e12 1e9                               # primes in [10^12, 10^12 + 10^9)
pnpm cli triangle --rows 1000 --density 100        # the classic picture, summarized
pnpm cli e8 --rows 14142 --density 10 --start 1e12 # mirror-symmetry residual at 10^8 cells
pnpm cli e7 --to 1e10                              # last-digit transitions of consecutive primes
pnpm cli bench
```

Add `--json` for machine-readable output and `--threads T` to cap cores. On Windows the script finds the
MSVC linker through vswhere if `link.exe` is not on PATH.

## The explainer (docs/08)

The app is now an educational resource: *why primes look patterned, and why that can't predict them*.

- **Story** (top bar, or `#story/1` … `#story/8`): eight chapters, from the picture through divisibility,
  the mirror and the fake-primes test, evenness, Chebyshev's bias and Hardy–Littlewood, to the RSA test.
  Each chapter has **Show me** (sets the picture), a receipt with measured numbers and a verdict badge, and
  **Run it live** (opens the Lab card and runs it).
- **Reading level** (Middle school, High school, Undergrad, Researcher). It changes the wording of the
  story, the explainer, the tooltips and the Lab verdicts; the numbers never change. It is stored in
  `localStorage` and can be set with `?level=kid|teen|uni|pro`.
- **Glossary tooltips** (Tippy.js): technical terms are dotted-underlined buttons. Hover, focus or tap one
  for a definition at your level with sources (Wikipedia and others). **Glossary** lists all of them.
  Every term is defined once, in `app/src/edu/glossary.ts`.
