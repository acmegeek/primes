import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { buildScene } from '../app/src/layouts';
import { classicColor, colorScene } from '../app/src/colors';
import { DEFAULTS, type ViewParams } from '../app/src/types';

const golden = JSON.parse(readFileSync(new URL('./golden/ppr_counts.json', import.meta.url), 'utf8'));
const params = (p: Partial<ViewParams>): ViewParams => ({ ...DEFAULTS, ...p });

describe('classic PPR reproduces the 2018 app exactly (golden = analysis/ppr_model.py)', () => {
  it('50 x 76: every cell count', () => {
    const s = buildScene(params({ rows: 50, density: 76 }));
    expect(s.cells).toBe(golden['50x76'].cells);
    expect(Array.from(s.primes)).toEqual(golden['50x76'].counts);
  });
  it('300 x 100: checksum of all 44,850 counts', () => {
    const s = buildScene(params({ rows: 300, density: 100 }));
    const c = Array.from(s.primes);
    expect(c.length).toBe(golden['300x100'].cells);
    expect(createHash('sha256').update(c.join(',')).digest('hex')).toBe(golden['300x100'].sha256);
  });
  it('every blank cell shares a factor with its row length (50 x 76)', () => {
    const s = buildScene(params({ rows: 50, density: 76 }));
    for (let i = 0; i < s.cells; i++) if (s.primes[i] === 0) expect(s.g[i]).toBeGreaterThan(1);
  });
  it('geometry matches the SVG layout (centre = top-left + cell/2)', () => {
    const s = buildScene(params({ rows: 50, density: 76 }));
    const cell = 10;
    // row 3, x = 1 is index 3 + 1 = 4
    expect(s.row[4]).toBe(3); expect(s.col[4]).toBe(1);
    expect(s.px[4]).toBeCloseTo(250 + cell * 1 - cell * 3 / 2 + cell / 2);
    expect(s.py[4]).toBeCloseTo(0.89 * cell * 3 + cell / 2);
  });
  it('mirror-aligned layout puts residue partners symmetric about x = 250', () => {
    const s = buildScene(params({ layout: 'ppr-mirror', rows: 40, density: 76 }));
    for (let i = 0; i < s.cells; i++) {
      const y = s.row[i], x = s.col[i];
      if (y < 3 || x > y - 2) continue;
      const j = (y * (y - 1)) / 2 + (y - 2 - x);
      expect(s.px[i] + s.px[j]).toBeCloseTo(500);
      expect(s.residue[i] + s.residue[j]).toBe(y);
      expect(s.g[i]).toBe(s.g[j]);
    }
  });
});

describe('colours', () => {
  it('legacy formula', () => {
    expect(classicColor(0)).toEqual([0xee, 0xee, 0xee]);
    expect(classicColor(0.25)).toEqual([127, 127, 127]);
    expect(classicColor(0.9)).toEqual([0, 127, 127]);
    expect(classicColor(1 / 76)).toEqual([255 - Math.ceil(512 / 76), 127, 127]);
  });
  it('every mode colours every cell', () => {
    const s = buildScene(params({ rows: 30, density: 76 }));
    for (const m of ['classic', 'density', 'explain', 'spf', 'residue', 'residual'] as const) {
      const c = colorScene(s, m);
      expect(c.rgba.length).toBe(s.cells * 4);
      for (let i = 3; i < c.rgba.length; i += 4) expect(c.rgba[i]).toBe(255);
    }
  });
});

describe('number layouts', () => {
  it('wrap puts n in column n mod m', () => {
    const s = buildScene(params({ layout: 'wrap', modulus: 30, count: 900, start: '1' }));
    for (let i = 0; i < s.cells; i++) expect(s.px[i]).toBe((1 + i) % 30);
  });
  it('ulam spiral visits distinct lattice points', () => {
    const s = buildScene(params({ layout: 'ulam', count: 10000 }));
    const seen = new Set<string>();
    for (let i = 0; i < s.cells; i++) seen.add(`${s.px[i]},${s.py[i]}`);
    expect(seen.size).toBe(10000);
  });
});
