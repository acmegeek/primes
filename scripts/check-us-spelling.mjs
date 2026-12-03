/** Fail if user-facing or docs text still uses UK spellings (color, defense, analyze, …).
 *  Skips the archived 2018 page, CSS/token identifiers like --v-grey, GLSL `centre`,
 *  W3C aria-labelledby, and quoted paper/book titles in references. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const UK = /\b(colours?|coloured|colouring|colourful|colour-blind|colourblind|centres?|centred|centring|defences?|offences?|behaviours?|favours?|favoured|favourite|honours?|honoured|neighbours?|neighbourhood|neighbouring|labelled|labelling|cancelled|cancelling|modelled|modelling|licences?|analysed|analysing|analyser|analyse\b|factoris(?:e|es|ed|ing|ation|ations)|normalis(?:e|ed|ation)|organis(?:e|ed|ation)|visualis(?:e|ed|ing|ation)|summaris(?:e|ed)|generalis(?:e|ed)|customis(?:e|ed)|recognised?|maths\b|whilst|amongst|artefacts?|analogues?|programmes?|sceptical|greys?|greyish)\b/i;

const EXTS = new Set(['.ts', '.tsx', '.js', '.mjs', '.mts', '.css', '.html', '.md', '.json', '.jsonc', '.txt', '.yml', '.yaml']);
const SKIP_DIR = new Set(['.git', 'node_modules', 'dist', 'dist-lab', 'coverage', 'screenshots-local', '.wrangler', '.vite', 'legacy', '__pycache__', 'out', 'target']);

const okLine = (file, line) =>
  /aria-labelledby/.test(line)
  || /--v-grey|\bv-grey\b/.test(line)
  || /vec2 centre|\bcentre \+/.test(line)
  // published titles, kept verbatim: “…” or "..." followed by a year / journal-ish citation
  || (/[“"]/.test(line) && (/\(\d{4}\)/.test(line) || /DOI|doi\.org|eprint|arxiv/i.test(line)));

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIR.has(name) || name === 'pnpm-lock.yaml' || name === 'check-us-spelling.mjs') continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) yield* walk(p);
    else if (EXTS.has(extname(name))) yield p;
  }
}

const hits = [];
for (const file of walk('.')) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (okLine(file, line)) continue;
    const m = line.match(UK);
    if (m) hits.push(`${file}:${i + 1}: “${m[0]}”`);
  }
}

if (hits.length) {
  console.error(`UK spelling still in ${hits.length} place(s). Use US English (color, defense, analyze, center, …); leave quoted titles as published.\n - ${hits.slice(0, 40).join('\n - ')}${hits.length > 40 ? `\n - … +${hits.length - 40} more` : ''}`);
  process.exit(1);
}
console.log('ok: US spelling in user-facing text and docs');
