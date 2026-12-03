/** Every Factoring Lab chapter: the three halves of docs/09-factoring-lab-spec.md.
 *  `status: 'live'` chapters have a page; 'planned' ones are listed with their milestone. */
import type { Leveled } from '../../app/src/edu/levels';

export type Half = 'A' | 'B' | 'C';
export type Verdict = 'divisibility' | 'fakes' | 'noleak' | 'known' | 'weak' | 'works';

export const VERDICTS: Record<Verdict, { label: string; blurb: string }> = {
  divisibility: { label: 'Just divisibility', blurb: 'Fully explained by small primes dividing things.' },
  fakes: { label: 'Fakes do it too', blurb: 'Random numbers with the same divisibility show the same effect.' },
  noleak: { label: 'No leak', blurb: 'A test with a working positive control finds no usable information.' },
  known: { label: 'Real, already known', blurb: 'A genuine effect predicted by known theory. It doesn’t find factors.' },
  weak: { label: 'Works only on weak keys', blurb: 'Breaks keys built badly; proper keys are made to avoid it.' },
  works: { label: 'Works, and here’s how it scales', blurb: 'A real method. The receipt gives its measured growth rate.' },
};

export const HALVES: Record<Half, { title: string; short: string; intro: Leveled }> = {
  A: {
    title: 'The graveyard', short: 'Ideas that don’t work',
    intro: {
      kid: 'Ideas people have had for finding secret primes that turned out not to work, and the test that shows exactly where each one breaks.',
      teen: 'Popular ideas for predicting primes or factoring numbers. Each one looks promising, and each gets a fixed test, a control and a receipt showing where it breaks.',
      uni: 'Pattern claims about primes and factoring, each with a test fixed in advance, a baseline (usually the sieve), a positive control and a measured verdict.',
      pro: 'Pre-registered nulls for recurring pattern claims; every test reports its baseline, its control power and the effect size it could have detected.',
    },
  },
  B: {
    title: 'Methods that work', short: 'And how they scale',
    intro: {
      kid: 'The real tricks that split numbers into primes, drawn so you can watch them work, and how much slower each one gets as numbers grow.',
      teen: 'The algorithms that really factor numbers, visualized, with charts of how the work grows as the numbers get bigger. That growth rate is the whole story of RSA.',
      uni: 'Trial division, Pollard’s rho, p − 1, a toy quadratic sieve and ECM, each run in WebAssembly with measured operation counts against the theoretical growth rate.',
      pro: 'Measured scaling exponents for classical methods on toy inputs, against O(p), O(p^{1/2}) and L-notation predictions.',
    },
  },
  C: {
    title: 'Weak keys', short: 'When RSA really breaks',
    intro: {
      kid: 'Sometimes the secret lock is built badly, and then it really can be opened. We only use pretend toy locks made in your browser.',
      teen: 'RSA breaks when keys are made badly: shared primes, primes too close together, or primes with a special shape. Demonstrated on toy keys generated in your browser.',
      uni: 'Batch GCD over shared factors, Fermat on close primes and p − 1 on smooth p − 1, all on toy moduli, plus why standards rule each weakness out.',
      pro: 'Defence-oriented demos of known key-generation failures on toy moduli, with references to the published surveys and the FIPS 186 constraints.',
    },
  },
};

export interface LabChapter {
  id: string;
  half: Half;
  code: string;
  title: string;
  verdict: Verdict;
  status: 'live' | 'planned';
  milestone: string;
  /** Route: a #/ path on /, or an absolute path for a chapter with its own URL (A1: /chapters/primes/). */
  href: string;
  summary: Leveled;
}

const same = (s: string): Leveled => ({ kid: s, teen: s, uni: s, pro: s });

