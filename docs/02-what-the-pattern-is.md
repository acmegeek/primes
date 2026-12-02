# 02: What the pattern is (verified)

This document explains the Parallax Primes Redux picture from first principles. It then backs
every claim with a measurement from `analysis/`. It is written to be **testable, not dismissive**.
Every claim below comes with an experiment that could have come out the other way. Doc 03 lists
the open experiments that could still surprise us.

Notation: `R` = Cell Rows, `D` = Cell Density, row `y`, cell `x` (0 ≤ x < y), row start
`S(y) = 1 + D·y(y−1)/2`. Cell (x, y) holds `S(y)+x+k·y` for `k = 0..D−1`. `φ` is Euler's totient.

---

## 1. One fact explains the blanks: each cell is a residue class mod y

All `D` numbers in cell `(x, y)` differ by multiples of `y`, so they share one remainder
`r ≡ S(y) + x (mod y)`. If `g = gcd(r, y) > 1`, **every** number in the cell is divisible by `g`.
At most one of them can be prime, namely `g` itself, which only happens in the first rows.

So the light-grey cells can be predicted without knowing a single prime:

> **blank(x, y) ⇔ gcd(S(y) + x, y) > 1**, apart from occasional coprime cells that happen to
> contain zero primes.

**Verified** (`verify_pattern.py`):

| grid | cells | largest number | blank cells | blank and gcd > 1 | gcd > 1 but has a prime | blank by chance |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 50 × 76 | 1,225 | 93,100 | 471 | **471** | 0 | 0 |
| 300 × 100 | 44,850 | 4,485,000 | 17,534 | **17,532** | 0 | 2 |
| 301 × 101 (odd D) | 45,150 | 4,560,150 | 17,754 | **17,752** | 0 | 2 |
| 1000 × 100 | 499,500 | 49,950,000 | 195,766 | **195,708** | 0 | 58 |

"Blank by chance" cells are coprime columns that drew zero primes. As N grows, primes thin out
and these rare cells appear more often, as expected.

### What remainder does row y start at?

`S(y) − 1 = D·y(y−1)/2`.

- If `y` is odd, `(y−1)/2` is an integer, so `S(y) ≡ 1 (mod y)`.
- If `y` is even, `S(y) − 1 = D·(y/2)·(y−1) ≡ −D·y/2 (mod y)`. That is 0 when D is even and `y/2`
  when D is odd.

So with **even D** (76, 100, …) **every row starts at remainder 1**, and cell `x` has remainder
`x + 1`. The blank pattern is then `gcd(x+1, y) > 1`, **completely independent of D**. Density
76 and density 100 have identical blank patterns. Only the shading changes. With odd D, even rows
shift by half a row (remainder `x + 1 + y/2`). Verified: `start_residue_rule_holds = true` for all
four grids.

A side effect is that **the rightmost cell of every row (remainder 0, all multiples of y) is always
blank** when D is even. This gives a blank stripe along the right edge.

### Fraction of lit cells = 6/π²

The probability that two random integers are coprime is `6/π² ≈ 60.79%`. Lit fractions measured:
61.6% (50 rows), 60.9% (300 rows), 60.8% (1000 rows). The triangle is literally a picture of the
coprimality relation.

## 2. Why it looks symmetric, and why only "nearly"

Because `gcd(r, y) = gcd(y − r, y)`, remainder `r` and remainder `y − r` are always both blank or
both lit. With even D, `r = x + 1`, so the partner of cell `x` is

```
x'  =  y − 2 − x        (not the geometric mirror y − 1 − x)
```

In the app's coordinates, cell x's centre is at `250 + cell·(x − y/2) + cell/2`. The midpoint of x
and `y−2−x` is therefore at **`250 − cell/2` for every row**, a straight vertical axis half a
cell left of the triangle's centre line. The same axis also holds for odd D (proof:
`−(x+1+y/2) ≡ (y−2−x)+1+y/2 (mod y)`).

