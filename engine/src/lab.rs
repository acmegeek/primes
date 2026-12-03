//! Factoring Lab's later chapters (feature "lab"; the GitHub Pages engine is built without it).
//! Pollard's p − 1, Fermat's method, Lenstra's ECM and smooth-number counts. Every method returns
//! an operation count next to its answer so the site can chart growth with exact numbers.
//! Toy sizes only: inputs below 2^64, products in u128.

use crate::factor::gcd;

#[inline]
fn mulmod(a: u64, b: u64, n: u64) -> u64 {
    ((a as u128 * b as u128) % n as u128) as u64
}

fn powmod(mut a: u64, mut e: u64, n: u64, muls: &mut u64) -> u64 {
    let mut r = 1 % n;
    a %= n;
    while e > 0 {
        if e & 1 == 1 {
            r = mulmod(r, a, n);
            *muls += 1;
        }
        e >>= 1;
        if e > 0 {
            a = mulmod(a, a, n);
            *muls += 1;
        }
    }
    r
}

/// Primes up to `b` (simple sieve; b is at most a few million here).
pub fn primes_upto(b: u64) -> Vec<u64> {
    let b = b as usize;
    if b < 2 {
        return Vec::new();
    }
    let mut comp = vec![false; b + 1];
    let mut out = Vec::new();
    for i in 2..=b {
        if !comp[i] {
            out.push(i as u64);
            let mut j = i * i;
            while j <= b {
                comp[j] = true;
                j += i;
            }
        }
    }
    out
}

fn prime_power_upto(q: u64, b: u64) -> u64 {
    let mut qk = q;
    while qk <= b / q {
        qk *= q;
    }
    qk
}

/// Pollard's p − 1, stage 1 with bound `b1`, base `a`. Returns (factor or 0, modular multiplications).
/// A gcd after every prime keeps the demo exact (no backtracking needed).
pub fn pm1(n: u64, b1: u64, a: u64) -> (u64, u64) {
    let mut muls = 0;
    if n < 4 {
        return (0, 0);
    }
    if n % 2 == 0 {
        return (2, 0);
    }
    let mut x = a % n;
    for q in primes_upto(b1) {
        x = powmod(x, prime_power_upto(q, b1), n, &mut muls);
        let g = gcd(if x == 0 { n - 1 } else { x - 1 }, n);
        if g == n {
            return (0, muls);
        }
        if g > 1 {
            return (g, muls);
        }
    }
    (0, muls)
}

fn isqrt(n: u128) -> u128 {
    let mut r = (n as f64).sqrt() as u128;
    while r * r > n {
        r -= 1;
    }
    while (r + 1) * (r + 1) <= n {
        r += 1;
    }
    r
}

/// Fermat's method: a from ⌈√n⌉ upward until a² − n is a square. Returns (factor or 0, steps).
pub fn fermat(n: u64, max_steps: u64) -> (u64, u64) {
    if n < 4 {
        return (0, 0);
    }
    if n % 2 == 0 {
        return (2, 0);
    }
    let n2 = n as u128;
    let mut a = isqrt(n2);
    if a * a < n2 {
        a += 1;
    }
    let mut steps = 0;
    while steps < max_steps {
        steps += 1;
        let b2 = a * a - n2;
        let b = isqrt(b2);
        if b * b == b2 {
            let f = (a - b) as u64;
            return if f > 1 { (f, steps) } else { (0, steps) };
        }
        a += 1;
    }
    (0, steps)
}

/// x⁻¹ mod n, or Err(gcd(x, n)) when x is not invertible (that gcd is how ECM finds factors).
fn inv(x: u64, n: u64) -> Result<u64, u64> {
    let (mut r0, mut r1) = (n as i128, (x % n) as i128);
    let (mut t0, mut t1) = (0i128, 1i128);
    while r1 != 0 {
        let q = r0 / r1;
        (r0, r1) = (r1, r0 - q * r1);
        (t0, t1) = (t1, t0 - q * t1);
    }
    if r0 != 1 {
        return Err(r0 as u64);
    }
    Ok(t0.rem_euclid(n as i128) as u64)
}

#[derive(Clone, Copy)]
enum P {
    Inf,
    A(u64, u64),
}

fn sub(a: u64, b: u64, n: u64) -> u64 {
    if a >= b { a - b } else { n - (b - a) }
}

/// Point addition on y² = x³ + ax + b over Z/n. Err(g) carries a gcd that blocked an inversion.
fn add(p: P, q: P, a: u64, n: u64, ops: &mut u64) -> Result<P, u64> {
    *ops += 1;
    match (p, q) {
        (P::Inf, _) => Ok(q),
        (_, P::Inf) => Ok(p),
        (P::A(x1, y1), P::A(x2, y2)) => {
            let l = if x1 == x2 {
                if (y1 + y2) % n == 0 {
                    return Ok(P::Inf);
                }
                let num = (mulmod(3, mulmod(x1, x1, n), n) + a) % n;
                mulmod(num, inv(mulmod(2, y1, n), n)?, n)
            } else {
                mulmod(sub(y2, y1, n), inv(sub(x2, x1, n), n)?, n)
            };
            let x3 = sub(sub(mulmod(l, l, n), x1, n), x2, n);
            let y3 = sub(mulmod(l, sub(x1, x3, n), n), y1, n);
            Ok(P::A(x3, y3))
        }
    }
}

