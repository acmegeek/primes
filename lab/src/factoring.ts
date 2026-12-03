/** Factoring methods from the Rust engine (engine/src/factor.rs), plus the pure helpers the
 *  chapters use: seeded toy semiprimes, ρ-shape analysis and log-log slope fits.
 *  Everything here is toy-sized (≤ 64-bit) and runs in the reader's browser. */

interface Exports {
  memory: WebAssembly.Memory;
  pe_alloc(len: number): number;
  pe_free(ptr: number, len: number): void;
  pe_is_prime(n: bigint): number;
  pe_trial(n: bigint, out: number): void;
  pe_rho(n: bigint, c: bigint, x0: bigint, maxSteps: bigint, out: number): void;
  pe_rho_trace(n: bigint, c: bigint, x0: bigint, len: number, out: number): void;
  pe_factorize(n: bigint, out: number): number;
  // lab build only (feature "lab", lab/src/wasm/lab_engine.wasm)
  pe_pm1?(n: bigint, b1: bigint, a: bigint, out: number): void;
  pe_fermat?(n: bigint, maxSteps: bigint, out: number): void;
  pe_ecm?(n: bigint, b1: bigint, maxCurves: bigint, seed: bigint, out: number): void;
  pe_smooth_count?(start: bigint, len: number, b: bigint): number;
  pe_prime_window(start: bigint, len: number, out: number): number;
}

export interface Found { factor: bigint; steps: number; gcds?: number }

export interface FactorEngine {
  isPrime(n: bigint): boolean;
  /** Smallest prime factor by trial division (0n if n is prime or < 4), with divisions performed. */
  trial(n: bigint): Found;
  /** Pollard's rho with Floyd cycle detection on x ↦ x² + c. factor 0n = gave up or cycle closed mod n. */
  rho(n: bigint, c?: bigint, x0?: bigint, maxSteps?: number): Found;
  /** x₀ … x_{len−1} of x ↦ x² + c (mod n). */
  rhoTrace(n: bigint, c: bigint, x0: bigint, len: number): bigint[];
  /** Prime factors in ascending order, and the rho steps it took. */
  factorize(n: bigint): { factors: bigint[]; rhoSteps: number };
  /** Pollard's p − 1, stage 1 with bound b1: factor (0n = none) and modular multiplications. */
  pm1(n: bigint, b1: number, a?: bigint): Found;
  /** Fermat's method from ⌈√n⌉ upward: factor (0n = gave up) and steps. */
  fermat(n: bigint, maxSteps?: number): Found;
  /** Lenstra ECM stage 1: factor (0n = none), curves tried, point operations (in `steps`). */
  ecm(n: bigint, b1: number, maxCurves: number, seed?: number): Found & { curves: number };
  /** How many integers in [start, start + len) are b-smooth. */
  smoothCount(start: bigint, len: number, b: number): number;
  /** Primes in [start, start + len) (exact sieve or deterministic Miller–Rabin). */
  primesIn(start: bigint, len: number): bigint[];
}

const U64 = (1n << 64n) - 1n;
const need = (f: unknown) => { if (typeof f !== 'function') throw new Error('this method needs the lab engine (lab/src/wasm/lab_engine.wasm)'); };
const checkU64 = (n: bigint) => { if (n < 0n || n > U64) throw new RangeError('Factoring Lab works on toy numbers below 2^64'); };

