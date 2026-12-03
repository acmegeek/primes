/** B5–B10 (FL-6): Williams' p + 1, CFRAC, the number field sieve explained, Shor's algorithm simulated. */
import { getEngine } from '../engine';
import { rng, randomPrime, toySemiprime, median } from '../factoring';
import { dickman, factorSmall, quadraticSieve, smallPrimes } from '../methods';
import { cfrac, lCosts, nfsRelations, orderMod, phiNum, pp1, pp1Prediction, shorPostprocess, shorSpectrum, smoothPrimeMinus, smoothPrimePlus } from '../toys';
import { link } from '../text';
import { alive, chapterPage, fmt, receipt, setProgress, tick, xyChart } from './kit';

const pg = (id: string) => document.getElementById(id)!;
const rho = dickman(12);
/** multiplications one seed costs to reach B: for each prime power q^a ≤ B, a Lucas ladder of 2·bitLen(q) steps */
const cost = (B: number) => { let c = 0; for (const q of smallPrimes(B)) for (let v = q; v <= B; v *= q) c += 2 * q.toString(2).length; return c; };
const fac = (n: number) => factorSmall(n).reduce<string[]>((acc, p, i, a) => { if (a[i - 1] !== p) { const e = a.filter((x) => x === p).length; acc.push(e > 1 ? `${p}^${e}` : String(p)); } return acc; }, []).join(' · ');

