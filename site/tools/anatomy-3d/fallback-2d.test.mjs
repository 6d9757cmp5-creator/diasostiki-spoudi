import test from 'node:test';
import assert from 'node:assert/strict';
import {ENTRIES,search} from './fallback-2d.mjs';
test('the four study structures are found by their Greek names, with or without accents',()=>{
 for(const [q,id] of [['καρδιά','heart'],['καρδια','heart'],['μηριαίο','femur'],['ωμοπλάτη','scapula'],['νεφρός','kidney'],['ΝΕΦΡΟΣ','kidney']])
  assert.ok(search(q).some(e=>e.id===id),q);
 assert.deepEqual(search('κάτι που δεν υπάρχει'),[]);
 assert.equal(search('').length,ENTRIES.length);
});
test('every entry has text, a picture and an equivalent description of the picture',()=>{
 for(const e of ENTRIES){assert.ok(e.where.length>20&&e.alt.length>20&&/\.svg$/.test(e.img),e.id)}
});
