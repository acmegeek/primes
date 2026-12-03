/// <reference lib="webworker" />
/** Compute worker: prime windows + scene building, and number inspection (factorization). */
import { buildScene } from './layouts';
import { factorize, isPrimeBig, nextPrime, prevPrime } from './math/factor';
import type { Scene, ViewParams } from './types';
import { compileWasm, loadWasmEngine, type WasmEngine } from './math/wasm';
import wasmUrl from './wasm/primes_engine.wasm?url';
import * as lab from './analysis/lab';
import * as lab2 from './analysis/lab2';
import { PrefetchedEngine, SievePool } from './math/pool';
import { LAYOUTS } from './types';
import { windowLength, type PprCounts } from './layouts';

/**
 * Roles (set by engine.ts through the worker name): 'scene' builds pictures and owns a helper pool
 * from the start; 'lab' creates its pool on the first big window; 'inspect' never spawns helpers.
 */
const ROLE = (self as unknown as { name?: string }).name || 'scene';
const POOL_SIZE = Math.max(2, Math.min(8, (navigator.hardwareConcurrency || 4) - 1));
const PARALLEL_MIN = 20_000_000;   // triangles: smaller ones are faster on one thread
const PARALLEL_WINDOW_MIN = 2_000_000;   // plain windows (number layouts, Lab)
let pool: SievePool | null = null;

/** Rust engine; scenes fall back to the TypeScript sieve if it fails to load. */
let wasm: WasmEngine | null = null;
let fetched: PrefetchedEngine | null = null;
let wasmModule: WebAssembly.Module | null = null;
const wasmReady: Promise<void> = compileWasm(wasmUrl)
  .then(async (m) => {
    wasmModule = m;
    if (ROLE === 'scene' && typeof Worker !== 'undefined') pool = new SievePool(POOL_SIZE, m);   // start helpers immediately
    wasm = await loadWasmEngine(m);
    fetched = new PrefetchedEngine(wasm);
    pool?.setLocal(wasm);
  })
  .catch((e) => { console.warn('WASM engine unavailable, using the TypeScript sieve:', e); });

function getPool(): SievePool | null {
  if (!pool && wasmModule && ROLE !== 'inspect' && typeof Worker !== 'undefined') pool = new SievePool(POOL_SIZE, wasmModule, wasm);
  return pool;
}

/** Sieve start..start+len on the helper pool so the synchronous code below finds it ready. */
async function prefetch(start: bigint, len: number, progress?: (f: number) => void): Promise<boolean> {
  const pl = getPool();
  if (!pl || !fetched || len < PARALLEL_WINDOW_MIN || start + BigInt(len) >= 1n << 64n) return false;
  try { await fetched.prefetch(pl, start, len, progress); return true; } catch (e) { console.warn('parallel window failed:', e); return false; }
}

export type LabRequest =
  | { kind: 'predictive'; N: string; L: number }
  | { kind: 'spectrum'; N: string; log2L: number }
  | { kind: 'symmetry'; rows: number; density: number; seeds: number }
  | { kind: 'gaps'; N: string; L: number }
  | { kind: 'race'; N: string; L: number; q: number }
  | { kind: 'scan'; N: string; L: number; wMax: number }
  | { kind: 'fractal'; rows: number; density: number }
  | { kind: 'ulam'; K: number }
  | { kind: 'budget'; N: string; L: number }
  | { kind: 'semiprimes'; bits: number; count: number; m: number }
  | { kind: 'bench'; heavy: boolean };

export type WorkerRequest =
  | { type: 'scene'; id: number; params: ViewParams }
  | { type: 'inspect'; id: number; n: string }
  | { type: 'lab'; id: number; req: LabRequest };

export interface NumberInfo {
  n: string;
  prime: boolean;
  certain: boolean;
  factors: Array<[string, number]>;
  unfactored: string | null;
  prev: string | null;
  next: string;
  ms: number;
}

