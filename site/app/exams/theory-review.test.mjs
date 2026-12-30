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

function pair() {
  const values = new Map();
  const storage = {
    getItem:key=>values.get(key) ?? null,
    setItem:(key,value)=>values.set(key,value)
  };
  function open() {
    const window = {};
    runInNewContext(script, {window, localStorage:storage});
    return window.EkabTheoryReview.progressStore('progress',new Set(['extra']));
  }
  return {a:open(), b:open(), values, storage};
}

test('two readers keep independent records even before a storage event arrives', () => {
  const {a,b} = pair();
  a.read();
  b.read();
  a.edit(rows=>{ rows.one = {readCompletedAt:'2026-01-02'}; });
  b.edit(rows=>{ rows.two = {readerNotes:'second'}; });
  assert.equal(a.read().two.readerNotes,'second');
  assert.equal(b.read().one.readCompletedAt,'2026-01-02');
});

test('edits use the latest fields of a question and respect deletions', () => {
  const {a,b,values} = pair();
  a.edit(rows=>{ rows.one = {draft:'first',seen:1}; });
  b.read();
  a.edit(rows=>{ rows.one.sosNotes = 'note'; });
  b.edit(rows=>{ delete rows.one.draft; });
  a.edit(rows=>{ rows.one.seen++; });
  assert.deepEqual(JSON.parse(values.get('progress')), {one:{sosNotes:'note',seen:2}});
  values.delete('progress');
  b.edit(rows=>{ rows.two = {seen:1}; });
  assert.deepEqual(JSON.parse(values.get('progress')), {two:{seen:1}});
});

test('supplementary exercise state stays local and unchanged data causes no write', () => {
  const {a,b,values} = pair();
  assert.equal(a.edit(rows=>{rows.extra={seen:1};}).saved,false);
  assert.equal(values.size,0);
  assert.equal(b.edit(rows=>{rows.one={seen:2};}).saved,true);
  assert.equal(a.read().extra.seen,1);
  assert.equal(a.edit(rows=>rows.one.seen).value,2);
  assert.equal(a.edit(()=>{}).saved,false);
  assert.equal(b.read().extra,undefined);
});

test('an unreadable or damaged record is never replaced with an empty snapshot', () => {
  const {a,values,storage} = pair();
  for (const raw of ['{','null','[]','false']) {
    values.set('progress',raw);
    assert.equal(a.edit(rows=>{rows.two={seen:1};}).saved,false);
    assert.equal(values.get('progress'),raw);
  }
  storage.getItem=()=>{throw Error('Storage unavailable');};
  a.edit(rows=>{rows.one={seen:2};});
  assert.equal(a.read().one.seen,2);
  assert.equal(values.get('progress'),'false');
});

test('a late grade requires the still-current draft, including a deletion from another tab', () => {
  const {a,b} = pair();
  const {api} = fixture();
  a.edit(rows=>{ rows.one = {draft:'  first  '}; });
  assert.equal(api.sameDraft(a.read().one,'first'),true);
  b.edit(rows=>{rows.one.draft='second';});
  assert.equal(api.sameDraft(a.read().one,'first'),false);
  b.edit(rows=>{rows.one.draft='';});
  assert.equal(api.sameDraft(a.read().one,'second'),false);
  assert.equal(api.sameDraft(undefined,'first'),false);
});
