//! `ppr`: native command-line runner for experiments too big for the browser.
//!
//!   ppr pi       <start> <len>                         primes in a window (all cores)
//!   ppr triangle --rows R --density D [--start N]      classic triangle summary (cells, blanks, gcd check)
//!   ppr e8       --rows R --density D [--start N]      mirror-symmetry residual at scale (docs/03 E8)
//!   ppr e7       --to X [--from A] [--mod 10]          Lemke Oliver–Soundararajan: last-digit transitions
//!   ppr bench                                          sieve throughput on this machine
//!
//! Every command accepts --threads T and --json (machine-readable output on stdout).
//! Numbers accept 1e9, 10^12 and 2^40 forms.

use primes_engine::{ppr_counts, prime_window};
use std::collections::HashMap;
use std::time::Instant;

fn parse_num(s: &str) -> u64 {
    let s = s.replace(['_', ','], "");
    if let Some((a, b)) = s.split_once('^') {
        return a.parse::<u64>().expect("base").pow(b.parse().expect("exponent"));
    }
    if let Some((a, b)) = s.split_once(['e', 'E']) {
        let m: f64 = a.parse().expect("mantissa");
        return (m * 10f64.powi(b.parse().expect("exponent"))).round() as u64;
    }
    s.parse().unwrap_or_else(|_| panic!("not a number: {s}"))
}

struct Args { pos: Vec<String>, kv: HashMap<String, String>, flags: Vec<String> }
fn args() -> Args {
    let mut pos = vec![]; let mut kv = HashMap::new(); let mut flags = vec![];
    let raw: Vec<String> = std::env::args().skip(1).collect();
    let mut i = 0;
    while i < raw.len() {
        if let Some(k) = raw[i].strip_prefix("--") {
            if i + 1 < raw.len() && !raw[i + 1].starts_with("--") && k != "json" { kv.insert(k.to_string(), raw[i + 1].clone()); i += 2; continue; }
            flags.push(k.to_string());
        } else { pos.push(raw[i].clone()); }
        i += 1;
    }
    Args { pos, kv, flags }
}
impl Args {
    fn num(&self, k: &str, d: u64) -> u64 { self.kv.get(k).map(|v| parse_num(v)).unwrap_or(d) }
    fn json(&self) -> bool { self.flags.iter().any(|f| f == "json") }
    fn threads(&self) -> usize {
        self.kv.get("threads").map(|v| v.parse().unwrap()).unwrap_or_else(|| std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4))
    }
}

fn gcd(mut a: u64, mut b: u64) -> u64 { while b != 0 { (a, b) = (b, a % b); } a }
fn phi(mut n: u64) -> u64 {
    let mut r = n; let mut p = 2;
    while p * p <= n { if n % p == 0 { while n % p == 0 { n /= p; } r -= r / p; } p += 1; }
    if n > 1 { r -= r / n; }
    r
}

/// Count primes in [start, start+len) on `threads` threads, `chunk` integers at a time.
fn pi_window(start: u64, len: u64, threads: usize) -> u64 {
    const CHUNK: u64 = 1 << 24;
    let chunks = len.div_ceil(CHUNK);
    let next = std::sync::atomic::AtomicU64::new(0);
    let total = std::sync::atomic::AtomicU64::new(0);
    std::thread::scope(|s| {
        for _ in 0..threads {
            s.spawn(|| {
                let mut buf = vec![0u8; CHUNK as usize];
                loop {
                    let c = next.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
                    if c >= chunks { break; }
                    let off = c * CHUNK; let n = CHUNK.min(len - off) as usize;
                    let k = prime_window(start + off, &mut buf[..n]).expect("window below 2^64");
                    total.fetch_add(k as u64, std::sync::atomic::Ordering::Relaxed);
                }
            });
        }
    });
    total.into_inner()
}

