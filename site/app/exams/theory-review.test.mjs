import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const script = readFileSync(new URL('./theory-review.js', import.meta.url), 'utf8');
const mcq = {id:'m', supplementary:true, options:['one','two']};
const written = {id:'w', answerStatus:'reviewed_educational'};
const other = {id:'x', answerStatus:'editorial_review_needed'};
const pool = [mcq, written, other];

function fixture() {
  const tab = new Map();
  const state = {context:null, nav:'navigate', now:100000000};
  const window = {};
  runInNewContext(script, {
    window, Date:{now:()=>state.now},
    localStorage:{getItem:()=>state.context},
    sessionStorage:{getItem:k=>tab.get(k),setItem:(k,v)=>tab.set(k,v),removeItem:k=>tab.delete(k)},
    performance:{getEntriesByType:()=>[{type:state.nav}]}
  });
  return {api:window.EkabTheoryReview, state, tab};
}
function restored(api, rows) {
  const choices = new Map(), locks = new Set(), grades = new Map();
  api.restore(pool, rows, choices, locks, grades);
  return {choices, locks, grades};
}
test('only active question ids, choices, verdicts and warning flags are stored', () => {
  const {api} = fixture();
  for (const verdict of ['correct','partial','incorrect','uncertain']) {
    const rows = api.snapshot(pool,new Map([['m',0],['unknown',1]]),new Set(['x','w']),
      new Map([['w',{verdict,criticalError:false,studentAnswer:'private',explanation:'private'}]]));
    assert.deepEqual(JSON.parse(JSON.stringify(rows)),[['m',0],['w',verdict,false],['x','shown']]);
    const {choices, locks, grades} = restored(api, rows);
    assert.equal(choices.get('m'),0);
    assert.deepEqual([...locks],['w','x']);
    assert.equal(grades.size,1);
    assert.equal(grades.get('w').verdict,verdict);
  }
});
test('restoring never treats a safety warning as a correct grade', () => {
  const {api} = fixture();
  const {grades} = restored(api,[['w','correct',true]]);
  assert.equal(grades.get('w').criticalError,true);
  assert.equal(grades.get('w').verdict,'uncertain');
});
test('ignore malformed, stale, out-of-range and ineligible review data', () => {
  const {api} = fixture();
  for (const rows of [null, {}, [null,{},'m'], [['m',0],null,null,null], [['unknown',0],['x','correct',false],['w','invalid',false]],
      [['m',2],['m',-1],['m','1']], [['m',0.5],['w',1],['w','incorrect','no']]]) {
    const {choices, locks, grades} = restored(api, rows);
    assert.equal(choices.size+locks.size+grades.size,0);
  }
});
test('a session expires at twelve hours and is scoped to the study context', () => {
  const {api,state} = fixture();
  assert.ok(api.current({at:state.now}));
  assert.ok(api.current({at:state.now-43200000+1,context:null}));
  for (const at of [state.now-43200000, state.now+1, null, String(state.now), NaN]) assert.ok(!api.current({at}));
  state.context='next';
  assert.ok(!api.current({at:state.now,context:null}));
});
test('search return restores only the same item on reload or history navigation', () => {
  const {api, state, tab} = fixture();
  const start = api.direct(mcq);
  start.onAnswer(1);
  assert.equal(tab.size,1);
  for (const nav of ['reload','back_forward']) {
    state.nav=nav;
    assert.equal(api.direct(mcq).selected,1);
  }
  assert.equal(api.direct({...mcq,id:'different'}).selected,undefined);
  assert.equal(tab.size,0);
  start.onAnswer(0);
  state.nav='navigate';
  assert.equal(api.direct(mcq).selected,undefined);
  start.onAnswer(0);
  state.nav='reload';
  state.context='next';
  assert.equal(api.direct(mcq).selected,undefined);
  start.onAnswer(1);
  assert.equal(tab.size,0);
});
