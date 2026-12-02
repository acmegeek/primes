import { describe, expect, it } from 'vitest';
import { buildScene, packPprPositions, repackScene } from '../app/src/layouts';
import { Picker } from '../app/src/render/picker';
import {
  HEX_ROW_RATIO, SQRT3, hexContains, hexCorners, hexOrient, hexQuadScale,
  hexRadius, hexTiles, hitMark, isHex, pprRowPitch,
} from '../app/src/render/hex';
import { DEFAULTS, type ViewParams } from '../app/src/types';

const params = (p: Partial<ViewParams>): ViewParams => ({ ...DEFAULTS, ...p });

describe('hex helpers', () => {
  it('identifies both orientations and the layouts that tile', () => {
    expect(isHex('hex')).toBe(true);
    expect(isHex('hex-flat')).toBe(true);
    expect(isHex('circle')).toBe(false);
    expect(hexOrient('hex')).toBe('pointy');
    expect(hexOrient('hex-flat')).toBe('flat');
    expect(hexTiles('ppr', 'hex')).toBe(true);
    expect(hexTiles('ppr-inverted', 'hex-flat')).toBe(true);
    expect(hexTiles('ppr-mirror', 'hex')).toBe(true);
    expect(hexTiles('ppr-rays', 'hex')).toBe(false);
    expect(hexTiles('ulam', 'hex')).toBe(false);
    expect(hexTiles('ppr', 'circle')).toBe(false);
  });

  it('keeps the 2018 row pitch for circles and uses √3/2 for tiled hex', () => {
    expect(pprRowPitch(10, 'circle', 'ppr')).toBeCloseTo(8.9);
    expect(pprRowPitch(10, 'hex', 'ppr')).toBeCloseTo(10 * HEX_ROW_RATIO);
    expect(pprRowPitch(10, 'hex', 'ppr-rays')).toBeCloseTo(8.9);
    expect(hexQuadScale('hex', true)[1]).toBeCloseTo(2 / SQRT3);
    expect(hexQuadScale('hex', false)).toEqual([1, 1]);
    expect(hexQuadScale('hex-flat', true)).toEqual([1, 1]);
  });

  it('pointy tiled hex: centre-to-vertex is size/√3, corners sit at the top', () => {
    const R = hexRadius(10, 'pointy', true, 0);
    expect(R).toBeCloseTo(10 / SQRT3);
    const c = hexCorners(0, 0, 10, 'pointy', true, 0);
    expect(c).toHaveLength(6);
    expect(c[0][0]).toBeCloseTo(0);
    expect(c[0][1]).toBeCloseTo(R);
    // vertical flats at x = ±size/2
    const xs = c.map(([x]) => x);
    expect(Math.max(...xs)).toBeCloseTo(5);
    expect(Math.min(...xs)).toBeCloseTo(-5);
  });

  it('contains test matches the corners and rejects the AABB corners', () => {
    for (const [orient, tile] of [['pointy', true], ['pointy', false], ['flat', true], ['flat', false]] as const) {
      const size = 10;
      const corners = hexCorners(0, 0, size, orient, tile, 0);
      for (const [x, y] of corners) expect(hexContains(x, y, size, orient, tile, 0), `${orient} tile=${tile} corner`).toBe(true);
      expect(hexContains(0, 0, size, orient, tile, 0)).toBe(true);
      // a square-corner of the AABB is outside a regular hex
      const R = hexRadius(size, orient, tile, 0);
      expect(hexContains(R, R, size, orient, tile, 0)).toBe(false);
    }
  });
});

