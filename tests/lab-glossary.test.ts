/** The lab build adds terms for its later chapters (LAB_TERMS); the GitHub Pages build must not change. */
import { describe, expect, it, vi } from 'vitest';
import { LEVELS } from '../app/src/edu/levels';

describe('lab glossary terms', () => {
  it('stay out of the GitHub Pages build', async () => {
    const { GLOSSARY, LAB_TERMS } = await import('../app/src/edu/glossary');
    for (const t of LAB_TERMS) expect(GLOSSARY.some((g) => g.id === t.id), t.id).toBe(false);
  });
  it('in the lab: every level, https sources, unique aliases that the linker finds', async () => {
    vi.stubEnv('VITE_SITE', 'lab');
    vi.resetModules();
    const { GLOSSARY, LAB_TERMS } = await import('../app/src/edu/glossary');
    const { findMentions } = await import('../app/src/edu/link');
    expect(LAB_TERMS.length).toBeGreaterThanOrEqual(8);
    expect(new Set(GLOSSARY.map((g) => g.id)).size).toBe(GLOSSARY.length);
    const seen = new Map<string, string>();
    for (const g of GLOSSARY) for (const a of g.aliases) {
      const k = a.toLowerCase();
      expect(seen.get(k), `${a} in ${g.id} and ${seen.get(k)}`).toBeUndefined();
      seen.set(k, g.id);
    }
    for (const g of LAB_TERMS) {
      for (const l of LEVELS) expect(g.def[l.id]?.trim().length, `${g.id} @ ${l.id}`).toBeGreaterThan(10);
      for (const s of g.links) expect(s.url, g.id).toMatch(/^https:\/\//);
      for (const a of g.aliases) expect(findMentions(`We saw ${a} here.`).map((m) => m.id), a).toContain(g.id);
    }
    vi.unstubAllEnvs();
    vi.resetModules();
  });
});
