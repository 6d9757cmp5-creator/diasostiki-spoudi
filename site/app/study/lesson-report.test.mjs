import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { newsPoint, reportSlots } from './lesson-report.js';
import { rememberPoint, nextCorrection, dismissCorrection } from '../../services/report/corrections.mjs';
import { materialHref } from '../../services/report/reason-points.mjs';
import { projectReport } from '../../services/report/report-fields.mjs';

test('a chapter update keeps its own report point when the feed is reordered', () => {
  const {links} = JSON.parse(readFileSync(new URL('../../content/enimerosi/chapter-links.json', import.meta.url), 'utf8'));
  const posts = [...new Set(links.map(row => row.post))].sort();
  assert.deepEqual(posts.map(newsPoint), [92,96,95,93,97,98,94]);
  assert.equal(newsPoint('unknown'),undefined);
  assert.equal(new Set(links.map(row => [row.course,row.lesson,newsPoint(row.post)].join('/'))).size,links.length);
});

test('inserted cases and the passages they displaced never reuse a positional report', () => {
  const ordinary = Array(9).fill(undefined);
  assert.deepEqual(reportSlots(ordinary), [1,2,3,4,5,6,7,8,9]);
  for (const pos of [2,3,4,5]) {
    const parts = ordinary.slice();
    parts.splice(pos, 0, '1', '2');
    const slots = reportSlots(parts);
    assert.deepEqual(slots.slice(0,pos), reportSlots(ordinary).slice(0,pos));
    assert.deepEqual(slots.slice(pos,pos+2), [86,87]);
    assert.deepEqual(slots.slice(pos+2), reportSlots(ordinary).slice(pos).map(n => 110+n));
    assert.equal(new Set(slots).size, slots.length);
  }
});

test('each authored example has two fixed report points and every chapter has one caption', () => {
  const dir = new URL('../../pages/source/saek/', import.meta.url);
  let count = 0, examples = 0;
  for (const file of readdirSync(dir).filter(p => /^saek-course-\d\d\.html$/.test(p))) {
    const source = readFileSync(new URL(file, dir), 'utf8');
    for (const chapter of source.split(/<details[^>]+id="lesson-\d+"/).slice(1)) {
      count++;
      // A single, unambiguous original is required for the copy in the recall exercise.
      const summaries = [...chapter.matchAll(/<p class="lesson-sos">([\s\S]*?)<\/p>/g)];
      assert.equal(summaries.length,1,file);
      const text = summaries[0][1].replace(/<[^>]+>/g,'');
      assert.ok(text && text.trim() === text,file);
      const parts = Array.from(chapter.matchAll(/data-example-part="([^"]+)"/g), m => m[1]);
      if (parts.length) {
        examples++;
        assert.deepEqual(parts, ['1','2']);
      }
      assert.equal(chapter.match(/<figure class="ls-concept"[^>]*>[\s\S]*?<figcaption>/g)?.length, 1, file);
    }
  }
  assert.equal(count,247);
  assert.ok(examples >= 71);
});

test('the 17/9 case, figure, question and answer stay separate from an earlier question receipt', t => {
  const store = new Map();
  const prior = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}});
  t.after(() => { if (prior === undefined) delete globalThis.localStorage; else Object.defineProperty(globalThis,'localStorage',prior); });
  const point = paragraph => ({page:'saek-course-17.html',lesson:9,paragraph,category:'content'});
  const slots = reportSlots([null,null,'1','2',null,null,null,null,null,null,null]);
  const affected = [slots[2],slots[3],slots[5],slots[7],71,72,88,90];
  assert.deepEqual(affected,[86,87,114,116,71,72,88,90]);
  for (let point = 91; point <= 100; point++) affected.push(point);
  const fixes = new Map();
  rememberPoint(point(6), fixes);
  for (const id of affected) {
    assert.ok(projectReport(point(id)).body.includes('**Παράγραφος/ερώτηση:** ' + id));
    rememberPoint(point(id), fixes);
  }
  const old = nextCorrection();
  assert.equal(old.point,'17/9/6');
  dismissCorrection(old);
  assert.equal(nextCorrection(),undefined);
  for (const id of affected) {
    const key = '17/9/' + id;
    fixes.set(key,{revision:1,text:'Δοκιμή ' + id});
    assert.equal(nextCorrection(fixes).point,key);
    dismissCorrection(nextCorrection(fixes),fixes);
    assert.equal(nextCorrection(fixes),undefined);
  }
});

test('report links use the stable public position, including shifted paragraphs and self-checks', () => {
  const page = 'saek-course-17.html';
  const lesson = 9;
  for (const paragraph of [1,2,71,72,80,81,86,87,88,90,93,95,99,100,101,106,113,119,181,182]) {
    const href = page + '?review=material-' + paragraph + '#lesson-9';
    assert.equal(materialHref('17/9/' + paragraph),href);
    const issue = projectReport({category:'content',page,lesson,paragraph});
    assert.ok(issue.body.includes(href));
    assert.equal(issue.body.split('?review=').length,2);
  }
  for (const key of [null,1,{},'00/1/1','01/15/1','01/1/0','17/09/6','17/9/071',
                     '17/9/89','17/9/107','17/9/110','17/9/180','17/9/201','17/9/71?test','17/9/71#lesson-1']) {
    assert.equal(materialHref(key),undefined);
  }
  for (const change of [{page:'saek-course-17.html?test'}, {lesson:14}, {paragraph:'71'}, {paragraph:89}]) {
    const issue = projectReport({category:'content',page,lesson,paragraph:71,...change});
    assert.ok(!issue?.body.includes('?review='));
  }
});

test('worked explanations use two dedicated points outside the original paragraph range', () => {
  const dir = new URL('../../pages/source/saek/', import.meta.url);
  const citedCourses = new Set(['01', '02', '03', '04', '05', '07', '09', '13', '14', '15', '16', '17', '18', '19', '20']);
  let count = 0;
  for (const file of readdirSync(dir).filter(p => /^saek-course-\d\d\.html$/.test(p))) {
    const source = readFileSync(new URL(file, dir), 'utf8');
    const course = file.slice('saek-course-'.length, -'.html'.length);
    const cited = citedCourses.has(course);
    for (const chapter of source.split(/<details[^>]+id="lesson-\d+"/).slice(1)) {
      // Even counting unrelated paragraphs, original positions must stay below 69.
      assert.ok((chapter.match(/<p[ >]/g) || []).length < 69, file);
      const parts = [...chapter.matchAll(/<p data-core-part="(\d+)">([^<]+)<\/p>/g)];
      if (cited || course === '08') count++;
      else if (!parts.length) continue;
      assert.deepEqual(parts.map(m => m[1]), ['1','2'], file);
      const core = chapter.match(/<div class="ls-acs-core">([\s\S]*?)<\/div>/)?.[1];
      assert.ok(core?.includes(parts[0][0] + parts[1][0]), file);
      assert.notEqual(parts[0][2], parts[1][2]);
      if (cited) {
        // Only the first source container is moved into the active chapter's bibliography.
        assert.equal((chapter.match(/<details class="lesson-info" hidden>/g) || []).length, 1, file);
        const notes = chapter.match(/<details class="lesson-info" hidden>([\s\S]*?)<\/details>/)?.[1];
        assert.match(notes, /<li data-core-parts="1 2"><a href="https:\/\/[^"]+"[^>]*>[^<]+ · [^<]+<\/a><\/li>/, file);
      }
    }
  }
  assert.equal(count, 197);
});
