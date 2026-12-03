/** A6–A10 (FL-6): the added graveyard chapters. Batch 2 holds A10, the quantum reality check. */
import { alive, chapterPage, fmt, receipt, setProgress, tick, xyChart } from './kit';
import { link } from '../text';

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
