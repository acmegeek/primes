/** A6–A10 (FL-6): the added graveyard chapters: a neural net on N, Benford, twin primes, magic sequences, and the quantum reality check. */
import { alive, chapterPage, fmt, receipt, setProgress, tick, xyChart } from './kit';
import { link } from '../text';
import { getEngine } from '../engine';
import { randomPrime, rng } from '../factoring';
import { benford, collatzSteps, digitSum, fibMod, lead10, logisticAccuracy, logisticTrain, miNull, mlpAccuracy, mlpInit, mlpTrain, mutualInfo, primePrediction, q95, sieve, tv, twinPrediction, TWIN_C2 } from '../stats';

const pg = (id: string) => document.getElementById(id)!;
const lg = Math.log2;
/** Published formulas, all in n = bits of the RSA modulus. */
export const beauregard = (n: number) => 2 * n + 3;                                  // logical qubits, Beauregard 2003
export const geQubits = (n: number) => 3 * n + 0.002 * n * lg(n);                    // logical qubits, Gidney–Ekerå 2021, abstract circuit model
export const geToffoli = (n: number) => 0.3 * n ** 3 + 0.0005 * n ** 3 * lg(n);       // Toffoli gates, same paper
export const geDepth = (n: number) => 500 * n ** 2 + n ** 2 * lg(n);                  // measurement depth, same paper
const sci = (x: number) => { const e = Math.floor(Math.log10(x)); return `${(x / 10 ** e).toFixed(2)} × 10${String(e).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d])}`; };
const NS = [8, 64, 512, 1024, 2048, 3072, 4096];
const q = { n: 2048 };

export const quantumPage = () => chapterPage({
  id: 'quantum', pageId: 'quantum-page',
  idea: {
    kid: 'A big enough quantum computer could break today’s lock-and-key codes. Nobody has built one close to big enough. The honest question is “how big?”, and people have worked out the answer on paper. This page shows the numbers and where they come from.',
    teen: 'Shor’s algorithm (the chapter before this one) factors fast on a quantum computer. So RSA would fall, if the computer existed. The biggest numbers actually factored this way are 15 and 21, and even those used shortcuts. For 2048-bit RSA, careful estimates say thousands of perfect (logical) qubits, which turns into hundreds of thousands to millions of real, noisy ones.',
    uni: 'Resource estimates come in two currencies. Logical qubits: Beauregard (2003) needs 2n + 3; Gidney–Ekerå (2021) need 3n + 0.002·n·lg n, 0.3n³ + 0.0005n³·lg n Toffolis and 500n² + n²·lg n measurement depth, in the abstract circuit model that ignores error correction. Physical qubits: with a surface code at 10⁻³ gate error they get 20 million for 8 hours (2019); Gidney (2025) gets under 1 million for under a week by approximate residue arithmetic, yoked surface codes and magic-state cultivation.',
    pro: 'All of this is estimate, with stated hardware assumptions (square grid, nearest-neighbor links, 10⁻³ error, 1 µs cycle, 10 µs reaction). None is a measurement of a machine. Smolin–Smith–Vargo show the small demonstrations compiled the circuit using knowledge of the factors, so the size of the number factored is not the measure of difficulty; the length of the period is.',
  },
  side: { h: 'What would change this page', body: 'A faithful run on a larger number, without using the answer to simplify the circuit; or a physical-qubit estimate that someone other than its authors reproduces. Until then the right word is “not yet”, which is why this chapter gets its own verdict chip rather than a “breaks” or “fails”.' },
  watch: `<div class="controls-row"><label>RSA modulus size n <select id="quantum-n">${NS.map((n) => `<option value="${n}"${n === q.n ? ' selected' : ''}>${n} bits</option>`).join('')}</select></label></div>
    <div class="facts" id="quantum-facts"></div>
    <p class="hint no-terms">Every figure is arithmetic on a published formula, not a measurement. The formulas count logical qubits in the abstract circuit model; real hardware also pays for error correction, which is where “millions” comes from.</p>`,
  testTitle: 'The arithmetic',
  test: {
    kid: 'We put the published formulas on one chart. The little marker on the left is the biggest number that has been factored this way.',
    teen: 'Logical qubits against the number of bits, for two published designs, with the largest compiled demonstration marked. The gap is the point.',
    uni: 'Lines: Beauregard 2n + 3 and Gidney–Ekerå 3n + 0.002·n·lg n. Marker: 21 is a 5-bit number. Rows: the same formulas at n = 2048, plus the two physical-qubit estimates quoted from their abstracts.',
    pro: 'No random draws and no seed: the receipt is deterministic arithmetic, labeled as such. Physical-qubit figures are quotations from the papers’ abstracts, not outputs of this page.',
  },
  fig: 'Logical qubits needed to factor an n-bit RSA modulus, from two published designs, against the biggest number a quantum computer has been compiled to factor',
  extra: `
    <h3>What has actually been run</h3>
    <ul class="plain">
      <li><b>15</b> was factored in 2001 on a seven-qubit NMR machine (Vandersypen et al., <i>Nature</i> 414). <b>21</b> was factored in 2012 on a photonic device with qubit recycling (Martín-López et al., <i>Nature Photonics</i> 6).</li>
      <li>Smolin, Smith and Vargo (<i>Nature</i> 499, 2013, “Oversimplifying quantum factoring”) show how compiled circuits like these use knowledge of the answer. The authors’ arXiv preprint (1301.7007, “Pretending to factor large numbers on a quantum computer”) says their technique “can factor all products of p, q such that p, q are unequal primes greater than two, runs in constant time, and requires only two coherent qubits”, so “the correct measure of difficulty … is not the size of number factored, but the length of the period found.”</li>
      <li>The classical records are separate and far larger: RSA-250 (829 bits) was factored in 2020 with the number field sieve (Boudot et al.). That used ordinary computers.</li>
    </ul>
    <h3>What factoring RSA-2048 would take, on paper</h3>
    <ul class="plain">
      <li>Gidney and Ekerå (<i>Quantum</i> 5, 433, 2021): 2048-bit RSA in about 8 hours with 20 million noisy qubits, under stated assumptions.</li>
      <li>Gidney (arXiv 2505.15917, 2025): “less than a week by a quantum computer with less than a million noisy qubits”, with the same assumptions as 2019. This is one author’s estimate.</li>
      <li>A 2026 preprint (Webster et al., arXiv 2602.11457, “Pinnacle”) claims under 100,000 qubits with different hardware assumptions. Treat that one as unreplicated until others check it.</li>
    </ul>
    <h3>Post-quantum cryptography, briefly</h3>
    <ul class="plain">
      <li>NIST approved its first three post-quantum standards on 13 August 2024: FIPS 203 (ML-KEM, key exchange), FIPS 204 (ML-DSA, signatures) and FIPS 205 (SLH-DSA, signatures). In March 2025 it picked HQC as a backup key-exchange scheme.</li>
      <li>NIST’s transition report (IR 8547) sets 2030 and 2035 as the dates after which today’s RSA and elliptic-curve schemes are deprecated and then disallowed.</li>
      <li>“Harvest now, decrypt later”: someone can record encrypted traffic today and try to read it once a machine exists. That is why secrets with a long lifetime move first. It is a reason to plan the move, and not a claim that RSA is broken today.</li>
    </ul>`,
});

