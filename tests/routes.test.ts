import { describe, expect, it } from 'vitest';
import { MOVED, isLabPath, legacyHashToPath, movedPath, normalizePath, routeUrl } from '../lab/src/routing';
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
    expect(isLabPath('/graveyard/primes/')).toBe(true);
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
  it('moves the three old addresses and nothing else', () => {
    expect(movedPath('/primes/')).toBe('/graveyard/primes/');
    expect(movedPath('/primes')).toBe('/graveyard/primes/');
    expect(movedPath('/primes/old/path')).toBe('/graveyard/primes/');
    expect(movedPath('/chapters/primes/')).toBe('/graveyard/primes/');
    expect(movedPath('/weak-keys/smooth/')).toBe('/methods/smooth/');
    expect(movedPath('/primes/legacy/')).toBeNull();
    expect(movedPath('/methods/smooth/')).toBeNull();
    expect(movedPath('/graveyard/primes/')).toBeNull();
  });
  it('points every moved address at a real chapter', () => {
    const hrefs = new Set(CHAPTERS.map((c) => c.href));
    for (const to of Object.values(MOVED)) expect(hrefs.has(to)).toBe(true);
  });
  it('numbers the Methods chapters in order, with smooth numbers as B3', () => {
    const b = CHAPTERS.filter((c) => c.half === 'B').map((c) => `${c.code}:${c.href.split('/').filter(Boolean).pop()}`);
    expect(b).toEqual(['B1:trial', 'B2:rho', 'B3:smooth', 'B4:pm1', 'B5:pp1', 'B6:cfrac', 'B7:qs', 'B8:ecm', 'B9:nfs', 'B10:shor', 'B11:scaling']);
    expect(CHAPTERS.filter((c) => c.half === 'C').map((c) => c.code)).toEqual(['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7']);
  });
});
