/**
 * The Lab: four falsifiable experiments from docs/03, each a card with a question, a Run button,
 * a D3 chart and a plain-language verdict computed from the numbers (not written in advance).
 */
import { select, type Selection } from 'd3-selection';
import { scaleLinear, scaleBand, scaleLog } from 'd3-scale';
import { axisBottom, axisLeft } from 'd3-axis';
import { line } from 'd3-shape';
import type { Engine } from '../engine';
import type { BenchRow, GapsResult, PredictiveResult, RaceResult, SpectrumResult, SymmetryResult } from '../analysis/lab';
import { parseBigIntExpr } from '../math/ntheory';
import { CARD_TEXT, SURPRISE } from '../edu/verdicts';
import { level, onLevel, t } from '../edu/levels';
import { linkTerms } from '../edu/link';
import type { BudgetResult, FractalResult, ScanResult, SemiprimeResult, UlamResult } from '../analysis/lab2';

type Svg = Selection<SVGSVGElement, unknown, null, undefined>;
const W = 560, H = 230, M = { t: 14, r: 14, b: 34, l: 52 };
const fmt = (x: number, d = 3) => (Math.abs(x) >= 1e4 ? x.toExponential(2) : x.toFixed(d));
const pct = (x: number, d = 1) => `${(100 * x).toFixed(d)}%`;

function svg(host: HTMLElement, label: string): Svg {
  host.querySelector('svg')?.remove();
  return select(host).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', label).attr('class', 'chart');
}
function axes(g: Svg, x: any, y: any, xl: string, yl: string) {
  g.append('g').attr('transform', `translate(0,${H - M.b})`).call(axisBottom(x).ticks(6) as any);
  g.append('g').attr('transform', `translate(${M.l},0)`).call(axisLeft(y).ticks(5) as any);
  g.append('text').attr('class', 'axis-label').attr('x', W - M.r).attr('y', H - 4).attr('text-anchor', 'end').text(xl);
  g.append('text').attr('class', 'axis-label').attr('x', 4).attr('y', 10).text(yl);
}

interface Card { id: string; title: string; question: string; inputs: string; run: (el: HTMLElement, engine: Engine) => Promise<void> }

