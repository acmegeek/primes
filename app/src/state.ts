/** View state <-> URL query string, so every view is shareable and reproducible. */
import { DEFAULTS, LAYOUTS, type ColorModeId, type LayoutId, type ShapeId, type ViewParams } from './types';
import { COLOR_MODES } from './colors';


/** Canonical mark shape. Older URLs and bookmarks that said hex-flat or hex-pointy become Hex. */
const SHAPE_ALIASES: Record<string, ShapeId> = {
  circle: 'circle',
  square: 'square',
  hex: 'hex',
  'hex-flat': 'hex',
  'hex-pointy': 'hex',
  flat: 'hex',
  pointy: 'hex',
};

export function parseShape(value: string | null | undefined): ShapeId | undefined {
  if (!value) return undefined;
  return SHAPE_ALIASES[value.trim().toLowerCase()];
}

export function readUrl(search = location.search): ViewParams {
  const q = new URLSearchParams(search);
  const p: ViewParams = { ...DEFAULTS };
  const lay = q.get('layout'); if (lay && lay in LAYOUTS) p.layout = lay as LayoutId;
  const col = q.get('color'); if (col && col in COLOR_MODES) p.color = col as ColorModeId;
  const sh = parseShape(q.get('shape')); if (sh) p.shape = sh;
  const int = (k: keyof ViewParams) => { const v = q.get(k); if (v !== null && /^\d+$/.test(v)) (p[k] as number) = Number(v); };
  int('rows'); int('density'); int('modulus'); int('count');
  const st = q.get('start'); if (st && /^\d+$/.test(st)) p.start = st;
  p.axis = q.get('axis') === '1';
  return p;
}

export function toQuery(p: ViewParams): string {
  const q = new URLSearchParams();
  q.set('layout', p.layout);
  if (LAYOUTS[p.layout].family === 'ppr') { q.set('rows', String(p.rows)); q.set('density', String(p.density)); }
  else q.set('count', String(p.count));
  q.set('modulus', String(p.modulus));
  if (p.start !== '1') q.set('start', p.start);
  q.set('color', p.color);
  if (p.shape !== 'circle') q.set('shape', p.shape);
  if (p.axis) q.set('axis', '1');
  return '?' + q.toString();
}

export function writeUrl(p: ViewParams) {
  const qs = toQuery(p);
  if (qs !== location.search) history.replaceState(null, '', qs + location.hash);
}
