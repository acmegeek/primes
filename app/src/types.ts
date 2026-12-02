export type LayoutId = 'ppr' | 'ppr-inverted' | 'ppr-mirror' | 'ppr-rays' | 'ppr-cone' | 'wrap' | 'ulam' | 'cylinder' | 'tetra' | 'pyramid' | 'torus';
export type ColorModeId = 'classic' | 'density' | 'explain' | 'spf' | 'residue' | 'residual';
export type ShapeId = 'circle' | 'square' | 'hex' | 'hex-flat';

export interface ViewParams {
  layout: LayoutId;
  /** PPR family: number of rows (row y has y cells) */
  rows: number;
  /** PPR family: numbers per cell (the 2018 "Cell Density") */
  density: number;
  /** first integer of the window, decimal string (BigInt-safe) */
  start: string;
  /** wrap width / modulus used by residue and explain modes of number layouts */
  modulus: number;
  /** number layouts: how many integers */
  count: number;
  color: ColorModeId;
  shape: ShapeId;
  axis: boolean;
}

export const DEFAULTS: ViewParams = {
  layout: 'ppr', rows: 50, density: 76, start: '1', modulus: 30, count: 40000,
  color: 'classic', shape: 'circle', axis: false,
};

export const LAYOUTS: Record<LayoutId, { label: string; family: 'ppr' | 'numbers'; hint: string; dims?: 3 }> = {
  'ppr': { label: 'Triangle (2018 classic)', family: 'ppr', hint: 'Row y holds y cells; each cell is one column of a block of density × y consecutive integers.' },
  'ppr-inverted': { label: 'Triangle, apex down', family: 'ppr', hint: 'The classic triangle flipped vertically.' },
  'ppr-mirror': { label: 'Triangle, mirror-aligned', family: 'ppr', hint: 'Each row shifted half a cell so cell r and cell y−r sit symmetrically about the centre line.' },
  'ppr-rays': { label: 'Residue fan (r ÷ y)', family: 'ppr', hint: 'Cells placed at their residue fraction r/y. Rays from the apex become vertical lines (Farey fractions).' },
  'ppr-cone': { label: '3-D cone (rows as rings)', family: 'ppr', dims: 3, hint: 'The triangle rolled up: row y becomes a ring of y cells at angle 2π·r/y. Rays become straight lines down the cone; the mirror r ↔ y − r becomes a reflection.' },
  'wrap': { label: 'Wrap by modulus m', family: 'numbers', hint: 'One integer per mark, m per row, column = n mod m. Shows the wheel.' },
  'ulam': { label: 'Ulam spiral', family: 'numbers', hint: 'One integer per mark on a square spiral; diagonals are quadratic polynomials.' },
  'cylinder': { label: '3-D cylinder wrap (mod m)', family: 'numbers', dims: 3, hint: 'Wrap by modulus m around a cylinder: residue classes become vertical lines, the seam disappears.' },
  'pyramid': { label: '3-D square pyramid', family: 'numbers', dims: 3, hint: 'Consecutive integers stacked in square layers: layer k is a k × k square (1, 4, 9, … integers), filled row by row.' },
  'torus': { label: '3-D torus (mod m)', family: 'numbers', dims: 3, hint: 'The cylinder wrap bent into a ring so its ends meet: m integers around the tube, successive turns around the ring. Residue classes become circles.' },
  'tetra': { label: '3-D tetrahedral stack', family: 'numbers', dims: 3, hint: 'Consecutive integers packed into a tetrahedron, layer k a triangle of k rows (k(k+1)/2 integers).' },
};

/** Everything the renderer and inspector need, as transferable typed arrays. */
export interface Scene {
  params: ViewParams;
  family: 'ppr' | 'numbers';
  cells: number;
  /** world-space centres (pz only for 3-D layouts) */
  px: Float32Array;
  py: Float32Array;
  pz: Float32Array | null;
  /** world-space mark diameter per cell */
  size: Float32Array;
  bounds: [number, number, number, number]; // minX, minY, maxX, maxY
  /** primes in the cell (numbers layouts: 0/1) */
  primes: Uint32Array;
  /** numbers per cell (PPR: density; numbers layouts: 1) */
  perCell: number;
  /** offset of the cell's first integer from params.start */
  offset: Float64Array;
  /** stride between a cell's integers (PPR: row length y) */
  stride: Uint32Array;
  /** PPR: row y and column x; numbers layouts: index and 0 */
  row: Uint32Array;
  col: Uint32Array;
  /** residue r of the cell's integers mod its modulus (PPR: y; numbers: m) */
  residue: Uint32Array;
  modulus: Uint32Array;
  /** gcd(r, modulus) */
  g: Uint32Array;
  /** smallest prime factor: PPR = spf(gcd) (the "killer" prime, 0 if gcd = 1); numbers = spf(n) or 0 for primes/unknown */
  spf: Uint32Array;
  /** expected primes under the gcd/wheel + prime-number-theorem model */
  expected: Float32Array;
  stats: { integers: number; primes: number; sieveMs: number; layoutMs: number; method: string; engine: 'wasm' | 'js'; certain: boolean; maxNumber: string; workers?: number };
}
