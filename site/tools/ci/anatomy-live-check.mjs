#!/usr/bin/env node
/**
 * The published pages read the heavy anatomy data from the anatomy site. Before merging or publishing,
 * confirm that it serves every data file of the pinned commit, with the same size.
 * Run after fetch-anatomy.mjs: node site/tools/ci/anatomy-live-check.mjs
 */
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { placedAnatomy, readPin } from './fetch-anatomy.mjs';

const SITE = new URL('../../', import.meta.url);
const pin = readPin();
const { folders, types } = pin.data;
const files = placedAnatomy().filter(path => folders.some(f => path.startsWith(f)) && types.some(t => path.endsWith(t)));
if (!files.length) throw Error('No anatomy data files found');

async function served(path) {
  const url = new URL(path.split('/').map(encodeURIComponent).join('/'), pin.dataSite);
  url.searchParams.set('v', pin.commit.slice(0, 12));
  let last = '';
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const response = await fetch(url, { method: 'HEAD', cache: 'no-store', headers: { 'accept-encoding': 'identity' },
        signal: AbortSignal.timeout(30_000) });
      const length = Number(response.headers.get('content-length'));
      const expected = statSync(fileURLToPath(new URL(path, SITE))).size;
      if (response.ok && length === expected) return null;
      last = response.ok ? `${length} bytes instead of ${expected}` : `HTTP ${response.status}`;
    } catch (error) { last = String(error.cause?.code || error.message); }
    await new Promise(done => setTimeout(done, attempt * 5_000));
  }
  return `${path} · ${last}`;
}

const queue = [...files], problems = [];
await Promise.all(Array.from({ length: 12 }, async () => {
  for (let path; (path = queue.shift()) !== undefined && problems.length < 20;) {
    const problem = await served(path);
    if (problem) problems.push(problem);
  }
}));
if (problems.length) {
  console.error(`The anatomy site (${pin.dataSite}) does not serve the pinned commit ${pin.commit.slice(0, 7)}:`);
  for (const problem of problems) console.error('  ' + problem);
  console.error('Publish the anatomy repository first (its "Publish anatomy data" run), or update anatomy-pin.json.');
  process.exit(1);
}
console.log(`OK · ${pin.dataSite} serves all ${files.length} anatomy data files of ${pin.commit.slice(0, 7)}`);
