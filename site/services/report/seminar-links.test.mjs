import test from 'node:test';
import assert from 'node:assert/strict';
import { seminarPoints } from '../../workers/answer-grader/src/seminar-points.mjs';
import { questionHref } from './question-links.mjs';
import { projectReport } from './report-fields.mjs';
import { rememberPoint, nextCorrection, dismissCorrection } from './corrections.mjs';

const known = new Set(seminarPoints());
const seminar = 'seminar-prep.html';
const algorithm = 'algorithms.html';

test('each seminar report opens the original question or the exact paragraph of its algorithm', () => {
  const links = new Set();
  for (const question of known) {
    const [,course,code] = question.split('-');
    const number = Number(code.slice(1));
    for (const page of [seminar,algorithm]) {
      const href = questionHref(question,page);
      const report = projectReport({question,page,category:'content'},known);
      if (page === algorithm && (code[0] !== 'W' || number % 4 === 0)) {
        assert.equal(href,'');
        assert.equal(report,null);
        continue;
      }
      const params = page === seminar ? 'section=study' : 'step=' + Math.ceil(number / 4);
      assert.equal(href,page + '?' + params + '&review=' + question + '#' + course);
      assert.ok(report.body.includes('`' + href + '`'));
      links.add(href);
    }
    assert.equal(questionHref(question,'index.html'),'');
    assert.equal(questionHref(question),questionHref(question,seminar));
  }
  assert.equal(links.size,624);
});

test('preserve the algorithm context across writes and ignore stale acknowledgements', t => {
  const store = new Map();
  t.after(() => { delete globalThis.localStorage; });
  globalThis.localStorage = {getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  const question = 'S1-als-W47';
  const fixes = new Map([[question,{revision:1,text:'Updated'}]]);
  const save = (page,id=question) => rememberPoint({category:'content',question:id,page},new Map());
  for (const bad of ['S1-bls-M22','S1-ils-P08','S1-als-C00',question+'#x']) {
    assert.equal(questionHref(bad),'');
    save(seminar,bad);
  }
  save(algorithm,'S1-als-W48');
  save('theory.html');
  assert.equal(store.size,0);
  save('/diasostiki-spoudi/'+algorithm);
  save(seminar,'S1-als-C01');
  const current = nextCorrection(fixes);
  assert.equal(current.algorithm,true);
  assert.deepEqual(JSON.parse(store.get('ekab.report.points.v1')),[[question,0,1],['S1-als-C01',0]]);
  save(seminar);
  dismissCorrection(current,fixes);
  assert.deepEqual(nextCorrection(fixes),{point:question,revision:0,text:'Updated'});
  dismissCorrection(nextCorrection(fixes),fixes);
  assert.equal(nextCorrection(fixes),undefined);
});
