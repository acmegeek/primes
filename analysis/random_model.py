"""
Null-model test: is there ANY structure in the PPR picture beyond "sieve + randomness"?

We build FAKE 'primes' with a Cramer-Granville style random model:
  * a number survives if it has no prime factor <= z  (z = 31 by default; primes <= z are kept),
  * each survivor is declared 'prime' independently with probability 1 / (ln n * prod_{p<=z}(1-1/p)).
Then we lay the fake primes out exactly like the app and compare every statistic with the real grid.
If the real and fake grids are statistically indistinguishable, the visible pattern contains
nothing beyond small-prime divisibility + pseudo-random primes.
"""
from __future__ import annotations
import json, os, sys
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

sys.path.insert(0, os.path.dirname(__file__))
from ppr_model import build_grid, max_number, primes_upto, sieve, model_gcd, compare
from verify_pattern import draw_triangle, symmetry_stats, OUT

def fake_prime_table(N: int, z: int, rng) -> np.ndarray:
    n = np.arange(N + 1, dtype=np.int64)
    alive = n > 1
    ps = primes_upto(z)
    for p in ps:
        alive &= (n % p != 0)
    boost = 1 / np.prod([1 - 1 / p for p in ps])
    prob = np.where(alive, np.minimum(1, boost / np.log(np.maximum(n, 3))), 0)
    fake = rng.random(N + 1) < prob
    fake[ps] = True
    return fake

def run(configs=((50, 76), (300, 100)), zs=(7, 31, 97, 331), seeds=5):
    rng = np.random.default_rng(20261202)
    result = {}
    for (rows, D), z in [(c, z) for c in configs for z in zs]:
        real_g, _ = build_grid(rows, D)
        gcd_pred = model_gcd(real_g)
        real_stats = dict(fit=compare(real_g["count"], gcd_pred), sym=symmetry_stats(real_g))
        fakes = []
        for s in range(seeds):
            fake_g, _ = build_grid(rows, D, fake_prime_table(max_number(rows, D) + 1, z, rng))
            fakes.append(dict(fit=compare(fake_g["count"], gcd_pred), sym=symmetry_stats(fake_g)))
            if s == 0 and z == 31:
                fig, axes = plt.subplots(1, 2, figsize=(12, 5.8), dpi=130)
                order = rng.permutation(2)
                grids = [real_g, fake_g]; labels = ["A", "B"]
                for ax, i, lab in zip(axes, order, labels):
                    draw_triangle(ax, grids[i], grids[i]["count"] / D, "app", f"Grid {lab}")
                truth = "A" if order[0] == 0 else "B"
                fig.suptitle(f"Spot the real primes (rows={rows}, D={D}). One grid uses real primes; the other "
                             f"uses RANDOM numbers that merely avoid factors <= {z}.  Answer: real = grid {truth}",
                             fontsize=10)
                fig.tight_layout(); fig.savefig(os.path.join(OUT, f"spot_the_real_rows{rows}_D{D}.png")); plt.close(fig)
        def agg(key_fn):
            v = np.array([key_fn(f) for f in fakes]); return dict(mean=float(v.mean()), sd=float(v.std()))
        result[f"rows={rows},D={D},z={z}"] = dict(
            real=dict(R2_vs_gcd=real_stats["fit"]["R2"], dispersion=real_stats["fit"]["dispersion"],
                      mirror_blank_agree=real_stats["sym"]["residue_mirror"]["blank_agree_frac"],
                      mirror_count_corr=real_stats["sym"]["residue_mirror"]["count_corr"],
                      mirror_mean_abs_diff=real_stats["sym"]["residue_mirror"]["mean_abs_diff_live"]),
            fake=dict(R2_vs_gcd=agg(lambda f: f["fit"]["R2"]), dispersion=agg(lambda f: f["fit"]["dispersion"]),
                      mirror_blank_agree=agg(lambda f: f["sym"]["residue_mirror"]["blank_agree_frac"]),
                      mirror_count_corr=agg(lambda f: f["sym"]["residue_mirror"]["count_corr"]),
                      mirror_mean_abs_diff=agg(lambda f: f["sym"]["residue_mirror"]["mean_abs_diff_live"])),
        )
    with open(os.path.join(OUT, "random_model_summary.json"), "w") as f:
        json.dump(result, f, indent=2)
    print(json.dumps(result, indent=2))

if __name__ == "__main__":
    run()
