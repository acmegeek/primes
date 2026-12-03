/** Pure algorithms behind the later Factoring Lab chapters (unit-tested in tests/methods.test.ts).
 *  The heavy loops (p − 1, Fermat, ECM, smooth counts, prime windows) run in Rust/WASM (engine/src/lab.rs);
 *  what lives here is small, exact and easy to read: statistics, the toy quadratic sieve, batch GCD,
 *  a tiny logistic model and Dickman's ρ. Toy sizes only. */
import { randomPrime } from './factoring';

export const gcd = (a: bigint, b: bigint): bigint => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
export const modpow = (b: bigint, e: bigint, m: bigint): bigint => { let r = 1n; b %= m; if (b < 0n) b += m; while (e > 0n) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; e >>= 1n; } return r; };
export function isqrt(n: bigint): bigint {
  if (n < 2n) return n;
  let x = BigInt(Math.floor(Math.sqrt(Number(n))));
  while (x * x > n) x--;
  while ((x + 1n) * (x + 1n) <= n) x++;
  return x;
}
export const smallPrimes = (b: number): number[] => {
  const comp = new Uint8Array(b + 1), out: number[] = [];
  for (let i = 2; i <= b; i++) if (!comp[i]) { out.push(i); for (let j = i * i; j <= b; j += i) comp[j] = 1; }
  return out;
};

// ------------------------------------------------------------------ A2: residues and information

/** counts[a][b] for pairs (a, b); rows and columns are 0..m−1. */
export function crossTab(pairs: Array<[number, number]>, rows: number, cols: number): number[][] {
  const t = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
  for (const [a, b] of pairs) t[a][b]++;
  return t;
}
/** Mutual information in bits of a contingency table (plug-in estimate). */
export function mutualInfo(t: number[][]): number {
  const n = t.flat().reduce((a, b) => a + b, 0);
  if (!n) return 0;
  const r = t.map((row) => row.reduce((a, b) => a + b, 0)), c = t[0].map((_, j) => t.reduce((a, row) => a + row[j], 0));
  let mi = 0;
  t.forEach((row, i) => row.forEach((v, j) => { if (v) mi += (v / n) * Math.log2((v * n) / (r[i] * c[j])); }));
  return Math.max(0, mi);
}
/** Miller–Madow bias of the plug-in MI for a table with this many non-empty cells, rows and columns. */
export function miBias(t: number[][]): number {
  const n = t.flat().reduce((a, b) => a + b, 0);
  const nz = (xs: number[]) => xs.filter((v) => v > 0).length;
  const cells = nz(t.flat()), rows = nz(t.map((r) => r.reduce((a, b) => a + b, 0))), cols = nz(t[0].map((_, j) => t.reduce((a, r) => a + r[j], 0)));
  return (cells - rows - cols + 1) / (2 * n * Math.LN2);
}
export const units = (m: number) => Array.from({ length: m }, (_, i) => i).filter((r) => gcdN(r, m) === 1);
const gcdN = (a: number, b: number): number => (b ? gcdN(b, a % b) : a);

// ------------------------------------------------------------------ A3: a tiny model that tries to learn p mod m from N

/** One key: the features of N and the class to predict (p mod m, shifted so the classes are 0 … m − 2) */
export interface Sample { x: Float64Array; y: number }
/** The moduli the model is tried on: p mod 3 (2 residues among primes: 1, 2), p mod 5 (4), p mod 7 (6). Baselines 1/2, 1/4, 1/6. */
export const ML_MODS = [3, 5, 7] as const;
export const mlClasses = (m: number) => m - 1;
/** The residues of N that the features cover (one-hot each), plus the low bits of N and a bias. */
const MODS = [3, 4, 5, 7, 8, 9, 11, 13];
const LOW_BITS = 16;
/** 3+4+5+7+8+9+11+13 = 60 one-hot residues, 16 low bits, 1 bias = 77 features in all (76 + bias) */
export const FEATURE_NAMES = [...MODS.flatMap((m) => Array.from({ length: m }, (_, r) => `N≡${r} (mod ${m})`)), ...Array.from({ length: LOW_BITS }, (_, i) => `bit ${i} of N`), 'bias'];
export const ML_FEATURES = { residues: MODS.reduce((a, b) => a + b, 0), bits: LOW_BITS, total: FEATURE_NAMES.length };
/** One-hot N mod small numbers (what “learning divisibility” needs), the low 16 bits of N, and a bias. */
export function features(n: bigint): Float64Array {
  const x = new Float64Array(FEATURE_NAMES.length);
  let k = 0;
  for (const m of MODS) { x[k + Number(n % BigInt(m))] = 1; k += m; }
  for (let i = 0; i < LOW_BITS; i++) x[k++] = Number((n >> BigInt(i)) & 1n);
  x[k] = 1;
  return x;
}
/** Toy keys: s the smaller prime, l the larger, and the features of N = s·l. Labels are made from s by `mlSamples`. */
export interface MlKey { s: bigint; l: bigint; x: Float64Array }
/** A prime of `bits` bits that is ≡ 1 (mod m), for the broken generator below. */
function primeIn1Class(bits: number, m: number, rand: () => number, isPrime: (n: bigint) => boolean): bigint {
  const lo = 2 ** (bits - 1);
  for (;;) {
    let c = Math.floor(lo + rand() * lo); c = c - (c % m) + 1;
    if (c % 2 === 0 || c >= lo * 2) continue;
    if (isPrime(BigInt(c))) return BigInt(c);
  }
}
/** Toy keys from two random `bits`-bit primes (both > 13, so every label below is a unit residue). With `leakMod` > 0 the
 *  generator is broken on purpose: the larger prime is always ≡ 1 (mod leakMod), so N ≡ s (mod leakMod) gives the smaller one away. */
