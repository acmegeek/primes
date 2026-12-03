/**
 * Light / Dark / System, shared by the primes app and Factoring Lab.
 *
 * - The choice lives in localStorage under THEME_KEY, so every page on one origin (factoringlab.dev and
 *   factoringlab.dev/primes/) agrees. Light is the default; "system" follows prefers-color-scheme live.
 * - <html data-theme="light|dark"> carries the resolved theme and data-theme-pref the choice. The inline
 *   script in each page's <head> sets both before first paint (tests/theme.test.ts keeps the copies in sync
 *   with resolveTheme below and runs them), and bootTheme() takes over once the module loads.
 * - Everything that cannot read CSS variables (the WebGL background, canvas ink) listens with onTheme().
 */
export type ThemePref = 'light' | 'dark' | 'system';
export type Theme = 'light' | 'dark';
export const THEME_KEY = 'fl-theme';
export const THEME_PREFS: ThemePref[] = ['light', 'dark', 'system'];
const LABEL: Record<ThemePref, string> = { light: 'Light', dark: 'Dark', system: 'System' };

export const parsePref = (v: unknown): ThemePref => (v === 'dark' || v === 'system' ? v : 'light');
export const resolveTheme = (pref: ThemePref, systemDark: boolean): Theme => (pref === 'dark' || (pref === 'system' && systemDark) ? 'dark' : 'light');

const mq = (): MediaQueryList | null => (typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null);
const listeners = new Set<(t: Theme, pref: ThemePref) => void>();

export function readPref(): ThemePref {
  try { return parsePref(localStorage.getItem(THEME_KEY)); } catch { return 'light'; }
}
/** The theme on screen right now. */
export function theme(): Theme { return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'; }
export function pref(): ThemePref { return parsePref(document.documentElement.dataset.themePref); }
export function onTheme(fn: (t: Theme, pref: ThemePref) => void): () => void { listeners.add(fn); return () => listeners.delete(fn); }

function apply(p: ThemePref) {
  const t = resolveTheme(p, !!mq()?.matches);
  const el = document.documentElement, changed = el.dataset.theme !== t || el.dataset.themePref !== p;
  el.dataset.theme = t; el.dataset.themePref = p; el.style.colorScheme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#110f0c' : '#f7f1e6');
  if (changed) listeners.forEach((fn) => fn(t, p));
}

export function setPref(p: ThemePref) {
  try { localStorage.setItem(THEME_KEY, p); } catch { /* private mode: the choice lasts for this page only */ }
  apply(p);
}

let booted = false;
export function bootTheme() {
  if (booted) return; booted = true;
  apply(readPref());
  mq()?.addEventListener?.('change', () => { if (pref() === 'system') apply('system'); });
  // another tab, or the other site on this origin, changed the choice
  addEventListener('storage', (e: StorageEvent) => { if (e.key === THEME_KEY || e.key === null) apply(readPref()); });
}

const ICON: Record<ThemePref, string> = {
  light: '<circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1"/>',
  dark: '<path d="M13.2 9.6A5.6 5.6 0 0 1 6.4 2.8a5.6 5.6 0 1 0 6.8 6.8z"/>',
  system: '<rect x="2" y="3" width="12" height="8.5" rx="1.5"/><path d="M5.5 14h5M8 11.5V14"/>',
};
const svg = (p: ThemePref) => `<svg class="ico" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${ICON[p]}</svg>`;

/** A 34px icon button with a three-item menu (same pattern as "More"). Fills `host` and keeps itself in sync. */
export function mountThemeMenu(host: HTMLElement) {
  host.classList.add('more-menu', 'theme-menu');
  host.innerHTML = `<button type="button" class="btn icon" id="btn-theme" aria-haspopup="menu" aria-expanded="false" aria-controls="theme-items"></button>
    <div id="theme-items" class="more-items" role="menu" aria-label="Theme" hidden>${THEME_PREFS.map((p) =>
      `<button type="button" class="menu-item" role="menuitemradio" data-theme-pref="${p}" aria-checked="false">${svg(p)}<span>${LABEL[p]}</span><span class="tick" aria-hidden="true">✓</span></button>`).join('')}
    </div>`;
  const btn = host.querySelector<HTMLButtonElement>('#btn-theme')!, items = host.querySelector<HTMLElement>('#theme-items')!;
  const list = () => [...items.querySelectorAll<HTMLElement>('.menu-item')];
  const sync = () => {
    const p = pref();
    btn.innerHTML = svg(p);
    btn.setAttribute('aria-label', `Theme: ${LABEL[p]}${p === 'system' ? ` (${theme()})` : ''}. Change theme`);
    btn.title = `Theme: ${LABEL[p]}`;
    list().forEach((el) => el.setAttribute('aria-checked', String(el.dataset.themePref === p)));
  };
  const set = (open: boolean, focusBtn = false) => {
    items.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    if (open) (list().find((el) => el.getAttribute('aria-checked') === 'true') ?? list()[0]).focus();
    else if (focusBtn) btn.focus();
  };
  btn.addEventListener('click', (e) => { e.stopPropagation(); set(!!items.hidden); });
  items.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-theme-pref]');
    if (el) { setPref(parsePref(el.dataset.themePref)); set(false, true); }
  });
  document.addEventListener('click', (e) => { if (!items.hidden && !host.contains(e.target as Node)) set(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !items.hidden) { e.stopImmediatePropagation(); set(false, true); } }, true);
  items.addEventListener('keydown', (e) => {
    const l = list(), i = l.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); l[(i + 1) % l.length].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); l[(i - 1 + l.length) % l.length].focus(); }
  });
  onTheme(sync); sync();
}
