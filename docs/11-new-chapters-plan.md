# 11. New chapters plan (FL-6): thirteen more experiments, graves and weak keys

Status: **plan written 2026-12-03, before any code**. Sam approved building all of them (message pt42u: "Let's start on
all of these! Given how encryption and PQC is in the news today, this Lab is very relevant!"). Results and any
deviations are recorded at the end of each batch in [progress.md](progress.md) and in §6 below.

## 1. Rules every chapter follows (same as docs/09 and docs/10)

- House frame (`lab/src/pages/kit.ts: chapterPage`): verdict chip, **The idea** (4 reading levels) with a side note,
  **Watch it** (a live demo), **The test** with a fixed seed, a figure, and a **receipt** (measured rows, a verdict,
  an honest footnote). A comparison against theory is a receipt row or a chart line, never prose only.
- Glossary terms: new entries in `LAB_TERMS` (`app/src/edu/glossary.ts`), four levels each, https sources.
- Further reading (`lab/src/references.ts`): Wikipedia, MathWorld, the original papers. Every DOI was resolved
  through the Crossref API on 2026-12-03 (§5); papers without a DOI (arXiv, ePrint) link to the archive page.
- Prerendered real path, sitemap entry (automatic from `CHAPTERS`), rail entry, home counts (automatic).
- Checks: a unit test for the algorithm (`tests/`), a `CHAPTER_CHECKS` receipt predicate in `scripts/check-lab.mjs`,
  AA contrast in both themes (the `LIVE_ROUTES` loop), no console errors, no outside requests.
- **Toy keys only.** Anything that factors uses moduli of at most 64 bits. Everything runs in the visitor's browser;
  nothing is stored or sent, so the privacy note stays true.
- US spelling (`pnpm check:spelling`). Quoted titles stay as published.
- Chapter codes are derived from the order in `CHAPTERS` (A1…, B1…, C1…), so inserting a chapter renumbers the rail
  and every “Fig.” label without hand edits.

### Where the work runs (a deviation from the first proposal)

The proposal said "LLL in Rust/WASM". This box and the user's machine build the existing engine from checked-in
`.wasm`; the Rust toolchain here has no `wasm32` target, and the Coppersmith lattices need 200-bit integers that the
engine's `u64`/`u128` cannot hold. So **the new chapters run in TypeScript with `BigInt`** (`lab/src/toys.ts`) and say so.
At toy size (lattice dimension ≤ 10, N ≤ 64 bits) every demo below finishes in milliseconds to a few seconds. The
existing WASM engine is still used for primality tests and p − 1. This is stated on the Coppersmith page rather than hidden.

## 2. Numbering

Methods become B1 trial, B2 rho, B3 smooth, B4 p − 1, **B5 p + 1**, **B6 CFRAC**, B7 QS, B8 ECM, **B9 NFS**,
**B10 Shor**, B11 big picture. Graveyard adds **A6 neural net, A7 Benford, A8 twins, A9 magic sequences, A10 quantum**.
Weak keys add **C4 Wiener, C5 broadcast and common modulus, C6 Coppersmith, C7 ROCA**.
New verdict `future` ("Real, not yet reachable": a true algorithm that needs hardware nobody has built) for A10.

## 3. Shared code

`lab/src/toys.ts` (pure, unit-tested in `tests/toys.test.ts`): `egcd`, `modinv`, `icbrt`, `iroot`, `convergents` (continued
fractions), `wienerAttack`, `crt`, `hastadBroadcast`, `commonModulus`, `factorFromD`, `lucasV`, `pp1`, `cfrac`,
`shorSim` (state vector + FFT), `lll` (integral, `BigInt`), `coppersmithHighBits`, `rocaKey`, `rocaDetect`, `rocaBreak`,
`mlp` (tiny one-hidden-layer net), `mutualInfo`, `benfordStats`, `collatzSteps`, `fibMod`. Seeded with the lab's `rng`.

## 4. Specifications

Effort: S = a few hours, M = about a day, L = more than a day (for a human; for this build, relative size).

### Batch 1

**C4 · Small private exponent: Wiener's attack** `/weak-keys/wiener/` · verdict *Works only on weak keys* · effort M
- Idea: if d < N^{1/4}/3 then k/d is a convergent of e/N (continued fractions); test each convergent for a φ(N) that
  gives an integer-square discriminant. Side note: why people chose small d (fast decryption) and why e = 65537 with a
  full-size d is immune; Boneh–Durfee raise the bound to N^{0.292} with lattices (not run; see C6).
- Watch it: pick a key, show e/N's convergents as a table (k/d, φ guess, discriminant), highlighting the hit.
- Test (seed 2026): for N of 63–64 bits (two 32-bit primes) and d of 8 … 24 bits, 200 keys per size, run the attack.
  Control: ordinary keys (e = 65537, d ≈ φ) are never broken.
- Receipt: success % by bits of d; the bit length where success falls below 100% against the theory bound
  log₂(N^{1/4}/3); convergents tried (mean) against the continued fraction length ~ (12 ln 2/π²) ln N; controls 0 of 200.
- Sources: Wiener, IEEE Trans. IT 36 (1990), doi 10.1109/18.54902; Boneh–Durfee, IEEE Trans. IT 46 (2000),
  doi 10.1109/18.850673; Wikipedia *Wiener's attack*; MathWorld *Continued Fraction*.

**C5 · One message, many keys: Håstad's broadcast and the common modulus** `/weak-keys/broadcast/` · *Works only on weak keys* · M
- Idea: (1) the same unpadded message sent to e recipients with exponent e: the Chinese remainder theorem gives m^e
  exactly and an integer e-th root gives m. (2) Two recipients sharing one modulus N with coprime exponents: Bézout gives
  m. (3) A user who owns (e, d) for a shared N can factor it.
- Watch it: type or pick a short message; show three ciphertexts, the CRT value, the cube root.
- Test (seeds 1980, 1983): 200 messages; e = 3 and e = 5 with k = 1 … 6 recipients (moduli of 64 bits); control with
  random padding per recipient; common modulus with coprime and non-coprime exponents; `factorFromD` on 200 keys.
- Receipt: success % by k (theory: succeeds exactly when k ≥ e, because m^e < ∏N_i); padding control 0%; common
  modulus coprime 200/200, gcd > 1 recovers only m^g; insider factors N with a mean of ≤ 2 random bases (theory: each
  base works with probability ≥ 1/2).
- Sources: Håstad, SIAM J. Comput. 17 (1988), doi 10.1137/0217019; Simmons, Cryptologia 7 (1983),
  doi 10.1080/0161-118391857900; DeLaurentis, Cryptologia 8 (1984), doi 10.1080/0161-118491859060; Wikipedia
  *Coppersmith's attack*, *Chinese remainder theorem*; MathWorld *Chinese Remainder Theorem*.

**B5 · Williams' p + 1** `/methods/pp1/` · *Works, and here's how it scales* · M
- Idea: Lucas sequence V_n(P) mod N. If p + 1 is B-smooth and D = P² − 4 is a non-residue mod p, gcd(V_M − 2, N) = p.
  If D is a residue it behaves like p − 1. Side note: "p + 1 and p − 1 together cover the keys that p − 1 alone misses".
- Watch it: choose a key with smooth p − 1, smooth p + 1, or neither; run both methods; see which finds p.
- Test (seed 1982): 2 × 2 table on constructed keys (smooth p − 1 or p + 1); on random primes, success vs B with
  t = 3 values of P, against the exact prediction
  (1 − 2^{1−t})(1 − (1 − ρ)²) + 2^{1−t}ρ with ρ = Dickman ρ(ln p / ln B).
- Receipt: table; largest gap between measured and predicted success (points); modular multiplications vs B.
- Sources: Williams, Math. Comp. 39 (1982), doi 10.1090/S0025-5718-1982-0658227-7; Lehmer–Powers 1931 (the Lucas
  idea), doi 10.1090/S0002-9904-1931-05271-X; Wikipedia *Williams's p + 1 algorithm*; MathWorld *Lucas Sequence*.

### Batch 2

**B6 · CFRAC: continued fractions before the sieve** `/methods/cfrac/` · *Works…* · L
- Idea: the continued fraction of √N gives A² ≡ (−1)^k Q (mod N) with Q < 2√N; collect smooth Q, find a GF(2)
  dependency, take a gcd (Morrison–Brillhart 1975, factored F₇). The direct ancestor of the quadratic sieve.
- Test (seed 1975): 60 toy semiprimes of 40–60 bits. Receipt: factored k of k; terms of the expansion needed and
  factor-base size; **share of Q_k that are B-smooth against Dickman ρ(ln 2√N / ln B)**; terms needed vs QS relations on
  the same numbers.
- Sources: Morrison–Brillhart, Math. Comp. 29 (1975), doi 10.1090/S0025-5718-1975-0371800-5; Lehmer–Powers 1931;
  Wikipedia *Continued fraction factorization*; MathWorld *Continued Fraction Factorization Algorithm*.

**B10 · Shor's algorithm, simulated classically (N = 15 and 21)** `/methods/shor/` · *Works, and here's how it scales* · L
- Idea: period finding. Superpose x, compute a^x mod N, measure the second register, apply the quantum Fourier
  transform, read a peak near j·Q/r, recover r by continued fractions, then gcd(a^{r/2} ± 1, N). We simulate the state
  vector (2^t complex amplitudes, an FFT for the QFT). The modular exponentiation is a classical table: exactly the part
  real hardware must build as a reversible circuit.
- Watch it: step through N = 15 or 21 and a chosen a: the table of a^x, the collapsed register, the spectrum plot with
  peaks, the continued fractions, the gcd.
- Test (seed 1994): every a coprime to N for N = 15 and 21; exact probability that one run yields a factor; then
  simulation time vs n = 4 … 10 bits (2^{2n} amplitudes).
- Receipt: orders found; single-run success probability (exact, from the simulated distribution) per N; time slope vs
  n against the theory 4^n; memory for RSA-2048 would be 2^4096 amplitudes (arithmetic, not a measurement).
- Sources: Shor, SIAM J. Comput. 26 (1997), doi 10.1137/S0097539795293172; Beauregard 2003,
  doi 10.26421/QIC3.2-8; Wikipedia *Shor's algorithm*, *Quantum Fourier transform* (MathWorld has no page on Shor's algorithm, so none is cited).

