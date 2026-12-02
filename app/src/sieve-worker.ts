/// <reference lib="webworker" />
/** Sieve helper: one WASM instance per worker (from a Module compiled once by the parent). */
import { loadWasmEngine, type WasmEngine } from './math/wasm';

export type HelperRequest =
  | { type: 'init'; module: WebAssembly.Module }
  | { type: 'ppr'; id: number; start: string; density: number; y0: number; y1: number }
  | { type: 'bits'; id: number; start: string; len: number };
export type HelperResponse =
  | { id: number; counts: Uint32Array; primes: number; ms: number }
  | { id: number; bits: Uint8Array; primes: number; ms: number }
  | { id: number; error: string }
  | { ready: true };

const ctx = self as unknown as DedicatedWorkerGlobalScope;
let resolveModule!: (m: WebAssembly.Module) => void;
const ready: Promise<WasmEngine> = new Promise<WebAssembly.Module>((r) => { resolveModule = r; }).then((m) => loadWasmEngine(m));
ready.then(() => ctx.postMessage({ ready: true } satisfies HelperResponse));

ctx.onmessage = async (ev: MessageEvent<HelperRequest>) => {
  const m = ev.data;
  if (m.type === 'init') { resolveModule(m.module); return; }
  try {
    const w = await ready;
    const t = performance.now();
    if (m.type === 'ppr') {
      const r = w.pprCounts(BigInt(m.start), m.density, m.y0, m.y1);
      ctx.postMessage({ id: m.id, counts: r.counts, primes: r.primes, ms: performance.now() - t } satisfies HelperResponse, [r.counts.buffer]);
    } else {
      const r = w.primeBits(BigInt(m.start), m.len);
      ctx.postMessage({ id: m.id, bits: r.bits, primes: r.count, ms: performance.now() - t } satisfies HelperResponse, [r.bits.buffer]);
    }
  } catch (e) {
    ctx.postMessage({ id: m.id, error: e instanceof Error ? e.message : String(e) } satisfies HelperResponse);
  }
};
