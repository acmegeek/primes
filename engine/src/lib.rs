//! Prime windows for Parallax Primes.
//!
//! Exposes a tiny C ABI (no wasm-bindgen) so the same code runs as WebAssembly in the browser
//! worker and natively in `cargo test`:
//!
//! * `pe_alloc(len) / pe_free(ptr, len)`: buffers the JS side reads and writes.
//! * `pe_prime_window(start, len, out)`: writes 1/0 primality for start..start+len into `out`,
//!   returns the prime count. Exact segmented sieve when sqrt(end) <= EXACT_SQRT_MAX, otherwise a
//!   small-prime presieve followed by deterministic 64-bit Miller-Rabin. Returns u32::MAX on error.
//! * `pe_spf_window(start, len, limit, out)`: smallest prime factor <= limit (0 if none / prime).
//! * `pe_is_prime(n)`: deterministic Miller-Rabin for any u64.

use std::cell::RefCell;

/// sqrt(end) up to this bound uses the exact sieve (2e7 -> end <= 4e14), matching the TS engine.
pub mod factor;
#[cfg(feature = "lab")]
pub mod lab;

pub const EXACT_SQRT_MAX: u64 = 20_000_000;
const PRESIEVE_MAX: u32 = 1 << 17;
const SEGMENT: usize = 1 << 16; // bytes per segment = odd numbers per segment

thread_local! {
    static BASE: RefCell<Vec<u32>> = const { RefCell::new(Vec::new()) };
}

/// Primes up to `limit` (cached, grows on demand).
fn with_base_primes<R>(limit: u32, f: impl FnOnce(&[u32]) -> R) -> R {
    BASE.with(|b| {
        let mut b = b.borrow_mut();
        let have = b.last().copied().unwrap_or(0);
        if have < limit || b.is_empty() {
            *b = simple_sieve(limit.max(1000));
        }
        let n = b.partition_point(|&p| p <= limit);
        f(&b[..n])
    })
}

fn simple_sieve(limit: u32) -> Vec<u32> {
    let n = limit as usize;
    // odd-only: index i represents 2i+1
    let half = n / 2 + 1;
    let mut comp = vec![false; half];
    let mut i = 1;
    while (2 * i + 1) * (2 * i + 1) <= n {
        if !comp[i] {
            let p = 2 * i + 1;
            let mut j = (p * p) / 2;
            while j < half {
                comp[j] = true;
                j += p;
            }
        }
        i += 1;
    }
    let mut out = Vec::with_capacity(if n > 10 { (n as f64 / (n as f64).ln() * 1.2) as usize } else { 8 });
    if n >= 2 {
        out.push(2);
    }
    for (i, &c) in comp.iter().enumerate().skip(1) {
        let v = 2 * i + 1;
        if v > n {
            break;
        }
        if !c {
            out.push(v as u32);
        }
    }
    out
}

fn isqrt(n: u64) -> u64 {
    if n < 2 {
        return n;
    }
    // f64 sqrt can be off by one either way; the products overflow near 2^64, so check them
    let mut x = ((n as f64).sqrt() as u64).min(u32::MAX as u64);
    while x * x > n {
        x -= 1;
    }
    while (x + 1).checked_mul(x + 1).is_some_and(|sq| sq <= n) {
        x += 1;
    }
    x
}

/// Montgomery arithmetic mod an odd u64: avoids the u128 division (a slow libcall in WebAssembly).
struct Mont {
    n: u64,
    ninv: u64, // -n^{-1} mod 2^64
    r2: u64,   // 2^128 mod n
}

