/** B3–B7, methods that work: smooth numbers (the idea the rest run on), p − 1, a toy quadratic sieve, ECM, and every method on one chart. */
import { getEngine } from '../engine';
import { rng, randomPrime, logSlope, median, toySemiprime, type FactorEngine } from '../factoring';
import { curvePoints, dickman, factorSmall, largestPrimeFactor, Lhalf, qsFactor, type QSRun } from '../methods';
import { link } from '../text';
import { alive, chapterPage, fmt, receipt, setProgress, tick, xyChart } from './kit';

const pg = (id: string) => document.getElementById(id)!;
const rho = dickman(12);
const fac = (n: number) => factorSmall(n).reduce<string[]>((acc, p, i, a) => { if (a[i - 1] !== p) { const e = a.filter((x) => x === p).length; acc.push(e > 1 ? `${p}^${e}` : String(p)); } return acc; }, []).join(' · ');
const rhoSteps = (eng: FactorEngine, n: bigint) => { let r = eng.rho(n, 1n), s = r.steps; for (let c = 2n; r.factor === 0n && c < 20n; c++) { r = eng.rho(n, c); s += r.steps; } return s; };

// ───────────────────────────────────────────────────────────── B3 · smooth numbers
const sn = { x: 12, B: 1000 };
export const smoothPage = () => chapterPage({
  id: 'smooth', pageId: 'smooth-page',
  idea: {
    kid: 'Numbers made only of small primes get rarer and rarer as numbers grow, and they thin out along one smooth curve. Every fast factoring method is a hunt for these numbers, so this curve sets how fast factoring can go.',
    teen: 'A number is B-smooth when all its prime factors are at most B. Near x, the share of B-smooth numbers is close to ρ(u) with u = ln x / ln B, Dickman’s function: ρ(2) ≈ 31%, ρ(3) ≈ 4.9%, ρ(5) ≈ 0.035%. p − 1 and ECM need a smooth group order; the quadratic sieve needs smooth values of x² − N.',
    uni: 'Ψ(x, y) ≈ x·ρ(u), u = ln x / ln y (Dickman 1930). Balancing ρ(u)’s fall against the size of the factor base gives the L[1/2] cost of QS and ECM; NFS gets L[1/3] by making the numbers it needs smooth much smaller.',
    pro: 'Hildebrand: Ψ(x, y) = xρ(u)(1 + O(log(u + 1)/log y)) for y ≥ exp((log log x)^{5/3 + ε}); at toy sizes that error term is visible as ratios a little away from 1.',
  },
  side: { h: 'Where this fits', body: 'Not a pattern in where the primes sit: a fact about all numbers. <a href="/methods/pm1/">p − 1</a>, <a href="/methods/qs/">the quadratic sieve</a> and <a href="/methods/ecm/">ECM</a> each hunt for smooth numbers, so how rare they are decides how fast factoring can go. It is the reason factoring is sub-exponential, and also why it is still hard.' },
  watch: `<div class="controls-row">
      <label>Near x = 10^<output id="smooth-x-v">${sn.x}</output> <input id="smooth-x" type="range" min="4" max="18" value="${sn.x}"></label>
      <label>Bound B <select id="smooth-b">${[10, 100, 1000, 10000, 100000].map((b) => `<option value="${b}"${b === sn.B ? ' selected' : ''}>${fmt(b)}</option>`).join('')}</select></label></div>
    <div class="facts" id="smooth-facts"></div>`,
  test: {
    kid: 'We counted smooth numbers in windows of 100,000 numbers at many sizes and bounds, and put every count on the same curve.',
    teen: 'Windows of 100,000 consecutive numbers just above x = 10⁶ … 10¹⁸ and bounds B = 10 … 100,000: the measured share of B-smooth numbers against u = ln x / ln B, next to Dickman’s ρ(u). Windows with fewer than 5 smooth numbers are left out as noise.',
    uni: 'Sieve counts of Ψ in windows of 10⁵ for 35 (x, B) pairs, plotted against u with ρ(u) from the delay-differential equation.',
    pro: 'Exact sieve over primes ≤ B; ρ by trapezoid integration of uρ′(u) = −ρ(u − 1); ratios measured/ρ reported.',
  },
  fig: 'Share of B-smooth numbers near x against u = ln x / ln B, with Dickman’s ρ(u)',
});

