import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadFactorEngine, logSlope, median, randomPrime, rhoShape, rng, toySemiprime, type FactorEngine } from '../lab/src/factoring';
import { floydMeet, nodeOf, rhoLayout } from '../lab/src/rho-geom';
import { runRace, medians } from '../lab/src/race';
import { CHAPTERS, VERDICTS, chapter } from '../lab/src/chapters';
import { STORY } from '../app/src/edu/story';
import { SITE, FACTORING_LAB_URL, LAB_HOME } from '../app/src/site';

let eng: FactorEngine;
beforeAll(async () => { eng = await loadFactorEngine(readFileSync('app/src/wasm/primes_engine.wasm')); });

describe('Rust/WASM factoring', () => {
  it('trial division finds the smallest prime factor and counts divisions', () => {
    expect(eng.trial(8051n).factor).toBe(83n);
    expect(eng.trial(600851475143n).factor).toBe(71n);
    expect(eng.trial(97n).factor).toBe(0n);
    expect(eng.trial(8051n).steps).toBeGreaterThan(10);
  });
  it('rho on 8051 (c=1, x0=2) finds 97 in 3 steps', () => {
    const r = eng.rho(8051n, 1n, 2n, 1000);
    expect(r.factor).toBe(97n);
    expect(r.steps).toBe(3);
  });
  it('rho trace matches the hand-computed sequence', () => {
    expect(eng.rhoTrace(8051n, 1n, 2n, 5)).toEqual([2n, 5n, 26n, 677n, 7474n]);
  });
  it('factorize returns ascending prime factors with product n', () => {
    for (const n of [2n, 360n, 600851475143n, 1000036000099n, 4294967291n * 4294967279n]) {
      const { factors } = eng.factorize(n);
      expect(factors.reduce((a, b) => a * b, 1n)).toBe(n);
      expect([...factors].sort((a, b) => (a < b ? -1 : 1))).toEqual(factors);
      expect(factors.every((f) => eng.isPrime(f))).toBe(true);
    }
  });
  it('refuses numbers of 2^64 or more', () => {
    expect(() => eng.trial(1n << 64n)).toThrow(RangeError);
  });
});

describe('toy number helpers', () => {
  it('randomPrime has the requested bit length, even near 32 bits', () => {
    const r = rng(1);
    for (const bits of [2, 8, 17, 31, 32]) {
      const p = randomPrime(bits, r, eng.isPrime);
      expect(p.toString(2).length).toBe(bits);
      expect(eng.isPrime(p)).toBe(true);
    }
  });
  it('toySemiprime is p·q with p < q, both prime, and is reproducible by seed', () => {
    const a = toySemiprime(12, rng(7), eng.isPrime, 3), b = toySemiprime(12, rng(7), eng.isPrime, 3);
    expect(a).toEqual(b);
    expect(a.p < a.q && a.n === a.p * a.q && eng.isPrime(a.p) && eng.isPrime(a.q)).toBe(true);
  });
  it('rhoShape finds the tail and the cycle', () => {
    expect(rhoShape([1, 2, 3, 4, 5, 3])).toEqual({ mu: 2, lambda: 3 });
    expect(rhoShape([1, 2, 3])).toBeNull();
  });
  it('logSlope recovers exponents and ignores non-positive points', () => {
    const pts = [1, 10, 100, 1000].map((x) => ({ x, y: 3 * x ** 0.5 }));
    expect(logSlope(pts).slope).toBeCloseTo(0.5, 9);
    expect(logSlope([{ x: 1, y: 1 }]).slope).toBeNaN();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });
});

describe('ρ geometry', () => {
  it('nodeOf walks the tail then loops the cycle', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((i) => nodeOf(i, 2, 3))).toEqual([0, 1, 2, 3, 4, 2, 3]);
  });
  it('the Floyd meeting point equals the engine step count when it finds p', () => {
    let checked = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { n, p } = toySemiprime(10, rng(seed * 31), eng.isPrime, 3);
      const xs = eng.rhoTrace(n, 1n, 2n, 4 * 32 + 64);
      const meet = floydMeet(xs.map((x) => x % p));
      const r = eng.rho(n, 1n, 2n, 1 << 20);
      if (r.factor === p) { expect(meet).toBe(r.steps); checked++; }
    }
    expect(checked).toBeGreaterThanOrEqual(6);
  });
  it('layout gives every node a finite position', () => {
    const L = rhoLayout(16, 35);
    expect(L.x.length).toBe(51);
    expect([...L.x, ...L.y].every(Number.isFinite)).toBe(true);
  });
});

describe('scaling race', () => {
  it('trial division scales like p and rho like √p', async () => {
    const race = await runRace(eng, () => {}, { seed: 5, samples: 6, trialBits: [8, 12, 16, 20], rhoBits: [8, 12, 16, 20, 24] });
    const t = logSlope(race.trial.map((r) => ({ x: r.p, y: r.steps }))).slope;
    const r = logSlope(race.rho.map((q) => ({ x: q.p, y: q.steps }))).slope;
    expect(t).toBeGreaterThan(0.9); expect(t).toBeLessThan(1.1);
    expect(r).toBeGreaterThan(0.3); expect(r).toBeLessThan(0.7);
    expect(medians(race.trial).length).toBe(4);
  });
});

describe('chapters and site wiring', () => {
  it('chapter ids and routes are unique, and every verdict is defined', () => {
    expect(new Set(CHAPTERS.map((c) => c.id)).size).toBe(CHAPTERS.length);
    expect(new Set(CHAPTERS.map((c) => c.href)).size).toBe(CHAPTERS.length);
    for (const c of CHAPTERS) expect(VERDICTS[c.verdict]).toBeDefined();
    expect(CHAPTERS.length).toBe(28);
  });
  it('trial division and rho are live; the primes chapter lives at /graveyard/primes/', () => {
    expect(chapter('trial')!.status).toBe('live');
    expect(chapter('rho')!.status).toBe('live');
    expect(chapter('patterns')!.href).toBe('/graveyard/primes/');
  });
  it('the primes app defaults to the Pages site and links out to factoringlab.dev', () => {
    expect(SITE).toBe('pages');
    expect(FACTORING_LAB_URL).toBe('https://factoringlab.dev/');
    expect(LAB_HOME).toBe(FACTORING_LAB_URL);
  });
  it('the RSA and final Story chapters point to Factoring Lab at every level', () => {
    for (const id of ['rsa', 'what-it-is']) {
      const c = STORY.find((s) => s.id === id)!;
      expect(c.more).toBeDefined();
      for (const lvl of ['kid', 'teen', 'uni', 'pro'] as const) expect(c.more![lvl]).toMatch(/Factoring Lab/);
    }
  });
});
