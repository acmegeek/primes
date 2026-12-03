/**
 * Design tokens (app/src/design/tokens.css): every text/background pair the UI uses must pass WCAG 2.2 AA
 * (4.5:1 for text, 3:1 for the focus ring and large display text). Reads the real CSS, so a token edit that
 * breaks contrast fails here. docs/10-design-language.md lists the pairs.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('app/src/design/tokens.css', 'utf8');
const tok = (name: string): string => {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css);
  if (!m) throw new Error(`token --${name} is not a hex colour`);
  return m[1];
};
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const surfaces = ['floor', 'surface-1', 'surface-2', 'surface-3'];
const text: Array<[string, string[], number]> = [
  ['ink-1', surfaces, 4.5], ['ink-2', surfaces, 4.5], ['ink-3', surfaces, 4.5],
  ['teal-ink', surfaces, 4.5], ['gold-ink', surfaces, 4.5], ['danger', ['floor', 'surface-1', 'surface-2'], 4.5],
  ['v-blue', ['surface-1', 'surface-2'], 4.5], ['v-amber', ['surface-1', 'surface-2'], 4.5], ['v-teal', ['surface-1', 'surface-2'], 4.5],
  ['v-red', ['surface-1', 'surface-2'], 4.5], ['v-orange', ['surface-1', 'surface-2'], 4.5], ['v-grey', ['surface-1', 'surface-2'], 4.5],
  ['teal-on', ['teal'], 4.5], ['gold-on', ['gold'], 4.5], ['floor', ['ink-1'], 4.5],
  ['focus', surfaces, 3], ['teal', ['floor', 'surface-1'], 3], ['gold', ['floor', 'surface-1'], 3],
];

describe('design tokens: WCAG AA contrast', () => {
  for (const [fg, bgs, min] of text) for (const bg of bgs) {
    it(`${fg} on ${bg} ≥ ${min}:1`, () => { expect(contrast(tok(fg), tok(bg))).toBeGreaterThanOrEqual(min); });
  }
  it('the surfaces step up in lightness (structure by tone)', () => {
    const l = surfaces.map((s) => lum(tok(s)));
    for (let i = 1; i < l.length; i++) expect(l[i]).toBeGreaterThan(l[i - 1]);
  });
});

describe('design tokens are shared and bundled', () => {
  it('both sites load the tokens through app/src/styles.css', () => {
    expect(readFileSync('app/src/styles.css', 'utf8').startsWith("@import './design/tokens.css';")).toBe(true);
    expect(readFileSync('lab/src/main.ts', 'utf8')).toContain("import '../../app/src/styles.css';");
  });
  it('fonts come from the bundled OFL packages, never a font CDN (COEP-safe)', () => {
    expect(css).toMatch(/@fontsource-variable\/inter/);
    expect(css + readFileSync('app/index.html', 'utf8') + readFileSync('lab/index.html', 'utf8')).not.toMatch(/fonts\.googleapis|fonts\.gstatic/);
  });
});
