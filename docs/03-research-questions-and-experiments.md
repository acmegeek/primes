# 03: Research questions and experiments

Every experiment here can come out the other way. Each one names a **baseline it must beat**,
usually the *sieve/wheel + prime number theorem* model from doc 02, which already explains
about 93% of the variance and 100% of the blanks. A result counts as "pattern beyond divisibility"
only if it beats that baseline **out of sample, at large N, with a pre-registered metric**.

Shared rules for every experiment:

- **Train/test split by magnitude:** fit on N ≤ 10⁸, test on windows at 10¹², 10¹⁵, 10¹⁸, and at
  least one random 256-bit window (BigInt Miller–Rabin/BPSW).
- **Baselines (all required):** B0 flat `1/ln n`; B1 wheel of 210; B2 sieve to 10³; B3 sieve to
  √(window size), or the gcd(r, y) rule for layout-indexed predictions; B4 Hardy–Littlewood k-tuple
  model where pairs or tuples are concerned.
- **Metrics:** log-loss in bits per integer (with information gain = baseline bits − model bits),
  Brier score, precision/recall at fixed candidate budget, and for counts: SSE and Poisson deviance.
- **Null models:** Cramér–Granville fake primes with sieve depth z ∈ {7, 31, 331, √N} (see
  `analysis/random_model.py`). A statistic that fake primes reproduce is divisibility, not a new
  law.
- **Reproducibility:** every run writes a JSON manifest (code hash, parameters, seeds, N windows)
  next to its figures. The app's "Lab" view (doc 04) reads these manifests.

---

## E1. Predictive gain at large N (the headline experiment)

*Question:* does any feature of the PPR picture (or any layout) predict primes in `[N, N+L)`
better than the sieve baseline?

- Candidates to test: per-cell learned density (done in FF-1: **lost 23/24**); neighbour-cell
  features (left/right/up/down counts); row-to-row transfer (does cell (x,y) predict (x,y+1)?);
  mirror-cell features; small CNN on the rendered image patch around a cell; gradient boosting on
  residues mod many moduli.
- Metric: information gain in bits per integer over B3. Any gradient-boosted model *will* learn the
  wheel; the question is whether gain over B3 is > 0 with a 95% CI excluding 0.
- **Pass:** positive gain over B3 at 10¹⁵ and 10¹⁸ replicated on fresh windows. **Expected:** gain
  ≈ 0 (theory: Dirichlet equidistribution + Siegel–Walfisz).

## E2. Modulus scan ("parallax" made explicit)

*Question:* which row widths produce the strongest visual structure, and is that strength
fully predicted by `y/φ(y)`?

- Render rows of constant width w (cylinder wrap) for w = 2..2310; compute per-column variance of
  prime counts, normalised. Prediction: variance ∝ fraction of dead columns and `w/φ(w)`; peaks at
  primorials 6, 30, 210, 2310 and their multiples.
- **Pass/fail:** residual after regressing on the totient features is pure noise (dispersion test).

## E3. Spectral analysis (Fourier / autocorrelation)

- Compute the DFT of the prime indicator (and of the von Mangoldt function Λ(n)) over windows of
  2²⁰–2²⁸ at several N. Peaks appear at frequencies a/q with amplitude ∝ μ(q)/φ(q)
  (Ramanujan sums): the wheel again.
- Compute the 2-D FFT of PPR images: predicted peaks are the lattice frequencies of p = 2, 3, 5, 7.
- **Pass (for "new structure"):** a spectral peak not at a rational a/q with small q, persistent
  across windows. Expected: none.

## E4. Fractal / self-similarity measures