impl Mont {
    fn new(n: u64) -> Self {
        let mut inv = n; // Newton: correct to 3 bits, doubles each step
        for _ in 0..5 {
            inv = inv.wrapping_mul(2u64.wrapping_sub(n.wrapping_mul(inv)));
        }
        let r = ((1u128 << 64) % n as u128) as u64;
        let r2 = ((r as u128 * r as u128) % n as u128) as u64;
        Mont { n, ninv: inv.wrapping_neg(), r2 }
    }
    #[inline]
    fn reduce(&self, t: u128) -> u64 {
        let m = (t as u64).wrapping_mul(self.ninv);
        let (sum, carry) = t.overflowing_add(m as u128 * self.n as u128);
        let mut u = (sum >> 64) as u64;
        if carry || u >= self.n {
            u = u.wrapping_sub(self.n);
        }
        u
    }
    #[inline]
    fn mul(&self, a: u64, b: u64) -> u64 {
        self.reduce(a as u128 * b as u128)
    }
    #[inline]
    fn to(&self, a: u64) -> u64 {
        self.mul(a % self.n, self.r2)
    }
    fn pow(&self, b: u64, mut e: u64) -> u64 {
        let mut r = self.to(1);
        let mut b = self.to(b);
        while e > 0 {
            if e & 1 == 1 {
                r = self.mul(r, b);
            }
            b = self.mul(b, b);
            e >>= 1;
        }
        r
    }
}

/// Deterministic for all u64 (Sinclair's 7 bases), Montgomery form.
pub fn is_prime_u64(n: u64) -> bool {
    if n < 2 {
        return false;
    }
    for p in [2u64, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37] {
        if n % p == 0 {
            return n == p;
        }
    }
    let mut d = n - 1;
    let mut s = 0;
    while d & 1 == 0 {
        d >>= 1;
        s += 1;
    }
    let m = Mont::new(n);
    let one = m.to(1);
    let minus_one = m.to(n - 1);
    'outer: for a in [2u64, 325, 9375, 28178, 450775, 9780504, 1795265022] {
        if a % n == 0 {
            continue;
        }
        let mut x = m.pow(a, d);
        if x == one || x == minus_one {
            continue;
        }
        for _ in 1..s {
            x = m.mul(x, x);
            if x == minus_one {
                continue 'outer;
            }
        }
        return false;
    }
    true
}

/// Reference Miller-Rabin with u128 remainders (tests only).
#[cfg(test)]
fn is_prime_u64_ref(n: u64) -> bool {
    let mulmod = |a: u64, b: u64| ((a as u128 * b as u128) % n as u128) as u64;
    if n < 2 {
        return false;
    }
    for p in [2u64, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37] {
        if n % p == 0 {
            return n == p;
        }
    }
    let (mut d, mut s) = (n - 1, 0);
    while d & 1 == 0 {
        d >>= 1;
        s += 1;
    }
    'outer: for a in [2u64, 325, 9375, 28178, 450775, 9780504, 1795265022] {
        let a = a % n;
        if a == 0 {
            continue;
        }
        let (mut x, mut b, mut e) = (1u64, a, d);
        while e > 0 {
            if e & 1 == 1 {
                x = mulmod(x, b);
            }
            b = mulmod(b, b);
            e >>= 1;
        }
        if x == 1 || x == n - 1 {
            continue;
        }
        for _ in 1..s {
            x = mulmod(x, x);
            if x == n - 1 {
                continue 'outer;
            }
        }
        return false;
    }
    true
}

/// Fill `out[i] = 1` iff start+i is prime. Returns the number of primes, or None if out of range.
pub fn prime_window(start: u64, out: &mut [u8]) -> Option<u32> {
    let len = out.len() as u64;
    let end = start.checked_add(len)?; // exclusive
    if len == 0 {
        return Some(0);
    }
    let root = isqrt(end - 1);
    if root <= EXACT_SQRT_MAX {
        Some(exact_window(start, out, root as u32))
    } else {
        Some(mr_window(start, out))
    }
}

