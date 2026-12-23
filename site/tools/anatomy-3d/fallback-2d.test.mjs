import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from "node:fs";
import {focusEntry,ENTRIES,search,resultCount} from './fallback-2d.mjs';
test('the four study structures are found by their Greek names, with or without accents',()=>{
 for(const [q,id] of [['καρδιά','heart'],['καρδια','heart'],['μηριαίο','femur'],['ωμοπλάτη','scapula'],['νεφρός','kidney'],['ΝΕΦΡΟΣ','kidney']])
  assert.ok(search(q).some(e=>e.id===id),q);
 assert.deepEqual(search('κάτι που δεν υπάρχει'),[]);
 assert.equal(search('').length,ENTRIES.length);
});
test('every entry has text, a picture and an equivalent description of the picture',()=>{
 for(const e of ENTRIES){assert.ok(e.where.length>20&&e.alt.length>20&&/\.svg$/.test(e.img),e.id)}
});

test('Greek inflections, common names and result counts',()=>{
 for(const [query,id] of [['νεφρά','kidney'],['ΝΕΦΡΟΙ','kidney'],['πνεύμονας','lungs'],['ωμοπλάτες','scapula'],['μηριαία','femur'],['ήπατος','liver']]){
  assert.deepEqual(search(query).map(item=>item.id),[id]);
 }
 assert.equal(resultCount(1),'1 αποτέλεσμα');
 assert.equal(resultCount(2),'2 αποτελέσματα');
 assert.match(resultCount(0),/Δεν βρέθηκε/);
});

test('every SAEK anatomy link has a local illustration with a matching title',()=>{
 const source=readFileSync(new URL('./saek-jumps.js',import.meta.url),'utf8');
 const cache=readFileSync(new URL('../../workers/offline/service-worker.js',import.meta.url),'utf8');
 const links=[...source.matchAll(/\['[^']+','(?:organs|both|skeleton)','([^']+)'(?:,'([^']+)')?(?:,'female')?\]/g)];
 assert.ok(links.length>=79);
 for(const [,system,key] of links){
  const entry=focusEntry(key||system);
  assert.ok(entry,key||system);
  assert.deepEqual(search(entry.name),[entry]);
  assert.ok(cache.includes('assets/education/'+entry.img));
  const image=readFileSync(new URL('../../assets/education/'+entry.img,import.meta.url),'utf8');
  assert.match(image,/<svg/);
 }
 assert.equal(focusEntry('unlisted'),undefined);
 assert.equal(focusEntry('kidneys').img,'urinary-system-el.svg');
});
