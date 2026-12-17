const KEY = 'ekab.learning.lesson.v1.saek.unit-01';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const write = value => { localStorage.setItem(KEY, JSON.stringify(value)); window.dispatchEvent(new Event('ekab:progress-changed')); };
const paint = () => {
  const root = document.querySelector('[data-lesson-flow]'); if (!root) return;
  const state = read();
  root.querySelector('[data-sync]').textContent = navigator.onLine ? (state.savedAt ? 'Αποθηκεύτηκε στη συσκευή' : 'Έτοιμο για αποθήκευση') : 'Εκτός σύνδεσης · το πρόχειρο παραμένει στη συσκευή';
  root.querySelector('[data-feedback]').hidden = !state.submitted;
  root.querySelector('[data-feedback]').classList.toggle('is-wrong', state.answer !== 'sequence');
  root.querySelector('[data-feedback-text]').textContent = !state.submitted ? '' : state.answer === 'sequence' ? 'Σωστά. Η σειρά είναι το βασικό αντικείμενο του ελέγχου αυτής της δοκιμαστικής μονάδας.' : 'Χρειάζεται επανάληψη. Δες ξανά το παράδειγμα και δοκίμασε χωρίς να διαγραφεί η προσπάθεια.';
  root.querySelector('[data-next]').hidden = !state.submitted;
  root.querySelector('[data-progress]').textContent = state.submitted && state.answer === 'sequence' ? '1 από 1 έλεγχος ολοκληρώθηκε' : '0 από 1 έλεγχος ολοκληρώθηκε';
};
const init = () => {
  const root = document.querySelector('[data-lesson-flow]'); if (!root) return;
  root.querySelector('[data-check]').addEventListener('submit', event => { event.preventDefault(); const answer = new FormData(event.currentTarget).get('answer'); if (!answer) return; write({ ...read(), answer, submitted: true, submittedAt: new Date().toISOString(), savedAt: new Date().toISOString() }); paint(); root.querySelector('[data-feedback]').focus(); });
  root.querySelector('[data-retry]').addEventListener('click', () => { const current = read(); write({ ...current, submitted: false, answer: null }); paint(); root.querySelector('[data-answer]').focus(); });
  addEventListener('online', paint); addEventListener('offline', paint); addEventListener('ekab:progress-changed', paint); paint();
};
init();
