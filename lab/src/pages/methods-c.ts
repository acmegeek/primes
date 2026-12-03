/** B5–B10 (FL-6): Williams' p + 1, CFRAC, the number field sieve explained, Shor's algorithm simulated. */
import { getEngine } from '../engine';
import { rng, randomPrime } from '../factoring';
import { dickman, factorSmall, smallPrimes } from '../methods';
import { pp1, pp1Prediction, smoothPrimeMinus, smoothPrimePlus } from '../toys';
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
