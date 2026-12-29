import { seminarPassage } from '../../app/study/seminar-passage.mjs?v=1';
import { exercisePage } from './atlas-points.mjs?v=2';
import { isExercisePoint } from './lab-points.mjs?v=20';
import { isAlgorithmPoint } from './urgent-points.mjs';

// Each render replaces the previous button. A late import cannot report a different task.
export function labButton(anchor, code, label) {
  exerciseButton(anchor, 'L-' + code, label);
}

export function exerciseButton(anchor, question, label) {
  if (anchor.nextElementSibling?.classList.contains('lab-report')) anchor.nextElementSibling.remove();
  const page = exercisePage(location.pathname);
  const passage = (page === 'seminar-prep.html' && !!seminarPassage(question)) ||
    (page === 'algorithms.html' && isAlgorithmPoint(question));
  if (!passage && !isExercisePoint(question, page)) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'lab-report';
  button.title = 'Αναφορά λάθους';
  button.setAttribute('aria-label', 'Αναφορά λάθους · ' + label);
  button.style.cssText = 'display:block;margin-inline-start:auto;min-width:44px;min-height:44px;padding:8px;color:inherit;background:transparent;border:0;box-shadow:none;cursor:pointer';
  button.innerHTML = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M5 22V4c6-5 9 4 15 0v10c-6 4-9-5-15 0"/></svg>';
  button.addEventListener('click', async () => {
    try {
      const { openReport } = await import('./report.mjs?v=35');
      const visible = button.getClientRects().length || (button.closest('.gs-compact') && anchor.getClientRects().length);
      if (button.isConnected && visible) openReport(label, { question, passage });
    } catch {
      button.textContent = 'Δοκίμασε ξανά';
    }
  });
  anchor.after(button);
  return button;
}
