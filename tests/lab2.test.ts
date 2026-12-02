import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadWasmEngine, type WasmEngine } from '../app/src/math/wasm';
import * as l from '../app/src/analysis/lab2';

let wasm: WasmEngine;
beforeAll(async () => { wasm = await loadWasmEngine(readFileSync('app/src/wasm/primes_engine.wasm')); });

describe('lab 2', () => {
  it('E2: dead columns follow 1 - phi(w)/w', () => {
    const r = l.modulusScan(1n, 500_000, 120, wasm);
    for (const p of r.points) expect(Math.abs(p.deadObserved - p.deadPredicted)).toBeLessThanOrEqual(1.5 / p.w);
    expect(r.maxDispersion.d).toBeLessThan(3);
  });
  it('E4: real blanks and the gcd mask have the same box dimension', () => {
    const r = l.fractal(200, 76, wasm);
    expect(Math.abs(r.curves[0].dimension - r.curves[1].dimension)).toBeLessThan(0.02);
    expect(r.curves[2].dimension).toBeLessThan(r.curves[0].dimension);
  });
  it('E9: Conjecture F constants and counts', () => {
    expect(l.conjectureF(4, 2, 41)).toBeGreaterThan(6);
    const r = l.ulamLines(5000, wasm);
    for (const x of r.lines) if (x.C > 0) expect(Math.abs(x.observed - x.expected) / x.expected).toBeLessThan(0.08);
    expect(r.lines.at(-1)!.observed).toBe(0);
  });
  it('E11: measured residue information matches theory for small moduli', () => {
    const r = l.budget(10n ** 12n, 1_000_000, wasm);
    for (const p of r.points.slice(0, 5)) expect(Math.abs(p.measured! - p.theory)).toBeLessThan(0.003);
    expect(r.points.at(-1)!.fractionOfTotal).toBeLessThan(0.6);
  });
  it('E12: triangle features carry no information about a factor; the control does', () => {
    const r = l.semiprimes(32, 8000, 7, wasm);
    for (const f of r.features.slice(0, -1)) expect(f.z).toBeLessThan(4);
    expect(r.features.at(-1)!.mi).toBeGreaterThan(2);
  });
});
