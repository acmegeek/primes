import { P } from './paths.mjs';
/** Assert chapter idea + side note layout: no floats, Watch it follows, and on wide pages
 *  the two sit side by side with Watch it above the fold. */
export async function checkChapterAside(page, base, width, check, hash = '#/methods/rho', height = 900) {
  await page.setViewportSize({ width, height });
  await page.goto(base + P(hash));
  await page.waitForSelector('.ch-body h3');
  const r = await page.evaluate(() => {
    const hs = [...document.querySelectorAll('.ch-body h3')];
    const idea = hs.find((h) => /the idea/i.test(h.textContent || ''));
    const watch = hs.find((h) => /watch it/i.test(h.textContent || ''));
    const side = document.querySelector('.ch-body .side');
    const body = document.querySelector('.ch-body');
    const block = document.querySelector('.idea-block');
    const panel = watch?.nextElementSibling?.classList.contains('panel-box') ? watch.nextElementSibling : document.querySelector('.ch-body > .panel-box');
    if (!idea || !watch || !side || !body) return { skip: true };
    const ir = idea.getBoundingClientRect(), wr = watch.getBoundingClientRect(), sr = side.getBoundingClientRect(), br = body.getBoundingClientRect();
    const pr = panel?.getBoundingClientRect();
    const brk = block?.getBoundingClientRect();
    const style = getComputedStyle(side);
    const floated = style.float === 'left' || style.float === 'right';
    const display = block ? getComputedStyle(block).display : '';
    const sideBySide = display === 'grid' && sr.left >= ir.right - 4 && Math.abs(sr.top - ir.top) < 48;
    const hole = !sideBySide && sr.left > br.left + Math.max(120, br.width * 0.35) && wr.top >= sr.bottom - 4 && sr.top >= ir.bottom + 20;
    const contentBottom = brk ? brk.bottom : Math.max(ir.bottom, sr.bottom);
    const gap = wr.top - contentBottom;
    return {
      skip: false, floated, hole, gap, float: style.float, sideBySide, display,
      watchTop: wr.top, panelTop: pr?.top ?? NaN, bodyW: br.width, vh: innerHeight,
    };
  });
  const label = `${width}×${height} ${hash}`;
  if (r.skip) { check(false, `${label}: idea / aside / Watch it not found`); return r; }
  check(!r.floated && !r.hole && r.gap >= -4 && r.gap < 80, `${label}: Watch it follows the idea (gap ${r.gap.toFixed(0)}px, float=${r.float}${r.hole ? ', hole' : ''})`);
  if (r.bodyW >= 760) check(r.sideBySide, `${label}: The idea and the side note sit side by side (body ${Math.round(r.bodyW)}px, display=${r.display})`);
  if ((width >= 1440 && height >= 900) || (width <= 1024 && height <= 700)) {
    check(r.watchTop >= 0 && r.watchTop < r.vh && r.panelTop < r.vh, `${label}: Watch it and the demo start above the fold (watch ${Math.round(r.watchTop)}, panel ${Math.round(r.panelTop)})`);
  }
  return r;
}
