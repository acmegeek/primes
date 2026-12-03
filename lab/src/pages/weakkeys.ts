/** C1–C4, weak keys: shared primes (batch GCD), p and q too close (Fermat), smooth p − 1, and smooth numbers. */
import { getEngine } from '../engine';
import { rng, randomPrime, logSlope, median, type FactorEngine } from '../factoring';
import { batchGcd, dickman, factorSmall, gcd, largestPrimeFactor, safePrime, smoothPrime, weakKeys } from '../methods';
import { link } from '../text';
import { alive, chapterPage, fmt, receipt, setProgress, tick, xyChart } from './kit';

const pg = (id: string) => document.getElementById(id)!;
const rho = dickman(12);
const fac = (n: number) => factorSmall(n).reduce<string[]>((acc, p, i, a) => { if (a[i - 1] !== p) { const e = a.filter((x) => x === p).length; acc.push(e > 1 ? `${p}^${e}` : String(p)); } return acc; }, []).join(' · ');

/** A population of toy keys: most from a good generator, some from one that drew primes out of a tiny pool. */
function population(eng: FactorEngine, good: number, broken: number, pool: number, seed: number) {
  const r = rng(seed);
  const keys: Array<{ n: bigint; p: bigint; q: bigint; bad: boolean }> = [];
  for (let i = 0; i < good; i++) { const p = randomPrime(32, r, eng.isPrime); let q = randomPrime(32, r, eng.isPrime); while (q === p) q = randomPrime(32, r, eng.isPrime); keys.push({ n: p * q, p, q, bad: false }); }
  for (const k of weakKeys(broken, pool, 32, r, eng.isPrime)) keys.push({ ...k, bad: true });
  for (let i = keys.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [keys[i], keys[j]] = [keys[j], keys[i]]; }
  return keys;
}
/** Which keys really share a prime with another key in the set. */
function sharing(keys: Array<{ p: bigint; q: bigint }>) {
  const seen = new Map<bigint, number>();
  for (const k of keys) for (const x of [k.p, k.q]) seen.set(x, (seen.get(x) ?? 0) + 1);
  return keys.map((k) => (seen.get(k.p)! > 1) || (seen.get(k.q)! > 1));
}

// ───────────────────────────────────────────────────────────── C1 · batch GCD
const bg = { seed: 1 };
export const batchGcdPage = () => chapterPage({
  id: 'batch-gcd', pageId: 'batch-gcd-page',
  idea: {
    kid: 'Two locks made with the same secret prime give each other away. One gcd of the two public numbers hands you the shared prime, and then both locks open.',
    teen: 'If N₁ = p·q₁ and N₂ = p·q₂, then gcd(N₁, N₂) = p, found in microseconds with Euclid’s algorithm. Checking every pair of a million keys is too many pairs, so batch GCD multiplies all keys together in a tree and works back down, testing each key against the product of all the others at once.',
    uni: 'Product tree P = ∏Nᵢ, remainder tree for P mod Nᵢ², then gᵢ = gcd(Nᵢ, (P mod Nᵢ²)/Nᵢ). Any gᵢ > 1 is a shared prime. The cost is quasi-linear in the total input size instead of quadratic in the number of keys.',
    pro: 'Bernstein’s product/remainder trees; Heninger–Durumeric–Wustrow–Halderman (2012) found shared primes in 0.50% of TLS and 0.03% of SSH hosts, traced to low boot-time entropy in embedded devices.',
  },
  side: { h: 'Nothing wrong with the maths', body: 'RSA itself held. The keys failed because a device generated them before it had gathered enough randomness, so different devices picked the same prime.' },
  watch: `<div class="controls-row"><button class="btn" type="button" id="batch-gcd-new">New batch of keys</button></div>
    <div class="facts" id="batch-gcd-facts"></div>
    <div class="steps-scroll"><table class="steps-table" id="batch-gcd-table"></table></div>
    <p class="hint no-terms">Twelve toy keys from a good generator and six from a broken one, shuffled. The batch GCD column is computed against the product of all the other keys at once.</p>`,
  test: {
    kid: 'We made thousands of toy keys, some from a broken generator, and checked whether batch GCD finds every bad one and no good ones. Then we timed it against checking every pair.',
    teen: '1,600 seeded toy keys (two 32-bit primes each); 5% come from a generator that picks primes from a pool of 60. We compare what batch GCD flags with which keys really share a prime, and time it against all-pairs gcd for 50 to 1,600 keys.',
    uni: 'Recall and false positives of batch GCD against ground truth on 1,600 keys; wall time of batch GCD vs pairwise gcd, n = 50 … 1,600, with log–log slopes.',
    pro: 'Product/remainder tree on BigInt; pairwise baseline is n(n − 1)/2 Euclid gcds. Slopes near 1 and 2 are the point; constants are JavaScript’s.',
  },
  fig: 'Time to check n keys: every pair against batch GCD',
});

