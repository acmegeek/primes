/** Builds a Scene for any layout: runs the prime window, aggregates cells, computes positions. */
import { primeWindow } from './math/sieve';
import type { WasmEngine } from './math/wasm';
import { eulerPhi, gcd, lnBig, modSmall } from './math/ntheory';
import { LAYOUTS, type Scene, type ShapeId, type ViewParams } from './types';
import { hexTiles, markHalfHeight, pprRowPitch } from './render/hex';

export const LIMITS = { rowsMax: 5000, densityMax: 100000, countMax: 4_000_000, modulusMax: 100000 };

export function pprRowStart(y: number, density: number): number {
  return density * y * (y - 1) / 2;    // offset from window start (legacy start = 1)
}

export function validate(p: ViewParams): string | null {
  const fam = LAYOUTS[p.layout]?.family;
  if (!fam) return 'Unknown layout';
  if (fam === 'ppr') {
    if (!Number.isInteger(p.rows) || p.rows < 2 || p.rows > LIMITS.rowsMax) return `Rows must be a whole number from 2 to ${LIMITS.rowsMax}`;
    if (!Number.isInteger(p.density) || p.density < 1 || p.density > LIMITS.densityMax) return `Density must be a whole number from 1 to ${LIMITS.densityMax}`;
  } else {
    if (!Number.isInteger(p.count) || p.count < 1 || p.count > LIMITS.countMax) return `Count must be from 1 to ${LIMITS.countMax.toLocaleString()}`;
  }
  if (!Number.isInteger(p.modulus) || p.modulus < 1 || p.modulus > LIMITS.modulusMax) return `Modulus must be from 1 to ${LIMITS.modulusMax}`;
  return null;
}

export function windowLength(p: ViewParams): number {
  return LAYOUTS[p.layout].family === 'ppr' ? pprRowStart(p.rows, p.density) : p.count;
}

/** Triangle cell counts computed elsewhere (WASM, possibly split across workers). */
export interface PprCounts { counts: Uint32Array; primes: number; ms: number; engine: 'wasm' | 'js'; method: string; workers: number; remoteShare?: number }

export function buildScene(p: ViewParams, onProgress?: (f: number) => void, wasm: WasmEngine | null = null, pre?: PprCounts): Scene {
  const err = validate(p);
  if (err) throw new Error(err);
  const start = BigInt(p.start);
  const L = windowLength(p);
  const isNumbers = LAYOUTS[p.layout].family === 'numbers';
  if (!isNumbers && !pre && wasm && start + BigInt(L) < (1n << 64n)) {
    // single-thread fast path: aggregate inside WASM, skip the per-integer byte array
    const t = performance.now();
    const r = wasm.pprCounts(start, p.density, 1, p.rows);
    pre = { counts: r.counts, primes: r.primes, ms: performance.now() - t, engine: 'wasm', method: start + BigInt(L) <= 4n * 10n ** 14n ? 'exact' : 'presieve+miller-rabin', workers: 1 };
  }
  if (pre && !isNumbers) {
    const t1 = performance.now();
    const scene = buildPpr(p, start, null, pre.counts);
    scene.stats = {
      integers: L, primes: pre.primes, sieveMs: pre.ms, layoutMs: performance.now() - t1,
      method: pre.method, engine: pre.engine, certain: true, maxNumber: (start + BigInt(L) - 1n).toString(), workers: pre.workers,
    };
    return scene;
  }
  const win = primeWindow(start, L, { onProgress, wasm, spf: isNumbers });
  const t1 = performance.now();
  const scene = LAYOUTS[p.layout].family === 'ppr' ? buildPpr(p, start, win.isPrime) : buildNumbers(p, start, win.isPrime, win.spf);
  let primes = 0;
  for (let i = 0; i < L; i++) primes += win.isPrime[i];
  scene.stats = {
    integers: L, primes, sieveMs: win.ms, layoutMs: performance.now() - t1,
    method: win.method, engine: win.engine, certain: win.certain, maxNumber: (start + BigInt(L) - 1n).toString(),
  };
  return scene;
}

function alloc(p: ViewParams, family: 'ppr' | 'numbers', n: number, perCell: number): Scene {
  return {
    params: p, family, cells: n, perCell,
    px: new Float32Array(n), py: new Float32Array(n), pz: LAYOUTS[p.layout].dims === 3 ? new Float32Array(n) : null, size: new Float32Array(n), bounds: [0, 0, 1, 1],
    primes: new Uint32Array(n), offset: new Float64Array(n), stride: new Uint32Array(n),
    row: new Uint32Array(n), col: new Uint32Array(n), residue: new Uint32Array(n), modulus: new Uint32Array(n),
    g: new Uint32Array(n), spf: new Uint32Array(n), expected: new Float32Array(n),
    stats: { integers: 0, primes: 0, sieveMs: 0, layoutMs: 0, method: '', engine: 'js', certain: true, maxNumber: '' },
  };
}

