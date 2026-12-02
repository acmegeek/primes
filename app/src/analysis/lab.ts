/**
 * Lab analyses (docs/03 experiments), all pure functions over prime windows so they run in the
 * worker and in tests:
 *   predictive   E1/E11: information gain of wheel sieves and of the "learned PPR pattern" at large N
 *   spectrum     E3: Fourier spectrum and autocorrelation of the prime indicator
 *   symmetry     E8: mirror statistics of the triangle, real primes vs random "fake primes"
 *   gaps         E5/E6: gap histogram vs Cramér, twin/cousin/sexy pairs vs Hardy–Littlewood
 */
import { primeWindow } from '../math/sieve';
import type { WasmEngine } from '../math/wasm';
import { eulerPhi, gcd, lnBig, modSmall } from '../math/ntheory';
import { buildScene } from '../layouts';
import { DEFAULTS } from '../types';
import { fft } from './fft';

const SMALL_PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97];
export function primesUpTo(n: number): number[] {
  const s = new Uint8Array(n + 1); const out: number[] = [];
  for (let i = 2; i <= n; i++) if (!s[i]) { out.push(i); for (let j = i * i; j <= n; j += i) s[j] = 1; }
  return out;
}

export const log2 = (x: number) => Math.log(x) / Math.LN2;
/** binary cross-entropy (bits) of predicting probability q when the truth is y */
const bits = (q: number, y: number) => -log2(y ? Math.max(q, 1e-12) : Math.max(1 - q, 1e-12));

// ---------------------------------------------------------------- E1 / E11 predictive gain
export interface WheelRow { sieveUpTo: number; candidates: number; precision: number; theory: number; recall: number; gainBits: number }
export interface LearnedRow { y: number; primes: number; sseWheel: number; sseLearned: number; bitsWheel: number; bitsLearned: number }
export interface PredictiveResult {
  N: string; L: number; lnN: number; primes: number; baselineBits: number;
  wheels: WheelRow[]; learned: LearnedRow[]; learnedWins: number; ms: number;
}

export function predictive(N: bigint, L: number, wasm: WasmEngine | null): PredictiveResult {
  const t0 = performance.now();
  const win = primeWindow(N, L, { wasm });
  const lnN = lnBig(N + BigInt(L >> 1));
  const q0 = 1 / lnN;
  let primes = 0, base = 0;
  for (let i = 0; i < L; i++) { primes += win.isPrime[i]; base += bits(q0, win.isPrime[i]); }
  const wheels: WheelRow[] = [];
  for (const pmax of [2, 3, 5, 7, 13, 31, 97, 997]) {
    const ps = primesUpTo(pmax);
    const surv = new Uint8Array(L).fill(1);
    for (const p of ps) { const r = modSmall(N, p); for (let i = r === 0 ? 0 : p - r; i < L; i += p) surv[i] = 0; }
    let ns = 0, hit = 0;
    for (let i = 0; i < L; i++) if (surv[i]) { ns++; hit += win.isPrime[i]; }
    const theory = Math.min(1, 1 / (lnN * ps.reduce((a, p) => a * (1 - 1 / p), 1)));
    let b = 0;
    for (let i = 0; i < L; i++) b += surv[i] ? bits(theory, win.isPrime[i]) : bits(1e-12, win.isPrime[i]);
    wheels.push({ sieveUpTo: pmax, candidates: ns / L, precision: ns ? hit / ns : 0, theory, recall: primes ? hit / primes : 1, gainBits: (base - b) / L });
  }

  // learned per-(y, r) densities from the classic 300 x 100 picture at small N
  const g = buildScene({ ...DEFAULTS, rows: 300, density: 100 }, undefined, wasm);
  const learnedDensity = new Map<string, number>();
  for (let i = 0; i < g.cells; i++) {
    const y = g.row[i], r = g.residue[i];
    const mid = 1 + g.offset[i] + y * 50;
    learnedDensity.set(`${y}:${r}`, (g.primes[i] / 100) * Math.log(mid));
  }
  const learned: LearnedRow[] = [];
  const D = 200;
  for (const y of [30, 64, 97, 210, 256, 299]) {
    const len = D * y;
    const w = primeWindow(N, len, { wasm });
    const truth = new Float64Array(y);
    for (let k = 0; k < D; k++) for (let x = 0; x < y; x++) truth[x] += w.isPrime[k * y + x];
    const ln = lnBig(N + BigInt(len >> 1));
    const ratio = y / eulerPhi(y);
    const wheel = new Float64Array(y), learn = new Float64Array(y);
    let sw = 0, sl = 0;
    for (let x = 0; x < y; x++) {
      const r = modSmall(N + BigInt(x), y);
      wheel[x] = gcd(r, y) > 1 ? 0 : ratio / ln;              // per-integer probability
      learn[x] = (learnedDensity.get(`${y}:${r}`) ?? 0) / ln;
      sw += wheel[x]; sl += learn[x];
    }
    if (sl > 0) for (let x = 0; x < y; x++) learn[x] *= sw / sl;   // same total: every advantage to the learned model
    let sseW = 0, sseL = 0, bW = 0, bL = 0, pr = 0;
    for (let x = 0; x < y; x++) {
      sseW += (truth[x] - D * wheel[x]) ** 2; sseL += (truth[x] - D * learn[x]) ** 2; pr += truth[x];
      for (let k = 0; k < D; k++) {
        const t = w.isPrime[k * y + x];
        bW += bits(Math.min(1, wheel[x]), t); bL += bits(Math.min(1, learn[x]), t);
      }
    }
    learned.push({ y, primes: pr, sseWheel: sseW, sseLearned: sseL, bitsWheel: bW / len, bitsLearned: bL / len });
  }
  return {
    N: N.toString(), L, lnN, primes, baselineBits: base / L, wheels, learned,
    learnedWins: learned.filter((r) => r.sseLearned < r.sseWheel).length, ms: performance.now() - t0,
  };
}

