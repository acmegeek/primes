/** Pure algorithms behind the FL-6 chapters (docs/11): Wiener, Håstad, the common modulus, Williams' p + 1 and, in
 *  later batches, CFRAC, Shor's simulation, LLL/Coppersmith, ROCA and the small statistics of the graveyard pages.
 *  Everything is toy-sized (moduli of at most 64 bits unless a function says otherwise) and runs in the browser on
 *  BigInt. Unit-tested in tests/toys.test.ts. */
import { dependencies, factorBase, gcd, isqrt, modpow } from './methods';

// ------------------------------------------------------------------ number theory helpers
/** [g, x, y] with a·x + b·y = g = gcd(a, b). */
export function egcd(a: bigint, b: bigint): [bigint, bigint, bigint] {
  let [r0, r1, x0, x1, y0, y1] = [a, b, 1n, 0n, 0n, 1n];
  while (r1 !== 0n) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [x0, x1] = [x1, x0 - q * x1]; [y0, y1] = [y1, y0 - q * y1]; }
  return [r0, x0, y0];
}
/** a⁻¹ mod n, or null when gcd(a, n) ≠ 1. */
export function modinv(a: bigint, n: bigint): bigint | null {
  const [g, x] = egcd(((a % n) + n) % n, n);
  return g === 1n ? ((x % n) + n) % n : null;
}
/** ⌊n^{1/k}⌋ by Newton's method (n ≥ 0). */
export function iroot(n: bigint, k: number): bigint {
  if (n < 2n) return n;
  const K = BigInt(k);
  let x = 1n << BigInt(Math.ceil(n.toString(2).length / k));
  for (;;) {
    const y = ((K - 1n) * x + n / x ** (K - 1n)) / K;
    if (y >= x) return x;
    x = y;
  }
}
export const isSquare = (n: bigint): bigint | null => { if (n < 0n) return null; const r = isqrt(n); return r * r === n ? r : null; };
/** The Chinese remainder theorem for pairwise coprime moduli: x mod ∏ms with x ≡ rs[i] (mod ms[i]). */
export function crt(rs: bigint[], ms: bigint[]): bigint {
  const M = ms.reduce((a, b) => a * b, 1n);
  let x = 0n;
  for (let i = 0; i < rs.length; i++) { const Mi = M / ms[i]; x += rs[i] * Mi * modinv(Mi, ms[i])!; }
  return ((x % M) + M) % M;
}
const bitLen = (n: bigint) => n.toString(2).length;
export { bitLen };

// ------------------------------------------------------------------ toy RSA keys
export interface ToyKey { n: bigint; p: bigint; q: bigint; phi: bigint }
/** Two distinct 32-bit primes with gcd(p − 1, e) = 1 for every e in `coprimeTo` (so those exponents are valid). */
export function toyRsa(rand: () => number, isPrime: (n: bigint) => boolean, coprimeTo: number[] = [], bits = 32): ToyKey {
  const prime = () => {
    for (;;) {
      const lo = 2 ** (bits - 1);
      let k = Math.floor(lo + rand() * lo); if (k % 2 === 0) k += 1;
      if (k >= lo * 2) continue;
      const p = BigInt(k);
      if (isPrime(p) && coprimeTo.every((e) => gcd(p - 1n, BigInt(e)) === 1n)) return p;
    }
  };
  const p = prime(); let q = prime(); while (q === p) q = prime();
  return { n: p * q, p, q, phi: (p - 1n) * (q - 1n) };
}
/** A random integer with exactly `bits` bits that is coprime to phi. */
export function randomUnit(bits: number, phi: bigint, rand: () => number): bigint {
  for (;;) {
    let d = 1n << BigInt(bits - 1);
    for (let i = 0; i < bits - 1; i++) if (rand() < 0.5) d |= 1n << BigInt(i);
    if (bits > 1 && (d & 1n) === 0n) d |= 1n;
    if (gcd(d, phi) === 1n) return d;
  }
}

