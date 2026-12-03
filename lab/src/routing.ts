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
