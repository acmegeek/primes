# 09 · Factoring Lab: spec (factoringlab.dev)

Status: **all chapters live (A1–A5, B1–B7, C1–C3) on toy keys; not yet deployed** (see the end of this file and [progress.md](progress.md)).

Factoring Lab is the bigger sibling of the primes explainer. The primes app answered one question
honestly ("does the Parallax Primes pattern predict primes or help with RSA?" No, and here are the
receipts). Factoring Lab asks the general version: **which ideas for factoring actually work, which
don't, and how can you tell?** It's modeled on Sam's [overfit.bot](https://overfit.bot), which is a
graveyard of trading strategies with "receipts for the strategies that failed": the rule, the trial
count, a fixed test and a one-line verdict, grouped by *how things die*.

## 1. Site, name, and relation to the primes app

| | Primes explainer | Factoring Lab |
| --- | --- | --- |
| URL | `https://acmegeek.github.io/primes/` (unchanged) | `https://factoringlab.dev/` |
| Hosting | GitHub Pages, `.github/workflows/pages.yml` (unchanged) | Cloudflare Workers static assets via Wrangler |
| Content | The triangle, Story, Lab, Glossary, 2018 version | Everything in the primes explainer **as a chapter** (`/primes/`), plus halves A, B and C below |
| Cross-link | "Factoring Lab ↗" in the top bar; a "see all that and more" callout in the RSA chapter and the final chapter | Primes chapter links back to "All chapters" (`/`) instead |

**Decision: one repo, two build targets** (this repo), not a sibling repo.

- Both sites need the same Rust engine (`engine/`), the same committed `.wasm`, the same reading
  levels, glossary and tooltip code (`app/src/edu/`). In one repo a fix lands on both sites in one
  commit; a sibling repo would mean vendoring or publishing the engine and keeping two copies of
  the glossary in sync.
- The primes chapter on factoringlab.dev **is** the primes app: the same sources built a second
  time with `VITE_SITE=lab` into `dist-lab/primes/`. It keeps its `/primes/` base path, so nothing
  in the app had to change to live at a new address, and `factoringlab.dev/primes/legacy/` still
  serves the 2018 page.
- The GitHub Pages build is untouched: `pnpm build` → `dist/` with base `/primes/`, deployed by the
  existing workflow on push to `master`. The Factoring Lab build is separate: `pnpm build:lab` →
  `dist-lab/`, deployed only when Sam runs `pnpm ship`. Neither build reads the other's output.
- If Factoring Lab later outgrows this repo, `lab/` + `engine/` + `app/src/edu/` can be split out
  with `git subtree split`; nothing in the layout blocks that.

Repository layout after FL-1:

```
app/            primes explainer (Vite root for GitHub Pages and for the /primes/ chapter)
lab/            Factoring Lab shell: index.html, src/ (router, chapters, charts), public/_headers
engine/         Rust crate → wasm32 (sieve, Miller–Rabin, and now factoring: trial division, rho)
app/src/edu/    reading levels, glossary, tooltips: shared by both sites
vite.config.ts      primes build (unchanged behavior; VITE_SITE/VITE_OUT_DIR overrides only)
vite.lab.config.ts  Factoring Lab shell build
wrangler.jsonc      Cloudflare Worker "factoringlab": static assets from dist-lab/
scripts/build-lab.mjs   builds the shell, then the primes chapter into dist-lab/primes/
```

### Chapter A1 inside the lab (2026-12-02)

The primes explainer is chapter A1 at `/graveyard/primes/` (Half A is the graveyard, and `/graveyard/digits/` follows the same
scheme), mounted into the lab shell with `mountPrimes()` (`app/src/primes/app.ts`), the same module the GitHub Pages build
mounts standalone. The earlier addresses `/primes/` and `/chapters/primes/` are redirect pages to it that keep the query and
hash (`MOVED` in `lab/src/routing.ts`). A1's own tools (Story, Why this shape?, Lab, More) sit in a chapter bar under the
top bar, which is identical on every page (docs/10 §9). Every other lab page is a real path too (see §2); moving between them and A1 is a same-document
navigation, and leaving A1 unmounts it (workers, WebGL, listeners and tooltips released). Every chapter has
Further reading from `lab/src/references.ts`. Layout and rail decisions: docs/10 §8–9.

