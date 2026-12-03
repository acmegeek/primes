# Progress log

Status values: **Not started**, **In progress**, **Needs review** (built and self-checked, not yet
reviewed by Sam or tested with real users), **Verified** (acceptance evidence recorded).

## FL-6: new chapters (docs/11)

| batch | status | evidence |
| --- | --- | --- |
| Plan and sources | Needs review | `docs/11-new-chapters-plan.md` (Crossref-checked DOIs) |
| 1: Wiener (C4), Håstad broadcast (C5), Williams p + 1 (B5) | Needs review | `tests/toys.test.ts` (10), receipts in `scripts/check-lab.mjs` |
| 2: CFRAC, Shor simulation, quantum reality check | Needs review | exact Shor success probabilities match φ(r)/r; `tests/toys.test.ts` (15) |
| 3: neural net, Benford, twins, magic sequences | Needs review | `tests/stats.test.ts` (4), receipts in `scripts/check-lab.mjs`; controls reported honestly (docs/11 §6) |
| 4: Coppersmith, ROCA, NFS explainer | Needs review | `tests/toys.test.ts` (LLL, Coppersmith, ROCA, 18 in all), receipts in `scripts/check-lab.mjs`; NFS matrix and square-root steps explained, not run (docs/11 §6) |

## Milestones

| milestone | status | evidence |
| --- | --- | --- |
| M0: clone, verify, docs | Verified | `analysis/out/*.json`, docs 01–07 |
| M1: foundation (app shell, legacy preserved, TS port + golden test, WebGL stage, URL state) | Needs review | `pnpm test` (17 passing), `pnpm build`, `scripts/screenshot.mjs` |
| M2: engine (Rust → WASM, parallel) | Needs review | `engine/` (8 Rust tests), `tests/wasm-lab.test.ts` (WASM = TS bit for bit, 0 → 2⁶⁴), `pnpm bench`. Bit-packing not done yet |
| M3: explore (more layouts and channels, a11y pass) | In progress | 6 layouts, 6 color modes so far |
| M4: explain (model overlays, compare modes, full tour) | In progress | gcd overlay, residual view, 5-step explainer |
| M5: 3-D | Needs review | Cone, cylinder, torus, square pyramid and tetrahedral stack; orbit camera on the same WebGL renderer (no three.js needed) |
| M6: lab (experiments E1–E12, CLI, CUDA) | In progress | In-app Lab with E1, E2, E3, E4, E5/E6, E7, E8, E9, E11, E12 and an engine benchmark (E10 is the “Same at 10¹²” preset). CLI and CUDA not started |
| M7: polish and ship | Not started | deployment only on Sam's go-ahead |

## UX packets (from 06-ux-plan.md)

| id | status | notes |
| --- | --- | --- |
| UX-0 baseline capture | Not started | The live 2018 page was not walked in a browser. `legacy/` runs locally for comparison |
| UX-1 explore shell | Needs review | Classic 50×76 renders on load, golden counts match, every setting round-trips through the URL |
| UX-2 inspector and factorization | Needs review | Correct row/cell labels (fixes C1), residue, gcd verdict, mirror partner, number list, factorization, prev/next prime |
| UX-3 legend, palettes, a11y | Needs review | Legend always visible. Keyboard navigation (arrows, Enter, Esc, +/−, 0). Labeled inputs and inline validation. Color-blind check automated (`tests/colorblind.test.ts`): every legend passes ΔE ≥ 8 under protan/deutan/tritan simulation except the deliberately preserved 2018 palette (protan only), whose hint now points to Prime density |
| UX-4 explain tour | In progress | 5-step explainer drawer, each step switches the live view. No scrollytelling yet |
| UX-5 lab cards | Needs review | Five cards: question, inputs, Run, D3 chart, verdict computed from the result |
| UX-6 responsive and export | Needs review | PNG export, copy link, breakpoints. Touch pass automated in `pnpm screenshot` (390×844 phone: tap pins the right cell, one-finger drag orbits 3-D, two fingers pinch-zoom); legend trimmed to swatches on phones. Not yet tried on a real device |

## Notes

### 2026-12-03: second review pass (five findings), A1 URL and header unified

- **B2 / B1 scaling:** the 1024-bit row is labeled "Extrapolated, not measured" and uses the theory exponent (½) with the
  measured constant; a hint explains the stretch (a 0.01 error in the fitted slope is about 3 orders of magnitude).
- **A3:** now predicts p mod 3, 5 and 7 (softmax regression, chance 1/2, 1/4, 1/6, each with a 95% binomial band and a
  leaky-generator control). 77 features (60 residues + 16 low bits + bias), not 76 or 105. The ACGS citation is described
  correctly (it is about the RSA message) and Coppersmith 1996 is added.
- **Smooth numbers** moved to Methods as **B3**, the lead-in to p − 1, QS and ECM; Methods are B1–B7 and Weak keys C1–C3.
  `/weak-keys/smooth/` redirects to `/methods/smooth/`. A4 and C2 link to each other (both use Fermat). Dickman ρ is now
  computed from uρ(u) = ∫ρ over [u−1, u] (the old forward step went negative past u ≈ 8); the C3 big-prime figure is
  6 × 10⁻⁴¹ (ρ(25.7)), not 10⁻³⁶.
