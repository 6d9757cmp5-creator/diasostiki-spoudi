import test from 'node:test';
import assert from 'node:assert/strict';
import { atlasPage, atlasPoint, atlasPoints, exercisePage } from './atlas-points.mjs';
import { projectReport } from './report-fields.mjs';

test('each pinned atlas point is unique and belongs only to the 3D page', () => {
  const known = new Set(atlasPoints());
  assert.equal(known.size,67);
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