## 2. Information architecture

Top-level navigation (a persistent left rail on desktop, a menu on phones). Every page has a real path with
a trailing slash (`/graveyard/`, `/graveyard/digits/`, `/methods/`, `/methods/rho/`, `/weak-keys/…`, `/glossary/`,
`/about/`, `/graveyard/primes/`), so each chapter is a shareable, indexable link (`/methods/rho/`). Links are real
`<a href>`; a plain click is intercepted for a same-document History API transition (`lab/src/main.ts`), so the
shell, scroll and top bar behave as before. Glossary entries are `/glossary/#id`. Old `/#/methods/rho` links
are mapped to the real path on load (inline script in `lab/index.html` and `legacyHashToPath` in
`lab/src/routing.ts`). The route list is `window.__lab.routes()`.

**Prerendering.** `scripts/prerender-lab.mjs` (run by `pnpm build:lab`) loads the built lab in headless Chrome,
asks it for each route's static page (`__lab.snapshot(path)`: prose, headings, charts' captions, Further reading,
glossary text; live demos mount on the client) and writes `dist-lab/<path>/index.html` with a per-route
`<title>`, description, canonical, Open Graph and Twitter tags (the shared `og.png`; A1 keeps `og-primes.png`) and a
JSON-LD `Article`. It also writes `sitemap.xml` (every route, `https://factoringlab.dev/…/`) and `404.html` (the Not
found article, `noindex`). `lab/public/robots.txt` allows everything and names the sitemap. Pages read without
JavaScript; the client re-renders the same content on load.

1. **Home**: what the lab is, the three halves, the tally ("N ideas tested, N buried, N that work
   on weak keys"), and the reading-level switch.
2. **A. The graveyard: ideas that don't work.** One page per idea, each with a live test and a receipt.
3. **B. Methods that work, and how they scale.** One page per algorithm, each with a visualization,
   a "factor this" box (toy sizes) and a scaling chart.
4. **C. Weak keys: when RSA really breaks.** Toy keys only (section 6).
5. **Glossary** (shared with the primes app) and **About** (method, ethics, credits).

Every chapter page has the same skeleton, borrowed from the primes Story and from overfit.bot:

- **The idea** in one sentence at the current reading level.
- **Why it looks promising**: the picture or run that makes people believe it.
- **The test**, fixed in advance: what we measure, against which baseline, with which control.
- **The receipt**: a small table of numbers measured live in the reader's browser (or by the native
  runner for big runs), plus the verdict chip.
- **Where it breaks** (graveyard) or **how it scales** (methods).
- **Run it yourself**: the live control, seeded and reproducible.

### Verdicts ("how ideas die")

Same idea as overfit.bot's "How things die", and a superset of the primes app's fates:

| Chip | Meaning |
| --- | --- |
| **Just divisibility** | Fully explained by small primes dividing things |
| **Fakes do it too** | Random numbers with the same divisibility show the same effect |
| **No leak** | A test with a working positive control finds no usable information |
| **Real, already known** | A genuine effect predicted by known theory; it doesn't find factors |
| **Works only on weak keys** | Breaks keys built badly; proper keys are designed to avoid it |
| **Works, scales like …** | A real method; the receipt gives its measured growth rate |

### Reading levels and glossary

The four levels (Middle school, High school, Undergrad, Researcher) and their `localStorage` key
are shared with the primes app, so a reader's choice carries across `/` and `/primes/` on the same
origin. All chapter text is `Leveled`. Glossary terms are auto-linked with the same Tippy tooltips
and sources. New terms for FL: trial division, Pollard's rho, Floyd cycle detection, birthday
paradox, Pollard's p − 1, smooth number, B-smooth, quadratic sieve, ECM, batch GCD, Fermat's
method, L-notation, RSA modulus, semiprime.

## 3. Half A: the graveyard (ideas that don't work)

Each entry: why it looks promising → the test → the receipt → where it breaks.

