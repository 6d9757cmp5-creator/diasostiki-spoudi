import assert from 'node:assert/strict';
import { chooseFocus, otherStudyRoute } from './home-focus.mjs';
const resume = { kind: 'Συνέχισε από εκεί που έμεινες', title: 'Ανατομία · Κεφάλαιο 2', href: 'saek-course-01.html#lesson-2' };
assert.equal(chooseFocus({ resume }).reason, 'resume', 'new or quiet student: the lesson');
assert.equal(chooseFocus({ resume, rec: { source: 'historical-errors', label: 'Λάθη ΣΑΕΚ', href: 'practice.html' } }).reason, 'historical-errors');
assert.equal(chooseFocus({ resume, rec: { source: 'resume', label: 'x', href: 'y' } }).reason, 'resume');
const exam = { type: 'saek', label: 'Εξετάσεις ΣΑΕΚ', days: 5 };
assert.equal(chooseFocus({ resume, exam: { ...exam, days: 40 } }).reason, 'resume', 'a far exam does not');
assert.equal(chooseFocus({ resume, exam: { ...exam, days: 1 } }).kind, 'Η εξέταση είναι αύριο');
console.log('home focus OK');

const reader = question => otherStudyRoute({kind:'eoppep',mode:'reader',question});
for(const question of ['EOP-A-105','EOP-B-209'])assert.equal(reader(question).href,'theory.html?section=study&question='+question);
for(const question of ['EOP-A-106','EOP-B-210','EOP-A-000','EOP-B-001#bad',null])assert.equal(reader(question),null);
assert.equal(otherStudyRoute({kind:'seminar',course:'bls',mode:'practice'}).href,'seminar-prep.html?section=practice#bls');
assert.equal(otherStudyRoute({kind:'seminar',course:'other',href:'https://example.org'}),null);
assert.equal(otherStudyRoute({kind:'eoppep',mode:'exam',group:'all'}).href,'theory.html?section=practice&mode=exam&resume=1&group=all');
assert.equal(otherStudyRoute({kind:'eoppep',mode:'catalog'}).href,'theory.html?section=study&view=catalog');
