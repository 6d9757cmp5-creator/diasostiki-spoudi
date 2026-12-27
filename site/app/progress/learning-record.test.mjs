import test from 'node:test';
import assert from 'node:assert/strict';
import { studySummary, learningRecord, timeSummary } from './learning-record.mjs';

const courses = [{id:'10',title:'Δοκιμή',semester:'Β',chapters:7}];
function storage(data) {
  const keys=Object.keys(data);
  return {length:keys.length,key:i=>keys[i],getItem:k=>data[k]??null};
}
test('record keeps zero grades, excludes private text and ignores unknown scopes',()=>{
  const result=learningRecord(storage({
    'ekab.saek.read.v1.10.7':'1',
    'ekab.examsim.history.v1':JSON.stringify([{type:'saek',grade:0},{type:'saek',grade:21}]),
    'ekab.practicelog.v1':JSON.stringify([{date:'2026-12-20',skill:'ΗΚΓ',minutes:50,note:'private'}]),
    ['ekab.activity.v1.'+'a'.repeat(32)+'.saek.study']:'3780',
    ['ekab.activity.v1.'+'a'.repeat(32)+'.unknown.study']:'3780'
  }),courses);
  assert.equal(result.lessons[0][2],'1 / 7');
  assert.deepEqual(result.grades,[['—','ΣΑΕΚ · Χωρίς καταγραφή εξαμήνου','0 / 20']]);
  assert.deepEqual(result.hours,[['ΣΑΕΚ','1 ώ 3 λ','0 λ']]);
  assert.deepEqual(result.log,[['20/12/2026','ΗΚΓ','50 λ']]);
});
test('damaged history leaves the course list available',()=>{
  const result=learningRecord(storage({'ekab.examsim.history.v1':'{'}),courses);
  assert.equal(result.lessons.length,1);
  assert.deepEqual(result.grades,[]);
});

test('device details do not double count synced activity or include another device',()=>{
  const id='a'.repeat(32);
  const result=learningRecord(storage({
    'ekab.sync.device.v1':id,
    ['ekab.activity.v1.'+id+'.bls.exam']:'120',
    ['ekab.activity.v1.'+id+'.bls.case']:'60',
    ['ekab.activity.v1.'+'b'.repeat(32)+'.bls.case']:'90',
  }),courses);
  assert.deepEqual(result.breakdown,{case:60,review:0});
  assert.deepEqual(result.hours,[['BLS','0 λ','2 λ']]);
});

test('total active time counts each second once across devices and excludes manual practice',()=>{
  const a='ekab.activity.v1.'+'a'.repeat(32)+'.', b='ekab.activity.v1.'+'b'.repeat(32)+'.';
  const record=learningRecord(storage({
    'ekab.sync.device.v1':'a'.repeat(32),
    [a+'saek.study']:'3630', [a+'saek.review']:'300',
    [a+'bls.exam']:'620', [a+'bls.case']:'400',
    [b+'eoppep.exam']:'10', [b+'saek.study']:'-1',
    'ekab.practicelog.v1':JSON.stringify([{date:'2026-12-20',skill:'ΗΚΓ',minutes:100}])
  }),courses);
  assert.deepEqual(record.totals,{study:3630,exam:630,seconds:4260});
  assert.match(timeSummary(record.totals),/1 ώ 11 λ/);
  assert.match(timeSummary(learningRecord(storage({}),courses).totals),/Δεν έχει/);
});

test('seconds remain visible when minute rounding would hide part of the total',()=>{
  assert.equal(timeSummary({study:90,exam:90,seconds:180}),'Ενεργός χρόνος 3 λ · Μελέτη 1 λ 30 δευτ. · Εξάσκηση 1 λ 30 δευτ.');
});

test('standard time stays on the current device',()=>{
 const id='a'.repeat(32);
 const result=learningRecord(storage({'ekab.sync.device.v1':id,
  ['ekab.activity.v1.'+id+'.gs.study']:'60',
  ['ekab.activity.v1.'+id+'.gs.exam']:'120',
  ['ekab.activity.v1.'+'b'.repeat(32)+'.gs.exam']:'100'
 }),courses);
 assert.equal(result.totals.seconds,180);
 assert.deepEqual(result.hours,[['Διεθνές πρότυπο (τοπικά)','1 λ','2 λ']]);
});

