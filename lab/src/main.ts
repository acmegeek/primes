/** Factoring Lab shell: History API router, chapter rail, a top bar whose middle belongs to the open chapter, reading
 *  levels and glossary tooltips (shared with the primes app in app/src/edu). Every page has a real path
 *  (/methods/rho/, /graveyard/, /glossary/…) that the build prerenders (scripts/prerender-lab.mjs); chapter A1, the
 *  primes explainer, lives at /graveyard/primes/ so its own URL state (?layout=…, #story/3) works unchanged.
 *  Old /#/… links are mapped to the real paths. */
import '../../app/src/styles.css';
import './lab.css';
import { hideAll } from 'tippy.js';
import { bootLevel } from '../../app/src/edu/levels';
import { bootTheme, mountThemeMenu } from '../../app/src/design/theme';
import { initTooltips, mountGlossary, mountLevelSwitch, setGlossaryFallback } from '../../app/src/edu/ui';
import { CHAPTERS, HALVES, chapter, type Half } from './chapters';
import { MOVED, isLabPath, legacyHashToPath, movedPath, normalizePath } from './routing';
import { t } from '../../app/src/edu/levels';
import { homePage, sectionPage } from './pages/home';
import { plannedPage } from './pages/planned';
import { aboutPage } from './pages/about';
import { rhoPage, mountRho } from './pages/rho';
import { trialPage, mountTrial } from './pages/trial';
import { PRIMES_ROUTE, hrefOf, routeOf } from './pages/common';
import { esc } from './text';
import { referencesHtml, wireChapter } from './pages/references';
import { LIVE } from './pages/live';
import { link, lv, resetLeveled } from './text';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

bootLevel();
bootTheme();
mountThemeMenu($('theme-slot'));
initTooltips();
mountLevelSwitch($<HTMLSelectElement>('level'), (msg) => { $('announce').textContent = msg; });

// chapter rail. Codes (A1, B2…) stay visible when the rail collapses to a strip; the names are visually hidden
// there but still read by screen readers, and the » button (or ☰ Chapters on phones) shows the full rail.
const railLink = (href: string, route: string, code: string, label: string, cls = '', iconOnly = false) =>
  `<a href="${href}" data-route="${route}" class="${cls}" title="${code && !iconOnly ? `${code} · ` : ''}${label}"><span class="code${iconOnly ? ' icon-only' : ''}"${iconOnly ? ' aria-hidden="true"' : ''}>${code}</span><span class="label">${label}</span></a>`;
$('rail').innerHTML = `<button type="button" class="rail-expand" id="rail-expand" aria-expanded="false" aria-controls="rail" aria-label="Show chapter names" title="Show chapter names"><span aria-hidden="true">»</span></button>`
  + railLink('/', '/', '⌂', 'Home', '', true)
  + (['A', 'B', 'C'] as Half[]).map((h) =>
    `<h2><span class="half-letter">${h}</span><span class="label"> · ${HALVES[h].title}</span></h2>` + CHAPTERS.filter((c) => c.half === h).map((c) =>
      railLink(hrefOf(c), routeOf(c), c.code, c.title, c.status)).join('')).join('')
  + `<h2 class="more-h"><span class="label">More</span></h2>` + railLink('/glossary/', '/glossary', 'Aa', 'Glossary', '', true) + railLink('/about/', '/about', 'i', 'About', '', true);

