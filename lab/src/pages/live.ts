/** Chapter pages beyond B1/B2, by route. Each has a page (html) and a mount that runs its demo and receipt. */
import { ecmPage, mountEcm, mountPm1, mountQs, mountScaling, pm1Page, qsPage, scalingPage } from './methods-b';
import { batchGcdPage, closePage, mountBatchGcd, mountClose, mountSmooth, mountSmoothPm1, smoothPage, smoothPm1Page } from './weakkeys';
import { digitsPage, gapsPage, mlPage, mountDigits, mountGaps, mountMl, mountSqrt, sqrtPage } from './graveyard';

export const LIVE: Record<string, { id: string; html: () => string; mount: () => Promise<void> }> = {
  '/graveyard/digits': { id: 'digits', html: digitsPage, mount: mountDigits },
  '/graveyard/ml': { id: 'ml', html: mlPage, mount: mountMl },
  '/graveyard/sqrt': { id: 'sqrt', html: sqrtPage, mount: mountSqrt },
  '/graveyard/gaps': { id: 'gaps', html: gapsPage, mount: mountGaps },
  '/methods/pm1': { id: 'pm1', html: pm1Page, mount: mountPm1 },
  '/methods/qs': { id: 'qs', html: qsPage, mount: mountQs },
  '/methods/ecm': { id: 'ecm', html: ecmPage, mount: mountEcm },
  '/methods/scaling': { id: 'scaling', html: scalingPage, mount: mountScaling },
  '/weak-keys/batch-gcd': { id: 'batch-gcd', html: batchGcdPage, mount: mountBatchGcd },
  '/weak-keys/close': { id: 'close', html: closePage, mount: mountClose },
  '/weak-keys/smooth-pm1': { id: 'smooth-pm1', html: smoothPm1Page, mount: mountSmoothPm1 },
  '/weak-keys/smooth': { id: 'smooth', html: smoothPage, mount: mountSmooth },
};
