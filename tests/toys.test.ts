import { describe, expect, it } from 'vitest';
import { rng } from '../lab/src/factoring';
import { commonModulus, convergents, crt, egcd, factorFromD, hastadBroadcast, iroot, lucasV, modinv, pp1, pp1Prediction, smoothPrimePlus, toyRsa, wienerAttack, wienerBoundBits, wienerKey } from '../lab/src/toys';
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
