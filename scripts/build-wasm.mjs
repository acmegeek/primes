/** Rebuild the Rust engine to WebAssembly. Needs rustup + wasm32-unknown-unknown:
 *    rustup target add wasm32-unknown-unknown
 *  Two outputs, both committed so the sites work on machines without Rust:
 *    app/src/wasm/primes_engine.wasm  the primes explainer (GitHub Pages and lab chapter A1)
 *    lab/src/wasm/lab_engine.wasm     Factoring Lab's methods (feature "lab": p − 1, Fermat, ECM, smooth counts)
 *  `node scripts/build-wasm.mjs lab` rebuilds only the lab engine and leaves the primes one untouched. */
import { execSync } from 'node:child_process';
import { copyFileSync, mkdirSync, statSync } from 'node:fs';

const src = 'engine/target/wasm32-unknown-unknown/release/primes_engine.wasm';
const build = (features, dest) => {
  execSync(`cargo build --release --lib --target wasm32-unknown-unknown --manifest-path engine/Cargo.toml${features ? ` --features ${features}` : ''}`, { stdio: 'inherit' });
  mkdirSync(dest.replace(/\/[^/]+$/, ''), { recursive: true });
  copyFileSync(src, dest);
  console.log(`copied ${src} -> ${dest} (${statSync(src).size} bytes)`);
};
if (process.argv[2] !== 'lab') build('', 'app/src/wasm/primes_engine.wasm');
build('lab', 'lab/src/wasm/lab_engine.wasm');
