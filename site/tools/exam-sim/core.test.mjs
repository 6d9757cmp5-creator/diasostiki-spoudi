import test from 'node:test';import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {drawEoppep,drawSaek,grade,rng,clock,remaining,FORMATS} from './core.mjs';
const bank=JSON.parse(readFileSync(new URL('../../official_questions.json',import.meta.url)));
// The preview materializes the same bank at its published URL.
const published=new URL('../../saek-exams-bank.json',import.meta.url);
const source=new URL('../../content/saek/exam-bank.json',import.meta.url);
const saek=JSON.parse(readFileSync(existsSync(published)?published:source)).items;
test('EOPPEP draw: 3 general + 7 specialty, unique, reviewed only',()=>{
 const d=drawEoppep(bank,rng(7));assert.equal(d.length,10);
 assert.equal(d.filter(q=>q.group==='A').length,3);assert.equal(new Set(d.map(q=>q.id)).size,10);
 for(const q of d)assert.ok(bank.find(b=>b.id===q.id).answerStatus==='reviewed_educational');
});
test('ΣΑΕΚ draw stays in the chosen semester',()=>{
 const d=drawSaek(saek,'Β',rng(3));assert.equal(d.length,10);
 for(const q of d)assert.equal(saek.find(s=>s.id===q.id).semester,'Β');
});
test('grade 1–20, pass at 10, no negative marking',()=>{
 assert.deepEqual(grade(Array(10).fill('correct')),{grade:20,passed:true,points:10});
 assert.equal(grade(['correct','correct','correct','correct','correct','incorrect','incorrect','incorrect','incorrect','incorrect']).grade,10);
 assert.equal(grade([],10).grade,1);
 assert.equal(grade(['partial','incorrect'],10).passed,false);
});
test('clock and time left',()=>{
 assert.equal(clock(3*3600000),'3:00:00');assert.equal(clock(65000),'1:05');
 assert.equal(remaining(0,FORMATS.eoppep.minutes,180*60000+5),0);
});

test('written simulation settings match the draw and grade threshold in both routes',()=>{
 for(const format of [FORMATS.eoppep,FORMATS.saek]){
  assert.equal(format.minutes,180);
  assert.equal(format.pass,10);
  const total=format.count??format.groups.A+format.groups.B;
  assert.equal(total,10);
  const verdicts=Array(5).fill('correct');
  assert.equal(grade(verdicts,total,format.pass).passed,true);
  assert.equal(grade(verdicts,total,format.pass+1).passed,false);
 }
});
