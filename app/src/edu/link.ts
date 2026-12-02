/** Find glossary mentions in text: pure, so it can be unit-tested without a DOM. */
import { GLOSSARY } from './glossary';

export interface Mention { start: number; end: number; id: string }

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const aliasToId = new Map<string, string>();
for (const g of GLOSSARY) for (const a of g.aliases) aliasToId.set(a.toLowerCase(), g.id);
const alternation = [...aliasToId.keys()].sort((a, b) => b.length - a.length).map(esc).join('|');
// letters/digits on either side mean we are inside a longer word
const RE = new RegExp(`(?<![\\p{L}\\p{N}])(${alternation})(?![\\p{L}\\p{N}])`, 'giu');

/** Mentions of terms not yet in `seen`, first mention of each only; adds the ids to `seen`. */
export function findMentions(text: string, seen: Set<string> = new Set()): Mention[] {
  const out: Mention[] = [];
  RE.lastIndex = 0;
  for (let m = RE.exec(text); m; m = RE.exec(text)) {
    const id = aliasToId.get(m[1].toLowerCase());
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push({ start: m.index, end: m.index + m[1].length, id });
  }
  return out;
}

/** Elements whose text is never linked */
export const SKIP_SELECTOR = 'button, a, input, select, textarea, label, code, svg, table, h1, h2, h3, h4, h5, h6, summary, .term, .no-terms';
/** Blocks: each gets its own "first mention" scope */
export const BLOCK_SELECTOR = 'p, li, dd, blockquote';

/** Wrap first mentions in each block of `root` in focusable term buttons. Idempotent. */
export function linkTerms(root: HTMLElement) {
  const blocks = [...root.querySelectorAll<HTMLElement>(BLOCK_SELECTOR)];
  if (root.matches(BLOCK_SELECTOR)) blocks.unshift(root);
  for (const block of blocks) {
    if (block.closest(SKIP_SELECTOR)) continue;
    const seen = new Set<string>([...block.querySelectorAll<HTMLElement>('.term')].map((e) => e.dataset.term!));
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => {
        const p = n.parentElement;
        if (!p || p.closest(SKIP_SELECTOR)) return NodeFilter.FILTER_REJECT;
        // nested blocks are handled on their own
        if (p.closest(BLOCK_SELECTOR) !== block) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const nodes: Text[] = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n as Text);
    for (const node of nodes) {
      const text = node.data;
      const ms = findMentions(text, seen);
      if (!ms.length) continue;
      const frag = document.createDocumentFragment();
      let at = 0;
      for (const m of ms) {
        if (m.start > at) frag.append(text.slice(at, m.start));
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'term'; b.dataset.term = m.id;
        b.textContent = text.slice(m.start, m.end);
        frag.append(b);
        at = m.end;
      }
      if (at < text.length) frag.append(text.slice(at));
      node.replaceWith(frag);
    }
  }
}
