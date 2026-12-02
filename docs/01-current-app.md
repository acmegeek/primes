# 01: The current app (Parallax Primes Redux)

Source: `index.html`, `js/main.js` (about 140 lines), `css/main.css`. Live:
<https://acmegeek.github.io/primes/index.html>. Credits: original JavaScript "Parallax Primes" by
Marek Gibney (gibney.de/parallax_primes), and the "parallax compression" idea by Shaun Gilchrist and
Nova Spivack. This rewrite of the layout (circles stacked in a triangle, density colouring) is
Sam's 2018 "Redux".

Evidence limits: this document comes from reading the source and from a faithful Python
re-implementation (`analysis/ppr_model.py`) that reproduces the grid cell for cell. The live page
was not exercised in a browser during FF-1.

## 1. The algorithm, exactly

Inputs: **Cell Rows** `R` (default 50) and **Cell Density** `D` (default 76). The JavaScript
defaults (`cellRows = 50`, `cellDensity = 114`) are overwritten by the inputs whenever you press
*Generate!*.

```
currNum = 1
for y in 0 .. R-1:                      # row y
    for x in 0 .. y-1:                  # row y has y cells; row 0 is empty
        cell(x, y) = [currNum + x + k*y  for k in 0 .. D-1]     # D numbers, step y
        count      = number of primes in cell(x, y)            # trial division
        ratio      = count / D
    currNum += D * y
```

- Row `y` starts at **`S(y) = 1 + D·y(y−1)/2`** and consumes the block `[S(y), S(y) + D·y)`.
- Write that block as a `D × y` table read left to right, top to bottom. Cell `x` is **column `x`**
  of the table, so every number in a cell has the **same remainder mod `y`**.
- The whole picture uses `D·R(R−1)/2` consecutive integers: 93,100 for 50×76 and 4,485,000 for
  300×100.
- Total cells: `R(R−1)/2` (1,225 for 50 rows and 44,850 for 300 rows).

### Colour rule

```js
dotColor = ratio > 0 ? 'rgba(' + (255 - Math.ceil(ratio * 512)) + ', 127, 127, 1)' : '#EEEEEE';
```

| prime ratio in the cell | red channel | appearance |
| --- | --- | --- |
| 0 | n/a | `#EEEEEE` light grey ("blank") |
| ≈ 0.01–0.10 | 250–204 | rose / pink |
| ≈ 0.25 | 127 | neutral grey (127,127,127) |
| ≥ ≈ 0.4 | < 50 (negative values clamp to 0) | teal (0,127,127) |

So **pink means few primes, grey means about 1 in 4, teal means many, and light grey means none.**
The scale is linear in red only. It relies on CSS clamping negative channel values, and it has no
legend.

### Geometry

- `cellSize = 500 / R`. Circle diameter is `cellSize`, in an SVG with a `viewBox` of 500×500.
- `xPos = 250 + cellSize·x − cellSize·y/2` (top-left corner of the circle's bounding box), and
  `yPos = 0.89·cellSize·y`. Every row is centred, which gives the triangle with its apex at the top.
  0.89 is close to the hexagonal-packing factor √3/2 ≈ 0.866, so the circles nearly nest.
- In this geometry the mirror axis of the arithmetic (see doc 02) is the fixed vertical line
  `x = 250 − cellSize/2`, half a cell left of the centre.

### Interaction

- Rows draw one at a time (`setTimeout(drawRow, 10)`), so you watch the triangle grow.
- Hovering a circle outlines it. Clicking it prints details into `#cellDetails`.
- Nothing is drawn on load (`PPR.generate()` is commented out), so the first view is empty.

## 2. Defects and friction found while reading

| # | Issue | Effect |
| --- | --- | --- |
| C1 | The cell details pane labels `X:` and `Y:` actually show **the first number in the cell** and **the number just past its last term**. The real x and y are not shown. | The pane is misleading |
| C2 | `isPrime` uses trial division up to √n and is **called twice per number** (once for details, once for the count) | About 2·D·R²/2·√N operations. 300×100 does roughly 4.5M primality tests, which takes seconds |
| C3 | One SVG `<circle>` with listeners per cell (44,850 at 300 rows) | Slow, memory-heavy DOM. Larger grids are impractical |
| C4 | Every cell stores all D `[x, y, n, isPrime]` tuples in `cells` | Memory grows as D·R²/2 objects |
| C5 | Inputs are strings with no validation, min/max, or labels (`<label for>`) | Non-numeric input gives NaN. Huge values freeze the tab |
| C6 | `svg` and `cellDetails` are implicit globals | Fragile. Errors in strict mode |
| C7 | The colour scale has no legend, is not perceptually uniform, and is not colour-blind safe (red/teal) | The meaning of colour is invisible to users |
| C8 | Nothing on screen says what a cell *is* (which numbers it contains) | The central concept has to be reverse-engineered from code |
| C9 | jQuery and Modernizr are loaded but unused. HTML5-Boilerplate files (`doc/`, `.htaccess`, `browserconfig.xml`, tiles) remain | Noise for developers and agents |
| C10 | No URL state, export, or reproducibility (the PNG export is commented out) | Interesting views can't be shared or cited |
| C11 | No keyboard access to cells. Hover-only highlight | Not accessible |

The committed images `PPR-22-100.png`, `PPR-222-100.png` and `PPR-2222-100.png` follow the naming
`PPR-<density>-<rows>` from the commented `generateImage`. They are snapshots at densities 22, 222
and 2222 with 100 rows.

## 3. What to preserve

- **The core idea:** row = block of `D·y` consecutive integers, cell = column of that block. The
  rewrite keeps it as the **"Classic PPR" layout** with identical numbers, so old screenshots can
  be reproduced exactly. The re-implementation in `analysis/ppr_model.py` serves as a golden
  reference.
- The two parameters (Rows, Density) and their names. New controls are added around them.
- The triangle and stacked-circles look. It is the signature image and becomes one of many layouts.
- The colour vocabulary (pink → grey → teal for low → high prime ratio, light grey for none). It
  stays available as the "Classic" palette, next to accessible palettes.
- Click-a-cell details. They become a richer, correctly labelled inspector.
- The credits to Marek Gibney and Gilchrist/Spivack.
