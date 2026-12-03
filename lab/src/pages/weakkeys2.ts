/** C4–C7, weak keys (FL-6): a small private exponent (Wiener), one message to many keys (Håstad) and the common
 *  modulus, known high bits of p (Coppersmith) and ROCA-style structured primes. Toy keys only; BigInt in the page. */
import { getEngine } from '../engine';
import { rng, median, randomPrime } from '../factoring';
import { modpow } from '../methods';
import { bitLen, coppersmithHighBits, orderBig, rocaBreak, rocaFlag, rocaPrime, rocaSubgroup, ROCA_M, ROCA_PRIMES, commonModulus, convergents, factorFromD, hastadBroadcast, iroot, modinv, toyRsa, wienerAttack, wienerBoundBits, wienerKey } from '../toys';
import { link } from '../text';
import { alive, chapterPage, fmt, receipt, setProgress, tick, xyChart } from './kit';

const pg = (id: string) => document.getElementById(id)!;
const pct = (a: number, b: number) => `${((100 * a) / b).toFixed(0)}%`;

// ───────────────────────────────────────────────────────────── C4 · Wiener
const wi = { dBits: 12 as number | 'ordinary', seed: 1 };
export const wienerPage = () => chapterPage({
  id: 'wiener', pageId: 'wiener-page',
  idea: {
    kid: 'Someone picks the secret number that opens the lock too small, so the lock opens fast. But the public numbers carry a faint trace of it, and a fraction trick pulls it out.',
    teen: 'RSA’s secret exponent d satisfies e·d = 1 + k·φ(N), where φ(N) is just a bit smaller than N. So e/N is almost exactly k/d. If d is small enough, k/d is one of the best simple fractions near e/N, and continued fractions list those. Try each one: the right one gives a φ(N) that factors N.',
    uni: 'If d < N^¼/3 (with q < p < 2q), then |e/N − k/d| < 1/(2d²), so k/d is a convergent of e/N. For each convergent with k | (e·d − 1), set φ = (e·d − 1)/k, s = N − φ + 1, and test whether s² − 4N is a perfect square; if so p, q = (s ± √(s² − 4N))/2.',
    pro: 'Wiener (1990). Complexity O(log N) gcd-sized steps. Boneh–Durfee (2000) reach d < N^{0.292} by Coppersmith’s method on the small root of x(A + y) ≡ 1 mod e.',
  },
  side: { h: 'Why anyone chose a small d', body: 'Decryption costs one modular power with exponent d, so a small d is fast, which is tempting on a slow device. The cost is the whole key. Ordinary keys use a fixed small public e = 65537 and let d be as large as φ(N), which this attack cannot touch.' },
  watch: `<div class="controls-row">
      <label>Private exponent d <select id="wiener-bits">${[8, 12, 14, 16, 20, 'ordinary'].map((b) => `<option value="${b}"${b === wi.dBits ? ' selected' : ''}>${b === 'ordinary' ? 'ordinary key (e = 65537)' : `${b} bits`}</option>`).join('')}</select></label>
      <button class="btn" type="button" id="wiener-new">New toy key</button></div>
    <div class="facts" id="wiener-facts"></div>
    <div class="steps-scroll"><table class="steps-table" id="wiener-table"></table></div>
    <p class="hint no-terms">The convergents k/d of e/N, one per row. For each, the guess for φ(N) and the discriminant s² − 4N; the right row has a perfect square.</p>`,
  test: {
    kid: 'We made hundreds of toy keys whose secret number had 8 bits, 10 bits, and so on up to 26. Small ones always fell. Ordinary keys never did. The switch happens close to where the math says it should.',
    teen: '200 seeded toy keys (two 32-bit primes) for each size of d from 8 to 26 bits, and 200 ordinary keys with e = 65537. The share Wiener’s attack breaks, against the proven bound d < N^¼/3.',
    uni: 'Success rate by bit length of d, with the proven bound log₂(N^¼/3) marked; mean convergents tried at a hit against the mean length of the continued fraction of e/N (about 12 ln 2/π² · ln N).',
    pro: 'Seeded keys, p ≠ q 32-bit primes, d uniform in its bit length with gcd(d, φ) = 1, e = d⁻¹ mod φ. The bound is sufficient, not necessary; success decays past it rather than stopping.',
  },
  fig: 'Share of keys Wiener’s attack breaks, by the size of d, with the proven bound',
});