export async function mountQuantum() {
  if (!alive('quantum-page')) return;
  const facts = () => {
    const n = q.n;
    pg('quantum-facts').innerHTML = `<span><b>n</b> ${n} bits</span><span><b>Beauregard 2003</b> ${fmt(beauregard(n))} logical qubits</span>
      <span><b>Gidney–Ekerå 2021</b> ${fmt(Math.round(geQubits(n)))} logical qubits · ${sci(geToffoli(n))} Toffoli gates · measurement depth ${sci(geDepth(n))}</span>
      <span><b>physical qubits</b> ${n === 2048 ? 'about 20 million for 8 hours (2019 paper) · under 1 million for under a week (2025 paper)' : 'the papers give estimates only for 2048-bit RSA'}</span>`;
  };
  facts();
  pg('quantum-n').addEventListener('change', (e) => { q.n = +(e.target as HTMLSelectElement).value; facts(); });
  const ns = Array.from({ length: 28 }, (_, i) => Math.round(2 ** (3 + i * 0.3)));
  setProgress('quantum', 1); await tick();
  xyChart(pg('quantum-chart'), [
    { name: 'Beauregard 2003: 2n + 3', color: 'var(--teal)', kind: 'line', points: ns.map((n) => ({ x: n, y: beauregard(n) })) },
    { name: 'Gidney–Ekerå 2021: 3n + 0.002 n lg n', color: 'var(--gold-line)', kind: 'dashed', points: ns.map((n) => ({ x: n, y: geQubits(n) })) },
  ], { title: 'Logical qubits to factor an n-bit RSA modulus (published formulas)', xLabel: 'bits in the number n', yLabel: 'logical qubits', xLog: true, yLog: true, vline: { x: 5, label: '21 (5 bits), compiled' } });
  const n = 2048;
  receipt('quantum', 'future', [
    ['Logical qubits at n = 2048: Beauregard · Gidney–Ekerå (formulas)', `${fmt(beauregard(n))} · ${fmt(Math.round(geQubits(n)))}`],
    ['Toffoli gates at n = 2048 (Gidney–Ekerå formula)', sci(geToffoli(n))],
    ['Measurement depth at n = 2048 (Gidney–Ekerå formula)', sci(geDepth(n))],
    ['Physical noisy qubits, quoted: 2019 · 2025 (their abstracts)', '20 million (8 hours) · under 1 million (under a week)'],
    ['Bits of the largest number compiled and factored vs bits in RSA-2048', `5 (the number 21) vs ${n}, a factor of ${(n / 5).toFixed(0)}`],
    ['Measured or random draws on this page', 'none: arithmetic on published formulas only'],
  ], 'Everything above is paper arithmetic and quotation, with the papers’ own stated assumptions. Nothing here measures a quantum computer. The 2048-bit physical-qubit figures belong to their authors, and the 2026 “Pinnacle” estimate is not repeated in the receipt because it has not been replicated.');
  link(pg('quantum-page'));
}

