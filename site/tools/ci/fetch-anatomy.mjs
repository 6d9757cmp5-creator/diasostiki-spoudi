#!/usr/bin/env node
/**
 * The 3D anatomy lives in its own public repository (anatomy-pin.json). This places the site/ folder
 * of the pinned commit at the same paths here, so pages, checks and the build see one site.
 * Git ignores those paths in this repository.
 *
 *   node site/tools/ci/fetch-anatomy.mjs            the pinned commit
 *   ANATOMY_SOURCE=<anatomy clone> node ...         the files of a local clone, to try changes
 *   node site/tools/ci/fetch-anatomy.mjs --force    also overwrite files edited here by hand
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, rmdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { trustedExecutable } from './trusted-executables.mjs';

const SITE = resolve(fileURLToPath(new URL('../../', import.meta.url)));
const REPO = dirname(SITE);
const CACHE = join(REPO, '.anatomy');
const RECORD = join(CACHE, 'placed.json');
const PIN = join(SITE, 'tools/ci/anatomy-pin.json');

const git = (args, options = {}) => execFileSync(trustedExecutable('git'), args,
  { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...options });
const names = output => output.split('\0').filter(Boolean);

export function readPin() {
  const pin = JSON.parse(readFileSync(PIN, 'utf8'));
  if (!/^[\w.-]+\/[\w.-]+$/.test(pin.repository) || !/^[0-9a-f]{40}$/.test(pin.commit)) {
    throw Error('anatomy-pin.json needs "repository" and a full commit id');
  }
  return pin;
}

const readRecord = () => existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, 'utf8')) : null;

/** Paths below site/ placed by the last fetch. Throws when the anatomy is missing or not the pinned one. */
export function placedAnatomy() {
  const pin = readPin(), record = readRecord();
  const current = record && (record.commit === pin.commit || (record.local && !process.env.CI));
  if (!current || record.files.some(f => !existsSync(join(SITE, f.path)))) {
    throw Error('The 3D anatomy is not in place. Run: node site/tools/ci/fetch-anatomy.mjs');
  }
  if (record.local) console.warn('Using local anatomy files from ' + record.local + ', not the pinned commit.');
  return record.files.map(f => f.path);
}

function changedByHand(file) {
  const path = join(SITE, file.path);
  if (!existsSync(path)) return false;
  const now = statSync(path);
  return now.size !== file.size || now.mtimeMs !== file.mtimeMs;
}

function removeStale(previous, next) {
  const keep = new Set(next);
  for (const { path } of previous) {
    if (keep.has(path)) continue;
    rmSync(join(SITE, path), { force: true });
    for (let folder = dirname(join(SITE, path)); folder !== SITE; folder = dirname(folder)) {
      try { rmdirSync(folder); } catch { break; } // not empty
    }
  }
}

function pinnedSource(pin) {
  const store = join(CACHE, 'store.git');
  if (!existsSync(store)) git(['init', '-q', '--bare', store]);
  try { git(['--git-dir', store, 'cat-file', '-e', pin.commit + '^{commit}'], { stdio: 'pipe' }); }
  catch {
    git(['--git-dir', store, 'fetch', '-q', '--no-tags', '--depth', '1', 'https://github.com/' + pin.repository + '.git', pin.commit],
      { stdio: 'inherit' });
  }
  const paths = names(git(['--git-dir', store, 'ls-tree', '-r', '-z', '--name-only', pin.commit + ':site']));
  return {
    paths,
    place() {
      const env = { ...process.env, GIT_INDEX_FILE: join(CACHE, 'index') };
      rmSync(env.GIT_INDEX_FILE, { force: true });
      git(['--git-dir', store, 'read-tree', pin.commit + ':site'], { env });
      git(['--git-dir', store, '--work-tree', SITE, '-c', 'core.autocrlf=false', '-c', 'core.longpaths=true',
        'checkout-index', '-a', '-f'], { env, cwd: SITE });
    },
  };
}

function cloneSource(source) {
  const paths = names(git(['-C', source, 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'site']))
    .map(path => path.slice('site/'.length)).filter(path => existsSync(join(source, 'site', path)));
  return {
    paths,
    place() {
      for (const path of paths) {
        mkdirSync(dirname(join(SITE, path)), { recursive: true });
        copyFileSync(join(source, 'site', path), join(SITE, path));
      }
    },
  };
}

function requireIgnored(paths) {
  const tracked = new Set(names(git(['-C', REPO, 'ls-files', '-z'])));
  const clash = paths.filter(path => tracked.has('site/' + path));
  if (clash.length) throw Error('These anatomy files are also tracked here: ' + clash.slice(0, 5).join(', '));
  let ignored = '';
  try {
    ignored = git(['-C', REPO, 'check-ignore', '-z', '--stdin'], { input: paths.map(p => 'site/' + p).join('\0') });
  } catch (error) {
    if (error.status !== 1) throw error; // 1: nothing is ignored
  }
  const known = new Set(names(ignored));
  const shown = paths.filter(path => !known.has('site/' + path));
  if (shown.length) throw Error('Add these anatomy paths to .gitignore: ' + shown.slice(0, 5).join(', '));
}

export function fetchAnatomy({ source = process.env.ANATOMY_SOURCE, force = false } = {}) {
  const pin = readPin();
  mkdirSync(CACHE, { recursive: true });
  const from = source ? cloneSource(resolve(source)) : pinnedSource(pin);
  if (!from.paths.length) throw Error('The anatomy source has no site/ files');
  requireIgnored(from.paths);
  const previous = readRecord()?.files ?? [];
  const edited = previous.filter(changedByHand).map(f => f.path);
  if (edited.length && !force) {
    throw Error('Edited here since the last fetch (move the change to the anatomy repository, or use --force): '
      + edited.slice(0, 8).join(', '));
  }
  removeStale(previous, from.paths);
  from.place();
  const files = from.paths.map(path => {
    const { size, mtimeMs } = statSync(join(SITE, path));
    return { path, size, mtimeMs };
  });
  writeFileSync(RECORD, JSON.stringify({ commit: source ? null : pin.commit, local: source ? resolve(source) : null, files }));
  return { count: files.length, bytes: files.reduce((total, f) => total + f.size, 0), from: source ? resolve(source) : pin.commit };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { count, bytes, from } = fetchAnatomy({ force: process.argv.includes('--force') });
  console.log(`3D anatomy: ${count} files (${(bytes / 1e6).toFixed(0)} MB) from ${from}`);
}
