/**
 * Design tokens (app/src/design/tokens.css), light AND dark: every text/background pair the UI uses must pass
 * WCAG 2.2 AA (4.5:1 for text, 3:1 for the focus ring, field borders and chart marks). Reads the real CSS, so a token edit that
 * breaks contrast fails here. docs/10-design-language.md lists the pairs.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PALETTE } from '../app/src/colors';

const css = readFileSync('app/src/design/tokens.css', 'utf8');
type Theme = 'light' | 'dark';
const block = (open: string) => {
  const i = css.indexOf(open);
  if (i < 0) throw new Error(`no ${open} block in tokens.css`);
  return css.slice(i, css.indexOf('\n}', i));
};
const hexes = (b: string) => Object.fromEntries([...b.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map((m) => [m[1], m[2]]));
const light = hexes(block(':root {'));
const VARS: Record<Theme, Record<string, string>> = { light, dark: { ...light, ...hexes(block(':root[data-theme="dark"] {')) } };
const THEMES: Theme[] = ['light', 'dark'];
const tok = (theme: Theme, name: string): string => {
  const v = VARS[theme][name];
  if (!v) throw new Error(`token --${name} is not a hex colour in the ${theme} theme`);
  return v;
};
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const surfaces = ['floor', 'surface-1', 'surface-2', 'surface-3', 'overlay'];
const text: Array<[string, string[], number]> = [
  ['ink-1', surfaces, 4.5], ['ink-2', surfaces, 4.5], ['ink-3', surfaces, 4.5],
  ['teal-ink', surfaces, 4.5], ['gold-ink', surfaces, 4.5], ['danger', ['floor', 'surface-1', 'surface-2', 'overlay'], 4.5],
  ['v-blue', ['surface-1', 'surface-2', 'overlay'], 4.5], ['v-amber', ['surface-1', 'surface-2', 'overlay'], 4.5], ['v-teal', ['surface-1', 'surface-2', 'overlay'], 4.5],
  ['v-red', ['surface-1', 'surface-2', 'overlay'], 4.5], ['v-orange', ['surface-1', 'surface-2', 'overlay'], 4.5], ['v-grey', ['surface-1', 'surface-2', 'overlay'], 4.5],
  ['teal-on', ['teal'], 4.5], ['gold-on', ['gold'], 4.5],
  // graphics and focus: 3:1 (WCAG 1.4.11)
  ['focus', surfaces, 3], ['teal', ['floor', 'surface-1'], 3], ['gold-line', ['floor', 'surface-1', 'surface-2'], 3],
  ['field-line', ['surface-1', 'surface-2'], 3],
  ['trial', ['surface-1', 'surface-2'], 3], ['tort', ['surface-1', 'surface-2'], 3], ['amber', ['surface-1', 'surface-2'], 3], ['sky', ['surface-1', 'surface-2'], 3],
];

for (const theme of THEMES) {
  describe(`design tokens (${theme}): WCAG AA contrast`, () => {
    for (const [fg, bgs, min] of text) for (const bg of bgs) {
      it(`${fg} on ${bg} ≥ ${min}:1`, () => { expect(contrast(tok(theme, fg), tok(theme, bg))).toBeGreaterThanOrEqual(min); });
    }
    it('the surfaces are told apart by tone', () => {
      const l = ['floor', 'surface-1', 'surface-2', 'surface-3', 'surface-4'].map((s) => lum(tok(theme, s)));
      if (theme === 'dark') for (let i = 1; i < l.length; i++) expect(l[i]).toBeGreaterThan(l[i - 1]);
      else { expect(l[1]).toBeGreaterThan(l[0]); for (let i = 2; i < l.length; i++) expect(l[i]).toBeLessThan(l[i - 1]); } // white panels, wells step down
    });
    it('the stage colour matches the colour WebGL clears to (colors.ts)', () => {
      expect(tok(theme, 'stage').toLowerCase()).toBe(PALETTE[theme].bg.toLowerCase());
    });
  });
}

describe('design tokens: the two themes define the same names', () => {
  it('every colour token set for dark exists for light, and the reverse', () => {
    const names = (b: string) => [...b.matchAll(/--([a-z0-9-]+):/g)].map((m) => m[1]);
    const l = names(block(':root {')), d = names(block(':root[data-theme="dark"] {'));
    for (const k of d) expect(l, `--${k} missing from the light theme`).toContain(k);
    // the light block also carries the theme-independent type, space, shape and motion tokens
    for (const k of l) if (!/^(sans|display|serif|mono|t-|lh-|w-|s\d|r$|r-|quick|calm|ease|letter-)/.test(k)) expect(d, `--${k} missing from the dark theme`).toContain(k);
  });
});

describe('design tokens are shared and bundled', () => {
  it('both sites load the tokens through app/src/styles.css', () => {
    expect(readFileSync('app/src/styles.css', 'utf8').startsWith("@import './design/tokens.css';")).toBe(true);
    expect(readFileSync('lab/src/main.ts', 'utf8')).toContain("import '../../app/src/styles.css';");
  });
  it('fonts come from the bundled OFL packages, never a font CDN (COEP-safe)', () => {
    expect(css).toMatch(/@fontsource-variable\/source-serif-4/);
    expect(css).toMatch(/@fontsource-variable\/plus-jakarta-sans/);
    expect(css).toMatch(/@fontsource-variable\/jetbrains-mono/);
    expect(css).not.toMatch(/fraunces|instrument-sans|cormorant-garamond|manrope/);
    expect(css + readFileSync('app/index.html', 'utf8') + readFileSync('lab/index.html', 'utf8')).not.toMatch(/fonts\.googleapis|fonts\.gstatic/);
  });
});
