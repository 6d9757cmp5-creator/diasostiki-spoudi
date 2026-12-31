import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {alternateWording, wordingLocation, wordingPoints} from './reason-points.mjs';
import {fixedLocation} from './fixed-points.mjs';
import {projectReport} from './report-fields.mjs';
import {rememberPoint, nextCorrection, dismissCorrection} from './corrections.mjs';
import {reviewQuestion} from '../study-plan/pentalepto.mjs';
import {retryPrompt, promptEdition} from '../study-plan/self-check-retries.mjs';

const read = path => readFileSync(new URL('../../'+path,import.meta.url),'utf8');
const bank = JSON.parse(read('content/saek/exam-bank.json')).items;
const reviews = JSON.parse(read('content/saek/review-questions.json'));

test('each public variant opens the corresponding wording without an attempt',()=>{
  const keys = new Set(wordingPoints());
  const seen = new Set();
  function verify(id, href, part) {
    const point = alternateWording(id);
    assert.deepEqual(fixedLocation(point.id),point);
    assert.ok(point.id.length<=18 && !seen.has(point.id));
    seen.add(point.id);
    assert.equal(point.href,href.replace('#','?review=word-'+part+'#'));
    const data = {category:'answer',page:point.page,question:point.id};
    assert.ok(projectReport(data,keys).body.includes(point.href));
    assert.equal(projectReport(data,new Set()),null);
    for(const extra of [{page:'pentalepto.html'},{lesson:7},{paragraph:101},{choice:2},{rating:4},{grade:1},{text:'note'}]) {
      assert.equal(projectReport({...data,...extra},keys),null);
    }
  }
  for(const q of bank) {
    assert.notEqual(reviewQuestion(q,reviews,{},true).question,q.question);
    verify(q.id,q.href,'b');
    const data = {category:'answer',page:'pentalepto.html',question:q.id};
    assert.ok(projectReport(data,new Set([q.id])).body.includes(q.href.replace('#','?review=word-a#')));
  }
  const firstVersion = {'01':7,'02':8,'03':5,'04':7,'05':8,'06':3,'07':4,'08':2,'09':6,'10':9,'11':3,'12':10,'13':5,'14':10,'15':11,'16':11,'17':11,'18':11,'19':11,'20':11};
  const prompts = new Set();
  const chapters = total => Array.from({length:total},(_,i)=>i+1);
  for (const [course, numbers] of [['01',chapters(14)],['02',chapters(13)],['03',chapters(10)],['04',chapters(10)],['05',chapters(14)],['06',chapters(10)],['07',chapters(11)],['08',chapters(11)],['09',chapters(11)],['10',chapters(17)],['11',chapters(11)],['12',chapters(12)],['13',chapters(11)],['14',chapters(14)],['15',chapters(13)],['16',chapters(13)],['17',chapters(13)],['18',chapters(13)],['19',chapters(13)],['20',chapters(13)]]) {
    const page = 'saek-course-' + course + '.html';
    const html = read('pages/source/saek/'+page);
    for (const n of numbers) {
      const lesson = html.split('id="lesson-'+n+'"')[1].split('id="lesson-'+(n+1)+'"')[0];
      const checks = [...lesson.matchAll(/class="ls-check"><summary[^>]*>(.*?)<\/summary>/g)];
      assert.equal(checks.length,6);
      for (const [i,check] of checks.entries()) {
        const id = 'saek-'+course+'-'+n+'-check-'+(i+1);
        const original = check[1].replaceAll('&#x27;',"'").replace(/<\/?span\b[^>]*>/g,'').replace(/^\d+\.\s*/,'');
        const next = retryPrompt(id,original);
        assert.notEqual(next,original,id);
        assert.equal(retryPrompt(id,'changed'),'changed');
        assert.equal(retryPrompt(id,original,0),original);
        const introduced = course === '10' && n === 7 ? 1 : firstVersion[course];
        for (let edition = 1; edition <= 11; edition++) {
          const expected = edition >= introduced ? next : original;
          assert.equal(retryPrompt(id,original,edition),expected,id+' in edition '+edition);
        }
        assert.ok(next.length <= 165, id);
        assert.ok(!next.includes('<'), id);
        assert.match(next,/;$/);
        prompts.add(next);
        verify(id,page+'#lesson-'+n,'c'+(i+1));
      }
    }
  }
  assert.equal(prompts.size,1482);
  assert.equal(prompts.size,247 * 6);
  const row = read('docs/upgrade-steps.md').split('\n').find(line => line.startsWith('| R4-14 |'));
  assert.ok(row.includes('Σε ' + prompts.size / 6 + ' κεφάλαια'));
  assert.ok(row.includes('Οι ' + prompts.size.toLocaleString('el-GR') + ' εκφωνήσεις'));
  assert.ok(!row.includes('Στα υπόλοιπα '));
  assert.equal(seen.size,247+prompts.size);
  assert.deepEqual(seen,keys);
  for(const id of ['L-word-09-12-c1','L-word-13-12-c1','L-word-03-11-c1','L-word-06-11-c1','L-word-11-12-c1','L-word-07-12-c1','L-word-08-12-c1','L-word-08-01-c1','L-word-08-1-c0','L-word-10-7-a','L-word-10-07-b','L-word-01-15-b','L-word-10-18-c1','L-word-01-15-c1','L-word-04-11-c1','L-word-02-14-c1','L-word-05-15-c1','L-word-12-13-c1','L-word-14-15-c1','L-word-15-14-c1','L-word-16-14-c1','L-word-17-14-c1','L-word-18-14-c1','L-word-19-14-c1','L-word-20-14-c1','L-word-21-1-c1','L-word-10-7-c7',null,42]) {
    assert.equal(wordingLocation(id),undefined);
  }
});

