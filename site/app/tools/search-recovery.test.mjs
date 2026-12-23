import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('./global-tools.js',import.meta.url),'utf8');
// Use the actual index loader with only a local, synthetic data source.
function simulate(){
 const calls=new Map(),unavailable=new Set();
 const sandbox={
  window:{addEventListener(){}},
  fetchJson:async(path,valid)=>{
   calls.set(path,(calls.get(path)||0)+1);
   const answer=[{id:'one',question:'Test',answer:'Example'}];
   const rows={items:[{href:'index.html',title:'Example',chapterTitle:'Chapter'}]};
   let data=rows;
   if(path==='official_questions.json')data=answer;
   if(path.endsWith('posts.json'))data={posts:[{title:'News',text:'Example'}]};
   if(unavailable.has(path)||!valid(data))throw Error('offline');
   return data;
  }
 };
 return {...vm.runInNewContext(source.slice(source.indexOf('let searchCache='),source.indexOf('const weight='))+
  '({loadSearch,retryMissing,validSource,sources,notice:()=>notice})',sandbox),calls,unavailable};
}

test('partial search keeps other categories and retries only the missing source',async()=>{
 const api=simulate();
 api.unavailable.add('official_questions.json');
 const [first,again]=await Promise.all([api.loadSearch(),api.loadSearch()]);
 assert.equal(first,again);
 assert.ok(first.some(r=>r.kind==='saek'));
 assert.ok(first.some(r=>r.kind==='news'));
 assert.match(api.notice(),/ΕΟΠΠΕΠ/);
 api.unavailable.clear();
 api.retryMissing();
 const next=await api.loadSearch();
 assert.equal(api.notice(),'');
 assert.equal(next.filter(r=>r.kind==='eoppep').length,1);
 for(const path of api.sources)assert.equal(api.calls.get(path),path==='official_questions.json'?2:1);
});

test('a complete outage has no false hits, then can recover',async()=>{
 const api=simulate();
 for(const path of api.sources)api.unavailable.add(path);
 assert.equal((await api.loadSearch()).length,0);
 assert.match(api.notice(),/Δεν φορτώθηκε/);
 api.unavailable.clear();
 api.retryMissing();
 assert.ok((await api.loadSearch()).length);
 assert.equal(api.notice(),'');
});

test('bad responses are rejected before replacing a stored index',()=>{
 const api=simulate();
 assert.equal(api.validSource({items:[{href:'index.html',chapterTitle:'A'}],count:2},0),false);
 assert.equal(api.validSource([],4),false);
 assert.equal(api.validSource({items:[null]},5),false);
});