| # | Idea | Test (fixed in advance) | Expected verdict |
| --- | --- | --- | --- |
| A1 | **Prime spirals and "new patterns"**: Ulam, Sacks, hex, wheels, Parallax Primes | The existing primes app as a chapter: gcd rule explains 100% of blanks, fake primes reproduce the motifs, learned pattern 0/6 at 10¹⁵ (E1), no semiprime leak (E12) | Just divisibility / Fakes do it too |
| A2 | **Last digits and digit patterns** in N, p, q | Joint table of (N mod 10, p mod 10, q mod 10) for 10⁵ semiprimes; compare with the uniform split over the 4 units mod 10; digit-sum = N mod 9 | Just divisibility (pure residue arithmetic) |
| A3 | **Machine learning predicts p mod k from N** | Train a small classifier (logistic + gradient boosting on bits/residues of N) on 10⁵ semiprimes of 32–48 bits, target p mod k for k ∈ {3, 5, 7} (softmax regression, K = k − 1 classes, since p is not divisible by k); 77 features (60 residues of N, its 16 low bits, a bias); held-out accuracy against the 1/(k − 1) chance rate with a 95% binomial band, with a planted-leak positive control (the same harness as E12) | No leak |
| A4 | **Search near √N** | Fermat's method on keys with gap \|p − q\| = 2^g for g from 1 to bits/2; iterations ≈ (p − q)²/(8√N). Fast for close primes, hopeless for random ones | Works only on weak keys (links to C2) |
| A5 | **Predict the next prime gap** | Compare gap sequences with Cramér's model and the Hardy–Littlewood-corrected model; predictive score of "gap rhythm" models vs ln N baseline | Real, already known (distribution), no prediction of individual gaps |
| A6 | (later) Digital roots, "6k ± 1 formulas", prime-generating polynomials | Each reduced to a residue statement plus a density check | Just divisibility |

## 4. Half B: methods that work, and how they scale

All run in Rust → WASM on 64-bit integers (u128 arithmetic for products) in a Web Worker. Bigger
than 64 bits is a later milestone (BigInt or a Rust bignum).

| # | Method | Visualization | Scaling chart (measured vs theory) |
| --- | --- | --- | --- |
| B1 | **Trial division** | Divisors struck off along a number line; wheel 2·3·5 skips shown | Divisions vs smallest factor p: ~ p/ln p (primes only) or p·φ(30)/30 (wheel) |
| B2 | **Pollard's rho** | The sequence xᵢ₊₁ = xᵢ² + c reduced mod the hidden p drawn as the Greek letter ρ: a tail of length μ leading into a cycle of length λ; Floyd's tortoise and hare marked | Iterations vs p: ~ √(πp/8) (birthday paradox) |
| B3 | **Smooth numbers: the idea the next three methods run on** | Density of B-smooth numbers Ψ(x, B)/x against Dickman ρ(u), colored by largest prime factor. Lead-in to p − 1, QS and ECM (it was C4 and is not about weak keys) | Measured share ÷ ρ(u): median near 1 |
| B4 | **Pollard's p − 1** | Bars of the factorization of p − 1 against the smoothness bound B | Success rate vs B on random primes (Dickman ρ) |
| B5 | **Toy quadratic sieve** | Sieve array over x² − N, smooth relations found, the GF(2) matrix and the dependency that gives x² ≡ y² | Relations needed vs factor-base size; time vs digits, L(1/2, 1) |
| B6 | **ECM** | A few curves tried in parallel; the one whose group order is smooth wins | Curves needed vs size of p, L_p(1/2, √2) |
| B7 | **The big picture** | All methods on one log-log chart; where RSA-2048 sits (off the chart) | Measured slopes vs exp, L(1/2), L(1/3) (GNFS, text only) |

## 5. Half C: weak keys (toy keys only)

| # | Attack | Demo |
| --- | --- | --- |
| C1 | **Shared factors: batch GCD** | Generate 1,000 toy 64-bit "keys" from a deliberately bad random generator that repeats some primes; product tree + remainder tree finds every key that shares a prime. Links to the real 2012 studies (Heninger et al., "Mining your Ps and Qs"; Lenstra et al.) as history, without touching real keys |
| C2 | **p and q too close** | Fermat's method from A4 (which links here) on toy keys with shrinking gaps; the receipt shows the gap where it becomes instant. Why FIPS 186 requires \|p − q\| > 2^(nlen/2 − 100) |
| C3 | **Smooth p − 1** | Pollard p − 1 from B4 on toy keys built with smooth p − 1, vs "safe" primes p = 2q + 1 |

