import test from 'node:test';
import assert from 'node:assert/strict';
import { learningRecord } from './learning-record.mjs';

const courses = [{id:'10',title:'Δοκιμή',semester:'Β',chapters:7}];
function storage(data) {
  const keys=Object.keys(data);
  return {length:keys.length,key:i=>keys[i],getItem:k=>data[k]??null};
}
test('record keeps zero grades, excludes private text and ignores unknown scopes',()=>{
  const result=learningRecord(storage({
    'ekab.saek.read.v1.10.7':'1',
    'ekab.examsim.history.v1':JSON.stringify([{type:'saek',grade:0},{type:'saek',grade:21}]),
    'ekab.practicelog.v1':JSON.stringify([{date:'2026-12-20',skill:'ΗΚΓ',minutes:50,note:'private'}]),
    ['ekab.activity.v1.'+'a'.repeat(32)+'.saek.study']:'3780',
    ['ekab.activity.v1.'+'a'.repeat(32)+'.unknown.study']:'3780'
  }),courses);
  assert.equal(result.lessons[0][2],'1 / 7');
  assert.deepEqual(result.grades,[['—','ΣΑΕΚ','0 / 20']]);
  assert.deepEqual(result.hours,[['ΣΑΕΚ','1 ώ 3 λ','0 λ']]);
  assert.deepEqual(result.log,[['20/12/2026','ΗΚΓ','50 λ']]);
});
test('damaged history leaves the course list available',()=>{
  const result=learningRecord(storage({'ekab.examsim.history.v1':'{'}),courses);
  assert.equal(result.lessons.length,1);
  assert.deepEqual(result.grades,[]);
});
