import { seminarTarget } from '../../services/report/seminar-points.mjs';
import { takeReturn, revealNote } from './note-return.mjs?v=3';

// Read only the original bank. No exam session, saved answers or grading.
function describe({kind,index,unit}, course, questions, exam, prompts) {
  if (kind === 'M') {
    const question = [...questions,...exam.written][index];
    return {heading:'Ερώτηση πολλαπλής επιλογής', text:question[0], options:question.slice(1,5)};
  }
  if (kind === 'P') {
    const {title,intro,steps} = exam.scenario;
    const step = steps[index];
    return {heading:title + ' · Βήμα ' + (index + 1), intro, text:step.situation,
      options:step.options.map(option => option[0])};
  }
  const [title,...parts] = course.units[unit - 1];
  if (kind === 'C') return {heading:'Κλινικό σενάριο · ' + title, text:parts[3]};
  return {heading:prompts[index % 4](title), text:parts[index % 4]};
}

export function seminarReview(panel, point, course, questions, exam, prompts, signal) {
  const target = seminarTarget(point);
  if (!target || target.course !== course.id || signal.aborted) return false;
  const {heading,intro,text,options} = describe(target,course,questions,exam,prompts);
  const append = (tag,content) => {
    const node = document.createElement(tag);
    node.textContent = content;
    panel.append(node);
    return node;
  };
  append('p','Ανάγνωση χωρίς βαθμολογία').className = 'eyebrow';
  const title = append('h3',heading);
  if (intro) append('p',intro);
  const row = append('p',text);
  if (options) {
    // The bank order can disclose the key. Sort a copy without correct-answer flags.
    const list = append('ul','');
    for (const option of options.sort((a,b) => a.localeCompare(b,'el'))) {
      const item = document.createElement('li');
      item.textContent = option;
      list.append(item);
    }
  }
  const link = append('a',target.unit ? 'Μελέτη θεματικής ' + target.unit : 'Μελέτη σεμιναρίου');
  link.className = 'link-inline';
  link.href = 'seminar-prep.html?section=study' + (target.unit ? '&unit=' + target.unit : '') + '#' + course.id;
  const returning = takeReturn(target.href);
  const {kind,index} = target;
  if (kind === 'W') window.EkabSeminarExamUI.promptTools(title,course.id,kind,index,signal,false,returning);
  window.EkabSeminarExamUI.promptTools(row,course.id,kind,index,signal,kind === 'W',returning);
  revealNote(kind === 'W' ? title : row);
  return true;
}
