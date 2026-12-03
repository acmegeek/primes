/**
 * Theme switching: Light is the default, the choice is one localStorage key shared by every page on the origin,
 * and the inline <head> script (which must run before first paint) agrees with theme.ts. The scripts in both
 * HTML pages are executed here against fake browser globals.
 */
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { THEME_KEY, parsePref, resolveTheme } from '../app/src/design/theme';
import { TYPE_KEY, parseType, TYPE_PAIRS } from '../app/src/design/type-preview';

const bootScript = (file: string) => {
  const m = /<head>[\s\S]*?<script>([\s\S]*?)<\/script>/.exec(readFileSync(file, 'utf8'));
  if (!m) throw new Error(`${file} has no inline theme script in <head>`);
  return m[1];
};
function run(script: string, stored: string | null | 'throw', systemDark: boolean, storedType: string | null = null) {
  const attrs: Record<string, string> = {}, style: Record<string, string> = {};
  const g = {
    document: { documentElement: { setAttribute: (k: string, v: string) => { attrs[k] = v; }, style } },
    localStorage: { getItem: (k: string) => {
      if (stored === 'throw') throw new Error('blocked');
      if (k === THEME_KEY) return stored;
      if (k === TYPE_KEY) return storedType;
      return null;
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
    expect(readFileSync('app/src/main.ts', 'utf8')).toContain('mountThemeMenu');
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
      expect(r.type).toBe('fraunces');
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

describe('type pairing preview (temporary)', () => {
  it('defaults to Fraunces + Instrument Sans', () => {
    expect(parseType(null)).toBe('fraunces');
    expect(parseType('nonsense')).toBe('fraunces');
    expect(TYPE_PAIRS).toEqual(['fraunces', 'cormorant', 'source']);
  });
  it('uses one storage key for both sites and is easy to find later', () => {
    expect(TYPE_KEY).toBe('fl-type');
    expect(readFileSync('lab/src/main.ts', 'utf8')).toContain('mountTypeMenu');
    expect(readFileSync('app/src/main.ts', 'utf8')).toContain('mountTypeMenu');
    expect(readFileSync('app/src/design/type-preview.ts', 'utf8')).toMatch(/TEMPORARY/);
  });
  const scripts = { app: bootScript('app/index.html'), lab: bootScript('lab/index.html') };
  it('the inline script sets data-type before the app module', () => {
    expect(scripts.app).toBe(scripts.lab);
    for (const f of ['app/index.html', 'lab/index.html']) {
      const h = readFileSync(f, 'utf8');
      expect(h.indexOf('fl-type')).toBeGreaterThan(0);
      expect(h.indexOf('fl-type')).toBeLessThan(h.indexOf('type="module"'));
      expect(h).toContain('id="type-slot"');
    }
  });
  it('stored pairings survive first paint, junk falls back to fraunces', () => {
    expect(run(scripts.app, 'light', false, 'cormorant').type).toBe('cormorant');
    expect(run(scripts.app, 'light', false, 'source').type).toBe('source');
    expect(run(scripts.app, 'light', false, 'junk').type).toBe('fraunces');
    expect(run(scripts.app, 'throw', false).type).toBe('fraunces');
  });
});