// ---------------------------------------------------------------- E3 spectrum
export interface Peak { freq: number; fraction: string; power: number; predicted: number }
export interface SpectrumResult {
  N: string; L: number;
  /** max-pooled power spectrum on [0, 0.5], `bins` points */
  spectrum: number[];
  /** normalised autocorrelation for lags 1..maxLag */
  autocorr: number[];
  peaks: Peak[];
  ms: number;
}

function mobius(q: number): number {
  let m = q, r = 1;
  for (let p = 2; p * p <= m; p++) if (m % p === 0) { m /= p; if (m % p === 0) return 0; r = -r; }
  if (m > 1) r = -r;
  return r;
}

export function spectrum(N: bigint, log2L: number, wasm: WasmEngine | null, bins = 1024, maxLag = 240): SpectrumResult {
  const t0 = performance.now();
  const L = 1 << log2L;
  const win = primeWindow(N, L, { wasm });
  let mean = 0; for (let i = 0; i < L; i++) mean += win.isPrime[i]; mean /= L;
  const re = new Float64Array(L), im = new Float64Array(L);
  for (let i = 0; i < L; i++) re[i] = win.isPrime[i] - mean;
  fft(re, im);
  const power = new Float64Array(L / 2 + 1);
  for (let k = 0; k <= L / 2; k++) power[k] = (re[k] * re[k] + im[k] * im[k]) / L;
  const spec: number[] = new Array(bins).fill(0);
  for (let k = 1; k <= L / 2; k++) { const b = Math.min(bins - 1, Math.floor((k / (L / 2)) * bins)); if (power[k] > spec[b]) spec[b] = power[k]; }
  // autocorrelation = inverse FFT of power (zero-padding skipped: lags << L)
  const ar = new Float64Array(L), ai = new Float64Array(L);
  for (let k = 0; k < L; k++) { ar[k] = re[k] * re[k] + im[k] * im[k]; }
  fft(ar, ai, true);
  const ac: number[] = [];
  for (let lag = 1; lag <= maxLag; lag++) ac.push(ar[lag] / ar[0]);
  // peaks: top local maxima, matched to fractions a/q with q <= 60
  const cand: Array<[number, number]> = [];
  for (let k = 2; k < L / 2; k++) if (power[k] > power[k - 1] && power[k] >= power[k + 1]) cand.push([k, power[k]]);
  if (power[L / 2] > power[L / 2 - 1]) cand.push([L / 2, power[L / 2]]);   // 1/2: the parity rhythm
  cand.sort((a, b) => b[1] - a[1]);
  const peaks: Peak[] = [];
  const noise = mean * (1 - mean);
  const seen = new Set<string>();
  for (const [k, pw] of cand.slice(0, 40)) {
    if (peaks.length >= 12) break;
    const f = k / L;
    let best = '', bestErr = Infinity, bq = 1;
    for (let q = 2; q <= 60; q++) { const a = Math.round(f * q); if (a < 1 || 2 * a > q || gcd(a, q) !== 1) continue; const e = Math.abs(f - a / q); if (e < bestErr) { bestErr = e; best = `${a}/${q}`; bq = q; } }
    // Ramanujan-sum prediction for the prime indicator: amplitude ~ density * mu(q)/phi(q) -> power ~ L * (mean*mu/phi)^2
    const predicted = L * (mean * mobius(bq) / eulerPhi(bq)) ** 2;
    const matched = bestErr < 2 / L;
    let power = pw;
    if (matched) {
      // a/q rarely falls on an FFT bin (L is a power of two), so measure the exact frequency directly
      const [a] = best.split('/').map(Number);
      let sr = 0, si = 0;
      for (let n = 0; n < L; n++) {
        if (!win.isPrime[n]) continue;
        const ph = (-2 * Math.PI * ((a * n) % bq)) / bq;
        sr += Math.cos(ph); si += Math.sin(ph);
      }
      power = (sr * sr + si * si) / L;   // the mean only affects frequency 0
    }
    if (matched && seen.has(best)) continue;
    if (matched) seen.add(best);
    peaks.push({ freq: matched ? Number(best.split('/')[0]) / bq : f, fraction: matched ? best : '—', power: power / noise, predicted: predicted / noise });
  }
  return { N: N.toString(), L, spectrum: spec.map((v) => v / noise), autocorr: ac, peaks, ms: performance.now() - t0 };
}