fn exact_window(start: u64, out: &mut [u8], root: u32) -> u32 {
    let len = out.len();
    with_base_primes(root.max(2), |primes| {
        // odd-only segmented sieve; `seg[j]` represents the odd number lo_odd + 2j
        let odd_primes = &primes[primes.partition_point(|&p| p < 3)..];
        let first_odd = if start % 2 == 1 { start } else { start + 1 };
        let mut next: Vec<u64> = odd_primes
            .iter()
            .map(|&p| {
                let p = p as u64;
                let mut m = (p * p).max(first_odd.div_ceil(p) * p);
                if m % 2 == 0 {
                    m += p;
                }
                m
            })
            .collect();
        let mut seg = vec![0u8; SEGMENT];
        let mut count = 0u32;
        // pre-sieve pattern for 3, 5, 7, 11, 13 over odd numbers (period 15015): copied, not crossed off
        let pattern = presieve_pattern();
        let skip = odd_primes.partition_point(|&p| p <= 13);
        out.fill(0);
        let end = start + len as u64;
        let mut lo = first_odd;
        while lo < end {
            let span = (((end - lo) + 1) / 2).min(SEGMENT as u64) as usize; // odd numbers in segment
            let hi = lo + 2 * span as u64; // exclusive
            fill_pattern(&mut seg[..span], &pattern, (((lo - 1) / 2) % PERIOD as u64) as usize);
            for (k, &p) in odd_primes.iter().enumerate().skip(skip) {
                let p = p as u64;
                if p * p >= hi {
                    break;
                }
                let mut m = next[k];
                let step = 2 * p;
                while m < hi {
                    seg[((m - lo) / 2) as usize] = 0;
                    m += step;
                }
                next[k] = m;
            }
            for (j, &s) in seg[..span].iter().enumerate() {
                if s != 0 {
                    let v = lo + 2 * j as u64;
                    if v >= 3 {
                        out[(v - start) as usize] = 1;
                        count += 1;
                    }
                }
            }
            lo = hi;
        }
        // the pattern crossed off 3..13 themselves
        for p in [2u64, 3, 5, 7, 11, 13] {
            if start <= p && end > p && out[(p - start) as usize] == 0 {
                out[(p - start) as usize] = 1;
                count += 1;
            }
        }
        count
    })
}

const PERIOD: usize = 3 * 5 * 7 * 11 * 13;

/// pattern[i] = 1 iff the odd number 2i+1 has no factor in {3, 5, 7, 11, 13}
fn presieve_pattern() -> Vec<u8> {
    (0..PERIOD).map(|i| {
        let v = 2 * i + 1;
        u8::from([3, 5, 7, 11, 13].iter().all(|&p| v % p != 0))
    }).collect()
}

fn fill_pattern(seg: &mut [u8], pattern: &[u8], mut phase: usize) {
    let mut j = 0;
    while j < seg.len() {
        let n = (PERIOD - phase).min(seg.len() - j);
        seg[j..j + n].copy_from_slice(&pattern[phase..phase + n]);
        j += n;
        phase = 0;
    }
}

fn mr_window(start: u64, out: &mut [u8]) -> u32 {
    let len = out.len();
    out.fill(1);
    with_base_primes(PRESIEVE_MAX, |primes| {
        for &p in primes {
            let p = p as u64;
            let rem = start % p;
            let mut i = if rem == 0 { 0 } else { (p - rem) as usize };
            while i < len {
                out[i] = 0;
                i += p as usize;
            }
        }
    });
    let mut count = 0;
    for i in 0..len {
        if out[i] == 1 {
            if is_prime_u64(start + i as u64) {
                count += 1;
            } else {
                out[i] = 0;
            }
        }
    }
    count
}

/// Smallest prime factor <= limit for each number in the window (0 if none).
pub fn spf_window(start: u64, limit: u32, out: &mut [u32]) {
    let len = out.len();
    out.fill(0);
    with_base_primes(limit.max(2), |primes| {
        for &p in primes {
            let p64 = p as u64;
            let rem = start % p64;
            let mut i = if rem == 0 { 0 } else { (p64 - rem) as usize };
            if start + i as u64 == p64 {
                i += p as usize;
            }
            while i < len {
                if out[i] == 0 {
                    out[i] = p;
                }
                i += p as usize;
            }
        }
    });
}