export async function mountSmooth() {
  const eng = await getEngine();
  if (!alive('smooth-page')) return;
  const W = 100_000;
  const draw = () => {
    const x = 10n ** BigInt(sn.x), c = eng.smoothCount(x + 1n, W, sn.B), u = (sn.x * Math.log(10)) / Math.log(sn.B);
    pg('smooth-x-v').textContent = String(sn.x);
    pg('smooth-facts').innerHTML = `<span><b>window</b> 10^${sn.x} … +100,000</span><span><b>B-smooth</b> ${fmt(c)} (${(c / W * 100).toPrecision(3)}%)</span><span><b>u</b> ${u.toFixed(2)}</span><span><b>ρ(u)</b> ${(rho(u) * 100).toPrecision(3)}%</span>`;
  };
  draw();
  pg('smooth-x').addEventListener('input', (e) => { sn.x = Number((e.target as HTMLInputElement).value); draw(); });
  pg('smooth-b').addEventListener('change', (e) => { sn.B = Number((e.target as HTMLSelectElement).value); draw(); });

  const xs = [6, 9, 12, 15, 18], Bs = [10, 100, 1000, 10000, 100000];
  const meas: Array<{ x: number; y: number }> = [], ratios: Array<{ u: number; r: number; e: number; B: number }> = [];
  let at18 = 0;
  for (const [i, e] of xs.entries()) {
    for (const B of Bs) {
      const u = (e * Math.log(10)) / Math.log(B); if (u > 10) continue;
      // Start one past the power of ten (10^e itself is smooth) and keep counts of at least 5, above the Poisson noise floor.
      const c = eng.smoothCount(10n ** BigInt(e) + 1n, W, B);
      if (c < 5) continue;
      meas.push({ x: u, y: c / W }); ratios.push({ u, r: c / W / rho(u), e, B });
      if (e === 18 && B === 10000) at18 = c / W;
    }
    setProgress('smooth', (i + 1) / xs.length); await tick();
    if (!alive('smooth-page')) return;
  }
  const uTop = Math.max(...meas.map((m) => m.x)) + 0.5;
  const curve = Array.from({ length: Math.round((uTop - 1) * 10) + 1 }, (_, i) => { const u = 1 + i / 10; return { x: u, y: rho(u) }; });
  xyChart(pg('smooth-chart'), [
    { name: 'Dickman ρ(u)', color: 'var(--gold-line)', points: curve, kind: 'line' },
    { name: 'measured share', color: 'var(--teal)', points: meas, kind: 'dots' },
  ], { title: 'Smooth numbers thin out along ρ(u)', xLabel: 'u = ln x / ln B', yLabel: 'share smooth', yLog: true });
  const big = ratios.filter((r) => r.B >= 1000), small = ratios.filter((r) => r.B <= 100);
  receipt('smooth', 'known', [
    ['(x, B) pairs measured', `${ratios.length}`],
    ['Measured ÷ ρ(u), B ≥ 1,000 (median, range)', `${median(big.map((r) => r.r)).toFixed(2)} (${Math.min(...big.map((r) => r.r)).toFixed(2)} … ${Math.max(...big.map((r) => r.r)).toFixed(2)})`],
    ['Measured ÷ ρ(u), B ≤ 100 (median)', median(small.map((r) => r.r)).toFixed(2)],
    ['Just above 10¹⁸, 10,000-smooth', `${(at18 * 100).toPrecision(2)}% (ρ(4.5) = ${(rho(4.5) * 100).toPrecision(2)}%)`],
    ['Window · ρ method', '100,000 numbers · uρ′(u) = −ρ(u − 1)'],
  ], 'Dickman’s ρ is the limit as x grows; at these sizes the measured shares sit close to it (the ratios above are Hildebrand’s error term at work), while both fall by orders of magnitude, roughly like u^−u.');
  link(pg('smooth-page'));
}

// ───────────────────────────────────────────────────────────── B4 · Pollard's p − 1
const pm = { B: 1000, seed: 1 };
export const pm1Page = () => chapterPage({
  id: 'pm1', pageId: 'pm1-page',
  idea: {
    kid: 'A shortcut that works only for special secret primes: ones where p − 1 is made entirely of small numbers multiplied together. Then one big power and one gcd pop p right out.',
    teen: 'Fermat’s little theorem says a^(p−1) ≡ 1 (mod p). If p − 1 divides a number M built from all the small primes up to B, then a^M ≡ 1 (mod p) too, so p divides a^M − 1, and gcd(a^M − 1, N) reveals p. It works exactly when p − 1 is B-smooth.',
    uni: 'Stage 1 computes a^M mod N with M = ∏ q^{⌊log_q B⌋} over primes q ≤ B, then gcd(a^M − 1, N). Success iff the order of a mod p divides M, essentially iff p − 1 is B-smooth; the chance of that is about Dickman’s ρ(ln p / ln B).',
    pro: 'Pollard (1974). Cost ~ π(B)·log B multiplications; success probability ≈ ρ(u), u = log p/log B (a bit better since p − 1 is even). Stage 2 allows one larger prime. ECM generalizes the group.',
  },
  side: { h: 'Why this is also a weak-key story', body: 'If a key generator makes p with smooth p − 1, this method breaks it on purpose-built bounds. Chapter C3 shows that, and why “safe” primes don’t fall. Why smooth p − 1 is what matters: <a href="/methods/smooth/">B3, smooth numbers</a>.' },
  watch: `<div class="controls-row">
      <label>Smoothness bound B <select id="pm1-b">${[10, 100, 1000, 10000, 100000].map((b) => `<option value="${b}"${b === pm.B ? ' selected' : ''}>${fmt(b)}</option>`).join('')}</select></label>
      <button class="btn" type="button" id="pm1-new">New toy number</button></div>
    <div class="facts" id="pm1-facts"></div>
    <p class="hint no-terms">p − 1 and q − 1 written as products of primes. If every prime of either one is at most B, stage 1 finds that factor.</p>`,
  test: {
    kid: 'We ran it on 300 numbers with different bounds B. Bigger B, more successes, exactly as the smooth-number curve predicts.',
    teen: '300 seeded toy numbers with two 24-bit primes. For each B, the share that p − 1 cracks, against the prediction from Dickman’s ρ (either p − 1 or q − 1 smooth).',
    uni: 'Success rate vs B on 300 semiprimes (24-bit p, q), with 1 − (1 − ρ(u_p))(1 − ρ(u_q)), u = ln(x/2)/ln B, and multiplications per run.',
    pro: 'Empirical P(success | B) against ρ-based prediction; modular multiplications ∝ B.',
  },
  fig: 'Share of toy numbers p − 1 splits, against the bound B, with the Dickman prediction',
});

