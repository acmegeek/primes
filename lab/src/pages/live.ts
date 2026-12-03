/** Chapter pages beyond B1/B2, by route. Each has a page (html) and a mount that runs its demo and receipt. */
import { digitsPage, gapsPage, mlPage, mountDigits, mountGaps, mountMl, mountSqrt, sqrtPage } from './graveyard';

export const LIVE: Record<string, { id: string; html: () => string; mount: () => Promise<void> }> = {
  '/graveyard/digits': { id: 'digits', html: digitsPage, mount: mountDigits },
  '/graveyard/ml': { id: 'ml', html: mlPage, mount: mountMl },
  '/graveyard/sqrt': { id: 'sqrt', html: sqrtPage, mount: mountSqrt },
  '/graveyard/gaps': { id: 'gaps', html: gapsPage, mount: mountGaps },
};
