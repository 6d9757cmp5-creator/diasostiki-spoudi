import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { internationalLocation, internationalParts } from './international-parts.mjs';
import { globalPoints, globalPassagePoints } from './global-points.mjs';
import { fixedLocation } from './fixed-points.mjs';
import { projectReport } from './report-fields.mjs';

const page = 'global-standard.html';
const bank = JSON.parse(readFileSync(new URL('../../global-standard/global-standard.json',import.meta.url)));
const questions = [...bank.levels.flatMap(v=>v.lessons.flatMap(l=>l.quiz)), ...bank.exams.flatMap(e=>e.questions)];
const vitalCodes = {hr:'HR', bp:'BP', rr:'RR', spo2:'OX', etco2:'ET', temp:'TC', gcs:'GC'};

test('international field IDs resolve to the original public question with no collisions', () => {
  const known = new Set([...globalPoints(), ...globalPassagePoints()]);
  const submitted = new Set(internationalParts());
  for (const q of questions) {
    const prompt = 'G-' + q.id;
    assert.ok(known.has(prompt));
    function expect(code) {
      const id = prompt + '-' + code;
      assert.ok(id.length <= 18 && !known.has(id),id);
      assert.ok(submitted.delete(id),id);
      assert.deepEqual(fixedLocation(id), {page,id,prompt,international:true,href:page+'?review='+id});
      const data = {category:'content',page,question:id};
      known.add(id);
      assert.ok(projectReport(data,known)?.body.includes('`'+page+'?review='+id+'`'));
      assert.equal(projectReport({...data,page:'theory.html'},known),null);
      for(const field of ['answer','lesson','paragraph','name','score','text']) {
        assert.equal(projectReport({...data,[field]:1},known),null);
      }
    }
    const ctx = q.ctx || {};
    if(ctx.chief)expect('CH');
    if(ctx.ageSex)expect('AG');
    if(ctx.ecg)expect('EC');
    if(typeof ctx.vitals==='string')expect('VT');
    else for(const [key,value] of Object.entries(ctx.vitals || {})) {
      if(value)expect(vitalCodes[key]);
    }
    if(q.formula)expect('FM');
    if(q.type==='open'){
      if(q.model)expect('MD');
      q.critical.forEach((_,i)=>expect('C'+(i+1)));
    }else if(q.type==='calc'){
      if(q.solution)expect('SL');
    }else if(q.why)expect('WH');
  }
  assert.equal(submitted.size,0);
  assert.equal(internationalLocation('G-L1-01-Q1-unknown'),undefined);
  assert.equal(internationalLocation('G-L1-01-Q1'),undefined);
});