fn mul(mut k: u64, p: P, a: u64, n: u64, ops: &mut u64) -> Result<P, u64> {
    let (mut r, mut q) = (P::Inf, p);
    while k > 0 {
        if k & 1 == 1 {
            r = add(r, q, a, n, ops)?;
        }
        k >>= 1;
        if k > 0 {
            q = add(q, q, a, n, ops)?;
        }
    }
    Ok(r)
}

fn lcg(s: &mut u64) -> u64 {
    *s = s.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
    *s >> 11
}

/// Lenstra's ECM, stage 1 with bound `b1`, up to `max_curves` random curves.
/// Returns (factor or 0, curves tried, point operations).
pub fn ecm(n: u64, b1: u64, max_curves: u64, seed: u64) -> (u64, u64, u64) {
    let mut ops = 0;
    if n < 4 {
        return (0, 0, 0);
    }
    for p in [2u64, 3] {
        if n % p == 0 {
            return (p, 0, 0);
        }
    }
    let primes = primes_upto(b1);
    let mut s = seed ^ 0x9e37_79b9_7f4a_7c15;
    for curve in 1..=max_curves {
        let (x, y, a) = (lcg(&mut s) % n, lcg(&mut s) % n, lcg(&mut s) % n);
        let mut pt = P::A(x, y);
        for &q in &primes {
            match mul(prime_power_upto(q, b1), pt, a, n, &mut ops) {
                Ok(P::Inf) => break,
                Ok(r) => pt = r,
                Err(g) => {
                    if g > 1 && g < n {
                        return (g, curve, ops);
                    }
                    break;
                }
            }
        }
    }
    (0, max_curves, ops)
}

/// How many of start, start+1, …, start+len−1 are b-smooth (every prime factor ≤ b). start ≥ 1.
pub fn smooth_count(start: u64, len: u32, b: u64) -> u32 {
    let mut rem: Vec<u64> = (0..len as u64).map(|i| start + i).collect();
    for p in primes_upto(b) {
        let first = start.div_ceil(p) * p;
        let mut m = first;
        while m < start + len as u64 {
            let r = &mut rem[(m - start) as usize];
            while *r % p == 0 {
                *r /= p;
            }
            m += p;
        }
    }
    rem.iter().filter(|&&r| r == 1).count() as u32
}

// ------------------------------------------------------------------------ C ABI

/// # Safety
/// `out` must point to 2 writable u64 slots.
#[no_mangle]
pub unsafe extern "C" fn pe_pm1(n: u64, b1: u64, a: u64, out: *mut u64) {
    let (f, m) = pm1(n, b1, a);
    let s = std::slice::from_raw_parts_mut(out, 2);
    s[0] = f;
    s[1] = m;
}

/// # Safety
/// `out` must point to 2 writable u64 slots.
#[no_mangle]
pub unsafe extern "C" fn pe_fermat(n: u64, max_steps: u64, out: *mut u64) {
    let (f, k) = fermat(n, max_steps);
    let s = std::slice::from_raw_parts_mut(out, 2);
    s[0] = f;
    s[1] = k;
}

/// # Safety
/// `out` must point to 3 writable u64 slots.
#[no_mangle]
pub unsafe extern "C" fn pe_ecm(n: u64, b1: u64, max_curves: u64, seed: u64, out: *mut u64) {
    let (f, c, o) = ecm(n, b1, max_curves, seed);
    let s = std::slice::from_raw_parts_mut(out, 3);
    s[0] = f;
    s[1] = c;
    s[2] = o;
}

#[no_mangle]
pub extern "C" fn pe_smooth_count(start: u64, len: u32, b: u64) -> u32 {
    smooth_count(start.max(1), len, b)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pm1_finds_smooth_p() {
        let p = 1009u64; // p − 1 = 1008 = 2^4 · 3^2 · 7
        let q = 1_000_003u64; // q − 1 = 2 · 3 · 166667 (not smooth)
        assert_eq!(pm1(p * q, 20, 2).0, p);
        assert_eq!(pm1(p * q, 5, 2).0, 0);
    }

    #[test]
    fn fermat_close_and_far() {
        assert_eq!(fermat(1_000_003 * 1_000_033, 10), (1_000_003, 1));
        assert_eq!(fermat(101 * 1_000_003, 100).0, 0);
    }

    #[test]
    fn ecm_finds_factor() {
        let n = 1_000_003u64 * 4_294_967_291u64;
        let (f, _, _) = ecm(n, 2000, 200, 1);
        assert!(f == 1_000_003 || f == 4_294_967_291, "{f}");
    }

    #[test]
    fn smooth_counts() {
        // 7-smooth numbers in 1..=30: 1,2,3,4,5,6,7,8,9,10,12,14,15,16,18,20,21,24,25,27,28,30 = 22
        assert_eq!(smooth_count(1, 30, 7), 22);
    }
}