export const CHAPTERS: LabChapter[] = [
  {
    id: 'patterns', half: 'A', code: 'A1', title: 'Prime spirals and “new patterns”', verdict: 'divisibility', status: 'live', milestone: 'FL-1', href: '/chapters/primes/',
    summary: {
      kid: 'The Parallax Primes triangle, Ulam’s spiral and friends look like secret maps of the primes. They are pictures of “skip the multiples”.',
      teen: 'Triangles, spirals, hexes and wheels all draw the same small-prime divisibility. Fake primes make the same pictures, and the pattern can’t find the secret prime in N = p × q.',
      uni: 'The full primes explainer: gcd rule explains 100% of blanks, fake primes reproduce the motifs, 0/6 out-of-sample wins at 10¹⁵ (E1), no semiprime leak with a working control (E12).',
      pro: 'Projections of the gcd lattice; Cramér-type fakes reproduce them; E1 null at 10¹⁵, E12 z ≤ 1.4 with full-power control.',
    },
  },
  {
    id: 'digits', half: 'A', code: 'A2', title: 'Last digits and digit patterns', verdict: 'divisibility', status: 'planned', milestone: 'FL-2', href: '#/graveyard/digits',
    summary: same('Primes past 5 end in 1, 3, 7 or 9, so N, p and q have last-digit rules. It is pure remainder arithmetic, and it never narrows p down.'),
  },
  {
    id: 'ml', half: 'A', code: 'A3', title: 'Machine learning predicts p mod k', verdict: 'noleak', status: 'planned', milestone: 'FL-3', href: '#/graveyard/ml',
    summary: same('Train a model to guess p mod 3, 5 or 7 from N. It learns the divisibility rules, then sits at chance, while a planted leak is caught.'),
  },
  {
    id: 'sqrt', half: 'A', code: 'A4', title: 'Searching near √N', verdict: 'weak', status: 'planned', milestone: 'FL-2', href: '#/graveyard/sqrt',
    summary: same('Fermat’s method is instant when p and q are close together, and hopeless when they are random. Real keys keep them far apart.'),
  },
  {
    id: 'gaps', half: 'A', code: 'A5', title: 'Predicting the next prime gap', verdict: 'known', status: 'planned', milestone: 'FL-3', href: '#/graveyard/gaps',
    summary: same('Gaps look rhythmic, but their statistics match the Cramér and Hardy–Littlewood models. Totals are predictable; the next gap is not.'),
  },
  {
    id: 'trial', half: 'B', code: 'B1', title: 'Trial division', verdict: 'works', status: 'live', milestone: 'FL-1', href: '#/methods/trial',
    summary: {
      kid: 'Try 2, then 3, then 5… until one divides evenly. Simple and sure, but painfully slow for big secret primes.',
      teen: 'Divide by every candidate up to √N. The work grows in step with the size of the smallest prime factor: double p, double the work.',
      uni: 'About p/3 divisions to find smallest factor p with a 6k ± 1 wheel. Measured log-log slope ≈ 1.',
      pro: 'Θ(p) divisions; measured slope 1.00 on toy semiprimes.',
    },
  },
  {
    id: 'rho', half: 'B', code: 'B2', title: 'Pollard’s rho', verdict: 'works', status: 'live', milestone: 'FL-1', href: '#/methods/rho',
    summary: {
      kid: 'Follow a number that hops around until it loops. The loop, shaped like the Greek letter ρ, gives away the secret prime.',
      teen: 'Repeat x → x² + c. Taken mod the hidden prime p, the sequence loops after about √p steps (the birthday paradox), and a gcd reveals p.',
      uni: 'Floyd cycle detection on x² + c mod N; expected ~√p steps. Measured slope ≈ ½: four times the prime, twice the work.',
      pro: 'Heuristic O(p^{1/2}); measured slope ≈ 0.5 against trial division’s 1.0 on the same inputs.',
    },
  },
  {
    id: 'pm1', half: 'B', code: 'B3', title: 'Pollard’s p − 1', verdict: 'works', status: 'planned', milestone: 'FL-2', href: '#/methods/pm1',
    summary: same('Fast exactly when p − 1 is made only of small primes. Success rate against the smoothness bound B.'),
  },
  {
    id: 'qs', half: 'B', code: 'B4', title: 'A toy quadratic sieve', verdict: 'works', status: 'planned', milestone: 'FL-4', href: '#/methods/qs',
    summary: same('Collect smooth values of x² − N, combine them into x² ≡ y² (mod N), and take a gcd. The first sub-exponential method.'),
  },
  {
    id: 'ecm', half: 'B', code: 'B5', title: 'Elliptic curves (ECM)', verdict: 'works', status: 'planned', milestone: 'FL-4', href: '#/methods/ecm',
    summary: same('Like p − 1, but every curve is a fresh chance for a smooth group order. Finds medium-size factors of huge numbers.'),
  },
  {
    id: 'scaling', half: 'B', code: 'B6', title: 'The big picture: how far each method reaches', verdict: 'works', status: 'planned', milestone: 'FL-4', href: '#/methods/scaling',
    summary: same('Every method on one chart, and where RSA-2048 sits: far off the edge.'),
  },
  {
    id: 'batch-gcd', half: 'C', code: 'C1', title: 'Shared factors: batch GCD', verdict: 'weak', status: 'planned', milestone: 'FL-3', href: '#/weak-keys/batch-gcd',
    summary: same('1,000 toy keys from a bad random generator; a product tree finds every pair that shares a prime.'),
  },
  {
    id: 'close', half: 'C', code: 'C2', title: 'p and q too close', verdict: 'weak', status: 'planned', milestone: 'FL-2', href: '#/weak-keys/close',
    summary: same('Fermat’s method on toy keys with shrinking gaps, and the rule in the standards that prevents it.'),
  },
  {
    id: 'smooth-pm1', half: 'C', code: 'C3', title: 'Smooth p − 1', verdict: 'weak', status: 'planned', milestone: 'FL-2', href: '#/weak-keys/smooth-pm1',
    summary: same('Toy keys built with smooth p − 1 fall to Pollard’s p − 1; “safe” primes don’t.'),
  },
  {
    id: 'smooth', half: 'C', code: 'C4', title: 'Smooth numbers: the pattern that matters', verdict: 'known', status: 'planned', milestone: 'FL-2', href: '#/weak-keys/smooth',
    summary: same('How often numbers have only small factors, against Dickman’s ρ. The one “pattern” every modern factoring method runs on.'),
  },
];

export const chapter = (id: string) => CHAPTERS.find((c) => c.id === id);
