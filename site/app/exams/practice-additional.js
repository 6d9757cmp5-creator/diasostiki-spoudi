/* Supplementary questions in the existing exam sequence; official progress stays separate. */
(() => {
  const key = 'ekab-verified-stats-v1';
  const node = (tag, text) => { const n = document.createElement(tag); if (text != null) n.textContent = text; return n; };
  window.EkabAdditionalQuestion = function (question, position, total, advance, review = {}) {
    const study = document.getElementById('study'); study.dataset.supplementary = 'true';
    let panel = document.getElementById('supplementaryPanel');
    if (!panel) { panel = node('div'); panel.id = 'supplementaryPanel'; study.append(panel); }
    panel.hidden = false; panel.replaceChildren(node('p', 'Συμπληρωματική άσκηση · εκτός των 314 επίσημων · ' + position + '/' + total),
      node('h2', question.question));
    const title = panel.querySelector('h2');
    title.dataset.reportQuestion = question.id;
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
    title.after(report);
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
      feedback.append(node('strong', correct ? 'Σωστό.' : 'Λάθος.'), node('p', question.explanation));
      if (typeof question.source === 'string' && question.source.startsWith('https://')) {
        // The supplementary panel replaces the regular reader, including its bibliography.
        const details = node('details');
        details.className = 'compact-sources';
        const link = node('a', new URL(question.source).hostname);
        link.href = question.source;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        details.append(node('summary', 'Πηγή συμπληρωματικής άσκησης'), link);
        panel.append(details);
      }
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
    if (Number.isInteger(review.selected) && review.selected >= 0 && review.selected < question.options.length) {
      reveal(review.selected, true);
    }
  };
})();
