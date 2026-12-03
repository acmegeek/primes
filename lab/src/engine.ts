/** The Rust/WASM engine built with the "lab" feature (engine/src/lab.rs on top of the primes engine), loaded once. */
import wasmUrl from './wasm/lab_engine.wasm?url';
import { loadFactorEngine, type FactorEngine } from './factoring';

let engine: Promise<FactorEngine> | null = null;
export function getEngine(): Promise<FactorEngine> {
  engine ??= loadFactorEngine(fetch(wasmUrl));
  return engine;
}
