import { CHAPTERS, HALVES, VERDICTS, type Half, type LabChapter } from '../chapters';
import { lv } from '../text';

/** The primes explainer: its own page on this site (/primes/); in dev it runs from `pnpm dev`. */
export const PRIMES_URL = import.meta.env.DEV ? 'http://localhost:5178/' : '/primes/';
export const hrefOf = (c: LabChapter) => (c.href === '/primes/' ? PRIMES_URL : c.href);

export const verdictChip = (v: LabChapter['verdict']) =>
  `<span class="fate fate-${v}" title="${VERDICTS[v].blurb}">${VERDICTS[v].label}</span>`;

export function card(c: LabChapter): string {
  const inner = `<div class="row"><span class="code">${c.code}</span>
      <span class="chip-status ${c.status}">${c.status === 'live' ? 'Live' : `Planned · ${c.milestone}`}</span></div>
    <h4>${c.title}</h4>${lv(c.summary)}<div class="verdict-row">${verdictChip(c.verdict)}</div>`;
  return `<a class="ch-card ${c.status}" href="${hrefOf(c)}" data-chapter="${c.id}">${inner}</a>`;
}

export function halfSection(h: Half, heading: 'h2' | 'h3' = 'h3'): string {
  const H = HALVES[h];
  return `<section class="half" aria-labelledby="half-${h}">
    <div class="half-head"><span class="letter">${h}</span><${heading} id="half-${h}">${H.title}</${heading}><span class="hint">${H.short}</span></div>
    ${lv(H.intro)}
    <div class="cards">${CHAPTERS.filter((c) => c.half === h).map(card).join('')}</div>
  </section>`;
}

export const ETHICS = `<p class="ethics no-terms"><strong>Toy numbers only.</strong> Every number factored here is generated in your browser and is at most 64 bits.
  There is no way to load a real key, and the weak-key chapters exist to show why proper key generation rules each weakness out.</p>`;