// ---------------------------------------------------------------- E8 symmetry vs fake primes
export interface SymStats { residueBlankAgree: number; residueCorr: number; geometricBlankAgree: number; geometricCorr: number; meanAbsDiff: number }
export interface SymmetryResult { rows: number; density: number; real: SymStats; fake: { mean: SymStats; sd: SymStats; seeds: number; z: number }; ms: number }

function pearson(a: number[], b: number[]) {
  const n = a.length; let ma = 0, mb = 0;
  for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
  ma /= n; mb /= n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { const da = a[i] - ma, db = b[i] - mb; sab += da * db; saa += da * da; sbb += db * db; }
  return sab / Math.sqrt(saa * sbb || 1);
}

/** Mirror statistics of per-cell counts for the classic layout (start = 1). */
export function symmetryStats(counts: ArrayLike<number>, rows: number): SymStats {
  const ra: number[] = [], rb: number[] = [], ga: number[] = [], gb: number[] = [];
  let rAgree = 0, gAgree = 0, diff = 0, live = 0;
  for (let y = 3; y < rows; y++) {
    const base = (y * (y - 1)) / 2;
    for (let x = 0; x <= y - 2; x++) {
      const a = counts[base + x], b = counts[base + y - 2 - x];
      ra.push(a); rb.push(b); if ((a === 0) === (b === 0)) rAgree++;
      if (a > 0 && b > 0) { diff += Math.abs(a - b); live++; }
    }
    for (let x = 0; x < y; x++) {
      const a = counts[base + x], b = counts[base + y - 1 - x];
      ga.push(a); gb.push(b); if ((a === 0) === (b === 0)) gAgree++;
    }
  }
  return { residueBlankAgree: rAgree / ra.length, residueCorr: pearson(ra, rb), geometricBlankAgree: gAgree / ga.length, geometricCorr: pearson(ga, gb), meanAbsDiff: diff / Math.max(1, live) };
}

/** Deterministic PRNG (mulberry32) so lab results are reproducible. */
export function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function symmetry(rows: number, density: number, wasm: WasmEngine | null, seeds = 3, z = 331): SymmetryResult {
  const t0 = performance.now();
  const real = buildScene({ ...DEFAULTS, rows, density }, undefined, wasm);
  const realStats = symmetryStats(real.primes, rows);
  const L = (density * rows * (rows - 1)) / 2;
  const ps = primesUpTo(z);
  const rough = new Uint8Array(L + 1).fill(1);
  rough[0] = 0; rough[1] = 0;
  for (const p of ps) for (let n = p * 2; n <= L; n += p) rough[n] = 0;
  const boost = 1 / ps.reduce((a, p) => a * (1 - 1 / p), 1);
  const fakes: SymStats[] = [];
  for (let s = 0; s < seeds; s++) {
    const rand = rng(1234 + s);
    const fake = new Uint8Array(L + 1);
    for (let n = 2; n <= L; n++) fake[n] = rough[n] && (n <= z || rand() < Math.min(1, boost / Math.log(n))) ? 1 : 0;
    const counts = new Uint32Array(real.cells);
    let idx = 0;
    for (let y = 1; y < rows; y++) {
      const off = (density * y * (y - 1)) / 2 + 1;
      for (let k = 0; k < density; k++) for (let x = 0; x < y; x++) counts[idx + x] += fake[off + k * y + x];
      idx += y;
    }
    fakes.push(symmetryStats(counts, rows));
  }
  const keys = Object.keys(realStats) as Array<keyof SymStats>;
  const mean = {} as SymStats, sd = {} as SymStats;
  for (const k of keys) {
    const v = fakes.map((f) => f[k]); const m = v.reduce((a, b) => a + b, 0) / v.length;
    mean[k] = m; sd[k] = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length);
  }
  return { rows, density, real: realStats, fake: { mean, sd, seeds, z }, ms: performance.now() - t0 };
}