**Verified** (`symmetry_stats`):

| grid | blank/lit agreement, residue mirror x↔y−2−x | count correlation, residue mirror | blank agreement, naive mirror x↔y−1−x | count correlation, naive mirror |
| --- | ---: | ---: | ---: | ---: |
| 50 × 76 | **100.000%** | 0.945 | 44.4% | −0.54 |
| 300 × 100 | **99.991%** | 0.925 | 43.0% | −0.53 |
| 1000 × 100 | **99.977%** | 0.906 | 42.9% | −0.52 |

The symmetry is therefore **exact for the blank/lit structure** about a slightly off-centre axis.
It is only *near* for three reasons:

1. **The axis is off-centre by half a cell**, and the eye compares against the centre. Under the
   naive mirror the agreement is only 43% and counts are *anti*-correlated.
2. **The rightmost cell has no partner** (remainder 0 is its own mirror class). This leaves a blank
   right edge with no matching left edge.
3. **The shades of mirrored cells differ.** Dirichlet's theorem says residue classes `r` and `y−r`
   get the same share of primes *on average*, but each cell samples only `D` numbers. The colour
   differences behave like noise. Random "fake primes" (section 4) show the same mirror correlation:
   0.9248 real vs 0.9248 ± 0.0004 fake at 300×100. They also show the same typical difference,
   2.74 vs 2.85 primes. Tiny systematic biases do exist in principle (Chebyshev's bias between
   residues and non-residues, the Lemke Oliver–Soundararajan bias between consecutive primes), but
   they are far below what a D = 76–100 cell can resolve. Experiment E7 in doc 03 tests for them
   properly.

![symmetry](../analysis/out/symmetry_residues_rows25.png)

## 3. Where the triangles, rays and "fractal" feel come from

The blank set is `{(r, y) : gcd(r, y) > 1}`. That is the complement of **Euclid's orchard**, the
classic picture of which lattice points are visible from the origin. Our triangle draws it in
perspective, with remainder `r` running across a row of length `y`:

- **Rays from the apex.** Cells with `r/y = a/b` (in lowest terms) lie on a straight ray from the
  apex. On that ray, the k-th cell has `gcd ≥ k`, so every cell after the first is blank. Rays at
  1/2 (the vertical centre line, all even rows), 1/3, 2/3, 1/4, … carve the image. They are exactly
  the Farey fractions, organised by the Stern–Brocot tree.
- **Triangular lattices per prime.** For each small prime `p`, the blanks contributed by `p` sit at
  rows `y ≡ 0 (mod p)` and remainders `r ≡ 0 (mod p)`, a lattice with period p in both directions.
  On a hex-stacked triangle, a lattice of period 2 is a fine checker. Period 3 makes small
  triangles. Overlapping lattices for 2, 3, 5, 7, … (Chinese remainder theorem) produce nested
  triangles of many sizes.
- **Self-similarity.** gcd structure is multiplicative. Zooming to rows that are multiples of `m`
  reproduces the parent pattern with the factor `m` built in. This is real, provable
  self-similarity, the same kind seen in Thomae's function and the Farey/Ford-circle pictures.
  It belongs to the integers' divisibility, not to the primes.
- **Horizontal pink stripes** are rows where **y is prime**. There, only the remainder-0 cell is
  blank, and the primes spread over `y − 1` cells, so each cell is dimmer.
- **Teal-ish speckled rows** are rows where **y is highly composite** (30, 60, 90, 120, 210, …).
  Most cells are blank, so the primes concentrate in the `φ(y)` survivors, which are brighter.
  Measured: mean brightness of a row's lit cells vs `y/φ(y)` gives r = **0.89**
  (`row_brightness_vs_totient.png`).
- **Top-to-bottom fade** (teal near the apex, pink lower down) is the prime number theorem. Density
  falls like `1/ln n`.

![gcd mask](../analysis/out/gcd_mask_rows300_D100.png)