export async function mountWiener() {
  const eng = await getEngine();
  if (!alive('wiener-page')) return;
  const draw = () => {
    const r = rng(7000 + wi.seed);
    const k = wienerKey(r, eng.isPrime, wi.dBits);
    const hit = wienerAttack(k.n, k.e);
    const conv = convergents(k.e, k.n);
    const rows = (hit ? hit.steps : conv.map(([kk, d]) => ({ k: kk, d, phi: null, disc: null, hit: false }))).slice(0, 14);
    pg('wiener-facts').innerHTML = `<span><b>N</b> ${k.n} (${bitLen(k.n)} bits)</span><span><b>e</b> ${k.e}</span><span><b>true d</b> ${bitLen(k.d)} bits</span><span><b>bound</b> d &lt; 2^${wienerBoundBits(k.n).toFixed(1)}</span><span><b>result</b> ${hit ? `broke it: d = ${hit.d}, ${hit.p} × ${hit.q}` : `no convergent works (${conv.length} tried)`}</span>`;
    pg('wiener-table').innerHTML = `<thead><tr><th>k / d</th><th>φ guess</th><th>s² − 4N</th><th></th></tr></thead><tbody>${rows.map((s) =>
      `<tr class="${s.hit ? 'hit' : ''}"><td>${s.k} / ${s.d}</td><td>${s.phi ?? '(k does not divide e·d − 1)'}</td><td>${s.hit ? 'perfect square' : s.disc === null ? '' : s.disc < 0n ? 'negative' : 'not a square'}</td><td>${s.hit ? '✓' : ''}</td></tr>`).join('')}</tbody>${!hit && conv.length > 14 ? `<tfoot><tr><td colspan="4">… ${conv.length - 14} more convergents, none works</td></tr></tfoot>` : ''}`;
  };
  draw();
  pg('wiener-bits').addEventListener('change', (e) => { const v = (e.target as HTMLSelectElement).value; wi.dBits = v === 'ordinary' ? 'ordinary' : Number(v); draw(); });
  pg('wiener-new').addEventListener('click', () => { wi.seed++; draw(); });

  const sizes = [8, 10, 12, 14, 16, 18, 20, 22, 24, 26], N = 200;
  const r = rng(2026);
  const pts: Array<{ x: number; y: number }> = [];
  let below = 0, belowOk = 0, nBits = 0, nKeys = 0, tried: number[] = [], full: number[] = [];
  const past: Record<number, string> = {};
  for (const [i, b] of sizes.entries()) {
    let ok = 0;
    for (let j = 0; j < N; j++) {
      const k = wienerKey(r, eng.isPrime, b);
      const a = wienerAttack(k.n, k.e);
      nBits += bitLen(k.n); nKeys++;
      if (a) { ok++; tried.push(a.steps.length); }
      full.push(convergents(k.e, k.n).length);
      if (b < wienerBoundBits(k.n) - 0.5) { below++; if (a) belowOk++; }
    }
    pts.push({ x: b, y: (100 * ok) / N }); past[b] = pct(ok, N);
    setProgress('wiener', (i + 1) / (sizes.length + 1)); await tick();
    if (!alive('wiener-page')) return;
  }
  let ordinary = 0, ordFull: number[] = [];
  for (let j = 0; j < N; j++) { const k = wienerKey(r, eng.isPrime, 'ordinary'); if (wienerAttack(k.n, k.e)) ordinary++; ordFull.push(convergents(k.e, k.n).length); }
  setProgress('wiener', 1);
  const bound = wienerBoundBits(1n << BigInt(Math.round(nBits / nKeys)));
  xyChart(pg('wiener-chart'), [
    { name: 'share broken', color: 'var(--teal)', points: pts, kind: 'line' },
    { name: 'measured', color: 'var(--teal)', points: pts, kind: 'dots' },
  ], { title: 'Wiener’s attack against the size of d', xLabel: 'bits of the private exponent d', yLabel: '% of keys broken', yMin: 0, yMax: 105, vline: { x: bound, label: `bound N^¼/3 = 2^${bound.toFixed(1)}` } });
  receipt('wiener', 'weak', [
    ['d below the proven bound (< 2^' + bound.toFixed(1) + ')', `${belowOk} of ${below} broken`],
    ['Share broken, d of 14 · 16 · 18 · 20 bits', [14, 16, 18, 20].map((b) => past[b]).join(' · ')],
    ['Share broken, d of 22 · 24 · 26 bits', [22, 24, 26].map((b) => past[b]).join(' · ')],
    ['Ordinary keys (e = 65537, d full size) broken', `${ordinary} of ${N}`],
    ['Convergents tried at a hit · whole expansion (mean)', `${tried.length ? (tried.reduce((a, c) => a + c, 0) / tried.length).toFixed(1) : '–'} · ${(full.reduce((a, c) => a + c, 0) / full.length).toFixed(1)} (theory ${(12 * Math.LN2 / Math.PI ** 2 * Math.log(2 ** (nBits / nKeys))).toFixed(1)})`],
    ['Toy keys · seed', `${fmt(nKeys + N)} · 2026`],
  ], 'Every key below the bound falls, as Wiener proved. The bound is sufficient, not necessary, so some keys with larger d fall too, with the share shrinking as d grows. Boneh and Durfee’s lattice method (cited) reaches d up to N^0.292; it is not run here.');
  void median; void ordFull;
  link(pg('wiener-page'));
}

