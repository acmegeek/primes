import { lv } from '../text';
import { ETHICS, PRIMES_URL } from './common';

export function aboutPage(): string {
  return `<article class="lab-page">
    <p class="eyebrow">About</p>
    <h2>How this lab works</h2>
    ${lv({
      kid: 'Every test runs in your own browser. We decide the test before we run it, we include a check that would catch a real effect, and we show the numbers.',
      teen: 'Each chapter fixes its test in advance, compares against the simplest honest baseline (usually “skip the multiples of small primes”), and includes a control that proves the test could have found an effect. The numbers in each receipt are measured live in your browser.',
      uni: 'Tests are fixed before running, compared with a sieve or chance baseline, and paired with a positive control. Receipts are recomputed client-side in Rust/WebAssembly from fixed seeds, so they are reproducible.',
      pro: 'Pre-registered protocol per chapter, baseline plus positive control with stated power, seeded client-side WASM recomputation. Finite-range experiments are evidence, not proofs.',
    })}
    ${ETHICS}
    <h3 id="privacy">Privacy: the math runs in your browser</h3>
    <p class="no-terms">Every chapter computes on your own device, in JavaScript and in Rust compiled to WebAssembly, some of it in Web Workers.
      There are no accounts and no uploads: the numbers you try never leave your browser, and the site’s own code adds no analytics, cookies or tracking scripts.
      The host, Cloudflare, injects a cookieless, privacy-focused page-view counter (Cloudflare Web Analytics) so we can see how many people open the site. It is not added by the lab’s own code, and it does not receive the numbers you factor.
      The fonts (Source Serif 4, Plus Jakarta Sans and JetBrains Mono) are bundled with the site rather than loaded from Google Fonts or another CDN.
      Two preferences stay in your browser’s local storage: the theme (<code>fl-theme</code>) and the reading level (<code>ppr.level</code>).
      As with any website, the host sees the ordinary request for each file it serves.
      Links to Wikipedia, MathWorld and the papers open those sites only when you click them.
      One exception: the archived 2018 page at <a href="/primes/legacy/">/primes/legacy/</a> loads jQuery from code.jquery.com, as the original did.</p>
    <h3>Credits</h3>
    <p class="no-terms">By <a href="https://github.com/acmegeek" target="_blank" rel="noopener">acmegeek</a>. Chapter A1 grew out of <a href="${PRIMES_URL}">Parallax Primes</a>, which is based on the original JavaScript version by
      <a href="http://www.gibney.de/parallax_primes" target="_blank" rel="noopener noreferrer">Marek Gibney</a> and the way of looking at primes that
      Shaun Gilchrist and Nova Spivack described <a href="http://www.novaspivack.com/science/we-have-discovered-a-new-pattern-in-the-prime-numbers-parallax-compression" target="_blank" rel="noopener noreferrer">here</a>.
      The “receipts” format follows <a href="https://overfit.bot" target="_blank" rel="noopener">overfit.bot</a>.</p>
    <p class="no-terms">Source: <a href="https://github.com/acmegeek/primes" target="_blank" rel="noopener">github.com/acmegeek/primes</a> (the lab is the <code>lab/</code> build target).</p>
  </article>`;
}
