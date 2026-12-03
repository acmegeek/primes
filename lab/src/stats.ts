/** Small statistics and tiny models for the graveyard chapters A6–A9 (docs/11). Pure functions, toy-sized, tested in tests/stats.test.ts. */

/** Plug-in mutual information in bits between two small integer-valued samples. */
export function mutualInfo(xs: number[], ys: number[]): number {
  const n = xs.length, joint = new Map<string, number>(), px = new Map<number, number>(), py = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    const k = `${xs[i]}|${ys[i]}`; joint.set(k, (joint.get(k) ?? 0) + 1);
    px.set(xs[i], (px.get(xs[i]) ?? 0) + 1); py.set(ys[i], (py.get(ys[i]) ?? 0) + 1);
  }
  let mi = 0;
  for (const [k, c] of joint) { const [a, b] = k.split('|').map(Number); mi += (c / n) * Math.log2((c * n) / (px.get(a)! * py.get(b)!)); }
  return Math.max(0, mi);
}
/** The permutation null of the same statistic: shuffle ys `reps` times and return the sorted MI values. */
export function miNull(xs: number[], ys: number[], rand: () => number, reps = 200): number[] {
  const out: number[] = [], y = [...ys];
  for (let r = 0; r < reps; r++) {
    for (let i = y.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [y[i], y[j]] = [y[j], y[i]]; }
    out.push(mutualInfo(xs, y));
  }
  return out.sort((a, b) => a - b);
}
export const q95 = (sorted: number[]) => sorted[Math.min(sorted.length - 1, Math.floor(0.95 * sorted.length))];

export const lead10 = (n: bigint | number): number => Number(String(n)[0]);
export const benford = (d: number) => Math.log10(1 + 1 / d);
/** Total-variation distance between two distributions on the digits 1…9 (arrays of length 9). */
export const tv = (a: number[], b: number[]) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / 2;

