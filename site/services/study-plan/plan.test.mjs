import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {calendarDate,buildAgenda,reviewGap,buildPlan,examItems,daysUntil,parseExams,nextExam,SAEK_COURSES,PRACTICAL_ITEMS} from './plan.mjs';
const bank=JSON.parse(readFileSync(new URL('../../official_questions.json',import.meta.url),'utf8'));

test('review gap follows Cepeda et al. 2008: about 10–20% of the time left',()=>{
 assert.deepEqual(reviewGap(30),{min:3,use:5,max:6},'exam in a month: review every 3–6 days');
 assert.equal(reviewGap(100).use,15);
 assert.equal(reviewGap(2).use,1,'never less than one day');
});

test('official material only: 314 questions, 18 practical items, 247 SAEK chapters',()=>{
 assert.equal(examItems({type:'eoppep-theory'},bank).length,314);
 assert.equal(examItems({type:'eoppep-theory'},bank)[0].href,'theory.html?question=EOP-A-001');
 assert.equal(PRACTICAL_ITEMS.length,18);
 assert.equal(SAEK_COURSES.reduce((a,c)=>a+c.chapters,0),247);
 assert.equal(examItems({type:'saek',courses:['01','02']}).length,27);
});

test('plan: every item is new once before the final review period, then reviewed at the gap',()=>{
 const items=examItems({type:'eoppep-theory'},bank);
 const plan=buildPlan({items,daysLeft:30});
 assert.equal(plan.gap.use,5);
 assert.equal(plan.finalDays,5);
 const added=plan.days.flatMap(d=>d.add.map(x=>x.id));
 assert.equal(added.length,314);
 assert.equal(new Set(added).size,314);
 assert.ok(plan.days.slice(-plan.finalDays).every(d=>d.final&&d.add.length===0),'last days: review only');
 const first=items[0].id,seen=plan.days.filter(d=>d.review.some(x=>x.id===first)).map(d=>d.index);
 assert.deepEqual(seen.filter(i=>i<plan.learnDays),[5,10,15,20],'first question returns every 5 days');
 assert.ok(plan.days.slice(-plan.finalDays).some(d=>d.review.some(x=>x.id===first)),'and once more in the final review');
});

test('already studied items are not new but still come back once per gap',()=>{
 const items=PRACTICAL_ITEMS.slice();
 const done=new Set(items.slice(0,6).map(x=>x.id));
 const plan=buildPlan({items,done,daysLeft:20});
 assert.equal(plan.days.flatMap(d=>d.add).length,12);
 for(const id of done){
  const days=plan.days.filter(d=>!d.final&&d.review.some(x=>x.id===id)).map(d=>d.index);
  assert.ok(days.length>=2,id+' reviewed');
  for(let k=1;k<days.length;k++)assert.equal(days[k]-days[k-1],plan.gap.use);
 }
});

test('saved exams are validated and the nearest upcoming one is used',()=>{
 const exams=parseExams(JSON.stringify([{id:'a',type:'saek',date:'2026-12-20',courses:['01','99']},{id:'b',type:'nope',date:'2026-12-01'},{id:'c',type:'saek',date:'2026-12-05',courses:[]}]));
 assert.equal(exams.length,2);
 assert.deepEqual(exams[0].courses,['01']);
 assert.equal(nextExam(exams,['saek'],new Date('2026-11-12T10:00:00')).id,'c');
 assert.equal(daysUntil('2026-11-15',new Date('2026-11-12T23:00:00')),3);
 assert.equal(nextExam(exams,['saek'],new Date('2026-12-21T10:00:00')),null,'past exams are ignored');
});

test('agenda: missed days stay as backlog with a reason; postponing never deletes them',()=>{
 const items=PRACTICAL_ITEMS.slice();
 const created=new Date('2026-12-01T10:00:00'),today=new Date('2026-12-05T10:00:00');
 const exam={id:String(created.getTime()),type:'eoppep-practical',date:'2026-12-21',courses:[],done0:[],postponed:{}};
 const a=buildAgenda({exam,items,done:new Set(),today});
 assert.ok(a.overdue.length>0,'four days passed and nothing was done: backlog exists');
 assert.ok(a.overdue.every(o=>o.why.startsWith('Εκκρεμεί από')&&o.due<'2026-12-05'));
 assert.ok(a.today.add.every(x=>x.why.startsWith('Νέα ύλη')));
 // done items leave the backlog
 const first=a.overdue[0].item.id;
 const b=buildAgenda({exam,items,done:new Set([first]),today});
 assert.equal(b.overdue.length,a.overdue.length-1);
 // postponing keeps it in the backlog
 const c=buildAgenda({exam:{...exam,postponed:{[first]:'2026-12-08'}},items,done:new Set(),today});
 assert.equal(c.overdue.length,a.overdue.length);
 assert.equal(c.overdue.find(o=>o.item.id===first).postponedTo,'2026-12-08');
 // exam day passed: nothing to plan
 assert.equal(buildAgenda({exam,items,today:new Date('2026-12-22T10:00:00')}).today,null);
});

test('saved exams keep their baseline and postponements',()=>{
 const [e]=parseExams(JSON.stringify([{id:'1',type:'saek',date:'2026-12-20',courses:['01'],done0:['01:1'],postponed:{'01:2':'2026-12-09','x':'bad'}}]));
 assert.deepEqual(e.done0,['01:1']);
 assert.deepEqual(e.postponed,{'01:2':'2026-12-09'});
});

test('calendar dates roll over at local midnight and include leap days',()=>{
 for(const [date,expected] of [
  ['2027-12-31','2028-01-01'],['2028-02-28','2028-02-29'],
  ['2027-03-28','2027-03-29'],['2027-10-31','2027-11-01']
 ]){
  const before=new Date(date+'T23:59:59');
  assert.equal(calendarDate(1,before),expected);
  assert.equal(calendarDate(0,before),date);
  assert.equal(daysUntil(expected,before),1);
 }
});

test('every practical task links to its own written scenario or skill, not the video',()=>{
 const source=new URL('../../pages/source/practice/practical-exam.html',import.meta.url);
 const published=new URL('../../practical_exam.html',import.meta.url);
 const html=readFileSync(existsSync(source)?source:published,'utf8');
 const practical=examItems({type:'eoppep-practical'});
 assert.equal(new Set(practical.map(x=>x.href)).size,18);
 for(const [index,item] of practical.entries()){
  const id='practice-'+item.id;
  assert.equal(item.href,'practical_exam.html#'+id);
  const parts=html.split('id="'+id+'"');
  assert.equal(parts.length,2);
  if(index<6){
   assert.ok(parts[0].endsWith('<details class="practical-verified" '));
   assert.ok(parts[0].split('<details class="practical-video-card"').at(-1).includes(item.title));
  }else{
   assert.ok(parts[0].endsWith('<li '));
   assert.ok(parts[1].split('</li>')[0].includes(item.title));
  }
 }
});
