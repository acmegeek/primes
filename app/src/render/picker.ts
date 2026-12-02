/** Uniform-grid spatial index over mark centres for O(1) hover picking in any layout. */
import type { ShapeId } from '../types';
import { hitMark } from './hex';

export class Picker {
  private cell: number; private ox: number; private oy: number; private cols: number; private rows: number;
  private heads: Int32Array; private next: Int32Array;

  constructor(
    private px: Float32Array,
    private py: Float32Array,
    private size: Float32Array,
    bounds: [number, number, number, number],
    private shape: ShapeId = 'circle',
    private tile = false,
  ) {
    const n = px.length;
    let maxSize = 0; for (let i = 0; i < n; i++) if (size[i] > maxSize) maxSize = size[i];
    // Pointy tiled hexes are taller than `size`; inflate the bucket so vertices stay in-range.
    const reach = this.tile && this.shape === 'hex' ? maxSize * 1.16 : maxSize;
    const [x0, y0, x1, y1] = bounds;
    this.cell = Math.max(reach, Math.sqrt(((x1 - x0) * (y1 - y0)) / Math.max(1, n)) * 1.5, 1e-6);
    this.ox = x0; this.oy = y0;
    this.cols = Math.max(1, Math.ceil((x1 - x0) / this.cell) + 1);
    this.rows = Math.max(1, Math.ceil((y1 - y0) / this.cell) + 1);
    this.heads = new Int32Array(this.cols * this.rows).fill(-1);
    this.next = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      const b = this.bucket(px[i], py[i]);
      if (b < 0) continue;
      this.next[i] = this.heads[b]; this.heads[b] = i;
    }
  }

  private bucket(x: number, y: number) {
    const c = Math.floor((x - this.ox) / this.cell), r = Math.floor((y - this.oy) / this.cell);
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return -1;
    return r * this.cols + c;
  }

  /** Index of the mark under world point (x, y), or -1. */
  pick(x: number, y: number): number {
    const c0 = Math.floor((x - this.ox) / this.cell), r0 = Math.floor((y - this.oy) / this.cell);
    let best = -1, bestD = Infinity;
    for (let r = r0 - 1; r <= r0 + 1; r++) {
      if (r < 0 || r >= this.rows) continue;
      for (let c = c0 - 1; c <= c0 + 1; c++) {
        if (c < 0 || c >= this.cols) continue;
        for (let i = this.heads[r * this.cols + c]; i !== -1; i = this.next[i]) {
          const dx = x - this.px[i], dy = y - this.py[i], d = dx * dx + dy * dy;
          if (hitMark(dx, dy, this.size[i], this.shape, this.tile) && d < bestD) { bestD = d; best = i; }
        }
      }
    }
    return best;
  }
}
