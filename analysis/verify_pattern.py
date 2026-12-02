"""
FF-1 verification: what produces the Parallax Primes Redux pattern?

Run:  python analysis/verify_pattern.py            (writes analysis/out/*.png, *.json, *.md)
Needs: numpy, matplotlib   (pip install -r analysis/requirements.txt)
"""
from __future__ import annotations
import json, math, os, sys, time
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.collections import EllipseCollection

sys.path.insert(0, os.path.dirname(__file__))
from ppr_model import (build_grid, app_color, model_flat, model_gcd, model_rough, compare,
                       row_start, euler_phi)

OUT = os.path.join(os.path.dirname(__file__), "out")
os.makedirs(OUT, exist_ok=True)

CONFIGS = [(50, 76), (300, 100), (1000, 100), (301, 101)]   # Sam's two settings, a big one, an odd D

# --------------------------------------------------------------------------- drawing
def positions(g):
    """Same geometry as the app: x centre = W/2 + cell*(x - y/2), y centre = 0.89*cell*y."""
    rows = g["rows"]; cell = 500 / rows
    px = 250 + cell * g["x"] - cell * g["y"] / 2 + cell / 2
    py = 0.89 * cell * g["y"] + cell / 2
    return px, py, cell

def draw_triangle(ax, g, values, mode="app", title=""):
    px, py, cell = positions(g)
    if mode == "app":
        colors = [app_color(v) for v in values]
    elif mode == "mask":
        colors = [(0.93, 0.93, 0.93) if v < 1e-9 else (0.15, 0.45, 0.5) for v in values]
    else:  # diverging residual, values are z-scores
        cmap = plt.get_cmap("coolwarm")
        colors = [cmap(0.5 + max(-0.5, min(0.5, v / 6))) for v in values]
    ec = EllipseCollection(np.full(len(px), cell), np.full(len(px), cell), np.zeros(len(px)),
                           units="xy", offsets=np.column_stack([px, py]),
                           transOffset=ax.transData, facecolors=colors, edgecolors="none")
    ax.add_collection(ec)
    ax.set_xlim(0, 500); ax.set_ylim(0.89 * 500 + 10, -5); ax.set_aspect("equal"); ax.axis("off")
    ax.set_title(title, fontsize=9)

# --------------------------------------------------------------------------- symmetry
def symmetry_stats(g):
    """For each row compare cell x with (a) residue mirror x' = y-2-x and (b) geometric mirror x' = y-1-x."""
    res = {"residue_mirror": {"blank_agree": 0, "pairs": 0, "count_corr": []},
           "geometric_mirror": {"blank_agree": 0, "pairs": 0, "count_corr": []}}
    counts_all = {}
    for y, x, c in zip(g["y"], g["x"], g["count"]):
        counts_all[(int(y), int(x))] = c
    resid_pairs = []; geo_pairs = []
    for y in range(3, g["rows"]):
        row = np.array([counts_all[(y, x)] for x in range(y)])
        # residue mirror on x = 0..y-2  (residues 1..y-1);  the last cell (residue 0) is its own class
        a = row[: y - 1]; b = a[::-1]
        res["residue_mirror"]["blank_agree"] += int(((a == 0) == (b == 0)).sum())
        res["residue_mirror"]["pairs"] += len(a)
        resid_pairs.append(np.column_stack([a, b]))
        c = row; d = row[::-1]
        res["geometric_mirror"]["blank_agree"] += int(((c == 0) == (d == 0)).sum())
        res["geometric_mirror"]["pairs"] += len(c)
        geo_pairs.append(np.column_stack([c, d]))
    for key, pairs in (("residue_mirror", resid_pairs), ("geometric_mirror", geo_pairs)):
        P = np.vstack(pairs)
        res[key]["count_corr"] = float(np.corrcoef(P[:, 0], P[:, 1])[0, 1])
        res[key]["blank_agree_frac"] = res[key]["blank_agree"] / res[key]["pairs"]
        live = (P[:, 0] > 0) & (P[:, 1] > 0)
        res[key]["mean_abs_diff_live"] = float(np.abs(P[live, 0] - P[live, 1]).mean())
    return res

def first_row_residue(y, D):
    return row_start(y, D) % y