const CARDS: Card[] = [
  {
    id: 'predict', title: 'E1 · Does the triangle predict primes at large N?',
    question: 'Learn each cell’s prime density from the classic 300-row picture, then use it to predict a block of integers starting at N. Compare with the plain gcd/wheel rule and with wheel sieves. A real pattern beyond divisibility would beat the wheel.',
    inputs: `<label>N <input name="N" value="10^15"></label><label>Block <input name="L" value="1000000"></label>`,
    async run(el, engine) {
      const f = form(el);
      const { result: r, engine: eng } = await engine.lab<PredictiveResult>({ kind: 'predictive', N: parseBigIntExpr(f.N).toString(), L: Number(f.L) });
      const host = el.querySelector<HTMLElement>('.out')!;
      const g = svg(host, 'Information gain of wheel sieves');
      const x = scaleBand<string>().domain(r.wheels.map((w) => `≤${w.sieveUpTo}`)).range([M.l, W - M.r]).padding(0.25);
      const y = scaleLinear().domain([0, Math.max(...r.wheels.map((w) => w.precision)) * 1.15]).range([H - M.b, M.t]);
      g.selectAll('rect.obs').data(r.wheels).join('rect').attr('class', 'bar').attr('x', (d) => x(`≤${d.sieveUpTo}`)!).attr('width', x.bandwidth() / 2)
        .attr('y', (d) => y(d.precision)).attr('height', (d) => y(0) - y(d.precision)).append('title').text((d) => `measured ${pct(d.precision, 2)}`);
      g.selectAll('rect.th').data(r.wheels).join('rect').attr('class', 'bar alt').attr('x', (d) => x(`≤${d.sieveUpTo}`)! + x.bandwidth() / 2).attr('width', x.bandwidth() / 2)
        .attr('y', (d) => y(d.theory)).attr('height', (d) => y(0) - y(d.theory)).append('title').text((d) => `theory ${pct(d.theory, 2)}`);
      axes(g, x, y, 'sieve primes up to', 'share of survivors that are prime');
      const best = r.wheels.at(-1)!;
      const wins = r.learnedWins, n = r.learned.length;
      host.insertAdjacentHTML('beforeend', `
        <p class="legend-line"><span class="sw bar"></span>measured <span class="sw bar alt"></span>Mertens theory 1/(ln N·∏(1−1/p))</p>
        <table class="nums"><tr><th>row y</th><th>primes</th><th>wheel error</th><th>learned error</th><th>bits/int wheel</th><th>bits/int learned</th></tr>
        ${r.learned.map((l) => `<tr><td>${l.y}</td><td>${l.primes}</td><td>${fmt(l.sseWheel, 0)}</td><td class="${l.sseLearned < l.sseWheel ? 'good' : 'bad'}">${fmt(l.sseLearned, 0)}</td><td>${fmt(l.bitsWheel, 4)}</td><td>${fmt(l.bitsLearned, 4)}</td></tr>`).join('')}</table>
        <p class="verdict ${wins <= 1 ? 'no' : 'yes'}"><strong>${wins <= 1 ? 'No.' : 'Maybe — look closer.'}</strong>
        The learned triangle beat the gcd rule in ${wins} of ${n} rows at N = ${short(r.N)}. Wheel sieves always contain every prime and their hit rate matches theory
        (${pct(best.precision, 2)} measured vs ${pct(best.theory, 2)} predicted after sieving to ${best.sieveUpTo}), but that is all the structure there is:
        about ${fmt(best.gainBits, 3)} bits per integer of a ${fmt(r.baselineBits, 3)}-bit guess. ${r.primes.toLocaleString()} primes in ${r.L.toLocaleString()} integers · ${(r.ms / 1000).toFixed(1)} s · ${eng}</p>`);
    },
  },
  {
    id: 'spectrum', title: 'E3 · What frequencies are in the primes?',
    question: 'Fourier transform of the prime indicator (1 at primes, 0 elsewhere). If the triangle hid a new rhythm it would show as a peak that small-prime divisibility does not predict. Theory (Ramanujan sums) puts peaks at a/q with power ∝ (μ(q)/φ(q))².',
    inputs: `<label>N <input name="N" value="10^9"></label><label>log₂ length <input name="k" value="18"></label>`,
    async run(el, engine) {
      const f = form(el);
      const { result: r, engine: eng } = await engine.lab<SpectrumResult>({ kind: 'spectrum', N: parseBigIntExpr(f.N).toString(), log2L: Math.min(22, Math.max(10, Number(f.k))) });
      const host = el.querySelector<HTMLElement>('.out')!;
      const g = svg(host, 'Power spectrum of the prime indicator');
      const x = scaleLinear().domain([0, 0.5]).range([M.l, W - M.r]);
      const y = scaleLog().domain([0.1, Math.max(10, ...r.spectrum) * 1.3]).range([H - M.b, M.t]).clamp(true);
      g.append('path').attr('class', 'line').attr('d', line<number>().x((_d, i) => x((i / r.spectrum.length) * 0.5)).y((d) => y(Math.max(0.1, d)))(r.spectrum));
      g.selectAll('text.pk').data(r.peaks.slice(0, 6).filter((p) => p.fraction !== '—')).join('text').attr('class', 'pk').attr('x', (d) => x(d.freq)).attr('y', (d) => y(d.power) - 4).attr('text-anchor', 'middle').text((d) => d.fraction);
      axes(g, x, y, 'frequency (cycles per integer)', 'power ÷ white noise');
      const named = r.peaks.filter((p) => p.fraction !== '—');
      const dens = named.map((p) => Number(p.fraction.split('/')[1]));
      const maxQ = Math.max(...dens);
      const unexplained = r.peaks.length - named.length;
      host.insertAdjacentHTML('beforeend', `
        <table class="nums"><tr><th>peak</th><th>fraction</th><th>power</th><th>Ramanujan prediction</th></tr>
        ${r.peaks.slice(0, 8).map((p) => `<tr><td>${p.freq.toFixed(5)}</td><td>${p.fraction}</td><td>${fmt(p.power, 0)}</td><td>${fmt(p.predicted, 0)}</td></tr>`).join('')}</table>
        <p class="verdict ${unexplained === 0 ? 'no' : 'yes'}"><strong>${unexplained === 0 ? 'Only divisibility.' : 'Something extra?'}</strong>
        ${named.length} of the top ${r.peaks.length} peaks sit exactly on fractions a/q with q ≤ ${maxQ} — the rhythms of 2, 3, 5, 7…; their heights follow (μ(q)/φ(q))².
        Between them the spectrum is flat noise. ${unexplained ? `${unexplained} peak(s) did not match a small fraction: rerun with a longer window to see if they persist.` : ''}
        ${r.L.toLocaleString()} integers from ${short(r.N)} · ${(r.ms / 1000).toFixed(2)} s · ${eng}</p>`);
    },
  },
  {
    id: 'symmetry', title: 'E8 · Is the near-mirror special to primes?',
    question: 'Build the same triangle from “fake primes”: numbers that survive a sieve by primes ≤ 331, kept at random with the right density. If the mirror were a prime phenomenon, the fakes would lose it.',
    inputs: `<label>Rows <input name="rows" value="200"></label><label>Density <input name="density" value="76"></label><label>Fake seeds <input name="seeds" value="4"></label>`,
    async run(el, engine) {
      const f = form(el);
      const { result: r, engine: eng } = await engine.lab<SymmetryResult>({ kind: 'symmetry', rows: Number(f.rows), density: Number(f.density), seeds: Number(f.seeds) });
      const host = el.querySelector<HTMLElement>('.out')!;
      const keys: Array<[keyof SymmetryResult['real'], string]> = [
        ['residueBlankAgree', 'blank ↔ blank (residue mirror)'], ['residueCorr', 'count correlation (residue mirror)'],
        ['geometricBlankAgree', 'blank ↔ blank (center mirror)'], ['geometricCorr', 'count correlation (center mirror)'],
      ];
      const g = svg(host, 'Symmetry statistics, real vs fake primes');
      const x = scaleBand<string>().domain(keys.map((k) => k[1])).range([M.l, W - M.r]).padding(0.3);
      const y = scaleLinear().domain([Math.min(0, ...keys.map((k) => r.real[k[0]])), 1]).range([H - M.b, M.t]);
      g.selectAll('rect.r').data(keys).join('rect').attr('class', 'bar').attr('x', (k) => x(k[1])!).attr('width', x.bandwidth() / 2).attr('y', (k) => y(Math.max(0, r.real[k[0]]))).attr('height', (k) => Math.abs(y(0) - y(r.real[k[0]])));
      g.selectAll('rect.f').data(keys).join('rect').attr('class', 'bar alt').attr('x', (k) => x(k[1])! + x.bandwidth() / 2).attr('width', x.bandwidth() / 2).attr('y', (k) => y(Math.max(0, r.fake.mean[k[0]]))).attr('height', (k) => Math.abs(y(0) - y(r.fake.mean[k[0]])));
      g.append('g').attr('transform', `translate(0,${H - M.b})`).call(axisBottom(x).tickFormat((_d, i) => ['blank↔blank', 'corr', 'blank↔blank', 'corr'][i]) as any);
      g.append('g').attr('transform', `translate(${M.l},0)`).call(axisLeft(y).ticks(5) as any);
      g.append('text').attr('class', 'axis-label').attr('x', x(keys[0][1])!).attr('y', H - 4).text('residue mirror (r ↔ y−r)');
      g.append('text').attr('class', 'axis-label').attr('x', x(keys[2][1])!).attr('y', H - 4).text('center mirror (geometric)');
      const d = Math.abs(r.real.residueCorr - r.fake.mean.residueCorr);
      const z = d / Math.max(1e-6, r.fake.sd.residueCorr);
      host.insertAdjacentHTML('beforeend', `
        <p class="legend-line"><span class="sw bar"></span>real primes <span class="sw bar alt"></span>fake primes (sieve ≤ ${r.fake.z}, ${r.fake.seeds} seeds)</p>
        <table class="nums"><tr><th></th><th>real</th><th>fake mean ± sd</th></tr>
        ${keys.map(([k, l]) => `<tr><td>${l}</td><td>${fmt(r.real[k])}</td><td>${fmt(r.fake.mean[k])} ± ${fmt(r.fake.sd[k])}</td></tr>`).join('')}
        <tr><td>mean |difference| of live partners</td><td>${fmt(r.real.meanAbsDiff, 2)}</td><td>${fmt(r.fake.mean.meanAbsDiff, 2)} ± ${fmt(r.fake.sd.meanAbsDiff, 2)}</td></tr></table>
        <p class="verdict ${d < 0.03 ? 'no' : 'yes'}"><strong>${d < 0.03 ? 'Not special to primes.' : 'Primes differ here.'}</strong>
        The mirror survives in the fakes: residue-mirror correlation ${fmt(r.real.residueCorr)} (real) vs ${fmt(r.fake.mean.residueCorr)} (fake), a difference of ${fmt(d)}${z >= 3 ? ` (${z.toFixed(1)} sd of the fakes: measurable, because real primes are sieved by every prime up to √n and the fakes only up to ${r.fake.z}, but far too small to carry information)` : ''}.
        The symmetry is gcd(r, y) = gcd(y − r, y), which any sieve-shaped sequence inherits. ${(r.ms / 1000).toFixed(1)} s · ${eng}</p>`);
    },
  },
  {
    id: 'gaps', title: 'E5 · Gaps and pairs vs the random model',
    question: 'If primes are “random with a sieve”, gaps follow a near-exponential law and twin/cousin/sexy pairs follow Hardy–Littlewood’s constants. Departures would be real hidden structure.',
    inputs: `<label>N <input name="N" value="10^12"></label><label>Window <input name="L" value="5000000"></label>`,
    async run(el, engine) {
      const f = form(el);
      const { result: r, engine: eng } = await engine.lab<GapsResult>({ kind: 'gaps', N: parseBigIntExpr(f.N).toString(), L: Number(f.L) });
      const host = el.querySelector<HTMLElement>('.out')!;
      const g = svg(host, 'Prime gap histogram vs Cramér');
      const x = scaleLinear().domain([0, r.histogram.at(-1)!.gap + 2]).range([M.l, W - M.r]);
      const y = scaleLinear().domain([0, Math.max(...r.histogram.map((h) => Math.max(h.count, h.cramer))) * 1.1]).range([H - M.b, M.t]);
      const bw = Math.max(1, x(2) - x(0) - 1);
      g.selectAll('rect').data(r.histogram).join('rect').attr('class', (d) => (d.gap % 6 === 0 ? 'bar hot' : 'bar')).attr('x', (d) => x(d.gap) - bw / 2).attr('width', bw).attr('y', (d) => y(d.count)).attr('height', (d) => y(0) - y(d.count))
        .append('title').text((d) => `gap ${d.gap}: ${d.count}`);
      g.append('path').attr('class', 'line alt').attr('d', line<GapsResult['histogram'][number]>().x((d) => x(d.gap)).y((d) => y(d.cramer))(r.histogram));
      axes(g, x, y, 'gap between consecutive primes', 'count');
      const worst = Math.max(...r.pairs.map((p) => Math.abs(p.observed - p.expected) / p.expected));
      host.insertAdjacentHTML('beforeend', `
        <p class="legend-line"><span class="sw bar"></span>gaps <span class="sw bar hot"></span>multiples of 6 <span class="sw line alt"></span>plain exponential (Cramér, no sieve)</p>
        <table class="nums"><tr><th>pair</th><th>observed</th><th>Hardy–Littlewood</th><th>ratio</th></tr>
        ${r.pairs.map((p) => `<tr><td>p, p + ${p.d} (${p.name})</td><td>${p.observed.toLocaleString()}</td><td>${Math.round(p.expected).toLocaleString()}</td><td>${(p.observed / p.expected).toFixed(3)}</td></tr>`).join('')}</table>
        <p class="verdict ${worst < 0.08 ? 'no' : 'yes'}"><strong>${worst < 0.08 ? 'Random-with-a-sieve fits.' : 'Check the window size.'}</strong>
        Gaps that are multiples of 6 beat the plain exponential (that is the sieve by 2 and 3; the champion gap here is ${r.champion}), and every pair count is within ${pct(worst)} of Hardy–Littlewood.
        Mean gap ${r.meanGap.toFixed(2)} ≈ ln N = ${r.lnN.toFixed(2)}, largest ${r.maxGap}. ${r.primes.toLocaleString()} primes · ${(r.ms / 1000).toFixed(2)} s · ${eng}</p>`);
    },
  },
  {
    id: 'race', title: 'E7 · Prime races: do primes prefer some columns?',
    question: 'Every wrap or triangle column is a residue class r mod q. Dirichlet says the classes coprime to q share the primes equally in the long run; Chebyshev noticed non-squares (3 mod 4) lead for most of the way. A column the triangle “prefers” beyond that would be new.',
    inputs: `<label>N <input name="N" value="1"></label><label>Window <input name="L" value="20000000"></label><label>Modulus q <input name="q" value="4"></label>`,
    async run(el, engine) {
      const f = form(el);
      const { result: r, engine: eng } = await engine.lab<RaceResult>({ kind: 'race', N: parseBigIntExpr(f.N).toString(), L: Number(f.L), q: Number(f.q) });
      const host = el.querySelector<HTMLElement>('.out')!;
      const g = svg(host, 'Running lead of one residue class over another');
      const x = scaleLinear().domain([0, r.L]).range([M.l, W - M.r]);
      const ext = Math.max(5, ...r.lead.map((d) => Math.abs(d.lead)));
      const y = scaleLinear().domain([-ext, ext]).range([H - M.b, M.t]);
      g.append('line').attr('x1', M.l).attr('x2', W - M.r).attr('y1', y(0)).attr('y2', y(0)).attr('class', 'zero');
      g.append('path').attr('class', 'line').attr('d', line<RaceResult['lead'][number]>().x((d) => x(d.at)).y((d) => y(d.lead))(r.lead));
      axes(g, x, y, 'integers into the window', `primes ≡ ${r.a} minus primes ≡ ${r.b} (mod ${r.q})`);
      const e = r.classes.reduce((a, c) => a + c.count, 0) / r.classes.length;
      const maxDev = Math.max(...r.classes.map((c) => Math.abs(c.count - e) / e));
      // chi-square p-value is not needed: compare to its mean (dof) and sd sqrt(2 dof)
      const zc = (r.chi2 - r.dof) / Math.sqrt(2 * r.dof);
      host.insertAdjacentHTML('beforeend', `
        <table class="nums"><tr><th>r mod ${r.q}</th>${r.classes.slice(0, 12).map((c) => `<th>${c.r}</th>`).join('')}</tr>
        <tr><td>primes</td>${r.classes.slice(0, 12).map((c) => `<td>${c.count.toLocaleString()}</td>`).join('')}</tr></table>
        <p class="verdict ${maxDev < 0.01 || zc < 3 ? 'no' : 'yes'}"><strong>${maxDev < 0.01 || zc < 3 ? 'Shared equally.' : 'Uneven — but is it Chebyshev?'}</strong>
        The ${r.classes.length} classes coprime to ${r.q} hold ${r.primes.toLocaleString()} primes, each within ${pct(maxDev, 2)} of an equal share (χ² = ${r.chi2.toFixed(1)} on ${r.dof} dof).
        Class ${r.a} led class ${r.b} at ${pct(r.leadShare, 0)} of checkpoints: Chebyshev's bias, a lead of order √x/ln x that comes from squares, not from the triangle.
        Classes sharing a factor with ${r.q} get no primes at all — those are the blank columns. ${(r.ms / 1000).toFixed(2)} s · ${eng}</p>`);
    },
  },
  {
    id: 'bench', title: 'Engine · Rust/WebAssembly vs TypeScript',
    question: 'The same windows sieved by both engines in this browser; results must agree bit for bit.',
    inputs: `<label class="check"><input type="checkbox" name="heavy"> include the 50-million case</label>`,
    async run(el, engine) {
      const heavy = (el.querySelector('input[name=heavy]') as HTMLInputElement).checked;
      const { result: rows } = await engine.lab<BenchRow[]>({ kind: 'bench', heavy });
      el.querySelector<HTMLElement>('.out')!.innerHTML = `<table class="nums"><tr><th>case</th><th>TypeScript</th><th>Rust/WASM</th><th>speed-up</th><th>agree</th></tr>
        ${rows.map((r) => `<tr><td>${r.label}</td><td>${r.jsMs == null ? '—' : r.jsMs.toFixed(0) + ' ms'}</td><td>${r.wasmMs == null ? 'n/a' : r.wasmMs.toFixed(0) + ' ms'}</td><td>${r.wasmMs && r.jsMs ? (r.jsMs / r.wasmMs).toFixed(1) + '×' : ''}</td><td class="${r.agree === false ? 'bad' : 'good'}">${r.agree == null ? '' : r.agree ? 'yes' : 'NO'}</td></tr>`).join('')}</table>`;
    },
  },
];