// ───────────────────────────────────────────────────────────── shared: toy keys with 32-bit primes (N up to 64 bits)
type IsPrime = (n: bigint) => boolean;
interface Key { n: bigint; s: bigint; l: bigint }
/** Two distinct random 32-bit primes; `s` is the smaller. `accept` rejects pairs, which is how a leaky key maker is built. */
function keys(count: number, r: () => number, isPrime: IsPrime, accept?: (k: Key) => boolean, bits = 32): Key[] {
  const out: Key[] = [];
  while (out.length < count) {
    const a = randomPrime(bits, r, isPrime), b = randomPrime(bits, r, isPrime);
    if (a === b) continue;
    const k: Key = { n: a * b, s: a < b ? a : b, l: a < b ? b : a };
    if (!accept || accept(k)) out.push(k);
  }
  return out;
}
/** Like `keys`, but each prime gets a random size of 12 to 32 bits, so nothing pins the leading digits to a narrow window. */
function wideKeys(count: number, r: () => number, isPrime: IsPrime, accept?: (k: Key) => boolean): Key[] {
  const out: Key[] = [];
  while (out.length < count) {
    const a = randomPrime(12 + Math.floor(r() * 21), r, isPrime), b = randomPrime(12 + Math.floor(r() * 21), r, isPrime);
    if (a === b) continue;
    const k: Key = { n: a * b, s: a < b ? a : b, l: a < b ? b : a };
    if (!accept || accept(k)) out.push(k);
  }
  return out;
}
const bit = (n: bigint, i: number) => Number((n >> BigInt(i)) & 1n);
const p4 = (k: Key) => (k.s % 4n === 1n ? 1 : 0);

// ───────────────────────────────────────────────────────────── A6 · a neural net on N
const nn = { leaky: false, seed: 1 };
export const neuralPage = () => chapterPage({
  id: 'neural', pageId: 'neural-page',
  idea: {
    kid: 'Could a computer brain look at the digits of N and guess something about its secret prime? We let a small neural network try. When we hide an easy clue in the numbers it finds it at once; on honest keys it does no better than a coin.',
    teen: 'A3 used a straight-line model. A neural network can bend: it can learn rules like “this bit XOR that bit”, which no straight line can. So we feed it all 64 bits of N and ask whether the smaller prime is 1 or 3 mod 4. On a key maker that hides an XOR clue it gets about 100%. On proper keys it stays at 50%.',
    uni: 'One hidden layer of 16 ReLU units, a sigmoid output, Adam on the log loss, 2,000 training and 1,000 test keys of two 32-bit primes. The control plants a nonlinear leak: by rejection sampling, p ≡ 1 (mod 4) exactly when bit 1 of N XOR bit 2 of N is 1. A logistic model on the same 64 bits is the linear baseline and cannot see an XOR.',
    pro: 'Universal approximation says such a network can represent any function of the bits, so “it can’t learn it” would be the wrong explanation. The right one is that for odd q, multiplying by q permutes the odd residues mod 2ᵏ, so with a random q the low bits of N are uniform whatever p is, and there is no signal to fit. The 95% band for 1,000 test keys at chance is 50% ± 3.1 points; ten seeds give a count of seeds inside it.',
  },
  side: { h: 'Why a bigger net would not help', body: 'The control shows the harness can see a hidden XOR leak, so a flat result is not a broken model. More units or more data would only chase noise: N mod 4 is a product of the two primes’ classes, and with a random second prime it carries no information about the first.' },
  watch: `<div class="controls-row"><label>Keys <select id="neural-kind"><option value="proper">proper (random primes)</option><option value="leaky">XOR-leaky generator</option></select></label>
      <button class="btn" type="button" id="neural-go">Train a net</button></div>
    <div class="facts" id="neural-facts"><span>Press “Train a net”. It takes about a second.</span></div>
    <p class="hint no-terms">Input: the 64 bits of N. Label: is the smaller prime 1 (mod 4)? Chance is 50%.</p>`,
  test: {
    kid: 'Ten different tries. On honest keys the net scores like a coin every time. On keys with the hidden clue it scores near 100%, and the straight-line model does not.',
    teen: 'Ten seeds. Net accuracy on 1,000 unseen proper keys, how many seeds land inside the chance band, and the same for the leaky generator, plus the linear model on both.',
    uni: 'Seeds 1–10; 2,000 train / 1,000 test per set; 80 epochs, batch 50, learning rate 0.02. Band: 50% ± 1.96·√(0.25/1000) = ± 3.1 points.',
    pro: 'Two fresh key sets per seed (proper and XOR-leaky), the same network and optimizer settings for both. The linear baseline is logistic regression on the same 64 inputs.',
  },
  fig: 'Test accuracy of the network on proper and XOR-leaky keys, with the linear baseline and the 95% chance band, across ten seeds',
});

