import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TOPICS} from '../../app/study/protocols-data.mjs';
import vm from 'node:vm';
import {educationalRhythmCases} from '../../tools/ecg-lab/core/ecg-synthetic.mjs';
import {ECG_EXAMPLE_CASES} from '../../tools/ecg-lab/core/ecg-examples.mjs';
import {exercisePage} from './atlas-points.mjs';
import {monitorLocation, monitorPoint, monitorPoints, medicineLocation, medicinePoint, medicinePoints, fixedLocation, fixedPoints, isFixedPoint} from './fixed-points.mjs';
import {isExercisePoint, practicalStep, practicalSteps} from './lab-points.mjs';
import {projectReport,reportPage,telegramReportInput} from './report-fields.mjs';
test('exact public routes only, never URL parameters',()=>{
 assert.equal(reportPage('/diasostiki-spoudi/saek-course-10.html'),'saek-course-10.html');
 for(const p of ['https://example.test/','saek-course-10.html?value=arbitrary','../index.html','/arbitrary-value'])assert.equal(reportPage(p),null);
});
test('preserves selected educational location without arbitrary text',()=>{
 const r=projectReport({category:'content',page:'saek-course-10.html',lesson:7,paragraph:3,question:'EOP-A-001'},new Set(['EOP-A-001']));
 assert.match(r.body,/Κεφάλαιο:\*\* 7/);assert.match(r.body,/Παράγραφος\/ερώτηση:\*\* 3/);assert.match(r.body,/EOP-A-001/);
});
test('rejects free text and unknown fields and does not echo invalid question',()=>{
 assert.equal(projectReport({category:'content',page:'index.html',text:'arbitrary'}),null);
 assert.equal(projectReport({category:'unlisted',page:'index.html'}),null);
 assert.doesNotMatch(projectReport({category:'content',page:'index.html',question:'arbitrary'}).body,/arbitrary/);
});
test('feedback contains only rating and server week',()=>{
 const r=projectReport({kind:'feedback',rating:4,week:'arbitrary'},new Set(),new Date('2026-12-22T00:00:00Z'));
 assert.match(r.title,/2026-W52: 4\/5/);assert.doesNotMatch(r.body,/arbitrary/);
 assert.equal(projectReport({kind:'feedback',rating:6}),null);
});
test('Telegram accepts only category and optional known route',()=>{
 assert.equal(telegramReportInput('description arbitrary'),null);
 assert.equal(telegramReportInput('content unknown.html'),null);
 assert.ok(projectReport(telegramReportInput('technical'),new Set(),new Date(),'telegram'));
 assert.ok(projectReport(telegramReportInput('content saek-course-10.html'),new Set(),new Date(),'telegram'));
});

test('public page aliases and practical scenarios have a bounded report identity',()=>{
 for(const page of ['progress-v6.html','practical_exam.html','study_map.html','written_exam.html','chapter.html',
  'supplementary_practice.html','index-v6.html','mentor-live.html','exam_focus.html']){
  assert.equal(reportPage('/diasostiki-spoudi/'+page),page);
 }
 const known=new Set(Array.from({length:6},(_,i)=>'eoppep-practical-'+(i+1)));
 const input={category:'answer',page:'exam-sim.html'};
 for(const question of known){
  const report=projectReport({...input,question},known);
  assert.ok(report.body.includes(question));
  assert.equal(projectReport({...input,question,page:'index.html'},known),null);
  assert.equal(projectReport({...input,question,answer:'private'},known),null);
 }
 assert.equal(projectReport({...input,question:'eoppep-practical-7'},known),null);
});

test('all 121 additional practice questions match the public bank and only the practice page',async()=>{
 const {readFileSync}=await import('node:fs');
 const {supplementaryPoints}=await import('./supplementary-points.mjs');
 const bank=JSON.parse(readFileSync(new URL('../../content/saek/supplementary-exercises.json',import.meta.url),'utf8'));
 const known=new Set(supplementaryPoints());
 assert.equal(known.size,121);
 assert.deepEqual(known,new Set(bank.map(q=>q.id)));
 const payload={category:'answer',page:'theory.html'};
 for(const question of known){
  const report=projectReport({...payload,question},known);
  assert.ok(report.body.includes(question));
  assert.equal(projectReport({...payload,question,page:'index.html'},known),null);
 }
 for(const question of ['officialpilot-007','officialpilot-009','study-028','erc25-09','gcs-edu-11','ekab25-045']){
  assert.equal(projectReport({...payload,question},known),null);
 }
});

