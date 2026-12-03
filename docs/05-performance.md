# 05: Performance plan

## 1. Where time goes today

Current cost for R rows and density D: `D·R(R−1)/2` numbers, each trial-divided up to √n **twice**
(doc 01, C2), plus one SVG node per cell.

| grid | integers | approx. trial divisions | SVG nodes |
| --- | ---: | ---: | ---: |
| 50 × 76 | 93 k | ~2·10⁷ | 1,225 |
| 300 × 100 | 4.5 M | ~4·10⁹ worst-case bound (most n exit early) | 44,850 |
| 1000 × 100 | 50 M | impractical | 499,500 |

## 2. Targets (budgets the rewrite must meet)

| scenario | target |
| --- | --- |
| Classic 300×100 (4.5 M ints) compute | < 30 ms (WASM sieve) |
| Classic 2000×100 (200 M ints) compute | < 1 s, progressive |
| Render 1 M marks | 60 fps pan/zoom |
| Render 10 M marks | ≥ 30 fps with LOD aggregation |
| Window at N = 10¹⁸, 10⁶ ints | < 300 ms (segmented sieve with base primes ≤ 10⁹) |
| Window at 1024-bit N, 10⁵ ints | < 2 s (wheel pre-sieve + BigInt BPSW on survivors, in workers) |
| Hover factorization n < 2⁶⁴ | < 5 ms (spf table / Pollard-rho Brent) |
| UI thread | never blocked > 16 ms; all compute in workers, cancellable |

## 3. Engine design (`engine/`, Rust)

- **Segmented Sieve of Eratosthenes** with wheel-30 bit packing (1 bit per odd/coprime number),
  L1-sized segments (32 KiB), bucket sieve for large primes; base primes up to √(N+L).
  Reference: Kim Walisch's `primesieve` (could be used natively via FFI for the CLI;
  the WASM build implements the same ideas in pure Rust).
- **Per-number arithmetic channels** via a segmented **smallest-prime-factor / Ω / μ** sieve for
  windows where they're requested (u32/u8 arrays per segment).
- **Primality for big N**: deterministic Miller–Rabin for u64 (bases 2, 3, 5, 7, 11, 13, 17, 19,
  23, 29, 31, 37 or the 7-base Jaeschke/Sinclair set), Montgomery multiplication with u128;
  **BPSW** for arbitrary precision using `num-bigint`/`ibig` (pure Rust, WASM-friendly; `rug`/GMP
  for native only).
- **Factorization on hover**: trial division by base primes, then Pollard-rho (Brent) + MR for
  u64/u128; ECM (via native `gmp-ecm` or a Rust port) only in the native CLI.
- **Aggregation kernels**: per-layout cell reduction computed directly from the bitset (popcount
  over strided columns for PPR/wrap layouts — PPR cells are stride-y columns, so count with a
  gather + popcount, no per-number objects).
- **Models**: gcd mask, wheel/sieve-depth expected counts, Hardy–Littlewood singular series,
  Cramér–Granville sampler with seeded RNG (`rand_pcg`).

## 4. Browser runtime

- Rust → **WASM** (`wasm-bindgen`, `wasm-pack`, SIMD128 enabled), loaded in a **pool of Web Workers**
  (one per core, via Comlink). Work split by segment; results transferred as `ArrayBuffer`s
  (zero-copy, `SharedArrayBuffer` when cross-origin isolated — GitHub Pages can't set COOP/COEP
  headers, so we use transfer by default and a `coi-serviceworker` shim optionally).
- Progressive rendering: rows/segments stream to the GPU as they complete; cancellation tokens
  when parameters change; memoised by (N, L, channel) with an LRU budget (~512 MB).
- Rendering: instanced WebGL2 (doc 04) — the CPU never touches per-mark DOM.

## 5. Native and GPU (optional, Sam's RTX 4000 Ada, CUDA 13.0 detected)

- `primes-cli` (Rust, rayon): `primes-cli window --start 1e18 --len 1e9 --channel prime,spf --layout ppr --rows 2000 --density 1000 --out run.parquet`
  plus `primes-cli experiment E1 …` writing manifests consumed by the app and Python.
- **CUDA** kernel (via `cudarc` crate or a small `.cu` + `cc` build): segmented sieve with one
  thread block per segment in shared memory; batched 64-bit Miller–Rabin for sparse windows
  (millions of tests per second). Use it for E1/E5/E7 sweeps needing 10¹⁰–10¹² integers. Expected
  win vs. 16-thread CPU primesieve: modest for dense sieving (memory-bound; primesieve is already
  near-optimal), large for **batched MR at huge N** and for Monte-Carlo null models.
- Python research path: `primesieve` and `gmpy2` wheels, CuPy for GPU array statistics (FFT of
  2²⁸-length indicators for E3).
- Rust toolchain is **not installed** on Sam's machine yet (checked: no `cargo`/`rustc`); Node
  24.22, pnpm 10.30, Python 3.11, CUDA 13.0 and an RTX 4000 Ada (12 GB) are present.

## 6. Benchmarks and guards

- `bench/` with criterion (Rust) and a browser benchmark page; CI asserts the classic 50×76 grid
  checksum and the π(x) values π(10⁶)=78,498, π(10⁹)=50,847,534, π(10¹²)=37,607,912,018 (native).
- Golden tests: Python reference (`analysis/ppr_model.py`) vs. WASM output for several (R, D).