/// Classic-triangle aggregation done next to the sieve, so the browser receives one u32 per cell
/// instead of one byte per integer. Rows y0..y1 (row y = `density * y` integers starting at offset
/// `density * y * (y - 1) / 2`, cell x = column x). `out` holds y1(y1-1)/2 - y0(y0-1)/2 cells.
/// Returns the number of primes, or None if the window passes 2^64.
pub fn ppr_counts(start: u64, density: u32, y0: u32, y1: u32, out: &mut [u32]) -> Option<u64> {
    const BATCH: u64 = 1 << 21; // integers sieved per pass (2 MB of scratch)
    let d = density as u64;
    let row_off = |y: u64| d * y * (y.saturating_sub(1)) / 2;
    let mut buf: Vec<u8> = Vec::new();
    let mut total = 0u64;
    let mut cell = 0usize;
    let mut y = y0.max(1) as u64;
    let y1 = y1 as u64;
    out.fill(0);
    while y < y1 {
        // take whole rows until the batch is full (at least one row)
        let mut yb = y + 1;
        while yb < y1 && row_off(yb + 1) - row_off(y) <= BATCH {
            yb += 1;
        }
        let off = row_off(y);
        let len = (row_off(yb) - off) as usize;
        buf.resize(len, 0);
        let s = start.checked_add(off)?;
        total += prime_window(s, &mut buf)? as u64;
        for yy in y..yb {
            let ro = (row_off(yy) - off) as usize;
            let w = yy as usize;
            let cells = &mut out[cell..cell + w];
            for k in 0..density as usize {
                let row = &buf[ro + k * w..ro + (k + 1) * w];
                for (c, &b) in cells.iter_mut().zip(row) {
                    *c += b as u32;
                }
            }
            cell += w;
        }
        y = yb;
    }
    Some(total)
}

// ------------------------------------------------------------------------ C ABI

#[no_mangle]
pub extern "C" fn pe_alloc(len: usize) -> *mut u8 {
    let mut v = Vec::<u8>::with_capacity(len.max(1));
    let p = v.as_mut_ptr();
    std::mem::forget(v);
    p
}

/// # Safety
/// `ptr` must come from `pe_alloc(len)`.
#[no_mangle]
pub unsafe extern "C" fn pe_free(ptr: *mut u8, len: usize) {
    drop(Vec::from_raw_parts(ptr, 0, len.max(1)));
}

/// # Safety
/// `out` must point to `len` writable bytes.
#[no_mangle]
pub unsafe extern "C" fn pe_prime_window(start: u64, len: u32, out: *mut u8) -> u32 {
    let s = std::slice::from_raw_parts_mut(out, len as usize);
    prime_window(start, s).unwrap_or(u32::MAX)
}

/// # Safety
/// `out` must point to `len` writable, 4-byte aligned u32 slots.
#[no_mangle]
pub unsafe extern "C" fn pe_spf_window(start: u64, len: u32, limit: u32, out: *mut u32) {
    let s = std::slice::from_raw_parts_mut(out, len as usize);
    spf_window(start, limit, s);
}

/// # Safety
/// `out` must point to the right number of writable, 4-byte aligned u32 cells (see `ppr_counts`).
/// Returns the prime count, or u64::MAX on error.
#[no_mangle]
pub unsafe extern "C" fn pe_ppr_counts(start: u64, density: u32, y0: u32, y1: u32, out: *mut u32) -> u64 {
    let (a, b) = (y0.max(1) as usize, y1.max(1) as usize);
    let n = b * (b - 1) / 2 - a * (a - 1) / 2;
    let s = std::slice::from_raw_parts_mut(out, n);
    ppr_counts(start, density, y0, y1, s).unwrap_or(u64::MAX)
}

/// Bit-packed primality: bit i (LSB first) of `out[i / 8]` is set iff start+i is prime.
/// `out` must hold ceil(len / 8) bytes. Returns the prime count, or u32::MAX on error.
pub fn prime_bits(start: u64, len: usize, out: &mut [u8]) -> Option<u32> {
    let mut buf = vec![0u8; len];
    let c = prime_window(start, &mut buf)?;
    out.fill(0);
    for (i, chunk) in buf.chunks(8).enumerate() {
        let mut b = 0u8;
        for (j, &v) in chunk.iter().enumerate() {
            b |= v << j;
        }
        out[i] = b;
    }
    Some(c)
}

/// # Safety
/// `out` must point to ceil(len / 8) writable bytes.
#[no_mangle]
pub unsafe extern "C" fn pe_prime_bits(start: u64, len: u32, out: *mut u8) -> u32 {
    let n = (len as usize).div_ceil(8);
    let s = std::slice::from_raw_parts_mut(out, n);
    prime_bits(start, len as usize, s).unwrap_or(u32::MAX)
}

#[no_mangle]
pub extern "C" fn pe_is_prime(n: u64) -> u32 {
    is_prime_u64(n) as u32
}

#[no_mangle]
pub extern "C" fn pe_exact_sqrt_max() -> u64 {
    EXACT_SQRT_MAX
}


