/** Build (if needed) and run the native `ppr` runner: `pnpm cli e8 --rows 14142 --density 10`.
 *  On Windows the MSVC linker is often installed but not on PATH; we then find vcvars64.bat with
 *  vswhere and build inside that environment. */
import { execSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const args = process.argv.slice(2);
const exe = process.platform === 'win32' ? 'engine/target/release/ppr.exe' : 'engine/target/release/ppr';
const build = 'cargo build --release --bin ppr --manifest-path engine/Cargo.toml';

function hasLinker() {
  try { execSync('where link.exe', { stdio: 'ignore' }); return true; } catch { return false; }
}
function vcvars() {
  const vswhere = `${process.env['ProgramFiles(x86)']}\\Microsoft Visual Studio\\Installer\\vswhere.exe`;
  if (!existsSync(vswhere)) return null;
  const root = execSync(`"${vswhere}" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`).toString().trim();
  const bat = `${root}\\VC\\Auxiliary\\Build\\vcvars64.bat`;
  return root && existsSync(bat) ? bat : null;
}

if (process.platform === 'win32' && !hasLinker()) {
  const bat = vcvars();
  if (!bat) { console.error('MSVC linker not found: install "Desktop development with C++" (VS Build Tools)'); process.exit(1); }
  execSync(`cmd /s /c ""${bat}" >nul && ${build}"`, { stdio: 'inherit' });
} else {
  execSync(build, { stdio: 'inherit' });
}
const r = spawnSync(exe, args, { stdio: 'inherit' });
process.exit(r.status ?? 1);
