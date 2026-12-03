/** B2 · Pollard's rho: the ρ picture, Floyd's tortoise and hare, and the scaling race. */
import { chapter } from '../chapters';
import { getEngine } from '../engine';
import { rhoShape, rng, toySemiprime, logSlope, type FactorEngine } from '../factoring';
import { floydMeet, nodeOf, rhoLayout } from '../rho-geom';
import { medians, sharedRace, type Race } from '../race';
import { scalingChart } from '../chart';
import { link, lv } from '../text';
import { factorBoxHtml, wireFactorBox } from './factor-box';
import { verdictChip } from './common';
import { chapterFrame } from './references';

const state = { bits: 10, c: 1, seed: 1, k: 0 };

export function rhoPage(): string {
  const ch = chapter('rho')!;
  return chapterFrame('rho', `
    <header class="ch-head">
      <p class="ch-kicker"><span class="eyebrow">B2 · Methods that work</span>${verdictChip(ch.verdict)}</p>
      <h2>Pollard’s rho</h2>
      ${lv(ch.summary, 'p', 'lede')}
    </header>
    <div class="idea-block">
      <div class="idea-prose">
    <h3>The idea</h3>
    ${lv({
      kid: 'Pick a number and keep doing the same thing to it: square it, add 1, and keep only the remainder after dividing by N. The numbers jump around. Hidden inside, the remainders after dividing by the secret prime p have only p choices, so they must start repeating, and they repeat surprisingly soon. When they do, a quick gcd pulls p out.',
      teen: 'Iterate x → x² + c (mod N). We can’t see the sequence mod the secret prime p, but it’s there: it has only p possible values, so it must repeat, and by the birthday paradox it repeats after about √p steps. Drawn out, the values form a tail running into a loop, the shape of the Greek letter ρ. Floyd’s cycle detection (a tortoise moving one step and a hare moving two) spots the loop, because when they meet mod p, gcd(x_tortoise − x_hare, N) = p.',
      uni: 'With f(x) = x² + c mod N, the reductions f mod p and f mod q are independent random-looking maps. The orbit mod p is eventually periodic with tail μ and cycle λ, each ~√(πp/8). Floyd compares x_k with x_{2k}; the first k with x_k ≡ x_{2k} (mod p) is the least multiple of λ that is ≥ μ, and gcd(x_k − x_{2k}, N) exposes p unless the orbit mod q closes at the same step.',
      pro: 'Pollard (1975): expected O(√p) iterations for smallest factor p under the random-map heuristic (not proven for x² + c). Brent’s variant batches gcds and is ~24% faster; rho remains the method of choice for factors up to ~20 digits before ECM.',
    })}
      </div>
    <aside class="side" aria-label="Side note"><p class="side-h">Floyd or Brent?</p>
      <p>Floyd’s tortoise and hare need three evaluations of x² + c per step. Brent (1980) moves the tortoise in jumps of
      powers of two and multiplies many differences together before taking one gcd, which makes rho about a quarter faster.
      The picture and the √p growth are the same.</p></aside>
    </div>
    <h3>Watch it</h3>
    <div class="panel-box">
      <div class="controls-row">
        <label>Size of the hidden prime p
          <select id="rho-bits">${[6, 8, 10, 12, 14].map((b) => `<option value="${b}"${b === state.bits ? ' selected' : ''}>${b} bits (p ≈ ${2 ** (b - 1)}–${2 ** b})</option>`).join('')}</select></label>
        <label>c in x² + c <input id="rho-c" type="number" min="1" max="99" value="${state.c}"></label>
        <button class="btn" type="button" id="rho-new">New toy number</button>
        <button class="btn primary" type="button" id="rho-play">▶ Run Floyd</button>
        <label>Step k <input id="rho-k" type="range" min="0" max="1" value="0"></label>
      </div>
      <div class="facts" id="rho-facts"></div>
      <div class="rho-wrap">
        <div><p class="fig-cap" style="margin-top:0"><span class="fig-no">Fig. B2.1</span>The walk x ↦ x² + c, seen mod the hidden prime p</p><div id="rho-svg"></div>
          <p class="key"><span class="k-tort">tortoise x_k</span><span class="k-hare">hare x_2k</span><span class="k-cyc">the cycle</span></p></div>
        <div>
          <div class="steps-scroll"><table class="steps-table" id="rho-table"></table></div>
          <p class="hint no-terms">Each step compares the tortoise and the hare with one gcd. Values are shown mod N (what the computer sees) and mod p (the hidden picture).</p>
        </div>
      </div>
    </div>
    <h3>How it scales</h3>
    ${lv({
      kid: 'We timed trial division and rho on the same numbers. Make the secret prime 100 times bigger and trial division needs 100 times more work, but rho needs only 10 times more.',
      teen: 'The same seeded toy numbers, factored both ways. On a log-log chart, a slope of 1 means “double p, double the work” and a slope of ½ means “quadruple p, double the work.” That half is the birthday paradox at work.',
      uni: 'Ten seeded semiprimes per size; work counted in divisions (trial) and Floyd steps (rho). Least-squares slopes of log(work) on log p estimate the exponents 1 and ½.',
      pro: 'Seeded toy semiprimes, 10 per size, p from 2⁸ to 2³⁰; OLS on log–log gives the empirical exponents for trial division (≈1) and Floyd-rho (≈½).',
    })}
    <div class="progress-line" id="race-progress"><div></div></div>
    <p class="fig-cap"><span class="fig-no">Fig. B2.2</span>Work against the size of the hidden prime: trial division and rho, same numbers</p>
    <div class="fig-row"><div id="rho-chart"></div>
    <section class="receipt" aria-label="Receipt" id="rho-receipt"><p class="hint">Running the race…</p></section></div>
    <h3>Try your own number</h3>
    ${factorBoxHtml('rho-factor', '600851475143')}
  `, 'rho-page');
}