test('only known semesters appear in print and EOPPEP stays separate',()=>{
 const rows=['Α','all','secret'].map(semester=>({type:'saek',grade:10,semester}));
 rows.push({type:'eoppep',grade:11,semester:'Β'});
 const result=learningRecord(storage({'ekab.examsim.history.v1':JSON.stringify(rows)}),courses);
 assert.deepEqual(result.grades.map(row=>row[1]),['ΕΟΠΠΕΠ','ΣΑΕΚ · Χωρίς καταγραφή εξαμήνου','ΣΑΕΚ · Όλα τα εξάμηνα','ΣΑΕΚ · Α΄ εξάμηνο']);
});

test('tool exercises only count as local practice',()=>{
 const id='a'.repeat(32);
 const result=learningRecord(storage({'ekab.sync.device.v1':id,
  ['ekab.activity.v1.'+id+'.labs.study']:'60',
  ['ekab.activity.v1.'+id+'.labs.exam']:'120',
  ['ekab.activity.v1.'+'b'.repeat(32)+'.labs.exam']:'100'
 }),courses);
 assert.equal(result.totals.seconds,120);
 assert.equal(result.hours[0][0],'Ασκήσεις εργαλείων (τοπικά)');
});

test('individual rows and totals preserve all recorded seconds',()=>{
 const device='a'.repeat(32),key='ekab.activity.v1.'+device+'.';
 const result=learningRecord(storage({'ekab.sync.device.v1':device,
  [key+'saek.review']:'5',[key+'saek.study']:'65',[key+'saek.exam']:'9'
 }),courses);
 assert.deepEqual(result.hours,[['ΣΑΕΚ','1 λ 5 δευτ.','9 δευτ.']]);
 assert.equal(result.totals.seconds,74);
 assert.equal(result.breakdown.review,5);
 assert.equal(result.incomplete,false);
});

test('partial local detail cannot borrow time from another subject or synced device',()=>{
 const device='a'.repeat(32),key='ekab.activity.v1.'+device+'.';
 const result=learningRecord(storage({'ekab.sync.device.v1':device,
  [key+'saek.review']:'91',[key+'saek.study']:'90',
  ['ekab.activity.v1.'+'b'.repeat(32)+'.saek.study']:'800',
  [key+'phtls.case']:'300',[key+'bls.exam']:'600',[key+'bls.case']:'60'
 }),courses);
 assert.equal(result.totals.seconds,1490);
 assert.deepEqual(result.breakdown,{case:60,review:0});
 assert.equal(result.incomplete,true);
});

test('study summary counts distinct questions and never prints answer text',()=>{
  const data={
    'ekab.saek.read.v1.10.7':'1',
    'ekab.saek.exams.v1':JSON.stringify({history:{'saek-10-7':{correct:4,incorrect:2},'saek-01-1':{partial:1}}}),
    'ekab-eoppep-official-v15':JSON.stringify({
      'EOP-A-001':{readCompletedAt:'2026-01-01',selfAttempts:3,answer:'private'},
      'EOP-B-002':{readCompletedAt:'2026-01-01'},
      'EOP-B-210':{selfAttempts:2}
    })
  };
  const storage={length:3,key:i=>Object.keys(data)[i],getItem:k=>data[k]??null};
  assert.deepEqual(studySummary(storage),[
    ['ΣΑΕΚ','1 / 247 κεφάλαια','2 / 247'],
    ['ΕΟΠΠΕΠ','2 / 314 ερωτήσεις','1 / 314']
  ]);
});

test('practice hours stay separate and damaged records never expose private fields',()=>{
  const entry={date:'2024-02-29',minutes:'45',skill:'ΗΚΓ',note:'do not export',verified:true};
  const item=learningRecord(storage({'ekab.practicelog.v1':JSON.stringify([entry,entry,null])}),courses);
  assert.equal(item.logState,'damaged');
  assert.equal(item.logMinutes,90);
  assert.equal(item.totals.seconds,0);
  assert.equal(item.log.length,2);
  assert.doesNotMatch(JSON.stringify(item),/do not export|verified/);
  const broken=learningRecord(storage({'ekab.practicelog.v1':'{'}),courses);
  assert.equal(broken.logState,'damaged');
  assert.equal(broken.logMinutes,0);
  assert.equal(learningRecord(storage({}),courses).logState,'ok');
});
