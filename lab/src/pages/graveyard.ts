/** A2–A5, the graveyard: ideas that look like they should find p, each with a test, a control and a receipt. */
import { getEngine } from '../engine';
import { rng, randomPrime, logSlope, median } from '../factoring';
import { accuracy, chanceBand, correlation, crossTab, gapModels, miBias, ML_FEATURES, ML_MODS, mlClasses, mlPairs, mlSamples, mutualInfo, strongestFeatures, totalVariation, trainLogistic, units } from '../methods';
import { link } from '../text';
import { alive, chapterPage, fmt, receipt, setProgress, tick, xyChart } from './kit';

const pg = (id: string) => document.getElementById(id)!;

// ───────────────────────────────────────────────────────────── A2 · last digits and digit patterns
const dig = { m: 10, seed: 1 };
export const digitsPage = () => chapterPage({
  id: 'digits', pageId: 'digits-page',
  idea: {
    kid: 'Big primes end in 1, 3, 7 or 9. So does N = p × q. It feels like the last digit of N should tell you something about the last digit of p. It doesn’t: every ending of p is still possible, because q can always make up the difference.',
    teen: 'Primes past 5 end in 1, 3, 7 or 9, and the last digit of N is the last digit of (last digit of p) × (last digit of q). But for any last digit of N, each of the four endings of p has a matching ending of q. So the ending of N leaves all four endings of p possible, equally often. The same goes for any modulus: digit sums (mod 9), mod 6, mod 30.',
    uni: 'N mod m = (p mod m)(q mod m) in the unit group (Z/m)ˣ. For fixed N mod m, the map p ↦ q = N·p⁻¹ is a bijection on units, so p mod m stays uniform over φ(m) classes: zero bits of information, for every m coprime to p and q.',
    pro: 'Conditioning on N mod m leaves p mod m uniform on (Z/m)ˣ (equidistribution of primes in residue classes, Dirichlet/Siegel–Walfisz). Plug-in mutual information is ~0 up to its Miller–Madow bias; a planted leak in the generator is detected at log₂ φ(m).',
  },
  side: { h: 'Why it never narrows p', body: 'Knowing N ends in 1 leaves p ending in 1 (q ends in 1), 3 (q ends in 7), 7 (q ends in 3) or 9 (q ends in 9). Four endings before, four after.' },
  watch: `<div class="controls-row">
      <label>Look at the remainder mod <select id="dig-m">${[10, 6, 9, 12, 30].map((m) => `<option value="${m}"${m === dig.m ? ' selected' : ''}>${m}${m === 10 ? ' (last digit)' : m === 9 ? ' (digit sum)' : ''}</option>`).join('')}</select></label>
      <button class="btn" type="button" id="dig-new">New sample</button></div>
    <div class="facts" id="dig-facts"></div>
    <div class="steps-scroll"><table class="steps-table heat" id="dig-table"></table></div>
    <p class="hint no-terms">Rows: N’s remainder. Columns: the smaller prime p’s remainder. Each cell counts toy keys; an even row means N’s remainder says nothing about p’s.</p>`,
  test: {
    kid: 'We made 20,000 pretend keys and counted. Then we checked the test works by also feeding it keys from a broken key-maker that always picks q ending in 1. The test catches that one straight away.',
    teen: 'Mutual information measures, in bits, how much N’s remainder tells you about p’s. Proper keys: about 0 bits. Positive control: a broken generator whose larger prime is always ≡ 1 gives the full log₂ φ(m) bits away, and the same test sees it.',
    uni: '20,000 seeded keys with 16-bit primes; plug-in MI with Miller–Madow bias subtracted, for proper keys and for a generator with q ≡ 1 (mod m).',
    pro: 'MI(N mod m; p mod m) on 2·10⁴ seeded keys, bias-corrected; control generator with the larger prime fixed to 1 mod m gives log₂ φ(m).',
  },
  fig: 'Information about p’s remainder from N’s remainder, for several moduli: proper keys and the broken-generator control',
});

