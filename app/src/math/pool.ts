/**
 * A pool of sieve helper workers. The parent compiles the WASM Module once and hands it to every
 * helper, so starting the pool costs one fetch + one compile, not one per helper.
 *  - pprCounts: the triangle split into bands of rows with equal integer counts
 *  - window:    any window split into equal chunks, returned bit-packed and unpacked here
 */
import type { HelperRequest, HelperResponse } from '../sieve-worker';
import { pprCells, unpackBits, U64_MAX, type WasmEngine } from './wasm';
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

type Job = Extract<HelperRequest, { id: number }>;
type Done = Exclude<HelperResponse, { ready: true } | { error: string }>;

/**
 * Work queue over the helpers *and* the calling worker itself. Jobs go only to helpers that have
 * finished starting, and the caller keeps sieving jobs in between, so a cold pool is never slower
 * than one thread and a warm pool uses every core.
 */
export class SievePool {
  private workers: Worker[] = [];
  private ready = new Set<number>();
  private busy = new Set<number>();
  private seq = 0;
  private pending = new Map<number, { helper: number; done: (r: HelperResponse) => void }>();
  private wake: (() => void) | null = null;

  constructor(readonly size: number, private module: WebAssembly.Module, private local: WasmEngine | null = null) {
    // start every helper now: start-up overlaps with whatever the caller does next
    for (let i = 0; i < size; i++) this.spawn(i);
  }
  setLocal(local: WasmEngine) { this.local = local; }
  get readyCount() { return this.ready.size; }