const bank = JSON.parse(readFileSync(new URL('../../tools/exam-sim/practical.json', import.meta.url), 'utf8'));
const knownPractical = new Set([...bank.map(s => s.id), ...practicalSteps()]);

test('reader and simulation accept only the public scenario and its original numbered steps', () => {
  const seen = new Set();
  for (const scenario of bank) {
    const n = Number(scenario.id.split('-').pop());
    for (let i = 0; i <= scenario.steps.length; i++) {
      const question = i ? practicalStep(n, i) : scenario.id;
      assert.equal(question, i ? 'L-practice-' + n + '-' + i : scenario.id);
      assert.ok(question.length <= 18);
      seen.add(question);
      for (const path of ['practical_exam.html','exam-sim.html']) {
        const input = {page:'/diasostiki-spoudi/' + path, category:'answer', question};
        assert.ok(projectReport(input, knownPractical)?.body.includes('`' + question + '`'));
        assert.equal(projectReport(input, new Set()), null);
        assert.equal(projectReport({...input, page:'index.html'}, knownPractical), null);
        for (const field of ['answer','score','checked','note']) {
          assert.equal(projectReport({...input, [field]:'synthetic'}, knownPractical), null);
        }
      }
    }
  }
  assert.equal(seen.size, 43);
  assert.deepEqual(seen, knownPractical);
});

test('invalid practice slots cannot point to another step or a generic exercise', () => {
  for (const [n,i] of [[0,1],[7,1],[1,0],[1,7],[2,8],[2,1.5],['2',1],[1,'1']]) {
    assert.equal(practicalStep(n,i), undefined);
  }
  for (const question of ['L-practice-2-7x','L-practice-1-7','L-practice-02-1','L-practice-6-0']) {
    assert.equal(projectReport({category:'content', page:'practical_exam.html', question}, new Set([question])), null);
  }
});

test('generated quizzes report a fixed teaching position, never a document or attempt',()=>{
 const ids=new Set();
 for(const topic of ['pdf', ...TOPICS.map(t=>t.id)]){
  const pdf=topic==='pdf';
  const page=pdf?'pdf-library.html':'protocols.html';
  for(let n=1;n<=3;n++){
   const question='Q-'+topic+'-'+n;
   const body={page,category:'generated',question};
   const issue=projectReport(body);
   assert.ok(issue?.body.includes(question),question);
   assert.ok(issue.body.includes(n+' από 3'));
   assert.ok(issue.body.includes(['Βασική έννοια','Κατανόηση','Διάκριση'][n-1]));
   if(!pdf)assert.ok(issue.body.includes('protocols.html?topic='+topic));
   assert.equal(projectReport(body,new Set(),new Date(),'telegram'),null);
   assert.equal(projectReport({...body,category:'content'}),null);
   assert.equal(projectReport({...body,page:pdf?'protocols.html':'pdf-library.html'}),null);
   for(const name of ['title','filename','text','answer','lesson','paragraph','week','rating','attempt','kind']){
    assert.equal(projectReport({...body,[name]:'private'}),null);
   }
   ids.add(question);
  }
 }
 assert.equal(ids.size,39);
 assert.equal(projectReport({category:['generated'],page:'protocols.html'}),null);
 for(const question of ['Q-pdf-0','Q-pdf-4','Q-pdf-01','Q-pdf-1?name=file','Q-pdf-1\n','Q-unknown-1', ['Q-pdf-1'], null, 1, {}]){
  for(const page of ['pdf-library.html','protocols.html']){
   assert.equal(projectReport({category:'generated',page,question}),null);
  }
 }
});

test('material links contain only a public lesson route and numeric positions',()=>{
 const input={category:'content',page:'saek-course-06.html',lesson:1};
 for(const [paragraph,label] of [[181,'Εικόνα και λεζάντα'],[192,'Αγγλικός όρος']]){
  const body=projectReport({...input,paragraph}).body;
  assert.ok(body.includes('**'+label+':** `saek-course-06.html?review=material-'+paragraph+'#lesson-1`'));
 }
 for(const change of [{paragraph:180},{paragraph:'192'},{paragraph:201},{paragraph:181,lesson:0},
  {paragraph:192,page:'saek-course-06.html?value=other'},{paragraph:181,page:'theory.html'}]){
  assert.ok(!projectReport({...input,...change})?.body.includes('?review=material-'));
 }
});

