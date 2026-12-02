/** Loader for the Rust engine (engine/src/lib.rs) compiled to WebAssembly. Plain C ABI, no bindgen. */

interface Exports {
  memory: WebAssembly.Memory;
  pe_alloc(len: number): number;
  pe_free(ptr: number, len: number): void;
  pe_prime_window(start: bigint, len: number, out: number): number;
  pe_spf_window(start: bigint, len: number, limit: number, out: number): void;
  pe_is_prime(n: bigint): number;
  pe_ppr_counts(start: bigint, density: number, y0: number, y1: number, out: number): bigint;
}

export const U64_MAX = (1n << 64n) - 1n;

export interface WasmEngine {
  /** Primality bytes for start..start+len (requires start + len <= 2^64). */
  primeWindow(start: bigint, len: number): { isPrime: Uint8Array; count: number };
  /** Smallest prime factor <= limit, 0 if none. */
  spfWindow(start: bigint, len: number, limit: number): Uint32Array;
  isPrime(n: bigint): boolean;
  /** Classic-triangle cell counts for rows y0..y1, aggregated inside WASM (one u32 per cell). */
  pprCounts(start: bigint, density: number, y0: number, y1: number): { counts: Uint32Array; primes: number };
}

/** Cells in rows y0..y1 of the triangle (row y has y cells). */
export const pprCells = (y0: number, y1: number) => (y1 * (y1 - 1)) / 2 - (y0 * (y0 - 1)) / 2;

export async function loadWasmEngine(source: BufferSource | Response | Promise<Response>): Promise<WasmEngine> {
  let instance: WebAssembly.Instance;
  if (source instanceof ArrayBuffer || ArrayBuffer.isView(source)) {
    instance = (await WebAssembly.instantiate(source as BufferSource, {})).instance;
  } else {
    const res = await source;
    const bytes = await res.arrayBuffer();
    instance = (await WebAssembly.instantiate(bytes, {})).instance;
  }
  const ex = instance.exports as unknown as Exports;
  return {
    primeWindow(start, len) {
      if (start < 0n || start + BigInt(len) > U64_MAX) throw new Error('WASM engine handles windows below 2^64');
      const ptr = ex.pe_alloc(len);
      try {
        const count = ex.pe_prime_window(start, len, ptr) >>> 0;
        if (count === 0xffffffff) throw new Error('window out of range');
        const isPrime = new Uint8Array(len);
        isPrime.set(new Uint8Array(ex.memory.buffer, ptr, len));
        return { isPrime, count };
      } finally { ex.pe_free(ptr, len); }
    },
    spfWindow(start, len, limit) {
      const bytes = len * 4 + 4;
      const raw = ex.pe_alloc(bytes);
      const ptr = (raw + 3) & ~3;
      try {
        ex.pe_spf_window(start, len, limit, ptr);
        const out = new Uint32Array(len);
        out.set(new Uint32Array(ex.memory.buffer, ptr, len));
        return out;
      } finally { ex.pe_free(raw, bytes); }
    },
    isPrime(n) { return ex.pe_is_prime(n) === 1; },
    pprCounts(start, density, y0, y1) {
      const n = pprCells(y0, y1);
      const bytes = n * 4 + 4;
      const raw = ex.pe_alloc(bytes);
      const ptr = (raw + 3) & ~3;
      try {
        const total = BigInt.asUintN(64, ex.pe_ppr_counts(start, density, y0, y1, ptr));
        if (total === (1n << 64n) - 1n) throw new Error('window out of range');
        const counts = new Uint32Array(n);
        counts.set(new Uint32Array(ex.memory.buffer, ptr, n));
        return { counts, primes: Number(total) };
      } finally { ex.pe_free(raw, bytes); }
    },
  };
}