- **A1** is at `/graveyard/primes/`; `/primes/` and `/chapters/primes/` redirect (query and hash kept). Its tools moved
  from the top bar to a chapter bar, so the top bar is identical everywhere. The strip rail stays (docs/10 §9: the ≥1700px
  full-rail idea was dropped).
- **Checks:** `check:lab` follows all three redirects (route, query, hash, old hash links), the sitemap lists the new
  addresses only, the rail reads B1–B7 / C1–C3, A3 mod 3/5/7 receipts, B2 extrapolation row, the More menu sits inside
  the chapter area. Tests: routing (`movedPath`, B numbering), A3 (77 features, three moduli, leak control), Dickman at
  large u. `og-primes.png` shows `factoringlab.dev/graveyard/primes`.

### 2026-12-02: real paths and a prerendered site (reviewer: fetchers only saw the home page)

- Hash routes are gone. Every lab page has a real path (`/graveyard/`, `/graveyard/digits/`, `/methods/rho/`,
  `/glossary/`, `/about/` …; 21 routes with `/chapters/primes/`), real `<a href>` links, and a History API router
  (`lab/src/routing.ts`, `lab/src/main.ts`). Plain clicks stay same-document; the rail, "On this page", scroll
  and top bar behave as before. Old `/#/methods/rho` links are redirected to the real path (inline head script
  plus `legacyHashToPath`).
- `pnpm build:lab` now prerenders each route (`scripts/prerender-lab.mjs`, headless Chrome) to
  `dist-lab/<path>/index.html` with the full article, a per-route title, description, canonical, Open Graph and
  Twitter tags, and JSON-LD; also `sitemap.xml`, `robots.txt`, and a `404.html` that shows Not found.
- `check:lab` fetches every sitemap route with no JavaScript (200, unique title, canonical, og:url, article text,
  COOP/COEP), loads a page with JavaScript off, follows old hash links, checks `/x` → `/x/`, real 404s for unknown
  paths, every internal link, Back/forward, and the sitemap and robots.

### 2026-12-02: Open Graph, favicons, 404, analytics disclosure, HSTS

- Social cards: `scripts/make-og.mjs` renders 1200×630 parchment images (Source Serif 4 + Plus Jakarta Sans,
  the ρ mark and a Pollard's-rho walk for the lab; the triangle and a prime spiral for the primes chapter and
  the GitHub Pages app). PNGs live in `lab/public/og.png`, `lab/public/og-primes.png`, and `app/public/og.png`.
  Home, `/chapters/primes/`, and `/primes/` (the redirect) carry canonical + Open Graph + Twitter
  `summary_large_image` tags; the GitHub Pages app has its own, pointing at `https://acmegeek.github.io/primes/`.
- Favicons: multi-size `favicon.ico` (16/32/48) from the ρ (lab) or triangle (Pages), plus `favicon.svg` and a
  180px `apple-touch-icon.png`.
- Unknown paths like `/oops` still return HTTP 404 (Cloudflare `404-page` handling) but the shell now shows
  the Not found article instead of the home page. Old `/primes/…` addresses still rewrite to the chapter.
  `404.html` is `noindex`.
- Privacy: About and the footer disclose Cloudflare Web Analytics (cookieless, host-injected). The lab's own
  code still adds no tracking, and computations stay in the browser. `check-lab` allows
  `static.cloudflareinsights.com` / `cloudflareinsights.com`.
- `_headers` adds `Strict-Transport-Security: max-age=31536000` (no `includeSubDomains`, no `preload`).

### 2026-12-02: `pnpm ship` for the Factoring Lab deploy

- Matches the other projects: `pnpm ship` builds `dist-lab/` and runs `wrangler deploy`. `pnpm deploy:lab` is kept as an alias.

### 2026-12-02: compact chapter heads; idea and side note side by side

- Eyebrow + verdict chip on one row, tighter title and lede, smaller section gaps, so "Watch it" starts
  higher. When the main column is ≥ 760px, The idea and the side note share a 60/40 grid (stacked when
  narrower). check:layout and check:lab assert the demo is above the fold at 1440×900 and that the two
  columns appear when the body is wide.

### 2026-12-02: US spelling; chapter side notes stay in the reading flow

- User-facing text and docs use US English (color, defense, analyze, center, factorization). Quoted paper
  titles and citations are unchanged. The CSS token `--v-grey` and a GLSL identifier are left as they are.
  `pnpm check:spelling` (also run by `check:lab`) greps for common UK spellings.
- Chapter `.side` notes are no longer floated at 1680px, which left a hole beside a 65ch paragraph and
  pushed “Watch it” down. They stay a full-width callout in the reading flow; check-lab asserts this at
  1024, 1280, 1440 and 1920 on Pollard’s rho.


### 2026-12-02: Weak keys C1–C4 live (every chapter is now live)

- C1 batch GCD: 1,600 toy keys, 80 from a generator drawing primes from a pool of 60. All 80 sharing keys found,
  0 good keys flagged; time grows with slope ≈2.1 for every pair vs ≈1.4 for the product/remainder tree.