export async function mountNeural() {
  const eng = await getEngine();
  if (!alive('neural-page')) return;
  const D = 64, H = 16, NTR = 2000, NTE = 1000;
  const xor = (k: Key) => p4(k) === (bit(k.n, 1) ^ bit(k.n, 2));
  const data = (ks: Key[]) => ({ X: ks.map((k) => Float64Array.from({ length: D }, (_, i) => bit(k.n, i))), y: ks.map(p4) });
  const trial = (seed: number, leaky: boolean) => {
    const r = rng(seed * 7919 + (leaky ? 1 : 0)), ks = keys(NTR + NTE, r, eng.isPrime, leaky ? xor : undefined), d = data(ks);
    const m = mlpInit(D, H, r); mlpTrain(m, d.X.slice(0, NTR), d.y.slice(0, NTR), r, 80, 50, 0.02);
    const w = logisticTrain(d.X.slice(0, NTR), d.y.slice(0, NTR), 60, 0.5);
    return { net: mlpAccuracy(m, d.X.slice(NTR), d.y.slice(NTR)), lin: logisticAccuracy(w, d.X.slice(NTR), d.y.slice(NTR)), train: mlpAccuracy(m, d.X.slice(0, NTR), d.y.slice(0, NTR)) };
  };
  const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
  pg('neural-kind').addEventListener('change', (e) => { nn.leaky = (e.target as HTMLSelectElement).value === 'leaky'; });
  pg('neural-go').addEventListener('click', async () => {
    pg('neural-facts').innerHTML = '<span>Training…</span>'; await tick();
    const res = trial(100 + nn.seed++, nn.leaky);
    if (!alive('neural-page')) return;
    pg('neural-facts').innerHTML = `<span><b>keys</b> ${nn.leaky ? 'XOR-leaky generator' : 'proper'}</span><span><b>net, training keys</b> ${pct(res.train)}</span><span><b>net, 1,000 unseen keys</b> ${pct(res.net)}</span><span><b>linear model, unseen</b> ${pct(res.lin)}</span>`;
  });
  const seeds = Array.from({ length: 10 }, (_, i) => i + 1), P: number[] = [], L: number[] = [], LL: number[] = [], PL: number[] = [];
  for (const s of seeds) {
    const a = trial(s, false), b = trial(s, true);
    P.push(a.net); PL.push(a.lin); L.push(b.net); LL.push(b.lin);
    setProgress('neural', s / seeds.length); await tick(); if (!alive('neural-page')) return;
  }
  const band = 1.96 * Math.sqrt(0.25 / NTE), lo = 0.5 - band, hi = 0.5 + band, mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const inside = (a: number[]) => a.filter((v) => v >= lo && v <= hi).length;
  xyChart(pg('neural-chart'), [
    { name: 'net, proper keys', color: 'var(--teal)', points: seeds.map((s, i) => ({ x: s, y: P[i] })), kind: 'dots' },
    { name: 'net, XOR-leaky keys', color: 'var(--gold-line)', points: seeds.map((s, i) => ({ x: s, y: L[i] })), kind: 'dots' },
    { name: 'linear, XOR-leaky keys', color: 'var(--rho)', points: seeds.map((s, i) => ({ x: s, y: LL[i] })), kind: 'dots' },
    { name: '95% chance band', color: 'var(--ink-3)', points: [{ x: 1, y: lo }, { x: 10, y: lo }], kind: 'dashed' },
    { name: '', color: 'var(--ink-3)', points: [{ x: 1, y: hi }, { x: 10, y: hi }], kind: 'dashed' },
  ], { title: 'Neural net on N: accuracy by seed', xLabel: 'seed', yLabel: 'accuracy on 1,000 unseen keys', yMin: 0.4, yMax: 1.02, xMin: 1, xMax: 10 });
  receipt('neural', 'noleak', [
    ['Net on proper keys: mean accuracy (chance 50%)', `${pct(mean(P))} (range ${pct(Math.min(...P))}–${pct(Math.max(...P))})`],
    [`Seeds inside the chance band ${pct(lo)}–${pct(hi)} (expected about 9.5 of 10)`, `${inside(P)} of 10`],
    ['Net on XOR-leaky keys (the control): mean accuracy · worst seed', `${pct(mean(L))} · ${pct(Math.min(...L))}`],
    ['Linear model on XOR-leaky keys · on proper keys', `${pct(mean(LL))} · ${pct(mean(PL))}`],
    ['Train / test keys · hidden units · seeds', `${fmt(NTR)} / ${fmt(NTE)} · ${H} · 1–10`],
  ], 'The control matters more than the headline: the same network and settings reach almost 100% when an XOR clue is hidden in N, and the linear model cannot see it. On honest keys the network sits at chance. This is evidence about this model and these inputs; it is not a proof that no model could do better.');
  link(pg('neural-page'));
}

// ───────────────────────────────────────────────────────────── A7 · Benford
const bz = { k: 7 };
const DIG = [1, 2, 3, 4, 5, 6, 7, 8, 9];
/** Prime-density prediction for the leading digit of primes below 10^k: Σ over decades of ∫dt/ln t on [d·10ʲ, (d+1)·10ʲ). */
const leadPred = (k: number) => { const w = DIG.map((d) => { let s = 0; for (let j = 0; j < k; j++) s += primePrediction(Math.max(2, d * 10 ** j), (d + 1) * 10 ** j); return s; }); const tot = w.reduce((a, b) => a + b, 0); return w.map((v) => v / tot); };
export const benfordPage = () => chapterPage({
  id: 'benford', pageId: 'benford-page',
  idea: {
    kid: 'In lots of real lists of numbers the first digit is 1 about a third of the time, not a ninth. People wondered whether primes, or the first digit of N, could point at the secret prime. They don’t: primes follow a slightly different pattern, and N’s first digit only tells you about p’s if you already know how big p is.',
    teen: 'Benford’s law says the first digit d appears with probability log₁₀(1 + 1/d). Primes don’t follow it exactly: their first digits depend on how far you count, and the pattern is already explained by how thinly primes are spread. And for a key N = p·q, the first digit of N tells you about the first digit of p only through the known size of p, which is not a clue about which prime it is.',
    uni: 'Measured: leading-digit shares of primes below 10ᵏ against Benford and against the prime-number-theorem prediction Σⱼ∫dt/ln t over [d·10ʲ, (d + 1)·10ʲ). Then the mutual information, in bits, between the leading digit of N and of the smaller prime over 20,000 toy keys, twice: with both primes at 32 bits, and with each prime’s size drawn from 12 to 32 bits; each with a permutation null; the control plants a leak by rejection sampling (the leading digits of N and p are forced to have the same parity).',
    pro: 'Diaconis (1977) studies when leading digits have a limiting distribution, and primes are a standard example where the plain frequency has none; Lemke Oliver and Soundararajan (2016) found a related bias in the last digits of consecutive primes. None of it points to p once its size is accounted for.',
  },
  side: { h: 'A leak that is only size', body: 'The first-digit pattern of primes is a real, studied effect, explained by the density of primes. And with two 32-bit primes the first digit of N does carry bits about p’s, because the size window pins both. That is the same fact as “p has 32 bits”, not a way to find p.' },
  watch: `<div class="controls-row"><label>Primes below <select id="benford-k">${[4, 5, 6, 7].map((k) => `<option value="${k}"${k === bz.k ? ' selected' : ''}>10^${k}</option>`).join('')}</select></label></div>
    <div class="steps-scroll"><table class="steps-table" id="benford-table"></table></div>
    <p class="hint no-terms">Shares of each leading digit: measured on all primes in range, the prime-density prediction, and Benford’s law.</p>`,
  test: {
    kid: 'We counted the first digits of every prime up to ten million and compared them with the two patterns. Then we checked whether a key’s first digit gives away p’s first digit. When both primes have exactly 32 bits it does, a little, just because the size is fixed. When the sizes vary it nearly vanishes, and a planted clue is easy to see by comparison.',
    teen: 'Distance from Benford and from the prime-density prediction for four ranges, then information between the two first digits for 20,000 keys of fixed and of mixed sizes against what shuffling gives by luck.',
    uni: 'Total variation distance ½Σ|measured − model| for primes below 10⁴…10⁷. Mutual information of (lead N, lead p) with a 200-shuffle null and its 95th percentile; planted-leak control (digit parities forced to agree).',
    pro: 'Seed 1938. The control is not a model of any real generator: it just proves the harness reports bits when they exist.',
  },
  fig: 'How far the leading digits of primes sit from Benford’s law and from the prime-density prediction, by range',
});

