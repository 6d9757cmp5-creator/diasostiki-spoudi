import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { addSource, searchSources, topicChoices, selectTopic, suggest, makeCode, subject, mailtoLink, TO, readDraft, readPositions, readyForEmail, printSections, prepareEmail } from './assignment.mjs';

const data = JSON.parse(fs.readFileSync(new URL('../../content/assignments/topics.json', import.meta.url), 'utf8'));
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('one suggestion per difficulty, and every task points to a real page', () => {
  const s = suggest(data, [], 3, rnd);
  assert.deepEqual(s.map((x) => x.difficulty), ['easy', 'medium', 'hard']);
  for (const t of data.tasks) assert.ok(fs.existsSync(new URL('../../pages/source/' + (t.page.startsWith('saek') ? 'saek/' : 'study/') + t.page, import.meta.url)), t.page);
});

test('tasks not given before come first; a repeat is allowed when all were given', () => {
  const easy = data.tasks.filter((t) => t.difficulty === 'easy').map((t) => t.id);
  const left = easy[0];
  const s = suggest(data, easy.slice(1), 3, rnd);
  assert.equal(s[0].id, left);
  assert.equal(suggest(data, data.tasks.map((t) => t.id), 3, rnd).length, 3);
});

test('subject and mail link follow the agreed form', () => {
  const d = { path: 'ΣΑΕΚ', level: 'Επίπεδο 2', topic: 'Αναφυλαξία', question: 'Ε', code: makeCode(1735000000000, () => 0.5) };
  assert.match(d.code, /^ΕΡ-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
  assert.equal(subject(d), `[Εργασία] ΣΑΕΚ, Επίπεδο 2, Αναφυλαξία, ${d.code}`);
  const link = mailtoLink(d);
  assert.ok(link.startsWith('mailto:' + TO + '?subject='));
  assert.ok(decodeURIComponent(link).includes('επισύναψε το αρχείο'));
});

test('old mailto clicks do not confirm dispatch and reading a draft preserves text', () => {
  const d = readDraft(JSON.stringify({ sent: true, text: 'Δοκιμή', step: 91, checks: null }));
  assert.equal(d.confirmed, false);
  assert.equal(d.text, 'Δοκιμή');
  assert.equal(d.step, 0);
  assert.deepEqual(d.checks, {});
  assert.throws(() => readDraft('{'));
  assert.equal(readDraft('{"confirmed":true}').confirmed, true);
});

test('each current check is required, including when a student wrote the paper externally', () => {
  const d = readDraft(null);
  d.checks = { 0: true, 2: true };
  d.topic = 'Επικοινωνία';
  d.question = 'Πώς ακούμε;';
  assert.equal(readyForEmail(d, ['a', 'b']), false);
  d.checks[1] = true;
  assert.equal(readyForEmail(d, ['a', 'b']), true);
  d.question = '  ';
  assert.equal(readyForEmail(d, ['a', 'b']), false);
});

test('print includes authored content and no checklist or submission state', () => {
  const d = { ...readDraft(null), text: 'Ελληνικά', refs: 'Α', sources: 'Β', question: 'Γ' };
  assert.deepEqual(printSections(d).map(pair => pair[1]), ['Γ','Ελληνικά','Β','Α']);
});

test('rotate through all 18 tasks without assigning or replacing the draft', () => {
  const d = readDraft(null);
  const choices = topicChoices(data, d, () => 0);
  const ids = new Set();
  for (let i = 0; i < 6; i++) {
    for (const task of choices(i > 0)) ids.add(task.id);
  }
  assert.equal(ids.size, data.tasks.length);
  assert.deepEqual(d.given, []);
});

test('restore selection, cancel without edits, reset dispatch only after approval', () => {
  const d = readDraft(null);
  const [first, next] = data.tasks;
  selectTopic(d, first, () => assert.fail('empty draft'));
  Object.assign(d, { question: 'Προσωπικό ερώτημα', text: 'Δοκιμή', code: 'Α', checks: { 0: true }, confirmed: true });
  const raw = JSON.stringify(d);
  assert.ok(topicChoices(data, readDraft(raw))().includes(first));
  assert.equal(selectTopic(d, next, () => false), false);
  assert.equal(JSON.stringify(d), raw);
  assert.ok(selectTopic(d, next, () => true));
  assert.equal(d.text, 'Δοκιμή');
  assert.equal(d.code, '');
  assert.equal(d.confirmed, false);
  assert.deepEqual(d.checks, {});
});

test('restore only valid positions matching the same draft revision and field length', () => {
  const draft = { ...readDraft(null), revision: 'v1', text: 'abcd', refs: 'abc' };
  const row = [1, 3, 'backward', 21, 4];
  const raw = JSON.stringify({ revision: 'v1', positions: { text: row, refs: row, unknown: row } });
  assert.deepEqual(readPositions(raw, draft), { text: row });
  assert.deepEqual(readPositions(raw, { ...draft, revision: 'v2' }), {});
  assert.deepEqual(readPositions('{', draft), {});
  for (const bad of [[-1, 3], [3, 1], [1, 5], [0.5, 2], [1, 3, 'x'], [1, 3, 'none', -2]]) {
    const text = [...bad, ...row.slice(bad.length)];
    assert.deepEqual(readPositions(JSON.stringify({ revision: 'v1', positions: { text } }), draft), {});
  }
});

test('reject damaged text instead of silently overwriting it on the next save', () => {
  assert.throws(() => readDraft('{"text":["x"]}'), /Invalid draft/);
  assert.equal(readDraft('{"text":"x"}').text, 'x');
});

test('each proposal includes the patient group in the editable question without rewriting an existing choice', () => {
  for (const task of data.tasks) {
    const draft = readDraft(null);
    assert.ok(task.group.trim() && task.brief.endsWith(';'));
    assert.ok(selectTopic(draft, task));
    assert.equal(draft.question, task.group + ' · ' + task.brief);
    draft.question = 'Άλλο ερώτημα';
    assert.equal(selectTopic(draft, task), false);
    assert.equal(draft.question, 'Άλλο ερώτημα');
  }
});

const catalog = JSON.parse(fs.readFileSync(new URL('../../mentor/library/source-index.json', import.meta.url), 'utf8')).sources;
test('library search combines Greek aliases, publisher and title and ignores accents and final sigma', () => {
  const find = q => searchSources(catalog, q).map(row => row.id);
  assert.deepEqual(find('  '), []);
  assert.deepEqual(find('ΑΝΑΤΟΜΙΑ openstax'), ['openstax-anatomy-physiology-2e']);
  assert.deepEqual(find('οδηγοσ ΕΚΑΒ'), ['ekab-saek']);
  assert.deepEqual(find('ΚΑΡΠΑ 2025'), ['erc-2025']);
  assert.deepEqual(find('ΗΚΓ physionet'), ['physionet-ptb-xl-103']);
  assert.deepEqual(find('ΕΚΑΒ openstax'), []);
});

test('appending a reference preserves manual notes and refuses duplicates and invalid URLs', () => {
  const notes = 'Πηγή Α\n';
  for (const row of catalog) {
    const result = addSource(notes, row);
    assert.equal(result, notes + [row.publisher, row.title, row.source_url].join(' — '));
    assert.equal(addSource(result + ' — έτος', row), result + ' — έτος');
    assert.equal(addSource(notes.trim(), row), result);
  }
  for (const source_url of ['bad', 'javascript:void(0)', 'http://example.org/', 'https://u@example.org/']) {
    assert.equal(addSource(notes, { ...catalog[0], source_url }), notes);
  }
});

test('prepared mail expires across account changes, navigation and draft replacement', async t => {
  const stage = { append(...children) { this.action = children[0]; } };
  const page = new EventTarget();
  const doc = { createElement: tag => Object.assign(new EventTarget(), {
    tag, isConnected:true, focus(){ doc.activeElement=this; },
    setAttribute(){}, remove(){}, replaceWith(element){ stage.action=element; },
    dataset:{}
  }) };
  for (const [key,value] of Object.entries({window:page,document:doc})) {
    const original = Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    t.after(() => {
      if (original) Object.defineProperty(globalThis,key,original);
      else Reflect.deleteProperty(globalThis,key);
    });
  }
  const draft = readDraft(JSON.stringify({topic:'Δοκιμή',question:'Ερώτημα',code:'ΕΡ-AB12-CD34'}));
  let finish, current=true;
  const dispose = prepareEmail(stage,draft,()=>current,()=>new Promise(resolve=>{finish=resolve;}));
  const prepare = () => stage.action.dispatchEvent(new Event('click'));
  const button = stage.action;
  prepare();
  const stale = finish;
  page.dispatchEvent(new Event('ekab:study-context'));
  prepare();
  stale(true);
  await Promise.resolve();
  assert.equal(stage.action,button);
  assert.equal(button.disabled,true);
  finish(true);
  await Promise.resolve();
  assert.equal(stage.action.href,mailtoLink(draft));
  page.dispatchEvent(new Event('pagehide'));
  assert.equal(stage.action,button);
  assert.equal(doc.activeElement,button);
  prepare();
  current=false;
  finish(true);
  await Promise.resolve();
  assert.equal(stage.action,button);
  assert.equal(button.disabled,false);
  current=true;
  prepare();
  finish(true);
  await Promise.resolve();
  assert.equal(stage.action.tag,'a');
  page.dispatchEvent(Object.assign(new Event('storage'),{key:'ekab.assignment.v1'}));
  assert.equal(stage.action,button);
  prepare();
  dispose();
  finish(true);
  await Promise.resolve();
  assert.equal(stage.action,button);
  assert.equal(draft.confirmed,false);
});
