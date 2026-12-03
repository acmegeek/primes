import { CHAPTERS, VERDICTS, type Half } from '../chapters';
import { lv } from '../text';
import { ETHICS, PRIMES_URL, halfSection } from './common';
import { rhoLayout } from '../rho-geom';

/** The hero figure: a ρ with a tail of 6 and a cycle of 18 (the shape every rho walk takes mod p),
 *  drawn as an engraving. Our own figure, generated from the same geometry as the B2 chapter. */
function heroFigure(mu = 6, lambda = 18): string {
  const L = rhoLayout(mu, lambda, 420);
  const n = mu + lambda;
  const edges = Array.from({ length: n }, (_, i) => { const j = i + 1 < n ? i + 1 : mu; return `<line class="h-edge" x1="${L.x[i]}" y1="${L.y[i]}" x2="${L.x[j]}" y2="${L.y[j]}"/>`; }).join('');
  const nodes = Array.from({ length: n }, (_, i) => `<circle class="h-node${i === mu ? ' join' : i > mu ? ' cyc' : ''}" cx="${L.x[i]}" cy="${L.y[i]}" r="${L.r * 0.8}"/>`).join('');
  return `<figure class="hero-fig" aria-hidden="true"><svg viewBox="0 0 ${L.width} ${L.height}">${edges}${nodes}</svg>
    <figcaption>Fig. 0 · Pollard’s rho. Square, add one, repeat: seen through a hidden prime the walk must loop, and the loop gives the prime away.</figcaption></figure>`;
}

export function homePage(): string {
  const live = CHAPTERS.filter((c) => c.status === 'live').length;
  return `<article class="lab-page">
    <div class="hero">
      <div>
      <p class="eyebrow">factoringlab.dev</p>
      <h2>Receipts for <em>factoring</em> ideas</h2>
      ${lv({
        kid: 'People keep finding “secret patterns” in prime numbers that might crack the codes that keep the internet safe. Here we test them honestly, show the tricks that really work, and show how fast each one runs out of steam.',
        teen: 'Every few months someone finds a “pattern in the primes” that might break RSA. This lab tests those ideas with a fixed test and a control, shows the methods that really factor numbers, and measures how fast each one stops working.',
        uni: 'A graveyard of prime-pattern and factoring claims, each with a pre-set test, baseline, positive control and receipt; the classical factoring methods with measured scaling; and weak-key failures on toy moduli.',
        pro: 'Pre-registered nulls for prime-pattern claims, measured scaling exponents for classical factoring on toy inputs, and defence-oriented weak-key demonstrations. All computation is client-side WebAssembly.',
      }, 'p', 'lede')}
      <p class="hero-actions"><a class="btn primary" href="${PRIMES_URL}">Start with the primes pattern (A1)</a>
        <a class="btn" href="#/methods/rho">Watch Pollard’s rho</a></p>
      </div>
      ${heroFigure()}
    </div>
    <div class="tally" aria-label="Tally">
      <div><strong>${CHAPTERS.length}</strong><span>chapters planned</span></div>
      <div><strong>${live}</strong><span>live now</span></div>
      <div><strong>0</strong><span>patterns that beat the sieve</span></div>
      <div><strong>½</strong><span>rho’s measured scaling exponent</span></div>
    </div>
    ${ETHICS}
    <h3>How ideas die</h3>
    <p class="hint no-terms">Like <a href="https://overfit.bot" target="_blank" rel="noopener">overfit.bot</a>’s strategy graveyard, every chapter ends in one of these verdicts.</p>
    <ul class="verdict-legend">${Object.entries(VERDICTS).map(([k, v]) => `<li><span class="fate fate-${k}">${v.label}</span> ${v.blurb}</li>`).join('')}</ul>
    <div class="halves">${(['A', 'B', 'C'] as Half[]).map((h) => halfSection(h)).join('')}</div>
  </article>`;
}

export function sectionPage(h: Half): string {
  return `<article class="lab-page">${halfSection(h, 'h2')}${h === 'C' ? ETHICS : ''}</article>`;
}
