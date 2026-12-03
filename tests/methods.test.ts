import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadFactorEngine, rng, type FactorEngine } from '../lab/src/factoring';
import {
  accuracy, batchGcd, chanceBand, crossTab, curvePoints, dependencies, dickman, FEATURE_NAMES, gapModels, ML_FEATURES, ML_MODS, mlClasses, mlKeys, mlPairs, mlSamples, mutualInfo, strongestFeatures, quadraticSieve,
  qsBound, qsFactor, safePrime, singular, smoothPrime, trainLogistic, weakKeys, totalVariation, factorBase,
} from '../lab/src/methods';

let eng: FactorEngine;
beforeAll(async () => { eng = await loadFactorEngine(readFileSync('lab/src/wasm/lab_engine.wasm')); });

describe('lab engine (Rust, feature "lab")', () => {
  it('p − 1 finds p exactly when p − 1 is B-smooth', () => {
    expect(eng.pm1(1009n * 1000003n, 20).factor).toBe(1009n);   // 1008 = 2⁴·3²·7
    expect(eng.pm1(1009n * 1000003n, 5).factor).toBe(0n);
  });
  it('Fermat is instant for close primes', () => {
    expect(eng.fermat(1000003n * 1000033n)).toEqual({ factor: 1000003n, steps: 1 });
  });
  it('ECM finds a 20-bit factor of a 52-bit number', () => {
    const r = eng.ecm(1000003n * 4294967291n, 2000, 300, 7);
    expect([1000003n, 4294967291n]).toContain(r.factor);
    expect(r.curves).toBeGreaterThan(0);
  });
  it('counts smooth numbers and lists primes', () => {
    expect(eng.smoothCount(1n, 30, 7)).toBe(22);
    expect(eng.primesIn(1000000000n, 100)).toEqual([1000000007n, 1000000009n, 1000000021n, 1000000033n, 1000000087n, 1000000093n, 1000000097n]);
  });
});

describe('A2 residues', () => {
  it('N mod 10 tells nothing about p mod 10 among the units', () => {
    const r = rng(3), pairs: Array<[number, number]> = [];
    for (let i = 0; i < 4000; i++) { const p = 11 + 2 * Math.floor(r() * 50000), q = 11 + 2 * Math.floor(r() * 50000); if (p % 5 && q % 5) pairs.push([(p * q) % 10, p % 10]); }
    expect(mutualInfo(crossTab(pairs, 10, 10))).toBeLessThan(0.01);
    expect(mutualInfo(crossTab(pairs.map(([, p]) => [p, p]), 10, 10))).toBeGreaterThan(1.9); // control: p mod 10 about itself
  });
});

describe('A3 model', () => {
  it('sits at chance on proper keys and catches the planted leak', () => {
    const r = rng(11);
    const train = mlKeys(1500, 14, r, eng.isPrime), test = mlKeys(1000, 14, r, eng.isPrime);
    const w = trainLogistic(train);
    expect(Math.abs(accuracy(w, test) - 0.5)).toBeLessThan(chanceBand(1000) + 0.02);
    const lt = mlKeys(1500, 14, r, eng.isPrime, true), le = mlKeys(1000, 14, r, eng.isPrime, true);
    expect(accuracy(trainLogistic(lt), le)).toBeGreaterThan(0.95);
  });
});

describe('A3 model: p mod 3, 5 and 7', () => {
  it('describes its features exactly: 60 residues + 16 bits + a bias = 77', () => {
    expect(ML_FEATURES).toEqual({ residues: 60, bits: 16, total: 77 });
    expect(FEATURE_NAMES).toHaveLength(77);
    expect(mlKeys(1, 16, rng(1), eng.isPrime)[0].x).toHaveLength(77);
  });
  it('sits at 1/2, 1/4 and 1/6 on proper keys and catches the planted leak for each modulus', () => {
    for (const m of ML_MODS) {
      const K = mlClasses(m), r = rng(20 + m);
      const w = trainLogistic(mlSamples(mlPairs(1500, 16, r, eng.isPrime), m), undefined, 2, 1e-4, K);
      const acc = accuracy(w, mlSamples(mlPairs(1000, 16, r, eng.isPrime), m));
      expect(Math.abs(acc - 1 / K)).toBeLessThan(chanceBand(1000, 1 / K) * 1.6);
      const wl = trainLogistic(mlSamples(mlPairs(1500, 16, r, eng.isPrime, m), m), undefined, 2, 1e-4, K);
      expect(accuracy(wl, mlSamples(mlPairs(1000, 16, r, eng.isPrime, m), m))).toBeGreaterThan(0.97);
      expect(strongestFeatures(wl)[0]).toContain(`mod ${m})`);   // the control leans on N mod m
    }
  });
  it('labels are unit residues: m − 1 classes, balanced among primes', () => {
    const r = rng(5);
    for (const m of ML_MODS) {
      const ys = mlSamples(mlPairs(2000, 16, r, eng.isPrime), m).map((s) => s.y);
      expect(Math.max(...ys)).toBe(mlClasses(m) - 1);
      expect(Math.min(...ys)).toBe(0);
      for (let k = 0; k < mlClasses(m); k++) expect(ys.filter((y) => y === k).length / ys.length).toBeGreaterThan(0.8 / mlClasses(m));
    }
  });
});

