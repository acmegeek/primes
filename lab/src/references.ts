/** Further reading for every Factoring Lab chapter, in one place: encyclopedias (Wikipedia, Wolfram MathWorld),
 *  sequences (OEIS) where a chapter counts something, and the original papers or canonical sources.
 *  Papers link through doi.org (or the author's / publisher's stable copy) so the links outlive journal redesigns.
 *  tests/references.test.ts checks every chapter has entries and every URL is well formed;
 *  `pnpm check:links` asks each server (skipped when offline). */
export type RefKind = 'encyclopedia' | 'sequence' | 'paper' | 'book' | 'source';
export interface Ref { kind: RefKind; label: string; url: string; note?: string }

const W = (page: string, label: string): Ref => ({ kind: 'encyclopedia', label: `${label} (Wikipedia)`, url: `https://en.wikipedia.org/wiki/${page}` });
const M = (page: string, label: string): Ref => ({ kind: 'encyclopedia', label: `${label} (MathWorld)`, url: `https://mathworld.wolfram.com/${page}.html` });
const O = (id: string, label: string): Ref => ({ kind: 'sequence', label: `OEIS ${id}: ${label}`, url: `https://oeis.org/${id}` });
const DOI = (doi: string, label: string, note?: string): Ref => ({ kind: 'paper', label, url: `https://doi.org/${doi}`, note });
const P = (url: string, label: string, note?: string): Ref => ({ kind: 'paper', label, url, note });

const FERMAT = [
  W('Fermat%27s_factorization_method', 'Fermat’s factorization method'),
  M('FermatsFactorizationMethod', 'Fermat’s factorization method'),
  P('https://eprint.iacr.org/2023/026', 'H. Böck, “Fermat Factorization in the Wild” (2023)', 'Real RSA keys with p and q too close, found and broken.'),
];
const FIPS = DOI('10.6028/NIST.FIPS.186-5', 'NIST FIPS 186-5, Digital Signature Standard (2023)', 'Appendix A.1: how RSA primes must be generated (distance between p and q, size, randomness).');
const PM1 = [
  W('Pollard%27s_p_%E2%88%92_1_algorithm', 'Pollard’s p − 1 algorithm'),
  M('Pollardp-1FactorizationMethod', 'Pollard p − 1 factorization method'),
  DOI('10.1017/S0305004100049252', 'J. M. Pollard, “Theorems on factorization and primality testing”, Proc. Cambridge Phil. Soc. 76 (1974)', 'The original p − 1 method.'),
];
const CRANDALL = DOI('10.1007/0-387-28979-8', 'R. Crandall and C. Pomerance, Prime Numbers: A Computational Perspective, 2nd ed. (Springer, 2005)', 'The standard textbook for everything on this site.');

