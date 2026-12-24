import test from 'node:test';
import assert from 'node:assert/strict';
import { retryPrompt, critique, reviewStatus, validRound, readingDates, readChapterIds, pickFive, record, reviewQuestion, optionFeedback } from './pentalepto.mjs';

import { existsSync, readFileSync } from 'node:fs';
import { buildOptions } from './placement.mjs';

const bank = Array.from({ length: 8 }, (_, i) => ({ id: `saek-01-${i + 1}` }));
test('only chapters marked as read count', () => {
  const ids = readChapterIds([['ekab.saek.read.v1.01.1', '1'], ['ekab.saek.read.v1.01.2', '0'], ['ekab.saek.read.v1.21.1', '1'], ['other', '1']]);
  assert.deepEqual([...ids], ['saek-01-1']);
});
test('nothing read gives nothing', () => assert.deepEqual(pickFive(bank, new Set()), []));
test('five at most, wrong first, then never asked, then oldest', () => {
  const read = new Set(bank.map((q) => q.id));
  let h = {};
  h = record(h, 'saek-01-1', true, 1000);
  h = record(h, 'saek-01-2', false, 5000);
  h = record(h, 'saek-01-3', true, 500);
  const ids = pickFive(bank, read, h, { now: 5000 + 3 * 864e5 }).map((q) => q.id);
  assert.equal(ids.length, 5);
  assert.equal(ids[0], 'saek-01-2');
  assert.deepEqual(ids.slice(1, 4), ['saek-01-4', 'saek-01-5', 'saek-01-6']);
  assert.equal(ids[4], 'saek-01-7');
});
test('when all were asked, the one asked longest ago comes first', () => {
  const read = new Set(['saek-01-1', 'saek-01-2']);
  let h = record({}, 'saek-01-1', true, 1000);
  h = record(h, 'saek-01-2', true, 500);
  assert.equal(pickFive(bank, read, h, { now: 9000 })[0].id, 'saek-01-2');
});
test('a wrong answer from today waits a few days', () => {
  const read = new Set(['saek-01-1', 'saek-01-2']);
  const h = record({}, 'saek-01-1', false, 1000);
  assert.equal(pickFive(bank, read, h, { now: 2000 })[0].id, 'saek-01-2');
  assert.equal(pickFive(bank, read, h, { now: 1000 + 2 * 864e5 })[0].id, 'saek-01-1');
});

test('a recent mistake stays out even if fewer than five are available', () => {
  const h = record({}, bank[0].id, false, 1000);
  assert.deepEqual(pickFive(bank, new Set([bank[0].id]), h, {now:2000}), []);
});
test('a graded mistake becomes due without requiring a separate read flag', () => {
  const h = record({}, bank[0].id, false, 1000);
  assert.deepEqual(pickFive(bank, new Set(), h, {now:1000+2*864e5}), [bank[0]]);
  assert.deepEqual(pickFive(bank, new Set(), record(h, bank[0].id, true)), []);
});

const load = name => JSON.parse(readFileSync(new URL('../../content/saek/' + name + '.json', import.meta.url), 'utf8'));
const publicBank = new URL('../../saek-exams-bank.json', import.meta.url);
const questions = (existsSync(publicBank) ? JSON.parse(readFileSync(publicBank,'utf8')) : load('exam-bank')).items;
const reviews = load('review-questions');
const choices = load('exam-mcq');

test('due mistakes rotate prompts, including misses on the second prompt, and resume the saved version', () => {
  const q = questions[0];
  const h = record({}, q.id, false, 1000);
  const due = 1000 + 2 * 864e5;
  assert.equal(pickFive([q], new Set(), h, {now:due - 1}).length, 0);
  const [picked] = pickFive([q], new Set(), h, {now:due});
  const retry = reviewQuestion(picked, reviews, h);
  assert.notEqual(retry.question, q.question);
  assert.equal(retry.id, q.id);
  assert.equal(retry.href, q.href);
  const again = record(h, q.id, false, due, retry.retry);
  assert.equal(reviewQuestion(q, reviews, again), q);
  assert.deepEqual(reviewQuestion(q, reviews, again, true), retry);
  assert.equal(reviewQuestion(q, reviews, h, false), q);
  assert.equal(reviewQuestion(q, reviews, record(h, q.id, true, due, true)), q);
  assert.equal(reviewQuestion(q, {}, h), q);
  assert.ok(optionFeedback(q, {}, {right:false}).includes(q.answer));
});

