/** Factoring Lab shell (factoringlab.dev). The primes explainer is built separately into
 *  dist-lab/primes/ by scripts/build-lab.mjs, from the same sources as the GitHub Pages site. */
import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  root: resolve(import.meta.dirname, 'lab'),
  base: '/',
  publicDir: resolve(import.meta.dirname, 'lab/public'),
  envDir: import.meta.dirname,
  worker: { format: 'es' },
  build: { outDir: resolve(import.meta.dirname, 'dist-lab'), emptyOutDir: true, target: 'es2022' },
  server: { port: 5180, fs: { allow: [import.meta.dirname] } },
  preview: { port: 5181 },
});