export function mlPairs(count: number, bits: number, rand: () => number, isPrime: (n: bigint) => boolean, leakMod = 0): MlKey[] {
  const out: MlKey[] = [];
  while (out.length < count) {
    let s: bigint, l: bigint;
    if (leakMod) {
      s = randomPrime(bits, rand, isPrime); l = primeIn1Class(bits, leakMod, rand, isPrime);
      if (l <= s) continue;
    } else {
      const p = randomPrime(bits, rand, isPrime), q = randomPrime(bits, rand, isPrime);
      if (p === q) continue;
      [s, l] = p < q ? [p, q] : [q, p];
    }
    if (s < 14n) continue;
    out.push({ s, l, x: features(s * l) });
  }
  return out;
}
/** Label the keys with p mod m (p the smaller prime): class (p mod m) − 1, one of m − 1 unit residues for a prime m. */
export const mlSamples = (keys: MlKey[], m: number): Sample[] => keys.map((k) => ({ x: k.x, y: Number(k.s % BigInt(m)) - 1 }));
/** Toy keys labeled with p mod m (default 3). `leaky` is the broken generator (larger prime ≡ 1 mod m). */
export function mlKeys(count: number, bits: number, rand: () => number, isPrime: (n: bigint) => boolean, leaky = false, m = 3): Sample[] {
  return mlSamples(mlPairs(count, bits, rand, isPrime, leaky ? m : 0), m);
}
/** Softmax (multinomial logistic) regression by plain gradient descent with a little L2: m − 1 classes, K = 2 is ordinary
 *  logistic regression. Weights are K blocks of `features` numbers. The features are one-hot, so the sums skip zeros. */
export function trainLogistic(data: Sample[], epochs = 120, lr = 2, l2 = 1e-4, K = 2): Float64Array {
  const d = data[0].x.length, n = data.length, w = new Float64Array(K * d), z = new Float64Array(K), g = new Float64Array(K * d);
  // active (non-zero) feature indices per sample, flattened; the features are 0/1 so the value itself is not needed
  const start = new Int32Array(n + 1), idx: number[] = [];
  for (let j = 0; j < n; j++) { for (let i = 0; i < d; i++) if (data[j].x[i] !== 0) idx.push(i); start[j + 1] = idx.length; }
  const act = Int32Array.from(idx);
  for (let e = 0; e < epochs; e++) {
    g.fill(0);
    for (let j = 0; j < n; j++) {
      const a0 = start[j], a1 = start[j + 1], y = data[j].y;
      let top = -Infinity;
      for (let k = 0; k < K; k++) { let v = 0; const o = k * d; for (let a = a0; a < a1; a++) v += w[o + act[a]]; z[k] = v; if (v > top) top = v; }
      let sum = 0; for (let k = 0; k < K; k++) { z[k] = Math.exp(z[k] - top); sum += z[k]; }
      for (let k = 0; k < K; k++) { const err = z[k] / sum - (y === k ? 1 : 0), o = k * d; for (let a = a0; a < a1; a++) g[o + act[a]] += err; }
    }
    for (let i = 0; i < K * d; i++) w[i] -= lr * (g[i] / n + l2 * w[i]);
  }
  return w;
}
export function accuracy(w: Float64Array, data: Sample[]): number {
  const d = data[0].x.length, K = w.length / d;
  let ok = 0;
  for (const s of data) {
    let best = 0, top = -Infinity;
    for (let k = 0; k < K; k++) { let v = 0; for (let i = 0; i < d; i++) v += w[k * d + i] * s.x[i]; if (v > top) { top = v; best = k; } }
    if (best === s.y) ok++;
  }
  return ok / data.length;
}
/** The features the model leans on most (largest weight magnitude over the classes), strongest first. */
export function strongestFeatures(w: Float64Array, n = 3): string[] {
  const d = FEATURE_NAMES.length - 1, K = w.length / FEATURE_NAMES.length;   // the bias (last feature) is left out
  const mag = Array.from({ length: d }, (_, i) => { let m = 0; for (let k = 0; k < K; k++) m = Math.max(m, Math.abs(w[k * FEATURE_NAMES.length + i])); return [m, FEATURE_NAMES[i]] as const; });
  return mag.sort((a, b) => b[0] - a[0]).slice(0, n).map(([, f]) => f);
}
/** Two-sided 95% band for the accuracy of a coin flip on n test items. */
export const chanceBand = (n: number, p = 0.5) => 1.96 * Math.sqrt((p * (1 - p)) / n);

