# Parallax Primes: working docs

These documents are the plan for turning **Parallax Primes Redux** (PPR) into a fast, deep and honest
instrument for exploring the pattern it draws. They were written before any rewrite began
(phase FF-1: clone, read, verify and plan). The M1 rebuild has since started; see [progress.md](progress.md).

## TL;DR: what the pattern is (verified)

The verification scripts are in [`../analysis/`](../analysis/) and their outputs are in
[`../analysis/out/`](../analysis/out/).

1. **What a cell is.** Row `y` holds `y` cells. It covers the next `D·y` consecutive integers
   (`D` = *Cell Density*), written as a table with `y` columns. Cell `x` is column `x`: the
   arithmetic progression `S+x, S+x+y, …, S+x+(D−1)y`, where `S = 1 + D·y(y−1)/2`. The cell's
   colour is the fraction of those `D` numbers that are prime.
2. **Every blank cell is a column whose numbers share a factor with the row length `y`.** Every
   number in column `x` has the same remainder `r` mod `y`. If `gcd(r, y) > 1`, the whole column is
   composite. That rule accounts for **100% of blank cells** at 50×76 and **99.99%** at 300×100. The
   few remaining blanks are columns that are coprime to `y` but happened to draw zero primes (2 of
   17,534 at 300×100). The blank pattern does not depend on the primes at all.
3. **The near-symmetry is the identity `gcd(r, y) = gcd(y − r, y)`.** With an even Cell Density,
   every row starts at remainder 1, so cell `x` has remainder `x + 1`. Cell `x` therefore mirrors
   cell `y − 2 − x`, not `y − 1 − x`. The mirror axis is a straight vertical line **half a cell
   left of the triangle's centre**. The rightmost cell of every row (remainder 0) has no partner and
   is always blank. Under the correct mirror, blank cells agree **100%** (50×76) and **99.99%**
   (300×100). Prime counts in mirrored cells correlate at r = 0.92–0.94. Random "fake primes" give
   the same correlation (0.9248 real vs 0.9248 ± 0.0004 fake). The colour differences are
   therefore sampling noise, which is why the symmetry is only *near*.
4. **The motifs are the gcd table (Euclid's orchard) seen in perspective.** About 61% of cells are
   lit (60.9% at 300 rows, 60.8% at 1,000 rows), matching the probability that two random integers
   are coprime, 6/π² = 60.79%. Rays from the apex at rational slopes, triangular lattices for each
   small prime, and the self-similar "fractal" look all come from divisibility. Rows where `y` is
   prime look like nearly solid pink stripes. Highly composite rows (30, 60, 210…) are mostly blank,
   and their surviving cells are brighter: row brightness tracks `y/φ(y)` with r = 0.89.
5. **A sieve of tiny primes reproduces most of the picture.** A sieve using only primes ≤ 7 gives
   R² = 0.91 (50×76) / 0.87 (300×100) and explains 95% of blanks. With primes ≤ 31 it reaches
   R² = 0.96 / 0.92 and 99% of blanks. The `gcd(column, y)` rule plus the prime number theorem gives
   R² = 0.95 / 0.93 and 100% of blanks. What remains has the statistics of random noise.
6. **Prediction at large N:** a per-cell "learned pattern" taken from the picture predicted prime
   counts in blocks starting at 10⁹–10¹⁸ **worse** than the plain wheel/gcd rule in 23 of 24 tests
   (total squared error 32,014 vs 18,461). The best you can do with residues is the classic wheel
   sieve. At N = 10¹⁸, sieving by primes ≤ 997 makes 29.5% of the surviving candidates prime, and
   theory predicts 29.8%.

**Bottom line:** the picture is a beautiful and exact picture of *divisibility*. It is not a hidden
law of the primes. That is still worth building: the app can become the clearest interactive
explanation of sieves, the prime number theorem, Dirichlet's theorem and Hardy–Littlewood we know of.
It can also serve as a rigorous test bench where any claimed pattern has to beat the sieve baseline.
See [02](02-what-the-pattern-is.md) for the full argument and its limits.

## Documents

| File | What it covers |
| --- | --- |
| [01-current-app.md](01-current-app.md) | The existing app: exact algorithm, colour rule, geometry, code issues, and what to keep |
| [02-what-the-pattern-is.md](02-what-the-pattern-is.md) | Verified mathematics of the pattern: gcd structure, symmetry, sieves, null models, prediction limits, and the RSA question |
| [03-research-questions-and-experiments.md](03-research-questions-and-experiments.md) | Falsifiable experiments with protocols, metrics and pass/fail criteria |
| [04-visualization-spec.md](04-visualization-spec.md) | The new renderer: layouts (triangle, hex, spiral, Ulam, Sacks, cylinder, 3D), colour channels, interactions, and compare modes |
| [05-performance.md](05-performance.md) | Engine plan: segmented sieve in Rust→WASM workers, BigInt Miller–Rabin windows, native/CUDA CLI, GPU rendering, budgets |
| [06-ux-plan.md](06-ux-plan.md) | UXcalibur-based UX design: jobs, mental model, target experience, flows, states, accessibility, packets |
| [07-architecture-and-roadmap.md](07-architecture-and-roadmap.md) | Stack, repository layout, phased milestones, success criteria, risks, and open questions |
| [08-explainer-spec.md](08-explainer-spec.md) | Educational explainer: grade levels, glossary tooltips, guided story |
| [09-factoring-lab-spec.md](09-factoring-lab-spec.md) | Factoring Lab (factoringlab.dev): the graveyard of factoring ideas, methods that work and how they scale, weak toy keys, IA, ethics, Wrangler deploy, milestones |
| [10-design-language.md](10-design-language.md) | Shared design tokens (palette, type, spacing, motion), what was borrowed from Mnemos and how licensing is honoured, and the UXCalibur Refine/Hone pass with findings and fixes; §6 light theme; §7 parchment warmth and Source Serif 4 + Plus Jakarta Sans (Sam's pick; the temporary Type preview is gone) |
| [deploy.md](deploy.md) | GitHub Pages for the primes app, and Wrangler/Cloudflare for Factoring Lab: local checks and the steps to go live |
| [progress.md](progress.md) | Build log: milestone and UX packet status, measurements, next steps |

## Reproduce the verification

```sh
cd primes
python -m venv .venv && .venv\Scripts\activate      # or: source .venv/bin/activate
pip install -r analysis/requirements.txt
python analysis/verify_pattern.py     # mechanism, model fits, symmetry, figures  (~15 s)
python analysis/random_model.py       # real vs. random "fake primes" null model   (~15 s)
python analysis/predict_blocks.py     # large-N prediction tests up to 10^18       (~2 s)
python analysis/symmetry_figure.py    # annotated residue close-up
```

Key figures:

- `analysis/out/compare_rows50_D76.png`: the real grid next to a sieve-by-≤7 model, the gcd-only
  model, and the residual
- `analysis/out/gcd_mask_rows300_D100.png`: the real 300×100 grid next to `gcd(x+1, y) == 1`
  (no primes used)
- `analysis/out/symmetry_residues_rows25.png`: each cell labelled with its remainder, with the
  mirror axis drawn
- `analysis/out/spot_the_real_rows300_D100.png`: real primes vs random numbers that only avoid
  factors ≤ 31
- `analysis/out/row_brightness_vs_totient.png`: row colour vs `y/φ(y)`

## Open questions for Sam

See the end of [07-architecture-and-roadmap.md](07-architecture-and-roadmap.md#open-questions).
