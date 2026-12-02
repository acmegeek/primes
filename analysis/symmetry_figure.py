"""Annotated close-up: each cell labelled with its residue class r = (first number) mod y.
Blank cells are exactly those with gcd(r, y) > 1; the mirror r <-> y - r gives the symmetry axis,
which sits half a cell LEFT of the triangle's centre line; the rightmost cell (r = 0) is always blank."""
import os, sys
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
sys.path.insert(0, os.path.dirname(__file__))
from ppr_model import build_grid
from verify_pattern import draw_triangle, positions, OUT

rows, D = 25, 76
g, _ = build_grid(rows, D)
fig, ax = plt.subplots(figsize=(11, 9.6), dpi=130)
draw_triangle(ax, g, g["count"] / D, "app", f"Rows 1-{rows-1}, Cell Density {D}: label = residue r of the cell's numbers mod row length y")
px, py, cell = positions(g)
for X, Y, s, y in zip(px, py, g["start"], g["y"]):
    ax.text(X, Y, str(int(s) % int(y)), ha="center", va="center", fontsize=5.5, color="black")
ax.axvline(250 - cell / 2, color="navy", lw=1, ls="--")
ax.axvline(250, color="grey", lw=0.6, ls=":")
ax.text(250 - cell / 2 - 3, 0.89 * cell * rows + 4, "mirror axis r ↔ y−r", ha="right", color="navy", fontsize=8)
ax.text(253, 0.89 * cell * rows + 4, "geometric centre", ha="left", color="grey", fontsize=8)
ax.set_ylim(0.89 * cell * rows + 12, -5)
fig.tight_layout(); fig.savefig(os.path.join(OUT, "symmetry_residues_rows25.png")); plt.close(fig)
print("ok")