## 4. How much of the picture does a small-prime sieve reproduce?

Each model predicts the expected prime count of every cell. All models also use the prime number
theorem (`1/ln n`) for the overall density:

| model | knows | R² 50×76 | R² 300×100 | R² 1000×100 | blanks explained (300×100) |
| --- | --- | ---: | ---: | ---: | ---: |
| flat | only `1/ln n` | 0.016 | 0.007 | 0.005 | 0% |
| sieve p ≤ 7 | divisibility by 2, 3, 5, 7 (the wheel of 210) | 0.909 | 0.869 | 0.848 | 95.0% |
| sieve p ≤ 31 | divisibility by primes ≤ 31 | 0.956 | 0.924 | 0.902 | 99.0% |
| gcd only | `gcd(r, y)` and `y/φ(y)` (Dirichlet) | 0.948 | 0.926 | 0.906 | 99.99% |
| sieve ≤ 31 + gcd | both | **0.959** | **0.933** | **0.913** | 99.99% |

![compare](../analysis/out/compare_rows50_D76.png)

Sam's hypothesis that the structure comes from divisibility by 2, 3, 5 and 7 is right to a first
approximation (R² ≈ 0.85–0.91, 95% of blanks). The precise statement is that it comes from **the
factors of the row length y**, and small primes dominate because they divide most row lengths.

### Is the unexplained 5–9% hidden structure or noise?

`random_model.py` replaces real primes with **fake primes**. A number survives if it has no prime
factor ≤ z. Each survivor is then declared "prime" at random with the density the prime number
theorem implies (the Cramér–Granville model). The fake primes are laid out exactly like the app,
and the statistics are compared:

| 300 × 100 | real primes | fake, z = 7 | fake, z = 31 | fake, z = 97 | fake, z = 331 |
| --- | ---: | ---: | ---: | ---: | ---: |
| R² vs gcd model | 0.9260 | 0.8406 | 0.9082 | 0.9226 | 0.9241 |
| mirror count correlation | 0.9248 | 0.8986 | 0.9171 | 0.9241 | **0.9248** |
| dispersion (residual variance / expected) | 0.546 | 0.706 | 0.597 | 0.557 | 0.549 |

