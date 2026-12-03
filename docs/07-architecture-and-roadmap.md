# 07: Architecture and roadmap

## 1. Proposed stack

| concern | choice | why |
| --- | --- | --- |
| App shell | **Vite + TypeScript (strict)**, Svelte 5 *or* React 19 (see open question Q3) | fast dev, static build deployable to GitHub Pages like today |
| 2-D rendering | WebGL2 instancing via **regl** (or PixiJS v8) | millions of marks at 60 fps |
| 3-D | **three.js** (InstancedMesh, OrbitControls) | pyramids, cylinders, tori |
| Charts, axes, zoom, brush, legends | **D3** (d3-scale, d3-zoom, d3-brush, d3-axis) | best-in-class for the analytic overlays |
| Compute | **Rust → WASM** (`wasm-bindgen`, SIMD) in a Web Worker pool (Comlink) | segmented sieve, MR/BPSW, aggregations off the UI thread |
| Big integers | JS `BigInt` for I/O; Rust `ibig`/`num-bigint` in WASM | arbitrary-N windows |
| Native/GPU | Rust CLI (`rayon`, optional `primesieve` FFI) + CUDA via `cudarc` | E1/E5/E7 sweeps at 10¹⁰⁺ |
| Research | Python 3.11 (`analysis/`), NumPy, SymPy, matplotlib, later `primesieve`, `gmpy2`, CuPy | quick experiments, golden reference |
| Tests | Vitest (TS), `cargo test` + proptest, Playwright (visual + journeys), pytest (analysis) | golden-grid and journey checks |
| Package manager | pnpm (matches Sam's workspace) | — |

## 2. Repository layout (target)

```
primes/
  app/                 Vite app (src/stage, src/layouts, src/channels, src/ui, src/workers)
  engine/              Rust crate: sieve, primality, factor, layouts, aggregate, models
    engine-wasm/       wasm-bindgen wrapper
    engine-cli/        native CLI (+ optional cuda feature)
  analysis/            Python reference + experiments (exists now: FF-1 scripts and outputs)
  docs/                these docs (+ progress.md, ux/baseline/ later)
  legacy/              the original index.html/js/css, kept runnable for comparison
```

The HTML5-Boilerplate leftovers (`doc/`, `.htaccess`, unused jQuery/Modernizr) move to
`legacy/` or are dropped in M1, after the legacy page is confirmed to still run.

## 3. Milestones

| milestone | scope | done when |
| --- | --- | --- |
| **M0 (FF-1)** | clone, read, verify, docs | ✔ done and committed; see progress.md |
| **M1 Foundation** | repo restructure, Vite app, legacy page preserved, TS port of PPR model with golden test vs Python, WebGL stage rendering Classic triangle, URL state | Classic 50×76 and 300×100 identical to golden; 300×100 renders < 300 ms (TS sieve) |
| **M2 Engine** | Rust/WASM segmented sieve + workers, MR/BPSW, factorization on hover, jump-to-N up to 2⁶⁴ then BigInt | budgets in doc 05 met; π(x) checks pass |
| **M3 Explore** | layouts: ppr, ppr-centered, ppr-residue, wrap, wrap-scan, ulam, sacks, hex-spiral; channels: prime, spf, Ω, μ, residue, gap; palettes + legends; inspector (UX-1…UX-3) | each layout has an inverse/picking test; a11y keyboard pass |
| **M4 Explain** | model overlays (flat, wheel(p), gcd, sieve+gcd, fake primes), residual view, compare modes, 6-step tour (UX-4) | every tour step URL-reproducible; residual view matches Python R² |
| **M5 3-D** | pyramid-3d, cylinder-3d, torus (two moduli), orbit/slice | 1 M instances ≥ 30 fps on Sam's GPU |
| **M6 Lab** | experiments E1–E12 in Python/Rust with manifests; Lab cards (UX-5); native CLI; CUDA kernels for sweeps | E1, E2, E5, E8 results published with CIs |
| **M7 Polish & ship** | responsive/touch, export/share (UX-6), performance pass, GitHub Pages deploy (on Sam's go-ahead) | Playwright journeys green; Lighthouse a11y ≥ 95 |

## 4. Success criteria

1. **Faithful:** the classic view reproduces the 2018 app exactly (golden counts).
2. **Fast:** doc 05 budgets met; UI never blocks.
3. **Explanatory:** a first-time visitor can say what a cell is and why cells are blank after the
   tour (to be checked with real people later — a prediction until then).
4. **Rigorous:** every "pattern" claim in the app is backed by an experiment with a baseline,
   CI and reproducible manifest; E1 answers the prediction question at 10¹⁸ and a 256-bit window.
5. **Expansive:** ≥ 8 layouts (incl. 3-D), ≥ 8 channels, model overlays and compare modes.

## 4b. Next phase: Factoring Lab (FL-1 … FL-5)

The primes explainer is finished as a product and stays on GitHub Pages. The next phase grows it
into **Factoring Lab** at factoringlab.dev, a second build target in this repo that contains the
primes explainer as a chapter plus a graveyard of factoring ideas, the methods that do work with
scaling charts, and weak-key attacks on toy keys. Full spec, information architecture, deploy plan
and milestones: [09-factoring-lab-spec.md](09-factoring-lab-spec.md).

| Milestone | Scope |
| --- | --- |
| FL-1 | Shell + navigation, primes chapter at `/primes/`, cross-links, Wrangler config with COOP/COEP, trial division and Pollard's rho (Rust/WASM) |
| FL-2 | Digit patterns, Fermat / close primes, Pollard p − 1 / smooth p − 1, smooth-number density |
| FL-3 | ML p mod k harness, prime gaps vs Cramér/Hardy–Littlewood, batch GCD |
| FL-4 | Toy quadratic sieve, ECM, the big scaling picture, >64-bit arithmetic |
| FL-5 | WASM threads (cross-origin isolated), polish, CI deploy |

## 5. Risks

- *Expectation risk:* the honest answer to "can it predict primes / help with RSA" is very likely
  "no beyond a sieve" (doc 02). Mitigation: make the app valuable as an instrument and explainer;
  keep E1 as an open, fair test.
- *Scope risk:* many layouts × channels. Mitigation: shared Layout/Channel interfaces; ship M1–M4
  before 3-D and Lab.
- *Toolchain:* Rust not installed on Sam's machine; WASM build adds CI complexity. Mitigation: M1
  ships a TypeScript sieve so the app works before M2.
- *GitHub Pages limits:* no COOP/COEP headers → no SharedArrayBuffer by default (doc 05). Factoring
  Lab on Cloudflare sets them (doc 09), so threads land there first; the Pages app keeps workers.

## Open questions

- **Q1** The workspace `AGENTS.md` says to commit after each batch; this phase was instructed not
  to commit. Should FF-1 docs + analysis be committed now (no push), and should future phases
  auto-commit per the workspace rule?
- **Q2** Keep the name "Parallax Primes Redux", or rename for the new app (e.g. "Parallax Primes")?
  And should the 2018 page stay live at the same URL (`legacy/`)?
- **Q3** UI framework preference: Svelte 5 (lean, great for canvas apps) or React 19 (larger
  ecosystem, `@react-three/fiber`)? Default if no preference: Svelte 5.
- **Q4** OK to install the Rust toolchain (rustup + `wasm-pack`) on your machine for M2, and to use
  the RTX 4000 Ada/CUDA 13 for the native lab sweeps?
- **Q5** Is "inverted triangle" meant as the current apex-up drawing (as rendered today) or do you
  want an apex-down variant as well? (Both are cheap; spec has `ppr` and `ppr-inverted`.)
- **Q6** Is the Gibney/Spivack "parallax compression" post's specific claim something you want
  reproduced and tested as its own experiment (FF-1 analyzed this repo's algorithm only; Gibney's original
  and the Spivack post were not reviewed and may lay numbers out differently)?
- **Q7** Deployment: keep GitHub Pages under `acmegeek/primes`, and only deploy when you say so?