- C2 p and q too close: “next prime after p” keys fall to Fermat in 1 step (60/60); with a 1,000-step budget
  half the keys survive from q − p ≈ 2^22, predicted 2^21.8 by (q − p)²/8√N. The FIPS 186-5 rule (reject
  |p − q| ≤ 2^(nlen/2 − 100), Appendix A.1.3) is quoted from the standard.
- C3 smooth p − 1: a key maker that builds p − 1 from primes ≤ 1,000 falls 99% at every bound; random 32-bit
  primes 10% / 38% / 65% at B = 10³ / 10⁴ / 10⁵ (ρ predicts 8% / 34% / 63%); safe primes 0%.
- C4 smooth numbers: 17 sieve counts (windows of 10⁵ just above 10⁶ … 10¹⁸, counts below 5 dropped as noise)
  against Dickman’s ρ(u); measured ÷ ρ median 0.90 (0.76 … 0.99) for B ≥ 1,000, 1.07 for B ≤ 100; just above
  10¹⁸, 0.14% are 10,000-smooth, as ρ(4.5) predicts.
- New lab-only glossary term: safe prime. check-lab now asserts no placeholder chapters remain.
- Privacy note (Sam): “Runs entirely in your browser” in the Lab footer and the primes credits bar (both
  builds), and a Privacy paragraph on About (local JS/WASM/Web Workers, no accounts/uploads/server processing,
  self-hosted fonts, two localStorage preferences, the 2018 page’s CDN jQuery). check-lab asserts every request
  stays on the site. The only fetches in the code load the site’s own .wasm files.
- README “Scope” section. Pre-publish audit: no secrets, credentials, .env or real keys tracked; local machine
  paths removed from docs; the pure-JS quadratic sieve and batch GCD now enforce the same < 2⁶⁴ cap as the engine.

### 2026-12-02: Methods B3–B6 live

- B3 p − 1: on 300 toy numbers (24-bit primes) stage 1 splits 39% / 73% / 92% at B = 10³ / 10⁴ / 10⁵;
  Dickman’s ρ predicts 36% / 72% / 91%.
- B4 toy quadratic sieve: factor base chips, relations, the GF(2) matrix and the square; 55/55 toy numbers
  (20–60 bits) factored. Log–log slope 0.20 vs rho 0.25 (noisy at toy sizes).
- B5 ECM: F_p curve picture with Hasse bound and #E; 44/44 factors found, slope against p 0.35 vs rho 0.50.
- B6 big picture: trial division 0.50 (theory ½), rho 0.23 (¼) on the same toy N; RSA-2048 theory rows.
- Chapter demos stop if their page is gone before the engine loads (no stray writes after navigating away).

### 2026-12-02: Graveyard A2–A5 live

- Rust engine gains a "lab" feature (`engine/src/lab.rs`: Pollard p − 1, Fermat, ECM, smooth counts), built into
  `lab/src/wasm/lab_engine.wasm`; the primes engine the GitHub Pages site ships is untouched.
- A2 last digits: N mod m tells ~0.0001 bits about p mod m (m = 6, 9, 10, 12, 30); a broken generator is caught at 2.00 bits.
- A3 ML: logistic regression on 105 features of N predicts p mod 3 at 49.9% (10/10 seeds inside the coin band);
  the planted-leak control reaches 100%.
- A4 √N: Fermat steps grow like (q − p)^2.01; one step below 2·N¼; random keys need ~10⁸ steps.
- A5 gaps: near 10⁹ the gap histogram is 0.041 from Hardy–Littlewood vs 0.151 from Cramér; next-gap guessing
  barely beats “always 6”; consecutive gaps correlate at −0.05 … −0.02.
- Shared chapter kit (`lab/src/pages/kit.ts`), pure methods (`lab/src/methods.ts`, `tests/methods.test.ts`),
  check-lab receipt and contrast checks for every live chapter.

### 2026-12-02: the primes explainer as a native Factoring Lab chapter; wide chapter pages; Further reading

- The explainer is now a mountable module (`app/src/primes/app.ts` + `markup.ts`, `mountPrimes()` → `unmount()`),
  shared by both builds. The GitHub Pages entry (`app/src/main.ts`) just mounts it standalone: same pages.yml,
  same build, pixel-identical on all 34 regression shots (desk/wide/phone × light/dark × six views).
- In the lab it is chapter A1 at `/chapters/primes/` inside the lab shell. The top bar is a shared shell plus a
  per-chapter action slot (`#chapter-actions`); A1 puts Story, Why this shape?, Lab, Glossary and More there,
  while the lab keeps one level select, the theme button and About. `/primes/` redirects (query + hash kept).
- Rail decision (docs/10 §9): in A1 the lab rail collapses to a 56px strip of chapter codes; » shows the full
  rail as an overlay drawer. Phones keep "☰ Chapters".
- Unmount releases everything: workers terminated, WebGL context lost, listeners via an AbortController,
  tooltips hidden, globals and body classes removed. check:lab drives seven home ↔ A1 (incl. 3-D) ↔ rho
  round trips and requires workers, live WebGL contexts and window/document listeners back at baseline.
- Chapter pages: ~65ch prose, wide figures, chart + receipt side by side, a sticky right column (On this page +
  Further reading) from 1280px, side notes in the margin from 1680px, capped at 1760px.