## 6. Ethics and scope

- **Toy keys only.** Every key the site factors is generated in the reader's browser, at most
  64 bits in FL-1 (later perhaps up to ~100 bits), and is labeled as a toy. There is no upload of
  real keys, no PEM/SSH/X.509 parser, no scanning, and no network calls to fetch keys.
- Weak-key chapters explain **why proper key generation avoids each weakness** and link to the
  standards and the published research, as defense education.
- Claims are framed as measurements over finite ranges with stated controls, not proofs, exactly as
  in the primes app.

## 7. Deploy plan: Wrangler on Cloudflare

- **Worker** `factoringlab` with static assets only (no Worker script): `wrangler.jsonc` points
  `assets.directory` at `./dist-lab`. `not_found_handling: "404-page"`, `html_handling: "auto-trailing-slash"` (a
  route serves its `index.html`; `/graveyard` redirects to `/graveyard/`, the one canonical form).
- **Headers** (`lab/public/_headers`, copied into `dist-lab/`):
  - `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` on
    the whole site, so `crossOriginIsolated` is true and `SharedArrayBuffer` and real WASM threads
    (Rust + `wasm-bindgen-rayon` or hand-rolled atomics) become possible in a later milestone.
  - Removed under `/primes/legacy/*`, because the 2018 page loads jQuery from code.jquery.com,
    which doesn't send `Cross-Origin-Resource-Policy`.
  - `Content-Type: application/wasm` is set automatically for `.wasm`; long-lived `Cache-Control`
    for hashed `/assets/*`.
- **Domain**: `routes: [{ "pattern": "factoringlab.dev", "custom_domain": true }]` in
  `wrangler.jsonc`. On first deploy Wrangler creates the DNS record and certificate in the
  `factoringlab.dev` zone (the zone must be in the same Cloudflare account; an existing DNS record
  for the apex must be removed first).
- **Commands**: `pnpm build:lab` (build), `pnpm dev:lab` (Vite dev server for the shell),
  `pnpm preview:lab` (`wrangler dev` on the built output, with the real headers),
  `pnpm ship` (build + `wrangler deploy`; `pnpm deploy:lab` is an alias). Exact steps in [deploy.md](deploy.md).
- GitHub Pages keeps serving the primes app from `pages.yml`. No CI deploy to Cloudflare in FL-1;
  a later GitHub Action can use `cloudflare/wrangler-action` with an API token secret.

## 8. Milestones

| Milestone | Contents | Done when |
| --- | --- | --- |
| **FL-1** | Site shell and navigation, reading levels + glossary reused, the primes explainer as chapter A1 (first at `/primes/`, now `/graveyard/primes/`), cross-links both ways, `wrangler.jsonc` + `_headers` + scripts, B1 trial division and B2 Pollard's rho in Rust/WASM with the rho visualization and scaling chart | `pnpm test` green, `wrangler dev` serves the build with COOP/COEP and `crossOriginIsolated === true`, screenshots, primes Pages build unchanged |
| FL-2 | A2 digits, A4 Fermat / C2 close primes, B3 smooth-number density, B4 p − 1 / C3 smooth p − 1 | each with a receipt and a control |
| FL-3 | A3 ML harness (shared with E12), A5 gaps, C1 batch GCD | positive controls demonstrated |
| FL-4 | B5 toy QS, B6 ECM, B7 big picture; >64-bit arithmetic | scaling charts match L-notation slopes |
| FL-6 | Thirteen added chapters, in four batches; spec and sources in [docs/11](11-new-chapters-plan.md). All four batches done (28 chapters): C4 Wiener, C5 broadcast, C6 Coppersmith (known high bits), C7 ROCA toy, B5 Williams p + 1, B6 CFRAC, B9 NFS explained, B10 Shor simulation, A6–A9 graveyard additions (neural net, Benford, twins, magic) and A10 Quantum reality check | each with a receipt, a theory comparison and a control |
| FL-5 | WASM threads behind `crossOriginIsolated`, OG images, about/credits, CI deploy | Lighthouse and accessibility pass |
