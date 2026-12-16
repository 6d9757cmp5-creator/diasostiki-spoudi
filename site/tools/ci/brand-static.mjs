import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const TEXT_EXTENSIONS = new Set(['.html', '.js', '.mjs', '.md', '.svg', '.json', '.jsonc', '.yml', '.yaml', '.txt', '.css']);
const EXCLUDED_PREFIXES = ['site/content/saek/', 'site/content/library/', 'site/content/glossary/', 'site/content/eoppep/', 'site/docs/', 'site/global-standard/', 'site/mentor/library/corpus/', 'site/third_party/'];

/** Exact active-brand substitutions. URLs, usernames, storage keys and standalone EKAB references are not touched. */
export function rewriteActiveBranding(text) {
  return String(text)
    .replaceAll('\u0395\u039a\u0391\u0392 \u03a3\u03c0\u03bf\u03c5\u03b4\u03ae', 'Διασωστική Σπουδή')
    .replaceAll('\u0395\u039a\u0391\u0392 \u03a3\u03a0\u039f\u03a5\u0394\u0397', 'ΔΙΑΣΩΣΤΙΚΗ ΣΠΟΥΔΗ')
    .replaceAll('\u0045\u004b\u0041\u0042 \u0053\u0070\u006f\u0075\u0064\u0069', 'Diasostiki Spoudi');
}

export function isBrandingEligible(path, root) {
  const rel = relative(root, path).replaceAll('\\', '/');
  if (rel === 'site/tools/ci/brand-static.mjs' || rel === 'site/app/ui/brand.mjs') return false;
  if (EXCLUDED_PREFIXES.some(prefix => rel === prefix.slice(0, -1) || rel.startsWith(prefix))) return false;
  return TEXT_EXTENSIONS.has(path.slice(path.lastIndexOf('.')).toLowerCase());
}

function walk(path, root, out = []) {
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    const full = join(path, entry.name);
    if (entry.isDirectory()) walk(full, root, out);
    else if (isBrandingEligible(full, root)) out.push(full);
  }
  return out;
}

export function rewriteTree(root) {
  const changed = [];
  for (const file of walk(root, root)) {
    const before = readFileSync(file, 'utf8');
    const after = rewriteActiveBranding(before);
    if (after !== before) { writeFileSync(file, after); changed.push(file); }
  }
  return changed;
}

if (process.argv[1] && process.argv[1].endsWith('brand-static.mjs') && process.argv[2] === '--apply') {
  const root = process.cwd();
  if (!existsSync(join(root, 'site')) || !statSync(join(root, 'site')).isDirectory()) throw Error('Run from repository root');
  console.log(`Updated active branding in ${rewriteTree(root).length} files.`);
}
