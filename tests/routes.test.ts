import { describe, expect, it } from 'vitest';
import { isLabPath, legacyHashToPath, normalizePath, routeUrl } from '../lab/src/routing';
import { CHAPTERS } from '../lab/src/chapters';

describe('lab routing', () => {
  it('normalizes pathnames to route keys', () => {
    expect(normalizePath('/')).toBe('/');
    expect(normalizePath('')).toBe('/');
    expect(normalizePath('/index.html')).toBe('/');
    expect(normalizePath('/methods/rho/')).toBe('/methods/rho');
    expect(normalizePath('/methods/rho/index.html')).toBe('/methods/rho');
    expect(normalizePath('/methods/rho')).toBe('/methods/rho');
  });
  it('builds canonical (trailing slash) URLs from route keys', () => {
    expect(routeUrl('/')).toBe('/');
    expect(routeUrl('/methods/rho')).toBe('/methods/rho/');
  });
  it('maps old hash links to real paths', () => {
    expect(legacyHashToPath('#/methods/rho')).toBe('/methods/rho/');
    expect(legacyHashToPath('#/graveyard/')).toBe('/graveyard/');
    expect(legacyHashToPath('#/')).toBe('/');
    expect(legacyHashToPath('#/glossary/gcd')).toBe('/glossary/#gcd');
    expect(legacyHashToPath('#story/3')).toBeNull();
    expect(legacyHashToPath('')).toBeNull();
  });
  it('leaves the 2018 page, assets and files to the browser', () => {
    expect(isLabPath('/methods/rho/')).toBe(true);
    expect(isLabPath('/chapters/primes/')).toBe(true);
    expect(isLabPath('/primes/legacy/')).toBe(false);
    expect(isLabPath('/primes/legacy/index.html')).toBe(false);
    expect(isLabPath('/assets/index-abc.js')).toBe(false);
    expect(isLabPath('/og.png')).toBe(false);
  });
  it('gives every chapter a real, unique path', () => {
    const hrefs = CHAPTERS.map((c) => c.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const h of hrefs) expect(h).toMatch(/^\/[a-z0-9-]+(\/[a-z0-9-]+)*\/$/);
  });
});
