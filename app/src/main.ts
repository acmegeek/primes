/** GitHub Pages entry (acmegeek.github.io/primes/): the primes explainer as a whole page. The same explainer
 *  is chapter A1 of Factoring Lab (lab/src/main.ts mounts app/src/primes/app.ts inside its own shell). */
import './styles.css';
import { bootLevel } from './edu/levels';
import { bootTheme } from './design/theme';
import { mountPrimes } from './primes/app';

const $ = (id: string) => document.getElementById(id) as HTMLElement;
bootLevel();
bootTheme();
mountPrimes({ root: $('primes-root'), actions: $('primes-actions'), hosted: false, legacyHref: './legacy/index.html' });
