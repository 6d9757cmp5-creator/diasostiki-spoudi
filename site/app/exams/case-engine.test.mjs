import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readCaseSession, saveCaseSession } from './case-session.mjs';
import { checkCase, choose, lessonHref, matchesCaseWord, resumeCase, startState } from './case-engine.mjs';

const data = JSON.parse(readFileSync(new URL('../../content/cases/cases.json', import.meta.url), 'utf8'));

test('case searches separate course codes and only resume started cases', () => {
  assert.equal(matchesCaseWord('als-02 συνεχεια των συμπιεσεων','συνεχεια',false),false);
  assert.equal(matchesCaseWord('άσκηση','συνεχεια',true),true);
  assert.equal(matchesCaseWord('παιδί (epals 2025)','als'),false);
  assert.equal(matchesCaseWord('παιδί (epals 2025)','epals'),true);
  assert.equal(matchesCaseWord('προχωρημένο τραύμα (phtls / xabcde)','phtls'),true);
  assert.equal(matchesCaseWord('αλγόριθμοι als 2025','als'),true);
  assert.equal(matchesCaseWord('pbls-01 βρέφος','bls'),false);
  assert.equal(matchesCaseWord('pbls-01 βρέφος','bls-01'),false);
  assert.equal(matchesCaseWord('pbls-01 βρέφος','pbls-01'),true);
  assert.equal(matchesCaseWord('πάρκο bls/aed','bls'),true);
  assert.equal(matchesCaseWord('bls-01 αποθήκη','bls-0'),true);
  assert.equal(matchesCaseWord('παιδιατρική εκτίμηση','ιατρ'),true);
});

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
  const tracks = readFileSync(new URL('../../tools/seminars/seminar-tracks.js',import.meta.url),'utf8');
  const seminars = JSON.parse(tracks.split('window.EkabSeminarTracks =')[1].split('];')[0]+']');
  for (const seminar of ['bls?score=1','https://invalid.example','bls#x','x','BLS','pbls#x','ils?x','als#x','phtls&x',['ils'],null]) {
    assert.equal(lessonHref({seminar,unit:1}), '');
  }
  for (const unit of ['1',0,13,1.5,null,'1&score=1']) {
    assert.equal(lessonHref({seminar:'bls',unit}), '');
  }
  const official = new Set(JSON.parse(readFileSync(new URL('../../official_questions.json',import.meta.url),'utf8')).map(q=>q.id));
  for (const question of ['EOP-A-000','EOP-A-009&score=1','EOP-B-999','EOP-A-009#test',['EOP-A-009'],null]) {
    assert.equal(lessonHref({question}),'');
  }
  for (const skill of ['__proto__','constructor','airway-x','ecg?q=1','https://invalid.example','airway-anatomy#x',['ecg'],null]) {
    assert.equal(lessonHref({skill}),'');
  }
  const curriculum = JSON.parse(readFileSync(new URL('../../global-standard/global-standard.json',import.meta.url),'utf8'));
  const levels = new Map(curriculum.levels.map(l=>['LV-'+l.key,l.lessons]));
  for (const id of ['SP-00','L1-01?score=1','https://invalid.example','L1-01#x','L2-99']) {
    assert.equal(lessonHref({international:id}), '');
  }
  assert.equal(lessonHref({ course: 5, chapter: '1?score=1' }), '');
  for (const item of data.cases) {
    for (const node of Object.values(item.nodes)) {
      const [file, fragment] = lessonHref(node.lesson).split('#');
      if (item.subject==='eoppep') {
        const {question,title}=node.lesson;
        assert.ok(title&&official.has(question));
        assert.equal(file,'theory.html?question='+question);
        assert.equal(fragment,undefined);
        continue;
      }
      if (item.subject==='skill') {
        const [lab,topic]=item.id.split('-');
        assert.equal(node.lesson.skill,item.id);
        assert.equal(file,'mentor-'+lab+'.html'+(topic?'?topic='+topic:''));
        assert.equal(fragment,undefined);
        if (topic) {
          const content=JSON.parse(readFileSync(new URL('../../tools/skills-lab/labs/'+lab+'.json',import.meta.url),'utf8'));
          assert.equal(node.lesson.title,content.topics.find(t=>t.id===topic).title);
        }
        continue;
      }
      if (item.subject==='seminar') {
        const {seminar,unit,title}=node.lesson;
        const track=seminars.find(t=>t.id===seminar);
        assert.equal(file,'seminar-prep.html?section=study&unit='+unit);
        assert.equal(fragment,seminar);
        assert.equal(item.id,seminar+'-'+String(unit).padStart(2,'0'));
        assert.equal(title,track.name+' · '+track.units[unit-1][0]);
        continue;
      }
      if (item.subject==='international') {
        assert.equal(file,'global-standard.html');
        assert.equal(fragment,item.id);
        const lesson = curriculum.levels.flatMap(l=>l.lessons).find(l=>l.id===fragment);
        assert.equal(lesson?.title,node.lesson.title);
        continue;
      }
      if (item.subject==='level') {
        assert.equal(file,'global-standard.html');
        const lesson = levels.get(item.id)?.find(l=>l.id===fragment);
        assert.ok(lesson,fragment);
        assert.equal(node.lesson.title,lesson.title);
        assert.equal(new URLSearchParams(file.split('?')[1]).size,0);
        continue;
      }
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

test('every path through four course decisions and eight level decisions resume exactly, including corrections and continuation', () => {
  const cases = data.cases.filter(item => item.guided);
  const levels=cases.filter(item=>item.subject==='level');
  assert.deepEqual(levels.map(item=>item.id).sort(),['LV-1','LV-2','LV-3','LV-4','LV-5','LV-specialist']);
  const international=cases.filter(item=>item.subject==='international');
  const courses=[...Array.from({length:6},(_,i)=>'L1-0'+(i+1)),
    ...Array.from({length:9},(_,i)=>'L2-0'+(i+1)),
    ...[3,4].flatMap(level=>Array.from({length:4},(_,i)=>'L'+level+'-0'+(i+1))),
    ...Array.from({length:9},(_,i)=>'L5-0'+(i+1)),
    ...Array.from({length:5},(_,i)=>'SP-0'+(i+1))];
  assert.deepEqual(international.map(item=>item.id).sort(),courses);
  assert.deepEqual(cases.filter(c=>c.subject==='seminar').map(c=>c.id),
    ['bls','pbls','ils','phtls','als'].flatMap(id=>Array.from({length:12},(_,i)=>id+'-'+String(i+1).padStart(2,'0'))));
  assert.deepEqual(cases.filter(c=>c.subject==='skill').map(c=>c.id),["airway-anatomy","airway-assessment","airway-bvm","airway-oxygen","airway-adjuncts","auscultation-lung","auscultation-heart","auscultation-sites","auscultation-technical","equipment-devices","equipment-stretchers","equipment-shift","equipment-hygiene","equipment-faults","vitals","ecg","handover"]);
  assert.deepEqual(cases.filter(c=>c.subject==='eoppep').map(c=>c.id),Array.from({length:31},(_,i)=>'EP-'+String(i+1).padStart(2,'0')));
  assert.equal(cases.length,171);
  assert.deepEqual(cases.filter(item=>item.subject==='saek').map(item => item.id).sort(), Array.from({length:20},(_,i)=>String(i+1).padStart(2,'0')).map(code=>'S-'+code));
  for (const item of cases) {
    const ids = Object.keys(item.nodes);
    assert.equal(ids.length,item.subject==='level'?8:4);
    if (item.subject==='level') {
      assert.ok(ids.some(id=>item.nodes[id].choices.some(c=>c.critical && c.feedback)));
      assert.ok(ids.some(id=>item.nodes[id].readings.length>=2));
      assert.deepEqual(new Set(Object.values(item.nodes).map(n=>n.source)),new Set(Object.keys(item.references)));
    }
    for (let mask = 0; mask < 2**ids.length; mask++) {
      let state = startState(item);
      const path = [], revised = [];
      function act(index) {
        state = choose(item,state,index);
        path.push(index);
        const saved = {id:item.id, revision:item.revision, path};
        if (!state.end) assert.deepEqual(resumeCase(item,saved),{state,path});
        else assert.deepEqual(resumeCase(item,saved).path,[]);
      }
      for (const [i,id] of ids.entries()) {
        const node = item.nodes[id];
        assert.equal(state.node,id);
        assert.equal(node.choices.length,2);
        assert.equal(node.choices.filter(c=>c.feedback).length,1);
        assert.ok(item.references[node.source]?.url.startsWith('https://'));
        assert.ok(item.references[node.source].section);
        assert.ok(node.observation && node.title && node.text);
        const wrong = node.choices.findIndex(c=>c.feedback);
        if (mask & (1<<i)) {
          revised.push(id);
          act(wrong);
          assert.equal(state.node,id);
          assert.equal(state.feedback,node.choices[wrong].feedback);
        }
        assert.equal(choose(item,state,2),state);
        act(1-wrong);
        assert.equal(state.pending,1-wrong);
        assert.ok(state.feedback && !state.end);
        assert.equal(choose(item,state,wrong),state);
        act(2);
      }
      assert.equal(state.end,'safe');
      assert.deepEqual(state.revised || [],revised);
      assert.deepEqual(state.trail,ids);
    }
    for (const path of [[2],[3],[0,0,2,2],[null],['0'],[-1]]) {
      assert.deepEqual(resumeCase(item,{id:item.id,revision:item.revision,path}).path,[]);
    }
  }
});

test('switching cases keeps pauses and in-progress choices private to the tab and account', () => {
  const local = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const tab = Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
  const rows = new Map(), values = new Map();
  try {
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>values.get(k)??null}});
    Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
      getItem:k=>rows.get(k)??null, setItem:(k,v)=>rows.set(k,v), removeItem:k=>rows.delete(k)
    }});
    const [park,a,b] = data.cases;
    saveCaseSession(park,[0,1]);
    saveCaseSession(a,[],true);
    saveCaseSession(b,[0]);
    assert.deepEqual(readCaseSession(park.id).path,[0,1]);
    assert.equal(readCaseSession(a.id).paused,true);
    assert.equal(readCaseSession().id,b.id);
    saveCaseSession(a,[1,0]);
    assert.deepEqual(readCaseSession(a.id).path,[1,0]);
    assert.ok(!readCaseSession(a.id).paused);
    saveCaseSession(a,[]);
    assert.equal(readCaseSession(a.id),null);
    assert.equal(readCaseSession().id,b.id);
    assert.deepEqual(readCaseSession(park.id).path,[0,1]);
    values.set('ekab.gs.context.v1','changed');
    assert.equal(readCaseSession(park.id),null);
    assert.equal(rows.size,0);
  } finally {
    if(local)Object.defineProperty(globalThis,'localStorage',local);else delete globalThis.localStorage;
    if(tab)Object.defineProperty(globalThis,'sessionStorage',tab);else delete globalThis.sessionStorage;
  }
});