// ---------------------------------------------------------------- E5 / E6 gaps and k-tuples
export interface GapsResult {
  N: string; L: number; lnN: number; primes: number;
  /** gap -> count for even gaps (and gap 1 at the very start) */
  histogram: Array<{ gap: number; count: number; cramer: number }>;
  champion: number; maxGap: number; meanGap: number;
  pairs: Array<{ name: string; d: number; observed: number; expected: number }>;
  ms: number;
}

const C2 = 0.6601618158468696;   // twin prime constant

/** Hardy–Littlewood singular series for the pair (0, d), d even. */
function pairConstant(d: number): number {
  let s = 2 * C2;
  for (const p of SMALL_PRIMES.concat(primesUpTo(d).filter((p) => p > 97))) {
    if (p === 2 || d % p !== 0) continue;
    s *= (p - 1) / (p - 2);
  }
  return s;
}

export function gaps(N: bigint, L: number, wasm: WasmEngine | null): GapsResult {
  const t0 = performance.now();
  const win = primeWindow(N, L, { wasm });
  const lnN = lnBig(N + BigInt(L >> 1));
  const pos: number[] = [];
  for (let i = 0; i < L; i++) if (win.isPrime[i]) pos.push(i);
  const hist = new Map<number, number>();
  let maxGap = 0;
  for (let i = 1; i < pos.length; i++) { const g = pos[i] - pos[i - 1]; hist.set(g, (hist.get(g) ?? 0) + 1); if (g > maxGap) maxGap = g; }
  const nG = Math.max(1, pos.length - 1);
  const meanGap = pos.length > 1 ? (pos[pos.length - 1] - pos[0]) / nG : 0;
  // Cramér-style: gaps are even, P(gap = g) ~ (2/mean) e^{-g/mean}, normalised over the even gaps shown
  const histogram: GapsResult['histogram'] = [];
  const top = Math.min(Math.max(maxGap, 2), Math.ceil(meanGap * 6 / 2) * 2);
  let z = 0; for (let g = 2; g <= top; g += 2) z += Math.exp(-g / meanGap);
  for (let g = 2; g <= top; g += 2) histogram.push({ gap: g, count: hist.get(g) ?? 0, cramer: (nG * Math.exp(-g / meanGap)) / z });
  let champion = 2, best = -1;
  for (const [g, c] of hist) if (c > best || (c === best && g < champion)) { best = c; champion = g; }
  const isP = win.isPrime;
  const pairs = [{ name: 'twins', d: 2 }, { name: 'cousins', d: 4 }, { name: 'sexy', d: 6 }, { name: 'd = 30', d: 30 }].map(({ name, d }) => {
    let obs = 0; for (let i = 0; i + d < L; i++) if (isP[i] && isP[i + d]) obs++;
    // expected = S(d) * sum 1/ln^2 n over the window  (integral approximated at the window midpoint)
    const expected = (pairConstant(d) * (L - d)) / (lnN * lnN);
    return { name, d, observed: obs, expected };
  });
  return { N: N.toString(), L, lnN, primes: pos.length, histogram, champion, maxGap, meanGap, pairs, ms: performance.now() - t0 };
}