// ------------------------------------------------------------------------ factoring C ABI (Factoring Lab)

/// Trial division. Writes [smallest factor or 0, divisions] to `out`.
/// # Safety
/// `out` must point to 2 writable, 8-byte aligned u64 slots.
#[no_mangle]
pub unsafe extern "C" fn pe_trial(n: u64, out: *mut u64) {
    let r = factor::trial_division(n);
    let s = std::slice::from_raw_parts_mut(out, 2);
    s[0] = r.factor;
    s[1] = r.steps;
}

/// Pollard's rho (Floyd). Writes [factor or 0, tortoise steps, gcds] to `out`.
/// # Safety
/// `out` must point to 3 writable, 8-byte aligned u64 slots.
#[no_mangle]
pub unsafe extern "C" fn pe_rho(n: u64, c: u64, x0: u64, max_steps: u64, out: *mut u64) {
    let r = factor::pollard_rho(n, c, x0, max_steps);
    let s = std::slice::from_raw_parts_mut(out, 3);
    s[0] = r.factor;
    s[1] = r.steps;
    s[2] = r.gcds;
}

/// First `len` terms of x ↦ x² + c (mod n).
/// # Safety
/// `out` must point to `len` writable, 8-byte aligned u64 slots.
#[no_mangle]
pub unsafe extern "C" fn pe_rho_trace(n: u64, c: u64, x0: u64, len: u32, out: *mut u64) {
    factor::rho_trace(n, c, x0, std::slice::from_raw_parts_mut(out, len as usize));
}

/// Full factorization. Writes up to 64 factors, then the rho work in slot 64. Returns the count.
/// # Safety
/// `out` must point to 65 writable, 8-byte aligned u64 slots.
#[no_mangle]
pub unsafe extern "C" fn pe_factorize(n: u64, out: *mut u64) -> u32 {
    let s = std::slice::from_raw_parts_mut(out, 65);
    let mut v = Vec::new();
    let mut work = 0;
    factor::factorize(n, &mut v, &mut work);
    for (i, &p) in v.iter().take(64).enumerate() {
        s[i] = p;
    }
    s[64] = work;
    v.len() as u32
}

#[cfg(test)]
mod tests {
    use super::*;

    fn naive(n: u64) -> bool {
        if n < 2 {
            return false;
        }
        let mut d = 2;
        while d * d <= n {
            if n % d == 0 {
                return false;
            }
            d += 1;
        }
        true
    }

    #[test]
    fn montgomery_matches_reference() {
        let mut x: u64 = 0x9E3779B97F4A7C15;
        for _ in 0..200_000 {
            x ^= x << 13;
            x ^= x >> 7;
            x ^= x << 17;
            let n = x | 1;
            assert_eq!(is_prime_u64(n), is_prime_u64_ref(n), "{n}");
            let small = (x >> 40) | 1;
            assert_eq!(is_prime_u64(small), is_prime_u64_ref(small), "{small}");
        }
        // strong pseudoprimes to several bases, Carmichaels, near-max primes
        for n in [3215031751u64, 2152302898747, 3474749660383, 341550071728321, 3825123056546413051, 318665857834031151167461u128 as u64, 561, 1105, u64::MAX - 58, u64::MAX - 82, (1u64 << 61) - 1] {
            assert_eq!(is_prime_u64(n), is_prime_u64_ref(n), "{n}");
        }
        assert!(is_prime_u64((1u64 << 61) - 1));
        assert!(!is_prime_u64(3825123056546413051));
    }

    #[test]
    fn ppr_counts_match_direct() {
        let (d, r) = (7u32, 60u32);
        let total_len = (d as u64 * r as u64 * (r as u64 - 1) / 2) as usize;
        for start in [1u64, 1_000_000_007, 500_000_000_000_000] {
            let mut win = vec![0u8; total_len];
            prime_window(start, &mut win).unwrap();
            let n = (r * (r - 1) / 2) as usize;
            let mut want = vec![0u32; n];
            let mut idx = 0;
            for y in 1..r as usize {
                let off = d as usize * y * (y - 1) / 2;
                for k in 0..d as usize {
                    for x in 0..y {
                        want[idx + x] += win[off + k * y + x] as u32;
                    }
                }
                idx += y;
            }
            // whole triangle, and split into two row ranges
            let mut got = vec![0u32; n];
            ppr_counts(start, d, 1, r, &mut got).unwrap();
            assert_eq!(got, want);
            let split = 37u32;
            let na = (split * (split - 1) / 2) as usize;
            let (mut a, mut b) = (vec![0u32; na], vec![0u32; n - na]);
            ppr_counts(start, d, 1, split, &mut a).unwrap();
            ppr_counts(start, d, split, r, &mut b).unwrap();
            a.extend(b);
            assert_eq!(a, want);
        }
    }