// ------------------------------------------------------------------ C4 · Wiener
/** The convergents k/d of the continued fraction of num/den, as [k, d] pairs. */
export function convergents(num: bigint, den: bigint): Array<[bigint, bigint]> {
  const out: Array<[bigint, bigint]> = [];
  let [k0, k1, d0, d1] = [0n, 1n, 1n, 0n];
  let [a, b] = [num, den];
  while (b !== 0n) {
    const q = a / b; [a, b] = [b, a % b];
    [k0, k1] = [k1, q * k1 + k0]; [d0, d1] = [d1, q * d1 + d0];
    out.push([k1, d1]);
  }
  return out;
}
export interface WienerStep { k: bigint; d: bigint; phi: bigint | null; disc: bigint | null; hit: boolean }
/** Wiener's attack on (n, e): try every convergent k/d of e/n as (k, d) in e·d − 1 = k·φ. */
export function wienerAttack(n: bigint, e: bigint): { p: bigint; q: bigint; d: bigint; k: bigint; steps: WienerStep[] } | null {
  const steps: WienerStep[] = [];
  for (const [k, d] of convergents(e, n)) {
    if (k === 0n) { steps.push({ k, d, phi: null, disc: null, hit: false }); continue; }
    const ed1 = e * d - 1n;
    if (ed1 % k !== 0n) { steps.push({ k, d, phi: null, disc: null, hit: false }); continue; }
    const phi = ed1 / k, s = n - phi + 1n, disc = s * s - 4n * n;
    const t = isSquare(disc);
    const ok = t !== null && (s + t) % 2n === 0n && ((s + t) / 2n) * ((s - t) / 2n) === n;
    steps.push({ k, d, phi, disc, hit: ok });
    if (ok) return { p: (s + t!) / 2n, q: (s - t!) / 2n, d, k, steps };
  }
  return null;
}
/** A toy key with a private exponent of exactly dBits bits (e = d⁻¹ mod φ), or an ordinary key with e = 65537. */
export function wienerKey(rand: () => number, isPrime: (n: bigint) => boolean, dBits: number | 'ordinary'): ToyKey & { e: bigint; d: bigint } {
  for (;;) {
    const key = toyRsa(rand, isPrime, dBits === 'ordinary' ? [65537] : []);
    if (dBits === 'ordinary') { const e = 65537n; return { ...key, e, d: modinv(e, key.phi)! }; }
    const d = randomUnit(dBits, key.phi, rand);
    const e = modinv(d, key.phi);
    if (e !== null && e > 1n) return { ...key, e, d };
  }
}
/** Wiener's bound d < n^{1/4} / 3, as bits (log₂). */
export const wienerBoundBits = (n: bigint) => bitLen(n) / 4 - Math.log2(3);

// ------------------------------------------------------------------ C5 · Håstad broadcast and the common modulus
/** Håstad's broadcast attack: the same message under exponent e to k ≥ e recipients. null when it fails. */
export function hastadBroadcast(cs: bigint[], ns: bigint[], e: number): bigint | null {
  const x = crt(cs, ns);
  const m = iroot(x, e);
  return m ** BigInt(e) === x ? m : null;
}
/** Two encryptions of one message under one modulus. Returns m^g mod n where g = gcd(e1, e2) (m itself when g = 1). */
export function commonModulus(n: bigint, e1: bigint, e2: bigint, c1: bigint, c2: bigint): { power: bigint; g: bigint } | null {
  const [g, a, b] = egcd(e1, e2);
  const part = (c: bigint, x: bigint) => { if (x >= 0n) return modpow(c, x, n); const inv = modinv(c, n); return inv === null ? null : modpow(inv, -x, n); };
  const u = part(c1, a), v = part(c2, b);
  return u === null || v === null ? null : { power: (u * v) % n, g };
}
/** Someone who owns (e, d) for n can factor n: random bases, square roots of 1. Returns a factor and the bases tried. */
export function factorFromD(n: bigint, e: bigint, d: bigint, rand: () => number): { factor: bigint; tries: number } | null {
  const k = e * d - 1n;
  let t = 0, r = k;
  while ((r & 1n) === 0n) { r >>= 1n; t++; }
  for (let tries = 1; tries <= 200; tries++) {
    const g = 2n + BigInt(Math.floor(rand() * Number(n > 1n << 52n ? 1n << 52n : n - 4n)));
    const c = gcd(g, n); if (c > 1n && c < n) return { factor: c, tries };
    let x = modpow(g, r, n);
    if (x === 1n || x === n - 1n) continue;
    for (let i = 0; i < t; i++) {
      const y = (x * x) % n;
      if (y === 1n) { const f = gcd(x - 1n, n); if (f > 1n && f < n) return { factor: f, tries }; break; }
      if (y === n - 1n) break;
      x = y;
    }
  }
  return null;
}