// ───────────────────────────────────────────────────────────── B5 · Williams' p + 1
const pp = { maker: 'plus', seed: 1 };
const SEEDS = [3n, 4n, 5n];   // D = P² − 4 = 5, 12, 21: squarefree parts 5, 3, 21, so the three seeds are independent coin flips
export const pp1Page = () => chapterPage({
  id: 'pp1', pageId: 'pp1-page',
  idea: {
    kid: 'Pollard’s p − 1 trick needs the secret prime minus 1 to be made of small numbers. This sibling needs the secret prime plus 1 to be. A key that dodges one can still fall to the other.',
    teen: 'A Lucas sequence is a cousin of the powers aⁿ: it follows Vₙ₊₁ = P·Vₙ − Vₙ₋₁. Taken mod p it repeats with a period that divides p + 1 (half the time) or p − 1 (the other half), depending on whether P² − 4 is a square mod p. So run the sequence out to a number M built from all the small primes. If p + 1 is smooth, V_M ≡ 2 (mod p), and gcd(V_M − 2, N) gives p.',
    uni: 'Stage 1: V ← V_q(V) for every prime power q ≤ B (doubling Vₘₖ = Vₘ(Vₖ(P))); then g = gcd(V − 2, N). With D = P² − 4 a non-residue mod p the relevant group has order p + 1, with D a residue it is p − 1; so each seed P succeeds on a p + 1-smooth prime with probability ½, and t seeds with 1 − 2⁻ᵗ.',
    pro: 'Williams (1982), after Lehmer–Lucas. Per prime with t seeds the success probability, given ρ = P(p ± 1 smooth), is (1 − 2^{1−t})(1 − (1 − ρ)²) + 2^{1−t}ρ: the first term has both a non-residue and a residue seed, the second only one kind. Costs ≈ 2 log₂(M) modular multiplications, like p − 1.',
  },
  side: { h: 'Why the two are a pair', body: 'p − 1 and p + 1 are the orders of the two kinds of group a prime p can hand you. “Safe primes” remove the first; careful generators (FIPS 186-5’s “primes with conditions” require large auxiliary prime factors of both p − 1 and p + 1) remove both. ECM (B8) generalizes the idea to a whole family of groups.' },
  watch: `<div class="controls-row">
      <label>Key maker <select id="pp1-maker">${[['plus', 'p + 1 smooth'], ['minus', 'p − 1 smooth'], ['random', 'ordinary random primes']].map(([v, l]) => `<option value="${v}"${v === pp.maker ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <button class="btn" type="button" id="pp1-new">New toy key</button></div>
    <div class="facts" id="pp1-facts"></div>
    <p class="hint no-terms">B = 1,000. The p + 1 method tries the seeds P = 3, 4, 5 in turn; D = P² − 4 is 5, 12, 21.</p>`,
  test: {
    kid: 'We built keys where p − 1 is smooth, keys where p + 1 is smooth, and plain random keys, and tried both tricks. Each trick breaks its own kind. Using three seeds works about 7 times out of 8.',
    teen: '100 keys of each special kind (a 26-bit prime with a smooth neighbor and a random 24-bit prime) at B = 1,000, then 200 ordinary random keys for B from 10 to 10,000. Compared with the prediction from Dickman’s ρ.',
    uni: 'Contingency of method × key kind at B = 1,000 with t = 3 seeds (theory: a seed whose D is a non-residue works on p + 1-smooth keys, a residue one on p − 1-smooth keys; three independent seeds give 1 − 2⁻³ = 87.5% for the “other” method); success vs B on random keys against (1 − (1 − s_p)(1 − s_q)), s = (1 − 2^{1−t})(1 − (1 − ρ)²) + 2^{1−t}ρ, ρ = ρ(ln(p/2)/ln B).',
    pro: 'Stage 1 only; the p − 1 column is the engine’s stage 1 with a = 2; the p + 1 column is BigInt Lucas ladders (2·⌈log₂ q⌉ multiplications per prime power). Seeds 1982.',
  },
  fig: 'Share of random toy keys that p + 1 splits, against the bound B, with the ρ prediction',
});

export async function mountPp1() {
  const eng = await getEngine();
  if (!alive('pp1-page')) return;
  const make = (maker: string, r: () => number) => {
    const q = randomPrime(24, r, eng.isPrime);
    const p = maker === 'plus' ? smoothPrimePlus(26, 1000, r, eng.isPrime) : maker === 'minus' ? smoothPrimeMinus(26, 1000, r, eng.isPrime) : randomPrime(26, r, eng.isPrime);
    return { n: p * q, p, q };
  };
  const draw = () => {
    const r = rng(1982 + pp.seed * 11);
    const { n, p, q } = make(pp.maker, r);
    const a = eng.pm1(n, 1000);
    let found: { factor: bigint; P: bigint } | null = null;
    for (const P of SEEDS) { const f = pp1(n, P, [1000]); if (f) { found = { factor: f.factor, P }; break; } }
    pg('pp1-facts').innerHTML = `<span><b>N</b> ${n}</span><span><b>p − 1</b> ${fac(Number(p) - 1)}</span><span><b>p + 1</b> ${fac(Number(p) + 1)}</span><span><b>q − 1</b> ${fac(Number(q) - 1)} · <b>q + 1</b> ${fac(Number(q) + 1)}</span>
      <span><b>p − 1 method</b> ${a.factor ? `found ${a.factor}` : 'no factor'}</span><span><b>p + 1 method</b> ${found ? `found ${found.factor} with seed P = ${found.P}` : 'no factor with P = 3, 4, 5'}</span>`;
  };
  draw();
  pg('pp1-maker').addEventListener('change', (e) => { pp.maker = (e.target as HTMLSelectElement).value; draw(); });
  pg('pp1-new').addEventListener('click', () => { pp.seed++; draw(); });

  // the 2 × 2 table (seed 1982)
  const r = rng(1982);
  const run = (maker: 'plus' | 'minus', count: number) => {
    let byM = 0, byP = 0;
    for (let i = 0; i < count; i++) {
      const k = make(maker, r);
      if (eng.pm1(k.n, 1000).factor) byM++;
      if (SEEDS.some((P) => pp1(k.n, P, [1000]))) byP++;
    }
    return { byM, byP, count };
  };
  const minus = run('minus', 100), plus = run('plus', 100);
  setProgress('pp1', 0.15); await tick();
  // random keys, success against B
  const keys = Array.from({ length: 200 }, () => { const p = randomPrime(24, r, eng.isPrime); let q = randomPrime(24, r, eng.isPrime); while (q === p) q = randomPrime(24, r, eng.isPrime); return { n: p * q, p, q }; });
  const Bs = [10, 30, 100, 300, 1000, 3000, 10000];
  const hitAt: number[] = [];   // the smallest checkpoint at which any seed splits the key (Infinity if none)
  
  for (const [i, k] of keys.entries()) {
    let best = Infinity;
    for (const P of SEEDS) { const f = pp1(k.n, P, Bs); if (f) best = Math.min(best, f.at); }
    hitAt.push(best);
    if (i % 10 === 9) { setProgress('pp1', 0.15 + 0.85 * ((i + 1) / keys.length)); await tick(); if (!alive('pp1-page')) return; }
  }
  const meas = Bs.map((B) => ({ x: B, y: hitAt.filter((h) => h <= B).length / keys.length }));
  const pred = Bs.map((B) => ({ x: B, y: keys.reduce((s, k) => { const sp = pp1Prediction(rho(Math.log(Number(k.p) / 2) / Math.log(B)), 3), sq = pp1Prediction(rho(Math.log(Number(k.q) / 2) / Math.log(B)), 3); return s + 1 - (1 - sp) * (1 - sq); }, 0) / keys.length }));
  xyChart(pg('pp1-chart'), [
    { name: 'measured success', color: 'var(--teal)', points: meas, kind: 'dots' },
    { name: 'prediction from Dickman’s ρ', color: 'var(--gold-line)', points: pred, kind: 'line' },
  ], { title: 'Williams p + 1: success against the bound B', xLabel: 'smoothness bound B', yLabel: 'share split', xLog: true, yMin: 0, yMax: 1 });
  const at = (B: number) => { const i = Bs.indexOf(B); return `${(meas[i].y * 100).toFixed(0)}% (predicted ${(pred[i].y * 100).toFixed(0)}%)`; };
  receipt('pp1', 'works', [
    ['Keys with smooth p − 1: split by p − 1 · by p + 1 (3 seeds)', `${minus.byM} · ${minus.byP} of ${minus.count}`],
    ['Keys with smooth p + 1: split by p − 1 · by p + 1 (3 seeds)', `${plus.byM} · ${plus.byP} of ${plus.count}`],
    ['Theory with 3 independent seeds', 'p − 1 on its own kind 100% · p + 1 on either kind 87.5% (1 − 2⁻³)'],
    ['Random keys split at B = 1,000', at(1000)],
    ['Random keys split at B = 10,000', at(10000)],
    ['Largest gap measured vs predicted', `${(Math.max(...meas.map((m, i) => Math.abs(m.y - pred[i].y))) * 100).toFixed(1)} points`],
    ['Modular multiplications for one seed to B = 10⁴: counted · theory 2·log₂e·B', `${fmt(cost(10000))} · ${fmt(2 * 1.4427 * 10000)}`],
    ['Keys · seed', '200 random + 2 × 100 built · 1982'],
  ], 'The special keys fall to the matching method and, 7 times in 8, to the other one too (the seed’s D is a residue then, and the sequence behaves like p − 1). The “p − 1 method on a p + 1-smooth key” count is luck: at 24 to 26 bits a random neighbor is B-smooth about a third of the time. Random keys follow the Dickman prediction. Stage 1 only; stage 2 and Montgomery chains would push B’s reach further.');
  link(pg('pp1-page'));
}

// ───────────────────────────────────────────────────────────── B6 · CFRAC
const cfB = (n: bigint) => Math.max(30, Math.ceil(Math.exp(Math.sqrt(Math.log(Number(n)) * Math.log(Math.log(Number(n)))) / 2)));
const cf = { seed: 1 };
export const cfracPage = () => chapterPage({
  id: 'cfrac', pageId: 'cfrac-page',
  idea: {
    kid: 'Write the square root of N as a never-ending staircase of whole numbers (a continued fraction). Every step hands you a square that is almost N. Collect the ones whose leftover is made of small numbers, and they combine into a way to split N.',
    teen: 'The continued fraction of √N gives fractions A/B with A² − N·B² small: never more than 2√N. So A² ≡ ±Q (mod N) with a small Q. Most Q have a big prime factor and are useless; the few made only of small primes (smooth) are kept. Multiply some so every prime appears an even number of times, and you get X² ≡ Y² (mod N).',
    uni: 'With P₀ = 0, Q₀ = 1, aₖ = ⌊(a₀ + Pₖ)/Qₖ⌋, Pₖ₊₁ = aₖQₖ − Pₖ, Qₖ₊₁ = (N − Pₖ₊₁²)/Qₖ, the convergents Aₖ satisfy Aₖ² ≡ (−1)^{k+1}Qₖ₊₁ (mod N) with 0 < Qₖ < 2√N. Factor each Q over the primes p ≤ B with (N/p) = 1 (the only primes that can divide a Q), put the exponents mod 2 in a GF(2) matrix with a column for −1, and a dependency gives X² ≡ Y² and gcd(X − Y, N).',
    pro: 'Lehmer–Powers (1931), made practical by Morrison–Brillhart (1975), who factored F₇ = 2¹²⁸ + 1. Heuristic cost L_N[½, √2] with the early-abort and large-prime variants, the same exponent as the quadratic sieve’s first form; the Q are about √N in size where QS’s x² − N grow, but CFRAC cannot sieve, so each term needs its own trial division.',
  },
  side: { h: 'Why the sieve won', body: 'CFRAC’s Q are the smallest numbers any such method can hope for (below 2√N), but each must be tested alone. The quadratic sieve (B7) uses larger numbers, x² − N, but a sieve tests millions of them at once. That trade is why CFRAC held the record until about 1985 and QS then took over.' },
  watch: `<div class="controls-row"><button class="btn" type="button" id="cfrac-new">New toy number</button></div>
    <div class="facts" id="cfrac-facts"></div>
    <div class="steps-scroll"><table class="steps-table" id="cfrac-table"></table></div>
    <p class="hint no-terms">Each row is one step of the expansion. A row is kept when Q is made only of the small primes in the factor base; the last line shows the dependency that splits N.</p>`,
  test: {
    kid: 'We ran this on 60 toy numbers, 40 to 60 bits long, and compared with the quadratic sieve on the same ones.',
    teen: 'All 60 numbers fall. The leftovers Q never exceed 2√N, and the share of them that is smooth lands close to what the smooth-number theory predicts, within the wide spread you would expect at this size.',
    uni: 'Seed 1975, B = ⌈exp(½√(ln N ln ln N))⌉. Measured smooth share against ρ(ln Q̄ / ln B), the median ratio; terms against the quadratic sieve’s candidates on the same N and B.',
    pro: 'Factor base: p ≤ B with (N/p) = 1, plus −1. Relations: base size + 2 before the first elimination, then one per new smooth term. No large-prime variant, no early abort. ρ is an asymptotic estimate, so the ratio is only expected to land within a small factor of 1.',
  },
  fig: 'Terms of the expansion CFRAC needed, against the size of N, next to the candidates the quadratic sieve needed',
});

export async function mountCfrac() {
  const eng = await getEngine();
  if (!alive('cfrac-page')) return;
  const draw = () => {
    const r = rng(1975 + cf.seed * 17);
    const { n } = toySemiprime(15, r, eng.isPrime, 0);
    const B = 100, run = cfrac(n, B);
    let a0r = BigInt(Math.floor(Math.sqrt(Number(n)))); while (a0r * a0r > n) a0r--; while ((a0r + 1n) ** 2n <= n) a0r++;
    const base = run.base;
    let P = 0n, Q = 1n, a = a0r, Aprev = 1n, Acur = a0r % n; const rows: string[] = []; let kept = 0;
    for (let k = 0; k < Math.min(16, run.terms); k++) {
      P = a * Q - P; Q = (n - P * P) / Q; a = (a0r + P) / Q;
      let rest = Q; const f: string[] = [];
      for (const p of base) { let e = 0; while (rest % BigInt(p) === 0n) { rest /= BigInt(p); e++; } if (e) f.push(e > 1 ? `${p}^${e}` : `${p}`); }
      const smooth = rest === 1n; if (smooth) kept++;
      rows.push(`<tr class="${smooth ? 'hit' : ''}"><td>${k}</td><td>${Acur}</td><td>${(k + 1) % 2 ? '−' : '+'}${Q}</td><td>${smooth ? f.join(' · ') : '(has a prime above ' + B + ')'}</td><td>${smooth ? 'kept' : ''}</td></tr>`);
      const next = (a * Acur + Aprev) % n; Aprev = Acur; Acur = next;
    }
    pg('cfrac-facts').innerHTML = `<span><b>N</b> ${n}</span><span><b>factor base</b> −1 and ${base.length} primes up to ${B}</span><span><b>result</b> ${run.factor ? `${run.factor} × ${n / run.factor}` : 'not found'} after ${fmt(run.terms)} terms, ${run.relations} kept relations</span><span><b>kept in the first ${rows.length} rows</b> ${kept}</span>`;
    pg('cfrac-table').innerHTML = `<thead><tr><th>k</th><th>Aₖ mod N</th><th>±Q</th><th>factors of Q</th><th></th></tr></thead><tbody>${rows.join('')}</tbody>`;
  };
  draw();
  pg('cfrac-new').addEventListener('click', () => { cf.seed++; draw(); });

  const r = rng(1975);
  const out: Array<{ bits: number; terms: number; rels: number; base: number; qs: number; share: number; pred: number; ratio: number; ok: boolean; qmax: number }> = [];
  const total = 60;
  for (let i = 0; i < total; i++) {
    const { n, p, q } = toySemiprime(20 + (i % 11), r, eng.isPrime, 0);
    const B = cfB(n), run = cfrac(n, B), qs = quadraticSieve(n, B);
    const share = run.smooth / run.terms, pred = rho(run.meanLnQ / Math.log(B));
    out.push({ bits: n.toString(2).length, terms: run.terms, rels: run.relations, base: run.base.length + 1, qs: qs.tried, share, pred, ratio: share / pred, ok: run.factor === p || run.factor === q, qmax: run.maxQRatio });
    if (i % 5 === 4) { setProgress('cfrac', (i + 1) / total); await tick(); if (!alive('cfrac-page')) return; }
  }
  xyChart(pg('cfrac-chart'), [
    { name: 'CFRAC: terms needed', color: 'var(--teal)', points: out.map((o) => ({ x: o.bits, y: o.terms })), kind: 'dots' },
    { name: 'quadratic sieve: candidates needed', color: 'var(--gold-line)', points: out.map((o) => ({ x: o.bits, y: o.qs })), kind: 'dots' },
  ], { title: 'CFRAC against the quadratic sieve on the same numbers', xLabel: 'bits in N', yLabel: 'values tested', yLog: true });
  const ok = out.filter((o) => o.ok).length;
  receipt('cfrac', 'works', [
    ['Toy numbers factored (40–62 bits)', `${ok} of ${total}`],
    ['Largest Qₖ ÷ √N over every term of every expansion (theory: below 2)', (Math.max(...out.map((o) => o.qmax))).toFixed(3)],
    ['B-smooth share of Qₖ ÷ ρ(ln Q̄ / ln B) (median, range)', `${median(out.map((o) => o.ratio)).toFixed(2)} (${Math.min(...out.map((o) => o.ratio)).toFixed(2)}–${Math.max(...out.map((o) => o.ratio)).toFixed(2)})`],
    ['Terms needed · kept relations · factor-base size (medians)', `${fmt(median(out.map((o) => o.terms)))} · ${fmt(median(out.map((o) => o.rels)))} · ${fmt(median(out.map((o) => o.base)))}`],
    ['Candidates x the toy quadratic sieve (B7) tested on the same numbers (median)', fmt(median(out.map((o) => o.qs)))],
    ['Numbers · seed', `${total} · 1975`],
  ], 'Median ratio near 1 with a wide spread: ρ is an asymptotic estimate and these numbers are small, so only “within a small factor” is claimed. Both methods use the same bound B; no large-prime or early-abort tricks. The quadratic sieve count is the number of x it tested in this toy (B7), not a tuned production count.');
  link(pg('cfrac-page'));
}

// ───────────────────────────────────────────────────────────── B10 · Shor, simulated
const sh = { N: 15, a: 7, n: 0 };
const coprimes = (N: number) => Array.from({ length: N - 3 }, (_, i) => i + 2).filter((a) => { let x = a, y = N; while (y) [x, y] = [y, x % y]; return x === 1; });
const tOf = (N: number) => Math.ceil(Math.log2(N * N));
export const shorPage = () => chapterPage({
  id: 'shor', pageId: 'shor-page',
  idea: {
    kid: 'Shor’s trick turns factoring into finding a repeat. Powers of a number, divided by N, start repeating after some steps. A quantum computer could find how long that takes in one go. Here we pretend to be one, slowly, on a tiny number.',
    teen: 'Pick a, and look at a, a², a³ … mod N. They cycle with some period r. If r is even, then (a^{r/2} − 1)(a^{r/2} + 1) is a multiple of N, and gcds with N give the factors. The quantum part finds r: put every x in superposition, compute aˣ mod N, measure it, and a Fourier transform of what is left has peaks near multiples of Q/r.',
    uni: 'Register 1 of t ≥ 2 log₂N qubits is Hadamarded to Σₓ|x⟩ and a reversible circuit writes aˣ mod N into register 2. Measuring register 2 leaves Σₖ|x₀ + kr⟩. The QFT sends that to peaks at c ≈ jQ/r (Q = 2ᵗ), each with weight 1/r when r | Q. A continued-fraction expansion of c/Q with denominator < N recovers r when gcd(j, r) = 1. Then gcd(a^{r/2} ± 1, N) unless a^{r/2} ≡ −1.',
    pro: 'Shor (1994/97). Success per run ≥ φ(r)/r·(1 − o(1)) on the peaks, improvable by trying multiples of the denominator and combining runs. Here the state is an array of 2ᵗ amplitudes and the QFT is an FFT; the modular exponentiation is a lookup table, which is the part a real machine has to build as a reversible arithmetic circuit (Beauregard 2003: 2n + 3 logical qubits).',
  },
  side: { h: 'What is, and isn’t, being shown', body: 'This is a classical simulation of the quantum state, not a quantum computer. It uses the order r to build the state (the table of aˣ), then checks that the Fourier step really finds r from peaks alone. That is exactly why it stops at a few dozen bits: the state has 2ᵗ amplitudes, and the Quantum reality check chapter puts that next to real hardware.' },
  watch: `<div class="controls-row"><label>N <select id="shor-N"><option>15</option><option>21</option></select></label>
      <label>a <select id="shor-a"></select></label>
      <button class="btn" type="button" id="shor-run">Run once</button></div>
    <div class="facts" id="shor-facts"></div>
    <div id="shor-spectrum" class="lab-chart"></div>
    <ol class="steps-list no-terms" id="shor-steps"></ol>`,
  test: {
    kid: 'For every a that could be picked, we worked out the exact chance that one run gives a factor, then ran it 2,000 times to check the chance is real.',
    teen: 'Exact success probability for each a at N = 15 and 21, from the simulated spectrum, against the textbook value φ(r)/r. Then simulation time as the number grows.',
    uni: 'Exact: P(success) = Σ_c P(c)·[post-processing of c yields a nontrivial factor]. Ideal (r | Q): φ(r)/r if a^{r/2} ≢ −1, else 0. Sampling: 2,000 draws per a from the spectrum, compared in σ. Time: FFT of 2^{2n} points for n = 6…10, as growth per extra bit.',
    pro: 'Seed 1994 for the draws. For r ∤ Q (N = 21) the peaks smear and the continued-fraction step does extra work, so exact values can sit above or below φ(r)/r. Timing is wall clock in this browser.',
  },
  fig: 'Time to simulate the quantum Fourier step (an FFT of 2²ⁿ amplitudes) against the bits n of the number being factored',
});

export async function mountShor() {
  const eng = await getEngine(); void eng;
  if (!alive('shor-page')) return;
  const fill = () => { const sel = pg('shor-a') as HTMLSelectElement; const cs = coprimes(sh.N); if (!cs.includes(sh.a)) sh.a = cs.includes(7) ? 7 : cs[0]; sel.innerHTML = cs.map((a) => `<option${a === sh.a ? ' selected' : ''}>${a}</option>`).join(''); };
  const run = () => {
    const { N, a } = sh, r = orderMod(a, N), t = tOf(N), Q = 1 << t;
    const P = shorSpectrum(r, t);
    const rand = rng(1994 + 7919 * ++sh.n);
    let u = rand(), c = 0; for (; c < Q - 1; c++) { u -= P[c]; if (u <= 0) break; }
    const x0 = Math.floor(rand() * r), y = ((): number => { let v = 1; for (let i = 0; i < x0; i++) v = (v * a) % N; return v; })();
    const post = shorPostprocess(c, Q, N, a);
    const seq = Array.from({ length: Math.min(2 * r + 2, 14) }, (_, x) => { let v = 1; for (let i = 0; i < x; i++) v = (v * a) % N; return v; });
    const K = Math.ceil((Q - x0) / r);
    pg('shor-facts').innerHTML = `<span><b>N</b> ${N}</span><span><b>a</b> ${a}</span><span><b>register 1</b> t = ${t} qubits, Q = 2^${t} = ${Q} amplitudes</span><span><b>true period r</b> ${r} (used only to build the state and to check the answer)</span>`;
    xyChart(pg('shor-spectrum'), [{ name: 'probability of measuring c', color: 'var(--teal)', points: Array.from(P, (v, k) => ({ x: k, y: v })), kind: 'bars' }, { name: 'this run', color: 'var(--gold-line)', points: [{ x: c, y: P[c] }], kind: 'dots' }],
      { title: `Spectrum of register 1 for N = ${N}, a = ${a}`, xLabel: 'measured value c', yLabel: 'probability', yMin: 0, xMin: 0, xMax: Q });
    const cv = post.convergents.map(([h, k]) => `${h}/${k}`).join(', ');
    const half = post.d && post.d % 2 === 0 ? ((): number => { let v = 1; for (let i = 0; i < post.d / 2; i++) v = (v * a) % N; return v; })() : 0;
    const g = (x: number, y: number): number => (y ? g(y, x % y) : x);
    pg('shor-steps').innerHTML = [
      `<b>Superpose.</b> Register 1 holds every x from 0 to ${Q - 1} at once.`,
      `<b>Compute aˣ mod N</b> into register 2 (a lookup table here): ${seq.join(', ')} … It repeats; that repeat is what we want.`,
      `<b>Measure register 2.</b> It reads ${y} = ${a}^${x0} mod ${N}. Register 1 collapses to the ${K} values x = ${x0}, ${x0 + r}, ${x0 + 2 * r}, … below ${Q}.`,
      `<b>Fourier transform</b> (an FFT here). The spectrum above has ${r <= 1 ? 1 : r} main peak${r > 1 ? 's' : ''} near multiples of Q/r = ${(Q / r).toFixed(1)}.`,
      `<b>Measure register 1.</b> This run drew c = ${c}, so c/Q = ${c}/${Q} ≈ ${(c / Q).toFixed(4)}.`,
      `<b>Continued fractions</b> of c/Q with denominators below ${N}: ${cv || '—'}. ${post.d ? `First denominator d = ${post.d} has ${a}^${post.d} ≡ 1 (mod ${N}), so the period is ${post.d}.` : 'None has a^d ≡ 1, so this run found no period: run it again.'}`,
      post.d ? (post.factor ? `<b>Factor.</b> ${a}^${post.d / 2} mod ${N} = ${half}; gcd(${half} − 1, ${N}) = ${g(half - 1, N)} and gcd(${half} + 1, ${N}) = ${g(half + 1, N)}, so ${N} = ${post.factor} × ${N / post.factor}.` : post.d % 2 ? '<b>Unlucky:</b> the period is odd. Run it again.' : `<b>Unlucky:</b> ${a}^${post.d / 2} ≡ ${half === N - 1 ? '−1' : '1'} (mod ${N}), which gives only the trivial factors. Run it again.`) : '',
    ].filter(Boolean).map((s) => `<li>${s}</li>`).join('');
  };
  fill(); run();
  pg('shor-N').addEventListener('change', (e) => { sh.N = +(e.target as HTMLSelectElement).value; fill(); run(); });
  pg('shor-a').addEventListener('change', (e) => { sh.a = +(e.target as HTMLSelectElement).value; run(); });
  pg('shor-run').addEventListener('click', run);

  // the exact table, then draws, then the clock
  const rows: Array<[string, string]> = [];
  let worst = 0; const means: string[] = []; const ideal: string[] = [];
  const rand = rng(1994);
  for (const N of [15, 21]) {
    const t = tOf(N), Q = 1 << t, orders: number[] = [], exact: number[] = [], th: number[] = [];
    for (const a of coprimes(N)) {
      const r = orderMod(a, N); orders.push(r);
      const P = shorSpectrum(r, t), good = Array.from(P, (_, c) => shorPostprocess(c, Q, N, a).factor !== 0);
      const e = good.reduce((s, ok, c) => s + (ok ? P[c] : 0), 0); exact.push(e);
      let pw = 1; for (let i = 0; i < r / 2; i++) pw = (pw * a) % N;
      th.push(r % 2 === 0 && pw !== N - 1 ? phiNum(r) / r : 0);
      let hits = 0; const draws = 2000;
      for (let s = 0; s < draws; s++) { let u = rand(), c = 0; for (; c < Q - 1; c++) { u -= P[c]; if (u <= 0) break; } if (good[c]) hits++; }
      const sd = Math.sqrt(e * (1 - e) / draws) || 1e-9; worst = Math.max(worst, Math.abs(hits / draws - e) / sd);
    }
    rows.push([`N = ${N}: orders r of a = ${coprimes(N).join(', ')}`, orders.join(' · ')]);
    rows.push([`N = ${N}: one-run chance of a factor, exact`, exact.map((e) => `${(e * 100).toFixed(0)}%`).join(' · ')]);
    means.push(`${(100 * exact.reduce((s, v) => s + v, 0) / exact.length).toFixed(1)}%`); ideal.push(`${(100 * th.reduce((s, v) => s + v, 0) / th.length).toFixed(1)}%`);
  }
  rows.push(['Mean over all a, N = 15 · N = 21: exact · textbook φ(r)/r', `${means[0]} · ${means[1]} against ${ideal[0]} · ${ideal[1]}`]);
  rows.push(['2,000 simulated runs per a: largest gap from the exact chance', `${worst.toFixed(1)} σ`]);
  setProgress('shor', 0.5); await tick();
  const timing: Array<{ x: number; y: number }> = [];
  for (let n = 6; n <= 10; n++) {
    const reps = Math.max(1, Math.round(2 ** (21 - 2 * n))), ts: number[] = [];
    for (let k = 0; k < 3; k++) { const t0 = performance.now(); for (let i = 0; i < reps; i++) shorSpectrum(6, 2 * n); ts.push((performance.now() - t0) / reps); }
    timing.push({ x: n, y: median(ts) });
    setProgress('shor', 0.5 + 0.1 * (n - 5)); await tick(); if (!alive('shor-page')) return;
  }
  const per = Math.exp((Math.log(timing[timing.length - 1].y) - Math.log(timing[0].y)) / (timing.length - 1));
  xyChart(pg('shor-chart'), [{ name: 'simulation time (ms)', color: 'var(--teal)', points: timing, kind: 'dots' }, { name: 'theory: 4ⁿ·n growth', color: 'var(--gold-line)', kind: 'line', points: timing.map((p) => ({ x: p.x, y: timing[0].y * (4 ** (p.x - 6)) * (p.x / 6) })) }],
    { title: 'Simulating Shor’s Fourier step: time against n', xLabel: 'bits n of the number (state has 2²ⁿ amplitudes)', yLabel: 'milliseconds', yLog: true });
  rows.push(['Simulation time grows by × per extra bit of n, n = 6…10 · theory 4·(1 + 1/2n)', `${per.toFixed(1)} · ${(4 * (1 + 1 / 16)).toFixed(1)}`]);
  rows.push(['State vector for RSA-2048 (2⁴⁰⁹⁶ amplitudes; arithmetic, not measured)', `about 10^${Math.floor(4096 * Math.log10(2))} amplitudes; the Universe holds about 10^80 atoms`]);
  rows.push(['Draws · seed', '2,000 per a · 1994']);
  receipt('shor', 'works', rows, 'The algorithm is exact; only its cost is the problem. A real quantum computer would not store 2²ⁿ amplitudes, which is the whole point, and why the Quantum reality check chapter compares published hardware estimates with it. Timings are wall-clock in your browser and vary a little from run to run.');
  link(pg('shor-page'));
}

// ───────────────────────────────────────────────────────────── B9 · The number field sieve, explained
const NFS_M = 20000, NFS_N = NFS_M * NFS_M + 1;   // 400,000,001 = 19,801 · 20,201
const nf = { B: 200 };
const sup = (f: number[]) => { const c = new Map<number, number>(); for (const q of f) c.set(q, (c.get(q) ?? 0) + 1); return [...c].map(([q, e]) => (e > 1 ? `${q}<sup>${e}</sup>` : String(q))).join(' · ') || '1'; };
export const nfsPage = () => chapterPage({
  id: 'nfs', pageId: 'nfs-page',
  idea: {
    kid: 'Quadratic sieve hunts for numbers made only of small pieces. The number field sieve hunts for pairs of numbers that are both made of small pieces, but each one is much smaller, so far more of them qualify.',
    teen: 'Pick a number m and write N = f(m) for a small polynomial f. Then for each pair (a, b) look at two numbers: a − b·m, which is an ordinary integer, and the “norm” of a − b·x in a fancier number system built from f. If both are made of small primes, you get a relation. Collect enough relations, combine them, and a square-root step produces the factors. Both numbers stay small, so smooth ones are common.',
    uni: 'Choose f of degree d with f(m) ≡ 0 (mod N). Map ℤ[x]/f → ℤ/N by x ↦ m. For coprime (a, b) sieve for a − bm and the norm Norm(a − bα) = bᵈf(a/b) both smooth, with ranks in a rational and an algebraic factor base. Linear algebra over 𝔽₂ (with quadratic-character columns) gives a subset whose products are squares on both sides; a square root in the number field and a gcd finish. Heuristic cost L[⅓, (64/9)^⅓] versus L[½, 1] for QS, from the sizes of the two smoothness candidates being about N^{1/d} rather than N^{1/2}.',
    pro: 'Lenstra, Lenstra, Manasse and Pollard (1990); Buhler, Lenstra and Pomerance (1993) for the general number field sieve. This page runs only the sieving step, and only for the smallest textbook case, N = m² + 1 with f = x² + 1 (number field ℤ[i], the Gaussian integers, where norms are a² + b²). The matrix step and the square root in ℤ[i] are described but not run.',
  },
  side: { h: 'Not run here', body: 'Only the sieve is live. Building the matrix over 𝔽₂, solving it, adding the quadratic characters and taking the square root in ℤ[i] are explained in the steps below but are not executed on this page. Real records use a degree-5 or 6 polynomial and thousands of core-years; none of that is shown.' },
  watch: `<div class="controls-row"><label>Smoothness bound B <select id="nfs-B">${[50, 100, 200].map((b) => `<option${b === nf.B ? ' selected' : ''}>${b}</option>`).join('')}</select></label>
      <button class="btn" type="button" id="nfs-run">Sieve</button></div>
    <div class="facts" id="nfs-facts"></div>
    <ol class="steps-list no-terms" id="nfs-steps"></ol>
    <ol class="steps-list no-terms" id="nfs-pipeline"><li><b>1 · Choose the polynomial.</b> <span class="chip">run</span> m = ${fmt(NFS_M)}, f(x) = x² + 1, f(m) = N = ${fmt(NFS_N)} (= ${fmt(19801)} · ${fmt(20201)}, shown only to check the answer).</li>
      <li><b>2 · Sieve for relations.</b> <span class="chip">run live</span> over coprime pairs (a, b) with |a| ≤ 1,500 and 1 ≤ b ≤ 300; keep those where both a − b·m and a² + b² factor over the primes below B.</li>
      <li><b>3 · Linear algebra mod 2.</b> <span class="chip">not run</span> each relation is a row of exponents mod 2 (including the Gaussian side and a few quadratic-character columns); a dependency among the rows is a subset whose products are squares on both sides.</li>
      <li><b>4 · Square root in ℤ[i], then gcd.</b> <span class="chip">not run</span> the algebraic square root gives γ with γ² = ∏(a − b·i) and X ≡ γ(m) turns that into a congruence of squares mod N.</li></ol>`,
  test: {
    kid: 'We looked at over half a million pairs of numbers and counted how many had both numbers made of small pieces. It was about two thousand, and the textbook guess was too high by a factor of a few. The page says why.',
    teen: 'How many of the 547,657 coprime pairs are smooth on both sides, against the usual smoothness estimate ρ(u)·ρ(v), and how the two numbers’ sizes compare with N. Then the heuristic cost of QS and NFS against the size of N.',
    uni: 'Each side measured separately against ρ and the product measured against the product of the two measured shares. The norm a² + b² only has prime factors 2 and ≡ 1 (mod 4), so the algebraic side is a special case, and the receipt shows it falling below the generic ρ estimate. Costs use the o(1)-free L-formulas, so they give order-of-magnitude comparisons only.',
    pro: 'B = 200 (46 primes), m = 20,000. The matrix needs more relations than unknowns (the 46 rational primes plus the Gaussian-prime side, plus a few character columns); the sieve finds many times that. A real NFS at this size would use QS or trial division instead; this size is chosen so that the sieve is instant.',
  },
  fig: 'Heuristic cost (log₁₀ operations) of QS and NFS against the bits of N. Formulas only, not measured',
});

export async function mountNfs() {
  const eng = await getEngine(); void eng;
  if (!alive('nfs-page')) return;
  const sieve = (B: number) => nfsRelations(NFS_M, 1500, 300, smallPrimes(B));
  const show = () => {
    const base = smallPrimes(nf.B), r = sieve(nf.B), fmtN = (v: number) => (v < 0 ? `−${fmt(-v)}` : fmt(v));
    pg('nfs-facts').innerHTML = `<span><b>N</b> ${fmt(NFS_N)} = m² + 1, m = ${fmt(NFS_M)}</span><span><b>factor base</b> ${base.length} primes below ${nf.B}</span><span><b>pairs sieved</b> ${fmt(r.pairs)}</span><span><b>relations</b> ${fmt(r.rels.length)} (${(100 * r.rels.length / r.pairs).toFixed(2)}%)</span>`;
    pg('nfs-steps').innerHTML = r.rels.slice(0, 8).map((x) => `<li>(a, b) = (${x.a}, ${x.b}): a − b·m = ${fmtN(x.r)} = ${x.r < 0 ? '−' : ''}${sup(x.rFac)}; a² + b² = ${fmt(x.norm)} = ${sup(x.nFac)}</li>`).join('');
  };
  show();
  pg('nfs-B').addEventListener('change', (e) => { nf.B = +(e.target as HTMLSelectElement).value; show(); });
  pg('nfs-run').addEventListener('click', show);
  await tick();
  const B = 200, lnB = Math.log(B), res = nfsRelations(NFS_M, 1500, 300, smallPrimes(B)), n = res.pairs;
  const rhoR = res.expect.reduce((s, [r]) => s + rho(Math.log(r) / lnB), 0) / n, rhoN = res.expect.reduce((s, [, v]) => s + rho(Math.log(v) / lnB), 0) / n;
  const both = res.expect.reduce((s, [r, v]) => s + rho(Math.log(r) / lnB) * rho(Math.log(v) / lnB), 0) / n;
  const sr = res.rSmooth / n, sn = res.nSmooth / n, sb = res.rels.length / n;
  const meanR = res.expect.reduce((s, [r]) => s + Math.log10(r), 0) / n, meanV = res.expect.reduce((s, [, v]) => s + Math.log10(v), 0) / n;
  const pts = (k: 'qs' | 'nfs') => Array.from({ length: 30 }, (_, i) => { const bits = 64 + i * 64; return { x: bits, y: lCosts(bits)[k] }; });
  xyChart(pg('nfs-chart'), [{ name: 'QS, L[½, 1]', color: 'var(--gold-line)', points: pts('qs'), kind: 'line' }, { name: 'NFS, L[⅓, (64/9)^⅓]', color: 'var(--teal)', points: pts('nfs'), kind: 'line' }],
    { title: 'Heuristic cost against the size of N (formulas, no o(1) term)', xLabel: 'bits of N', yLabel: 'log₁₀ operations' });
  const c = (b: number) => lCosts(b);
  const cross = (() => { for (let b = 64; b <= 2048; b += 8) if (c(b).nfs < c(b).qs - 0.3) return b; return 0; })();
  setProgress('nfs', 1);
  receipt('nfs', 'works', [
    ['Coprime pairs sieved · factor base', `${fmt(n)} · ${smallPrimes(B).length} primes below ${B}`],
    ['Mean size of a − b·m · of a² + b² (log₁₀)', `${meanR.toFixed(2)} · ${meanV.toFixed(2)} (N itself is ${Math.log10(NFS_N).toFixed(2)})`],
    ['Rational side smooth: measured · ρ estimate', `${(100 * sr).toFixed(2)}% · ${(100 * rhoR).toFixed(2)}%`],
    ['Algebraic side (a² + b²) smooth: measured · ρ estimate', `${(100 * sn).toFixed(2)}% · ${(100 * rhoN).toFixed(2)}%`],
    ['Both smooth (relations): measured · ρ·ρ estimate · product of the two measured shares', `${fmt(res.rels.length)} · ${fmt(Math.round(both * n))} · ${fmt(Math.round(sr * sn * n))}`],
    ['Relations per factor-base prime (a matrix needs more relations than unknowns)', `${(res.rels.length / smallPrimes(B).length).toFixed(0)} per prime`],
    ['Heuristic cost at 512 · 1,024 · 2,048 bits, QS vs NFS (log₁₀)', `${c(512).qs.toFixed(1)} vs ${c(512).nfs.toFixed(1)} · ${c(1024).qs.toFixed(1)} vs ${c(1024).nfs.toFixed(1)} · ${c(2048).qs.toFixed(1)} vs ${c(2048).nfs.toFixed(1)}`],
    ['Size at which NFS is ahead of QS by 2× or more (formulas)', cross ? `about ${cross} bits` : 'not within range'],
    ['Steps run · not run', 'polynomial and sieve · matrix mod 2, square root in ℤ[i]'],
  ], 'Only the sieving is measured. The ρ estimate over-predicts on both sides here: it is an asymptotic estimate that runs high for a small bound like B = 200, and on the algebraic side a² + b² can only have the prime factors 2 and those ≡ 1 mod 4. The two sides do behave independently (both-smooth is close to the product of the two measured shares). The cost curves come from the formulas with no o(1) term, so they show the shape, and the crossover size is indicative only.');
  void sb;
  link(pg('nfs-page'));
}
