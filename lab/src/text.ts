/** Leveled text blocks: `lv(key, text)` renders a block at the current reading level and keeps it
 *  in sync when the level changes, with glossary terms auto-linked (shared with the primes app). */
import { onLevel, t, type Leveled } from '../../app/src/edu/levels';
import { linkTerms } from '../../app/src/edu/link';

const registry = new Map<string, Leveled>();
let n = 0;

export function lv(x: Leveled, tag: 'p' | 'span' | 'li' = 'p', cls = ''): string {
  const key = `lv${n++}`;
  registry.set(key, x);
  return `<${tag} data-lv="${key}"${cls ? ` class="${cls}"` : ''}>${t(x)}</${tag}>`;
}

export function refreshLeveled(root: ParentNode = document) {
  for (const el of root.querySelectorAll<HTMLElement>('[data-lv]')) {
    const x = registry.get(el.dataset.lv!);
    if (x) el.innerHTML = t(x);
  }
}

/** Auto-link glossary terms in a freshly rendered page. */
export function link(root: HTMLElement) { linkTerms(root); }

// chapter A1 links its own terms (and its controls must never get term buttons)
onLevel(() => { refreshLeveled(); const page = document.getElementById('page'); if (page && !document.body.classList.contains('chapter-app')) linkTerms(page); });

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Forget the previous page's blocks (one page is on screen at a time). */
export function resetLeveled() { registry.clear(); }