test('a correction for one wording does not acknowledge the other',t=>{
  const rows = new Map();
  const old = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    setItem:(k,v)=>rows.set(k,v),getItem:k=>rows.get(k),removeItem:k=>rows.delete(k)
  }});
  t.after(()=>{if(old) Object.defineProperty(globalThis,'localStorage',old); else delete globalThis.localStorage;});
  const fixes = new Map();
  const page = 'saek-course-10.html';
  const original = 'saek-10-7';
  const variant = alternateWording(original).id;
  for(const question of [original,variant]) rememberPoint({category:'answer',page,question},fixes);
  assert.equal(nextCorrection(fixes),undefined);
  fixes.set(variant,{revision:1,text:'Δεύτερη διατύπωση'});
  const notice = nextCorrection(fixes);
  assert.equal(notice.point,variant);
  dismissCorrection(notice,fixes);
  assert.equal(nextCorrection(fixes),undefined);
  fixes.set(original,{revision:1,text:'Αρχική εκφώνηση'});
  assert.equal(nextCorrection(fixes).point,original);
});

test('saved rounds keep the wording that was live when they started',()=>{
  assert.equal(promptEdition({}),0);
  assert.equal(promptEdition({newPrompts:false}),0);
  assert.equal(promptEdition({newPrompts:true}),1);
  assert.equal(promptEdition({newPrompts:true,promptEdition:2}),2);
  assert.equal(promptEdition({newPrompts:true,promptEdition:'2'}),1);
  assert.equal(promptEdition({newPrompts:true,promptEdition:3}),3);
  assert.equal(promptEdition({newPrompts:true,promptEdition:4}),4);
  assert.equal(promptEdition({newPrompts:true,promptEdition:5}),5);
  assert.equal(promptEdition({newPrompts:true,promptEdition:6}),6);
  assert.equal(promptEdition({newPrompts:true,promptEdition:7}),7);
  assert.equal(promptEdition({newPrompts:true,promptEdition:8}),8);
  assert.equal(promptEdition({newPrompts:true,promptEdition:9}),9);
  assert.equal(promptEdition({newPrompts:true,promptEdition:10}),10);
  assert.equal(promptEdition({newPrompts:true,promptEdition:11}),11);
  assert.equal(promptEdition({newPrompts:true,promptEdition:12}),1);
  assert.equal(promptEdition({newPrompts:true,promptEdition:2.5}),1);
  assert.equal(promptEdition({newPrompts:false,promptEdition:3}),0);
});
