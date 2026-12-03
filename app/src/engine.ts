/** Main-thread client for the compute worker. A newer scene request cancels an older one by restarting the worker. */
import type { Scene, ViewParams } from './types';
import type { LabRequest, NumberInfo, WorkerRequest, WorkerResponse } from './worker';

const spawn = (name: 'scene' | 'inspect' | 'lab') => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name });

export class Engine {
  private sceneWorker = spawn('scene');
  private inspectWorker = spawn('inspect');
  private labWorker: Worker | null = null;
  private busy = false;
  private seq = 0;
  private pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void; progress?: (f: number) => void }>();

  constructor() { this.wire(this.sceneWorker); this.wire(this.inspectWorker); }

  private wire(w: Worker) {
    w.onmessage = (ev: MessageEvent<WorkerResponse>) => {
      const m = ev.data; const p = this.pending.get(m.id);
      if (!p) return;
      if (m.type === 'progress') { p.progress?.(m.fraction); return; }
      this.pending.delete(m.id);
      if (m.type === 'error') p.reject(new Error(m.message));
      else if (m.type === 'scene') p.resolve(m.scene);
      else if (m.type === 'inspect') p.resolve(m.info);
      else if (m.type === 'lab') p.resolve({ result: m.result, engine: m.engine });
    };
  }

  scene(params: ViewParams, progress?: (f: number) => void): Promise<Scene> {
    if (this.busy) {
      // cancel: drop the in-flight job and start a fresh worker
      this.sceneWorker.terminate();
      for (const [id, p] of this.pending) if ((p as { kind?: string }).kind === 'scene') { p.reject(new Error('cancelled')); this.pending.delete(id); }
      this.sceneWorker = spawn('scene'); this.wire(this.sceneWorker);
    }
    const id = ++this.seq;
    this.busy = true;
    const req: WorkerRequest = { type: 'scene', id, params };
    return new Promise<Scene>((resolve, reject) => {
      const entry = { resolve: resolve as (v: unknown) => void, reject, progress, kind: 'scene' };
      this.pending.set(id, entry);
      this.sceneWorker.postMessage(req);
    }).finally(() => { if (this.seq === id) this.busy = false; });
  }

  inspect(n: bigint): Promise<NumberInfo> {
    const id = ++this.seq;
    const req: WorkerRequest = { type: 'inspect', id, n: n.toString() };
    return new Promise<NumberInfo>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
      this.inspectWorker.postMessage(req);
    });
  }

  /** Stop every worker (and the sieve helpers they started). Pending promises are dropped, not rejected,
   *  so nothing on an unmounted page logs an error. */
  dispose() {
    this.sceneWorker.terminate(); this.inspectWorker.terminate(); this.labWorker?.terminate();
    this.labWorker = null; this.pending.clear();
  }

  /** Lab experiments run on their own lazily-created worker so they never block the picture. */
  lab<T>(req: LabRequest): Promise<{ result: T; engine: 'wasm' | 'js' }> {
    if (!this.labWorker) { this.labWorker = spawn('lab'); this.wire(this.labWorker); }
    const id = ++this.seq;
    const msg: WorkerRequest = { type: 'lab', id, req };
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
      this.labWorker!.postMessage(msg);
    });
  }
}
