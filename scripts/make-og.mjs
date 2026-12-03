/** Render the Open Graph images and site icons from the Lab's type and palette.
 *  Usage: node scripts/make-og.mjs
 *  Writes:
 *    lab/public/og.png              1200×630 Factoring Lab card
 *    lab/public/og-primes.png       1200×630 primes chapter card
 *    lab/public/favicon.svg, favicon.ico, apple-touch-icon.png
 *    app/public/og.png              1200×630 Parallax Primes card (GitHub Pages)
 *    app/public/favicon.svg, favicon.ico, apple-touch-icon.png
 */
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const executablePath = [process.env.CHROME_PATH, '/usr/bin/google-chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']
  .filter(Boolean).find((p) => existsSync(p));

const fontFile = (pkg, file) => join(root, 'node_modules/@fontsource-variable', pkg, 'files', file);
const asData = (buf, mime) => `data:${mime};base64,${Buffer.from(buf).toString('base64')}`;
const fileData = (p, mime) => asData(readFileSync(p), mime);

const SERIF_LATIN = fileData(fontFile('source-serif-4', 'source-serif-4-latin-opsz-normal.woff2'), 'font/woff2');
const SERIF_GREEK = fileData(fontFile('source-serif-4', 'source-serif-4-greek-opsz-normal.woff2'), 'font/woff2');
const SANS_LATIN = fileData(fontFile('plus-jakarta-sans', 'plus-jakarta-sans-latin-wght-normal.woff2'), 'font/woff2');

const FACE = `
@font-face { font-family: "Source Serif 4 Variable"; font-style: normal; font-weight: 200 900;
  src: url("${SERIF_LATIN}") format("woff2"), url("${SERIF_GREEK}") format("woff2"); }
@font-face { font-family: "Plus Jakarta Sans Variable"; font-style: normal; font-weight: 200 800;
  src: url("${SANS_LATIN}") format("woff2"); }
`;

/** Pollard's-rho walk: a tail feeding a loop, one meeting point filled. */
function rhoWalk({ cx = 230, cy = 200, r = 128, tail = 8, n = 28, gold = '#c9a227' } = {}) {
  const dots = [];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    dots.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), meet: i === 0 });
  }
  const j = dots[20];
  for (let i = 1; i <= tail; i++) {
    dots.push({ x: j.x - i * 16, y: j.y + i * 19, meet: false });
  }
  return dots.map((d) => d.meet
    ? `<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="8" fill="${gold}"/>`
    : `<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="5.5" fill="none" stroke="${gold}" stroke-opacity=".55" stroke-width="1.75"/>`).join('');
}

/** A quiet prime-spiral hint: rings of ticks, a few filled. */
function spiralTicks({ cx = 220, cy = 220, gold = '#0c7f77' } = {}) {
  const dots = [];
  const turns = 5;
  const per = 18;
  for (let i = 3; i < turns * per; i++) {
    const t = i / per;
    const a = t * Math.PI * 2 - Math.PI / 2;
    const r = 16 + t * 28;
    const primeish = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79].includes(i);
    dots.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), on: primeish });
  }
  return dots.map((d) => d.on
    ? `<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="4.2" fill="${gold}"/>`
    : `<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="3.4" fill="none" stroke="${gold}" stroke-opacity=".4" stroke-width="1.4"/>`).join('');
}