  private spawn(i: number) {
    const w = new Worker(new URL('../sieve-worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (ev: MessageEvent<HelperResponse>) => {
      const m = ev.data;
      if ('ready' in m) { this.ready.add(i); this.wake?.(); return; }
      const p = this.pending.get(m.id);
      if (p) { this.pending.delete(m.id); this.busy.delete(p.helper); p.done(m); this.wake?.(); }
    };
    w.postMessage({ type: 'init', module: this.module } satisfies HelperRequest);
    this.workers[i] = w;
  }

  /** Run jobs to completion on ready helpers plus this thread; `onDone` receives each result. */
  private async run(jobs: Job[], runLocal: (j: Job) => Done, onDone: (j: Job, r: Done, helper: boolean) => void) {
    const queue = jobs.slice();
    let outstanding = 0, error: Error | null = null;
    const dispatch = () => {
      for (const i of this.ready) {
        if (!queue.length) break;
        if (this.busy.has(i)) continue;
        const j = queue.shift()!;
        this.busy.add(i); outstanding++;
        this.pending.set(j.id, { helper: i, done: (r) => {
          outstanding--;
          if ('error' in r) { error = new Error(r.error); return; }
          onDone(j, r as Done, true);
        } });
        this.workers[i].postMessage(j);
      }
    };
    while (queue.length || outstanding) {
      if (error) throw error;
      dispatch();
      if (queue.length && this.local) {
        const j = queue.shift()!;
        onDone(j, runLocal(j), false);
        await new Promise((r) => setTimeout(r, 0));   // let helper replies in
      } else if (outstanding) {
        await new Promise<void>((r) => { this.wake = r; });
        this.wake = null;
      } else if (queue.length && !this.local) {
        await new Promise<void>((r) => { this.wake = r; });   // wait for a helper to come up
        this.wake = null;
      }
    }
    if (error) throw error;
  }

  async pprCounts(start: bigint, density: number, rows: number, onProgress?: (f: number) => void): Promise<PprCounts> {
    const t0 = performance.now();
    const bands = splitRows(rows, Math.max(4, this.size * 4));
    const out = new Uint32Array(pprCells(1, rows));
    let primes = 0, done = 0, remote = 0;
    const jobs: Job[] = bands.slice(0, -1).map((y0, i) => ({ type: 'ppr', id: ++this.seq, start: start.toString(), density, y0, y1: bands[i + 1] }));
    await this.run(jobs, (j) => {
      const q = j as Extract<Job, { type: 'ppr' }>;
      const r = this.local!.pprCounts(BigInt(q.start), q.density, q.y0, q.y1);
      return { id: q.id, counts: r.counts, primes: r.primes, ms: 0 };
    }, (j, r, helper) => {
      const q = j as Extract<Job, { type: 'ppr' }>;
      const c = r as { counts: Uint32Array; primes: number };
      out.set(c.counts, pprCells(1, q.y0)); primes += c.primes;
      if (helper) remote++;
      onProgress?.(++done / jobs.length);
    });
    const end = start + BigInt((density * rows * (rows - 1)) / 2);
    return { counts: out, primes, ms: performance.now() - t0, engine: 'wasm', method: end <= 4n * 10n ** 14n ? 'exact' : 'presieve+miller-rabin', workers: 1 + this.ready.size, remoteShare: remote / jobs.length };
  }

  /** Primality bytes for start..start+len in parallel chunks, returned bit-packed and unpacked here. */
  async window(start: bigint, len: number, onProgress?: (f: number) => void): Promise<{ isPrime: Uint8Array; count: number; ms: number; chunks: number }> {
    const t0 = performance.now();
    const parts = Math.max(1, Math.min(this.size * 4, Math.floor(len / 200_000)));
    const step = Math.ceil(len / parts / 8) * 8;   // chunk boundaries on whole bytes
    const isPrime = new Uint8Array(len);
    let count = 0, done = 0;
    const jobs: Job[] = [];
    const at = new Map<number, [number, number]>();
    for (let off = 0; off < len; off += step) {
      const n = Math.min(step, len - off), id = ++this.seq;
      at.set(id, [off, n]);
      jobs.push({ type: 'bits', id, start: (start + BigInt(off)).toString(), len: n });
    }
    await this.run(jobs, (j) => {
      const q = j as Extract<Job, { type: 'bits' }>;
      const r = this.local!.primeWindow(BigInt(q.start), q.len);
      isPrime.set(r.isPrime, at.get(q.id)![0]);
      return { id: q.id, bits: new Uint8Array(0), primes: r.count, ms: 0 };
    }, (j, r, helper) => {
      const [off, n] = at.get(j.id)!;
      const b = r as { bits: Uint8Array; primes: number };
      if (helper) unpackBits(b.bits, n, isPrime, off);
      count += b.primes;
      onProgress?.(++done / jobs.length);
    });
    return { isPrime, count, ms: performance.now() - t0, chunks: jobs.length };
  }

  terminate() { for (const w of this.workers) w?.terminate(); this.workers = []; }
}

/**
 * Wrap a WASM engine so primeWindow() calls for windows that were pre-sieved by the pool are served
 * from that result. Lets the synchronous Lab and layout code use the pool without being rewritten.
 */
export class PrefetchedEngine implements WasmEngine {
  private cache = new Map<string, { isPrime: Uint8Array; count: number }>();
  constructor(private inner: WasmEngine) {}
  async prefetch(pool: SievePool, start: bigint, len: number, onProgress?: (f: number) => void) {
    if (start + BigInt(len) > U64_MAX) return;
    const r = await pool.window(start, len, onProgress);
    this.cache.set(`${start}:${len}`, { isPrime: r.isPrime, count: r.count });
  }
  clear() { this.cache.clear(); }
  primeWindow(start: bigint, len: number) {
    const hit = this.cache.get(`${start}:${len}`);
    // hand out a copy only if the caller might mutate; lab/layout code reads only
    return hit ?? this.inner.primeWindow(start, len);
  }
  spfWindow(start: bigint, len: number, limit: number) { return this.inner.spfWindow(start, len, limit); }
  isPrime(n: bigint) { return this.inner.isPrime(n); }
  pprCounts(start: bigint, density: number, y0: number, y1: number) { return this.inner.pprCounts(start, density, y0, y1); }
  primeBits(start: bigint, len: number) { return this.inner.primeBits(start, len); }
}