**A10 · Quantum reality check (and post-quantum cryptography)** `/graveyard/quantum/` · verdict *Real, not yet reachable* (new) · M
- Content, sources only, no hype:
  - Records: 15 (Vandersypen 2001, NMR, doi 10.1038/414883a) and 21 (Martín-López 2012, doi 10.1038/nphoton.2012.259);
    Smolin–Smith–Vargo (Nature 2013, doi 10.1038/nature12290): those runs were compiled using knowledge of the factors,
    "all composite numbers admit simplification … equivalent to flipping coins". Gidney (2025 blog) counts 2,405
    entangling gates for a faithful 21 against 21 for the compiled version. Gutmann–Neuhaus (ePrint 2025/1237) make the
    point with a VIC-20, an abacus and a dog. A state-vector simulation record: 39-bit N on 2,048 GPUs (arXiv 2410.14397).
  - What RSA-2048 needs: Beauregard 2n + 3 logical qubits (4,099 for n = 2048); Gidney–Ekerå 2021 (Quantum 5, 433):
    3n + 0.002 n lg n logical qubits, 0.3n³ + 0.0005 n³ lg n Toffolis, 20 million noisy qubits for 8 hours; Gidney 2025
    (arXiv 2505.15917): under one million noisy qubits in under a week (his own count: 1,537 logical, 897,864
    physical); Webster et al. 2026 "Pinnacle" (arXiv 2602.11457): under 100,000 with different (qLDPC) hardware
    assumptions, **an estimate not yet checked by others**. All of these are paper estimates, not machines.
  - Classical context: RSA-250 (829 bits, 2020) and RSA-260 (862 bits, announced 2026-09-03, self-reported, the factors can
    be multiplied and checked in the page) are the NFS records; they are not quantum.
  - PQC: FIPS 203 (ML-KEM), 204 (ML-DSA), 205 (SLH-DSA) approved 2024-08-13; HQC selected 2025-03-11 as a backup KEM;
    NIST IR 8547 (final, October 2026): quantum-vulnerable public-key algorithms deprecated after 2030, disallowed after
    2035. "Harvest now, decrypt later": recorded ciphertext can be attacked later, so long-lived secrets move first.
    Nothing here says RSA is broken today.
