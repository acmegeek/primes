/** Colour modes ("stains"): map a Scene to per-cell RGBA plus a legend that says what colour means. */
import { color as d3color } from 'd3-color';
import { interpolateCividis, interpolateRdBu, interpolateSinebow } from 'd3-scale-chromatic';
import type { ColorModeId, Scene } from './types';

export interface LegendItem { color: string; label: string }
export interface Legend {
  title: string;
  description: string;
  items?: LegendItem[];
  gradient?: { css: string; min: string; max: string };
}
export interface Coloring { rgba: Uint8Array; background: string; legend: Legend; light: boolean }

export const COLOR_MODES: Record<ColorModeId, { label: string; hint: string }> = {
  classic: { label: 'Classic 2018 colours', hint: 'The original formula: pink = few primes, grey ≈ 1 in 4, teal = many, light grey = none. Kept exactly as in 2018, so 25% and ≥ 50% look alike with red-weak vision: use Prime density instead.' },
  density: { label: 'Prime density', hint: 'Share of the cell’s numbers that are prime, on a perceptual, colour-blind-safe scale.' },
  explain: { label: 'Why blank? gcd(r, y)', hint: 'Blank cells coloured by the prime they share with the row length. Red marks a coprime cell that drew zero primes by chance.' },
  spf: { label: 'Smallest prime factor', hint: 'Sieve layers. Triangle: the shared factor of each dead column. Number layouts: smallest prime factor of each number.' },
  residue: { label: 'Residue r mod y', hint: 'Hue = remainder of the cell’s numbers modulo its row length (number layouts: modulo m). Dead classes dimmed.' },
  residual: { label: 'Real − model (noise check)', hint: 'Primes found minus the gcd + prime-number-theorem model, in standard deviations. Grey means “just noise”.' },
};

export const KILLER_COLORS: Array<[number, string, string]> = [
  [2, '#4e79a7', 'shares 2'],
  [3, '#f28e2b', 'shares 3'],
  [5, '#59a14f', 'shares 5'],
  [7, '#b07aa1', 'shares 7'],
  [11, '#edc948', 'shares 11'],
  [13, '#76b7b2', 'shares 13'],
  [Infinity, '#9c755f', 'shares a prime ≥ 17'],
];

function killerColor(p: number): string {
  for (const [lim, c] of KILLER_COLORS) if (p <= lim) return c;
  return '#9c755f';
}

const rgbCache = new Map<string, [number, number, number]>();
function rgb(css: string): [number, number, number] {
  let v = rgbCache.get(css);
  if (!v) { const c = d3color(css)!.rgb(); v = [Math.round(c.r), Math.round(c.g), Math.round(c.b)]; rgbCache.set(css, v); }
  return v;
}

function put(out: Uint8Array, i: number, c: [number, number, number], a = 255) {
  out[i * 4] = c[0]; out[i * 4 + 1] = c[1]; out[i * 4 + 2] = c[2]; out[i * 4 + 3] = a;
}