const knownFixed = new Set(fixedPoints());
test('fixed questions, medicine basics, practical lists and ECG explanations have distinct permanent return links', () => {
  const seen = new Set();
  for (const [section,page,total,other,file=page] of [
    ['tools','protocols.html',45,'farmaka.html'], ['study','farmaka.html',10,'protocols.html'],
    ['practice','practical_exam.html',36,'mentor-ecg.html','practical-exam.html'],
    ['mentor','mentor-ecg.html',3,'practical_exam.html']
  ]) {
    const source = readFileSync(new URL('../../pages/source/' + section + '/' + file, import.meta.url),'utf8');
    const ids = [...source.matchAll(/data-fixed-point="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(ids.length,total);
    for (const question of ids) {
      const row = {category:'content',page,question};
      assert.ok(!seen.has(question));
      seen.add(question);
      assert.ok(isFixedPoint(question,page));
      assert.ok(isExercisePoint(question,page));
      assert.ok(!isExercisePoint(question,other));
      assert.equal(fixedLocation(question).href,page+'#'+question);
      assert.ok(projectReport(row,knownFixed).body.includes(page+'#'+question+'`'));
      assert.equal(projectReport({...row,page:other},knownFixed),null);
      assert.equal(projectReport({...row,text:'private'},knownFixed),null);
      assert.equal(projectReport({...row,category:'generated'},knownFixed),null);
      assert.equal(projectReport(row,new Set()),null);
    }
  }
  const directory = readFileSync(new URL('../../pages/source/tools/contacts.html',import.meta.url),'utf8');
  const texts = new Map();
  for (const [,question,text] of directory.matchAll(/data-directory-notice="([^"]+)">([^<]+)<[/]p>/g)) {
    if (texts.has(question)) assert.equal(texts.get(question),text);
    texts.set(question,text);
    seen.add(question);
    const input = {category:'content',page:'contacts.html',question};
    assert.ok(projectReport(input,knownFixed).body.includes('contacts.html#'+question));
    assert.equal(projectReport({...input,page:'protocols.html'},knownFixed),null);
    assert.equal(projectReport({...input,area:'private'},knownFixed),null);
    assert.equal(projectReport({...input,phone:'private'},knownFixed),null);
  }
  assert.equal(texts.size,4);
  assert.equal(new Set(texts.values()).size,4);
  // The warnings are page-wide and cannot inherit an open chapter or search.
  const warnings = new Set();
  for (const file of [
    ...Array.from({length:20},(_,i) => 'saek/saek-course-' + String(i+1).padStart(2,'0') + '.html'),
    'tools/algorithms.html','tools/contacts.html','study/profession-law.html',
    'tools/protocols.html','study/farmaka.html','study/global-standard.html',
    'practice/exam-sim.html','practice/seminar-prep.html',
    'practice/theory.html','practice/practical-exam.html','practice/saek-exams.html',
    ...['airway','auscultation','equipment','handover','vitals'].map(k=>'mentor/mentor-'+k+'.html')
  ]) {
    const source = readFileSync(new URL('../../pages/source/' + file,import.meta.url),'utf8');
    const page = file.split('/')[1].replace('practical-exam','practical_exam');
    const ids = [...source.matchAll(/<p [^>]*data-safety-id="(L-safe-[a-z0-9]+)"/g)].map(m=>m[1]);
    if (page==='exam-sim.html') ids.push(source.match(/data-saek-id="(L-safe-[a-z]+)"/)[1]);
    for (const [,kind] of source.matchAll(/data-course-notice="([a-z]+)"/g)) {
      for (const course of ['bls','pbls','ils','phtls','als']) ids.push('L-safe-'+kind+course);
    }
    const counts = {'profession-law.html':4,'mentor-vitals.html':5,'farmaka.html':3,
      'practical_exam.html':2,'global-standard.html':2,'contacts.html':3,'exam-sim.html':3,'seminar-prep.html':15};
    assert.equal(ids.length,counts[page]||1,file);
    assert.equal(source.match(/src="app[/]study[/]safety-notes[.]mjs[?]v=\d+"/g)?.length,1,file);
    for (const question of ids) {
      assert.ok(!seen.has(question));
      warnings.add(question);
      seen.add(question);
      const input = {category:'content',page,question};
      const course = /^L-safe-(ratio|mixed|oral)(bls|pbls|ils|phtls|als)$/.exec(question);
      const sim = {'L-safe-sim':'eoppep','L-safe-simsaek':'saek','L-safe-simpractice':'practical'}[question];
      let route = page;
      if (page==='theory.html') route+='?view=catalog';
      if (sim) route+='?type='+sim;
      if (/^L-safe-(wave|weak|good)$/.test(question)) route+='?topic=spo2';
      const href = course ? page+'?section=study&notice='+course[1]+'#'+course[2] : route+'#'+question;
      assert.equal(fixedLocation(question).href,href);
      assert.ok(isExercisePoint(question,page));
      assert.ok(projectReport(input,knownFixed).body.includes(href+'`'));
      const other = page==='protocols.html' ? 'farmaka.html' : 'protocols.html';
      for (const extra of [{page:other},{lesson:1},{paragraph:1},{search:'private'},{note:'private'}]) {
        assert.equal(projectReport({...input,...extra},knownFixed),null);
      }
    }
  }
  assert.equal(warnings.size,65);
  assert.deepEqual(seen,knownFixed);
});
test('unpublished, malformed and cross-page fixed points are rejected', () => {
  for (const question of ['L-cq-10-a','L-cq-01-q','L-cq-2-c','L-ph-3','L-ph-3-4','L-ph-9','L-ph-1?x=y','L-pe-25','L-ps-13','L-ps-01','L-ecg-QRS','L-ecg-qr',['L-cq-2-a']]) {
    assert.equal(fixedLocation(question),undefined);
    for (const page of ['protocols.html','farmaka.html']) {
      assert.ok(!isFixedPoint(question,page));
      assert.equal(projectReport({category:'content',page,question},knownFixed),null);
    }
  }
});

test('practical anchors and ECG shapes keep their own reading point', async () => {
  const page = path => readFileSync(new URL('../../pages/source/' + path, import.meta.url),'utf8');
  const practical = page('practice/practical-exam.html');
  for (let n=1; n<=12; n++) {
    const original = 'practice-P' + String(n + 6).padStart(2,'0');
    assert.ok(practical.includes('<li id="' + original + '" tabindex="-1" data-fixed-point="L-ps-' + n + '">'));
  }
  const ecg = page('mentor/mentor-ecg.html');
  for (const wave of ['P','QRS','T']) {
    assert.ok(ecg.includes('<strong>' + wave + '</strong><p data-fixed-point="L-ecg-' + wave.toLowerCase() + '">'));
  }
  const monitor = readFileSync(new URL('../../tools/ecg-lab/monitor.html', import.meta.url),'utf8');
  assert.match(monitor, /data-source-id="ecg-pea-source">Προσοχή:[^<]+<\/p>/);
  for (const html of [monitor,ecg]) {
    const references = html.slice(html.indexOf('<details class="compact-sources"')).split('</details>')[0];
    assert.match(references, /id="ecg-pea-source".+NBK513349/);
    assert.ok(references.includes('adult-advanced-life-support'));
  }
  const refs = [...ecg.matchAll(/data-source="(tools\/ecg-lab\/core\/[a-z-]+\.mjs)#([a-zA-Z]+)"/g)];
  assert.deepEqual(refs.map(([, ,name])=>name).sort(), [
    'createEducationalTwelveLead', 'createSyntheticEcg', 'educationalRhythmCases',
    'expectedCount', 'stripFor', 'syntheticEcgValue'
  ]);
  for (const [,file,name] of refs) {
    const source = await import(new URL('../../' + file, import.meta.url));
    assert.ok(Object.hasOwn(source,name),name);
  }
});

test('medicine passages use the original card and field even when the catalogue is filtered', () => {
  const ctx = {window:{}};
  for (const file of ['farmaka-catalog.js','farmaka-clinical-2026.js']) {
    vm.runInNewContext(readFileSync(new URL('../../tools/pharmacology/' + file,import.meta.url),'utf8'),ctx);
  }
  const known = new Set(medicinePoints());
  const seen = new Set();
  const ui = readFileSync(new URL('../../tools/pharmacology/farmaka-ui.js',import.meta.url),'utf8');
  const fields = [...ui.matchAll(/addPoint\((?:body|detailBody),[^;]+?,\s*(m|info), '([A-Za-z]+)'/g)];
  assert.equal(fields.length,17);
  for (const medicine of ctx.window.EKAB_PHARMA.medicines) {
    for (const [,source,field] of fields) {
      const row = source === 'm' ? medicine : medicine.clinical;
      assert.ok(row[field]);
      const question = medicinePoint(medicine.id,field);
      assert.ok(!seen.has(question));
      seen.add(question);
      const target = medicineLocation(question);
      assert.equal(target.medicine,medicine.id);
      assert.equal(target.field,field);
      const report = {category:'content', page:'farmaka.html',question};
      assert.ok(projectReport(report,known).body.includes(target.href));
      assert.equal(projectReport({...report,page:'protocols.html'},known),null);
      assert.equal(projectReport({...report,search:'private'},known),null);
      assert.equal(projectReport(report,new Set()),null);
    }
  }
  assert.equal(known.size,1292);
  assert.deepEqual(seen,known);
  for (const id of ['L-ph-m0-1','L-ph-m01-1','L-ph-m77-1','L-ph-m1-18','L-ph-m1-2?name=value',['L-ph-m1-1']]) {
    assert.equal(medicineLocation(id),undefined);
    assert.equal(projectReport({category:'content',page:'farmaka.html',question:id},known),null);
  }
});

test('only built-in ECG rhythms and drawings resolve to public monitor reports', () => {
  const page = 'mentor-ecg.html';
  const known = new Set(monitorPoints());
  const seen = new Set();
  for (const [cases, prefix] of [[educationalRhythmCases,'r'],[ECG_EXAMPLE_CASES,'d']]) {
    for (const item of [...cases].reverse()) {
      const point = monitorPoint(item.id);
      assert.equal(point.rhythm,prefix==='r');
      assert.ok(point.id.startsWith('L-ecg-'+prefix));
      assert.ok(!seen.has(point.id));
      seen.add(point.id);
      assert.equal(monitorLocation(point.id),point);
      assert.equal(fixedLocation(point.id),point);
      assert.equal(point.href,page+'#'+point.id);
      assert.ok(isExercisePoint(point.id,page));
      const report = {category:'content', page, question:point.id};
      const issue = projectReport(report,known);
      assert.ok(issue.body.includes(point.href));
      assert.ok(!issue.body.includes(item.id+' ·'));
      assert.equal(projectReport(report,new Set()),null);
      assert.equal(projectReport({...report,page:'practical_exam.html'},known),null);
      assert.equal(projectReport({...report,filename:'example.json'},known),null);
      assert.equal(projectReport({...report,recording:{}},known),null);
    }
  }
  assert.equal(known.size,26);
  assert.deepEqual(seen,known);
  assert.equal(monitorPoint('sinus').id,'L-ecg-r1');
  assert.equal(monitorPoint('polymorphic-vt').id,'L-ecg-r18');
  assert.equal(monitorPoint('sinus72').id,'L-ecg-d1');
  assert.equal(monitorPoint('stemi-lateral').id,'L-ecg-d8');
  for (const key of ['external','sinus72.json','SINUS',undefined,['sinus']]) assert.equal(monitorPoint(key),undefined);
  for (const question of ['L-ecg-r0','L-ecg-r19','L-ecg-r01','L-ecg-d9','L-ecg-d1?x=y',['L-ecg-r1']]) {
    assert.equal(monitorLocation(question),undefined);
    assert.equal(projectReport({category:'content',page,question},known),null);
  }
  for (const root of ['/','/diasostiki-spoudi/']) assert.equal(exercisePage(root+'tools/ecg-lab/monitor.html'),page);
  assert.notEqual(exercisePage('/other/tools/ecg-lab/monitor.html'),page);
  assert.notEqual(exercisePage('/monitor.html'),page);
});

test('a cached ECG frame uses the host disclosure and follows later height changes', () => {
  const html = readFileSync(new URL('../../pages/source/mentor/mentor-ecg.html',import.meta.url),'utf8');
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .find(([,body]) => body.includes("getElementById('ecg-advanced-frame')"))[1];
  for (const cached of [true,false]) {
    const body = {scrollHeight:1200};
    let onLoad, resize, removed = false;
    const frame = {
      style:{}, offsetHeight:1100,
      addEventListener(type,fn) { if (type === 'load') onLoad = fn; },
      contentDocument:{
        readyState:cached ? 'complete' : 'loading', body,
        getElementById(id) {
          if (id === 'ecg-standalone-sources' && !removed) return {remove(){ removed = true; }};
        }
      }
    };
    const document = {getElementById:id=>id==='ecg-advanced-frame'?frame:null};
    class ResizeObserver {
      constructor(fn){resize=fn;}
      observe(target){assert.equal(target,body);}
      disconnect(){}
    }
    vm.runInNewContext(script,{document, location:{search:''}, URLSearchParams, ResizeObserver});
    if (!cached) {
      assert.equal(removed,false);
      frame.contentDocument.readyState='complete';
      onLoad();
    }
    assert.equal(removed,true);
    assert.equal(frame.style.height,'1208px');
    body.scrollHeight=1580;
    resize();
    assert.equal(frame.style.height,'1588px');
  }
});
