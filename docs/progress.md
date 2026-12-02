# Progress log

Status values: **Not started**, **In progress**, **Needs review** (built and self-checked, not yet
reviewed by Sam or tested with real users), **Verified** (acceptance evidence recorded).

## Milestones

| milestone | status | evidence |
| --- | --- | --- |
| M0: clone, verify, docs | Verified | `analysis/out/*.json`, docs 01–07 |
| M1: foundation (app shell, legacy preserved, TS port + golden test, WebGL stage, URL state) | Needs review | `pnpm test` (17 passing), `pnpm build`, `scripts/screenshot.mjs` |
| M2: engine (Rust → WASM, parallel) | Needs review | `engine/` (8 Rust tests), `tests/wasm-lab.test.ts` (WASM = TS bit for bit, 0 → 2⁶⁴), `pnpm bench`. Bit-packing not done yet |
| M3: explore (more layouts and channels, a11y pass) | In progress | 6 layouts, 6 colour modes so far |
| M4: explain (model overlays, compare modes, full tour) | In progress | gcd overlay, residual view, 5-step explainer |
| M5: 3-D | Needs review | Cone, cylinder, torus, square pyramid and tetrahedral stack; orbit camera on the same WebGL renderer (no three.js needed) |
| M6: lab (experiments E1–E12, CLI, CUDA) | In progress | In-app Lab with E1, E2, E3, E4, E5/E6, E7, E8, E9, E11, E12 and an engine benchmark (E10 is the “Same at 10¹²” preset). CLI and CUDA not started |
| M7: polish and ship | Not started | deployment only on Sam's go-ahead |

## UX packets (from 06-ux-plan.md)

| id | status | notes |
| --- | --- | --- |
| UX-0 baseline capture | Not started | The live 2018 page was not walked in a browser. `legacy/` runs locally for comparison |
| UX-1 explore shell | Needs review | Classic 50×76 renders on load, golden counts match, every setting round-trips through the URL |
| UX-2 inspector and factorisation | Needs review | Correct row/cell labels (fixes C1), residue, gcd verdict, mirror partner, number list, factorisation, prev/next prime |
| UX-3 legend, palettes, a11y | Needs review | Legend always visible. Keyboard navigation (arrows, Enter, Esc, +/−, 0). Labelled inputs and inline validation. Colour-blind check automated (`tests/colorblind.test.ts`): every legend passes ΔE ≥ 8 under protan/deutan/tritan simulation except the deliberately preserved 2018 palette (protan only), whose hint now points to Prime density |
| UX-4 explain tour | In progress | 5-step explainer drawer, each step switches the live view. No scrollytelling yet |
| UX-5 lab cards | Needs review | Five cards: question, inputs, Run, D3 chart, verdict computed from the result |
| UX-6 responsive and export | Needs review | PNG export, copy link, breakpoints. Touch pass automated in `pnpm screenshot` (390×844 phone: tap pins the right cell, one-finger drag orbits 3-D, two fingers pinch-zoom); legend trimmed to swatches on phones. Not yet tried on a real device |

## Notes

### 2026-12-02: M1 build

- Stack: Vite 8 + TypeScript (strict), no UI framework yet (Q3 is still open: Svelte vs React).
  Plain TypeScript kept M1 small and can move into either framework later.
- Rendering: one instanced WebGL2 draw for all marks (circles, hexes or squares with
  antialiasing). Pan/zoom uses d3-zoom; colour scales use d3-scale-chromatic. Hover picking uses a
  uniform-grid spatial index.
- Compute: a Web Worker builds the whole scene (prime window, per-cell aggregation, positions) and
  transfers typed arrays. A new request cancels the in-flight one by restarting the worker. A
  second worker handles factorisation, so hovering never waits behind a big sieve.
- Prime windows: exact sieve up to 4·10¹⁴. Above that, a presieve by primes ≤ 131,072 plus
  Miller–Rabin. That test is deterministic below 3.3·10²⁴, and above it the app labels results as
  probable primes. "Start at N" accepts expressions like `1e18` and `2^127-1`.
- Layouts: classic triangle (exact 2018 algorithm and geometry), apex-down, mirror-aligned
  (partners symmetric about the centre), residue fan (r/y, which straightens the rays), wrap by
  modulus, and the Ulam spiral.
- Colour modes: classic 2018, prime density (cividis), "why blank? gcd(r, y)", smallest prime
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
  linker (`link.exe`) is not on PATH, which only affects native builds (`pnpm test:engine`). WASM
  builds use rust-lld.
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

- Synced commit 7fb1e9b to `Z:\workspace\primes` (fast-forward, not pushed). `pnpm build:wasm` built the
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

### 2026-12-02: parallel engine, Lab complete, colour-blind and touch passes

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
4. UX-0 baseline screenshots of the live 2018 page. Colour-blind simulation check. Touch pass.
