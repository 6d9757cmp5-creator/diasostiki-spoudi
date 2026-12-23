import test from 'node:test';
import assert from 'node:assert/strict';
import {lessonResult} from './return-chip.mjs';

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