export async function mountPm1() {
  const eng = await getEngine();
  if (!alive('pm1-page')) return;
  const draw = () => {
    const r = rng(pm.seed * 37);
    const { n, p, q } = toySemiprime(24, r, eng.isPrime, 0);
    const res = eng.pm1(n, pm.B);
    const lp = largestPrimeFactor(Number(p) - 1), lq = largestPrimeFactor(Number(q) - 1);
    pg('pm1-facts').innerHTML = `<span><b>N</b> ${n}</span><span><b>p − 1</b> ${fac(Number(p) - 1)} ${lp <= pm.B ? '✓ smooth' : ''}</span><span><b>q − 1</b> ${fac(Number(q) - 1)} ${lq <= pm.B ? '✓ smooth' : ''}</span>
      <span><b>result</b> ${res.factor ? `found ${res.factor}` : 'no factor at this B'}</span><span><b>multiplications</b> ${fmt(res.steps)}</span>`;
  };
  draw();
  pg('pm1-b').addEventListener('change', (e) => { pm.B = Number((e.target as HTMLSelectElement).value); draw(); });
  pg('pm1-new').addEventListener('click', () => { pm.seed++; draw(); });
  const keys = (() => { const r = rng(4242); return Array.from({ length: 300 }, () => toySemiprime(24, r, eng.isPrime, 0)); })();
  const Bs = [10, 30, 100, 300, 1000, 3000, 10000, 30000, 100000];
  const meas: Array<{ x: number; y: number }> = [], pred: Array<{ x: number; y: number }> = [], mults: Record<number, number> = {};
  for (const [i, B] of Bs.entries()) {
    let ok = 0, m = 0, pr = 0;
    for (const k of keys) {
      const r = eng.pm1(k.n, B); if (r.factor) ok++; m += r.steps;
      const u = (x: bigint) => Math.log(Number(x) / 2) / Math.log(B);
      pr += 1 - (1 - rho(u(k.p))) * (1 - rho(u(k.q)));
    }
    meas.push({ x: B, y: ok / keys.length }); pred.push({ x: B, y: pr / keys.length }); mults[B] = m / keys.length;
    setProgress('pm1', (i + 1) / Bs.length); await tick();
    if (!alive('pm1-page')) return;
  }
  xyChart(pg('pm1-chart'), [
    { name: 'measured success', color: 'var(--teal)', points: meas, kind: 'dots' },
    { name: 'Dickman ρ prediction', color: 'var(--gold-line)', points: pred, kind: 'line' },
  ], { title: 'Pollard p − 1: success against the bound B', xLabel: 'smoothness bound B', yLabel: 'share split', xLog: true, yMin: 0, yMax: 1 });
  const at = (B: number) => `${(meas[Bs.indexOf(B)].y * 100).toFixed(0)}% (ρ predicts ${(pred[Bs.indexOf(B)].y * 100).toFixed(0)}%)`;
  receipt('pm1', 'works', [
    ['Split at B = 1,000', at(1000)],
    ['Split at B = 10,000', at(10000)],
    ['Split at B = 100,000', at(100000)],
    ['Multiplications per run, B = 10⁴ · 10⁵', `${fmt(mults[10000])} · ${fmt(mults[100000])}`],
    ['Largest gap measured vs predicted', `${(Math.max(...meas.map((m, i) => Math.abs(m.y - pred[i].y))) * 100).toFixed(1)} points`],
    ['Toy numbers · seed', '300 · 4242'],
  ], 'Stage 1 only, base a = 2. It works, but only for the lucky share whose p − 1 is smooth: that share is the smooth-number pattern of chapter B3.');
  link(pg('pm1-page'));
}

