import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SAEK_LABS} from './lab-links.mjs';
const root=new URL('../../pages/source/',import.meta.url);
const sources=new Map();
for(const dir of fs.readdirSync(root))for(const f of fs.readdirSync(new URL(dir+'/',root)))sources.set(f,fs.readFileSync(new URL(dir+'/'+f,root),'utf8'));
test('every link sits in a lesson that exists and points to a real lab page',()=>{
 assert.ok(Object.keys(SAEK_LABS).length>=10);
 for(const [key,links] of Object.entries(SAEK_LABS)){
  const [page,id]=key.split('#');
  assert.ok(sources.get(page)?.includes(`id="${id}"`),key);
  for(const l of links){
   const file=l.href.split('#')[0];
   assert.ok(sources.has(file),file);
   if(l.href.includes('#'))assert.ok(sources.get(file).includes(`id="${l.href.split('#')[1]}"`),l.href);
  }
 }
});