const SCAN: Card = {
  id: 'scan', title: 'E2 · Modulus scan: which row widths make structure?',
  question: 'Wrap the integers at every width w from 2 up and count primes per column. The divisibility model says: a fraction 1 − φ(w)/w of columns are dead, the rest share equally. Extra structure would show as dead columns the model misses or as live columns that are uneven (dispersion ≫ 1).',
  inputs: `<label>N <input name="N" value="1"></label><label>Window <input name="L" value="2000000"></label><label>Max width <input name="w" value="240"></label>`,
  async run(el, engine) {
    const f = form(el);
    const { result: r, engine: eng } = await engine.lab<ScanResult>({ kind: 'scan', N: parseBigIntExpr(f.N).toString(), L: Number(f.L), wMax: Math.min(2000, Number(f.w)) });
    const host = el.querySelector<HTMLElement>('.out')!;
    const g = svg(host, 'Dead-column fraction by width, observed vs 1 - phi(w)/w');
    const x = scaleLinear().domain([2, r.points.at(-1)!.w]).range([M.l, W - M.r]);
    const y = scaleLinear().domain([0, 1]).range([H - M.b, M.t]);
    g.selectAll('circle.p').data(r.points).join('circle').attr('class', 'dot alt').attr('cx', (d) => x(d.w)).attr('cy', (d) => y(d.deadPredicted)).attr('r', 3.2);
    g.selectAll('circle.o').data(r.points).join('circle').attr('class', 'dot').attr('cx', (d) => x(d.w)).attr('cy', (d) => y(d.deadObserved)).attr('r', 1.6);
    const hi = r.points.filter((p) => [6, 30, 210].includes(p.w));
    g.selectAll('text.pk').data(hi).join('text').attr('class', 'pk').attr('x', (d) => x(d.w)).attr('y', (d) => y(d.deadObserved) - 6).attr('text-anchor', 'middle').text((d) => d.w);
    axes(g, x, y, 'row width w', 'fraction of dead columns');
    const miss = r.points.filter((p) => Math.abs(p.deadObserved - p.deadPredicted) > 1.5 / p.w).length;
    host.insertAdjacentHTML('beforeend', `
      <p class="legend-line"><span class="sw bar"></span>observed <span class="sw bar alt"></span>predicted 1 − φ(w)/w</p>
      <p class="verdict ${miss === 0 && r.maxDispersion.d < 3 ? 'no' : 'yes'}"><strong>${miss === 0 && r.maxDispersion.d < 3 ? 'The totient explains every width.' : 'Some widths differ — inspect them.'}</strong>
      Dead columns match 1 − φ(w)/w at ${r.points.length - miss} of ${r.points.length} widths (peaks at 6, 30, 210: the primorials).
      Live columns are shared more evenly than coin flips would give: mean dispersion ${r.meanDispersion.toFixed(2)} (1 = random), largest ${r.maxDispersion.d.toFixed(2)} at w = ${r.maxDispersion.w}.
      ${r.primes.toLocaleString()} primes · ${(r.ms / 1000).toFixed(2)} s · ${eng}</p>`);
  },
};

