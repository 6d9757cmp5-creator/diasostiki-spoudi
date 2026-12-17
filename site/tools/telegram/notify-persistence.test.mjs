import test from 'node:test';
import assert from 'node:assert/strict';
import { remoteNotifyStore } from './notify-persistence.mjs';
import { emptyNotifyState, enqueueItem, reserveItem, planNotify } from './notify.mjs';
const date = new Date('2026-12-17T09:32:00Z');
const state = emptyNotifyState();
const item = {key:'one',topic:'enimerosi',day:'2026-12-17'};
enqueueItem(state,item,date);
const response = (status, data={})=>new Response(JSON.stringify(data),{status});
const content = state=>Buffer.from(JSON.stringify(state)).toString('base64');
const store = fetcher=>remoteNotifyStore({token:'fixture',repo:'a/b',root:'https://state.invalid',fetcher});

test('read errors and malformed state never reset dedupe history', async ()=>{
  await assert.rejects(store(async()=>response(503)).load(), /HTTP 503/);
  await assert.rejects(store(async()=>response(200,{content:content({}),sha:'v1'})).load(), /Invalid shared/);
  await assert.rejects(store(async()=>response(404)).load(), /verified Telegram history/);
});
test('CAS conflict rejects rather than overwriting a concurrent reservation', async ()=>{
  await assert.rejects(store(async(url,opts)=>{
    assert.match(url,/notify-state.json$/);
    assert.equal(JSON.parse(opts.body).sha,'v1');
    return response(409);
  }).save(state,'v1'),/HTTP 409/);
});
test('durable reservation prevents subsequent sending even if runner exits before acknowledgement', async ()=>{
  const reserved = structuredClone(state);
  reserveItem(reserved,item,'2026-12-17 11:30',date);
  let snapshot;
  const remote=store(async(url,opts)=>{
    if(opts.method==='PUT'){
      snapshot=JSON.parse(opts.body).content;
      return response(200,{content:{sha:'v2'}});
    }
    return response(200,{content:snapshot,sha:'v2'});
  });
  assert.equal(await remote.save(reserved,'v1'),'v2');
  const next=await remote.load();
  assert.equal(planNotify(next.state,date).reason,'uncertain-send');
});

test('ambiguous Telegram send does not retry and is not a definite rejection', async ()=>{
  const {sendTelegramOnce} = await import('./notify-persistence.mjs');
  let calls=0;
  await assert.rejects(sendTelegramOnce('fixture','sendMessage',{},async()=>{
    calls++; throw Error('connection lost after an accepted body');
  }),/outcome is unknown/);
  assert.equal(calls,1);
  await assert.rejects(sendTelegramOnce('fixture','sendMessage',{},async()=>response(502)), e=>e.definiteRejection===false);
  await assert.rejects(sendTelegramOnce('fixture','sendMessage',{},async()=>response(400,{ok:false,error_code:400})), e=>e.definiteRejection===true);
});
