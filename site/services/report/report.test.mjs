import test from 'node:test';
import assert from 'node:assert/strict';
import { postReport } from './report.mjs';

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