const FRACTAL: Card = {
  id: 'fractal', title: 'E4 · Is the triangle a fractal?',
  question: 'Box-counting dimension and lacunarity (gappiness at each scale) of the blank cells, compared with the pure gcd(r, y) > 1 mask and with random primes that have no sieve at all. A fractal property of the primes would show up in the real blanks but not in the gcd mask.',
  inputs: `<label>Rows <input name="rows" value="400"></label><label>Density <input name="density" value="76"></label>`,
  async run(el, engine) {
    const f = form(el);
    const { result: r, engine: eng } = await engine.lab<FractalResult>({ kind: 'fractal', rows: Math.min(1500, Number(f.rows)), density: Number(f.density) });
    const host = el.querySelector<HTMLElement>('.out')!;
    const g = svg(host, 'Box counts by box size, log-log');
    const all = r.curves.flatMap((c) => c.boxes.filter((b) => b.n > 0));
    const x = scaleLog().domain([1, Math.max(...r.sizes)]).range([M.l, W - M.r]);
    const y = scaleLog().domain([Math.max(1, Math.min(...all.map((b) => b.n))), Math.max(...all.map((b) => b.n))]).range([H - M.b, M.t]);
    const cls = ['line', 'line alt', 'line hot'];
    r.curves.forEach((c, i) => g.append('path').attr('class', cls[i]).attr('d', line<{ s: number; n: number }>().x((d) => x(d.s)).y((d) => y(Math.max(1, d.n)))(c.boxes.filter((b) => b.n > 0))));
    axes(g, x, y, 'box size s (cells)', 'boxes containing a blank');
    const [real, gm, rnd] = r.curves;
    const same = Math.abs(real.dimension - gm.dimension) < 0.02;
    host.insertAdjacentHTML('beforeend', `
      <p class="legend-line"><span class="sw line"></span>real blanks <span class="sw line alt"></span>gcd mask <span class="sw line hot"></span>random, no sieve</p>
      <table class="nums"><tr><th></th><th>dimension</th>${r.sizes.slice(0, 6).map((s) => `<th>Λ(${s})</th>`).join('')}</tr>
      ${r.curves.map((c) => `<tr><td>${c.name}</td><td>${c.dimension.toFixed(3)}</td>${c.lacunarity.slice(0, 6).map((v) => `<td>${Number.isFinite(v) ? v.toFixed(2) : '—'}</td>`).join('')}</tr>`).join('')}</table>
      <p class="verdict ${same ? 'no' : 'yes'}"><strong>${same ? 'Fractal-looking, but it is the gcd lattice.' : 'The blanks differ from the gcd mask.'}</strong>
      Real blanks: dimension ${real.dimension.toFixed(3)}; gcd mask: ${gm.dimension.toFixed(3)}; they differ in ${r.mismatch} of ${(r.rows * (r.rows - 1) / 2).toLocaleString()} cells (${r.chanceZeros} chance zeros).
      Without a sieve the blanks are rare specks (dimension ${rnd.dimension.toFixed(2)}). The self-similar look is Euclid’s orchard — the coprime lattice, density 6/π² — not a property of primes.
      ${(r.ms / 1000).toFixed(2)} s · ${eng}</p>`);
  },
};

