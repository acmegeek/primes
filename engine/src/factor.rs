//! Factoring methods for Factoring Lab (docs/09-factoring-lab-spec.md, half B).
//!
//! Everything works on u64 with u128 products, and every method reports an operation count
//! (divisions, iterations, gcds) next to its answer, so the site can chart how each method scales
//! with deterministic numbers rather than noisy timings. Toy sizes only: at most 64-bit inputs.

use crate::is_prime_u64;

#[inline]
fn mulmod(a: u64, b: u64, n: u64) -> u64 {
    ((a as u128 * b as u128) % n as u128) as u64
}

pub fn gcd(mut a: u64, mut b: u64) -> u64 {
    while b != 0 {
        let t = a % b;
        a = b;
        b = t;
    }
    a
}

/// Result of a single-factor search.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Found {
    /// A non-trivial factor, or 0 if none was found (n prime, n < 4, or the search gave up).
    pub factor: u64,
    /// Main-loop work: trial divisions, or rho iterations (tortoise steps).
    pub steps: u64,
    /// gcd evaluations (rho only).
    pub gcds: u64,
}

/// Trial division by 2, 3, then 6k ± 1 up to √n. `steps` counts divisions performed.
/// Returns the smallest prime factor, or 0 if n is prime (or n < 4).
pub fn trial_division(n: u64) -> Found {
    let mut f = Found::default();
    if n < 4 {
        return f;
    }
    for p in [2u64, 3] {
        f.steps += 1;
        if n % p == 0 {
            f.factor = p;
            return f;
        }
    }
    let mut d: u64 = 5;
    while (d as u128) * (d as u128) <= n as u128 {
        f.steps += 1;
        if n % d == 0 {
            f.factor = d;
            return f;
        }
        f.steps += 1;
        if n % (d + 2) == 0 {
            f.factor = d + 2;
            return f;
        }
        d += 6;
    }
    f
}

/// Pollard's rho with Floyd's tortoise and hare on x ↦ x² + c (mod n), one gcd per step.
/// `steps` counts tortoise steps, which is the quantity the birthday paradox predicts (~ √(πp/8)).
/// Gives up after `max_steps` and returns factor 0 (also when the cycle closes mod n: retry with another c).
pub fn pollard_rho(n: u64, c: u64, x0: u64, max_steps: u64) -> Found {
    let mut f = Found::default();
    if n < 4 {
        return f;
    }
    if n % 2 == 0 {
        f.factor = 2;
        return f;
    }
    let c = c % n;
    let step = |x: u64| {
        let s = mulmod(x, x, n) as u128 + c as u128;
        (s % n as u128) as u64
    };
    let (mut x, mut y) = (x0 % n, x0 % n);
    while f.steps < max_steps {
        x = step(x);
        y = step(step(y));
        f.steps += 1;
        let d = gcd(x.abs_diff(y), n);
        f.gcds += 1;
        if d == n {
            return f; // cycle closed mod n at the same time as mod p: failure for this c
        }
        if d > 1 {
            f.factor = d;
            return f;
        }
    }
    f
}

/// First `out.len()` terms x₀, x₁, … of x ↦ x² + c (mod n), for drawing the ρ.
pub fn rho_trace(n: u64, c: u64, x0: u64, out: &mut [u64]) {
    if n == 0 {
        return;
    }
    let c = c % n;
    let mut x = x0 % n;
    for slot in out.iter_mut() {
        *slot = x;
        x = ((mulmod(x, x, n) as u128 + c as u128) % n as u128) as u64;
    }
}

/// Complete factorization (ascending, with multiplicity): small trial division, then
/// Miller–Rabin + Pollard rho with increasing c. Returns the number of factors written
/// (at most 64, the most a u64 can have) and the total rho steps in `work`.
pub fn factorize(n: u64, out: &mut Vec<u64>, work: &mut u64) {
    out.clear();
    if n < 2 {
        return;
    }
    let mut m = n;
    for p in [2u64, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] {
        while m % p == 0 {
            out.push(p);
            m /= p;
        }
    }
    let mut stack = vec![m];
    while let Some(k) = stack.pop() {
        if k == 1 {
            continue;
        }
        if is_prime_u64(k) {
            out.push(k);
            continue;
        }
        let mut c = 1;
        loop {
            let r = pollard_rho(k, c, 2, 1 << 26);
            *work += r.steps;
            if r.factor > 1 && r.factor < k {
                stack.push(r.factor);
                stack.push(k / r.factor);
                break;
            }
            c += 1;
        }
    }
    out.sort_unstable();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn trial_division_finds_smallest_prime_factor() {
        assert_eq!(trial_division(97).factor, 0);
        assert_eq!(trial_division(91).factor, 7);
        assert_eq!(trial_division(1_000_003 * 1_000_033).factor, 1_000_003);
        assert_eq!(trial_division(4).factor, 2);
        assert_eq!(trial_division(25).factor, 5);
        assert_eq!(trial_division(49).factor, 7);
        // 6k±1 walk: about p/3 divisions to reach p
        let r = trial_division(10007 * 10009);
        assert_eq!(r.factor, 10007);
        assert!(r.steps > 10007 / 3 - 10 && r.steps < 10007 / 3 + 10, "{}", r.steps);
    }

    #[test]
    fn rho_finds_factors_and_scales_like_sqrt_p() {
        let n = 1_000_003u64 * 1_000_033;
        let r = pollard_rho(n, 1, 2, 1 << 24);
        assert!(r.factor == 1_000_003 || r.factor == 1_000_033, "{r:?}");
        // birthday bound: √(πp/8) ≈ 627 for p ≈ 10⁶; allow a wide band
        assert!(r.steps < 20_000, "{r:?}");
        // 8051 = 83 × 97 is the textbook example (c = 1, x0 = 2 → 97 after 3 steps)
        let t = pollard_rho(8051, 1, 2, 100);
        assert_eq!(t.factor, 97);
        assert_eq!(t.steps, 3);
    }

    #[test]
    fn rho_trace_matches_recurrence() {
        let mut v = [0u64; 5];
        rho_trace(8051, 1, 2, &mut v);
        assert_eq!(v, [2, 5, 26, 677, 7474]);
    }

    #[test]
    fn factorize_multiplies_back() {
        let mut out = Vec::new();
        let mut work = 0;
        let mut x: u64 = 0x2545F4914F6CDD1D;
        for _ in 0..2000 {
            x ^= x << 13;
            x ^= x >> 7;
            x ^= x << 17;
            let n = x >> (x % 40);
            factorize(n, &mut out, &mut work);
            if n < 2 {
                assert!(out.is_empty());
                continue;
            }
            assert_eq!(out.iter().product::<u64>(), n, "{n}");
            assert!(out.iter().all(|&p| is_prime_u64(p)), "{n} {out:?}");
        }
        factorize((1u64 << 61) - 1, &mut out, &mut work);
        assert_eq!(out, vec![(1u64 << 61) - 1]);
        factorize(4_294_967_291u64 * 4_294_967_279, &mut out, &mut work);
        assert_eq!(out, vec![4_294_967_279, 4_294_967_291]);
    }
}
