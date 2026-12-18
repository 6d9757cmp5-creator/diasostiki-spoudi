/* Tests for durablePutState: the state-branch write that a Telegram send
   is gated on. A fake Contents API stands in for GitHub.

   Run: node --test tools/telegram/state-store.test.mjs
*/
import test from 'node:test';
import assert from 'node:assert/strict';
import { durablePutState } from './post.mjs';
import { emptyNotifyState, mergeNotifyStates, parseNotifyStateText } from './notify.mjs';

const PATH = 'tools/telegram/notify-state.json';

/* In-memory Contents API: GET returns sha+base64 content or 404; PUT
   enforces the sha (409 on mismatch) like GitHub does. */
function fakeGitHub() {
  const files = new Map();
  let counter = 0;
  const hooks = { onPut: null };
  const fetchImpl = async (url, init = {}) => {
    const path = decodeURIComponent(url.split('/contents/')[1].split('?')[0]);
    if (init.method === 'PUT') {
      if (hooks.onPut) { const hook = hooks.onPut; hooks.onPut = null; hook(files, path); }
      const body = JSON.parse(init.body);
      const existing = files.get(path);
      if (existing && body.sha !== existing.sha) return { status: 409, json: async () => ({}) };
      if (!existing && body.sha) return { status: 422, json: async () => ({}) };
      const sha = `sha-${++counter}`;
      files.set(path, { sha, text: Buffer.from(body.content, 'base64').toString('utf8') });
      return { status: existing ? 200 : 201, json: async () => ({}) };
    }
    const existing = files.get(path);
    if (!existing) return { status: 404, json: async () => ({}) };
    return {
      status: 200,
      json: async () => ({ sha: existing.sha, content: Buffer.from(existing.text, 'utf8').toString('base64') }),
    };
  };
  return { files, fetchImpl, hooks };
}

const text = state => JSON.stringify(state, null, 2) + '\n';

test('first save creates the file, second save updates it', async () => {
  const gh = fakeGitHub();
  const cfg = { token: 't', repo: 'o/r', fetchImpl: gh.fetchImpl };
  const state = emptyNotifyState();
  await durablePutState(cfg, PATH, text(state));
  assert.equal(gh.files.get(`site/${PATH}`).text, text(state));
  state.queue.push({ key: 'enimerosi:a', topic: 'enimerosi', kind: 'enimerosi', refId: 'a', day: '2026-12-18', enqueuedAt: '2026-12-18T07:00:00.000Z' });
  await durablePutState(cfg, PATH, text(state));
  assert.equal(JSON.parse(gh.files.get(`site/${PATH}`).text).queue.length, 1);
});

test('a write conflict merges instead of overwriting a newer send record', async () => {
  const gh = fakeGitHub();
  const cfg = { token: 't', repo: 'o/r', fetchImpl: gh.fetchImpl };
  const base = emptyNotifyState();
  await durablePutState(cfg, PATH, text(base));
  // Writer A records a send on the remote between B's GET and B's PUT,
  // so B's sha is stale when its PUT lands.
  const remoteNow = emptyNotifyState();
  remoteNow.sent.push({ key: 'enimerosi:a', topic: 'enimerosi', sentAt: '2026-12-18T09:31:00.000Z', messageId: 5, slotKey: '2026-12-18 11:30' });
  gh.hooks.onPut = files => files.set(`site/${PATH}`, { sha: 'sha-concurrent', text: text(remoteNow) });
  // Writer B still holds the base state and tries to save a reservation.
  const local = emptyNotifyState();
  local.queue.push({ key: 'enimerosi:b', topic: 'enimerosi', kind: 'enimerosi', refId: 'b', day: '2026-12-18', enqueuedAt: '2026-12-18T07:01:00.000Z' });
  local.reservations.push({ key: 'enimerosi:b', slotKey: '2026-12-18 15:00', reservedAt: '2026-12-18T13:00:00.000Z', attemptId: 'enimerosi:b@2026-12-18 15:00' });
  let merged = null;
  await durablePutState(cfg, PATH, text(local), (localText, remoteText) => {
    merged = mergeNotifyStates(parseNotifyStateText(localText).state, parseNotifyStateText(remoteText).state);
    return text(merged);
  });
  const saved = JSON.parse(gh.files.get(`site/${PATH}`).text);
  // A's send survived B's save; B's reservation landed too. Nothing was lost.
  assert.equal(saved.sent.length, 1);
  assert.equal(saved.sent[0].messageId, 5);
  assert.equal(saved.reservations.length, 1);
  assert.equal(saved.queue.length, 1);
});

test('a failed save throws, so a gated send is aborted', async () => {
  const fetchImpl = async () => ({ status: 500, json: async () => ({}) });
  await assert.rejects(
    durablePutState({ token: 't', repo: 'o/r', fetchImpl }, PATH, text(emptyNotifyState())),
    /state load .* HTTP 500/);
});

test('read-back mismatch throws instead of claiming success', async () => {
  const gh = fakeGitHub();
  let corrupted = false;
  const fetchImpl = async (url, init = {}) => {
    const res = await gh.fetchImpl(url, init);
    if (init.method === 'PUT') corrupted = true;
    if (corrupted && init.method !== 'PUT') {
      return { status: 200, json: async () => ({ sha: 'x', content: Buffer.from('{"tampered":true}').toString('base64') }) };
    }
    return res;
  };
  await assert.rejects(
    durablePutState({ token: 't', repo: 'o/r', fetchImpl }, PATH, text(emptyNotifyState())),
    /read-back mismatch/);
});

test('a stale-base writer merges on save instead of overwriting a newer send record', async () => {
  const gh = fakeGitHub();
  const cfg = { token: 't', repo: 'o/r', fetchImpl: gh.fetchImpl };
  await durablePutState(cfg, PATH, text(emptyNotifyState()));
  // Writer A records a send after writer B loaded the empty base.
  const remoteNow = emptyNotifyState();
  remoteNow.sent.push({ key: 'enimerosi:a', topic: 'enimerosi', sentAt: '2026-12-18T09:31:00.000Z', messageId: 5, slotKey: '2026-12-18 11:30' });
  await durablePutState(cfg, PATH, text(remoteNow));
  // Writer B saves from its stale base. Its GET reads A's fresh sha, so a
  // conflict-only merge would PUT the stale text straight over A's send
  // record; the always-merge save must keep both.
  const local = emptyNotifyState();
  local.queue.push({ key: 'enimerosi:b', topic: 'enimerosi', kind: 'enimerosi', refId: 'b', day: '2026-12-18', enqueuedAt: '2026-12-18T07:01:00.000Z' });
  await durablePutState(cfg, PATH, text(local), (localText, remoteText) =>
    text(mergeNotifyStates(parseNotifyStateText(localText).state, parseNotifyStateText(remoteText).state)));
  const saved = JSON.parse(gh.files.get(`site/${PATH}`).text);
  assert.equal(saved.sent.length, 1);
  assert.equal(saved.sent[0].messageId, 5);
  assert.equal(saved.queue.length, 1);
  assert.equal(saved.queue[0].key, 'enimerosi:b');
});
