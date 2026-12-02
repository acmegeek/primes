/** Splits the triangle into bands of rows with equal integer counts and sieves them in parallel workers. */
import type { BandRequest, BandResponse } from '../sieve-worker';
import { pprCells } from './wasm';
import type { PprCounts } from '../layouts';

/** Row boundaries 1 = b0 < b1 < … < bk = rows so each band holds about the same number of integers (∝ y²). */
export function splitRows(rows: number, parts: number): number[] {
  const total = rows * (rows - 1);
  const b = [1];
  for (let i = 1; i < parts; i++) {
    const y = Math.round(Math.sqrt((total * i) / parts));
    if (y > b[b.length - 1] && y < rows) b.push(y);
  }
  b.push(rows);
  return b;
}

export class SievePool {
  private workers: Worker[] = [];
  private seq = 0;
  private pending = new Map<number, { resolve: (r: BandResponse) => void }>();
  constructor(readonly size: number) {}

  private worker(i: number): Worker {
    if (!this.workers[i]) {
      const w = new Worker(new URL('../sieve-worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (ev: MessageEvent<BandResponse>) => { const p = this.pending.get(ev.data.id); if (p) { this.pending.delete(ev.data.id); p.resolve(ev.data); } };
      this.workers[i] = w;
    }
    return this.workers[i];
  }

  /** Start every helper and run a tiny job so WASM is compiled before the first real request. */
  warm() {
    for (let i = 0; i < this.size; i++) {
      const id = ++this.seq;
      this.pending.set(id, { resolve: () => {} });
      this.worker(i).postMessage({ id, start: '1', density: 1, y0: 1, y1: 3 } satisfies BandRequest);
    }
  }

  async pprCounts(start: bigint, density: number, rows: number, onProgress?: (f: number) => void): Promise<PprCounts> {
    const t0 = performance.now();
    const bands = splitRows(rows, this.size);
    const out = new Uint32Array(pprCells(1, rows));
    let done = 0, primes = 0;
    await Promise.all(bands.slice(0, -1).map((y0, i) => {
      const y1 = bands[i + 1];
      const id = ++this.seq;
      const req: BandRequest = { id, start: start.toString(), density, y0, y1 };
      return new Promise<void>((resolve, reject) => {
        this.pending.set(id, { resolve: (r) => {
          if ('error' in r) { reject(new Error(r.error)); return; }
          out.set(r.counts, pprCells(1, y0)); primes += r.primes;
          onProgress?.(++done / (bands.length - 1));
          resolve();
        } });
        this.worker(i % this.size).postMessage(req);
      });
    }));
    const end = start + BigInt((density * rows * (rows - 1)) / 2);
    return { counts: out, primes, ms: performance.now() - t0, engine: 'wasm', method: end <= 4n * 10n ** 14n ? 'exact' : 'presieve+miller-rabin', workers: bands.length - 1 };
  }
}