export const REFERENCES: Record<string, Ref[]> = {
  patterns: [
    W('Ulam_spiral', 'Ulam spiral'),
    M('PrimeSpiral', 'Prime spiral'),
    W('Sacks_spiral', 'Sacks spiral'),
    W('Euclid%27s_orchard', 'Euclid’s orchard'),
    M('EuclidsOrchard', 'Euclid’s orchard'),
    W('Chebyshev%27s_bias', 'Chebyshev’s bias'),
    W('First_Hardy%E2%80%93Littlewood_conjecture', 'First Hardy–Littlewood conjecture'),
    O('A000040', 'the prime numbers'),
    O('A059956', '6/π², the chance two integers are coprime'),
    DOI('10.2307/2312588', 'M. L. Stein, S. M. Ulam and M. B. Wells, “A Visual Display of Some Properties of the Distribution of Primes”, Amer. Math. Monthly 71 (1964)', 'The paper that introduced the Ulam spiral.'),
    DOI('10.1007/BF02403921', 'G. H. Hardy and J. E. Littlewood, “Some problems of ‘Partitio numerorum’ III”, Acta Math. 44 (1923)', 'Conjecture F: why some polynomials (the spiral’s bright lines) are rich in primes.'),
    { kind: 'source', label: 'Marek Gibney, Parallax Primes (the original JavaScript version)', url: 'http://www.gibney.de/parallax_primes' },
  ],
  digits: [
    W('Chebyshev%27s_bias', 'Chebyshev’s bias'),
    W('Dirichlet%27s_theorem_on_arithmetic_progressions', 'Dirichlet’s theorem on arithmetic progressions'),
    M('DirichletsTheorem', 'Dirichlet’s theorem'),
    O('A007350', 'where the prime race mod 4 changes leader'),
    DOI('10.1080/10586458.1994.10504289', 'M. Rubinstein and P. Sarnak, “Chebyshev’s bias”, Experimental Math. 3 (1994)'),
    DOI('10.1073/pnas.1605366113', 'R. J. Lemke Oliver and K. Soundararajan, “Unexpected biases in the distribution of consecutive primes”, PNAS 113 (2016)'),
    P('https://arxiv.org/abs/math/0408319', 'A. Granville and G. Martin, “Prime number races”, Amer. Math. Monthly 113 (2006)'),
  ],
  ml: [
    W('Hard-core_predicate', 'Hard-core predicate'),
    W('Overfitting', 'Overfitting'),
    W('Integer_factorization', 'Integer factorization'),
    DOI('10.1137/0217013', 'W. Alexi, B. Chor, O. Goldreich and C. P. Schnorr, “RSA and Rabin functions: certain parts are as hard as the whole”, SIAM J. Comput. 17 (1988)', 'About the RSA message, not about p: guessing even the last bit of x from x^e mod N better than chance would let you recover x. Bits of the message are as hard as RSA; the paper says nothing about p mod k.'),
    DOI('10.1007/3-540-68339-9_16', 'D. Coppersmith, “Finding a small root of a bivariate integer equation; factoring with high bits known”, EUROCRYPT ’96', 'Partial information about p that does help: knowing roughly the top half of p’s bits factors N. A residue like p mod 3 is under two bits of information, nowhere near enough.'),
    P('https://arxiv.org/abs/2308.10817', 'A. Kolpakov and A. Rocke, “On the impossibility of discovering a formula for primes using AI” (2023)'),
    { kind: 'source', label: 'overfit.bot, a graveyard of strategies that only worked in hindsight', url: 'https://overfit.bot' },
  ],
  sqrt: [...FERMAT, FIPS],
  gaps: [
    W('Prime_gap', 'Prime gap'),
    M('PrimeGaps', 'Prime gaps'),
    W('Cram%C3%A9r%27s_conjecture', 'Cramér’s conjecture and the random model'),
    O('A001223', 'gaps between consecutive primes'),
    DOI('10.4064/aa-2-1-23-46', 'H. Cramér, “On the order of magnitude of the difference between consecutive prime numbers”, Acta Arith. 2 (1936)'),
    DOI('10.1112/S0025579300016442', 'P. X. Gallagher, “On the distribution of primes in short intervals”, Mathematika 23 (1976)', 'Hardy–Littlewood implies the gaps look Poisson.'),
    DOI('10.1007/BF02403921', 'G. H. Hardy and J. E. Littlewood, “Some problems of ‘Partitio numerorum’ III”, Acta Math. 44 (1923)'),
  ],
  trial: [
    W('Trial_division', 'Trial division'),
    M('TrialDivision', 'Trial division'),
    W('Wheel_factorization', 'Wheel factorization'),
    O('A020639', 'the smallest prime factor of n'),
    { kind: 'book', label: 'D. E. Knuth, The Art of Computer Programming, Vol. 2, §4.5.4 “Factoring into primes”', url: 'https://www-cs-faculty.stanford.edu/~knuth/taocp.html' },
    CRANDALL,
  ],
  rho: [
    W('Pollard%27s_rho_algorithm', 'Pollard’s rho algorithm'),
    M('PollardRhoFactorizationMethod', 'Pollard rho factorization method'),
    W('Cycle_detection', 'Cycle detection (Floyd’s tortoise and hare)'),
    W('Birthday_problem', 'Birthday problem'),
    DOI('10.1007/BF01933667', 'J. M. Pollard, “A Monte Carlo method for factorization”, BIT 15 (1975)', 'The original paper: about √p steps to find a prime factor p.'),
    DOI('10.1007/BF01933190', 'R. P. Brent, “An improved Monte Carlo factorization algorithm”, BIT 20 (1980)', 'Brent’s cycle finding and batched gcds, about 24% faster.'),
    DOI('10.1090/S0025-5718-1981-0606520-5', 'R. P. Brent and J. M. Pollard, “Factorization of the eighth Fermat number”, Math. Comp. 36 (1981)', 'Rho’s most famous result: F8 = 2²⁵⁶ + 1.'),
    CRANDALL,
  ],
  pm1: [...PM1, CRANDALL],
  qs: [
    W('Quadratic_sieve', 'Quadratic sieve'),
    M('QuadraticSieve', 'Quadratic sieve'),
    DOI('10.1007/3-540-39757-4_17', 'C. Pomerance, “The quadratic sieve factoring algorithm”, EUROCRYPT ’84, LNCS 209 (1985)'),
    P('https://www.ams.org/notices/199612/pomerance.pdf', 'C. Pomerance, “A Tale of Two Sieves”, Notices of the AMS 43 (1996)', 'The readable history of the quadratic and number field sieves.'),
    W('Smooth_number', 'Smooth number'),
    CRANDALL,
  ],
  ecm: [
    W('Lenstra_elliptic-curve_factorization', 'Lenstra elliptic-curve factorization'),
    M('EllipticCurveFactorizationMethod', 'Elliptic curve factorization method'),
    DOI('10.2307/1971363', 'H. W. Lenstra Jr., “Factoring integers with elliptic curves”, Annals of Math. 126 (1987)'),
    DOI('10.1090/S0025-5718-1987-0866113-7', 'P. L. Montgomery, “Speeding the Pollard and elliptic curve methods of factorization”, Math. Comp. 48 (1987)'),
    CRANDALL,
  ],
  scaling: [
    W('Integer_factorization', 'Integer factorization'),
    W('General_number_field_sieve', 'General number field sieve'),
    M('NumberFieldSieve', 'Number field sieve'),
    W('L-notation', 'L-notation'),
    W('RSA_Factoring_Challenge', 'RSA Factoring Challenge'),
    P('https://www.ams.org/notices/199612/pomerance.pdf', 'C. Pomerance, “A Tale of Two Sieves”, Notices of the AMS 43 (1996)'),
    P('https://eprint.iacr.org/2020/697', 'F. Boudot et al., “Comparing the difficulty of factorization and discrete logarithm: a 240-digit experiment”, CRYPTO 2020', 'RSA-240 and RSA-250: the current records.'),
  ],
  'batch-gcd': [
    W('RSA_(cryptosystem)', 'RSA (cryptosystem)'),
    W('Euclidean_algorithm', 'Euclidean algorithm'),
    P('https://factorable.net/weakkeys12.extended.pdf', 'N. Heninger, Z. Durumeric, E. Wustrow and J. A. Halderman, “Mining Your Ps and Qs: Detection of Widespread Weak Keys in Network Devices”, USENIX Security 2012', 'Batch GCD over millions of real keys; about 0.5% of TLS hosts shared a prime.'),
    P('https://eprint.iacr.org/2012/064', 'A. K. Lenstra et al., “Ron was wrong, Whit is right” (2012)'),
    P('https://cr.yp.to/factorization/smoothparts-20040510.pdf', 'D. J. Bernstein, “How to find smooth parts of integers” (2004)', 'The product and remainder trees that make batch GCD fast.'),
    { kind: 'source', label: 'factorable.net, the Mining Your Ps and Qs project page', url: 'https://factorable.net/' },
  ],
  close: [...FERMAT, FIPS],
  'smooth-pm1': [
    ...PM1,
    W('Strong_prime', 'Strong prime'),
    P('https://eprint.iacr.org/2001/007', 'R. L. Rivest and R. D. Silverman, “Are ‘Strong’ Primes Needed for RSA?” (1999)', 'Why random large primes already make p − 1 attacks hopeless.'),
    FIPS,
  ],
  smooth: [
    W('Smooth_number', 'Smooth number'),
    M('SmoothNumber', 'Smooth number'),
    W('Dickman_function', 'Dickman function'),
    M('DickmanFunction', 'Dickman function'),
    O('A002473', '7-smooth numbers'),
    O('A003586', '3-smooth numbers'),
    DOI('10.1017/9781139049801.010', 'A. Granville, “Smooth numbers: computational number theory and beyond”, in Algorithmic Number Theory, MSRI Publications 44 (2008)', 'The survey: how often smooth numbers occur and why every modern factoring method depends on it.'),
    CRANDALL,
  ],
  // ── FL-6 (docs/11) ──
  wiener: [
    W('Wiener%27s_attack', 'Wiener’s attack'),
    M('ContinuedFraction', 'Continued fraction'),
    W('Continued_fraction', 'Continued fraction'),
    DOI('10.1109/18.54902', 'M. J. Wiener, “Cryptanalysis of short RSA secret exponents”, IEEE Trans. Inform. Theory 36 (1990)', 'The attack: d below N^¼/3 falls to continued fractions.'),
    DOI('10.1109/18.850673', 'D. Boneh and G. Durfee, “Cryptanalysis of RSA with private key d less than N^0.292”, IEEE Trans. Inform. Theory 46 (2000)', 'Lattices push the bound from ¼ to 0.292 (not run here).'),
    CRANDALL,
  ],
  broadcast: [
    W('Coppersmith%27s_attack', 'Coppersmith’s attack (Håstad’s broadcast attack)'),
    W('Chinese_remainder_theorem', 'Chinese remainder theorem'),
    M('ChineseRemainderTheorem', 'Chinese remainder theorem'),
    W('Optimal_asymmetric_encryption_padding', 'OAEP, the padding that prevents this'),
    DOI('10.1137/0217019', 'J. Håstad, “Solving simultaneous modular equations of low degree”, SIAM J. Comput. 17 (1988)', 'The broadcast attack and its extension to known linear padding.'),
    DOI('10.1080/0161-118391857900', 'G. J. Simmons, “A ‘weak’ privacy protocol using the RSA crypto algorithm”, Cryptologia 7 (1983)', 'The common-modulus weakness.'),
    DOI('10.1080/0161-118491859060', 'J. M. DeLaurentis, “A further weakness in the common modulus protocol for the RSA cryptoalgorithm”, Cryptologia 8 (1984)', 'A holder of one key pair can factor the shared modulus.'),
    DOI('10.1007/s001459900030', 'D. Coppersmith, “Small solutions to polynomial equations, and low exponent RSA vulnerabilities”, J. Cryptology 10 (1997)', 'The general form of the broadcast attack.'),
  ],
  pp1: [
    W('Williams%27s_p_%2B_1_algorithm', 'Williams’s p + 1 algorithm'),
    M('LucasSequence', 'Lucas sequence'),
    W('Lucas_sequence', 'Lucas sequence'),
    DOI('10.1090/S0025-5718-1982-0658227-7', 'H. C. Williams, “A p + 1 method of factoring”, Math. Comp. 39 (1982)', 'The original p + 1 method.'),
    DOI('10.1090/S0002-9904-1931-05271-X', 'D. H. Lehmer and R. E. Powers, “On factoring large numbers”, Bull. Amer. Math. Soc. 37 (1931)', 'Lucas-sequence factoring, 50 years earlier.'),
    CRANDALL,
  ],
  cfrac: [
    W('Continued_fraction_factorization', 'Continued fraction factorization'),
    M('ContinuedFractionFactorizationAlgorithm', 'Continued fraction factorization algorithm'),
    W('Continued_fraction', 'Continued fraction'),
    DOI('10.1090/S0025-5718-1975-0371800-5', 'M. A. Morrison and J. Brillhart, “A method of factoring and the factorization of F₇”, Math. Comp. 29 (1975)', 'The method, and the first factoring of F₇.'),
    DOI('10.1090/S0002-9904-1931-05271-X', 'D. H. Lehmer and R. E. Powers, “On factoring large numbers”, Bull. Amer. Math. Soc. 37 (1931)', 'The idea 44 years earlier.'),
    CRANDALL,
  ],
  shor: [
    W('Shor%27s_algorithm', 'Shor’s algorithm'),
    W('Quantum_Fourier_transform', 'Quantum Fourier transform'),
    W('Fast_Fourier_transform', 'Fast Fourier transform'),
    DOI('10.1137/S0097539795293172', 'P. W. Shor, “Polynomial-time algorithms for prime factorization and discrete logarithms on a quantum computer”, SIAM J. Comput. 26 (1997)', 'The algorithm.'),
    DOI('10.26421/QIC3.2-8', 'S. Beauregard, “Circuit for Shor’s algorithm using 2n + 3 qubits”, Quantum Inf. Comput. 3 (2003)', 'The modular exponentiation a real machine has to build.'),
  ],
  quantum: [
    W('Post-quantum_cryptography', 'Post-quantum cryptography'),
    W('Shor%27s_algorithm', 'Shor’s algorithm'),
    DOI('10.1038/414883a', 'L. M. K. Vandersypen et al., “Experimental realization of Shor’s quantum factoring algorithm using nuclear magnetic resonance”, Nature 414 (2001)', 'Factoring 15.'),
    DOI('10.1038/nphoton.2012.259', 'E. Martín-López et al., “Experimental realization of Shor’s quantum factoring algorithm using qubit recycling”, Nature Photonics 6 (2012)', 'Factoring 21.'),
    DOI('10.1038/nature12290', 'J. A. Smolin, G. Smith and A. Vargo, “Oversimplifying quantum factoring”, Nature 499 (2013)', 'Why compiled demonstrations say little about difficulty.'),
    DOI('10.22331/q-2021-04-15-433', 'C. Gidney and M. Ekerå, “How to factor 2048 bit RSA integers in 8 hours using 20 million noisy qubits”, Quantum 5 (2021)', 'The formulas used for the chart.'),
    { kind: 'paper', label: 'C. Gidney, “How to factor 2048 bit RSA integers with less than a million noisy qubits”, arXiv:2505.15917 (2025)', url: 'https://arxiv.org/abs/2505.15917', note: 'Preprint; one author’s estimate.' },
    DOI('10.6028/NIST.FIPS.203', 'NIST FIPS 203, Module-Lattice-Based Key-Encapsulation Mechanism Standard (2024)', 'ML-KEM.'),
    DOI('10.6028/NIST.IR.8547', 'NIST IR 8547, Transition to Post-Quantum Cryptography Standards', 'The 2030 and 2035 dates.'),
  ],
  neural: [
    W('Universal_approximation_theorem', 'Universal approximation theorem'),
    W('Multilayer_perceptron', 'Multilayer perceptron'),
    W('Adam_(optimizer)', 'Adam (optimizer)'),
    DOI('10.1137/0217013', 'W. Alexi, B. Chor, O. Goldreich and C. P. Schnorr, “RSA and Rabin functions: certain parts are as hard as the whole”, SIAM J. Comput. 17 (1988)', 'About bits of the RSA plaintext, not of p.'),
    P('https://arxiv.org/abs/2308.10817', 'A. Kolpakov and A. Rocke, “On the impossibility of discovering a formula for primes using AI” (2023)'),
    { kind: 'source', label: 'overfit.bot, a graveyard of strategies that only worked in hindsight', url: 'https://overfit.bot' },
  ],
  benford: [
    W('Benford%27s_law', 'Benford’s law'),
    M('BenfordsLaw', 'Benford’s law'),
    W('Mutual_information', 'Mutual information'),
    DOI('10.2307/2369148', 'S. Newcomb, “Note on the frequency of use of the different digits in natural numbers”, Amer. J. Math. 4 (1881)', 'The first statement of the law.'),
    DOI('10.1214/aop/1176995891', 'P. Diaconis, “The distribution of leading digits and uniform distribution mod 1”, Ann. Probab. 5 (1977)', 'When leading digits do and do not have a limiting distribution.'),
    DOI('10.1073/pnas.1605366113', 'R. J. Lemke Oliver and K. Soundararajan, “Unexpected biases in the distribution of consecutive primes”, PNAS 113 (2016)', 'A real digit bias, in the last digits.'),
  ],
  twins: [
    W('Twin_prime', 'Twin prime'),
    M('TwinPrimes', 'Twin primes'),
    M('TwinPrimesConstant', 'Twin prime constant'),
    O('A001359', 'lesser of twin primes'),
    O('A007508', 'number of twin prime pairs below 10^n'),
    DOI('10.1007/BF02403921', 'G. H. Hardy and J. E. Littlewood, “Some problems of ‘Partitio numerorum’ III”, Acta Math. 44 (1923)', 'The twin prime count conjecture.'),
  ],
  magic: [
    W('Collatz_conjecture', 'Collatz conjecture'),
    M('CollatzProblem', 'Collatz problem'),
    W('Pisano_period', 'Pisano period'),
    M('FibonacciNumber', 'Fibonacci number'),
    W('Digit_sum', 'Digit sum'),
    DOI('10.1080/00029890.1985.11971528', 'J. C. Lagarias, “The 3x + 1 problem and its generalizations”, Amer. Math. Monthly 92 (1985)', 'The standard survey.'),
  ],
  coppersmith: [
    W('Coppersmith%27s_attack', 'Coppersmith’s attack'),
    W('Lenstra%E2%80%93Lenstra%E2%80%93Lov%C3%A1sz_lattice_basis_reduction_algorithm', 'LLL lattice basis reduction'),
    M('LatticeReduction', 'Lattice reduction'),
    DOI('10.1007/3-540-68339-9_14', 'D. Coppersmith, “Finding a Small Root of a Univariate Modular Equation”, EUROCRYPT ’96, LNCS 1070 (1996)', 'The theorem: a root below N^{1/e} of a degree-e polynomial modulo N is found by a lattice, in polynomial time.'),
    DOI('10.1007/BFb0024458', 'N. Howgrave-Graham, “Finding small roots of univariate modular equations revisited”, Cryptography and Coding, LNCS 1355 (1997)', 'The simpler lattice used on this page, including the divisor-of-N form with p ≥ N^β.'),
    DOI('10.1007/BF01457454', 'A. K. Lenstra, H. W. Lenstra Jr. and L. Lovász, “Factoring polynomials with rational coefficients”, Math. Ann. 261 (1982)', 'The LLL algorithm.'),
    DOI('10.1007/s001459900030', 'D. Coppersmith, “Small solutions to polynomial equations, and low exponent RSA vulnerabilities”, J. Cryptology 10 (1997)', 'The journal version, with the bivariate case and the factoring corollary.'),
  ],
  roca: [
    W('ROCA_vulnerability', 'ROCA vulnerability'),
    W('Coppersmith%27s_attack', 'Coppersmith’s attack'),
    DOI('10.1145/3133956.3133969', 'M. Nemec, M. Sýs, P. Švenda, D. Klinec and V. Matyáš, “The Return of Coppersmith’s Attack: Practical Factorization of Widely Used RSA Moduli”, ACM CCS 2017', 'The fingerprint, the structure, and the practical attack on keys of 512 to 2048 bits.'),
    DOI('10.1007/3-540-68339-9_14', 'D. Coppersmith, “Finding a Small Root of a Univariate Modular Equation”, EUROCRYPT ’96, LNCS 1070 (1996)', 'The lattice step that real ROCA attacks use after fixing part of the prime.'),
    CRANDALL,
  ],
  nfs: [
    W('General_number_field_sieve', 'General number field sieve'),
    M('NumberFieldSieve', 'Number field sieve'),
    W('Gaussian_integer', 'Gaussian integers'),
    DOI('10.1145/100216.100295', 'A. K. Lenstra, H. W. Lenstra Jr., M. S. Manasse and J. M. Pollard, “The number field sieve”, STOC ’90 (1990)', 'The original paper (the same text appears in LNM 1554, doi 10.1007/BFb0091537).'),
    DOI('10.1007/BFb0091539', 'J. P. Buhler, H. W. Lenstra Jr. and C. Pomerance, “Factoring integers with the number field sieve”, in The Development of the Number Field Sieve, LNM 1554 (1993)', 'The general version, with the L[⅓] heuristic.'),
    DOI('10.1007/978-3-030-56880-1_3', 'F. Boudot, P. Gaudry, A. Guillevic, N. Heninger, E. Thomé and P. Zimmermann, “Comparing the Difficulty of Factorization and Discrete Logarithm: A 240-Digit Experiment”, CRYPTO 2020', 'A modern NFS record and its cost.'),
    CRANDALL,
  ],
  // ── end FL-6 ──
};

const KIND_ORDER: RefKind[] = ['encyclopedia', 'sequence', 'paper', 'book', 'source'];
export const KIND_LABEL: Record<RefKind, string> = { encyclopedia: 'Encyclopedias', sequence: 'Sequences (OEIS)', paper: 'Papers', book: 'Books', source: 'Sources' };
export function refsFor(id: string): Ref[] {
  return [...(REFERENCES[id] ?? [])].sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
}
