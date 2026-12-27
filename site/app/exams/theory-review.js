/* Compact, local review state for a theory run. No free text, model output or links. */
(() => {
  'use strict';
  const verdicts = new Set(['correct', 'partial', 'incorrect', 'uncertain']);
  const contextKey = 'ekab.gs.context.v1';
  const directKey = 'ekab.eoppep.exercise.v1';
  function context() {
    try { return localStorage.getItem(contextKey); } catch { return null; }
  }
  function current(data) {
    const age = Date.now() - data?.at;
    return Number.isFinite(data?.at) && age >= 0 && age < 12 * 36e5 &&
      (!Object.hasOwn(data, 'context') || data.context === context());
  }
  function validChoice(question, index) {
    return Number.isInteger(index) && index >= 0 && index < question.options.length;
  }
  function snapshot(pool, choices, locked, feedback) {
    const rows = [];
    for (const q of pool) {
      if (q.supplementary) {
        const index = choices.get(q.id);
        if (validChoice(q, index)) rows.push([q.id, index]);
      } else if (locked.has(q.id)) {
        const result = feedback.get(q.id);
        if (verdicts.has(result?.verdict)) rows.push([q.id, result.verdict, !!result.criticalError]);
        else rows.push([q.id, 'shown']);
      }
    }
    return rows;
  }
  function restoreWritten(q, value, critical, locked, feedback) {
    if (value === 'shown') {
      locked.add(q.id);
      return;
    }
    if (q.answerStatus !== 'reviewed_educational' || !verdicts.has(value) || typeof critical !== 'boolean') return;
    const verdict = critical && value === 'correct' ? 'uncertain' : value;
    locked.add(q.id);
    feedback.set(q.id, {verdict, criticalError: critical});
  }
  function restore(pool, rows, choices, locked, feedback) {
    if (!Array.isArray(rows) || rows.length > pool.length) return;
    const byId = new Map(pool.map(q => [q.id, q]));
    for (const row of rows) {
      if (!Array.isArray(row)) continue;
      const [id, value, critical] = row;
      const q = byId.get(id);
      if (!q) continue;
      if (q.supplementary) {
        if (validChoice(q, value)) choices.set(id, value);
      } else {
        restoreWritten(q, value, critical, locked, feedback);
      }
    }
  }
  // An exercise opened through search is independent of the saved exam.
  function direct(question) {
    const owner = context();
    let selected;
    try {
      const data = JSON.parse(sessionStorage.getItem(directKey) || 'null');
      const nav = performance.getEntriesByType('navigation')[0]?.type;
      if (['reload', 'back_forward'].includes(nav) && current(data) && data.id === question.id &&
          data.context === owner && validChoice(question, data.index)) selected = data.index;
      else sessionStorage.removeItem(directKey);
    } catch { /* Optional tab storage. */ }
    return {
      selected,
      onAnswer(index) {
        if (context() !== owner || !validChoice(question, index)) return;
        try {
          sessionStorage.setItem(directKey, JSON.stringify({id: question.id, index, at: Date.now(), context: owner}));
        } catch { /* The question still works without storage. */ }
      }
    };
  }
  window.EkabTheoryReview = Object.freeze({context, current, snapshot, restore, direct});
})();
