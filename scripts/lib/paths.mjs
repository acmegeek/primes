/** '#/methods/rho' (the old hash route, still used as a label in the checks) → 'methods/rho/' (the real path, no leading slash); '#/' → ''. */
export const P = (h) => { const p = String(h).replace(/^#\/?/, ''); return p && !p.endsWith('/') ? `${p}/` : p; };
