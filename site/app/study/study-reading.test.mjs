import test from 'node:test';
import assert from 'node:assert/strict';
import {validReading, watchStudyReading} from './study-reading.mjs';

const now = 10000000;
const row = {lesson:'L1-01', visit:'first', context:null, at:now,
  folds:[false,true], anchor:'G-L1-01-K1', top:105};
const valid = value => validReading(value,'first','L1-01',null,2,now);

test('a reading position belongs to one history entry, lesson, layout and study session', () => {
  assert.ok(valid(row));
  assert.equal(valid(null),false);
  for (const change of [{lesson:'L1-02'}, {visit:'next'}, {context:'new'}, {folds:[true]},
    {folds:[0,1]}, {folds:null}, {top:Infinity}, {anchor:[]}, {at:now+1}, {at:now-7200000}]) {
    assert.equal(valid({...row,...change}),false);
  }
  assert.ok(valid({...row,at:now-7199999}));
});

test('restore only lesson folds, save geometry without text, retire old listeners', () => {
  const view = new EventTarget();
  view.location = {href:'lesson'};
  const doc = new EventTarget();
  const root = new EventTarget();
  const sections = [{open:true},{open:false}];
  const marker = {dataset:{studyPoint:row.anchor}, textContent:'unrelated text',
    getBoundingClientRect:()=>({height:128,top:107.2,bottom:235.2})};
  root.isConnected = true;
  root.getClientRects = () => [{}];
  root.querySelectorAll = selector => selector === 'details.gs-subsection' ? sections : [marker];
  const state = {studyVisit:'first', other:true};
  let stored = JSON.stringify([{...row,at:Date.now(),anchor:''}]);
  let context = null;
  const env = {
    window:view, document:doc, innerHeight:844,
    history:{state,replaceState(next){assert.deepEqual(next,state)}},
    localStorage:{getItem:()=>context},
    sessionStorage:{getItem:()=>stored, setItem(k,v){assert.equal(k,'ekab.study.reading.v1');stored=v}}
  };
  Object.assign(globalThis,env);
  try {
    watchStudyReading(root,row.lesson);
    assert.deepEqual(sections.map(d=>d.open),row.folds);
    doc.hidden = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    const record = JSON.parse(stored)[0];
    assert.deepEqual(record,{...row,at:record.at,top:107});
    context = 'next';
    view.dispatchEvent(new Event('pagehide'));
    assert.deepEqual(JSON.parse(stored),[record]);
    watchStudyReading(root,'new');
    view.dispatchEvent(new Event('pagehide'));
    assert.deepEqual(JSON.parse(stored).map(r=>r.lesson),['new']);
    stored = '{';
    assert.doesNotThrow(()=>watchStudyReading(root,'invalid'));
    globalThis.localStorage.getItem = () => { throw new Error('disabled'); };
    assert.doesNotThrow(()=>watchStudyReading(root,'blocked'));
  } finally {
    for (const name of Object.keys(env)) delete globalThis[name];
  }
});
