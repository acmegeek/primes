/** WCAG AA contrast of what is actually on screen, in whichever theme the page is in.
 *  Walks every visible piece of text (HTML and SVG), composites its colour and every translucent background
 *  behind it, and reports anything under 4.5:1 (3:1 for large text). Overlays on the canvas (.status) follow
 *  the picture's tone, not the theme, so they are skipped; tests/design.test.ts covers the tokens themselves. */
export async function scanContrast(page) {
  // let fades and slides finish: a half-faded panel is not what a person reads
  await page.evaluate(async () => { for (let i = 0; i < 3; i++) await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))); });
  return page.evaluate(() => {
    const num = (s) => (s.endsWith('%') ? parseFloat(s) / 100 : parseFloat(s));
    const parse = (s) => {
      let m = s.match(/^rgba?\(([^)]+)\)/);
      if (m) { const p = m[1].split(/[\s,/]+/).filter(Boolean); return [num(p[0]), num(p[1]), num(p[2]), p[3] === undefined ? 1 : num(p[3])]; }
      m = s.match(/^color\(srgb ([^)]+)\)/);
      if (m) { const p = m[1].split(/[\s/]+/).filter(Boolean); return [num(p[0]) * 255, num(p[1]) * 255, num(p[2]) * 255, p[3] === undefined ? 1 : num(p[3])]; }
      return null;
    };
    const over = (f, b, a) => [0, 1, 2].map((i) => f[i] * a + b[i] * (1 - a));
    const lum = ([r, g, b]) => { const c = [r, g, b].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const backdrop = (el) => {
      const layers = [];
      for (let e = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        const c = parse(cs.backgroundColor);
        // a faint paper grain (background-image) on an opaque fill is still that fill for contrast
        if (cs.backgroundImage !== 'none' && !(c && c[3] >= 0.999)) return null;
        if (c && c[3] > 0) { layers.push(c); if (c[3] >= 0.999) break; }
      }
      let base = [255, 255, 255];
      for (let i = layers.length - 1; i >= 0; i--) base = over(layers[i], base, layers[i][3]);
      return base;
    };
    const opacityOf = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return o; };
    const label = (el) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : (el.className?.baseVal ? '.' + el.className.baseVal.trim().split(/\s+/).join('.') : '')}`;
    const bad = []; let checked = 0;
    for (const el of document.body.querySelectorAll('*')) {
      const tag = el.tagName.toLowerCase();
      if (['script', 'style', 'option', 'canvas', 'path', 'rect', 'circle', 'line', 'g', 'svg', 'title', 'defs', 'marker', 'clippath', 'polygon', 'polyline'].includes(tag)) continue;
      if (el.closest('[hidden], .sr-only, .skip, .status, [aria-hidden="true"]')) continue;
      const isField = ['input', 'select', 'textarea'].includes(tag) && !['checkbox', 'radio', 'range'].includes(el.type);
      const own = isField || [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!own || el.disabled || !el.getClientRects().length) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden') continue;
      const isSvg = el instanceof SVGElement;
      const col = parse(isSvg ? cs.fill : cs.color);
      if (!col) continue;
      const bg = backdrop(isSvg ? (el.ownerSVGElement ?? el) : el);
      if (!bg) continue;
      const a = col[3] * opacityOf(el);
      const fg = over(col, bg, a);
      const size = parseFloat(cs.fontSize), weight = parseInt(cs.fontWeight, 10) || 400;
      const large = size >= 24 || (size >= 18.66 && weight >= 700);
      const need = large ? 3 : 4.5;
      checked++;
      const r = ratio(fg, bg);
      if (r < need) bad.push(`${label(el)} “${(isField ? el.value || el.type : el.textContent).trim().slice(0, 32)}” ${r.toFixed(2)}:1 < ${need} (fg ${fg.map(Math.round)} on ${bg.map(Math.round)})`);
    }
    return { checked, bad };
  });
}
