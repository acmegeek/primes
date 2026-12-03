/** Factoring Lab shell: router, chapter rail, a top bar whose middle belongs to the open chapter, reading levels
 *  and glossary tooltips (shared with the primes app in app/src/edu). Pages are #/ routes on /; chapter A1, the
 *  primes explainer, lives at /chapters/primes/ so its own URL state (?layout=…, #story/3) works unchanged. */
import '../../app/src/styles.css';
import './lab.css';
import { hideAll } from 'tippy.js';
import { bootLevel } from '../../app/src/edu/levels';
import { bootTheme, mountThemeMenu } from '../../app/src/design/theme';
import { initTooltips, mountGlossary, mountLevelSwitch, setGlossaryFallback } from '../../app/src/edu/ui';
import { CHAPTERS, HALVES, chapter, type Half } from './chapters';
import { homePage, sectionPage } from './pages/home';
import { plannedPage } from './pages/planned';
import { aboutPage } from './pages/about';
import { rhoPage, mountRho } from './pages/rho';
import { trialPage, mountTrial } from './pages/trial';
import { PRIMES_ROUTE, PRIMES_URL, hrefOf, routeOf } from './pages/common';
import { referencesHtml, wireChapter } from './pages/references';
import { LIVE } from './pages/live';
import { link, resetLeveled } from './text';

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
  + railLink('/#/', '/', '⌂', 'Home', '', true)
  + (['A', 'B', 'C'] as Half[]).map((h) =>
    `<h2><span class="half-letter">${h}</span><span class="label"> · ${HALVES[h].title}</span></h2>` + CHAPTERS.filter((c) => c.half === h).map((c) =>
      railLink(hrefOf(c), routeOf(c), c.code, c.title, c.status)).join('')).join('')
  + `<h2 class="more-h"><span class="label">More</span></h2>` + railLink('/#/glossary', '/glossary', 'Aa', 'Glossary', '', true) + railLink('/#/about', '/about', 'i', 'About', '', true);

// the glossary page is mounted only while it is on screen, so its entry ids never clash with a chapter's own
// Glossary panel; anywhere else, "Full entry" in a tooltip opens it
const glossaryPage = $('glossary-page');
let glossary: { open: (id?: string) => void; dispose: () => void } | null = null;
setGlossaryFallback((id) => { go(`/#/glossary${id ? `/${id}` : ''}`); });

type Route = { html: () => string; mount?: () => Promise<void> | void; title: string; app?: boolean };
let current: { unmount(): void } | null = null;
const slot = $('chapter-actions');
const DEFAULT_ACTIONS = slot.innerHTML;

/** A1 is the primes explainer itself, mounted into the chapter area with its controls in the top bar. */
function primesRoute(): Route {
  return {
    title: chapter('patterns')!.title, app: true,
    html: () => `<div class="ppr-root" id="primes-root"></div>`,
    mount: async () => {
      const seq = routeSeq;
      const { mountPrimes } = await import('../../app/src/primes/app');
      if (seq !== routeSeq) return;   // left before the module arrived
      slot.innerHTML = '';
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
  if (path === '/methods/rho') return { html: rhoPage, mount: mountRho, title: 'Pollard’s rho' };
  if (path === '/methods/trial') return { html: trialPage, mount: mountTrial, title: 'Trial division' };
  const live = LIVE[path];
  if (live) return { html: live.html, mount: live.mount, title: chapter(live.id)!.title };
  const c = CHAPTERS.find((x) => x.href === `#${path}`);
  if (c) return { html: () => plannedPage(c), title: c.title };
  return { html: () => `<article class="lab-page"><h2>Not found</h2><p><a href="/#/">Back to all chapters</a></p></article>`, title: 'Not found' };
}

/** Where we are: /chapters/primes/ (its own hash is the explainer's: #story/3, #lab…) or a #/ route on /. */
function stripIndex(pathname: string): string {
  let p = pathname.replace(/\/+$/, '');
  if (p.endsWith('/index.html')) p = p.slice(0, -'/index.html'.length);
  else if (p.endsWith('/index')) p = p.slice(0, -'/index'.length);
  return p;
}

function currentPath(): string {
  // an old /primes/… address that reached the 404 page: the explainer is chapter A1 now
  if (/^\/primes(\/|$)/.test(location.pathname) && !location.pathname.startsWith('/primes/legacy')) {
    history.replaceState(null, '', PRIMES_URL + location.search + location.hash);
  }
  // a #/ link followed from a chapter path: the lab's hash routes live on /
  if (stripIndex(location.pathname) && location.hash.startsWith('#/')) {
    history.replaceState(null, '', '/' + location.hash);
  }
  const p = stripIndex(location.pathname);
  if (p === PRIMES_ROUTE) return PRIMES_ROUTE;
  // an unknown path served as 404.html: show the Not found article, not the home page
  if (p) return p;
  return (location.hash.replace(/^#/, '') || '/').replace(/\/+$/, '') || '/';
}

let lastPath = '';
let routeSeq = 0;
function route() {
  const path = currentPath();
  if (path === lastPath) return;
  lastPath = path;
  routeSeq++;
  hideAll({ duration: 0 });
  // leave the previous chapter: release what it took, give the top bar back its section links
  current?.unmount(); current = null;
  if (slot.innerHTML !== DEFAULT_ACTIONS) slot.innerHTML = DEFAULT_ACTIONS;
  glossary?.dispose(); glossary = null;
  setRail(false);
  const isGlossary = path === '/glossary' || path.startsWith('/glossary/') || path.startsWith('glossary/');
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
    const id = path.replace(/^\/?glossary\/?/, '');
    $('lab-main').scrollTop = 0;
    if (id) glossary.open(id);
    return;
  }
  resetLeveled();
  page.innerHTML = r.html();
  document.title = path === '/' ? 'Factoring Lab: which factoring ideas work, which don’t, and how they scale' : `${r.title} · Factoring Lab`;
  if (!r.app) { link(page); wireChapter(page, $('lab-main')); }
  $('lab-main').scrollTop = 0;
  void r.mount?.();
}

/** Same-document navigation between the lab's pages, including in and out of /chapters/primes/. */
function go(href: string) {
  const u = new URL(href, location.href);
  if (u.href !== location.href) history.pushState(null, '', u.pathname + u.search + u.hash);
  route();
}
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href]');
  if (!a || a.target || a.hasAttribute('download') || a.dataset.glossary) return;
  const u = new URL(a.href, location.href);
  if (u.origin !== location.origin) return;
  const toChapter = u.pathname.replace(/\/+$/, '') === PRIMES_ROUTE;
  const toLab = u.pathname === '/' && (u.hash === '' || u.hash.startsWith('#/'));
  // a plain #/ hop on / is an ordinary hash change; everything else between lab pages is handled here
  if (!toChapter && !(toLab && location.pathname !== '/')) return;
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

window.addEventListener('hashchange', route);
window.addEventListener('popstate', route);
route();

// exposed for automated checks (scripts/check-lab.mjs)
(window as unknown as { __lab: unknown }).__lab = { chapter, route, go, get mounted() { return !!current; } };
