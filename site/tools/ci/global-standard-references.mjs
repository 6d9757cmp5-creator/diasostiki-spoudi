// Export the public references only. The review notes and quoted passages stay in docs.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const read = path => JSON.parse(readFileSync(new URL('../../' + path, import.meta.url), 'utf8'));
export const target = new URL('../../global-standard/references.json', import.meta.url);
export function createReferences() {
  const sources = read('docs/global-standard-lessons-source-check.json');
  const exams = read('docs/global-standard-source-check-2026-12-10.json');
  const links = [], lookup = new Map(), lessons = {}, questions = {}, groups = [];
  function index({url,section}) {
    if (new URL(url).protocol !== 'https:' || !section?.trim()) throw new Error('Invalid public reference');
    const key = JSON.stringify([url,section]);
    if (!lookup.has(key)) {
      lookup.set(key, links.length);
      links.push([url,section]);
    }
    return lookup.get(key);
  }
  for (const [id,lesson] of Object.entries(sources.lessons)) {
    const units = {};
    for (const unit of lesson.units) {
      if (unit.evidence.length) units[unit.id] = unit.evidence.map(index);
    }
    lessons[id] = units;
  }
  const checks = sources.completedSourceReviews;
  for (const batch of [checks, ...checks.batches]) {
    const byLesson = {};
    for (const key of batch.units) {
      const [lesson,unit] = key.split(':');
      if (!lessons[lesson] || !unit) throw new Error('Unknown reference group');
      (byLesson[lesson] ??= []).push(unit);
    }
    for (const [lesson,units] of Object.entries(byLesson)) {
      groups.push({lesson,units,refs:batch.evidence.map(index)});
    }
  }
  for (const item of exams.items) {
    if (item.evidence.length) questions[item.id] = item.evidence.map(index);
  }
  return {links,lessons,groups,questions};
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  writeFileSync(target, JSON.stringify(createReferences()) + '\n');
}
