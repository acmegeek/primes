/** Factoring Lab shell: hash router, chapter rail, reading levels and glossary tooltips
 *  (shared with the primes app in app/src/edu). */
import '../../app/src/styles.css';
import './lab.css';
import { hideAll } from 'tippy.js';
import { bootLevel } from '../../app/src/edu/levels';
import { bootTheme, mountThemeMenu } from '../../app/src/design/theme';
import { bootType, mountTypeMenu } from '../../app/src/design/type-preview';
import { initTooltips, mountGlossary, mountLevelSwitch } from '../../app/src/edu/ui';
import { CHAPTERS, HALVES, chapter, type Half } from './chapters';
import { homePage, sectionPage } from './pages/home';
import { plannedPage } from './pages/planned';
import { aboutPage } from './pages/about';
import { rhoPage, mountRho } from './pages/rho';
import { trialPage, mountTrial } from './pages/trial';
import { hrefOf } from './pages/common';
import { link, resetLeveled } from './text';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

bootLevel();
bootTheme();
bootType();
mountTypeMenu($('type-slot'));
mountThemeMenu($('theme-slot'));
initTooltips();
mountLevelSwitch($<HTMLSelectElement>('level'), (msg) => { $('announce').textContent = msg; });

// chapter rail
$('rail').innerHTML = `<a href="#/" data-route="/">Home</a>` + (['A', 'B', 'C'] as Half[]).map((h) =>
  `<h2>${h} · ${HALVES[h].title}</h2>` + CHAPTERS.filter((c) => c.half === h).map((c) =>
    `<a href="${hrefOf(c)}" data-route="${c.href.replace(/^#/, '')}" class="${c.status}"><span class="code">${c.code}</span><span>${c.title}</span></a>`).join('')).join('')
  + `<h2>More</h2><a href="#/glossary" data-route="/glossary">Glossary</a><a href="#/about" data-route="/about">About</a>`;

const glossaryPage = $('glossary-page');
// tooltips' "Full entry" opens the glossary page synchronously, then scrolls to the entry
mountGlossary($('glossary-body'), () => { if (location.hash !== '#/glossary') { history.pushState(null, '', '#/glossary'); route(); } });

type Route = { html: () => string; mount?: () => Promise<void> | void; title: string };

function resolve(path: string): Route {
  if (path === '/' || path === '') return { html: homePage, title: 'Factoring Lab' };
  if (path === '/graveyard') return { html: () => sectionPage('A'), title: 'The graveyard' };
  if (path === '/methods') return { html: () => sectionPage('B'), title: 'Methods that work' };
  if (path === '/weak-keys') return { html: () => sectionPage('C'), title: 'Weak keys' };
  if (path === '/about') return { html: aboutPage, title: 'About' };
  if (path === '/methods/rho') return { html: rhoPage, mount: mountRho, title: 'Pollard’s rho' };
  if (path === '/methods/trial') return { html: trialPage, mount: mountTrial, title: 'Trial division' };
  const c = CHAPTERS.find((x) => x.href === `#${path}`);
  if (c) return { html: () => plannedPage(c), title: c.title };
  return { html: () => `<article class="lab-page"><h2>Not found</h2><p><a href="#/">Back to all chapters</a></p></article>`, title: 'Not found' };
}

let lastPath = '';
function route() {
  const path = (location.hash.replace(/^#/, '') || '/').replace(/\/+$/, '') || '/';
  if (path === lastPath) return;
  lastPath = path;
  hideAll({ duration: 0 });
  const isGlossary = path === '/glossary' || path.startsWith('glossary/');
  glossaryPage.hidden = !isGlossary;
  const page = $('page');
  page.hidden = isGlossary;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('#rail a, .top-actions a[data-nav]')) {
    const r = a.dataset.route ?? `/${a.dataset.nav}`;
    a.classList.toggle('on', r === path || (r !== '/' && path.startsWith(`${r}/`) && !!a.dataset.nav));
    if (a.classList.contains('on')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  if (isGlossary) {
    document.title = 'Glossary · Factoring Lab';
    const id = path.startsWith('glossary/') ? path.slice('glossary/'.length) : '';
    $('lab-main').scrollTop = 0;
    if (id) document.getElementById(`glossary-${id}`)?.scrollIntoView({ block: 'start' });
    return;
  }
  const r = resolve(path);
  resetLeveled();
  page.innerHTML = r.html();
  document.title = path === '/' ? 'Factoring Lab: which factoring ideas work, which don’t, and how they scale' : `${r.title} · Factoring Lab`;
  link(page);
  $('lab-main').scrollTop = 0;
  void r.mount?.();
}

// narrow screens: the rail is a drawer behind "Chapters"
const railToggle = $('rail-toggle');
const setRail = (open: boolean, focusBack = false) => {
  document.body.classList.toggle('rail-open', open);
  railToggle.setAttribute('aria-expanded', String(open));
  if (open) $('rail').querySelector<HTMLElement>('a.on, a')?.focus();
  else if (focusBack) railToggle.focus();
};
railToggle.addEventListener('click', () => setRail(!document.body.classList.contains('rail-open')));
$('rail-scrim').addEventListener('click', () => setRail(false, true));
$('rail').addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) setRail(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('rail-open')) setRail(false, true); });

window.addEventListener('hashchange', route);
route();

// exposed for automated checks (scripts/check-lab.mjs)
(window as unknown as { __lab: unknown }).__lab = { chapter, route };
