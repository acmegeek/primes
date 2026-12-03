# 10: Design language and UXCalibur pass (primes app + Factoring Lab)

Scope: a visual polish pass and a UXCalibur **Refine/Hone** pass (with two small **Shape** fixes) over both
sites: the primes explainer (GitHub Pages, `app/`) and Factoring Lab (Cloudflare, `lab/`). Sam asked for it to be
“a bit prettier” and pointed at [Riley-Coyote/mnemos-mcp](https://github.com/Riley-Coyote/mnemos-mcp) for style.
Method: UXCalibur (`Z:\workspace\uxcalibur\skills\uxcalibur`, SKILL.md + references/process.md; <https://uxcalibur.dev>).

## 1. What we borrowed from Mnemos, and what we didn't

Read (read-only clone on the build box, never vendored): its README and figures (`docs/images/*`), the
companion page CSS (`mnemos/companion/page/shared/room.css`, `fonts.css`) and its type/colour comments.
Mnemos is Apache-2.0 (earlier code MIT, see its NOTICE). **No Mnemos file, image, CSS or font file is copied.**
We borrowed *ideas* (which aren't copyrightable) and wrote our own CSS. Its fonts are OFL; we pull the same open
families from the `@fontsource-variable/*` npm packages (OFL-1.1, licences ship in `node_modules`).

| Mnemos idea | How it shows up here |
|---|---|
| A black “floor” with neutral surfaces told apart by **tone**, not divider lines (“hairlines make an interface busy, not organized”) | Four surfaces `--floor … --surface-3`; cards and receipts are plates of tone; lines are `--hair` (7% white) and only where a list needs them |
| **Three inks**, each AA for small text | `--ink-1/2/3`, checked by `tests/design.test.ts` against every surface |
| One **signal** colour, used for meaning | Teal for the primes app, gold for the lab, a separate blue **focus** ring |
| A small type scale on a **4px rhythm**; hierarchy from size + ink, not many sizes | 12 / 13 / 14 / 15 / 17 / 18 / 28 / 44 px, spacing `--s1…--s8` = 4…72 px |
| Inter for UI, **Inter Tight** for display, a serif (**Newsreader**) only for authored titles, **JetBrains Mono** only for numbers read off an instrument | Same roles: Story chapter titles and the hero’s italic word are Newsreader; receipts, tallies, step tables, codes are mono with tabular figures |
| Light-weight, large display headline beside an **engraved figure** | Lab hero: “Receipts for factoring ideas” at weight 330, “factoring” set in gold Newsreader, beside an engraved ρ drawn from our own `rhoLayout` geometry |
| Figures as plates with a numbered caption (“Fig. 4 │ Where it runs”) | `.fig-cap`: `Fig. B2.1 │ The walk x ↦ x² + c, seen mod the hidden prime p` |
| Two motion speeds and one easing, nothing that loops | `--quick .16s`, `--calm .42s`, `--ease cubic-bezier(.2,.7,.2,1)`; all off under `prefers-reduced-motion` |

What stays ours: the teal triangle mark and the gold ρ, the 2018 credits line, the verdict chips (“Fakes do it too”…),
the reading-level switch, the receipts, and **the canvas itself: the classic 2018 colours and every colour mode
are untouched** (only the chrome around the picture changed; `tests/colorblind.test.ts` still guards the legends).

## 2. Tokens (`app/src/design/tokens.css`, imported first by `app/src/styles.css`, so both sites share them)

**Palette**

| Token | Value | Role |
|---|---|---|
| `--floor` | `#0b0c0f` | page, top bar, rail |
| `--surface-1` | `#111318` | panels, cards, sheets |
| `--surface-2` | `#171a20` | receipts, Lab cards, inputs on panels |
| `--surface-3` | `#1f232a` | tooltips, menus |
| `--ink-1` / `--ink-2` / `--ink-3` | `#eceef1` / `#b4b9c2` / `#9198a3` | read / support / label (all ≥ 4.5:1 on every surface) |
| `--teal` / `--teal-ink` / `--teal-on` | `#2bb3a8` / `#7fe0d6` / `#04201e` | primes primary fill / teal as text / text on teal |
| `--gold` / `--gold-ink` / `--gold-on` | `#d8b043` / `#f2d47d` / `#1b1503` | lab primary fill / gold as text / text on gold |
| `--focus` | `#8ab4ff` | the one keyboard ring (≥ 3:1 on every surface) |
| `--v-*` | blue, amber, teal, red, orange, grey | verdict chip text (each ≥ 4.5:1 on surface-1/2) |
| `--hair`, `--hair-2`, `--fill*` | white at 7 / 14 / 5.5–9 % | the few lines; button and input fills |

**Type scale**: micro 12 (labels, captions) · small 13 (support, buttons) · body 14 · read 15 (Story prose) ·
lede 17 · h3 18 (Inter Tight 600) · h2 28 (Inter Tight 600, −0.02em) · hero 44 (Inter Tight 330, −0.03em).
Story chapter titles: Newsreader 500, 26px, optical size 36. Eyebrows and rail section labels: mono 12px caps, +0.08em.

**Components**
- *Buttons*: tone fill + 1px inner light, no border; primary = signal fill; ghost = text only; anything floating on
  the picture (`.stage .btn`) sits on a solid `--surface-2` plate because light colour modes make the stage white.
- *Cards* (lab chapters, Lab experiments): `--surface-1/2` plates, 12px radius, no border; hover lifts tone and 1px.
  Planned chapters are outlined (`--hair`) instead of dimmed, so their text keeps full contrast.
- *Receipts*: a `--surface-2` plate, rows split by `--hair`, numbers in mono tabular figures.
- *Callouts* (TL;DR, plain-language verdict, Factoring Lab pointer, ethics note): 2px signal rule on the left + 7% tint.
- *Tooltips*: dark `--surface-3` card with a `--hair-2` edge, term name in Inter Tight, links in the site’s signal ink.
- *Sheets/menus*: `--surface-1/3`, 16px radius, one soft shadow; drawers fade in (opacity only, so nothing moves under
  the pointer), the Story sheet slides 14px on narrow screens.
- *Figures*: `Fig. <chapter>.<n> │ caption` above SVGs and charts.

**Motion rules**: feedback (hover, press, colour) uses `--quick`; arrivals (lab page, Story chapter, drawer) use
`--calm`; one easing; no looping or decorative motion; `prefers-reduced-motion` removes all of it.

## 3. UXCalibur pass

Assignment: focused **Refine/Hone** (visual language, hierarchy, consistency, a11y) across both sites, plus small
**Shape** fixes where the layout got in the way. Evidence: rendered screens at 1280×800 and 390×844
(`scripts/design-shots.mjs`, before/after), source reading, and the automated checks. Not measured: real usability
with readers; predicted improvements stay predictions.

What already worked and was kept: the Story → show-me → receipt loop, reading levels, glossary tooltips, the fixed
viewport, receipts and verdicts, the one-row top bar with the More menu, the honest “toy numbers only” framing.

| # | Finding (observed) | Consequence | Fix | Scale | Priority |
|---|---|---|---|---|---|
| 1 | Lab title “Factoring Lab” rendered as a teal-bordered chip: the lab used class `plain`, which the app styles as a callout | Brand looked like an error box | Renamed to `brand-link` | Hone | P1 |
| 2 | Lab on phones: no chapter navigation (rail hidden ≤ 860px) and the top bar wrapped to two rows | Readers on phones could reach chapters only through the home cards | “☰ Chapters” button opens the rail as a drawer (Escape/scrim/choice closes, focus returns); section buttons move into it; one-row bar | Shape | P1 |
| 3 | Story open at 1101–1599px squeezed the picture to ~170px (three columns + sheet) | “Show me” changed a picture you could barely see | While the Story is open in that range, the inspector steps aside; it returns on close | Shape | P1 |
| 4 | Planned chapter cards were dimmed with `opacity:.72` | Summary text fell below AA contrast | Outlined, full-contrast cards with a mono “Planned · FL-2” label | Refine | P1 |
| 5 | Lab experiment cards each had a full-width teal Run button (11 identical primaries) | The eye lands on buttons, not questions | Run sits inline with its inputs at natural width; the question leads | Refine | P2 |
| 6 | No type system: one family at ad-hoc sizes; title, prose and data looked alike | Weak hierarchy; long Story prose tiring | Token type scale; display face for headings, serif for authored titles, mono only for measurements, 15px Story prose at 1.65 | Refine | P2 |
| 7 | Borders everywhere (panels, cards, receipts dashed, chips) and several unrelated accents (purple link-coloured nav, teal, gold, bright chips) | Busy, unfocused surfaces | Structure by tone; one signal per site; nav buttons in ink; verdict colours from one tuned set | Refine | P2 |
| 8 | Light tooltips on a dark UI, `#006f67` links | A flash of white on every hover; inconsistent | Dark tooltip card in the token palette | Hone | P3 |
| 9 | Focus ring was teal, the same as primary buttons and selected states | Focus could be confused with selection | One blue focus ring everywhere (≥ 3:1) | Hone | P2 |
| 10 | Zoom buttons and other stage controls used translucent fills | On white stages (light colour modes) they nearly disappeared | Solid plate + shadow for controls over the picture | Hone | P1 (found in the after-shots) |
| 11 | Trial-division “skipped” candidates were `#6b7280` text | Below AA | `--ink-3` text, dashed outline carries the “skipped” meaning | Hone | P2 |
| 12 | Primes app on phones: the triangle mark took a whole row | 3 rows of chrome above the picture | Mark beside the actions | Hone | P3 |
| 13 | Rho and trial charts had no captions | Readers had to infer what each figure shows | `Fig. B1.1/B1.2/B2.1/B2.2` captions | Hone | P3 |
| 14 | Fonts fell back to system faces (Inter was named, never loaded) | Different look per OS | Bundled OFL variable fonts; no font CDN (COEP-safe; tested) | Refine | P2 |

Trade-offs made explicit: the Story-open inspector hide (finding 3) removes hover details while the Story is open
on mid-size screens; they come back on close and stay visible ≥ 1600px. Bundled fonts add about 265 kB of Latin WOFF2 (Inter 48, Inter Tight 45, JetBrains Mono 40, Newsreader 132),
fetched on demand per `unicode-range` and cached; the serif is upright only (no italic file) to keep that down. No content was removed.

## 4. Verification

- `tests/design.test.ts`: 46 contrast pairs (inks, signals, verdicts, focus) read from the real token file, surface
  ordering, shared import, no font CDN.
- `tests/colorblind.test.ts` (unchanged) still passes: the canvas colour modes didn’t change.
- `check:lab` adds a phone pass (one-row bar, Chapters drawer by touch, Escape returns focus, ≥ 32px targets) and a
  keyboard pass (Skip link first, visible ring). `check:pages`, `check:layout`, `check:topbar` pass.
- Before/after screenshots: `node scripts/design-shots.mjs <dir>` (needs `pnpm build:lab`), 1280×800 and 390×844.

## 5. Next (not started)

- Light theme (tokens are ready for a `[data-theme=light]` block; needs its own contrast table).
- An “engraved” rendering mode for the triangle, in the spirit of the Mnemos figures, as a colour mode option.
- Run `check:explainer` again after updating its first-chapter assumption (stale since the Origins prologue).
