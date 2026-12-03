/**
 * Every technical term, defined once, at four reading levels, with sources.
 * Feeds the hover/focus/tap tooltips, the Glossary panel and the tests (tests/edu.test.ts).
 * `aliases` are matched case-insensitively on word boundaries by the auto-linker; keep them specific.
 */
import type { Leveled } from './levels';
import { SITE } from '../site';

export interface Source { label: string; url: string }
export interface GlossaryTerm { id: string; term: string; aliases: string[]; def: Leveled; links: Source[] }

const W = (page: string, label = 'Wikipedia'): Source => ({ label, url: `https://en.wikipedia.org/wiki/${page}` });

const BASE: GlossaryTerm[] = [
  {
    id: 'prime', term: 'Prime number', aliases: ['prime number', 'prime numbers'],
    def: {
      kid: 'A whole number bigger than 1 that you can only split into equal groups of 1 or of itself. 7 is prime; 6 is not (2 groups of 3).',
      teen: 'An integer p > 1 whose only positive divisors are 1 and p. Every integer above 1 is a product of primes in exactly one way.',
      uni: 'An integer p > 1 with no divisors other than ±1, ±p; the irreducibles of ℤ. Unique factorization makes them the multiplicative building blocks.',
      pro: 'p ∈ ℕ, p > 1, with p | ab ⇒ p | a or p | b. π(x) counts them; their distribution is governed by the zeros of ζ(s) and of Dirichlet L-functions.',
    },
    links: [W('Prime_number')],
  },
  {
    id: 'sieve', term: 'Sieve of Eratosthenes', aliases: ['sieve of eratosthenes', 'sieve', 'sieving', 'sieved'],
    def: {
      kid: 'A way to find primes: write the numbers out, cross off every 2nd after 2, every 3rd after 3, and so on. What never gets crossed off is prime.',
      teen: 'List the integers, then strike out the multiples of each prime p (starting at p²). Survivors are prime. Every “blank” pattern in this app is this crossing-off.',
      uni: 'Marks composites by striking multiples of each prime p ≤ √N, O(N log log N) work. The app runs a segmented, odd-only version in Rust/WebAssembly.',
      pro: 'Segmented Eratosthenes with a 3–13 presieve pattern, Miller–Rabin above 4·10¹⁴. Sieve theory (Brun, Selberg) bounds what such combinatorial sieves can detect: the parity problem.',
    },
    links: [W('Sieve_of_Eratosthenes'), W('Sieve_theory', 'Sieve theory')],
  },
  {
    id: 'wheel', term: 'Wheel', aliases: ['wheel sieve', 'wheel sieves', 'wheel of 30', 'wheel'],
    def: {
      kid: 'A shortcut: after 2, 3 and 5, primes can only land on 8 spots out of every 30 numbers, like 8 slots on a wheel that keeps turning.',
      teen: 'Only numbers coprime to 30 (remainders 1, 7, 11, 13, 17, 19, 23, 29) can be prime past 5. A wheel skips everything else; bigger wheels use more primes.',
      uni: 'Wheel factorization keeps the φ(M) residues coprime to a primorial M. It removes a fraction 1 − φ(M)/M of candidates but says nothing about which survivors are prime.',
      pro: 'Restriction to (ℤ/Mℤ)ˣ for primorial M; survivors have density ∏_{p≤P}(1 − 1/p) ~ e^{−γ}/ln P (Mertens). The best any residue rule can do.',
    },
    links: [W('Wheel_factorization')],
  },
  {
    id: 'gcd', term: 'Greatest common divisor (gcd)', aliases: ['greatest common divisor', 'gcd'],
    def: {
      kid: 'The biggest number that divides two numbers evenly. For 12 and 18 it is 6. If it is 1, they share no factor.',
      teen: 'gcd(a, b) is the largest integer dividing both. In this triangle a cell is blank exactly when gcd(remainder, row length) > 1, because then every number in it shares that factor.',
      uni: 'gcd(a, b), computed by Euclid’s algorithm. Cell (y, r) can hold a prime > y only if gcd(r, y) = 1, so the blank set is the gcd lattice {(y, r): gcd(r, y) > 1}.',
      pro: 'The blank set is {(y, r) : (r, y) > 1} up to O(1) chance zeros; its complement has density 6/π² and is Euclid’s orchard.',
    },
    links: [W('Greatest_common_divisor'), { label: 'Khan Academy', url: 'https://www.khanacademy.org/computing/computer-science/cryptography/modarithmetic/a/the-euclidean-algorithm' }],
  },
  {
    id: 'coprime', term: 'Coprime', aliases: ['coprime', 'relatively prime'],
    def: {
      kid: 'Two numbers are coprime when no number bigger than 1 divides both, like 8 and 15.',
      teen: 'a and b are coprime when gcd(a, b) = 1. Only columns whose remainder is coprime to the row length can contain primes.',
      uni: 'gcd(a, b) = 1; equivalently a is a unit mod b. The live cells of row y are the φ(y) residues coprime to y.',
      pro: 'gcd(a, b) = 1. Two random integers are coprime with probability 1/ζ(2) = 6/π².',
    },
    links: [W('Coprime_integers')],
  },
  {
    id: 'residue', term: 'Remainder / residue', aliases: ['residue class', 'residue classes', 'residues', 'residue', 'remainder'],
    def: {
      kid: 'What is left over when you divide. 17 ÷ 5 = 3 left over 2, so 17 has remainder 2. Each column of the triangle is one remainder.',
      teen: 'The remainder r of n divided by m, written n mod m. All numbers in one cell of row y share one remainder r, so they share every factor r has in common with y.',
      uni: 'The class of n in ℤ/mℤ. A cell is a residue class mod y restricted to a window; each row is a complete residue system mod y.',
      pro: 'Arithmetic progressions a mod q. Primes equidistribute over the φ(q) reduced classes (Dirichlet / Siegel–Walfisz), with lower-order biases (Chebyshev).',
    },
    links: [W('Modular_arithmetic'), { label: 'Khan Academy', url: 'https://www.khanacademy.org/computing/computer-science/cryptography/modarithmetic/a/what-is-modular-arithmetic' }],
  },
  {
    id: 'modulus', term: 'Modulus (mod)', aliases: ['modulus', 'modular arithmetic'],
    def: {
      kid: 'The number you divide by to get a remainder, like the 12 on a clock: 13 o’clock is 1 o’clock.',
      teen: 'In “n mod m”, m is the modulus. Clock arithmetic: numbers that differ by a multiple of m count as the same. Here, a row of length y works mod y.',
      uni: 'Arithmetic in ℤ/mℤ. Row y of the triangle lays the integers out mod y; the wrap layouts use a fixed modulus m.',
      pro: 'ℤ/mℤ; the relevant structure is the unit group (ℤ/mℤ)ˣ of order φ(m) and its characters.',
    },
    links: [W('Modular_arithmetic')],
  },
  {
    id: 'pnt', term: 'Prime number theorem', aliases: ['prime number theorem', 'pnt', 'prime-number-theorem'],
    def: {
      kid: 'Primes get rarer as numbers get bigger, in a very regular way. Near a million, about 1 number in 14 is prime; near a trillion, about 1 in 28.',
      teen: 'Near a big number N, roughly 1 in ln N numbers is prime (ln is the natural log). It predicts how many primes a window holds, not which ones.',
      uni: 'π(x) ~ x / ln x, equivalently the density near n is ~1/ln n. Our model for a cell is density × (y/φ(y)) / ln n for live cells, 0 for blank ones.',
      pro: 'π(x) = Li(x) + O(x exp(−c√(ln x))); under RH the error is O(√x ln x). The app’s expectation is the first-order term with the local singular factor y/φ(y).',
    },
    links: [W('Prime_number_theorem')],
  },
  {
    id: 'totient', term: 'Euler’s totient φ', aliases: ['euler’s totient', "euler's totient", 'totient', 'φ(y)', 'φ(w)', 'φ(q)', 'φ(m)'],
    def: {
      kid: 'Counts how many numbers below n share no factor with n. For 10: 1, 3, 7, 9, so 4.',
      teen: 'φ(n) counts the remainders 1…n that are coprime to n. Row y of the triangle has exactly φ(y) cells that can hold primes.',
      uni: 'φ(n) = n ∏_{p|n}(1 − 1/p), the order of (ℤ/nℤ)ˣ. Live cells per row = φ(y); dead-column share 1 − φ(w)/w (Lab E2).',
      pro: 'Multiplicative arithmetic function, |(ℤ/nℤ)ˣ|. Σ_{n≤x} φ(n) = 3x²/π² + O(x log x), which is the 6/π² density of live cells.',
    },
    links: [W('Euler%27s_totient_function')],
  },
  {
    id: 'mobius', term: 'Möbius function μ', aliases: ['möbius function', 'mobius function', 'μ(q)'],
    def: {
      kid: 'A number tag that is 0 if a number has a repeated factor (like 12 = 2·2·3), and +1 or −1 otherwise. It shows up when you count things that share no factors.',
      teen: 'μ(n) = 0 if a square divides n, otherwise (−1)^(number of prime factors). It is the bookkeeping behind “cross off, add back” counting.',
      uni: 'μ is the Dirichlet inverse of 1; it drives inclusion–exclusion. Spectral peaks of the prime indicator at a/q have power ∝ (μ(q)/φ(q))².',
      pro: 'μ = 1^{*−1}; Σ μ(n)/n^s = 1/ζ(s). Ramanujan sums c_q(n) = Σ μ(q/d) d over d | (q, n) give the a/q line spectrum.',
    },
    links: [W('M%C3%B6bius_function')],
  },
  {
    id: 'orchard', term: 'Euclid’s orchard', aliases: ['euclid’s orchard', "euclid's orchard", 'euclids orchard'],
    def: {
      kid: 'Imagine trees planted on a grid and you stand in a corner. You can only see the trees whose row and column numbers share no factor; the rest hide behind them. That pattern of visible trees has rays and gaps just like the triangle.',
      teen: 'The grid points (x, y) with gcd(x, y) = 1, the ones visible from the origin. The triangle’s rays are the fractions r/y; its blanks are the hidden trees.',
      uni: 'The set of visible lattice points {(a, b): gcd(a, b) = 1}, density 6/π². Its projective picture (Farey fractions r/y) produces the rays and the near-symmetry of the triangle.',
      pro: 'Primitive lattice points; the Farey sequence and Thomae’s function are its 1-D shadows. Self-similarity comes from SL₂(ℤ) acting on it.',
    },
    links: [W('Euclid%27s_orchard'), W('Farey_sequence', 'Farey sequence')],
  },
  {
    id: 'mirror', term: 'Mirror symmetry (r ↔ y − r)', aliases: ['near-mirror', 'mirror symmetry', 'r ↔ y − r'],
    def: {
      kid: 'Each row looks almost the same flipped left to right. That is because a number shares a factor with the row length exactly when “row length minus it” does.',
      teen: 'gcd(r, y) = gcd(y − r, y), so a column and its partner across the axis are blank together. Prime counts differ a bit; the blanks match exactly.',
      uni: 'r ↦ −r is an automorphism of ℤ/yℤ fixing gcds, so the blank pattern is mirror-symmetric. Count residuals across the mirror are uncorrelated (E8).',
      pro: 'Inversion r ↦ −r on (ℤ/yℤ)ˣ. Partner counts correlate only through the shared expectation; the residual correlation is O(1/√pairs) at large N (native run: z ≈ −1.8 over 3·10⁸ pairs at 10¹²).',
    },
    links: [W('Modular_arithmetic')],
  },
  {
    id: 'fake', term: 'Fake primes (Cramér model)', aliases: ['fake primes', 'fake-primes', 'cramér model', 'cramer model', 'fakes'],
    def: {
      kid: 'Pretend primes made with dice: we cross off multiples of small primes, then pick the rest at random with the right odds. If fakes show a pattern too, the pattern isn’t special to primes.',
      teen: 'Random numbers that pass the same small-prime test as primes and appear at the same rate (1/ln n). A control: anything the fakes also show comes from divisibility.',
      uni: 'A sieved Cramér model: integers coprime to small primes, kept with probability chosen to match the PNT density. Used as the null model for the symmetry and gap tests.',
      pro: 'Cramér’s model with Granville’s correction (sieve by p ≤ z first). Matches k-tuple densities to leading order; fails at Maier-type scales.',
    },
    links: [W('Cram%C3%A9r%27s_conjecture', 'Wikipedia: Cramér model')],
  },
  {
    id: 'chance-zero', term: 'Chance zero', aliases: ['chance zeros', 'chance zero'],
    def: {
      kid: 'A cell that could have held a prime but, by luck, didn’t. They are rare, like flipping tails many times in a row.',
      teen: 'A blank cell that the gcd rule says is allowed to have primes, but happens to have none. Expected to be rare when each cell holds many numbers.',
      uni: 'Live cells with zero primes. With mean λ ≈ density·(y/φ(y))/ln n per cell, about e^{−λ} of live cells are empty (Poisson).',
      pro: 'Empty live cells; count ≈ Σ e^{−λ_cell}, with small corrections from short-interval correlations. Our term, not standard terminology.',
    },
    links: [W('Poisson_distribution', 'Wikipedia: Poisson distribution')],
  },
  {
    id: 'dirichlet', term: 'Dirichlet’s theorem', aliases: ['dirichlet’s theorem', "dirichlet's theorem", 'arithmetic progressions'],
    def: {
      kid: 'If you count by some step, starting somewhere that shares no factor with the step, you will hit primes forever, and every allowed column gets a fair share.',
      teen: 'For coprime a and m, the sequence a, a + m, a + 2m, … contains infinitely many primes, and each of the φ(m) allowed remainders gets about the same share.',
      uni: 'π(x; q, a) ~ π(x)/φ(q) for gcd(a, q) = 1. This is why live columns have equal expected counts.',
      pro: 'Prime number theorem for APs; uniform for q ≤ (log x)^A (Siegel–Walfisz), on average to √x (Bombieri–Vinogradov).',
    },
    links: [W('Dirichlet%27s_theorem_on_arithmetic_progressions'), { label: '3Blue1Brown video', url: 'https://www.youtube.com/watch?v=EK32jo7i5LQ' }],
  },
  {
    id: 'dispersion', term: 'Dispersion (evenness)', aliases: ['dispersion'],
    def: {
      kid: 'How uneven the shares are. If you split candies by coin flips, some kids get a lot more. Primes split across columns more evenly than coin flips would.',
      teen: 'Variance of the column counts divided by what random chance would give. 1 = as uneven as random; 0.13 means primes are spread much more evenly.',
      uni: 'Var/E for counts over live residue classes. Below-Poisson variance in APs is predicted by Hooley and Montgomery’s work on variance of primes in progressions.',
      pro: 'Hooley–Montgomery: Σ_a (ψ(x; q, a) − x/φ(q))² ~ x log q for q in a suitable range, smaller than the naive x log x: primes in APs are “too even”.',
    },
    links: [W('Index_of_dispersion'), W('Barban%E2%80%93Davenport%E2%80%93Halberstam_theorem', 'Barban–Davenport–Halberstam')],
  },
  {
    id: 'chebyshev', term: 'Chebyshev’s bias', aliases: ['chebyshev’s bias', "chebyshev's bias", 'chebyshev bias', 'prime race', 'prime races'],
    def: {
      kid: 'Primes that leave remainder 3 when divided by 4 are almost always slightly ahead in a race with those that leave remainder 1, even though in the long run it’s a tie.',
      teen: 'Count primes ending in remainder 3 vs 1 (mod 4): the 3s lead almost all the time. The lead is tiny and comes from how squares behave, not from a hidden pattern.',
      uni: 'π(x; 4, 3) > π(x; 4, 1) for most x. The bias comes from squares: non-residue classes start ahead by ~√x/ln x. Rubinstein–Sarnak: logarithmic density 0.9959.',
      pro: 'Rubinstein–Sarnak (1994): under GRH + LI, δ(P_{4;3,1}) ≈ 0.9959. The bias is the Li(√x)/2 term from prime squares in the explicit formula.',
    },
    links: [W('Chebyshev%27s_bias'), { label: 'Rubinstein & Sarnak (1994)', url: 'https://projecteuclid.org/journals/experimental-mathematics/volume-3/issue-3/Chebyshevs-bias/em/1048515870.full' }],
  },
  {
    id: 'lemke', term: 'Last-digit bias (Lemke Oliver–Soundararajan)', aliases: ['lemke oliver–soundararajan', 'lemke oliver', 'last-digit bias', 'last digit bias'],
    def: {
      kid: 'If one prime ends in 1, the next prime is less likely to end in 1 too. Up to ten billion, a last digit repeats only about 18 times in 100, not 25.',
      teen: 'Consecutive primes avoid repeating their last digit: repeats happen 18.5% of the time up to 10¹⁰ instead of 25%. Found in 2016; explained by Hardy–Littlewood.',
      uni: 'Transition frequencies of consecutive primes mod q are biased against repeats, with a lower-order term ~ (log log x)/log x predicted by the k-tuple conjecture.',
      pro: 'Lemke Oliver & Soundararajan, PNAS 113 (2016): bias of order log log x / log x from Hardy–Littlewood with a second-order correction. Native run: 18.53% repeats to 10¹⁰.',
    },
    links: [{ label: 'Quanta (2016)', url: 'https://www.quantamagazine.org/mathematicians-discover-prime-conspiracy-20160313/' }, { label: 'arXiv paper', url: 'https://arxiv.org/abs/1603.03720' }],
  },
  {
    id: 'hl', term: 'Hardy–Littlewood conjecture', aliases: ['hardy–littlewood', 'hardy-littlewood', 'hardy and littlewood', 'k-tuple', 'k-tuples'],
    def: {
      kid: 'A famous recipe that predicts how often prime “pairs” like 11 and 13 show up. Nobody has proved it, but every computer check agrees with it.',
      teen: 'A formula for how many prime pairs (p, p + 2), (p, p + 6) … there are up to x. It works by checking which remainders small primes forbid, then multiplying the odds.',
      uni: 'The k-tuple conjecture: #{n ≤ x: n + h₁, …, n + h_k all prime} ~ 𝔖(H) x/(ln x)^k with singular series 𝔖(H) = ∏_p (1 − ν_p(H)/p)(1 − 1/p)^{−k}.',
      pro: 'First Hardy–Littlewood conjecture (1923). Unproved for any k ≥ 2; consistent with all computations. Gives twin constant 2C₂ ≈ 1.3203 and the gap-distribution corrections.',
    },
    links: [W('First_Hardy%E2%80%93Littlewood_conjecture'), { label: 'MathWorld', url: 'https://mathworld.wolfram.com/k-TupleConjecture.html' }],
  },
  {
    id: 'conjecture-f', term: 'Conjecture F', aliases: ['conjecture f'],
    def: {
      kid: 'The Hardy–Littlewood recipe for lines in the Ulam spiral: it predicts which lines are full of primes.',
      teen: 'Predicts how many primes a quadratic like 4k² + 2k + 41 produces. Lines that avoid small factors (like Euler’s 41-line) are bright.',
      uni: 'For f(k) = ak² + bk + c, #{k ≤ x: f(k) prime} ~ C(f) · x/ln x, with C(f) from the number of roots of f mod each small p.',
      pro: 'Hardy–Littlewood Conjecture F (1923), the quadratic case of Bateman–Horn. Unproved; matches numerics well.',
    },
    links: [W('Bateman%E2%80%93Horn_conjecture', 'Wikipedia: Bateman–Horn'), W('Ulam_spiral', 'Wikipedia: Ulam spiral')],
  },
  {
    id: 'twin', term: 'Twin primes', aliases: ['twin primes', 'twin prime', 'cousin primes'],
    def: {
      kid: 'Primes that are 2 apart, like 17 and 19. Cousin primes are 4 apart, like 7 and 11.',
      teen: 'Prime pairs (p, p + 2). Nobody knows if there are infinitely many, but Hardy–Littlewood predicts how many and the counts match.',
      uni: 'π₂(x) ~ 2C₂ x/(ln x)², C₂ ≈ 0.6602. Gaps of 6 are more common than 2 or 4 because 6 dodges divisibility by 2 and 3.',
      pro: 'Twin prime conjecture open; bounded gaps proved (Zhang 2013; Maynard–Tao; gap ≤ 246, Polymath8b).',
    },
    links: [W('Twin_prime')],
  },
  {
    id: 'gap', term: 'Prime gap', aliases: ['prime gaps', 'prime gap', 'gaps'],
    def: {
      kid: 'How far it is from one prime to the next. Near a million the average gap is about 14.',
      teen: 'The distance between consecutive primes. Its average near N is ln N, but gaps that are multiples of 6 are favored because they avoid 2 and 3.',
      uni: 'g_n = p_{n+1} − p_n; mean ~ ln p_n. The distribution is near-exponential with periodic corrections from the singular series.',
      pro: 'Cramér conjectured maximal gaps ~ (ln x)²; Granville argues they reach at least 2e^{−γ}(ln x)². The gap distribution matches an HL-weighted Poisson model at moderate scales.',
    },
    links: [W('Prime_gap')],
  },
  {
    id: 'ulam', term: 'Ulam spiral', aliases: ['ulam spiral', 'ulam lines'],
    def: {
      kid: 'Write numbers in a square spiral and color the primes: they line up on diagonals. Discovered by Stanisław Ulam while doodling in a boring talk.',
      teen: 'Diagonals of the spiral are quadratic formulas like 4k² + 2k + 41. Some formulas can’t be divisible by small primes, so their diagonals are bright.',
      uni: 'Diagonals are quadratic polynomials in k; their prime density follows Conjecture F, so brightness is again small-prime divisibility.',
      pro: 'Quadratic sequences; brightness ∝ C(f), the Bateman–Horn constant. Same mechanism as the triangle, on a parabola.',
    },
    links: [W('Ulam_spiral'), { label: 'Numberphile', url: 'https://www.youtube.com/watch?v=iFuR97YcSLM' }],
  },
  {
    id: 'fourier', term: 'Fourier spectrum', aliases: ['fourier transform', 'fourier spectrum', 'spectrum'],
    def: {
      kid: 'A way to find hidden rhythms, like hearing the separate notes in a chord. For primes, the only rhythms are “skip evens”, “skip multiples of 3”, and so on.',
      teen: 'Breaks a sequence into waves. Peaks mean repeating patterns. The primes’ peaks sit exactly at fractions like 1/2, 1/3, 1/6: the rhythms of small-prime divisibility.',
      uni: 'DFT of the prime indicator. Peaks at a/q with power ∝ (μ(q)/φ(q))² (Ramanujan sums); between peaks the spectrum is flat noise.',
      pro: 'Line spectrum at rationals a/q with weight μ(q)/φ(q) (the Ramanujan expansion of the singular series), plus a continuous part consistent with white noise at the measured scales.',
    },
    links: [W('Discrete_Fourier_transform'), W('Ramanujan%27s_sum', 'Ramanujan sums')],
  },
  {
    id: 'fractal', term: 'Fractal dimension', aliases: ['fractal dimension', 'box-counting', 'fractal'],
    def: {
      kid: 'A number that says how “crinkly” a shape is. A line is 1, a filled square is 2, and fractals sit in between.',
      teen: 'Count how many boxes of shrinking size you need to cover the shape. How fast that count grows gives the dimension. The triangle’s blanks score 1.953.',
      uni: 'Box-counting dimension: slope of log N(ε) vs log(1/ε). Real blanks and the pure gcd mask both measure 1.953, so the “fractal” is the gcd lattice.',
      pro: 'Box-counting over 4–6 scales; finite-size estimate. The gcd set is self-similar under (y, r) ↦ (ky, kr), which is the source of the fractal look.',
    },
    links: [W('Box_counting', 'Wikipedia: box counting'), W('Fractal_dimension')],
  },
  {
    id: 'miller-rabin', term: 'Miller–Rabin test', aliases: ['miller–rabin', 'miller-rabin'],
    def: {
      kid: 'A fast check for whether a huge number is prime, without trying every divisor. It uses a trick with powers that primes always pass.',
      teen: 'Raise a few test numbers to big powers mod n. Primes pass every time; composites almost never do. With the right test numbers it is exact below 2⁶⁴.',
      uni: 'Strong-probable-prime test from Fermat’s little theorem. 12 fixed bases are deterministic for n < 2⁶⁴; the app runs it in Montgomery form.',
      pro: 'SPRP test; the first 12 prime bases are deterministic below 3.18·10²³ (so for all of u64). Montgomery reduction avoids u128 division in WebAssembly.',
    },
    links: [W('Miller%E2%80%93Rabin_primality_test')],
  },
  {
    id: 'mertens', term: 'Mertens’ theorem', aliases: ['mertens’ theorem', "mertens' theorem", 'mertens'],
    def: {
      kid: 'Explains why crossing off more and more small primes helps less and less: each new prime removes a smaller slice.',
      teen: 'After crossing off multiples of all primes up to P, the share left is about 0.56/ln P. Each extra prime helps less.',
      uni: '∏_{p≤P}(1 − 1/p) ~ e^{−γ}/ln P. It sets how much a wheel can concentrate primes: the survivors’ prime rate matches theory (Lab E1).',
      pro: 'Mertens’ third theorem. Sieving to √N leaves ∏_{p≤√N}(1 − 1/p) ≈ 2e^{−γ}/ln N ≈ 1.12/ln N, not 1/ln N: the classic sieve-theory gap.',
    },
    links: [W('Mertens%27_theorems')],
  },
  {
    id: 'semiprime', term: 'Semiprime', aliases: ['semiprimes', 'semiprime'],
    def: {
      kid: 'A number made by multiplying exactly two primes, like 15 = 3 × 5. Online security uses gigantic ones.',
      teen: 'N = p × q with p, q prime. Finding p and q from N is easy for small N and believed to be extremely hard for 600-digit N. That is what RSA relies on.',
      uni: 'Products of two primes. The Lab’s leak test asks whether triangle features of N tell anything about p mod m; mutual information is at the shuffled baseline.',
      pro: 'Hardness of factoring balanced semiprimes underpins RSA; best known classical algorithm is GNFS, L_N[1/3, (64/9)^{1/3}].',
    },
    links: [W('Semiprime')],
  },
  {
    id: 'rsa', term: 'RSA', aliases: ['rsa'],
    def: {
      kid: 'A way computers lock messages. The lock is a giant number made from two secret primes; to open it you’d need to find them.',
      teen: 'Public-key encryption whose security depends on factoring N = p·q being hard. A rule that predicted primes or factors at huge N would break it; nothing here does.',
      uni: 'Rivest–Shamir–Adleman (1977). Breaking it is at most as hard as factoring N; sieve-type patterns are already used by the best factoring algorithms (and don’t suffice).',
      pro: 'RSA-2048: N ~ 2²⁰⁴⁸. GNFS is the best classical attack; Shor’s algorithm is the known quantum threat. Residue structure is already priced into GNFS.',
    },
    links: [W('RSA_(cryptosystem)'), W('General_number_field_sieve', 'Number field sieve')],
  },
  {
    id: 'mutual-info', term: 'Mutual information (bits)', aliases: ['mutual information', 'bits per integer', 'information gain'],
    def: {
      kid: 'How much knowing one thing helps you guess another. Zero bits means it doesn’t help at all.',
      teen: 'Measured in bits: 1 bit is one perfect yes/no answer. The Lab measures how many bits a pattern gives about whether a number is prime or what its factor is.',
      uni: 'I(X; Y) = H(X) − H(X | Y). Compared against a shuffled baseline to remove finite-sample bias; z-scores say whether the excess is real.',
      pro: 'Plug-in MI with permutation null; bias ≈ (|X|−1)(|Y|−1)/(2n ln 2). The positive control verifies power.',
    },
    links: [W('Mutual_information')],
  },
  {
    id: 'z', term: 'z-score', aliases: ['z-score', 'z-scores', 'sd of the fakes', 'standard deviations'],
    def: {
      kid: 'How surprising a result is. Around 0 to 2 is normal luck; 4 or more is very surprising.',
      teen: 'How many “typical wobbles” (standard deviations) a result is away from what chance predicts. Above about 4, we call it real.',
      uni: 'z = (observed − expected)/SE. We treat |z| > 4 as signal, given the many tests run (a look-elsewhere margin).',
      pro: 'Gaussian approximation to the null; |z| > 4 ≈ p < 6·10⁻⁵ two-sided, a rough Bonferroni margin across the Lab’s tests.',
    },
    links: [W('Standard_score')],
  },
  {
    id: 'trial-division', term: 'Trial division', aliases: ['trial division', 'trial-division'],
    def: {
      kid: 'The simplest way to split a number into primes: try dividing by 2, then 3, then 5, and so on, until one fits.',
      teen: 'Divide N by 2, 3, 5, 7, … up to √N. The first divisor that leaves no remainder is the smallest prime factor. Work grows like the size of that factor.',
      uni: 'Test divisors d ≤ √N (a wheel skips multiples of 2 and 3). Finding a factor p costs about p/3 divisions, so balanced semiprimes cost ~√N: exponential in the number of digits.',
      pro: 'O(p) divisions for smallest factor p (O(√N) worst case); still the right first step for tiny factors before rho, ECM or a sieve method.',
    },
    links: [W('Trial_division')],
  },
  {
    id: 'pollard-rho', term: 'Pollard’s rho', aliases: ['pollard’s rho', "pollard's rho", 'pollard rho', 'rho method'],
    def: {
      kid: 'A clever trick for finding a factor: follow a number that keeps jumping around until it starts going in a loop. The loop gives the factor away.',
      teen: 'Repeat x → x² + c (mod N). Secretly, the same sequence taken mod the hidden prime p must loop after about √p steps. When two values collide mod p, gcd(difference, N) reveals p.',
      uni: 'Iterate f(x) = x² + c mod N; mod p the orbit is eventually periodic with tail + cycle ≈ √(πp/2) (birthday paradox). Floyd’s cycle detection finds a collision, gcd(x − y, N) = p. Expected work ~ √p.',
      pro: 'Pollard (1975), Brent’s variant (1980). Heuristic O(p^{1/2}) modular multiplications for smallest factor p, assuming x² + c behaves like a random map mod p.',
    },
    links: [W('Pollard%27s_rho_algorithm'), { label: 'Pollard (1975), BIT', url: 'https://doi.org/10.1007/BF01933667' }],
  },
  {
    id: 'birthday', term: 'Birthday paradox', aliases: ['birthday paradox', 'birthday bound', 'birthday problem'],
    def: {
      kid: 'In a class of just 23 kids, there’s a better-than-even chance two share a birthday. Repeats show up much sooner than you’d guess.',
      teen: 'With m possible values, a repeat is likely after only about √m random picks, not m. That’s why Pollard’s rho finds a factor p in about √p steps.',
      uni: 'For uniform draws from m values, the expected first collision is at √(πm/2). Rho’s tail + cycle length mod p follows the same law.',
      pro: 'E[first collision] = √(πm/2) + O(1); for a random map the expected rho length ρ = μ + λ ~ √(πm/2), with μ, λ each ~ √(πm/8).',
    },
    links: [W('Birthday_problem')],
  },
  {
    id: 'floyd', term: 'Floyd’s cycle detection', aliases: ['floyd’s cycle detection', "floyd's cycle detection", 'tortoise and hare', 'cycle detection'],
    def: {
      kid: 'A tortoise walks one step at a time and a hare walks two. If the path loops, the hare is sure to catch up with the tortoise.',
      teen: 'Move one pointer one step and another two steps. If the sequence loops they meet, and they meet within one lap of the loop, using almost no memory.',
      uni: 'Compare xᵢ with x₂ᵢ; they coincide first at some i ≤ μ + λ. Rho checks gcd(xᵢ − x₂ᵢ, N) at each step, so it notices the collision mod p without knowing p.',
      pro: 'O(μ + λ) steps, O(1) memory; Brent’s power-of-two variant saves about a third of the work and batches gcds.',
    },
    links: [W('Cycle_detection')],
  },
  {
    id: 'correlation', term: 'Correlation', aliases: ['correlation', 'correlate'],
    def: {
      kid: 'Whether two things go up and down together. 1 means always together, 0 means no connection.',
      teen: 'A number from −1 to 1 measuring how well two lists move together. The triangle’s mirror cells correlate strongly, but fake primes do too.',
      uni: 'Pearson r. Raw partner counts correlate through the shared expectation; after subtracting the model, residual correlation is ~0.',
      pro: 'Pearson r with null SE ≈ 1/√n. Report the residual (model-subtracted) correlation, not the raw one.',
    },
    links: [W('Pearson_correlation_coefficient')],
  },
];

