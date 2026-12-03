/** Arbitrary-precision primality (Miller–Rabin) and factorization (trial division + Pollard–Brent rho). */

const SMALL_PRIMES: number[] = (() => {
  const lim = 10000; const s = new Uint8Array(lim + 1); const out: number[] = [];
  for (let i = 2; i <= lim; i++) { if (!s[i]) { out.push(i); for (let j = i * i; j <= lim; j += i) s[j] = 1; } }
  return out;
})();

/** Miller–Rabin with the first 13 prime bases is deterministic below this bound. */
export const MR_DETERMINISTIC_BOUND = 3317044064679887385961981n;
const BASES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n];
const EXTRA_BASES = [43n, 47n, 53n, 59n, 61n, 67n, 71n, 73n, 79n, 83n, 89n, 97n];

export function modPow(b: bigint, e: bigint, m: bigint): bigint {
  let r = 1n; b %= m;
  while (e > 0n) {
    if (e & 1n) r = (r * b) % m;
    b = (b * b) % m;
    e >>= 1n;
  }
  return r;
}

export interface PrimalityResult { prime: boolean; certain: boolean }

export function isPrimeBig(n: bigint): PrimalityResult {
  if (n < 2n) return { prime: false, certain: true };
  for (const p of SMALL_PRIMES) {
    const bp = BigInt(p);
    if (n === bp) return { prime: true, certain: true };
    if (n % bp === 0n) return { prime: false, certain: true };
    if (bp * bp > n) return { prime: true, certain: true };
    if (p > 200) break;
  }
  let d = n - 1n; let s = 0;
  while ((d & 1n) === 0n) { d >>= 1n; s++; }
  const bases = n < MR_DETERMINISTIC_BOUND ? BASES : [...BASES, ...EXTRA_BASES];
  outer: for (const a of bases) {
    if (a % n === 0n) continue;
    let x = modPow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    for (let r = 1; r < s; r++) {
      x = (x * x) % n;
      if (x === n - 1n) continue outer;
    }
    return { prime: false, certain: true };
  }
  return { prime: true, certain: n < MR_DETERMINISTIC_BOUND };
}

function absBig(a: bigint) { return a < 0n ? -a : a; }
function gcdBig(a: bigint, b: bigint): bigint { a = absBig(a); b = absBig(b); while (b) { [a, b] = [b, a % b]; } return a; }

/** Pollard–Brent rho; returns a non-trivial factor or null if the budget runs out. */
function brent(n: bigint, deadline: number): bigint | null {
  if ((n & 1n) === 0n) return 2n;
  for (let c = 1n; c < 64n; c++) {
    let y = 2n + c, r = 1n, q = 1n, g = 1n, x = 0n, ys = 0n;
    const m = 128n;
    const f = (v: bigint) => (v * v + c) % n;
    while (g === 1n) {
      x = y;
      for (let i = 0n; i < r; i++) y = f(y);
      let k = 0n;
      while (k < r && g === 1n) {
        ys = y;
        const lim = m < r - k ? m : r - k;
        for (let i = 0n; i < lim; i++) { y = f(y); q = (q * absBig(x - y)) % n; }
        g = gcdBig(q, n);
        k += m;
      }
      r <<= 1n;
      if (Date.now() > deadline) return null;
    }
    if (g === n) {
      do { ys = f(ys); g = gcdBig(absBig(x - ys), n); } while (g === 1n);
    }
    if (g !== n) return g;
  }
  return null;
}

export interface Factorization {
  n: bigint;
  /** prime factors with exponents, ascending */
  factors: Array<[bigint, number]>;
  /** composite cofactor that could not be split within the time budget */
  unfactored: bigint | null;
  /** true if every reported prime is proven (below the deterministic MR bound) */
  certain: boolean;
}

export function factorize(n: bigint, budgetMs = 1500): Factorization {
  const res: Factorization = { n, factors: [], unfactored: null, certain: true };
  if (n < 2n) return res;
  const map = new Map<bigint, number>();
  const add = (p: bigint) => map.set(p, (map.get(p) ?? 0) + 1);
  let m = n;
  for (const p of SMALL_PRIMES) {
    const bp = BigInt(p);
    if (bp * bp > m) break;
    while (m % bp === 0n) { add(bp); m /= bp; }
  }
  const deadline = Date.now() + budgetMs;
  const stack: bigint[] = m > 1n ? [m] : [];
  const leftovers: bigint[] = [];
  while (stack.length) {
    const v = stack.pop()!;
    if (v === 1n) continue;
    const pr = isPrimeBig(v);
    if (pr.prime) { add(v); if (!pr.certain) res.certain = false; continue; }
    const d = brent(v, deadline);
    if (d === null) { leftovers.push(v); continue; }
    stack.push(d, v / d);
  }
  res.factors = [...map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (leftovers.length) res.unfactored = leftovers.reduce((a, b) => a * b, 1n);
  return res;
}

export function nextPrime(n: bigint): bigint {
  let c = n < 2n ? 2n : n + 1n;
  if (c > 2n && (c & 1n) === 0n) c++;
  while (!isPrimeBig(c).prime) c += c === 2n ? 1n : 2n;
  return c;
}

export function prevPrime(n: bigint): bigint | null {
  if (n <= 2n) return null;
  let c = n - 1n;
  if (c > 2n && (c & 1n) === 0n) c--;
  while (c >= 2n && !isPrimeBig(c).prime) c -= c === 3n ? 1n : 2n;
  return c >= 2n ? c : null;
}
