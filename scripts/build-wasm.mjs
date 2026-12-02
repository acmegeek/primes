/** Rebuild the Rust engine to WebAssembly and copy it into the app. Needs rustup + wasm32-unknown-unknown:
 *    rustup target add wasm32-unknown-unknown
 *  The built .wasm is committed, so the app works on machines without Rust. */
import { execSync } from 'node:child_process';
import { copyFileSync, statSync } from 'node:fs';

execSync('cargo build --release --lib --target wasm32-unknown-unknown --manifest-path engine/Cargo.toml', { stdio: 'inherit' });
const src = 'engine/target/wasm32-unknown-unknown/release/primes_engine.wasm';
copyFileSync(src, 'app/src/wasm/primes_engine.wasm');
console.log(`copied ${src} -> app/src/wasm/primes_engine.wasm (${statSync(src).size} bytes)`);
