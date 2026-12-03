/**
 * Theme switching: Light is the default, the choice is one localStorage key shared by every page on the origin,
 * and the inline <head> script (which must run before first paint) agrees with theme.ts. The scripts in both
 * HTML pages are executed here against fake browser globals.
 */
import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { THEME_KEY, parsePref, resolveTheme } from '../app/src/design/theme';

const bootScript = (file: string) => {
  const m = /<head>[\s\S]*?<script>([\s\S]*?)<\/script>/.exec(readFileSync(file, 'utf8'));
  if (!m) throw new Error(`${file} has no inline theme script in <head>`);
  return m[1];
};
function run(script: string, stored: string | null | 'throw', systemDark: boolean, extraStore: Record<string, string> = {}) {
  const attrs: Record<string, string> = {}, style: Record<string, string> = {};
  const g = {
    document: { documentElement: { setAttribute: (k: string, v: string) => { attrs[k] = v; }, style } },
    localStorage: { getItem: (k: string) => {
      if (stored === 'throw') throw new Error('blocked');
      if (k === THEME_KEY) return stored;
      return extraStore[k] ?? null;
    } },
    matchMedia: (q: string) => ({ matches: q.includes('dark') && systemDark }),
    window: {} as Record<string, unknown>,
  };
  g.window.matchMedia = g.matchMedia;
  runInNewContext(script, g);
  return { theme: attrs['data-theme'], pref: attrs['data-theme-pref'], colorScheme: style.colorScheme, type: attrs['data-type'] };
}

describe('theme preference', () => {
  it('defaults to light, whatever the system says', () => {
    expect(parsePref(null)).toBe('light');
    expect(parsePref('nonsense')).toBe('light');
    expect(resolveTheme(parsePref(null), true)).toBe('light');
  });
  it('resolves light / dark / system', () => {
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });
  it('uses one storage key for both sites', () => {
    expect(THEME_KEY).toBe('fl-theme');
    expect(readFileSync('lab/src/main.ts', 'utf8')).toContain('mountThemeMenu');
    expect(readFileSync('app/src/primes/app.ts', 'utf8')).toContain('mountThemeMenu');
  });
});

describe('inline <head> script (no flash of the wrong theme)', () => {
  const scripts = { app: bootScript('app/index.html'), lab: bootScript('lab/index.html') };
  it('is identical in both pages', () => { expect(scripts.app).toBe(scripts.lab); });
  const cases: Array<[string | null | 'throw', boolean, string, string]> = [
    [null, false, 'light', 'light'], [null, true, 'light', 'light'], ['junk', true, 'light', 'light'],
    ['light', true, 'light', 'light'], ['dark', false, 'dark', 'dark'],
    ['system', true, 'dark', 'system'], ['system', false, 'light', 'system'], ['throw', true, 'light', 'light'],
  ];
  for (const [stored, sysDark, theme, pref] of cases) {
    it(`stored ${JSON.stringify(stored)}, system ${sysDark ? 'dark' : 'light'} → ${theme}`, () => {
      const r = run(scripts.app, stored, sysDark);
      expect({ theme: r.theme, pref: r.pref, colorScheme: r.colorScheme }).toEqual({ theme, pref, colorScheme: theme });
      expect(r.theme).toBe(resolveTheme(parsePref(stored === 'throw' ? null : stored), sysDark));
    });
  }
  it('runs before the stylesheet and the app module', () => {
    for (const f of ['app/index.html', 'lab/index.html']) {
      const h = readFileSync(f, 'utf8');
      expect(h.indexOf('fl-theme')).toBeGreaterThan(0);
      expect(h.indexOf('fl-theme')).toBeLessThan(h.indexOf('type="module"'));
    }
  });
});

describe('the Type preview is gone', () => {
  it('does not ship type-preview.ts, a Type slot, or fl-type in the head script', () => {
    expect(existsSync('app/src/design/type-preview.ts')).toBe(false);
    for (const f of ['app/index.html', 'lab/index.html', 'app/src/main.ts', 'lab/src/main.ts']) {
      const t = readFileSync(f, 'utf8');
      expect(t).not.toMatch(/fl-type|type-slot|bootType|mountTypeMenu|type-preview/);
    }
    const css = readFileSync('app/src/design/tokens.css', 'utf8');
    expect(css).toMatch(/Source Serif 4/);
    expect(css).toMatch(/Plus Jakarta Sans/);
    expect(css).not.toMatch(/Fraunces|Instrument Sans|Cormorant|Manrope|data-type/);
  });
  it('a leftover fl-type value is ignored and does not set data-type', () => {
    const script = bootScript('app/index.html');
    const r = run(script, 'light', false, { 'fl-type': 'cormorant' });
    expect(r.type).toBeUndefined();
    expect(r.theme).toBe('light');
  });
});