// ------------------------------------------------------------------ A5: prime gaps against Cramér and Hardy–Littlewood

export const TWIN = 0.6601618158468696;
/** Hardy–Littlewood singular series for an even gap g: 2·C₂·∏_{p | g, p > 2} (p − 1)/(p − 2). */
export function singular(g: number): number {
  if (g % 2) return 0;
  let s = 2 * TWIN, m = g;
  while (m % 2 === 0) m /= 2;
  for (let p = 3; p * p <= m; p += 2) if (m % p === 0) { s *= (p - 1) / (p - 2); while (m % p === 0) m /= p; }
  if (m > 1) s *= (m - 1) / (m - 2);
  return s;
}
/** Gap distributions for primes near x, over even gaps 2..maxGap: Cramér (no arithmetic) and Hardy–Littlewood. */
export function gapModels(x: number, maxGap: number): { g: number[]; cramer: number[]; hl: number[] } {
  const L = Math.log(x), g: number[] = [];
  for (let k = 2; k <= maxGap; k += 2) g.push(k);
  const norm = (v: number[]) => { const s = v.reduce((a, b) => a + b, 0); return v.map((t) => t / s); };
  return { g, cramer: norm(g.map((k) => Math.exp(-k / L))), hl: norm(g.map((k) => singular(k) * Math.exp(-k / L))) };
}
export const totalVariation = (a: number[], b: number[]) => a.reduce((s, v, i) => s + Math.abs(v - (b[i] ?? 0)), 0) / 2;
export function correlation(xs: number[], ys: number[]): number {
  const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return sxy / Math.sqrt(sxx * syy);
}

// ------------------------------------------------------------------ B4: a toy quadratic sieve

export interface Relation { x: bigint; q: bigint; exps: number[] }
export interface QSRun {
  n: bigint; base: number[]; relations: Relation[]; tried: number; used: number[]; X: bigint; Y: bigint; factor: bigint;
}
/** Legendre symbol (a/p) for an odd prime p. */
export const legendre = (a: bigint, p: number) => { const r = modpow(((a % BigInt(p)) + BigInt(p)) % BigInt(p), BigInt((p - 1) / 2), BigInt(p)); return r === 0n ? 0 : r === 1n ? 1 : -1; };

/** Factor base: 2 and the odd primes ≤ B for which N is a square mod p (only those can divide x² − N). */
export const factorBase = (n: bigint, B: number) => smallPrimes(B).filter((p) => p === 2 || legendre(n, p) === 1);

/** Gaussian elimination over GF(2). Rows are exponent-parity vectors; returns sets of row indices whose sum is 0. */
export function dependencies(rows: number[][]): number[][] {
  const m = rows.length, cols = rows[0]?.length ?? 0;
  const vec = rows.map((r) => r.reduce((v, e, j) => (e & 1 ? v | (1n << BigInt(j)) : v), 0n));
  const hist = rows.map((_, i) => 1n << BigInt(i));
  const pivotRow = new Array<number>(cols).fill(-1);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < cols; j++) {
      if (!((vec[i] >> BigInt(j)) & 1n)) continue;
      const pr = pivotRow[j];
      if (pr < 0) { pivotRow[j] = i; break; }
      vec[i] ^= vec[pr]; hist[i] ^= hist[pr];
    }
  }
  const out: number[][] = [];
  for (let i = 0; i < m; i++) if (vec[i] === 0n) {
    const set: number[] = [];
    for (let k = 0; k < m; k++) if ((hist[i] >> BigInt(k)) & 1n) set.push(k);
    out.push(set);
  }
  return out;
}

