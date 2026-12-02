import { describe, expect, it } from 'vitest';
import { GLOSSARY } from '../app/src/edu/glossary';
import { findMentions } from '../app/src/edu/link';
import { STORY, FATES, ORIGINS_HTML } from '../app/src/edu/story';
import { CARD_TEXT, SURPRISE } from '../app/src/edu/verdicts';
import { EXPLAIN_STEPS } from '../app/src/edu/explain';
import { initialLevel, LEVELS, type Leveled } from '../app/src/edu/levels';

const LV = LEVELS.map((l) => l.id);
const full = (x: Leveled, where: string) => { for (const l of LV) expect(x[l]?.trim().length, `${where} @ ${l}`).toBeGreaterThan(10); };

describe('glossary', () => {
  it('has at least 25 terms, unique ids, every level, https sources', () => {
    expect(GLOSSARY.length).toBeGreaterThanOrEqual(25);
    expect(new Set(GLOSSARY.map((g) => g.id)).size).toBe(GLOSSARY.length);
    for (const g of GLOSSARY) {
      full(g.def, g.id);
      expect(g.links.length, g.id).toBeGreaterThan(0);
      for (const l of g.links) expect(l.url, g.id).toMatch(/^https:\/\//);
      expect(g.aliases.length, g.id).toBeGreaterThan(0);
    }
  });
  it('covers the terms Sam named', () => {
    const ids = new Set(GLOSSARY.map((g) => g.id));
    for (const id of ['hl', 'chebyshev', 'orchard', 'sieve', 'residue', 'miller-rabin', 'fractal']) expect(ids.has(id), id).toBe(true);
  });
  it('no alias belongs to two terms, and every alias is found in a sentence', () => {
    const seen = new Map<string, string>();
    for (const g of GLOSSARY) for (const a of g.aliases) {
      const k = a.toLowerCase();
      expect(seen.get(k), `${a} in ${g.id} and ${seen.get(k)}`).toBeUndefined();
      seen.set(k, g.id);
      const ms = findMentions(`We saw ${a} here.`);
      expect(ms.map((m) => m.id), a).toContain(g.id);
    }
  });
});

describe('findMentions', () => {
  it('links only the first mention of each term', () => {
    const ms = findMentions('The gcd rule: gcd(r, y) > 1 means a blank; the sieve and the sieve again.');
    expect(ms.map((m) => m.id)).toEqual(['gcd', 'sieve']);
  });
  it('respects word boundaries and prefers the longest alias', () => {
    expect(findMentions('gcdx and xgcd and residuesque')).toEqual([]);
    const ms = findMentions('Run the Sieve of Eratosthenes.');
    expect(ms).toHaveLength(1);
    expect(ms[0]).toMatchObject({ id: 'sieve', start: 8, end: 29 });
  });
  it('skips terms already seen in the block', () => {
    expect(findMentions('Chebyshev’s bias again', new Set(['chebyshev']))).toEqual([]);
  });
});

describe('story, explainer, verdicts', () => {
  it('9 chapters (Origins plus 8) with every level, a show action and a receipt', () => {
    expect(STORY).toHaveLength(9);
    expect(STORY[0].id).toBe('origins');
    expect(STORY[0].verbatim).toBe(true);
    for (const c of STORY) {
      full(c.short, `${c.id}.short`); full(c.body, `${c.id}.body`);
      expect(c.receipt.length, c.id).toBeGreaterThan(0);
      expect(FATES[c.fate], c.id).toBeDefined();
      if (c.lab) expect(CARD_TEXT[c.lab], c.lab).toBeDefined();
    }
  });
  it('every chapter body links at least one glossary term at every level', () => {
    for (const c of STORY.filter((c) => !c.verbatim)) for (const l of LV) expect(findMentions(c.body[l]).length, `${c.id} @ ${l}`).toBeGreaterThan(0);
  });
  it('Origins quotes the 2018 header verbatim, at every level, with the original links', () => {
    const c = STORY[0];
    for (const l of LV) {
      expect(c.body[l], l).toBe(ORIGINS_HTML);
      expect(c.short[l], l).toBe(c.short.teen);
    }
    expect(ORIGINS_HTML).toContain('http://www.gibney.de/parallax_primes');
    expect(ORIGINS_HTML).toContain('http://www.novaspivack.com/science/we-have-discovered-a-new-pattern-in-the-prime-numbers-parallax-compression');
    expect(ORIGINS_HTML).toContain('I was inspired to use circles vs squares, and have them stack nicely.');
    expect(ORIGINS_HTML).toContain('This is still a work in progress.');
  });
  it('the Lab has plain text for every experiment card', () => {
    for (const id of ['predict', 'scan', 'spectrum', 'fractal', 'gaps', 'race', 'symmetry', 'ulam', 'budget', 'semiprimes']) {
      full(CARD_TEXT[id].ask, `${id}.ask`); full(CARD_TEXT[id].answer, `${id}.answer`);
    }
    full(SURPRISE, 'surprise');
  });
  it('five explainer steps at every level', () => {
    expect(EXPLAIN_STEPS.map((s) => s.step)).toEqual(['cell', 'explain', 'mirror', 'rays', 'residual']);
    for (const s of EXPLAIN_STEPS) { full(s.body, s.step); for (const l of LV) expect(s.title[l].length).toBeGreaterThan(3); }
  });
});

describe('reading level', () => {
  const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
  it('defaults to high school', () => { expect(initialLevel('', mem())).toBe('teen'); });
  it('URL wins and is remembered', () => {
    const s = mem();
    expect(initialLevel('?level=pro', s)).toBe('pro');
    expect(initialLevel('', s)).toBe('pro');
  });
  it('ignores junk', () => { const s = mem(); s.setItem('ppr.level', 'phd'); expect(initialLevel('?level=x', s)).toBe('teen'); });
});