- Box-counting and correlation dimension of the blank set vs. of the pure gcd set (they should be
  identical within error; the gcd set's density 6/π² implies dimension 2 with lacunarity structure).
- Lacunarity curves vs. the Euclid's-orchard prediction.
- Self-similarity under y → m·y sub-sampling (doc 02 §3): quantify with SSIM between the
  sub-sampled image and the parent.
- **Pass:** any scale-dependence of the real-prime image not reproduced by the gcd mask + fake primes.

## E5. Correlations that ARE real: Hardy–Littlewood k-tuples

- Count twin primes (p, p+2), cousins (+4), sexy (+6), triplets, quadruplets in windows up to
  10¹⁸; compare to `2·C₂·∫dt/ln²t` and the general singular series 𝔖(H).
- Overlay these on the PPR layout: pairs in vertically adjacent cells (step y) are tuples with gap
  y; their density is `𝔖({0,y})/ln² n`, which is larger for even y with many small factors. This
  is a genuine, *predictive* "pattern between primes", and it is local-sieve arithmetic.
- **Pass:** observed/expected ratios within statistical error (validates the engine and makes the
  point vividly).

## E6. Gaps

- Gap histogram vs. exponential (Cramér) and vs. Gallagher's Poisson limit with singular-series
  weighting; maximal gaps vs. Cramér–Granville `(ln N)²` scale; jumping champions (6 → 30 → 210 …).
- Colour cells by the maximal gap inside them.

## E7. Prime races and biases (the subtle real effects)

- Chebyshev's bias: π(x; q, non-residues) vs π(x; q, residues), e.g. q = 4, 3, 8, 12.
- Lemke Oliver–Soundararajan bias: consecutive primes avoid repeating their last digit / residue.
- In PPR terms: mirrored cells r and y−r are both residues or both non-residues when −1 is a
  square mod y, so the race should be symmetric in those rows and asymmetric otherwise. Need
  ~10⁶ cells with D ≥ 10⁴ to see it.
- **Pass:** detect the known bias at the predicted magnitude (validates sensitivity) and find
  nothing beyond it.

## E8. Mirror-symmetry residual at scale

- Statistic: correlation of (count(x) − E) with (count(y−2−x) − E) after subtracting the gcd model.
  Under the null this is ≈ 0 (± 1/√cells). FF-1 shows the raw correlation equals the fake-prime
  value (0.9248 vs 0.9248 ± 0.0004); E8 repeats it residual-only at 10⁸ cells.

## E9. Shapes and orderings

For each layout in doc 04 (triangle, constant-width wrap, hex spiral, Ulam, Sacks, triangular
numbers, tetrahedral/pyramid 3-D, Fibonacci/phyllotaxis), compute: fraction of variance explained
by the polynomial/residue structure of the layout (Ulam diagonals are quadratics `4n²+bn+c`; their
prime density follows Hardy–Littlewood Conjecture F constant `C(f)`). **Pass:** observed line
densities match `C(f)/ln n`.

## E10. Large-N window spot-checks (engine validation and "feel")

- Windows at 10¹², 10¹⁸, 2⁶⁴−window, random 256-, 512-, 1024-bit starts. Show the PPR layout there:
  the blank mask follows the same gcd rule, with each row's pattern rotated by N mod y (residues
  shift with N; corrected 2026-12-02 after building the app), and the shading gets pinker as
  `1/ln N` drops. A powerful, honest visual: *the rule doesn't change with N, only the phase and density.*

## E11. Information budget (how many bits can a residue give?)

- For modulus M, information gain of knowing n mod M about "n is prime" = H(1/ln N) − H(prime | n mod M)
  in bits; plot vs. log M and compare to Mertens `e^γ ln p`. This sets a hard ceiling for any
  residue-based predictor (which includes every 2-D layout of consecutive integers with a fixed
  stride).

## E12. Factoring-adjacent sanity checks

- Given semiprimes N = p·q (64–128-bit), does any PPR-derived feature of N (its cell, row,
  neighbourhood) correlate with p mod small m beyond what N mod m already gives? Expected: no.
  This is the direct check on the RSA hope and should be in the app as a reproducible "Lab".

---

## Experiment tooling

- `analysis/` Python (NumPy, SymPy, matplotlib; add `primesieve` / `gmpy2` for speed) for quick
  studies and figures.
- `engine/` Rust (doc 05) for big windows; Python calls it via `pyo3`/CLI JSON.
- Each experiment lands as `analysis/experiments/E<n>_<slug>.py` + `analysis/out/E<n>/manifest.json`
  + figures, and gets a card in the app's Lab view with the plain-language result.
