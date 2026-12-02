/** Geometry of the ρ picture: the tail x₀ … x_{μ−1} runs up a stem into a cycle of λ nodes,
 *  so the drawing looks like the Greek letter ρ. Pure functions, unit-tested. */

/** Node that sequence index i lands on: the tail for i < μ, then around the cycle. */
export function nodeOf(i: number, mu: number, lambda: number): number {
  return i < mu ? i : mu + ((i - mu) % lambda);
}

/** First k ≥ 1 with x_k ≡ x_{2k} (mod p): when Floyd's tortoise and hare meet. */
export function floydMeet(xsModP: Array<bigint | number>): number {
  for (let k = 1; 2 * k < xsModP.length; k++) if (xsModP[k] === xsModP[2 * k]) return k;
  return -1;
}

export interface RhoLayout { x: number[]; y: number[]; r: number; width: number; height: number; cx: number; cy: number; R: number }

/** Positions for μ tail nodes and λ cycle nodes in a width × height box (SVG units). */
export function rhoLayout(mu: number, lambda: number, width = 560): RhoLayout {
  const gap = Math.max(16, Math.min(28, 900 / Math.max(1, mu + lambda)));
  const r = Math.max(5, Math.min(13, gap * 0.42));
  const R = Math.max(40, (lambda * gap) / (2 * Math.PI));
  const stem = mu * gap;
  const cx = width / 2, cy = 24 + R;
  const height = Math.ceil(cy + R + stem + 40);
  const x: number[] = [], y: number[] = [];
  // the junction (index μ) sits at the bottom of the circle; the tail hangs below it, leaning left
  for (let i = 0; i < mu; i++) {
    const d = (mu - i) * gap;
    x.push(cx - d * 0.35);
    y.push(cy + R + d * 0.94);
  }
  for (let k = 0; k < lambda; k++) {
    const a = Math.PI / 2 - (2 * Math.PI * k) / lambda; // start at the bottom, go counter-clockwise
    x.push(cx + R * Math.cos(a));
    y.push(cy + R * Math.sin(a));
  }
  return { x, y, r, width, height, cx, cy, R };
}