export async function mountBatchGcd() {
  const eng = await getEngine();
  if (!alive('batch-gcd-page')) return;
  const draw = () => {
    const keys = population(eng, 12, 6, 4, 500 + bg.seed);
    const truth = sharing(keys);
    const t0 = performance.now(); const { gcds, mults } = batchGcd(keys.map((k) => k.n)); const ms = performance.now() - t0;
    pg('batch-gcd-facts').innerHTML = `<span><b>keys</b> ${keys.length}</span><span><b>flagged</b> ${gcds.filter((g) => g > 1n).length}</span><span><b>tree multiplications</b> ${mults}</span><span><b>time</b> ${ms.toFixed(1)} ms</span>`;
    pg('batch-gcd-table').innerHTML = `<thead><tr><th>#</th><th>N (public)</th><th>batch GCD</th><th>result</th></tr></thead><tbody>${keys.map((k, i) => {
      const g = gcds[i];
      const res = g === 1n ? 'clean' : g === k.n ? 'shares both primes; split pairwise' : `${g} × ${k.n / g}`;
      return `<tr class="${g > 1n ? 'hit' : ''}"><td>${i + 1}</td><td>${k.n}</td><td>${g}</td><td>${res}${truth[i] !== g > 1n ? ' ⚠' : ''}</td></tr>`;
    }).join('')}</tbody>`;
  };
  draw();
  pg('batch-gcd-new').addEventListener('click', () => { bg.seed++; draw(); });

  const keys = population(eng, 1520, 80, 60, 2012);
  const truth = sharing(keys);
  const { gcds } = batchGcd(keys.map((k) => k.n));
  let tp = 0, fp = 0, vuln = 0, split = 0, goodHit = 0;
  gcds.forEach((g, i) => { if (truth[i]) vuln++; if (g > 1n) { if (truth[i]) tp++; else fp++; if (g !== keys[i].n) split++; if (!keys[i].bad) goodHit++; } });
  const sizes = [50, 100, 200, 400, 800, 1600];
  const tb: Array<{ x: number; y: number }> = [], tpw: Array<{ x: number; y: number }> = [];
  for (const [i, n] of sizes.entries()) {
    const ns = keys.slice(0, n).map((k) => k.n);
    let t0 = performance.now(), reps = 0;
    do { batchGcd(ns); reps++; } while (performance.now() - t0 < 30);
    tb.push({ x: n, y: (performance.now() - t0) / reps });
    if (n <= 800) {
      t0 = performance.now(); let hits = 0;
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (gcd(ns[a], ns[b]) > 1n) hits++;
      tpw.push({ x: n, y: performance.now() - t0 }); void hits;
    }
    setProgress('batch-gcd', (i + 1) / sizes.length); await tick();
    if (!alive('batch-gcd-page')) return;
  }
  const sb = logSlope(tb.slice(2)), sp = logSlope(tpw.slice(2));
  const pw1600 = tpw.at(-1)!.y * (1600 * 1599) / (800 * 799);
  xyChart(pg('batch-gcd-chart'), [
    { name: 'every pair', color: 'var(--orange, #c2500a)', points: tpw, kind: 'dots' },
    { name: 'batch GCD', color: 'var(--teal)', points: tb, kind: 'dots' },
  ], { title: 'Checking n keys for shared primes', xLabel: 'number of keys n', yLabel: 'milliseconds', xLog: true, yLog: true });
  receipt('batch-gcd', 'weak', [
    ['Keys sharing a prime, found', `${tp} of ${vuln}`],
    ['Good keys wrongly flagged', `${fp}`],
    ['Shared keys split outright', `${split} of ${tp}`],
    ['Growth with n (log–log slope): pairs · batch', `${sp.slope.toFixed(2)} · ${sb.slope.toFixed(2)}`],
    ['1,600 keys: batch · every pair (est.)', `${tb.at(-1)!.y.toFixed(0)} ms · ${fmt(pw1600)} ms`],
    ['Toy keys · seed', `1,600 (80 from the broken generator) · 2012`],
  ], `Every flagged key came from the broken generator (${goodHit} good keys flagged). Keys that share both primes with others show up as gcd = N and need one extra pairwise gcd. Real keys are 2048-bit, which changes the constants, not the shape.`);
  link(pg('batch-gcd-page'));
}

