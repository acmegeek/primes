# 10: Design language and UXCalibur pass (primes app + Factoring Lab)

Scope: a visual polish pass and a UXCalibur **Refine/Hone** pass (with two small **Shape** fixes) over both
sites: the primes explainer (GitHub Pages, `app/`) and Factoring Lab (Cloudflare, `lab/`). Sam asked for it to be
“a bit prettier” and pointed at [Riley-Coyote/mnemos-mcp](https://github.com/Riley-Coyote/mnemos-mcp) for style.
Method: UXCalibur (`../uxcalibur/skills/uxcalibur`, SKILL.md + references/process.md; <https://uxcalibur.dev>).

## 1. What we borrowed from Mnemos, and what we didn't

Read (read-only clone on the build box, never vendored): its README and figures (`docs/images/*`), the
companion page CSS (`mnemos/companion/page/shared/room.css`, `fonts.css`) and its type/color comments.
Mnemos is Apache-2.0 (earlier code MIT, see its NOTICE). **No Mnemos file, image, CSS or font file is copied.**
We borrowed *ideas* (which aren't copyrightable) and wrote our own CSS. Its fonts are OFL; we pull the same open
families from the `@fontsource-variable/*` npm packages (OFL-1.1, licenses ship in `node_modules`).

| Mnemos idea | How it shows up here |
|---|---|
| A black “floor” with neutral surfaces told apart by **tone**, not divider lines (“hairlines make an interface busy, not organized”) | Four surfaces `--floor … --surface-3`; cards and receipts are plates of tone; lines are `--hair` (7% white) and only where a list needs them |
| **Three inks**, each AA for small text | `--ink-1/2/3`, checked by `tests/design.test.ts` against every surface |
| One **signal** color, used for meaning | Teal for the primes app, gold for the lab, a separate blue **focus** ring |
| A small type scale on a **4px rhythm**; hierarchy from size + ink, not many sizes | 12 / 13 / 14 / 15 / 17 / 18 / 28 / 44 px, spacing `--s1…--s8` = 4…72 px |
| Inter for UI, **Inter Tight** for display, a serif (**Newsreader**) only for authored titles, **JetBrains Mono** only for numbers read off an instrument | Same roles: Story chapter titles and the hero’s italic word are Newsreader; receipts, tallies, step tables, codes are mono with tabular figures |
| Light-weight, large display headline beside an **engraved figure** | Lab hero: “Receipts for factoring ideas” at weight 330, “factoring” set in gold Newsreader, beside an engraved ρ drawn from our own `rhoLayout` geometry |
| Figures as plates with a numbered caption (“Fig. 4 │ Where it runs”) | `.fig-cap`: `Fig. B2.1 │ The walk x ↦ x² + c, seen mod the hidden prime p` |
| Two motion speeds and one easing, nothing that loops | `--quick .16s`, `--calm .42s`, `--ease cubic-bezier(.2,.7,.2,1)`; all off under `prefers-reduced-motion` |

What stays ours: the teal triangle mark and the gold ρ, the 2018 credits line, the verdict chips (“Fakes do it too”…),
the reading-level switch, the receipts, and **the canvas itself: the classic 2018 colors and every color mode
are untouched** (only the chrome around the picture changed; `tests/colorblind.test.ts` still guards the legends).

## 2. Tokens (dark values shown; §6 has the light theme) (`app/src/design/tokens.css`, imported first by `app/src/styles.css`, so both sites share them)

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
| `--v-*` | blue, amber, teal, red, orange, gray | verdict chip text (each ≥ 4.5:1 on surface-1/2) |
| `--hair`, `--hair-2`, `--fill*` | white at 7 / 14 / 5.5–9 % | the few lines; button and input fills |

**Type scale** (current faces and sizes are in §7; the first-pass Inter / Newsreader figures below were superseded):
micro 12 · small 13 · body 14 · read 16 · lede 18 · h3 22 · h2 28 · hero 42 (hero-sm 34). Eyebrows and rail
section labels: mono 12px caps, +0.08em.

**Components**
- *Buttons*: tone fill + 1px inner light, no border; primary = signal fill; ghost = text only; anything floating on
  the picture (`.stage .btn`) sits on a solid `--surface-2` plate because light color modes make the stage white.
- *Cards* (lab chapters, Lab experiments): `--surface-1/2` plates, 12px radius, no border; hover lifts tone and 1px.
  Planned chapters are outlined (`--hair`) instead of dimmed, so their text keeps full contrast.
- *Receipts*: a `--surface-2` plate, rows split by `--hair`, numbers in mono tabular figures.
- *Callouts* (TL;DR, plain-language verdict, Factoring Lab pointer, ethics note): 2px signal rule on the left + 7% tint.
- *Tooltips*: dark `--surface-3` card with a `--hair-2` edge, term name in Inter Tight, links in the site’s signal ink.
- *Sheets/menus*: `--surface-1/3`, 16px radius, one soft shadow; drawers fade in (opacity only, so nothing moves under
  the pointer), the Story sheet slides 14px on narrow screens.
- *Figures*: `Fig. <chapter>.<n> │ caption` above SVGs and charts.

**Motion rules**: feedback (hover, press, color) uses `--quick`; arrivals (lab page, Story chapter, drawer) use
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
| 7 | Borders everywhere (panels, cards, receipts dashed, chips) and several unrelated accents (purple link-colored nav, teal, gold, bright chips) | Busy, unfocused surfaces | Structure by tone; one signal per site; nav buttons in ink; verdict colors from one tuned set | Refine | P2 |
| 8 | Light tooltips on a dark UI, `#006f67` links | A flash of white on every hover; inconsistent | Dark tooltip card in the token palette | Hone | P3 |
| 9 | Focus ring was teal, the same as primary buttons and selected states | Focus could be confused with selection | One blue focus ring everywhere (≥ 3:1) | Hone | P2 |
| 10 | Zoom buttons and other stage controls used translucent fills | On white stages (light color modes) they nearly disappeared | Solid plate + shadow for controls over the picture | Hone | P1 (found in the after-shots) |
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
- `tests/colorblind.test.ts` (unchanged) still passes: the canvas color modes didn’t change.
- `check:lab` adds a phone pass (one-row bar, Chapters drawer by touch, Escape returns focus, ≥ 32px targets) and a
  keyboard pass (Skip link first, visible ring). `check:pages`, `check:layout`, `check:topbar` pass.
- Before/after screenshots: `node scripts/design-shots.mjs <dir>` (needs `pnpm build:lab`), 1280×800 and 390×844.

## 5. Next (not started)

- ~~Light theme~~ done, see §6.
- An “engraved” rendering mode for the triangle, in the spirit of the Mnemos figures, as a color mode option.
- Run `check:explainer` again after updating its first-chapter assumption (stale since the Origins prologue).

## 6. Light theme (default) and the refinement pass

Sam's feedback on the dark pass: "that's better. We should have a light mode too, I'm not a dark mode fan, but ok
to have a toggle. We can make it a bit crisper too, maybe a little more refined?" (UXCalibur **Refine/Hone**.)

**Theme mechanics.** `tokens.css` has one set of names and two values: `:root` is **light (the default)**,
`:root[data-theme="dark"]` is dark. `app/src/design/theme.ts` keeps the choice (Light / Dark / System) in
`localStorage['fl-theme']`, so the Lab and `/primes/` on factoringlab.dev share it live (a `storage` event updates
the other open page). A first visit is light even on a dark OS; System follows `prefers-color-scheme` live. An
identical inline script in `<head>` of `app/index.html` and `lab/index.html` sets `data-theme` and `color-scheme`
before first paint (no flash; `tests/theme.test.ts` runs both copies). The GitHub Pages primes site and
factoringlab.dev are different origins, so they do not share the choice. The control is a 34px icon button with a
three-item menu (same pattern as More: Enter opens, arrows move, Esc closes and returns focus).

**What follows the theme.** Everything that reads CSS variables, plus what cannot: the WebGL clear color and the
per-cell colors (`colorScene(scene, mode, theme)`, re-run on theme change), the overlay ring colors, the chart
series (`--trial`, `--teal`), the rho figure and arrow heads, the hero figure, tooltips, legends, the Lab cards.
The classic 2018 mode stays on white paper in both themes (and in dark its legend and zoom plates are solid).

**Light tokens** (all AA, checked by `tests/design.test.ts` for both themes):

| Token | Light | Role |
|---|---|---|
| `--floor` / `--surface-1` / `--surface-2` / `--surface-3` / `--surface-4` | `#f7f1e6` / `#fcf8f0` / `#f3ece0` / `#ece3d3` / `#e0d5c4` | parchment floor / cards a shade lighter / wells / hover / strong lines |
| `--overlay`, `--stage` | `#fcf8f0`, `#f4eee3` | menus, tooltips, sheets; behind the canvas (same value as `PALETTE.light.bg`) |
| `--ink-1/2/3` | `#2a2118` / `#574c40` / `#6f6356` | warm inks, AA on every surface |
| `--teal`, `--teal-ink`, `--teal-on` | `#0c7f77`, `#08665f`, `#fff` | primes fill, text, text on fill |
| `--gold`, `--gold-line`, `--gold-ink`, `--gold-on` | `#e4b44a`, `#8f6a00`, `#7a5a00`, `#1b1503` | Lab fill; line/border (≥ 3 : 1); text; text on fill |
| `--focus`, `--danger` | `#1f5fd6`, `#c4271f` | one ring everywhere |
| `--v-*` verdicts | deeper hues, each ≥ 4.5 : 1 on surface-1/2/overlay | |
| `--trial`, `--tort`, `--amber`, `--sky` | `#c2500a`, `#1d63c9`, `#a86500`, `#1d63c9` | chart series, ≥ 3 : 1 |
| `--field-line` | `#7a6e60` (dark `#8a7e6e`) | input borders ≥ 3 : 1 (WCAG 1.4.11) |

The accent is now four tokens (`--accent`, `--accent-ink`, `--accent-text`, `--accent-line`, plus `--accent-tint`)
that `body.lab` swaps to gold, so a gold fill never has to double as gold text (it cannot on white).

**Refinements (both themes).**
- Type: eight sizes (12 / 13 / 14 / 15 / 17 / 20 / 26 / 40), three line-heights (1.15 display, 1.4 UI, 1.6 prose),
  weights 400 / 500 / 600 (Inter variable, plus 550 for small labels), tighter display letter-spacing, `tnum` on
  every number column, receipts, axis and legend text.
- Space: padding, margin and gap in 4s and 8s (button 8×12, chip 4×12, panel 16).
- Shape: radii 6 / 8 / 12 (were 8 / 12 / 16); pills only for chips and status.
- Edges: on light, real 1px hairlines (`--hair`, `--hair-2`) and tiny shadows (`--shadow-s` for things floating on
  the picture, `--shadow` for sheets and menus); on dark, tone still does the work. Buttons and fields get a light
  border on light, none on dark.
- Charts: axes and grid use `shape-rendering: crispEdges`, 1px strokes, `--axis` / `--grid` tokens.
- Hi-DPI: the 2D overlay and WebGL buffers are sized by `devicePixelRatio` (capped at 2); the mark shader's soft
  edge is now one *device* pixel (`u_dpr`), where it was one CSS pixel, so circle edges are not soft at 2×.
- Color modes on a light stage: ink-on-paper (density darkens with density, prime = near-black, composite and dead
  cells pale), same hues for the sieve colors a notch deeper (orange and yellow retuned so they stay ΔE > 8 under
  deuteranopia).

**UXCalibur findings, light/dark pass** (finding, consequence, fix, priority):

| # | Finding | Consequence | Fix | Pri. |
|---|---|---|---|---|
| 15 | Forced dark only | Sam prefers light; bright rooms and print-like reading suffer | Light default, Light/Dark/System, persistent and shared | high |
| 16 | `.ext-hint` "(external)" used `opacity: .8` | On light it measured 4.36 : 1 (< 4.5) in the glossary; found by the new on-screen contrast scan, not by the token tests | solid `--ink-3` color, no opacity | high |
| 17 | A gold fill cannot be gold text on white (1.7 : 1) | Gold links, rules and marks would vanish on light | split into `--gold` (fill), `--gold-line` (≥ 3 : 1), `--gold-ink` (text); accent tokens per site | high |
| 18 | WebGL clear color and per-cell colors were fixed dark | A light UI around a black picture; low-contrast marks if just inverted | theme-aware `colorScene`, `PALETTE`, recolour on theme change | high |
| 19 | Fields had no visible boundary in either theme | Hard to find inputs (1.4.11) | `--field-line` ≥ 3 : 1, focus ring now also shows on inputs (the old `outline: none` is gone) | med |
| 20 | Chart marks, axes and the arrow head were hard-coded colors | Would not follow the theme | tokens and CSS classes | med |
| 21 | Soft 1-CSS-pixel mark edge at 2× DPR | Blurry circles on retina | one-device-pixel feather | med |
| 22 | Mixed paddings (5, 6, 7, 10, 14, 18px) | Uneven rhythm | 4/8 scale throughout | low |
| 23 | Story sheet top offset assumed the old bar height | Sheet overlapped the bar by a few px | 60px (52px when docked at ≥ 1101px) to match the 51px bar | low |

Trade-offs: light tooltips and sheets use a hairline plus shadow rather than tone, so the tooltip arrow has no
border; `.btn.primary` on gold in light carries a 1px `--gold-line` border because the fill alone is 1.7 : 1 on
white; dark keeps the original look except for the smaller radii and the new field borders.

**Verification.** `tests/design.test.ts` (both themes, plus "same names in both" and stage = `PALETTE`),
`tests/colorblind.test.ts` (both themes), `tests/theme.test.ts` (default, resolution, the inline scripts).
`scripts/lib/contrast-scan.mjs` measures real on-screen text (HTML and SVG, translucent backgrounds composited)
and is run by `check:layout` (main view, menus, Story with tooltip, Lab, Glossary, Explain; desktop and phone;
both themes) and `check:lab` (home, graveyard, planned, glossary, about, rho with chart, trial, tooltip, `/primes/`,
phone drawer; both themes). They also cover: light on first visit with a dark OS, the keyboard path through the
menu, WebGL background following the theme, classic stays white, first paint with JavaScript blocked, System
following the OS live, cross-page sync, hi-DPI canvas sizes, ≥ 32px touch targets, and the 2px `--focus` ring.
Screenshots: `node scripts/design-shots.mjs <dir> [light|dark|both]` (`SHOT_DPR=2` for hi-DPI).

## 7. Type (Source Serif 4 + Plus Jakarta Sans) and parchment

Sam's feedback on the light pass: "much better, but we should use some nicer fonts. 2 fonts, a sans and a
serif, both more upscale and fancier but still readable. And maybe a touch of warmth/parchment, with some
light shadows." He compared three OFL pairings in a temporary Type preview (Fraunces + Instrument Sans,
Cormorant Garamond + Manrope, Source Serif 4 + Plus Jakarta Sans) and picked **Source Serif 4 + Plus Jakarta
Sans** ("C!").

**The pairing.** Self-hosted via `@fontsource-variable/source-serif-4` (opsz + italic),
`@fontsource-variable/plus-jakarta-sans`, and `@fontsource-variable/jetbrains-mono` for tabular numerals.
No font CDN (COEP-safe). The serif is used for headings, Story prose, the Lab lede and display text; the sans
is used for UI, labels and controls. Optical size 48 on display (72 on the lab hero), 18 on prose. Scale:
micro 12 · small 13 · body 14 · read 16 · lede 18 · h3 22 · h2 28 · hero 42 (hero-sm 34); tight / UI / read
line-heights 1.14 / 1.4 / 1.6.

The Type preview switcher, `localStorage['fl-type']` persistence, the `<head>` script bits, and the unused
Fraunces / Instrument Sans / Cormorant / Manrope packages are gone. A leftover `fl-type` value already in a
visitor's storage is ignored and is not read or cleared.

**Parchment.** Light floor `#f7f1e6`, cards `#fcf8f0`, warm brown inks, gold-brown accents, shadows tinted
`rgba(90, 55, 20, …)` instead of cool gray, and a very faint paper grain on the floor (an SVG fractal-noise
tile at ~4% opacity; cards and the canvas stay clean). Dark is slightly warmed (`#110f0c` floor, cream inks).
The WebGL stage, charts and tooltips follow; classic 2018 colors stay on white.

Final light screenshots (DPR 2): lab home, the rho chapter, and the primes Story, under
a local screenshot folder (not in the repo).

## 8. Chapter pages on wide screens

- The chapter head is compact: the eyebrow and the verdict chip share a row, the title follows tightly,
  and the lede is `--t-read` (16px) rather than `--t-lede`. Section headings (`h3`) use a 28px top
  margin instead of 48px, so "Watch it" and its demo start higher on the page.
- When the main column is at least 760px, "The idea" and the side note sit side by side in a 60/40
  grid (`.idea-block`, a container query on `.ch-body`). Narrower columns stack them. No floats.
- Prose stays at about 65ch when it is in a single column; figures and "Watch it" panels span the body
  column, and the scaling chart and its receipt sit side by side from 1680px (`.fig-row`).
- A right column (`.ch-aside`): "On this page" (built from the chapter's h3s, the section being read is
  highlighted) and Further reading. Sticky beside the body from 1280px; below that it follows the text,
  with the references in two columns.
- The chapter is capped at 1760px and centered, so 1920 and 2560 fill without stretching the measure.
- The rho figure stacks by its panel's width (a container query), not the window's.

## 9. Rail and chapter tools (chapter A1, the primes explainer)

The explainer brings its own left column (controls, 288px) and an inspector (328px). Two left columns would
leave the picture too little room, and folding chapter navigation into the controls column would mix
wayfinding with manipulation in one long scroll. So in A1 the lab rail collapses to a 56px strip of chapter
codes (⌂, A1…C3, Aa, i). It keeps "where am I" and one-click switching. » opens the full rail as an overlay
drawer (the same pattern as the phone drawer, closed by Escape or the scrim, with focus returned). The names
stay in the DOM, visually hidden, so screen readers still read them. Phones keep "☰ Chapters".

**The top bar is the same on every page** (Graveyard, Methods, Weak keys, Glossary, reading level, theme, About; the
links live in `#section-links`). A1 used to swap its own controls into the top bar, so it looked like a separate app and
overflowed at 1280px. Its tools now sit in a **chapter bar** (`#chapter-bar`, the first child of `#lab-main`, hidden on
every other page): Story, Why this shape?, Lab and More ▾ on the left, the credits (Marek Gibney's 2018 idea, attribution
kept) on the right with an ellipsis when narrow. More holds Copy link, Save PNG, the 2018 version, About this picture,
Terms in this chapter (the explainer's own glossary drawer, kept apart from the lab's Glossary page) and Further reading.
The More menu opens inside the chapter area (`z-index` above the stage, `check:lab` verifies it is not clipped or covered).
The bar uses the top bar's hairline and `--bar` color and wraps at 860px and narrower.

**Decision: A1 keeps its 56px strip rail at every width.** We considered showing the full rail from 1700px up so A1
matched the rest. We dropped it: A1 is already three columns (controls 288px, the picture, inspector 328px), and a 240px rail
beside them leaves the picture less than 900px at 1920 and fights its own layout choices. The strip plus » drawer gives the
same navigation, the names stay in the DOM, and nothing about it is half built.