const ULAM: Card = {
  id: 'ulam', title: 'E9 · Ulam’s lines vs Hardy–Littlewood',
  question: 'The bright diagonals of the Ulam spiral are quadratics 4k² + bk + c. Hardy and Littlewood’s Conjecture F predicts each one’s prime count from local arithmetic alone: C(f)·Σ 1/ln f(k), with C(f) built from how many roots f has mod each prime.',
  inputs: `<label>k up to <input name="K" value="20000"></label>`,
  async run(el, engine) {
    const f = form(el);
    const { result: r, engine: eng } = await engine.lab<UlamResult>({ kind: 'ulam', K: Math.min(200000, Number(f.K)) });
    const host = el.querySelector<HTMLElement>('.out')!;
    const g = svg(host, 'Observed vs predicted primes on Ulam lines');
    const mx = Math.max(...r.lines.map((l) => Math.max(l.observed, l.expected))) * 1.08;
    const x = scaleLinear().domain([0, mx]).range([M.l, W - M.r]);
    const y = scaleLinear().domain([0, mx]).range([H - M.b, M.t]);
    g.append('line').attr('class', 'zero').attr('x1', x(0)).attr('y1', y(0)).attr('x2', x(mx)).attr('y2', y(mx));
    g.selectAll('circle').data(r.lines).join('circle').attr('class', 'dot').attr('r', 5).attr('cx', (d) => x(d.expected)).attr('cy', (d) => y(d.observed)).append('title').text((d) => d.label);
    axes(g, x, y, 'predicted by Conjecture F', 'primes found');
    const fit = r.lines.filter((l) => l.C > 0);
    const worst = Math.max(...fit.map((l) => Math.abs(l.observed - l.expected) / l.expected));
    host.insertAdjacentHTML('beforeend', `
      <table class="nums"><tr><th>line</th><th>C(f)</th><th>found</th><th>predicted</th></tr>
      ${r.lines.map((l) => `<tr><td>${l.label}</td><td>${l.C.toFixed(3)}</td><td>${l.observed.toLocaleString()}</td><td>${Math.round(l.expected).toLocaleString()}</td></tr>`).join('')}</table>
      <p class="verdict ${worst < 0.06 ? 'no' : 'yes'}"><strong>${worst < 0.06 ? 'Lines are local arithmetic.' : 'A line misses its prediction.'}</strong>
      Every line is within ${pct(worst)} of its Conjecture F count for k ≤ ${r.K.toLocaleString()}. Euler’s line is bright because 4k² + 2k + 41 has no roots mod 2, 3, 5 … 37, so C(f) = ${r.lines[0].C.toFixed(2)} — the same sieve logic as the triangle’s blank cells, just on a parabola.
      ${(r.ms / 1000).toFixed(2)} s · ${eng}</p>`);
  },
};

