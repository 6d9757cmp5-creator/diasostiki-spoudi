import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const script=readFileSync(new URL('./saek-exams.js',import.meta.url),'utf8');
const key='ekab.saek.exams.v1';
const active={id:'attempt',index:0,total:2,steps:[{id:'saek-10-7',draft:'first'}]};
const history={'saek-10-7':{correct:1,partial:0,incorrect:0,lastAt:1}};

// Bind the real input handler while the question bank is still loading.
// No storage event is delivered: a write must also check the current snapshot.
function tab(){
 const store=new Map([[key,JSON.stringify({active,history,runs:[]})]]);
 const nodes=new Map();
 function element(id){
  if(!nodes.has(id))nodes.set(id,{
   id,hidden:id!=='examLive',handlers:{},
   addEventListener(type,fn){this.handlers[type]=fn},
   append(){},prepend(){},before(){},after(){},setAttribute(){},focus(){},scrollIntoView(){},
   querySelectorAll(){return []}
  });
  return nodes.get(id);
 }
 const window=element('window');
 runInNewContext(script,{
  window,document:{getElementById:element,createElement:tag=>element(tag),querySelectorAll:()=>[]},
  localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},
  fetch:()=>new Promise(()=>{})
 });
 const input=element('examDraft');
 function type(value){
  input.value=value;
  input.handlers.input({target:input});
 }
 return {store,type,input,window,read:()=>JSON.parse(store.get(key)??'null')};
}

test('a stale draft cannot replace a newer answer, another attempt or a completed exam',()=>{
 for(const next of [{...active,steps:[{id:'saek-10-7',draft:'new'}]},{...active,id:'other'},null]){
  const t=tab();
  t.type('own edit');
  assert.equal(t.read().active.steps[0].draft,'own edit');
  const newer=JSON.stringify({...t.read(),active:next});
  t.store.set(key,newer);
  t.type('late edit');
  assert.equal(t.store.get(key),newer);
  assert.equal(t.input.value,'late edit');
  assert.equal(t.input.readOnly,true);
 }
});

test('clearing storage or switching account cannot resurrect a previous attempt',()=>{
 for(const field of [key,'ekab.gs.context.v1','ekab.sync.owner.v1']){
  const t=tab();
  if(field===key)t.store.delete(key);
  else t.store.set(field,'different');
  const before=t.store.get(key);
  t.type('late edit');
  assert.equal(t.store.get(key),before);
 }
});

test('a history update or reset can coexist with further typing in the same attempt',()=>{
 const t=tab();
 for(const incoming of [{...history,'saek-01-1':history['saek-10-7']},undefined]){
  t.store.set(key,JSON.stringify({...t.read(),history:incoming}));
  const text=incoming?'after sync':'after reset';
  t.type(text);
  assert.deepEqual(t.read().history,incoming??{});
  assert.equal(t.read().active.steps[0].draft,text);
 }
});
