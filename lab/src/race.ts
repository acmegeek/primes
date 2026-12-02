/** The scaling race behind B1 and B2: the same seeded toy semiprimes N = p·q, factored by trial
 *  division and by Pollard's rho, recording the work each needs against the smaller factor p. */
import { median, rng, toySemiprime, type FactorEngine } from './factoring';

export interface RacePoint { bits: number; p: number; steps: number }
export interface Race { seed: number; trial: RacePoint[]; rho: RacePoint[]; ms: { trial: number; rho: number } }

export const RACE_DEFAULTS = { seed: 2026, samples: 10, trialBits: [8, 10, 12, 14, 16, 18, 20, 22, 24], rhoBits: [8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30] };

/** Runs the race, yielding to the browser between sizes so the page stays responsive. */
export async function runRace(engine: FactorEngine, onProgress: (f: number) => void = () => {}, o = RACE_DEFAULTS): Promise<Race> {
  const race: Race = { seed: o.seed, trial: [], rho: [], ms: { trial: 0, rho: 0 } };
  const total = o.trialBits.length + o.rhoBits.length;
  let done = 0;
  const tick = () => new Promise<void>((r) => setTimeout(r, 0));
  for (const bits of o.trialBits) {
    const rand = rng(o.seed * 1000 + bits);
    for (let s = 0; s < o.samples; s++) {
      const { n, p } = toySemiprime(bits, rand, engine.isPrime);
      const t0 = performance.now();
      const r = engine.trial(n);
      race.ms.trial += performance.now() - t0;
      if (r.factor !== p) throw new Error(`trial division found ${r.factor}, expected ${p}`);
      race.trial.push({ bits, p: Number(p), steps: r.steps });
    }
    onProgress(++done / total); await tick();
  }
  for (const bits of o.rhoBits) {
    const rand = rng(o.seed * 1000 + bits);
    for (let s = 0; s < o.samples; s++) {
      const { n, p, q } = toySemiprime(bits, rand, engine.isPrime);
      const t0 = performance.now();
      let r = engine.rho(n, 1n);
      let steps = r.steps;
      for (let c = 2n; r.factor === 0n && c < 20n; c++) { r = engine.rho(n, c); steps += r.steps; }
      race.ms.rho += performance.now() - t0;
      if (r.factor !== p && r.factor !== q) throw new Error(`rho failed on ${n}`);
      race.rho.push({ bits, p: Number(p), steps });
    }
    onProgress(++done / total); await tick();
  }
  return race;
}

/** Median steps per bit size: the summary the receipt reports. */
export function medians(points: RacePoint[]): Array<{ bits: number; steps: number }> {
  const by = new Map<number, number[]>();
  for (const p of points) by.set(p.bits, [...(by.get(p.bits) ?? []), p.steps]);
  return [...by].map(([bits, s]) => ({ bits, steps: median(s) }));
}

let cached: Promise<Race> | null = null;
/** One race per page load, shared by the trial-division and rho chapters. */
export function sharedRace(engine: FactorEngine, onProgress?: (f: number) => void): Promise<Race> {
  cached ??= runRace(engine, onProgress);
  return cached;
}
