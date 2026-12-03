/** B1 · Trial division: candidates struck off one by one, and the same scaling race as rho. */
import { chapter } from '../chapters';
import { getEngine } from '../engine';
import { logSlope, rng, toySemiprime } from '../factoring';
import { sharedRace, medians } from '../race';
import { scalingChart } from '../chart';
import { link, lv } from '../text';
import { factorBoxHtml, wireFactorBox } from './factor-box';
import { verdictChip } from './common';
import { chapterFrame } from './references';

const state = { seed: 3 };

export function trialPage(): string {
  const ch = chapter('trial')!;
  return chapterFrame('trial', `
    <header class="ch-head">
      <p class="ch-kicker"><span class="eyebrow">B1 · Methods that work</span>${verdictChip(ch.verdict)}</p>
      <h2>Trial division</h2>
      ${lv(ch.summary, 'p', 'lede')}
    </header>
    <div class="idea-block">
      <div class="idea-prose">
    <h3>The idea</h3>
    ${lv({
      kid: 'To split N into primes, try dividing by 2, then 3, then 5, 7, 11… The first one that divides evenly is a prime factor. You never need to try past √N: if nothing up to there works, N itself is prime.',
      teen: 'Try 2 and 3, then only numbers of the form 6k ± 1 (every other number is a multiple of 2 or 3, so it can be skipped, like a wheel). The work is about p/3 divisions, where p is the smallest prime factor. Fine for small factors, hopeless when both factors are huge.',
      uni: 'Divide by 2, 3 and then the 6k ± 1 wheel up to √N. Cost ≈ p/3 divisions for smallest prime factor p; for a balanced semiprime that is ~√N/3, exponential in the bit length. A larger wheel only changes the constant φ(M)/M.',
      pro: 'Θ(p) with a wheel constant φ(M)/M (1/3 for M = 6, 8/30 for M = 30); the baseline every other method is measured against, and the right first pass for factors below ~10⁶.',
    })}
      </div>
    <aside class="side" aria-label="Side note"><p class="side-h">Why stop at √N?</p>
      <p>If N = a × b with both a and b above √N, their product would be bigger than N. So the smaller factor is at most √N,
      and if nothing up to √N divides, N is prime. For a balanced semiprime that is still about √N / 3 divisions.</p></aside>
    </div>
    <h3>Watch it</h3>
    <div class="panel-box">
      <div class="controls-row"><button class="btn" type="button" id="trial-new">New toy number</button></div>
      <div class="facts" id="trial-facts"></div>
      <p class="fig-cap"><span class="fig-no">Fig. B1.1</span>Every candidate divisor up to just past p</p>
      <div class="cand-grid" id="trial-grid" aria-label="Candidate divisors"></div>
      <p class="cand-key no-terms"><span><i class="cand wheel-skip">4</i> skipped by the 6k ± 1 wheel</span><span><i class="cand tried">5</i> tried, no luck</span><span><i class="cand hit">p</i> divides N</span><span><i class="cand">·</i> never reached</span></p>
    </div>
    <h3>How it scales</h3>
    ${lv({
      kid: 'Each dot is one number we factored. Higher means more work. Trial division climbs one-for-one with the size of the secret prime.',
      teen: 'A slope of 1 on this log-log chart means the work grows in step with p. Rho, shown for comparison, grows only like √p.',
      uni: 'Ten seeded semiprimes per size; divisions counted in WebAssembly; the dashed lines are least-squares fits on log–log axes.',
      pro: 'Empirical exponent from OLS on log(divisions) vs log p; the rho series is the same race shown in B2.',
    })}
    <div class="progress-line" id="race-progress"><div></div></div>
    <p class="fig-cap"><span class="fig-no">Fig. B1.2</span>Divisions needed as the smallest factor grows</p>
    <div class="fig-row"><div id="trial-chart"></div>
    <section class="receipt" aria-label="Receipt" id="trial-receipt"><p class="hint">Running the race…</p></section></div>
    <h3>Try your own number</h3>
    ${factorBoxHtml('trial-factor', '1e12+39')}
  `, 'trial-page');
}