// ───────────────────────────────────────────────────────────── C5 · Håstad broadcast and the common modulus
const bc = { msg: 'Hi RSA', k: 3, seed: 1 };
const textToBig = (s: string) => [...s].reduce((a, c) => (a << 8n) | BigInt(c.charCodeAt(0) & 255), 0n);
const bigToText = (m: bigint) => { const out: string[] = []; for (let x = m; x > 0n; x >>= 8n) out.unshift(String.fromCharCode(Number(x & 255n))); return out.join(''); };
const printable = (s: string) => s.length > 0 && /^[\x20-\x7e]+$/.test(s);
export const broadcastPage = () => chapterPage({
  id: 'broadcast', pageId: 'broadcast-page',
  idea: {
    kid: 'If you send the same secret note to three friends, each with their own small lock, a snoop who copies all three locked notes can combine them and read it. No lock-picking needed. Two friends sharing one lock is just as bad.',
    teen: 'With public exponent 3, each friend gets c = m³ mod N. If the same m goes to three friends, the Chinese remainder theorem combines the three ciphertexts into m³ mod (N₁N₂N₃). But m is smaller than each N, so m³ is smaller than the product, which means the combined value is m³ itself, and an ordinary cube root gives m. Separately: if two people share one N with exponents that share no factor, the extended Euclid algorithm finds a, b with a·e₁ + b·e₂ = 1, and m = c₁ᵃ·c₂ᵇ mod N.',
    uni: 'Håstad broadcast needs k ≥ e recipients and the same unpadded m; the attack succeeds exactly when mᵉ < ∏Nᵢ. Common modulus (Simmons 1983): gcd(e₁, e₂) = 1 gives m outright, gcd = g gives mᵍ. And whoever holds a pair (e, d) for N can factor N by finding a nontrivial square root of 1 mod N, so a shared modulus is never safe between people who do not trust each other.',
    pro: 'Håstad (1988) extends the broadcast to known polynomial padding aᵢm + bᵢ via lattice reduction (Coppersmith 1997), which is why the fix is randomized padding unknown to the attacker (OAEP), not merely different padding. Factoring from (e, d): write ed − 1 = 2ᵗr, take g, find x = g^{2ⁱr} with x² = 1, x ≠ ±1; each g works with probability ≥ ½.',
  },
  side: { h: 'Why small e is not the problem', body: 'The same message sent to three people with e = 65537 would need 65,537 recipients, so a large e shields against the broadcast attack in practice. The lasting fix is padding: with OAEP every ciphertext hides a different random mask, so the three values are not powers of one message.' },
  watch: `<div class="controls-row">
      <label>Message (up to 6 characters) <input id="broadcast-msg" maxlength="6" value="${bc.msg}"></label>
      <label>Recipients <select id="broadcast-k">${[2, 3, 4].map((k) => `<option value="${k}"${k === bc.k ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
      <button class="btn" type="button" id="broadcast-new">New toy keys</button></div>
    <div class="facts" id="broadcast-facts"></div>
    <div class="steps-scroll"><table class="steps-table" id="broadcast-table"></table></div>
    <p class="hint no-terms">Every recipient has e = 3 and a different 64-bit toy modulus. The snoop sees only the moduli and the ciphertexts.</p>
    <div class="facts" id="broadcast-common"></div>`,
  test: {
    kid: 'We sent 200 secret numbers to groups of 1 to 6 friends and tried to read them. The attack worked exactly when there were at least as many friends as the lock number (3 or 5). Adding random padding stopped it. Sharing one lock and using two different locking numbers gave the secret away every time.',
    teen: '200 seeded 52-bit messages, exponents e = 3 and e = 5, 1 to 6 recipients with different 64-bit moduli. The attack’s outcome is compared with the one-line prediction “mᵉ is smaller than the product of the moduli”. Then: unknown random padding per recipient, the common modulus with exponent pairs (3, 5) and (9, 15), and the owner of one key pair factoring the shared modulus.',
    uni: 'Success rate by k for e ∈ {3, 5}; mismatches with the predicate mᵉ < ∏Nᵢ (expected 0); padding control; common modulus with g = 1 and g = 3; factor-from-d tries against the bound E[tries] ≤ 2.',
    pro: 'Seeds 1980 (broadcast) and 1983 (common modulus). Moduli drawn from a pool of 60 toy keys with gcd(e, φ) = 1 for e ∈ {3, 5, 9, 15}; padding is an unknown byte appended per recipient (not an affine relation, so Håstad’s extension does not apply).',
  },
  fig: 'Share of messages recovered by the broadcast attack, by the number of recipients',
});

export async function mountBroadcast() {
  const eng = await getEngine();
  if (!alive('broadcast-page')) return;
  const draw = () => {
    const msg = ((pg('broadcast-msg') as HTMLInputElement).value || 'Hi').slice(0, 6);
    const m = textToBig(msg), r = rng(100 + bc.seed);
    const keys = Array.from({ length: bc.k }, () => toyRsa(r, eng.isPrime, [3]));
    const cs = keys.map((k) => modpow(m, 3n, k.n));
    const got = hastadBroadcast(cs, keys.map((k) => k.n), 3);
    pg('broadcast-facts').innerHTML = `<span><b>message</b> “${msg}” = ${m}</span><span><b>recipients</b> ${bc.k}</span><span><b>result</b> ${got !== null ? `recovered “${bigToText(got)}”` : `failed: m³ (${bitLen(m ** 3n)} bits) is larger than the product of the moduli (${bitLen(keys.reduce((a, k) => a * k.n, 1n))} bits)`}</span>`;
    pg('broadcast-table').innerHTML = `<thead><tr><th>recipient</th><th>N (public)</th><th>c = m³ mod N</th></tr></thead><tbody>${keys.map((k, i) => `<tr><td>${i + 1}</td><td>${k.n}</td><td>${cs[i]}</td></tr>`).join('')}</tbody>`;
    const ck = toyRsa(r, eng.isPrime, [3, 5]);
    const mm = m % ck.n, c1 = modpow(mm, 3n, ck.n), c2 = modpow(mm, 5n, ck.n);
    const cm = commonModulus(ck.n, 3n, 5n, c1, c2);
    pg('broadcast-common').innerHTML = `<span><b>common modulus</b> N = ${ck.n}, Bob has e = 3, Carol has e = 5, same message</span><span><b>c₁</b> ${c1}</span><span><b>c₂</b> ${c2}</span><span><b>c₁ᵃ·c₂ᵇ</b> ${cm ? `${cm.power} = “${bigToText(cm.power)}”` : 'no inverse'}</span>`;
    void printable;
  };
  draw();
  pg('broadcast-msg').addEventListener('input', draw);
  pg('broadcast-k').addEventListener('change', (e) => { bc.k = Number((e.target as HTMLSelectElement).value); draw(); });
  pg('broadcast-new').addEventListener('click', () => { bc.seed++; draw(); });

  // the test
  const r = rng(1980);
  const pool = Array.from({ length: 60 }, () => toyRsa(r, eng.isPrime, [3, 5, 9, 15]));
  const MSGS = 200;
  const rand52 = () => { let m = 1n << 51n; for (let i = 0; i < 51; i++) if (r() < 0.5) m |= 1n << BigInt(i); return m; };
  const byE: Record<number, Array<{ x: number; y: number }>> = { 3: [], 5: [] };
  const rawTable: Record<number, number[]> = { 3: [], 5: [] };
  let mismatch = 0, total = 0;
  const pick = (k: number) => { const idx = new Set<number>(); while (idx.size < k) idx.add(Math.floor(r() * pool.length)); return [...idx].map((i) => pool[i]); };
  for (const e of [3, 5]) for (let k = 1; k <= 6; k++) {
    let ok = 0;
    for (let i = 0; i < MSGS; i++) {
      const m = rand52(), ks = pick(k);
      const got = hastadBroadcast(ks.map((q) => modpow(m, BigInt(e), q.n)), ks.map((q) => q.n), e);
      const predicted = m ** BigInt(e) < ks.reduce((a, q) => a * q.n, 1n);
      const success = got === m;
      if (success !== predicted) mismatch++;
      total++; if (success) ok++;
    }
    byE[e].push({ x: k, y: (100 * ok) / MSGS }); rawTable[e].push(Math.round((100 * ok) / MSGS));
    setProgress('broadcast', (((e === 3 ? 0 : 6) + k) / 12) * 0.8); await tick();
    if (!alive('broadcast-page')) return;
  }
  // unknown padding per recipient
  let padOk = 0;
  for (let i = 0; i < MSGS; i++) {
    const m = rand52() >> 8n, ks = pick(6);
    const cs = ks.map((q) => modpow((m << 8n) | BigInt(Math.floor(r() * 256)), 3n, q.n));
    const got = hastadBroadcast(cs, ks.map((q) => q.n), 3);
    if (got !== null && (got >> 8n) === m) padOk++;
  }
  // common modulus (seed 1983)
  const r2 = rng(1983);
  let cmOk = 0, cmPow = 0, cmShort = 0, cmWhole = 0;
  for (let i = 0; i < MSGS; i++) {
    const k = pool[Math.floor(r2() * pool.length)];
    let m = 1n << 51n; for (let j = 0; j < 51; j++) if (r2() < 0.5) m |= 1n << BigInt(j);
    const a = commonModulus(k.n, 3n, 5n, modpow(m, 3n, k.n), modpow(m, 5n, k.n));
    if (a && a.power === m) cmOk++;
    const b = commonModulus(k.n, 9n, 15n, modpow(m, 9n, k.n), modpow(m, 15n, k.n));
    if (b && b.g === 3n && b.power === modpow(m, 3n, k.n)) cmPow++;
    if (b && b.power === m) cmWhole++;
    const s = BigInt(Math.floor(r2() * 2 ** 20)) + (1n << 19n);   // 20-bit message: s³ < N
    const c = commonModulus(k.n, 9n, 15n, modpow(s, 9n, k.n), modpow(s, 15n, k.n));
    if (c && iroot(c.power, 3) === s) cmShort++;
  }
  // insider
  const r3 = rng(65537);
  const tries: number[] = [];
  for (let i = 0; i < MSGS; i++) {
    const k = toyRsa(r3, eng.isPrime, [65537]); const d = modinv(65537n, k.phi)!;
    const f = factorFromD(k.n, 65537n, d, r3);
    if (f && (f.factor === k.p || f.factor === k.q)) tries.push(f.tries);
  }
  setProgress('broadcast', 1);
  xyChart(pg('broadcast-chart'), [
    { name: 'e = 3', color: 'var(--teal)', points: byE[3], kind: 'line' },
    { name: 'e = 5', color: 'var(--gold-line)', points: byE[5], kind: 'line' },
    { name: 'e = 3 (points)', color: 'var(--teal)', points: byE[3], kind: 'dots' },
    { name: 'e = 5 (points)', color: 'var(--gold-line)', points: byE[5], kind: 'dots' },
  ], { title: 'Broadcast attack success by recipients', xLabel: 'recipients k', yLabel: '% of 200 messages recovered', yMin: 0, yMax: 105 });
  receipt('broadcast', 'weak', [
    ['e = 3, recipients 1 … 6, share recovered', rawTable[3].map((v) => `${v}%`).join(' · ')],
    ['e = 5, recipients 1 … 6, share recovered', rawTable[5].map((v) => `${v}%`).join(' · ')],
    ['Outcomes that disagree with “mᵉ < ∏N”', `${mismatch} of ${total}`],
    ['Unknown random padding per recipient (e = 3, 6 recipients)', `${padOk} of ${MSGS} recovered`],
    ['Common modulus, e = 3 and 5 (gcd 1): message recovered', `${cmOk} of ${MSGS}`],
    ['Common modulus, e = 9 and 15 (gcd 3): m³ mod N · whole 52-bit m · short 20-bit m', `${cmPow} · ${cmWhole} · ${cmShort} of ${MSGS}`],
    ['Owner of (e, d) factors N: random bases tried (mean · max), theory ≤ 2', `${(tries.reduce((a, c) => a + c, 0) / tries.length).toFixed(2)} · ${Math.max(...tries)} (${tries.length} of ${MSGS} factored)`],
    ['Seeds', '1980 · 1983 · 65537'],
  ], 'The attack works exactly when the numbers allow it (no disagreement with the prediction). Padding that is unknown and different per recipient defeats it; padding that is known and affine (aᵢm + bᵢ) does not, by Håstad’s extension, which needs lattice reduction (see C6). With gcd 3 the common modulus yields only m³ mod N unless the message is short.');
  void median; void fmt;
  link(pg('broadcast-page'));
}

// ───────────────────────────────────────────────────────────── C6 · Coppersmith: known high bits of p
const cs = { u: 12, seed: 1 };
export const coppersmithPage = () => chapterPage({
  id: 'coppersmith', pageId: 'coppersmith-page',
  idea: {
    kid: 'If someone leaks the first half of the secret prime’s digits, the rest can be worked out. A clever piece of math turns “almost know p” into “know p”.',
    teen: 'Suppose you know the top bits of p and only the low u bits are missing. Then p = a + x with a known and x small. Coppersmith’s trick builds a table of polynomials that all vanish at x modulo a power of p, uses a lattice-shortening algorithm (LLL) to find a combination with tiny coefficients, and then that polynomial vanishes at x over the plain integers, where roots are easy to find.',
    uni: 'f(x) = x + a has a root x₀ < X = 2ᵘ modulo a divisor p ≥ N^β of N. Howgrave-Graham’s lattice: rows N^{m−i}·f(xX)ⁱ for i < m and (xX)ʲ·f(xX)^m for j ≤ t, so every lattice polynomial vanishes at x₀ mod p^m. If the shortest LLL vector has norm < p^m/√dim, then h(x₀) = 0 over ℤ. Result: x₀ is found when X < N^{β²}, so for β = ½ the top half of p minus a little (N^{¼} = ½ of p’s bits).',
    pro: 'Coppersmith (1996) for factoring with half the high bits; Howgrave-Graham (1997) for the simpler lattice used here; May (2007) and the survey literature on the bounds. This page runs integral LLL on BigInt (exact arithmetic) with dimension 9 (m = 4, t = 4); finite dimension loses a few bits against the N^{¼} limit, and the receipt shows how many. Roots are found by sign changes of h on a grid, then bisection.',
  },
  side: { h: 'No shortcut at toy size', body: 'At 32-bit primes, trying all 2ᵘ possible low parts directly takes about as long as the lattice does, so nothing here is faster than brute force. The point is the shape of the limit: leaking about half the bits of p is fatal at any size, and at 1024 bits brute force is hopeless while the lattice still takes seconds.' },
  watch: `<div class="controls-row"><label>Unknown low bits of p <select id="coppersmith-u">${[8, 10, 12, 14, 16, 18].map((u) => `<option value="${u}"${u === cs.u ? ' selected' : ''}>${u} of 32</option>`).join('')}</select></label>
      <button class="btn" type="button" id="coppersmith-new">New toy key</button></div>
    <div class="facts" id="coppersmith-facts"></div>
    <p class="hint no-terms">LLL runs in your browser on exact integers (dimension 9). “Known part” is p with its low bits set to zero.</p>`,
  test: {
    kid: 'We leaked more and more of the bottom of p and counted how often the trick still finds it. It works up to a limit near half the bits, then stops.',
    teen: 'Twelve keys at each size of the hidden part. Success share against the number of unknown bits, with the limit the lattice condition predicts.',
    uni: 'Seed 1996, 32-bit p and q (N of 64 bits), lattice m = 4, t = 4 (dimension 9). Predicted limit: from X^{(dim−1)/2}·N^{m(m+1)/(2·dim)} < p^m/√dim, the largest u for which the shortest lattice vector is guaranteed short enough.',
    pro: 'The measured limit can sit above the predicted one, because LLL often does better than its guarantee, and below the asymptote N^{¼} = 16 bits because dimension 9 is finite. Median LLL time is in milliseconds; brute force at the same u is 2ᵘ gcd tests.',
  },
  fig: 'Share of toy keys where the lattice recovers p, against the number of unknown low bits of p',
});

export async function mountCoppersmith() {
  const eng = await getEngine();
  if (!alive('coppersmith-page')) return;
  const mk = (r: () => number, u: number) => {
    let p = randomPrime(32, r, eng.isPrime), q = randomPrime(32, r, eng.isPrime); while (q === p) q = randomPrime(32, r, eng.isPrime);
    return { p, q, N: p * q, a: (p >> BigInt(u)) << BigInt(u) };
  };
  const draw = () => {
    const r = rng(1996 + cs.seed * 101), k = mk(r, cs.u), t0 = performance.now(), res = coppersmithHighBits(k.N, k.a, cs.u), ms = performance.now() - t0;
    pg('coppersmith-facts').innerHTML = `<span><b>N</b> ${k.N}</span><span><b>known part of p</b> ${k.a} (low ${cs.u} bits zeroed)</span><span><b>lattice</b> dimension ${res.dim}, ${ms.toFixed(0)} ms</span>
      <span><b>result</b> ${res.p ? `p = ${res.p}${res.p === k.p ? ' ✓' : ' (wrong)'}, q = ${k.N / res.p}` : 'no root found: too many unknown bits for this lattice'}</span><span><b>brute force would try</b> up to ${fmt(2 ** cs.u)} candidates</span>`;
  };
  draw();
  pg('coppersmith-u').addEventListener('change', (e) => { cs.u = +(e.target as HTMLSelectElement).value; draw(); });
  pg('coppersmith-new').addEventListener('click', () => { cs.seed++; draw(); });
  const r = rng(1996), US = [8, 10, 12, 14, 16, 18], K = 12, share: Array<{ x: number; y: number }> = [], times: number[] = []; let bound = 0;
  for (const [i, u] of US.entries()) {
    let ok = 0;
    for (let j = 0; j < K; j++) { const k = mk(r, u), t0 = performance.now(), res = coppersmithHighBits(k.N, k.a, u); times.push(performance.now() - t0); bound += res.bound; if (res.p === k.p) ok++; }
    share.push({ x: u, y: ok / K }); setProgress('coppersmith', (i + 1) / US.length); await tick(); if (!alive('coppersmith-page')) return;
  }
  bound /= US.length * K;
  xyChart(pg('coppersmith-chart'), [{ name: 'share recovered', color: 'var(--teal)', points: share, kind: 'dots' }, { name: 'share recovered (line)', color: 'var(--teal)', points: share, kind: 'line' }],
    { title: 'Coppersmith: success against unknown bits of p', xLabel: 'unknown low bits of p (of 32)', yLabel: 'share of keys recovered', yMin: 0, yMax: 1.05, vline: { x: bound, label: `predicted limit ${bound.toFixed(1)} bits` } });
  const at = (u: number) => `${(share.find((s) => s.x === u)!.y * 100).toFixed(0)}%`;
  const limit = Math.max(...share.filter((s) => s.y >= 0.9).map((s) => s.x), 0);
  receipt('coppersmith', 'weak', [
    ['Recovered with 8 · 10 · 12 · 14 unknown bits (of 32)', `${at(8)} · ${at(10)} · ${at(12)} · ${at(14)}`],
    ['Recovered with 16 · 18 unknown bits', `${at(16)} · ${at(18)}`],
    ['Largest tested size recovered at least 90% of the time', `${limit} bits`],
    ['Predicted limit from the lattice condition (dimension 9, p ≈ N^½) · asymptote N^¼', `${bound.toFixed(1)} bits · 16 bits`],
    ['Median time per lattice reduction (exact BigInt LLL)', `${median(times).toFixed(0)} ms`],
    ['Brute force at the largest recovered size', `${fmt(2 ** limit)} candidates, each one gcd`],
    ['Keys per size · seed', `${K} · 1996`],
  ], 'The lattice works up to about the predicted limit and fails past it. At this toy size brute force is just as fast, so this is a demonstration of the limit and not of a speedup; the lattice’s advantage appears at sizes where 2ᵘ is out of reach. Dimension 9 is small; larger dimensions approach the N^¼ limit.');
  link(pg('coppersmith-page'));
}

// ───────────────────────────────────────────────────────────── C7 · ROCA-style structured primes
const ro = { kind: 'roca' as 'roca' | 'random', seed: 1 };
const lcm = (a: number, b: number): number => { const g = (x: number, y: number): number => (y ? g(y, x % y) : x); return (a * b) / g(a, b); };
const ROCA_ORD = ROCA_PRIMES.map((l) => orderBig(65537, l)).reduce(lcm, 1);
export const rocaPage = () => chapterPage({
  id: 'roca', pageId: 'roca-page',
  idea: {
    kid: 'A faulty chip made secret primes with a hidden pattern. The pattern made them easy to recognize from the public number alone, and much easier to find than a random prime.',
    teen: 'The 2017 ROCA flaw made primes of the form p = k·M + (65537ᵃ mod M), where M is a product of the first small primes. Then p mod every small prime lies in a tiny subgroup, and so does N = p·q. A public check spots it, and the number of possible primes shrinks from billions to a short list.',
    uni: 'Fingerprint: for each small prime ℓ dividing M, N mod ℓ ∈ ⟨65537⟩ ≤ (ℤ/ℓ)×. A random N passes with probability ∏|⟨65537⟩_ℓ|/(ℓ − 1); a ROCA key always passes. Break: p is determined by (k, a), so search over a < ord_M(65537) and the few k that give the right size. This toy uses M = 2·3·5·…·19 = 9,699,690 and 32-bit primes.',
    pro: 'Nemec, Sýs, Švenda, Klinec and Matyáš (CCS 2017). Real ROCA used M up to the primorial of 39 to 126 primes (512-bit and larger M) for 512 to 2048-bit keys; the attack there combines the subgroup structure with Coppersmith’s method and a Pohlig–Hellman discrete log, not the direct search used at this toy size. Detection is cheap at any size.',
  },
  side: { h: 'What is toy here', body: 'The real flaw sat in firmware that generated 1024- and 2048-bit keys, and the published attack needed core-years of computing for the larger keys. This toy keeps the structure and shrinks the sizes so the whole pipeline (flag, then break) runs in your browser. The search space it breaks is small because M is small.' },
  watch: `<div class="controls-row"><label>Key maker <select id="roca-kind"><option value="roca">ROCA-style structured primes</option><option value="random">ordinary random primes</option></select></label>
      <button class="btn" type="button" id="roca-new">New toy key</button></div>
    <div class="facts" id="roca-facts"></div>
    <p class="hint no-terms">Each check asks whether N mod ℓ lies in the powers of 65537 modulo ℓ.</p>`,
  test: {
    kid: 'We made structured keys and ordinary ones. The check flags every structured key, hardly any ordinary key, and the structured ones break fast.',
    teen: 'Share flagged among structured keys, false alarms among ordinary keys against theory, and the work to break a structured key against ordinary trial division.',
    uni: 'Seed 2017. 300 structured keys, 3,000 ordinary keys (two 32-bit primes). Theory for false alarms: ∏|H_ℓ|/(ℓ − 1) over ℓ ∈ {3, …, 19}. Break: tests of p = k·M + 65537ᵃ mod M until N is divided, against the roughly ⅓ of the 32-bit primes that trial division expects to try before the smaller factor.',
    pro: 'ord_M(65537) = lcm of the orders mod each ℓ. The structured 32-bit primes are counted exactly by testing all (a, k) pairs, and compared with the known prime counts π(2³²) − π(2³¹).',
  },
  fig: 'Tests needed to break each structured toy key, one dot per key, against the number of primes ordinary trial division would try',
});

export async function mountRoca() {
  const eng = await getEngine();
  if (!alive('roca-page')) return;
  const mkKey = (kind: string, r: () => number) => {
    let p: bigint, q: bigint;
    do { p = kind === 'roca' ? rocaPrime(r, eng.isPrime, ROCA_ORD) : randomPrime(32, r, eng.isPrime); q = kind === 'roca' ? rocaPrime(r, eng.isPrime, ROCA_ORD) : randomPrime(32, r, eng.isPrime); } while (p === q);
    return { p, q, N: p * q };
  };
  const draw = () => {
    const r = rng(2017 + 131 * ro.seed), k = mkKey(ro.kind, r);
    const marks = ROCA_PRIMES.map((l) => { const res = Number(k.N % BigInt(l)), ok = rocaSubgroup(l).has(res); return `${ok ? '✓' : '✗'} N mod ${l} = ${res} (${ok ? 'in' : 'not in'} {${[...rocaSubgroup(l)].sort((a, b) => a - b).join(', ')}})`; });
    const flagged = rocaFlag(k.N), br = flagged ? rocaBreak(k.N, ROCA_ORD) : null;
    pg('roca-facts').innerHTML = `<span><b>N</b> ${k.N}</span><span><b>fingerprint</b> ${flagged ? 'FLAGGED: matches the structure' : 'not flagged'}</span>${marks.map((m) => `<span>${m}</span>`).join('')}
      <span><b>search</b> ${br ? `p = ${br.p} after ${fmt(br.tests)} tests` : flagged ? 'flagged, but not in the structured space' : 'not attempted (not flagged)'}</span>`;
  };
  draw();
  pg('roca-kind').addEventListener('change', (e) => { ro.kind = (e.target as HTMLSelectElement).value as 'roca' | 'random'; draw(); });
  pg('roca-new').addEventListener('click', () => { ro.seed++; draw(); });
  const r = rng(2017), NR = 300, NO = 3000;
  let flagged = 0; const tests: number[] = []; let broken = 0;
  for (let i = 0; i < NR; i++) {
    const k = mkKey('roca', r); if (rocaFlag(k.N)) flagged++;
    if (i < 24) { const b = rocaBreak(k.N, ROCA_ORD); if (b && (b.p === k.p || b.p === k.q)) { broken++; tests.push(b.tests); } }
    if (i % 30 === 29) { setProgress('roca', 0.5 * (i + 1) / NR); await tick(); if (!alive('roca-page')) return; }
  }
  let fp = 0; for (let i = 0; i < NO; i++) { if (rocaFlag(mkKey('random', r).N)) fp++; if (i % 500 === 499) { setProgress('roca', 0.5 + 0.4 * (i + 1) / NO); await tick(); } }
  const theory = ROCA_PRIMES.reduce((a, l) => a * rocaSubgroup(l).size / (l - 1), 1);
  const PI32 = 203280221, PI31 = 105097565, allPrimes = PI32 - PI31;   // known prime counts
  // the structured space: every (a, k) that gives a prime of 32 bits
  const structured = new Set<bigint>();
  let cc = 1n;
  for (let a = 1; a <= ROCA_ORD; a++) { cc = (cc * 65537n) % BigInt(ROCA_M); const c = cc; for (let k = 221; k < 442; k++) { const p = BigInt(k) * BigInt(ROCA_M) + c; if (p >= 1n << 31n && p < 1n << 32n && eng.isPrime(p)) structured.add(p); } }
  xyChart(pg('roca-chart'), [{ name: 'tests to break (structured search)', color: 'var(--teal)', points: tests.map((v, i) => ({ x: i + 1, y: v })), kind: 'dots' }, { name: 'primes trial division would try (expected)', color: 'var(--gold-line)', kind: 'line', points: [{ x: 1, y: allPrimes / 3 }, { x: Math.max(2, tests.length), y: allPrimes / 3 }] }],
    { title: 'Breaking structured keys against trial division', xLabel: 'key', yLabel: 'tests', yLog: true });
  receipt('roca', 'weak', [
    ['Structured keys flagged by the fingerprint', `${flagged} of ${NR}`],
    ['Ordinary keys flagged (false alarms): measured · theory ∏|H|/(ℓ − 1)', `${fp} of ${fmt(NO)} (${(100 * fp / NO).toFixed(2)}%) · ${(theory * 100).toFixed(2)}%`],
    ['Structured keys broken by searching (a, k)', `${broken} of 24`],
    ['Tests to break: mean · max (trial division expects about ⅓ of the 98 million 32-bit primes)', `${fmt(Math.round(tests.reduce((s, v) => s + v, 0) / Math.max(1, tests.length)))} · ${fmt(Math.max(...tests))}`],
    ['Possible structured 32-bit primes · all 32-bit primes (π(2³²) − π(2³¹))', `${fmt(structured.size)} · ${fmt(allPrimes)} (about ${fmt(Math.round(allPrimes / Math.max(1, structured.size)))} times fewer)`],
    ['ord_M(65537) for M = 9,699,690', fmt(ROCA_ORD)],
    ['Keys · seed', `${NR} + ${fmt(NO)} · 2017`],
  ], 'At this toy size the “break” is a direct search of a short list, and the check’s false alarm rate is large because M is small (real ROCA used a much bigger M, making false alarms vanishingly rare and the search a hard but feasible computation with Coppersmith and discrete logs, which are not run here). What carries over is the shape: structure in how primes are made shows up in the public number.');
  link(pg('roca-page'));
}