/** Composite flags up to `limit` (1 = composite or below 2). */
export function sieve(limit: number): Uint8Array {
  const c = new Uint8Array(limit + 1); c[0] = c[1] = 1;
  for (let i = 2; i * i <= limit; i++) if (!c[i]) for (let j = i * i; j <= limit; j += i) c[j] = 1;
  return c;
}
/** Simpson's rule for ∫ f over [a, b]. */
export function integrate(f: (t: number) => number, a: number, b: number, steps = 4000): number {
  const h = (b - a) / steps; let s = f(a) + f(b);
  for (let i = 1; i < steps; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
  return (s * h) / 3;
}
/** The twin prime constant C₂ = ∏ (1 − 1/(p − 1)²) over odd primes = 0.6601618158… */
export const TWIN_C2 = 0.6601618158468696;
/** Hardy–Littlewood: twin pairs (p, p + 2) with p in [a, b] ≈ 2C₂ ∫ dt / ln² t. */
const intLog = (f: (t: number) => number, a: number, b: number) => integrate((u) => f(Math.exp(u)) * Math.exp(u), Math.log(a), Math.log(b));   // t = eᵘ keeps Simpson accurate over many decades
export const twinPrediction = (a: number, b: number) => 2 * TWIN_C2 * intLog((t) => 1 / Math.log(t) ** 2, a, b);
/** Primes in [a, b] ≈ ∫ dt / ln t. */
export const primePrediction = (a: number, b: number) => intLog((t) => 1 / Math.log(t), a, b);

/** Collatz total stopping time of n (steps of n → n/2 or 3n + 1 until 1). */
export function collatzSteps(n: bigint): number { let s = 0; while (n !== 1n) { n = n % 2n === 0n ? n / 2n : 3n * n + 1n; s++; } return s; }
export const digitSum = (n: bigint): number => String(n).split('').reduce((s, d) => s + Number(d), 0);
/** F_n mod m by fast doubling (n a BigInt). */
export function fibMod(n: bigint, m: number): number {
  const M = BigInt(m);
  const go = (k: bigint): [bigint, bigint] => {
    if (k === 0n) return [0n, 1n];
    const [a, b] = go(k >> 1n), c = (a * ((2n * b - a + M) % M)) % M, d = (a * a + b * b) % M;
    return k & 1n ? [d, (c + d) % M] : [c, d];
  };
  return Number(go(n)[0] % M);
}

// ── a one-hidden-layer network (ReLU, sigmoid output, Adam), small enough to train in the page ────────────────────
export interface Mlp { d: number; h: number; W1: Float64Array; b1: Float64Array; W2: Float64Array; b2: number }
export function mlpInit(d: number, h: number, rand: () => number): Mlp {
  const W1 = new Float64Array(h * d).map(() => (rand() * 2 - 1) * Math.sqrt(6 / (d + h))), W2 = new Float64Array(h).map(() => (rand() * 2 - 1) * Math.sqrt(6 / (h + 1)));
  return { d, h, W1, b1: new Float64Array(h), W2, b2: 0 };
}
const forward = (m: Mlp, x: Float64Array, hid: Float64Array): number => {
  let o = m.b2;
  for (let j = 0; j < m.h; j++) { let v = m.b1[j]; const off = j * m.d; for (let i = 0; i < m.d; i++) v += m.W1[off + i] * x[i]; hid[j] = v > 0 ? v : 0; o += m.W2[j] * hid[j]; }
  return 1 / (1 + Math.exp(-o));
};
/** Mini-batch Adam on the log loss. `X` rows are inputs, `y` the 0/1 labels. */
export function mlpTrain(m: Mlp, X: Float64Array[], y: number[], rand: () => number, epochs = 80, batch = 100, lr = 0.01): void {
  const P = [m.W1, m.b1, m.W2], G = P.map((a) => new Float64Array(a.length)), M1 = P.map((a) => new Float64Array(a.length)), M2 = P.map((a) => new Float64Array(a.length));
  let gb = 0, mb1 = 0, mb2 = 0, t = 0; const hid = new Float64Array(m.h), order = X.map((_, i) => i);
  for (let e = 0; e < epochs; e++) {
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (let s = 0; s < order.length; s += batch) {
      G.forEach((g) => g.fill(0)); gb = 0; const end = Math.min(order.length, s + batch);
      for (let k = s; k < end; k++) {
        const x = X[order[k]], p = forward(m, x, hid), dz = p - y[order[k]];
        gb += dz;
        for (let j = 0; j < m.h; j++) {
          G[2][j] += dz * hid[j];
          if (hid[j] > 0) { const dj = dz * m.W2[j]; G[1][j] += dj; const off = j * m.d; for (let i = 0; i < m.d; i++) G[0][off + i] += dj * x[i]; }
        }
      }
      const n = end - s; t++;
      const c1 = 1 - 0.9 ** t, c2 = 1 - 0.999 ** t;
      P.forEach((a, q) => { for (let i = 0; i < a.length; i++) { const g = G[q][i] / n; M1[q][i] = 0.9 * M1[q][i] + 0.1 * g; M2[q][i] = 0.999 * M2[q][i] + 0.001 * g * g; a[i] -= lr * (M1[q][i] / c1) / (Math.sqrt(M2[q][i] / c2) + 1e-8); } });
      const g = gb / n; mb1 = 0.9 * mb1 + 0.1 * g; mb2 = 0.999 * mb2 + 0.001 * g * g; m.b2 -= lr * (mb1 / c1) / (Math.sqrt(mb2 / c2) + 1e-8);
    }
  }
}
export function mlpAccuracy(m: Mlp, X: Float64Array[], y: number[]): number {
  const hid = new Float64Array(m.h); let ok = 0;
  X.forEach((x, i) => { if ((forward(m, x, hid) > 0.5 ? 1 : 0) === y[i]) ok++; });
  return ok / X.length;
}
/** Plain logistic regression on the same inputs (the “linear” baseline). */
export function logisticTrain(X: Float64Array[], y: number[], epochs = 60, lr = 0.5): Float64Array {
  const d = X[0].length, w = new Float64Array(d + 1);
  for (let e = 0; e < epochs; e++) {
    const g = new Float64Array(d + 1);
    X.forEach((x, k) => { let z = w[d]; for (let i = 0; i < d; i++) z += w[i] * x[i]; const dz = 1 / (1 + Math.exp(-z)) - y[k]; for (let i = 0; i < d; i++) g[i] += dz * x[i]; g[d] += dz; });
    for (let i = 0; i <= d; i++) w[i] -= (lr * g[i]) / X.length;
  }
  return w;
}
export function logisticAccuracy(w: Float64Array, X: Float64Array[], y: number[]): number {
  const d = X[0].length; let ok = 0;
  X.forEach((x, k) => { let z = w[d]; for (let i = 0; i < d; i++) z += w[i] * x[i]; if ((z > 0 ? 1 : 0) === y[k]) ok++; });
  return ok / X.length;
}
