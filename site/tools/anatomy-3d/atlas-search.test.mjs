import test from 'node:test';
import assert from 'node:assert/strict';
import { plain, searchAtlas } from './atlas-search.mjs';

const parts = [
  ['Μακρά κεφαλή δεξιού δικέφαλου μηριαίου','Long head of right biceps femoris'],
  ['Αριστερό μηριαίο νεύρο','Left femoral nerve'],
  ['Αριστερό μηριαίο οστό','Left femur'],
  ['Δεξιό μηριαίο οστό','Right femur'],
  ['Δεξιά κλείδα και ωμοπλάτη',''],
  ['Δεξιά ωμοπλάτη','Right scapula'],
  ['Αριστερή ωμοπλάτη','Left scapula'],
  ['Αριστερός νεφρός',''],
  ['Αριστερός νεφρός','Left kidney'],
  ['Καρδιά','']
];
const index = parts.map(([name,en],key) => ({name,key,text:plain(name+' '+en)}));
const keys = q => searchAtlas(index,plain(q).trim().split(/\s+/)).map(hit=>hit.key);

test('the bone appears before partial matches in muscles, nerves or grouped views',()=>{
  assert.deepEqual(keys('ΜΗΡΙΑΙΟ'),[2,3,1,0]);
  assert.deepEqual(keys('μηριαίο οστό'),[2,3]);
  assert.deepEqual(keys('  αριστερό   μηριαίο '),[2,1]);
  assert.deepEqual(keys('ωμοπλάτη'),[5,6,4]);
  assert.deepEqual(keys('scapula'),[5,6]);
  assert.deepEqual(keys('left femur'),[2]);
});

test('both kidney views remain reachable, and partial words still work in any order',()=>{
  assert.deepEqual(keys('ΑΡΙΣΤΕΡΟΣ νεφρός'),[7,8]);
  assert.deepEqual(keys('καρδιά'),[9]);
  assert.deepEqual(keys('νεύ μηρι'),[1]);
  assert.deepEqual(keys(''),[]);
  assert.deepEqual(keys('μηριαίο'),[2,3,1,0]);
});
