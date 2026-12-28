import test from 'node:test';
import assert from 'node:assert/strict';
import { postReport, reportLocation } from './report.mjs';

test('only explicit confirmation is success, including for weekly feedback', async t => {
  const prior = globalThis.window;
  globalThis.window = { EkabAIConfig: { workerUrl:'https://example.invalid' } };
  t.after(() => { if(prior === undefined) delete globalThis.window; else globalThis.window = prior; });
  const reply = t.mock.method(globalThis, 'fetch', async () => Response.json({ok:true}));
  const body = { kind:'feedback', rating:5 };
  assert.deepEqual(await postReport(body), {ok:true});
  reply.mock.mockImplementation(async () => Response.json({}));
  await assert.rejects(postReport(body), /Δεν επιβεβαιώθηκε/);
  reply.mock.mockImplementation(async () => new Response('<html>'));
  await assert.rejects(postReport(body), /Δεν επιβεβαιώθηκε/);
  reply.mock.mockImplementation(async () => Response.json({error:'Δοκίμασε αύριο'}, {status:429}));
  await assert.rejects(postReport(body), /Δοκίμασε αύριο/);
  for(const [status,match] of [[400,/Έλεγξε/],[429,/αύριο/],[502,/σε λίγο/]]){
    reply.mock.mockImplementation(async()=>new Response('internal diagnostics',{status}));
    await assert.rejects(postReport(body),match);
  }
  reply.mock.mockImplementation(async()=>Response.json({error:'internal diagnostics'},{status:503}));
  await assert.rejects(postReport(body),/Δεν στάλθηκε/);
  t.mock.timers.enable({apis:['setTimeout']});
  reply.mock.mockImplementation((url, {signal}) => new Promise((resolve,reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), {once:true});
  }));
  const pending = assert.rejects(postReport(body), /Δεν επιβεβαιώθηκε/);
  t.mock.timers.tick(15000);
  await pending;
});

test('daily review preserves the specific self-check in the worker report', async t => {
  const prior = globalThis.window;
  globalThis.window = { EkabAIConfig: { workerUrl:'https://example.invalid' } };
  t.after(() => { if(prior === undefined) delete globalThis.window; else globalThis.window = prior; });
  const { projectReport } = await import('./report-fields.mjs');
  const sent = [];
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    sent.push(JSON.parse(init.body));
    return Response.json({ok:true});
  });
  const bank = {category:'answer',page:'/diasostiki-spoudi/pentalepto.html',question:'saek-17-9'};
  await postReport({...bank,lesson:9,paragraph:105});
  await postReport(bank);
  assert.deepEqual(sent[0],{category:'answer',page:'saek-course-17.html',lesson:9,paragraph:105});
  assert.ok(projectReport(sent[0]).body.includes('**Παράγραφος/ερώτηση:** 105'));
  assert.deepEqual(sent[1],bank);
});

test('home quiz uses the canonical practice page for the same public question', async t => {
  const prior = globalThis.window;
  globalThis.window = { EkabAIConfig: { workerUrl:'https://example.invalid' } };
  t.after(() => { if(prior === undefined) delete globalThis.window; else globalThis.window = prior; });
  const { projectReport } = await import('./report-fields.mjs');
  const { supplementaryPoints } = await import('./supplementary-points.mjs');
  const known = new Set(supplementaryPoints());
  let sent;
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    sent = JSON.parse(init.body);
    return Response.json({ok:true});
  });
  for (const question of known) {
    await postReport({page:'/diasostiki-spoudi/index.html', category:'answer', question});
    assert.deepEqual(sent, {page:'theory.html', category:'answer', question});
    assert.ok(projectReport(sent, known).body.includes(question));
  }
  await postReport({page:'/diasostiki-spoudi/',category:'answer',question:'erc25-01'});
  assert.equal(sent.page,'theory.html');
  for (const input of [
    {page:'index.html',category:'content'},
    {page:'index.html',category:'answer',question:'erc25-99'},
    {page:'tools.html',category:'answer',question:'erc25-01'}
  ]) {
    await postReport(input);
    assert.deepEqual(sent, input);
  }
});

test('form labels describe the selection without revealing bank keys or the answer', () => {
  assert.equal(reportLocation('ΕΟΠΠΕΠ', '', 'EOP-A-007'), 'ΕΟΠΠΕΠ · Ερώτηση Α 7');
  assert.equal(reportLocation('ΕΟΠΠΕΠ', '', 'EOP-B-209'), 'ΕΟΠΠΕΠ · Ερώτηση Β 209');
  assert.equal(reportLocation('Πεντάλεπτο', 'Αυτοέλεγχος 5', 'saek-07-4'),
    'Πεντάλεπτο · Αυτοέλεγχος 5 · Μάθημα 7, κεφάλαιο 4');
  assert.equal(reportLocation('Ανατομία', 'Αυτοέλεγχος', 'A-m-01'), 'Ανατομία · Αυτοέλεγχος');
  assert.equal(reportLocation('Αλγόριθμοι', '', 'S1-bls-W01', true), 'Αλγόριθμοι · Επιλεγμένο σημείο');
  assert.equal(reportLocation('Σεμινάριο', '', 'S1-bls-M02'), 'Σεμινάριο · Επιλεγμένη ερώτηση');
  assert.equal(reportLocation('Μελέτη', 'Κεφάλαιο 2 · Παράγραφος 4', ''), 'Μελέτη · Κεφάλαιο 2 · Παράγραφος 4');
  assert.equal(reportLocation('Μελέτη', '', ''), 'Μελέτη');
});
