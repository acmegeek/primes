/**
 * More Lab experiments (docs/03): E2 modulus scan, E4 fractal measures, E9 Ulam lines vs
 * Hardy–Littlewood Conjecture F, E11 information budget, E12 semiprime sanity check.
 */
import { primeWindow } from '../math/sieve';
import type { WasmEngine } from '../math/wasm';
import { isPrimeBig } from '../math/factor';
import { eulerPhi, gcd, lnBig, modSmall } from '../math/ntheory';
import { buildScene } from '../layouts';
import { DEFAULTS } from '../types';
import { log2, primesUpTo, rng } from './lab';

const H = (q: number) => (q <= 0 || q >= 1 ? 0 : -q * log2(q) - (1 - q) * log2(1 - q));

// ---------------------------------------------------------------- E2 modulus scan
export interface ScanPoint { w: number; deadObserved: number; deadPredicted: number; dispersion: number }
export interface ScanResult { N: string; L: number; primes: number; points: ScanPoint[]; meanDispersion: number; maxDispersion: { w: number; d: number }; ms: number }

/** For every width w, count primes per column (n mod w). Model: coprime columns share equally, others are dead. */
export function modulusScan(N: bigint, L: number, wMax: number, wasm: WasmEngine | null): ScanResult {
  const t0 = performance.now();
  const win = primeWindow(N, L, { wasm });
  const pos: number[] = [];
  for (let i = 0; i < L; i++) if (win.isPrime[i]) pos.push(i);
  const points: ScanPoint[] = [];
  for (let w = 2; w <= wMax; w++) {
    const s = modSmall(N, w);
    const c = new Float64Array(w);
    for (const i of pos) c[(s + i) % w]++;
    const phi = eulerPhi(w);
    let dead = 0, inCop = 0;
    for (let r = 0; r < w; r++) { if (c[r] === 0) dead++; if (gcd(r, w) === 1) inCop += c[r]; }
    // dispersion of coprime columns around the equal share (1 = Poisson-like noise, ≫1 = extra structure)
    const e = inCop / phi;
    let chi = 0; for (let r = 0; r < w; r++) if (gcd(r, w) === 1) chi += (c[r] - e) ** 2 / Math.max(e, 1e-9);
    // a prime p dividing w lands once in column p mod w, inside the window only when N <= p
    let own = 0; for (let q = 2, v = w; q <= v; q++) if (v % q === 0) { while (v % q === 0) v /= q; if (BigInt(q) >= N && BigInt(q) < N + BigInt(L)) own++; }
    points.push({ w, deadObserved: dead / w, deadPredicted: 1 - (phi + own) / w, dispersion: phi > 1 ? chi / (phi - 1) : 1 });
  }
  const ds = points.filter((p) => p.w > 2);
  const mean = ds.reduce((a, p) => a + p.dispersion, 0) / ds.length;
  const mx = ds.reduce((a, p) => (p.dispersion > a.d ? { w: p.w, d: p.dispersion } : a), { w: 0, d: 0 });
  return { N: N.toString(), L, primes: pos.length, points, meanDispersion: mean, maxDispersion: mx, ms: performance.now() - t0 };
}

// ---------------------------------------------------------------- E4 fractal / self-similarity
export interface BoxCurve { name: string; boxes: Array<{ s: number; n: number }>; dimension: number; lacunarity: number[] }
export interface FractalResult { rows: number; density: number; sizes: number[]; curves: BoxCurve[]; mismatch: number; chanceZeros: number; ms: number }