- Watch it: a calculator for n-bit RSA from the published formulas, plotted on a log axis against what has been run.
- Receipt rows are arithmetic on published formulas and are labeled as such; nothing is "measured" about quantum hardware.
- Effort M. Sources listed above; each carries a link; claims that depend on a source say which.

### Batch 3

**A6 · A neural network on N itself** `/graveyard/neural/` · *No leak* · M
- Idea: feed the 64 bits of N to a small net and ask for a property of the smaller prime (p mod 4). A3 used a linear
  softmax; here a one-hidden-layer net (16 ReLU units, Adam, in the page) tries to find nonlinear structure.
- Controls: a leaky generator whose leak is **nonlinear** (p ≡ 1 mod 4 exactly when bit 1 of N XOR bit 2 of N is 1,
  by rejection sampling). The linear model from A3 stays at 50% on it; the net reaches ~100%.
- Test (seeds 1–10): proper keys vs the XOR-leaky keys, 2,000 train / 1,000 test, 95% binomial band around 50%.
- Receipt: accuracy of the net on proper keys, runs inside the band, accuracy on leaky keys, linear baseline on leaky keys.
- Sources: Wikipedia *Universal approximation theorem*, *Multilayer perceptron*, MathWorld *Quadratic Residue*; Alexi et al.
  (cited in A3); Kolpakov & Rocke 2023 (cited in A3).

