/** Shared parts of a Factoring Lab chapter page: the standard frame (idea, side note, Watch it, the test,
 *  figure + receipt), the receipt block, a progress line and a small D3 chart for lines, dots and bars. */
import { select } from 'd3-selection';
import { scaleLinear, scaleLog } from 'd3-scale';
import { axisBottom, axisLeft } from 'd3-axis';
import { chapter, HALVES, VERDICTS, type Verdict } from '../chapters';
import { lv } from '../text';
import { verdictChip } from './common';
import { chapterFrame } from './references';
import type { Leveled } from '../../../app/src/edu/levels';

export interface PageSpec {
  id: string; pageId: string; idea: Leveled; side?: { h: string; body: string };
  watch: string; testTitle?: string; test: Leveled; fig: string; extra?: string;
}

export function chapterPage(s: PageSpec): string {
  const ch = chapter(s.id)!;
  return chapterFrame(s.id, `
    <header class="ch-head">
      <p class="ch-kicker"><span class="eyebrow">${ch.code} · ${HALVES[ch.half].title}</span>${verdictChip(ch.verdict)}</p>
      <h2>${ch.title}</h2>
      ${lv(ch.summary, 'p', 'lede')}
    </header>
    <div class="idea-block">
      <div class="idea-prose">
        <h3>The idea</h3>
        ${lv(s.idea)}
      </div>
      ${s.side ? `<aside class="side" aria-label="Side note"><p class="side-h">${s.side.h}</p><p>${s.side.body}</p></aside>` : ''}
    </div>
    <h3>Watch it</h3>
    <div class="panel-box">${s.watch}</div>
    <h3>${s.testTitle ?? 'The test'}</h3>
    ${lv(s.test)}
    <div class="progress-line" id="${s.id}-progress"><div></div></div>
    <p class="fig-cap no-terms"><span class="fig-no">Fig. ${ch.code}.2</span>${s.fig}</p>
    <div class="fig-row"><div id="${s.id}-chart" class="lab-chart"></div>
    <section class="receipt" aria-label="Receipt" id="${s.id}-receipt"><p class="hint">Measuring…</p></section></div>
    ${s.extra ?? ''}
  `, s.pageId);
}

export const fmt = (v: number, d = 0) => v.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
export const alive = (pageId: string) => !!document.getElementById(pageId);
export const tick = () => new Promise<void>((r) => setTimeout(r, 0));

export function setProgress(id: string, f: number) {
  const el = document.querySelector<HTMLElement>(`#${id}-progress div`);
  if (el) el.style.width = `${Math.round(f * 100)}%`;
  if (f >= 1) { const line = document.getElementById(`${id}-progress`); if (line) line.hidden = true; }
}

/** The receipt: the verdict, measured rows, and an honest footnote. */
export function receipt(id: string, verdict: Verdict, rows: Array<[string, string]>, hint: string) {
  const el = document.getElementById(`${id}-receipt`);
  if (!el) return;
  el.innerHTML = `<p class="receipt-head"><span class="fate fate-${verdict}">${VERDICTS[verdict].label}</span><span class="hint">Measured just now in your browser.</span></p>
    <dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <p class="hint">${hint}</p>`;
}

