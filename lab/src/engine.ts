/** The shared Rust/WASM engine (the same .wasm the primes app uses), loaded once. */
import wasmUrl from '../../app/src/wasm/primes_engine.wasm?url';
import { loadFactorEngine, type FactorEngine } from './factoring';

let engine: Promise<FactorEngine> | null = null;
export function getEngine(): Promise<FactorEngine> {
  engine ??= loadFactorEngine(fetch(wasmUrl));
  return engine;
}