// ───────────────────────────────────────────────────────────── B5 · a toy quadratic sieve
const qs = { bits: 32, seed: 1 };
export const qsPage = () => chapterPage({
  id: 'qs', pageId: 'qs-page',
  idea: {
    kid: 'Instead of hunting for the secret prime directly, collect lots of numbers made only of small primes, then mix them so two squares come out equal. Two equal squares mod N are enough to split N.',
    teen: 'If X² ≡ Y² (mod N) but X ≢ ±Y, then N divides (X − Y)(X + Y) without dividing either, so gcd(X − Y, N) is a factor. To build such a pair, look at Q(x) = x² − N for x just above √N, keep the ones that split completely over a small factor base, and pick a set whose product has every exponent even: then the product is a square.',
    uni: 'Sieve Q(x) over primes with (N/p) = 1, record exponent vectors mod 2, find a linear dependency over GF(2) (Gaussian elimination), then X = ∏x, Y = √∏Q(x) mod N and gcd(X − Y, N). Expected cost L_N[1/2, 1].',
    pro: 'Pomerance (1981). Real implementations use logarithmic sieving, multiple polynomials (MPQS/SIQS), large-prime variations and block Lanczos; this toy keeps trial division over the factor base so every step is visible.',
  },
  side: { h: 'Sub-exponential', body: 'Trial division and rho cost a power of N. The quadratic sieve costs exp(√(ln N · ln ln N)), which grows faster than any power of ln N but slower than any power of N. That gap is why 512-bit RSA fell.' },
  watch: `<div class="controls-row">
      <label>Size of N <select id="qs-bits">${[20, 24, 32, 40].map((b) => `<option value="${b}"${b === qs.bits ? ' selected' : ''}>${b} bits</option>`).join('')}</select></label>
      <button class="btn" type="button" id="qs-new">New toy number</button></div>
    <div class="facts" id="qs-facts"></div>
    <p class="side-h">Factor base</p><div class="qs-chips" id="qs-base"></div>
    <p class="side-h">Smooth relations: x² − N split over the base</p>
    <div class="steps-scroll"><table class="steps-table" id="qs-rel"></table></div>
    <p class="side-h">Exponents mod 2 (the matrix); gold rows multiply to a square</p>
    <div class="steps-scroll" style="max-height:none;border:0;background:none"><div class="qs-matrix" id="qs-matrix"></div></div>
    <p class="side-h">The square</p><div class="facts" id="qs-square"></div>`,
  test: {
    kid: 'We ran the sieve on bigger and bigger numbers and counted how many candidates it had to check, next to rho on the same numbers.',
    teen: 'Seeded balanced semiprimes from 20 to 60 bits, five per size. We count candidates x sieved and relations found, and compare with rho on the same N.',
    uni: 'Median sieved candidates per size against N, with rho steps on the same N; the QS curve is compared with L_N[1/2, 1].',
    pro: 'Toy QS (single polynomial, trial division on the base, B ≈ 3·L[1/2, 1/2]); medians of 5 seeds per size.',
  },
  fig: 'Work against N: quadratic sieve candidates and rho steps on the same toy numbers',
});

function drawQs(run: QSRun) {
  const used = new Set(run.used);
  pg('qs-base').innerHTML = run.base.map((p) => `<span>${p}</span>`).join('');
  const rows = run.relations.slice(0, 40);
  pg('qs-rel').innerHTML = `<thead><tr><th>#</th><th>x</th><th>x² − N</th><th>over the base</th></tr></thead><tbody>${rows.map((r, i) =>
    `<tr class="${used.has(i) ? 'use' : ''}"><td>${i + 1}</td><td>${r.x}</td><td>${r.q}</td><td>${r.exps.map((e, j) => (e ? (e > 1 ? `${run.base[j]}^${e}` : String(run.base[j])) : '')).filter(Boolean).join(' · ')}</td></tr>`).join('')}</tbody>`;
  const m = pg('qs-matrix');
  m.style.gridTemplateColumns = `repeat(${run.base.length}, 14px)`;
  m.innerHTML = rows.map((r, i) => r.exps.map((e) => `<i class="${e & 1 ? 'one' : ''}${used.has(i) ? ' use' : ''}"></i>`).join('')).join('');
  m.setAttribute('role', 'img'); m.setAttribute('aria-label', `${rows.length} relations by ${run.base.length} primes; ${run.used.length} rows combine to a square`);
  pg('qs-square').innerHTML = run.used.length
    ? `<span><b>rows used</b> ${run.used.map((i) => i + 1).join(', ')}</span><span><b>X</b> ${run.X}</span><span><b>Y</b> ${run.Y}</span><span><b>X² − Y² mod N</b> ${((run.X * run.X - run.Y * run.Y) % run.n + run.n) % run.n}</span><span><b>gcd(X − Y, N)</b> ${run.factor}</span>`
    : `<span><b>factor</b> ${run.factor} (a gcd with x itself; lucky)</span>`;
}

