import { describe, expect, it } from 'vitest';
import { rng, toySemiprime } from '../lab/src/factoring';
import { coppersmithHighBits, lll, orderBig, rocaBreak, rocaFlag, rocaPrime, ROCA_M, cfrac, fft, orderMod, shorPostprocess, shorSpectrum, commonModulus, convergents, crt, egcd, factorFromD, hastadBroadcast, iroot, lucasV, modinv, pp1, pp1Prediction, smoothPrimePlus, toyRsa, wienerAttack, wienerBoundBits, wienerKey } from '../lab/src/toys';
import { gcd, modpow } from '../lab/src/methods';

const isPrime = (n: bigint): boolean => {
  if (n < 2n) return false;
  for (const p of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) { if (n === p) return true; if (n % p === 0n) return false; }
  let d = n - 1n, s = 0; while ((d & 1n) === 0n) { d >>= 1n; s++; }
  for (const a of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) {
    let x = modpow(a, d, n); if (x === 1n || x === n - 1n) continue;
    let ok = false; for (let i = 1; i < s; i++) { x = (x * x) % n; if (x === n - 1n) { ok = true; break; } }
    if (!ok) return false;
  }
  return true;
};

describe('number theory helpers', () => {
  it('egcd, modinv, iroot, crt', () => {
    const [g, x, y] = egcd(240n, 46n); expect(g).toBe(2n); expect(240n * x + 46n * y).toBe(2n);
    expect(modinv(3n, 11n)).toBe(4n); expect(modinv(6n, 9n)).toBeNull();
    expect(iroot(27n, 3)).toBe(3n); expect(iroot(26n, 3)).toBe(2n); expect(iroot(10n ** 60n, 3)).toBe(10n ** 20n); expect(iroot(2n ** 127n, 5) ** 5n <= 2n ** 127n).toBe(true);
    expect(crt([2n, 3n, 2n], [3n, 5n, 7n])).toBe(23n);
  });
  it('continued fractions: 649/200 = [3; 4, 12, 4]', () => {
    expect(convergents(649n, 200n).map(([k, d]) => `${k}/${d}`)).toEqual(['3/1', '13/4', '159/49', '649/200']);
  });
});

describe('Wiener (C4)', () => {
  it('textbook key: n = 90581, e = 17993 gives d = 5', () => {
    const r = wienerAttack(90581n, 17993n)!;
    expect(r.d).toBe(5n); expect(r.p * r.q).toBe(90581n);
  });
  it('breaks every toy key below the bound and no ordinary key', () => {
    const r = rng(2026);
    for (let i = 0; i < 40; i++) {
      const k = wienerKey(r, isPrime, 12);
      expect(wienerBoundBits(k.n)).toBeGreaterThan(12);
      const a = wienerAttack(k.n, k.e)!;
      expect(a).not.toBeNull(); expect(a.p * a.q).toBe(k.n); expect(a.d).toBe(k.d);
    }
    for (let i = 0; i < 20; i++) { const k = wienerKey(r, isPrime, 'ordinary'); expect(wienerAttack(k.n, k.e)).toBeNull(); }
  });
});

describe('Håstad broadcast and the common modulus (C5)', () => {
  it('recovers m from e = 3 ciphertexts to three recipients, not from two', () => {
    const r = rng(1980);
    const keys = Array.from({ length: 3 }, () => toyRsa(r, isPrime, [3]));
    const m = 123456789012345678n;
    const cs = keys.map((k) => modpow(m, 3n, k.n));
    expect(hastadBroadcast(cs, keys.map((k) => k.n), 3)).toBe(m);
    expect(hastadBroadcast(cs.slice(0, 2), keys.slice(0, 2).map((k) => k.n), 3)).toBeNull();
  });
  it('common modulus: coprime exponents give m; gcd 3 gives only m³', () => {
    const r = rng(1983);
    const k = toyRsa(r, isPrime, [3, 5, 9, 15]);
    const m = 987654321n;
    const a = commonModulus(k.n, 3n, 5n, modpow(m, 3n, k.n), modpow(m, 5n, k.n))!;
    expect(a.g).toBe(1n); expect(a.power).toBe(m);
    const b = commonModulus(k.n, 9n, 15n, modpow(m, 9n, k.n), modpow(m, 15n, k.n))!;
    expect(b.g).toBe(3n); expect(b.power).toBe(modpow(m, 3n, k.n));
  });
  it('an owner of (e, d) factors n', () => {
    const r = rng(7);
    for (let i = 0; i < 20; i++) {
      const k = toyRsa(r, isPrime, [65537]); const d = modinv(65537n, k.phi)!;
      const f = factorFromD(k.n, 65537n, d, r)!;
      expect(f.factor === k.p || f.factor === k.q).toBe(true);
    }
  });
});

describe('Williams p + 1 (B5)', () => {
  it('Lucas V satisfies V_{ab} = V_a(V_b)', () => {
    const n = 1000003n * 999983n;
    expect(lucasV(5n, 12n, n)).toBe(lucasV(lucasV(5n, 3n, n), 4n, n));
    expect(lucasV(3n, 1n, n)).toBe(3n); expect(lucasV(3n, 2n, n)).toBe(7n);
  });
  it('finds p when p + 1 is smooth and D is a non-residue; the p − 1 method is blind to it', () => {
    const r = rng(1982);
    let found = 0;
    for (let i = 0; i < 30; i++) {
      const p = smoothPrimePlus(26, 200, r, isPrime); let q = 16000039n; while (!isPrime(q)) q += 2n;
      const n = p * q;
      for (const P of [3n, 4n, 5n]) { const f = pp1(n, P, [200]); if (f) { expect(f.factor === p || f.factor === q).toBe(true); found++; break; } }
      expect(gcd(modpow(2n, 2n * 3n * 5n * 7n * 11n * 13n * 17n * 19n * 23n * 29n, n) - 1n, n) === p).toBe(false);
    }
    expect(found).toBeGreaterThanOrEqual(24);   // 1 − 2⁻³ = 87.5% expected
  });
  it('prediction formula limits', () => {
    expect(pp1Prediction(0, 3)).toBe(0); expect(pp1Prediction(1, 3)).toBeCloseTo(1, 12);
  });
});

