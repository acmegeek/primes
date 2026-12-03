/** Explainer UI: level switch, glossary tooltips (Tippy.js), the Glossary panel, the Story and the explainer steps. */
import { delegate, hideAll, type Instance } from 'tippy.js';
import 'tippy.js/dist/tippy.css';
import { GLOSSARY, term } from './glossary';
import { LEVELS, level, onLevel, setLevel, t, isLevel } from './levels';
import { linkTerms } from './link';
import { EXPLAIN_STEPS } from './explain';
import { FATES, STORY, type Show } from './story';
import { LAB_HOME, SITE } from '../site';

const ext = (label: string, url: string) =>
  `<a class="external" href="${url}" target="_blank" rel="noopener noreferrer">${label}<span class="ext-hint"> (external)</span></a>`;

function tipContent(id: string): HTMLElement {
  const g = term(id);
  const el = document.createElement('div');
  el.className = 'tip';
  if (!g) { el.textContent = id; return el; }
  el.innerHTML = `<p class="tip-term">${g.term}</p><p class="tip-def">${t(g.def)}</p>
    <p class="tip-links">${g.links.slice(0, 2).map((l) => ext(l.label, l.url)).join(' · ')} · <a href="#glossary/${g.id}" data-glossary="${g.id}">Full entry</a></p>`;
  return el;
}

/** What "Full entry" does when no Glossary panel is mounted (Factoring Lab: go to its glossary page). */
let glossaryFallback: (id?: string) => void = () => {};
let openGlossary: (id?: string) => void = (id) => glossaryFallback(id);
export function setGlossaryFallback(fn: (id?: string) => void) { glossaryFallback = fn; }

/** One delegated Tippy for every `.term` button now and later. Esc closes an open tip before anything else. */
export function initTooltips(root: HTMLElement = document.body) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  delegate(root, {
    target: '.term',
    content: (ref) => tipContent((ref as HTMLElement).dataset.term ?? ''),
    allowHTML: true,
    interactive: true,
    trigger: 'mouseenter focus click',
    appendTo: () => document.body,
    popperOptions: { strategy: 'fixed' },
    theme: 'ppr',
    maxWidth: 340,
    delay: [80, 60],
    duration: reduce ? 0 : [140, 100],
    placement: 'top',
    aria: { content: 'describedby', expanded: 'auto' },
    onShow(inst: Instance) { inst.setContent(tipContent((inst.reference as HTMLElement).dataset.term ?? '')); },
  });
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (document.querySelector('[data-tippy-root]')) { hideAll({ duration: 0 }); e.stopImmediatePropagation(); }
  }, true);
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-glossary]');
    if (!a) return;
    e.preventDefault(); hideAll({ duration: 0 }); openGlossary(a.dataset.glossary);
  });
}

/** The level <select> in the top bar */
export function mountLevelSwitch(sel: HTMLSelectElement, announce: (msg: string) => void) {
  sel.innerHTML = LEVELS.map((l) => `<option value="${l.id}" title="${l.hint}">${l.label}</option>`).join('');
  sel.value = level();
  document.body.dataset.level = level();
  onLevel((l) => { document.body.dataset.level = l; });
  sel.addEventListener('change', () => {
    if (!isLevel(sel.value)) return;
    setLevel(sel.value);
    announce(`Reading level: ${LEVELS.find((l) => l.id === sel.value)!.label}. Explanations and tooltips updated.`);
  });
  onLevel((l) => { sel.value = l; });
}

/** Explainer steps; buttons keep data-step so main.ts can handle them by delegation */
export function renderExplain(ol: HTMLElement): () => void {
  const draw = () => {
    ol.innerHTML = EXPLAIN_STEPS.map((s) => `<li><p><strong>${t(s.title)}</strong> ${t(s.body)}</p>
      <button type="button" class="btn small" data-step="${s.step}">${s.button}</button></li>`).join('');
    linkTerms(ol);
  };
  draw();
  const off = onLevel(draw);
  return () => { off(); };
}

