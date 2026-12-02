# 06: UX plan (UXcalibur)

This plan applies **UXcalibur** (sibling repo `Z:\workspace\uxcalibur`, skill
`skills/uxcalibur/SKILL.md` + `references/process.md` / `spec-contract.md`; site
<https://uxcalibur.dev>). UXcalibur is an agent skill, not a library: it's a method — frame the
real work, map capabilities and evidence, assess design quality, design one coherent target
experience, specify flows and states, connect promises to supporting contracts, package bounded
implementation packets with acceptance checks, and track delivery in the spec. It works at three
scales: **Shape** (concepts, IA, journeys), **Refine** (interaction, hierarchy, type, responsive,
accessibility, feedback) and **Hone** (wording, focus, states, small continuity). Its rules we
adopt: separate observed behaviour from inference; never call predicted usability gains
measured; preserve existing capabilities; consider UX, DX and AX together.

**Evidence status:** this is a *review + target design from source inspection* (doc 01). The live
app was not exercised in a browser in FF-1; the first implementation packet must capture
before-screenshots and walk the journeys. To run the method formally during the build:
`npx uxcalibur@latest install --agent cursor --project` in the new app, then invoke `/uxcalibur`
with the packet scope (or read the skill from the sibling checkout directly).

## 1. Frame: audience and jobs

Audience (inferred): Sam and curious, mathematically-minded visitors; secondarily people who saw
the Gibney/Spivack "parallax" claim. Jobs, in priority order:

1. **J1 See the pattern** — get the striking picture immediately, at a nice size, without typing.
2. **J2 Understand what a cell is** — which numbers, why this colour, why blank.
3. **J3 Explore** — change rows/density/layout/N, zoom, hover numbers, follow a residue class.
4. **J4 Test an idea** — "is this real?": compare with models, run an experiment, see a verdict
   with numbers.
5. **J5 Share/cite** — link, image, data export, reproducible manifest.

## 2. Current experience (observed in source)

Blank page until *Generate!*; two unlabeled text inputs; no legend; no explanation of a cell;
misleading inspector labels (X/Y show numbers); slow, freezes at a few hundred rows; no zoom,
URL state, export or keyboard use (doc 01 §2, C1–C11). The picture is compelling; everything around
it asks the visitor to reverse-engineer it.

## 3. Target experience — "an instrument, with a guide"

Mental model / metaphor: **a microscope for the integers**. You put a *window* of integers on the
*stage*, choose a *lens* (layout) and a *stain* (channel/colour), and can switch on *overlays*
(models) to see what explains what. The legacy triangle is the first slide in the tray.

Layout (desktop ≥ 1200 px):

```
┌───────────────────────────────────────────────────────────────────────────┐
│ Parallax Primes   [Explore] [Explain] [Lab]            N: 1  ▸ jump  ⤴ share │
├──────────────┬───────────────────────────────────────────┬────────────────┤
│ Lens         │                                           │ Inspector      │
│  ◉ Triangle  │            full-bleed WebGL stage         │  cell (x,y)    │
│  ○ Wrap m    │          (pan/zoom, hover tooltip)        │  r mod y, gcd  │
│  ○ Ulam …    │                                           │  12/76 prime   │
│ Window       │                                           │  numbers list  │
│  Rows  [50]  │                                           │  factorisation │
│  Density[76] │                                           │  → mirror cell │
│ Stain        │                                           │                │
│  prime ratio │  legend: ▮▮▮▮ 0 … 0.5  ▢ none (shares a   │                │
│ Overlay      │          factor with row length)          │                │
│  vs model ▾  │                                           │                │
└──────────────┴───────────────────────────────────────────┴────────────────┘
```

- **Explore** (default): the classic 50×76 triangle renders on load in < 200 ms with a one-line
  caption: "Each circle is a column of 76 consecutive-row numbers; colour = share that are prime."
- **Explain**: a 6-step guided tour over the live canvas (scrollytelling, each step a real view
  state): (1) what a cell is (highlight one cell's 76 numbers), (2) blank = shares a factor with
  the row length (overlay gcd mask; 100% match counter), (3) symmetry r ↔ y−r and the half-cell
  axis, (4) peel the sieve layers 2→3→5→7 (animated), (5) shading = 1/ln n and y/φ(y),
  (6) "spot the real one" against fake primes. Ends with "what would a real discovery look like?"
  linking to the Lab.
- **Lab**: experiment cards (doc 03) — each with question, baseline, live metric, verdict badge
  (Beats baseline / Matches baseline / Inconclusive), and "open in Explore".

## 4. Refine: interaction and visual direction

- Controls: labelled numeric steppers with min/max and live validation ("Rows 2–5000"), presets
  (Sam's 50×76, 300×100, the repo's PPR-22/222/2222-100 images), sliders with debounced re-render,
  everything mirrored in the URL.
- Visual: dark-neutral stage (#0f1115) with the Classic palette available; default new palette
  cividis-like; typography Inter / JetBrains Mono for numbers; 8-px spacing rhythm; marks
  never smaller than 1 device px (switch to tiles).
- Feedback: progress bar per compute job with cancel; "computing 4.5 M integers… 23 ms" toast;
  stale-render dimming while recomputing.
- Responsive: < 900 px → panels become bottom sheets; stage remains first; touch: pinch/drag,
  tap = hover, long-press = pin.

## 5. Hone: states, language, accessibility

- States: empty (never — always a default view), loading (progressive rows), error ("That window
  is too large for this device; try ≤ 2·10⁸ integers or use the native CLI"), cancelled, huge-N
  slow path ("1024-bit window: testing 4,812 candidates…").
- Language: "blank" → "no primes (all share a factor with 30)" in tooltips; never claim prediction
  — verdicts phrased against baselines.
- Accessibility: all controls native/labelled; keyboard cell navigation (arrow keys move a focus
  ring on the canvas, Enter pins; inspector is the accessible text equivalent); palettes pass
  colour-blind simulation; `prefers-reduced-motion` disables tour animations; contrast ≥ 4.5:1.

## 6. Packets (UXcalibur-style, all **Not started**)

| id | result | depends on | acceptance (observable) |
| --- | --- | --- | --- |
| UX-0 | Baseline capture: screenshots + journey walk of the live app | — | before-images stored in `docs/ux/baseline/` |
| UX-1 | Explore shell: stage, panels, URL state, classic preset on load | ENG-1, VIZ-1 | 50×76 renders on load, counts equal Python golden; URL round-trips |
| UX-2 | Correct inspector + hover tooltip + factorisation | ENG-1 | clicking (x,y) shows real x, y, r, gcd, D numbers with factorisations |
| UX-3 | Legend + palettes + accessibility pass | UX-1 | legend always visible; keyboard navigation works; colour-blind check recorded |
| UX-4 | Explain tour (6 steps on live state) | UX-1, VIZ-2 | each step reproducible by URL; reduced-motion respected |
| UX-5 | Lab cards reading experiment manifests | ENG-3 | E1, E2, E8 cards show metric + verdict from JSON |
| UX-6 | Responsive/touch + export/share | UX-1 | 375-px layout usable; PNG/CSV/manifest export |

Progress is tracked in this table plus dated notes in `docs/progress.md` once building starts;
"Needs review" is separate from "Verified".
