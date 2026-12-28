import test from 'node:test';
import assert from 'node:assert/strict';
import { rememberPoint, nextCorrection, dismissCorrection } from './corrections.mjs';

const lesson = {category:'content', page:'/diasostiki-spoudi/saek-course-08.html',lesson:4,paragraph:106};
const point = '08/4/106';
function storage(t) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const data = new Map();
  const api = {getItem:k=>data.get(k), setItem:(k,v)=>data.set(k,v), removeItem:k=>data.delete(k)};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:api});
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis,'localStorage',descriptor);
    else delete globalThis.localStorage;
  });
  return data;
}

test('show only a later correction for the exact submitted point and forget it after acknowledgement', t => {
  const data = storage(t);
  const fixes = new Map([[point,{revision:1,text:'A'}]]);
  rememberPoint(lesson,fixes);
  assert.equal(nextCorrection(fixes), undefined);
  fixes.set('08/4/105',{revision:2,text:'B'});
  assert.equal(nextCorrection(fixes), undefined);
  fixes.set(point,{revision:2,text:'C'});
  const notice = nextCorrection(fixes);
  assert.deepEqual(notice,{point,revision:1,text:'C'});
  rememberPoint(lesson,fixes);
  dismissCorrection(notice);
  assert.equal(data.size,1);
  fixes.set(point,{revision:3,text:'D'});
  dismissCorrection(nextCorrection(fixes));
  assert.equal(data.size,0);
});

test('reject unstructured input, support bank IDs, and bound device storage', t => {
  const data = storage(t);
  for (const bad of [{category:'technical'},{lesson:0},{page:'index.html'},{paragraph:201}]) {
    rememberPoint({...lesson,...bad});
  }
  assert.equal(data.size,0);
  for (let i=1;i<=55;i++) rememberPoint({...lesson,paragraph:i});
  const question='EOP-A-007';
  rememberPoint({category:'answer',question,page:'index.html',text:'free text'});
  const value = [...data.values()][0];
  assert.equal(JSON.parse(value).length,50);
  assert.ok(!value.includes('free text'));
  assert.equal(nextCorrection(new Map([[question,{revision:1,text:'X'}]])).point,question);
});

test('seminar notices belong to the exact bank item and wait for a later fix',t=>{
 storage(t);
 const question='S1-phtls-P04';
 rememberPoint({category:'answer',page:'seminar-prep.html',question});
 const fixes=new Map([['S1-phtls-P03',{revision:1,text:'other'}]]);
 assert.equal(nextCorrection(fixes),undefined);
 fixes.set(question,{revision:1,text:'test'});
 assert.equal(nextCorrection(fixes).point,question);
});

test('a later correction belongs only to the same practical scenario', t => {
  storage(t);
  const question = 'eoppep-practical-6';
  const fixes = new Map();
  rememberPoint({category:'answer',page:'exam-sim.html',question}, fixes);
  fixes.set('eoppep-practical-5',{revision:1,text:'Different'});
  assert.equal(nextCorrection(fixes), undefined);
  fixes.set(question,{revision:1,text:'Same'});
  assert.equal(nextCorrection(fixes)?.point,question);
});

for (const [page,question,other] of [
  ['practical_exam.html','L-practice-2-7','L-practice-2-6'],
  ['exam-sim.html','L-practice-1-1','L-practice-2-1'],
  ['cases.html','L-park-01','L-park-06'],
  ['ui-tools/anatomy-3d/index.html','A-m-01','A-f-04'],
  ['mentor-handover.html','L-breath-structure','L-fall-structure'],
  ['farmaka.html','P-combo-anaphylaxis-bronchospasm-2','P-combo-anaphylaxis-bronchospasm-1'],
  ['global-standard.html','G-L5-02-CALC1','G-L5-03-CALC1']
]) {
  test('only the original page and exercise receive the correction for ' + question, t => {
    const data = storage(t);
    const payload = {category:'answer',page:'/diasostiki-spoudi/' + page,question};
    const fixes = new Map();
    rememberPoint({...payload,page:'index.html'}, fixes);
    assert.equal(data.size, 0);
    rememberPoint(payload, fixes);
    fixes.set(other,{revision:1,text:'Different'});
    assert.equal(nextCorrection(fixes), undefined);
    fixes.set(question,{revision:1,text:'Same'});
    assert.equal(nextCorrection(fixes).point, question);
  });
}

test('published adult BLS changes apply only to previous receipts from the same point', t => {
  storage(t);
  const fields={category:'content',page:'saek-course-17.html',lesson:9};
  for(const payload of [{...fields,paragraph:1},{...fields,paragraph:6},{...fields,paragraph:105},
    {category:'answer',page:'saek-exams.html',question:'saek-17-9'}]){
    rememberPoint(payload,new Map());
    const current=nextCorrection();
    assert.match(current.text,/17\/9/);
    dismissCorrection(current);
    assert.equal(nextCorrection(),undefined);
    rememberPoint(payload);
    assert.equal(nextCorrection(),undefined);
  }
  for(const paragraph of [2,5,7,104,106])rememberPoint({...fields,paragraph},new Map());
  assert.equal(nextCorrection(),undefined);
});

