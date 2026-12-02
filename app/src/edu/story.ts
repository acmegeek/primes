/**
 * The guided story: why primes look patterned but cannot be predicted.
 * Every chapter has level text, a "Show me" view, and a receipt with numbers measured by this app
 * (Lab runs and the native `ppr` runner, docs/progress.md) plus the live Lab card that reproduces it.
 */
import type { Leveled } from './levels';
import type { ViewParams } from '../types';

/** "How pattern ideas die": the overfit.bot-style taxonomy of verdicts */
export type Fate = 'divisibility' | 'fakes' | 'known' | 'noleak' | 'picture';
export const FATES: Record<Fate, { label: string; blurb: string }> = {
  picture: { label: 'The picture', blurb: 'What we are looking at.' },
  divisibility: { label: 'Just divisibility', blurb: 'Explained completely by small primes dividing things.' },
  fakes: { label: 'Fakes do it too', blurb: 'Random “fake primes” with the same divisibility show it as well.' },
  known: { label: 'Real, already known', blurb: 'A genuine effect, predicted by known theorems or conjectures. It doesn’t predict individual primes.' },
  noleak: { label: 'No leak', blurb: 'A test with a working control finds no usable information.' },
};

export type Show = { step: 'cell' | 'explain' | 'mirror' | 'rays' | 'residual' } | { params: Partial<ViewParams> };

export interface Chapter {
  id: string; title: string; fate: Fate;
  short: Leveled; body: Leveled; show: Show; showLabel: string;
  receipt: Array<{ label: string; value: string }>;
  lab?: string; labLabel?: string;
  /** Quoted source text: the same wording at every reading level, not auto-linked. */
  verbatim?: boolean;
  /** A "see all that and more" pointer to Factoring Lab (factoringlab.dev). */
  more?: Leveled;
}

const same = (text: string): Leveled => ({ kid: text, teen: text, uni: text, pro: text });

/** Verbatim copy of the 2018 header panel in legacy/index.html, including the original URLs. */
export const ORIGINS_HTML = `<p>Original JavaScript version by <a href="http://www.gibney.de/parallax_primes" target="_blank" rel="noopener noreferrer">Marek Gibney</a>.</p>
<p>Shaun Gilchrist and Nova Spivack have discovered an interesting way to look at prime numbers <a href="http://www.novaspivack.com/science/we-have-discovered-a-new-pattern-in-the-prime-numbers-parallax-compression" target="_blank" rel="noopener noreferrer">here</a>.</p>
<p>I was inspired to use circles vs squares, and have them stack nicely. Also, have the variables more isolated to test. Also, it counts how many primes are within a pack, and assigns the color proportionately. This is still a work in progress.</p>`;

const ORIGINS: Chapter = {
  id: 'origins', title: 'Origins', fate: 'picture', verbatim: true,
  show: { params: { layout: 'ppr', rows: 50, density: 76, start: '1', color: 'classic', axis: false } },
  showLabel: 'Draw the classic 50 × 76 picture',
  short: same('The credits and inspiration from the 2018 Parallax Primes Redux page, quoted in full.'),
  body: same(ORIGINS_HTML),
  receipt: [{ label: 'Source', value: '2018 Parallax Primes Redux header' }, { label: 'Classic picture', value: '50 rows × density 76' }],
};


const CLASSIC: Partial<ViewParams> = { layout: 'ppr', rows: 300, density: 100, start: '1', color: 'classic', axis: false };

