import test from 'node:test';
import assert from 'node:assert/strict';
import { readQuizExcerpt } from './pdf-excerpt.mjs';

const file = new Blob(['%PDF-']);
function setup(content) {
  const calls = {pages:0, closed:0, cancelled:0, released:0};
  const getPage = async n => {
    calls.pages++;
    const reader = {
      async read() {
        const part = content(n);
        if (!part) return {done:true};
        return {done:false, value:{items:[{str:part}]}};
      },
      async cancel() { calls.cancelled++; },
      releaseLock() { calls.released++; }
    };
    return {streamTextContent:() => ({getReader:() => reader})};
  };
  const engine = {getDocument(options) {
    assert.equal(options.isEvalSupported,false);
    return {promise:Promise.resolve({numPages:14,getPage}), async destroy() { calls.closed++; }};
  }};
  return {calls, engine};
}

test('reads text without async iteration and stops at twelve pages', async () => {
  const chunks = ['ένα','δύο',null,null,'τρία'];
  const {engine,calls} = setup(() => chunks.shift());
  assert.equal(await readQuizExcerpt(engine,file), 'ένα δύο τρία');
  assert.deepEqual(calls,{pages:12,closed:1,cancelled:0,released:12});
});

test('long documents stop at the excerpt limit and release their reader', async () => {
  const {engine,calls} = setup(() => 'α'.repeat(9000));
  assert.equal(await readQuizExcerpt(engine,file), 'α'.repeat(8000));
  assert.deepEqual(calls,{pages:1,closed:1,cancelled:1,released:1});
});

test('a stream error keeps its message and closes the PDF loading task', async () => {
  const {engine,calls} = setup(() => { throw Error('unreadable'); });
  await assert.rejects(readQuizExcerpt(engine,file), /unreadable/);
  assert.deepEqual(calls,{pages:1,closed:1,cancelled:0,released:1});
});

test('a loading failure also destroys the task', async () => {
  let closed = false;
  const engine = {getDocument:() => ({
    promise:Promise.reject(Error('load failed')),
    async destroy() { closed = true; }
  })};
  await assert.rejects(readQuizExcerpt(engine,file), /load failed/);
  assert(closed);
});