function cardPage({ mark, title, tagline, domain, figure, markColor }) {
  return `<!doctype html><html><head><meta charset="utf-8">
<style>
${FACE}
html, body { margin: 0; padding: 0; width: 1200px; height: 630px; background: #f7f1e6; }
.card { position: relative; width: 1200px; height: 630px; overflow: hidden; background: #f7f1e6; color: #2a2118;
  font-family: "Plus Jakarta Sans Variable", ui-sans-serif, sans-serif; }
.frame { position: absolute; inset: 28px; border: 1px solid rgba(90, 55, 20, .12); border-radius: 4px; pointer-events: none; }
.copy { position: absolute; left: 72px; top: 0; bottom: 0; width: 620px; display: flex; flex-direction: column; justify-content: center; }
.mark { font-family: "Source Serif 4 Variable", Georgia, serif; font-optical-sizing: none; font-variation-settings: "opsz" 48;
  font-weight: 600; font-size: 92px; line-height: 1; color: ${markColor}; margin: 0 0 16px; }
h1 { font-family: "Source Serif 4 Variable", Georgia, serif; font-optical-sizing: none; font-variation-settings: "opsz" 48;
  font-weight: 600; font-size: 68px; line-height: .98; letter-spacing: -0.02em; margin: 0 0 22px; color: #2a2118; }
.tag { font-weight: 500; font-size: 26px; line-height: 1.35; color: #574c40; margin: 0; max-width: 560px; }
.domain { margin: 28px 0 0; font-weight: 500; font-size: 18px; letter-spacing: .06em; color: #6f6356; }
.fig { position: absolute; right: 36px; top: 50%; transform: translateY(-52%); width: 440px; height: 440px; }
</style></head>
<body><div class="card">
  <div class="frame"></div>
  <div class="copy">
    <div class="mark">${mark}</div>
    <h1>${title}</h1>
    <p class="tag">${tagline}</p>
    <p class="domain">${domain}</p>
  </div>
  <svg class="fig" viewBox="0 0 440 440" aria-hidden="true">${figure}</svg>
</div></body></html>`;
}

function iconPage({ mark, color, size, background }) {
  const fs = Math.round(size * 0.62);
  return `<!doctype html><html><head><meta charset="utf-8">
<style>
${FACE}
html, body { margin: 0; padding: 0; width: ${size}px; height: ${size}px; background: ${background}; }
.g { width: ${size}px; height: ${size}px; display: grid; place-items: center;
  font-family: "Source Serif 4 Variable", Georgia, serif; font-optical-sizing: none;
  font-variation-settings: "opsz" 14; font-weight: 600; font-size: ${fs}px; line-height: 1; color: ${color}; }
</style></head><body><div class="g">${mark}</div></body></html>`;
}

function pngSize(buf) {
  if (buf[0] !== 0x89 || buf[1] !== 0x50) throw new Error('not a PNG');
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

async function render(page, html, { w, h, background = '#f7f1e6' }) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(50);
  const raw = await page.screenshot({ type: 'png', omitBackground: background === 'transparent', scale: 'device' });
  return Buffer.from(raw);
}

const CARDS = {
  lab: {
    file: join(root, 'lab/public/og.png'),
    html: cardPage({
      mark: 'ρ',
      title: 'Factoring Lab',
      tagline: 'Receipts for factoring ideas: which work, which don’t, and how fast they stop working.',
      domain: 'factoringlab.dev',
      markColor: '#c9a227',
      figure: rhoWalk(),
    }),
  },
  labPrimes: {
    file: join(root, 'lab/public/og-primes.png'),
    html: cardPage({
      mark: '▲',
      title: 'Prime spirals and “new patterns”',
      tagline: 'Why primes look patterned, why the pattern is divisibility, and why it cannot predict primes or break RSA.',
      domain: 'factoringlab.dev/graveyard/primes',
      markColor: '#0c7f77',
      figure: spiralTicks(),
    }),
  },
  pages: {
    file: join(root, 'app/public/og.png'),
    html: cardPage({
      mark: '▲',
      title: 'Parallax Primes',
      tagline: 'Why primes look patterned, and why the pattern can’t predict them.',
      domain: 'acmegeek.github.io/primes',
      markColor: '#0c7f77',
      figure: spiralTicks(),
    }),
  },
};

const LAB_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">
  <text x="8" y="13.2" text-anchor="middle" font-size="14" fill="#c9a227" font-family="Georgia, 'Times New Roman', serif">ρ</text>