/** A–Z glossary at the current level, anchors #glossary/<id> */
export function mountGlossary(host: HTMLElement, open: () => void): { open: (id?: string) => void; dispose: () => void } {
  const draw = () => {
    const sorted = [...GLOSSARY].sort((a, b) => a.term.localeCompare(b.term));
    host.innerHTML = `<p class="hint">Every term is defined once, here and in the tooltips. Wording follows your reading level; links open in a new tab.</p>
      <dl class="glossary">${sorted.map((g) => `<div class="glossary-entry" id="glossary-${g.id}">
        <dt>${g.term}</dt><dd><p>${t(g.def)}</p><p class="tip-links">${g.links.map((l) => ext(l.label, l.url)).join(' · ')}</p></dd></div>`).join('')}</dl>`;
  };
  draw();
  const off = onLevel(draw);
  const prev = openGlossary;
  const mine = (id?: string) => {
    open();
    if (!id) return;
    const el = host.querySelector<HTMLElement>(`#glossary-${CSS.escape(id)}`);
    if (el) { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); }
  };
  openGlossary = mine;
  return {
    open: mine,
    /** stop following the level, empty the panel and hand "Full entry" back to whoever had it */
    dispose: () => { off(); host.innerHTML = ''; if (openGlossary === mine) openGlossary = prev; },
  };
}

export interface StoryHooks { show: (s: Show) => void; runLab: (cardId: string) => void; onChapter?: (i: number) => void }

/** The guided story: one chapter at a time, Previous/Next, dots, ← → keys, #story/n */
export function mountStory(host: HTMLElement, hooks: StoryHooks) {
  let i = 0;
  const draw = () => {
    const c = STORY[i];
    const fate = FATES[c.fate];
    host.innerHTML = `
      <nav class="story-dots" aria-label="Chapters">${STORY.map((s, k) => `<button type="button" class="dot${k === i ? ' on' : ''}" data-ch="${k}" aria-label="${s.id === 'origins' ? 'Origins' : `Chapter ${k}: ${s.title}`}"${k === i ? ' aria-current="step"' : ''}>${s.id === 'origins' ? '0' : k}</button>`).join('')}</nav>
      <article class="chapter" aria-labelledby="ch-title">
        <p class="eyebrow">${c.id === 'origins' ? 'Prologue' : `Chapter ${i} of ${STORY.length - 1}`}</p>
        <h3 id="ch-title" tabindex="-1">${c.title}</h3>
        <aside class="tldr" aria-label="In short"><p><strong>In short.</strong> ${t(c.short)}</p></aside>
        <div class="story-body${c.verbatim ? ' no-terms origins-quote' : ''}">${t(c.body)}</div>
        <div class="story-actions"><button type="button" class="btn primary small" data-show>${c.showLabel}</button>
          ${c.lab ? `<button type="button" class="btn small" data-lab="${c.lab}">${c.labLabel} ↗</button>` : ''}</div>
        ${c.more ? `<aside class="lab-callout" aria-label="Factoring Lab"><p>${t(c.more)}</p>
          <a class="btn primary small" href="${LAB_HOME}"${SITE === 'lab' ? '' : ' target="_blank" rel="noopener"'}>${SITE === 'lab' ? 'All Factoring Lab chapters' : 'Open Factoring Lab ↗'}</a></aside>` : ''}
        <section class="receipt" aria-label="Receipt">
          <p class="receipt-head"><span class="fate fate-${c.fate}">${fate.label}</span><span class="hint">${fate.blurb}</span></p>
          <dl>${c.receipt.map((r) => `<div><dt>${r.label}</dt><dd>${r.value}</dd></div>`).join('')}</dl>
          <p class="hint">Measured by this app (Lab and native runner, docs/progress.md). Computer experiments over finite ranges are evidence, not proofs.</p>
        </section>
      </article>
      <div class="story-nav"><button type="button" class="btn" data-prev ${i === 0 ? 'disabled' : ''}>← Previous</button>
        <button type="button" class="btn primary" data-next ${i === STORY.length - 1 ? 'disabled' : ''}>Next →</button></div>`;
    if (!c.verbatim) linkTerms(host.querySelector('.chapter')!);
    hooks.onChapter?.(i);
  };
  const go = (k: number, focus = true) => {
    i = Math.max(0, Math.min(STORY.length - 1, k)); draw();
    if (focus) host.querySelector<HTMLElement>('#ch-title')?.focus({ preventScroll: true });
  };
  host.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b || !host.contains(b)) return;
    if (b.dataset.ch) go(Number(b.dataset.ch));
    else if (b.hasAttribute('data-prev')) go(i - 1);
    else if (b.hasAttribute('data-next')) go(i + 1);
    else if (b.hasAttribute('data-show')) hooks.show(STORY[i].show);
    else if (b.dataset.lab) hooks.runLab(b.dataset.lab);
  });
  host.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).closest('input, select, textarea')) return;
    if (e.key === 'ArrowRight') { go(i + 1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { go(i - 1); e.preventDefault(); }
  });
  const off = onLevel(() => draw());
  draw();
  return { go: (k: number) => go(k, false), get index() { return i; }, dispose: () => { off(); } };
}