export const STORY: Chapter[] = [
  ORIGINS,
  {
    id: 'pattern', title: 'The pattern', fate: 'picture',
    show: { params: CLASSIC }, showLabel: 'Draw the 300-row triangle',
    short: {
      kid: 'Stack the counting numbers in a triangle, colour the circles by how many primes they hold, and a striking pattern appears.',
      teen: 'Stack the integers into a triangle of rows 1, 2, 3, …, count primes per cell, and you get rays, holes and a near-mirror.',
      uni: 'Row y lays out D·y consecutive integers mod y; colouring cells by prime count gives rays, voids and an approximate reflection symmetry.',
      pro: 'The (y, r) prime-count array over consecutive windows shows Farey rays, a gcd void lattice and r ↔ −r symmetry.',
    },
    body: {
      kid: 'Row 1 has 1 circle, row 2 has 2, and so on. Each circle collects some numbers, and bright circles have lots of primes. Some circles are always empty, and the empty ones form rays and holes that look like a fractal. It really looks like primes are following a secret plan. Let’s find out if they are.',
      teen: 'Each row y holds y cells; each cell collects 100 integers that all leave the same remainder when divided by y. Brighter means more primes. The empty cells form rays and nested triangles, and each row looks almost like its mirror image. The question this story answers: is this a hidden law of primes that could predict them, even for numbers hundreds of digits long?',
      uni: 'With D = 100 and 300 rows we cover 4.5 million integers in 44,850 cells. The picture has three features to explain: the blank lattice, the rays, and the near-mirror. A useful pattern would have to predict primes better than known residue rules at large N. We test that directly in chapter 7.',
      pro: 'Three features: void set V = {(y, r)}, ray structure along r/y = const, and approximate invariance under r ↦ y − r. Question: does the array carry predictive information about primality at large N beyond wheel (ℤ/Mℤ)ˣ structure?',
    },
    receipt: [{ label: 'Integers', value: '4,485,000' }, { label: 'Cells', value: '44,850' }, { label: 'Primes', value: '314,972' }, { label: 'Blank cells', value: '17,534' }],
  },
  {
    id: 'divisibility', title: 'It’s divisibility', fate: 'divisibility',
    show: { step: 'explain' }, showLabel: 'Colour the blanks by their factor',
    short: {
      kid: 'Empty circles are columns where every number is a multiple of something, so none can be prime.',
      teen: 'A cell is blank exactly when its remainder shares a factor with the row length. That is the sieve of Eratosthenes, drawn as a picture.',
      uni: 'Blank ⇔ gcd(r, y) > 1, up to a handful of chance zeros; the “fractal” is the gcd lattice (Euclid’s orchard).',
      pro: 'V equals the gcd lattice up to Poisson chance zeros; box-counting dimensions coincide.',
    },
    body: {
      kid: 'Look at a row of 6. One column holds 2, 8, 14, 20… all even. Another holds 3, 9, 15… all multiples of 3. Those columns can never have primes (besides 2 and 3 themselves). Colour every empty circle by the number that blocks it and every single one is explained, except two chance zeros: circles that were empty just by luck.',
      teen: 'All numbers in a cell share the remainder r. If r and the row length y share a factor d (gcd > 1), every number in the cell is a multiple of d. Colour the blanks by that factor: it explains 17,532 of the 17,534 blank cells; the other 2 are chance zeros. The fractal look? A picture of “which pairs share a factor” with no primes at all has the same fractal dimension, 1.953.',
      uni: 'The blank set coincides with {gcd(r, y) > 1} except for 2 chance zeros at 300 × 100. Box-counting gives 1.953 for both the real blanks and the gcd mask; an unsieved random model gives 0.53. The Fourier spectrum of the prime indicator has peaks only at a/q with q ≤ 30 — the same divisibility, seen as rhythm.',
      pro: 'At 300 × 100: |V \\ G| = 2 (chance zeros), dim_box V = dim_box G = 1.953 vs 0.53 for unsieved Cramér. Spectrum: 12/12 top peaks at a/q, q ≤ 30, powers ∝ (μ(q)/φ(q))².',
    },
    receipt: [{ label: 'Blanks explained by gcd', value: '17,532 of 17,534' }, { label: 'Fractal dimension: real vs gcd mask', value: '1.953 vs 1.953' }, { label: 'Spectral peaks at simple fractions', value: '12 of 12' }],
    lab: 'fractal', labLabel: 'Run the fractal test (E4)',
  },
  {
    id: 'mirror', title: 'The mirror, and the fake-primes test', fate: 'fakes',
    show: { step: 'mirror' }, showLabel: 'Show the mirror axis',
    short: {
      kid: 'The mirror happens with pretend primes too, so it isn’t a secret of real primes.',
      teen: 'gcd(r, y) = gcd(y − r, y) makes the blanks symmetric. Fake primes with the same divisibility keep the mirror.',
      uni: 'Mirror correlation 0.915 (real) vs 0.910 (sieved Cramér). Model residuals across the mirror are uncorrelated at large N.',
      pro: 'Symmetry is inversion on the gcd lattice; residual correlation −0.0001 (z = −1.8) over 3·10⁸ pairs at 10¹².',
    },
    body: {
      kid: 'Sam noticed the triangle is almost symmetric. Here’s why: a remainder shares a factor with the row length exactly when “row length minus remainder” does, so empty circles come in mirror pairs. To check if real primes add anything, we made fake primes: random numbers that obey the same “not a multiple of small primes” rule. The fakes make the same mirror.',
      teen: 'Cell r and cell y − r are blank together because gcd(r, y) = gcd(y − r, y). Their prime counts match closely because they have the same expected count. The test: build “fake primes”, random numbers sieved by small primes with the right density. Mirror correlation: 0.915 for real primes, 0.910 for fakes. The small difference comes from the fakes being sieved by fewer primes.',
      uni: 'Raw partner correlation reflects the shared expectation. After subtracting the gcd + PNT model, the native runner finds residual correlation −0.0001 (z = −1.8) over 3·10⁸ coprime mirror pairs at N = 10¹². Near N = 1 a small negative residual (−0.012 at D = 10) appears and fades with N and D: a small-number effect, not a handle.',
      pro: 'Sieved Cramér reproduces the correlation to 0.004 (3.4 SD of the fakes, attributable to sieve depth 331 vs √n). ppr e8 at 10¹², 10⁹ cells: residual r = −0.0001, z = −1.8. Low-N residual decays with N and D.',
    },
    receipt: [{ label: 'Mirror correlation: real vs fakes', value: '0.915 vs 0.910' }, { label: 'Residual at 10¹² (ppr e8, 10⁹ cells)', value: '−0.0001, z = −1.8' }],
    lab: 'symmetry', labLabel: 'Run the fake-primes test (E8)',
  },
  {
    id: 'evenness', title: 'Fairer than chance', fate: 'known',
    show: { params: { layout: 'wrap', modulus: 30, count: 30 * 48, start: '1', color: 'spf' } }, showLabel: 'Wrap the numbers 30 wide',
    short: {
      kid: 'Primes share the allowed columns more evenly than coin flips would. That’s real, and mathematicians already knew it.',
      teen: 'Across the allowed columns, primes are spread much more evenly than random (dispersion 0.13; 1 = random).',
      uni: 'Live-column counts are strongly sub-Poisson, as Hooley–Montgomery predicts for primes in progressions.',
      pro: 'Variance of π(x; w, a) over a is ≪ the Poisson value, in line with Barban–Davenport–Halberstam / Hooley.',
    },
    body: {
      kid: 'Write the numbers 30 to a row. Only 8 columns can hold primes after 5. If you handed out primes to those 8 columns by flipping coins, some columns would get noticeably more. Real primes are fairer than that (mathematicians say the dispersion is low). This is a real, interesting fact, but it’s about the total in each column, not about which number is prime.',
      teen: 'For each row width w from 2 to 240, the empty columns are exactly those sharing a factor with w (239 of 239 widths match 1 − φ(w)/w). Among the allowed columns, prime counts vary far less than random chance would give: dispersion 0.13, where 1 means as uneven as coin flips. Dirichlet’s theorem says the shares are equal in the long run; this says they are equal sooner than chance would make them.',
      uni: 'Dead columns: exact match to 1 − φ(w)/w at 239/239 widths. Live columns: dispersion Var/E ≈ 0.13 (max 0.24). Sub-Poisson variance of primes in APs is predicted by Hooley/Montgomery and is a statement about totals, not about individual n.',
      pro: 'Variance over reduced residues ≈ x log q scale rather than x log x (Hooley); our dispersion 0.13 is consistent. No pointwise predictive content.',
    },
    receipt: [{ label: 'Widths matching 1 − φ(w)/w', value: '239 of 239' }, { label: 'Dispersion (1 = random)', value: '0.13' }],
    lab: 'scan', labLabel: 'Run the modulus scan (E2)',
  },
  {
    id: 'chebyshev', title: 'Chebyshev’s bias', fate: 'known',
    show: { params: { layout: 'wrap', modulus: 4, count: 4 * 600, start: '1', color: 'residue' } }, showLabel: 'Wrap the numbers 4 wide',
    short: {
      kid: 'In a race between primes with remainder 3 and remainder 1 (dividing by 4), team 3 is almost always slightly ahead.',
      teen: 'Primes ≡ 3 mod 4 lead primes ≡ 1 mod 4 almost all the time, by a tiny margin. The cause is square numbers.',
      uni: 'π(x; 4, 3) > π(x; 4, 1) at 100% of our checkpoints; Rubinstein–Sarnak density 0.9959.',
      pro: 'Explicit-formula bias from prime squares; δ(P_{4;3,1}) ≈ 0.9959 under GRH + LI.',
    },
    body: {
      kid: 'Divide each prime by 4: the remainder is 1 or 3. Over a long distance they tie. But at almost every moment along the way, team 3 is a little ahead! That’s called Chebyshev’s bias. It happens because squares of numbers always leave remainder 1, which “uses up” some of team 1’s spots. Real and surprising, but it can’t tell you if a particular number is prime. A cousin effect: a prime ending in 1 is less likely to be followed by another prime ending in 1.',
      teen: 'Up to 2·10⁷, both classes hold 1,270,607 primes within 0.02% of an equal share, yet class 3 led at 100% of checkpoints. This is Chebyshev’s bias; Chebyshev noticed it in 1853. The explanation (squares are always ≡ 1 mod 4) is now well understood. Related: consecutive primes avoid repeating a last digit — up to 10¹⁰, repeats happen 18.5% of the time instead of 25%. Both are real biases in totals, not predictors of individual primes.',
      uni: 'Equidistribution holds (χ² = 0.1, 1 dof), and the lead is of order √x/ln x. The native runner reproduces the Lemke Oliver–Soundararajan last-digit bias: 18.53% repeats over 4.55·10⁸ consecutive pairs to 10¹⁰, explained by Hardy–Littlewood with a second-order term.',
      pro: 'Lead consistent with Li(√x)/2 bias term; Lemke Oliver–Soundararajan transition matrix to 10¹⁰ (ppr e7): diagonal 18.53%, matching their predicted (log log x)/log x correction.',
    },
    receipt: [{ label: 'Checkpoints led by 3 mod 4', value: '100%' }, { label: 'Share each (to 2·10⁷)', value: 'within 0.02%' }, { label: 'Last digit repeats (ppr e7, to 10¹⁰)', value: '18.5% vs 25%' }],
    lab: 'race', labLabel: 'Run the prime race (E7)',
  },
  {
    id: 'hardy-littlewood', title: 'The Hardy–Littlewood curves', fate: 'known',
    show: { params: { layout: 'ulam', modulus: 6, count: 250000, start: '1', color: 'density' } }, showLabel: 'Draw the Ulam spiral',
    short: {
      kid: 'A 100-year-old recipe predicts how often prime pairs and prime lines show up, and it is right to within 1–2%.',
      teen: 'Twin primes, prime gaps and Ulam’s bright lines all match Hardy–Littlewood predictions built only from small-prime divisibility.',
      uni: 'Pair counts within 0.9% of the k-tuple prediction; Ulam diagonals within 2% of Conjecture F.',
      pro: 'Singular-series predictions hold at the percent level for pairs and quadratic progressions.',
    },
    body: {
      kid: 'In 1923 two mathematicians, Hardy and Littlewood, wrote down a recipe: check which remainders small primes forbid, multiply the chances, and you can predict how many prime twins (like 11 and 13) there are. Nobody has proved it, but computers agree. The bright diagonal lines in the Ulam spiral follow the same recipe. So these patterns are real, and they’re predictable as totals, but they still don’t tell you which exact numbers are prime.',
      teen: 'Treat primes as random numbers that avoid small factors, and Hardy–Littlewood tells you how many pairs (p, p + 2), (p, p + 6)… to expect. Our counts are within 0.9% of it; gaps that are multiples of 6 are favoured because 6 dodges 2 and 3. Ulam’s lines are quadratics like 4k² + 2k + 41; each line’s count matches its Conjecture F prediction within 2%.',
      uni: 'Pair counts vs the Hardy–Littlewood prediction 𝔖(h)·x/(ln x)²: max deviation 0.9%. Mean gap 27.68 vs ln N = 27.63. Ulam diagonals: all within 2.0% of C(f)·x/ln x; Euler’s 41-line has C(f) = 6.65 because it has no roots mod 2…37.',
      pro: 'Hardy–Littlewood first conjecture (pairs h ≤ 12) and Bateman–Horn (quadratics) confirmed at the percent level; nothing outside the singular-series framework.',
    },
    receipt: [{ label: 'Pair counts vs Hardy–Littlewood', value: 'within 0.9%' }, { label: 'Ulam lines vs Conjecture F', value: 'within 2.0%' }, { label: 'Mean gap vs ln N', value: '27.68 vs 27.63' }],
    lab: 'gaps', labLabel: 'Run gaps and pairs (E5)',
  },
  {
    id: 'rsa', title: 'The honest RSA test', fate: 'noleak',
    show: { params: { layout: 'ppr', rows: 50, density: 76, start: '1000000000000', color: 'classic', axis: false } }, showLabel: 'Draw the triangle at 10¹²',
    short: {
      kid: 'Could the pattern help crack online security? We tested it three ways. The answer is no.',
      teen: 'Predicting primes at 10¹⁵: 0 wins in 6. Information it could ever give: a fraction of a bit. Leaks about the secret factor: none, and our control test proves the test works.',
      uni: 'E1: 0/6 out-of-sample wins over the gcd rule at 10¹⁵. E11: residue information saturates (Mertens). E12: no leak with a positive control.',
      pro: 'Null on prediction, bounded information, and no factor leak with demonstrated power.',
    },
    body: {
      kid: 'Online security (RSA) uses a giant number made by multiplying two secret primes. If the triangle could predict primes or reveal the secret ones, that would be huge. Test 1: we taught the computer the triangle’s pattern and asked it to guess primes near a million billion. It never beat the simple rule “skip multiples of small primes”. Test 2: even knowing a number’s remainders for every small prime only gets you part of the way. Test 3: we made 20,000 lock numbers and checked if their spot in the triangle gives away a secret prime. It doesn’t. We also hid a clue on purpose, and the test found it, so we know the test works.',
      teen: 'Three tests. (1) Learn every cell’s prime density from the 300-row triangle and predict a block at N = 10¹⁵: the learned pattern beat the plain gcd rule in 0 of 6 rows. (2) Knowing n mod 223,092,870 (all primes to 23) captures 44% of the 0.225 bits of uncertainty per integer near 10¹²; each extra prime helps less (Mertens), and certainty needs every prime up to √N. (3) For 20,000 products N = p × q, no triangle feature tells anything about p mod 7 (largest z = 1.4), while a planted leak is recovered in full.',
      uni: 'E1: learned-triangle squared error never below the gcd rule (0/6 rows, N = 10¹⁵); wheel hit rate matches Mertens (35.60% vs 35.76% after sieving to 997). E11: I(n mod M; prime) saturates at 44% of H for M = 223,092,870. E12: all features at the permutation baseline (max z 1.4); positive control recovers 2.58/2.58 bits.',
      pro: 'Residue structure is exactly what sieve methods (and GNFS’s smoothness sieving) already exploit. Our nulls: E1 0/6, E11 bounded by ∏(1 − 1/p), E12 z ≤ 1.4 with full-power control.',
    },
    receipt: [{ label: 'Learned triangle beats gcd rule at 10¹⁵', value: '0 of 6 rows' }, { label: 'Information from n mod 223,092,870', value: '44% of 0.225 bits' }, { label: 'Semiprime leak (largest z)', value: '1.4 (control: 2.58 of 2.58 bits)' }],
    lab: 'semiprimes', labLabel: 'Run the leak test (E12)',
    more: {
      kid: 'Want to see the tricks that really can find secret primes, and the ones that only look like they could? Factoring Lab has all that and more.',
      teen: 'See all that and more in Factoring Lab: the factoring ideas that don’t work (with receipts), the methods that do, like Pollard’s rho, and how fast each one gets slow.',
      uni: 'See all that and more in Factoring Lab: a graveyard of factoring ideas with fixed tests, trial division and Pollard’s rho with scaling charts, and weak toy keys.',
      pro: 'Factoring Lab extends these nulls: ML on p mod k, digit patterns, Fermat near √N, plus measured scaling for trial division and rho, and weak-key attacks on toy moduli.',
    },
  },
  {
    id: 'what-it-is', title: 'So what is it?', fate: 'divisibility',
    show: { step: 'rays' }, showLabel: 'Straighten the rays',
    short: {
      kid: 'The pattern is the “skip multiples” rule made visible. Beautiful, real, and not a way to find primes.',
      teen: 'The triangle is the sieve of Eratosthenes drawn as Euclid’s orchard. Primes look patterned because divisibility is; beyond that, they behave like well-shuffled noise.',
      uni: 'All structure is residue structure (gcd lattice, Farey rays), plus known statistical laws (Dirichlet, Chebyshev, Hardy–Littlewood). Nothing predicts individual primes.',
      pro: 'The array is a projection of the gcd lattice; residual statistics match sieved random models. No predictive content beyond (ℤ/Mℤ)ˣ.',
    },
    body: {
      kid: 'Every pattern we found came from one simple rule, the sieve: numbers that are multiples of something can’t be prime. The rest looks random. That’s why the pattern can’t crack codes. What would change our minds: a test that beats the simple rule for really big numbers, or a leak in the lock-number test that shows up again when we try different numbers.',
      teen: 'Primes look patterned because divisibility is patterned, and the triangle draws divisibility beautifully. What would change our minds: (1) a feature that beats the gcd/wheel rule out of sample at large N; (2) a semiprime leak with z > 4 that replicates at other sizes; (3) a spectral peak not at a simple fraction. You can try all three in the Lab.',
      uni: 'Falsifiers we keep running: out-of-sample gain at large N (E1), replicated leak z > 4 (E12), an unexplained spectral peak (E3), residual mirror correlation beyond noise at large N (ppr e8).',
      pro: 'Open directions are pedagogical or statistical (variance of primes in residue classes, Lemke Oliver–Soundararajan biases, decay of low-N residuals), not cryptographic: nothing here bears on RSA.',
    },
    receipt: [{ label: 'Experiments run', value: '11 in the Lab + 4 native' }, { label: 'Survived as predictors', value: '0' }],
    more: {
      kid: 'This triangle is one chapter of a bigger story. Factoring Lab looks at lots more ideas for finding secret primes, and which ones really work.',
      teen: 'This explainer is one chapter of Factoring Lab, which tests many more “patterns” the same honest way and shows the methods that really factor numbers.',
      uni: 'This explainer is chapter A1 of Factoring Lab: the graveyard of factoring ideas, the methods that work and how they scale, and weak toy keys.',
      pro: 'Continued in Factoring Lab: pre-registered nulls for further pattern claims, measured scaling of real methods, and weak-key attacks on toy moduli.',
    },
  },
];