export async function mountBenford() {
  const eng = await getEngine();
  if (!alive('benford-page')) return;
  const LIM = 10 ** 7, comp = sieve(LIM);
  const share = (k: number) => { const c = new Array(9).fill(0); let n = 0; for (let p = 2; p < 10 ** k; p++) if (!comp[p]) { c[lead10(p) - 1]++; n++; } return c.map((v) => v / n); };
  const rows = (k: number) => { const m = share(k), pr = leadPred(k); return DIG.map((d, i) => `<tr><td>${d}</td><td>${(m[i] * 100).toFixed(2)}%</td><td>${(pr[i] * 100).toFixed(2)}%</td><td>${(benford(d) * 100).toFixed(2)}%</td></tr>`).join(''); };
  const draw = () => { pg('benford-table').innerHTML = `<thead><tr><th>digit</th><th>primes below 10^${bz.k}</th><th>prediction</th><th>Benford</th></tr></thead><tbody>${rows(bz.k)}</tbody>`; };
  draw(); pg('benford-k').addEventListener('change', (e) => { bz.k = +(e.target as HTMLSelectElement).value; draw(); });
  const KS = [4, 5, 6, 7], tvB: number[] = [], tvP: number[] = [];
  for (const k of KS) { const m = share(k); tvB.push(tv(m, DIG.map(benford))); tvP.push(tv(m, leadPred(k))); }
  setProgress('benford', 0.3); await tick();
  const r = rng(1938), ks = keys(20000, r, eng.isPrime), xs = ks.map((k) => lead10(k.n)), ys = ks.map((k) => lead10(k.s));
  const miFixed = mutualInfo(xs, ys), bandFixed = q95(miNull(xs, ys, r, 200));
  setProgress('benford', 0.5); await tick();
  const wk = wideKeys(20000, r, eng.isPrime), wx = wk.map((k) => lead10(k.n)), wy = wk.map((k) => lead10(k.s));
  const mi = mutualInfo(wx, wy), band = q95(miNull(wx, wy, r, 200));
  setProgress('benford', 0.8); await tick();
  const ck = wideKeys(20000, r, eng.isPrime, (k) => (lead10(k.n) + lead10(k.s)) % 2 === 0), cmi = mutualInfo(ck.map((k) => lead10(k.n)), ck.map((k) => lead10(k.s)));
  xyChart(pg('benford-chart'), [
    { name: 'distance from Benford', color: 'var(--gold-line)', points: KS.map((k, i) => ({ x: k, y: tvB[i] })), kind: 'dots' },
    { name: 'distance from the prime-density prediction', color: 'var(--teal)', points: KS.map((k, i) => ({ x: k, y: tvP[i] })), kind: 'dots' },
  ], { title: 'Leading digits of primes: distance from two models', xLabel: 'primes below 10^k, k =', yLabel: 'total variation distance', yLog: true, xMin: 3.5, xMax: 7.5 });
  const f = (a: number[], d = 4) => a.map((v) => v.toFixed(d)).join(' · ');
  receipt('benford', 'noleak', [
    ['Distance from Benford, primes below 10⁴ · 10⁵ · 10⁶ · 10⁷', f(tvB)],
    ['Distance from the prime-density prediction, same ranges', f(tvP)],
    ['Fixed-size keys (both primes 32-bit): information in N’s leading digit about p’s · luck band (bits)', `${miFixed.toFixed(3)} · ${bandFixed.toFixed(5)}`],
    ['Mixed-size keys (each prime 12–32 bits): information · luck band (bits)', `${mi.toFixed(5)} · ${band.toFixed(5)}`],
    ['Planted-leak control, mixed sizes (parity of lead N = parity of lead p, by construction)', cmi.toFixed(3)],
    ['Keys · shuffles · seed', '20,000 · 200 · 1938'],
  ], 'Primes are not Benford, and they are not meant to be: the leading-digit pattern is the thinning of primes across decades, and the prediction fits it far better. With both primes pinned to 32 bits, N’s first digit does tell you something about p’s (about 0.4 bits), but only because the size window is known: a 32-bit prime starts with 2, 3 or 4, so N = p·q starts with a narrow set of digits. Let the sizes vary and it drops about sixty-fold, to under 0.01 bits: still a hair above the luck band, which is leftover size-window structure and not a way to tell which prime it is. The control shows the harness reports bits when they are there.');
  link(pg('benford-page'));
}