- Further reading on every chapter from one file (`lab/src/references.ts`: Wikipedia, MathWorld, OEIS, original
  papers by DOI). `tests/references.test.ts` checks coverage and URL form; `pnpm check:links` is the optional
  live check (78 links: 75 ok; ams.org 403s robots, gibney.de 500s, cr.yp.to times out: warnings only).
- Eight lab-only glossary terms (smooth number, Dickman ρ, p − 1, Fermat’s method, quadratic sieve, ECM,
  batch GCD, Brent) at all four levels; the Pages build does not include them (`tests/lab-glossary.test.ts`).
- Known: `scripts/explainer.mjs` (not part of the check suite) is stale since the Story gained Origins.

### 2026-12-02: M1 build

- Stack: Vite 8 + TypeScript (strict), no UI framework yet (Q3 is still open: Svelte vs React).
  Plain TypeScript kept M1 small and can move into either framework later.
- Rendering: one instanced WebGL2 draw for all marks (circles, hexes or squares with
  antialiasing). Pan/zoom uses d3-zoom; color scales use d3-scale-chromatic. Hover picking uses a
  uniform-grid spatial index.
- Compute: a Web Worker builds the whole scene (prime window, per-cell aggregation, positions) and
  transfers typed arrays. A new request cancels the in-flight one by restarting the worker. A
  second worker handles factorization, so hovering never waits behind a big sieve.
- Prime windows: exact sieve up to 4·10¹⁴. Above that, a presieve by primes ≤ 131,072 plus
  Miller–Rabin. That test is deterministic below 3.3·10²⁴, and above it the app labels results as
  probable primes. "Start at N" accepts expressions like `1e18` and `2^127-1`.
- Layouts: classic triangle (exact 2018 algorithm and geometry), apex-down, mirror-aligned
  (partners symmetric about the center), residue fan (r/y, which straightens the rays), wrap by
  modulus, and the Ulam spiral.
- Color modes: classic 2018, prime density (cividis), "why blank? gcd(r, y)", smallest prime
  factor, residue, and real − model residual.
- Measured in headless Chrome on the box (software WebGL), from `pnpm screenshot`:

  | view | total time |
  | --- | --- |
  | 50×76 | ~140 ms |
  | 300×100 (4.5 M integers) | ~120 ms |
  | 1000×100 (50 M integers, 499,500 marks) | ~1.7 s (sieve 1.4 s) |
  | 50×76 at N = 10¹² | ~45 ms |

- Bugs found by the smoke test and fixed: the hidden explainer overlay still captured clicks (CSS
  `display` overrode `hidden`), and the 2018 page requested `/favicon.ico` from the site root.
- Correction to docs/03 E10: at a large start N the blank set is not identical to the N = 1
  picture. Each row's pattern is rotated by N mod y, because the residues shift. The gcd rule and
  the r ↔ y − r symmetry (about a per-row axis) still hold.

### 2026-12-02: M2 engine, 3-D, Lab

- **Rust/WASM engine** (`engine/src/lib.rs`, plain C ABI, no wasm-bindgen, 30 KB). Odd-only segmented
  sieve up to 4·10¹⁴. Above that, a presieve by primes ≤ 131,072 and deterministic 64-bit
  Miller–Rabin in Montgomery form. Montgomery matters because u128 `%` is a slow libcall in
  WebAssembly; it made the Miller–Rabin path 3× faster. The worker loads the engine and falls back to
  the TypeScript sieve if it can't. Windows past 2⁶⁴ still use the TypeScript BigInt path.
- Bug found by the new tests and fixed: `isqrt` overflowed near 2⁶⁴ and looped forever in release
  WASM.
- **Rust toolchain on Sam's machine:** rustc/cargo 1.100.1, stable-x86_64-pc-windows-msvc. Added the
  `wasm32-unknown-unknown` target. wasm-pack and wasm-bindgen are not needed (plain C ABI). The MSVC
  linker (`link.exe`) is installed (VS Build Tools, MSVC 14.34) but not on PATH. *Correction (M5):* native
  builds work; `pnpm cli` finds vcvars64.bat via vswhere when `link.exe` is missing. WASM builds use rust-lld.
- Benchmark (`pnpm bench`, Node 24 on the box; both engines produce identical output):

  | case | TypeScript | Rust/WASM | speed-up |
  | --- | ---: | ---: | ---: |
  | classic 300 × 100 (4.5 M from 1) | 19 ms | 16 ms | 1.2× |
  | 1000 × 100 (50 M from 1) | 167 ms | 128 ms | 1.3× |
  | 10⁶ at 10¹² | 25 ms | 7 ms | 3.8× |
  | 10⁵ at 10¹⁵ (Miller–Rabin) | 183 ms | 19 ms | 9.5× |
  | 10⁵ at 10¹⁸ (Miller–Rabin) | 177 ms | 17 ms | 10.2× |

  The TypeScript odd-only sieve was already tight, so small windows gain little. The large-N path is
  where the speed-up shows. In the browser the 1000 × 100 view now draws in ~0.4 s in total (was 1.7 s).
