import { describe, expect, it } from 'vitest';
import { primeWindow } from '../app/src/math/sieve';
import { factorize, isPrimeBig, nextPrime, prevPrime } from '../app/src/math/factor';
import { parseBigIntExpr } from '../app/src/math/ntheory';

describe('prime windows', () => {
  it('pi(10^6) = 78498 (exact sieve)', () => {
    const w = primeWindow(1n, 1_000_000);
    expect(w.isPrime.reduce((a, b) => a + b, 0)).toBe(78498);
    expect(w.method).toBe('exact');
  });
  it('window at 10^12 agrees with Miller–Rabin', () => {
    const N = 10n ** 12n, L = 20000;
    const w = primeWindow(N, L);
    for (let i = 0; i < L; i++) expect(w.isPrime[i] === 1).toBe(isPrimeBig(N + BigInt(i)).prime);
  });
  it('window at 10^18 uses presieve + Miller–Rabin and matches known count', () => {
    // primes in [10^18, 10^18 + 1000): 10^18+3, +9, ... computed independently by isPrimeBig
    const N = 10n ** 18n, L = 1000;
    const w = primeWindow(N, L);
    expect(w.method).toBe('presieve+miller-rabin');
    let c = 0; for (let i = 0; i < L; i++) if (isPrimeBig(N + BigInt(i)).prime) c++;
    expect(w.isPrime.reduce((a, b) => a + b, 0)).toBe(c);
    expect(w.isPrime[3]).toBe(1); // 10^18 + 3 is prime
  });
  it('records smallest prime factors', () => {
    const w = primeWindow(1n, 100, { spf: true });
    expect(w.spf[90]).toBe(7);   // 91 = 7 * 13
    expect(w.spf[96]).toBe(0);   // 97 is prime
  });
});

describe('factorisation', () => {
  it('proves Mersenne primes', () => {
    expect(isPrimeBig(2n ** 61n - 1n)).toEqual({ prime: true, certain: true });
    expect(isPrimeBig(2n ** 67n - 1n).prime).toBe(false);
  });
  it('factors classic composites', () => {
    expect(factorize(600851475143n).factors).toEqual([[71n, 1], [839n, 1], [1471n, 1], [6857n, 1]]);
    expect(factorize(2n ** 64n + 1n).factors).toEqual([[274177n, 1], [67280421310721n, 1]]);
    expect(factorize(2n ** 67n - 1n).factors).toEqual([[193707721n, 1], [761838257287n, 1]]);
    expect(factorize(360n).factors).toEqual([[2n, 3], [3n, 2], [5n, 1]]);
  });
  it('finds neighbouring primes', () => {
    expect(nextPrime(10n ** 12n)).toBe(10n ** 12n + 39n);
    expect(prevPrime(100n)).toBe(97n);
    expect(prevPrime(2n)).toBeNull();
  });
});

describe('number input', () => {
  it('parses expressions', () => {
    expect(parseBigIntExpr('1e12')).toBe(10n ** 12n);
    expect(parseBigIntExpr('2^61-1')).toBe(2n ** 61n - 1n);
    expect(parseBigIntExpr('10**3+7')).toBe(1007n);
    expect(parseBigIntExpr('1_000_000')).toBe(1000000n);
    expect(() => parseBigIntExpr('abc')).toThrow();
  });
});
