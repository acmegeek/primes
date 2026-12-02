"""
Falsification test: does the PPR pattern help predict primes in a block starting at a LARGE N?

Test 1 (wheel ceiling): for primorial wheels M, how often is a wheel survivor in [N, N+L) prime?
        Theory: precision ~ (M/phi(M)) / ln N  -> grows only like e^gamma * ln(p_max) (Mertens).
Test 2 (does the picture carry extra information?): learn the per-cell prime ratio of every
        (row length y, residue r) cell from the app grid at small N, then use it to predict the
        per-column prime counts of a block of the same shape starting at large N.
        Baseline = gcd/wheel model only (column dead iff gcd(r, y) > 1, otherwise (y/phi(y))/ln N).
        If the picture held information beyond divisibility, the learned model would win.
"""
from __future__ import annotations
import json, math, os, sys, time
import numpy as np
from sympy import isprime, primerange

sys.path.insert(0, os.path.dirname(__file__))
from ppr_model import build_grid, euler_phi
OUT = os.path.join(os.path.dirname(__file__), "out")

def primorial_upto(p):
    m = 1
    for q in primerange(2, p + 1):
        m *= q
    return m

def block_primes(N: int, L: int, presieve=list(primerange(2, 1000))) -> np.ndarray:
    """Exact primality of N..N+L-1: small-prime presieve, then BPSW (sympy.isprime) on survivors."""
    alive = np.ones(L, dtype=bool)
    for p in presieve:
        off = (-N) % p
        alive[off::p] = False
        if N <= p < N + L:
            alive[p - N] = True
    out = np.zeros(L, dtype=bool)
    for i in np.nonzero(alive)[0]:
        out[i] = isprime(N + int(i))
    return out

def test_wheels(Ns, L=200_000):
    res = []
    for N in Ns:
        t = time.time(); pr = block_primes(N, L); n = np.arange(N, N + L, dtype=object)
        row = dict(N=f"{N:.0e}", ln_N=round(math.log(N), 2), primes=int(pr.sum()),
                   baseline_1_over_lnN=round(1 / math.log(N), 4), wheels=[])
        for pmax in (2, 3, 5, 7, 13, 31, 97, 997):
            ps = list(primerange(2, pmax + 1))
            surv = np.ones(L, dtype=bool)
            for p in ps:
                surv[(-N) % p :: p] = False
            prec = pr[surv].sum() / surv.sum()
            theory = 1 / (math.log(N) * np.prod([1 - 1 / p for p in ps]))
            row["wheels"].append(dict(sieve_upto=pmax, candidates_frac=round(float(surv.mean()), 4),
                                      precision=round(float(prec), 4), theory=round(float(theory), 4),
                                      recall=round(float(pr[surv].sum() / pr.sum()), 4)))
        row["seconds"] = round(time.time() - t, 1)
        res.append(row)
    return res

def test_learned_vs_wheel(Ns, ys=(30, 64, 97, 210, 256, 299), D=200):
    g, _ = build_grid(300, 100)
    learned = {}
    for y, x, c, s in zip(g["y"], g["x"], g["count"], g["start"]):
        y = int(y); r = int(s) % y
        mid = int(s) + y * 50
        learned[(y, r)] = (c / 100.0) * math.log(mid)        # ratio * ln n  = scale-free density
    out = []
    for N in Ns:
        for y in ys:
            L = D * y
            pr = block_primes(N, L).reshape(D, y)          # column x = residue (N + x) mod y
            truth = pr.sum(axis=0).astype(float)
            lnN = math.log(N + L / 2)
            resid = [(N + x) % y for x in range(y)]
            wheel = np.array([0.0 if math.gcd(r, y) > 1 else D * (y / euler_phi(y)) / lnN for r in resid])
            learn = np.array([D * learned[(y, r)] / lnN for r in resid])
            # rescale learned so totals match the wheel (give it every advantage)
            if learn.sum() > 0:
                learn *= wheel.sum() / learn.sum()
            def nll(pred):
                lam = np.maximum(pred, 1e-9)
                return float((lam - truth * np.log(lam)).sum())
            out.append(dict(N=f"{N:.0e}", y=y, primes=int(truth.sum()),
                            sse_wheel=round(float(((truth - wheel) ** 2).sum()), 1),
                            sse_learned=round(float(((truth - learn) ** 2).sum()), 1),
                            poisson_nll_wheel=round(nll(wheel), 1), poisson_nll_learned=round(nll(learn), 1)))
    return out

if __name__ == "__main__":
    Ns = [10**6, 10**9, 10**12, 10**15, 10**18]
    t = time.time()
    w = test_wheels(Ns)
    lv = test_learned_vs_wheel([10**9, 10**12, 10**15, 10**18])
    wins = sum(1 for r in lv if r["sse_learned"] < r["sse_wheel"])
    summary = dict(wheel_ceiling=w, learned_vs_wheel=lv,
                   learned_beats_wheel=f"{wins}/{len(lv)} blocks (by squared error)",
                   total_sse_wheel=round(sum(r["sse_wheel"] for r in lv), 1),
                   total_sse_learned=round(sum(r["sse_learned"] for r in lv), 1),
                   elapsed_s=round(time.time() - t, 1))
    with open(os.path.join(OUT, "predict_blocks_summary.json"), "w") as f:
        json.dump(summary, f, indent=2)
    print(json.dumps(summary, indent=1))