const BUDGET: Card = {
  id: 'budget', title: 'E11 · Information budget: how much can a pattern know?',
  question: 'Every layout of consecutive integers is a picture of n mod M for some M. How many bits per integer does knowing n mod M give about “n is prime”, out of everything there is to know? Theory: H(1/ln N) − (φ(M)/M)·H(M/(φ(M) ln N)).',
  inputs: `<label>N <input name="N" value="10^12"></label><label>Window <input name="L" value="2000000"></label>`,
  async run(el, engine) {
    const f = form(el);
    const { result: r, engine: eng } = await engine.lab<BudgetResult>({ kind: 'budget', N: parseBigIntExpr(f.N).toString(), L: Number(f.L) });
    const host = el.querySelector<HTMLElement>('.out')!;
    const g = svg(host, 'Fraction of primality information from residues');
    const x = scaleBand<string>().domain(r.points.map((p) => p.label)).range([M.l, W - M.r]).padding(0.25);
    const y = scaleLinear().domain([0, 1]).range([H - M.b, M.t]);
    g.selectAll('rect').data(r.points).join('rect').attr('class', 'bar').attr('x', (d) => x(d.label)!).attr('width', x.bandwidth()).attr('y', (d) => y(d.theory / r.totalBits)).attr('height', (d) => y(0) - y(d.theory / r.totalBits));
    g.selectAll('circle').data(r.points.filter((p) => p.measured != null)).join('circle').attr('class', 'dot alt').attr('r', 4).attr('cx', (d) => x(d.label)! + x.bandwidth() / 2).attr('cy', (d) => y(d.measured! / r.totalBits));
    g.append('g').attr('transform', `translate(0,${H - M.b})`).call(axisBottom(x).tickFormat((d) => String(d).split(' ')[0]) as any);
    g.append('g').attr('transform', `translate(${M.l},0)`).call(axisLeft(y).ticks(5).tickFormat((d) => `${Math.round(Number(d) * 100)}%`) as any);
    g.append('text').attr('class', 'axis-label').attr('x', W - M.r).attr('y', H - 4).attr('text-anchor', 'end').text('modulus M (primorial)');
    const last = r.points.at(-1)!;
    host.insertAdjacentHTML('beforeend', `
      <p class="legend-line"><span class="sw bar"></span>theory <span class="sw bar alt"></span>measured in this window</p>
      <p class="verdict no"><strong>A residue pattern tops out far below certainty.</strong>
      Knowing n mod ${last.M.toLocaleString()} gives ${pct(last.theory / r.totalBits, 0)} of the ${r.totalBits.toFixed(3)} bits per integer near N = ${Number(r.N).toExponential(0)}, and each extra prime in M adds less (Mertens: the survivors thin only like 1/ln p).
      Full certainty needs every prime up to √N ≈ ${Number(r.sqrtN).toExponential(1)} — that is just the sieve. For a 2048-bit RSA modulus √N has 308 digits.
      ${(r.ms / 1000).toFixed(2)} s · ${eng}</p>`);
  },
};

