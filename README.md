# Parallax Primes

An interactive instrument for exploring the **Parallax Primes** pattern: integers stacked in a
triangle, each circle shaded by how many primes it holds. It is the 2018 *Parallax Primes Redux*
rebuilt for speed and understanding: a WebGL renderer, a sieve in a Web Worker, several layouts,
explanatory colour modes and a number inspector with factorisation.

- **Run it:** `pnpm install` then `pnpm dev`, and open <http://localhost:5178/>.
- **The 2018 app:** still available, untouched, at <http://localhost:5178/legacy/> (also in `legacy/`).
- **What the pattern is:** [docs/02-what-the-pattern-is.md](docs/02-what-the-pattern-is.md). In
  short, every blank cell is a column whose numbers all share a factor with the row length, and
  the near-mirror is gcd(r, y) = gcd(y − r, y).
- **Plans and specs:** [docs/](docs/README.md). Build progress is in [docs/progress.md](docs/progress.md).

## Commands

| command | what it does |
| --- | --- |
| `pnpm dev` | dev server on port 5178 (new app at `/`, 2018 app at `/legacy/`) |
| `pnpm build` | type-check, then build to `dist/` (includes `dist/legacy/`) |
| `pnpm preview` | serve the build on port 5179 |
| `pnpm test` | Vitest: sieve/π(x), Miller–Rabin and factorisation, and the classic grid checked against the Python reference cell by cell |
| `pnpm build:wasm` | rebuild the Rust engine (`engine/`) to `app/src/wasm/primes_engine.wasm`. Needs `rustup target add wasm32-unknown-unknown`. The built `.wasm` is committed, so the app works without Rust |
| `pnpm test:engine` | Rust unit tests for the engine (native, needs the MSVC linker on Windows) |
| `pnpm bench` | TypeScript sieve vs Rust/WASM on the same windows, checks they agree |
| `pnpm screenshot` | with `pnpm preview` running: headless Chrome/Edge smoke test that saves screenshots to `screenshots-local/` |
| `python analysis/verify_pattern.py` | research scripts (see `analysis/` and `docs/README.md`) |

Requires Node 20+ and pnpm. The screenshot script needs an installed Chrome or Edge (set
`CHROME_PATH` if it isn't found).

## Layout of the repo

```
app/        the new app (Vite + TypeScript, WebGL2, D3 zoom/colour scales)
  src/math/   sieve (prime windows, any start N), Miller–Rabin, Pollard rho, number theory
  src/render/ instanced WebGL mark renderer, spatial picking index
  src/ui/     inspector
legacy/     the original 2018 page, unchanged
analysis/   Python reference model and verification experiments
docs/       research notes, specs, UX plan, roadmap and progress log
tests/      Vitest suites + golden data generated from analysis/ppr_model.py
scripts/    headless screenshot / smoke test
```

The root `index.html` redirects to `legacy/` so the GitHub Pages URL keeps working until the new
app is deployed.

Credits: the original Parallax Primes by Marek Gibney, and the parallax idea by Shaun Gilchrist and
Nova Spivack.