// ───────────────────────────────────────────────────────────── A8 · twin primes
const tw = { seed: 1 };
export const twinsPage = () => chapterPage({
  id: 'twins', pageId: 'twins-page',
  idea: {
    kid: 'Some primes come in pairs two apart, like 11 and 13. They really are more common than luck would say. So could you hunt for the secret prime among the twins first? You can, but the secret prime is rarely a twin, so you mostly waste time.',
    teen: 'Twin primes clump more than random numbers would: the Hardy–Littlewood formula predicts how many there are, and the count matches. But it says nothing about where one particular p sits. A search that tries twin primes first helps only when p happens to be one, which for ordinary keys is about one time in five. It can still look better than counting up, so the page races it against an arbitrary subset of the same size to see whether twins are the reason.',
    uni: 'Pairs (p, p + 2) up to x are predicted by 2C₂∫dt/ln²t with C₂ = 0.66016…; measured on a sieve up to 10⁷. For 2,000 toy keys of two 20-bit primes, “twins first” scans the twin members ≤ √N before the other primes. The share of keys whose smaller prime is a twin member is compared with 4C₂/ln p averaged over the keys.',
    pro: 'Hardy–Littlewood (1923) conjectured the twin count asymptotic; it is proved only up to the weaker bounds of Brun (1919) and the bounded-gaps theorems of Zhang and Maynard–Tao. A search order that favors one subset of primes pays only as often as the key lands in that subset.',
  },
  side: { h: 'Reordering is not a clue', body: 'Trying any 20% of the primes first changes the average cost, because it moves those candidates ahead of the rest and p tends to sit near the end of the list. An arbitrary 20% does that as well as the twins do. A real clue shows up as a gap between twins and the arbitrary subset, which the twin-picking generator, where p really is a twin, produces.' },
  watch: `<div class="controls-row"><button class="btn" type="button" id="twins-new">New toy key</button></div>
    <div class="facts" id="twins-facts"></div>
    <p class="hint no-terms">Both searches know p has 20 bits and start at 2¹⁹. Plain trial division tries the primes in order; “twins first” tries the twin primes in order, then the rest.</p>`,
  test: {
    kid: 'We counted twin primes up to ten million, and the formula matches. Then we raced three search orders on 2,000 keys: counting up, twins first, and a random-looking set of the same size first. Twins first and the random set tie.',
    teen: 'Twin counts at 10³ … 10⁷ against the formula. Then average divisions for plain order, twins first and an equal-size arbitrary subset first, on honest keys and on a generator that always picks a twin.',
    uni: 'Counts by sieve against 2C₂∫dt/ln²t; share of keys with a twin smaller prime against its prediction (binomial z); mean divisions of plain order, twins-first and arbitrary-subset-first on proper and twin-picking keys.',
    pro: 'Seed 1923. A subset-first cost for a member is its rank within the subset; for any other prime it is the subset’s size up to √N plus its rank among the rest. The arbitrary subset is picked by a hash of p with the same share as the twin members (about 20%). All three orders start at 2¹⁹, since p has 20 bits.',
  },
  fig: 'Twin prime pairs below x: counted on a sieve, against the Hardy–Littlewood prediction',
});

