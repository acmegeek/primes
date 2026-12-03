/** Every Factoring Lab chapter: the three halves of docs/09-factoring-lab-spec.md.
 *  `status: 'live'` chapters have a page; 'planned' ones are listed with their milestone. */
import type { Leveled } from '../../app/src/edu/levels';

export type Half = 'A' | 'B' | 'C';
export type Verdict = 'divisibility' | 'fakes' | 'noleak' | 'known' | 'weak' | 'works' | 'future';

export const VERDICTS: Record<Verdict, { label: string; blurb: string }> = {
  divisibility: { label: 'Just divisibility', blurb: 'Fully explained by small primes dividing things.' },
  fakes: { label: 'Fakes do it too', blurb: 'Random numbers with the same divisibility show the same effect.' },
  noleak: { label: 'No leak', blurb: 'A test with a working positive control finds no usable information.' },
  known: { label: 'Real, already known', blurb: 'A genuine effect predicted by known theory. It doesn’t find factors.' },
  weak: { label: 'Works only on weak keys', blurb: 'Breaks keys built badly; proper keys are made to avoid it.' },
  works: { label: 'Works, and here’s how it scales', blurb: 'A real method. The receipt gives its measured growth rate.' },
  future: { label: 'Real, not yet reachable', blurb: 'A true algorithm that needs hardware nobody has built. The receipt is arithmetic on published estimates.' },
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
      uni: 'Trial division, Pollard’s rho, the smooth numbers they lean on, p − 1, a toy quadratic sieve and ECM, each run in WebAssembly with measured operation counts against the theoretical growth rate.',
      pro: 'Measured scaling exponents for classical methods on toy inputs, against O(p), O(p^{1/2}) and L-notation predictions.',
    },
  },
  C: {
    title: 'Weak keys', short: 'When RSA really breaks',
    intro: {
      kid: 'Sometimes the secret lock is built badly, and then it really can be opened. We only use pretend toy locks made in your browser.',
      teen: 'RSA breaks when keys are made badly: shared primes, primes too close together, or primes with a special shape. Demonstrated on toy keys generated in your browser.',
      uni: 'Batch GCD over shared factors, Fermat on close primes and p − 1 on smooth p − 1, all on toy moduli, plus why standards rule each weakness out.',
      pro: 'Defense-oriented demos of known key-generation failures on toy moduli, with references to the published surveys and the FIPS 186 constraints.',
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
  /** The chapter's real path, with a trailing slash (A1 lives at /graveyard/primes/). */
  href: string;
  summary: Leveled;
}

const same = (s: string): Leveled => ({ kid: s, teen: s, uni: s, pro: s });

const RAW: Array<Omit<LabChapter, 'code'>> = [
  {
    id: 'patterns', half: 'A', title: 'Prime spirals and “new patterns”', verdict: 'divisibility', status: 'live', milestone: 'FL-1', href: '/graveyard/primes/',
    summary: {
      kid: 'The Parallax Primes triangle, Ulam’s spiral and friends look like secret maps of the primes. They are pictures of “skip the multiples”.',
      teen: 'Triangles, spirals, hexes and wheels all draw the same small-prime divisibility. Fake primes make the same pictures, and the pattern can’t find the secret prime in N = p × q.',
      uni: 'The full primes explainer: gcd rule explains 100% of blanks, fake primes reproduce the motifs, 0/6 out-of-sample wins at 10¹⁵ (E1), no semiprime leak with a working control (E12).',
      pro: 'Projections of the gcd lattice; Cramér-type fakes reproduce them; E1 null at 10¹⁵, E12 z ≤ 1.4 with full-power control.',
    },
  },
  {
    id: 'digits', half: 'A', title: 'Last digits and digit patterns', verdict: 'divisibility', status: 'live', milestone: 'FL-2', href: '/graveyard/digits/',
    summary: same('Primes past 5 end in 1, 3, 7 or 9, so N, p and q have last-digit rules. It is pure remainder arithmetic, and it never narrows p down.'),
  },
  {
    id: 'ml', half: 'A', title: 'Machine learning predicts p mod k', verdict: 'noleak', status: 'live', milestone: 'FL-3', href: '/graveyard/ml/',
    summary: same('Train a model to guess p mod 3, 5 and 7 from N. It sits at chance for all three, while a planted leak is caught every time.'),
  },
  {
    id: 'sqrt', half: 'A', title: 'Searching near √N', verdict: 'weak', status: 'live', milestone: 'FL-2', href: '/graveyard/sqrt/',
    summary: same('Fermat’s method is instant when p and q are close together, and hopeless when they are random. Real keys keep them far apart.'),
  },
  {
    id: 'gaps', half: 'A', title: 'Predicting the next prime gap', verdict: 'known', status: 'live', milestone: 'FL-3', href: '/graveyard/gaps/',
    summary: same('Gaps look rhythmic, but their statistics match the Cramér and Hardy–Littlewood models. Totals are predictable; the next gap is not.'),
  },
  {
    id: 'neural', half: 'A', title: 'A neural network on N itself', verdict: 'noleak', status: 'live', milestone: 'FL-6', href: '/graveyard/neural/',
    summary: same('A small neural net looks at the bits of N for a clue about p. With a hidden nonlinear clue planted it finds it at once; on honest keys it sits at chance.'),
  },
  {
    id: 'benford', half: 'A', title: 'Benford and the digits of p', verdict: 'noleak', status: 'live', milestone: 'FL-6', href: '/graveyard/benford/',
    summary: same('Primes’ leading digits follow their own pattern, not Benford’s law. N’s first digit tells you p’s only through the known size of p.'),
  },
  {
    id: 'twins', half: 'A', title: 'Twin primes: clustering without location', verdict: 'noleak', status: 'live', milestone: 'FL-6', href: '/graveyard/twins/',
    summary: same('Twin primes are over-represented exactly as Hardy–Littlewood predicts. Trying them first beats counting up, but so does any arbitrary subset of the same size, so twins are not the reason.'),
  },
  {
    id: 'magic', half: 'A', title: 'Magic sequences: Collatz, Fibonacci, digit sums', verdict: 'noleak', status: 'live', milestone: 'FL-6', href: '/graveyard/magic/',
    summary: same('Famous number games measured against p mod 4. None beats shuffling, and a planted clue is always caught.'),
  },
  {
    id: 'quantum', half: 'A', title: 'Quantum reality check', verdict: 'future', status: 'live', milestone: 'FL-6', href: '/graveyard/quantum/',
    summary: same('What has been factored on quantum hardware (15, 21, with caveats), what RSA-2048 would need on paper, and a short, sober look at post-quantum cryptography.'),
  },
  {
    id: 'trial', half: 'B', title: 'Trial division', verdict: 'works', status: 'live', milestone: 'FL-1', href: '/methods/trial/',
    summary: {
      kid: 'Try 2, then 3, then 5… until one divides evenly. Simple and sure, but painfully slow for big secret primes.',
      teen: 'Divide by every candidate up to √N. The work grows in step with the size of the smallest prime factor: double p, double the work.',
      uni: 'About p/3 divisions to find smallest factor p with a 6k ± 1 wheel. Measured log-log slope ≈ 1.',
      pro: 'Θ(p) divisions; measured slope 1.00 on toy semiprimes.',
    },
  },
  {
    id: 'rho', half: 'B', title: 'Pollard’s rho', verdict: 'works', status: 'live', milestone: 'FL-1', href: '/methods/rho/',
    summary: {
      kid: 'Follow a number that hops around until it loops. The loop, shaped like the Greek letter ρ, gives away the secret prime.',
      teen: 'Repeat x → x² + c. Taken mod the hidden prime p, the sequence loops after about √p steps (the birthday paradox), and a gcd reveals p.',
      uni: 'Floyd cycle detection on x² + c mod N; expected ~√p steps. Measured slope ≈ ½: four times the prime, twice the work.',
      pro: 'Heuristic O(p^{1/2}); measured slope ≈ 0.5 against trial division’s 1.0 on the same inputs.',
    },
  },
  {
    id: 'smooth', half: 'B', title: 'Smooth numbers: the idea the next three methods run on', verdict: 'known', status: 'live', milestone: 'FL-2', href: '/methods/smooth/',
    summary: same('How often numbers have only small factors, against Dickman’s ρ. The one “pattern” that p − 1, the quadratic sieve and ECM all rely on.'),
  },
  {
    id: 'pm1', half: 'B', title: 'Pollard’s p − 1', verdict: 'works', status: 'live', milestone: 'FL-2', href: '/methods/pm1/',
    summary: same('Fast exactly when p − 1 is made only of small primes. Success rate against the smoothness bound B.'),
  },
  {
    id: 'pp1', half: 'B', title: 'Williams’ p + 1', verdict: 'works', status: 'live', milestone: 'FL-6', href: '/methods/pp1/',
    summary: same('The sibling of p − 1: it works when p + 1 is smooth. Together the two cover keys that either one misses.'),
  },
  {
    id: 'cfrac', half: 'B', title: 'CFRAC: continued fractions before the sieve', verdict: 'works', status: 'live', milestone: 'FL-6', href: '/methods/cfrac/',
    summary: same('The continued fraction of √N hands out squares that are almost N. The method that factored F₇ in 1970 and led straight to the quadratic sieve.'),
  },
  {
    id: 'qs', half: 'B', title: 'A toy quadratic sieve', verdict: 'works', status: 'live', milestone: 'FL-4', href: '/methods/qs/',
    summary: same('Collect smooth values of x² − N, combine them into x² ≡ y² (mod N), and take a gcd. The first sub-exponential method.'),
  },
  {
    id: 'ecm', half: 'B', title: 'Elliptic curves (ECM)', verdict: 'works', status: 'live', milestone: 'FL-4', href: '/methods/ecm/',
    summary: same('Like p − 1, but every curve is a fresh chance for a smooth group order. Finds medium-size factors of huge numbers.'),
  },
  {
    id: 'nfs', half: 'B', title: 'The number field sieve, explained', verdict: 'works', status: 'live', milestone: 'FL-6', href: '/methods/nfs/',
    summary: same('The method behind modern factoring records: sieve for pairs where both a − b·m and a norm are smooth. Live for the smallest case, N = m² + 1; the matrix and square-root steps are explained, not run.'),
  },
  {
    id: 'shor', half: 'B', title: 'Shor’s algorithm, simulated classically', verdict: 'works', status: 'live', milestone: 'FL-6', href: '/methods/shor/',
    summary: same('Period finding step by step for N = 15 and 21: the table of powers, the collapse, the Fourier peaks, the continued fraction, the gcd. A simulation, and why it stops at toy size.'),
  },
  {
    id: 'scaling', half: 'B', title: 'The big picture: how far each method reaches', verdict: 'works', status: 'live', milestone: 'FL-4', href: '/methods/scaling/',
    summary: same('Every method on one chart, and where RSA-2048 sits: far off the edge.'),
  },
  {
    id: 'batch-gcd', half: 'C', title: 'Shared factors: batch GCD', verdict: 'weak', status: 'live', milestone: 'FL-3', href: '/weak-keys/batch-gcd/',
    summary: same('1,000 toy keys from a bad random generator; a product tree finds every pair that shares a prime.'),
  },
  {
    id: 'close', half: 'C', title: 'p and q too close', verdict: 'weak', status: 'live', milestone: 'FL-2', href: '/weak-keys/close/',
    summary: same('Fermat’s method on toy keys with shrinking gaps, and the rule in the standards that prevents it.'),
  },
  {
    id: 'smooth-pm1', half: 'C', title: 'Smooth p − 1', verdict: 'weak', status: 'live', milestone: 'FL-2', href: '/weak-keys/smooth-pm1/',
    summary: same('Toy keys built with smooth p − 1 fall to Pollard’s p − 1; “safe” primes don’t.'),
  },
  {
    id: 'wiener', half: 'C', title: 'Small private exponent: Wiener’s attack', verdict: 'weak', status: 'live', milestone: 'FL-6', href: '/weak-keys/wiener/',
    summary: same('Choose the private exponent d too small, for speed, and continued fractions of e/N hand it over. An ordinary key is immune.'),
  },
  {
    id: 'broadcast', half: 'C', title: 'One message, many keys: Håstad and the common modulus', verdict: 'weak', status: 'live', milestone: 'FL-6', href: '/weak-keys/broadcast/',
    summary: same('Send one unpadded message to three people with e = 3, or share a modulus, and the Chinese remainder theorem gives it away.'),
  },
  {
    id: 'coppersmith', half: 'C', title: 'Known high bits of p: Coppersmith’s lattice', verdict: 'weak', status: 'live', milestone: 'FL-6', href: '/weak-keys/coppersmith/',
    summary: same('Leak the top half of a prime and a lattice-reduction step recovers the rest. Exact LLL on BigInt, with the limit measured against the prediction. No faster than brute force at toy size, and the page says so.'),
  },
  {
    id: 'roca', half: 'C', title: 'Structured primes: a toy ROCA', verdict: 'weak', status: 'live', milestone: 'FL-6', href: '/weak-keys/roca/',
    summary: same('A key generator that builds primes from a hidden pattern leaves a fingerprint in the public number and a short list to search. Flag, then break, at toy size.'),
  },
];

/** Codes (A1, B3, C7 …) follow the order above within each half, so adding a chapter renumbers the rail and every figure label. */
export const CHAPTERS: LabChapter[] = (() => {
  const n: Record<Half, number> = { A: 0, B: 0, C: 0 };
  return RAW.map((c) => ({ ...c, code: `${c.half}${++n[c.half]}` }));
})();

export const chapter = (id: string) => CHAPTERS.find((c) => c.id === id);