Real primes are a little *more* regular than random survivors of a sieve by tiny primes. **The gap
closes as z grows**, and at z = 331 the fake grid matches the real one on every statistic we
measured. The extra regularity of real primes is just that they also have no factors between 31
and √n. That is still divisibility. Once divisibility is accounted for, what remains is
statistically indistinguishable from coin flips. (`spot_the_real_rows300_D100.png` shows the real
grid and a z = 31 fake side by side. Without the caption you can't tell which is which.)

## 5. Can it predict blocks of primes at a large N?

**Test 1: the wheel ceiling** (`predict_blocks.py`). In a block of 200,000 integers starting at N,
keep the numbers with no prime factor ≤ p, then measure how many survivors are prime (precision).
Every prime > p survives, so recall is 100%.

| N | 1/ln N | sieve ≤ 2 | ≤ 7 | ≤ 31 | ≤ 97 | ≤ 997 | theory for ≤ 997: `1/(ln N·∏(1−1/p))` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10⁹ | 4.8% | 9.6% | 21.0% | 31.4% | 39.9% | 59.1% | 59.6% |
| 10¹² | 3.6% | 7.2% | 15.8% | 23.7% | 30.1% | 44.7% | 44.7% |
| 10¹⁵ | 2.9% | 5.7% | 12.5% | 18.7% | 23.8% | 35.3% | 35.8% |
| 10¹⁸ | 2.4% | 4.8% | 10.5% | 15.7% | 19.9% | **29.5%** | 29.8% |

Theory matches observation within 1%. By Mertens' theorem, sieving to `p` multiplies precision by
about `e^γ·ln p ≈ 1.78·ln p`. Precision only grows logarithmically, so a sieve can never reach
"predict exactly" unless `p` reaches √N. Doing that is simply finding the primes.

**Test 2: does the picture add anything beyond the wheel?** Learn every cell's prime ratio from
the 300×100 picture, as a scale-free density per (row length y, remainder r). Then use it to
predict per-column prime counts for blocks of the same shape at N = 10⁹, 10¹², 10¹⁵ and 10¹⁸. The
baseline is the gcd/wheel rule alone, and the learned model was rescaled to the same total to give
it every advantage.

- **The learned pattern lost in 23 of 24 blocks.** Total squared error was 32,014 vs 18,461 for
  the wheel rule, and the Poisson likelihood was also worse in 23 of 24.
- The cell-to-cell variation in the picture beyond the gcd mask is noise and does not carry over.
  Fitting to that noise makes predictions worse.

This is what the theory predicts. Dirichlet's theorem (with the Siegel–Walfisz error bounds) says
primes split *equally* among the coprime residue classes mod y. Any per-class information beyond
"coprime or not" averages out.

## 6. What this means for RSA and factoring

- **Finding big primes is already easy.** RSA key generation picks random 1024-bit odd numbers,
  sieves out small factors (exactly the wheel above), and runs Miller–Rabin. At 1024 bits
  (ln N ≈ 710), roughly 1 in 355 odd numbers is prime, and a sieve to 10⁶ makes about 1 candidate
  in 29 prime (`e^γ·ln 10⁶ / 710 ≈ 3.5%`). A better prime-predictor would save milliseconds on key generation. It would not
  break anything.
- **Factoring is a different problem.** To break RSA you must find the specific p and q with
  N = p·q. Knowing where primes cluster doesn't help, because there are about 2¹⁰¹⁴ primes of
  1024 bits. Patterns in the primes' *distribution* tell you nothing about which two multiply to
  a given N. The best classical attack is the General Number Field Sieve, which also uses sieving,
  but over smooth numbers in algebraic number fields. Shor's algorithm needs a large quantum
  computer.
- **What would change the picture:** a pattern that predicts primes **better than a wheel of
  comparable size at large N**, which experiment E1 (doc 03) tests directly. Hardy–Littlewood
  k-tuple constants already give *correlations* between primes (twin primes, prime triplets…).
  Those correlations are real and computable, but they come from the same local sieve factors.
  The app should show them (experiment E5) as the honest frontier of "prime patterns".

## 7. Related pictures (they are all this phenomenon)

- **Ulam spiral (1963):** diagonal lines are quadratic polynomials `4n² + bn + c` whose values
  avoid small prime factors. Hardy–Littlewood Conjecture F predicts how dense each line is.
- **Sacks spiral:** an Archimedean rewrite of the same thing. The "curves" are again polynomials
  with few small factors.
- **Klauber triangle, Euclid's orchard, prime-column wraps** (writing integers in rows of width
  6, 30, 210 and seeing columns): all are residue/wheel structure.
- **Gibney's "Parallax Primes" and Gilchrist–Spivack "Parallax Compression":** the varying row
  width y is what creates the parallax. Each row is a different modulus, so the coprime classes
  shift from row to row and draw the orchard. The new app should show this explicitly as a
  "modulus scan" (doc 04).

## 8. What this does *not* rule out (honest limits)

- We tested D ∈ {76, 100, 101}, up to about 5·10⁷, and the null-model match at the statistics
  listed. A subtle bias at the level of Chebyshev's bias would be invisible at this scale. E7 and
  E8 in doc 03 test for it with millions of cells and a large enough D.
- We tested the per-cell learned predictor against the wheel. Other predictors built on the
  layout (neighbouring cells, row-to-row transfer) are listed as E1 variants. Each must beat the
  same baseline.
- Several things are real and worth visualising even though they don't predict primes: the
  Euclid-orchard geometry, `y/φ(y)` brightness, the Hardy–Littlewood twin-prime constant, prime
  races, and gaps.