export async function loadFactorEngine(source: BufferSource | WebAssembly.Module | Promise<Response> | Response): Promise<FactorEngine> {
  let instance: WebAssembly.Instance;
  if (source instanceof WebAssembly.Module) instance = await WebAssembly.instantiate(source, {});
  else if (source instanceof ArrayBuffer || ArrayBuffer.isView(source)) instance = (await WebAssembly.instantiate(source as BufferSource, {})).instance;
  else instance = (await WebAssembly.instantiate(await (await source).arrayBuffer(), {})).instance;
  const ex = instance.exports as unknown as Exports;

  /** Run f with `slots` 8-byte-aligned u64 slots of scratch memory. */
  const withSlots = <T>(slots: number, f: (ptr: number, read: () => BigUint64Array) => T): T => {
    const bytes = slots * 8 + 8;
    const raw = ex.pe_alloc(bytes);
    const ptr = (raw + 7) & ~7;
    try { return f(ptr, () => new BigUint64Array(ex.memory.buffer, ptr, slots)); } finally { ex.pe_free(raw, bytes); }
  };

  return {
    isPrime: (n) => { checkU64(n); return ex.pe_is_prime(n) === 1; },
    trial(n) {
      checkU64(n);
      return withSlots(2, (ptr, read) => { ex.pe_trial(n, ptr); const s = read(); return { factor: s[0], steps: Number(s[1]) }; });
    },
    rho(n, c = 1n, x0 = 2n, maxSteps = 1 << 26) {
      checkU64(n);
      return withSlots(3, (ptr, read) => {
        ex.pe_rho(n, c, x0, BigInt(maxSteps), ptr);
        const s = read();
        return { factor: s[0], steps: Number(s[1]), gcds: Number(s[2]) };
      });
    },
    rhoTrace(n, c, x0, len) {
      checkU64(n);
      return withSlots(len, (ptr, read) => { ex.pe_rho_trace(n, c, x0, len, ptr); return Array.from(read()); });
    },
    pm1(n, b1, a = 2n) {
      checkU64(n); need(ex.pe_pm1);
      return withSlots(2, (ptr, read) => { ex.pe_pm1!(n, BigInt(b1), a, ptr); const s = read(); return { factor: s[0], steps: Number(s[1]) }; });
    },
    fermat(n, maxSteps = 1 << 24) {
      checkU64(n); need(ex.pe_fermat);
      return withSlots(2, (ptr, read) => { ex.pe_fermat!(n, BigInt(maxSteps), ptr); const s = read(); return { factor: s[0], steps: Number(s[1]) }; });
    },
    ecm(n, b1, maxCurves, seed = 1) {
      checkU64(n); need(ex.pe_ecm);
      return withSlots(3, (ptr, read) => { ex.pe_ecm!(n, BigInt(b1), BigInt(maxCurves), BigInt(seed), ptr); const s = read(); return { factor: s[0], curves: Number(s[1]), steps: Number(s[2]) }; });
    },
    smoothCount(start, len, b) { need(ex.pe_smooth_count); return ex.pe_smooth_count!(start, len, BigInt(b)); },
    primesIn(start, len) {
      const raw = ex.pe_alloc(len);
      try {
        if (ex.pe_prime_window(start, len, raw) === 0xffffffff) throw new RangeError('prime window out of range');
        const flags = new Uint8Array(ex.memory.buffer, raw, len);
        const out: bigint[] = [];
        for (let i = 0; i < len; i++) if (flags[i]) out.push(start + BigInt(i));
        return out;
      } finally { ex.pe_free(raw, len); }
    },
    factorize(n) {
      checkU64(n);
      return withSlots(65, (ptr, read) => {
        const k = ex.pe_factorize(n, ptr);
        const s = read();
        return { factors: Array.from(s.subarray(0, k)), rhoSteps: Number(s[64]) };
      });
    },
  };
}

// ------------------------------------------------------------------ pure helpers (unit-tested)

/** Small seeded PRNG (mulberry32) so every toy number and chart is reproducible from its seed. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random prime with exactly `bits` bits (2 ≤ bits ≤ 32). */
export function randomPrime(bits: number, rand: () => number, isPrime: (n: bigint) => boolean): bigint {
  if (bits < 2 || bits > 32) throw new RangeError('toy primes are 2–32 bits');
  const lo = 2 ** (bits - 1), span = 2 ** (bits - 1);
  for (;;) {
    let k = Math.floor(lo + rand() * span);
    if (k % 2 === 0) k += 1;           // odd candidates only (no bitwise ops: they are 32-bit)
    if (k >= lo * 2) continue;
    const n = BigInt(k);
    if (isPrime(n)) return n;
  }
}

/** A toy semiprime N = p·q whose smaller factor p has `bits` bits and q has `bits + gap` bits. */
export function toySemiprime(bits: number, rand: () => number, isPrime: (n: bigint) => boolean, gap = 2): { n: bigint; p: bigint; q: bigint } {
  const p = randomPrime(bits, rand, isPrime);
  let q = randomPrime(Math.min(32, bits + gap), rand, isPrime);
  while (q === p) q = randomPrime(Math.min(32, bits + gap), rand, isPrime);
  const [a, b] = p < q ? [p, q] : [q, p];
  return { n: a * b, p: a, q: b };
}

/** Shape of the ρ: the sequence mod p enters a cycle after a tail of μ terms; the cycle has λ terms. */
export function rhoShape(xsModP: Array<bigint | number>): { mu: number; lambda: number } | null {
  const first = new Map<string, number>();
  for (let i = 0; i < xsModP.length; i++) {
    const k = String(xsModP[i]);
    const j = first.get(k);
    if (j !== undefined) return { mu: j, lambda: i - j };
    first.set(k, i);
  }
  return null;
}

/** Least-squares slope and intercept of log10(y) against log10(x). */
export function logSlope(points: Array<{ x: number; y: number }>): { slope: number; intercept: number } {
  const pts = points.filter((p) => p.x > 0 && p.y > 0).map((p) => [Math.log10(p.x), Math.log10(p.y)] as const);
  const n = pts.length;
  if (n < 2) return { slope: NaN, intercept: NaN };
  const mx = pts.reduce((s, [x]) => s + x, 0) / n, my = pts.reduce((s, [, y]) => s + y, 0) / n;
  let sxy = 0, sxx = 0;
  for (const [x, y] of pts) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; }
  const slope = sxy / sxx;
  return { slope, intercept: my - slope * mx };
}

/** Median of a non-empty list. */
export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
