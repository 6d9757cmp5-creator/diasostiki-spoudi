import { examItems as studyItems } from '../../services/study-plan/plan.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyIssue, displayRecord, seminarRecords, finishedLevels, simulationRecords, completionDate, passedKeys, certificateText } from './certificate.mjs';

test('only levels whose exam was passed give a certificate', () => {
  const log = { 'done.exam-1': { ev: [[1, 0], [2, 1]] }, 'done.exam-2': { ev: [[3, 0]] }, 'done.exam-final': { ev: [[4, 1]] } };
  assert.deepEqual(passedKeys(log, ['1', '2', '3', 'final']), ['1', 'final']);
  assert.deepEqual(passedKeys({}, ['1']), []);
});

test('a late session check cannot print in a changed study context', async () => {
  const events = new EventTarget();
  for (const type of ['pagehide','ekab:study-context','storage']) {
    for (const key of type === 'storage' ? [null,'ekab.certname.v1','ekab.gs.context.v1','ekab.sync.owner.v1','ekab.account.session-hint'] : [null]) {
      const result = verifyIssue(()=>true,async()=>true,events);
      events.dispatchEvent(Object.assign(new Event(type),{key}));
      assert.equal(await result,'changed');
    }
  }
  assert.equal(await verifyIssue(()=>false,async()=>true,events),'changed');
  assert.equal(await verifyIssue(()=>true,async()=>false,events),'guest');
  await assert.rejects(verifyIssue(()=>true,async()=>{throw Error('offline');},events),/offline/);
  const retry = verifyIssue(()=>true,async()=>true,events);
  events.dispatchEvent(Object.assign(new Event('storage'),{key:'unrelated'}));
  assert.equal(await retry,'ready');
});

test('certificate text uses the typed name and the 70% base, no code', () => {
  const t = certificateText({ kind: 'level', title: 'Βασικές Ιατρικές Επιστήμες', name: '  Μαρία Παπαδοπούλου ' });
  assert.equal(t.who, 'Μαρία Παπαδοπούλου');
  assert.match(t.line, /70%/);
  assert.equal(certificateText({ kind: 'final', title: '', name: '' }).who, 'Το όνομά σου');
});

test('reprints preserve the earliest recorded pass in Greek local time', () => {
  const at = Date.parse('2025-11-30T22:30:00Z');
  const log = { 'done.exam-final': { ev: [[at+86400000,1],[at-86400000,0],[at,1]] } };
  assert.equal(completionDate(log,'final',at+2*86400000), '1 Δεκεμβρίου 2025');
  assert.equal(completionDate(log,'final',at-1), '');
  assert.equal(completionDate({'done.exam-1':{ev:[[null,1],['bad',1],[0,1]]}},'1'), '');
});

test('level and final need the matching lessons, specialist follows the final', () => {
  const levels=[{key:'1',lessons:[{id:'one'}]},{key:'specialist',lessons:[{id:'extra'}]}];
  const pass={ev:[[1,1]]};
  const log={'done.exam-1':pass,'done.exam-final':pass};
  assert.deepEqual(finishedLevels(levels,log),[]);
  log['done.one']=pass;
  assert.deepEqual(finishedLevels(levels,log),['1','final']);
});

test('each written route requires both complete study and a passing simulation',()=>{
  const date=Date.UTC(2025,11,1);
  const history=['eoppep','saek'].map(type=>({type,date,grade:10,semester:'all'}));
  const theory = completedTheory(date);
  const read=k=>k==='ekab-eoppep-official-v15'?JSON.stringify(theory):'1';
  const full=simulationRecords(history,read);
  assert.deepEqual(full.map(r=>[r.type,r.total,r.earned]),[['eoppep',314,true],['saek',247,true]]);
  delete theory['EOP-B-209'];
  assert.equal(simulationRecords(history,read)[0].earned,false);
  assert.equal(simulationRecords(history,k=>k.endsWith('.01.1')?null:read(k))[1].earned,false);
  for(const grade of [9,21,'10',null])assert.deepEqual(simulationRecords([{type:'eoppep',grade,date}],read),[]);
  assert.deepEqual(simulationRecords([{type:'practical',passed:true,date}],read),[]);
});

test('the printed text itself identifies study within the application',()=>{
  for(const kind of ['level','final']){
    assert.match(certificateText({kind,title:'Μάθημα',name:'Δοκιμή'}).line,/μόνο τη μελέτη στη Διασωστική Σπουδή/);
  }
});