/** The 2018 algorithm, generalised to any start: row y = block of D*y integers, cell x = column x. */
function buildPpr(p: ViewParams, start: bigint, isPrime: Uint8Array | null, counts?: Uint32Array): Scene {
  const R = p.rows, D = p.density;
  const n = R * (R - 1) / 2;
  const sc = alloc(p, 'ppr', n, D);
  const W = 500, cell = W / R, rowH = pprRowPitch(cell, p.shape, p.layout);
  // smallest prime factor of every g ≤ R (g divides y < R), so the cell loop does a lookup, not a trial division
  const spfTab = new Uint32Array(R + 1);
  for (let i = 2; i <= R; i++) if (spfTab[i] === 0) for (let j = i; j <= R; j += i) if (spfTab[j] === 0) spfTab[j] = i;
  let idx = 0;
  for (let y = 1; y < R; y++) {
    const off = pprRowStart(y, D);
    const base = idx;
    // count primes per column: block is D rows of y integers
    if (counts) sc.primes.set(counts.subarray(base, base + y), base);
    else for (let k = 0; k < D; k++) {
      const o = off + k * y;
      for (let x = 0; x < y; x++) if (isPrime![o + x]) sc.primes[base + x]++;
    }
    const rowStartMod = modSmall(start + BigInt(off), y);
    const phiRatio = y / eulerPhi(y);
    const lnMid = lnBig(start + BigInt(off + (D * y) / 2));
    let r = rowStartMod % y;
    for (let x = 0; x < y; x++, idx++, r = r + 1 === y ? 0 : r + 1) {
      let g = y, b = r;
      while (b !== 0) { const t = g % b; g = b; b = t; }
      sc.offset[idx] = off + x; sc.stride[idx] = y; sc.row[idx] = y; sc.col[idx] = x;
      sc.residue[idx] = r; sc.modulus[idx] = y; sc.g[idx] = g;
      sc.spf[idx] = spfTab[g];
      // structural zeros keep their (rare, tiny-n) real count so residuals are 0 there
      sc.expected[idx] = g === 1 ? Math.min(D, D * phiRatio / Math.max(1, lnMid)) : sc.primes[idx];
      // positions
      let cx: number, cy: number, sz = cell;
      switch (p.layout) {
        case 'ppr-inverted': cx = W / 2 + cell * (x - y / 2) + cell / 2; cy = rowH * (R - 1 - y) + cell / 2; break;
        case 'ppr-mirror': cx = W / 2 + cell * (x - (y - 2) / 2); cy = rowH * y + cell / 2; break;
        case 'ppr-cone': {
          // ring of circumference ~ y*cell at depth rowH*y; angle from the residue fraction
          const frac = r === 0 ? 1 : r / y;
          const th = 2 * Math.PI * frac - Math.PI / 2;
          const rad = (y * cell) / (2 * Math.PI);
          cx = rad * Math.cos(th); cy = rowH * y; sc.pz![idx] = rad * Math.sin(th);
          sz = cell * 0.9; break;
        }
        case 'ppr-rays': {
          const frac = r === 0 ? 1 : r / y;
          cx = W * frac; cy = rowH * y + cell / 2; sz = Math.min(cell, (W / y) * 0.92); break;
        }
        default: cx = W / 2 + cell * (x - y / 2) + cell / 2; cy = rowH * y + cell / 2;
      }
      sc.px[idx] = cx; sc.py[idx] = cy; sc.size[idx] = sz;
    }
  }
  if (p.layout === 'ppr-cone') { const rmax = (R * cell) / (2 * Math.PI); sc.bounds = [-rmax, 0, rmax, rowH * R]; return sc; }
  sc.bounds = pprBounds(p.layout, W, cell, rowH, R, p.shape);
  return sc;
}

function pprBounds(layout: ViewParams['layout'], W: number, cell: number, rowH: number, R: number, shape: ShapeId): [number, number, number, number] {
  if (layout === 'ppr-rays') return [-cell, 0, W + cell, rowH * R + cell];
  const halfH = markHalfHeight(cell, shape, hexTiles(layout, shape));
  // last row centre is at rowH*(R-1)+cell/2; pad so vertices clear the fit box
  return [0, 0, W, rowH * (R - 1) + cell / 2 + halfH + cell * 0.1];
}

