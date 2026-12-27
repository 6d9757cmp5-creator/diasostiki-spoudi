#!/usr/bin/env node
/** Materialize an isolated static verification tree. Does not publish or change the checkout. */
import { execFileSync } from 'node:child_process';
import { trustedExecutable } from './trusted-executables.mjs';
import { constants, copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGE_SOURCE, readPageRoutes } from './page-layout.mjs';
import { readAssetRoutes } from './asset-layout.mjs';
import { withShareCard } from '../share-card/share-card.mjs';
import { isBrandingEligible, rewriteActiveBranding } from './brand-static.mjs';
import { placedAnatomy } from './fetch-anatomy.mjs';

const root = realpathSync(fileURLToPath(new URL('../../', import.meta.url)));
const arg = process.argv[2];
if (!arg || process.argv.length !== 3) throw Error('Usage: node tools/ci/prepare-site.mjs /path/to/empty/output');
const output = resolve(arg);
const RADIO_WIDGET = '<link rel="stylesheet" href="styles/radio.css?v=20261122-1" data-ekab-radio-style><link rel="stylesheet" href="styles/radio-channels.css?v=20261122-1" data-ekab-radio-channels-style><script src="app/radio/radio-config.js?v=20261122-1" defer data-ekab-radio-config></script><script src="radio-widget-loader.js?v=20261223-13" defer data-ekab-radio-global></script>';
function withGlobalRadio(bytes, publicPath) {
  if (publicPath === 'radio-widget.html') return bytes;
  const html = Buffer.isBuffer(bytes) ? bytes.toString('utf8') : String(bytes);
  if (/radio-widget-loader\.js/i.test(html)) return bytes;
  const marker = /<\/head>/i;
  if (!marker.test(html)) return bytes;
  const out = html.replace(marker, RADIO_WIDGET + '</head>');
  return Buffer.isBuffer(bytes) ? Buffer.from(out, 'utf8') : out;
}
function insideRepo(path) {
  const rel = relative(root, path);
  return !rel || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep));
}
if (insideRepo(output)) throw Error('Choose an output outside the checkout');
const routes = readPageRoutes(root);
if (!routes.length) throw Error('No grouped source pages found');
mkdirSync(output, { recursive: true });
if (insideRepo(realpathSync(output)) || readdirSync(output).length) throw Error('Output must be an empty directory outside the checkout');
const files = new Set(execFileSync(trustedExecutable('git'), ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean));
// The 3D anatomy comes from its own repository; git ignores it here, so add the files fetch-anatomy placed.
for (const path of placedAnatomy()) files.add(path);
const assetRoutes = readAssetRoutes();
const relocatedSources = new Set(assetRoutes.filter(route => !route.keepSourcePath).map(route => route.source));
const publicPaths = new Set(routes.map(route => route.publicPath));
for (const { publicPath, source } of assetRoutes) {
  const path = resolve(root, source);
  if (!files.has(source) || !existsSync(path) || !insideRepo(realpathSync(path)) || !lstatSync(path).isFile()) {
    throw Error('Missing or invalid asset source: ' + source);
  }
  if (publicPaths.has(publicPath) || existsSync(join(root, publicPath))) {
    throw Error('Duplicate public asset path: ' + publicPath);
  }
  publicPaths.add(publicPath);
}
// The whole checked-out test graph is materialized; production exclusions still come from _config.yml.
for (const path of files) {
  if (path.startsWith(PAGE_SOURCE + '/') || relocatedSources.has(path) || !insideRepo(resolve(root, path))) continue;
  const source = join(root, path);
  if (!existsSync(source)) continue; // staged moves remove their previous source path.
  if (!lstatSync(source).isFile()) throw Error('Expected a regular tracked file: ' + path);
  const target = join(output, path);
  mkdirSync(dirname(target), { recursive: true });
  if (isBrandingEligible(source, root)) {
    const rewritten = rewriteActiveBranding(readFileSync(source, 'utf8'));
    writeFileSync(target, rewritten, { flag: 'wx' });
  } else copyFileSync(source, target, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE);
}
// Repository-level policies stay in the repository root; the preview also carries their public copies.
for (const name of ['LICENSE', 'SECURITY.md']) {
  const policy = join(dirname(root), name);
  if (existsSync(policy)) copyFileSync(policy, join(output, name), constants.COPYFILE_EXCL);
}
for (const { publicPath, source } of assetRoutes) {
  copyFileSync(join(root, source), join(output, publicPath), constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE);
}
for (const route of routes) {
  const shared = withShareCard(route.bytes, route.publicPath);
  writeFileSync(join(output, route.publicPath), rewriteActiveBranding(withGlobalRadio(shared, route.publicPath)), { flag: 'wx' });
}
console.log('Prepared ' + routes.length + ' public HTML paths and ' + assetRoutes.length + ' compatible asset paths in the isolated verification tree.');
