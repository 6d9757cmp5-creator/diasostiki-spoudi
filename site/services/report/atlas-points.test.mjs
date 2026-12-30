import test from 'node:test';
import assert from 'node:assert/strict';
import { atlasPage, atlasPoint, atlasPoints, exercisePage } from './atlas-points.mjs';
import { projectReport } from './report-fields.mjs';

test('each pinned atlas point is unique and belongs only to the 3D page', () => {
  const known = new Set(atlasPoints().filter(code => !code.startsWith('A-v1-')));
  assert.equal(known.size,68);
  for (const question of known) {
    assert.match(question,/^A-[mf]-[0-9]{2}$/);
    const input={category:'answer',page:atlasPage,question};
    assert.ok(projectReport(input,known)?.body.includes('`'+question+'`'));
    for (const page of ['index.html','ui-tools/anatomy-full-atlas.html','mentor-ecg.html']) {
      assert.equal(projectReport({...input,page},known), null);
    }
    assert.equal(projectReport({...input,question:question+'-unknown'},known), null);
    assert.equal(projectReport({...input,answer:'test'},known), null);
  }
  assert.equal(atlasPoint('male','FJ1781'),'A-m-01');
  assert.equal(atlasPoint('female','BP3D_FJ1781'),'A-f-04');
  assert.equal(atlasPoint('female','FJ1781'),undefined);
  assert.equal(atlasPoint('male','unknown'),undefined);
});

test('both atlas entry paths remain distinct from the home page', () => {
  for (const suffix of ['', 'index.html']) {
    assert.equal(exercisePage('/diasostiki-spoudi/ui-tools/anatomy-3d/'+suffix),atlasPage);
  }
  assert.equal(exercisePage('/diasostiki-spoudi/index.html'),'index.html');
  assert.equal(exercisePage('/diasostiki-spoudi/farmaka.html'),'farmaka.html');
});

test('female report codes identify the retained parts after the atlas is compacted', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../../ui-tools/anatomy-3d/exploded/index.html',import.meta.url),'utf8');
  const atlas = JSON.parse(html.split('id="atlas">')[1].split('</script>')[0]);
  const female = {};
  const seen = new Set();
  for (const [index,point] of Object.entries(atlas.points)) {
    assert.ok(atlasPoints().includes(point));
    assert.ok(!seen.has(point));
    seen.add(point);
    if (+index < 100000) assert.ok(atlas.parts[index]);
    else female[point] = atlas.female[+index - 100000]?.[0];
  }
  assert.deepEqual(female,{
    'A-f-01':'Left ovary', 'A-f-02':'Right ovary',
    'A-f-34':'Urethra', 'A-f-11':'Urinary bladder'
  });
  assert.equal(atlasPoint('female','BP3D_FJ3148'),'A-f-34');
  // Historical receipts stay valid, but cannot select unrelated parts.
  for (const code of ['A-f-09','A-f-10']) {
    assert.ok(atlasPoints().includes(code));
    assert.ok(!seen.has(code));
  }
});

test('filtering before or between retained parts preserves their report codes on repeated builds', async () => {
  const { compactFemale } = await import('../../tools/anatomy-3d/exploded/compact-female.mjs');
  const atlas = {
    female:[['Left kidney'],['Urethra'],['kidney capsule'],['Right kidney'],['Urinary bladder']],
    points:{1:'A-m-01',100000:'A-f-09',100001:'A-f-34',100003:'A-f-10',100004:'A-f-11'}
  };
  assert.equal(compactFemale(atlas),2);
  assert.equal(compactFemale(atlas),0);
  assert.deepEqual(atlas.female,[['Urethra'],['kidney capsule'],['Urinary bladder']]);
  assert.deepEqual(atlas.points,{1:'A-m-01',100000:'A-f-34',100002:'A-f-11'});
});
