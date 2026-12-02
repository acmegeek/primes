# 04: Visualization spec

Goal: one fast, explorable canvas that can show **any layout of any window of integers** with
**any per-number or per-cell channel**, lets you **hover any number to see its factorisation**,
and can **compare** real primes against models side by side. The classic PPR triangle is one
preset, reproduced exactly.

## 1. Core abstractions

```
Window   = integers [N, N + L)            N up to 2^64 natively, arbitrary via BigInt
Layout   = f(index) -> position (2-D or 3-D) + grouping into cells
Cell     = group of integers rendered as one mark (PPR: a column of D numbers; most layouts: 1 number)
Channel  = per-number value (isPrime, spf, Ω, ω, μ, φ(n)/n, gap to next prime, residue mod m, …)
Aggregate= per-cell reduction of a channel (ratio, count, mean, max, entropy)
Palette  = mapping aggregate -> colour (Classic PPR, viridis, cividis, diverging residual, categorical residue)
Model    = expected value per cell (flat, wheel(p), gcd, sieve+gcd, Hardy–Littlewood, fake-prime sample)
View     = Layout × Channel × Aggregate × Palette  (optionally  Real vs Model  or  Real − Model)
```

All views share one URL-serialisable state object (`?layout=ppr&rows=300&density=100&channel=prime&palette=classic&compare=gcd`).

## 2. Layouts

| id | name | mapping | why it's interesting |
| --- | --- | --- | --- |
| `ppr` | **Classic PPR triangle** | row y = block of D·y ints, cell = column (exact legacy algorithm) | Sam's original; Euclid's orchard in perspective |
| `ppr-inverted` | PPR, apex down | same, flipped | Sam's "inverted triangle" wording; aesthetics |
| `ppr-centred` | PPR, residue-centred | shift each row by ½ cell so the mirror axis is the centre | makes the r↔y−r symmetry exact on screen; residue 0 cell moved to a margin |
| `ppr-residue` | PPR in residue coordinates | x axis = r/y ∈ [0,1), y axis = row | straightens the rays into vertical lines (Farey fractions) — the "aha" view |
| `wrap` | Cylinder wrap by modulus m | n → (n mod m, ⌊n/m⌋); 3-D: wrap onto a cylinder of circumference m | wheel columns; animate m (modulus scan) |
| `wrap-scan` | Modulus scan | stack wraps for m = 2..M | the "parallax" directly |
| `ulam` | Ulam square spiral | standard | quadratic diagonals (Conjecture F) |
| `sacks` | Sacks spiral | r = √n, θ = 2π√n | polynomial curves |
| `hex-spiral` | Hexagonal spiral | hex lattice spiral | tri/hex stacking like PPR circles |
| `tri-numbers` | Triangular-number rows | row k holds k consecutive ints (Klauber-like) | compare with PPR's variable-step columns |
| `pyramid-3d` | Tetrahedral / square-pyramid 3-D | layer k is a triangle/square of k(k+1)/2 or k² ints; or PPR rows stacked by D | 3-D analogue of the triangle |
| `cylinder-3d` | 3-D cylinder / torus | wrap mod m around, then mod m₂ along a torus | two moduli at once (CRT made visible) |
| `phyllotaxis` | Fibonacci/golden-angle spiral | θ = n·137.5° | control: irrational stride → no residue lines |
| `gap-strip` | Gap waterfall | x = n, y = gap to next prime | gaps, jumping champions |

Every layout implements `positions(window) -> Float32Array` and `cellOf(index)` on the worker so
rendering stays O(cells) on the GPU.

## 3. Channels and palettes

- **Primality**: prime / composite; per-cell prime ratio (Classic PPR default).
- **Smallest prime factor (spf)**: categorical colours for 2, 3, 5, 7, 11, 13, ≥17, prime. Shows the
  sieve layers directly — the single most explanatory channel for this pattern.
- **Ω(n)/ω(n)** (number of prime factors with/without multiplicity), **μ(n)** (Möbius), **φ(n)/n**,
  **smoothness** (largest prime factor ≤ B), **gap to next prime**, **twin/cousin/sexy membership**,
  **residue n mod m** (categorical, cyclic palette), **gcd(r, y)** for PPR cells.
- **Model channels**: expected count under any Model; **residual z-score** `(real − model)/√model`
  with a diverging palette (grey = noise). Toggle "explain" peels layers: flat → wheel(2) → wheel(6)
  → wheel(30) → gcd → real, animating which cells each layer kills.
- Palettes: Classic PPR (legacy formula, clamped explicitly), viridis/cividis (perceptual,
  colour-blind safe, default for new views), diverging (residuals), categorical (spf/residues).
  Always show a legend with the numeric scale and a "what does colour mean here" sentence.

## 4. Interaction

- **Pan/zoom** (D3-zoom semantics on a WebGL canvas): wheel/pinch, drag, double-click to zoom,
  `0` to reset; level-of-detail switches from per-cell marks to aggregated tiles when cells < 1 px.
- **Hover** a cell: tooltip with row/column, residue r mod y, gcd(r, y), count/D, expected count,
  z-score. **Hover a single number** (number-level layouts or inspector list): n, prime?, full
  factorisation (BigInt Pollard-rho for n > 2⁶⁴, async), spf, Ω, μ, next/prev prime, gap.
- **Click** pins a cell into the **Inspector** panel: list of its D numbers with factorisations,
  sparkline of primes, mirror cell link ("jump to y−2−x"), "show this residue class across rows".
- **Brush** a region to get aggregate stats and a histogram; **lasso** cells to compare.
- **Jump to N**: type any integer (e.g. `1e18`, `2^127-1`, a 300-digit number); the window
  re-centres; the layout's blank mask is unchanged and only density shifts (doc 03 E10).
- **Compare modes**: split (A | B), swipe/slider, difference, blink; A/B can be Real, any Model, or a
  fake-prime sample ("spot the real one" game).
- **Animate** parameters: D, m (modulus scan), N (fly up the number line), sieve depth p.
- **3-D**: orbit controls, layer slicing, explode layers, click-through to the 2-D cell.
- **Export**: PNG/SVG (SVG only below ~50 k marks), CSV of cells, JSON manifest of the view;
  copy-link with full state.

## 5. Rendering stack

- **Canvas/WebGL2 instanced rendering** via `regl` (or PixiJS v8) for 2-D: one instanced draw of
  circles/hexes with per-instance colour; 1–10 M marks at 60 fps on Sam's RTX 4000 Ada.
- **three.js** (InstancedMesh, or `@react-three/fiber` if React is chosen) for 3-D layouts.
- **D3** for scales, axes, legends, zoom behaviour, brushes and small multiples/charts (histograms,
  spectra, gap plots) rendered as SVG overlays — D3 where it shines, not for millions of marks.
- **WebGPU** path (optional, later) for compute-shader aggregation (per-cell counts straight from a
  bitset on the GPU).
- Picking: GPU colour-ID picking or a CPU spatial index (layout inverse function where analytic —
  PPR, wrap, Ulam all have O(1) inverses).

## 6. Classic preset acceptance

- `ppr` with rows=50, density=76 reproduces every cell's count of `analysis/ppr_model.py` exactly
  and its colours with the legacy formula; screenshots `PPR-22-100.png` etc. are reproducible with
  the same parameters.
- Default landing view: Classic 50×76, then a one-click "Why does it look like this?" tour (doc 06).
