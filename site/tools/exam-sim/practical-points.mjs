// The same public identifiers are used for the simulation, video and step-by-step reader.
import {practicalCounts as counts, practicalStep} from '../../services/report/lab-points.mjs?v=2';

export function practicalPoint(id) {
  const match = /^eoppep-practical-([1-6])$/.exec(id);
  if (!match) return null;
  const n = Number(match[1]);
  return {id, n, steps:counts[n - 1], anchor:'practice-P0' + n,
    href:'practical_exam.html#practice-P0' + n, video:'practical_exam.html#practical-video-' + (n + 2)};
}

export function practicalPoints() {
  return counts.map((_, i) => practicalPoint('eoppep-practical-' + (i + 1)));
}

export function practicalNote(point, index) {
  if (!point || !Number.isInteger(index) || index < 0 || index > point.steps) return null;
  const label = index ? 'Βήμα ' + index : 'Εκφώνηση';
  return {course:'eoppep', lesson:point.id, para:index ? 'step-' + index : 'prompt',
    chapter:'Πρακτική ΕΟΠΠΕΠ · Σενάριο ' + point.n + ' · ' + label};
}

export function practicalReport(point, index = 0) {
  if (!point) return null;
  const question = index === 0 ? point.id : practicalStep(point.n, index);
  if (!question) return null;
  const label = 'Σενάριο ' + point.n + (index ? ' · Βήμα ' + index : '');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'sim-report';
  button.textContent = button.title = 'Αναφορά λάθους';
  button.setAttribute('aria-label', 'Αναφορά λάθους · ' + label);
  button.addEventListener('click', async () => {
    try {
      const {openReport} = await import('../../services/report/report.mjs?v=13');
      if (!button.isConnected) return;
      button.title = 'Αναφορά λάθους';
      openReport('Πρακτική ΕΟΠΠΕΠ · ' + label, {question});
    } catch {
      button.title = 'Δοκίμασε ξανά';
      const msg = document.createElement('span');
      msg.setAttribute('role', 'status');
      msg.textContent = 'Η αναφορά δεν άνοιξε. Δοκίμασε ξανά.';
      button.after(msg);
      setTimeout(() => msg.remove(), 4000);
    }
  });
  return button;
}
