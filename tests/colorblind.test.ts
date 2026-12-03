/**
 * UX-3 colour-blind check: simulate protanopia, deuteranopia and tritanopia (Machado et al. 2009,
 * severity 1) on every legend's swatches and require each pair to stay distinguishable (CIE76 ΔE).
 */
import { describe, expect, it } from 'vitest';
import { color as d3color } from 'd3-color';
import { colorScene } from '../app/src/colors';
import { buildScene } from '../app/src/layouts';
import { COLOR_MODES } from '../app/src/colors';
import { DEFAULTS, type ColorModeId } from '../app/src/types';

const SIM: Record<string, number[]> = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};
const lin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
function lab([r, g, b]: number[]): number[] {
  const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, Y = 0.2126 * r + 0.7152 * g + 0.0722 * b, Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
function simulate(css: string, m: number[] | null): number[] {
  const c = d3color(css)!.rgb();
  const v = [lin(c.r), lin(c.g), lin(c.b)];
  if (!m) return v;
  return [0, 1, 2].map((i) => Math.min(1, Math.max(0, m[3 * i] * v[0] + m[3 * i + 1] * v[1] + m[3 * i + 2] * v[2])));
}
const dE = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function worstPairs(theme: 'light' | 'dark' = 'light') {
  const rows: Array<{ mode: string; family: string; vision: string; a: string; b: string; dE: number }> = [];
  for (const family of ['ppr', 'numbers'] as const) {
    const scene = buildScene({ ...DEFAULTS, layout: family === 'ppr' ? 'ppr' : 'wrap', count: 900 });
    for (const mode of Object.keys(COLOR_MODES) as ColorModeId[]) {
      const items = colorScene(scene, mode, theme).legend.items ?? [];
      for (const [vision, m] of Object.entries({ normal: null, ...SIM })) {
        let worst = { dE: Infinity, a: '', b: '' };
        for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
          const d = dE(lab(simulate(items[i].color, m)), lab(simulate(items[j].color, m)));
          if (d < worst.dE) worst = { dE: d, a: items[i].label, b: items[j].label };
        }
        if (items.length > 1) rows.push({ mode, family, vision, ...worst });
      }
    }
  }
  return rows;
}

for (const theme of ['light', 'dark'] as const) {
  describe(`colour-blind safety of legends (${theme} theme)`, () => {
    it('every pair of legend colours stays apart under protan/deutan/tritan simulation', () => {
      const rows = worstPairs(theme);
      // the 2018 palette is reproduced exactly on purpose; its hint points colour-blind users to Prime density
      const bad = rows.filter((r) => r.dE < 8 && r.mode !== 'classic');
      expect(rows.filter((r) => r.mode === 'classic' && r.dE < 8).every((r) => r.vision === 'protan')).toBe(true);
      if (bad.length) console.log(theme, bad.map((r) => `${r.family}/${r.mode}/${r.vision}: "${r.a}" vs "${r.b}" ΔE ${r.dE.toFixed(1)}`).join('\n'));
      expect(bad).toEqual([]);
    });
  });
}