const checkDate=Date.UTC(2026,1,1);
const studied=Array.from({length:12},(_,i)=>i);
const attempts=steps=>({
 written:[{score:16,total:20,at:checkDate}],
 scenario:[{score:steps,total:steps,critical:0,at:checkDate+864e5}]
});
test('a seminar requires real distinct units, a written pass and a perfect scenario for the same course',()=>{
 const earned=(units,history)=>seminarRecords({bls:{studied:units}},{bls:history},checkDate+4*864e5).filter(r=>r.earned).length;
 assert.equal(earned(studied,attempts(8)),1);
 assert.equal(earned(studied,attempts(7)),0);
 assert.equal(earned([...studied.slice(1),11,12],attempts(8)),0);
 for(const [kind,patch] of [['written',{score:15}],['written',{score:21}],['written',{at:checkDate+5*864e5}],['scenario',{score:7}],['scenario',{critical:1}],['scenario',{critical:null}]]){
  const h=attempts(8);
  Object.assign(h[kind][0],patch);
  assert.equal(earned(studied,h),0);
 }
 assert.equal(earned(studied,{}),0);
 assert.deepEqual(seminarRecords(null,null),[]);
});
test('the overall seminar record uses the last of the first qualifying passes',async()=>{
 globalThis.window={};
 try{
  await import('../../tools/seminars/seminar-exam-data.js');
  const progress={},history={};
  for(const [key,course] of Object.entries(window.EkabSeminarExam)){
   progress[key]={studied};
   history[key]=attempts(course.scenario.steps.length);
  }
  history.als.written[0].at=checkDate+2*864e5;
  history.als.written.unshift({score:19,total:20,at:checkDate+3*864e5});
  const all=seminarRecords(progress,history,checkDate+4*864e5);
  assert.equal(all.length,6);
  assert.equal(all.at(-1).type,'seminar-all');
  assert.equal(all.at(-1).date,all.find(r=>r.type==='seminar-als').date);
  assert.equal(all.find(r=>r.type==='seminar-als').at,checkDate+2*864e5);
  delete history.ils;
  assert.equal(seminarRecords(progress,history,checkDate+4*864e5).filter(r=>r.earned).length,4);
 }finally{delete globalThis.window}
});

test('SAEK semester, all and legacy are distinct even after reading 247 chapters',()=>{
  const results = ['Α','Β','Γ','Δ','all',undefined].map(semester=>({type:'saek',semester,date:Date.UTC(2025,1,1),grade:10}));
  const read = ()=>'1';
  const records = simulationRecords(results,read);
  assert.deepEqual(records.map(r=>r.type),['saek-Α','saek-Β','saek-Γ','saek-Δ','saek','saek-legacy']);
  assert.equal(records.slice(0,4).reduce((n,r)=>n+r.total,0),247);
  assert.equal(records[0].total,71);
  assert.equal(simulationRecords([results[0]],read).some(r=>r.type==='saek'),false);
  assert.equal(simulationRecords([results[5]],read).some(r=>r.type==='saek'),false);
  const partial=simulationRecords(results,k=>k.endsWith('.01.1')?null:'1');
  assert.deepEqual(partial.map(r=>r.earned),[false,true,true,true,false,false]);
});

test('printed headings identify the learning path and separate preparation from qualifications', () => {
  for (const key of ['1','final','saek','saek-legacy','eoppep','eoppep-practice','seminar-bls','seminar-all']) {
    const simulation = ['1','final'].includes(key) ? null : {label:'Δοκιμή',date:'1 Φεβρουαρίου 2025'};
    const {t} = displayRecord(key,'Δοκιμή','Δείγμα',simulation,{},false);
    assert.equal(t.head,'Βεβαίωση ολοκλήρωσης εκπαιδευτικής διαδρομής');
    if (key.startsWith('eoppep')) assert.match(t.line,/Προετοιμασία για τις εξετάσεις πιστοποίησης ΕΟΠΠΕΠ/);
    if (key === 'eoppep-practice') assert.match(t.line,/δεν πιστοποιεί πρακτική επάρκεια/);
    if (key === 'saek-legacy') assert.match(t.line,/Δεν καταγράφηκε το εξάμηνο/);
    assert.doesNotMatch(t.head+' '+t.line,/πτυχίο|δίπλωμα|άδεια|κωδικός γνησιότητας/i);
  }
});

function completedTheory(date) {
  const theory={};
  for(const [group,count] of [['A',105],['B',209]]){
    for(let i=1;i<=count;i++)theory['EOP-'+group+'-'+String(i).padStart(3,'0')]={readCompletedAt:new Date(date).toISOString()};
  }
  return theory;
}

test('combined EOPPEP study requires both records and dates the later of their first successes', () => {
  const date = Date.UTC(2025, 5, 10), day = 864e5;
  const theory = completedTheory(date);
  const practice = Object.fromEntries(studyItems({ type:'eoppep-practical' }).map(item => [item.id, true]));
  const read = key => JSON.stringify(key === 'ekab-eoppep-official-v15' ? theory : practice);
  const written = { type:'eoppep', grade:10, date };
  const sheet = { type:'practical', passed:true, covered:7, total:7, date:date + day };
  const combined = (...attempts) => simulationRecords(attempts, read, date + 5*day).find(r => r.type === 'eoppep-all');
  assert.equal(combined(written), undefined);
  assert.equal(combined(sheet), undefined);
  assert.equal(combined({ ...written, grade:9 }, sheet), undefined);
  assert.equal(combined(written, { ...sheet, covered:6 }), undefined);
  assert.equal(combined(written, { ...sheet, date:date + 6*day }), undefined);
  const record = combined({ ...written, date:date + 2*day }, sheet, written, { ...sheet, date:date + 3*day });
  assert.equal(record.at, sheet.date);
  assert.equal(combined({ ...written, date:date + 2*day }, sheet).at, date + 2*day);
  const copy = displayRecord(record.type, '', 'Δοκιμή', record, {}, false);
  assert.match(copy.t.line, /αυτοαξιολόγηση/);
  assert.match(copy.t.line, /δεν πιστοποιεί πρακτική επάρκεια/);
  assert.ok(copy.date.endsWith(record.date));
  const first = Object.keys(practice)[0];
  practice[first] = false;
  assert.equal(combined(written, sheet), undefined);
  practice[first] = true;
  delete theory['EOP-B-209'];
  assert.equal(combined(written, sheet), undefined);
});