// the glossary page is mounted only while it is on screen, so its entry ids never clash with a chapter's own
// Glossary panel; anywhere else, "Full entry" in a tooltip opens it
const glossaryPage = $('glossary-page');
let glossary: { open: (id?: string) => void; dispose: () => void } | null = null;
setGlossaryFallback((id) => { go(`/glossary/${id ? `#${id}` : ''}`); });

type Route = { html: () => string; staticHtml?: () => string; mount?: () => Promise<void> | void; title: string; app?: boolean; known?: boolean };
let current: { unmount(): void } | null = null;
const slot = $('chapter-bar');

/** A1 is the primes explainer itself, mounted into the chapter area with its tools in the chapter bar. */
function primesRoute(): Route {
  return {
    title: chapter('patterns')!.title, app: true,
    html: () => `<div class="ppr-root" id="primes-root"></div>`,
    // what the prerendered /graveyard/primes/ holds until the explainer mounts (and for readers without JavaScript)
    staticHtml: () => {
      const ch = chapter('patterns')!;
      return `<div class="ppr-root" id="primes-root"><article class="lab-page"><p class="eyebrow">${ch.code} · ${HALVES[ch.half].title}</p>
        <h2>${ch.title}</h2>${lv(ch.summary, 'p', 'lede')}
        <p class="no-terms">This chapter is an interactive picture of the primes (WebGL and WebAssembly), with a Story that explains it at four reading levels. It needs JavaScript. The 2018 original is at <a href="/primes/legacy/index.html">/primes/legacy/</a>.</p>
        <section class="ch-refs"><h3 class="aside-h">Further reading</h3>${referencesHtml('patterns')}</section></article></div>`;
    },
    mount: async () => {
      const seq = routeSeq;
      const { mountPrimes } = await import('../../app/src/primes/app');
      if (seq !== routeSeq) return;   // left before the module arrived
      slot.hidden = false;
      current = mountPrimes({ root: $('primes-root'), actions: slot, hosted: true, legacyHref: '/primes/legacy/index.html', references: referencesHtml('patterns') });
    },
  };
}

function resolve(path: string): Route {
  if (path === PRIMES_ROUTE) return primesRoute();
  if (path === '/' || path === '') return { html: homePage, title: 'Factoring Lab' };
  if (path === '/graveyard') return { html: () => sectionPage('A'), title: 'The graveyard' };
  if (path === '/methods') return { html: () => sectionPage('B'), title: 'Methods that work' };
  if (path === '/weak-keys') return { html: () => sectionPage('C'), title: 'Weak keys' };
  if (path === '/about') return { html: aboutPage, title: 'About' };
  if (path === '/glossary') return { html: () => '', title: 'Glossary' };
  if (path === '/methods/rho') return { html: rhoPage, mount: mountRho, title: 'Pollard’s rho' };
  if (path === '/methods/trial') return { html: trialPage, mount: mountTrial, title: 'Trial division' };
  const live = LIVE[path];
  if (live) return { html: live.html, mount: live.mount, title: chapter(live.id)!.title };
  const c = CHAPTERS.find((x) => routeOf(x) === path);
  if (c) return { html: () => plannedPage(c), title: c.title };
  return { html: () => `<article class="lab-page"><p class="eyebrow">404</p><h2>Not found</h2><p>There is no page at <code>${esc(path)}</code>.</p><p><a class="btn" href="/">← All chapters</a></p></article>`, title: 'Not found', known: false };
}

/** Every real page: the prerenderer, the sitemap and the checks read this list. */
const routeKeys = (): string[] => [...new Set(['/', '/graveyard', '/methods', '/weak-keys', '/about', '/glossary', ...CHAPTERS.map(routeOf)])];

const plain = (html: string) => { const d = document.createElement('div'); d.innerHTML = html; return (d.textContent ?? '').replace(/\s+/g, ' ').trim(); };
const HOME_DESCRIPTION = 'Receipts for factoring ideas. A graveyard of prime patterns and factoring tricks that don’t work, the methods that do (trial division, Pollard’s rho and more) with live scaling charts, and weak toy keys. Pick your reading level.';
/** The meta description of a route, at the default reading level */
function describe(path: string): string {
  if (path === '/') return HOME_DESCRIPTION;
  const half = ({ '/graveyard': 'A', '/methods': 'B', '/weak-keys': 'C' } as Record<string, Half>)[path];
  if (half) return `${HALVES[half].short}. ${plain(t(HALVES[half].intro))}`;
  if (path === '/about') return 'How Factoring Lab works: tests fixed in advance, a baseline and a positive control, toy-sized keys only, and what runs where. The math runs in your browser.';
  if (path === '/glossary') return 'Every term in Factoring Lab defined once, at four reading levels, with links to Wikipedia and MathWorld.';
  const c = CHAPTERS.find((x) => routeOf(x) === path);
  return c ? `${c.code} · ${HALVES[c.half].title}. ${plain(t(c.summary))}` : '';
}

/** Where we are: the real pathname, normalized ('/methods/rho/' → '/methods/rho'). */
function currentPath(): string {
  // an old shared /#/methods/rho link (the inline script in index.html normally got there first)
  const legacy = legacyHashToPath(location.hash);
  if (legacy) history.replaceState(null, '', legacy);
  // an address that moved (/primes/…, /chapters/primes/…, /weak-keys/smooth/): the real pages redirect before the app
  // starts, so this only catches one that reached the 404 page
  const moved = movedPath(location.pathname);
  if (moved) history.replaceState(null, '', moved + location.search + location.hash);
  return normalizePath(location.pathname);
}

let lastPath = '';
let routeSeq = 0;
/** `mount: false` renders the static page only (the prerender); `force` re-renders the current path. */
function route(opts: { path?: string; mount?: boolean; force?: boolean } = {}) {
  const path = opts.path ?? currentPath();
  if (path === lastPath && !opts.force) return;
  lastPath = path;
  routeSeq++;
  hideAll({ duration: 0 });
  // leave the previous chapter: release what it took, and clear the chapter bar (the top bar never changes)
  current?.unmount(); current = null;
  slot.hidden = true; slot.innerHTML = '';
  glossary?.dispose(); glossary = null;
  setRail(false);
  const isGlossary = path === '/glossary';
  glossaryPage.hidden = !isGlossary;
  const page = $('page');
  page.hidden = isGlossary;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('#rail a, .top-actions a[data-nav]')) {
    const r = a.dataset.route ?? `/${a.dataset.nav}`;
    a.classList.toggle('on', r === path || (r !== '/' && path.startsWith(`${r}/`) && !!a.dataset.nav));
    if (a.classList.contains('on')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  const r = isGlossary ? null : resolve(path);
  document.body.classList.toggle('chapter-app', !!r?.app);
  document.body.classList.toggle('rail-compact', !!r?.app);
  if (isGlossary || !r) {
    page.innerHTML = '';
    document.title = 'Glossary · Factoring Lab';
    glossary = mountGlossary($('lab-glossary-body'), () => {});
    $('lab-main').scrollTop = 0;
    openGlossaryFromHash();
    return;
  }
  resetLeveled();
  page.innerHTML = !opts.mount && opts.mount !== undefined && r.staticHtml ? r.staticHtml() : r.html();
  document.title = path === '/' ? 'Factoring Lab: which factoring ideas work, which don’t, and how they scale' : `${r.title} · Factoring Lab`;
  if (!r.app) { link(page); wireChapter(page, $('lab-main')); }
  $('lab-main').scrollTop = 0;
  if (opts.mount !== false) void r.mount?.();
}

function openGlossaryFromHash() {
  const id = decodeURIComponent(location.hash.replace(/^#(glossary-)?/, ''));
  if (id) glossary?.open(id);
}

/** Same-document navigation between the lab's pages, including in and out of /graveyard/primes/. */
function go(href: string) {
  const u = new URL(href, location.href);
  if (u.href !== location.href) history.pushState(null, '', u.pathname + u.search + u.hash);
  route();
  openGlossaryFromHash();
}
// real <a href> links everywhere; a plain click on a lab page is handled here (fast, keeps the shell), anything else
// (new tab, files, the 2018 page, another site) is left to the browser
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href]');
  if (!a || a.target || a.hasAttribute('download') || a.dataset.glossary) return;
  const u = new URL(a.href, location.href);
  if (u.origin !== location.origin || !isLabPath(u.pathname)) return;
  // a hash-only link on this very page (#story/3 in the explainer, a section anchor) is the page's own business,
  // except the glossary, which opens the entry named by the hash
  if (normalizePath(u.pathname) === normalizePath(location.pathname) && u.search === location.search && u.hash && !glossary) return;
  e.preventDefault();
  go(u.href);
});

// the rail: a drawer behind "Chapters" on narrow screens, and behind » when a chapter collapses it to a strip
const railToggle = $('rail-toggle');
function setRail(open: boolean, focusBack = false) {
  const was = document.body.classList.contains('rail-open');
  document.body.classList.toggle('rail-open', open);
  railToggle.setAttribute('aria-expanded', String(open));
  document.getElementById('rail-expand')?.setAttribute('aria-expanded', String(open));
  if (open) $('rail').querySelector<HTMLElement>('a.on, a')?.focus();
  else if (focusBack && was) (document.body.classList.contains('rail-compact') && innerWidth > 860 ? $('rail-expand') : railToggle).focus();
}
railToggle.addEventListener('click', () => setRail(!document.body.classList.contains('rail-open')));
$('rail-expand').addEventListener('click', () => setRail(!document.body.classList.contains('rail-open'), true));
$('rail-scrim').addEventListener('click', () => setRail(false, true));
$('rail').addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) setRail(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('rail-open')) setRail(false, true); });

// the top bar can wrap (A1's tools on a phone): drawers that hang below it follow its real height
new ResizeObserver(([e]) => document.documentElement.style.setProperty('--bar-h', `${Math.round(e.target.getBoundingClientRect().height)}px`))
  .observe(document.querySelector('.topbar')!);

window.addEventListener('hashchange', () => { if (glossary) openGlossaryFromHash(); });
window.addEventListener('popstate', () => route());
route();

// exposed for automated checks (scripts/check-lab.mjs)
(window as unknown as { __lab: unknown }).__lab = {
  chapter, route, go, get mounted() { return !!current; },
  routes: routeKeys,
  moved: MOVED,
  /** Render a route's static page without mounting its demo, and report what the prerender needs (scripts/prerender-lab.mjs) */
  snapshot(path: string) {
    route({ path, mount: false, force: true });
    const r = resolve(path);
    return {
      path, known: r.known !== false, title: document.title, description: describe(path),
      bodyClass: document.body.className, rail: $('rail').innerHTML, page: $('page').innerHTML, pageHidden: $('page').hidden,
      glossary: $('lab-glossary-body').innerHTML, glossaryHidden: glossaryPage.hidden,
    };
  },
};