- **3-D layouts:** cone (triangle rolled up, row y = ring, angle 2π·r/y), cylinder wrap mod m, and a
  tetrahedral stack. Rendering uses the instanced WebGL renderer with a depth buffer, depth fog, and
  CPU orthographic projection, so picking and the inspector work unchanged in 3-D. Controls: drag to
  orbit, shift-drag to pan, wheel to zoom, shift + arrows, spin button, and a "see-through" option
  that hides marks with no primes.
- **Lab** (top bar, or `#lab` in the URL). Each card runs in its own worker, and its verdict text
  comes from the numbers it gets:
  - E1/E11 predictive: at N = 10¹⁵ the learned 300-row triangle beat the gcd rule in 0 of 6 rows.
    Wheel hit rates match Mertens' theory (35.60% vs 35.76% after sieving to 997).
  - E3 spectrum: every top peak is a fraction a/q with q ≤ 30. Exact peak powers match the
    Ramanujan-sum prediction L·(δ·μ(q)/φ(q))² (1/2: 13,255 vs 13,255; 1/5: 831 vs 828).
  - E8 symmetry: fake primes (random survivors of a sieve by primes ≤ 331) keep the mirror
    (correlation 0.910 vs 0.915 for real primes).
  - E5/E6 gaps: twin, cousin, sexy and d = 30 pair counts within 0.9% of Hardy–Littlewood at 10¹².

### 2026-12-02: sync to Sam's machine, torus/pyramid, E2

- Synced commit 7fb1e9b to the local working copy (fast-forward, not pushed). `pnpm build:wasm` built the
  engine with Sam's Rust 1.100.1. 31/31 tests passed. The headless smoke test found no page errors,
  and the WASM engine was in use.
- `pnpm bench` on Sam's machine: 300 × 100 17 → 12 ms; 1000 × 100 144 → 78 ms; 10⁶ at 10¹²
  21 → 6 ms; 10⁵ at 10¹⁵ 148 → 14 ms (10.9×); 10⁵ at 10¹⁸ 173 → 15 ms (11.7×).
- Engine: the exact sieve now copies a precomputed pattern for 3, 5, 7, 11 and 13 instead of
  crossing those primes off. Profiling the 50 M window shows ~60 ms of sieving plus ~40 ms of
  allocating and copying the result out of WASM memory. Multi-threading or returning bit-packed
  results is the next lever.
