/** The primes explainer's markup, shared by both builds (see app.ts):
 *  - standalone (GitHub Pages, app/index.html): the top-bar actions and the page body, exactly as before;
 *  - hosted (Factoring Lab chapter A1): the same, minus what the Lab shell already provides
 *    (reading level, theme toggle, the "Factoring Lab" link, the live-region) plus a Further reading drawer. */
export interface MarkupOptions {
  hosted: boolean;
  /** where the untouched 2018 page lives */
  legacyHref: string;
  /** hosted only: the chapter's Further reading list (HTML) */
  references?: string;
}

const HOSTED_MORE = `          <button type="button" id="btn-refs" class="menu-item" role="menuitem" aria-controls="refs">Further reading</button>
`;

const CREDITS = `Original JavaScript version by <a href="http://www.gibney.de/parallax_primes" target="_blank" rel="noopener noreferrer">Marek Gibney</a>
    · Shaun Gilchrist and Nova Spivack have discovered an interesting way to look at prime numbers <a href="http://www.novaspivack.com/science/we-have-discovered-a-new-pattern-in-the-prime-numbers-parallax-compression" target="_blank" rel="noopener noreferrer">here</a>.
    · <button type="button" class="linkish" id="credits-more">About this picture</button>
    · <span class="privacy-note">Every number is computed in your browser.</span>`;

/** Top-bar buttons. Standalone: Story, Why this shape?, Lab, Glossary, (level, Factoring Lab link, theme), More.
 *  Hosted (chapter A1): the Lab's own top bar already has the section links, Glossary, level, theme and About, so
 *  this is only the chapter's tools (Story, Why this shape?, Lab, More) plus the credits, for the chapter bar under it. */
export function actionsHtml(o: MarkupOptions): string {
  const story = `      <button type="button" id="btn-story" class="btn primary" aria-expanded="false" aria-controls="story">Story</button>
      <button type="button" id="btn-explain" class="btn" aria-expanded="false" aria-controls="explain" aria-label="Why this shape?"><span class="long">Why this shape?</span><span class="short" aria-hidden="true">Why?</span></button>
      <button type="button" id="btn-lab" class="btn" aria-expanded="false" aria-controls="lab">Lab</button>
`;
  const more = (hosted: boolean) => `      <div class="more-menu">
        <button type="button" id="btn-more" class="btn" aria-haspopup="menu" aria-expanded="false" aria-controls="more-items" title="${hosted ? 'Copy link, Save PNG, 2018 version, Chapter glossary, Further reading' : 'Copy link, Save PNG, 2018 version, About'}">More <span aria-hidden="true">▾</span></button>
        <div id="more-items" class="more-items" role="menu" aria-label="More actions" hidden>
          <button type="button" id="btn-link" class="menu-item" role="menuitem">Copy link</button>
          <button type="button" id="btn-png" class="menu-item" role="menuitem">Save PNG</button>
          <a class="menu-item" role="menuitem" href="${o.legacyHref}" target="_blank" rel="noopener">2018 version ↗</a>
          <button type="button" id="btn-about" class="menu-item" role="menuitem">${hosted ? 'About this picture' : 'About'}</button>
${hosted ? `          <button type="button" id="btn-glossary" class="menu-item" role="menuitem" aria-expanded="false" aria-controls="glossary">Terms in this chapter</button>\n${HOSTED_MORE}` : ''}        </div>
      </div>
`;
  if (o.hosted) return `<div class="ch-tools">\n${story}${more(true)}    </div>\n    <p class="credits-bar">${CREDITS}</p>`;
  return story + `      <button type="button" id="btn-glossary" class="btn" aria-expanded="false" aria-controls="glossary">Glossary</button>
      <label class="level-switch"><span>Reading level</span><select id="level" aria-describedby="level-hint"></select></label>
      <span id="level-hint" class="sr-only">Changes the wording of explanations, tooltips and Lab verdicts. The numbers stay the same.</span>
      <a class="btn lab-link" id="lab-link" href="https://factoringlab.dev/" target="_blank" rel="noopener" title="The graveyard of factoring ideas, the methods that work, and weak toy keys: this explainer and much more">Factoring Lab ↗</a>
      <span id="theme-slot"></span>
` + more(false);
}

const REFS = (o: MarkupOptions) => `  <div class="drawer" id="refs" hidden>
    <div class="drawer-card refs-sheet" role="dialog" aria-modal="false" aria-labelledby="refs-title">
      <header class="drawer-head">
        <h2 id="refs-title">Further reading</h2>
        <p class="hint">Encyclopedias, reference works and the original papers behind this chapter. Links open in a new tab.</p>
        <button type="button" class="btn icon close" id="refs-close" aria-label="Close">×</button>
      </header>
      <div class="drawer-body">${o.references ?? ''}</div>
    </div>
  </div>
`;

