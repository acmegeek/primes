/** Log-log scaling chart (D3): measured points per method, plus each method's fitted line. */
import { select } from 'd3-selection';
import { scaleLog } from 'd3-scale';
import { axisBottom, axisLeft } from 'd3-axis';
import { logSlope } from './factoring';

export interface Series { name: string; color: string; points: Array<{ x: number; y: number }>; dashed?: boolean }

const sup = (n: number) => String(n).replace(/-/g, '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]);
const pow10 = (v: number) => { const e = Math.round(Math.log10(v)); return Math.abs(Math.log10(v) - e) < 1e-9 ? `10${sup(e)}` : ''; };

export function scalingChart(host: HTMLElement, series: Series[], opts: { xLabel: string; yLabel: string; title: string }) {
  const W = 640, H = 380, m = { t: 16, r: 16, b: 46, l: 62 };
  const all = series.flatMap((s) => s.points).filter((p) => p.x > 0 && p.y > 0);
  host.innerHTML = '';
  if (!all.length) return;
  const xs = all.map((p) => p.x), ys = all.map((p) => p.y);
  const x = scaleLog().domain([Math.min(...xs) / 1.3, Math.max(...xs) * 1.3]).range([m.l, W - m.r]);
  const y = scaleLog().domain([Math.max(0.8, Math.min(...ys) / 1.5), Math.max(...ys) * 1.5]).range([H - m.b, m.t]);
  const svg = select(host).append('svg').attr('class', 'chart-svg').attr('viewBox', `0 0 ${W} ${H}`)
    .attr('role', 'img').attr('aria-label', opts.title);
  svg.append('title').text(opts.title);
  svg.append('g').attr('class', 'grid').selectAll('line').data(y.ticks().filter((v) => pow10(v))).join('line')
    .attr('x1', m.l).attr('x2', W - m.r).attr('y1', (v) => y(v)).attr('y2', (v) => y(v));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`)
    .call(axisBottom(x).ticks(8).tickFormat((v) => pow10(+v)));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`)
    .call(axisLeft(y).ticks(8).tickFormat((v) => pow10(+v)));
  svg.append('text').attr('class', 'axis-label').attr('x', (m.l + W - m.r) / 2).attr('y', H - 8).attr('text-anchor', 'middle').text(opts.xLabel);
  svg.append('text').attr('class', 'axis-label').attr('transform', `translate(16,${(m.t + H - m.b) / 2}) rotate(-90)`).attr('text-anchor', 'middle').text(opts.yLabel);
  const clipId = `clip-${Math.random().toString(36).slice(2)}`;
  svg.append('clipPath').attr('id', clipId).append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b);
  series.forEach((s, k) => {
    const fit = logSlope(s.points);
    const [x0, x1] = x.domain();
    if (Number.isFinite(fit.slope)) {
      const f = (v: number) => 10 ** (fit.intercept + fit.slope * Math.log10(v));
      svg.append('line').attr('x1', x(x0)).attr('x2', x(x1)).attr('y1', y(f(x0))).attr('y2', y(f(x1))).attr('clip-path', `url(#${clipId})`)
        .attr('stroke', s.color).attr('stroke-width', 1.5).attr('stroke-dasharray', '6 4').attr('opacity', 0.8);
    }
    svg.append('g').selectAll('circle').data(s.points).join('circle')
      .attr('cx', (p) => x(p.x)).attr('cy', (p) => y(Math.max(p.y, y.domain()[0]))).attr('r', 2.6)
      .attr('fill', s.color).attr('opacity', 0.75);
    const ly = m.t + 10 + k * 18;
    svg.append('circle').attr('cx', m.l + 14).attr('cy', ly).attr('r', 4).attr('fill', s.color);
    svg.append('text').attr('class', 'legend-text').attr('x', m.l + 24).attr('y', ly + 4)
      .text(`${s.name}: slope ${Number.isFinite(fit.slope) ? fit.slope.toFixed(2) : '—'}`);
  });
}
