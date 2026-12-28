import test from 'node:test';
import assert from 'node:assert/strict';
import {answerPosition, clearPosition} from './answer-position.mjs';

function fixture(t) {
  const values = new Map();
  const storage = {
    getItem:key=>values.get(key), setItem:(key, value)=>values.set(key,value),
    removeItem:key=>values.delete(key)
  };
  Object.assign(globalThis,{sessionStorage:storage,window:new EventTarget(),document:new EventTarget()});
  t.after(() => {
    delete globalThis.sessionStorage;
    delete globalThis.window;
    delete globalThis.document;
  });
  const area = Object.assign(new EventTarget(), {
    isConnected:true, value:'synthetic answer', scrollTop:64,
    setSelectionRange(start,end,direction='none') {
      this.selectionStart=start; this.selectionEnd=end; this.selectionDirection=direction;
    }
  });
  area.setSelectionRange(2,7,'backward');
  return {values, area, storage};
}
function coords(area) {
  return [area.selectionStart,area.selectionEnd,area.selectionDirection,area.scrollTop];
}
test('interrupted practical answers preserve only selection and scroll for this attempt', t => {
  const {values, area} = fixture(t);
  const attempt = {startedAt:1234};
  const tracker = answerPosition('example',attempt,area);
  window.dispatchEvent(new Event('pagehide'));
  tracker.stop();
  assert.deepEqual(JSON.parse(values.get('example.positions')),{start:1234,positions:{0:[2,7,'backward',64,16]}});
  area.setSelectionRange(1,1);
  area.scrollTop=0;
  const next=answerPosition('example',attempt,area);
  next.restore();
  assert.deepEqual(coords(area),[2,7,'backward',64]);
  next.stop();
  clearPosition('example');
  window.dispatchEvent(new Event('pagehide'));
  assert.equal(values.size,0);
});
test('written questions retain independent positions and clear them on completion', t => {
  const {area,values} = fixture(t);
  const attempt = {startedAt:1234,at:0,topics:[{},{}]};
  const tracker = answerPosition('example',attempt,area);
  tracker.remember();
  attempt.at=1;
  tracker.restore();
  assert.deepEqual(coords(area),[0,0,'none',0]);
  area.setSelectionRange(1,5,'forward');
  area.scrollTop=17;
  document.hidden=true;
  document.dispatchEvent(new Event('visibilitychange'));
  attempt.at=0;
  tracker.restore();
  assert.deepEqual(coords(area),[2,7,'backward',64]);
  attempt.at=1;
  tracker.restore();
  assert.deepEqual(coords(area),[1,5,'forward',17]);
  attempt.done=true;
  clearPosition('example');
  tracker.remember();
  assert.equal(values.size,0);
  tracker.stop();
});
test('ignore malformed coordinates, a changed answer length or an earlier attempt', t => {
  const {area,storage} = fixture(t);
  for (const [start,row] of [[3,[1,5,'forward',17,16]],[4,[1,5,'forward',17,15]],
    [4,[1,99,'forward',3,16]],[4,[4,3,'none',2,16]],[4,[0,3,'none',-1,16]],
    [4,[1,3,'other',5,16]],[4,null],[4,'bad']]) {
    storage.setItem('test.positions',JSON.stringify({start,positions:{0:row}}));
    const tracker=answerPosition('test',{startedAt:4},area);
    tracker.restore();
    assert.deepEqual(coords(area),[0,0,'none',0]);
    tracker.stop();
  }
});
test('disabled tab storage does not interrupt writing', t => {
  const {area,storage} = fixture(t);
  storage.getItem=storage.setItem=storage.removeItem=()=>{throw Error('disabled')};
  const tracker=answerPosition('test',{startedAt:4},area);
  tracker.remember();
  tracker.restore();
  tracker.stop();
  clearPosition('test');
  assert.equal(area.value,'synthetic answer');
});