- New 3-D layouts: torus (the mod-m cylinder with its ends joined) and a square pyramid.
- Lab E2/E7, residue race: at 2·10⁷ the classes 1 and 3 mod 4 are within 0.02% of each other,
  and 3 mod 4 leads at 100% of checkpoints (Chebyshev's bias).

### 2026-12-02: parallel engine, Lab complete, color-blind and touch passes

- **Engine:** the triangle's cell counts are now computed inside WASM (`pe_ppr_counts`), so the
  browser receives one u32 per cell (2 MB for 1000 × 100) instead of one byte per integer (50 MB).
  Triangles of 20 M+ integers are split into bands of rows with equal integer counts and sieved
  by a pool of helper workers (hardware threads − 1, at most 8). Each helper runs its own WASM
  instance, and the pool warms up in the background. The JS engine remains the fallback. Tests
  check that WASM, banded WASM and JS agree cell for cell at starts of 1, 10¹², 5·10¹⁴ and near
  2⁶⁴.
- 1000 × 100 in the browser (box, headless Chrome): ~200 ms total on first load, 65–100 ms on
  repeat, down from 1.7 s in M1.
- **Lab additions:**
  - E2 modulus scan: dead columns match 1 − φ(w)/w at every width up to 240. Live columns are
    more even than random (dispersion 0.13).
  - E4 fractal: real blanks and the gcd mask have the same box dimension (1.953) and lacunarity.
    Random primes without a sieve give 0.53.
  - E9 Ulam lines: six quadratics within 2% of Conjecture F, including Euler's
    4k² + 2k + 41 with C(f) = 6.65.
  - E11 information budget: residues mod 223,092,870 give 44% of the primality information at
    10¹².
  - E12 semiprimes: triangle features of N = p·q carry no information about p mod 7 (z ≤ 1.4).
    The positive control recovers 2.58 of 2.58 bits.

### Next

1. Native CLI (`engine` as a binary) and optional CUDA for Lab runs far beyond browser sizes
   (E7 Lemke Oliver–Soundararajan, E8 at 10⁸ cells). Pool for number layouts and Lab windows.
2. Level-of-detail tiles for more than 2 M marks. Compare modes (split and swipe between real,
   model and fake primes).
3. More layouts: Sacks, hex spiral, modulus scan, 3-D pyramid and cylinder (three.js).
4. UX-0 baseline screenshots of the live 2018 page. Color-blind simulation check. Touch pass.

### 2026-12-02: M5 parallel first draw, pooled Lab windows, native `ppr` runner

- **Faster first draw.** The scene worker compiles the WASM once and hands the compiled
  `WebAssembly.Module` to its helper workers (no second fetch or compile per helper). Jobs go through
  a work queue that only dispatches to helpers that have reported ready, and the scene worker sieves
  bands itself while helpers start. So a cold start never waits on a slow helper. Cell counts are
  aggregated inside WASM (`pe_ppr_counts`); window requests come back bit-packed (`pe_prime_bits`, 8×
  less to copy).
- **Helpers everywhere.** Triangle-family layouts use pooled cell counts. Number layouts (Ulam,
  cylinder, torus, pyramid, tetra) and the Lab's big windows prefetch their window through the pool,
  then run unchanged on the cached result (`PrefetchedEngine`).
- 1000 × 100 (50 M integers) in headless Chrome, `node scripts/first-draw.mjs <url> 7`, median of
  fresh pages:

  | machine | first draw (before → now) | repeat draw |
  | --- | ---: | ---: |
  | Sam's machine (20 threads, 1 + 8 workers) | 489 → 267 ms | 53 ms |
  | box (8 cores) | 282 → ~200 ms | ~90 ms |

  The first page in a fresh browser is slower (about 420 ms on Sam's machine) because Chrome is still
  warming up. A first draw is about sieve 80 + layout 35 ms; the rest is worker start-up and the first
  GPU upload.
- Triangle layout uses an spf lookup table and incremental residues (55 → 45 ms on the box).
- **Native runner `ppr`** (`engine/src/bin/ppr.rs`, std only, all cores): `pnpm cli <command>`.
  - `pi <start> <len>`: π over a window. π(10⁹) = 50,847,534 in 0.16 s (Sam's machine, 20 threads); 10¹⁰ integers at 10¹² in 3.0 s.
  - `triangle --rows R --density D [--start N]`: cells, primes, blank cells split into gcd vs chance.
  - `e8 --rows R --density D [--start N]`: the mirror-symmetry test at 10⁸ cells, in about 1 s.
  - `e7 --to X [--mod m]`: last-digit transitions of consecutive primes (Lemke Oliver–Soundararajan).
    To 10⁹, a repeated last digit happens in 17.9% of pairs, against 25% if independent; to 10¹⁰ it is
    18.5% (25 s, single thread).
  - `bench`. Every command takes `--threads` and `--json`.
- **E8 at 10⁸ cells** (the same on the box and on Sam's machine; on Sam's machine 10⁸ cells take 0.6 s and
  10⁹ cells at 10¹² take 6.3 s, residual −0.0001, z = −1.8): 14,142 rows × density 10, about 10⁹ integers, 30.4 M coprime mirror pairs.
  - The raw partner correlation (0.16 from 1) is the shared expectation.
  - From N = 1, after subtracting the gcd + PNT model, the residual is −0.012 (z ≈ −67). It shrinks as
    density grows: −0.008 at D = 12, −0.006 at D = 30, −0.003 at D = 60 and D = 210.
  - At N = 10¹² it is noise at every density: |z| ≤ 2 (−0.0004 at D = 10, +0.0005 at D = 210).
  - Reading: a small-n, finite-density effect (each cell holds only D integers, so small primes split
    unevenly between partners). It fades with N, so it is no handle on prime blocks at large N.
  - Open: scan the start N to measure how fast it decays, and fit it with a second-order model.
- CUDA: nvcc 13.0 is on Sam's machine, but the CPU runner already sieves 10⁹ in a quarter second, and the
  experiments are bound by memory and branches more than arithmetic. Left for later.

### 2026-12-02: M6 explainer — "patterned, but not predictable" (docs/08)

- **Spec first:** `docs/08-explainer-spec.md` covers audience and jobs, what we borrowed from overfit.bot, the
  levels, the story outline, the glossary/tooltip design, a UXcalibur Shape/Refine/Hone pass, and packets.
- **Glossary** (`app/src/edu/glossary.ts`): 32 terms, each at four reading levels with 1–2 sources. Every
  source URL was checked to load. The Granville PDF refused fetches, so it was dropped, and the 3Blue1Brown
  video turned out to be about Dirichlet's theorem, so it moved there.
- **Tooltips:**
  - One delegated Tippy.js instance covers every `.term` button, including Lab output that appears later.
  - A term opens on hover, focus or tap. The tooltip is interactive, so its source links can be clicked,
    and they are marked "(external)".
  - Esc closes the tooltip before anything else.
  - "Full entry" opens the Glossary panel at that term.
  - An auto-linker (`edu/link.ts`) marks the first mention of each term per paragraph. It skips headings,
    buttons, links, inputs, tables, SVG and code.
- **Reading level** (`edu/levels.ts`): Middle school, High school (the default), Undergrad and Researcher.
  - It is set from a top-bar `<select>`, stored in `localStorage`, and can be overridden with `?level=`.
    Changes are announced in a polite live region.
  - It rewords the explainer steps (`edu/explain.ts`), the story, the tooltips and the Lab. Each Lab card
    gets a plain question at school levels and an "In plain words" answer, with "The numbers" folded at
    school levels. A run that departs from earlier results says "Unexpected result" instead of the canned
    answer.
- **Story** (`edu/story.ts`, `edu/ui.ts`):
  - Eight chapters, each with an "In short", body text per level, Show me, Run it live, and a receipt with
    a verdict badge. The badges use an overfit.bot-style taxonomy, "How pattern ideas die": *Just
    divisibility*, *Fakes do it too*, *Real, already known*, *No leak*.
  - On wide screens the story docks beside the picture and the picture re-fits; on phones it is a bottom
    sheet.
  - Deep links `#story/n`, ← → keys, and focus moves to the chapter heading.
- **Tests:**
  - `tests/edu.test.ts` (13 tests): complete level text everywhere, unique ids and aliases, every alias is
    found, first mention only, word boundaries, longest alias wins, every chapter links a term at every
    level, and level persistence. 60 tests in total.
  - `scripts/explainer.mjs` (headless): default level; story Show me; tooltip with external links and
    `aria-describedby`; Esc order; the level changes the text and persists across reloads; all 8 chapters
    × 4 levels render with terms; the `#story/7` deep link; Run it live with level-aware verdict folding;
    the glossary via "Full entry"; and the phone bottom sheet with tap-to-open.

### 2026-12-02: viewport lock and sticky Lab header

- **Cause of the page scroll.** The top bar grew past the old assumed 59px once Story, Glossary and the
  reading-level switch were added (99px at 1280×800), while `.layout` was still `height: calc(100% - 59px)`.
  That already overflowed the window. On top of that, the left sidebar's content (especially the color list
  and the 3-D "Marks" hints) was taller than the panel, and without containment that overflow was added to
  `document.scrollingElement.scrollHeight` (~1488px in an 800px window). Focus/`scrollIntoView` could then
  actually move the document, which is what Sam's screenshot shows: top bar off-screen, picture in the upper
  half, empty dark space below, a page scrollbar, and the left sidebar scrolling too.
- **Fix.** `html`/`body` are a 100dvh flex column with `overflow: hidden`. The top bar is `flex: 0 0 auto`;
  `.layout` is `flex: 1; min-height: 0` (no more hard-coded 59px). Sidebars have `min-height: 0`,
  `overflow: auto` and `contain: layout paint`. The 760px layout no longer sets `height: auto` on the page.
  Focus uses `preventScroll`, and in-panel `scrollIntoView` uses `block: 'nearest'`.
- **Sticky modal headers.** Lab, Glossary and "Why this shape?" now have a `.drawer-head` outside the scroll
  container, so the title, subtitle and close button stay put. Story already worked this way.
- **Check:** `pnpm check:layout` (`scripts/layout-lock.mjs`) — at 1280×800 and 390×844, after every layout,
  Story, Lab, Glossary, a level change and a tooltip, `scrollHeight <= innerHeight` and `scrollY === 0`.
  After scrolling Lab/Glossary/Explain to the bottom, the close button stays visible and clickable.

### 2026-12-02: GitHub Pages deploy (docs/deploy.md)

- Production Vite `base` is `/primes/`; `pnpm dev` and unit tests stay at `/`. The new app is the
  site root; the 2018 app is at `/primes/legacy/`. The build writes `.nojekyll` and a `404.html`
  fallback (a copy of the app).
- `.github/workflows/pages.yml` runs on push to `master` and on `workflow_dispatch`: pnpm, Node 22,
  `pnpm test`, `pnpm build`, then the official `configure-pages` / `upload-pages-artifact` /
  `deploy-pages` actions. CI uses the committed `.wasm`, so it does not need Rust.
- Local check: `pnpm build && pnpm check:pages` serves `dist/` under `/primes/` and checks assets,
  the WASM engine, the Lab, the 404 fallback, and legacy.
- Going live is a one-time Settings → Pages → Source: GitHub Actions, then a push. This commit does
  not push and does not change any GitHub settings.
- The 2018 header credits are quoted verbatim in Story chapter 0, **Origins** (the same wording at
  every reading level, with the original Marek Gibney and Nova Spivack links). An **About** button
  sits next to “2018 version”, and a credits line under the top bar stays visible.

### 2026-12-02: edge-to-edge hex marks

- Sam's feedback: the Hexes option looked like spaced circles, not a tiling. The marks were
  regular-ish pointy hexes drawn inside a square of side `cell` with a 6% gap, while the triangle's
  row pitch stayed at the 2018 value of `0.89 × cell`. Neighbors therefore never shared an edge.
- **Hex** is now a true pointy-top honeycomb on the triangle's half-offset rows: column pitch = hex
  width, row pitch = √3/2 × cell (replacing 0.89), and hexes sized so neighbors share an edge with
  a 1% hairline for antialiasing. Pointy-top is the orientation that tiles those horizontal rows
  (neighbors in a row share a vertical edge). A brief flat-top option was tried and dropped; the
  control is just Hex, Circles and Squares. URLs that still say `hex-flat` or `hex-pointy` load as Hex.
- Hover, hit-testing, zoom-to-fit and PNG export follow the new geometry. Switching into or out of
  hex mode repacks positions without re-sieving. Circles and squares are unchanged.


### 2026-12-02: Factoring Lab FL-1 (docs/09-factoring-lab-spec.md)

- **Structure:** one repo, two build targets. GitHub Pages keeps the primes app as is; `build:lab`
  builds a new shell (`lab/`, `vite.lab.config.ts`) at `/` plus the same primes app at `/primes/`
  (`VITE_SITE=lab`) into `dist-lab/`, served by a static-assets Cloudflare Worker (`wrangler.jsonc`).
  COOP/COEP via `lab/public/_headers`, removed under `/primes/legacy/`. Not deployed; deploy steps in
  `docs/deploy.md`.
- **Engine:** `engine/src/factor.rs` adds trial division (6k ± 1 wheel), Pollard's rho (Floyd), a rho trace
  and a full factorizer, behind a C ABI (`pe_trial`, `pe_rho`, `pe_rho_trace`, `pe_factorize`).
  14 Rust tests. The `.wasm` is rebuilt (42.5 kB).
- **Chapters:** B1 trial division and B2 Pollard's rho are live, each with a live-measured log-log scaling
  race (seed 2026, 10 samples per size): trial slope 1.00 (divisions ≈ p/3, measured 0.335), rho slope 0.49.
  A1 is the primes explainer itself. The other 12 chapters are planned pages with their milestone.
  Four new glossary terms (trial division, Pollard rho, birthday paradox, Floyd).
- **Links from the primes app:** gold "Factoring Lab ↗" button in the top bar, a callout in the RSA and final
  Story chapters. In the lab build the button reads "← Factoring Lab" and stays in the tab.
- **Top bar:** one row at every width from 761px up. The primary actions (Story, Why this shape?, Lab,
  Glossary, reading level, Factoring Lab) stay visible; Copy link, Save PNG, 2018 version and About moved into a
  **More** menu (Esc closes it, arrows move). The tagline hides under 1240px, the brand text under 1000px, and
  "Why this shape?" shortens to "Why?". `pnpm check:topbar` checks 13 widths, with and without the Story
  sheet open, that the Factoring Lab link is never covered, and the menu.
- **Tests:** 89 (17 new in `tests/factoring.test.ts`). Browser checks: `check:pages`, `check:layout`,
  `check:topbar`, `check:lab`. `check:explainer` is stale since the Origins chapter was added (it assumes
  chapter 1 is first) and was not touched.
- **Next (FL-2):** Pollard p − 1 and the smooth-number weak keys.

### 2026-12-02: design language + UXCalibur pass (docs/10-design-language.md)

- Shared tokens in `app/src/design/tokens.css` (palette, three AA inks, teal/gold signals, blue focus ring, type
  scale, 4px spacing, two motion speeds), loaded by both the primes app and Factoring Lab. Bundled OFL fonts
  (Inter, Inter Tight, Newsreader, JetBrains Mono) from `@fontsource-variable`. Inspired by Mnemos’s design notes;
  nothing copied from it.
- Lab: new hero with an engraved ρ figure and tally plate, tonal chapter cards, figure captions, chapter rail
  drawer on phones. Primes app: tonal buttons and inputs, dark tooltips, serif Story titles, quieter receipts,
  inline Run buttons on Lab cards, solid controls over the picture, mark beside the actions on phones, inspector
  steps aside while the Story is open at 1101–1599px. The canvas color modes (classic 2018 included) are unchanged.
- UXCalibur findings and fixes: 14, in docs/10 §3. Tests 138 (46 new contrast pairs + token checks).
  `check:lab` gained phone and keyboard passes. Before/after: `scripts/design-shots.mjs`.

### 2026-12-02: light theme (default) + refinement pass (docs/10 §6)

- Light is now the default; Light / Dark / System toggle in both top bars, stored in `localStorage['fl-theme']`
  and shared live between the Lab and `/primes/` (same origin); inline `<head>` script, so no flash.
  Canvas/WebGL background and color modes, legends, charts, tooltips, rho figure and Lab cards follow the theme;
  classic 2018 stays on white.
- Crisper: tighter type scale and line-heights, 4/8 spacing, smaller radii, 1px hairlines and small shadows on
  light, tabular numerals, `crispEdges` chart axes, one-device-pixel mark edges at hi-DPI.
- UXCalibur findings 15-23 in docs/10 §6, including the `.ext-hint` opacity contrast fix found by the new
  on-screen contrast scan (`scripts/lib/contrast-scan.mjs`, used by `check:layout` and `check:lab` in both themes).
- Tests 248 (both themes' contrast and color-blind checks, `tests/theme.test.ts`).

### 2026-12-02: type locked to Source Serif 4 + Plus Jakarta Sans (docs/10 §7)

- Sam picked pairing C from the live Type preview. Source Serif 4 (headings, Story, display) + Plus Jakarta
  Sans (UI) is now the only pairing, with JetBrains Mono kept for tabular numerals. Parchment warmth and
  warm-tinted shadows stay.
- The Aa Type switcher, `fl-type` persistence, the `<head>` script bits, and the unused Fraunces / Instrument
  Sans / Cormorant / Manrope packages are removed. A leftover `fl-type` value in storage is ignored (not read
  or cleared).

### 2026-12-02: parchment + type preview (docs/10 §7)

- Temporary Type switcher (Aa, next to the theme toggle) to compare three self-hosted OFL pairings live:
  Fraunces + Instrument Sans (default), Cormorant Garamond + Manrope, Source Serif 4 + Plus Jakarta Sans.
  Stored in `localStorage['fl-type']`, applied before first paint, shared on the same origin. Easy to remove
  once a pairing is picked (`type-preview.ts` is marked TEMPORARY).
- Parchment light theme (floor `#f7f1e6`, lighter cards, warm inks, gold-brown accents, warm-tinted shadows,
  a whisper of paper grain). Dark theme slightly warmed. Canvas, charts and tooltips follow; classic 2018
  stays on white.