</svg>
`;
const PAGES_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">
  <path d="M8 1.4 14.7 14.2H1.3z" fill="#0c7f77"/>
</svg>
`;

const browser = await chromium.launch({ executablePath, args: ['--headless=new', '--disable-gpu'] });
const context = await browser.newContext({
  viewport: { width: 1200, height: 630 },
  deviceScaleFactor: 2,
});
const page = await context.newPage();

for (const [name, spec] of Object.entries(CARDS)) {
  mkdirSync(dirname(spec.file), { recursive: true });
  const buf = await render(page, spec.html, { w: 1200, h: 630, background: '#f7f1e6' });
  // 2× screenshot is 2400×1260; downscale to the OG canonical size.
  const scaled = downscale(buf, 1200, 630);
  writeFileSync(spec.file, scaled);
  const { w, h } = pngSize(scaled);
  if (w !== 1200 || h !== 630) throw new Error(`${spec.file} is ${w}×${h}, expected 1200×630`);
  console.log('wrote', spec.file.replace(root + '/', ''), `${w}×${h}`, `${scaled.length} bytes`);
}

async function iconPng(mark, color, size, background) {
  const ctx = await browser.newContext({ viewport: { width: size, height: size }, deviceScaleFactor: 3 });
  const p = await ctx.newPage();
  const buf = await render(p, iconPage({ mark, color, size, background }), { w: size, h: size, background });
  await ctx.close();
  return fitMark(downscale(buf, size * 2, size * 2), size, background);
}

// Apple-touch (parchment ground) and ICO frames (transparent) for both sites.
const labTouch = await iconPng('ρ', '#c9a227', 180, '#f7f1e6');
writeFileSync(join(root, 'lab/public/apple-touch-icon.png'), labTouch);
const pagesTouch = await iconPng('▲', '#0c7f77', 180, '#f7f1e6');
writeFileSync(join(root, 'app/public/apple-touch-icon.png'), pagesTouch);
writeFileSync(join(root, 'lab/public/favicon.svg'), LAB_SVG);
writeFileSync(join(root, 'app/public/favicon.svg'), PAGES_SVG);

const labIco = [];
const pagesIco = [];
for (const s of [16, 32, 48]) {
  labIco.push(await iconPng('ρ', '#c9a227', s, 'transparent'));
  pagesIco.push(await iconPng('▲', '#0c7f77', s, 'transparent'));
}
writeIco(join(root, 'lab/public/favicon.ico'), labIco, [16, 32, 48]);
writeIco(join(root, 'app/public/favicon.ico'), pagesIco, [16, 32, 48]);
console.log('wrote icons for lab/ and app/');

await browser.close();

function downscale(png, w, h) {
  const py = `
import sys
from PIL import Image
from io import BytesIO
im = Image.open(BytesIO(sys.stdin.buffer.read()))
im = im.convert('RGBA').resize((${w}, ${h}), Image.Resampling.LANCZOS)
out = BytesIO()
im.save(out, format='PNG', optimize=True)
sys.stdout.buffer.write(out.getvalue())
`;
  const r = spawnSync('python3', ['-c', py], { input: png, encoding: 'buffer', maxBuffer: 20_000_000 });
  if (r.status) {
    process.stderr.write(r.stderr);
    throw new Error('downscale failed');
  }
  return r.stdout;
}