export async function mountQs() {
  const eng = await getEngine();
  if (!alive('qs-page')) return;
  const draw = () => {
    const r = rng(qs.seed * 71 + qs.bits);
    const p = randomPrime(qs.bits / 2, r, eng.isPrime); let q = randomPrime(qs.bits / 2, r, eng.isPrime);
    while (q === p) q = randomPrime(qs.bits / 2, r, eng.isPrime);
    const run = qsFactor(p * q);
    pg('qs-facts').innerHTML = `<span><b>N</b> ${run.n}</span><span><b>√N</b> ≈ ${Math.sqrt(Number(run.n)).toFixed(1)}</span><span><b>B</b> ${run.base.at(-1)}</span><span><b>candidates</b> ${fmt(run.tried)}</span><span><b>relations</b> ${run.relations.length} for ${run.base.length} primes</span><span><b>found</b> ${run.factor} × ${run.n / run.factor}</span>`;
    drawQs(run);
  };
  draw();
  pg('qs-bits').addEventListener('change', (e) => { qs.bits = Number((e.target as HTMLSelectElement).value); draw(); });
  pg('qs-new').addEventListener('click', () => { qs.seed++; draw(); });
  const sizes = [20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60];
  const qsPts: Array<{ x: number; y: number }> = [], rhoPts: Array<{ x: number; y: number }> = [], L: Array<{ x: number; y: number }> = [];
  let ok = 0, total = 0, base60 = 0;
  for (const [i, bits] of sizes.entries()) {
    const r = rng(9000 + bits), tq: number[] = [], tr: number[] = []; let nn = 0;
    for (let s = 0; s < 5; s++) {
      const p = randomPrime(bits / 2, r, eng.isPrime), q = randomPrime(bits / 2, r, eng.isPrime);
      if (p === q) continue;
      const n = p * q; nn = Number(n);
      const run = qsFactor(n); total++; if (run.factor === p || run.factor === q) ok++; if (bits === 60) base60 = run.base.length;
      tq.push(run.tried); tr.push(rhoSteps(eng, n));
    }
    qsPts.push({ x: nn, y: median(tq) }); rhoPts.push({ x: nn, y: median(tr) }); L.push({ x: nn, y: Lhalf(Math.log(nn)) / 40 });
    setProgress('qs', (i + 1) / sizes.length); await tick();
    if (!alive('qs-page')) return;
  }
  xyChart(pg('qs-chart'), [
    { name: 'quadratic sieve: candidates', color: 'var(--gold-line)', points: qsPts, kind: 'dots' },
    { name: 'Pollard’s rho: steps', color: 'var(--teal)', points: rhoPts, kind: 'dots' },
    { name: 'L_N[½, 1] (scaled)', color: 'var(--ink-3)', points: L, kind: 'dashed' },
  ], { title: 'Quadratic sieve and rho on the same toy numbers', xLabel: 'N', yLabel: 'candidates or steps', xLog: true, yLog: true });
  const sq = logSlope(qsPts), sr = logSlope(rhoPts);
  receipt('qs', 'works', [
    ['Toy numbers factored', `${ok} of ${total}`],
    ['Median candidates at 60 bits · rho steps', `${fmt(qsPts.at(-1)!.y)} · ${fmt(rhoPts.at(-1)!.y)}`],
    ['Growth against N (log–log slope): QS · rho', `${sq.slope.toFixed(2)} · ${sr.slope.toFixed(2)} (rho theory ¼)`],
    ['Factor base at 60 bits', `${base60} primes`],
    ['Predicted crossover with rho (real implementations)', 'around 10²⁰ … 10²⁵'],
  ], 'At toy sizes the sieve and rho are neck and neck and the QS curve is noisy; its advantage, L_N[½, 1] growth, only shows far beyond 64 bits. Single polynomial, trial division on the base.');
  link(pg('qs-page'));
}

// ───────────────────────────────────────────────────────────── B6 · elliptic curves (ECM)
const ec = { p: 101, seed: 1, bits: 24 };
export const ecmPage = () => chapterPage({
  id: 'ecm', pageId: 'ecm-page',
  idea: {
    kid: 'Pollard’s p − 1 needs a lucky p. ECM makes its own luck: every curvy shape (an elliptic curve) gives a new number of points, and we only need one of them to be made of small primes.',
    teen: 'Points on y² = x³ + ax + b can be “added”. Done mod p, a curve has some number of points between p + 1 − 2√p and p + 1 + 2√p, different for every curve. If that count is made of small primes, multiplying a point by all small primes lands on the curve’s “zero”, and working mod N that shows up as a division that fails: the gcd that blocked it is p.',
    uni: 'Lenstra (1987): run the p − 1 idea in the group E(F_p), whose order varies with the curve in the Hasse interval. Each random curve is an independent chance that #E(F_p) is B-smooth; the expected cost is L_p[1/2, √2], depending on the smallest factor p, not on N.',
    pro: 'Stage 1 with affine Weierstrass arithmetic and a gcd on every failed inversion; real ECM uses Montgomery/Edwards coordinates, stage 2 and Suyama curves. Record factors near 2²⁷⁰.',
  },
  side: { h: 'Why it matters for RSA', body: 'ECM’s cost depends on the smallest factor. RSA’s primes are half the size of N, so ECM is the wrong tool there, which is why the number field sieve holds the RSA records.' },
  watch: `<div class="ecm-wrap"><div>
      <div class="controls-row"><label>Prime field F_p <select id="ecm-p">${[53, 101, 199].map((p) => `<option value="${p}"${p === ec.p ? ' selected' : ''}>p = ${p}</option>`).join('')}</select></label>
        <button class="btn" type="button" id="ecm-curve">Another curve</button></div>
      <div id="ecm-svg"></div><div class="facts" id="ecm-curve-facts"></div></div>
    <div><div class="controls-row"><label>Hidden prime size <select id="ecm-bits">${[16, 20, 24, 28, 32].map((b) => `<option value="${b}"${b === ec.bits ? ' selected' : ''}>${b} bits</option>`).join('')}</select></label>
        <button class="btn primary" type="button" id="ecm-run">Run ECM</button></div>
      <div class="facts" id="ecm-facts"></div>
      <p class="hint no-terms">N = p × q with q a 32-bit prime. Each curve is one fresh try; the count of curves needed is luck, the count of point operations is the work.</p></div></div>`,
  test: {
    kid: 'We used ECM on hidden primes from 12 to 32 bits and counted the work, next to rho on the same numbers.',
    teen: 'Seeded toy numbers N = p × q, q fixed at 32 bits, p from 12 to 32 bits, four each. Work is point operations; rho counts steps.',
    uni: 'Point operations vs p on log–log axes with B1 ≈ L_p[½, 1/√2]; rho steps on the same N for comparison.',
    pro: 'Medians of 4 seeds per size; B1 ≈ exp(0.707·√(ln p ln ln p)); slope vs rho’s ½.',
  },
  fig: 'Work to find the smaller factor p: ECM point operations and rho steps, same numbers',
});

