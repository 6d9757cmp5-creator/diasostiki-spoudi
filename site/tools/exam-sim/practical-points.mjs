// The same public identifiers are used for the simulation, video and step-by-step reader.
const counts = [6, 7, 6, 6, 6, 6];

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

export function practicalReport(point) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'sim-report';
  button.textContent = button.title = 'Αναφορά λάθους';
  button.setAttribute('aria-label', 'Αναφορά λάθους για το σενάριο ' + point.n);
  button.addEventListener('click', async () => {
    try {
      const {openReport} = await import('../../services/report/report.mjs?v=12');
      if (!button.isConnected) return;
      delete button.dataset.reportRetry;
      openReport('Πρακτική ΕΟΠΠΕΠ · Σενάριο ' + point.n, {question:point.id});
    } catch {
      button.dataset.reportRetry = '1';
      button.textContent = 'Δοκίμασε ξανά';
    }
  });
  return button;
}