// ------------------------------------------------------------------ B5 · Williams' p + 1
/** Lucas V_k(P) mod n by the ladder on (V_j, V_{j+1}). V_0 = 2, V_1 = P, V_{2j} = V_j² − 2, V_{j+k} = V_j V_k − V_{j−k}. */
export function lucasV(P: bigint, k: bigint, n: bigint): bigint {
  let a = 2n, b = ((P % n) + n) % n;
  for (let i = bitLen(k) - 1; i >= 0; i--) {
    if ((k >> BigInt(i)) & 1n) { a = (((a * b - P) % n) + n) % n; b = (((b * b - 2n) % n) + n) % n; }
    else { b = (((a * b - P) % n) + n) % n; a = (((a * a - 2n) % n) + n) % n; }
  }
  return a;
}
const primesUpTo = (B: number) => { const c = new Uint8Array(B + 1), o: number[] = []; for (let i = 2; i <= B; i++) if (!c[i]) { o.push(i); for (let j = i * i; j <= B; j += i) c[j] = 1; } return o; };
/** Williams' p + 1, stage 1, with the seed P, checked at each bound in `checkpoints` (ascending). Returns the first
 *  checkpoint at which gcd(V − 2, n) is a proper factor, and the modular multiplications used up to then. */
export function pp1(n: bigint, P: bigint, checkpoints: number[]): { factor: bigint; at: number; mults: number } | null {
  const Bmax = checkpoints[checkpoints.length - 1];
  let V = P % n, mults = 0, ci = 0;
  for (const q of primesUpTo(Bmax)) {
    while (ci < checkpoints.length && q > checkpoints[ci]) {
      const g = gcd(V - 2n + n, n);
      if (g > 1n && g < n) return { factor: g, at: checkpoints[ci], mults };
      ci++;
    }
    let pw = q; while (pw * q <= Bmax) pw *= q;       // the largest power of q not above B
    let e = 1; for (let t = q; t * q <= Bmax; t *= q) e++;
    for (let i = 0; i < e; i++) { V = lucasV(V, BigInt(q), n); mults += 2 * bitLen(BigInt(q)); }
    void pw;
  }
  for (; ci < checkpoints.length; ci++) {
    const g = gcd(V - 2n + n, n);
    if (g > 1n && g < n) return { factor: g, at: checkpoints[ci], mults };
  }
  return null;
}
/** A prime p = M + delta (delta = ±1) where M is a product of prime powers q^a ≤ B, p of about `bits` bits. With
 *  delta = −1 the prime has a smooth p + 1; with +1 a smooth p − 1; stage 1 with bound B covers it exactly. */
function smoothPrimeNear(bits: number, B: number, delta: 1n | -1n, rand: () => number, isPrime: (n: bigint) => boolean): bigint {
  const ps = primesUpTo(B);
  for (;;) {
    let m = 2n; const used = new Map<number, number>([[2, 1]]);
    for (let guard = 0; m < 1n << BigInt(bits - 2) && guard < 400; guard++) {
      const q = ps[Math.floor(rand() * ps.length)], e = (used.get(q) ?? 0) + 1;
      if (q ** e > B) continue;
      used.set(q, e); m *= BigInt(q);
    }
    if (m >= 1n << BigInt(bits - 1) || m < 1n << BigInt(bits - 2)) continue;
    if (isPrime(m + delta)) return m + delta;
  }
}
export const smoothPrimePlus = (bits: number, B: number, rand: () => number, isPrime: (n: bigint) => boolean) => smoothPrimeNear(bits, B, -1n, rand, isPrime);
export const smoothPrimeMinus = (bits: number, B: number, rand: () => number, isPrime: (n: bigint) => boolean) => smoothPrimeNear(bits, B, 1n, rand, isPrime);
/** The predicted share of primes p with at least one of t seeds P succeeding (stage 1), given ρ = P(p ± 1 smooth). */
export const pp1Prediction = (rho: number, t: number) => (1 - 2 ** (1 - t)) * (1 - (1 - rho) ** 2) + 2 ** (1 - t) * rho;

// ------------------------------------------------------------------ B6 · CFRAC (Morrison–Brillhart)
export interface CfracRun {
  n: bigint; base: number[]; terms: number; smooth: number; relations: number; factor: bigint;
  /** the share of the first `terms` values Q_k that were B-smooth, and the mean of ln Q_k over those terms */
  meanLnQ: number; maxQRatio: number;
}
/** CFRAC on n: expand √n as a continued fraction; each step gives A² ≡ (−1)^{k+1} Q (mod n) with Q < 2√n. Keep the
 *  B-smooth Q, find a GF(2) dependency among their exponent vectors (with −1 as a column), take gcd(X − Y, n). */