function ecmPicture(p: number, seed: number) {
  const r = rng(seed * 13 + p);
  let a = 0, b = 0;
  do { a = Math.floor(r() * p); b = Math.floor(r() * p); } while ((4 * a ** 3 + 27 * b ** 2) % p === 0);
  const pts = curvePoints(p, a, b), order = pts.length + 1;
  // the orbit of a point: P, 2P, 3P … until the zero
  const add = (P: [number, number] | null, Q: [number, number] | null): [number, number] | null => {
    if (!P) return Q; if (!Q) return P;
    const inv = (x: number) => { for (let i = 1; i < p; i++) if ((x * i) % p === 1) return i; return 0; };
    let l: number;
    if (P[0] === Q[0]) { if ((P[1] + Q[1]) % p === 0) return null; l = ((3 * P[0] * P[0] + a) * inv((2 * P[1]) % p)) % p; } else l = (((Q[1] - P[1] + p) % p) * inv((Q[0] - P[0] + p) % p)) % p;
    const x3 = ((l * l - P[0] - Q[0]) % p + 2 * p) % p, y3 = ((l * (P[0] - x3) - P[1]) % p + p * p) % p;
    return [x3, y3];
  };
  const start = pts[Math.floor(r() * pts.length)];
  const orbit: Array<[number, number]> = [];
  for (let k = 1, Q: [number, number] | null = start; Q && k <= order; k++) { orbit.push(Q); Q = add(Q, start); }
  const S = 320, sc = (v: number) => 10 + (v / (p - 1)) * (S - 20);
  const onOrbit = new Set(orbit.map(([x, y]) => `${x},${y}`));
  pg('ecm-svg').innerHTML = `<svg class="ecm-svg" viewBox="0 0 ${S} ${S}" role="img" aria-label="The ${order - 1} points of y² = x³ + ${a}x + ${b} over F_${p}"><rect class="frame" x="0" y="0" width="${S}" height="${S}" rx="8"/>
    ${pts.map(([x, y]) => `<circle class="pt${onOrbit.has(`${x},${y}`) ? ' on' : ''}" cx="${sc(x).toFixed(1)}" cy="${(S - sc(y)).toFixed(1)}" r="2.6"/>`).join('')}
    <circle class="start" cx="${sc(start[0]).toFixed(1)}" cy="${(S - sc(start[1])).toFixed(1)}" r="5"/></svg>`;
  const lp = largestPrimeFactor(order);
  pg('ecm-curve-facts').innerHTML = `<span><b>curve</b> y² = x³ + ${a}x + ${b} (mod ${p})</span><span><b>#E</b> ${order} = ${fac(order)}</span><span><b>Hasse</b> |#E − ${p + 1}| = ${Math.abs(order - p - 1)} ≤ ${(2 * Math.sqrt(p)).toFixed(1)}</span><span><b>order of P</b> ${orbit.length + 1}</span><span><b>lucky for B = 7?</b> ${lp <= 7 ? 'yes' : `no (${lp})`}</span>`;
}