describe('classic triangle honeycomb packing', () => {
  it('does not change circle / square geometry', () => {
    const s = buildScene(params({ rows: 50, density: 76 }));
    const cell = 10;
    expect(s.row[4]).toBe(3); expect(s.col[4]).toBe(1);
    expect(s.px[4]).toBeCloseTo(250 + cell * 1 - cell * 3 / 2 + cell / 2);
    expect(s.py[4]).toBeCloseTo(0.89 * cell * 3 + cell / 2);
  });

  it('pointy hex: row pitch is √3/2 × cell and all 6 neighbours sit at distance cell', () => {
    const s = buildScene(params({ rows: 50, density: 76, shape: 'hex' }));
    const cell = 10, rowH = cell * HEX_ROW_RATIO;
    expect(s.py[4]).toBeCloseTo(rowH * 3 + cell / 2);
    expect(s.px[5] - s.px[4]).toBeCloseTo(cell);
    expect(s.py[6] - s.py[3]).toBeCloseTo(rowH);
    // idx 4 is (y=3,x=1); its six neighbours on the lattice
    const here = 4;
    const dists = [];
    for (let i = 0; i < s.cells; i++) {
      if (i === here) continue;
      const d = Math.hypot(s.px[i] - s.px[here], s.py[i] - s.py[here]);
      if (d < cell * 1.05) dists.push(d);
    }
    expect(dists.length).toBe(6);
    for (const d of dists) expect(d).toBeCloseTo(cell);
  });

  it('flat hex uses the same centres as pointy (rows stay straight)', () => {
    const a = buildScene(params({ rows: 40, density: 76, shape: 'hex' }));
    const b = buildScene(params({ rows: 40, density: 76, shape: 'hex-flat' }));
    for (let i = 0; i < a.cells; i++) {
      expect(a.px[i]).toBeCloseTo(b.px[i]);
      expect(a.py[i]).toBeCloseTo(b.py[i]);
    }
  });

  it('repackScene moves positions only when entering or leaving hex on a tileable layout', () => {
    const s = buildScene(params({ rows: 30, density: 76, shape: 'circle' }));
    const yCircle = s.py[4];
    expect(repackScene(s, 'square')).toBe(false);
    expect(s.py[4]).toBe(yCircle);
    expect(repackScene(s, 'hex')).toBe(true);
    expect(s.py[4]).toBeCloseTo(pprRowPitch(500 / 30, 'hex', 'ppr') * 3 + (500 / 30) / 2);
    expect(repackScene(s, 'hex-flat')).toBe(false);
    expect(repackScene(s, 'circle')).toBe(true);
    expect(s.py[4]).toBeCloseTo(yCircle);
  });

  it('packPprPositions on inverted / mirror keeps those layouts’ alignment rules', () => {
    const m = buildScene(params({ layout: 'ppr-mirror', rows: 40, density: 76, shape: 'hex' }));
    for (let i = 0; i < m.cells; i++) {
      const y = m.row[i], x = m.col[i];
      if (y < 3 || x > y - 2) continue;
      const j = (y * (y - 1)) / 2 + (y - 2 - x);
      expect(m.px[i] + m.px[j]).toBeCloseTo(500);
    }
    packPprPositions(m); // idempotent
    expect(m.px[4] + m.px[(3 * 2) / 2 + (3 - 2 - 1)]).toBeCloseTo(500);
  });
});

describe('hex hit-testing', () => {
  it('picks the cell whose hex contains the point, not a circular approximation', () => {
    const s = buildScene(params({ rows: 50, density: 76, shape: 'hex' }));
    const picker = new Picker(s.px, s.py, s.size, s.bounds, 'hex', true);
    // dead-centre of cell 4
    expect(picker.pick(s.px[4], s.py[4])).toBe(4);
    // a point near a vertical flat, still inside cell 4 (hairline shrinks the hex by 1%)
    const mid = 0.4 * s.size[4]; // 40% of the way to the right neighbour, well inside
    expect(picker.pick(s.px[4] + mid, s.py[4])).toBe(4);
    expect(picker.pick(s.px[4] - mid, s.py[4])).toBe(4);
    // the exact midpoint between 4 and 5 sits in the hairline gap — neither owns it
    const gap = picker.pick((s.px[4] + s.px[5]) / 2, s.py[4]);
    expect(gap).toBe(-1);
    // a point just inside the top vertex of a pointy hex is a hit; the circular test
    // of radius size/2 would miss, because the vertex is at size/√3 ≈ 0.577 size from centre
    const R = hexRadius(s.size[4], 'pointy', true);
    const almostTip = R * 0.97;
    expect(hexContains(0, almostTip, s.size[4], 'pointy', true)).toBe(true);
    expect(hitMark(0, almostTip, s.size[4], 'circle', false)).toBe(false);
    expect(picker.pick(s.px[4], s.py[4] - almostTip)).toBe(4);
  });

  it('flat hex: a point past the side vertex of a pointy hex is a miss, but the top flat is a hit', () => {
    const size = 10;
    // pointy vertex-up tip is inside pointy, outside flat (flat’s height is smaller)
    const tip = hexRadius(size, 'pointy', true, 0) * 0.99;
    expect(hexContains(0, tip, size, 'pointy', true, 0)).toBe(true);
    expect(hexContains(0, tip, size, 'flat', true, 0)).toBe(false);
    const side = hexRadius(size, 'flat', true, 0) * 0.99;
    expect(hexContains(side, 0, size, 'flat', true, 0)).toBe(true);
  });
});