const gcd = (a: bigint, b: bigint) => { a = a < 0n ? -a : a; while (b) [a, b] = [b, a % b]; return a; };

interface Demo { n: bigint; p: bigint; q: bigint; xs: bigint[]; modp: bigint[]; mu: number; lambda: number; meet: number; engineSteps: number; engineFactor: bigint }

function makeDemo(eng: FactorEngine): Demo {
  const rand = rng(state.seed * 7919 + state.bits * 31);
  const { n, p, q } = toySemiprime(state.bits, rand, eng.isPrime, 3);
  const c = BigInt(state.c);
  let len = 4 * Math.ceil(Math.sqrt(Number(p))) + 32;
  for (;;) {
    const xs = eng.rhoTrace(n, c, 2n, len);
    const modp = xs.map((x) => x % p);
    const shape = rhoShape(modp);
    const meet = floydMeet(modp);
    if (shape && meet > 0) {
      const r = eng.rho(n, c, 2n, 1 << 20);
      return { n, p, q, xs, modp, ...shape, meet, engineSteps: r.steps, engineFactor: r.factor };
    }
    len *= 2;
  }
}

function drawDemo(d: Demo) {
  const host = document.getElementById('rho-svg');
  if (!host) return;
  const L = rhoLayout(d.mu, d.lambda);
  const k = state.k;
  const tort = nodeOf(k, d.mu, d.lambda), hare = nodeOf(2 * k, d.mu, d.lambda);
  const count = d.mu + d.lambda;
  const showLabels = count <= 70;
  const edges: string[] = [];
  for (let i = 0; i + 1 < count; i++) edges.push(`<line class="edge" x1="${L.x[i]}" y1="${L.y[i]}" x2="${L.x[i + 1]}" y2="${L.y[i + 1]}" marker-end="url(#arr)"/>`);
  edges.push(`<line class="edge" x1="${L.x[count - 1]}" y1="${L.y[count - 1]}" x2="${L.x[d.mu]}" y2="${L.y[d.mu]}" marker-end="url(#arr)"/>`);
  const nodes = Array.from({ length: count }, (_, i) => {
    const cls = i === d.mu ? 'node join' : i > d.mu ? 'node cycle' : 'node';
    return `<circle class="${cls}" cx="${L.x[i]}" cy="${L.y[i]}" r="${L.r}"><title>x${i} ≡ ${d.modp[i]} (mod p)</title></circle>`
      + (showLabels ? `<text class="lbl" x="${L.x[i]}" y="${L.y[i]}">${d.modp[i]}</text>` : '');
  }).join('');
  const ring = (i: number, cls: string, extra: number) => `<circle class="${cls}" cx="${L.x[i]}" cy="${L.y[i]}" r="${L.r + extra}"/>`;
  host.innerHTML = `<svg class="rho-svg" viewBox="0 0 ${L.width} ${L.height}" role="img" aria-label="The rho shape: a tail of ${d.mu} values leading into a cycle of ${d.lambda} values, mod the hidden prime p = ${d.p}">
    <defs><marker id="arr" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="arrow-head"/></marker></defs>
    ${edges.join('')}${nodes}${ring(tort, 'tort', 4)}${ring(hare, 'hare', 7)}
    <text class="caption" x="12" y="${L.height - 12}">tail μ = ${d.mu} · cycle λ = ${d.lambda} · x₀ = 2 at the bottom of the stem</text>
  </svg>`;
  const table = document.getElementById('rho-table')!;
  const rows: string[] = [];
  for (let i = 1; i <= Math.min(k, d.meet); i++) {
    const g = gcd(d.xs[i] - d.xs[2 * i], d.n);
    rows.push(`<tr class="${i === d.meet ? 'hit' : ''}${i === k ? ' cur' : ''}"><td>${i}</td><td>${d.xs[i]}</td><td>${d.xs[2 * i]}</td><td>${d.modp[i]}</td><td>${d.modp[2 * i]}</td><td>${g}</td></tr>`);
  }
  table.innerHTML = `<thead><tr><th>k</th><th>x_k mod N</th><th>x_2k mod N</th><th>x_k mod p</th><th>x_2k mod p</th><th>gcd</th></tr></thead><tbody>${rows.join('')}</tbody>`;
  const met = k === d.meet;
  document.getElementById('rho-facts')!.innerHTML = `<span><b>N</b> ${d.n}</span><span><b>p</b> ${met ? d.p : '?'}</span><span><b>q</b> ${met ? d.q : '?'}</span>
    <span><b>k</b> ${k} of ${d.meet}</span><span><b>√p</b> ≈ ${Math.sqrt(Number(d.p)).toFixed(1)}</span>
    <span><b>engine</b> ${d.engineFactor === d.p ? `found p in ${d.engineSteps} steps` : d.engineFactor === 0n ? 'cycle closed mod N too: try another c' : `found ${d.engineFactor}`}</span>`;
}

