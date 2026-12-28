import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('./global-tools.js',import.meta.url),'utf8');
// Use the actual index loader with only a local, synthetic data source.
function simulate(posts=[{id:'sample-test',title:'News',text:'Example'}]){
 const calls=new Map(),unavailable=new Set();
 const sandbox={
  window:{addEventListener(){}},
  loadNewsDisplay:()=>import('../home/enimerosi-display.mjs'),
  fetchJson:async(path,valid)=>{
   calls.set(path,(calls.get(path)||0)+1);
   const answer=[{id:'one',question:'Test',answer:'Example'}];
   const rows={items:[{href:'index.html',title:'Example',chapterTitle:'Chapter'}]};
   let data=rows;
   if(path==='official_questions.json')data=answer;
   if(path==='extra-exercises-search.json')data=JSON.parse(readFileSync(new URL('../../content/search/extra-exercises-index.json',import.meta.url),'utf8'));
   if(path==='app-pages-search-3.json')data=JSON.parse(readFileSync(new URL('../../content/search/pages-index-3.json',import.meta.url),'utf8'));
   if(path.endsWith('posts.json'))data={posts};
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
test('example matches select the corresponding text without changing later searches',()=>{
 const select=vm.runInNewContext(source.slice(source.indexOf('function exampleResult('),source.indexOf('function find(query,data)'))+'exampleResult',{alternatives:w=>[w]});
 const item=Object.freeze({href:'saek-course-13.html?review=example#lesson-5',preview:'first',searchText:'second'});
 const fields={t:'card',prev:'gate behind',body:'blue gate'};
 const lookup=q=>select(item,q,q.split(' '),fields);
 assert.equal(lookup('blue gate').preview,'second');
 assert.equal(lookup('blue').href,'saek-course-13.html?review=example-2#lesson-5');
 assert.equal(lookup('behind').href,'saek-course-13.html?review=example-1#lesson-5');
 assert.equal(lookup('behind').preview,'first');
 assert.equal(lookup('card'),item);
 assert.equal(lookup('course'),item);
});

test('every indexed news item opens its own summary, without overriding the section link',async()=>{
 const {posts}=JSON.parse(readFileSync(new URL('../../content/enimerosi/posts.json',import.meta.url),'utf8'));
 const rows=await simulate(posts).loadSearch();
 const news=rows.filter(item=>item.kind==='news');
 assert.equal(new Set(news.map(item=>item.href)).size,posts.length);
 for(const post of posts){
  const found=news.find(item=>item.href==='index.html?post='+post.id+'#enimerosi');
  assert.equal(found?.title,post.title);
  assert.ok(!found.preview.includes('{source}'));
 }
 const tracks=rows.filter(item=>item.kind==='seminar');
 assert.equal(tracks.length,5);
 for(const id of ['bls','pbls','ils','phtls','als']){
  assert.ok(tracks.some(item=>item.href==='seminar-prep.html?section=study#'+id));
 }
});

test('a malformed identifier cannot redirect a news result',async()=>{
 const rows=await simulate(['safe-id','bad&id=2','bad#x','../other'].map(id=>({id,title:'News',text:'Example'}))).loadSearch();
 const news=rows.filter(item=>item.kind==='news');
 assert.equal(news.length,1);
 assert.equal(news[0].href,'index.html?post=safe-id#enimerosi');
});

test('individual practice results lead to the matching exercise without giving away its answer',async()=>{
 const questions=JSON.parse(readFileSync(new URL('../../content/saek/supplementary-exercises.json',import.meta.url),'utf8'));
 const rows=(await simulate().loadSearch()).filter(item=>item.kind==='practice');
 assert.equal(rows.length,questions.length);
 for(const q of questions){
  const found=rows.find(item=>item.href==='theory.html?mode=exam&section=practice&type=mcq&exercise='+q.id);
  assert.equal(found?.title,q.question);
  assert.ok(!found.preview);
 }
});

test('common tools, radio, lab and material searches include the working public routes',async()=>{
 const rows=await simulate().loadSearch();
 for(const path of ['tools.html#radio','tools.html#lexicon','ui-tools/anatomy-3d/index.html','mentor-ecg.html',
  'mentor-airway.html','mentor-vitals.html','mentor-auscultation.html','mentor-handover.html','mentor-equipment.html',
  'study-plan.html','case-roleplay.html','profession-law.html','library.html','urgent.html','saek-images.html','saek-videos.html']){
  assert.equal(rows.filter(row=>row.href===path).length,1,path);
 }
});
