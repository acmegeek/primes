/** Inspector panel: explains the hovered/pinned cell and factorises any number in it. */
import type { Engine } from '../engine';
import type { NumberInfo } from '../worker';
import type { Scene } from '../types';
import { isPrimeBig } from '../math/factor';
import { eulerPhi, factorSmall, formatFactorization, superscript } from '../math/ntheory';

export interface InspectorTarget { scene: Scene | null; index: number; pinned: boolean; mirror: number; number: bigint | null }
export interface InspectorActions { engine: Engine; pinMirror: (i: number) => void; selectNumber: (n: bigint) => void; unpin: () => void }

const MAX_LIST = 400;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const fmt = (n: bigint | number) => { const s = n.toString(); return s.length <= 15 ? Number(s).toLocaleString() : s; };

let lastKey = '';
let numberSeq = 0;
const infoCache = new Map<string, NumberInfo>();

export function renderInspector(el: HTMLElement, t: InspectorTarget, act: InspectorActions) {
  const s = t.scene;
  const key = `${s?.stats.maxNumber}|${s?.params.layout}|${t.index}|${t.pinned}|${t.number}|${t.mirror}`;
  if (key === lastKey) return;
  lastKey = key;
  if (!s || t.index < 0) {
    el.innerHTML = `<p class="empty">Hover a ${s?.family === 'numbers' ? 'mark' : 'cell'} to see what it holds. Click to pin it and list its numbers. Keyboard: focus the picture, then use the arrow keys.</p>` +
      (s ? summary(s) : '');
    return;
  }
  const i = t.index;
  const start = BigInt(s.params.start);
  const first = start + BigInt(s.offset[i]);
  const parts: string[] = [];
  if (t.pinned) parts.push(`<p class="pinned-note">Pinned · <button type="button" class="linkish" data-act="unpin">unpin (Esc)</button></p>`);

  if (s.family === 'ppr') {
    const y = s.row[i], x = s.col[i], D = s.perCell, r = s.residue[i], g = s.g[i], c = s.primes[i];
    const last = first + BigInt(y) * BigInt(D - 1);
    parts.push(`<h3>Row y = ${y}, cell x = ${x}</h3>`);
    parts.push(`<dl class="kv">
      <dt>Numbers</dt><dd>${fmt(first)}, ${fmt(first + BigInt(y))}, … ${fmt(last)}<br>(${D} numbers, step ${y})</dd>
      <dt>Remainder</dt><dd>r = ${r} (mod ${y})</dd>
      <dt>gcd(r, y)</dt><dd>${g}${g > 1 ? ` = ${formatFactorization(factorSmall(g))}` : ''}</dd>
      <dt>Primes</dt><dd>${c} of ${D} (${((100 * c) / D).toFixed(1)}%)</dd>
      <dt>Model</dt><dd>${g > 1 ? 'structurally 0' : `${s.expected[i].toFixed(1)} expected · z = ${((c - s.expected[i]) / Math.sqrt(Math.max(1e-9, s.expected[i]))).toFixed(2)}`}</dd>
    </dl>`);
    if (g > 1) {
      parts.push(`<div class="verdict dead">Every number here ≡ ${r} (mod ${y}), so all are divisible by ${g === s.spf[i] ? g : `${s.spf[i]} (and by ${g})`}. ${c === 0 ? 'That is why the cell is blank.' : `Only the prime ${s.spf[i]} itself can appear (tiny numbers at the top).`}</div>`);
    } else {
      const ratio = y / eulerPhi(y);
      parts.push(`<div class="verdict">Coprime to ${y}: primes are allowed. Only ${eulerPhi(y)} of ${y} columns in this row are, so each gets ${ratio.toFixed(2)}× the average share (y/φ(y)).${c === 0 ? ' This one drew zero primes by chance.' : ''}</div>`);
    }
    if (t.mirror >= 0) {
      const m = t.mirror;
      parts.push(`<p>Mirror partner (r ↔ ${y} − r): <button type="button" class="linkish" data-act="mirror">cell x = ${s.col[m]}, r = ${s.residue[m]}</button> with ${s.primes[m]} primes ${s.g[m] === g ? '(same gcd ✓)' : ''}.</p>`);
    } else if (r === 0) {
      parts.push(`<p class="hint">r = 0 is its own mirror class, so this cell has no partner. That breaks the symmetry on the right edge.</p>`);
    }
    if (t.pinned) {
      const nums: string[] = [];
      const count = Math.min(D, MAX_LIST);
      const prime = primesInCell(s, i, count);
      for (let k = 0; k < count; k++) {
        const n = first + BigInt(y) * BigInt(k);
        nums.push(`<button type="button" class="num${prime[k] ? ' p' : ''}" data-n="${n}" aria-pressed="${t.number === n}">${fmt(n)}</button>`);
      }
      parts.push(`<h3>Numbers in this cell</h3><p class="hint">Highlighted = prime. Click any number to factorise it.${D > MAX_LIST ? ` Showing the first ${MAX_LIST} of ${D}.` : ''}</p><div class="numbers">${nums.join('')}</div>`);
    }
  } else {
    const m = s.modulus[i];
    parts.push(`<h3>${fmt(first)}</h3>`);
    parts.push(`<dl class="kv"><dt>Position</dt><dd>#${i.toLocaleString()} in the window</dd><dt>n mod ${m}</dt><dd>${s.residue[i]} (gcd ${s.g[i]})</dd><dt>Prime?</dt><dd>${s.primes[i] ? '<span class="pill prime">prime</span>' : 'composite'}</dd></dl>`);
  }
  const numberToShow = t.number ?? (s.family === 'numbers' ? first : null);
  if (numberToShow !== null) parts.push(`<div class="numcard" id="numcard">Factorising ${esc(fmt(numberToShow))}…</div>`);
  el.innerHTML = parts.join('');

  el.querySelector('[data-act=unpin]')?.addEventListener('click', act.unpin);
  el.querySelector('[data-act=mirror]')?.addEventListener('click', () => act.pinMirror(t.mirror));
  for (const b of el.querySelectorAll<HTMLButtonElement>('.num')) b.addEventListener('click', () => act.selectNumber(BigInt(b.dataset.n!)));
  if (numberToShow !== null) loadNumber(el, numberToShow, act.engine);
}