**A7 · Benford and digit statistics of p** `/graveyard/benford/` · *No leak* (and *Real, already known* for Benford itself) · S
- Idea: leading digits of many data sets follow log₁₀(1 + 1/d); primes do not follow Benford exactly (leading-digit
  frequencies of primes oscillate with the range; Diaconis 1977), and the digits of N = pq say nothing about p.
- Test (seed 1938): leading digits of primes below 10⁴ … 10⁷ vs Benford vs uniform; mutual information (bits) between
  the leading digit of N and of p over 20,000 toy keys with a permutation null; control: p fixed per batch of 8 (leaky).
- Receipt: total-variation distance to Benford and to the prime-density prediction, MI vs null band, control MI.
- Sources: Newcomb, Amer. J. Math. 4 (1881), doi 10.2307/2369148; Diaconis, Ann. Probab. 5 (1977),
  doi 10.1214/aop/1176995891; Lemke Oliver–Soundararajan, PNAS 113 (2016), doi 10.1073/pnas.1605366113; Wikipedia
  *Benford's law*; MathWorld *Benford's Law*.

**A8 · Prime gaps and twins: clustering without location** `/graveyard/twins/` · *No leak* · M
- Idea: primes cluster (twin primes are more common than chance), so try twin candidates first when hunting the
  smaller factor p. The clustering is real (Hardy–Littlewood twin constant 2C₂ = 1.3203…); it tells you nothing about where
  one particular p is.
- Test (seed 1923): twin counts up to 10⁶ and 10⁷ vs 2C₂ ∫dt/ln²t; for 2,000 toy keys (two 20-bit primes) compare the
  mean divisions of "twin candidates first" against plain trial division. Control: key maker that always picks p as the
  lower of a twin pair.
- Receipt: twin count vs prediction (ratio), keys whose p is in a twin pair vs the predicted share, divisions saved on
  proper keys (≈ 0) and on the twin-picking generator.
- Sources: Hardy–Littlewood 1923 (doi 10.1007/BF02403921, already used), Brun, Wikipedia *Twin prime*, *Prime gap*; MathWorld
  *Twin Primes*, *Twin Prime Constant*; OEIS A001359, A007508.

**A9 · Magic sequences: Fibonacci, Collatz, digit sums** `/graveyard/magic/` · *No leak* (Fibonacci part: *Just divisibility*) · M
- Idea: features of N from famous sequences: Collatz total stopping time parity, digit sum mod 7, F_N mod 7 (a function of N mod 16).
- Test (seed 3): mutual information between each feature and (smaller prime mod 4), 3,000 keys, permutation null,
  plus a planted leak per feature (rejection sampling) that the same harness catches.
- Receipt: MI per feature (bits), the null 95th percentile, planted-leak MI.
- Sources: Wikipedia *Collatz conjecture*, *Fibonacci sequence*, *Pisano period*, *Digit sum*; MathWorld *Collatz Problem*,
  *Fibonacci Number*; Lagarias, *The 3x+1 problem and its generalizations* (Amer. Math. Monthly 92, doi 10.1080/00029890.1985.11971528, verified through Crossref 2026-12-03).

