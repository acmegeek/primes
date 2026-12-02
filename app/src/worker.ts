/// <reference lib="webworker" />
/** Compute worker: prime windows + scene building, and number inspection (factorisation). */
import { buildScene } from './layouts';
import { factorize, isPrimeBig, nextPrime, prevPrime } from './math/factor';
import type { Scene, ViewParams } from './types';
import { loadWasmEngine, type WasmEngine } from './math/wasm';
import wasmUrl from './wasm/primes_engine.wasm?url';
import * as lab from './analysis/lab';

/** Rust engine; scenes fall back to the TypeScript sieve if it fails to load. */
let wasm: WasmEngine | null = null;
const wasmReady: Promise<void> = loadWasmEngine(fetch(wasmUrl))
  .then((e) => { wasm = e; })
  .catch((e) => { console.warn('WASM engine unavailable, using the TypeScript sieve:', e); });

export type LabRequest =
  | { kind: 'predictive'; N: string; L: number }
  | { kind: 'spectrum'; N: string; log2L: number }
  | { kind: 'symmetry'; rows: number; density: number; seeds: number }
  | { kind: 'gaps'; N: string; L: number }
  | { kind: 'race'; N: string; L: number; q: number }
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
      const scene = buildScene(msg.params, (f) => {
        const now = performance.now();
        if (now - last > 80) { last = now; ctx.postMessage({ type: 'progress', id: msg.id, fraction: f } satisfies WorkerResponse); }
      }, wasm);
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
      const result =
        r.kind === 'predictive' ? lab.predictive(BigInt(r.N), r.L, wasm)
        : r.kind === 'spectrum' ? lab.spectrum(BigInt(r.N), r.log2L, wasm)
        : r.kind === 'symmetry' ? lab.symmetry(r.rows, r.density, wasm, r.seeds)
        : r.kind === 'gaps' ? lab.gaps(BigInt(r.N), r.L, wasm)
        : r.kind === 'race' ? lab.race(BigInt(r.N), r.L, r.q, wasm)
        : lab.benchmark(wasm, r.heavy);
      ctx.postMessage({ type: 'lab', id: msg.id, result, engine: wasm ? 'wasm' : 'js' } satisfies WorkerResponse);
    }
  } catch (e) {
    ctx.postMessage({ type: 'error', id: msg.id, message: e instanceof Error ? e.message : String(e) } satisfies WorkerResponse);
  }
};