const M = (page: string): Source => ({ label: 'MathWorld', url: `https://mathworld.wolfram.com/${page}.html` });

/** Terms for Factoring Lab's later chapters. Only the lab build shows them, so the GitHub Pages explainer stays as it was. */
export const LAB_TERMS: GlossaryTerm[] = [
  {
    id: 'smooth', term: 'Smooth number', aliases: ['smooth numbers', 'smooth number', 'b-smooth', 'smoothness'],
    def: {
      kid: 'A number made only of small primes, like 360 = 2 · 2 · 2 · 3 · 3 · 5. They are easy to split up.',
      teen: 'N is B-smooth when every prime factor of N is at most B. 360 is 5-smooth. Smooth numbers get rarer as numbers grow, and how fast they thin out decides how fast factoring can be.',
      uni: 'Ψ(x, y) counts y-smooth integers up to x; Ψ(x, x^{1/u}) ≈ x·ρ(u) with ρ Dickman’s function. Every sub-exponential factoring method searches for smooth values.',
      pro: 'Canfield–Erdős–Pomerance: Ψ(x, L_x[1/2, a]) = x·L_x[1/2, −1/(2a) + o(1)], which balances the cost in QS/NFS and gives their L[1/2] and L[1/3] running times.',
    },
    links: [W('Smooth_number'), M('SmoothNumber')],
  },
  {
    id: 'dickman', term: 'Dickman’s ρ function', aliases: ['dickman’s ρ', "dickman's ρ", 'dickman function', 'dickman rho', 'dickman'],
    def: {
      kid: 'A curve that tells you how rare numbers made only of small primes are. It drops fast.',
      teen: 'ρ(u) is the chance that a random number up to x has all its prime factors below x^{1/u}. ρ(2) ≈ 0.31, ρ(3) ≈ 0.049, ρ(5) ≈ 0.00035.',
      uni: 'ρ(u) = 1 on [0, 1] and uρ′(u) = −ρ(u − 1); Ψ(x, x^{1/u}) ~ x·ρ(u). It decays roughly like u^{−u}.',
      pro: 'Dickman (1930); ρ(u) = exp(−u(log u + log log u − 1 + o(1))). Hildebrand and Tenenbaum give uniform ranges for Ψ(x, y) ≈ xρ(u).',
    },
    links: [W('Dickman_function'), M('DickmanFunction')],
  },
  {
    id: 'pm1', term: 'Pollard’s p − 1', aliases: ['pollard’s p − 1', "pollard's p − 1", 'pollard p − 1', 'p − 1 method', 'pollard’s p-1', "pollard's p-1", 'p-1 method'],
    def: {
      kid: 'A factoring trick that works when one secret prime, minus 1, is made only of small numbers.',
      teen: 'Raise a number to a power built from many small primes, mod N. If p − 1 divides that power, Fermat’s little theorem makes the result 1 mod p, and a gcd with N pops out p.',
      uni: 'Compute a^M mod N with M = lcm(1..B); if p − 1 is B-smooth then p | gcd(a^M − 1, N). Cost ~ B log B multiplications; useless when p − 1 has a large prime factor.',
      pro: 'Pollard (1974). Stage 2 allows one prime of p − 1 up to B₂. It motivated the “strong primes” advice, which random large primes make moot (Rivest–Silverman).',
    },
    links: [W('Pollard%27s_p_%E2%88%92_1_algorithm'), { label: 'Pollard (1974)', url: 'https://doi.org/10.1017/S0305004100049252' }],
  },
  {
    id: 'fermat-method', term: 'Fermat’s factorization method', aliases: ['fermat’s method', "fermat's method", 'fermat factorization', 'fermat’s factorization', "fermat's factorization"],
    def: {
      kid: 'If the two secret primes are close together, start at the square root of N and step up until N shows up as a difference of two squares.',
      teen: 'Write N = a² − b² = (a − b)(a + b). Start with a = ⌈√N⌉ and step up until a² − N is a perfect square. Fast only when p and q are close.',
      uni: 'Steps needed ≈ (q − p)² / (8√N), so it finds p and q at once when |p − q| is below about N^{1/4}; otherwise it is slower than trial division.',
      pro: 'Lehman and Hart’s variants make it a sound O(N^{1/3}) method; in practice it catches keys whose primes are too close (Böck 2022: “Fermat factorization in the wild”).',
    },
    links: [W('Fermat%27s_factorization_method'), M('FermatsFactorizationMethod')],
  },
  {
    id: 'qs', term: 'Quadratic sieve', aliases: ['quadratic sieve', 'quadratic sieves', 'factor base'],
    def: {
      kid: 'A big factoring machine: it collects lots of numbers made of small primes and combines them so two squares match.',
      teen: 'Look at (x² − N) for x near √N, keep the ones made only of small primes (the factor base), then combine some so their product is a perfect square. That gives X² ≡ Y² mod N, and gcd(X − Y, N) is often a factor.',
      uni: 'Sieve Q(x) = (x + ⌈√N⌉)² − N over a factor base of primes with (N/p) = 1, collect slightly more smooth relations than primes, find a dependency mod 2 with linear algebra, take gcd. Cost L_N[1/2, 1].',
      pro: 'Pomerance (1981); MPQS and SIQS variants. Fastest general method below roughly 100 digits; the number field sieve wins beyond.',
    },
    links: [W('Quadratic_sieve'), M('QuadraticSieve')],
  },
  {
    id: 'ecm', term: 'Elliptic curve method', aliases: ['elliptic curve method', 'elliptic-curve method', 'lenstra ecm', 'ecm', 'elliptic curve', 'elliptic curves'],
    def: {
      kid: 'Like p − 1, but with lots of different curvy shapes to try. One of them is likely to be lucky.',
      teen: 'Do arithmetic on points of a random elliptic curve mod N. If the curve’s size mod p happens to be made of small primes, an impossible division appears, and the gcd that blocked it is a factor. Unlucky? Pick another curve.',
      uni: 'Lenstra (1987): the group order #E(F_p) varies in [p + 1 − 2√p, p + 1 + 2√p]; a B-smooth order lets kP hit the identity mod p. Expected cost L_p[1/2, √2], depending on the smallest factor p.',
      pro: 'Montgomery and Edwards curves, stage 2 with FFT continuation; the record finds factors of about 80 digits. Best when N has a medium-sized factor.',
    },
    links: [W('Lenstra_elliptic-curve_factorization'), M('EllipticCurveFactorizationMethod')],
  },
  {
    id: 'batch-gcd', term: 'Batch GCD', aliases: ['batch gcd', 'batch-gcd', 'shared factors', 'shared factor'],
    def: {
      kid: 'Compare a huge pile of locks at once and find any two that were made with the same secret prime.',
      teen: 'If two RSA keys share a prime, gcd(N₁, N₂) reveals it instantly. Batch GCD checks millions of keys against each other without trying every pair.',
      uni: 'Product tree of all moduli, then a remainder tree computing P mod N_i², then gcd(N_i, (P mod N_i²)/N_i). Quasi-linear in the total size.',
      pro: 'Bernstein’s batch method; Heninger et al. (2012) and Lenstra et al. (2012) factored tens of thousands of real TLS and SSH keys this way, caused by poor entropy at boot.',
    },
    links: [W('RSA_(cryptosystem)#Faulty_key_generation'), { label: 'Heninger et al., “Mining your Ps and Qs” (2012)', url: 'https://factorable.net/' }],
  },
  {
    id: 'safe-prime', term: 'Safe prime', aliases: ['safe primes', 'safe prime', 'strong primes', 'strong prime'],
    def: {
      kid: 'A prime p where p − 1 is just 2 times another prime. Pollard’s p − 1 trick can’t get a grip on it.',
      teen: 'p is a safe prime when p = 2r + 1 with r also prime, so p − 1 has one huge prime factor and is never smooth. “Strong” primes are a looser version of the same idea.',
      uni: 'p = 2r + 1, r prime (r is a Sophie Germain prime). Stage-1 p − 1 needs the order of a mod p to divide M, which a safe p prevents for any B < r.',
      pro: 'FIPS 186-5 allows random primes or primes with conditions (large prime factors of p ± 1); Rivest and Silverman (1999) argue random large primes already make p − 1 hopeless and ECM makes the structure moot.',
    },
    links: [W('Safe_and_Sophie_Germain_primes'), M('SafePrime')],
  },
  {
    id: 'brent', term: 'Brent’s cycle detection', aliases: ['brent’s variant', "brent's variant", 'brent’s cycle', "brent's cycle"],
    def: {
      kid: 'A faster way to notice a loop: the tortoise waits and teleports to the hare at 1, 2, 4, 8… steps.',
      teen: 'Instead of a tortoise and hare both moving, Brent keeps one point fixed and jumps it forward at powers of two. Fewer steps find the same loop.',
      uni: 'Brent (1980) moves the saved point at powers of two and batches many differences into one gcd; about 24% faster than Floyd for rho.',
      pro: 'Brent, BIT 20 (1980); with product-of-differences batching, rho costs one modular multiplication per step plus rare gcds.',
    },
    links: [W('Cycle_detection#Brent%27s_algorithm'), { label: 'Brent (1980), BIT', url: 'https://doi.org/10.1007/BF01933190' }],
  },
  // ── FL-6 terms (docs/11) ──
  {
    id: 'continued-fraction', term: 'Continued fraction', aliases: ['continued fraction', 'continued fractions', 'convergent', 'convergents'],
    def: {
      kid: 'A way to write a fraction as “this many whole ones, plus one over (that many, plus one over …)”. Chopping it off early gives the best simple fractions that come close to the number.',
      teen: 'Every number x can be written x = a₀ + 1/(a₁ + 1/(a₂ + …)). Stopping after k terms gives a convergent, a fraction that approximates x better than any fraction with a smaller denominator. Euclid’s algorithm computes the terms.',
      uni: 'Convergents hₖ/kₖ satisfy |x − hₖ/kₖ| < 1/kₖ², and any fraction with |x − a/b| < 1/(2b²) is a convergent. Wiener’s attack, CFRAC and the period recovery in Shor’s algorithm all use this.',
      pro: 'Best rational approximations of the second kind; the number of partial quotients of a/b with b ≈ N averages (12 ln 2/π²) ln N (Lévy, Gauss–Kuzmin).',
    },
    links: [W('Continued_fraction'), M('ContinuedFraction')],
  },
  {
    id: 'wiener', term: 'Wiener’s attack', aliases: ['wiener’s attack', "wiener's attack", 'wiener attack'],
    def: {
      kid: 'If the secret number that opens an RSA lock is small, a fraction trick finds it from the public numbers alone.',
      teen: 'If the private exponent d is below about N^¼/3, then k/d is a convergent of e/N, so trying each convergent reveals d and then φ(N), which splits N.',
      uni: 'From e·d − 1 = k·φ(N) and φ(N) ≈ N, |e/N − k/d| < 1/(2d²) when d < N^¼/3, so k/d is a convergent; the correct one gives a φ whose discriminant (N − φ + 1)² − 4N is a perfect square.',
      pro: 'Wiener (1990); Boneh–Durfee (2000) extend the bound to d < N^{0.292} with Coppersmith’s lattice method.',
    },
    links: [W('Wiener%27s_attack'), { label: 'Wiener (1990), IEEE Trans. IT', url: 'https://doi.org/10.1109/18.54902' }],
  },
  {
    id: 'rsa-exponents', term: 'Public and private exponent', aliases: ['private exponent', 'public exponent', 'secret exponent'],
    def: {
      kid: 'RSA uses two special numbers, one to lock and one to unlock. The locking number can be public. The unlocking one must stay secret.',
      teen: 'RSA picks e (public) and d (private) with e·d ≡ 1 mod φ(N). Anyone can lock with e: c = mᵉ mod N. Only d unlocks: m = cᵈ mod N.',
      uni: 'd = e⁻¹ mod φ(N) = (p − 1)(q − 1). Typical e is 65537 (fast to lock); d is then about as large as N. A small d speeds up decryption but is exactly what Wiener’s attack exploits.',
      pro: 'd may be taken modulo λ(N) = lcm(p − 1, q − 1); implementations use CRT decryption with d mod (p − 1) and d mod (q − 1), where only these short values matter.',
    },
    links: [W('RSA_(cryptosystem)#Key_generation'), M('RSAEncryption')],
  },
  {
    id: 'crt', term: 'Chinese remainder theorem', aliases: ['chinese remainder theorem', 'crt'],
    def: {
      kid: 'If you know the leftover after dividing by 3, by 5 and by 7, you know the number up to 105. Different clocks together tell you the time of the whole cycle.',
      teen: 'For pairwise coprime moduli m₁ … mₖ, the system x ≡ rᵢ (mod mᵢ) has exactly one solution modulo m₁·…·mₖ. It combines many small remainders into one big one.',
      uni: 'x = Σ rᵢ Mᵢ (Mᵢ⁻¹ mod mᵢ) with Mᵢ = M/mᵢ. RSA decryption uses it to work mod p and mod q separately; Håstad’s broadcast attack uses it to rebuild mᵉ over the integers.',
      pro: 'ℤ/M ≅ ∏ ℤ/mᵢ as rings; the isomorphism is what turns one hard modular problem into several easy ones, and also what leaks a message sent to several recipients.',
    },
    links: [W('Chinese_remainder_theorem'), M('ChineseRemainderTheorem')],
  },
  {
    id: 'hastad', term: 'Håstad’s broadcast attack', aliases: ['håstad’s broadcast attack', "håstad's broadcast attack", 'hastad’s broadcast attack', 'broadcast attack', 'håstad'],
    def: {
      kid: 'If you send the same plain message to three people, each with a small lock, someone listening can combine the three locked copies and read it.',
      teen: 'With e = 3, send m to three recipients and the three ciphertexts are m³ mod N₁, N₂, N₃. The Chinese remainder theorem gives m³ mod N₁N₂N₃, and since m³ is smaller than that, an ordinary cube root returns m.',
      uni: 'Needs k ≥ e recipients and no padding that changes m per recipient; Håstad (1988) extended it to known linear paddings aᵢm + bᵢ with lattice reduction, which is why padding must be randomized (OAEP), not just distinct.',
      pro: 'Håstad, SIAM J. Comput. 17 (1988); Coppersmith (1997) generalized it: any known polynomial relation among enough plaintexts falls, so the randomness has to be unknown.',
    },
    links: [W('Coppersmith%27s_attack'), { label: 'Håstad (1988), SIAM J. Comput.', url: 'https://doi.org/10.1137/0217019' }],
  },
  {
    id: 'common-modulus', term: 'Common modulus', aliases: ['common modulus', 'shared modulus'],
    def: {
      kid: 'Two people locked with locks built from the same big number. Anyone who sees both locked copies of one message can read it.',
      teen: 'If the same message is encrypted under one modulus N with two exponents e₁ and e₂ that share no factor, then Bézout gives a·e₁ + b·e₂ = 1 and m = c₁ᵃ·c₂ᵇ mod N. No factoring is needed.',
      uni: 'Simmons (1983). A further weakness (DeLaurentis, 1984): whoever holds one key pair (e, d) for N can factor N, so sharing a modulus between users is never safe.',
      pro: 'Factoring N from (e, d) is deterministic-polynomial-time equivalent to factoring (May 2004), and probabilistic in practice via square roots of 1 mod N.',
    },
    links: [W('RSA_(cryptosystem)#Faulty_key_generation'), { label: 'Simmons (1983), Cryptologia', url: 'https://doi.org/10.1080/0161-118391857900' }],
  },
  {
    id: 'lucas', term: 'Lucas sequence', aliases: ['lucas sequence', 'lucas sequences'],
    def: {
      kid: 'A cousin of the Fibonacci numbers, where each number comes from the two before it with a twist. It has a repeating rhythm just like powers do.',
      teen: 'Vₙ(P) starts at 2 and P and follows Vₙ₊₁ = P·Vₙ − Vₙ₋₁. It behaves like αⁿ + α⁻ⁿ where α is a root of x² − Px + 1, so mod p it has a period dividing p − 1 or p + 1.',
      uni: 'Doubling Vₘₖ = Vₘ(Vₖ(P)) lets you raise “to a power” in log steps; mod p the period divides p − (D/p) with D = P² − 4, which is what Williams’ p + 1 method uses.',
      pro: 'Lehmer–Lucas theory: Vₙ(P, 1) over 𝔽_p lives in the norm-one torus of 𝔽_{p²}, a group of order p + 1 when D is a non-residue, p − 1 otherwise.',
    },
    links: [W('Lucas_sequence'), M('LucasSequence')],
  },
  {
    id: 'pp1', term: 'Williams’ p + 1', aliases: ['williams’ p + 1', "williams' p + 1", 'williams’s p + 1', 'p + 1 method', 'williams p + 1'],
    def: {
      kid: 'Like the p − 1 trick, but for secret primes where p + 1 is made of small numbers.',
      teen: 'Pollard’s p − 1 needs p − 1 smooth. Williams’ p + 1 swaps the powers for a Lucas sequence and works when p + 1 is smooth instead (and when it is not lucky, it falls back to p − 1).',
      uni: 'Compute V_M(P) mod N with M the product of prime powers up to B; if D = P² − 4 is a non-residue mod p and p + 1 | M, then p | gcd(V_M − 2, N). Each seed P succeeds with probability ½ on a p + 1-smooth prime.',
      pro: 'Williams (1982); stage 2 and Montgomery-style chains apply; the same idea gives the Φₙ methods (cyclotomic) for p² + p + 1 and beyond.',
    },
    links: [W('Williams%27s_p_%2B_1_algorithm'), { label: 'Williams (1982), Math. Comp.', url: 'https://doi.org/10.1090/S0025-5718-1982-0658227-7' }],
  },
  {
    id: 'quadratic-residue', term: 'Quadratic residue', aliases: ['quadratic residue', 'quadratic residues', 'quadratic non-residue', 'non-residue', 'nonresidue'],
    def: {
      kid: 'A number that is a perfect square when you only look at leftovers. Half of the possible leftovers are, and half are not.',
      teen: 'a is a quadratic residue mod p when x² ≡ a (mod p) has a solution. For an odd prime p, exactly half of the nonzero residues are; the Legendre symbol (a/p) says which.',
      uni: '(a/p) = a^{(p−1)/2} mod p ∈ {1, −1}. It matters in QS (the factor base keeps primes with (N/p) = 1), in ECM, and in Williams’ p + 1 (the sign of (D/p) selects p − 1 or p + 1).',
      pro: 'Quadratic reciprocity computes (a/p) quickly without knowing p’s factorization; for composite N the Jacobi symbol is computable but does not decide residuosity (the quadratic residuosity problem).',
    },
    links: [W('Quadratic_residue'), M('QuadraticResidue')],
  },
  {
    id: 'cfrac', term: 'CFRAC', aliases: ['cfrac', 'continued fraction factorization', 'continued fraction factoring', 'cfrac method'],
    def: {
      kid: 'A way to split a number using the staircase of whole numbers that its square root makes.',
      teen: 'Expand √N as a continued fraction. Every step gives a square that is almost N, and the leftover is small. Keep the leftovers made of small primes, combine them into X² ≡ Y² (mod N), and take a gcd.',
      uni: 'Aₖ² ≡ (−1)^{k+1}Qₖ₊₁ (mod N) with Qₖ < 2√N; keep the B-smooth Q, solve the GF(2) system on exponent vectors (with a column for −1), then gcd(X − Y, N). Heuristic cost L_N[½, √2].',
      pro: 'Lehmer–Powers (1931); Morrison–Brillhart (1975) factored F₇ with it. It cannot sieve, so each Q is tested alone, which is why the quadratic sieve replaced it.',
    },
    links: [W('Continued_fraction_factorization'), M('ContinuedFractionFactorizationAlgorithm'), { label: 'Morrison and Brillhart (1975), Math. Comp.', url: 'https://doi.org/10.1090/S0025-5718-1975-0371800-5' }],
  },
  {
    id: 'shor', term: 'Shor’s algorithm', aliases: ['shor’s algorithm', "shor's algorithm", 'shor algorithm', 'period finding'],
    def: {
      kid: 'A recipe for a quantum computer that finds how long a pattern of powers takes to repeat, which splits big numbers.',
      teen: 'Factoring N reduces to finding the period r of aˣ mod N. A quantum computer can look at all x at once and use a Fourier transform to read r off peaks; then gcd(a^{r/2} ± 1, N) gives factors.',
      uni: 'Superpose x, compute aˣ mod N reversibly, measure the second register, apply the QFT and measure c ≈ jQ/r. Continued fractions of c/Q recover r when gcd(j, r) = 1. Polynomial time in log N.',
      pro: 'Shor (1994, SIAM J. Comput. 1997). The Fourier step is cheap on a quantum computer and costs 2ᵗ amplitudes to simulate classically; the modular exponentiation is the expensive circuit (Beauregard 2n + 3 qubits).',
    },
    links: [W('Shor%27s_algorithm'), { label: 'Shor (1997), SIAM J. Comput.', url: 'https://doi.org/10.1137/S0097539795293172' }],
  },
  {
    id: 'qft', term: 'Quantum Fourier transform', aliases: ['quantum fourier transform', 'qft', 'fft'],
    def: {
      kid: 'A way of turning a repeating pattern into a few sharp spikes that show how often it repeats.',
      teen: 'The Fourier transform splits a signal into its repeat rates. The quantum version does that to all 2ᵗ amplitudes of t qubits using only about t² gates; a classical simulation uses the FFT.',
      uni: 'QFT_Q|x⟩ = Q^{−1/2} Σ_c e^{2πixc/Q}|c⟩. On a state that is periodic with period r it leaves peaks at multiples of Q/r. The classical FFT does the same on 2ᵗ numbers in O(Q log Q).',
      pro: 'Coppersmith (1994) gave the approximate QFT with O(t log t) gates. The simulation here is a radix-2 Cooley–Tukey FFT.',
    },
    links: [W('Quantum_Fourier_transform'), W('Fast_Fourier_transform')],
  },
  {
    id: 'logical-qubit', term: 'Logical qubit', aliases: ['logical qubit', 'logical qubits', 'noisy qubit', 'noisy qubits', 'physical qubit', 'physical qubits'],
    def: {
      kid: 'A quantum bit you can trust, built out of many shaky ones that check each other.',
      teen: 'Real qubits make mistakes constantly. Error correction spreads one reliable (logical) qubit over many noisy (physical) ones. Estimates for breaking RSA count both kinds.',
      uni: 'In a surface code a logical qubit of distance d uses about 2d² physical qubits; the Gidney–Ekerå and Gidney estimates for RSA-2048 assume a 10⁻³ gate error, a 1 µs cycle and a 10 µs reaction time.',
      pro: 'Counts of logical qubits (abstract circuit model) and of physical qubits (with distillation, routing and idle storage) differ by a factor of hundreds; the estimates here are the authors’ own and unreplicated by hardware.',
    },
    links: [W('Logical_qubit'), W('Surface_code'), { label: 'Gidney and Ekerå (2021), Quantum', url: 'https://doi.org/10.22331/q-2021-04-15-433' }],
  },
  {
    id: 'pqc', term: 'Post-quantum cryptography', aliases: ['post-quantum cryptography', 'post-quantum', 'pqc', 'harvest now, decrypt later', 'ml-kem', 'ml-dsa'],
    def: {
      kid: 'Locks designed so that even a quantum computer would not know a fast way to pick them.',
      teen: 'Post-quantum schemes rest on problems like lattices and hash functions, not on factoring. NIST published the first standards in August 2024 (ML-KEM, ML-DSA, SLH-DSA).',
      uni: 'FIPS 203 (ML-KEM, lattice key encapsulation), FIPS 204 (ML-DSA, lattice signatures), FIPS 205 (SLH-DSA, hash-based signatures); HQC chosen in 2025 as a backup KEM. Harvest-now-decrypt-later is the reason for moving long-lived secrets early.',
      pro: 'NIST IR 8547 sets deprecation after 2030 and disallowance after 2035 for RSA and elliptic-curve public-key algorithms.',
    },
    links: [W('Post-quantum_cryptography'), { label: 'FIPS 203 (ML-KEM)', url: 'https://doi.org/10.6028/NIST.FIPS.203' }],
  },
  {
    id: 'neural-net', term: 'Neural network', aliases: ['neural network', 'neural net', 'neural networks', 'relu', 'adam optimizer'],
    def: {
      kid: 'A program made of many little adjustable switches that learns by being shown examples.',
      teen: 'Layers of simple units multiply their inputs by weights, add them up and bend the result. Training nudges the weights to make fewer mistakes. A network with a hidden layer can learn rules a straight line cannot, like “this bit XOR that bit”.',
      uni: 'Here: 64 inputs, 16 ReLU units (max(0, z)), a sigmoid output and the log loss, trained with mini-batch Adam (momentum plus per-weight step sizes). It can represent XOR; a logistic model cannot.',
      pro: 'One hidden layer already approximates any continuous function on a compact set (universal approximation), so failure on proper keys means no signal in the inputs, not too small a model.',
    },
    links: [W('Multilayer_perceptron'), W('Universal_approximation_theorem')],
  },
  {
    id: 'benford', term: 'Benford’s law', aliases: ['benford’s law', "benford's law", 'benford law', 'leading digit', 'leading digits', 'first digit'],
    def: {
      kid: 'In many real lists of numbers, the first digit is 1 about a third of the time.',
      teen: 'The chance that the first digit is d is log₁₀(1 + 1/d): about 30% for 1, 17.6% for 2, down to 4.6% for 9. Primes do not follow it exactly; their pattern depends on how far you count.',
      uni: 'P(d) = log₁₀(1 + 1/d) holds for sets spread evenly in log scale. Primes up to 10ᵏ follow instead the prime-number-theorem prediction Σⱼ∫dt/ln t over [d·10ʲ, (d + 1)·10ʲ).',
      pro: 'Newcomb (1881), Benford (1938), Diaconis (1977) on summability and the failure of a natural limit for primes.',
    },
    links: [W('Benford%27s_law'), M('BenfordsLaw')],
  },
  {
    id: 'collatz', term: 'Collatz conjecture', aliases: ['collatz conjecture', 'collatz', '3x + 1', '3n + 1', 'stopping time'],
    def: {
      kid: 'Halve even numbers, triple-and-add-one odd ones, and you always seem to land on 1. Nobody knows if it always does.',
      teen: 'Start anywhere: if even, halve; if odd, multiply by 3 and add 1. Every number tried (far beyond a quintillion) reaches 1. The number of steps, the stopping time, jumps around unpredictably.',
      uni: 'The map n → n/2 or 3n + 1 has no known closed form for its stopping time; the conjecture is open. Here only the parity of the stopping time is used as a feature of N.',
      pro: 'Lagarias’s survey (1985) is the standard reference; heuristics suggest typical trajectories shrink by a factor 3/4 per step on average.',
    },
    links: [W('Collatz_conjecture'), M('CollatzProblem')],
  },
  {
    id: 'pisano', term: 'Pisano period', aliases: ['pisano period', 'fibonacci mod', 'fibonacci numbers mod'],
    def: {
      kid: 'Fibonacci numbers, looked at only by their last digit-ish leftovers, repeat in a loop.',
      teen: 'The Fibonacci numbers taken mod m repeat with a fixed period, the Pisano period. For m = 7 it is 16, so F_N mod 7 depends only on N mod 16.',
      uni: 'π(7) = 16; fast doubling gives F_N mod m in O(log N) multiplications.',
      pro: 'π(m) divides 2m·(…) for the usual cases; the doubling identities F₂ₖ = F_k(2F_{k+1} − F_k), F₂ₖ₊₁ = F_k² + F_{k+1}² are used here.',
    },
    links: [W('Pisano_period'), M('FibonacciNumber')],
  },
  {
    id: 'lll', term: 'Lattice reduction (LLL)', aliases: ['lll', 'lattice reduction', 'lattice basis reduction', 'lattice'],
    def: {
      kid: 'A way to take a long, awkward set of arrows and swap them for short, tidy ones that reach the same points.',
      teen: 'A lattice is all the whole-number combinations of some vectors. LLL finds a new set of vectors for the same lattice that are short and nearly at right angles, which makes the shortest one easy to read off.',
      uni: 'The Lenstra–Lenstra–Lovász algorithm outputs a basis whose first vector is within 2^{(n−1)/2} of the shortest, in polynomial time. Coppersmith’s method builds a lattice of polynomial coefficients so the short vector is a polynomial with a small root over the integers.',
      pro: 'LLL (1982), δ = 3/4 here, exact integer arithmetic (Cohen Alg. 2.6.7). Practical performance beats the worst-case factor. Used in cryptanalysis of knapsacks, small-exponent RSA, partial key exposure and more.',
    },
    links: [W('Lenstra%E2%80%93Lenstra%E2%80%93Lov%C3%A1sz_lattice_basis_reduction_algorithm'), M('LatticeReduction')],
  },
  {
    id: 'roca', term: 'ROCA', aliases: ['roca', 'structured prime', 'structured primes'],
    def: {
      kid: 'A real bug where a chip made secret primes that all followed a hidden pattern, so they were easy to spot and easier to find.',
      teen: 'The Return of Coppersmith’s Attack (2017): a key-generation library built primes as k·M + 65537ᵃ mod M. Every such key shows a recognizable fingerprint in its public modulus, and the pattern shrinks the search.',
      uni: 'N mod ℓ lies in the subgroup generated by 65537 for every small prime ℓ dividing M. A random modulus passes with probability ∏|H_ℓ|/(ℓ − 1); a ROCA modulus always does.',
      pro: 'Nemec et al. (CCS 2017). The real attack combines the structure with Coppersmith’s method and a discrete logarithm in the small group; the Lab’s toy uses a small M and direct search.',
    },
    links: [W('ROCA_vulnerability'), { label: 'Nemec et al. (2017), ACM CCS', url: 'https://doi.org/10.1145/3133956.3133969' }],
  },
  {
    id: 'nfs', term: 'Number field sieve', aliases: ['number field sieve', 'general number field sieve', 'gnfs', 'nfs'],
    def: {
      kid: 'The fastest known recipe for splitting very big numbers on an ordinary computer.',
      teen: 'Like the quadratic sieve, it collects relations from numbers made of small primes, but works with two much smaller numbers per pair (a, b), one ordinary and one from a special number system, so far more relations turn up.',
      uni: 'Pick f and m with f(m) ≡ 0 (mod N). Sieve coprime (a, b) for a − bm and Norm(a − bα) both smooth, solve a linear system over 𝔽₂, take a square root in the number field, and finish with a gcd. Heuristic cost L[⅓, (64/9)^⅓].',
      pro: 'Pollard (1988); Lenstra, Lenstra, Manasse and Pollard (1990); Buhler–Lenstra–Pomerance (general version). The method behind modern factoring records (see the Boudot et al. paper in the Lab’s reading list).',
    },
    links: [W('General_number_field_sieve'), M('NumberFieldSieve')],
  },
  // ── end FL-6 terms ──
];

export const GLOSSARY: GlossaryTerm[] = SITE === 'lab' ? [...BASE, ...LAB_TERMS] : BASE;
export const ALL_TERMS: GlossaryTerm[] = [...BASE, ...LAB_TERMS];

const byId = new Map(ALL_TERMS.map((g) => [g.id, g]));
export function term(id: string): GlossaryTerm | undefined { return byId.get(id); }
