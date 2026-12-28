/* Supplementary questions in the existing exam sequence; official progress stays separate. */
(() => {
  const key = 'ekab-verified-stats-v1';
  const node = (tag, text) => { const n = document.createElement(tag); if (text != null) n.textContent = text; return n; };
  let reading;
  function showReferences(panel, question) {
    const refs = (question.evidence || []).filter(r => typeof r.url === 'string' && r.url.startsWith('https://'));
    if (question.source?.startsWith('https://') && !refs.some(r => r.url === question.source)) {
      refs.push({url:question.source});
    }
    if (!refs.length) return;
    const details = node('details');
    details.className = 'compact-sources';
    details.append(node('summary', 'Πηγές συμπληρωματικής άσκησης'));
    for (const ref of refs) {
      const row = node('p');
      const link = node('a', ref.title || new URL(ref.url).hostname);
      link.href = ref.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      row.append(link);
      if (ref.location) row.append(node('small', ref.location));
      details.append(row);
    }
    panel.append(details);
  }
  window.EkabAdditionalQuestion = function (question, position, total, advance, review = {}) {
    const study = document.getElementById('study'); study.dataset.supplementary = 'true';
    let panel = document.getElementById('supplementaryPanel');
    if (!panel) { panel = node('div'); panel.id = 'supplementaryPanel'; study.append(panel); }
    panel.hidden = false; panel.replaceChildren(node('p', 'Συμπληρωματική άσκηση · εκτός των 314 επίσημων · ' + position + '/' + total),
      node('h2', question.question));
    const title = panel.querySelector('h2');
    title.id = 'additionalQuestion';
    title.dataset.reportQuestion = question.id;
    reading?.abort();
    reading = new AbortController();
    const {signal} = reading;
    const addNote = passage => {
      void import('./practice-notes.mjs?v=2').then(m => m.practiceNote(question.id, passage, signal)).catch(() => {});
    };
    const report = node('button', 'Λάθος εδώ;');
    report.type = 'button';
    report.id = 'additionalReport';
    report.title = 'Αναφορά λάθους';
    report.className = 'pill-button';
    report.style.minHeight = '44px';
    report.setAttribute('aria-label', 'Αναφορά λάθους για την ερώτηση ' + question.id);
    report.addEventListener('click', async () => {
      try {
        const { openReport } = await import('../../services/report/report.mjs?v=8');
        if (report.isConnected && !panel.hidden && !study.classList.contains('hidden')) {
          delete report.dataset.reportRetry;
          openReport('Συμπληρωματική άσκηση', { question: question.id });
        }
      } catch { report.dataset.reportRetry = '1'; report.textContent = 'Δοκίμασε ξανά'; }
    });
    const tools = node('div');
    tools.className = 'practice-question-tools';
    tools.append(report);
    title.after(tools);
    addNote(title);
    const options = node('div'); options.className = 'supplementary-mixed-options';
    const feedback = node('div'); feedback.setAttribute('aria-live', 'polite');
    let answered = false;
    function reveal(index, restoring) {
      if (answered) return;
      answered = true;
      const correct = index === question.answer;
      if (!restoring) {
        try {
          const stats = JSON.parse(localStorage.getItem(key) || '{}');
          window.EkabAdditionalPractice.record(stats, question.id, correct);
          localStorage.setItem(key, JSON.stringify(stats));
        } catch { feedback.append(node('p', 'Η απάντηση δεν μπόρεσε να αποθηκευτεί.')); }
        review.onAnswer?.(index);
      }
      for (const [i, option] of [...options.children].entries()) {
        option.disabled = true;
        if (i === question.answer) {
          option.classList.add('is-correct');
          option.textContent = 'Σωστή απάντηση: ' + question.options[i];
        } else if (i === index) {
          option.classList.add('is-incorrect');
          option.textContent = 'Η επιλογή σου: ' + question.options[i];
        }
      }
      const explanation = node('p', question.explanation);
      explanation.id = 'additionalExplanation';
      const label = review.explanationOnly ? 'Εξήγηση' : (correct ? 'Σωστό.' : 'Λάθος.');
      feedback.append(node('strong', label), explanation);
      addNote(explanation);
      showReferences(panel, question);
    }
    question.options.forEach((text, index) => {
      const button = node('button', text); button.type = 'button'; button.className = 'btn secondary';
      button.addEventListener('click', () => reveal(index, false));
      options.append(button);
    });
    const next = node('button', 'Επόμενη ερώτηση'); next.type = 'button'; next.className = 'btn'; next.addEventListener('click', () => advance(1));
    const exit = node('button', 'Ρυθμίσεις εξάσκησης'); exit.type = 'button'; exit.className = 'btn secondary';
    exit.addEventListener('click', () => { study.classList.add('hidden'); document.getElementById('setup').classList.remove('hidden'); });
    panel.append(options, feedback, next);
    if (new URLSearchParams(location.search).get('quick') !== '1') panel.append(exit);
    if (review.explanationOnly) {
      // A note opens a read-only explanation, never a new attempt.
      reveal(null, true);
    } else if (Number.isInteger(review.selected) && review.selected >= 0 && review.selected < question.options.length) {
      reveal(review.selected, true);
    }
  };
})();
