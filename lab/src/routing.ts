/** Pure URL helpers for the lab's History API routing (no DOM, so tests and the build can use them). */

/** '/methods/rho/' → '/methods/rho'; '/' stays '/'. Also folds /index.html away. */
export function normalizePath(pathname: string): string {
  const p = pathname.replace(/\/index\.html$/, '/').replace(/\/+$/, '');
  return p || '/';
}

/** The canonical URL path of a route key: '/methods/rho' → '/methods/rho/'. */
export const routeUrl = (route: string): string => (route === '/' ? '/' : `${route}/`);

/** Old shared links like /#/methods/rho → /methods/rho/ (and /#/glossary/prime → /glossary/#prime).
 *  Returns null when the hash is not an old lab route. Keep in sync with the inline script in lab/index.html. */
export function legacyHashToPath(hash: string): string | null {
  if (!hash.startsWith('#/')) return null;
  const p = hash.slice(1).replace(/\/+$/, '');
  const g = /^\/glossary\/(.+)$/.exec(p);
  if (g) return `/glossary/#${g[1]}`;
  return `${p}/`;
}

/** Should a click on this same-origin link be handled by the in-page router? Files, the archived 2018 page and
 *  build assets are real navigations. */
export function isLabPath(pathname: string): boolean {
  if (pathname.startsWith('/primes/legacy') || pathname.startsWith('/assets/')) return false;
  return !/\.[a-z0-9]+$/i.test(pathname);
}

/** Addresses that moved: old path (route key, no trailing slash) → new path with trailing slash. The build writes a
 *  small redirect page at each old address (scripts/prerender-lab.mjs) and the router maps them if one is opened
 *  inside the app. The query string and hash always travel along (A1's shareable ?layout=…&rows=… state). */
export const MOVED: Record<string, string> = {
  '/primes': '/graveyard/primes/',
  '/chapters/primes': '/graveyard/primes/',
  '/weak-keys/smooth': '/methods/smooth/',
};
/** The new path for a moved address, or null. '/primes/legacy/…' (the 2018 page) never moves. */
export function movedPath(pathname: string): string | null {
  if (pathname.startsWith('/primes/legacy')) return null;
  if (/^\/primes(\/|$)/.test(pathname)) return MOVED['/primes'];   // any other old /primes/… address that reached the 404 page
  return MOVED[normalizePath(pathname)] ?? null;
}