// ---------------------------------------------------------------- engine benchmark
export interface BenchRow { label: string; start: string; length: number; jsMs: number | null; wasmMs: number | null; primes: number; agree: boolean | null }
export function benchmark(wasm: WasmEngine | null, heavy = true): BenchRow[] {
  const cases: Array<[string, bigint, number]> = [
    ['classic 300 × 100 (4.5 M from 1)', 1n, 4_485_000],
    ['1000 × 100 (50 M from 1)', 1n, 49_950_000],
    ['10⁶ at 10¹²', 10n ** 12n, 1_000_000],
    ['10⁵ at 10¹⁵ (Miller–Rabin)', 10n ** 15n, 100_000],
    ['10⁵ at 10¹⁸ (Miller–Rabin)', 10n ** 18n, 100_000],
  ];
  const rows: BenchRow[] = [];
  // the classic triangle end to end: JS sieve + JS aggregation vs WASM sieve + aggregation in WASM
  for (const [label, R] of (heavy ? [['triangle 300 × 100, cell counts', 300], ['triangle 1000 × 100, cell counts', 1000]] : [['triangle 300 × 100, cell counts', 300]]) as Array<[string, number]>) {
    const p = { ...DEFAULTS, rows: R, density: 100 };
    let t = performance.now();
    const js = buildScene(p, undefined, null); const jsMs = performance.now() - t;
    let wasmMs: number | null = null, agree: boolean | null = null;
    if (wasm) {
      t = performance.now();
      const w = wasm.pprCounts(1n, 100, 1, R); wasmMs = performance.now() - t;
      agree = w.counts.every((v, i) => v === js.primes[i]);
    }
    rows.push({ label, start: '1', length: (100 * R * (R - 1)) / 2, jsMs, wasmMs, primes: js.stats.primes, agree });
  }
  for (const [label, start, len] of heavy ? cases : cases.filter((c) => c[2] <= 4_485_000)) {
    const time = (f: () => Uint8Array) => { const t = performance.now(); const r = f(); return { ms: performance.now() - t, r }; };
    const js = time(() => primeWindow(start, len, {}).isPrime);
    let wasmMs: number | null = null, agree: boolean | null = null;
    if (wasm) {
      wasm.primeWindow(1n, 1000);   // warm
      const w = time(() => primeWindow(start, len, { wasm }).isPrime);
      wasmMs = w.ms;
      agree = w.r.length === js.r.length && w.r.every((v, i) => v === js.r[i]);
    }
    let primes = 0; for (let i = 0; i < len; i++) primes += js.r[i];
    rows.push({ label, start: start.toString(), length: len, jsMs: js.ms, wasmMs, primes, agree });
  }
  return rows;
}

// ---------------------------------------------------------------- E2 / E7 residue races (Dirichlet, Chebyshev)
export interface RaceResult {
  N: string; L: number; q: number; primes: number;
  classes: Array<{ r: number; count: number }>;
  chi2: number; dof: number;
  /** running lead of class `a` over class `b`, sampled */
  lead: Array<{ at: number; lead: number }>;
  a: number; b: number; leadShare: number; ms: number;
}

export function race(N: bigint, L: number, q: number, wasm: WasmEngine | null): RaceResult {
  const t0 = performance.now();
  const win = primeWindow(N, L, { wasm });
  const start = modSmall(N, q);
  const counts = new Float64Array(q);
  const coprime: number[] = [];
  for (let r = 0; r < q; r++) if (gcd(r, q) === 1) coprime.push(r);
  // the classic race: non-residues (mod q) vs residues; for q = 4 that is 3 vs 1, for q = 3 it is 2 vs 1
  const isSquare = new Uint8Array(q);
  for (let x = 1; x < q; x++) if (gcd(x, q) === 1) isSquare[(x * x) % q] = 1;
  const a = coprime.find((r) => !isSquare[r]) ?? coprime[coprime.length - 1];
  const b = 1;
  const samples = 400, step = Math.max(1, Math.floor(L / samples));
  const lead: RaceResult['lead'] = [];
  let ahead = 0, primes = 0, total = 0;
  for (let i = 0; i < L; i++) {
    if (win.isPrime[i]) {
      const r = (start + i) % q;
      counts[r]++; primes++;
    }
    if ((i + 1) % step === 0) {
      const d = counts[a] - counts[b];
      lead.push({ at: i + 1, lead: d }); total++; if (d > 0) ahead++;
    }
  }
  const live = coprime.map((r) => counts[r]);
  const inClasses = live.reduce((x, y) => x + y, 0);
  const e = inClasses / coprime.length;
  const chi2 = live.reduce((acc, c) => acc + (c - e) ** 2 / e, 0);
  return {
    N: N.toString(), L, q, primes, classes: coprime.map((r) => ({ r, count: counts[r] })),
    chi2, dof: coprime.length - 1, lead, a, b, leadShare: total ? ahead / total : 0, ms: performance.now() - t0,
  };
}