### Batch 4

**C6 · Known high bits of p: Coppersmith's method** `/weak-keys/coppersmith/` · *Works only on weak keys* · L
- Idea: if the top half of p is known (a leak, a poor generator, a partial key exposure), the rest is a small root
  of f(x) = p̃ + x modulo an unknown divisor of N. Howgrave-Graham's lattice of f^i shifts, reduced with LLL, has a short
  vector that is a polynomial with the same small root over the integers; solve it, take a gcd.
- Implementation: integral LLL on `BigInt` (`toys.lll`), lattice dimension 6–10, honest timing.
- Test (seed 1996): N of 64 bits (two 32-bit primes); unknown low bits u = 6 … 16 of p; 40 keys per u; the same
  lattice (m = 3, t = 3) every time; brute force over 2^u candidates timed alongside.
- Receipt: success % by u against the theory bound u < (log₂ N)/4 = 16 (reached only as the dimension grows); at which u
  the lattice stops; time of LLL vs brute force. **Honest note:** at 32-bit primes brute force over 2^13 values is as
  fast as the lattice; the lattice wins only when the unknown part is hundreds of bits (2^256 candidates), which no
  browser demo can run. The page says exactly that.
- Sources: Coppersmith EUROCRYPT '96 (doi 10.1007/3-540-68339-9_16 and 10.1007/3-540-68339-9_14), J. Cryptology 10 (1997)
  doi 10.1007/s001459900030; Howgrave-Graham 1997, doi 10.1007/BFb0024458; Lenstra–Lenstra–Lovász, Math. Ann. 261 (1982),
  doi 10.1007/BF01457454; Wikipedia *Coppersmith method*, *Lenstra–Lenstra–Lovász lattice basis reduction algorithm*; MathWorld *LLL Algorithm*.

**C7 · ROCA-style structured primes** `/weak-keys/roca/` · *Works only on weak keys* · L
- Idea: a key generator that builds p = k·M + (65537^a mod M) with M a product of the first small primes (a fast way to
  find primes) leaves N = pq in a tiny subgroup mod each small prime; that is a fingerprint (discrete log in Z_ℓ*), and
  the structure leaves only k and a to search (Nemec et al. used Coppersmith for real sizes).
- Toy: M = product of the first 8 primes (9,699,690 ≈ 2^23.2), 30–31-bit primes, N ≤ 62 bits. Detect: for each ℓ | M compute the
  discrete log of N mod ℓ base 65537 or report "not in ⟨65537⟩". Break: enumerate (a, k) and test divisibility (2^19 candidates).
- Test (seed 2017): 200 ROCA toy keys vs 200 ordinary keys of the same size.
- Receipt: detection rate on ROCA keys (100% by construction), false-positive rate on ordinary keys against the exact
  theory ∏ |⟨65537⟩_ℓ| / (ℓ − 1), keys broken, candidates tried vs the count 2^{log₂k + log₂ ord}. Honest note: at toy size
  the structure is searched directly; real ROCA used Coppersmith to cut k.
- Sources: Nemec et al., CCS 2017, doi 10.1145/3133956.3133969; Wikipedia *ROCA vulnerability*; MathWorld *Discrete Logarithm*;
  CVE-2017-15361.

**B9 · The number field sieve, explained with a toy run** `/methods/nfs/` · *Works, and here's how it scales* · L
- Idea: two factor bases, one in ℤ and one in ℤ[α]; pairs (a, b) with a − bm smooth on one side and N(a − bα) smooth
  on the other; a GF(2) dependency; a square root in the number field; gcd. Why it beats the quadratic sieve: smaller
  numbers to be smooth, L[1/3] vs L[1/2].
- Toy (live, deterministic): the special NFS with the smallest field, **ℤ[i]**, for N = m² + 1 (f = x² + 1, f(m) ≡ 0 mod N).
  Precomputed and labeled: the choice of N and m. Live: sieve (a, b) pairs, the matrix, the dependency, the Gaussian
  square root (exact integer arithmetic; the norm of a square is a square), the congruence X² ≡ Y² and the gcd. The
  real GNFS uses degree 3–7 fields where the square root is the hard step (Couveignes, Montgomery); not run.
