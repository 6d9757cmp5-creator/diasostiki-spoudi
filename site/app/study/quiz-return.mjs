import { quizReview } from '../../services/report/question-links.mjs?v=5';
import { revealNote } from './note-return.mjs?v=3';

export function linkedStep(page) {
  const step = quizReview(new URLSearchParams(location.search).get('review'),page);
  return step?.href === page + location.search + location.hash ? step : null;
}

function heading(step) {
  const title = document.createElement(step.page === 'pdf-library.html' ? 'h2' : 'h4');
  title.id = step.id;
  title.textContent = 'Ερώτηση ' + step.number + ' από 3 · ' + step.step;
  return title;
}

export function showTopicStep(step,card) {
  if (!card || step.href !== 'protocols.html?topic=' + card.dataset.topic + '&review=' + step.id) return;
  const note = document.createElement('aside');
  const title = heading(step);
  title.style.marginBlock = '1em 0.35em';
  const description = document.createElement('span');
  description.textContent = 'Το βήμα αφορά τη δημιουργία ερωτήσεων σε αυτό το θέμα. Η προηγούμενη εκφώνηση ήταν προσωρινή.';
  note.append(title,description);
  card.querySelector('.actions').before(note);
  revealNote(title);
}

export function showPdfStep() {
  const step = linkedStep('pdf-library.html');
  if (!step) return false;
  const box = document.createElement('section');
  box.className = 'panel';
  const title = heading(step);
  const description = document.createElement('p');
  description.textContent = 'Το βήμα αφορά τη δημιουργία ερωτήσεων από PDF. Η προηγούμενη εκφώνηση ήταν προσωρινή. Κανένα αρχείο δεν άνοιξε.';
  const link = document.createElement('a');
  link.className = 'btn compact secondary';
  link.href = 'pdf-library.html';
  link.textContent = 'Στα PDF μου';
  box.append(title,description,link);
  document.getElementById('pdfWorkspace').replaceChildren(box);
  revealNote(title);
  return true;
}
