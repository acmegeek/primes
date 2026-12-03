/** Shared Open Graph / Twitter / canonical values for Factoring Lab and the primes chapter.
 *  Used by vite.lab.config.ts when it copies index.html to /chapters/primes/. */
export const LAB_ORIGIN = 'https://factoringlab.dev';

export type Social = {
  title: string;
  description: string;
  url: string;
  ogTitle: string;
  ogDescription: string;
  image: string;
  imageAlt: string;
  siteName: string;
};

export const LAB_HOME: Social = {
  title: 'Factoring Lab: which factoring ideas work, which don’t, and how they scale',
  description: 'Receipts for factoring ideas. A graveyard of prime patterns and factoring tricks that don’t work, the methods that do (trial division, Pollard’s rho and more) with live scaling charts, and weak toy keys. Pick your reading level.',
  url: `${LAB_ORIGIN}/`,
  ogTitle: 'Factoring Lab',
  ogDescription: 'Receipts for factoring ideas: which work, which don’t, and how fast they stop working.',
  image: `${LAB_ORIGIN}/og.png`,
  imageAlt: 'Factoring Lab — Receipts for factoring ideas: which work, which don’t, and how fast they stop working.',
  siteName: 'Factoring Lab',
};

export const LAB_PRIMES: Social = {
  title: 'Prime spirals and “new patterns” · Factoring Lab',
  description: 'An interactive explainer: why prime numbers look patterned, why the pattern is divisibility, and why it cannot predict primes or break RSA. Pick your reading level.',
  url: `${LAB_ORIGIN}/chapters/primes/`,
  ogTitle: 'Prime spirals and “new patterns”',
  ogDescription: 'Why primes look patterned, why the pattern is divisibility, and why it cannot predict primes or break RSA.',
  image: `${LAB_ORIGIN}/og-primes.png`,
  imageAlt: 'Prime spirals and “new patterns” — a chapter of Factoring Lab.',
  siteName: 'Factoring Lab',
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Icon links plus the Open Graph / Twitter / canonical block. iconBase is '' for the lab (root-absolute). */
export function socialHead(s: Social, { iconBase = '' }: { iconBase?: string } = {}) {
  const i = iconBase;
  return `  <link rel="canonical" href="${esc(s.url)}">
  <link rel="icon" href="${i}/favicon.ico" sizes="32x32">
  <link rel="icon" href="${i}/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="${i}/apple-touch-icon.png" sizes="180x180">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${esc(s.siteName)}">
  <meta property="og:title" content="${esc(s.ogTitle)}">
  <meta property="og:description" content="${esc(s.ogDescription)}">
  <meta property="og:url" content="${esc(s.url)}">
  <meta property="og:image" content="${esc(s.image)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(s.imageAlt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(s.ogTitle)}">
  <meta name="twitter:description" content="${esc(s.ogDescription)}">
  <meta name="twitter:image" content="${esc(s.image)}">`;
}

/** Replace the marked social-meta block in a built HTML page (lab home → primes chapter). */
export function retargetSocial(html: string, next: Social): string {
  const block = `<!-- social-meta -->\n${socialHead(next)}\n  <!-- /social-meta -->`;
  const out = html.replace(/<!-- social-meta -->[\s\S]*?<!-- \/social-meta -->/, block);
  if (out === html) throw new Error('retargetSocial: no social-meta block in HTML');
  return out.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(next.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(next.description)}">`);
}
