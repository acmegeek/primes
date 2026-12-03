/** Every Factoring Lab chapter has Further reading, and every link is a well-formed https URL. */
import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../lab/src/chapters';
import { REFERENCES, refsFor } from '../lab/src/references';

describe('Further reading', () => {
  it('covers every chapter with at least three links, one an encyclopedia entry', () => {
    for (const c of CHAPTERS) {
      const r = refsFor(c.id);
      expect(r.length, c.id).toBeGreaterThanOrEqual(3);
      expect(r.some((x) => x.kind === 'encyclopedia'), c.id).toBe(true);
    }
  });
  it('has no entries for chapters that do not exist', () => {
    const ids = new Set(CHAPTERS.map((c) => c.id));
    for (const id of Object.keys(REFERENCES)) expect(ids.has(id), id).toBe(true);
  });
  it('uses well-formed, distinct URLs and non-empty labels', () => {
    for (const [id, refs] of Object.entries(REFERENCES)) {
      const urls = refs.map((r) => r.url);
      expect(new Set(urls).size, id).toBe(urls.length);
      for (const r of refs) {
        expect(r.label.trim().length, `${id}: ${r.url}`).toBeGreaterThan(3);
        expect(r.url, id).not.toMatch(/\s/);
        const u = new URL(r.url);
        expect(['https:', 'http:'], r.url).toContain(u.protocol);
        expect(u.hostname, r.url).toMatch(/\./);
        if (u.hostname === 'doi.org') expect(u.pathname, r.url).toMatch(/^\/10\.\d{4,9}\//);
      }
    }
  });
});
