import test from 'node:test';
import assert from 'node:assert/strict';
import {projectReport,telegramReportInput} from '../../services/report/report-fields.mjs';

for (const page of ['pdf-library.html','protocols.html']) {
 test('generated quiz reports have no private payload on '+page,()=>{
  const input={page,category:'generated'};
  const issue=projectReport(input);
  assert.ok(issue.body.includes(page));
  assert.match(issue.title,/τεχνητής νοημοσύνης/);
  for(const key of ['lesson','question','paragraph','text','title','answer','rating','week','filename']){
   assert.equal(projectReport({...input,[key]:'private'}),null);
  }
  assert.equal(telegramReportInput('generated '+page),null);
  assert.equal(projectReport({...input,page:'index.html'}),null);
 });
}