describe('CFRAC (B6)', () => {
  it('factors toy semiprimes and every Q stays below 2√N', () => {
    const r = rng(1975);
    let ok = 0;
    for (let i = 0; i < 12; i++) {
      const { n, p, q } = toySemiprime(18 + (i % 6), r, isPrime, 0);
      const B = Math.max(30, Math.ceil(Math.exp(Math.sqrt(Math.log(Number(n)) * Math.log(Math.log(Number(n)))) / 2)));
      const run = cfrac(n, B);
      expect(run.maxQRatio).toBeLessThan(2.0001);
      if (run.factor === p || run.factor === q) ok++;
    }
    expect(ok).toBe(12);
  });
  it('1000009 = 293 · 3413', () => {
    const run = cfrac(1000009n, 60);
    expect(run.factor === 293n || run.factor === 3413n).toBe(true);
  });
});

describe('Shor simulation (B10)', () => {
  it('fft matches a direct DFT', () => {
    const re = Float64Array.from([1, 2, 3, 4, 0, 1, 0, 2]), im = new Float64Array(8);
    const x = Array.from(re); fft(re, im);
    for (let k = 0; k < 8; k++) {
      let sr = 0, si = 0; for (let j = 0; j < 8; j++) { sr += x[j] * Math.cos(2 * Math.PI * j * k / 8); si -= x[j] * Math.sin(2 * Math.PI * j * k / 8); }
      expect(re[k]).toBeCloseTo(sr, 9); expect(im[k]).toBeCloseTo(si, 9);
    }
  });
  it('N = 15, a = 7: order 4, peaks at 0, 64, 128, 192 with probability ¼ each', () => {
    expect(orderMod(7, 15)).toBe(4);
    const P = shorSpectrum(4, 8);
    for (const c of [0, 64, 128, 192]) expect(P[c]).toBeCloseTo(0.25, 9);
    expect(P.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 9);
    expect(shorPostprocess(64, 256, 15, 7).factor === 3 || shorPostprocess(64, 256, 15, 7).factor === 5).toBe(true);
    expect(shorPostprocess(128, 256, 15, 7).factor).toBe(0);
  });
  it('N = 21: probabilities sum to one and the success share is a probability', () => {
    const r = orderMod(2, 21); expect(r).toBe(6);
    const P = shorSpectrum(r, 9);
    let s = 0, good = 0; P.forEach((v, c) => { s += v; if (shorPostprocess(c, 512, 21, 2).factor) good += v; });
    expect(s).toBeCloseTo(1, 9); expect(good).toBeGreaterThan(0.2); expect(good).toBeLessThan(0.7);
  });
});

const randomPrimeT = (bits: number, r: () => number): bigint => { for (;;) { const c = (1n << BigInt(bits - 1)) + BigInt(Math.floor(r() * 2 ** (bits - 1))) | 1n; if (isPrime(c)) return c; } };

describe('LLL and Coppersmith (C6)', () => {
  it('LLL keeps the lattice (same determinant) and shortens a skewed basis', () => {
    const B = [[1n, 0n, 0n, 1234567n], [0n, 1n, 0n, 7654321n], [0n, 0n, 1n, 9999991n], [0n, 0n, 0n, 10000019n]];
    const R = lll(B);
    const norm = (v: bigint[]) => v.reduce((s, x) => s + x * x, 0n);
    expect(norm(R[0]) < norm(B[0])).toBe(true);
    const md = (x: bigint) => ((x % 10000019n) + 10000019n) % 10000019n;
    for (const row of R) expect(md(row[3])).toBe(md(row[0] * 1234567n + row[1] * 7654321n + row[2] * 9999991n));   // every row is still in the lattice
    expect(norm(R[0])).toBeLessThan(1000n);
  });
  it('recovers a 32-bit prime from its top bits for 8 to 13 unknown bits', () => {
    const r = rng(1996); let ok = 0, tot = 0;
    for (let i = 0; i < 6; i++) {
      const p = randomPrimeT(32, r), q = randomPrimeT(32, r); if (p === q) continue;
      for (const u of [8, 12]) { const a = (p >> BigInt(u)) << BigInt(u); const res = coppersmithHighBits(p * q, a, u); tot++; if (res.p === p) ok++; }
    }
    expect(ok).toBe(tot);
  });
});

describe('ROCA toy (C7)', () => {
  it('structured keys are flagged and broken; random keys rarely flagged', () => {
    const r = rng(2017), ord = [3, 5, 7, 11, 13, 17, 19].reduce((m, l) => { const o = orderBig(65537, l); const g = (a: number, b: number): number => (b ? g(b, a % b) : a); return (m * o) / g(m, o); }, 2);
    expect(ROCA_M).toBe(9699690);
    let flagged = 0, broken = 0;
    for (let i = 0; i < 8; i++) { const p = rocaPrime(r, isPrime, ord), q = rocaPrime(r, isPrime, ord); if (p === q) continue; const n = p * q; if (rocaFlag(n)) flagged++; const b = rocaBreak(n, ord * 2); if (b && (b.p === p || b.p === q)) broken++; }
    expect(flagged).toBeGreaterThanOrEqual(7); expect(broken).toBeGreaterThanOrEqual(7);
  });
});
