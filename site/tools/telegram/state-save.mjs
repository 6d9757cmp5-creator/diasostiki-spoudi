/* Saves one Telegram state file to the unprotected `state` branch with a
   merge-on-conflict retry and a read-back hash verification, so a stale
   writer can never resurrect a sent item or erase a reservation, and a
   save is only reported once the branch provably holds the merged bytes.

   Usage: node site/tools/telegram/state-save.mjs <notify|enimerosi>
   Reads GITHUB_TOKEN and GITHUB_REPOSITORY from the environment (the
   workflow passes them). Exits nonzero when the save cannot be confirmed:
   a loud failure beats a silent duplicate. The notify send path already
   persists its reservation in-process (post.mjs); this step is the
   backstop for enqueue-only runs and the enimerosi mirror state. */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { validNotifyState, mergeNotifyStates } from './notify.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FILES = {
  notify: { path: 'site/tools/telegram/notify-state.json', local: join(ROOT, 'tools', 'telegram', 'notify-state.json'), message: 'Telegram: ουρά ειδοποιήσεων [skip ci]' },
  enimerosi: { path: 'site/tools/telegram/enimerosi-state.json', local: join(ROOT, 'tools', 'telegram', 'enimerosi-state.json'), message: 'Telegram: ενημέρωση που στάλθηκε [skip ci]' },
};

function mergeEnimerosi(local, remote) {
  const sentOf = state => (state && typeof state.sent === 'object' && state.sent ? state.sent : {});
  const merged = { ...(remote && typeof remote === 'object' ? remote : {}), ...(local && typeof local === 'object' ? local : {}) };
  // Sent history only grows: a remote record is never erased by a stale local copy.
  merged.sent = { ...sentOf(remote), ...sentOf(local) };
  const slots = new Set([...(Array.isArray(remote?.digestSlots) ? remote.digestSlots : []), ...(Array.isArray(local?.digestSlots) ? local.digestSlots : [])]);
  if (slots.size) merged.digestSlots = [...slots].slice(-30);
  return merged;
}

async function main() {
  const kind = process.argv[2];
  const spec = FILES[kind];
  if (!spec) { console.error('Usage: node state-save.mjs <notify|enimerosi>'); process.exit(2); }
  if (!existsSync(spec.local)) { console.log(`state-save ${kind}: no local file, nothing to save`); return; }
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPOSITORY;
  if (!token || !repo) { console.error(`state-save ${kind}: GITHUB_TOKEN/GITHUB_REPOSITORY missing`); process.exit(1); }
  let local;
  try { local = JSON.parse(readFileSync(spec.local, 'utf8')); } catch { console.error(`state-save ${kind}: local file is not valid JSON, refusing to save`); process.exit(1); }
  if (kind === 'notify' && !validNotifyState(local)) { console.error('state-save notify: local state invalid, refusing to save'); process.exit(1); }

  const apiUrl = `https://api.github.com/repos/${repo}/contents/${spec.path}`;
  const headers = { Authorization: `token ${token}`, 'Content-Type': 'application/json' };
  const digest = t => createHash('sha256').update(t).digest('hex');
  for (let attempt = 1; attempt <= 3; attempt++) {
    const get = await fetch(`${apiUrl}?ref=state`, { headers });
    let sha = '';
    let merged = local;
    let remoteText = null;
    if (get.ok) {
      const remote = await get.json();
      sha = remote.sha || '';
      remoteText = Buffer.from(String(remote.content || '').replace(/\n/g, ''), 'base64').toString('utf8');
      try {
        const remoteState = JSON.parse(remoteText);
        merged = kind === 'notify'
          ? (validNotifyState(remoteState) ? mergeNotifyStates(local, remoteState) : local)
          : mergeEnimerosi(local, remoteState);
      } catch { /* keep the valid local state */ }
    } else if (get.status !== 404) {
      console.error(`state-save ${kind}: read failed HTTP ${get.status}`);
      process.exit(1);
    }
    const mergedText = JSON.stringify(merged, null, 2) + '\n';
    if (remoteText !== null && digest(remoteText) === digest(mergedText)) {
      console.log(`state-save ${kind}: already saved on state branch`);
      return;
    }
    const body = {
      message: spec.message,
      content: Buffer.from(mergedText, 'utf8').toString('base64'),
      branch: 'state',
      ...(sha ? { sha } : {}),
    };
    const put = await fetch(apiUrl, { method: 'PUT', headers, body: JSON.stringify(body) });
    if (put.ok) {
      const back = await fetch(`${apiUrl}?ref=state`, { headers });
      if (!back.ok) { console.error(`state-save ${kind}: verify read failed HTTP ${back.status}`); process.exit(1); }
      const backText = Buffer.from(String((await back.json()).content || '').replace(/\n/g, ''), 'base64').toString('utf8');
      if (digest(backText) !== digest(mergedText)) { console.error(`state-save ${kind}: read-back mismatch, refusing to claim success`); process.exit(1); }
      console.log(`state-save ${kind}: saved and verified on state branch`);
      return;
    }
    if (put.status !== 409 && put.status !== 422) {
      console.error(`state-save ${kind}: save failed HTTP ${put.status}`);
      process.exit(1);
    }
    console.log(`state-save ${kind}: write conflict, re-reading and merging (attempt ${attempt})`);
  }
  console.error(`state-save ${kind}: repeated write conflicts`);
  process.exit(1);
}

main().catch(error => { console.error(`state-save: ${String(error?.message ?? error)}`); process.exit(1); });