function receipt(race: Race) {
  const el = document.getElementById('rho-receipt');
  if (!el) return;
  const rho = logSlope(race.rho.map((r) => ({ x: r.p, y: r.steps })));
  const trial = logSlope(race.trial.map((r) => ({ x: r.p, y: r.steps })));
  const top = medians(race.rho).at(-1)!;
  const topTrial = medians(race.trial).at(-1)!;
  const ratio = race.rho.filter((r) => r.bits === top.bits).map((r) => r.steps / Math.sqrt(r.p));
  const meanRatio = ratio.reduce((a, b) => a + b, 0) / ratio.length;
  // Extrapolation to a 1024-bit factor (half of RSA-2048): theory's exponent ½ with the constant measured above,
  // steps ≈ c·√p, so log10 = log10(c) + 512·log10(2). The fitted slope is NOT stretched across ~1,000 bits: a slope
  // error of 0.01 over 1,000 bits is about 3 orders of magnitude (the old line did that and printed ~10^152).
  const log10Steps1024 = Math.log10(meanRatio) + 512 * Math.log10(2);
  el.innerHTML = `<p class="receipt-head"><span class="fate fate-works">Works, and here’s how it scales</span><span class="hint">Measured just now in your browser.</span></p>
    <dl>
      <div><dt>Rho: measured exponent (steps ∝ p^slope)</dt><dd>${rho.slope.toFixed(2)} (theory ½)</dd></div>
      <div><dt>Trial division: measured exponent</dt><dd>${trial.slope.toFixed(2)} (theory 1)</dd></div>
      <div><dt>Median rho steps, ${top.bits}-bit p</dt><dd>${Math.round(top.steps).toLocaleString('en-US')}</dd></div>
      <div><dt>Median trial divisions, ${topTrial.bits}-bit p</dt><dd>${Math.round(topTrial.steps).toLocaleString('en-US')}</dd></div>
      <div><dt>Rho steps ÷ √p at ${top.bits} bits (mean)</dt><dd>${meanRatio.toFixed(2)}</dd></div>
      <div><dt>Extrapolated, not measured: 1024-bit p (half of RSA-2048), ${meanRatio.toFixed(2)}·√p</dt><dd>~10^${Math.round(log10Steps1024)} steps</dd></div>
      <div><dt>Samples · seed</dt><dd>${race.trial.length + race.rho.length} · ${race.seed}</dd></div>
    </dl>
    <p class="hint" id="rho-extrapolation"><b>The 1024-bit line is an extrapolation.</b> It uses theory’s exponent ½ with the constant ${meanRatio.toFixed(2)} measured at ${top.bits} bits, so steps ≈ ${meanRatio.toFixed(2)}·√p. Stretching the fitted slope (${rho.slope.toFixed(2)}) across ~1,000 bits instead would turn a 0.01 slope error into about three orders of magnitude.</p>
    <p class="hint">Toy semiprimes N = p·q with q two bits larger than p. Computer experiments over finite ranges are evidence, not proofs.</p>`;
}