function mix(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** The exact 2018 rule: rgba(255 - ceil(ratio*512), 127, 127); ratio 0 -> #EEEEEE. CSS clamps red to [0, 255]. */
export function classicColor(ratio: number): [number, number, number] {
  if (ratio <= 0) return [0xee, 0xee, 0xee];
  return [Math.max(0, Math.min(255, 255 - Math.ceil(ratio * 512))), 127, 127];
}

const DARK = '#0f1115';
const DEAD = '#252932';

export function colorScene(s: Scene, mode: ColorModeId): Coloring {
  const n = s.cells, out = new Uint8Array(n * 4);
  const isPpr = s.family === 'ppr';
  const modLabel = isPpr ? 'y' : 'm';
  switch (mode) {
    case 'classic': {
      for (let i = 0; i < n; i++) put(out, i, classicColor(s.primes[i] / s.perCell));
      return {
        rgba: out, background: '#ffffff', light: true,
        legend: {
          title: 'Classic 2018 colours',
          description: isPpr ? `Share of the cell’s ${s.perCell} numbers that are prime (red = 255 − ⌈512 × share⌉).` : 'Prime = teal, composite = light grey.',
          items: [
            { color: '#eeeeee', label: 'no primes' }, { color: 'rgb(250,127,127)', label: '≈ 1%' },
            { color: 'rgb(204,127,127)', label: '10%' }, { color: 'rgb(127,127,127)', label: '25%' }, { color: 'rgb(0,127,127)', label: '≥ 50%' },
          ],
        },
      };
    }
    case 'density': {
      const ratios: number[] = [];
      for (let i = 0; i < n; i++) if (s.primes[i] > 0) ratios.push(s.primes[i] / s.perCell);
      ratios.sort((a, b) => a - b);
      const hi = isPpr ? (ratios[Math.floor(ratios.length * 0.99)] ?? 1) : 1;
      const dead = rgb(DEAD);
      for (let i = 0; i < n; i++) {
        const r = s.primes[i] / s.perCell;
        put(out, i, r === 0 ? dead : rgb(interpolateCividis(0.15 + 0.85 * Math.min(1, r / hi))));
      }
      return {
        rgba: out, background: DARK, light: false,
        legend: {
          title: 'Prime density', description: isPpr ? 'Share of the cell’s numbers that are prime.' : 'Bright = prime.',
          gradient: isPpr ? { css: `linear-gradient(90deg, ${[0.15, 0.4, 0.6, 0.8, 1].map((t) => interpolateCividis(t)).join(',')})`, min: '> 0', max: `${(hi * 100).toFixed(0)}%+` } : undefined,
          items: isPpr ? [{ color: DEAD, label: 'no primes' }] : [{ color: interpolateCividis(1), label: 'prime' }, { color: DEAD, label: 'composite' }],
        },
      };
    }
    case 'explain': {
      let chance = 0;
      const lit0 = rgb('#c9ced6'), lit1 = rgb('#ffffff'), comp = rgb('#3a3f4a'), anomaly = rgb('#ff3b3b');
      for (let i = 0; i < n; i++) {
        if (s.g[i] > 1) { put(out, i, rgb(killerColor(s.spf[i]))); continue; }
        if (isPpr) {
          if (s.primes[i] === 0) { put(out, i, anomaly); chance++; continue; }
          put(out, i, mix(lit0, lit1, Math.min(1, s.primes[i] / Math.max(1, s.expected[i] * 1.6))));
        } else put(out, i, s.primes[i] ? lit1 : comp);
      }
      return {
        rgba: out, background: DARK, light: false,
        legend: {
          title: `Why blank? gcd(r, ${modLabel})`,
          description: isPpr
            ? `Every number in a cell has the same remainder r mod its row length y. If gcd(r, y) > 1 the whole cell is divisible by that factor, so it holds no primes. ${chance === 0 ? 'Every blank cell here is explained.' : `${chance} coprime cell(s) drew zero primes by chance (red).`}`
            : `Numbers sharing a factor with m = ${s.params.modulus} can’t be prime (coloured by that factor). Coprime numbers: white = prime, dark = composite.`,
          items: [
            ...KILLER_COLORS.map(([, c, l]) => ({ color: c, label: l })),
            { color: '#e6e9ee', label: isPpr ? 'coprime (has primes)' : 'coprime, prime' },
            ...(isPpr ? [{ color: '#ff3b3b', label: 'coprime, 0 primes (chance)' }] : [{ color: '#3a3f4a', label: 'coprime, composite' }]),
          ],
        },
      };
    }
    case 'spf': {
      const prime = rgb('#ffffff'), neutral = rgb('#3a3f4a'), unknown = rgb('#6b6f78');
      for (let i = 0; i < n; i++) {
        if (isPpr) put(out, i, s.g[i] > 1 ? rgb(killerColor(s.spf[i])) : neutral);
        else if (s.primes[i]) put(out, i, prime);
        else if (s.spf[i] === 0) put(out, i, s.offset[i] === 0 && s.params.start === '1' ? neutral : unknown);
        else put(out, i, rgb(killerColor(s.spf[i])));
      }
      return {
        rgba: out, background: DARK, light: false,
        legend: {
          title: 'Smallest prime factor',
          description: isPpr
            ? 'The sieve, with no primes computed at all: each dead column coloured by the smallest prime it shares with the row length. Grey cells are the coprime columns where primes can live.'
            : 'Each composite number coloured by its smallest prime factor; primes are white. Watch the sieve layers stripe the layout.',
          items: [
            ...KILLER_COLORS.map(([, c, l]) => ({ color: c, label: l.replace('shares', isPpr ? 'shares' : 'spf') })),
            ...(isPpr ? [{ color: '#3a3f4a', label: 'coprime column' }] : [{ color: '#ffffff', label: 'prime' }]),
          ],
        },
      };
    }
    case 'residue': {
      const bg = rgb(DARK);
      for (let i = 0; i < n; i++) {
        const m = s.modulus[i] || 1;
        const c = rgb(interpolateSinebow(s.residue[i] / m));
        const alive = isPpr ? s.g[i] === 1 : s.primes[i] === 1;
        put(out, i, alive ? c : mix(c, bg, 0.78));
      }
      return {
        rgba: out, background: DARK, light: false,
        legend: {
          title: `Residue r mod ${modLabel}`,
          description: isPpr
            ? 'Hue = remainder r of the cell’s numbers mod the row length y, as a fraction r/y. Mirror cells r and y − r get mirror hues. Dimmed = dead class.'
            : `Hue = n mod ${s.params.modulus}. Bright = prime, dimmed = composite.`,
          gradient: { css: `linear-gradient(90deg, ${[0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => interpolateSinebow(t)).join(',')})`, min: '0', max: `${modLabel} − 1` },
        },
      };
    }
    case 'residual': {
      const dead = rgb(DEAD);
      for (let i = 0; i < n; i++) {
        const e = s.expected[i];
        if (s.g[i] > 1 || e <= 0) { put(out, i, dead); continue; }
        const z = (s.primes[i] - e) / Math.sqrt(e);
        put(out, i, rgb(interpolateRdBu(0.5 + Math.max(-0.5, Math.min(0.5, z / 6)))));
      }
      return {
        rgba: out, background: DARK, light: false,
        legend: {
          title: 'Real − model (z-score)',
          description: 'Model = “dead if gcd(r, y) > 1, otherwise (y/φ(y)) / ln n per number”. If the picture held structure beyond divisibility it would show up here as coherent shapes. It looks like static.',
          gradient: { css: `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.75, 1].map((t) => interpolateRdBu(t)).join(',')})`, min: '−3σ fewer', max: '+3σ more' },
          items: [{ color: DEAD, label: 'dead class (not modelled)' }],
        },
      };
    }
  }
}