function digitKeys(m: number, count: number, seed: number, isPrime: (n: bigint) => boolean, leaky: boolean) {
  const r = rng(seed * 101 + m);
  const out: Array<[number, number]> = [];
  while (out.length < count) {
    const a = randomPrime(16, r, isPrime), b = randomPrime(16, r, isPrime);
    if (a === b || BigInt(m) % a === 0n || BigInt(m) % b === 0n) continue;
    const p = a < b ? a : b, q = a < b ? b : a;
    if (leaky && q % BigInt(m) !== 1n) continue;
    out.push([Number((p * q) % BigInt(m)), Number(p % BigInt(m))]);
  }
  return out;
}
const miOf = (pairs: Array<[number, number]>, m: number) => { const t = crossTab(pairs, m, m); return { t, mi: Math.max(0, mutualInfo(t) - miBias(t)) }; };

export async function mountDigits() {
  const eng = await getEngine();
  if (!alive('digits-page')) return;
  const draw = () => {
    const m = dig.m, U = units(m);
    const { t, mi } = miOf(digitKeys(m, 6000, dig.seed, eng.isPrime, false), m);
    const max = Math.max(...t.flat());
    pg('dig-table').innerHTML = `<thead><tr><th>N mod ${m} ↓ · p mod ${m} →</th>${U.map((u) => `<th>${u}</th>`).join('')}</tr></thead><tbody>${U.map((r) =>
      `<tr><th>${r}</th>${U.map((c) => `<td style="--h:${(t[r][c] / max).toFixed(2)}">${t[r][c]}</td>`).join('')}</tr>`).join('')}</tbody>`;
    pg('dig-facts').innerHTML = `<span><b>keys</b> 6,000</span><span><b>classes for p</b> ${U.length}</span><span><b>information</b> ${mi.toFixed(4)} bits of ${Math.log2(U.length).toFixed(2)}</span>`;
  };
  draw();
  pg('dig-m').addEventListener('change', (e) => { dig.m = Number((e.target as HTMLSelectElement).value); draw(); });
  pg('dig-new').addEventListener('click', () => { dig.seed++; draw(); });
  const ms = [6, 9, 10, 12, 30], proper: Array<{ x: number; y: number }> = [], leak: Array<{ x: number; y: number }> = [], ideal: Array<{ x: number; y: number }> = [];
  for (const [i, m] of ms.entries()) {
    proper.push({ x: m, y: miOf(digitKeys(m, 20000, 7, eng.isPrime, false), m).mi });
    leak.push({ x: m, y: miOf(digitKeys(m, 20000, 8, eng.isPrime, true), m).mi });
    ideal.push({ x: m, y: Math.log2(units(m).length) });
    setProgress('digits', (i + 1) / ms.length); await tick();
    if (!alive('digits-page')) return;
  }
  xyChart(pg('digits-chart'), [
    { name: 'proper keys', color: 'var(--teal)', points: proper, kind: 'bars' },
    { name: 'broken generator (control)', color: 'var(--v-orange)', points: leak, kind: 'bars' },
    { name: 'all there is to know: log₂ φ(m)', color: 'var(--ink-3)', points: ideal, kind: 'dashed' },
  ], { title: 'Bits about p mod m from N mod m', xLabel: 'modulus m', yLabel: 'bits of information', yMin: 0, xMin: 4, xMax: 32 });
  const worst = Math.max(...proper.map((p) => p.y));
  receipt('digits', 'divisibility', [
    ['Bits about p’s last digit from N’s (proper keys)', `${proper[2].y.toFixed(4)} of 2.00`],
    ['Largest over m = 6, 9, 10, 12, 30', `${worst.toFixed(4)} bits`],
    ['Control: broken generator, last digit', `${leak[2].y.toFixed(2)} bits (caught)`],
    ['Endings of p left after seeing N’s', '4 of 4'],
    ['Keys per test · seeds', '20,000 · 7 and 8'],
  ], 'Toy keys with 16-bit primes. Remainders of N are fixed by the remainders of p and q, but never narrow p down: it is the same divisibility arithmetic the primes chapters show.');
  link(pg('digits-page'));
}

