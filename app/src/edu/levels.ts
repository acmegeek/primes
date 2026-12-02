/** Grade levels for the explainer. The wording changes with the level, never the numbers. */
export type Level = 'kid' | 'teen' | 'uni' | 'pro';
export type Leveled = Record<Level, string>;

export const LEVELS: Array<{ id: Level; label: string; hint: string }> = [
  { id: 'kid', label: 'Middle school', hint: 'Short sentences and everyday examples' },
  { id: 'teen', label: 'High school', hint: 'Remainders, gcd and simple formulas' },
  { id: 'uni', label: 'Undergrad', hint: 'Standard notation, asymptotics and statistics' },
  { id: 'pro', label: 'Researcher', hint: 'Precise statements and references' },
];
export const DEFAULT_LEVEL: Level = 'teen';
const KEY = 'ppr.level';

export function isLevel(x: unknown): x is Level { return x === 'kid' || x === 'teen' || x === 'uni' || x === 'pro'; }

/** URL ?level= wins (and is remembered), then localStorage, then the default. */
export function initialLevel(search = typeof location === 'undefined' ? '' : location.search, store: Pick<Storage, 'getItem' | 'setItem'> | null = safeStorage()): Level {
  const q = new URLSearchParams(search).get('level');
  if (isLevel(q)) { store?.setItem(KEY, q); return q; }
  const s = store?.getItem(KEY);
  return isLevel(s) ? s : DEFAULT_LEVEL;
}

function safeStorage(): Storage | null { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } }

type Listener = (l: Level) => void;
let current: Level = DEFAULT_LEVEL;
const listeners = new Set<Listener>();
export function level(): Level { return current; }
export function setLevel(l: Level, persist = true) {
  if (l === current) return;
  current = l;
  if (persist) safeStorage()?.setItem(KEY, l);
  for (const f of listeners) f(l);
}
export function onLevel(f: Listener) { listeners.add(f); return () => listeners.delete(f); }
export function bootLevel() { current = initialLevel(); return current; }
/** pick the text for the current (or given) level */
export function t(x: Leveled, l: Level = current): string { return x[l]; }
