/** Regular-hexagon geometry shared by the WebGL marks, the picker, and the hover overlay.
 *
 *  The classic triangle already places cells on half-offset rows (a triangular lattice).
 *  For a true honeycomb the row pitch must be (√3/2) × the column pitch, and each hex
 *  must be sized so neighbours share an edge (a hairline gap is left for antialiasing).
 *
 *  Pointy-top (vertex up) is the orientation that tiles those horizontal rows: neighbours
 *  in a row share a vertical edge. Flat-top is the same hex rotated 90°, fitted to the
 *  same centres so the triangle's rows stay straight and readable; flats nearly meet
 *  vertically and vertices nearly meet horizontally, with a small diagonal gap.
 */
import type { LayoutId, ShapeId } from '../types';

export const SQRT3 = Math.sqrt(3);
/** Row pitch / column pitch of a pointy-top hex lattice (also the inscribed-hex width/height). */
export const HEX_ROW_RATIO = SQRT3 / 2;
/** Fraction of mark size left between neighbouring hexes so antialiased edges do not double-darken. */
export const HAIRLINE = 0.01;

export type HexOrient = 'pointy' | 'flat';

export function isHex(shape: ShapeId): shape is 'hex' | 'hex-flat' {
  return shape === 'hex' || shape === 'hex-flat';
}

export function hexOrient(shape: ShapeId): HexOrient {
  return shape === 'hex-flat' ? 'flat' : 'pointy';
}

/** Layouts whose cells already sit on half-offset rows — the natural honeycomb lattice. */
export function hexTiles(layout: LayoutId, shape: ShapeId): boolean {
  return isHex(shape) && (layout === 'ppr' || layout === 'ppr-inverted' || layout === 'ppr-mirror');
}

/** PPR row pitch. Honeycomb-tiled triangles use √3/2; everything else keeps the 2018 0.89. */
export function pprRowPitch(cell: number, shape: ShapeId, layout: LayoutId = 'ppr'): number {
  return hexTiles(layout, shape) ? cell * HEX_ROW_RATIO : 0.89 * cell;
}

/** Shader `u_quad`: instance-quad size as a multiple of `a_size` (the scene mark diameter).
 *  Pointy tiled hexes are taller than they are wide, so the quad must cover the vertices. */
export function hexQuadScale(shape: ShapeId, tile: boolean): [number, number] {
  if (shape === 'hex' && tile) {
    const s = 2 / SQRT3;
    return [s, s];
  }
  return [1, 1];
}

/** Centre-to-vertex radius of the drawn hex, in the same units as `size`. */
export function hexRadius(size: number, orient: HexOrient, tile: boolean, gap = HAIRLINE): number {
  const s = size * (1 - gap);
  if (orient === 'pointy') return tile ? s / SQRT3 : s / 2;
  return s / 2;
}

/** Six vertices around (cx, cy), in CCW order, starting at the top (pointy) or the right (flat). */
export function hexCorners(cx: number, cy: number, size: number, orient: HexOrient, tile: boolean, gap = HAIRLINE): [number, number][] {
  const R = hexRadius(size, orient, tile, gap);
  const start = orient === 'pointy' ? Math.PI / 2 : 0;
  const out: [number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const a = start + i * Math.PI / 3;
    out.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]);
  }
  return out;
}

/** True if (dx, dy) relative to the mark centre lies inside the hex (including the boundary, before gap). */
export function hexContains(dx: number, dy: number, size: number, orient: HexOrient, tile: boolean, gap = HAIRLINE): boolean {
  const s = size * (1 - gap);
  if (orient === 'pointy') {
    // Tiled: flat-to-flat = s, apothem = s/2. Inscribed: height = s, apothem = s·√3/4.
    const apo = tile ? s / 2 : s * HEX_ROW_RATIO / 2;
    const qx = Math.abs(dx), qy = Math.abs(dy);
    return Math.max(qx, qx * 0.5 + qy * HEX_ROW_RATIO) <= apo * (1 + 1e-6);
  }
  // Flat-top: vertex-to-vertex width = s (tiled or inscribed in a square of side s).
  const apo = s * HEX_ROW_RATIO / 2;
  const qx = Math.abs(dx), qy = Math.abs(dy);
  return Math.max(qy, qy * 0.5 + qx * HEX_ROW_RATIO) <= apo * (1 + 1e-6);
}

/** Inside-test for any mark shape. `size` is the scene diameter / column pitch. */
export function hitMark(dx: number, dy: number, size: number, shape: ShapeId, tile: boolean): boolean {
  if (shape === 'circle') {
    const r = size * 0.5;
    return dx * dx + dy * dy <= r * r * 1.05;
  }
  if (shape === 'square') {
    const h = size * (1 - 0.06) * 0.5;
    return Math.max(Math.abs(dx), Math.abs(dy)) <= h;
  }
  return hexContains(dx, dy, size, hexOrient(shape), tile);
}

/** Half-height of the mark AABB, used to pad layout bounds so vertices are not clipped by fit(). */
export function markHalfHeight(size: number, shape: ShapeId, tile: boolean): number {
  if (shape === 'hex') return tile ? size / SQRT3 : size / 2;
  if (shape === 'hex-flat') return size * HEX_ROW_RATIO / 2;
  return size / 2;
}
