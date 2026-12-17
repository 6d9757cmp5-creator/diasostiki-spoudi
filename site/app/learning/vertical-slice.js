const KEY = 'ekab.learning.vertical-slice.v1';
const state = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const save = value => { localStorage.setItem(KEY, JSON.stringify(value)); window.dispatchEvent(new Event('ekab:vertical-slice-changed')); };
const routes = [
  { id: 'saek', title: 'ΣΑΕΚ', description: 'Κάλυψη της επιλεγμένης ύλης και επόμενη μικρή μονάδα.', href: 'study.html?type=saek', status: 'available', label: 'Κύρια διαδρομή' },
  { id: 'eoppep', title: 'Προετοιμασία ΕΟΠΠΕΠ', description: 'Διαμορφωτική εξάσκηση με σαφή όρια και έκδοση.', href: 'eoppep.html', status: 'available', label: 'Διαμορφωτική προετοιμασία' },
  { id: 'seminars', title: 'Σεμινάρια', description: 'Ανεξάρτητα outcomes, συμμετοχή και προσωπικό portfolio.', href: 'seminar-prep.html?section=study', status: 'available', label: 'Προαιρετική διαδρομή' },
  { id: 'international', title: 'Διεθνές πρότυπο', description: 'Αντιστοίχιση μόνο με ονομασμένο πρότυπο και έκδοση.', href: 'global-standard.html', status: 'locked', label: 'Δεν είναι διαθέσιμο ακόμη' }
];
function render() {
  const root = document.querySelector('[data-vertical-slice]'); if (!root) return;
  const current = state();
  root.querySelector('[data-sync-state]').textContent = navigator.onLine ? (current.savedAt ? 'Αποθηκεύτηκε στη συσκευή' : 'Έτοιμο για αποθήκευση') : 'Εκτός σύνδεσης';
  root.querySelector('[data-sync-state]').dataset.state = navigator.onLine ? 'saved' : 'offline';
  root.querySelector('[data-sync-state]').setAttribute('aria-label', navigator.onLine ? 'Κατάσταση αποθήκευσης: στη συσκευή' : 'Κατάσταση σύνδεσης: εκτός σύνδεσης');
  root.querySelector('[data-diagnostic-start]').hidden = !!current.diagnosticStarted;
  root.querySelector('[data-diagnostic]').hidden = !current.diagnosticStarted || !!current.planReady;
  root.querySelector('[data-plan]').hidden = !current.planReady;
  if (current.diagnosticStarted && !current.planReady) root.querySelector('[data-choice]').focus({ preventScroll: true });
}
function startDiagnostic() { const current = state(); save({ ...current, diagnosticStarted: true, projectionId: 'saek', startedAt: current.startedAt || new Date().toISOString() }); render(); }
function finishDiagnostic(event) { event.preventDefault(); const choice = new FormData(event.currentTarget).get('choice'); if (!choice) return; const current = state(); save({ ...current, diagnosticAnswer: choice, planReady: true, savedAt: new Date().toISOString() }); render(); }
function init() {
  const root = document.querySelector('[data-vertical-slice]'); if (!root) return;
  root.querySelector('[data-diagnostic-start]').addEventListener('click', startDiagnostic);
  root.querySelector('[data-diagnostic-form]').addEventListener('submit', finishDiagnostic);
  root.querySelectorAll('[data-route-id]').forEach(card => card.addEventListener('click', event => { const route = routes.find(item => item.id === card.dataset.routeId); if (route?.status === 'locked') { event.preventDefault(); } }));
  addEventListener('online', render); addEventListener('offline', render); addEventListener('ekab:vertical-slice-changed', render); render();
}
init();
