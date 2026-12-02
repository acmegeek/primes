# 08: Explainer spec — "patterned, but not predictable"

Status: **approved direction (Sam, 2026-12-02)**; packets below are tracked in `progress.md`.

The Lab answered the original question: the triangle is the small-prime sieve drawn as a picture,
and nothing in it predicts primes at large N or leaks factors. Sam asked to turn that into an
educational resource:

1. Tooltips for the jargon (Hardy–Littlewood, Chebyshev's bias, Euclid's orchard, …) with links to
   Wikipedia or other good sources.
2. A switch for the targeted grade level.
3. The Lab results told as a guided story.

overfit.bot (Sam's sibling project, `Z:\workspace\overfit`) went the same way, from "find an edge"
to "show honestly why the ideas die, with the receipts". This spec borrows its patterns where they fit.

## 1. Frame (UXcalibur: Shape)

**Audience, now:** curious students and teachers (middle school to undergrad), people who saw a
"primes have a hidden pattern" claim, and researchers who want the numbers. Sam stays a primary
user.

**Jobs:**
- **E1 Follow the story:** in about 10 minutes, understand why the picture looks patterned and why that
  cannot predict primes or break RSA.
- **E2 Decode a word:** any technical term explains itself where it appears, at my level, with a
  source to read next.
- **E3 Read at my level:** the same facts, worded for a 12-year-old or for a number theorist.
- **E4 Check the receipts:** every claim in the story links to a live experiment I can rerun and try to
  break.
- The existing jobs (see, explore, test, share; docs/06) are kept. Nothing is removed.

**Not in scope:**
- Accounts and progress tracking.
- Quizzes with scoring.
- Translations.
- A server.
- GitHub Pages deploy (separate decision).

## 2. What we take from overfit.bot

Observed in `Z:\workspace\overfit` (read only) and on https://overfit.bot:

| overfit.bot pattern | Here |
| --- | --- |
| One glossary source (`glossary.json`) feeds both the glossary page and hover tooltips | `app/src/edu/glossary.ts` feeds tooltips, the Glossary panel and the tests |
| Tooltips are progressive enhancement. Show on hover or keyboard focus; on touch, the first tap shows and a second tap follows | Terms are focusable buttons. Hover, focus or tap opens a Tippy tooltip; the "Full entry" link opens the glossary |
| Only the first mention of a term per section is linked | Same: the auto-linker marks the first mention per block |
| External links say "(external)" and use `rel="noopener noreferrer"` | Same, on every source link |
| "In short" TL;DR box at the top of explanatory pages | Each story chapter opens with a one-line "In short" |
| Receipts: claim, numbers, verdict, link to the full write-up | Each chapter has a receipt card: measured numbers, a verdict badge, and "Run it live" |
| "How things die": a small, named taxonomy of failure causes | "How pattern ideas die": *Just divisibility*, *Fakes do it too*, *Real but already known*, *No leak* |
| Honest limits are stated up front ("paper research, not advice") | A limits line: these are computer experiments over finite ranges, not proofs; links go to the theorems |
| A UXcalibur pass doc with Shape / Refine / Hone findings | The UXcalibur pass for this round is §6 |

## 3. Grade levels

Four levels with a persistent switch: top bar control, stored in `localStorage` (`ppr.level`), and
overridable by URL `?level=`.

| id | label | voice |
| --- | --- | --- |
| `kid` | Middle school | Short sentences, everyday analogies (skip counting, clocks), no symbols beyond × and ÷ |
| `teen` | High school (default) | Remainders, gcd, simple formulas, "mod" introduced in words |
| `uni` | Undergrad | Standard notation: φ, μ, log, asymptotics, correlation, z-scores |
| `pro` | Researcher | Precise statements, constants, references to papers |

The level changes:
- Glossary definitions (each term has text for all four levels; tests enforce this).
- The explainer steps.
- Story chapter text.
- The plain-language line on every Lab verdict. At Middle school and High school the technical verdict
  folds into "The numbers"; at Undergrad and Researcher it stays open.
- Numbers and charts never change with the level. Only the wording does.

## 4. Story ("Why primes look patterned")

A guided tour in a side sheet. Each chapter has: "In short", body text for the chosen level, **Show
me** (sets the main picture), a receipt (numbers from our runs, with a verdict badge), and **Run it
live** (opens that Lab card and runs it).

1. **The pattern:** the classic 300 × 100 triangle. Blank cells, rays, a near-mirror.
2. **It's divisibility:** colour the blanks by their factor. The gcd rule explains every blank cell
   but a few "chance zeros". Fractal dimension of the blanks 1.953, the same as a pure gcd mask.
   *Verdict: just divisibility.*
3. **The mirror, and the fake-primes test:** r ↔ y − r. Random "fake primes" with the same sieve keep the
   mirror (0.910 vs 0.915). *Verdict: fakes do it too.*
4. **Fairer than chance:** primes spread over the live columns more evenly than coin flips would
   (dispersion 0.13, where 1 = random). *Verdict: real, but already known.*
5. **Chebyshev's bias:** 3 mod 4 leads 1 mod 4 almost all the time. *Verdict: real, but already known.*
6. **Hardy–Littlewood:** twin and cousin prime counts, and Ulam lines, match the k-tuple predictions
   to within ~1–2%. *Verdict: real, but already known.*
7. **The honest RSA test:**
   - The learned triangle beats the gcd rule in 0 of 6 rows at 10¹⁵.
   - The information budget tops out at a fraction of a bit.
   - The semiprime leak test finds no leak, and its positive control is caught.
   *Verdict: no leak.*
8. **So what is it?** The sieve made visible. A list of what would change our minds.

Navigation: Previous/Next, chapter dots, ← → keys, URL `#story/3`. Esc closes.

## 5. Tooltips and glossary

- **Data:** `GlossaryTerm { id, term, aliases[], level texts {kid, teen, uni, pro}, links [{label, url}] }`.
  At least the terms below, plus the ones the story, explainer and verdicts use:
  - sieve, wheel, gcd, residue / remainder, modulus, prime-counting / PNT, φ, μ
  - Euclid's orchard, Chebyshev's bias, Hardy–Littlewood, twin primes, Ulam spiral
  - Fourier spectrum / Ramanujan sums, Miller–Rabin, fractal dimension, z-score, correlation
  - semiprime / RSA, mutual information, Mertens' theorem, Lemke Oliver–Soundararajan
- **Auto-linking:** a DOM pass wraps the first mention of each term in a block in
  `<button class="term" data-term>`. It skips headings, buttons, inputs, code, SVG and existing terms.
  The pass runs on the explainer, story and verdicts, and again after each Lab run.
- **Tooltip** (Tippy.js 6, theme `ppr`):
  - Contents: the term, the definition for the current level, up to two source links marked
    "(external)", and "Full entry".
  - Interactive, so the links can be clicked.
  - Opens on hover, focus or tap. Esc closes it.
  - Reduced motion means no animation.
  - The content is read at show time, so changing the level updates it.
- **Glossary panel:** an A–Z list with the same texts, and anchors `#glossary/<id>`.

## 6. UXcalibur pass for this round

- **Shape:**
  - The app now has a front door for learners ("Start the story"); the Lab stays the evidence room.
  - The top bar groups: Story · Why? · Lab · Glossary, with the level switch next to them.
- **Refine:**
  - Verdicts lead with a plain answer and a badge, then the numbers.
  - Tooltips never cover the control that opened them on a phone. They use `appendTo body` and
    flip placement.
- **Hone:**
  - Every term button has an accessible name and `aria-describedby` while open.
  - The level switch is a labelled `<select>` and announces its change.
  - External links are marked.
  - Focus returns to the opener when a sheet closes.
  - Colour is never the only cue (the badges have text).
- **Evidence rule:** predicted learning gains are not claimed. The checks are headless: every chapter
  renders at every level, every term resolves, there are no page errors, and the tooltip opens with
  links.

## 7. Packets and acceptance

- **P1 Glossary + tooltips:**
  - The data file covers ≥ 25 terms × 4 levels, with https links.
  - The auto-linker and Tippy are wired in.
  - Unit tests: complete data, unique ids and aliases, and the linker wraps only the first mention.
- **P2 Level switch:**
  - It persists across reloads and works from `?level=`.
  - It changes the explainer, tooltips, story and verdict text.
- **P3 Story:**
  - 8 chapters, each with level text, a receipt, Show me, and Run it live.
  - Deep links `#story/n`.
  - Screenshot checks: chapters 1, 3 and 7 at two levels.
- **P4 Verdicts:** each Lab card gets a plain line for each level, and the numbers fold at the lower
  levels.
- **P5 Docs + checks:**
  - README section.
  - `progress.md` entry.
  - `screenshot.mjs` covers the story, a tooltip and the glossary.
  - No page errors.