/** Credits bar, the three-column layout, the drawers and the Story sheet */
export function bodyHtml(o: MarkupOptions): string {
  return (o.hosted ? '' : `  <p class="credits-bar">${CREDITS}</p>

`) + `  <main class="layout">
    <aside class="panel controls" aria-label="View settings">
      <section>
        <h2>Presets</h2>
        <div class="chips" id="presets"></div>
      </section>

      <section>
        <h2><label for="layout">Layout</label></h2>
        <select id="layout"></select>
        <p class="hint" id="layout-hint"></p>
      </section>

      <form id="window-form" novalidate>
        <h2>Window</h2>
        <div class="field ppr-only">
          <label for="rows">Rows</label>
          <input id="rows" name="rows" inputmode="numeric" autocomplete="off" aria-describedby="rows-hint">
          <span class="hint" id="rows-hint">Row y holds y cells (2–5000)</span>
        </div>
        <div class="field ppr-only">
          <label for="density">Density</label>
          <input id="density" name="density" inputmode="numeric" autocomplete="off" aria-describedby="density-hint">
          <span class="hint" id="density-hint">Numbers per cell (the 2018 “Cell Density”)</span>
        </div>
        <div class="field numbers-only">
          <label for="count">Count</label>
          <input id="count" name="count" inputmode="numeric" autocomplete="off" aria-describedby="count-hint">
          <span class="hint" id="count-hint">How many integers to lay out</span>
        </div>
        <div class="field numbers-only">
          <label for="modulus" id="modulus-label">Modulus m</label>
          <input id="modulus" name="modulus" inputmode="numeric" autocomplete="off" aria-describedby="modulus-hint">
          <span class="hint" id="modulus-hint">Row width for Wrap; residue modulus for number layouts</span>
        </div>
        <div class="field">
          <label for="start">Start at N</label>
          <input id="start" name="start" autocomplete="off" spellcheck="false" aria-describedby="start-hint">
          <span class="hint" id="start-hint">Any whole number: 1, 1e12, 2^61-1…</span>
        </div>
        <p class="error" id="form-error" role="alert" hidden></p>
        <button type="submit" class="btn primary">Draw</button>
      </form>

      <section>
        <h2 id="stain-heading">Color by</h2>
        <div class="radio-list" id="colors" role="radiogroup" aria-labelledby="stain-heading"></div>
      </section>

      <section>
        <h2 id="shape-heading">Marks</h2>
        <div class="segmented" id="shapes" role="radiogroup" aria-labelledby="shape-heading"></div>
        <label class="check ppr-only"><input type="checkbox" id="axis"> Show the mirror axis (r ↔ y − r)</label>
        <label class="check only-3d"><input type="checkbox" id="see-through"> See-through: hide marks with no primes</label>
        <p class="hint only-3d">Drag to orbit · shift-drag to pan · wheel to zoom · shift + arrows to rotate · ⟳ to spin.</p>
      </section>
    </aside>

    <section class="stage" aria-label="Picture">
      <div class="status" id="status" aria-live="polite"></div>
      <div class="progress" id="progress" hidden><div></div></div>
      <canvas id="stage-canvas" tabindex="0" aria-label="Pattern. Use arrow keys to move between cells, Enter to pin, Escape to unpin, plus and minus to zoom, 0 to reset."></canvas>
      <canvas id="overlay-canvas" aria-hidden="true"></canvas>
      <div class="legend" id="legend"></div>
      <div class="zoom-buttons" role="group" aria-label="Zoom">
        <button type="button" class="btn icon" id="zoom-in" aria-label="Zoom in">+</button>
        <button type="button" class="btn icon" id="zoom-out" aria-label="Zoom out">−</button>
        <button type="button" class="btn icon" id="zoom-reset" aria-label="Fit to screen">⤢</button>
        <button type="button" class="btn icon only-3d" id="spin" aria-pressed="false" aria-label="Spin the 3-D view" title="Spin (drag to orbit, shift-drag to pan, shift + arrows to rotate)">⟳</button>
      </div>
      <div class="toast" id="toast" role="status" hidden></div>
    </section>

    <aside class="panel inspector" aria-label="Inspector">
      <h2>Inspector</h2>
      <div id="inspector" aria-live="polite"></div>
    </aside>
  </main>

  <div class="drawer" id="explain" hidden>
    <div class="drawer-card" role="dialog" aria-modal="false" aria-labelledby="explain-title">
      <header class="drawer-head">
        <h2 id="explain-title">Why does it look like this?</h2>
        <button type="button" class="btn icon close" id="explain-close" aria-label="Close">×</button>
      </header>
      <div class="drawer-body">
        <ol class="steps" id="explain-steps"></ol>
        <p class="hint">Want the whole argument, with the receipts? <button type="button" class="linkish" id="explain-to-story">Follow the story</button>.</p>
      </div>
    </div>
  </div>

  <div class="drawer lab-drawer" id="lab" hidden>
    <div class="drawer-card lab-sheet" role="dialog" aria-modal="false" aria-labelledby="lab-title">
      <header class="drawer-head">
        <h2 id="lab-title">Lab: is there more here than divisibility?</h2>
        <p class="hint">Each experiment runs live in a background worker on the Rust/WebAssembly engine. Verdicts are computed from the numbers you get, so change the inputs and try to break them.</p>
        <button type="button" class="btn icon close" id="lab-close" aria-label="Close">×</button>
      </header>
      <div class="drawer-body">
        <div id="lab-cards" class="lab-grid"></div>
      </div>
    </div>
  </div>

  <aside class="story-sheet" id="story" hidden role="dialog" aria-modal="false" aria-labelledby="story-title">
    <header class="story-head">
      <h2 id="story-title">Why primes look patterned</h2>
      <button type="button" class="btn icon close" id="story-close" aria-label="Close the story">×</button>
    </header>
    <div id="story-body"></div>
  </aside>

  <div class="drawer" id="glossary" hidden>
    <div class="drawer-card glossary-sheet" role="dialog" aria-modal="false" aria-labelledby="glossary-title">
      <header class="drawer-head">
        <h2 id="glossary-title">Glossary</h2>
        <button type="button" class="btn icon close" id="glossary-close" aria-label="Close">×</button>
      </header>
      <div class="drawer-body" id="glossary-body"></div>
    </div>
  </div>

` + (o.hosted ? REFS(o) : `  <div class="sr-only" id="announce" role="status" aria-live="polite"></div>
`);
}