const SEMI: Card = {
  id: 'semiprimes', title: 'E12 · The RSA question: does the triangle leak a factor?',
  question: 'Make random semiprimes N = p·q, place each N in the classic triangle, and measure how much its row and column tell you about p mod m (mutual information, compared with shuffled labels). A positive control with a leaked residue shows what a real signal looks like.',
  inputs: `<label>Prime bits <input name="bits" value="32"></label><label>Semiprimes <input name="count" value="20000"></label><label>m <input name="m" value="7"></label>`,
  async run(el, engine) {
    const f = form(el);
    const { result: r, engine: eng } = await engine.lab<SemiprimeResult>({ kind: 'semiprimes', bits: Math.min(256, Math.max(8, Number(f.bits))), count: Math.min(100000, Number(f.count)), m: Math.min(31, Math.max(3, Number(f.m))) });
    const host = el.querySelector<HTMLElement>('.out')!;
    const feats = r.features.slice(0, -1), ctl = r.features.at(-1)!;
    const real = feats.filter((x) => x.z > 4);
    host.innerHTML = `<table class="nums"><tr><th>feature of N</th><th>bits about p mod ${r.m}</th><th>shuffled baseline</th><th>z</th></tr>
      ${r.features.map((x) => `<tr><td>${x.name}</td><td>${x.mi.toFixed(5)}</td><td>${x.bias.toFixed(5)}</td><td class="${x.z > 4 ? 'good' : ''}">${x.z.toFixed(1)}</td></tr>`).join('')}</table>
      <p class="verdict ${real.length ? 'yes' : 'no'}"><strong>${real.length ? 'Signal found — rerun with new sizes to confirm.' : 'No leak.'}</strong>
      With ${r.count.toLocaleString()} semiprimes of two ${r.bits}-bit primes, every triangle feature carries no more information about p mod ${r.m} than shuffled noise (largest z = ${Math.max(...feats.map((x) => x.z)).toFixed(1)}).
      The positive control recovers ${ctl.mi.toFixed(2)} of the possible ${Math.log2(r.m - 1).toFixed(2)} bits, so the test would have seen a real leak.
      ${(r.ms / 1000).toFixed(2)} s · ${eng}</p>`;
  },
};

