import test from 'node:test';
import assert from 'node:assert/strict';
import {lessonResult,validReturn} from './return-chip.mjs';

test('a practice result names the activity without awarding a course grade', () => {
 for (const [tool, label] of [['mentor-vitals.html','Ζωτικά σημεία'],['mentor-handover.html','Παράδοση ασθενή'],['mentor-ecg.html','Μέτρηση QRS'],['mentor-airway.html','Αεραγωγός'], ['mentor-auscultation.html','Ακρόαση'], ['mentor-equipment.html','Εξοπλισμός'], ['farmaka.html','Τεστ φαρμακολογίας']]) {
  assert.equal(lessonResult(tool,[0,1]), label+' · 0 από 1 σωστά στην εξάσκηση');
 }
});
test('unanswered, reset, invalid and unrelated scores never appear in the chapter', () => {
 for (const counts of [null, [], [0,0], [1,-1], [1,1.5], [2,1], ['0',1], [1,1,'extra'], [1,10001]]) {
  assert.equal(lessonResult('mentor-vitals.html',counts),'');
 }
 assert.equal(lessonResult('other.html',[1,1]),'');
});

test('return to an in-app chapter requires the same context and a recent, valid position', () => {
 const now=10000000;
 const row={context:null,at:now,lesson:'lesson-7',page:'saek-course-10.html',paragraph:1,y:0,
  title:'ΗΚΓ',tool:'mentor-ecg.html'};
 assert.equal(validReturn(row,null,now),true);
 assert.equal(validReturn({...row,context:'new',back:true},'new',now+7199999),true);
 assert.equal(validReturn(row,'new',now),false);
 assert.equal(validReturn(row,undefined,now),false);
 for(const patch of [{at:now+1},{at:now-7200000},{at:'10000000'},{context:undefined},{page:'saek-course-00.html'},
  {page:'saek-course-21.html'},{page:'//outside.invalid/'},{lesson:'lesson-0'},{lesson:'lesson-2?x'},
  {tool:'../tool.html'},{paragraph:-1},{paragraph:0.5},{y:null},{title:[]},{back:'yes'}]){
  assert.equal(validReturn({...row,...patch},null,now),false,JSON.stringify(patch));
 }
});