    #[test]
    fn bits_match_bytes() {
        for (start, len) in [(0u64, 1000usize), (1_000_003, 12_345), (500_000_000_000_000, 777)] {
            let mut bytes = vec![0u8; len];
            let c1 = prime_window(start, &mut bytes).unwrap();
            let mut bits = vec![0u8; len.div_ceil(8)];
            let c2 = prime_bits(start, len, &mut bits).unwrap();
            assert_eq!(c1, c2);
            for i in 0..len {
                assert_eq!((bits[i / 8] >> (i % 8)) & 1, bytes[i]);
            }
        }
    }

    #[test]
    fn isqrt_edges() {
        for n in [0u64, 1, 2, 3, 4, 15, 16, 17, u32::MAX as u64, 1 << 52, (1 << 53) + 1, u64::MAX - 1, u64::MAX] {
            let r = isqrt(n) as u128;
            assert!(r * r <= n as u128 && (r + 1) * (r + 1) > n as u128, "isqrt({n})");
        }
    }

    #[test]
    fn window_near_2_64() {
        let start = u64::MAX - 5000;
        let mut out = vec![0u8; 5000];
        let c = prime_window(start, &mut out).unwrap();
        for (i, &v) in out.iter().enumerate() {
            assert_eq!(v == 1, is_prime_u64(start + i as u64));
        }
        assert!(c > 50 && c < 200, "{c}");
        // the largest 64-bit prime is 2^64 - 59
        assert!(is_prime_u64(u64::MAX - 58));
        assert!(prime_window(u64::MAX, &mut [0u8; 1]).is_none());
    }

    #[test]
    fn pi_1e6() {
        let mut out = vec![0u8; 1_000_000];
        assert_eq!(prime_window(1, &mut out), Some(78498));
        let mut out0 = vec![0u8; 1_000_001];
        assert_eq!(prime_window(0, &mut out0), Some(78498));
    }

    #[test]
    fn small_windows_match_naive() {
        for start in [0u64, 1, 2, 3, 97, 1000, 999_983, 10u64.pow(9) - 50] {
            for len in [1usize, 2, 7, 100, 3000] {
                let mut out = vec![0u8; len];
                let c = prime_window(start, &mut out).unwrap();
                let mut cn = 0;
                for i in 0..len {
                    let p = naive(start + i as u64);
                    assert_eq!(out[i] == 1, p, "start={start} i={i}");
                    cn += p as u32;
                }
                assert_eq!(c, cn);
            }
        }
    }

    #[test]
    fn mr_path_matches_exact_path_at_boundary() {
        // window straddling 4e14 uses MR; compare a window below with both methods
        let start = 399_999_999_000_000u64;
        let mut a = vec![0u8; 20000];
        exact_window(start, &mut a, isqrt(start + 20000) as u32);
        let mut b = vec![0u8; 20000];
        mr_window(start, &mut b);
        assert_eq!(a, b);
    }

    #[test]
    fn known_primes() {
        assert!(is_prime_u64(1_000_000_000_000_000_003));
        assert!(is_prime_u64((1u64 << 61) - 1));
        assert!(!is_prime_u64(3_215_031_751)); // strong pseudoprime to 2,3,5,7
        assert!(is_prime_u64(18_446_744_073_709_551_557)); // largest u64 prime
    }

    #[test]
    fn spf() {
        let mut out = vec![0u32; 100];
        spf_window(1, 1000, &mut out);
        assert_eq!(out[90], 7); // 91
        assert_eq!(out[96], 0); // 97 prime
        assert_eq!(out[1], 0); // 2 prime
        assert_eq!(out[3], 2); // 4
    }
}
