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

Nothing is published until you push. From `Z:\workspace\primes`, once you are happy with the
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
