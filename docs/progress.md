# Progress log

Status values: **Not started**, **In progress**, **Needs review** (built and self-checked, not yet
reviewed by Sam or tested with real users), **Verified** (acceptance evidence recorded).

## Milestones

| milestone | status | evidence |
| --- | --- | --- |
| M0: clone, verify, docs | Verified | `analysis/out/*.json`, docs 01–07 |
| M1: foundation (app shell, legacy preserved, TS port + golden test, WebGL stage, URL state) | Needs review | `pnpm test` (17 passing), `pnpm build`, `scripts/screenshot.mjs` |
| M2: engine (Rust → WASM, bit-packed segmented sieve) | Not started | TS engine in place with the same interface (`primeWindow`) |
| M3: explore (more layouts and channels, a11y pass) | In progress | 6 layouts, 6 colour modes so far |
| M4: explain (model overlays, compare modes, full tour) | In progress | gcd overlay, residual view, 5-step explainer |
| M5: 3-D | Not started | |
| M6: lab (experiments E1–E12, CLI, CUDA) | Not started | |
| M7: polish and ship | Not started | deployment only on Sam's go-ahead |

## UX packets (from 06-ux-plan.md)

| id | status | notes |
| --- | --- | --- |
| UX-0 baseline capture | Not started | The live 2018 page was not walked in a browser. `legacy/` runs locally for comparison |
| UX-1 explore shell | Needs review | Classic 50×76 renders on load, golden counts match, every setting round-trips through the URL |
| UX-2 inspector and factorisation | Needs review | Correct row/cell labels (fixes C1), residue, gcd verdict, mirror partner, number list, factorisation, prev/next prime |
| UX-3 legend, palettes, a11y | In progress | Legend always visible. Keyboard navigation (arrows, Enter, Esc, +/−, 0). Labelled inputs and inline validation. Colour-blind check not yet recorded |
| UX-4 explain tour | In progress | 5-step explainer drawer, each step switches the live view. No scrollytelling yet |
| UX-5 lab cards | Not started | |
| UX-6 responsive and export | In progress | PNG export, copy link, breakpoints at 1100/760 px. Not yet checked on touch |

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

### Next

1. M2: bit-packed segmented sieve, then Rust → WASM (Rust isn't installed on Sam's machine; the
   box has rustc 1.85). Target: 1000×100 in under 300 ms.
2. Level-of-detail tiles for more than 2 M marks. Compare modes (split and swipe between real,
   model and fake primes).
3. More layouts: Sacks, hex spiral, modulus scan, 3-D pyramid and cylinder (three.js).
4. UX-0 baseline screenshots of the live 2018 page. Colour-blind simulation check. Touch pass.
