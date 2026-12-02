/** The "Why does it look like this?" steps, at four levels. Text may contain <i>, <b>. */
import type { Leveled } from './levels';

export interface ExplainStep { step: 'cell' | 'explain' | 'mirror' | 'rays' | 'residual'; title: Leveled; body: Leveled; button: string }

export const EXPLAIN_STEPS: ExplainStep[] = [
  {
    step: 'cell', button: 'Show me a cell',
    title: { kid: 'Each circle is a column of numbers.', teen: 'A cell is a column.', uni: 'A cell is a residue class.', pro: 'Cell = residue class in a window.' },
    body: {
      kid: 'Row 7 takes the next numbers and writes them in rows of 7, like a calendar. Each circle stands for one column, so every number in it has the same remainder when you divide by 7.',
      teen: 'Row <i>y</i> takes the next <i>density × y</i> integers and writes them <i>y</i> wide. Each circle is one column, so all its numbers share one remainder <i>r</i> when divided by <i>y</i>.',
      uni: 'Row <i>y</i> covers an interval of length <i>D·y</i>; cell <i>x</i> collects the integers ≡ <i>r</i> (mod <i>y</i>) in it, <i>D</i> of them.',
      pro: 'Cell (<i>y</i>, <i>r</i>) = {<i>n</i> ∈ [<i>a_y</i>, <i>a_y</i> + <i>Dy</i>) : <i>n</i> ≡ <i>r</i> mod <i>y</i>}, <i>a_y</i> = <i>N</i> + <i>D·y(y−1)/2</i>.',
    },
  },
  {
    step: 'explain', button: 'Colour blanks by their factor',
    title: { kid: 'Empty circles share a factor with the row.', teen: 'Blank = shares a factor with the row length.', uni: 'Blank ⇔ gcd(r, y) > 1.', pro: 'Blank set = gcd lattice.' },
    body: {
      kid: 'In a row of 6, the column that starts with 2 only has even numbers (2, 8, 14, …), so none of them can be prime (except 2 itself). That’s why some circles are always empty.',
      teen: 'If gcd(<i>r</i>, <i>y</i>) > 1, every number in that column is divisible by it, so none can be prime. That explains every blank cell except rare chance zeros.',
      uni: 'If <i>d</i> = gcd(<i>r</i>, <i>y</i>) > 1 then <i>d</i> divides every member, so the cell is empty once its numbers exceed <i>d</i>. Live cells hold ~<i>D·(y/φ(y))/ln n</i> primes.',
      pro: 'Empty ⇔ (r, y) > 1 up to Poisson chance zeros, e^{−λ} with λ = D·y/(φ(y) ln n).',
    },
  },
  {
    step: 'mirror', button: 'Show the axis',
    title: { kid: 'Why it looks almost mirrored.', teen: 'The near-mirror.', uni: 'The near-mirror is r ↦ −r.', pro: 'Inversion symmetry.' },
    body: {
      kid: 'A remainder shares a factor with the row length exactly when “row length minus that remainder” does. So the empty circles come in mirror pairs. The mirror line sits a little left of the middle.',
      teen: 'gcd(<i>r</i>, <i>y</i>) = gcd(<i>y − r</i>, <i>y</i>), so cell <i>x</i> mirrors cell <i>y − 2 − x</i>: the axis sits half a cell left of centre, and the last cell of each row has no partner.',
      uni: 'Negation preserves gcd with <i>y</i>, so blanks are symmetric about <i>r</i> ↔ <i>y − r</i>. Prime counts are only symmetric in expectation.',
      pro: 'r ↦ −r is an automorphism of ℤ/yℤ; the blank set is invariant, counts are exchangeable only in law.',
    },
  },
  {
    step: 'rays', button: 'Straighten the rays',
    title: { kid: 'The rays are fractions.', teen: 'Rays are fractions r/y.', uni: 'Rays are Farey fractions.', pro: 'Rays: Farey fractions r/y.' },
    body: {
      kid: 'Cells where remainder ÷ row length is the same fraction (like 1/2, 2/4, 3/6) line up into rays. Line them up by fraction and the rays become straight lines.',
      teen: 'Rays and triangles are fractions <i>r/y</i>, the same picture as Euclid’s orchard. Place cells at <i>r/y</i> and the rays straighten into vertical lines.',
      uni: 'Equal <i>r/y</i> means equal reduced fraction; non-reduced ones are blank. That is Euclid’s orchard viewed through the Farey fractions.',
      pro: 'Projectivising (y, r) ↦ r/y exposes the Farey structure; blanks are the non-primitive points.',
    },
  },
  {
    step: 'residual', button: 'Show real − model',
    title: { kid: 'What is left looks like static.', teen: 'What’s left is noise.', uni: 'Residuals are noise.', pro: 'Residuals.' },
    body: {
      kid: 'If we subtract our best guess for each circle, what is left looks like TV static, with no pattern to find.',
      teen: 'Subtract the divisibility model and the remaining differences look like static.',
      uni: 'Subtract <i>D·(y/φ(y))/ln n</i> per live cell; residuals behave like independent noise (mirror residual correlation ≈ 0).',
      pro: 'Residuals vs first-order model are uncorrelated across mirror pairs at large N to 10⁻⁴ (ppr e8).',
    },
  },
];