function primesInCell(s: Scene, i: number, count: number): Uint8Array {
  // Primality for the listed numbers is recomputed cheaply here (they are already sieved in the worker, but
  // we only keep per-cell counts to save memory). Deterministic Miller–Rabin is fast for this many numbers.
  const out = new Uint8Array(count);
  const start = BigInt(s.params.start) + BigInt(s.offset[i]);
  const step = BigInt(s.stride[i]);
  for (let k = 0; k < count; k++) out[k] = isPrimeQuick(start + step * BigInt(k)) ? 1 : 0;
  return out;
}

function isPrimeQuick(n: bigint) { return isPrimeBig(n).prime; }

function loadNumber(el: HTMLElement, n: bigint, engine: Engine) {
  const card = el.querySelector('#numcard') as HTMLElement | null;
  if (!card) return;
  const k = n.toString();
  const hit = infoCache.get(k);
  if (hit) { card.innerHTML = numberCard(hit); return; }
  const seq = ++numberSeq;
  engine.inspect(n).then((info) => {
    infoCache.set(k, info);
    if (infoCache.size > 500) infoCache.delete(infoCache.keys().next().value!);
    if (seq !== numberSeq) return;
    const c = el.querySelector('#numcard') as HTMLElement | null;
    if (c) c.innerHTML = numberCard(info);
  }).catch((e) => { const c = el.querySelector('#numcard'); if (c) c.textContent = `Could not factorise: ${(e as Error).message}`; });
}

function numberCard(info: NumberInfo): string {
  const n = BigInt(info.n);
  const f = info.factors.map(([p, e]) => `${fmt(BigInt(p))}${e > 1 ? superscript(e) : ''}`).join(' × ');
  const gapPrev = info.prev ? n - BigInt(info.prev) : null;
  const gapNext = BigInt(info.next) - n;
  return `<div class="big">${esc(fmt(n))}</div>
    <p>${info.prime ? `<span class="pill prime">prime</span> ${info.certain ? 'proven (deterministic Miller–Rabin)' : 'probable prime (Miller–Rabin, 25 bases)'}` :
      n < 2n ? 'neither prime nor composite' : `= ${f}${info.unfactored ? ` × <span title="not split within 1.5 s">${esc(fmt(BigInt(info.unfactored)))} (composite, unfactored)</span>` : ''}`}</p>
    <dl class="kv">
      <dt>Previous prime</dt><dd>${info.prev ? `${esc(fmt(BigInt(info.prev)))} (−${gapPrev})` : '—'}</dd>
      <dt>Next prime</dt><dd>${esc(fmt(BigInt(info.next)))} (+${gapNext})</dd>
      <dt>Digits</dt><dd>${info.n.length}</dd>
      <dt>Time</dt><dd>${info.ms.toFixed(1)} ms</dd>
    </dl>`;
}

function summary(s: Scene): string {
  const st = s.stats;
  const blanks = s.family === 'ppr' ? countWhere(s, (i) => s.primes[i] === 0) : 0;
  const explained = s.family === 'ppr' ? countWhere(s, (i) => s.primes[i] === 0 && s.g[i] > 1) : 0;
  return `<h3>This view</h3><dl class="kv">
    <dt>Integers</dt><dd>${st.integers.toLocaleString()} (${esc(fmt(BigInt(s.params.start)))} … ${esc(fmt(BigInt(st.maxNumber)))})</dd>
    <dt>Primes</dt><dd>${st.primes.toLocaleString()}</dd>
    ${s.family === 'ppr' ? `<dt>Blank cells</dt><dd>${blanks.toLocaleString()} of ${s.cells.toLocaleString()}</dd><dt>Explained by gcd</dt><dd>${explained.toLocaleString()} (${blanks ? ((100 * explained) / blanks).toFixed(2) : '100'}%)</dd>` : ''}
    <dt>Primality</dt><dd>${st.method === 'exact' ? 'exact sieve' : 'presieve + Miller–Rabin'}</dd>
  </dl>`;
}

function countWhere(s: Scene, f: (i: number) => boolean) { let c = 0; for (let i = 0; i < s.cells; i++) if (f(i)) c++; return c; }