/** Box-counting over the (row, column) grid of a triangle mask, plus gliding-box lacunarity. */
function boxCurve(name: string, mask: Uint8Array, R: number, sizes: number[]): BoxCurve {
  const boxes = sizes.map((s) => {
    const seen = new Set<number>();
    for (let y = 1; y < R; y++) {
      const base = (y * (y - 1)) / 2;
      for (let x = 0; x < y; x++) if (mask[base + x]) seen.add(Math.floor(y / s) * 100000 + Math.floor(x / s));
    }
    return { s, n: seen.size };
  });
  // least-squares slope of log n vs log(1/s) over the middle sizes
  const pts = boxes.filter((b) => b.s >= 2 && b.s <= R / 8 && b.n > 0);
  const xs = pts.map((b) => Math.log(1 / b.s)), ys = pts.map((b) => Math.log(b.n));
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0, den = 0; for (let i = 0; i < xs.length; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  // lacunarity Λ(s) = E[M²]/E[M]² for box mass M (fraction of masked cells in s×s boxes inside the triangle)
  const lac = sizes.map((s) => {
    let m1 = 0, m2 = 0, k = 0;
    for (let y0 = 1; y0 + s <= R; y0 += Math.max(1, s >> 1)) {
      for (let x0 = 0; x0 + s <= y0; x0 += Math.max(1, s >> 1)) {
        let m = 0;
        for (let y = y0; y < y0 + s; y++) { const base = (y * (y - 1)) / 2; for (let x = x0; x < x0 + s; x++) m += mask[base + x]; }
        m1 += m; m2 += m * m; k++;
      }
    }
    return k && m1 ? (m2 / k) / (m1 / k) ** 2 : NaN;
  });
  return { name, boxes, dimension: den ? num / den : NaN, lacunarity: lac };
}

export function fractal(rows: number, density: number, wasm: WasmEngine | null): FractalResult {
  const t0 = performance.now();
  const sc = buildScene({ ...DEFAULTS, rows, density }, undefined, wasm);
  const n = sc.cells;
  const real = new Uint8Array(n), gcdMask = new Uint8Array(n), fake = new Uint8Array(n);
  let mismatch = 0, chance = 0;
  // fake primes: same density per cell, but no divisibility structure (Bernoulli with the cell's mean)
  const rand = rng(99);
  let tot = 0; for (let i = 0; i < n; i++) tot += sc.primes[i];
  for (let i = 0; i < n; i++) {
    real[i] = sc.primes[i] === 0 ? 1 : 0;
    gcdMask[i] = sc.g[i] > 1 ? 1 : 0;
    if (real[i] !== gcdMask[i]) { mismatch++; if (sc.g[i] === 1) chance++; }
    // random primes with no sieve: each of the D numbers prime with probability 1/ln(n)
    const q = Math.min(1, 1 / Math.log(Math.max(3, 1 + sc.offset[i] + sc.stride[i] * density / 2)));
    let k = 0; for (let j = 0; j < density && k === 0; j++) if (rand() < q) k = 1;
    fake[i] = k ? 0 : 1;
  }
  void tot;
  const sizes: number[] = []; for (let s = 1; s <= rows / 2; s *= 2) sizes.push(s);
  const curves = [boxCurve('real blanks', real, rows, sizes), boxCurve('gcd(r, y) > 1 mask', gcdMask, rows, sizes), boxCurve('random, no sieve', fake, rows, sizes)];
  return { rows, density, sizes, curves, mismatch, chanceZeros: chance, ms: performance.now() - t0 };
}

// ---------------------------------------------------------------- E9 Ulam lines vs Conjecture F
export interface PolyLine { label: string; a: number; b: number; c: number; observed: number; expected: number; C: number; K: number }
export interface UlamResult { K: number; lines: PolyLine[]; ms: number }

function legendre(a: number, p: number): number {
  a %= p; if (a < 0) a += p; if (a === 0) return 0;
  let r = 1, b = a, e = (p - 1) / 2;
  while (e > 0) { if (e & 1) r = (r * b) % p; b = (b * b) % p; e = Math.floor(e / 2); }
  return r === 1 ? 1 : -1;
}

/** Hardy–Littlewood constant C(f) = Π_p (1 − ω(p)/p) / (1 − 1/p), ω(p) = roots of f mod p. */
export function conjectureF(a: number, b: number, c: number, pMax = 100000): number {
  let C = 1;
  const disc = b * b - 4 * a * c;
  for (const p of primesUpTo(pMax)) {
    let w: number;
    if (p === 2 || a % p === 0) { w = 0; for (let k = 0; k < p; k++) if (((a * k * k + b * k + c) % p + p) % p === 0) w++; }
    else w = 1 + legendre(disc, p);
    C *= (1 - w / p) / (1 - 1 / p);
  }
  return C;
}

const ULAM_LINES: Array<[string, number, number, number]> = [
  ['Euler’s 4k² + 2k + 41 (Ulam’s bright line)', 4, 2, 41],
  ['4k² + 1', 4, 0, 1],
  ['4k² + 4k + 3', 4, 4, 3],
  ['4k² − 2k + 1 (a diagonal from 1)', 4, -2, 1],
  ['4k² + 2k + 1', 4, 2, 1],
  ['4k² + 4k + 1 = (2k+1)² (never prime)', 4, 4, 1],
];

export function ulamLines(K: number, wasm: WasmEngine | null): UlamResult {
  const t0 = performance.now();
  const isP = (n: number) => (wasm ? wasm.isPrime(BigInt(n)) : isPrimeBig(BigInt(n)).prime);
  const lines = ULAM_LINES.map(([label, a, b, c]) => {
    let obs = 0, sum = 0;
    for (let k = 1; k <= K; k++) {
      const v = a * k * k + b * k + c;
      if (v > 1 && isP(v)) obs++;
      if (v > 2) sum += 1 / Math.log(v);
    }
    // reducible polynomials (perfect-square discriminant) factor, so they have no prime-density constant
    const disc = b * b - 4 * a * c, rt = Math.round(Math.sqrt(Math.max(0, disc)));
    const C = disc >= 0 && rt * rt === disc ? 0 : conjectureF(a, b, c);
    return { label, a, b, c, observed: obs, expected: C * sum, C, K };
  });
  return { K, lines, ms: performance.now() - t0 };
}

// ---------------------------------------------------------------- E11 information budget
export interface BudgetPoint { M: number; label: string; theory: number; measured: number | null; fractionOfTotal: number }
export interface BudgetResult { N: string; L: number; lnN: number; totalBits: number; points: BudgetPoint[]; sqrtN: string; ms: number }

/** Bits per integer that knowing n mod M tells you about "n is prime", for primorial M. */
export function budget(N: bigint, L: number, wasm: WasmEngine | null): BudgetResult {
  const t0 = performance.now();
  const win = primeWindow(N, L, { wasm });
  const lnN = lnBig(N + BigInt(L >> 1));
  let P = 0; for (let i = 0; i < L; i++) P += win.isPrime[i];
  const q0 = P / L;
  const total = H(q0);                         // all the uncertainty there is per integer
  const points: BudgetPoint[] = [];
  let M = 1;
  for (const p of [2, 3, 5, 7, 11, 13, 17, 19, 23]) {
    M *= p;
    const phi = eulerPhi(M);
    const theory = H(1 / lnN) - (phi / M) * H(Math.min(1, M / (phi * lnN)));
    if (M > L / 50) { points.push({ M, label: `${M.toLocaleString()} (≤${p})`, theory, measured: null, fractionOfTotal: theory / total }); continue; }
    // measured: conditional entropy from the actual per-class counts
    const s = modSmall(N, M);
    const cnt = new Map<number, [number, number]>();
    for (let i = 0; i < L; i++) { const r = (s + i) % M; const e = cnt.get(r) ?? [0, 0]; e[0]++; e[1] += win.isPrime[i]; cnt.set(r, e); }
    let hc = 0; for (const [, [n, k]] of cnt) hc += (n / L) * H(k / n);
    const measured = total - hc;
    points.push({ M, label: `${M.toLocaleString()} (≤${p})`, theory, measured, fractionOfTotal: measured / total });
  }
  // bias of the plug-in estimate grows with classes/L; keep it visible rather than hidden
  const sq = BigInt(Math.floor(Math.sqrt(Number(N))));
  return { N: N.toString(), L, lnN, totalBits: total, points, sqrtN: sq.toString(), ms: performance.now() - t0 };
}

// ---------------------------------------------------------------- E12 semiprimes
export interface SemiprimeFeature { name: string; mi: number; bias: number; z: number }
export interface SemiprimeResult { bits: number; count: number; m: number; features: SemiprimeFeature[]; ms: number }

function mutualInfo(xs: number[], ys: number[], nx: number, ny: number): number {
  const n = xs.length, joint = new Float64Array(nx * ny), px = new Float64Array(nx), py = new Float64Array(ny);
  for (let i = 0; i < n; i++) { joint[xs[i] * ny + ys[i]]++; px[xs[i]]++; py[ys[i]]++; }
  let mi = 0;
  for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) { const j = joint[a * ny + b]; if (j) mi += (j / n) * log2((j * n) / (px[a] * py[b])); }
  return mi;
}

