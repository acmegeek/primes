/** Small number-theory helpers on JS numbers (safe for n < 2^53). */

export function gcd(a: number, b: number): number {
  a = Math.abs(a); b = Math.abs(b);
  while (b) { const t = a % b; a = b; b = t; }
  return a;
}

/** Smallest prime factor of n >= 2 by trial division (fine for the small n we use it on). */
export function smallestPrimeFactor(n: number): number {
  if (n < 2) return 0;
  if (n % 2 === 0) return 2;
  if (n % 3 === 0) return 3;
  for (let d = 5; d * d <= n; d += 6) {
    if (n % d === 0) return d;
    if (n % (d + 2) === 0) return d + 2;
  }
  return n;
}

export function factorSmall(n: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  let m = n;
  while (m > 1) {
    const p = smallestPrimeFactor(m);
    let e = 0;
    while (m % p === 0) { m /= p; e++; }
    out.push([p, e]);
  }
  return out;
}

const phiCache = new Map<number, number>();
export function eulerPhi(n: number): number {
  const hit = phiCache.get(n);
  if (hit !== undefined) return hit;
  let r = n;
  for (const [p] of factorSmall(n)) r -= r / p;
  phiCache.set(n, r);
  return r;
}

/** Natural log of a (possibly huge) non-negative bigint. */
export function lnBig(n: bigint): number {
  if (n <= 0n) return 0;
  if (n < 1n << 53n) return Math.log(Number(n));
  const s = n.toString(10);
  const head = Number(s.slice(0, 16));
  return Math.log(head) + (s.length - 16) * Math.LN10;
}

/** n mod m for bigint n and small positive number m, returned as a number. */
export function modSmall(n: bigint, m: number): number {
  if (n >= 0n && n < 1n << 53n) return Number(n) % m;
  return Number(((n % BigInt(m)) + BigInt(m)) % BigInt(m));
}

export function formatFactorization(f: Array<[bigint | number, number]>): string {
  if (f.length === 0) return '1';
  return f.map(([p, e]) => (e > 1 ? `${p}${superscript(e)}` : `${p}`)).join(' × ');
}

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
export function superscript(n: number): string {
  return String(n).split('').map((c) => SUP[c] ?? c).join('');
}

/** Parse user input such as "1e18", "2^127-1", "10**12+39", "1_000_000". */
export function parseBigIntExpr(input: string): bigint {
  const s = input.trim().replace(/[_,\s]/g, '');
  if (!s) throw new Error('Enter a whole number, e.g. 1, 1e12 or 2^61-1');
  if (!/^[0-9eE^*+\-()]+$/.test(s)) throw new Error('Use digits with optional e, ^, +, - (e.g. 1e15+37)');
  let i = 0;
  const peek = () => s[i];
  const num = (): bigint => {
    if (peek() === '(') { i++; const v = expr(); if (s[i++] !== ')') throw new Error('Unbalanced parentheses'); return v; }
    const m = /^[0-9]+/.exec(s.slice(i));
    if (!m) throw new Error(`Unexpected "${s.slice(i, i + 4)}"`);
    i += m[0].length;
    let v = BigInt(m[0]);
    if (peek() === 'e' || peek() === 'E') {
      i++;
      const e = /^[0-9]+/.exec(s.slice(i));
      if (!e) throw new Error('Exponent after e must be a whole number');
      i += e[0].length;
      v *= 10n ** BigInt(e[0]);
    }
    return v;
  };
  const pow = (): bigint => {
    const b = num();
    if (peek() === '^' || (peek() === '*' && s[i + 1] === '*')) {
      i += peek() === '^' ? 1 : 2;
      const e = pow();
      if (e > 100000n) throw new Error('Exponent too large');
      return b ** e;
    }
    return b;
  };
  const term = (): bigint => {
    let v = pow();
    while (peek() === '*' && s[i + 1] !== '*') { i++; v *= pow(); }
    return v;
  };
  const expr = (): bigint => {
    let v = term();
    while (peek() === '+' || peek() === '-') {
      const op = s[i++];
      const t = term();
      v = op === '+' ? v + t : v - t;
    }
    return v;
  };
  const v = expr();
  if (i !== s.length) throw new Error(`Unexpected "${s.slice(i, i + 4)}"`);
  return v;
}