/// Per-row statistics streamed over row bands on all threads: `f(y, counts_of_row)` folded into T.
fn per_row<T: Send + Default>(start: u64, density: u32, rows: u32, threads: usize, f: impl Fn(&mut T, u64, &[u32]) + Sync, merge: impl Fn(&mut T, T)) -> T {
    // bands of ~4M integers, handed out dynamically
    let d = density as u64;
    let mut bands = vec![1u32];
    let mut y = 1u64;
    while (y as u32) < rows {
        let mut yb = y + 1;
        while (yb as u32) < rows && d * (yb * (yb - 1) / 2 - y * (y - 1) / 2) < 4_000_000 { yb += 1; }
        bands.push(yb as u32); y = yb;
    }
    let next = std::sync::atomic::AtomicUsize::new(0);
    let results = std::sync::Mutex::new(Vec::<T>::new());
    std::thread::scope(|s| {
        for _ in 0..threads {
            s.spawn(|| {
                let mut acc = T::default();
                loop {
                    let b = next.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
                    if b + 1 >= bands.len() { break; }
                    let (y0, y1) = (bands[b], bands[b + 1]);
                    let n = (y1 as usize * (y1 as usize - 1) - y0 as usize * (y0 as usize - 1)) / 2;
                    let mut counts = vec![0u32; n];
                    ppr_counts(start, density, y0, y1, &mut counts).expect("window below 2^64");
                    let mut at = 0;
                    for yy in y0..y1 { f(&mut acc, yy as u64, &counts[at..at + yy as usize]); at += yy as usize; }
                }
                results.lock().unwrap().push(acc);
            });
        }
    });
    let mut out = T::default();
    for r in results.into_inner().unwrap() { merge(&mut out, r); }
    out
}

fn row_start_mod(start: u64, density: u64, y: u64) -> u64 {
    ((start as u128 + (density as u128 * y as u128 * (y as u128 - 1) / 2)) % y as u128) as u64
}

#[derive(Default)]
struct Tri { cells: u64, primes: u64, blank: u64, blank_gcd: u64, chance_zero: u64 }

#[derive(Default)]
struct E8 { n: f64, sx: f64, sy: f64, sxx: f64, syy: f64, sxy: f64, rn: f64, rsx: f64, rsy: f64, rsxx: f64, rsyy: f64, rsxy: f64 }
impl E8 {
    fn add(&mut self, a: f64, b: f64, ra: f64, rb: f64) {
        // symmetric: add both orders so the statistic does not depend on which partner is "x"
        for (x, y, rx, ry) in [(a, b, ra, rb), (b, a, rb, ra)] {
            self.n += 1.0; self.sx += x; self.sy += y; self.sxx += x * x; self.syy += y * y; self.sxy += x * y;
            self.rn += 1.0; self.rsx += rx; self.rsy += ry; self.rsxx += rx * rx; self.rsyy += ry * ry; self.rsxy += rx * ry;
        }
    }
    fn merge(&mut self, o: E8) {
        self.n += o.n; self.sx += o.sx; self.sy += o.sy; self.sxx += o.sxx; self.syy += o.syy; self.sxy += o.sxy;
        self.rn += o.rn; self.rsx += o.rsx; self.rsy += o.rsy; self.rsxx += o.rsxx; self.rsyy += o.rsyy; self.rsxy += o.rsxy;
    }
    fn corr(n: f64, sx: f64, sy: f64, sxx: f64, syy: f64, sxy: f64) -> f64 {
        let cov = sxy / n - (sx / n) * (sy / n);
        cov / ((sxx / n - (sx / n).powi(2)).sqrt() * (syy / n - (sy / n).powi(2)).sqrt())
    }
}

