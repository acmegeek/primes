"""
Faithful re-implementation of the Parallax Primes Redux (PPR) grid from js/main.js,
plus the "explanatory" models we compare it against.

Layout recap (see docs/01-current-app.md):
  * Row y (y = 0 .. rows-1) has y cells, x = 0 .. y-1 (row 0 is empty).
  * Row y starts at  S(y) = 1 + D * y*(y-1)/2   (D = "Cell Density").
  * Cell (x, y) is the arithmetic progression  S(y)+x, S(y)+x+y, ..., S(y)+x+(D-1)*y
    i.e. row y is the block [S(y), S(y)+D*y) written as a D-by-y matrix; cell x = column x.
  * Colour: r = primes/D; r == 0 -> #EEEEEE; else rgb(255 - ceil(512*r), 127, 127) (clamped by CSS).
"""
from __future__ import annotations
import math
import numpy as np

# ----------------------------------------------------------------------------- primes
def sieve(n: int) -> np.ndarray:
    """Boolean array is_prime[0..n]."""
    s = np.ones(n + 1, dtype=bool)
    s[:2] = False
    for p in range(2, int(n ** 0.5) + 1):
        if s[p]:
            s[p * p :: p] = False
    return s

def primes_upto(n: int) -> list[int]:
    return [int(p) for p in np.nonzero(sieve(n))[0]]

def euler_phi(n: int) -> int:
    r, m, p = n, n, 2
    while p * p <= m:
        if m % p == 0:
            while m % p == 0:
                m //= p
            r -= r // p
        p += 1
    if m > 1:
        r -= r // m
    return r

# ----------------------------------------------------------------------------- grid
def row_start(y: int, D: int) -> int:
    return 1 + D * y * (y - 1) // 2

def max_number(rows: int, D: int) -> int:
    y = rows - 1
    return row_start(y, D) + D * y

def build_grid(rows: int, D: int, is_prime: np.ndarray | None = None):
    """Return dict of flat per-cell arrays (y, x, start, count, ratio) for the real app grid."""
    N = max_number(rows, D)
    if is_prime is None:
        is_prime = sieve(N + 1)
    ys, xs, starts, counts = [], [], [], []
    for y in range(1, rows):
        S = row_start(y, D)
        block = is_prime[S : S + D * y].reshape(D, y)      # row-major: k-th term of column x = S + x + k*y
        c = block.sum(axis=0)
        ys.append(np.full(y, y)); xs.append(np.arange(y)); starts.append(S + np.arange(y)); counts.append(c)
    g = dict(y=np.concatenate(ys), x=np.concatenate(xs), start=np.concatenate(starts),
             count=np.concatenate(counts).astype(float))
    g["ratio"] = g["count"] / D
    g["rows"], g["D"] = rows, D
    return g, is_prime

def app_color(ratio: float) -> tuple[float, float, float]:
    """Exactly the app's colour rule (CSS clamps negative red to 0)."""
    if ratio <= 0:
        return (0xEE / 255, 0xEE / 255, 0xEE / 255)
    red = max(0, min(255, 255 - math.ceil(ratio * 512)))
    return (red / 255, 127 / 255, 127 / 255)

# ----------------------------------------------------------------------------- models
# All models are evaluated row by row on the D-by-y matrix of numbers  S(y) + x + k*y.

def _row_matrix(y: int, D: int) -> np.ndarray:
    S = row_start(y, D)
    return S + np.arange(y, dtype=np.int64)[None, :] + y * np.arange(D, dtype=np.int64)[:, None]

def _small_prime_mask(M: np.ndarray, limit: int) -> np.ndarray:
    """True where the entry is itself a prime <= limit (only matters in the first rows)."""
    out = np.zeros(M.shape, dtype=bool)
    small = M <= limit
    if small.any():
        sp = sieve(limit)
        out[small] = sp[M[small]]
    return out

def _per_row(g, fn) -> np.ndarray:
    D = g["D"]; parts = []
    for y in range(1, g["rows"]):
        parts.append(fn(y, _row_matrix(y, D)))
    return np.concatenate(parts)

def model_flat(g) -> np.ndarray:
    """Null model: no sieve at all, every number prime with probability 1/ln n."""
    return _per_row(g, lambda y, M: (1 / np.log(np.maximum(M, 3))).sum(axis=0))

def model_gcd(g) -> np.ndarray:
    """Coprimality ('wheel mod y') model. All D terms of a column share the residue mod y, so the
    column is dead if gcd(column, y) > 1; otherwise each term is prime with probability
    (y/phi(y)) / ln n  (Dirichlet's theorem + prime number theorem)."""
    def f(y, M):
        col = M[0]
        live = np.gcd(col, y) == 1
        boost = y / euler_phi(y)
        P = np.where(live[None, :], np.minimum(1.0, boost / np.log(np.maximum(M, 3))), 0.0)
        P = np.where(_small_prime_mask(M, y), 1.0, P)   # the prime factor of y itself, if present
        return P.sum(axis=0)
    return _per_row(g, f)

def model_rough(g, P: int, also_gcd: bool = False) -> np.ndarray:
    """'Sieve by primes <= P' model: a number survives if it has no prime factor <= P
    (primes <= P count as prime). Survivors are prime with probability
    1/(ln n * prod_{p<=P}(1-1/p)) (Mertens-corrected density). With also_gcd, columns with
    gcd(column, y) > 1 are additionally zeroed (= the model also knows the row length)."""
    ps = primes_upto(P)
    boost = 1.0 / np.prod([1 - 1 / p for p in ps])
    def f(y, M):
        alive = M > 1
        for p in ps:
            alive &= (M % p != 0)
        if also_gcd:
            alive &= (np.gcd(M[0], y) == 1)[None, :]
        prob = np.where(alive, np.minimum(1.0, boost / np.log(np.maximum(M, 3))), 0.0)
        prob = np.where(_small_prime_mask(M, max(P, y)) & ~alive & ((M <= P) | (M <= y)), 1.0, prob)
        return prob.sum(axis=0)
    return _per_row(g, f)

# ----------------------------------------------------------------------------- metrics
def compare(real: np.ndarray, pred: np.ndarray) -> dict:
    resid = real - pred
    ss_res = float((resid ** 2).sum()); ss_tot = float(((real - real.mean()) ** 2).sum())
    r = float(np.corrcoef(real, pred)[0, 1]) if pred.std() > 0 else float("nan")
    real_blank = real == 0
    pred_dead = pred < 1e-9                      # model says "structurally no primes"
    tp = int((real_blank & pred_dead).sum())
    live = pred > 0
    # Poisson-style dispersion: ~1 means the residual is pure sampling noise
    disp = float(((resid[live] ** 2) / pred[live]).mean()) if live.any() else float("nan")
    return dict(
        R2=1 - ss_res / ss_tot if ss_tot else float("nan"),
        pearson_r=r,
        blank_cells=int(real_blank.sum()),
        blank_explained=tp,
        blank_recall=tp / max(1, int(real_blank.sum())),
        dead_precision=tp / max(1, int(pred_dead.sum())),
        dispersion=disp,
    )
