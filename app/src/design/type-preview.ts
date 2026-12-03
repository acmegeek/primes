/**
 * TEMPORARY type-pairing preview. Remove this file, #type-slot in both HTML pages, the fl-type lines in the
 * inline <head> script, the TYPE PREVIEW block in tokens.css, and the mountTypeMenu / bootType calls once
 * Sam picks a pairing. The choice lives in localStorage under TYPE_KEY (same origin as the theme), and the
 * inline script sets <html data-type> before first paint so the first glyphs aren't a fallback face.
 *
 *   fraunces  — Fraunces + Instrument Sans  (default)
 *   cormorant — Cormorant Garamond + Manrope
 *   source    — Source Serif 4 + Plus Jakarta Sans
 */
export type TypePair = 'fraunces' | 'cormorant' | 'source';
export const TYPE_KEY = 'fl-type';
export const TYPE_PAIRS: TypePair[] = ['fraunces', 'cormorant', 'source'];
export const TYPE_LABEL: Record<TypePair, string> = {
  fraunces: 'Fraunces + Instrument Sans',
  cormorant: 'Cormorant + Manrope',
  source: 'Source Serif + Jakarta Sans',
};
export const parseType = (v: unknown): TypePair => (v === 'cormorant' || v === 'source' ? v : 'fraunces');

const listeners = new Set<(t: TypePair) => void>();
export function readType(): TypePair {
  try { return parseType(localStorage.getItem(TYPE_KEY)); } catch { return 'fraunces'; }
}
export function typePair(): TypePair { return parseType(document.documentElement.dataset.type); }
export function onType(fn: (t: TypePair) => void): () => void { listeners.add(fn); return () => listeners.delete(fn); }

function apply(t: TypePair) {
  const el = document.documentElement, changed = el.dataset.type !== t;
  el.dataset.type = t;
  if (changed) listeners.forEach((fn) => fn(t));
}
export function setType(t: TypePair) {
  try { localStorage.setItem(TYPE_KEY, t); } catch { /* private mode: this page only */ }
  apply(t);
}

let booted = false;
export function bootType() {
  if (booted) return; booted = true;
  apply(readType());
  addEventListener('storage', (e: StorageEvent) => { if (e.key === TYPE_KEY || e.key === null) apply(readType()); });
}

const AA = '<text x="1" y="12.5" font-size="11" font-family="Georgia, serif" fill="currentColor">Aa</text>';
const svg = () => `<svg class="ico" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">${AA}</svg>`;

/** A 34px "Aa" button with a three-item menu, same pattern as the theme toggle. Fills `host`. */
export function mountTypeMenu(host: HTMLElement) {
  host.classList.add('more-menu', 'type-menu');
  host.innerHTML = `<button type="button" class="btn icon" id="btn-type" aria-haspopup="menu" aria-expanded="false" aria-controls="type-items"></button>
    <div id="type-items" class="more-items" role="menu" aria-label="Type" hidden>${TYPE_PAIRS.map((p) =>
      `<button type="button" class="menu-item" role="menuitemradio" data-type-pair="${p}" aria-checked="false"><span class="type-sample" data-face="${p}">Ag</span><span>${TYPE_LABEL[p]}</span><span class="tick" aria-hidden="true">✓</span></button>`).join('')}
    </div>`;
  const btn = host.querySelector<HTMLButtonElement>('#btn-type')!, items = host.querySelector<HTMLElement>('#type-items')!;
  const list = () => [...items.querySelectorAll<HTMLElement>('.menu-item')];
  const sync = () => {
    const t = typePair();
    btn.innerHTML = svg();
    btn.setAttribute('aria-label', `Type: ${TYPE_LABEL[t]}. Compare typefaces (preview)`);
    btn.title = `Type: ${TYPE_LABEL[t]}`;
    list().forEach((el) => el.setAttribute('aria-checked', String(el.dataset.typePair === t)));
  };
  const set = (open: boolean, focusBtn = false) => {
    items.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    if (open) (list().find((el) => el.getAttribute('aria-checked') === 'true') ?? list()[0]).focus();
    else if (focusBtn) btn.focus();
  };
  btn.addEventListener('click', (e) => { e.stopPropagation(); set(!!items.hidden); });
  items.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-type-pair]');
    if (el) { setType(parseType(el.dataset.typePair)); set(false, true); }
  });
  document.addEventListener('click', (e) => { if (!items.hidden && !host.contains(e.target as Node)) set(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !items.hidden) { e.stopImmediatePropagation(); set(false, true); } }, true);
  items.addEventListener('keydown', (e) => {
    const l = list(), i = l.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); l[(i + 1) % l.length].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); l[(i - 1 + l.length) % l.length].focus(); }
  });
  onType(sync); sync();
}