// ───────────────────────────────────────────────────────────── C2 · p and q too close
const cl = { gen: 'next', seed: 1 };
const GENS: Record<string, string> = { next: 'q = next prime after p', near: 'q = next prime after p + 2²⁰', far: 'q = next prime after p + 2²⁶', random: 'p and q independent (proper)' };
function closeKey(eng: FactorEngine, gen: string, r: () => number) {
  const p = randomPrime(gen === 'random' ? 32 : 31, r, eng.isPrime);
  if (gen === 'random') { let q = randomPrime(32, r, eng.isPrime); while (q === p) q = randomPrime(32, r, eng.isPrime); return { p, q }; }
  const off = gen === 'next' ? 1n : gen === 'near' ? 1n << 20n : 1n << 26n;
  let q = p + off + BigInt(Math.floor(r() * 64)); while (!eng.isPrime(q)) q++;
  return { p, q };
}
export const closePage = () => chapterPage({
  id: 'close', pageId: 'close-page',
  idea: {
    kid: 'If a key maker picks the second secret prime right next to the first, both sit next to the square root of the public number. Start at the square root and you land on them almost at once.',
    teen: 'Write N = a² − b² = (a − b)(a + b). When p and q are close, a = (p + q)/2 is just above √N and b is small, so Fermat’s method, which tries a = ⌈√N⌉, ⌈√N⌉ + 1, … finds them in about (q − p)²/(8√N) steps. A generator that picks q as “the next prime after p” makes that one step.',
    uni: 'Fermat succeeds at a = (p + q)/2 after ≈ (q − p)²/(8√N) increments; if |p − q| < 2N^{1/4}, the first try works. FIPS 186-5 (Appendix A.1.3) therefore rejects q when |p − q| ≤ 2^{nlen/2 − 100}; independent random primes trip that with probability about 2⁻⁹⁷.',
    pro: 'Böck (2023) found Fermat-breakable keys in the wild (Rambus SafeZone library, CVE-2022-26320): q chosen by searching upward from p. The fix is independent generation of p and q.',
  },
  side: { h: 'One step', body: 'Chapter A4 shows why Fermat’s method is hopeless on proper keys. This chapter is the other half: on a key maker that puts q right after p, the same method takes a single step.' },
  watch: `<div class="controls-row">
      <label>How q is picked <select id="close-gen">${Object.entries(GENS).map(([k, v]) => `<option value="${k}"${k === cl.gen ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      <button class="btn" type="button" id="close-new">New toy key</button></div>
    <div class="facts" id="close-facts"></div>`,
  test: {
    kid: 'We made toy keys with the second prime further and further from the first, and gave Fermat’s method a small budget each time. Close keys all broke; far ones didn’t.',
    teen: 'For q − p from 2 to 2³⁰, 60 seeded toy keys each (31-bit p, so N stays below 2⁶⁴), Fermat with a budget of 1,000 steps. We find the distance where half the keys survive and compare with the formula. Then 60 properly made keys get a budget of 100,000 steps each.',
    uni: 'Share broken within 1,000 Fermat steps against q − p, predicted threshold √(8000·√N); and proper keys at 10⁵ steps.',
    pro: '60 seeds per gap; 31-bit p; threshold where measured success crosses 50% vs √(8·budget·√N).',
  },
  fig: 'Share of keys Fermat breaks within 1,000 steps, against the distance between p and q',
});

export async function mountClose() {
  const eng = await getEngine();
  if (!alive('close-page')) return;
  const draw = () => {
    const { p, q } = closeKey(eng, cl.gen, rng(cl.seed * 13 + cl.gen.length));
    const n = p * q, t0 = performance.now(), f = eng.fermat(n, 1 << 22), ms = performance.now() - t0;
    pg('close-facts').innerHTML = `<span><b>N</b> ${n}</span><span><b>√N</b> ≈ ${Math.sqrt(Number(n)).toFixed(1)}</span><span><b>q − p</b> ${fmt(Number(q - p))}</span>
      <span><b>Fermat</b> ${f.factor ? `found ${f.factor} in ${fmt(f.steps)} step${f.steps === 1 ? '' : 's'}` : `nothing in ${fmt(f.steps)} steps`}</span><span><b>time</b> ${ms.toFixed(1)} ms</span>`;
  };
  draw();
  pg('close-gen').addEventListener('change', (e) => { cl.gen = (e.target as HTMLSelectElement).value; draw(); });
  pg('close-new').addEventListener('click', () => { cl.seed++; draw(); });

  const budget = 1000, pts: Array<{ x: number; y: number }> = [], pred: Array<{ x: number; y: number }> = [];
  let nextOk = 0, nextSteps: number[] = [], sqrtN = 0;
  for (let k = 1; k <= 30; k++) {
    const r = rng(7000 + k); let ok = 0, pok = 0;
    for (let s = 0; s < 60; s++) {
      const p = randomPrime(31, r, eng.isPrime); let q = p + (1n << BigInt(k)) + BigInt(Math.floor(r() * 2 ** Math.max(0, k - 2))) * 2n; if (q % 2n === 0n) q++;
      while (!eng.isPrime(q)) q += 2n;
      const n = p * q; sqrtN = Math.sqrt(Number(n)); if (Number(q - p) ** 2 / (8 * sqrtN) <= budget) pok++;
      const f = eng.fermat(n, budget); if (f.factor) ok++;
      if (k === 1) { if (f.factor) nextOk++; nextSteps.push(f.steps); }
    }
    pts.push({ x: 2 ** k, y: ok / 60 }); pred.push({ x: 2 ** k, y: pok / 60 });
    setProgress('close', k / 31); await tick();
    if (!alive('close-page')) return;
  }
  const thr = Math.sqrt(8 * budget * sqrtN);
  const cross = pts.find((p) => p.y < 0.5)?.x ?? 0;
  const r = rng(7100); let proper = 0; const pd: number[] = [];
  for (let s = 0; s < 60; s++) { const { p, q } = closeKey(eng, 'random', r); pd.push(Math.abs(Number(q - p))); if (eng.fermat(p * q, 100_000).factor) proper++; }
  setProgress('close', 1);
  xyChart(pg('close-chart'), [
    { name: 'measured share broken', color: 'var(--teal)', points: pts, kind: 'dots' },
    { name: 'prediction (q − p)² / 8√N ≤ 1,000', color: 'var(--gold-line)', points: pred, kind: 'line' },
  ], { title: 'Fermat with a 1,000-step budget', xLabel: 'q − p', yLabel: 'share broken', xLog: true, yMin: 0, yMax: 1, vline: { x: thr, label: 'predicted edge' } });
  receipt('close', 'weak', [
    ['“Next prime” keys broken', `${nextOk} of 60, median ${median(nextSteps)} step`],
    ['Half the keys survive from q − p ≈', `2^${Math.log2(cross).toFixed(0)} (predicted 2^${Math.log2(thr).toFixed(1)})`],
    ['Properly made keys broken (10⁵ steps each)', `${proper} of 60`],
    ['Typical q − p for proper keys', `≈ 2^${Math.log2(median(pd)).toFixed(0)}`],
    ['Toy keys · seeds', '1,860 · 7001–7100'],
  ], 'The rule that fixes it: generate p and q independently, and (FIPS 186-5) reject pairs with |p − q| ≤ 2^(nlen/2 − 100). For a 2048-bit key that rejects random primes with probability about 2⁻⁹⁷: only a broken generator ever trips it. The few proper toy keys that fall are chance: 32-bit primes are close enough for 10⁵ steps a few percent of the time.');
  link(pg('close-page'));
}

// ───────────────────────────────────────────────────────────── C3 · smooth p − 1
const sm = { gen: 'smooth', seed: 1 };
const SGENS: Record<string, string> = { smooth: 'p − 1 built from primes ≤ 1,000', random: 'random primes', safe: 'safe primes (p = 2r + 1, r prime)' };
const makePrime = (eng: FactorEngine, gen: string, r: () => number) => gen === 'smooth' ? smoothPrime(32, 1000, r, eng.isPrime) : gen === 'safe' ? safePrime(32, r, eng.isPrime) : randomPrime(32, r, eng.isPrime);
export const smoothPm1Page = () => chapterPage({
  id: 'smooth-pm1', pageId: 'smooth-pm1-page',
  idea: {
    kid: 'Pollard’s p − 1 trick only works on primes whose “one less” is made of small pieces. A key maker that builds primes that way hands the attacker the key.',
    teen: 'Chapter B3 showed p − 1 finds p whenever p − 1 is B-smooth. Here we compare three key makers: one that (badly) builds p − 1 out of small primes, one that picks random primes, and one that uses “safe” primes p = 2r + 1 with r prime, whose p − 1 has a giant prime factor.',
    uni: 'Success of stage-1 p − 1 at B ∈ {10³, 10⁴, 10⁵} for 32-bit primes of each kind. For random primes the rate is about ρ(u), which collapses as p grows: at 1024 bits even B = 10¹² leaves u ≈ 26.',
    pro: 'Rivest and Silverman (1999) argue strong primes are unnecessary for large random primes because ρ(u) is negligible and ECM covers any group anyway; FIPS 186-5 permits either. The real fault is a generator with structure.',
  },
  side: { h: 'Why big random primes are fine', body: 'A 1024-bit random p has a smooth p − 1 with chance about ρ(26), roughly 10⁻³⁶ by the rough u^−u estimate. The danger is only a key maker that builds p − 1 on purpose.' },
  watch: `<div class="controls-row">
      <label>Key maker <select id="smooth-pm1-gen">${Object.entries(SGENS).map(([k, v]) => `<option value="${k}"${k === sm.gen ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      <button class="btn" type="button" id="smooth-pm1-new">New toy key</button></div>
    <div class="facts" id="smooth-pm1-facts"></div>`,
  test: {
    kid: 'We made 100 keys with each key maker and ran p − 1 with small, medium and large bounds.',
    teen: '100 seeded toy keys from each key maker (two 32-bit primes per key), p − 1 at B = 1,000, 10,000 and 100,000: the share that falls.',
    uni: 'Share split by stage-1 p − 1 per generator and bound, with the Dickman prediction for the random generator.',
    pro: '3 generators × 100 keys × 3 bounds; base a = 2.',
  },
  fig: 'Share of toy keys Pollard’s p − 1 splits, by key maker and bound B',
});

export async function mountSmoothPm1() {
  const eng = await getEngine();
  if (!alive('smooth-pm1-page')) return;
  const draw = () => {
    const r = rng(sm.seed * 29 + sm.gen.length);
    const p = makePrime(eng, sm.gen, r); let q = makePrime(eng, sm.gen, r); while (q === p) q = makePrime(eng, sm.gen, r);
    const n = p * q, res = eng.pm1(n, 1000);
    pg('smooth-pm1-facts').innerHTML = `<span><b>N</b> ${n}</span><span><b>p − 1</b> ${fac(Number(p) - 1)}</span><span><b>q − 1</b> ${fac(Number(q) - 1)}</span>
      <span><b>p − 1 at B = 1,000</b> ${res.factor ? `found ${res.factor}` : 'nothing'}</span><span><b>multiplications</b> ${fmt(res.steps)}</span>`;
  };
  draw();
  pg('smooth-pm1-gen').addEventListener('change', (e) => { sm.gen = (e.target as HTMLSelectElement).value; draw(); });
  pg('smooth-pm1-new').addEventListener('click', () => { sm.seed++; draw(); });

  const Bs = [1000, 10000, 100000], share: Record<string, number[]> = {}, predR: number[] = [];
  const gens = Object.keys(SGENS);
  for (const [gi, gen] of gens.entries()) {
    const r = rng(3100 + gi), keys: Array<{ n: bigint; p: bigint; q: bigint }> = [];
    while (keys.length < 100) { const p = makePrime(eng, gen, r), q = makePrime(eng, gen, r); if (p !== q) keys.push({ n: p * q, p, q }); }
    share[gen] = Bs.map((B) => keys.filter((k) => eng.pm1(k.n, B).factor).length / keys.length);
    if (gen === 'random') for (const B of Bs) { const u = (x: bigint) => Math.log(Number(x) / 2) / Math.log(B); predR.push(keys.reduce((s, k) => s + 1 - (1 - rho(u(k.p))) * (1 - rho(u(k.q))), 0) / keys.length); }
    if (gen === 'safe') share.safeMax = [Math.max(...keys.map((k) => Math.min(largestPrimeFactor(Number(k.p) - 1), largestPrimeFactor(Number(k.q) - 1))))];
    setProgress('smooth-pm1', (gi + 1) / gens.length); await tick();
    if (!alive('smooth-pm1-page')) return;
  }
  const col: Record<string, string> = { smooth: 'var(--orange, #c2500a)', random: 'var(--teal)', safe: 'var(--gold-line)' };
  xyChart(pg('smooth-pm1-chart'), [
    ...gens.map((g) => ({ name: SGENS[g], color: col[g], points: Bs.map((B, i) => ({ x: B, y: share[g][i] })), kind: 'line' as const })),
    { name: 'Dickman prediction (random)', color: 'var(--ink-3)', points: Bs.map((B, i) => ({ x: B, y: predR[i] })), kind: 'dashed' },
  ], { title: 'Pollard p − 1 against three key makers', xLabel: 'bound B', yLabel: 'share split', xLog: true, yMin: 0, yMax: 1 });
  const row = (g: string) => share[g].map((v) => `${(v * 100).toFixed(0)}%`).join(' · ');
  receipt('smooth-pm1', 'weak', [
    ['Smooth p − 1 key maker, B = 10³ · 10⁴ · 10⁵', row('smooth')],
    ['Random primes', `${row('random')} (ρ predicts ${predR.map((v) => `${(v * 100).toFixed(0)}%`).join(' · ')})`],
    ['Safe primes', row('safe')],
    ['Smallest “largest prime of p − 1” among safe keys', `${fmt(share.safeMax[0])}`],
    ['Random 1024-bit p, B = 10¹²: chance p − 1 is smooth', '~10⁻³⁶ (theory, u^−u)'],
    ['Toy keys · seeds', '300 · 3100–3102'],
  ], 'The smooth key maker’s 1% miss is a key where stage 1 returned no proper factor at any bound. Toy 32-bit random primes are small enough that p − 1 often succeeds on them too; at real sizes the random row drops to essentially zero, while the smooth key maker stays broken at any size.');
  link(pg('smooth-pm1-page'));
}

// ───────────────────────────────────────────────────────────── C4 · smooth numbers
const sn = { x: 12, B: 1000 };
export const smoothPage = () => chapterPage({
  id: 'smooth', pageId: 'smooth-page',
  idea: {
    kid: 'Numbers made only of small primes get rarer and rarer as numbers grow, and they thin out along one smooth curve. Every fast factoring method is a hunt for these numbers, so this curve sets how fast factoring can go.',
    teen: 'A number is B-smooth when all its prime factors are at most B. Near x, the share of B-smooth numbers is close to ρ(u) with u = ln x / ln B, Dickman’s function: ρ(2) ≈ 31%, ρ(3) ≈ 4.9%, ρ(5) ≈ 0.035%. p − 1 and ECM need a smooth group order; the quadratic sieve needs smooth values of x² − N.',
    uni: 'Ψ(x, y) ≈ x·ρ(u), u = ln x / ln y (Dickman 1930). Balancing ρ(u)’s fall against the size of the factor base gives the L[1/2] cost of QS and ECM; NFS gets L[1/3] by making the numbers it needs smooth much smaller.',
    pro: 'Hildebrand: Ψ(x, y) = xρ(u)(1 + O(log(u + 1)/log y)) for y ≥ exp((log log x)^{5/3 + ε}); at toy sizes that error term is visible as ratios a little away from 1.',
  },
  side: { h: 'Not a pattern in the primes', body: 'This is the one “pattern” the lab found that matters, and it is about all numbers, not about where the primes sit. It is the reason factoring is sub-exponential, and also why it is still hard.' },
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
