/// <reference lib="webworker" />
/** Sieve helper: one WASM instance per worker; computes triangle cell counts for a band of rows. */
import { loadWasmEngine, type WasmEngine } from './math/wasm';
import wasmUrl from './wasm/primes_engine.wasm?url';

export interface BandRequest { id: number; start: string; density: number; y0: number; y1: number }
export type BandResponse = { id: number; counts: Uint32Array; primes: number; ms: number } | { id: number; error: string };

const ctx = self as unknown as DedicatedWorkerGlobalScope;
const ready: Promise<WasmEngine> = loadWasmEngine(fetch(wasmUrl));
ctx.onmessage = async (ev: MessageEvent<BandRequest>) => {
  const m = ev.data;
  try {
    const w = await ready;
    const t = performance.now();
    const r = w.pprCounts(BigInt(m.start), m.density, m.y0, m.y1);
    ctx.postMessage({ id: m.id, counts: r.counts, primes: r.primes, ms: performance.now() - t } satisfies BandResponse, [r.counts.buffer]);
  } catch (e) {
    ctx.postMessage({ id: m.id, error: e instanceof Error ? e.message : String(e) } satisfies BandResponse);
  }
};