export async function mountTwins() {
  const eng = await getEngine();
  if (!alive('twins-page')) return;
  const LIM = 10 ** 7, comp = sieve(LIM + 2);
  const isP = (n: number) => n >= 2 && !comp[n];
  const isTwinMember = (p: number) => isP(p) && (isP(p - 2) || isP(p + 2));
  const SIZE = 1 << 21, cumP = new Int32Array(SIZE + 1), cumT = new Int32Array(SIZE + 1), cumD = new Int32Array(SIZE + 1);
  // the control: an arbitrary subset of primes with the same share as the twin members in the 20-bit range, chosen by a hash of p
  let inRangeP = 0, inRangeT = 0; for (let i = 1 << 19; i < 1 << 20; i++) if (isP(i)) { inRangeP++; if (isTwinMember(i)) inRangeT++; }
  const shareT = inRangeT / inRangeP, isDummy = (p: number) => isP(p) && (Math.imul(p, 2654435761) >>> 8) % 100000 < Math.round(shareT * 100000);
  for (let i = 1; i <= SIZE; i++) { cumP[i] = cumP[i - 1] + (isP(i) ? 1 : 0); cumT[i] = cumT[i - 1] + (isTwinMember(i) ? 1 : 0); cumD[i] = cumD[i - 1] + (isDummy(i) ? 1 : 0); }
  const LO = 1 << 19;   // both methods know p has 20 bits, so both start the list at 2^19 (the fair baseline)
  const cost = (k: Key) => {
    const s = Number(k.s), L = Math.min(Math.floor(Math.sqrt(Number(k.n))), SIZE), plain = cumP[s] - cumP[LO - 1];
    const first = (cum: Int32Array, member: boolean) => { const T = cum[L] - cum[LO - 1], r = cum[s] - cum[LO - 1]; return member ? r : T + (plain - r); };
    const isTwin = isTwinMember(s);
    return { plain, twin: first(cumT, isTwin), dummy: first(cumD, isDummy(s)), isTwin };
  };
  const draw = () => {
    const r = rng(1923 + 31 * tw.seed), k = keys(1, r, eng.isPrime, undefined, 20)[0], c = cost(k);
    pg('twins-facts').innerHTML = `<span><b>N</b> ${k.n}</span><span><b>smaller prime p</b> ${k.s}${c.isTwin ? ' (a twin prime)' : ' (not a twin)'}</span><span><b>plain trial division</b> ${fmt(c.plain)} divisions</span><span><b>twins first</b> ${fmt(c.twin)} divisions</span>`;
  };
  draw(); pg('twins-new').addEventListener('click', () => { tw.seed++; draw(); });
  const XS = [1e3, 1e4, 1e5, 1e6, 1e7], counts = XS.map((x) => { let n = 0; for (let p = 3; p + 2 <= x; p += 2) if (isP(p) && isP(p + 2)) n++; return n; });
  const pred = XS.map((x) => twinPrediction(2, x));
  setProgress('twins', 0.4); await tick();
  const r = rng(1923), N = 2000;
  const proper = keys(N, r, eng.isPrime, undefined, 20).map(cost);
  const twinMaker = (() => { const out: Key[] = []; while (out.length < N) { const p = randomPrime(20, r, eng.isPrime), q = randomPrime(20, r, eng.isPrime); if (p < q && isP(Number(p) + 2)) out.push({ n: p * q, s: p, l: q }); } return out; })().map(cost);
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const kp = keys(N, rng(1924), eng.isPrime, undefined, 20), share = kp.filter((k) => isTwinMember(Number(k.s))).length / N, predShare = mean(kp.map((k) => 4 * TWIN_C2 / Math.log(Number(k.s))));
  const z = (share - predShare) / Math.sqrt(predShare * (1 - predShare) / N);
  xyChart(pg('twins-chart'), [
    { name: 'counted twin pairs', color: 'var(--teal)', points: XS.map((x, i) => ({ x, y: counts[i] })), kind: 'dots' },
    { name: '2C₂ ∫ dt / ln² t', color: 'var(--gold-line)', points: XS.map((x, i) => ({ x, y: pred[i] })), kind: 'line' },
  ], { title: 'Twin prime pairs below x', xLabel: 'x', yLabel: 'pairs (p, p + 2) with p + 2 ≤ x', xLog: true, yLog: true });
  const ratio = (i: number) => `${fmt(counts[i])} vs ${fmt(Math.round(pred[i]))} (ratio ${(counts[i] / pred[i]).toFixed(3)})`;
  const pc = proper.map((c) => c.plain), tc = proper.map((c) => c.twin), dc = proper.map((c) => c.dummy), qc = twinMaker.map((c) => c.plain), rc = twinMaker.map((c) => c.twin), qd = twinMaker.map((c) => c.dummy);
  const rel = (a: number, b: number) => `${(100 * (a / b - 1)).toFixed(0)}%`;
  receipt('twins', 'noleak', [
    ['Twin pairs below 10⁶: counted vs 2C₂∫dt/ln²t', ratio(3)],
    ['Twin pairs below 10⁷: counted vs prediction', ratio(4)],
    ['Keys whose smaller prime is a twin member: measured · predicted 4C₂/ln p', `${(share * 100).toFixed(1)}% · ${(predShare * 100).toFixed(1)}% (z = ${z.toFixed(1)})`],
    ['Mean divisions on proper keys: plain order · twins first · an arbitrary subset of the same size first', `${fmt(mean(pc))} · ${fmt(mean(tc))} (${rel(mean(tc), mean(pc))}) · ${fmt(mean(dc))} (${rel(mean(dc), mean(pc))})`],
    ['Twins first vs the arbitrary subset (proper keys): the difference', rel(mean(tc), mean(dc))],
    ['Mean divisions on the twin-picking generator: plain · twins first · arbitrary subset first', `${fmt(mean(qc))} · ${fmt(mean(rc))} (${(100 * (1 - mean(rc) / mean(qc))).toFixed(0)}% saved) · ${fmt(mean(qd))} (${(100 * (1 - mean(qd) / mean(qc))).toFixed(0)}% saved)`],
    ['Keys per set · seed', `${fmt(N)} · 1923`],
  ], 'Twins really are over-represented and the formula predicts how many. On honest keys, trying twins first beats plain order, but so does trying any arbitrary subset of the same size first, by about the same amount: the gain comes from the shape of the search list (the loop stops at √N, and p tends to sit near its end, so almost any reshuffle beats counting up), not from anything about twins. Only the twin-picking generator, where the subset really holds p, makes twins pay far more than the arbitrary subset does.');
  link(pg('twins-page'));
}

