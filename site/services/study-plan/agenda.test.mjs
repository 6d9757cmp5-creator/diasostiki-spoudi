import test from 'node:test';
import assert from 'node:assert/strict';
import { agendaFor, THEORY_KEY, PRACTICAL_KEY } from './agenda.mjs';

const today = new Date('2027-01-11T12:00:00');
const exam = { type:'saek', courses:['01'], date:'2027-01-18', id:String(new Date('2027-01-08T12:00:00').getTime()) };
const ids = day => day.add.map(x=>x.item.id);

test('a postponed chapter stays pending, disappears today and returns tomorrow',()=>{
 const later = {...exam, postponed:{'01:1':'2027-01-12'}};
 const a = agendaFor(later, [], ()=>null, today);
 assert.deepEqual(ids(a.today), ['01:2','01:3']);
 assert.equal(a.overdue.length, 6);
 assert.equal(a.overdue.filter(x=>x.postponedTo).length,1);
 assert.ok(ids(agendaFor(later, [], ()=>null, new Date('2027-01-12T12:00:00')).today).includes('01:1'));
 const b = agendaFor(later, [], k=>k==='ekab.saek.read.v1.01.1'?'1':null, today);
 assert.equal(b.overdue.length,5);
 assert.equal(b.done.size,1);
 assert.ok(!ids(b.today).includes('01:1'));
});

test('official answers count a valid reading date or a studied review history',()=>{
 const bank = ['001','002','003','004'].map(n=>({id:'EOP-A-'+n,group:'A',number:Number(n)}));
 const state = {
  'EOP-A-001':{readCompletedAt:'2026-12-01T10:00:00Z'},
  'EOP-A-002':{reviewHistory:[1,3,5].map(day=>({at:'2027-01-0'+day+'T12:00:00Z',result:'correct'}))},
  'EOP-A-003':{readCompletedAt:'invalid'},
  'EOP-A-999':{readCompletedAt:'2026-12-01T10:00:00Z'}
 };
 const a = agendaFor({...exam,type:'eoppep-theory'},bank,k=>k===THEORY_KEY?JSON.stringify(state):null,today);
 assert.deepEqual([...a.done],['EOP-A-001','EOP-A-002']);
 assert.equal(ids(a.today)[0],'EOP-A-003');
});

test('practical ticks stay within the official list and invalid storage leaves the plan usable',()=>{
 const practical = {...exam,type:'eoppep-practical'};
 const a = agendaFor(practical,[],()=>'{',today);
 assert.equal(a.done.size,0);
 const id = a.items[0].id;
 const b = agendaFor(practical,[],k=>k===PRACTICAL_KEY?JSON.stringify({[id]:true,unknown:true}):null,today);
 assert.deepEqual([...b.done],[id]);
 assert.ok(!ids(b.today).includes(id));
});

test('every postponed chapter appears exactly once, including tasks outside today’s quota',()=>{
 const postponed={'01:1':'2027-01-12','01:2':'2027-01-12','01:3':'2027-01-12','01:6':'2027-01-12'};
 const later={...exam,postponed};
 const a=agendaFor(later,[],()=>null,today);
 assert.deepEqual(ids(a.today),[]);
 assert.deepEqual(ids(a.dayAt(1)),ids(a.next[0]));
 assert.equal(a.dayAt(7),null);
 for(const key of Object.keys(postponed)){
  assert.ok(ids(a.next[0]).includes(key));
  assert.ok(!a.next[0].review.some(x=>x.item.id===key));
 }
 const all=a.plan.days.flatMap(d=>d.add.map(x=>x.id));
 assert.equal(all.length,14);
 assert.equal(new Set(all).size,14);
 const tomorrow=agendaFor(later,[],()=>null,new Date('2027-01-12T12:00:00'));
 assert.deepEqual(ids(tomorrow.today),Object.keys(postponed));
 const read=k=>k==='ekab.saek.read.v1.01.6'?'1':null;
 const studied=agendaFor(later,[],read,new Date('2027-01-12T12:00:00'));
 assert.ok(!ids(studied.today).includes('01:6'));
});

test('the last available study day cannot lose tasks to the exam date',()=>{
 const last={...exam,date:'2027-01-12',postponed:{'01:1':'2027-01-12'}};
 const a=agendaFor(last,[],()=>null,today);
 assert.equal(a.today.add.length,14);
 assert.equal(a.overdue[0].postponedTo,null);
});