test('17/2 links earlier written and bank reports only to the corrected answer', t => {
  storage(t);
  const fields={category:'content',page:'saek-course-17.html',lesson:2};
  for (const payload of [{...fields,paragraph:6},{category:'answer',page:'saek-exams.html',question:'saek-17-2'}]) {
    rememberPoint(payload,new Map());
    const current=nextCorrection();
    assert.match(current.text,/17\/2/);
    dismissCorrection(current);
    rememberPoint(payload);
    assert.equal(nextCorrection(),undefined);
  }
  for(const paragraph of [1,5,7,104])rememberPoint({...fields,paragraph},new Map());
  assert.equal(nextCorrection(),undefined);
});

test('daily self-checks share the lesson slot but never inherit a bank answer correction', t => {
  storage(t);
  const fields = {category:'answer',page:'/diasostiki-spoudi/pentalepto.html',question:'saek-17-9'};
  const fixes = new Map();
  rememberPoint({...fields,lesson:9,paragraph:105},fixes);
  fixes.set('saek-17-9',{revision:1,text:'bank answer'});
  fixes.set('17/9/104',{revision:1,text:'other question'});
  assert.equal(nextCorrection(fixes), undefined);
  fixes.set('17/9/105',{revision:1,text:'specific check'});
  assert.equal(nextCorrection(fixes).point, '17/9/105');
  dismissCorrection(nextCorrection(fixes));
  rememberPoint(fields,fixes);
  fixes.set('saek-17-9',{revision:2,text:'bank update'});
  assert.equal(nextCorrection(fixes).point, 'saek-17-9');
});

test('reject inconsistent daily review coordinates', t => {
  const data = storage(t);
  const fields = {category:'content',page:'pentalepto.html',question:'saek-01-2',lesson:2,paragraph:101};
  for (const invalid of [{lesson:3},{paragraph:100},{paragraph:107},{paragraph:'101'},{lesson:undefined},{question:'saek-21-2'}]) {
    rememberPoint({...fields,...invalid});
  }
  assert.equal(data.size,0);
  rememberPoint(fields);
  assert.deepEqual(JSON.parse(data.get('ekab.report.points.v1')), [['01/2/101',0]]);
});

test('a single acknowledgement clears the same published fix from the lesson and the exam', t => {
  const data = storage(t);
  for (const n of [2,9]) {
    const paragraph = {category:'content',page:'saek-course-17.html',lesson:n,paragraph:6};
    const bank = {category:'answer',page:'exam-sim.html',question:'saek-17-'+n};
    for (const order of [[paragraph,bank], [bank,paragraph]]) {
      for (const item of order) rememberPoint(item,new Map());
      assert.equal(JSON.parse(data.get('ekab.report.points.v1')).length,2);
      dismissCorrection(nextCorrection());
      assert.equal(nextCorrection(),undefined);
      assert.equal(data.size,0);
    }
  }
});

test('keep a new report against the same fix and distinct corrections with matching text', t => {
  const data = storage(t);
  const fields = {category:'content',page:'saek-course-17.html',lesson:9};
  const bank = {category:'answer',page:'exam-sim.html',question:'saek-17-9'};
  const shared = {revision:2,text:'A'};
  const fixes = new Map([['17/9/6',shared],['saek-17-9',shared],['17/9/105',{...shared}]]);
  for (const item of [{...fields,paragraph:6},bank,{...fields,paragraph:105}]) rememberPoint(item,new Map());
  const notice = nextCorrection(fixes);
  rememberPoint(bank,fixes);
  dismissCorrection(notice,fixes);
  assert.equal(nextCorrection(fixes).point,'17/9/105');
  dismissCorrection(nextCorrection(fixes),fixes);
  assert.deepEqual(JSON.parse(data.get('ekab.report.points.v1')),[['saek-17-9',2]]);
});

test('a later generation fix matches only the reported public topic and quiz step', t => {
  const data = storage(t);
  const fixes = new Map();
  const key = 'ekab.report.points.v1';
  const page = 'protocols.html';
  const category = 'generated';
  const question = 'Q-consciousness-3';
  for (const body of [
    {page,category}, {page,category,question:'Q-pdf-3'}, {category,page:'pdf-library.html',question},
    {page,category,question:'Q-unknown-1'}, {page,category:'answer',question}
  ]) rememberPoint(body,fixes);
  assert.equal(data.size,0);
  rememberPoint({page,category,question},fixes);
  assert.deepEqual(JSON.parse(data.get(key)),[[question,0]]);
  for (const other of ['Q-pdf-3','Q-consciousness-2','Q-airway-3','L-t-consciousness']) {
    fixes.set(other,{revision:1,text:'other'});
  }
  assert.equal(nextCorrection(fixes),undefined);
  fixes.set(question,{revision:1,text:'step changed'});
  const notice = nextCorrection(fixes);
  assert.equal(notice.point,question);
  dismissCorrection(notice,fixes);
  assert.equal(data.size,0);
  rememberPoint({page:'pdf-library.html',category,question:'Q-pdf-3'},fixes);
  assert.deepEqual(JSON.parse(data.get(key)),[['Q-pdf-3',1]]);
  assert.equal(nextCorrection(fixes),undefined);
  fixes.set('Q-pdf-3',{revision:2,text:'next change'});
  assert.equal(nextCorrection(fixes).point,'Q-pdf-3');
});