const ecmB1 = (p: number) => { const lp = Math.log(p); return Math.max(20, Math.round(Math.exp(0.707 * Math.sqrt(lp * Math.log(lp))))); };
export async function mountEcm() {
  const eng = await getEngine();
  if (!alive('ecm-page')) return;
  ecmPicture(ec.p, ec.seed);
  pg('ecm-p').addEventListener('change', (e) => { ec.p = Number((e.target as HTMLSelectElement).value); ecmPicture(ec.p, ec.seed); });
  pg('ecm-curve').addEventListener('click', () => { ec.seed++; ecmPicture(ec.p, ec.seed); });
  const run = () => {
    const r = rng(ec.seed * 5 + ec.bits);
    const p = randomPrime(ec.bits, r, eng.isPrime), q = randomPrime(32, r, eng.isPrime);
    const B1 = ecmB1(Number(p)), t0 = performance.now(), e = eng.ecm(p * q, B1, 5000, ec.seed);
    pg('ecm-facts').innerHTML = `<span><b>N</b> ${p * q}</span><span><b>B1</b> ${B1}</span><span><b>found</b> ${e.factor || 'nothing yet'}</span><span><b>curves</b> ${e.curves}</span><span><b>point operations</b> ${fmt(e.steps)}</span><span><b>time</b> ${(performance.now() - t0).toFixed(1)} ms</span>`;
  };
  run();
  pg('ecm-bits').addEventListener('change', (e) => { ec.bits = Number((e.target as HTMLSelectElement).value); run(); });
  pg('ecm-run').addEventListener('click', () => { ec.seed++; run(); });
  const E: Array<{ x: number; y: number }> = [], R: Array<{ x: number; y: number }> = [], curves: number[] = [];
  let ok = 0, total = 0;
  const sizes = [12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32];
  for (const [i, bits] of sizes.entries()) {
    const r = rng(7000 + bits);
    for (let s = 0; s < 4; s++) {
      const p = randomPrime(bits, r, eng.isPrime), q = randomPrime(32, r, eng.isPrime);
      if (p === q) continue;
      const e = eng.ecm(p * q, ecmB1(Number(p)), 5000, s + 1); total++;
      if (e.factor === p || e.factor === q) { ok++; E.push({ x: Number(p), y: e.steps }); if (bits === 32) curves.push(e.curves); }
      R.push({ x: Number(p), y: rhoSteps(eng, p * q) });
    }
    setProgress('ecm', (i + 1) / sizes.length); await tick();
    if (!alive('ecm-page')) return;
  }
  xyChart(pg('ecm-chart'), [
    { name: 'ECM point operations', color: 'var(--gold-line)', points: E, kind: 'dots' },
    { name: 'Pollard’s rho steps', color: 'var(--teal)', points: R, kind: 'dots' },
  ], { title: 'ECM and rho against the smaller factor p', xLabel: 'smaller prime factor p', yLabel: 'point operations or steps', xLog: true, yLog: true });
  const se = logSlope(E), sr = logSlope(R);
  const lp = Math.log(2 ** 512);
  receipt('ecm', 'works', [
    ['Factors found', `${ok} of ${total}`],
    ['Growth against p (log–log slope): ECM · rho', `${se.slope.toFixed(2)} · ${sr.slope.toFixed(2)}`],
    ['Curves needed for a 32-bit p (median)', curves.length ? String(median(curves)) : '—'],
    ['Theory for a 512-bit p: L_p[½, √2]', `~10^${Math.round(Math.log10(Math.E) * Math.SQRT2 * Math.sqrt(lp * Math.log(lp)))} operations`],
    ['Toy numbers · seeds', `${total} · 7012–7032`],
  ], 'At toy sizes ECM’s overhead per curve hides its advantage; its slope is already below rho’s ½ and keeps falling as p grows. Stage 1 only, affine coordinates.');
  link(pg('ecm-page'));
}

// ───────────────────────────────────────────────────────────── B7 · the big picture
export const scalingPage = () => chapterPage({
  id: 'scaling', pageId: 'scaling-page',
  idea: {
    kid: 'Every method on one chart. Each one gets slower as numbers grow, but some much more slowly than others. Then we draw where a real RSA key would sit: so far off the chart that no method gets close.',
    teen: 'Trial division’s work doubles when N grows by a factor of 4; rho’s doubles when N grows 16-fold. ECM and the quadratic sieve grow slower than any fixed power. We measure all of them on the same toy numbers, then use the known formulas to say how far each is from RSA-2048.',
    uni: 'Same seeded balanced semiprimes (20–56 bits) through trial division, rho, ECM and a toy QS; slopes against N measured; extrapolation to N = 2²⁰⁴⁸ uses N^{1/2}, N^{1/4}, L_p[½, √2], L_N[½, 1] and the number field sieve’s L_N[⅓, 1.923].',
    pro: 'Measured exponents vs N for O(N^{1/2}), O(N^{1/4}); sub-exponential methods summarized by L-notation; GNFS heuristic L[1/3, (64/9)^{1/3}] for the RSA-2048 estimate.',
  },
  side: { h: 'Units differ', body: 'Divisions, rho steps, ECM point operations and sieve candidates aren’t the same amount of work. The slopes compare fairly; the heights only roughly.' },
  watch: `<div class="facts" id="scaling-facts"><span>Racing the methods…</span></div>
    <div class="steps-scroll" style="max-height:none"><table class="steps-table" id="scaling-table"></table></div>`,
  testTitle: 'From toy numbers to RSA-2048',
  test: {
    kid: 'The table below the chart turns the measured speeds into a guess for a real key. The answers are numbers with dozens of digits.',
    teen: 'For each method, the operations a real 2048-bit key would need, from the theory each measured slope confirms. Even the best known method, the number field sieve, needs around 10³⁵.',
    uni: 'Theory-based operation counts at N = 2²⁰⁴⁸ (natural-log L-notation, constants dropped): rough orders of magnitude, not run times.',
    pro: 'Orders of magnitude from L-notation with o(1) dropped; the 2009 RSA-768 GNFS effort (~2000 core-years) anchors the scale.',
  },
  fig: 'Every method on the same toy numbers: work against N',
  extra: '<div class="steps-scroll" style="max-height:none;margin-top:16px"><table class="steps-table" id="scaling-rsa"></table></div>',
});

