/** Assert a chapter side note stays in the reading flow (no float, no hole, Watch it follows). */
export async function checkChapterAside(page, base, width, check, hash = '#/methods/rho') {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(base + hash);
  await page.waitForSelector('.ch-body h3');
  const r = await page.evaluate(() => {
    const hs = [...document.querySelectorAll('.ch-body > h3')];
    const idea = hs.find((h) => /the idea/i.test(h.textContent || ''));
    const watch = hs.find((h) => /watch it/i.test(h.textContent || ''));
    const side = document.querySelector('.ch-body > .side');
    const body = document.querySelector('.ch-body');
    if (!idea || !watch || !side || !body) return { skip: true };
    const ir = idea.getBoundingClientRect(), wr = watch.getBoundingClientRect(), sr = side.getBoundingClientRect(), br = body.getBoundingClientRect();
    let proseBottom = ir.bottom;
    for (let el = idea.nextElementSibling; el && el !== watch && el !== side; el = el.nextElementSibling) {
      const box = el.getBoundingClientRect();
      if (box.height) proseBottom = Math.max(proseBottom, box.bottom);
    }
    const style = getComputedStyle(side);
    const floated = style.float === 'left' || style.float === 'right';
    const hole = sr.left > br.left + Math.max(120, br.width * 0.35) && wr.top >= sr.bottom - 4 && sr.top >= proseBottom - 8;
    const gap = wr.top - Math.max(proseBottom, sr.bottom);
    return { skip: false, floated, hole, gap, float: style.float };
  });
  if (r.skip) { check(false, `${width}px ${hash}: idea / aside / Watch it not found`); return r; }
  check(!r.floated && !r.hole && r.gap >= -4 && r.gap < 80, `${width}px ${hash}: Watch it follows the idea callout (gap ${r.gap.toFixed(0)}px, float=${r.float}${r.hole ? ', hole' : ''})`);
  return r;
}
