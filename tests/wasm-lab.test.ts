import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadWasmEngine, type WasmEngine } from '../app/src/math/wasm';
import { primeWindow } from '../app/src/math/sieve';
import { buildScene } from '../app/src/layouts';
import { DEFAULTS } from '../app/src/types';
import * as lab from '../app/src/analysis/lab';
import { fft } from '../app/src/analysis/fft';
import { splitRows } from '../app/src/math/pool';
import { pprCells, unpackBits } from '../app/src/math/wasm';

let wasm: WasmEngine;
beforeAll(async () => { wasm = await loadWasmEngine(readFileSync('app/src/wasm/primes_engine.wasm')); });

const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

describe('Rust/WASM engine agrees with the TypeScript sieve', () => {
  it.each([
    ['from 0', 0n, 200_000],
    ['classic window', 1n, 4_485_000],
    ['at 1e12', 10n ** 12n, 300_000],
    ['straddling the exact/Miller–Rabin boundary', (1n << 50n) - 50_000n, 100_000],
    ['at 1e18', 10n ** 18n, 20_000],
    ['near 2^64', (1n << 64n) - 5_000n, 4_000],
  ])('%s', (_l, start, len) => {
    const js = primeWindow(start, len, {});
    const w = primeWindow(start, len, { wasm });
    expect(w.engine).toBe('wasm');
    expect(same(w.isPrime, js.isPrime)).toBe(true);
  });
  it('pi(10^7) = 664579', () => {
    expect(wasm.primeWindow(0n, 10_000_001).count).toBe(664579);
  });
  it('spf matches JS', () => {
    const js = primeWindow(10n ** 9n, 50_000, { spf: true });
    const w = primeWindow(10n ** 9n, 50_000, { wasm, spf: true });
    expect(Array.from(w.spf!)).toEqual(Array.from(js.spf!));
  });
  it.each([['1', 150, 60], ['1000000000000', 90, 40], ['500000000000000', 40, 20], ['18446744073709000000', 30, 10]])('triangle counts aggregated in WASM match JS (start %s)', (start, rows, density) => {
    const p = { ...DEFAULTS, rows, density, start };
    const js = buildScene(p, undefined, null);
    const w = buildScene(p, undefined, wasm);
    expect(Array.from(w.primes)).toEqual(Array.from(js.primes));
    expect(w.stats.primes).toBe(js.stats.primes);
    // banded, as the worker pool does it
    const bands = splitRows(rows, 5);
    const out = new Uint32Array(pprCells(1, rows));
    let total = 0;
    for (let i = 0; i + 1 < bands.length; i++) { const r = wasm.pprCounts(BigInt(start), density, bands[i], bands[i + 1]); out.set(r.counts, pprCells(1, bands[i])); total += r.primes; }
    expect(Array.from(out)).toEqual(Array.from(js.primes));
    expect(total).toBe(js.stats.primes);
  });
  it.each([[0n, 100_003], [10n ** 12n, 250_000], [10n ** 15n + 3n, 40_001]])('bit-packed windows unpack to the byte window (start %s)', (start, len) => {
    const b = wasm.primeBits(start, len);
    const bytes = wasm.primeWindow(start, len);
    expect(b.count).toBe(bytes.count);
    expect(b.bits.length).toBe(Math.ceil(len / 8));
    expect(same(unpackBits(b.bits, len), bytes.isPrime)).toBe(true);
    // chunked at byte boundaries, as the pool does it
    const out = new Uint8Array(len); const step = 8 * 1001;
    for (let at = 0; at < len; at += step) { const n = Math.min(step, len - at); unpackBits(wasm.primeBits(start + BigInt(at), n).bits, n, out, at); }
    expect(same(out, bytes.isPrime)).toBe(true);
  });
  it('splitRows balances integers', () => {
    const b = splitRows(1000, 4);
    expect(b[0]).toBe(1); expect(b.at(-1)).toBe(1000);
    const sizes = b.slice(1).map((y, i) => y * (y - 1) - b[i] * (b[i] - 1));
    expect(Math.max(...sizes) / Math.min(...sizes)).toBeLessThan(1.05);
  });
  it('scenes are identical with and without WASM', () => {
    const p = { ...DEFAULTS, rows: 120, density: 50 };
    const a = buildScene(p, undefined, null), b = buildScene(p, undefined, wasm);
    expect(Array.from(b.primes)).toEqual(Array.from(a.primes));
    expect(b.stats.engine).toBe('wasm');
  });
});

describe('lab', () => {
  it('fft round-trips and finds a pure tone', () => {
    const n = 256, re = new Float64Array(n), im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = Math.cos((2 * Math.PI * 10 * i) / n);
    const orig = re.slice();
    fft(re, im);
    expect(Math.hypot(re[10], im[10])).toBeCloseTo(n / 2, 6);
    fft(re, im, true);
    for (let i = 0; i < n; i++) expect(re[i]).toBeCloseTo(orig[i], 9);
  });
  it('predictive: wheels help, the learned triangle does not beat the wheel at 1e15', () => {
    const r = lab.predictive(10n ** 15n, 200_000, wasm);
    const w30 = r.wheels.find((w) => w.sieveUpTo === 5)!;
    expect(w30.recall).toBe(1);
    expect(Math.abs(w30.precision - w30.theory) / w30.theory).toBeLessThan(0.1);
    expect(r.wheels.at(-1)!.gainBits).toBeGreaterThan(r.wheels[0].gainBits);
    expect(r.learnedWins).toBeLessThanOrEqual(1);
  });
  it('spectrum peaks sit at fractions with small squarefree denominators', () => {
    const r = lab.spectrum(10n ** 9n, 16, wasm);
    expect(r.peaks[0].fraction).toMatch(/^\d+\/(2|3|6|30|10|15|5)$/);
    expect(r.autocorr[1]).toBeGreaterThan(r.autocorr[0]); // lag 2 (twins) beats lag 1 (parity)
  });
  it('symmetry: real primes and fake primes are equally symmetric', () => {
    const r = lab.symmetry(80, 40, wasm, 3);
    expect(r.real.residueBlankAgree).toBeGreaterThan(0.95);
    expect(Math.abs(r.real.residueCorr - r.fake.mean.residueCorr)).toBeLessThan(0.08);
  });
  it('gaps: twins match Hardy–Littlewood within 10%', () => {
    const r = lab.gaps(10n ** 12n, 2_000_000, wasm);
    const tw = r.pairs.find((p) => p.d === 2)!;
    expect(Math.abs(tw.observed - tw.expected) / tw.expected).toBeLessThan(0.1);
    const sexy = r.pairs.find((p) => p.d === 6)!;
    expect(sexy.observed / tw.observed).toBeGreaterThan(1.7);
  });
  it('race: classes share primes, 3 mod 4 leads (Chebyshev)', () => {
    const r = lab.race(1n, 2_000_000, 4, wasm);
    expect(r.a).toBe(3);
    expect(r.leadShare).toBeGreaterThan(0.9);
    const [c1, c3] = r.classes.map((c) => c.count);
    expect(Math.abs(c1 - c3) / c1).toBeLessThan(0.01);
  });
  it('pyramid and torus layouts place every mark', () => {
    for (const layout of ['pyramid', 'torus'] as const) {
      const s = buildScene({ ...DEFAULTS, layout, count: 3000, modulus: 30 }, undefined, wasm);
      expect(s.pz).not.toBeNull();
      expect(Array.from(s.px).every(Number.isFinite) && Array.from(s.pz!).every(Number.isFinite)).toBe(true);
    }
  });
});