fn main() {
    let a = args();
    let cmd = a.pos.first().map(String::as_str).unwrap_or("help");
    let threads = a.threads();
    let t0 = Instant::now();
    match cmd {
        "pi" => {
            let start = parse_num(a.pos.get(1).expect("start")); let len = parse_num(a.pos.get(2).expect("len"));
            let k = pi_window(start, len, threads);
            let s = t0.elapsed().as_secs_f64();
            if a.json() { println!("{{\"start\":{start},\"len\":{len},\"primes\":{k},\"seconds\":{s:.3},\"threads\":{threads}}}"); }
            else { println!("{k} primes in [{start}, {}) · {s:.2} s on {threads} threads · {:.0} M integers/s", start + len, len as f64 / s / 1e6); }
        }
        "triangle" | "e8" => {
            let rows = a.num("rows", 300) as u32; let d = a.num("density", 100) as u32; let start = a.num("start", 1);
            let cells = rows as u64 * (rows as u64 - 1) / 2; let ints = d as u64 * cells;
            if cmd == "triangle" {
                let r = per_row::<Tri>(start, d, rows, threads, |acc, y, c| {
                    let m0 = row_start_mod(start, d as u64, y);
                    for (x, &v) in c.iter().enumerate() {
                        let g = gcd((m0 + x as u64) % y, y);
                        acc.cells += 1; acc.primes += v as u64;
                        if v == 0 { acc.blank += 1; if g > 1 { acc.blank_gcd += 1; } else { acc.chance_zero += 1; } }
                    }
                }, |o, r| { o.cells += r.cells; o.primes += r.primes; o.blank += r.blank; o.blank_gcd += r.blank_gcd; o.chance_zero += r.chance_zero; });
                let s = t0.elapsed().as_secs_f64();
                if a.json() { println!("{{\"rows\":{rows},\"density\":{d},\"start\":{start},\"integers\":{ints},\"cells\":{},\"primes\":{},\"blank\":{},\"blank_gcd\":{},\"chance_zero\":{},\"seconds\":{s:.3},\"threads\":{threads}}}", r.cells, r.primes, r.blank, r.blank_gcd, r.chance_zero); }
                else {
                    println!("triangle {rows} rows × density {d} from {start}: {ints} integers, {} cells", r.cells);
                    println!("  primes {} · blank cells {} ({} share a factor with the row length, {} chance zeros)", r.primes, r.blank, r.blank_gcd, r.chance_zero);
                    println!("  {s:.2} s on {threads} threads");
                }
            } else {
                // E8: correlation of mirror partners (r, y − r), raw and after subtracting the gcd + PNT model
                let r = per_row::<E8>(start, d, rows, threads, |acc, y, c| {
                    if y < 3 { return; }
                    let m0 = row_start_mod(start, d as u64, y);
                    let mut by_res = vec![0u32; y as usize];
                    for (x, &v) in c.iter().enumerate() { by_res[((m0 + x as u64) % y) as usize] = v; }
                    let off = d as f64 * y as f64 * (y as f64 - 1.0) / 2.0;
                    let mid = start as f64 + off + d as f64 * y as f64 / 2.0;
                    let e = d as f64 * (y as f64 / phi(y) as f64) / mid.ln().max(1.0);
                    for r0 in 1..y.div_ceil(2) {
                        let r1 = y - r0;
                        if r1 == r0 || gcd(r0, y) != 1 { continue; }
                        let (a0, a1) = (by_res[r0 as usize] as f64, by_res[r1 as usize] as f64);
                        acc.add(a0, a1, a0 - e, a1 - e);
                    }
                }, |o, r| o.merge(r));
                let raw = E8::corr(r.n, r.sx, r.sy, r.sxx, r.syy, r.sxy);
                // residual correlation within rows (subtract each pair's model, which is shared by both partners)
                let res = E8::corr(r.rn, r.rsx, r.rsy, r.rsxx, r.rsyy, r.rsxy);
                let pairs = r.n / 2.0; let se = 1.0 / pairs.sqrt();
                let s = t0.elapsed().as_secs_f64();
                if a.json() { println!("{{\"rows\":{rows},\"density\":{d},\"start\":{start},\"integers\":{ints},\"cells\":{cells},\"pairs\":{pairs},\"raw_corr\":{raw:.6},\"residual_corr\":{res:.6},\"null_se\":{se:.6},\"seconds\":{s:.3},\"threads\":{threads}}}"); }
                else {
                    println!("E8 mirror residual: {rows} rows × density {d} from {start} ({ints} integers, {cells} cells, {pairs:.0} coprime mirror pairs)");
                    println!("  raw count correlation r ↔ y−r (coprime cells only): {raw:.4}");
                    println!("  after subtracting the gcd + prime-number-theorem model: {res:.4}  (null ±{se:.4}, z = {:.1})", res / se);
                    println!("  {s:.2} s on {threads} threads");
                    println!("  reading: the raw correlation is the shared expectation (both partners have the same gcd and size); what is left over is {}.",
                        if (res / se).abs() < 4.0 { "consistent with noise" } else { "NOT noise at this scale: investigate (the model is only first order in 1/ln n)" });
                }
            }
        }
        "e7" => {
            // consecutive primes: transition counts of last digit (or residue mod m)
            let from = a.num("from", 7).max(7); let to = a.num("to", 100_000_000); let m = a.num("mod", 10);
            let classes: Vec<u64> = (1..m).filter(|&r| gcd(r, m) == 1).collect();
            let idx = |v: u64| classes.iter().position(|&c| c == v % m);
            let k = classes.len();
            let mut mat = vec![0u64; k * k];
            let mut prev: Option<usize> = None;
            const CHUNK: u64 = 1 << 24;
            let mut buf = vec![0u8; CHUNK as usize];
            let mut at = from;
            while at < to {
                let n = CHUNK.min(to - at) as usize;
                prime_window(at, &mut buf[..n]).expect("below 2^64");
                for (i, &b) in buf[..n].iter().enumerate() {
                    if b == 0 { continue; }
                    let Some(c) = idx(at + i as u64) else { continue };
                    if let Some(p) = prev { mat[p * k + c] += 1; }
                    prev = Some(c);
                }
                at += n as u64;
            }
            let total: u64 = mat.iter().sum();
            let s = t0.elapsed().as_secs_f64();
            if a.json() {
                println!("{{\"from\":{from},\"to\":{to},\"mod\":{m},\"classes\":{classes:?},\"matrix\":{mat:?},\"pairs\":{total},\"seconds\":{s:.3}}}");
            } else {
                println!("E7 Lemke Oliver–Soundararajan: consecutive primes in [{from}, {to}) by residue mod {m} ({total} pairs, {s:.2} s)");
                print!("  prev\\next"); for c in &classes { print!("{c:>9}"); } println!();
                for (i, c) in classes.iter().enumerate() {
                    print!("  {c:>9}");
                    for j in 0..k { print!("{:>8.2}%", 100.0 * mat[i * k + j] as f64 / total as f64); }
                    println!();
                }
                let diag: u64 = (0..k).map(|i| mat[i * k + i]).sum();
                println!("  repeats (same residue twice in a row): {:.2}% of pairs vs {:.2}% if independent", 100.0 * diag as f64 / total as f64, 100.0 / k as f64);
                println!("  each cell is a share of all pairs; uniform would be {:.2}% everywhere", 100.0 / (k * k) as f64);
            }
        }
        "bench" => {
            for (label, start, len) in [("10^9 from 1", 1u64, 1_000_000_000u64), ("10^8 at 10^12", 1_000_000_000_000, 100_000_000), ("10^6 at 10^18 (Miller-Rabin)", 1_000_000_000_000_000_000, 1_000_000)] {
                let t = Instant::now();
                let k = pi_window(start, len, threads);
                let s = t.elapsed().as_secs_f64();
                println!("{label:<30} {k:>12} primes  {s:>7.3} s  {:>8.0} M int/s  ({threads} threads)", len as f64 / s / 1e6);
            }
        }
        _ => {
            println!("ppr: native runner for Parallax Primes experiments\n");
            println!("  ppr pi <start> <len>                          primes in a window");
            println!("  ppr triangle --rows R --density D [--start N] classic triangle summary");
            println!("  ppr e8 --rows R --density D [--start N]       mirror-symmetry residual (E8)");
            println!("  ppr e7 --to X [--from A] [--mod 10]           last-digit transitions of consecutive primes (E7)");
            println!("  ppr bench                                     throughput on this machine");
            println!("\n  options: --threads T, --json. Numbers accept 1e9, 10^12, 2^40.");
        }
    }
}
