import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { lstatSync, openSync, closeSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { createQueue, transition } from './academic-queue.mjs';

const hash = data => createHash('sha256').update(data).digest('hex');
const encode = value => JSON.stringify(value);
const MAX_EVIDENCE = 4 * 1024 * 1024;
const ID = /^[A-Za-z0-9._-]{1,100}$/;
const HEX = /^[a-f0-9]{64}$/;
const validId = x => typeof x === 'string' && ID.test(x);
const validDigest = x => typeof x === 'string' && HEX.test(x);
const workerIds = ['worker-1', 'worker-2', 'worker-3'];

// One local database on the trusted coordinator, NOT a DB copy per worker or NFS.
// Callers must authenticate the actor outside this module; it is not a network API.
export function openCoordinator({ file, tasks, revision, deadline, reserveMs, leaseMs,
  reviewers, operators, maxAttempts = 3, clock = Date.now }) {
  if (typeof file !== 'string' || !isAbsolute(file) || ![deadline, reserveMs, leaseMs].every(Number.isSafeInteger) ||
      reserveMs < 0 || leaseMs < 1 || deadline <= reserveMs) throw Error('invalid coordinator config');
  if (![reviewers, operators].every(a => Array.isArray(a) && a.length && a.every(validId))) throw Error('invalid roles');
  const identities = [...workerIds, ...reviewers, ...operators];
  if (new Set(identities).size !== identities.length) throw Error('roles must be disjoint');
  const initial = createQueue(tasks, revision, maxAttempts);
  if (!initial.tasks.every(t=>validId(t.id))) throw Error('invalid task id');
  const configHash = hash(encode({ initial, deadline, reserveMs, leaseMs, reviewers, operators }));
  // Refuse links/non-regular paths. Directory must be privately owned and local.
  try { closeSync(openSync(file, 'wx', 0o600)); } catch (e) { if (e.code !== 'EEXIST') throw e; }
  const st = lstatSync(file);
  if (!st.isFile() || (process.platform !== 'win32' && (st.mode & 0o077))) throw Error('database must be a private regular file');
  const db = new DatabaseSync(file);
  const tx = f => {
    db.exec('BEGIN IMMEDIATE');
    try { const result = f(); db.exec('COMMIT'); return result; }
    catch (e) { try { db.exec('ROLLBACK'); } catch {} throw e; }
  };
  try {
    db.exec('PRAGMA busy_timeout=10000; PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL;');
    tx(() => {
      db.exec('CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY CHECK(id=1), config TEXT NOT NULL, payload TEXT NOT NULL, digest TEXT NOT NULL);' +
        'CREATE TABLE IF NOT EXISTS artifacts (digest TEXT PRIMARY KEY, bytes BLOB NOT NULL);' +
        'CREATE TABLE IF NOT EXISTS requests (actor TEXT NOT NULL, id TEXT NOT NULL, fingerprint TEXT NOT NULL, response TEXT NOT NULL, PRIMARY KEY(actor,id));');
      const existing = db.prepare('SELECT config FROM state WHERE id=1').get();
      if (!existing) { const p=encode(initial); db.prepare('INSERT INTO state VALUES(1,?,?,?)').run(configHash,p,hash(p)); }
      else if (existing.config !== configHash) throw Error('configuration or source revision mismatch');
    });
  } catch (e) { db.close(); throw e; }
  function readState() {
    const r = db.prepare('SELECT * FROM state WHERE id=1').get();
    if (!r || r.config !== configHash || hash(r.payload) !== r.digest) throw Error('state integrity failure');
    return JSON.parse(r.payload);
  }
  function readArtifact(digest) {
    if (!validDigest(digest)) throw Error('invalid evidence digest');
    const row = db.prepare('SELECT bytes FROM artifacts WHERE digest=?').get(digest);
    if (!row || hash(row.bytes) !== digest) throw Error('missing or corrupted evidence');
    return Buffer.from(row.bytes);
  }
  // Verify the exact prerequisite evidence before admitting dependent work.
  // Deduplicate shared ancestors/digests within a single transaction.
  function verifyPrerequisites(state, id) {
    const byId = new Map(state.tasks.map(t => [t.id,t]));
    const checked = new Set(), digests = new Set();
    const walk = taskId => {
      if (checked.has(taskId)) return;
      const task = byId.get(taskId);
      if (!task || task.status !== 'done' || !task.evidence) throw Error('unverified prerequisite');
      checked.add(taskId);
      if (!digests.has(task.evidence.digest)) { readArtifact(task.evidence.digest); digests.add(task.evidence.digest); }
      for (const dep of task.depends) walk(dep);
    };
    const task = byId.get(id);
    if (!task) throw Error('unknown task');
    for (const dep of task.depends) walk(dep);
  }
  function apply(actor, requestId, event, evidence) {
    if (!identities.includes(actor) || !validId(requestId) || !event || typeof event !== 'object') throw Error('invalid actor or request');
    const type = event.type;
    const role = workerIds.includes(actor) ? 'worker' : reviewers.includes(actor) ? 'reviewer' : 'operator';
    const allowed = {worker:['claim','heartbeat','submit','fail'],reviewer:['review'],operator:['tick','recover']};
    if (!allowed[role].includes(type)) throw Error('role not authorized');
    if (type !== 'claim' && type !== 'tick' && !validId(event.id)) throw Error('invalid task id');
    // Build an allowlisted event; never trust a worker's time, identity or budget.
    const clean = {type};
    if (type !== 'claim' && type !== 'tick') clean.id=event.id;
    if (role === 'worker') clean.worker=actor;
    if (type === 'claim') Object.assign(clean,{deadline,reserveMs,leaseMs});
    if (['heartbeat','submit','fail'].includes(type)) {
      if (!Number.isSafeInteger(event.token) || event.token < 1) throw Error('invalid lease token');
      clean.token=event.token;
    }
    if (type === 'heartbeat') clean.leaseMs=leaseMs;
    if (type === 'fail') { if (typeof event.reason !== 'string' || !event.reason.trim() || event.reason.length>1000) throw Error('invalid failure reason'); Object.assign(clean,{reason:event.reason,transient:event.transient===true}); }
    if (type === 'review') { if (!validDigest(event.digest) || !['accept','reject'].includes(event.decision)) throw Error('invalid review'); Object.assign(clean,{reviewer:actor,digest:event.digest,decision:event.decision}); }
    if (type === 'recover') { if (!['no-output','verified-output','blocked'].includes(event.disposition)) throw Error('invalid recovery'); Object.assign(clean,{inspector:actor,disposition:event.disposition}); }
    const uploads = type === 'submit' || (type === 'recover' && clean.disposition === 'verified-output');
    let bytes;
    if (uploads) {
      if (!Buffer.isBuffer(evidence) || !evidence.length || evidence.length>MAX_EVIDENCE || !validDigest(event.digest)) throw Error('actual bounded evidence bytes required');
      bytes=Buffer.from(evidence);
      if (hash(bytes)!==event.digest) throw Error('evidence digest mismatch');
      Object.assign(clean,{digest:event.digest,ref:'sha256:'+event.digest,creator:actor});
      // For recovery, creator is the trusted inspector who submits recovered evidence.
    } else if (evidence!==undefined) throw Error('unexpected evidence');
    const fingerprint=hash(encode(clean));
    return tx(() => {
      const state=readState();
      const now=clock();
      if (!Number.isSafeInteger(now) || now<state.lastNow) throw Error('coordinator clock moved backwards');
      const prior=db.prepare('SELECT fingerprint,response FROM requests WHERE actor=? AND id=?').get(actor,requestId);
      if (prior) {
        if (prior.fingerprint!==fingerprint) throw Error('request id reused with different content');
        const response=JSON.parse(prior.response);
        // Never re-deliver an expired or superseded claim after a lost response.
        if ((type==='claim' && response.result) || type==='heartbeat') {
          const live=state.tasks.find(t=>t.id===(type==='claim'?response.result.id:clean.id));
          const token=type==='claim'?response.result.lease.token:clean.token;
          if (live?.status!=='running' || live.lease.worker!==actor || live.lease.token!==token || live.lease.expires<=now) throw Error('lease replay is stale');
          response.result=live;
          if (type==='claim') verifyPrerequisites(state,live.id);
        }
        if (uploads || type==='review') { readArtifact(clean.digest); verifyPrerequisites(state,clean.id); }
        return {...response,replayed:true};
      }
      if (type==='review') readArtifact(clean.digest);
      if (uploads || type==='review') verifyPrerequisites(state,clean.id);
      const next=transition(state,{...clean,now});
      if (type==='claim' && next.result) verifyPrerequisites(state,next.result.id);
      if (uploads) {
        db.prepare('INSERT OR IGNORE INTO artifacts VALUES(?,?)').run(clean.digest,bytes);
        readArtifact(clean.digest); // Verify stored bytes, including pre-existing digest rows.
      }
      const payload=encode(next.state);
      db.prepare('UPDATE state SET payload=?, digest=? WHERE id=1').run(payload,hash(payload));
      const response={result:type==='heartbeat'?next.state.tasks.find(t=>t.id===clean.id):next.result,status:clean.id ? next.state.tasks.find(t=>t.id===clean.id)?.status : undefined};
      db.prepare('INSERT INTO requests VALUES(?,?,?,?)').run(actor,requestId,fingerprint,encode(response));
      return {...response,replayed:false};
    });
  }
  return {
    apply,
    snapshot: () => tx(readState),
    verifyEvidence: () => tx(() => {
      const s=readState(); let verified=0;
      for (const t of s.tasks) if (t.evidence) { readArtifact(t.evidence.digest); verified++; }
      return {revision:s.revision,verified,total:s.tasks.length,allReviewed:s.tasks.every(t=>t.status==='done'),releaseAuthorized:false};
    }),
    close: () => db.close(),
  };
}