/** Recompute PPR world positions after a shape change, without re-sieving. */
export function packPprPositions(sc: Scene): void {
  const p = sc.params;
  if (p.layout === 'ppr-rays' || p.layout === 'ppr-cone' || sc.family !== 'ppr') return;
  const R = p.rows, W = 500, cell = W / R, rowH = pprRowPitch(cell, p.shape, p.layout);
  const mid = cell / 2;
  for (let i = 0; i < sc.cells; i++) {
    const y = sc.row[i], x = sc.col[i];
    let cx: number, cy: number;
    switch (p.layout) {
      case 'ppr-inverted':
        cx = W / 2 + cell * (x - y / 2) + mid;
        cy = rowH * (R - 1 - y) + mid;
        break;
      case 'ppr-mirror':
        cx = W / 2 + cell * (x - (y - 2) / 2);
        cy = rowH * y + mid;
        break;
      default:
        cx = W / 2 + cell * (x - y / 2) + mid;
        cy = rowH * y + mid;
    }
    sc.px[i] = cx;
    sc.py[i] = cy;
    sc.size[i] = cell;
  }
  sc.bounds = pprBounds(p.layout, W, cell, rowH, R, p.shape);
}

/** Apply a new mark shape. Returns true if world positions (and therefore fit/picker) changed. */
export function repackScene(sc: Scene, shape: ShapeId): boolean {
  const prev = sc.params.shape;
  sc.params = { ...sc.params, shape };
  const moved = hexTiles(sc.params.layout, prev) !== hexTiles(sc.params.layout, shape);
  if (moved) packPprPositions(sc);
  return moved;
}


function buildNumbers(p: ViewParams, start: bigint, isPrime: Uint8Array, spf: Uint32Array): Scene {
  const L = p.count, m = p.modulus;
  const sc = alloc(p, 'numbers', L, 1);
  const startMod = modSmall(start, m);
  const phiRatio = m / eulerPhi(m);
  const lnStart = lnBig(start + BigInt(Math.floor(L / 2)));
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let tk = 1, tj = 0, tq = 0;  // tetrahedral walk state
  // ulam spiral walk state
  let ux = 0, uy = 0, dx = 1, dy = 0, segLen = 1, segPassed = 0, turns = 0;
  for (let i = 0; i < L; i++) {
    const r = (startMod + i) % m;
    const g = gcd(r, m);
    sc.primes[i] = isPrime[i]; sc.offset[i] = i; sc.stride[i] = 1; sc.row[i] = i; sc.col[i] = 0;
    sc.residue[i] = r; sc.modulus[i] = m; sc.g[i] = g;
    sc.spf[i] = isPrime[i] ? 0 : (spf[i] ?? 0);
    sc.expected[i] = g === 1 ? Math.min(1, phiRatio / Math.max(1, lnStart)) : isPrime[i];
    let x: number, y: number;
    if (p.layout === 'wrap') {
      const j = i + startMod;
      x = j % m; y = Math.floor(j / m);
    } else if (p.layout === 'cylinder') {
      const j = i + startMod;
      const th = (2 * Math.PI * (j % m)) / m, rad = m / (2 * Math.PI);
      x = rad * Math.cos(th); sc.pz![i] = rad * Math.sin(th); y = Math.floor(j / m);
    } else if (p.layout === 'pyramid') {
      if (i === 0) { tk = 1; tj = 0; tq = 0; }
      x = tq - (tk - 1) / 2; y = tk; sc.pz![i] = tj - (tk - 1) / 2;
      tq++; if (tq >= tk) { tq = 0; tj++; if (tj >= tk) { tj = 0; tk++; } }
    } else if (p.layout === 'torus') {
      const j = i + startMod;
      const turns = Math.max(1, Math.ceil((L + startMod) / m));
      const a = (2 * Math.PI * (j % m)) / m, b = (2 * Math.PI * Math.floor(j / m)) / turns;
      const rt = m / (2 * Math.PI), Rt = Math.max(turns / (2 * Math.PI), rt * 2.2);
      const ring = Rt + rt * Math.cos(a);
      x = ring * Math.cos(b); sc.pz![i] = ring * Math.sin(b); y = rt * Math.sin(a);
    } else if (p.layout === 'tetra') {
      // advance (layer k, row j, pos q) incrementally
      if (i === 0) { tk = 1; tj = 0; tq = 0; }
      x = tq - tj / 2; y = tk * 0.8164966; sc.pz![i] = tj * 0.8660254 - (tk - 1) / Math.sqrt(3);
      tq++; if (tq > tj) { tq = 0; tj++; if (tj >= tk) { tj = 0; tk++; } }
    } else {
      x = ux; y = -uy;
      ux += dx; uy += dy; segPassed++;
      if (segPassed === segLen) { segPassed = 0; [dx, dy] = [-dy, dx]; turns++; if (turns % 2 === 0) segLen++; }
    }
    sc.px[i] = x; sc.py[i] = y; sc.size[i] = 1;
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  sc.bounds = [minX - 0.5, minY - 0.5, maxX + 0.5, maxY + 0.5];
  return sc;
}