export function cfrac(n: bigint, B: number, maxTerms = 400_000): CfracRun {
  const base = factorBase(n, B);
  const a0 = isqrt(n);
  const run: CfracRun = { n, base, terms: 0, smooth: 0, relations: 0, factor: 0n, meanLnQ: 0, maxQRatio: 0 };
  if (a0 * a0 === n) { run.factor = a0; return run; }
  const rels: Array<{ A: bigint; q: bigint; exps: number[] }> = [];
  let P = 0n, Q = 1n, a = a0, Aprev = 1n, Acur = a0 % n, sumLn = 0;
  const sq = Math.sqrt(Number(n));
  for (let k = 0; k < maxTerms; k++) {
    // advance to term k + 1:  A_k² ≡ (−1)^{k+1} Q_{k+1}
    P = a * Q - P; Q = (n - P * P) / Q; a = (a0 + P) / Q;
    const sign = (k + 1) % 2 === 1 ? -1 : 1;
    run.terms++; sumLn += Math.log(Number(Q)); run.maxQRatio = Math.max(run.maxQRatio, Number(Q) / sq);
    let r = Q; const exps = new Array<number>(base.length + 1).fill(0);
    if (sign < 0) exps[0] = 1;
    for (let j = 0; j < base.length && r > 1n; j++) { const p = BigInt(base[j]); while (r % p === 0n) { r /= p; exps[j + 1]++; } }
    if (r === 1n) {
      run.smooth++; rels.push({ A: Acur, q: Q, exps });
      if (rels.length > base.length + 1) {
        for (const dep of dependencies(rels.map((x) => x.exps))) {
          let X = 1n; const tot = new Array<number>(base.length + 1).fill(0);
          for (const i of dep) { X = (X * rels[i].A) % n; rels[i].exps.forEach((e, j) => { tot[j] += e; }); }
          let Y = 1n; for (let j = 1; j <= base.length; j++) Y = (Y * modpow(BigInt(base[j - 1]), BigInt(tot[j] / 2), n)) % n;
          const g = gcd((X - Y + n) % n, n);
          if (g > 1n && g < n) { run.factor = g; run.relations = rels.length; run.meanLnQ = sumLn / run.terms; return run; }
        }
      }
    }
    const next = (a * Acur + Aprev) % n; Aprev = Acur; Acur = next;
  }
  run.relations = rels.length; run.meanLnQ = sumLn / Math.max(1, run.terms);
  return run;
}

// ------------------------------------------------------------------ B10 · Shor's algorithm, simulated
/** In-place radix-2 FFT (forward, e^{−2πi·jk/size}); `re.length` must be a power of two. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang), half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < half; k++) {
        const a = i + k, b = a + half;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}
export const orderMod = (a: number, n: number): number => { let x = a % n, r = 1; while (x !== 1) { x = (x * a) % n; r++; if (r > n) return 0; } return r; };
const powSmall = (a: number, e: number, n: number): number => { let r = 1, b = a % n; for (; e > 0; e >>= 1) { if (e & 1) r = (r * b) % n; b = (b * b) % n; } return r; };
const gcdNum = (a: number, b: number): number => (b ? gcdNum(b, a % b) : a);
export const phiNum = (n: number): number => { let r = 0; for (let k = 1; k <= n; k++) if (gcdNum(k, n) === 1) r++; return r; };

/** The measurement distribution of the first register after the second register collapsed to a^x0 (any x0 gives the same
 *  |amplitude|, since a shift only changes phases): P(c) = |Σ_{x ≡ x0 (mod r), x < Q} e^{−2πi·xc/Q}|² / (Q·|S|). */
export function shorSpectrum(order: number, tBits: number, x0 = 0): Float64Array {
  const Q = 1 << tBits, re = new Float64Array(Q), im = new Float64Array(Q);
  let count = 0; for (let x = x0; x < Q; x += order) { re[x] = 1; count++; }
  fft(re, im);
  const P = new Float64Array(Q);
  for (let c = 0; c < Q; c++) P[c] = (re[c] * re[c] + im[c] * im[c]) / (Q * count);
  return P;
}
/** Continued-fraction convergents of c/Q with denominator below N → the first denominator d with a^d ≡ 1 (mod N), then the factor. */
export function shorPostprocess(c: number, Q: number, N: number, a: number): { d: number; convergents: Array<[number, number]>; factor: number } {
  const convergents: Array<[number, number]> = [];
  let num = c, den = Q, h1 = 1, h0 = 0, k1 = 0, k0 = 1;   // h/k convergents
  let d = 0;
  while (den !== 0) {
    const q = Math.floor(num / den); [num, den] = [den, num - q * den];
    const h = q * h1 + h0, k = q * k1 + k0; h0 = h1; h1 = h; k0 = k1; k1 = k;
    if (k >= N) break;
    convergents.push([h, k]);
    if (!d && k > 0 && powSmall(a, k, N) === 1) d = k;
  }
  let factor = 0;
  if (d && d % 2 === 0) {
    const half = powSmall(a, d / 2, N);
    if (half !== 1 && half !== N - 1) { const g = gcdNum(half - 1, N); factor = g > 1 && g < N ? g : 0; }
  }
  return { d, convergents, factor };
}