- Test (seed 1993): 20 toy N = m² + 1 that are semiprime; receipt: factored k of k; relations needed; values to be smooth on each side;
  **the same N by our QS** for comparison (NFS has no advantage at toy size, and the page says so); the crossover digits where
  L[1/3, (64/9)^{1/3}] < L[1/2, 1] (formulas only, o(1) dropped), and the RSA-250 record from its paper
  (2,700 core-years; sourced, not computed).
- Sources: Lenstra–Lenstra–Manasse–Pollard (doi 10.1007/BFb0091537), Pollard (doi 10.1007/BFb0091536), Buhler–Lenstra–Pomerance
  (doi 10.1007/BFb0091539), Boudot et al. CRYPTO 2020 (doi 10.1007/978-3-030-56880-1_3, RSA-240; RSA-250 announcement); Wikipedia
  *General number field sieve*, *Special number field sieve*; MathWorld *Number Field Sieve*.

## 5. Source verification log

DOIs resolved through `https://api.crossref.org/works/<doi>` on 2026-12-03: Wiener 10.1109/18.54902; Boneh–Durfee
10.1109/18.850673; Håstad 10.1137/0217019; Simmons 10.1080/0161-118391857900 and DeLaurentis 10.1080/0161-118491859060
(the first guesses, …857883 and …858935, resolved to *other* papers and were corrected); Williams 10.1090/S0025-5718-1982-0658227-7;
Morrison–Brillhart 10.1090/S0025-5718-1975-0371800-5; Lehmer–Powers 10.1090/S0002-9904-1931-05271-X; Shor 10.1137/S0097539795293172;
Vandersypen 10.1038/414883a; Martín-López 10.1038/nphoton.2012.259; Smolin et al. 10.1038/nature12290; Gidney–Ekerå 10.22331/q-2021-04-15-433;
Beauregard 10.26421/QIC3.2-8; FIPS 203/204/205 10.6028/NIST.FIPS.203/.204/.205; NIST IR 8547 10.6028/NIST.IR.8547; Coppersmith 10.1007/3-540-68339-9_16;
Coppersmith J. Cryptology 10.1007/s001459900030; Howgrave-Graham 10.1007/BFb0024458; LLL 10.1007/BF01457454; ROCA 10.1145/3133956.3133969;
NFS 10.1007/BFb0091537/-36/-39; Boudot et al. 10.1007/978-3-030-56880-1_3; Newcomb 10.2307/2369148; Diaconis 10.1214/aop/1176995891;
Lemke Oliver–Soundararajan 10.1073/pnas.1605366113; Amico et al. 10.1103/PhysRevA.100.012305. Not found by DOI: Benford 1938 (JSTOR only; cited by Wikipedia/MathWorld instead).
Facts checked on the web the same day: Gidney 2025 (arXiv 2505.15917: "less than a million noisy qubits … less than a week", 897,864
physical, 1,537 logical); Gidney–Ekerå abstract formulas; Gutmann–Neuhaus ePrint 2025/1237; Smolin et al. abstract; NIST FIPS announcement
(2024-08-13); HQC (2025-03-11); IR 8547 (2030/2035); Pinnacle arXiv 2602.11457 (<100,000 qubits, a claim the page marks as unreplicated);
RSA-260 (2026-09-03, Cognition; the product is checked in the page).

## 6. Results and deviations

### Batch 1 (landed)

- Built: **C4 Wiener**, **C5 Håstad broadcast and common modulus**, **B5 Williams' p + 1**. The new `future` verdict chip exists
  in CSS and the verdict list but is first used in batch 2.
- Deviation: TypeScript BigInt (`lab/src/toys.ts`) instead of Rust/WASM, because the box has no `wasm32` target. The existing
  WASM engine still does `isPrime` and the p − 1 stage.
- Receipts (fixed seeds, measured in the page): Wiener, 600 of 600 keys with d under N^¼/3 broken, 0 of 200 ordinary keys,
  mean continued-fraction length 36.6 against theory 37.2 (seed 2026). Broadcast, recovery 100% exactly when mᵉ < ∏N, 0 of 2,400
  disagreements, 0 of 200 with unknown padding, common modulus 200 of 200 (seeds 1980, 1983, 65537). p + 1, 96 and 85 of 100 on
  smooth p − 1 and p + 1 keys (theory 87.5% for the cross case), random keys 88% against a predicted 88% at B = 10⁴ (seed 1982).
