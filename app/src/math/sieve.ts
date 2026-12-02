/**
 * Prime windows: primality (and smallest prime factor) for every integer in [start, start + length).
 *
 *  - exact:    segmented Sieve of Eratosthenes with base primes up to sqrt(end)   (end <= EXACT_LIMIT)
 *  - presieve: remove multiples of primes <= PRESIEVE_LIMIT, then Miller–Rabin (BigInt) on survivors
 *
 * Two engines with one interface: Rust compiled to WebAssembly (engine/, used below 2^64 when loaded)
 * and this TypeScript fallback.
 */
import { isPrimeBig } from './factor';
import { U64_MAX, type WasmEngine } from './wasm';

export const EXACT_LIMIT = 4n * 10n ** 14n;         // sqrt = 2e7 base primes -> ~20 MB, ~150 ms once
export const PRESIEVE_LIMIT = 1 << 17;              // 131072
export const MAX_WINDOW_EXACT = 120_000_000;
export const MAX_WINDOW_PRESIEVE = 3_000_000;
export const MAX_WINDOW_PRESIEVE_WASM = 20_000_000;
/** smallest-prime-factor tracking limit (larger factors are reported as 'above the limit') */
export const SPF_LIMIT = 1 << 16;

let baseCache: { limit: number; primes: Uint32Array } | null = null;

/** All primes <= limit (cached; grows on demand). */
export function basePrimes(limit: number): Uint32Array {
  if (baseCache && baseCache.limit >= limit) {
    let hi = baseCache.primes.length;
    // binary search for count of primes <= limit
    let lo = 0;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (baseCache.primes[mid] <= limit) lo = mid + 1; else hi = mid; }
    return baseCache.primes.subarray(0, lo);
  }
  const n = Math.max(limit, 1000);
  const comp = new Uint8Array(n + 1);
  let count = 0;
  for (let i = 2; i <= n; i++) {
    if (!comp[i]) { count++; if (i * i <= n) for (let j = i * i; j <= n; j += i) comp[j] = 1; }
  }
  const primes = new Uint32Array(count);
  for (let i = 2, k = 0; i <= n; i++) if (!comp[i]) primes[k++] = i;
  baseCache = { limit: n, primes };
  return basePrimes(limit);
}

export interface PrimeWindow {
  start: bigint;
  length: number;
  /** 1 if start+i is prime */
  isPrime: Uint8Array;
  /** smallest prime factor of start+i if it is <= spfLimit, else 0 (0 also for primes, 0 and 1). Empty unless requested. */
  spf: Uint32Array;
  spfLimit: number;
  method: 'exact' | 'presieve+miller-rabin';
  engine: 'wasm' | 'js';
  /** true if every primality answer is proven */
  certain: boolean;
  ms: number;
}

export interface WindowOptions {
  /** compute smallest prime factors as well (number layouts need them; the triangle does not) */
  spf?: boolean;
  /** Rust/WASM engine; used for windows below 2^64 when present */
  wasm?: WasmEngine | null;
  onProgress?: (f: number) => void;
}

function isqrtBig(n: bigint): bigint {
  if (n < 2n) return n;
  let x = BigInt(Math.floor(Math.sqrt(Number(n))));
  while (x * x > n) x--;
  while ((x + 1n) * (x + 1n) <= n) x++;
  return x;
}

export function primeWindow(start: bigint, length: number, opts: WindowOptions | ((f: number) => void) = {}): PrimeWindow {
  const o: WindowOptions = typeof opts === 'function' ? { onProgress: opts, spf: true } : opts;
  const t0 = performance.now();
  if (start < 0n) throw new Error('Start must be >= 0');
  const end = start + BigInt(length);                 // exclusive
  const exact = end <= EXACT_LIMIT;
  if (exact && length > MAX_WINDOW_EXACT) throw new Error(`Window too large (${length.toLocaleString()} integers; max ${MAX_WINDOW_EXACT.toLocaleString()})`);
  const wasmOk = !!o.wasm && end <= U64_MAX;
  const maxPresieve = wasmOk ? MAX_WINDOW_PRESIEVE_WASM : MAX_WINDOW_PRESIEVE;
  if (!exact && length > maxPresieve) throw new Error(`Above ${EXACT_LIMIT.toLocaleString()} each survivor needs a Miller–Rabin test; keep the window under ${maxPresieve.toLocaleString()} integers`);
  const sieveLimit = exact ? Number(isqrtBig(end)) : PRESIEVE_LIMIT;
  const spfLimit = Math.min(sieveLimit, SPF_LIMIT);

  if (wasmOk) {
    const { isPrime } = o.wasm!.primeWindow(start, length);
    const spf = o.spf ? o.wasm!.spfWindow(start, length, spfLimit) : new Uint32Array(0);
    return { start, length, isPrime, spf, spfLimit, method: exact ? 'exact' : 'presieve+miller-rabin', engine: 'wasm', certain: true, ms: performance.now() - t0 };
  }

  const primes = basePrimes(Math.max(2, sieveLimit));
  const isPrime = new Uint8Array(length).fill(1);
  const spf = o.spf ? new Uint32Array(length) : new Uint32Array(0);
  const safe = end < 1n << 53n;
  const s = safe ? Number(start) : 0;
  for (let i = 0; i < length && start + BigInt(i) < 2n; i++) isPrime[i] = 0; // 0 and 1

  const np = primes.length;
  for (let k = 0; k < np; k++) {
    const p = primes[k];
    // first multiple of p in the window that is >= p*p (smaller multiples have a smaller factor)
    let first: number;
    if (safe) {
      const lo = Math.max(s, p * p);
      first = Math.ceil(lo / p) * p - s;
    } else {
      const rem = Number(start % BigInt(p));
      first = rem === 0 ? 0 : p - rem;
    }
    if (first >= length) { if (safe && p * p >= s + length) break; continue; }
    if (o.spf && p <= spfLimit) {
      for (let i = first; i < length; i += p) {
        if (isPrime[i]) { isPrime[i] = 0; spf[i] = p; }
        else if (spf[i] === 0) spf[i] = p;
      }
    } else if (p === 2) {
      for (let i = first; i < length; i += 2) isPrime[i] = 0;
    } else {
      // only odd multiples matter once 2 is done: step 2p from the first odd multiple
      const firstOdd = safe ? ((s + first) % 2 === 0 ? first + p : first) : first;
      const step = safe ? 2 * p : p;
      for (let i = firstOdd; i < length; i += step) isPrime[i] = 0;
    }
    if (o.onProgress && (k & 4095) === 0) o.onProgress(0.5 * k / np);
  }

  let certain = true;
  if (!exact) {
    for (let i = 0; i < length; i++) {
      if (!isPrime[i]) continue;
      const r = isPrimeBig(start + BigInt(i));
      if (!r.prime) isPrime[i] = 0;
      else if (!r.certain) certain = false;
      if (o.onProgress && (i & 16383) === 0) o.onProgress(0.5 + 0.5 * i / length);
    }
  }
  return { start, length, isPrime, spf, spfLimit, method: exact ? 'exact' : 'presieve+miller-rabin', engine: 'js', certain, ms: performance.now() - t0 };
}