test('each alternate prompt has feedback bound to all four actual choices in any shuffled order', () => {
  const covered = questions.filter(q => ['01','02','03','04','05','06','07','08','09','10','11','12','13','14','15','16','17','18','19','20'].includes(q.courseId));
  for (const q of covered) assert.ok(reviews[q.id], q.id);
  for (const [id, review] of Object.entries(reviews)) {
    const q = questions.find(row => row.id === id);
    assert.ok(q, id);
    assert.notEqual(review.question, q.question);
    assert.equal(Object.keys(review.reasons).length, 4);
    for (const seed of ['1','2','3','4']) {
      const options = buildOptions(q, choices, seed);
      assert.equal(options.length, 4);
      for (const o of options) {
        const reason = review.reasons[o.text];
        assert.ok(reason?.trim().length > 15, id);
        assert.equal(optionFeedback(q, reviews, o), (o.right ? 'Σωστά. ' : 'Σκέψου ξανά. ') + reason);
      }
    }
  }
});

test('another round excludes the previous prompts and never brings a fresh mistake forward',()=>{
 const ids=new Set(bank.map(q=>q.id));
 const history=record({},bank[7].id,false,1000);
 const exclude=new Set(pickFive(bank,ids,history,{now:2000}).map(q=>q.id));
 assert.deepEqual(pickFive(bank,ids,history,{now:2000,exclude}),bank.slice(5,7));
 assert.deepEqual(pickFive(bank.slice(0,5),ids,history,{exclude}),[]);
});
test('due mistakes outrank even a decades-old success',()=>{
 const ids=new Set(bank.map(q=>q.id));
 const history=record(record({},bank[0].id,true,1),bank[1].id,false,2);
 assert.deepEqual(pickFive(bank,ids,history,{now:3e12,count:2}),bank.slice(1,3));
});
test('resume only a recent, coherent round including the current answer',()=>{
 const s={at:100,ids:['a','b'],seed:'1',index:0,right:0};
 assert.ok(validRound(s,100));
 assert.ok(validRound({...s,right:1,answer:{choice:2}},101));
 assert.ok(validRound({...s,answer:{revealed:true}},101));
 for(const patch of [{at:undefined},{at:102},{ids:['a','a']},{ids:[]},{right:1},{index:0.5},{index:2},{answer:{choice:-1}},{retries:[true]}])
  assert.equal(validRound({...s,...patch},101),false);
 assert.equal(validRound(s,100+12*36e5+1),false);
});

import {withSelfChecks} from './pentalepto.mjs';
test('two misses in the same chapter have independent schedules and do not replace the graded question',()=>{
 const chapter={id:'saek-10-7',href:'saek-course-10.html#lesson-7'};
 const a=chapter.id+'-check-1',b=chapter.id+'-check-6';
 const day=86400000;
 const h={[a]:{at:0,ok:false},[b]:{at:day,ok:false},[chapter.id]:{at:2*day,ok:false},
  'saek-10-7-check-7':{},'saek-99-9-check-2':{},'../check-1':{}};
 const questions=withSelfChecks([chapter],h);
 assert.equal(questions.length,3);
 assert.deepEqual(questions.slice(1).map(q=>q.check),[1,6]);
 assert.ok(questions.every(q=>q.href===chapter.href));
 const ids=(history,now)=>pickFive(questions,new Set(),history,{now}).map(q=>q.id);
 assert.deepEqual(ids(h,2*day-1),[]);
 assert.deepEqual(ids(h,2*day),[a]);
 assert.deepEqual(ids(h,3*day),[a,b]);
 const updated=record(h,a,true,3*day,true);
 assert.deepEqual(ids(updated,4*day),[b,chapter.id]);
 assert.ok(withSelfChecks([chapter],updated).some(q=>q.id===a));
});

