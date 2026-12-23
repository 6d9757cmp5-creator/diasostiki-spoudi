import { isLabPoint } from './lab-points.mjs';

// Each render replaces the previous button. A late import cannot report a different task.
export function labButton(anchor, code, label) {
  const question = 'L-' + code;
  if (anchor.nextElementSibling?.classList.contains('lab-report')) anchor.nextElementSibling.remove();
  if (!isLabPoint(question, location.pathname.split('/').pop())) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'lab-report';
  button.title = 'Αναφορά λάθους';
  button.setAttribute('aria-label', 'Αναφορά λάθους · ' + label);
  button.style.cssText = 'display:block;margin-inline-start:auto;min-width:44px;min-height:44px;padding:8px;color:inherit;background:transparent;border:0;box-shadow:none;cursor:pointer';
  button.innerHTML = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M5 22V4c6-5 9 4 15 0v10c-6 4-9-5-15 0"/></svg>';
  button.addEventListener('click', async () => {
    try {
      const { openReport } = await import('./report.mjs?v=9');
      if (button.isConnected && button.getClientRects().length) openReport(label, { question });
    } catch {
      button.textContent = 'Δοκίμασε ξανά';
    }
  });
  anchor.after(button);
}
