import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readCaseSession, saveCaseSession } from './case-session.mjs';
import { checkCase, choose, lessonHref, resumeCase, startState } from './case-engine.mjs';

const data = JSON.parse(readFileSync(new URL('../../content/cases/cases.json', import.meta.url), 'utf8'));

test('every case is well formed and has a safe ending', () => {
  for (const kase of data.cases) assert.deepEqual(checkCase(kase), [], kase.id);
});

test('the timeline follows actual transitions and reveals no future decisions', () => {
  const item = data.cases[0];
  const initial = startState(item);
  assert.deepEqual(initial.trail, ['scene']);
  const retry = choose(item, initial, 1);
  assert.deepEqual(retry.trail, ['scene']);
  const next = choose(item, retry, 0);
  assert.deepEqual(next.trail, ['scene', 'response']);
  assert.deepEqual(choose(item, next, 1).trail, next.trail);
  const stored = { id: item.id, revision: item.revision, path: [1, 0], trail: ['shock'] };
  assert.deepEqual(resumeCase(item, stored).state.trail, next.trail);
  assert.deepEqual(initial.trail, ['scene']);
  let state = initial;
  for (let i = 0; i < 6; i++) state = choose(item, state, 0);
  assert.equal(state.end, 'safe');
  assert.deepEqual(state.trail, ['scene', 'response', 'breathing', 'compressions', 'aed', 'shock']);
  assert.ok(state.trail.every(id => item.nodes[id].observation.trim()));
});

test('a safe branch does not hide a dead end, a trapped cycle or an unreachable step', () => {
  const nodes = {
    start: { choices: [{ next: 'loop' }, { end: 'safe' }, { next: 'empty' }] },
    loop: { choices: [{ next: 'loop' }, { end: 'critical' }] },
    empty: { choices: [] },
    orphan: { choices: [{ end: 'safe' }] }
  };
  assert.deepEqual(checkCase({ start: 'start', nodes }), [
    'loop: no safe ending', 'empty: no safe ending', 'orphan: unreachable'
  ]);
  nodes.loop.choices.push({ next: 'start' });
  nodes.empty.choices.push({ next: 'orphan' });
  assert.deepEqual(checkCase({ start: 'start', nodes }), []);
  nodes.empty.choices.push({ next: 'missing' }, { end: 'typo' }, { next: 'start', feedback: 'retry' });
  assert.deepEqual(checkCase({ start: 'start', nodes }), [
    'empty→missing', 'empty: unknown ending', 'empty: ambiguous or missing result'
  ]);
});

test('each step offers its own published lesson without a decision path or score', () => {
  assert.equal(lessonHref(undefined), '');
  assert.equal(lessonHref({ course: 5, chapter: '1?score=1' }), '');
  for (const item of data.cases) {
    for (const node of Object.values(item.nodes)) {
      const [file, fragment] = lessonHref(node.lesson).split('#');
      assert.match(file, /^saek-course-\d\d\.html$/);
      const html = readFileSync(new URL('../../pages/source/saek/' + file, import.meta.url), 'utf8');
      const heading = html.split('id="' + fragment + '"')[1]?.split('</summary>')[0];
      assert.ok(heading?.toLowerCase().includes(node.lesson.title.toLowerCase()), file + '#' + fragment);
    }
  }
});

test('the right path ends safe, a critical choice ends the case, a slip stays and is counted', () => {
  const kase = data.cases[0];
  let s = startState(kase);
  s = choose(kase, s, 1); // dangerous shortcut: only feedback
  assert.equal(s.node, kase.start); assert.equal(s.slips, 1); assert.ok(s.feedback);
  const critical = choose(kase, startState(kase), 2);
  assert.equal(critical.end, 'critical'); assert.ok(critical.why);
  s = startState(kase);
  for (let guard = 0; guard < 20 && !s.end; guard++) {
    const node = kase.nodes[s.node];
    s = choose(kase, s, node.choices.findIndex((c) => c.next || c.end === 'safe'));
  }
  assert.equal(s.end, 'safe');
});

test('resume replays the active path and rejects corrupt, changed or finished attempts', () => {
  const kase = data.cases[0];
  const saved = { id: kase.id, revision: kase.revision, path: [1, 0] };
  const slip = choose(kase, startState(kase), 1);
  assert.deepEqual(resumeCase(kase, saved).state, choose(kase, slip, 0));
  assert.equal(resumeCase(kase, { ...saved, path: [1] }).state.feedback, slip.feedback);
  for (const bad of [null, { ...saved, revision: 0 }, { ...saved, id: 'other' },
    ...[[2], [999], ['0'], Array(501).fill(1)].map(path => ({ ...saved, path }))]) {
    assert.deepEqual(resumeCase(kase, bad), { state: startState(kase), path: [] });
  }
});

test('every feedback and ending retains its own public paragraph, even after a retry', () => {
  const item = data.cases[0];
  const seen = new Set();
  for (const [node,step] of Object.entries(item.nodes)) {
    const initial = {...startState(item),node};
    for (const [index,choice] of step.choices.entries()) {
      const after = choose(item,initial,index);
      if (choice.next) {
        assert.equal(after.explanationId,undefined);
        continue;
      }
      assert.match(after.explanationId,/^L-park-\d\d$/);
      assert.equal(after.explanationId,choice.explanationId);
      assert.equal(after.why || after.feedback,choice.why || choice.feedback);
      assert.ok(!seen.has(after.explanationId));
      seen.add(after.explanationId);
      if (choice.feedback) assert.deepEqual(choose(item,after,0).explanationId,step.choices[0].explanationId);
    }
  }
  assert.equal(seen.size,12);
});

test('a session keeps only the current path and random study context, with a guest-only legacy fallback', () => {
  const local = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const tab = Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
  let saved;
  const values = new Map();
  try {
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>values.get(k)??null}});
    Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
      getItem:()=>saved, setItem:(_,v)=>{saved=v;}, removeItem:()=>{saved=undefined;}
    }});
    const item = data.cases[0];
    const old = {id:item.id,revision:item.revision,path:[0]};
    saved = JSON.stringify(old);
    assert.deepEqual(readCaseSession(),old);
    values.set('ekab.sync.owner.v1','synthetic');
    assert.equal(readCaseSession(),null);
    assert.equal(saved,undefined);
    values.set('ekab.gs.context.v1','one');
    saveCaseSession(item,[0]);
    assert.deepEqual(JSON.parse(saved),{...old,context:'one'});
    values.set('ekab.gs.context.v1','two');
    assert.equal(readCaseSession(),null);
    assert.equal(saved,undefined);
    saved = '{';
    assert.equal(readCaseSession(),null);
    Object.defineProperty(globalThis,'sessionStorage',{configurable:true,get(){throw Error('disabled');}});
    assert.doesNotThrow(()=>saveCaseSession(item,[0]));
    assert.equal(readCaseSession(),null);
  } finally {
    if(local)Object.defineProperty(globalThis,'localStorage',local);else delete globalThis.localStorage;
    if(tab)Object.defineProperty(globalThis,'sessionStorage',tab);else delete globalThis.sessionStorage;
  }
});