export async function mountScaling() {
  const eng = await getEngine();
  if (!alive('scaling-page')) return;
  const sizes = [20, 24, 28, 32, 36, 40, 44, 48, 52, 56];
  const T: Array<{ x: number; y: number }> = [], R: Array<{ x: number; y: number }> = [], E: Array<{ x: number; y: number }> = [], Q: Array<{ x: number; y: number }> = [];
  const rows: string[] = [];
  for (const [i, bits] of sizes.entries()) {
    const r = rng(5000 + bits); const t: number[] = [], rh: number[] = [], ecm: number[] = [], qs: number[] = []; let nn = 0;
    for (let s = 0; s < 3; s++) {
      const p = randomPrime(bits / 2, r, eng.isPrime), q = randomPrime(bits / 2, r, eng.isPrime);
      if (p === q) continue;
      const n = p * q; nn = Number(n);
      t.push(eng.trial(n).steps); rh.push(rhoSteps(eng, n));
      const sm = p < q ? p : q; const e = eng.ecm(n, ecmB1(Number(sm)), 5000, s + 1); if (e.factor) ecm.push(e.steps);
      qs.push(qsFactor(n).tried);
    }
    T.push({ x: nn, y: median(t) }); R.push({ x: nn, y: median(rh) }); if (ecm.length) E.push({ x: nn, y: median(ecm) }); Q.push({ x: nn, y: median(qs) });
    rows.push(`<tr><td>${bits}</td><td>${fmt(median(t))}</td><td>${fmt(median(rh))}</td><td>${ecm.length ? fmt(median(ecm)) : '—'}</td><td>${fmt(median(qs))}</td></tr>`);
    setProgress('scaling', (i + 1) / sizes.length); await tick();
    if (!alive('scaling-page')) return;
  }
  pg('scaling-table').innerHTML = `<thead><tr><th>N bits</th><th>trial divisions</th><th>rho steps</th><th>ECM point ops</th><th>QS candidates</th></tr></thead><tbody>${rows.join('')}</tbody>`;
  xyChart(pg('scaling-chart'), [
    { name: 'trial division', color: 'var(--trial)', points: T, kind: 'dots' },
    { name: 'Pollard’s rho', color: 'var(--teal)', points: R, kind: 'dots' },
    { name: 'ECM', color: 'var(--gold-line)', points: E, kind: 'dots' },
    { name: 'quadratic sieve', color: 'var(--v-blue)', points: Q, kind: 'dots' },
  ], { title: 'Work against N for four methods, same toy numbers', xLabel: 'N', yLabel: 'operations (each method’s own unit)', xLog: true, yLog: true });
  const s = (pts: Array<{ x: number; y: number }>) => logSlope(pts).slope.toFixed(2);
  const lnN = 2048 * Math.LN2, lnp = lnN / 2, l10 = Math.log10(Math.E);
  const rsa: Array<[string, string, number]> = [
    ['trial division', '√N', (lnN / 2) * l10],
    ['Pollard’s rho', 'N^¼', (lnN / 4) * l10],
    ['ECM', 'L_p[½, √2]', Math.SQRT2 * Math.sqrt(lnp * Math.log(lnp)) * l10],
    ['quadratic sieve', 'L_N[½, 1]', Math.sqrt(lnN * Math.log(lnN)) * l10],
    ['number field sieve', 'L_N[⅓, 1.923]', 1.923 * Math.cbrt(lnN) * Math.cbrt(Math.log(lnN)) ** 2 * l10],
  ];
  pg('scaling-rsa').innerHTML = `<caption class="hint" style="caption-side:top;text-align:left">RSA-2048 by theory (orders of magnitude, constants dropped)</caption><thead><tr><th>method</th><th>grows like</th><th>operations for N = 2²⁰⁴⁸</th></tr></thead><tbody>${rsa.map(([m, g, e]) => `<tr><td>${m}</td><td>${g}</td><td>~10^${Math.round(e)}</td></tr>`).join('')}</tbody>`;
  pg('scaling-facts').innerHTML = `<span><b>toy numbers</b> ${sizes.length * 3}</span><span><b>sizes</b> 20–56 bits</span><span><b>p ≈ q</b> balanced, like RSA</span>`;
  receipt('scaling', 'works', [
    ['Growth against N (log–log slope): trial division', `${s(T)} (theory ½)`],
    ['Pollard’s rho', `${s(R)} (theory ¼)`],
    ['ECM · quadratic sieve (toy, noisy)', `${s(E)} · ${s(Q)}`],
    ['RSA-2048, best known method (number field sieve)', `~10^${Math.round(rsa[4][2])} operations`],
    ['RSA-2048 with rho', `~10^${Math.round(rsa[1][2])} steps`],
  ], 'Measured on toy numbers; the RSA-2048 rows are theory, not measurements. At 10¹⁸ operations per second, 10³⁵ would still take about three billion years.');
  link(pg('scaling-page'));
}
