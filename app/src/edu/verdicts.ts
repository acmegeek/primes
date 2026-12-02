/**
 * Plain-language framing for each Lab card, at four levels. `ask` restates the question; `answer` is
 * what the run shows when it comes out the way every run so far has (verdict class "no": nothing
 * beyond known arithmetic). If a run comes out differently, the UI says so instead (SURPRISE).
 */
import type { Leveled } from './levels';

export interface CardText { ask: Leveled; answer: Leveled }

export const SURPRISE: Leveled = {
  kid: 'This run came out differently from our earlier ones. That can happen by luck with small inputs. Open “The numbers”, then try bigger inputs and run it again.',
  teen: 'This run did not match our earlier results. With small windows, chance can do that. Check the numbers below and rerun with a larger window before believing it.',
  uni: 'Unexpected outcome relative to all previous runs. Check sample size and the z-scores below, then replicate with a larger or shifted window.',
  pro: 'Departure from the null in this run. Treat as unconfirmed until replicated at a different N and window length; mind the look-elsewhere effect.',
};

export const CARD_TEXT: Record<string, CardText> = {
  predict: {
    ask: {
      kid: 'If we learn where primes like to sit in the triangle, can we guess where primes are among really huge numbers?',
      teen: 'Does the triangle’s pattern, learned from small numbers, predict which numbers near 10¹⁵ are prime better than a simple “skip multiples of small primes” rule?',
      uni: 'Out-of-sample test: per-cell densities learned at N = 1 vs the gcd/wheel rule, scored on a block at large N.',
      pro: 'Predictive information of the learned triangle vs the wheel baseline at large N (squared error and bits per integer).',
    },
    answer: {
      kid: 'No. The triangle only knows “skip multiples of small numbers”, which a much simpler rule already knows. It can’t tell which of the leftover numbers are prime.',
      teen: 'No. The learned pattern never beats the simple divisibility rule. Crossing off small primes is all the structure there is, and it only narrows the field a little.',
      uni: 'No out-of-sample gain over the gcd rule; wheel hit rates match Mertens. The triangle’s information is a subset of residue information.',
      pro: 'Learned densities add nothing beyond (ℤ/Mℤ)ˣ structure; gain is bounded by the Mertens product, a fraction of a bit per integer.',
    },
  },
  scan: {
    ask: {
      kid: 'If we make rows of different widths, which widths make stripes, and why?',
      teen: 'For every row width w, which columns are empty, and is that exactly “the columns that share a factor with w”?',
      uni: 'Do dead columns match 1 − φ(w)/w at every width, and are live columns shared more or less evenly than chance?',
      pro: 'Dead-column fraction vs 1 − φ(w)/w across widths; dispersion of live-column counts vs Poisson.',
    },
    answer: {
      kid: 'Every empty stripe is a column that shares a factor with the width, nothing else. Also, primes spread across the other columns more evenly than coin flips would.',
      teen: 'The totient explains every width exactly. Bonus: the primes share the allowed columns more evenly than random chance would. That is a real, known effect.',
      uni: 'Exact match to 1 − φ(w)/w; live-column dispersion well below 1, in line with Hooley–Montgomery variance for primes in APs.',
      pro: 'Dead columns are exactly the non-units; sub-Poisson variance consistent with Hooley / Montgomery, not new structure.',
    },
  },
  spectrum: {
    ask: {
      kid: 'Do primes have a hidden beat, like a song?',
      teen: 'If we look for repeating rhythms in where primes fall, is there any rhythm other than “every 2nd, every 3rd, every 6th…”?',
      uni: 'Do all peaks of the prime indicator’s spectrum sit at a/q with the Ramanujan-predicted power?',
      pro: 'Is the spectrum fully accounted for by the singular-series line spectrum plus white noise?',
    },
    answer: {
      kid: 'Only the beats you get from skipping multiples of 2, 3, 5 and so on. Between them it sounds like static.',
      teen: 'Every peak is a simple fraction caused by small-prime divisibility. Nothing else stands out from noise.',
      uni: 'All top peaks at a/q with small q, powers ∝ (μ(q)/φ(q))²; flat spectrum elsewhere.',
      pro: 'Line spectrum at rationals with Ramanujan weights; residual consistent with white noise at this length.',
    },
  },
  fractal: {
    ask: {
      kid: 'The triangle looks like a fractal. Is it a special prime fractal?',
      teen: 'Is the blank pattern a fractal made by primes, or the same as a picture of “shares a factor” with no primes involved?',
      uni: 'Box-counting dimension of real blanks vs the pure gcd mask vs an unsieved random model.',
      pro: 'Compare box-counting dimension of the blank set, the gcd lattice and a Cramér model without small-prime sieve.',
    },
    answer: {
      kid: 'It is fractal-looking, but you get the exact same picture just from “which numbers share a factor”. Primes aren’t needed.',
      teen: 'The real blanks and the pure gcd picture have the same fractal dimension and differ only in a few chance zeros.',
      uni: 'Identical dimension to the gcd mask; without a sieve, blanks are sparse specks. The fractal is Euclid’s orchard.',
      pro: 'The blank set equals the gcd lattice up to O(chance zeros); its self-similarity is the (y, r) ↦ (ky, kr) scaling.',
    },
  },
  gaps: {
    ask: {
      kid: 'Are the jumps from one prime to the next random, or do they follow rules?',
      teen: 'Do the gaps between primes, and pairs like twins, match a “random but sieved” model?',
      uni: 'Gap distribution and k-pair counts vs the sieved random model and Hardy–Littlewood constants.',
      pro: 'Pair counts for h ≤ 12 vs 𝔖(h)·x/(ln x)²; gap histogram vs HL-weighted exponential.',
    },
    answer: {
      kid: 'Random, with one rule: jumps that skip multiples of 2 and 3 (like 6) come up more often. A famous formula predicts the counts.',
      teen: 'A “random but sieved” model fits. Gaps of 6, 12, 18… are favoured, and the pair counts match Hardy–Littlewood within about 1%.',
      uni: 'Exponential gaps with mod-6 periodicity; pair counts within ~1% of HL. No extra structure.',
      pro: 'Consistent with HL singular-series weights; no anomaly at this scale.',
    },
  },
  race: {
    ask: {
      kid: 'In a race between primes that end one way and primes that end another way, who wins?',
      teen: 'Do primes prefer some columns (remainders) over others? Who leads the race between 3 mod 4 and 1 mod 4?',
      uni: 'Equidistribution over reduced residues (χ²) and the sign of π(x; 4, 3) − π(x; 4, 1).',
      pro: 'Dirichlet equidistribution and Chebyshev’s bias in the 4;3,1 race.',
    },
    answer: {
      kid: 'Over a long distance it’s a tie, but the “3” team is almost always slightly ahead. That’s Chebyshev’s bias, and it is about square numbers, not the triangle.',
      teen: 'The shares are equal in the long run (Dirichlet), but 3 mod 4 leads nearly always: Chebyshev’s bias, a known effect from squares.',
      uni: 'Equidistribution holds; persistent 3 mod 4 lead of order √x/ln x, as Rubinstein–Sarnak predicts.',
      pro: 'Matches the explicit-formula bias; logarithmic density ≈ 0.996 under GRH + LI.',
    },
  },
  symmetry: {
    ask: {
      kid: 'The triangle looks almost the same flipped left to right. Do pretend primes do that too?',
      teen: 'Is the near-mirror special to primes, or do fake primes with the same divisibility rules show it too?',
      uni: 'Residue-mirror correlation for real primes vs a sieved Cramér model.',
      pro: 'Mirror correlation real vs sieved Cramér; residual after the gcd + PNT model (see `ppr e8`).',
    },
    answer: {
      kid: 'Fake primes do it too. The mirror comes from divisibility, so it can’t help find real primes.',
      teen: 'The fakes keep the mirror almost exactly. A tiny difference comes from the fakes being sieved by fewer primes, not from anything special.',
      uni: 'Correlations match to within a few hundredths; the small gap is explained by the depth of the sieve in the model.',
      pro: 'Mirror symmetry is the inversion r ↦ −r on the gcd lattice; residual correlation vanishes at large N (native run).',
    },
  },
  ulam: {
    ask: {
      kid: 'Why are some lines in the Ulam spiral full of primes?',
      teen: 'Can a formula that only looks at small-prime divisibility predict how bright each Ulam line is?',
      uni: 'Prime counts on spiral diagonals vs Hardy–Littlewood Conjecture F.',
      pro: 'Diagonal counts vs Bateman–Horn constants C(f).',
    },
    answer: {
      kid: 'Yes. Bright lines are formulas that can never be divisible by 2, 3, 5 and other small primes. Same trick as the triangle.',
      teen: 'Every line lands within a couple of percent of its prediction. Brightness is local arithmetic, nothing mysterious.',
      uni: 'All lines within ~2% of Conjecture F; Euler’s polynomial is bright because it has no roots mod small primes.',
      pro: 'Agreement with Bateman–Horn at the percent level over the tested range.',
    },
  },
  budget: {
    ask: {
      kid: 'If you know a number’s remainders, how sure can you be that it’s prime?',
      teen: 'How much can any remainder pattern (like the triangle) tell you about whether a big number is prime?',
      uni: 'Mutual information between n mod M and primality near N, as M grows through primorials.',
      pro: 'Information budget of residue classifiers mod primorial M vs the entropy of the prime indicator.',
    },
    answer: {
      kid: 'Only a little. Each extra small prime helps less and less, and you never get close to sure.',
      teen: 'A remainder pattern captures part of the answer and then stalls. Being sure needs checking every prime up to √N, which is just testing the number.',
      uni: 'Information saturates following Mertens; certainty requires all p ≤ √N, i.e. trial division or a primality test.',
      pro: 'Bounded by the Mertens product; no finite-modulus rule decides primality.',
    },
  },
  semiprimes: {
    ask: {
      kid: 'Can the triangle give away the secret primes inside a lock number (like in online security)?',
      teen: 'For N = p × q, does where N sits in the triangle tell us anything about p? That would be a step toward breaking RSA.',
      uni: 'Mutual information between triangle features of N = pq and p mod m, vs a shuffled baseline and a planted-leak control.',
      pro: 'Feature leak test on balanced semiprimes with permutation null and positive control.',
    },
    answer: {
      kid: 'No. Its position tells nothing about the secret primes. We hid a fake clue on purpose and the test found it, so the test works.',
      teen: 'No leak: every feature is at the level of shuffled noise, while a planted leak is caught. The triangle can’t help factor.',
      uni: 'All features at the permutation baseline; the positive control recovers its full bits, so the test has power.',
      pro: 'Null result with demonstrated power; consistent with residue structure being already exploited by GNFS.',
    },
  },
};