export type WorkerResponse =
  | { type: 'progress'; id: number; fraction: number }
  | { type: 'scene'; id: number; scene: Scene }
  | { type: 'inspect'; id: number; info: NumberInfo }
  | { type: 'lab'; id: number; result: unknown; engine: 'wasm' | 'js' }
  | { type: 'error'; id: number; message: string };

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = async (ev: MessageEvent<WorkerRequest>) => {
  const msg = ev.data;
  await wasmReady;
  try {
    if (msg.type === 'scene') {
      let last = 0;
      const progress = (f: number) => {
        const now = performance.now();
        if (now - last > 80) { last = now; ctx.postMessage({ type: 'progress', id: msg.id, fraction: f } satisfies WorkerResponse); }
      };
      const p = msg.params;
      let pre: PprCounts | undefined;
      const L = windowLength(p);
      const isPpr = LAYOUTS[p.layout]?.family === 'ppr';
      let workers = 1;
      if (isPpr && wasm && L >= PARALLEL_MIN && BigInt(p.start) + BigInt(L) < 1n << 64n && getPool()) {
        try { pre = await pool!.pprCounts(BigInt(p.start), p.density, p.rows, progress); } catch (e) { console.warn('parallel sieve failed, using one thread:', e); }
      } else if (!isPpr && wasm) {
        const t = performance.now();
        if (await prefetch(BigInt(p.start), L, progress)) workers = 1 + (pool?.readyCount ?? 0);
        void t;
      }
      const scene = buildScene(p, progress, workers > 1 ? fetched : wasm, pre);
      if (workers > 1) scene.stats.workers = workers;
      fetched?.clear();
      const transfer = [scene.px, scene.py, scene.size, scene.primes, scene.offset, scene.stride, scene.row, scene.col,
        scene.residue, scene.modulus, scene.g, scene.spf, scene.expected, ...(scene.pz ? [scene.pz] : [])].map((a) => a.buffer as ArrayBuffer);
      ctx.postMessage({ type: 'scene', id: msg.id, scene } satisfies WorkerResponse, transfer);
    } else if (msg.type === 'inspect') {
      const t = performance.now();
      const n = BigInt(msg.n);
      const pr = isPrimeBig(n);
      const f = pr.prime ? { factors: [[n, 1]] as Array<[bigint, number]>, unfactored: null, certain: pr.certain } : factorize(n, 1500);
      const info: NumberInfo = {
        n: msg.n, prime: pr.prime, certain: pr.certain && f.certain,
        factors: f.factors.map(([p, e]) => [p.toString(), e]),
        unfactored: f.unfactored ? f.unfactored.toString() : null,
        prev: prevPrime(n)?.toString() ?? null, next: nextPrime(n).toString(),
        ms: performance.now() - t,
      };
      ctx.postMessage({ type: 'inspect', id: msg.id, info } satisfies WorkerResponse);
    } else if (msg.type === 'lab') {
      const r = msg.req;
      // big windows are sieved on the helper pool first; the Lab code then finds them ready
      const win: [bigint, number] | null =
        'N' in r && 'L' in r ? [BigInt(r.N), r.L] : r.kind === 'spectrum' ? [BigInt(r.N), 1 << r.log2L] : null;
      const parallel = win ? await prefetch(win[0], win[1]) : false;
      const eng = parallel ? fetched : wasm;
      const result =
        r.kind === 'predictive' ? lab.predictive(BigInt(r.N), r.L, eng)
        : r.kind === 'spectrum' ? lab.spectrum(BigInt(r.N), r.log2L, eng)
        : r.kind === 'symmetry' ? lab.symmetry(r.rows, r.density, eng, r.seeds)
        : r.kind === 'gaps' ? lab.gaps(BigInt(r.N), r.L, eng)
        : r.kind === 'race' ? lab.race(BigInt(r.N), r.L, r.q, eng)
        : r.kind === 'scan' ? lab2.modulusScan(BigInt(r.N), r.L, r.wMax, eng)
        : r.kind === 'fractal' ? lab2.fractal(r.rows, r.density, eng)
        : r.kind === 'ulam' ? lab2.ulamLines(r.K, eng)
        : r.kind === 'budget' ? lab2.budget(BigInt(r.N), r.L, eng)
        : r.kind === 'semiprimes' ? lab2.semiprimes(r.bits, r.count, r.m, eng)
        : r.kind === 'bench' ? await benchWithPool(r.heavy)
        : null;
      fetched?.clear();
      const label = !wasm ? 'js' : parallel ? `wasm × ${1 + (pool?.readyCount ?? 0)} threads` : 'wasm';
      ctx.postMessage({ type: 'lab', id: msg.id, result, engine: label as 'wasm' } satisfies WorkerResponse);
    }
  } catch (e) {
    ctx.postMessage({ type: 'error', id: msg.id, message: e instanceof Error ? e.message : String(e) } satisfies WorkerResponse);
  }
};

/** Engine benchmark plus the pooled paths (parallel triangle, parallel window). */
async function benchWithPool(heavy: boolean) {
  const rows = lab.benchmark(wasm, heavy);
  const pl = getPool();
  if (pl && wasm) {
    for (const R of heavy ? [300, 1000] : [300]) {
      await pl.pprCounts(1n, 100, R);   // warm
      const t = performance.now();
      const r = await pl.pprCounts(1n, 100, R);
      const ms = performance.now() - t;
      const single = wasm.pprCounts(1n, 100, 1, R);
      rows.push({ label: `triangle ${R} × 100, ${1 + pl.readyCount} threads`, start: '1', length: (100 * R * (R - 1)) / 2, jsMs: null, wasmMs: ms, primes: r.primes, agree: r.counts.every((v, i) => v === single.counts[i]) });
    }
    const t = performance.now();
    const w = await pl.window(10n ** 12n, 10_000_000);
    const ms = performance.now() - t;
    const one = wasm.primeWindow(10n ** 12n, 10_000_000);
    rows.push({ label: `10⁷ at 10¹², ${1 + pl.readyCount} threads`, start: (10n ** 12n).toString(), length: 10_000_000, jsMs: null, wasmMs: ms, primes: w.count, agree: w.isPrime.every((v, i) => v === one.isPrime[i]) });
  }
  return rows;
}
