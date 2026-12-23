import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source=readFileSync(new URL('./progress.js',import.meta.url),'utf8');
const read='ekab.saek.read.v1.01.1';
const exam='ekab-eoppep-official-v15';
const notes='ekab.personal-notes.v1';
const file=items=>JSON.stringify({schema:'ekab-all-progress-v22',items});

function browser({accept=true,failAt}={}){
 const data=new Map([[read,'1'],[exam,'{"previous":1}'],[notes,'{}'],['other','keep']]);
 const before=new Map(data);
 const result={alerts:[],confirmed:0,reloaded:0};
 const localStorage={
  get length(){return data.size},
  key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,
  removeItem:k=>data.delete(k),
  setItem(k,v){if(k===failAt)throw Error('quota');data.set(k,v)}
 };
 const listeners={};
 const document={readyState:'loading',querySelectorAll:()=>[],addEventListener:(name,fn)=>{listeners[name]=fn}};
 runInNewContext(source,{window:{addEventListener(){}},location:{reload(){result.reloaded++}},
  localStorage,document,clearTimeout,console:{warn(){}},alert:m=>result.alerts.push(m),
  confirm:()=>{result.confirmed++;return accept}});
 async function restore(text,size=text.length){
  const input={value:'file',files:[{size,text:async()=>text}]};
  await listeners.change({target:{closest:()=>input}});
  assert.equal(input.value,'');
 }
 return {before,data,result,restore};
}

test('invalid backups never expose snippets or change progress',async()=>{
 const {before,data,result,restore}=browser();
 for(const text of ['private excerpt','null',file({}),file({[read]:'2'}),file({other:'x'})])await restore(text);
 await restore(file({[read]:'0'}),7000001);
 assert.equal(result.confirmed,0);
 assert.equal(result.alerts.length,6);
 assert.ok(result.alerts.every(message=>!message.includes('private excerpt')));
 assert.deepEqual(data,before);
});

test('restore cancellation and a failed write preserve earlier entries',async()=>{
 for(const option of [{accept:false},{failAt:exam}]){
  const {before,data,result,restore}=browser(option);
  await restore(file({[exam]:'{"replacement":1000}'}));
  assert.equal(result.confirmed,1);
  assert.equal(result.reloaded,0);
  assert.equal(result.alerts.length,option.failAt?1:0);
  assert.deepEqual(data,before);
 }
});

test('a confirmed restore keeps unrelated entries and notes absent from the file',async()=>{
 const {data,result,restore}=browser();
 await restore(file({[read]:'0'}));
 assert.equal(result.reloaded,1);
 assert.equal(data.get(read),'0');
 assert.equal(data.has(exam),false);
 assert.equal(data.get(notes),'{}');
 assert.equal(data.get('other'),'keep');
});
