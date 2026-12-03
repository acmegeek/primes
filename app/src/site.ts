/** Which site this build is for. The same sources ship twice:
 *  - GitHub Pages (acmegeek.github.io/primes/): the default; links out to Factoring Lab.
 *  - Factoring Lab (factoringlab.dev/graveyard/primes/): the lab build defines VITE_SITE=lab; the link goes back to its home. */
export const SITE: 'pages' | 'lab' = import.meta.env.VITE_SITE === 'lab' ? 'lab' : 'pages';
export const FACTORING_LAB_URL = 'https://factoringlab.dev/';
/** Where "Factoring Lab" links point from inside the primes app. */
export const LAB_HOME = SITE === 'lab' ? '/' : FACTORING_LAB_URL;
