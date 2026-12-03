# Deploying to GitHub Pages

The app is a static site. Everything (the HTML, the JavaScript, the workers, the `.wasm` engine, and
the 2018 app) runs in the visitor's browser. GitHub Pages can host it at:

**https://acmegeek.github.io/primes/**

A production build sets Vite's `base` to `/primes/` so every asset is loaded from that path. Dev
(`pnpm dev`) still uses `/`. The new app is the site root; the 2018 version is at
`/primes/legacy/`.

CI uses the **committed** `app/src/wasm/primes_engine.wasm`. It does not install Rust. That keeps
the Action short and reproducible, and it matches what we already test locally. To refresh the
engine, run `pnpm build:wasm` on a machine with Rust and commit the `.wasm` before you push.

## One-time: point Pages at GitHub Actions

Do this once in the GitHub UI (the Action cannot do it for you):

1. Open the repo: https://github.com/acmegeek/primes
2. Go to **Settings → Pages**
3. Under **Build and deployment → Source**, choose **GitHub Actions**
   (if it currently says “Deploy from a branch”, switch it)
4. Save, if the page asks you to

The default branch is `master`. The workflow in `.github/workflows/pages.yml` runs on every push
to `master`, and from the Actions tab (**workflow_dispatch**).

## Go live

Nothing is published until you push. From the repo folder, once you are happy with the
local build:

```powershell
git log -1
git push origin master
```

Or, after the workflow file is already on `master`, open **Actions → Deploy to GitHub Pages →
Run workflow**.

The first run may pause on a **github-pages** environment approval. If it does, open the run and
approve it (Settings → Environments → github-pages). Later runs should go through on their own.

When the run is green, the site is at https://acmegeek.github.io/primes/

- New app: https://acmegeek.github.io/primes/
- 2018 app: https://acmegeek.github.io/primes/legacy/

A change can take a minute or two to appear. Hard-refresh if you still see the old 2018 page.

## Check a production build locally

```powershell
pnpm build
pnpm check:pages
```

That serves `dist/` under `/primes/` the way Pages will (including the `404.html` fallback) and
checks that assets load, the WASM engine is used, the Lab runs, and the 2018 app still works.

To click around yourself:

```powershell
pnpm build
node scripts/serve-pages.mjs
# then open http://127.0.0.1:4173/primes/
```

`pnpm preview` also serves the production build, at http://localhost:5179/primes/.

## What the workflow does

On each run it checks out `master`, sets up pnpm and Node 22, runs `pnpm install --frozen-lockfile`,
`pnpm test`, and `pnpm build`, then uploads `dist/` with `actions/upload-pages-artifact` and
publishes it with `actions/deploy-pages`. A `.nojekyll` file in `dist/` stops Jekyll from hiding
anything; `404.html` is a copy of the app so an unknown path under `/primes/` still loads it.

---

# Factoring Lab on Cloudflare (factoringlab.dev)

The primes explainer **stays on GitHub Pages** exactly as described above (`pages.yml` is unchanged,
`pnpm build` still writes `dist/` with base `/primes/`). Factoring Lab is a second build target of the
same repo: a static-assets-only Cloudflare Worker named `factoringlab`. `dist-lab/` holds:

| path | what |
| --- | --- |
| `/` | the lab home (prerendered) |
| `/graveyard/`, `/graveyard/digits/`, `/methods/`, `/methods/rho/`, `/weak-keys/…`, `/glossary/`, `/about/` (21 routes with A1) | every page is a real path, prerendered by `scripts/prerender-lab.mjs` with its article, title, description, canonical and Open Graph tags (readable without JavaScript); `/x` redirects to `/x/`. Old `/#/methods/rho` links are mapped to `/methods/rho/` in the browser |
| `/sitemap.xml`, `/robots.txt` | every route; robots allows all and points to the sitemap. Cloudflare's managed robots.txt, if enabled, is prepended to ours |
| `/graveyard/primes/` | chapter A1: the same primes explainer, mounted inside the lab (rail + top bar kept, its tools in a chapter bar). Its own `?layout=…` and `#story/3`, `#lab`, `#refs` deep links work as on Pages |
| `/primes/`, `/chapters/primes/` | redirect pages to `/graveyard/primes/` (full HTML of the target, canonical = the new URL, `location.replace(to + location.search + location.hash)`), so old `?layout=…&rows=…#story/3` links keep working. Not in the sitemap |
| `/weak-keys/smooth/` | redirect page to `/methods/smooth/` (smooth numbers became B3; same mechanism) |
| `/primes/legacy/` | the untouched 2018 page |
| `/404.html` | the Not found page, `noindex`, no canonical; unknown paths return HTTP 404 and show a Not found article. An old `/primes/…` path that lands here still forwards to `/graveyard/primes/` |

See `docs/09-factoring-lab-spec.md`.

## Check it locally (no Cloudflare login needed)

```bash
pnpm install
pnpm build:lab          # writes dist-lab/ (typechecks first, then prerenders every route; needs Chrome or Edge)
pnpm check:lab          # starts `wrangler dev` itself (and always stops it) and drives a headless browser through it
pnpm check:links        # optional: Further reading links still answer (skips offline; only 404s fail)
pnpm preview:lab        # or just serve it by hand at http://127.0.0.1:8787
```

`wrangler dev` runs the Workers asset server locally, so the `_headers` rules (COOP/COEP on everything
except `/primes/legacy/`, which loads jQuery from a CDN; plus `Strict-Transport-Security: max-age=31536000`,
with no `includeSubDomains` and no `preload`) and the 404 page behave as they will on Cloudflare.

## Go live (you run these; nothing here deploys by itself)

1. `pnpm install` (this pulls in `wrangler`).
2. `npx wrangler login` and approve in the browser.
3. In the Cloudflare dashboard, make sure the **factoringlab.dev** zone is in the same account you just
   logged into, and that the apex has no existing A, AAAA or CNAME record (a Custom Domain creates its own).
4. `pnpm ship`. This builds `dist-lab/` and runs `wrangler deploy`, which uploads the assets,
   creates the `factoringlab` Worker, and attaches `factoringlab.dev` as a Custom Domain (DNS record and
   certificate included; allow a few minutes).
5. Open https://factoringlab.dev/ and https://factoringlab.dev/graveyard/primes/ (and /primes/ and /chapters/primes/, which redirect there) and check the lab, a method page,
   and the 2018 page at `/primes/legacy/`. `https://factoringlab.<your-subdomain>.workers.dev` also works
   immediately (`workers_dev` is on) if DNS is slow.

Later deploys are just `pnpm ship` (`pnpm deploy:lab` is an alias). To add `www`, add a second `routes` entry in `wrangler.jsonc`
or a redirect rule in the dashboard.