/** Shrink-wrap the mark with even padding so a descending ρ isn't clipped or off-center. */
function fitMark(png, size, background) {
  const py = `
import sys
from PIL import Image, ImageChops
from io import BytesIO

size = int(sys.argv[1])
background = sys.argv[2]
im = Image.open(BytesIO(sys.stdin.buffer.read())).convert('RGBA')

if background == 'transparent':
    bbox = im.split()[-1].getbbox()
else:
    hexcol = background.lstrip('#')
    if len(hexcol) == 3:
        hexcol = ''.join(c*2 for c in hexcol)
    br, bg, bb = tuple(int(hexcol[i:i+2], 16) for i in (0, 2, 4))
    px = im.load()
    w, h = im.size
    minx, miny, maxx, maxy = w, h, 0, 0
    found = False
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 8:
                continue
            if abs(r-br) + abs(g-bg) + abs(b-bb) > 18:
                found = True
                if x < minx: minx = x
                if y < miny: miny = y
                if x > maxx: maxx = x
                if y > maxy: maxy = y
    bbox = (minx, miny, maxx+1, maxy+1) if found else None

if bbox:
    glyph = im.crop(bbox)
else:
    glyph = im
pad = max(1, round(size * 0.14))
inner = max(1, size - pad * 2)
gw, gh = glyph.size
scale = min(inner / gw, inner / gh)
nw, nh = max(1, round(gw * scale)), max(1, round(gh * scale))
glyph = glyph.resize((nw, nh), Image.Resampling.LANCZOS)
if background == 'transparent':
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
else:
    hexcol = background.lstrip('#')
    if len(hexcol) == 3:
        hexcol = ''.join(c*2 for c in hexcol)
    rgb = tuple(int(hexcol[i:i+2], 16) for i in (0, 2, 4))
    canvas = Image.new('RGBA', (size, size), rgb + (255,))
canvas.paste(glyph, ((size - nw) // 2, (size - nh) // 2), glyph)
out = BytesIO()
canvas.save(out, format='PNG', optimize=True)
sys.stdout.buffer.write(out.getvalue())
`;
  const r = spawnSync('python3', ['-c', py, String(size), background], { input: png, encoding: 'buffer', maxBuffer: 20_000_000 });
  if (r.status) {
    process.stderr.write(r.stderr);
    throw new Error('fitMark failed');
  }
  return r.stdout;
}

function writeIco(dest, pngs, sizes) {
  // ICO with an embedded PNG per size (the Vista+ format). PIL's ICO writer often keeps only 16×16.
  const py = `
import sys, struct
from PIL import Image
from io import BytesIO
sizes = ${JSON.stringify(sizes)}
data = sys.stdin.buffer.read()
off = 0
payloads = []
for s in sizes:
    n = struct.unpack('>I', data[off:off+4])[0]
    off += 4
    im = Image.open(BytesIO(data[off:off+n])).convert('RGBA')
    off += n
    if im.size != (s, s):
        im = im.resize((s, s), Image.Resampling.LANCZOS)
    buf = BytesIO()
    im.save(buf, format='PNG', optimize=True)
    payloads.append((s, buf.getvalue()))
n = len(payloads)
offset = 6 + 16 * n
entries = bytearray(struct.pack('<HHH', 0, 1, n))
body = b''
for s, payload in payloads:
    entries += bytes([s if s < 256 else 0, s if s < 256 else 0, 0, 0])
    entries += struct.pack('<HHII', 1, 32, len(payload), offset)
    body += payload
    offset += len(payload)
sys.stdout.buffer.write(bytes(entries) + body)
`;
  const parts = [];
  for (const png of pngs) {
    const n = Buffer.alloc(4);
    n.writeUInt32BE(png.length);
    parts.push(n, png);
  }
  const r = spawnSync('python3', ['-c', py], { input: Buffer.concat(parts), encoding: 'buffer', maxBuffer: 20_000_000 });
  if (r.status) {
    process.stderr.write(r.stderr);
    throw new Error('ico failed');
  }
  const count = r.stdout.readUInt16LE(4);
  if (count !== sizes.length) throw new Error(`${dest} ICO has ${count} images, expected ${sizes.length}`);
  writeFileSync(dest, r.stdout);
  console.log('wrote', dest.replace(root + '/', ''), `${r.stdout.length} bytes`, `${count} sizes`);
}