- Bug caught while measuring: seeds P = 3, 5, 7 give D = 5, 21, 45, and 45 has the same quadratic character as 5, so they are
  not three independent coin flips (success was 75%, not 87.5%). The page uses P = 3, 4, 5 (D = 5, 12, 21).
- Layout bug caught by the checks: the compact rail's visually hidden labels were `position: absolute` with no positioned
  ancestor, so they stretched the document's scroll area once the rail grew. `.lab-rail` is now `position: relative`.

### Batch 2 (landed)

- Built: **B6 CFRAC**, **B10 Shor simulation**, **A10 Quantum reality check** (verdict `future`).
- Receipts (fixed seeds): CFRAC factored 60 of 60 toy numbers of 40–62 bits (seed 1975); the largest Qₖ/√N was 1.994 (theory: below 2);
  the smooth share against Dickman's ρ had median ratio 0.79 (range 0.21–2.71), so the page claims only "within a small factor";
  median 820 terms and 33 relations against the toy quadratic sieve's 138,701 tested candidates. Shor (seed 1994): exact one-run success
  50% for every a at N = 15 and 23.1% mean at N = 21 against the textbook φ(r)/r of 50% and 23.3%; 2,000 draws per a agree within 2.9σ;
  FFT time grows ×4.1 per extra bit of n (theory about ×4.3). Quantum page: pure arithmetic on published formulas (4,099 and 6,189
  logical qubits at n = 2048), no measured quantum numbers.
- Dropped or changed against the plan: **RSA-260 product check** (I could not verify the 2026 announcement or its factors this session, so
  it is not on the page); the **"39-bit on 2,048 GPUs"** simulation record (the cited arXiv 2410.14397 abstract does not say that); Gidney's
  2,405 versus 21 gate counts, the VIC-20 and abacus paper, and the 1,537 logical / 897,864 physical qubit counts (not re-verified
  this session); the Pinnacle estimate appears in the prose, flagged as unreplicated, but not in the receipt. "Final, October 2026" for
  IR 8547 is also left out; the page says only that the report sets 2030 and 2035.
- The Smolin–Smith–Vargo quotation comes from the arXiv preprint (1301.7007), whose title differs from the Nature paper, and the page says so.

### Batch 3 (landed)

- Built: **A6 neural network on N**, **A7 Benford**, **A8 twin primes**, **A9 magic sequences**, with `lab/src/stats.ts` (MI and permutation null, one-hidden-layer network with Adam, logistic baseline, sieve, Simpson integration, Collatz, digit sum, Fibonacci by doubling).
- Receipts (fixed seeds): neural net on proper keys 50.3% mean (10 of 10 seeds inside the 46.9–53.1% band), 100% on the XOR-leaky control, linear model 50.1% on it (seeds 1–10). Magic (seed 3): Collatz parity, digit sum mod 7 and F_N mod 7 give 0.00004, 0.00097 and 0.00036 bits against luck bands of 0.0011, 0.0030, 0.0022, and 1.0, 0.99, 1.0 bits with planted leaks. Twins (seed 1923): 8,169 pairs below 10⁶ against a predicted 8,248 and 58,980 below 10⁷ against 58,754; 19.9% of keys had a twin smaller prime against a predicted 19.7%. Benford (seed 1938): total-variation distance from Benford about 0.24–0.25, from the prime-density prediction 0.0085 down to 0.0004 (10⁴ to 10⁷).
- **The plan's "no leak" verdicts did not all survive measurement; the pages say so:**
  - **A8 twins:** twins-first beat plain order by 9% on honest keys. An arbitrary subset of the same size first beat it by 8% (twins versus that subset: 1%). So the gain is the shape of the search list (the scan stops at √N and p tends to sit near its end, so nearly any reordering beats counting up), not twin structure. On the twin-picking generator twins-first saved 80% and the arbitrary subset 9%. The first version of the test compared only with plain order and from 1 (not 2¹⁹), which gave a −14% result that came from the list shape.
  - **A7 Benford:** with both primes at exactly 32 bits, N's leading digit carries 0.44 bits about p's, against a luck band of 0.0007, because the size window pins both (a 32-bit prime starts with 2, 3 or 4). With each prime's size drawn from 12 to 32 bits it falls to 0.007 bits against a band of 0.003: about sixty times smaller, still slightly above the band. The page reports both numbers instead of "no leak".
  - The planned planted-leak control for Benford (lead N equal to lead p) is impossible with 32-bit primes (the digits come from disjoint sets) and made the first build loop forever. It was replaced by "parity of lead N equals parity of lead p". The loop was a real main-thread stall, not a stale server.
