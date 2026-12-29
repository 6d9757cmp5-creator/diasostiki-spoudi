import { pharmaHref } from '../../services/report/question-links.mjs?v=4';
import { attachStudyPoint, snapshot } from '../../app/study/standard-actions.mjs?v=22';
import { takeReturn, revealNote, watchNoteScope } from '../../app/study/note-return.mjs?v=3';

// Read only the published bank. Neither the saved round nor the student's choices
// are needed to identify the question, even for an adaptive set of five.
export function reviewItem(point, quiz, cases) {
  const href = pharmaHref(point);
  if (!href) return;
  const adaptive = point.startsWith('P-');
  const item = (adaptive ? cases : quiz)?.find(q => q.id === point.slice(2));
  if (!item) return;
  return { href, label:adaptive ? 'Κλινική σκέψη · ' + item.topic : 'Αυτοέλεγχος',
    text:adaptive ? item.question : item.q, options:adaptive ? item.options : item.a,
    source:adaptive ? {href:item.sourceUrl, label:item.sourceTitle} : null };
}

// Only the prompt is selectable. The score, feedback and answer controls
// stay outside the note, even when the heading is reused by the next round.
export function practiceActions(heading, point, label, signal) {
  if (signal.aborted || !heading.isConnected || !pharmaHref(point)) return;
  const actionsHost = document.createElement('span');
  heading.after(actionsHost);
  signal.addEventListener('abort', () => {
    actionsHost.remove();
    delete heading.dataset.studyPoint;
  }, {once:true});
  attachStudyPoint(heading,point,label,{section:'Φάρμακα', actionsHost, signal});
}

export function showReview(panel, point, quiz, cases) {
  const item = reviewItem(point, quiz, cases);
  if (!item) return false;
  const title = document.createElement('h2');
  title.textContent = item.label;
  const note = document.createElement('p');
  note.className = 'ph-tip';
  note.textContent = 'Ανάγνωση χωρίς βαθμολογία · Για μελέτη, όχι οδηγίες χορήγησης.';
  const list = document.createElement('ol');
  for (const option of item.options) {
    const li = document.createElement('li');
    li.textContent = option;
    list.append(li);
  }
  panel.prepend(title,note,list);
  if (item.source) window.EkabSourcesFold?.([item.source], 'Πηγές σεναρίων');
  let visit = new AbortController();
  const attach = returning => {
    const row = document.createElement('p');
    row.textContent = item.text;
    list.before(row);
    attachStudyPoint(row,point,item.label,{section:'Φάρμακα', returning, notes:snapshot(), signal:visit.signal});
    return row;
  };
  let row = attach(takeReturn(item.href));
  watchNoteScope(() => {
    if (visit.signal.aborted) return;
    visit.abort();
    visit = new AbortController();
    row.remove();
    row = attach(null);
  });
  panel.addEventListener('pharma:close',() => visit.abort(),{once:true});
  revealNote(row.querySelector('.gs-passage'));
  return true;
}
