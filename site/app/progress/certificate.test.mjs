import test from 'node:test';
import assert from 'node:assert/strict';
import { finishedLevels, simulationRecords, completionDate, passedKeys, certificateText } from './certificate.mjs';

test('only levels whose exam was passed give a certificate', () => {
  const log = { 'done.exam-1': { ev: [[1, 0], [2, 1]] }, 'done.exam-2': { ev: [[3, 0]] }, 'done.exam-final': { ev: [[4, 1]] } };
  assert.deepEqual(passedKeys(log, ['1', '2', '3', 'final']), ['1', 'final']);
  assert.deepEqual(passedKeys({}, ['1']), []);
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
  const history=['eoppep','saek'].map(type=>({type,date,grade:10}));
  const theory={};
  for(const [group,count] of [['A',105],['B',209]]){
    for(let i=1;i<=count;i++)theory['EOP-'+group+'-'+String(i).padStart(3,'0')]={readCompletedAt:new Date(date).toISOString()};
  }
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
