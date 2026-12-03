/** Chapter pages beyond B1/B2, by route. Each has a page (html) and a mount that runs its demo and receipt. */
import { ecmPage, mountEcm, mountPm1, mountQs, mountScaling, mountSmooth, pm1Page, qsPage, scalingPage, smoothPage } from './methods-b';
import { batchGcdPage, closePage, mountBatchGcd, mountClose, mountSmoothPm1, smoothPm1Page } from './weakkeys';
import { broadcastPage, coppersmithPage, mountBroadcast, mountCoppersmith, mountRoca, mountWiener, rocaPage, wienerPage } from './weakkeys2';
import { cfracPage, mountCfrac, mountNfs, mountPp1, mountShor, nfsPage, pp1Page, shorPage } from './methods-c';
import { benfordPage, magicPage, mountBenford, mountMagic, mountNeural, mountQuantum, mountTwins, neuralPage, quantumPage, twinsPage } from './graveyard2';
import { digitsPage, gapsPage, mlPage, mountDigits, mountGaps, mountMl, mountSqrt, sqrtPage } from './graveyard';

export const LIVE: Record<string, { id: string; html: () => string; mount: () => Promise<void> }> = {
  '/graveyard/digits': { id: 'digits', html: digitsPage, mount: mountDigits },
  '/graveyard/ml': { id: 'ml', html: mlPage, mount: mountMl },
  '/graveyard/sqrt': { id: 'sqrt', html: sqrtPage, mount: mountSqrt },
  '/graveyard/gaps': { id: 'gaps', html: gapsPage, mount: mountGaps },
  '/methods/smooth': { id: 'smooth', html: smoothPage, mount: mountSmooth },
  '/methods/pm1': { id: 'pm1', html: pm1Page, mount: mountPm1 },
  '/methods/pp1': { id: 'pp1', html: pp1Page, mount: mountPp1 },
  '/methods/cfrac': { id: 'cfrac', html: cfracPage, mount: mountCfrac },
  '/methods/nfs': { id: 'nfs', html: nfsPage, mount: mountNfs },
  '/methods/shor': { id: 'shor', html: shorPage, mount: mountShor },
  '/graveyard/neural': { id: 'neural', html: neuralPage, mount: mountNeural },
  '/graveyard/benford': { id: 'benford', html: benfordPage, mount: mountBenford },
  '/graveyard/twins': { id: 'twins', html: twinsPage, mount: mountTwins },
  '/graveyard/magic': { id: 'magic', html: magicPage, mount: mountMagic },
  '/graveyard/quantum': { id: 'quantum', html: quantumPage, mount: mountQuantum },
  '/methods/qs': { id: 'qs', html: qsPage, mount: mountQs },
  '/methods/ecm': { id: 'ecm', html: ecmPage, mount: mountEcm },
  '/methods/scaling': { id: 'scaling', html: scalingPage, mount: mountScaling },
  '/weak-keys/batch-gcd': { id: 'batch-gcd', html: batchGcdPage, mount: mountBatchGcd },
  '/weak-keys/close': { id: 'close', html: closePage, mount: mountClose },
  '/weak-keys/wiener': { id: 'wiener', html: wienerPage, mount: mountWiener },
  '/weak-keys/broadcast': { id: 'broadcast', html: broadcastPage, mount: mountBroadcast },
  '/weak-keys/coppersmith': { id: 'coppersmith', html: coppersmithPage, mount: mountCoppersmith },
  '/weak-keys/roca': { id: 'roca', html: rocaPage, mount: mountRoca },
  '/weak-keys/smooth-pm1': { id: 'smooth-pm1', html: smoothPm1Page, mount: mountSmoothPm1 },
};
