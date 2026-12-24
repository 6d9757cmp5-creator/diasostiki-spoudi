import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
const files=new Map();
const promptText=markup=>markup.replace(/<[^>]+>/g,'').replaceAll('&amp;','&')
 .replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&quot;','"')
 .replaceAll(/&#(?:39|x27);/gi,"'").replace(/\s+/g,' ').trim().replace(/^[1-6]\. /,'');

test('the four public indexes follow the current order of each lesson’s self-checks',()=>{
 const links=new Set();
 for(const letter of 'abcd'){
  const index=JSON.parse(read('content/search/saek-semester-'+letter+'-index.json'));
  assert.equal(index.count,index.items.length);
  for(const item of index.items){
   const file='saek-course-'+item.courseId+'.html';
   const lesson='lesson-'+item.chapter;
   assert.equal(item.href,file+'#'+lesson);
   assert.ok(!links.has(item.href),item.href);
   links.add(item.href);
   if(!files.has(file))files.set(file,read('pages/source/saek/'+file));
   const section=files.get(file).split('id="'+lesson+'"')[1]?.split('id="lesson-')[0];
   assert.ok(section,item.href);
   const titles=Array.from(section.matchAll(/<details[^>]*ls-check[^>]*>\s*<summary[^>]*>(.*?)<\/summary>/gs),m=>promptText(m[1]));
   const example=section.match(/<h3 data-study-example>(.*?)<\/h3><p data-example-part="1">(.*?)<\/p><p data-example-part="2">(.*?)<\/p>/s);
   assert.deepEqual(item.example,example?.slice(1).map(promptText),item.href);
   assert.equal(titles.length,6,item.href);
   assert.deepEqual(item.checks,titles,item.href);
  }
 }
 assert.equal(links.size,247);
});
