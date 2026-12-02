/** "Factor your own (toy) number": full factorization by rho, plus trial division when it's quick. */
import { parseBigIntExpr } from '../../../app/src/math/ntheory';
import { getEngine } from '../engine';

export const factorBoxHtml = (id: string, example: string) => `
  <form class="panel-box" id="${id}" novalidate>
    <div class="controls-row">
      <label>Any whole number below 2⁶⁴ (e.g. 1e12+39, 2^61-1, 600851475143)
        <input class="wide" name="n" value="${example}" inputmode="numeric" autocomplete="off" spellcheck="false"></label>
      <button class="btn primary" type="submit">Factor it</button>
    </div>
    <p class="result" aria-live="polite"></p>
  </form>`;

const fmt = (x: number) => x.toLocaleString('en-US');

export function wireFactorBox(form: HTMLFormElement) {
  const out = form.querySelector<HTMLElement>('.result')!;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    out.classList.remove('err');
    try {
      const n = parseBigIntExpr((form.elements.namedItem('n') as HTMLInputElement).value);
      if (n < 2n || n >= 1n << 64n) throw new Error('Use a number from 2 up to 2⁶⁴ − 1: this lab only factors toy-sized numbers.');
      const eng = await getEngine();
      let t0 = performance.now();
      const { factors, rhoSteps } = eng.factorize(n);
      const rhoMs = performance.now() - t0;
      const lines = [`${n} = ${factors.join(' × ')}${factors.length === 1 ? '   (prime)' : ''}`,
        `Pollard’s rho + Miller–Rabin: ${fmt(rhoSteps)} rho steps, ${rhoMs.toFixed(1)} ms`];
      const small = factors[0];
      if (factors.length > 1 && small < 1n << 30n) {
        t0 = performance.now();
        const r = eng.trial(n);
        lines.push(`Trial division to the smallest factor ${small}: ${fmt(r.steps)} divisions, ${(performance.now() - t0).toFixed(1)} ms`);
      } else if (factors.length > 1) {
        lines.push(`Trial division would need about ${fmt(Math.round(Number(small) / 3))} divisions to reach ${small}; skipped.`);
      }
      out.textContent = lines.join('\n');
    } catch (err) {
      out.classList.add('err');
      out.textContent = (err as Error).message;
    }
  });
}
