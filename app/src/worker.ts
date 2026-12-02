/// <reference lib="webworker" />
/** Compute worker: prime windows + scene building, and number inspection (factorisation). */
import { buildScene } from './layouts';
import { factorize, isPrimeBig, nextPrime, prevPrime } from './math/factor';
import type { Scene, ViewParams } from './types';

export type WorkerRequest =
  | { type: 'scene'; id: number; params: ViewParams }
  | { type: 'inspect'; id: number; n: string };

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
  | { type: 'error'; id: number; message: string };

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = (ev: MessageEvent<WorkerRequest>) => {
  const msg = ev.data;
  try {
    if (msg.type === 'scene') {
      let last = 0;
      const scene = buildScene(msg.params, (f) => {
        const now = performance.now();
        if (now - last > 80) { last = now; ctx.postMessage({ type: 'progress', id: msg.id, fraction: f } satisfies WorkerResponse); }
      });
      const transfer = [scene.px, scene.py, scene.size, scene.primes, scene.offset, scene.stride, scene.row, scene.col,
        scene.residue, scene.modulus, scene.g, scene.spf, scene.expected].map((a) => a.buffer as ArrayBuffer);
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
    }
  } catch (e) {
    ctx.postMessage({ type: 'error', id: msg.id, message: e instanceof Error ? e.message : String(e) } satisfies WorkerResponse);
  }
};