export async function mountRho() {
  const eng = await getEngine();
  let demo = makeDemo(eng);
  const k = document.getElementById('rho-k') as HTMLInputElement;
  const reset = () => { demo = makeDemo(eng); state.k = 0; k.max = String(demo.meet); k.value = '0'; drawDemo(demo); };
  k.max = String(demo.meet);
  drawDemo(demo);
  k.addEventListener('input', () => { state.k = Number(k.value); drawDemo(demo); });
  document.getElementById('rho-bits')!.addEventListener('change', (e) => { state.bits = Number((e.target as HTMLSelectElement).value); reset(); });
  document.getElementById('rho-c')!.addEventListener('change', (e) => { state.c = Math.max(1, Math.min(99, Number((e.target as HTMLInputElement).value) || 1)); reset(); });
  document.getElementById('rho-new')!.addEventListener('click', () => { state.seed++; reset(); });
  let timer = 0;
  document.getElementById('rho-play')!.addEventListener('click', () => {
    clearInterval(timer);
    if (state.k >= demo.meet) state.k = 0;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { state.k = demo.meet; k.value = String(state.k); drawDemo(demo); return; }
    timer = window.setInterval(() => {
      if (!document.getElementById('rho-page')) { clearInterval(timer); return; }
      state.k = Math.min(demo.meet, state.k + 1); k.value = String(state.k); drawDemo(demo);
      if (state.k >= demo.meet) clearInterval(timer);
    }, 320);
  });
  wireFactorBox(document.getElementById('rho-factor') as HTMLFormElement);
  const bar = document.querySelector<HTMLElement>('#race-progress div')!;
  const race = await sharedRace(eng, (f) => { bar.style.width = `${Math.round(f * 100)}%`; });
  if (!document.getElementById('rho-page')) return;
  document.getElementById('race-progress')!.hidden = true;
  scalingChart(document.getElementById('rho-chart')!, [
    { name: 'Trial division', color: 'var(--trial)', points: race.trial.map((r) => ({ x: r.p, y: r.steps })) },
    { name: 'Pollard’s rho', color: 'var(--teal)', points: race.rho.map((r) => ({ x: r.p, y: r.steps })) },
  ], { title: 'Work to find the smaller prime factor p: trial division vs Pollard’s rho', xLabel: 'smaller prime factor p', yLabel: 'divisions or rho steps' });
  receipt(race);
  link(document.getElementById('rho-page')!);
}