// ───────────────────────────────────────────────────────────── A3 · machine learning predicts p mod k
const ml = { mod: 3 };
const ML_SEEDS = 10;
const baseOf = (m: number) => 1 / mlClasses(m);
const pct = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`;
export const mlPage = () => chapterPage({
  id: 'ml', pageId: 'ml-page',
  idea: {
    kid: 'Could a computer learn to guess something about the secret prime just by looking at lots of semiprimes N? We train a small model to guess what is left over when p is divided by 3, then by 5, then by 7. It guesses no better than chance every time, like a coin flip for 3.',
    teen: `We give a model everything easy about N: its remainders mod 3, 4, 5, 7, 8, 9, 11 and 13 (${ML_FEATURES.residues} yes/no features) and its last ${ML_FEATURES.bits} binary digits, plus a constant: ${ML_FEATURES.total} numbers in all. It must predict p mod 3, p mod 5 or p mod 7 for the smaller prime p of each semiprime. On proper keys it lands at chance: 50%, 25% and about 17% (1 in 2, 4 and 6 equally likely remainders). To be sure the model could learn a real signal, we also train it on keys from a broken generator, and there it scores nearly 100% for every modulus.`,
    uni: `Softmax regression on ${ML_FEATURES.total} features of the semiprime N (${ML_FEATURES.residues} one-hot residues, ${ML_FEATURES.bits} low bits, a bias); labels p mod m for m = 3, 5, 7, i.e. 2, 4 and 6 equally likely unit residues, so chance is 1/2, 1/4, 1/6. Held-out accuracy is compared with the 95% binomial band around chance; a positive control (larger prime ≡ 1 mod m, so N ≡ p mod m) shows the pipeline detects a real leak for each m.`,
    pro: 'For balanced semiprimes, N mod m = (p mod m)(q mod m) with q mod m uniform and independent, so N’s residues carry no information about p mod m; held-out accuracy sits within the binomial band around 1/φ(m). The planted-leak control per modulus is the power check.',
  },
  side: { h: 'Why a control matters', body: 'A model that scores at chance might be broken. The leaky keys prove it isn’t: the same code, same features, same training, finds a real signal immediately, for every modulus. And this is about p’s remainders: it says nothing about whether partial information about p could ever matter. Some does, in a different way (Coppersmith); see Further reading.' },
  watch: `<div class="controls-row">
      <label>Predict <select id="ml-mod">${ML_MODS.map((m) => `<option value="${m}"${m === ml.mod ? ' selected' : ''}>p mod ${m}</option>`).join('')}</select></label>
      <label>Training keys <select id="ml-n">${[500, 1500, 3000].map((n) => `<option value="${n}"${n === 1500 ? ' selected' : ''}>${fmt(n)}</option>`).join('')}</select></label>
      <button class="btn primary" type="button" id="ml-run">Train again</button></div>
    <div class="facts" id="ml-facts"><span>Training…</span></div>
    <div class="ml-bars" id="ml-bars"></div>
    <p class="hint no-terms" id="ml-weights"></p>`,
  test: {
    kid: 'We trained many times with different keys. Every time, the proper-key score sits inside the chance zone, and the broken-key score is near perfect. Pick 3, 5 or 7 above to see each one.',
    teen: `Ten seeded runs for each of p mod 3, 5 and 7. For each: train on fresh keys, test on 1,000 keys the model never saw. The shaded zone is where pure chance (1 in 2, 4 or 6) lands 95% of the time. The chart shows the modulus picked above.`,
    uni: 'Ten seeds × (1,500 train, 1,000 test) × m ∈ {3, 5, 7}, proper and leaky generators; held-out accuracy against 1/φ(m) ± 1.96·√(p(1 − p)/1000).',
    pro: '10 seeded replicates per modulus; held-out accuracy vs the binomial band around 1/φ(m) (±3.1, ±2.7, ±2.3 points); leak control establishes power ≈ 1 for each m.',
  },
  fig: 'Held-out accuracy of the same model on proper keys and on keys from a leaky generator, ten seeds, for the picked modulus',
});

/** One seeded run: the same proper keys for every modulus, and one leaky key set per modulus. */
function mlRun(seed: number, nTrain: number, isPrime: (n: bigint) => boolean, mods: readonly number[]) {
  const r = rng(seed * 977);
  const proper = { tr: mlPairs(nTrain, 16, r, isPrime), te: mlPairs(1000, 16, r, isPrime) };
  const out: Record<number, { w: Float64Array; wLeak: Float64Array; train: number; test: number; leak: number }> = {};
  for (const m of mods) {
    const K = mlClasses(m);
    const trS = mlSamples(proper.tr, m);
    const w = trainLogistic(trS, undefined, 2, 1e-4, K);
    const lk = { tr: mlSamples(mlPairs(nTrain, 16, r, isPrime, m), m), te: mlSamples(mlPairs(1000, 16, r, isPrime, m), m) };
    const wLeak = trainLogistic(lk.tr, undefined, 2, 1e-4, K);
    out[m] = { w, wLeak, train: accuracy(w, trS), test: accuracy(w, mlSamples(proper.te, m)), leak: accuracy(wLeak, lk.te) };
  }
  return out;
}

export async function mountMl() {
  const eng = await getEngine();
  if (!alive('ml-page')) return;
  const bandOf = (m: number) => chanceBand(1000, baseOf(m));
  const run = async (seed: number) => {
    const n = Number((pg('ml-n') as HTMLSelectElement).value), m = ml.mod, base = baseOf(m), band = bandOf(m);
    pg('ml-facts').innerHTML = '<span>Training…</span>'; await tick();
    const a = mlRun(seed, n, eng.isPrime, [m])[m];
    if (!alive('ml-page') || m !== ml.mod) return;
    const bar = (label: string, v: number, cls: string) => `<div class="ml-row"><span class="ml-label">${label}</span><span class="ml-track"><span class="ml-band" style="left:${(base - band) * 100}%;width:${band * 200}%"></span><span class="ml-fill ${cls}" style="width:${v * 100}%"></span></span><span class="ml-val">${pct(v)}</span></div>`;
    pg('ml-bars').innerHTML = bar('Proper keys, unseen', a.test, 'proper') + bar('Proper keys, training set', a.train, 'train') + bar('Leaky generator, unseen', a.leak, 'leak');
    pg('ml-weights').textContent = `Strongest features. Proper keys: ${strongestFeatures(a.w).join(', ')} (noise). Leaky keys: ${strongestFeatures(a.wLeak).join(', ')}.`;
    pg('ml-facts').innerHTML = `<span><b>predicting</b> p mod ${m} (${mlClasses(m)} equally likely remainders)</span><span><b>train</b> ${fmt(n)} keys</span><span><b>test</b> 1,000 unseen</span><span><b>chance</b> ${pct(base)} · band ${pct(base - band)}–${pct(base + band)}</span>`;
  };
  await run(1);
  const results: Record<number, { proper: Array<{ x: number; y: number }>; leak: Array<{ x: number; y: number }> }> = Object.fromEntries(ML_MODS.map((m) => [m, { proper: [], leak: [] }]));
  const drawChart = () => {
    const m = ml.mod, base = baseOf(m), band = bandOf(m), res = results[m];
    if (res.proper.length < ML_SEEDS) return;
    xyChart(pg('ml-chart'), [
      { name: 'proper keys', color: 'var(--teal)', points: res.proper, kind: 'dots' },
      { name: 'leaky generator (control)', color: 'var(--v-orange)', points: res.leak, kind: 'dots' },
      { name: `chance (${pct(base, 0)}) ± 95% band`, color: 'var(--ink-3)', points: [{ x: 0.5, y: (base + band) * 100 }, { x: ML_SEEDS + 0.5, y: (base + band) * 100 }], kind: 'dashed' },
      { name: '', color: 'var(--ink-3)', points: [{ x: 0.5, y: (base - band) * 100 }, { x: ML_SEEDS + 0.5, y: (base - band) * 100 }], kind: 'dashed' },
    ], { title: `Held-out accuracy predicting p mod ${m} from N`, xLabel: 'seed', yLabel: 'accuracy (%)', yMin: m === 3 ? 35 : 0, yMax: 105, xMin: 0.5, xMax: ML_SEEDS + 0.5 });
  };
  pg('ml-mod').addEventListener('change', (e) => { ml.mod = Number((e.target as HTMLSelectElement).value); void run(1); drawChart(); });
  pg('ml-run').addEventListener('click', () => { void run(Math.floor(Math.random() * 1e6)); });
  for (let s = 1; s <= ML_SEEDS; s++) {
    const r = mlRun(100 + s, 1500, eng.isPrime, ML_MODS);
    for (const m of ML_MODS) { results[m].proper.push({ x: s, y: r[m].test * 100 }); results[m].leak.push({ x: s, y: r[m].leak * 100 }); }
    setProgress('ml', s / ML_SEEDS); await tick();
    if (!alive('ml-page')) return;
  }
  drawChart();
  const rows = ML_MODS.map((m): [string, string] => {
    const { proper, leak } = results[m], band = bandOf(m), base = baseOf(m);
    const inBand = proper.filter((p) => Math.abs(p.y / 100 - base) <= band).length;
    const mean = (xs: Array<{ y: number }>) => xs.reduce((a, b) => a + b.y, 0) / xs.length;
    return [`p mod ${m} (${mlClasses(m)} remainders, chance ${pct(base)}): proper keys mean · runs in the chance band · leaky generator mean`, `${mean(proper).toFixed(1)}% · ${inBand} of ${ML_SEEDS} · ${mean(leak).toFixed(1)}%`];
  });
  receipt('ml', 'noleak', [
    ...rows,
    ['Features · model', `${ML_FEATURES.total} (${ML_FEATURES.residues} residues + ${ML_FEATURES.bits} low bits + bias) · softmax regression`],
    ['Keys per run', '1,500 train + 1,000 test'],
  ], 'A small model on toy keys with 16-bit primes. Bigger models and bigger keys don’t change the arithmetic: N’s remainders are fixed by p’s and q’s together, never by p alone. About one run in twenty lands outside a 95% band by chance alone.');
  link(pg('ml-page'));
}

// ───────────────────────────────────────────────────────────── A4 · searching near √N
const sq = { gap: 12, seed: 1 };
export const sqrtPage = () => chapterPage({
  id: 'sqrt', pageId: 'sqrt-page',
  idea: {
    kid: 'If p and q are about the same size, both are near √N. So why not just look near √N? It works brilliantly when p and q are almost equal, and takes forever when they are not, which is how real keys are made.',
    teen: 'Fermat noticed N = a² − b² = (a − b)(a + b). Start with a just above √N and step up until a² − N is a perfect square b². If p and q are close, that happens on the first step. Each doubling of the distance between p and q makes the search about four times longer.',
    uni: 'Fermat’s method needs about (q − p)²/(8√N) steps. It wins instantly when |q − p| < ~2N^{1/4}; for independent random primes Δ is about √N, so it needs ~√N/8 steps, the same exponential order as trial division.',
    pro: 'Steps ≈ (√q − √p)²/2 ≈ Δ²/(8√N). Lehman’s refinement gives O(N^{1/3}); FIPS 186-5 requires |p − q| > 2^{nlen/2 − 100}, which makes Fermat useless on compliant keys.',
  },
  side: { h: 'Graveyard, or weak key?', body: 'Both. As a general factoring idea it’s dead: random p and q are far apart. As an attack on badly made keys it’s alive, and <a href="/weak-keys/close/">chapter C2, p and q too close</a>, measures exactly where the line is.' },
  watch: `<div class="controls-row">
      <label>Distance between p and q: about 2^<output id="sqrt-gap-v">${sq.gap}</output>
        <input id="sqrt-gap" type="range" min="1" max="26" value="${sq.gap}"></label>
      <button class="btn" type="button" id="sqrt-new">New toy key</button></div>
    <div class="facts" id="sqrt-facts"></div>`,
  test: {
    kid: 'We tried many keys with p and q further and further apart and counted the steps.',
    teen: 'Seeded keys with 31-bit p and q = p + about 2^k, for k from 4 to 26. The chart shows steps against the distance; above the knee the line climbs with slope 2.',
    uni: 'Five keys per k; Fermat steps against Δ = q − p on log–log axes, with the predicted Δ²/(8√N).',
    pro: 'Steps vs Δ, slope fitted above Δ = 2N^{1/4}; prediction Δ²/(8√N).',
  },
  fig: 'Fermat steps against the distance between p and q (31-bit primes)',
});

function nextPrime(n: bigint, isPrime: (n: bigint) => boolean) { let m = n | 1n; while (!isPrime(m)) m += 2n; return m; }
function closeKey(gapBits: number, seed: number, isPrime: (n: bigint) => boolean) {
  const r = rng(seed * 313 + gapBits);
  const p = randomPrime(31, r, isPrime);
  const q = nextPrime(p + BigInt(Math.floor((0.5 + r()) * 2 ** gapBits)), isPrime);
  return { p, q, n: p * q };
}

export async function mountSqrt() {
  const eng = await getEngine();
  if (!alive('sqrt-page')) return;
  const draw = () => {
    const { p, q, n } = closeKey(sq.gap, sq.seed, eng.isPrime);
    const t0 = performance.now(); const f = eng.fermat(n, 1 << 24); const ms = performance.now() - t0;
    const a = (p + q) / 2n, b = (q - p) / 2n;
    pg('sqrt-gap-v').textContent = String(sq.gap);
    pg('sqrt-facts').innerHTML = `<span><b>N</b> ${n}</span><span><b>√N</b> ≈ ${Math.sqrt(Number(n)).toFixed(1)}</span><span><b>q − p</b> ${q - p}</span>
      <span><b>found</b> ${f.factor ? `a = ${a}, b = ${b}, p = a − b = ${p}` : 'gave up'}</span><span><b>steps</b> ${fmt(f.steps)}</span><span><b>time</b> ${ms.toFixed(1)} ms</span>`;
  };
  draw();
  pg('sqrt-gap').addEventListener('input', (e) => { sq.gap = Number((e.target as HTMLInputElement).value); draw(); });
  pg('sqrt-new').addEventListener('click', () => { sq.seed++; draw(); });
  const pts: Array<{ x: number; y: number }> = [], pred: Array<{ x: number; y: number }> = [];
  for (let k = 4; k <= 26; k++) {
    for (let s = 0; s < 5; s++) {
      const { p, q, n } = closeKey(k, 50 + s, eng.isPrime);
      const f = eng.fermat(n, 1 << 26);
      if (f.factor) pts.push({ x: Number(q - p), y: f.steps });
      if (s === 0) pred.push({ x: Number(q - p), y: Math.max(1, Number(q - p) ** 2 / (8 * Math.sqrt(Number(n)))) });
    }
    setProgress('sqrt', (k - 3) / 23); await tick();
    if (!alive('sqrt-page')) return;
  }
  const knee = 2 * Math.sqrt(Math.sqrt(2 ** 62));
  const fit = logSlope(pts.filter((p) => p.x > 4 * knee));
  xyChart(pg('sqrt-chart'), [
    { name: 'measured steps', color: 'var(--teal)', points: pts, kind: 'dots' },
    { name: 'predicted Δ²/(8√N)', color: 'var(--gold-line)', points: pred, kind: 'dashed' },
  ], { title: 'Fermat steps against q − p', xLabel: 'distance q − p', yLabel: 'steps', xLog: true, yLog: true, yMin: 0.5, vline: { x: knee, label: '2·N¼' } });
  const r = rng(99), random: number[] = [];
  for (let i = 0; i < 5; i++) { const p = randomPrime(31, r, eng.isPrime), q = randomPrime(32, r, eng.isPrime); random.push(Number(q - p) ** 2 / (8 * Math.sqrt(Number(p * q)))); }
  const oneStep = pts.filter((p) => p.y === 1).reduce((m, p) => Math.max(m, p.x), 0);
  receipt('sqrt', 'weak', [
    ['Largest q − p found in one step', `${fmt(oneStep)} (2·N¼ ≈ ${fmt(knee)})`],
    ['Growth above the knee: steps ∝ Δ^slope', `${fit.slope.toFixed(2)} (theory 2)`],
    ['Random 31- and 32-bit primes: steps Fermat would need (formula Δ²/(8√N), median; not run)', `~10^${Math.round(Math.log10(median(random)))}`],
    ['Trial division on the same keys (wheel estimate p/3)', `~10^${Math.round(Math.log10(2 ** 31 / 3))} divisions`],
    ['Keys measured', fmt(pts.length)],
  ], 'Fermat’s method is a real algorithm with a narrow use: p and q too close. On keys made the standard way, the √N neighborhood is empty.');
  link(pg('sqrt-page'));
}

// ───────────────────────────────────────────────────────────── A5 · predicting the next prime gap
const gp = { exp: 9 };
export const gapsPage = () => chapterPage({
  id: 'gaps', pageId: 'gaps-page',
  idea: {
    kid: 'The distances between primes go up and down in a way that looks like it has a rhythm. If we could predict the next gap, we could find primes without checking. But the gaps behave like a well-understood kind of randomness.',
    teen: 'The average gap near x is about ln x (the prime number theorem). The shape of the gap distribution is predicted almost exactly by Hardy and Littlewood: gaps that are multiples of 6 are extra common, because they avoid 2 and 3. That is a real, known pattern, but it describes how often gaps happen, not which comes next.',
    uni: 'Cramér’s model (primes as independent coin flips with probability 1/ln x) predicts geometric gaps and gets the mean right but not the shape. Hardy–Littlewood weights each even gap g by the singular series S(g), and matches the observed histogram closely. Consecutive gaps are nearly uncorrelated (slightly negative).',
    pro: 'Gaps near x follow ~S(g)·e^{−g/ln x}/ln x (Gallagher, under HL). The lag-1 correlation is weakly negative; no predictor beats the HL mode by more than a few percent.',
  },
  side: { h: 'Totals, not the next one', body: 'Hardy–Littlewood tells you there will be about 1.32·x/ln²x twin primes below x. It doesn’t tell you where the next one is.' },
  watch: `<div class="controls-row">
      <label>Look near <select id="gaps-x">${[6, 9, 12, 15].map((e) => `<option value="${e}"${e === gp.exp ? ' selected' : ''}>10^${e}</option>`).join('')}</select></label></div>
    <div class="facts" id="gaps-facts"><span>Sieving…</span></div>
    <div id="gaps-hist" class="lab-chart"></div>`,
  testTitle: 'The test: predict the next gap',
  test: {
    kid: 'We tried to guess each next gap three ways. Guessing “6” every time does as well as anything clever.',
    teen: 'Three predictors for every gap in the window: “same as the last gap”, “the most common gap”, and the best guess given the last gap. If gaps had a rhythm, the last ones would help. They barely do.',
    uni: 'For 10⁶ to 10¹⁵, a window of primes from the Rust sieve: accuracy of last-gap, mode and conditional-mode predictors, total-variation distance to Cramér and HL, and lag-1 correlation.',
    pro: 'Per height: TV(observed, Cramér) vs TV(observed, HL); lag-1 autocorrelation; conditional-mode accuracy vs unconditional mode.',
  },
  fig: 'How well each model describes the gaps (lower is better), and how often each predictor guesses the next gap',
});

function gapsNear(eng: { primesIn(s: bigint, l: number): bigint[] }, exp: number) {
  const len = exp >= 15 ? 400_000 : 2_000_000;
  const ps = eng.primesIn(10n ** BigInt(exp), len).map((p) => Number(p - 10n ** BigInt(exp)));
  return ps.slice(1).map((p, i) => p - ps[i]);
}
function gapStats(gaps: number[], x: number) {
  const m = gapModels(x, 120);
  const obs = m.g.map((g) => gaps.filter((v) => v === g).length / gaps.length);
  const mode = m.g[obs.indexOf(Math.max(...obs))];
  const byPrev = new Map<number, Map<number, number>>();
  for (let i = 1; i < gaps.length; i++) { const mm = byPrev.get(gaps[i - 1]) ?? new Map(); mm.set(gaps[i], (mm.get(gaps[i]) ?? 0) + 1); byPrev.set(gaps[i - 1], mm); }
  const condMode = new Map([...byPrev].map(([k, mm]) => [k, [...mm].sort((a, b) => b[1] - a[1])[0][0]]));
  let same = 0, modeHit = 0, cond = 0;
  for (let i = 1; i < gaps.length; i++) { if (gaps[i] === gaps[i - 1]) same++; if (gaps[i] === mode) modeHit++; if (gaps[i] === condMode.get(gaps[i - 1])) cond++; }
  const n = gaps.length - 1;
  return { count: gaps.length, m, obs, mode, tvC: totalVariation(obs, m.cramer), tvH: totalVariation(obs, m.hl), corr: correlation(gaps.slice(0, -1), gaps.slice(1)), same: same / n, modeAcc: modeHit / n, cond: cond / n, mean: gaps.reduce((a, b) => a + b, 0) / gaps.length };
}

export async function mountGaps() {
  const eng = await getEngine();
  if (!alive('gaps-page')) return;
  const draw = async () => {
    pg('gaps-facts').innerHTML = '<span>Sieving…</span>'; await tick();
    const gaps = gapsNear(eng, gp.exp), s = gapStats(gaps, 10 ** gp.exp);
    if (!alive('gaps-page')) return;
    const lim = s.m.g.filter((g) => g <= 60).length;
    xyChart(pg('gaps-hist'), [
      { name: 'observed', color: 'var(--teal)', points: s.m.g.slice(0, lim).map((g, i) => ({ x: g, y: s.obs[i] })), kind: 'bars' },
      { name: 'Cramér (coin flips, even gaps)', color: 'var(--v-orange)', points: s.m.g.slice(0, lim).map((g, i) => ({ x: g, y: s.m.cramer[i] })), kind: 'dashed' },
      { name: 'Hardy–Littlewood', color: 'var(--gold-line)', points: s.m.g.slice(0, lim).map((g, i) => ({ x: g, y: s.m.hl[i] })), kind: 'line' },
    ], { title: `Prime gaps just above 10^${gp.exp}`, xLabel: 'gap', yLabel: 'share of gaps', yMin: 0 });
    pg('gaps-facts').innerHTML = `<span><b>gaps</b> ${fmt(gaps.length)}</span><span><b>mean</b> ${s.mean.toFixed(2)} (ln x = ${Math.log(10 ** gp.exp).toFixed(2)})</span><span><b>most common</b> ${s.mode}</span><span><b>next gap vs last</b> r = ${s.corr.toFixed(3)}</span>`;
  };
  await draw();
  pg('gaps-x').addEventListener('change', (e) => { gp.exp = Number((e.target as HTMLSelectElement).value); void draw(); });
  const rows: Array<{ e: number } & ReturnType<typeof gapStats>> = [];
  for (const [i, e] of [6, 9, 12, 15].entries()) {
    rows.push({ e, ...gapStats(gapsNear(eng, e), 10 ** e) });
    setProgress('gaps', (i + 1) / 4); await tick();
    if (!alive('gaps-page')) return;
  }
  xyChart(pg('gaps-chart'), [
    { name: 'distance to Cramér', color: 'var(--v-orange)', points: rows.map((r) => ({ x: r.e, y: r.tvC })), kind: 'line' },
    { name: 'distance to Hardy–Littlewood', color: 'var(--gold-line)', points: rows.map((r) => ({ x: r.e, y: r.tvH })), kind: 'line' },
    { name: 'guess = most common gap', color: 'var(--teal)', points: rows.map((r) => ({ x: r.e, y: r.modeAcc })), kind: 'dots' },
    { name: 'guess = best given the last gap', color: 'var(--v-blue)', points: rows.map((r) => ({ x: r.e, y: r.cond })), kind: 'dots' },
  ], { title: 'Gap models and next-gap predictors by height', xLabel: 'height (10^x)', yLabel: 'distance, or share guessed right', yMin: 0, xMin: 5.5, xMax: 15.5 });
  const r9 = rows[1];
  receipt('gaps', 'known', [
    ['Near 10⁹: distance to Cramér · to Hardy–Littlewood', `${r9.tvC.toFixed(3)} · ${r9.tvH.toFixed(3)}`],
    ['Near 10⁹: next gap guessed right, “most common” · “given last” · “same as last”', `${(r9.modeAcc * 100).toFixed(1)}% · ${(r9.cond * 100).toFixed(1)}% · ${(r9.same * 100).toFixed(1)}%`],
    ['Correlation of consecutive gaps (10⁶ … 10¹⁵)', rows.map((r) => r.corr.toFixed(3)).join(' · ')],
    ['Mean gap ÷ ln x near 10¹⁵', (rows[3].mean / Math.log(1e15)).toFixed(3)],
    ['Gaps measured (four heights)', fmt(rows.reduce((a, r) => a + r.count, 0))],
  ], 'Primes from the Rust engine’s exact sieve (Miller–Rabin above 4·10¹⁴). The gap distribution is a real, predictable pattern; it predicts totals, not the next prime.');
  link(pg('gaps-page'));
}