// ───────────────────────────────────────────────────────────── A9 · magic sequences
const FEATS: Array<{ name: string; f: (n: bigint) => number }> = [
  { name: 'Collatz stopping time, parity', f: (n) => collatzSteps(n) % 2 },
  { name: 'digit sum of N, mod 7', f: (n) => digitSum(n) % 7 },
  { name: 'Fibonacci F_N, mod 7', f: (n) => fibMod(n, 7) },
];
export const magicPage = () => chapterPage({
  id: 'magic', pageId: 'magic-page',
  idea: {
    kid: 'Famous number games, like halving and tripling until you reach 1, adding up the digits, or the Fibonacci numbers, make strange-looking patterns. We checked whether any of them says something about the secret prime. None does, unless we hide a clue on purpose.',
    teen: 'Three famous features of N: how many steps its Collatz walk takes (odd or even), its digit sum mod 7, and the Fibonacci number F_N mod 7. For each, we measure how many bits it tells us about the smaller prime mod 4. Shuffling the labels shows how many bits luck alone gives, and a planted clue shows the test can notice.',
    uni: 'Mutual information between each feature and (smaller prime mod 4) over 3,000 toy keys, a 200-shuffle permutation null with its 95th percentile, and a planted leak per feature (rejection sampling so the label equals the feature mod 2). Fibonacci is a special case: F_N mod 7 repeats with period 16 (the Pisano period), so it is a function of N mod 16, which is just divisibility.',
    pro: 'N mod 16 is the product (p mod 16)(q mod 16) mod 16; with q random it is independent of p mod 4. The Collatz stopping time has no known closed form (Lagarias’s survey is the standard reference), so we measure rather than argue; digit sums mod 7 mix every base-10 digit and behave like a hash of N.',
  },
  side: { h: 'Fibonacci is divisibility in disguise', body: 'F_N mod 7 repeats every 16 steps, so the feature is really N mod 16. A3 already showed that residues of N tell you nothing about p. The other two features have no such shortcut, so they are measured, not argued.' },
  watch: `<div class="controls-row"><label>N <input id="magic-n" type="text" inputmode="numeric" value="4490693" maxlength="19" style="width:12ch"></label></div>
    <div class="facts" id="magic-facts"></div>
    <p class="hint no-terms">Type any number up to 19 digits. The three features are computed in your browser.</p>`,
  test: {
    kid: 'We tried each game on 3,000 keys and asked how much it says about the secret prime. Each says about as much as shuffling would. When we hide a clue, the test finds it.',
    teen: 'Bits of information per feature, the most luck alone would give, and the same with a planted clue.',
    uni: 'MI in bits between the feature and (p mod 4); 95th percentile of the 200-shuffle null; MI when the label is planted to equal the feature mod 2.',
    pro: 'Seed 3. Plug-in estimator, whose small-sample bias is about (|X| − 1)(|Y| − 1)/(2n ln 2) bits; the null band absorbs it.',
  },
  fig: 'Information (bits) each famous feature of N gives about p mod 4, against what shuffled labels give and a planted leak',
});

export async function mountMagic() {
  const eng = await getEngine();
  if (!alive('magic-page')) return;
  const show = () => {
    const raw = (pg('magic-n') as HTMLInputElement).value.replace(/\D/g, '');
    if (!raw) { pg('magic-facts').innerHTML = '<span>Type a number.</span>'; return; }
    const n = BigInt(raw);
    if (n < 2n) { pg('magic-facts').innerHTML = '<span>Use a number of at least 2.</span>'; return; }
    pg('magic-facts').innerHTML = `<span><b>N</b> ${n}</span><span><b>Collatz</b> reaches 1 in ${collatzSteps(n)} steps (${collatzSteps(n) % 2 ? 'odd' : 'even'})</span><span><b>digit sum</b> ${digitSum(n)}, mod 7 = ${digitSum(n) % 7}</span><span><b>F_N mod 7</b> ${fibMod(n, 7)} (depends only on N mod 16 = ${n % 16n})</span>`;
  };
  show(); pg('magic-n').addEventListener('input', show);
  const r = rng(3), NK = 3000, ks = keys(NK, r, eng.isPrime), ys = ks.map(p4);
  const mis: number[] = [], bands: number[] = [], planted: number[] = [];
  for (const [i, F] of FEATS.entries()) {
    const xs = ks.map((k) => F.f(k.n)); mis.push(mutualInfo(xs, ys)); bands.push(q95(miNull(xs, ys, r, 200)));
    const pk = keys(NK, r, eng.isPrime, (k) => p4(k) === F.f(k.n) % 2);
    planted.push(mutualInfo(pk.map((k) => F.f(k.n)), pk.map(p4)));
    setProgress('magic', (i + 1) / FEATS.length); await tick(); if (!alive('magic-page')) return;
  }
  const f = (a: number[], d = 4) => a.map((v) => v.toFixed(d)).join(' · ');
  xyChart(pg('magic-chart'), [
    { name: 'information about p mod 4 (bits)', color: 'var(--teal)', points: mis.map((v, i) => ({ x: i + 1, y: Math.max(v, 1e-5) })), kind: 'dots' },
    { name: 'shuffled labels, 95th percentile', color: 'var(--ink-3)', points: bands.map((v, i) => ({ x: i + 1, y: v })), kind: 'dots' },
    { name: 'planted leak', color: 'var(--gold-line)', points: planted.map((v, i) => ({ x: i + 1, y: Math.max(v, 1e-5) })), kind: 'dots' },
  ], { title: 'Famous features of N against p mod 4', xLabel: 'feature: 1 Collatz parity · 2 digit sum mod 7 · 3 Fibonacci mod 7', yLabel: 'bits', yLog: true, xMin: 0.5, xMax: 3.5 });
  receipt('magic', 'noleak', [
    ['Information about p mod 4 (bits): Collatz parity · digit sum mod 7 · F_N mod 7', f(mis, 5)],
    ['Shuffled-label 95th percentile, same order', f(bands, 5)],
    ['Planted leak (label = feature mod 2), same order', f(planted, 3)],
    ['Features inside the luck band', `${mis.filter((v, i) => v <= bands[i]).length} of ${FEATS.length}`],
    ['Keys · shuffles · seed', `${fmt(NK)} · 200 · 3`],
  ], 'Each feature gives no more than shuffling would, while the planted leak is caught with large margins. The Fibonacci feature is a function of N mod 16, so it was always going to be divisibility; the other two are measured, not proved.');
  link(pg('magic-page'));
}
