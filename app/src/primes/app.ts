import { select } from 'd3-selection';
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { color as d3color } from 'd3-color';
import { Engine } from '../engine';
import { COLOR_MODES, colorScene, type Coloring } from '../colors';
import { MarkRenderer } from '../render/gl';
import { Picker } from '../render/picker';
import { OrbitCamera } from '../render/camera';
import { readUrl, writeUrl } from '../state';
import { LAYOUTS, type ColorModeId, type LayoutId, type Scene, type ShapeId, type ViewParams } from '../types';
import { parseBigIntExpr } from '../math/ntheory';
import { repackScene, validate, windowLength } from '../layouts';
import { renderInspector, type InspectorTarget } from '../ui/inspector';
import { mountLab, runLabCard } from '../ui/lab';
import { mountThemeMenu, onTheme, theme } from '../design/theme';
import { initTooltips, mountGlossary, mountLevelSwitch, mountStory, renderExplain } from '../edu/ui';
import type { Show } from '../edu/story';
import { HAIRLINE, hexCorners, hexTiles, isHex } from '../render/hex';
import { actionsHtml, bodyHtml, type MarkupOptions } from './markup';
import { hideAll } from 'tippy.js';


const PRESETS: Array<{ label: string; title: string; p: Partial<ViewParams> }> = [
  { label: '50 × 76', title: 'Sam’s classic: 50 rows, density 76', p: { layout: 'ppr', rows: 50, density: 76, start: '1', color: 'classic' } },
  { label: '300 × 100', title: '300 rows, density 100 (4.5 million integers)', p: { layout: 'ppr', rows: 300, density: 100, start: '1', color: 'classic' } },
  { label: '1000 × 100', title: '1000 rows, density 100 (50 million integers, 499,500 cells)', p: { layout: 'ppr', rows: 1000, density: 100, start: '1', color: 'density' } },
  { label: 'Same at 10¹²', title: 'The 50 × 76 triangle starting at N = 10¹²: the same gcd rule (each row’s pattern rotated by N mod y), just fewer primes', p: { layout: 'ppr', rows: 50, density: 76, start: '1000000000000', color: 'classic' } },
  { label: 'Wrap mod 30', title: 'One integer per mark, 30 per row: the wheel of 30', p: { layout: 'wrap', modulus: 30, count: 30 * 48, start: '1', color: 'spf' } },
  { label: 'Wrap mod 210', title: '210 per row', p: { layout: 'wrap', modulus: 210, count: 210 * 140, start: '1', color: 'explain' } },
  { label: '3-D cone', title: 'The 300-row triangle rolled into a cone: row y is a ring, cell r sits at angle 2π·r/y', p: { layout: 'ppr-cone', rows: 300, density: 100, start: '1', color: 'explain' } },
  { label: '3-D cylinder mod 30', title: 'Wrap by 30 around a cylinder: the 8 coprime residue classes are vertical stripes', p: { layout: 'cylinder', modulus: 30, count: 30 * 60, start: '1', color: 'spf' } },
  { label: '3-D torus mod 30', title: 'The mod-30 wrap bent into a ring: the 8 prime-allowed residues are 8 bright circles', p: { layout: 'torus', modulus: 30, count: 30 * 300, start: '1', color: 'spf' } },
  { label: 'Ulam spiral', title: 'Ulam spiral of the first 250,000 integers', p: { layout: 'ulam', modulus: 6, count: 250000, start: '1', color: 'density' } },
];

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Classes the explainer puts on <body>; a hosted unmount removes them again. */
const BODY_CLASSES = ['family-ppr', 'family-numbers', 'view-3d', 'story-open'];

export interface PrimesOptions extends MarkupOptions {
  /** receives the credits bar, the three-column layout, drawers and the Story sheet */
  root: HTMLElement;
  /** receives the top-bar buttons */
  actions: HTMLElement;
}
export interface PrimesHandle { unmount(): void }

/**
 * Mount the primes explainer. Standalone (GitHub Pages) it runs once for the page's lifetime; hosted in
 * Factoring Lab it is chapter A1 and `unmount()` releases everything it took: the WebGL context, the compute
 * workers, document/window listeners, level/theme/glossary subscriptions, timers, tooltips and body classes.
 */
