import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { atlasCode, atlasPage, atlasPoints, atlasReview } from './atlas-points.mjs';
import { questionHref } from './question-links.mjs';
import { projectReport } from './report-fields.mjs';
import { reportLocation } from './report.mjs';
import { catalogue, output, viewer } from '../../tools/anatomy-3d/exploded/build-review-labels.mjs';

const html = readFileSync(viewer,'utf8');
const {labels,stamp,identity} = catalogue(html);
const known = new Set(atlasPoints());
const report = question => projectReport({category:'answer',page:atlasPage,question},known);

test('edition 1 pins the displayed meshes, organs, lobes and Greek fallback names', () => {
  assert.equal(stamp,'5d2339c68205462438e78c3fed72df2f3a92c4da3d446ff76d3aff22f6e74208');
  assert.deepEqual(labels,JSON.parse(readFileSync(output,'utf8')));
  const {points} = JSON.parse(html.split('id="atlas">')[1].split('</script>')[0]);
  for (const [index,id] of Object.entries(points)) assert.equal(atlasCode(Number(index)),id);
  assert.equal(identity.length,2812);
  assert.equal(new Set(identity.map(([key]) => atlasCode(key))).size,2812);
  assert.equal(known.size,2812+30);
});

test('each report opens its own structure and reveals no answer in the sheet', () => {
  for (const [key] of identity) {
    const id = atlasCode(key);
    const href = atlasPage+'?review='+id;
    assert.ok(known.has(id));
    assert.deepEqual(atlasReview(id),{key});
    assert.equal(questionHref(id),href);
    assert.equal(questionHref(id,atlasPage),href);
    assert.equal(questionHref(id,'index.html'),'');
    assert.equal(reportLocation('Ανατομία','Εξάσκηση',id),'Ανατομία · Εξάσκηση');
    const ticket = report(id);
    assert.ok(ticket.body.includes('`'+href+'`'));
    assert.equal(projectReport({category:'answer',question:id,page:'index.html'},known),null);
  }
});

test('historical models are marked as equivalents or require an explicit choice', () => {
  const aliases = [...known].filter(id => atlasReview(id).equivalent);
  assert.equal(aliases.length,28);
  assert.equal(labels[atlasReview('A-f-03').key],'Τραχεία');
  for (const id of aliases) {
    assert.ok(labels[atlasReview(id).key]);
    assert.ok(report(id).body.includes(questionHref(id)));
  }
  assert.deepEqual(atlasReview('A-f-09'),{choices:[1786,100149]});
  assert.deepEqual(atlasReview('A-f-10'),{choices:[1788,100150]});
  for (const id of ['A-f-09','A-f-10']) {
    assert.ok(report(id).body.includes(atlasPage+'?review='+id));
    assert.equal(atlasReview(id).key,undefined);
  }
});

test('invalid, duplicate, reserved and padded alternatives never form links', () => {
  for (const id of ['A-v1-0000','A-v1-0811','A-v1-0700','A-v1-2819','A-v1-1','A-v1-0001#','A-v1-0001&answer=1','A-f-35','A-m-01/','A-v2-0001']) {
    assert.equal(atlasReview(id),undefined);
    assert.equal(questionHref(id),'');
    assert.equal(report(id),null);
  }
  for (const key of [null,undefined,'0',-1,0.5,810,2604,100151,'skin','lungs20','__proto__',{}]) {
    assert.equal(atlasCode(key),'');
  }
});

test('whole liver and its ten separate parts keep different viewer keys', () => {
  const keys = ['liver', ...Array.from({length:10},(_,i) => 'liver'+i)];
  const ids = keys.map(atlasCode);
  assert.equal(new Set(ids).size,keys.length);
  assert.equal(ids[0],'A-v1-2771');
  for (const [i,id] of ids.entries()) {
    assert.equal(atlasReview(id).key,keys[i]);
    assert.ok(labels[keys[i]]);
    assert.ok(questionHref(id).endsWith('?review='+id));
  }
});

test('paired lesson targets include both sides and preserve individual report links', () => {
  const {parts} = JSON.parse(html.split('id="atlas">')[1].split('</script>')[0]);
  const targets = html.split('if(lessonHref){')[1].split('const targets={')[1].split('};')[0];
  const expected = {kidneys:'kidney', femora:'femur', humeri:'humerus', ribs:'rib'};
  for (const [focus,noun] of Object.entries(expected)) {
    const row = targets.split('\n').find(line => line.trim().startsWith(focus+':'));
    const match = new RegExp(row.match(/\/([^/]+)\/i/)[1], 'i');
    const names = new Set();
    for (const [key,[name]] of parts.entries()) {
      if (!match.test(name)) continue;
      assert.ok(name.endsWith(' '+noun));
      assert.ok(!names.has(name));
      names.add(name);
      assert.equal(atlasReview(atlasCode(key)).key,key);
    }
    const count = focus === 'ribs' ? 12 : 1;
    assert.equal(names.size,count*2);
    const side = prefix => [...names].filter(n => n.startsWith(prefix)).map(n => n.slice(prefix.length)).sort();
    assert.equal(side('Left ').length,count);
    assert.deepEqual(side('Left '),side('Right '));
  }
});