/**
 * Random semiprimes N = p·q with two primes of `bits` bits each. Does any triangle feature of N
 * (its row, its column parity, its residue mod a row length, N mod m itself) carry information
 * about p mod m? Compare each mutual information with the same estimate on shuffled labels.
 */
export function semiprimes(bits: number, count: number, m: number, wasm: WasmEngine | null): SemiprimeResult {
  const t0 = performance.now();
  const rand = rng(2026);
  const randPrime = () => {
    for (;;) {
      let v = 1n << BigInt(bits - 1);
      for (let i = 0; i < bits - 1; i += 26) v |= BigInt(Math.floor(rand() * (1 << Math.min(26, bits - 1 - i)))) << BigInt(i);
      v |= 1n;
      if (bits <= 32 && wasm ? wasm.isPrime(v) : isPrimeBig(v).prime) return v;
    }
  };
  const D = 76n;  // the classic density: N lands in triangle row y where D·y(y−1)/2 ≤ N−1 < D·y(y+1)/2
  const qm: number[] = [], pm: number[] = [], fNm: number[] = [], fRow: number[] = [], fCol: number[] = [], fColRes: number[] = [];
  for (let i = 0; i < count; i++) {
    const p = randPrime(), q = randPrime();
    const N = p * q;
    pm.push(Number(p % BigInt(m))); qm.push(Number(q % BigInt(m)));
    fNm.push(Number(N % BigInt(m)));
    // triangle position of N (classic layout from 1): row y, column x = (N−1−off) mod y
    const t = (N - 1n) * 8n / D + 1n;
    let y = BigInt(Math.floor((1 + Math.sqrt(Number(t))) / 2));
    while (D * y * (y + 1n) / 2n <= N - 1n) y++;
    while (D * y * (y - 1n) / 2n > N - 1n) y--;
    const x = (N - 1n - D * y * (y - 1n) / 2n) % y;
    fRow.push(Number(y % BigInt(m)));
    fCol.push(Number(x % 2n));
    fColRes.push(Number(x % BigInt(m)));
  }
  const shuffled = (a: number[]) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const feat = (name: string, f: number[], nf: number): SemiprimeFeature => {
    const mi = mutualInfo(pm, f, m, nf);
    const nulls = Array.from({ length: 20 }, () => mutualInfo(shuffled(pm), f, m, nf));
    const mean = nulls.reduce((a, b) => a + b, 0) / nulls.length;
    const sd = Math.sqrt(nulls.reduce((a, b) => a + (b - mean) ** 2, 0) / nulls.length) || 1e-12;
    return { name, mi, bias: mean, z: (mi - mean) / sd };
  };
  const features = [
    feat(`N mod ${m} (control: tells you p mod ${m} only up to the unknown q)`, fNm, m),
    feat(`triangle row of N, mod ${m}`, fRow, m),
    feat('triangle column of N, parity', fCol, 2),
    feat(`triangle column of N, mod ${m}`, fColRes, m),
    feat(`positive control: N mod ${m} plus a leaked q mod ${m}`, fNm.map((v, i) => v * m + qm[i]), m * m),
  ];
  return { bits, count, m, features, ms: performance.now() - t0 };
}