describe('Dickman ρ stays accurate at large u (no cancellation)', () => {
  it('matches published values: ρ(10) = 2.770e-11, ρ(20) = 2.462e-29', () => {
    const r = dickman(27);
    expect(r(10) / 2.7701e-11).toBeCloseTo(1, 3);
    expect(r(20) / 2.4618e-29).toBeCloseTo(1, 3);
    expect(r(25.688)).toBeGreaterThan(5e-41);
    expect(r(25.688)).toBeLessThan(7e-41);   // the 1024-bit, B = 10¹² figure on C3: about 6 × 10⁻⁴¹
  });
});

describe('A5 gaps', () => {
  it('singular series and models', () => {
    expect(singular(2)).toBeCloseTo(1.3203, 3);
    expect(singular(6)).toBeCloseTo(2.6406, 3);
    const m = gapModels(1e9, 200);
    expect(m.hl.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    expect(m.hl[2]).toBeGreaterThan(m.hl[1]);                    // 6 beats 4 under Hardy–Littlewood
    expect(m.cramer[2]).toBeLessThan(m.cramer[1]);               // but not under Cramér
  });
  it('real gaps near 10⁹ fit Hardy–Littlewood far better than Cramér', () => {
    const ps = eng.primesIn(1000000000n, 2_000_000).map(Number);
    const gaps = ps.slice(1).map((p, i) => p - ps[i]);
    const m = gapModels(1e9, 200);
    const obs = m.g.map((g) => gaps.filter((x) => x === g).length / gaps.length);
    expect(totalVariation(obs, m.hl)).toBeLessThan(totalVariation(obs, m.cramer) / 2);
  });
});

describe('B4 quadratic sieve', () => {
  it('GF(2) dependencies sum to zero', () => {
    const rows = [[1, 0, 1], [0, 1, 1], [1, 1, 0], [1, 0, 0]];
    for (const d of dependencies(rows)) expect(rows[0].map((_, j) => d.reduce((s, i) => s + rows[i][j], 0) % 2)).toEqual([0, 0, 0]);
  });
  it('factors toy semiprimes with X² ≡ Y² (mod N)', () => {
    for (const n of [87463n, 1000003n * 1000033n, 65537n * 4294967291n]) {
      const r = quadraticSieve(n, qsBound(n));
      expect(n % r.factor, String(n)).toBe(0n);
      expect(r.factor > 1n && r.factor < n).toBe(true);
      if (r.used.length) expect((r.X * r.X - r.Y * r.Y) % n).toBe(0n);
    }
    expect(factorBase(87463n, 30)).toEqual([2, 3, 13, 17, 19, 29]);
  });
});

describe('B5 curves', () => {
  it('Hasse bound holds for a small curve', () => {
    const pts = curvePoints(97, 2, 3).length + 1;
    expect(Math.abs(pts - 98)).toBeLessThanOrEqual(2 * Math.sqrt(97));
  });
});

describe('C1 batch GCD', () => {
  it('finds exactly the keys that share a prime', () => {
    const keys = weakKeys(200, 120, 20, rng(5), eng.isPrime);
    const { gcds } = batchGcd(keys.map((k) => k.n));
    keys.forEach((k, i) => {
      const shares = keys.some((o, j) => j !== i && (o.p === k.p || o.q === k.p || o.p === k.q || o.q === k.q));
      expect(gcds[i] !== 1n, String(k.n)).toBe(shares);
      if (shares && gcds[i] !== k.n) expect(k.n % gcds[i]).toBe(0n);
    });
  });
});

describe('C3 smooth and safe primes', () => {
  it('p − 1 breaks smooth-p − 1 keys and not safe-prime keys', () => {
    const r = rng(9);
    const p = smoothPrime(28, 200, r, eng.isPrime), s = safePrime(28, r, eng.isPrime), q = safePrime(30, r, eng.isPrime);
    expect(eng.pm1(p * q, 200).factor).toBe(p);
    expect(eng.pm1(s * q, 200).factor).toBe(0n);
  });
});

describe('B3 Dickman', () => {
  it('matches known values', () => {
    const rho = dickman();
    expect(rho(2)).toBeCloseTo(1 - Math.log(2), 4);
    expect(rho(3)).toBeCloseTo(0.0486083882, 4);
    expect(rho(5)).toBeCloseTo(0.000354724700, 6);
  });
});

describe('toy-size cap', () => {
  it('the pure-JS sieve and batch GCD refuse numbers of 2^64 and above', () => {
    expect(() => qsFactor(1n << 64n)).toThrow(RangeError);
    expect(() => quadraticSieve((1n << 64n) + 1n, 100)).toThrow(RangeError);
    expect(() => batchGcd([15n, 1n << 70n])).toThrow(RangeError);
    expect(batchGcd([15n, 21n]).gcds).toEqual([3n, 3n]);
  });
});