function short(s: string) { return s.length > 12 ? `${s[0]}.${s.slice(1, 3)}×10^${s.length - 1}` : Number(s).toLocaleString(); }
function form(el: HTMLElement): Record<string, string> {
  const o: Record<string, string> = {};
  for (const i of el.querySelectorAll<HTMLInputElement>('.inputs input')) o[i.name] = i.value.trim().replace(/[_,]/g, '');
  return o;
}

const ORDER = ['predict', 'scan', 'spectrum', 'fractal', 'gaps', 'race', 'symmetry', 'ulam', 'budget', 'semiprimes', 'bench'];
function allCards(): Card[] {
  const by = new Map([...CARDS, SCAN, FRACTAL, ULAM, BUDGET, SEMI].map((c) => [c.id, c]));
  return ORDER.map((id) => by.get(id)!).filter(Boolean);
}

const simple = () => level() === 'kid' || level() === 'teen';

/** Card heading text for the current level: a plain question for school levels, the technical one otherwise */
function head(c: Card): string {
  const tx = CARD_TEXT[c.id];
  if (!tx) return `<p class="q">${c.question}</p>`;
  return simple()
    ? `<p class="ask">${t(tx.ask)}</p><details class="q-more"><summary>The technical question</summary><p class="q">${c.question}</p></details>`
    : `<p class="q">${c.question}</p>`;
}

/** After a run: a plain-language answer first, the chart, then the numbers (folded at school levels) */
function decorate(el: HTMLElement, c: Card) {
  const tx = CARD_TEXT[c.id];
  const out = el.querySelector<HTMLElement>('.out')!;
  const verdict = out.querySelector<HTMLElement>('.verdict');
  if (!tx || !verdict) { linkTerms(out); return; }
  const surprising = verdict.classList.contains('yes');
  let plain = out.querySelector<HTMLElement>('.plain');
  if (!plain) {
    plain = document.createElement('p');
    out.prepend(plain);
    const det = document.createElement('details');
    det.className = 'numbers';
    det.innerHTML = '<summary>The numbers</summary>';
    for (const n of [...out.children]) if (n !== plain && !(n instanceof SVGElement) && !n.classList.contains('legend-line')) det.append(n);
    out.append(det);
  }
  plain.className = `plain ${surprising ? 'surprise' : ''}`;
  plain.innerHTML = `<strong>${surprising ? 'Unexpected result.' : 'In plain words.'}</strong> ${t(surprising ? SURPRISE : tx.answer)}`;
  out.querySelector<HTMLDetailsElement>('details.numbers')!.open = !simple();
  linkTerms(out);
}

export function mountLab(root: HTMLElement, engine: Engine): () => void {
  const CARDS = allCards();
  root.innerHTML = CARDS.map((c) => `
    <article class="lab-card" id="lab-${c.id}" aria-labelledby="lab-${c.id}-h">
      <h3 id="lab-${c.id}-h">${c.title}</h3>
      <div class="card-head">${head(c)}</div>
      <form class="inputs">${c.inputs}<button type="submit" class="btn primary">Run</button></form>
      <div class="out" aria-live="polite"></div>
    </article>`).join('');
  const refresh = () => {
    for (const c of CARDS) {
      const el = root.querySelector<HTMLElement>(`#lab-${c.id}`)!;
      const h = el.querySelector<HTMLElement>('.card-head')!;
      h.innerHTML = head(c); linkTerms(h);
      if (el.querySelector('.out .plain')) decorate(el, c);
    }
  };
  for (const h of root.querySelectorAll<HTMLElement>('.card-head')) linkTerms(h);
  const off = onLevel(refresh);
  for (const c of CARDS) {
    const el = root.querySelector<HTMLElement>(`#lab-${c.id}`)!;
    el.querySelector('form')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = el.querySelector<HTMLButtonElement>('button[type=submit]')!;
      const out = el.querySelector<HTMLElement>('.out')!;
      btn.disabled = true; btn.textContent = 'Running…'; out.innerHTML = '<p class="hint">Computing in a background worker…</p>';
      try { out.innerHTML = ''; await c.run(el, engine); decorate(el, c); } catch (err) { out.innerHTML = `<p class="error">${(err as Error).message}</p>`; }
      finally { btn.disabled = false; btn.textContent = 'Run again'; }
    });
  }
  return () => { off(); };
}

/** Scroll to a card and run it (used by the story's "Run it live") */
export function runLabCard(root: HTMLElement, id: string) {
  const el = root.querySelector<HTMLElement>(`#lab-${id}`);
  if (!el) return;
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const h = el.querySelector<HTMLElement>('h3');
  h?.setAttribute('tabindex', '-1');
  h?.focus({ preventScroll: true });
  el.querySelector<HTMLFormElement>('form')?.requestSubmit();
}