/** The whole toy QS: sieve x = ⌈√N⌉, ⌈√N⌉ + 1, … for B-smooth x² − N, then combine into X² ≡ Y² (mod N). */
/** Toy-size cap shared by the pure-JS methods, matching the engine's: inputs below 2⁶⁴. */
export const TOY_MAX = (1n << 64n) - 1n;
const toy = (n: bigint) => { if (n < 0n || n > TOY_MAX) throw new RangeError('Factoring Lab works on toy numbers below 2^64'); };

export function quadraticSieve(n: bigint, B: number, maxTries = 2_000_000): QSRun {
  toy(n);
  const base = factorBase(n, B);
  const relations: Relation[] = [];
  const s = isqrt(n) + (isqrt(n) * isqrt(n) === n ? 0n : 1n);
  let tried = 0;
  const run: QSRun = { n, base, relations, tried: 0, used: [], X: 0n, Y: 0n, factor: 0n };
  if (isqrt(n) * isqrt(n) === n) { run.factor = isqrt(n); return run; }
  const tryDeps = (): boolean => {
    for (const dep of dependencies(relations.map((r) => r.exps))) {
      let X = 1n; const tot = new Array<number>(base.length).fill(0);
      for (const i of dep) { X = (X * relations[i].x) % n; relations[i].exps.forEach((e, j) => { tot[j] += e; }); }
      let Y = 1n; tot.forEach((e, j) => { Y = (Y * modpow(BigInt(base[j]), BigInt(e / 2), n)) % n; });
      const g = gcd(X - Y, n);
      if (g > 1n && g < n) { Object.assign(run, { used: dep, X, Y, factor: g }); return true; }
    }
    return false;
  };
  for (let x = s; tried < maxTries; x++) {
    tried++;
    let q = x * x - n;
    const exps = new Array<number>(base.length).fill(0);
    const q0 = q;
    base.forEach((p, j) => { const P = BigInt(p); while (q % P === 0n) { q /= P; exps[j]++; } });
    if (q !== 1n) continue;
    const g = gcd(x, n);
    if (g > 1n && g < n) { Object.assign(run, { factor: g }); break; }
    relations.push({ x, q: q0, exps });
    if (relations.length > base.length && tryDeps()) break;
  }
  run.tried = tried;
  return run;
}
/** L_N[1/2, 1] = exp(√(ln N · ln ln N)): the quadratic sieve's predicted growth. */
export const Lhalf = (lnN: number, c = 1) => Math.exp(c * Math.sqrt(lnN * Math.log(lnN)));
/** A toy factor-base bound: a few times L_N[1/2, 1/2] (the asymptotic optimum is too stingy at toy sizes). */
export const qsBound = (n: bigint) => Math.max(60, Math.round(3 * Lhalf(Math.log(Number(n)), 0.5)));
/** The QS with retries: if a run stalls, double the factor-base bound. `tried` adds up across runs. */
export function qsFactor(n: bigint, maxTries = 200_000): QSRun {
  toy(n);
  let B = qsBound(n), tried = 0;
  for (let k = 0; k < 6; k++, B *= 2) {
    const r = quadraticSieve(n, B, maxTries);
    tried += r.tried;
    if (r.factor) return { ...r, tried };
  }
  return { ...quadraticSieve(n, B, 0), tried };
}

// ------------------------------------------------------------------ B5: an elliptic curve over a small prime field

/** Affine points of y² = x³ + ax + b over F_p (small p), for the picture. */
export function curvePoints(p: number, a: number, b: number): Array<[number, number]> {
  const sq = new Map<number, number[]>();
  for (let y = 0; y < p; y++) { const r = (y * y) % p; sq.set(r, [...(sq.get(r) ?? []), y]); }
  const out: Array<[number, number]> = [];
  for (let x = 0; x < p; x++) { const r = (((x * x % p) * x + a * x + b) % p + p) % p; for (const y of sq.get(r) ?? []) out.push([x, y]); }
  return out;
}
/** Largest prime factor of a small n. */
export function largestPrimeFactor(n: number): number {
  let m = n, best = 1;
  for (let p = 2; p * p <= m; p++) while (m % p === 0) { best = p; m /= p; }
  return m > 1 ? Math.max(best, m) : best;
}
export function factorSmall(n: number): number[] {
  const out: number[] = []; let m = n;
  for (let p = 2; p * p <= m; p++) while (m % p === 0) { out.push(p); m /= p; }
  if (m > 1) out.push(m);
  return out;
}

