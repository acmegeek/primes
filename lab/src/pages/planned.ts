import type { LabChapter } from '../chapters';
import { HALVES } from '../chapters';
import { lv } from '../text';
import { verdictChip } from './common';
import { chapterFrame } from './references';

export function plannedPage(c: LabChapter): string {
  return chapterFrame(c.id, `
    <p class="eyebrow">${c.code} · ${HALVES[c.half].title}</p>
    <h2>${c.title}</h2>
    <p>${verdictChip(c.verdict)} <span class="chip-status planned">Coming in ${c.milestone}</span></p>
    ${lv(c.summary, 'p', 'lede')}
    <p class="hint no-terms">This chapter is planned. Its test, control and receipt are specified in docs/09-factoring-lab-spec.md in the
      <a href="https://github.com/acmegeek/primes" target="_blank" rel="noopener">source repository</a>.</p>
    <p><a class="btn" href="#/">← All chapters</a></p>
  `);
}
