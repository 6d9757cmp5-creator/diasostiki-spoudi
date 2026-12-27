import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from "node:fs";
import {lessonPlates,focusEntry,ENTRIES,search,resultCount} from './fallback-2d.mjs';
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

test('chapter-only links use related local diagrams, in order, without repeating a structure',()=>{
 const ids=only=>lessonPlates(only).map(entry=>entry.id);
 assert.deepEqual(ids('urinary'),['kidney']);
 assert.deepEqual(ids('urogenital'),['kidney','uterus']);
 assert.deepEqual(ids('airways,heart,lungs'),['airways','lungs','heart']);
 assert.deepEqual(ids('skull,brain,spine,cord'),['bones','nervous','spine']);
 assert.deepEqual(ids('limbnv'),['bones','circulation','nervous']);
 for(const only of ['constructor','other','a/b','',null,'heart,'.repeat(12)+'kidney']){
  assert.deepEqual(ids(only),[]);
 }
});

test('each override of a chapter group maps every term to one or more local plates',()=>{
 const source=readFileSync(new URL('./saek-jumps.js',import.meta.url),'utf8');
 const block=source.split('const ONLY={')[1].split('};')[0];
 const groups=[...block.matchAll(/\d+:'([a-z,]+)'/g)];
 assert.ok(groups.length>=30);
 for(const [,terms] of groups){
  for(const part of terms.split(','))assert.ok(lessonPlates(part).length,part);
 }
});