- Plan item changed: the neural net input is the 64 bits of N as planned, but the net trains for 80 epochs (batch 50, learning rate 0.02) to keep ten seeds under about eight seconds.

### Batch 4 (landed)

- Built: **C6 Coppersmith** (exact integral LLL on BigInt, Howgrave-Graham lattice with m = 4, t = 4, dimension 9), **C7 ROCA toy** (M = 9,699,690, 32-bit structured primes), **B9 NFS explained** (live sieve for N = 20,000² + 1 = 19,801 · 20,201 over ℤ[i]). Rails now read B1–B11 and C1–C7; the Lab has 28 chapters.
- Receipts (fixed seeds): Coppersmith (seed 1996, 12 keys per size, 32-bit p and q): 100% recovered at 8, 10 and 12 unknown bits, 67% at 14, 0% at 16 and 18; the lattice condition predicts 13.6 bits and the asymptote is 16; median LLL time 3 ms. ROCA (seed 2017): 300 of 300 structured keys flagged; 79 of 3,000 ordinary keys flagged (2.63%) against theory 2.50%; 24 of 24 structured keys broken with a mean of 5,731 tests (max 13,263); 4,303 possible structured 32-bit primes against 98,182,656 (π(2³²) − π(2³¹), known counts), about 22,800 times fewer; ord_M(65537) = 72. NFS: 547,657 coprime pairs, B = 200 (46 primes), 2,185 relations; rational side 5.97% smooth against a ρ estimate of 8.52%; algebraic side 7.48% against 16.07%; both-smooth 2,185 against 2,447 from the product of the measured shares (independent within 11%) and 7,762 from ρ·ρ; heuristic costs at 2,048 bits 10^44.1 (QS) against 10^35.2 (NFS), formulas without the o(1) term.
- Honest limits, all stated on the pages:
  - **Coppersmith has no toy-scale advantage**: at 12 unknown bits brute force is 4,096 gcd tests. The page shows the limit and says so. Rust/WASM was not used; the BigInt LLL is fast enough at dimension 9.
  - **ROCA is a toy of a real flaw**: the real M is far larger, the real attack uses Coppersmith and a discrete logarithm in a small group, and false alarms there are vanishingly rare. The toy's false-alarm rate (2.5%) is large because M is small, and the page says so.
  - **NFS: only the polynomial choice and the sieve run.** The mod-2 matrix, the quadratic characters and the square root in ℤ[i] are explained and marked "not run"; nothing is precomputed or faked. The ρ estimate over-predicts the smooth shares (asymptotic estimate at a small bound; and a² + b² only has the prime factors 2 and those ≡ 1 mod 4); the page reports the gap.
- Sources added: Coppersmith EUROCRYPT '96 (10.1007/3-540-68339-9_14), Howgrave-Graham (10.1007/BFb0024458), LLL (10.1007/BF01457454), Nemec et al. CCS 2017 (10.1145/3133956.3133969), Lenstra–Lenstra–Manasse–Pollard STOC '90 (10.1145/100216.100295), Buhler–Lenstra–Pomerance (10.1007/BFb0091539), Boudot et al. CRYPTO 2020 (10.1007/978-3-030-56880-1_3). Every DOI was resolved through Crossref this session (title, venue, year and authors match).

### Dropped or deferred across the project

- RSA-260 product check; the 39-bit GPU quantum-simulation record; Gidney 2,405 gate count and the VIC-20 paper; 1,537 / 897,864 qubit counts; IR 8547 "final October 2026" (all unverified this session; see Batch 2).
- Rust/WASM versions of the new toys (the box has no wasm32 target); the BigInt TypeScript runs fast enough at every size used.
- NFS matrix and square-root steps (explained, not run).