test('reading order is local, skips invalid dates and leaves the retry window intact', () => {
  const entries = [90, 40, 110, -1].map((at,i) =>
    ['ekab.review.readAt.v1.01.' + (i+1), JSON.stringify({at, context:'current'})]);
  entries.push(['ekab.review.readAt.v1.01.5','{'],['ekab.review.readAt.v1.01.6','{"at":5,"context":"previous"}']);
  const dates = readingDates(entries, 'current', 100);
  assert.deepEqual([...dates], [['saek-01-1',90],['saek-01-2',40]]);
  const read = new Set(bank.slice(0,3).map(q=>q.id));
  const order = history => pickFive(bank, read, history, {dates, now:3*864e5}).map(q=>q.id);
  assert.deepEqual(order({}), ['saek-01-3','saek-01-2','saek-01-1']);
  assert.deepEqual(order({'saek-01-1':{ok:false,at:1},'saek-01-2':{ok:false,at:2*864e5}}), ['saek-01-1','saek-01-3']);
});

test('home shows a resumable round only when its questions still exist',()=>{
 const live={at:100,ids:['saek-01-1','saek-01-2'],index:1,right:1,seed:'a'};
 const status=(row,now=200)=>reviewStatus(bank,new Set(),{},row,now);
 assert.equal(status(live).text,'Συνέχισε · 2 από 2');
 assert.equal(status({...live,ids:['saek-01-1','unknown']}).text,'Μετά τη μελέτη');
 assert.equal(status(live,101+12*36e5).text,'Μετά τη μελέτη');
});
test('home and review agree at the exact retry boundary, including self-checks',()=>{
 const history={'saek-01-1-check-3':{at:100,ok:false},'saek-01-2':{at:200,ok:false}};
 const due=100+2*864e5;
 const status=now=>reviewStatus(bank,new Set(),history,null,now);
 assert.equal(status(due-1).refresh,due);
 assert.equal(status(due).text,'1 ερώτηση');
 assert.equal(status(due+100).text,'2 ερωτήσεις');
 assert.equal(status(due+100).refresh,null);
});

test('a live review and its home label require the current study context',()=>{
 const live={at:100,ids:['saek-01-1'],index:0,right:0,seed:'a',context:'first'};
 assert.equal(validRound(live,101,'first'),true);
 assert.equal(validRound(live,101,'second'),false);
 assert.equal(validRound(live,101),false);
 assert.equal(reviewStatus(bank,new Set(),{},live,101,'second').text,'Μετά τη μελέτη');
 assert.equal(reviewStatus(bank,new Set(),{},live,101,'first').text,'Συνέχισε · 1 από 1');
});

test('critique keeps a single correct choice and its explanation regardless of proposal',()=>{
 const original=[{text:'A',right:false,feedback:'why A'},{text:'B',right:true,feedback:'why B'},{text:'C',right:false,feedback:'why C'}];
 for(const roll of [0,0.51,0.99]){
  const {proposal,options}=critique(original,()=>roll);
  assert.equal(proposal,roll===0?'B':'C');
  assert.equal(options.filter(o=>o.right).length,1);
  assert.equal(options[1].feedback,'why B');
  assert.equal(options[1].text,roll===0?'Κρατώ την απάντηση':'Αλλάζω σε «B»');
  assert.match(options[0].feedback,/why A.*B/);
  assert.equal(original[0].text,'A');
 }
});

test('each 10/7 retry uses a distinct case only for the matching lesson question', () => {
  const page = readFileSync(new URL('../../pages/source/saek/saek-course-10.html', import.meta.url), 'utf8');
  const lesson = page.split('id="lesson-7"')[1].split('id="lesson-8"')[0];
  const checks = lesson.split('class="ls-check"').slice(1);
  assert.equal(checks.length, 6);
  const variants = checks.map((check, index) => {
    const original = check.match(/<summary[^>]*>\d+\.\s*([^<]+)/)[1];
    const id = 'saek-10-7-check-' + (index + 1);
    const prompt = retryPrompt(id, original);
    assert.notEqual(prompt, original);
    assert.equal(retryPrompt(id, 'changed'), 'changed');
    assert.equal(retryPrompt('saek-10-8-check-1', original), original);
    return prompt;
  });
  assert.equal(new Set(variants).size, 6);
});