export function mountPrimes(o: PrimesOptions): PrimesHandle {
  const ac = new AbortController();
  const signal = ac.signal;
  const disposers: Array<() => void> = [];
  let dead = false;
  o.actions.innerHTML = actionsHtml(o);
  o.root.innerHTML = bodyHtml(o);
  const engine = new Engine();
  const canvas = $<HTMLCanvasElement>('stage-canvas');
  const overlay = $<HTMLCanvasElement>('overlay-canvas');
  const stageEl = canvas.parentElement as HTMLElement;
  let renderer: MarkRenderer;
  try { renderer = new MarkRenderer(canvas); } catch (e) {
    stageEl.insertAdjacentHTML('beforeend', `<div class="stage-error"><div><h2>WebGL2 is not available</h2><p>${(e as Error).message}. Try a current Chrome, Edge or Firefox, or open the <a href="${o.legacyHref}">2018 version</a>.</p></div></div>`);
    if (o.hosted) { engine.dispose(); return { unmount() { engine.dispose(); } }; }
    throw e;
  }

  let params: ViewParams = readUrl();
  let scene: Scene | null = null;
  let coloring: Coloring | null = null;
  let picker: Picker | null = null;
  let transform: ZoomTransform = zoomIdentity;
  let hover = -1;
  let pinned = -1;
  let pinnedNumber: bigint | null = null;
  let frame = 0;
  /** what is on screen: scene positions for flat layouts, camera projections for 3-D ones */
  let view: { x: Float32Array; y: Float32Array; bounds: [number, number, number, number] } | null = null;
  const camera = new OrbitCamera();
  const is3d = () => !!scene?.pz;
  let spinning = false;
  let seeThrough = false;
  let pickerTimer = 0;

  function updateView(rebuildPicker = true) {
    if (!scene) return;
    if (scene.pz) {
      const pr = camera.project(scene.px, scene.py, scene.pz);
      view = { x: pr.x, y: pr.y, bounds: pr.bounds };
      renderer.setGeometry(pr.x, pr.y, null, pr.depth);
    } else {
      view = { x: scene.px, y: scene.py, bounds: scene.bounds };
    }
    if (rebuildPicker) picker = new Picker(view.x, view.y, scene.size, view.bounds, params.shape, hexTiles(params.layout, params.shape));
  }

  function applyShape(id: ShapeId) {
    params = { ...params, shape: id };
    writeUrl(params);
    renderer.shape = id;
    renderer.tileHex = hexTiles(params.layout, id);
    if (scene) {
      const moved = repackScene(scene, id);
      if (moved) {
        if (!scene.pz) renderer.setGeometry(scene.px, scene.py, scene.size);
        updateView();
        if (view) fit();
      }
    }
    requestDraw();
  }

  // ---------------------------------------------------------------- controls
  function buildControls() {
    const presets = $('presets');
    for (const pr of PRESETS) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.textContent = pr.label; b.title = pr.title;
      b.addEventListener('click', () => { params = { ...params, ...pr.p }; syncForm(); load(); });
      presets.append(b);
    }
    const lay = $<HTMLSelectElement>('layout');
    for (const [id, l] of Object.entries(LAYOUTS)) lay.add(new Option(l.label, id));
    lay.addEventListener('change', () => {
      const next = lay.value as LayoutId;
      const famChange = LAYOUTS[next].family !== LAYOUTS[params.layout].family;
      params = { ...params, layout: next };
      if (famChange && LAYOUTS[next].family === 'numbers' && params.color === 'classic') params.color = 'density';
      // keep Wrap roughly landscape: about 0.6 m rows of width m
      if (next === 'wrap') params.count = Math.min(4_000_000, params.modulus * Math.max(40, Math.round(params.modulus * 0.6)));
      syncForm(); load();
    });
    const colors = $('colors');
    for (const [id, m] of Object.entries(COLOR_MODES)) {
      const l = document.createElement('label'); l.className = 'radio';
      l.innerHTML = `<input type="radio" name="color" value="${id}"><span>${m.label}<small>${m.hint}</small></span>`;
      l.querySelector('input')!.addEventListener('change', () => { params = { ...params, color: id as ColorModeId }; writeUrl(params); recolor(); });
      colors.append(l);
    }
    const shapes = $('shapes');
    for (const [id, label, title] of [['circle', 'Circles', 'Round marks'], ['hex', 'Hex', 'Edge-to-edge honeycomb on the triangle\u2019s half-offset rows'], ['square', 'Squares', 'Square marks']] as const) {
      const l = document.createElement('label');
      l.innerHTML = `<input type="radio" name="shape" value="${id}"> ${label}`;
      l.title = title;
      l.querySelector('input')!.addEventListener('change', () => applyShape(id as ShapeId));
      shapes.append(l);
    }
    $<HTMLInputElement>('axis').addEventListener('change', (e) => { params = { ...params, axis: (e.target as HTMLInputElement).checked }; writeUrl(params); requestDraw(); });
    $<HTMLFormElement>('window-form').addEventListener('submit', (e) => { e.preventDefault(); applyForm(); });
  }

  function syncForm() {
    $<HTMLSelectElement>('layout').value = params.layout;
    $('layout-hint').textContent = LAYOUTS[params.layout].hint;
    for (const k of ['rows', 'density', 'count', 'modulus', 'start'] as const) {
      const el = $<HTMLInputElement>(k); el.value = String(params[k]); el.removeAttribute('aria-invalid');
    }
    for (const el of document.querySelectorAll<HTMLInputElement>('input[name=color]')) el.checked = el.value === params.color;
    for (const el of document.querySelectorAll<HTMLInputElement>('input[name=shape]')) el.checked = el.value === params.shape;
    $<HTMLInputElement>('axis').checked = params.axis;
    document.body.classList.toggle('family-ppr', LAYOUTS[params.layout].family === 'ppr');
    document.body.classList.toggle('family-numbers', LAYOUTS[params.layout].family === 'numbers');
    $('form-error').hidden = true;
    renderer.shape = params.shape;
    renderer.tileHex = hexTiles(params.layout, params.shape);
  }

  function applyForm() {
    const err = $('form-error');
    const next = { ...params };
    const bad: string[] = [];
    for (const k of ['rows', 'density', 'count', 'modulus'] as const) {
      const el = $<HTMLInputElement>(k); const v = el.value.trim().replace(/[_,]/g, '');
      if (!/^\d+$/.test(v)) { if (el.offsetParent !== null) { bad.push(k); el.setAttribute('aria-invalid', 'true'); } continue; }
      el.removeAttribute('aria-invalid'); next[k] = Number(v);
    }
    try {
      const n = parseBigIntExpr($<HTMLInputElement>('start').value);
      if (n < 1n) throw new Error('Start must be at least 1');
      next.start = n.toString(); $('start').removeAttribute('aria-invalid');
    } catch (e) { $('start').setAttribute('aria-invalid', 'true'); err.textContent = (e as Error).message; err.hidden = false; return; }
    if (bad.length) { err.textContent = `Enter whole numbers for: ${bad.join(', ')}`; err.hidden = false; return; }
    const v = validate(next);
    if (v) { err.textContent = v; err.hidden = false; return; }
    err.hidden = true;
    params = next; syncForm(); load();
  }

  // ---------------------------------------------------------------- loading
  let loadSeq = 0;
  async function load() {
    writeUrl(params);
    const my = ++loadSeq;
    const prog = $('progress'); const bar = prog.firstElementChild as HTMLElement;
    prog.hidden = false; bar.style.width = '2%';
    const L = windowLength(params);
    setStatus(`Computing ${L.toLocaleString()} integers…`);
    const t0 = performance.now();
    try {
      const s = await engine.scene(params, (f) => { bar.style.width = `${Math.round(5 + 90 * f)}%`; });
      if (my !== loadSeq) return;
      const total = performance.now() - t0;
      scene = s; pinned = -1; hover = -1; pinnedNumber = null;
      renderer.shape = params.shape;
      renderer.tileHex = hexTiles(params.layout, params.shape);
      renderer.setGeometry(s.px, s.py, s.size);
      if (s.pz) camera.frame(s.px, s.py, s.pz, s.size);
      updateView();
      document.body.classList.toggle('view-3d', !!s.pz);
      recolor(false);
      fit();
      const st = s.stats;
      setStatus(`${st.integers.toLocaleString()} integers (to ${shortNum(st.maxNumber)}) · ${st.primes.toLocaleString()} primes · ${st.engine === 'wasm' ? 'Rust/WASM' : 'JS'}${st.workers && st.workers > 1 ? ` × ${st.workers} threads` : ''} sieve ${st.sieveMs.toFixed(0)} ms${st.method === 'exact' ? '' : ' (Miller–Rabin)'} · layout ${st.layoutMs.toFixed(0)} ms · ${s.cells.toLocaleString()} marks · total ${total.toFixed(0)} ms`);
      showInspector();
    } catch (e) {
      if ((e as Error).message === 'cancelled') return;
      setStatus(`Could not draw: ${(e as Error).message}`);
      toast((e as Error).message);
    } finally {
      if (my === loadSeq) prog.hidden = true;
    }
  }

  function shortNum(s: string) { return s.length > 16 ? `${s.slice(0, 6)}…(${s.length} digits)` : Number(s).toLocaleString(); }

  function recolor(draw = true) {
    if (!scene) return;
    coloring = colorScene(scene, params.color, theme());
    if (scene.pz && seeThrough) {
      // 3-D see-through: drop marks with no primes so the inside of the solid shows
      const rgba = coloring.rgba.slice();
      for (let i = 0; i < scene.cells; i++) if (scene.primes[i] === 0) rgba[4 * i + 3] = 0;
      renderer.setColors(rgba);
    } else renderer.setColors(coloring.rgba);
    const c = d3color(coloring.background)!.rgb();
    renderer.background = [c.r / 255, c.g / 255, c.b / 255];
    stageEl.classList.toggle('light', coloring.light);
    renderLegend();
    if (draw) requestDraw();
  }

  // the picture's own colours follow the theme (CSS can't reach the WebGL background or the per-cell colours)
  disposers.push(onTheme(() => recolor()));

  function renderLegend() {
    const lg = coloring!.legend; const el = $('legend');
    el.innerHTML = `<h3>${lg.title}</h3><p>${lg.description}</p>` +
      (lg.gradient ? `<div class="bar" style="background:${lg.gradient.css}"></div><div class="ends"><span>${lg.gradient.min}</span><span>${lg.gradient.max}</span></div>` : '') +
      (lg.items ? `<ul>${lg.items.map((i) => `<li><span class="sw" style="background:${i.color}"></span>${i.label}</li>`).join('')}</ul>` : '');
  }

  // ---------------------------------------------------------------- zoom / draw
  const zoomBehavior: ZoomBehavior<HTMLCanvasElement, unknown> = d3zoom<HTMLCanvasElement, unknown>()
    // 3-D: plain drag orbits, shift-drag pans; the wheel always zooms
    .filter((e: MouseEvent & TouchEvent) => (!e.ctrlKey || e.type === 'wheel') && !e.button && (!is3d() || e.type === 'wheel' || e.shiftKey || (e.type.startsWith('touch') && (e.touches?.length ?? 0) >= 2)))
    .on('zoom', (e) => { transform = e.transform; requestDraw(); });
  select(canvas).call(zoomBehavior).on('dblclick.zoom', null);

  function fitTransform(): ZoomTransform {
    const [x0, y0, x1, y1] = view!.bounds;
    const legendH = ($('legend').offsetHeight || 0) + 18;
    const w = canvas.clientWidth, h = canvas.clientHeight, pad = 28, top = 34, bottom = Math.min(legendH, h * 0.3);
    const k = Math.min((w - 2 * pad) / (x1 - x0), (h - top - bottom - pad) / (y1 - y0));
    return zoomIdentity.translate((w - (x1 - x0) * k) / 2 - x0 * k, top + (h - top - bottom - (y1 - y0) * k) / 2 - y0 * k).scale(k);
  }
  function fit() {
    const t = fitTransform();
    zoomBehavior.scaleExtent([t.k / 4, t.k * 4000]);
    select(canvas).call(zoomBehavior.transform, t);
  }

  function requestDraw() { if (!frame) frame = requestAnimationFrame(draw); }
  function draw() {
    frame = 0;
    renderer.draw(transform);
    drawOverlay();
  }

  function mirrorOf(i: number): number {
    if (!scene || scene.family !== 'ppr') return -1;
    const y = scene.row[i];
    if (y < 2) return -1;
    // partner has residue y - r; for the standard start this is column y-2-x
    const r = scene.residue[i];
    if (r === 0) return -1;
    const target = y - r;
    const rowBase = (y * (y - 1)) / 2;
    const rowStartRes = (scene.residue[rowBase] + y) % y; // residue of column 0
    const xp = (target - rowStartRes + y) % y;
    return rowBase + xp;
  }

  function drawOverlay() {
    const ctx = overlay.getContext('2d')!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = overlay.clientWidth, h = overlay.clientHeight;
    if (overlay.width !== Math.round(w * dpr) || overlay.height !== Math.round(h * dpr)) { overlay.width = Math.round(w * dpr); overlay.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!scene) return;
    const light = coloring?.light;
    const t = transform;
    if (params.axis && scene.family === 'ppr' && !scene.pz) {
      const R = scene.params.rows, cell = 500 / R;
      const ax = scene.params.layout === 'ppr-mirror' || scene.params.layout === 'ppr-rays' ? 250 : 250 - cell / 2;
      const sx = ax * t.k + t.x;
      ctx.save(); ctx.setLineDash([6, 5]); ctx.strokeStyle = light ? '#1d4ed8' : '#7cc4ff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(sx, scene.bounds[1] * t.k + t.y); ctx.lineTo(sx, scene.bounds[3] * t.k + t.y); ctx.stroke();
      if (scene.params.layout === 'ppr' || scene.params.layout === 'ppr-inverted') {
        ctx.setLineDash([2, 4]); ctx.strokeStyle = light ? '#999' : '#666';
        const cx = 250 * t.k + t.x; ctx.beginPath(); ctx.moveTo(cx, scene.bounds[1] * t.k + t.y); ctx.lineTo(cx, scene.bounds[3] * t.k + t.y); ctx.stroke();
      }
      ctx.restore();
    }
    const ring = (i: number, color: string, dash: number[] = [], width = 2) => {
      if (i < 0) return;
      const x = view!.x[i] * t.k + t.x, y = view!.y[i] * t.k + t.y;
      ctx.save(); ctx.setLineDash(dash); ctx.lineWidth = width; ctx.strokeStyle = color;
      ctx.beginPath();
      if (isHex(params.shape) && !scene!.pz) {
        const cx = view!.x[i], cy = view!.y[i];
        const corners = hexCorners(cx, cy, scene!.size[i], hexTiles(params.layout, params.shape), HAIRLINE);
        for (let k = 0; k < 6; k++) {
          const vx = corners[k][0] - cx, vy = corners[k][1] - cy;
          const m = 1 + 2 / Math.max(1e-6, Math.hypot(vx, vy) * t.k); // 2 css px just outside the mark
          const sx = (cx + vx * m) * t.k + t.x, sy = (cy + vy * m) * t.k + t.y;
          if (k === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
      } else {
        const r = Math.max(4, (scene!.size[i] * t.k) / 2 + 2);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.stroke(); ctx.restore();
    };
    const ink = light ? '#111' : '#fff';
    const focus = pinned >= 0 ? pinned : hover;
    ring(mirrorOf(focus), light ? '#1d4ed8' : '#7cc4ff', [3, 3], 1.5);
    if (hover >= 0 && hover !== pinned) ring(hover, ink, [], 1.5);
    if (pinned >= 0) ring(pinned, ink, [], 2.5);
  }

  // ---------------------------------------------------------------- picking / inspector
  function worldAt(ev: PointerEvent | MouseEvent) {
    const rect = canvas.getBoundingClientRect();
    const [x, y] = transform.invert([ev.clientX - rect.left, ev.clientY - rect.top]);
    return { x, y };
  }
  // 3-D orbit: drag to rotate (shift-drag pans via d3-zoom)
  let orbitFrom: [number, number] | null = null;
  const activePointers = new Set<number>();
  canvas.addEventListener('pointerup', (ev) => activePointers.delete(ev.pointerId));
  canvas.addEventListener('pointercancel', (ev) => { activePointers.delete(ev.pointerId); orbitFrom = null; });
  canvas.addEventListener('pointerdown', (ev) => {
    activePointers.add(ev.pointerId);
    if (activePointers.size > 1) { orbitFrom = null; return; }   // two fingers: pinch-zoom belongs to d3-zoom
    if (is3d() && !ev.shiftKey && ev.button === 0) { orbitFrom = [ev.clientX, ev.clientY]; canvas.setPointerCapture(ev.pointerId); setSpin(false); }
  });
  canvas.addEventListener('pointerup', () => { if (orbitFrom) { orbitFrom = null; updateView(true); } });
  function orbit(dYaw: number, dPitch: number, final = false) {
    camera.rotate(dYaw, dPitch);
    updateView(false);
    clearTimeout(pickerTimer);
    if (final) updateView(true); else pickerTimer = window.setTimeout(() => updateView(true), 180);
    requestDraw();
  }
  canvas.addEventListener('pointermove', (ev) => {
    if (orbitFrom && ev.buttons) {
      const dx = ev.clientX - orbitFrom[0], dy = ev.clientY - orbitFrom[1];
      orbitFrom = [ev.clientX, ev.clientY];
      orbit(dx * 0.008, -dy * 0.008);
      return;
    }
    if (!picker || ev.buttons) return;
    const { x, y } = worldAt(ev);
    const i = picker.pick(x, y);
    if (i !== hover) { hover = i; requestDraw(); if (pinned < 0) showInspector(); }
  });
  canvas.addEventListener('pointerleave', () => { if (hover !== -1) { hover = -1; requestDraw(); if (pinned < 0) showInspector(); } });
  let downAt: [number, number] | null = null;
  canvas.addEventListener('pointerdown', (ev) => { downAt = [ev.clientX, ev.clientY]; });
  canvas.addEventListener('click', (ev) => {
    if (!picker || (downAt && Math.hypot(ev.clientX - downAt[0], ev.clientY - downAt[1]) > 4)) return;
    const { x, y } = worldAt(ev);
    const i = picker.pick(x, y);
    pin(i === pinned ? -1 : i);
  });

  function pin(i: number) {
    pinned = i; pinnedNumber = null; requestDraw(); showInspector();
  }

  function showInspector() {
    const target: InspectorTarget = { scene, index: pinned >= 0 ? pinned : hover, pinned: pinned >= 0, mirror: -1, number: pinnedNumber };
    target.mirror = target.index >= 0 ? mirrorOf(target.index) : -1;
    renderInspector($('inspector'), target, {
      engine,
      pinMirror: (m) => pin(m),
      selectNumber: (n) => { pinnedNumber = n; if (pinned < 0 && hover >= 0) pinned = hover; showInspector(); requestDraw(); },
      unpin: () => pin(-1),
    });
  }

  // keyboard navigation over cells
  canvas.addEventListener('keydown', (ev) => {
    if (!scene) return;
    const k = ev.key;
    if (k === '+' || k === '=') { select(canvas).call(zoomBehavior.scaleBy, 1.5); ev.preventDefault(); return; }
    if (k === '-' || k === '_') { select(canvas).call(zoomBehavior.scaleBy, 1 / 1.5); ev.preventDefault(); return; }
    if (k === '0') { fit(); ev.preventDefault(); return; }
    if (k === 'Escape') { pin(-1); return; }
    if (is3d() && ev.shiftKey && k.startsWith('Arrow')) {
      ev.preventDefault();
      orbit(k === 'ArrowLeft' ? -0.15 : k === 'ArrowRight' ? 0.15 : 0, k === 'ArrowUp' ? 0.12 : k === 'ArrowDown' ? -0.12 : 0, true);
      return;
    }
    let i = pinned >= 0 ? pinned : hover >= 0 ? hover : 0;
    if (k === 'Enter' || k === ' ') { pin(i); ev.preventDefault(); return; }
    if (!k.startsWith('Arrow')) return;
    ev.preventDefault();
    if (scene.family === 'ppr') {
      let y = scene.row[i], x = scene.col[i];
      const R = scene.params.rows;
      if (k === 'ArrowLeft') x = Math.max(0, x - 1);
      if (k === 'ArrowRight') x = Math.min(y - 1, x + 1);
      const flip = scene.params.layout === 'ppr-inverted' ? -1 : 1;
      if (k === 'ArrowUp') y = Math.max(1, Math.min(R - 1, y - flip));
      if (k === 'ArrowDown') y = Math.max(1, Math.min(R - 1, y + flip));
      x = Math.min(x, y - 1);
      i = (y * (y - 1)) / 2 + x;
    } else {
      const m = scene.params.layout === 'wrap' ? scene.params.modulus : 1;
      if (k === 'ArrowLeft') i -= 1; if (k === 'ArrowRight') i += 1;
      if (k === 'ArrowUp') i -= m; if (k === 'ArrowDown') i += m;
      i = Math.max(0, Math.min(scene.cells - 1, i));
    }
    pin(i);
  });

  function setSpin(on: boolean) {
    spinning = on && is3d();
    $('spin').setAttribute('aria-pressed', String(spinning));
    if (spinning) {
      let last = performance.now();
      const tick = (now: number) => {
        if (!spinning) return;
        orbit(((now - last) / 1000) * 0.5, 0); last = now;
        if (!dead) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }
  $('spin').addEventListener('click', () => setSpin(!spinning));
  $<HTMLInputElement>('see-through').addEventListener('change', (e) => { seeThrough = (e.target as HTMLInputElement).checked; recolor(); });

  // ---------------------------------------------------------------- top actions / explain
  $('zoom-in').addEventListener('click', () => select(canvas).call(zoomBehavior.scaleBy, 1.6));
  $('zoom-out').addEventListener('click', () => select(canvas).call(zoomBehavior.scaleBy, 1 / 1.6));
  $('zoom-reset').addEventListener('click', fit);
  $('btn-link').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.href); toast('Link copied: it reproduces this exact view'); } catch { toast(location.href); }
  });
  $('btn-png').addEventListener('click', () => {
    draw();
    const a = document.createElement('a');
    const p = params;
    const sh = p.shape === 'circle' ? '' : `-${p.shape}`;
    a.download = LAYOUTS[p.layout].family === 'ppr' ? `PPR-${p.density}-${p.rows}-${p.layout}-${p.color}${sh}.png` : `primes-${p.layout}-${p.modulus}-${p.count}-${p.color}${sh}.png`;
    a.href = canvas.toDataURL('image/png'); a.click();
  });

  // standalone only: inside Factoring Lab the shell owns the theme toggle, the reading level and the tooltips
  if (!o.hosted) {
    mountThemeMenu($('theme-slot'));
    initTooltips();
    mountLevelSwitch($<HTMLSelectElement>('level'), (msg) => { $('announce').textContent = msg; });
  }
  disposers.push(renderExplain($('explain-steps')));

  /** Drawers and sheets share one pattern: hidden toggle, aria-expanded on the opener, focus to close / back to opener, URL hash */
  function sheet(id: string, opener: string, closeBtn: string, hash: string, onOpen?: () => void, onToggle?: (open: boolean) => void) {
    const el = $(id);
    const set = (open: boolean, focus = true) => {
      if (open) onOpen?.();
      el.hidden = !open; $(opener).setAttribute('aria-expanded', String(open));
      onToggle?.(open);
      if (focus) (open ? $(closeBtn) : $(opener)).focus({ preventScroll: true });
      if (open) { if (!location.hash.startsWith('#' + hash)) history.replaceState(null, '', location.pathname + location.search + '#' + hash); }
      else if (location.hash.startsWith('#' + hash)) history.replaceState(null, '', location.pathname + location.search);
    };
    $(opener).addEventListener('click', () => set(Boolean(el.hidden)));
    $(closeBtn).addEventListener('click', () => set(false));
    if (el.classList.contains('drawer')) el.addEventListener('click', (e) => { if (e.target === el) set(false); });
    // drawers close on Esc from anywhere; the non-modal story sheet only when focus is inside it
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !el.hidden && (el.classList.contains('drawer') || el.contains(document.activeElement))) set(false); }, { signal });
    return { set, get open() { return !el.hidden; } };
  }

  let labMounted = false;
  const lab = sheet('lab', 'btn-lab', 'lab-close', 'lab', () => { if (!labMounted) { disposers.push(mountLab($('lab-cards'), engine)); labMounted = true; } });
  const setLab = lab.set;
  const explainSheet = sheet('explain', 'btn-explain', 'explain-close', 'why');
  const setExplain = explainSheet.set;
  const glossarySheet = sheet('glossary', 'btn-glossary', 'glossary-close', 'glossary');
  disposers.push(mountGlossary($('glossary-body'), () => glossarySheet.set(true, false)).dispose);
  if (o.hosted) sheet('refs', 'btn-refs', 'refs-close', 'refs');

  /** Explainer steps and story "Show me" both end here */
  function applyStep(step: string) {
    const ppr = LAYOUTS[params.layout].family === 'ppr';
    const base: Partial<ViewParams> = ppr ? {} : { layout: 'ppr', rows: 50, density: 76, start: '1' };
    if (step === 'cell') { params = { ...params, ...base, layout: ppr ? params.layout : 'ppr' }; }
    if (step === 'explain') params = { ...params, ...base, color: 'explain' };
    if (step === 'mirror') params = { ...params, ...base, axis: true, color: 'explain' };
    if (step === 'rays') params = { ...params, ...base, layout: 'ppr-rays', color: 'residue' };
    if (step === 'residual') params = { ...params, ...base, color: 'residual' };
    syncForm();
    const needsLoad = !scene || scene.params.layout !== params.layout || scene.params.rows !== params.rows || scene.params.density !== params.density || scene.params.start !== params.start;
    const after = () => {
      if (step === 'cell' && scene) {
        const y = Math.min(scene.params.rows - 1, 12); pin((y * (y - 1)) / 2 + 4);
      }
    };
    if (needsLoad) return load().then(after);
    writeUrl(params); recolor(); requestDraw(); after();
    return Promise.resolve();
  }
  $('explain').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-step]');
    if (!b) return;
    setExplain(false, false); applyStep(b.dataset.step!);
  });

  function showView(s: Show) {
    if ('step' in s) return applyStep(s.step);
    params = { ...params, ...s.params }; syncForm(); return load();
  }
  // on wide screens the story docks beside the picture instead of covering it
  const storySheet = sheet('story', 'btn-story', 'story-close', 'story', undefined, (open) => {
    document.body.classList.toggle('story-open', open);
    requestAnimationFrame(() => { if (view) fit(); requestDraw(); });
  });
  const story = mountStory($('story-body'), {
    show: (s) => { showView(s); },
    runLab: (id) => { storySheet.set(false, false); setLab(true, false); runLabCard($('lab-cards'), id); },
    onChapter: (i) => { if (storySheet.open) history.replaceState(null, '', location.pathname + location.search + `#story/${i}`); },
  });
  disposers.push(story.dispose);
  $('explain-to-story').addEventListener('click', () => { setExplain(false, false); storySheet.set(true); });
  const openOrigins = () => { story.go(0); storySheet.set(true); };
  $('btn-about').addEventListener('click', openOrigins);

  // "More" overflow menu in the top bar: closes on outside click, Escape, or after choosing an item
  {
    const btn = $('btn-more'), items = $('more-items');
    const setMore = (open: boolean, focusBtn = false) => { items.hidden = !open; btn.setAttribute('aria-expanded', String(open)); if (!open && focusBtn) btn.focus(); };
    btn.addEventListener('click', (e) => { e.stopPropagation(); setMore(!!items.hidden); if (!items.hidden) items.querySelector<HTMLElement>('.menu-item')?.focus(); });
    items.addEventListener('click', () => setMore(false));
    document.addEventListener('click', (e) => { if (!items.hidden && !items.contains(e.target as Node)) setMore(false); }, { signal });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !items.hidden) { e.stopImmediatePropagation(); setMore(false, true); } }, { capture: true, signal });
    items.addEventListener('keydown', (e) => {
      const list = [...items.querySelectorAll<HTMLElement>('.menu-item')], i = list.indexOf(document.activeElement as HTMLElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
    });
  }
  $('credits-more').addEventListener('click', openOrigins);

  // deep links: #lab, #why, #story/3, #glossary/chebyshev
  {
    const h = location.hash;
    const m = /^#story(?:\/(\d+))?$/.exec(h);
    if (h === '#lab') setLab(true);
    else if (h === '#why') setExplain(true);
    else if (m) { story.go(m[1] === undefined ? 0 : Number(m[1])); storySheet.set(true); }
    else if (h === '#refs' && o.hosted) $('btn-refs').click();
    else if (h.startsWith('#glossary')) { glossarySheet.set(true); const id = h.split('/')[1]; const el = id ? document.getElementById(`glossary-${id}`) : null; el?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }

  let toastTimer = 0;
  function toast(msg: string) {
    const t = $('toast'); if (!t) return; t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { t.hidden = true; }, 3200);
  }
  function setStatus(s: string) { $('status').textContent = s; }

  const resizer = new ResizeObserver(() => requestDraw());
  resizer.observe(stageEl);

  function lockPageScroll() {
    const reset = () => { if (scrollY || scrollX) scrollTo(0, 0); };
    reset();
    addEventListener('scroll', reset, { passive: true, signal });
  }
  lockPageScroll();
  buildControls();
  syncForm();
  load();

  // exposed for automated checks (scripts/screenshot.mjs, scripts/check-lab.mjs)
  (window as unknown as { __ppr: unknown }).__ppr = {
    get scene() { return scene; },
    get params() { return params; },
    pin, fit,
    orbit: (y: number, p: number) => orbit(y, p, true),
    get pinned() { return pinned; },
    get yaw() { return camera.yaw; },
    screenOf: (x: number, y: number) => transform.apply([x, y]),
    story,
  };

  return {
    unmount() {
      if (dead) return;
      dead = true;
      ac.abort();
      resizer.disconnect();
      cancelAnimationFrame(frame); frame = 0;
      spinning = false;
      clearTimeout(toastTimer); clearTimeout(pickerTimer);
      loadSeq++;
      for (const d of disposers.splice(0)) d();
      hideAll({ duration: 0 });
      engine.dispose();
      renderer.dispose();
      for (const c of BODY_CLASSES) document.body.classList.remove(c);
      delete (window as unknown as { __ppr?: unknown }).__ppr;
      o.root.innerHTML = ''; o.actions.innerHTML = '';
    },
  };

}
