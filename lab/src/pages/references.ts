/** Further reading (lab/src/references.ts) as HTML, and the chapter page frame: the chapter body plus a right
 *  column with "On this page" and Further reading, sticky beside the body on wide screens (lab.css). */
import { KIND_LABEL, refsFor, type RefKind } from '../references';
import { esc } from '../text';

export function referencesHtml(id: string): string {
  const refs = refsFor(id);
  const groups = new Map<RefKind, typeof refs>();
  for (const r of refs) groups.set(r.kind, [...(groups.get(r.kind) ?? []), r]);
  return `<div class="refs no-terms">${[...groups].map(([k, list]) => `<h4>${KIND_LABEL[k]}</h4><ul>${list.map((r) =>
    `<li><a class="external" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.label)}<span class="ext-hint"> (external)</span></a>${r.note ? `<span class="note">${esc(r.note)}</span>` : ''}</li>`).join('')}</ul>`).join('')}</div>`;
}

/** <article> for a chapter: `body` in the reading column, then the aside (TOC filled in by wireChapter). */
export function chapterFrame(id: string, body: string, pageId = ''): string {
  return `<article class="lab-page ch"${pageId ? ` id="${pageId}"` : ''} data-chapter="${id}">
    <div class="ch-body">${body}</div>
    <aside class="ch-aside" aria-label="On this page and further reading">
      <nav class="ch-toc" aria-labelledby="toc-h-${id}"><h3 class="aside-h" id="toc-h-${id}">On this page</h3><ol></ol></nav>
      <section class="ch-refs" aria-labelledby="refs-h-${id}"><h3 class="aside-h" id="refs-h-${id}">Further reading</h3>${referencesHtml(id)}</section>
    </aside>
  </article>`;
}

const slug = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
let spy: IntersectionObserver | null = null;

/** Number the sections, fill "On this page", and highlight the section being read. */
export function wireChapter(page: HTMLElement, scroller: HTMLElement) {
  spy?.disconnect(); spy = null;
  const art = page.querySelector<HTMLElement>('article.ch');
  const ol = art?.querySelector<HTMLOListElement>('.ch-toc ol');
  if (!art || !ol) return;
  const hs = [...art.querySelectorAll<HTMLElement>('.ch-body > h3')];
  hs.forEach((h) => { h.id ||= `sec-${slug(h.textContent ?? '')}`; });
  ol.innerHTML = hs.map((h) => `<li><a href="#${h.id}" data-toc="${h.id}">${esc(h.textContent ?? '')}</a></li>`).join('')
    + `<li><a href="#refs-h-${art.dataset.chapter}" data-toc="refs-h-${art.dataset.chapter}">Further reading</a></li>`;
  ol.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-toc]');
    if (!a) return;
    e.preventDefault();   // the URL hash belongs to the router
    const t = document.getElementById(a.dataset.toc!);
    t?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (t) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
  });
  const links = new Map([...ol.querySelectorAll<HTMLAnchorElement>('a[data-toc]')].map((a) => [a.dataset.toc!, a]));
  spy = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) {
      for (const a of links.values()) a.removeAttribute('aria-current');
      links.get((en.target as HTMLElement).id)?.setAttribute('aria-current', 'location');
    }
  }, { root: scroller, rootMargin: '0px 0px -70% 0px' });
  hs.forEach((h) => spy!.observe(h));
}