/** Candidates the 6k ± 1 walk divides by, in order: 2, 3, 5, 7, 11, 13, 17, 19, … */
export function wheelCandidates(limit: number): number[] {
  const out = [2, 3].filter((d) => d <= limit);
  for (let d = 5; d <= limit; d += 6) { out.push(d); if (d + 2 <= limit) out.push(d + 2); }
  return out;
}

async function drawWatch() {
  const eng = await getEngine();
  const { n, p, q } = toySemiprime(8, rng(state.seed * 104729), eng.isPrime, 3);
  const r = eng.trial(n);
  const P = Number(p);
  const limit = Math.min(Math.floor(Math.sqrt(Number(n))), P + 60);
  const tried = new Set(wheelCandidates(P));
  const cells: string[] = [];
  for (let d = 2; d <= limit; d++) {
    const cls = d === P ? 'hit' : d < P ? (tried.has(d) ? 'tried' : 'wheel-skip') : '';
    cells.push(`<span class="cand ${cls}" title="${d}">${d}</span>`);
  }
  document.getElementById('trial-grid')!.innerHTML = cells.join('');
  document.getElementById('trial-facts')!.innerHTML = `<span><b>N</b> ${n}</span><span><b>√N</b> ≈ ${Math.floor(Math.sqrt(Number(n)))}</span>
    <span><b>found</b> ${p} × ${q}</span><span><b>divisions</b> ${r.steps} (of ${P - 1} numbers below p)</span>`;
}

export async function mountTrial() {
  const eng = await getEngine();
  await drawWatch();
  document.getElementById('trial-new')!.addEventListener('click', () => { state.seed++; void drawWatch(); });
  wireFactorBox(document.getElementById('trial-factor') as HTMLFormElement);
  const bar = document.querySelector<HTMLElement>('#race-progress div')!;
  const race = await sharedRace(eng, (f) => { bar.style.width = `${Math.round(f * 100)}%`; });
  if (!document.getElementById('trial-page')) return;
  document.getElementById('race-progress')!.hidden = true;
  scalingChart(document.getElementById('trial-chart')!, [
    { name: 'Trial division', color: 'var(--trial)', points: race.trial.map((r) => ({ x: r.p, y: r.steps })) },
    { name: 'Pollard’s rho (B2)', color: 'var(--teal)', points: race.rho.map((r) => ({ x: r.p, y: r.steps })) },
  ], { title: 'Divisions needed by trial division as the smallest factor grows', xLabel: 'smaller prime factor p', yLabel: 'divisions or rho steps' });
  const fit = logSlope(race.trial.map((r) => ({ x: r.p, y: r.steps })));
  const ratios = race.trial.map((r) => r.steps / r.p);
  const meanRatio = ratios.reduce((a, b) => a + b, 0) / ratios.length;
  const top = medians(race.trial).at(-1)!;
  document.getElementById('trial-receipt')!.innerHTML = `<p class="receipt-head"><span class="fate fate-works">Works, and here’s how it scales</span><span class="hint">Measured just now in your browser.</span></p>
    <dl>
      <div><dt>Measured exponent (divisions ∝ p^slope)</dt><dd>${fit.slope.toFixed(2)} (theory 1)</dd></div>
      <div><dt>Divisions ÷ p (6k ± 1 wheel predicts ⅓)</dt><dd>${meanRatio.toFixed(3)}</dd></div>
      <div><dt>Median divisions, ${top.bits}-bit p</dt><dd>${Math.round(top.steps).toLocaleString('en-US')}</dd></div>
      <div><dt>Extrapolated, not measured: 1024-bit p (half of RSA-2048), ${meanRatio.toFixed(2)}·p</dt><dd>~10^${Math.round(1024 * Math.log10(2) + Math.log10(meanRatio))} divisions</dd></div>
      <div><dt>Samples · seed</dt><dd>${race.trial.length} · ${race.seed}</dd></div>
    </dl>
    <p class="hint"><b>The 1024-bit line is an extrapolation:</b> theory’s exponent 1 with the constant ${meanRatio.toFixed(2)} measured above, not a fitted slope stretched across ~1,000 bits.</p>
    <p class="hint">Toy semiprimes N = p·q with q two bits larger than p. Computer experiments over finite ranges are evidence, not proofs.</p>`;
  link(document.getElementById('trial-page')!);
}