export interface XYSeries { name: string; color: string; points: Array<{ x: number; y: number }>; kind?: 'line' | 'dots' | 'bars' | 'dashed'; }
const sup = (n: number) => String(n).replace(/-/g, '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]);
const pow10 = (v: number) => { const e = Math.round(Math.log10(v)); return Math.abs(Math.log10(v) - e) < 1e-9 ? `10${sup(e)}` : ''; };

/** A small chart: lines, dots or bars, each axis linear or log. */
export function xyChart(host: HTMLElement, series: XYSeries[], o: { title: string; xLabel: string; yLabel: string; xLog?: boolean; yLog?: boolean; yMin?: number; yMax?: number; xMin?: number; xMax?: number; vline?: { x: number; label: string } }) {
  const W = 640, H = 380, m = { t: 16, r: 16, b: 46, l: 62 };
  host.innerHTML = '';
  const pts = series.flatMap((s) => s.points).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && (!o.xLog || p.x > 0) && (!o.yLog || p.y > 0));
  if (!pts.length) return;
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const xd: [number, number] = [o.xMin ?? (o.xLog ? Math.min(...xs) / 1.3 : Math.min(...xs)), o.xMax ?? (o.xLog ? Math.max(...xs) * 1.3 : Math.max(...xs))];
  const yd: [number, number] = [o.yMin ?? (o.yLog ? Math.min(...ys) / 1.5 : Math.min(0, ...ys)), o.yMax ?? (o.yLog ? Math.max(...ys) * 1.5 : Math.max(...ys) * 1.08)];
  const x = (o.xLog ? scaleLog() : scaleLinear()).domain(xd).range([m.l, W - m.r]);
  const y = (o.yLog ? scaleLog() : scaleLinear()).domain(yd).range([H - m.b, m.t]);
  const svg = select(host).append('svg').attr('class', 'chart-svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', o.title);
  svg.append('title').text(o.title);
  const yt = o.yLog ? y.ticks().filter((v) => pow10(v)) : y.ticks(6);
  svg.append('g').attr('class', 'grid').selectAll('line').data(yt).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', (v) => y(v)).attr('y2', (v) => y(v));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(o.xLog ? axisBottom(x).ticks(8).tickFormat((v) => pow10(+v)) : axisBottom(x).ticks(8));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(o.yLog ? axisLeft(y).ticks(8).tickFormat((v) => pow10(+v)) : axisLeft(y).ticks(6));
  svg.append('text').attr('class', 'axis-label').attr('x', (m.l + W - m.r) / 2).attr('y', H - 8).attr('text-anchor', 'middle').text(o.xLabel);
  svg.append('text').attr('class', 'axis-label').attr('transform', `translate(16,${(m.t + H - m.b) / 2}) rotate(-90)`).attr('text-anchor', 'middle').text(o.yLabel);
  const clip = `clip-${Math.random().toString(36).slice(2)}`;
  svg.append('clipPath').attr('id', clip).append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b);
  const g = svg.append('g').attr('clip-path', `url(#${clip})`);
  const nb = series.filter((s) => s.kind === 'bars').length;
  let bi = 0;
  series.forEach((s, k) => {
    const P = s.points.filter((p) => Number.isFinite(p.y) && (!o.yLog || p.y > 0) && (!o.xLog || p.x > 0));
    if (s.kind === 'bars') {
      const xsS = P.map((p) => x(p.x)).sort((a, b) => a - b);
      const step = xsS.length > 1 ? Math.min(...xsS.slice(1).map((v, i) => v - xsS[i])) : 20;
      const bw = Math.max(2, (step * 0.8) / nb), off = (bi++ - (nb - 1) / 2) * bw;
      g.append('g').selectAll('rect').data(P).join('rect').attr('x', (p) => x(p.x) + off - bw / 2).attr('width', bw)
        .attr('y', (p) => y(p.y)).attr('height', (p) => Math.max(0, y(yd[0]) - y(p.y))).attr('fill', s.color).attr('opacity', 0.55);
    } else if (s.kind === 'line' || s.kind === 'dashed') {
      const d = P.map((p, i) => `${i ? 'L' : 'M'}${x(p.x).toFixed(1)},${y(p.y).toFixed(1)}`).join('');
      g.append('path').attr('d', d).attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', 2).attr('stroke-dasharray', s.kind === 'dashed' ? '6 4' : null);
    } else {
      g.append('g').selectAll('circle').data(P).join('circle').attr('cx', (p) => x(p.x)).attr('cy', (p) => y(p.y)).attr('r', 2.8).attr('fill', s.color).attr('opacity', 0.8);
    }
    const ly = m.t + 10 + k * 18;
    svg.append('rect').attr('x', m.l + 10).attr('y', ly - 4).attr('width', 10).attr('height', s.kind === 'line' || s.kind === 'dashed' ? 3 : 8).attr('fill', s.color);
    svg.append('text').attr('class', 'legend-text').attr('x', m.l + 26).attr('y', ly + 4).text(s.name);
  });
  if (o.vline) {
    svg.append('line').attr('x1', x(o.vline.x)).attr('x2', x(o.vline.x)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', 'var(--ink-3)').attr('stroke-dasharray', '3 3');
    svg.append('text').attr('class', 'legend-text').attr('x', x(o.vline.x) + 4).attr('y', H - m.b - 8).text(o.vline.label);
  }
}
