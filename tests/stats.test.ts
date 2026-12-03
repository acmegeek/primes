import { describe, expect, it } from 'vitest';
import { collatzSteps, digitSum, fibMod, integrate, lead10, miNull, mlpAccuracy, mlpInit, mlpTrain, mutualInfo, q95, sieve, twinPrediction } from '../lab/src/stats';
import { rng } from '../lab/src/factoring';

describe('statistics helpers', () => {
  it('mutual information: identical fair bits give 1 bit, independent bits about 0, the null band is small', () => {
    const r = rng(1), a = Array.from({ length: 4000 }, () => (r() < 0.5 ? 0 : 1)), b = Array.from({ length: 4000 }, () => (r() < 0.5 ? 0 : 1));
    expect(mutualInfo(a, a)).toBeCloseTo(1, 2);
    expect(mutualInfo(a, b)).toBeLessThan(0.005);
    expect(q95(miNull(a, b, r, 100))).toBeLessThan(0.006);
  });
  it('known values: Collatz 27 takes 111 steps, digit sums, F₁₀ mod 7, leading digits', () => {
    expect(collatzSteps(27n)).toBe(111); expect(digitSum(98765n)).toBe(35); expect(fibMod(10n, 7)).toBe(55 % 7);
    expect(fibMod(1000n, 1000)).toBe(875); expect(lead10(98765n)).toBe(9);
    for (let n = 0; n < 40; n++) expect(fibMod(BigInt(n + 16), 7)).toBe(fibMod(BigInt(n), 7));   // Pisano period 16 for 7
  });
  it('twin primes: 35 pairs below 1000, 8169 below 10⁶ and the Hardy–Littlewood integral is within 2% there', () => {
    const c = sieve(1_000_000); let n = 0, k = 0;
    for (let p = 3; p + 2 <= 1_000_000; p += 2) if (!c[p] && !c[p + 2]) { n++; if (p + 2 < 1000) k++; }
    expect(n).toBe(8169); expect(k).toBe(35);
    expect(Math.abs(twinPrediction(2, 1e6) / n - 1)).toBeLessThan(0.02);
    expect(integrate((t) => t * t, 0, 3)).toBeCloseTo(9, 8);
  });
  it('the small network learns XOR of two of 16 inputs, which a linear model cannot', () => {
    const r = rng(7), X = Array.from({ length: 1200 }, () => Float64Array.from({ length: 16 }, () => (r() < 0.5 ? 0 : 1)));
    const y = X.map((x) => (x[1] !== x[2] ? 1 : 0)), m = mlpInit(16, 16, r);
    mlpTrain(m, X.slice(0, 800), y.slice(0, 800), r, 120, 50, 0.02);
    expect(mlpAccuracy(m, X.slice(800), y.slice(800))).toBeGreaterThan(0.9);
  });
});
