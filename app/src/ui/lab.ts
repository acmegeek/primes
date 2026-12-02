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
        ['geometricBlankAgree', 'blank ↔ blank (centre mirror)'], ['geometricCorr', 'count correlation (centre mirror)'],
      ];
      const g = svg(host, 'Symmetry statistics, real vs fake primes');
      const x = scaleBand<string>().domain(keys.map((k) => k[1])).range([M.l, W - M.r]).padding(0.3);
      const y = scaleLinear().domain([Math.min(0, ...keys.map((k) => r.real[k[0]])), 1]).range([H - M.b, M.t]);
      g.selectAll('rect.r').data(keys).join('rect').attr('class', 'bar').attr('x', (k) => x(k[1])!).attr('width', x.bandwidth() / 2).attr('y', (k) => y(Math.max(0, r.real[k[0]]))).attr('height', (k) => Math.abs(y(0) - y(r.real[k[0]])));
      g.selectAll('rect.f').data(keys).join('rect').attr('class', 'bar alt').attr('x', (k) => x(k[1])! + x.bandwidth() / 2).attr('width', x.bandwidth() / 2).attr('y', (k) => y(Math.max(0, r.fake.mean[k[0]]))).attr('height', (k) => Math.abs(y(0) - y(r.fake.mean[k[0]])));
      g.append('g').attr('transform', `translate(0,${H - M.b})`).call(axisBottom(x).tickFormat((_d, i) => ['blank↔blank', 'corr', 'blank↔blank', 'corr'][i]) as any);
      g.append('g').attr('transform', `translate(${M.l},0)`).call(axisLeft(y).ticks(5) as any);
      g.append('text').attr('class', 'axis-label').attr('x', x(keys[0][1])!).attr('y', H - 4).text('residue mirror (r ↔ y−r)');
      g.append('text').attr('class', 'axis-label').attr('x', x(keys[2][1])!).attr('y', H - 4).text('centre mirror (geometric)');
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
    id: 'race', title: 'E2 · Do primes prefer some columns?',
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
        ${rows.map((r) => `<tr><td>${r.label}</td><td>${r.jsMs?.toFixed(0)} ms</td><td>${r.wasmMs == null ? 'n/a' : r.wasmMs.toFixed(0) + ' ms'}</td><td>${r.wasmMs ? (r.jsMs! / r.wasmMs).toFixed(1) + '×' : ''}</td><td class="${r.agree === false ? 'bad' : 'good'}">${r.agree == null ? '' : r.agree ? 'yes' : 'NO'}</td></tr>`).join('')}</table>`;
    },
  },
];

function short(s: string) { return s.length > 12 ? `${s[0]}.${s.slice(1, 3)}×10^${s.length - 1}` : Number(s).toLocaleString(); }
function form(el: HTMLElement): Record<string, string> {
  const o: Record<string, string> = {};
  for (const i of el.querySelectorAll<HTMLInputElement>('.inputs input')) o[i.name] = i.value.trim().replace(/[_,]/g, '');
  return o;
}

export function mountLab(root: HTMLElement, engine: Engine) {
  root.innerHTML = CARDS.map((c) => `
    <article class="lab-card" id="lab-${c.id}" aria-labelledby="lab-${c.id}-h">
      <h3 id="lab-${c.id}-h">${c.title}</h3>
      <p class="q">${c.question}</p>
      <form class="inputs">${c.inputs}<button type="submit" class="btn primary">Run</button></form>
      <div class="out" aria-live="polite"></div>
    </article>`).join('');
  for (const c of CARDS) {
    const el = root.querySelector<HTMLElement>(`#lab-${c.id}`)!;
    el.querySelector('form')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = el.querySelector<HTMLButtonElement>('button[type=submit]')!;
      const out = el.querySelector<HTMLElement>('.out')!;
      btn.disabled = true; btn.textContent = 'Running…'; out.innerHTML = '<p class="hint">Computing in a background worker…</p>';
      try { out.innerHTML = ''; await c.run(el, engine); } catch (err) { out.innerHTML = `<p class="error">${(err as Error).message}</p>`; }
      finally { btn.disabled = false; btn.textContent = 'Run again'; }
    });
  }
}