// ------------------------------------------------------------------ C1: batch GCD

/** Bernstein's batch GCD: product tree, remainder tree, then gcd(Nᵢ, (P mod Nᵢ²)/Nᵢ). Counts big multiplications. */
export function batchGcd(ns: bigint[]): { gcds: bigint[]; mults: number } {
  ns.forEach(toy);
  let mults = 0;
  const tree: bigint[][] = [ns];
  while (tree.at(-1)!.length > 1) {
    const lvl = tree.at(-1)!, next: bigint[] = [];
    for (let i = 0; i < lvl.length; i += 2) { if (i + 1 < lvl.length) { next.push(lvl[i] * lvl[i + 1]); mults++; } else next.push(lvl[i]); }
    tree.push(next);
  }
  let rems = tree.at(-1)!;
  for (let l = tree.length - 2; l >= 0; l--) {
    const lvl = tree[l];
    rems = lvl.map((v, i) => { mults++; return rems[i >> 1] % (v * v); });
  }
  return { gcds: ns.map((n, i) => gcd(rems[i] / n, n)), mults };
}
/** Toy keys from a broken generator: primes drawn from a small pool, so some keys share one. */
export function weakKeys(count: number, poolSize: number, bits: number, rand: () => number, isPrime: (n: bigint) => boolean): Array<{ n: bigint; p: bigint; q: bigint }> {
  const pool: bigint[] = [];
  while (pool.length < poolSize) { const p = randomPrime(bits, rand, isPrime); if (!pool.includes(p)) pool.push(p); }
  const keys: Array<{ n: bigint; p: bigint; q: bigint }> = [];
  const seen = new Set<string>();
  while (keys.length < count) {
    const p = pool[Math.floor(rand() * pool.length)], q = pool[Math.floor(rand() * pool.length)];
    if (p === q || seen.has(String(p * q))) continue;
    seen.add(String(p * q));
    keys.push({ n: p * q, p, q });
  }
  return keys;
}

// ------------------------------------------------------------------ C3: smooth and safe primes

/** A prime p with p − 1 = 2 · (primes ≤ B): exactly what Pollard's p − 1 eats. */
export function smoothPrime(bits: number, B: number, rand: () => number, isPrime: (n: bigint) => boolean): bigint {
  const ps = smallPrimes(B);
  for (;;) {
    let m = 2n;
    while (m < 1n << BigInt(bits - 2)) m *= BigInt(ps[Math.floor(rand() * ps.length)]);
    if (m >= 1n << BigInt(bits - 1)) continue;
    if (isPrime(m + 1n) && (m + 1n) >= 1n << BigInt(bits - 2)) return m + 1n;
  }
}
/** A safe prime p = 2r + 1 with r prime: p − 1 has a huge prime factor, so p − 1 never fires for small B. */
export function safePrime(bits: number, rand: () => number, isPrime: (n: bigint) => boolean): bigint {
  for (;;) { const r = randomPrime(bits - 1, rand, isPrime); if (isPrime(2n * r + 1n)) return 2n * r + 1n; }
}

// ------------------------------------------------------------------ B3: Dickman's ρ

/** ρ(u) for 0 ≤ u ≤ uMax from u·ρ(u) = ∫_{u−1}^{u} ρ(t) dt (the integral form of uρ′(u) = −ρ(u − 1)), trapezoid with
 *  step 1/steps, solved for ρ(u) at each grid point. Every term is positive, so there is no cancellation: unlike
 *  stepping ρ′ forward (which turns negative past u ≈ 8 in double precision) this stays accurate to about
 *  10⁻⁴ relative at u = 25, where ρ is ~10⁻⁴⁰. Cost: uMax·steps² additions. */
export function dickman(uMax = 8, steps = 500): (u: number) => number {
  const h = 1 / steps, N = Math.ceil(uMax * steps) + 1, r = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    if (i <= steps) { r[i] = 1; continue; }
    const u = i * h;
    let s = 0;
    for (let j = i - steps + 1; j < i; j++) s += r[j];
    // u·ρ(u) = h·(½ρ(u−1) + Σ interior + ½ρ(u))  ⇒  ρ(u) = h·(½ρ(u−1) + Σ interior) / (u − h/2)
    r[i] = (h * (0.5 * r[i - steps] + s)) / (u - h / 2);
  }
  return (u: number) => { if (u <= 1) return 1; const x = u / h, i = Math.floor(x); if (i + 1 >= N) return r[N - 1]; return r[i] + (x - i) * (r[i + 1] - r[i]); };
}
