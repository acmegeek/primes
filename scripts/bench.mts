/** Engine benchmark: TypeScript sieve vs Rust/WASM. Run: npx tsx scripts/bench.mts */
import { readFileSync } from 'node:fs';
import { loadWasmEngine } from '../app/src/math/wasm.ts';
import { benchmark } from '../app/src/analysis/lab.ts';
const w = await loadWasmEngine(readFileSync(new URL('../app/src/wasm/primes_engine.wasm', import.meta.url)));
console.log('| case | TypeScript | Rust/WASM | speed-up | agree | primes |\n|---|---:|---:|---:|---|---:|');
for (const r of benchmark(w, true))
  console.log(`| ${r.label} | ${r.jsMs!.toFixed(0)} ms | ${r.wasmMs!.toFixed(0)} ms | ${(r.jsMs! / r.wasmMs!).toFixed(1)}× | ${r.agree ? 'yes' : 'NO'} | ${r.primes.toLocaleString('en-US')} |`);
