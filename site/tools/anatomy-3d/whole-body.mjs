/**
 * «Ολόκληρο σώμα» της σελίδας 3D Ανατομία. Η προβολή είναι το exploded/index.html και ανοίγει σε πλαίσιο μέσα στη
 * σελίδα, ώστε να μένουν η πάνω μπάρα, το μενού και η κάτω μπάρα της εφαρμογής. Χωρίς 3D (ή σε ελαφριά λειτουργία)
 * εμφανίζονται οι εικόνες 2D. Δεν αποθηκεύει και δεν στέλνει τίποτα.
 */
const base = document.getElementById('base-anatomy');
const params = new URLSearchParams(location.search);

/* σύνδεσμος επιστροφής στο μάθημα: μόνο γνωστές τιμές */
const from = params.get('from') || '', chapter = params.get('chapter') || '';
if (/^(0[1-9]|1\d|20)$/.test(from) && /^([1-9]|1\d|2\d)$/.test(chapter)) {
  const back = document.getElementById('chapterReturn');
  back.href = `../../saek-course-${from}.html#lesson-${chapter}`;
  back.hidden = false;
}

let frame = document.getElementById('whole-body');

async function pictures(lite) {
  frame?.remove();
  frame = null;
  document.documentElement.classList.remove('anatomy-full');
  try {
    (await import('./fallback-2d.mjs?v=3')).showFallback(base, lite);
  } catch {
    const note = document.createElement('p');
    note.setAttribute('role', 'alert');
    note.textContent = 'Δεν φορτώθηκε η ανατομία. Έλεγξε τη σύνδεσή σου και ανανέωσε τη σελίδα.';
    base.append(note);
  }
}

/* το πλαίσιο γεμίζει τον χώρο ως την κάτω μπάρα */
function fit() {
  if (!frame || base.hidden || frame.classList.contains('whole-body-full')) return;
  const bar = document.querySelector('.b-tabbar');
  const under = bar && bar.getClientRects().length ? Math.max(0, innerHeight - bar.getBoundingClientRect().top) : 0;
  const top = frame.getBoundingClientRect().top + scrollY;
  // όρθια οθόνη: ως την μπάρα· χαμηλή (πλαγιαστό κινητό): όλη η οθόνη, με κύλιση της σελίδας
  const height = Math.round(innerHeight >= 600 ? Math.max(380, innerHeight - top - under - 8) : Math.max(320, innerHeight - 64 - under));
  if (Math.abs(height - frame.offsetHeight) > 1) frame.style.height = height + 'px';
}

let started = false;
async function start() {
  if (started || base.hidden) return;
  started = true;
  let lite = false;
  try { lite = (await import('../../app/ui/lite-mode.mjs')).liteOn(); } catch { /* χωρίς τη ρύθμιση, κανονική προβολή */ }
  if (lite) return pictures(true);
  if (!document.createElement('canvas').getContext('webgl2')) return pictures(false);
  frame.addEventListener('load', () => { if (frame && !frame.contentWindow.__booted) void pictures(false); });
  frame.src = 'exploded/index.html';
  fit();
  // από κουμπί μαθήματος: κατευθείαν στο σώμα, χωρίς να περνά πρώτα τις οδηγίες
  if (from && chapter) frame.scrollIntoView({ block: 'start', behavior: 'instant' });
}

/* από την προβολή: τι έχει επιλεγεί (για τον Μέντορα), αποτυχία 3D, αναφορά λάθους στην εξάσκηση */
addEventListener('message', event => {
  if (!frame || event.origin !== location.origin || event.source !== frame.contentWindow) return;
  const message = event.data?.ekabAnatomy;
  if (!message) return;
  if ('name' in message) {
    const name = String(message.name).slice(0, 120);
    document.getElementById('selectedName').textContent = name;
    document.getElementById('selectedBanner').hidden = !name;
  }
  if ('full' in message) {
    // «μόνο το σώμα»: το πλαίσιο καλύπτει την οθόνη της εφαρμογής, χωρίς νέο παράθυρο
    const full = message.full === true;
    frame.classList.toggle('whole-body-full', full);
    document.documentElement.classList.toggle('anatomy-full', full);
    fit();
  }
  if (message.failed) void pictures(false);
  if (message.report) {
    import('../../services/report/report.mjs?v=9')
      .then(({ openReport }) => openReport('Αυτοέλεγχος ανατομίας 3D', typeof message.report === 'string' ? { question: message.report } : {}))
      .catch(() => console.error('Η αναφορά λάθους δεν άνοιξε.'));
  }
});

new MutationObserver(() => { void start(); fit(); }).observe(base, { attributes: true, attributeFilter: ['hidden'] });
new ResizeObserver(fit).observe(document.getElementById('main'));
addEventListener('resize', fit);
void start();
