/**
 * «Ολόκληρο σώμα» της σελίδας 3D Ανατομία. Η προβολή είναι το exploded/index.html και ανοίγει σε πλαίσιο μέσα στη
 * σελίδα, ώστε να μένουν η πάνω μπάρα, το μενού και η κάτω μπάρα της εφαρμογής. Χωρίς 3D (ή σε ελαφριά λειτουργία)
 * εμφανίζονται οι εικόνες 2D. Οι προαιρετικές σημειώσεις χρησιμοποιούν την κοινή αποθήκη της εφαρμογής.
 */
import {atlasReview, atlasCode} from '../../services/report/atlas-points.mjs?v=3';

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

/* μέσα στο παράθυρο του μαθήματος μένει μόνο το σώμα, όλο στην οθόνη */
if (window !== window.top && from && chapter) document.documentElement.classList.add('from-lesson');

// A correction shows a public structure, never the learner's attempt.
const review = params.getAll('review').length === 1 && !from && !chapter
  ? atlasReview(params.get('review')) : undefined;
const notice = document.getElementById('anatomyReview');

function bindExercise(prompt, report, id, mode) {
  import('./atlas-actions.mjs?v=1').then(({attachExercise}) => {
    if (prompt.dataset.practice === mode) attachExercise(prompt,report,id,mode);
  }).catch(() => console.warn('Οι σημειώσεις δεν φορτώθηκαν.'));
}

function reportQuestion(question) {
  import('../../services/report/report.mjs?v=39')
    .then(({ openReport }) => openReport('Αυτοέλεγχος ανατομίας 3D', question ? { question } : {}))
    .catch(() => console.error('Η αναφορά λάθους δεν άνοιξε.'));
}

async function showReview() {
  const title = document.getElementById('reviewPart');
  const message = document.getElementById('reviewContext');
  const choices = document.getElementById('reviewChoices');
  notice.hidden = false;
  title.textContent = 'Σημείο εξάσκησης';
  try {
    const response = await fetch('../../tools/anatomy-3d/atlas-labels.json?v=1');
    if (!response.ok) throw Error();
    const names = await response.json();
    if (review.choices) {
      title.textContent = 'Ποιο σημείο είχες δει;';
      message.textContent = 'Ο παλιός κωδικός αντιστοιχεί σε δύο διαφορετικά σημεία. Διάλεξε αυτό που θυμάσαι.';
      for (const key of review.choices) {
        const link = document.createElement('a');
        link.href = '?review=' + atlasCode(key);
        link.textContent = names[key];
        choices.append(link);
      }
    } else {
      title.textContent = names[review.key];
      const mode = params.get('practice');
      const id = atlasCode(review.key);
      if (id === params.get('review') && params.getAll('practice').length === 1 && (mode === 'find' || mode === 'name')) {
        message.textContent = mode === 'find' ? 'Βρες: ' + names[review.key] : 'Ποιο είναι το φωτισμένο;';
        message.dataset.practice = mode;
        const report = document.createElement('button');
        report.type = 'button';
        report.className = 'ls-note';
        report.textContent = 'Αναφορά λάθους';
        report.onclick = () => reportQuestion(id);
        choices.append(report);
        bindExercise(message,report,id,mode);
      }
      if (review.equivalent) message.textContent = 'Η ίδια δομή στο σημερινό μοντέλο. Η παλιά απεικόνιση διαφέρει.';
    }
  } catch {
    message.textContent = 'Δεν φορτώθηκε το όνομα του σημείου. Δοκίμασε ξανά με σύνδεση.';
  }
  // Initial theme setup can still hide the shell at the load event.
  function focusWhenVisible(attempts) {
    if (base.hidden || notice.hidden || document.activeElement !== document.body) return;
    if (getComputedStyle(title).visibility === 'visible') title.focus({preventScroll:true});
    else if (attempts > 0) setTimeout(() => focusWhenVisible(attempts-1),80);
  }
  focusWhenVisible(25);
  fit();
}

async function pictures(lite) {
  frame?.remove();
  frame = null;
  document.documentElement.classList.remove('anatomy-full');
  if (review) {
    const note = document.createElement('p');
    note.textContent = lite ? 'Η προβολή 3D είναι απενεργοποιημένη στην ελαφριά λειτουργία.' : 'Το μοντέλο 3D δεν είναι διαθέσιμο σε αυτή τη συσκευή ή σύνδεση.';
    notice.after(note);
    return;
  }
  try {
    (await import('./fallback-2d.mjs?v=5')).showFallback(base, lite);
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
  const footer = document.querySelector('.page-footer')?.getBoundingClientRect().height || 0;
  const lesson = document.documentElement.classList.contains('from-lesson');
  // όρθια οθόνη: ως την μπάρα· χαμηλή (πλαγιαστό κινητό): όλη η οθόνη, με κύλιση της σελίδας
  const height = Math.round(lesson ? innerHeight : innerHeight >= 600 ? Math.max(380, innerHeight - top - under - footer - 8) : Math.max(320, innerHeight - 64 - under));
  if (Math.abs(height - frame.offsetHeight) > 1) frame.style.height = height + 'px';
  // ό,τι περισσεύει ακόμη (υποσέλιδο, περιθώρια) αφαιρείται από το σώμα, ώστε να μη χρειάζεται κύλιση
  const over = document.documentElement.scrollHeight - innerHeight;
  if (!lesson && innerHeight >= 600 && over > 0) frame.style.height = Math.max(340, frame.offsetHeight - over) + 'px';
}

let started = false;
async function start() {
  if (started || base.hidden) return;
  started = true;
  if (review) {
    frame.style.display = 'none';
    await showReview();
    if (review.choices) return;
    frame.style.removeProperty('display');
  }
  let lite = false;
  try { lite = (await import('../../app/ui/lite-mode.mjs')).liteOn(); } catch { /* χωρίς τη ρύθμιση, κανονική προβολή */ }
  if (lite) return pictures(true);
  if (review && !navigator.onLine) {
    // An uncached frame would receive the home page as its offline fallback.
    let cached;
    try { cached = await caches.match(new URL('exploded/index.html',location.href)); } catch {}
    if (!cached) return pictures(false);
  }
  if (!document.createElement('canvas').getContext('webgl2')) return pictures(false);
  frame.addEventListener('load', () => { if (frame && !frame.contentWindow.__booted) void pictures(false); });
  frame.src = 'exploded/index.html' + (review ? '#review=' + review.key : '');
  fit();
  // από κουμπί μαθήματος σε νέα καρτέλα: κατευθείαν στο σώμα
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
  if (message.leaveReview === true && review && !notice.hidden) {
    notice.hidden = true;
    fit();
  }
  if (message.practice === 'find' || message.practice === 'name') {
    const prompt = frame.contentDocument?.querySelector('#panel:not([hidden]) h2[data-practice]');
    const report = prompt?.parentElement.querySelector('.practice-actions .report');
    const id = atlasCode(message.part);
    if (id && report && prompt.dataset.part === String(message.part)) bindExercise(prompt,report,id,message.practice);
  }
  if (message.report) {
    const question = typeof message.report === 'string' ? message.report : atlasCode(message.part);
    reportQuestion(question);
  }
});

new MutationObserver(() => { void start(); fit(); }).observe(base, { attributes: true, attributeFilter: ['hidden'] });
// The frame changes the height of its observed parent. Write after observer delivery.
let pendingFit = false;
new ResizeObserver(() => {
  if (pendingFit) return;
  pendingFit = true;
  requestAnimationFrame(() => {
    pendingFit = false;
    fit();
  });
}).observe(document.getElementById('main'));
addEventListener('resize', fit);
void start();