# --------------------------------------------------------------------------- main
def run():
    summary = {}
    t0 = time.time()
    for rows, D in CONFIGS:
        g, _ = build_grid(rows, D)
        models = {
            "flat (1/ln n, no sieve)": model_flat(g),
            "sieve p<=7 (wheel 210)": model_rough(g, 7),
            "sieve p<=31": model_rough(g, 31),
            "gcd(column, row length y) only": model_gcd(g),
            "sieve p<=31 + gcd(column,y)": model_rough(g, 31, also_gcd=True),
        }
        real = g["count"]
        # mechanism check: blank cells == columns whose residue shares a factor with y
        gcdmask = np.array([math.gcd(int(s), int(y)) > 1 for s, y in zip(g["start"], g["y"])])
        blank = real == 0
        mech = dict(
            cells=int(len(real)),
            max_number=int(g["start"][-1] + (D - 1) * g["y"][-1]),
            blank_cells=int(blank.sum()),
            blank_and_gcd_gt1=int((blank & gcdmask).sum()),
            gcd_gt1_but_has_prime=int((~blank & gcdmask).sum()),
            blank_but_coprime=int((blank & ~gcdmask).sum()),
            start_residue_always_1_for_y_ge_2=bool(all(first_row_residue(y, D) == 1 for y in range(2, rows))),
            start_residue_rule_holds=bool(all(first_row_residue(y, D) == (1 if (y % 2 or D % 2 == 0) else (1 + y // 2) % y) for y in range(2, rows))),
            right_edge_cells_blank=bool(all(c == 0 for y_, x_, c in zip(g['y'], g['x'], real) if y_ >= 2 and x_ == y_ - 1)),
        )
        cmp = {k: compare(real, v) for k, v in models.items()}
        sym = symmetry_stats(g)
        summary[f"rows={rows},D={D}"] = dict(mechanism=mech, models=cmp, symmetry=sym)

        # figures only for the smaller configs (1000 rows is too dense to see)
        if rows <= 301:
            gcd_pred = models["gcd(column, row length y) only"]
            r7 = models["sieve p<=7 (wheel 210)"]; r31 = models["sieve p<=31"]
            z = (real - gcd_pred) / np.sqrt(np.maximum(gcd_pred, 1e-9)); z[gcd_pred < 1e-9] = 0
            fig, axes = plt.subplots(1, 4, figsize=(22, 5.6), dpi=130)
            draw_triangle(axes[0], g, real / D, "app", f"REAL app grid (rows={rows}, density={D})")
            draw_triangle(axes[1], g, r7 / D, "app", "Model: only 'no factor <= 7' + 1/ln n")
            draw_triangle(axes[2], g, gcd_pred / D, "app", "Model: only gcd(column, row y) + 1/ln n")
            draw_triangle(axes[3], g, z, "z", "Residual REAL - gcd model (z-score; grey = noise)")
            fig.suptitle("Parallax Primes Redux: the real pattern vs. pure divisibility models "
                         f"(R² real~gcd = {cmp['gcd(column, row length y) only']['R2']:.3f}, "
                         f"real~sieve≤7 = {cmp['sieve p<=7 (wheel 210)']['R2']:.3f})", fontsize=11)
            fig.tight_layout(); fig.savefig(os.path.join(OUT, f"compare_rows{rows}_D{D}.png")); plt.close(fig)

            fig, axes = plt.subplots(1, 2, figsize=(12, 5.8), dpi=130)
            draw_triangle(axes[0], g, real / D, "app", f"REAL (rows={rows}, D={D})")
            draw_triangle(axes[1], g, gcdmask.astype(float) * 0 + (~gcdmask).astype(float), "mask",
                          "gcd(x+1, y) == 1   (no primes involved at all)")
            fig.tight_layout(); fig.savefig(os.path.join(OUT, f"gcd_mask_rows{rows}_D{D}.png")); plt.close(fig)

            fig, ax = plt.subplots(figsize=(7, 6.4), dpi=130)
            draw_triangle(ax, g, real / D, "app", f"Reproduction of the app (rows={rows}, Cell Density={D})")
            fig.tight_layout(); fig.savefig(os.path.join(OUT, f"repro_rows{rows}_D{D}.png")); plt.close(fig)

    # per-row brightness vs y/phi(y): why some rows are teal and others pink
    g, _ = build_grid(300, 100)
    ys = np.arange(2, 300); mean_live = []; boost = []
    for y in ys:
        m = (g["y"] == y) & (g["count"] > 0)
        mean_live.append(g["count"][m].mean() / 100); boost.append(y / euler_phi(int(y)))
    fig, ax = plt.subplots(figsize=(7, 4.5), dpi=130)
    sc = ax.scatter(boost, mean_live, c=ys, cmap="viridis", s=12)
    ax.set_xlabel("y / φ(y)   (how many residue classes the row length kills)")
    ax.set_ylabel("mean prime ratio of non-blank cells in row y")
    ax.set_title("Row colour is set by y/φ(y): rows with many small factors concentrate primes")
    fig.colorbar(sc, label="row y"); fig.tight_layout()
    fig.savefig(os.path.join(OUT, "row_brightness_vs_totient.png")); plt.close(fig)
    summary["row_brightness_corr_with_y_over_phi"] = float(np.corrcoef(boost, mean_live)[0, 1])

    summary["elapsed_s"] = round(time.time() - t0, 1)
    with open(os.path.join(OUT, "verify_summary.json"), "w") as f:
        json.dump(summary, f, indent=2)
    print(json.dumps(summary, indent=2))

if __name__ == "__main__":
    run()
